"""Seed and reset passwordless DOMINARIA demo members from `web/demo/demo_seed.json`."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from api.profile_store import Account, ProfileStore

DEFAULT_SEED_PATH = Path(__file__).resolve().parent.parent / "web" / "demo" / "demo_seed.json"


def seed_path(custom: Optional[Path | str] = None) -> Path:
    return Path(custom) if custom is not None else DEFAULT_SEED_PATH


def load_demo_seed(path: Optional[Path | str] = None) -> List[Dict[str, Any]]:
    target = seed_path(path)
    if not target.is_file():
        return []
    data = json.loads(target.read_text(encoding="utf-8"))
    members = data.get("members") if isinstance(data, dict) else []
    return members if isinstance(members, list) else []


def seed_demo_users(store: ProfileStore, path: Optional[Path | str] = None) -> List[Account]:
    members = load_demo_seed(path)
    if not members:
        return []
    accounts: List[Account] = []
    keep_ids: List[str] = []
    for m in members:
        demo_id = str(m["id"])
        keep_ids.append(demo_id)
        acc = store.upsert_demo_user(
            demo_id,
            name=str(m.get("display_name") or demo_id),
            tagline=str(m.get("tagline") or ""),
            card_style=str(m.get("card_style") or "obsidian"),
            avatar=str(m.get("avatar") or "controller"),
            member_no=m.get("member_no"),
            since=m.get("since"),
            owned_platforms=m.get("owned_platforms") or [],
            favourite_genres=m.get("favourite_genres") or [],
            games=m.get("games") or [],
        )
        accounts.append(acc)
    store.remove_demo_users_except(keep_ids)
    return accounts


def reset_demo_user(
    store: ProfileStore, demo_id: str, path: Optional[Path | str] = None
) -> Optional[Account]:
    for m in load_demo_seed(path):
        if str(m.get("id")) == str(demo_id):
            return store.upsert_demo_user(
                demo_id,
                name=str(m.get("display_name") or demo_id),
                tagline=str(m.get("tagline") or ""),
                card_style=str(m.get("card_style") or "obsidian"),
                avatar=str(m.get("avatar") or "controller"),
                member_no=m.get("member_no"),
                since=m.get("since"),
                owned_platforms=m.get("owned_platforms") or [],
                favourite_genres=m.get("favourite_genres") or [],
                games=m.get("games") or [],
            )
    return None
