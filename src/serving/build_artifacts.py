"""Build lightweight precomputed DOMINARIA serving artifacts.

Usage:
    python -m src.serving.build_artifacts
    python -m src.serving.build_artifacts --catalogue data/catalogue.parquet --interactions data/interactions.parquet
    python -m src.serving.build_artifacts --no-neural --output artifacts/serving

Generates the 5 compact files loaded by the FastAPI service in seconds (< 150 MB RAM):
    artifacts/serving/
        manifest.json       version, created_at, n_games, hybrid stats, offline metrics, MD5s
        catalogue.parquet   normalized game metadata for catalog, detail sheets & 3D cases
        popular.parquet     Bayesian popularity ranking (for guests & cold-start shelves)
        game_B.npz          fused hybrid sparse CSR float32 item-item similarity matrix
        item_index.parquet  idx <-> igdb_id mapping (and primary franchise key)
"""
from __future__ import annotations

import argparse
import hashlib
import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional, Sequence

import numpy as np
import pandas as pd
import scipy.sparse as sp
import yaml

from src.models.content import build_graph_matrix, build_semantic_matrix
from src.models.ease import EASERecommender
from src.models.hybrid import (
    HybridWeights,
    evaluate_matrix_offline,
    fuse_hybrid_matrices,
    split_user_holdout,
)

logger = logging.getLogger(__name__)

MANIFEST_FORMAT_VERSION = 1


def file_md5(path: Path, chunk: int = 1 << 20) -> str:
    """Compute hex MD5 checksum of a file."""
    h = hashlib.md5()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(chunk), b""):
            h.update(block)
    return h.hexdigest()


