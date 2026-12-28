"""Interactive CLI probe to qualitatively validate DOMINARIA recommendations after Fase 1.

Usage:
    python scripts/probe_recommender.py --likes "Bloodborne=96,Shadow of the Colossus=95" --consoles PS4,SWITCH,PS2
    python scripts/probe_recommender.py --similar "Elden Ring"
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Dict, List, Optional

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

import pandas as pd  # noqa: E402
import scipy.sparse as sp  # noqa: E402

from src.data.platforms import normalize_platform  # noqa: E402
from src.models.item_scoring import DiaryEntry, GameMatrix, build_franchise_map  # noqa: E402


def load_serving(artifacts_dir: Path):
    cat = pd.read_parquet(artifacts_dir / "catalogue.parquet")
    idx = pd.read_parquet(artifacts_dir / "item_index.parquet")
    B = sp.load_npz(artifacts_dir / "game_B.npz").tocsr()
    franchise_map = build_franchise_map(cat["igdb_id"].tolist(), cat["franchises"].tolist())
    gm = GameMatrix(B=B, idx_to_game=idx["igdb_id"].to_numpy(), franchise_by_game=franchise_map)
    return cat, gm


def find_game_by_name(cat: pd.DataFrame, query: str) -> Optional[pd.Series]:
    q = query.strip().lower()
    exact = cat[cat["name"].str.lower() == q]
    if not exact.empty:
        return exact.iloc[0]
    contains = cat[cat["name"].str.lower().str.contains(q, regex=False, na=False)]
    if not contains.empty:
        return contains.sort_values("total_rating_count", ascending=False).iloc[0]
    return None


def main() -> int:
    parser = argparse.ArgumentParser(description="Inspect live DOMINARIA hybrid recommendations.")
    parser.add_argument("--artifacts", type=Path, default=Path("artifacts/serving"))
    parser.add_argument("--likes", type=str, default="", help='Comma-separated "Title=Score", e.g. "Bloodborne=96,Hades=90"')
    parser.add_argument("--consoles", type=str, default="", help="Comma-separated console codes, e.g. PS4,PS3,PS2,SWITCH,N64")
    parser.add_argument("--similar", type=str, default="", help="Show top similar games to a single title")
    parser.add_argument("--no-diverse", action="store_true", help="Disable anti-franchise-bubble cap")
    parser.add_argument("-n", type=int, default=10)
    args = parser.parse_args()

    cat, gm = load_serving(args.artifacts)
    by_id: Dict[int, pd.Series] = {int(r["igdb_id"]): r for _, r in cat.iterrows()}

    allowed_ids = None
    if args.consoles.strip():
        wanted = {normalize_platform(c) for c in args.consoles.split(",") if normalize_platform(c)}
        allowed_ids = [
            int(row.igdb_id)
            for row in cat.itertuples(index=False)
            if row.platforms is not None and any(p in wanted for p in row.platforms)
        ]
        print(f"Console filter {sorted(wanted)}: {len(allowed_ids)} eligible games")

    if args.similar.strip():
        match = find_game_by_name(cat, args.similar)
        if match is None:
            print(f"No catalog match for {args.similar!r}")
            return 1
        print(f"\nSimilar to [{int(match['igdb_id'])}] {match['name']} ({match['release_year']}):")
        for rank, (gid, sim) in enumerate(gm.similar_games(int(match["igdb_id"]), n=args.n, allowed_game_ids=allowed_ids), 1):
            row = by_id[gid]
            plats = ",".join(row["platforms"][:4])
            print(f"  {rank:2d}. {row['name']} ({row['release_year']}) [{plats}]  sim={sim:.4f}")
        return 0

    entries: List[DiaryEntry] = []
    for item in [x.strip() for x in args.likes.split(",") if x.strip()]:
        if "=" in item:
            title, sc_str = item.rsplit("=", 1)
            score = float(sc_str)
        else:
            title, score = item, 92.0
        match = find_game_by_name(cat, title)
        if match is None:
            print(f"[!] Could not find {title!r} in catalog")
            continue
        print(f"  Input: {match['name']} ({match['release_year']}) -> score={score}")
        entries.append(DiaryEntry(game_id=int(match["igdb_id"]), status="Completado", final_score=score))

    if not entries:
        print("Pass --likes 'Game1=95,Game2=88' or --similar 'Game1'")
        return 1

    recs = gm.recommend(
        entries,
        n=args.n,
        mode="discover",
        allowed_game_ids=allowed_ids,
        diverse_franchises=not args.no_diverse,
    )
    print(f"\nTop {len(recs)} DOMINARIA recommendations:")
    for rank, rec in enumerate(recs, 1):
        row = by_id[rec.game_id]
        plats = ",".join(row["platforms"][:5])
        reason = ""
        if rec.because_game_id and rec.because_game_id in by_id:
            src_name = by_id[rec.because_game_id]["name"]
            reason = f"  | Porque le pusiste {rec.because_tier} a {src_name}"
        print(f"  {rank:2d}. {row['name']} ({row['release_year']}) [{plats}]  score={rec.score:.4f}{reason}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
