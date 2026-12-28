"""Comprehensive FastAPI tests for DOMINARIA (auth, 50/50 diary, recommendations, stats, backup)."""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from starlette.testclient import TestClient

from api.db import resolve_database_url
from api.main import create_app
from api.precomputed import ServingBundle, dataframe_to_catalogue_records
from api.profile_store import ProfileStore
from api.seed import seed_demo_users
from api.service import DominariaService
from src.models.content import build_graph_matrix, build_semantic_matrix
from src.models.hybrid import fuse_hybrid_matrices
from src.models.item_scoring import GameMatrix, build_franchise_map


def _make_test_service() -> DominariaService:
    cat_df = pd.DataFrame(
        [
            {
                "igdb_id": 7334,
                "name": "Bloodborne",
                "slug": "bloodborne",
                "release_year": 2015,
                "platforms": ["PS4"],
                "primary_case_format": "ps4",
                "cover_url": "https://images.igdb.com/bb.jpg",
                "genres": ["Role-playing (RPG)", "Adventure"],
                "themes": ["Horror", "Fantasy"],
                "keywords": ["souls-like", "gothic", "boss fight"],
                "franchises": ["Bloodborne"],
                "developers": ["FromSoftware"],
                "publishers": ["Sony"],
                "game_modes": ["Single player"],
                "player_perspectives": ["Third person"],
                "summary": "Gothic horror action RPG set in the cursed city of Yharnam.",
                "storyline": "",
                "critic_score": 92.0,
                "community_score": 93.0,
                "total_score": 92.5,
                "rating_count": 2500,
                "total_rating_count": 2600,
                "similar_ids": [2155, 2207],
                "steam_appid": None,
                "youtube_video_id": "G203e1HhixY",
                "badges": ["GOTY 2015", "Critic's Choice", "Player's Choice"],
            },
            {
                "igdb_id": 2155,
                "name": "Dark Souls",
                "slug": "dark-souls",
                "release_year": 2011,
                "platforms": ["PS4", "PS3", "SWITCH", "PC"],
                "primary_case_format": "ps3",
                "cover_url": "https://images.igdb.com/ds.jpg",
                "genres": ["Role-playing (RPG)", "Adventure"],
                "themes": ["Fantasy", "Action"],
                "keywords": ["souls-like", "boss fight", "dark"],
                "franchises": ["Dark Souls"],
                "developers": ["FromSoftware"],
                "publishers": ["Bandai Namco"],
                "game_modes": ["Single player"],
                "player_perspectives": ["Third person"],
                "summary": "Dark fantasy action RPG through Lordran with iconic boss battles.",
                "storyline": "",
                "critic_score": 89.0,
                "community_score": 91.0,
                "total_score": 90.0,
                "rating_count": 2200,
                "total_rating_count": 2300,
                "similar_ids": [7334, 2207],
                "steam_appid": 570940,
                "youtube_video_id": "o1780AqAa20",
                "badges": ["Player's Choice"],
            },
            {
                "igdb_id": 2207,
                "name": "Shadow of the Colossus",
                "slug": "shadow-of-the-colossus",
                "release_year": 2005,
                "platforms": ["PS2", "PS3", "PS4"],
                "primary_case_format": "ps2",
                "cover_url": "https://images.igdb.com/sotc.jpg",
                "genres": ["Adventure", "Puzzle"],
                "themes": ["Fantasy", "Action"],
                "keywords": ["colossus", "atmospheric", "boss fight"],
                "franchises": ["Team Ico"],
                "developers": ["Team Ico"],
                "publishers": ["Sony"],
                "game_modes": ["Single player"],
                "player_perspectives": ["Third person"],
                "summary": "Atmospheric journey riding across forbidden lands to topple sixteen colossi.",
                "storyline": "",
                "critic_score": 91.0,
                "community_score": 92.0,
                "total_score": 91.5,
                "rating_count": 1500,
                "total_rating_count": 1550,
                "similar_ids": [7334, 2155],
                "steam_appid": None,
                "youtube_video_id": "pdZQ98mWeto",
                "badges": ["GOTY 2005", "Critic's Choice", "Player's Choice"],
            },
            {
                "igdb_id": 1077,
                "name": "Super Mario Galaxy",
                "slug": "super-mario-galaxy",
                "release_year": 2007,
                "platforms": ["WII", "SWITCH"],
                "primary_case_format": "wii",
                "cover_url": "https://images.igdb.com/smg.jpg",
                "genres": ["Platform", "Adventure"],
                "themes": ["Fantasy", "Kids"],
                "keywords": ["gravity", "stars", "3d platformer"],
                "franchises": ["Mario"],
                "developers": ["Nintendo EAD"],
                "publishers": ["Nintendo"],
                "game_modes": ["Single player"],
                "player_perspectives": ["Third person"],
                "summary": "Cosmic 3D platformer jumping across spherical planets collecting Power Stars.",
                "storyline": "",
                "critic_score": 97.0,
                "community_score": 92.0,
                "total_score": 94.5,
                "rating_count": 1700,
                "total_rating_count": 1750,
                "similar_ids": [1074],
                "steam_appid": None,
                "youtube_video_id": "rmN8DHZYqcE",
                "badges": ["GOTY 2007", "Critic's Choice", "Player's Choice"],
            },
            {
                "igdb_id": 1074,
                "name": "Super Mario 64",
                "slug": "super-mario-64",
                "release_year": 1996,
                "platforms": ["N64", "DS", "SWITCH"],
                "primary_case_format": "n64",
                "cover_url": "https://images.igdb.com/sm64.jpg",
                "genres": ["Platform", "Adventure"],
                "themes": ["Fantasy", "Kids"],
                "keywords": ["3d platformer", "stars", "castle"],
                "franchises": ["Mario"],
                "developers": ["Nintendo EAD"],
                "publishers": ["Nintendo"],
                "game_modes": ["Single player"],
                "player_perspectives": ["Third person"],
                "summary": "Landmark 3D platformer leaping into castle paintings for Power Stars.",
                "storyline": "",
                "critic_score": 94.0,
                "community_score": 90.0,
                "total_score": 92.0,
                "rating_count": 1900,
                "total_rating_count": 1950,
                "similar_ids": [1077],
                "steam_appid": None,
                "youtube_video_id": "8Fk5sRwbEWI",
                "badges": ["Critic's Choice", "Player's Choice"],
            },
        ]
    )
    gids = cat_df["igdb_id"].to_numpy(dtype=np.int64)
    B_sem = build_semantic_matrix(cat_df, topk_neighbors=4, use_neural=False)
    B_graph = build_graph_matrix(cat_df, topk_neighbors=4)
    B_hyb, stats = fuse_hybrid_matrices(catalog_game_ids=gids, B_sem=B_sem, B_graph=B_graph)

    records = dataframe_to_catalogue_records(cat_df)
    gm = GameMatrix(
        B=B_hyb,
        idx_to_game=gids,
        franchise_by_game=build_franchise_map(cat_df["igdb_id"].tolist(), cat_df["franchises"].tolist()),
    )
    bundle = ServingBundle(
        manifest={"model_version": "v1.0-test", "has_collaborative": False, "fusion_stats": stats},
        catalogue=records,
        popular_ids=[7334, 2155, 1074, 1077, 2207],
        popular_scores={7334: 95.0, 2155: 92.0, 1074: 91.0, 1077: 90.0, 2207: 89.0},
        game_matrix=gm,
    )
    return DominariaService(
        bundle,
        moods={
            "oscuro": {"genres": ["Role-playing (RPG)"], "themes": ["Horror"]},
            "plataformas": {"genres": ["Platform"], "themes": ["Kids"]},
        },
        min_popular_ratings=10,
    )


