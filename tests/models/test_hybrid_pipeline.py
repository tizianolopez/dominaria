"""End-to-end tests for EASE^R, semantic+graph layers, hybrid fusion, GameMatrix, and artifacts."""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd

from src.models.content import build_graph_matrix, build_semantic_matrix
from src.models.ease import EASERecommender
from src.models.hybrid import (
    HybridWeights,
    evaluate_matrix_offline,
    fuse_hybrid_matrices,
    ndcg_at_k,
    split_user_holdout,
)
from src.models.item_scoring import DiaryEntry, GameMatrix, build_franchise_map
from src.serving.build_artifacts import build_serving_artifacts
from src.serving.releases import verify_local_artifacts


def _synthetic_catalogue() -> pd.DataFrame:
    return pd.DataFrame(
        [
            {
                "igdb_id": 1,
                "name": "Dark Souls",
                "slug": "dark-souls",
                "release_year": 2011,
                "platforms": ["PS3", "PC", "SWITCH"],
                "primary_case_format": "ps3",
                "cover_url": "https://images.igdb.com/1.jpg",
                "genres": ["Role-playing (RPG)", "Action"],
                "themes": ["Dark fantasy", "Action"],
                "keywords": ["souls-like", "boss fight", "stamina"],
                "franchises": ["Dark Souls"],
                "developers": ["FromSoftware"],
                "publishers": ["Bandai Namco"],
                "game_modes": ["Single player"],
                "player_perspectives": ["Third person"],
                "summary": "A punishing dark fantasy action RPG set in the ruined kingdom of Lordran.",
                "storyline": "Link the First Flame across interconnected dungeons.",
                "critic_score": 89.0,
                "community_score": 91.0,
                "total_score": 90.0,
                "rating_count": 2000,
                "total_rating_count": 2100,
                "hypes": 50,
                "similar_ids": [2, 3],
                "steam_appid": 570940,
                "youtube_video_id": "abc1",
                "badges": ["Player's Choice"],
            },
            {
                "igdb_id": 2,
                "name": "Dark Souls III",
                "slug": "dark-souls-iii",
                "release_year": 2016,
                "platforms": ["PS4", "PC"],
                "primary_case_format": "ps4",
                "cover_url": "https://images.igdb.com/2.jpg",
                "genres": ["Role-playing (RPG)", "Action"],
                "themes": ["Dark fantasy", "Action"],
                "keywords": ["souls-like", "boss fight", "bonfire"],
                "franchises": ["Dark Souls"],
                "developers": ["FromSoftware"],
                "publishers": ["Bandai Namco"],
                "game_modes": ["Single player"],
                "player_perspectives": ["Third person"],
                "summary": "Dark fantasy action RPG sequel with intense boss battles and deep lore.",
                "storyline": "Return the Lords of Cinder to their thrones.",
                "critic_score": 89.0,
                "community_score": 90.0,
                "total_score": 89.5,
                "rating_count": 2400,
                "total_rating_count": 2500,
                "hypes": 80,
                "similar_ids": [1, 3],
                "steam_appid": 374320,
                "youtube_video_id": "abc2",
                "badges": ["Player's Choice"],
            },
            {
                "igdb_id": 3,
                "name": "Bloodborne",
                "slug": "bloodborne",
                "release_year": 2015,
                "platforms": ["PS4"],
                "primary_case_format": "ps4",
                "cover_url": "https://images.igdb.com/3.jpg",
                "genres": ["Role-playing (RPG)", "Action"],
                "themes": ["Dark fantasy", "Horror"],
                "keywords": ["souls-like", "gothic", "boss fight"],
                "franchises": ["Bloodborne"],
                "developers": ["FromSoftware"],
                "publishers": ["Sony"],
                "game_modes": ["Single player"],
                "player_perspectives": ["Third person"],
                "summary": "Fast gothic horror action RPG in the cursed city of Yharnam.",
                "storyline": "Hunt beasts during the night of the Paleblood moon.",
                "critic_score": 92.0,
                "community_score": 93.0,
                "total_score": 92.5,
                "rating_count": 2800,
                "total_rating_count": 2900,
                "hypes": 120,
                "similar_ids": [1, 2],
                "steam_appid": None,
                "youtube_video_id": "abc3",
                "badges": ["GOTY 2015", "Critic's Choice", "Player's Choice"],
            },
            {
                "igdb_id": 4,
                "name": "Super Mario Galaxy",
                "slug": "super-mario-galaxy",
                "release_year": 2007,
                "platforms": ["WII", "SWITCH"],
                "primary_case_format": "wii",
                "cover_url": "https://images.igdb.com/4.jpg",
                "genres": ["Platform", "Adventure"],
                "themes": ["Fantasy", "Kids"],
                "keywords": ["gravity", "3d platformer", "stars"],
                "franchises": ["Mario"],
                "developers": ["Nintendo EAD"],
                "publishers": ["Nintendo"],
                "game_modes": ["Single player"],
                "player_perspectives": ["Third person"],
                "summary": "Joyful 3D cosmic platforming adventure jumping across spherical planetoids.",
                "storyline": "Collect Power Stars across galaxies to rescue Peach.",
                "critic_score": 97.0,
                "community_score": 92.0,
                "total_score": 94.5,
                "rating_count": 1600,
                "total_rating_count": 1700,
                "hypes": 30,
                "similar_ids": [5],
                "steam_appid": None,
                "youtube_video_id": "abc4",
                "badges": ["GOTY 2007", "Critic's Choice", "Player's Choice"],
            },
            {
                "igdb_id": 5,
                "name": "Super Mario 64",
                "slug": "super-mario-64",
                "release_year": 1996,
                "platforms": ["N64", "DS", "SWITCH"],
                "primary_case_format": "n64",
                "cover_url": "https://images.igdb.com/5.jpg",
                "genres": ["Platform", "Adventure"],
                "themes": ["Fantasy", "Kids"],
                "keywords": ["3d platformer", "stars", "castle"],
                "franchises": ["Mario"],
                "developers": ["Nintendo EAD"],
                "publishers": ["Nintendo"],
                "game_modes": ["Single player"],
                "player_perspectives": ["Third person"],
                "summary": "Pioneering 3D platformer jumping into magical castle paintings for Power Stars.",
                "storyline": "Explore Peach's castle on Nintendo 64.",
                "critic_score": 94.0,
                "community_score": 90.0,
                "total_score": 92.0,
                "rating_count": 1900,
                "total_rating_count": 1950,
                "hypes": 10,
                "similar_ids": [4],
                "steam_appid": None,
                "youtube_video_id": "abc5",
                "badges": ["Critic's Choice", "Player's Choice"],
            },
            {
                "igdb_id": 6,
                "name": "Gran Turismo 4",
                "slug": "gran-turismo-4",
                "release_year": 2004,
                "platforms": ["PS2"],
                "primary_case_format": "ps2",
                "cover_url": "https://images.igdb.com/6.jpg",
                "genres": ["Racing", "Simulator"],
                "themes": ["Non-fiction"],
                "keywords": ["cars", "motorsport", "circuit"],
                "franchises": ["Gran Turismo"],
                "developers": ["Polyphony Digital"],
                "publishers": ["Sony"],
                "game_modes": ["Single player", "Multiplayer"],
                "player_perspectives": ["First person", "Third person"],
                "summary": "Realistic motorsport driving simulator featuring hundreds of licensed cars.",
                "storyline": "Earn racing licenses and win endurance championships.",
                "critic_score": 89.0,
                "community_score": 88.0,
                "total_score": 88.5,
                "rating_count": 900,
                "total_rating_count": 920,
                "hypes": 15,
                "similar_ids": [],
                "steam_appid": None,
                "youtube_video_id": "abc6",
                "badges": ["Player's Choice"],
            },
            {
                "igdb_id": 7,
                "name": "Hollow Knight",
                "slug": "hollow-knight",
                "release_year": 2017,
                "platforms": ["PC", "SWITCH", "PS4"],
                "primary_case_format": "switch",
                "cover_url": "https://images.igdb.com/7.jpg",
                "genres": ["Platform", "Adventure", "Action"],
                "themes": ["Dark fantasy", "Action"],
                "keywords": ["metroidvania", "souls-like", "boss fight"],
                "franchises": ["Hollow Knight"],
                "developers": ["Team Cherry"],
                "publishers": ["Team Cherry"],
                "game_modes": ["Single player"],
                "player_perspectives": ["Side view"],
                "summary": "Atmospheric dark fantasy metroidvania with challenging boss fights in Hallownest.",
                "storyline": "Descend beneath Dirtmouth to uncover an ancient infection.",
                "critic_score": 90.0,
                "community_score": 92.0,
                "total_score": 91.0,
                "rating_count": 2100,
                "total_rating_count": 2200,
                "hypes": 90,
                "similar_ids": [1, 3],
                "steam_appid": 367520,
                "youtube_video_id": "abc7",
                "badges": ["Critic's Choice", "Player's Choice"],
            },
        ]
    )