def _load_params(params_path: Path = Path("params.yaml")) -> Dict[str, Any]:
    if not params_path.exists():
        return {}
    with open(params_path, "r", encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


def compute_popular_table(
    catalogue_df: pd.DataFrame,
    min_ratings: int = 30,
) -> pd.DataFrame:
    """Compute Bayesian weighted popularity ranking across the catalog (guests & fallback)."""
    if catalogue_df.empty:
        return pd.DataFrame(columns=["igdb_id", "popularity_score", "total_rating_count"])

    df = catalogue_df[["igdb_id", "total_score", "critic_score", "community_score", "total_rating_count"]].copy()
    score = df["total_score"].fillna(df["critic_score"]).fillna(df["community_score"]).fillna(70.0)
    votes = df["total_rating_count"].fillna(0).astype(float)

    global_mean = float(score[votes >= min_ratings].mean()) if (votes >= min_ratings).any() else float(score.mean())
    m = float(max(min_ratings, 1))
    # IMDb/Bayesian shrinkage + mild log-vote tie-breaker so iconic classics stay on top.
    bayes = (votes / (votes + m)) * score + (m / (votes + m)) * global_mean
    pop_score = bayes + 1.5 * np.log1p(votes)

    out = pd.DataFrame(
        {
            "igdb_id": df["igdb_id"].astype("int64"),
            "popularity_score": np.round(pop_score.astype(float), 4),
            "total_rating_count": votes.astype("int64"),
        }
    )
    return out.sort_values(
        ["popularity_score", "total_rating_count", "igdb_id"],
        ascending=[False, False, True],
        kind="stable",
    ).reset_index(drop=True)


def build_serving_artifacts(
    *,
    catalogue_path: Path,
    output_dir: Path,
    interactions_path: Optional[Path] = None,
    params_path: Path = Path("params.yaml"),
    use_neural: bool = True,
    run_offline_eval: bool = True,
    model_version: str = "v1.0",
) -> Dict[str, Any]:
    """Train/fuse the 3-layer hybrid recommender and export `artifacts/serving/`."""
    params = _load_params(params_path)
    ease_cfg = (params.get("models") or {}).get("ease") or {}
    content_cfg = (params.get("models") or {}).get("content") or {}
    graph_cfg = (params.get("models") or {}).get("graph") or {}
    hybrid_cfg = (params.get("models") or {}).get("hybrid") or {}
    serving_cfg = params.get("serving") or {}

    catalogue_df = pd.read_parquet(catalogue_path)
    if catalogue_df.empty:
        raise ValueError(f"Catalogue at {catalogue_path} is empty")
    catalogue_df = catalogue_df.drop_duplicates(subset=["igdb_id"], keep="first").reset_index(drop=True)
    catalog_game_ids = catalogue_df["igdb_id"].to_numpy(dtype=np.int64)

    # 1. Semantic content layer (100% coverage of retro & modern consoles).
    logger.info("Building semantic layer B_sem for %d games...", len(catalogue_df))
    B_sem = build_semantic_matrix(
        catalogue_df,
        model_name=str(content_cfg.get("embedding_model", "BAAI/bge-small-en-v1.5")),
        topk_neighbors=int(content_cfg.get("topk_neighbors", 120)),
        text_weight=float(content_cfg.get("text_weight", 0.55)),
        metadata_weight=float(content_cfg.get("metadata_weight", 0.45)),
        use_neural=use_neural,
        cache_path=str(catalogue_path.parent / "text_embeddings_cache.npz"),
    )

    # 2. IGDB community similar_games graph layer.
    logger.info("Building IGDB graph layer B_graph...")
    B_graph = build_graph_matrix(
        catalogue_df,
        topk_neighbors=int(graph_cfg.get("topk_neighbors", 60)),
    )

    # 3. Collaborative EASE^R layer (Amazon 2023 + Steam) when interactions exist.
    B_cf: Optional[sp.csr_matrix] = None
    cf_game_ids: Optional[np.ndarray] = None
    offline_metrics: Dict[str, Any] = {}
    weights = HybridWeights(
        alpha_cf=float(hybrid_cfg.get("alpha_cf", 0.55)),
        beta_sem=float(hybrid_cfg.get("beta_sem", 0.30)),
        gamma_graph=float(hybrid_cfg.get("gamma_graph", 0.15)),
        cold_beta_sem=float(hybrid_cfg.get("cold_beta_sem", 0.65)),
        cold_gamma_graph=float(hybrid_cfg.get("cold_gamma_graph", 0.35)),
        topk_neighbors=int(hybrid_cfg.get("topk_neighbors", 150)),
    )

    interactions_df: Optional[pd.DataFrame] = None
    if interactions_path and interactions_path.exists():
        interactions_df = pd.read_parquet(interactions_path)
        if not interactions_df.empty:
            valid_ids = set(int(g) for g in catalog_game_ids)
            interactions_df = interactions_df[interactions_df["game_id"].isin(valid_ids)].reset_index(drop=True)

    if interactions_df is not None and not interactions_df.empty:
        # Optional holdout evaluation BEFORE fitting the final full-data EASE^R matrix.
        if run_offline_eval:
            train_df, test_df = split_user_holdout(
                interactions_df, seed=int(hybrid_cfg.get("seed", 42))
            )
            if not train_df.empty and not test_df.empty:
                logger.info(
                    "Running offline evaluation (train=%d, test=%d interactions)...",
                    len(train_df),
                    len(test_df),
                )
                eval_ease = EASERecommender(
                    l2_reg=float(ease_cfg.get("l2_reg", 500.0)),
                    topk_neighbors=int(ease_cfg.get("topk_neighbors", 120)),
                ).fit(train_df)
                B_eval, _ = fuse_hybrid_matrices(
                    catalog_game_ids=catalog_game_ids,
                    B_cf=eval_ease.B,
                    cf_game_ids=eval_ease.idx_to_game,
                    B_sem=B_sem,
                    B_graph=B_graph,
                    weights=weights,
                )
                offline_metrics = evaluate_matrix_offline(
                    B_eval,
                    catalog_game_ids,
                    train_df,
                    test_df,
                    catalogue_df,
                    k=10,
                    seed=int(hybrid_cfg.get("seed", 42)),
                )
                logger.info(
                    "Offline eval -> NDCG@10=%.4f | Recall@10=%.4f | FranchiseDiv=%.4f",
                    offline_metrics.get("ndcg@10", 0.0),
                    offline_metrics.get("recall@10", 0.0),
                    offline_metrics.get("franchise_diversity", 0.0),
                )

        logger.info("Fitting full EASE^R collaborative layer on %d interactions...", len(interactions_df))
        full_ease = EASERecommender(
            l2_reg=float(ease_cfg.get("l2_reg", 500.0)),
            topk_neighbors=int(ease_cfg.get("topk_neighbors", 120)),
        ).fit(interactions_df)
        B_cf = full_ease.B
        cf_game_ids = full_ease.idx_to_game
    else:
        logger.info("No collaborative interactions file found; building semantic + IGDB graph hybrid.")

    # 4. Fuse final 3-layer hybrid matrix.
    B_hybrid, fusion_stats = fuse_hybrid_matrices(
        catalog_game_ids=catalog_game_ids,
        B_cf=B_cf,
        cf_game_ids=cf_game_ids,
        B_sem=B_sem,
        B_graph=B_graph,
        weights=weights,
    )

    # 5. Export lightweight serving artifacts.
    output_dir.mkdir(parents=True, exist_ok=True)
    cat_out = output_dir / "catalogue.parquet"
    pop_out = output_dir / "popular.parquet"
    mat_out = output_dir / "game_B.npz"
    idx_out = output_dir / "item_index.parquet"
    manifest_out = output_dir / "manifest.json"

    catalogue_df.to_parquet(cat_out, index=False)
    popular_df = compute_popular_table(
        catalogue_df, min_ratings=int(serving_cfg.get("min_popular_ratings", 30))
    )
    popular_df.to_parquet(pop_out, index=False)
    sp.save_npz(mat_out, B_hybrid, compressed=True)

    primary_franchises = [
        str(fr[0]).strip().lower() if isinstance(fr, (list, tuple, np.ndarray)) and len(fr) > 0 and fr[0] else None
        for fr in catalogue_df.get("franchises", [None] * len(catalogue_df))
    ]
    item_index_df = pd.DataFrame(
        {
            "idx": np.arange(len(catalog_game_ids), dtype=np.int64),
            "igdb_id": catalog_game_ids,
            "primary_franchise": primary_franchises,
        }
    )
    item_index_df.to_parquet(idx_out, index=False)

    files_md5 = {
        p.name: file_md5(p) for p in (cat_out, pop_out, mat_out, idx_out)
    }
    manifest: Dict[str, Any] = {
        "format_version": MANIFEST_FORMAT_VERSION,
        "project": "DOMINARIA",
        "model_version": model_version,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "has_collaborative": B_cf is not None,
        "use_neural_embeddings": use_neural,
        "fusion_stats": fusion_stats,
        "offline_metrics": offline_metrics,
        "files_md5": files_md5,
    }
    with open(manifest_out, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)

    logger.info("Exported DOMINARIA serving artifacts to %s (%d games)", output_dir, len(catalogue_df))
    return manifest


def main(argv: Optional[Sequence[str]] = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)s | %(message)s")
    params = _load_params()
    parser = argparse.ArgumentParser(description="Build DOMINARIA precomputed serving artifacts.")
    parser.add_argument("--catalogue", type=Path, default=Path((params.get("igdb") or {}).get("output_path", "data/catalogue.parquet")))
    parser.add_argument("--interactions", type=Path, default=Path((params.get("collaborative") or {}).get("interactions_output", "data/interactions.parquet")))
    parser.add_argument("--output", type=Path, default=Path((params.get("serving") or {}).get("artifacts_dir", "artifacts/serving")))
    parser.add_argument("--version", type=str, default="v1.0")
    parser.add_argument("--no-neural", action="store_true", help="Skip fastembed neural text embeddings and use TF-IDF.")
    parser.add_argument("--skip-eval", action="store_true", help="Skip offline holdout evaluation.")
    args = parser.parse_args(argv)

    build_serving_artifacts(
        catalogue_path=args.catalogue,
        output_dir=args.output,
        interactions_path=args.interactions,
        use_neural=not args.no_neural,
        run_offline_eval=not args.skip_eval,
        model_version=args.version,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