@pytest.fixture()
def client(tmp_path: Path):
    store = ProfileStore(tmp_path / "test_dominaria.db")
    svc = _make_test_service()
    app = create_app(service=svc, profile_store=store, web_dir=None, seed_demo=False)
    with TestClient(app) as c:
        yield c, store


def test_supabase_postgres_url_normalization():
    assert resolve_database_url("postgres://u:p@host:6543/postgres").startswith("postgresql+psycopg://")
    assert resolve_database_url("postgresql://u:p@host:6543/postgres").startswith("postgresql+psycopg://")
    assert resolve_database_url("sqlite:///var/test.db") == "sqlite:///var/test.db"


def test_meta_catalogue_and_similar_endpoints(client):
    c, _ = client
    r = c.get("/health")
    assert r.status_code == 200
    assert r.json()["project"] == "DOMINARIA"

    assert len(c.get("/platforms").json()["platforms"]) >= 5
    assert "Platform" in c.get("/genres").json()["genres"]
    assert "oscuro" in c.get("/moods").json()["moods"]
    assert c.get("/tiers").json()["tiers"][0]["label"] == "S+"

    # Filter catalogue by platform + decade + badge
    res = c.get("/games", params={"platform": ["PS2"], "decade": 2000, "badge": "GOTY"})
    assert res.status_code == 200
    assert [g["game_id"] for g in res.json()["games"]] == [2207]

    # Single game detail & similar games
    detail = c.get("/games/7334")
    assert detail.status_code == 200
    assert detail.json()["name"] == "Bloodborne"
    assert detail.json()["my_entry"] is None

    sims = c.get("/games/7334/similar", params={"n": 2})
    assert sims.status_code == 200
    assert len(sims.json()["similar"]) == 2
    assert c.get("/games/999999").status_code == 404


