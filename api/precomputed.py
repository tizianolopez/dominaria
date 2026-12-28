"""Fast startup loader for precomputed DOMINARIA serving artifacts (< 150 MB RAM)."""
from __future__ import annotations

import json
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd
import scipy.sparse as sp

from src.models.item_scoring import GameMatrix, build_franchise_map
from src.serving.releases import ensure_artifacts_from_github, verify_local_artifacts


@dataclass
class ServingBundle:
    manifest: Dict[str, Any]
    catalogue: List[Dict[str, Any]]
    popular_ids: List[int]
    popular_scores: Dict[int, float]
    game_matrix: GameMatrix


def _to_py_list(val: Any) -> List[Any]:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return []
    if isinstance(val, np.ndarray):
        return val.tolist()
    if isinstance(val, (list, tuple)):
        return list(val)
    return [val]


def _to_opt_int(val: Any) -> Optional[int]:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return None
    try:
        return int(val)
    except (TypeError, ValueError):
        return None


def _to_opt_float(val: Any) -> Optional[float]:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return None
    try:
        return round(float(val), 1)
    except (TypeError, ValueError):
        return None


def _to_opt_str(val: Any) -> Optional[str]:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return None
    text = str(val).strip()
    return text or None


def dataframe_to_catalogue_records(cat_df: pd.DataFrame) -> List[Dict[str, Any]]:
    """Convert Parquet catalog rows into clean, JSON-ready Python dicts once at startup."""
    records: List[Dict[str, Any]] = []
    for row in cat_df.to_dict(orient="records"):
        records.append(
            {
                "game_id": int(row["igdb_id"]),
                "name": str(row.get("name") or ""),
                "slug": str(row.get("slug") or ""),
                "release_year": _to_opt_int(row.get("release_year")),
                "platforms": [str(p) for p in _to_py_list(row.get("platforms"))],
                "primary_case_format": str(row.get("primary_case_format") or "pc_dvd"),
                "cover_url": _to_opt_str(row.get("cover_url")),
                "genres": [str(g) for g in _to_py_list(row.get("genres"))],
                "themes": [str(t) for t in _to_py_list(row.get("themes"))],
                "keywords": [str(k) for k in _to_py_list(row.get("keywords"))][:12],
                "franchises": [str(f) for f in _to_py_list(row.get("franchises"))],
                "developers": [str(d) for d in _to_py_list(row.get("developers"))],
                "publishers": [str(p) for p in _to_py_list(row.get("publishers"))],
                "game_modes": [str(m) for m in _to_py_list(row.get("game_modes"))],
                "player_perspectives": [str(p) for p in _to_py_list(row.get("player_perspectives"))],
                "summary": str(row.get("summary") or ""),
                "storyline": str(row.get("storyline") or ""),
                "critic_score": _to_opt_float(row.get("critic_score")),
                "community_score": _to_opt_float(row.get("community_score")),
                "total_score": _to_opt_float(row.get("total_score")),
                "rating_count": _to_opt_int(row.get("rating_count")) or 0,
                "total_rating_count": _to_opt_int(row.get("total_rating_count")) or 0,
                "steam_appid": _to_opt_int(row.get("steam_appid")),
                "youtube_video_id": _to_opt_str(row.get("youtube_video_id")),
                "badges": [str(b) for b in _to_py_list(row.get("badges"))],
            }
        )
    return records


def ensure_serving_files(artifacts_dir: Path | str | None = None) -> Path:
    """Resolve local artifacts directory, downloading from GitHub Releases when configured."""
    target = Path(artifacts_dir or os.getenv("SERVING_ARTIFACTS_DIR", "artifacts/serving"))
    source = os.getenv("SERVING_FILES_SOURCE", "local").strip().lower()
    if source == "github":
        return ensure_artifacts_from_github(target)
    return target


def load_serving_bundle(
    artifacts_dir: Path | str,
    *,
    verify_checksums: bool = False,
) -> ServingBundle:
    """Load precomputed `artifacts/serving/` in seconds with pure NumPy/SciPy/Pandas."""
    path = Path(artifacts_dir)
    if verify_checksums and not verify_local_artifacts(path):
        raise RuntimeError(f"Serving artifacts at {path} failed MD5 checksum verification.")

    manifest = json.loads((path / "manifest.json").read_text(encoding="utf-8"))
    cat_df = pd.read_parquet(path / "catalogue.parquet")
    pop_df = pd.read_parquet(path / "popular.parquet")
    idx_df = pd.read_parquet(path / "item_index.parquet")
    B = sp.load_npz(path / "game_B.npz").tocsr()

    catalogue = dataframe_to_catalogue_records(cat_df)
    popular_ids = [int(g) for g in pop_df["igdb_id"].to_numpy(dtype=np.int64)]
    popular_scores = {
        int(row.igdb_id): float(row.popularity_score)
        for row in pop_df.itertuples(index=False)
    }

    if "primary_franchise" in idx_df.columns:
        franchise_map = {
            int(row.igdb_id): (_to_opt_str(row.primary_franchise))
            for row in idx_df.itertuples(index=False)
        }
    else:
        franchise_map = build_franchise_map(
            [g["game_id"] for g in catalogue], [g["franchises"] for g in catalogue]
        )

    gm = GameMatrix(
        B=B,
        idx_to_game=idx_df["igdb_id"].to_numpy(dtype=np.int64),
        franchise_by_game=franchise_map,
    )
    return ServingBundle(
        manifest=manifest,
        catalogue=catalogue,
        popular_ids=popular_ids,
        popular_scores=popular_scores,
        game_matrix=gm,
    )