def _synthetic_interactions() -> pd.DataFrame:
    # Two clear player clusters: Souls/Dark Fantasy (1,2,3,7) vs Nintendo Platformers (4,5).
    # Notice game 6 (Gran Turismo 4, PS2) is deliberately absent to test cold-start retro coverage!
    rows = []
    for u in range(1, 21):
        for g in (1, 2, 3, 7):
            rows.append({"user_id": u, "game_id": g, "rating": 5.0})
    for u in range(21, 41):
        for g in (4, 5):
            rows.append({"user_id": u, "game_id": g, "rating": 5.0})
    return pd.DataFrame(rows)


def test_ease_semantic_graph_and_hybrid_fusion():
    cat = _synthetic_catalogue()
    inter = _synthetic_interactions()
    game_ids = cat["igdb_id"].to_numpy(dtype=np.int64)

    ease = EASERecommender(l2_reg=10.0, topk_neighbors=5).fit(inter)
    assert ease.B.shape == (6, 6)
    assert np.all(ease.B.diagonal() == 0.0)

    B_sem = build_semantic_matrix(cat, topk_neighbors=5, use_neural=False)
    B_graph = build_graph_matrix(cat, topk_neighbors=5)
    assert B_sem.shape == (7, 7)
    assert B_graph.shape == (7, 7)

    B_hyb, stats = fuse_hybrid_matrices(
        catalog_game_ids=game_ids,
        B_cf=ease.B,
        cf_game_ids=ease.idx_to_game,
        B_sem=B_sem,
        B_graph=B_graph,
        weights=HybridWeights(topk_neighbors=6),
    )
    assert stats["n_games"] == 7
    assert stats["cf_covered_games"] == 6
    # Cold-start retro PS2 game (idx 5 -> igdb_id=6) still has non-zero semantic coverage or cleanly zero diag.
    assert np.all(B_hyb.diagonal() == 0.0)

    # Offline evaluation works cleanly on holdout split.
    train_df, test_df = split_user_holdout(inter, holdout_ratio=0.25, min_user_items=2, seed=42)
    metrics = evaluate_matrix_offline(B_hyb, game_ids, train_df, test_df, cat, k=3)
    assert metrics["ndcg@3"] > 0.5
    assert ndcg_at_k([1, 2, 3], [1], k=3) == 1.0