def test_auth_profile_50_50_diary_stats_and_backup_export(client):
    c, _ = client

    # Signup
    s = c.post(
        "/auth/signup",
        json={"username": "tiziano_test", "password": "secret123", "display_name": "Tizi"},
    )
    assert s.status_code == 201
    token = s.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Duplicate username -> 409
    dup = c.post("/auth/signup", json={"username": "tiziano_test", "password": "secret123"})
    assert dup.status_code == 409

    # Set owned consoles & favorite genres (editable anytime)
    assert c.put("/me/platforms", json={"platforms": ["PS4", "PS2", "Nintendo Switch"]}, headers=headers).json()[
        "owned_platforms"
    ] == ["PS4", "PS2", "SWITCH"]
    assert c.put("/me/genres", json={"genres": ["Role-playing (RPG)", "Adventure"]}, headers=headers).json()[
        "favourite_genres"
    ] == ["Role-playing (RPG)", "Adventure"]

    # Reject half-filled 50/50 score
    bad = c.put("/me/games/7334", json={"status": "Completado", "objective_score": 90}, headers=headers)
    assert bad.status_code == 422

    # Save Bloodborne (50/50 -> 96.0 -> S) and Shadow of the Colossus (92.0 -> S-) and Dark Souls (Pendiente)
    g1 = c.put(
        "/me/games/7334",
        json={
            "status": "100%",
            "platform": "PS4",
            "objective_score": 94,
            "subjective_score": 98,
            "hours_played": 88.5,
            "tagline": "Obra maestra gótica",
            "finished_at": "2026-10-12",
        },
        headers=headers,
    )
    assert g1.status_code == 200
    assert g1.json()["final_score"] == 96.0
    assert g1.json()["tier"] == "S"
    assert g1.json()["case_format"] == "ps4"

    g2 = c.put(
        "/me/games/2207",
        json={"status": "Completado", "platform": "PS2", "objective_score": 90, "subjective_score": 94, "hours_played": 16},
        headers=headers,
    )
    assert g2.status_code == 200 and g2.json()["tier"] == "S-"

    g3 = c.put("/me/games/2155", json={"status": "Pendiente", "platform": "PS4"}, headers=headers)
    assert g3.status_code == 200 and g3.json()["final_score"] is None

    # Profile reflects platforms, genres, game count, and rated count
    me = c.get("/me", headers=headers).json()
    assert me["owned_platforms"] == ["PS4", "PS2", "SWITCH"]
    assert me["n_games"] == 3
    assert me["n_rated"] == 2

    # Onboarding excludes saved games and matches owned consoles
    ob = c.get("/onboarding/games", headers=headers).json()["games"]
    assert all(g["game_id"] not in {7334, 2207, 2155} for g in ob)

    # Backlog mode ranks the user's Pendiente game (Dark Souls 2155) with explanation!
    backlog = c.post("/recommend", json={"mode": "backlog", "n": 5}, headers=headers)
    assert backlog.status_code == 200
    b_recs = backlog.json()["recommendations"]
    assert [r["game_id"] for r in b_recs] == [2155]
    assert "Porque le pusiste" in (b_recs[0]["because_text"] or "")

    # Stats per console & tier distribution
    stats = c.get("/me/stats", headers=headers).json()
    assert stats["total_games"] == 3
    assert stats["rated_games"] == 2
    assert stats["avg_final"] == 94.0
    assert stats["tier_distribution"]["S"] == 1
    assert stats["tier_distribution"]["S-"] == 1
    ps4_stat = next(x for x in stats["consoles"] if x["platform"] == "PS4")
    assert ps4_stat["total_games"] == 2 and ps4_stat["avg_final"] == 96.0

    # Export backups (JSON + CSV)
    exp_json = c.get("/me/export", params={"format": "json"}, headers=headers)
    assert exp_json.status_code == 200 and len(exp_json.json()["games"]) == 3
    exp_csv = c.get("/me/export", params={"format": "csv"}, headers=headers)
    assert exp_csv.status_code == 200 and "Bloodborne" in exp_csv.text

    # Delete entry & logout revokes session
    assert c.delete("/me/games/2155", headers=headers).status_code == 204
    assert c.post("/auth/logout", headers=headers).status_code == 204
    assert c.get("/me", headers=headers).status_code == 401


