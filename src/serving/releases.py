"""Download precomputed DOMINARIA serving artifacts from a GitHub Release.

Allows the Render Docker container to boot cleanly with zero S3/DagsHub keys and
< 150 MB RAM by fetching the 5 static files attached to a GitHub Release tag
(e.g. `model-v1`) and verifying every MD5 checksum against `manifest.json`.
"""
from __future__ import annotations

import json
import logging
import os
from pathlib import Path
from typing import Dict, Optional

import httpx

from src.serving.build_artifacts import file_md5

logger = logging.getLogger(__name__)

ARTIFACT_FILES = (
    "manifest.json",
    "catalogue.parquet",
    "popular.parquet",
    "game_B.npz",
    "item_index.parquet",
)


def release_download_url(repo: str, tag: str, filename: str) -> str:
    clean_repo = repo.strip().strip("/")
    clean_tag = tag.strip()
    return f"https://github.com/{clean_repo}/releases/download/{clean_tag}/{filename}"


def verify_local_artifacts(artifacts_dir: Path) -> bool:
    """Return True if all 5 serving files exist and match `manifest.json` MD5 checksums."""
    manifest_path = artifacts_dir / "manifest.json"
    if not manifest_path.exists():
        return False
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return False
    expected: Dict[str, str] = manifest.get("files_md5") or {}
    for name in ARTIFACT_FILES:
        path = artifacts_dir / name
        if not path.exists():
            return False
        if name != "manifest.json" and name in expected:
            if file_md5(path) != expected[name]:
                return False
    return True


def ensure_artifacts_from_github(
    artifacts_dir: Path,
    repo: Optional[str] = None,
    tag: Optional[str] = None,
    timeout: float = 120.0,
) -> Path:
    """Download missing or outdated artifacts from GitHub Releases and verify MD5s."""
    if verify_local_artifacts(artifacts_dir):
        logger.info("Local serving artifacts verified at %s", artifacts_dir)
        return artifacts_dir

    target_repo = (repo or os.getenv("GITHUB_ARTIFACTS_REPO", "")).strip()
    target_tag = (tag or os.getenv("GITHUB_ARTIFACTS_TAG", "model-v1")).strip()
    if not target_repo:
        raise RuntimeError(
            "SERVING_FILES_SOURCE=github requires GITHUB_ARTIFACTS_REPO (e.g. 'username/dominaria')."
        )

    artifacts_dir.mkdir(parents=True, exist_ok=True)
    with httpx.Client(follow_redirects=True, timeout=timeout) as client:
        for name in ARTIFACT_FILES:
            url = release_download_url(target_repo, target_tag, name)
            dest = artifacts_dir / name
            logger.info("Downloading %s -> %s", url, dest)
            with client.stream("GET", url) as resp:
                resp.raise_for_status()
                tmp = dest.with_suffix(dest.suffix + ".tmp")
                with open(tmp, "wb") as out_f:
                    for chunk in resp.iter_bytes(chunk_size=1 << 16):
                        out_f.write(chunk)
                tmp.replace(dest)

    if not verify_local_artifacts(artifacts_dir):
        raise RuntimeError(f"Downloaded artifacts in {artifacts_dir} failed MD5 integrity verification.")
    return artifacts_dir
