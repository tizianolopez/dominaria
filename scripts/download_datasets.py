"""Download public collaborative video game review datasets for DOMINARIA Fase 1.

Downloads Amazon Reviews 2023 · Video_Games (UCSD McAuley Lab, 4.55M reviews, 1996-2023)
directly into `data/raw/` with progress bars and atomic temp-file writes.

Usage:
    python scripts/download_datasets.py --amazon
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Dict

import requests
from tqdm import tqdm

AMAZON_FILES: Dict[str, str] = {
    "meta_Video_Games.jsonl.gz": (
        "https://mcauleylab.ucsd.edu/public_datasets/data/amazon_2023/raw/"
        "meta_categories/meta_Video_Games.jsonl.gz"
    ),
    "Video_Games.jsonl.gz": (
        "https://mcauleylab.ucsd.edu/public_datasets/data/amazon_2023/raw/"
        "review_categories/Video_Games.jsonl.gz"
    ),
}


def download_file(url: str, dest: Path, force: bool = False) -> Path:
    """Stream-download `url` into `dest` with tqdm progress and safe atomic rename."""
    if dest.exists() and not force:
        size_mb = dest.stat().st_size / (1024 * 1024)
        print(f"[skip] {dest} already exists ({size_mb:.1f} MB). Pass --force to re-download.")
        return dest

    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")

    with requests.get(url, stream=True, timeout=60) as resp:
        resp.raise_for_status()
        total = int(resp.headers.get("Content-Length", 0))
        with open(tmp, "wb") as fh, tqdm(
            total=total if total > 0 else None,
            unit="B",
            unit_scale=True,
            unit_divisor=1024,
            desc=dest.name,
        ) as bar:
            for chunk in resp.iter_content(chunk_size=1 << 20):
                if chunk:
                    fh.write(chunk)
                    bar.update(len(chunk))

    tmp.replace(dest)
    return dest


def main() -> int:
    parser = argparse.ArgumentParser(description="Download public datasets for DOMINARIA Fase 1.")
    parser.add_argument("--output-dir", type=Path, default=Path("data/raw"))
    parser.add_argument("--amazon", action="store_true", help="Download Amazon Reviews 2023 Video Games.")
    parser.add_argument("--force", action="store_true", help="Overwrite already-downloaded files.")
    args = parser.parse_args()

    if not args.amazon:
        args.amazon = True

    if args.amazon:
        for filename, url in AMAZON_FILES.items():
            download_file(url, args.output_dir / filename, force=args.force)

    print("Done! Next step: run `python -m src.data.collaborative` after `python -m src.data.igdb`.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