def test_game_matrix_continuous_modes_anti_franchise_and_explanations():
    cat = _synthetic_catalogue()
    inter = _synthetic_interactions()
    game_ids = cat["igdb_id"].to_numpy(dtype=np.int64)

    ease = EASERecommender(l2_reg=10.0, topk_neighbors=5).fit(inter)
    B_sem = build_semantic_matrix(cat, topk_neighbors=5, use_neural=False)
    B_graph = build_graph_matrix(cat, topk_neighbors=5)
    B_hyb, _ = fuse_hybrid_matrices(
        catalog_game_ids=game_ids,
        B_cf=ease.B,
        cf_game_ids=ease.idx_to_game,
        B_sem=B_sem,
        B_graph=B_graph,
    )
    gm = GameMatrix(
        B=B_hyb,
        idx_to_game=game_ids,
        franchise_by_game=build_franchise_map(cat["igdb_id"].tolist(), cat["franchises"].tolist()),
    )

    # User loved Dark Souls (S+) and disliked Super Mario 64 (F).
    diary = [
        DiaryEntry(game_id=1, status="Completado", objective_score=96, subjective_score=98),
        DiaryEntry(game_id=5, status="Abandonado", objective_score=40, subjective_score=30),
        DiaryEntry(game_id=7, status="Pendiente"),
        DiaryEntry(game_id=4, status="Pendiente"),
    ]

    # 1. Discover mode excludes all diary items (including Pendiente & Abandonado) and picks Souls neighbors first.
    recs = gm.recommend(diary, n=3, mode="discover", diverse_franchises=True)
    rec_ids = [r.game_id for r in recs]
    assert 1 not in rec_ids and 5 not in rec_ids and 7 not in rec_ids and 4 not in rec_ids
    assert rec_ids[0] in {2, 3}
    assert recs[0].because_game_id == 1
    assert recs[0].because_tier == "S+"

    # 2. Backlog mode ranks ONLY the user's `Pendiente` games -> Hollow Knight (7) beats Super Mario Galaxy (4)!
    backlog_recs = gm.recommend(diary, n=5, mode="backlog")
    assert [r.game_id for r in backlog_recs] == [7, 4]

    # 3. Owned-console filter restricts strictly to allowed games (e.g. PS4-only).
    ps4_ids = [int(r.igdb_id) for r in cat.itertuples() if "PS4" in r.platforms]
    ps4_recs = gm.recommend(diary, n=5, mode="discover", allowed_game_ids=ps4_ids)
    assert all(r.game_id in ps4_ids for r in ps4_recs)

    # 4. Anti-franchise-bubble prevents two Dark Souls entries when diverse_franchises=True.
    user_liked_bloodborne = [DiaryEntry(game_id=3, status="Completado", objective_score=95, subjective_score=95)]
    diverse = gm.recommend(user_liked_bloodborne, n=3, diverse_franchises=True, max_per_franchise=1)
    ds_count = sum(1 for r in diverse if r.game_id in {1, 2})
    assert ds_count == 1

    # 5. Similar games returns closest peers without self.
    sims = gm.similar_games(3, n=3)
    assert all(gid != 3 for gid, _ in sims)
    assert sims[0][0] in {1, 2, 7}


def test_build_serving_artifacts_end_to_end_and_md5_verification(tmp_path: Path):
    cat_path = tmp_path / "catalogue.parquet"
    inter_path = tmp_path / "interactions.parquet"
    out_dir = tmp_path / "serving"

    _synthetic_catalogue().to_parquet(cat_path, index=False)
    _synthetic_interactions().to_parquet(inter_path, index=False)

    manifest = build_serving_artifacts(
        catalogue_path=cat_path,
        interactions_path=inter_path,
        output_dir=out_dir,
        use_neural=False,
        run_offline_eval=True,
        model_version="v0.1-test",
    )
    assert manifest["model_version"] == "v0.1-test"
    assert manifest["has_collaborative"] is True
    assert manifest["fusion_stats"]["n_games"] == 7
    assert verify_local_artifacts(out_dir) is True

    # Tampering with a file breaks MD5 verification cleanly.
    (out_dir / "popular.parquet").write_bytes(b"corrupted")
    assert verify_local_artifacts(out_dir) is False
    assert json.loads((out_dir / "manifest.json").read_text(encoding="utf-8"))["project"] == "DOMINARIA"
