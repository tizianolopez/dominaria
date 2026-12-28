"""Offline ablation comparing CF-only, Content+Graph-only, and Hybrid blends for DOMINARIA."""
from __future__ import annotations

import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402

from src.models.content import build_graph_matrix, build_semantic_matrix  # noqa: E402
from src.models.ease import EASERecommender  # noqa: E402
from src.models.hybrid import (  # noqa: E402
    HybridWeights,
    evaluate_matrix_offline,
    fuse_hybrid_matrices,
    split_user_holdout,
)


def main() -> int:
    cat = pd.read_parquet("data/catalogue.parquet")
    inter = pd.read_parquet("data/interactions.parquet")
    gids = cat["igdb_id"].to_numpy(dtype=np.int64)

    B_sem = build_semantic_matrix(cat, cache_path="data/text_embeddings_cache.npz")
    B_graph = build_graph_matrix(cat)
    train_df, test_df = split_user_holdout(inter, seed=42)

    print(f"{'Model':28s} | {'NDCG@10':>8s} | {'Recall@10':>9s} | {'FranchDiv':>9s}")
    print("-" * 64)

    B_c, _ = fuse_hybrid_matrices(
        catalog_game_ids=gids,
        B_cf=None,
        cf_game_ids=None,
        B_sem=B_sem,
        B_graph=B_graph,
        weights=HybridWeights(0.0, 0.65, 0.35, 0.65, 0.35),
    )
    mc = evaluate_matrix_offline(B_c, gids, train_df, test_df, cat, k=10, max_eval_users=1500, seed=42)
    print(f"{'Content+Graph only':28s} | {mc['ndcg@10']:8.4f} | {mc['recall@10']:9.4f} | {mc['franchise_diversity']:9.4f}")

    for l2 in (150.0, 300.0, 500.0, 800.0):
        ease = EASERecommender(l2_reg=l2, topk_neighbors=120).fit(train_df)
        configs = [
            (f"CF-only (l2={int(l2)})", HybridWeights(1.0, 0.0, 0.0, 0.65, 0.35)),
            (f"Hyb 55/30/15 (l2={int(l2)})", HybridWeights(0.55, 0.30, 0.15, 0.65, 0.35)),
            (f"Hyb 65/22/13 (l2={int(l2)})", HybridWeights(0.65, 0.22, 0.13, 0.65, 0.35)),
            (f"Hyb 75/15/10 (l2={int(l2)})", HybridWeights(0.75, 0.15, 0.10, 0.65, 0.35)),
        ]
        for label, w in configs:
            B, _ = fuse_hybrid_matrices(
                catalog_game_ids=gids,
                B_cf=ease.B,
                cf_game_ids=ease.idx_to_game,
                B_sem=B_sem,
                B_graph=B_graph,
                weights=w,
            )
            m = evaluate_matrix_offline(B, gids, train_df, test_df, cat, k=10, max_eval_users=1500, seed=42)
            print(f"{label:28s} | {m['ndcg@10']:8.4f} | {m['recall@10']:9.4f} | {m['franchise_diversity']:9.4f}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