def test_guest_recommend_and_demo_member_reset(tmp_path: Path):
    store = ProfileStore(tmp_path / "demo.db")
    seed_demo_users(store)
    svc = _make_test_service()
    app = create_app(service=svc, profile_store=store, web_dir=None, seed_demo=False)

    with TestClient(app) as c:
        # Guest recommendation returns popular fallback filtered by console
        guest = c.post("/recommend", json={"n": 3, "platforms": ["WII", "N64"]})
        assert guest.status_code == 200
        assert guest.json()["personalized"] is False
        assert all(any(p in ("WII", "N64") for p in r["platforms"]) for r in guest.json()["recommendations"])

        # Reject genre + mood together
        bad = c.post("/recommend", json={"genre": "Platform", "mood": "oscuro"})
        assert bad.status_code == 422

        # Demo cards list & passwordless login
        demos = c.get("/auth/demo-users").json()["demo_users"]
        assert len(demos) == 4
        demo_login = c.post("/auth/demo", json={"demo_id": "kaito"})
        assert demo_login.status_code == 200
        headers = {"Authorization": f"Bearer {demo_login.json()['token']}"}

        # Mutate kaito's card, then logout -> resets cleanly back to demo_seed.json
        c.put("/me/card", json={"display_name": "Kaito Modificado"}, headers=headers)
        assert c.get("/me", headers=headers).json()["display_name"] == "Kaito Modificado"
        assert c.post("/auth/logout", headers=headers).status_code == 204
        relogin = c.post("/auth/demo", json={"demo_id": "kaito"}).json()
        assert relogin["user"]["display_name"] == "Kaito"
