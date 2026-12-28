"""Download verified CC0 Poly Haven PBR textures, gallery HDRI, .glb models, and Three.js r152 loaders.

All assets are public domain (CC0) from Poly Haven or MIT from Three.js r152 (unpkg/jsdelivr)
and stored locally under `web/assets/` and `web/vendor/three/` for zero runtime external CDN calls.
"""
from __future__ import annotations

from pathlib import Path
import sys
import httpx

ROOT = Path(__file__).resolve().parent.parent
PBR_DIR = ROOT / "web" / "assets" / "pbr"
MODELS_DIR = ROOT / "web" / "assets" / "models"
HDRI_DIR = ROOT / "web" / "assets" / "hdri"
VENDOR_DIR = ROOT / "web" / "vendor" / "three"

HEADERS = {"User-Agent": "DOMINARIA-Museum-AssetFetcher/1.0 (https://github.com/dominaria)"}

# Real studio-scanned CC0 PBR materials from Poly Haven (1k JPG for fast browser loading!)
PBR_TEXTURES = [
    "herringbone_parquet",
    "black_walnut_veneer_02",
    "brushed_concrete_03",
    "marble_01",
    "beige_wall_002",
]

# Real CC0 3D models (.glb via gltf+bin or direct glb) from Poly Haven (1k textures)
GLB_MODELS = [
    "Television_01",
    "mid_century_lounge_chair",
    "Lantern_01",
    "desk_lamp_arm_01",
    "binder_notebook",
    "gamepad",
]

# Warm indoor museum/gallery HDRI lighting map (1k .hdr)
HDRI_ID = "anniversary_lounge"

# Three.js r152 loaders matching our bundled web/vendor/three/three.module.min.js (0.152.2)
THREE_LOADERS = {
    "GLTFLoader.js": "https://cdn.jsdelivr.net/npm/three@0.152.2/examples/jsm/loaders/GLTFLoader.js",
    "RGBELoader.js": "https://cdn.jsdelivr.net/npm/three@0.152.2/examples/jsm/loaders/RGBELoader.js",
    "BufferGeometryUtils.js": "https://cdn.jsdelivr.net/npm/three@0.152.2/examples/jsm/utils/BufferGeometryUtils.js",
}


def download_file(client: httpx.Client, url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 256:
        print(f"  [skip] {dest.relative_to(ROOT)} ({dest.stat().st_size:,} B)")
        return
    resp = client.get(url, follow_redirects=True)
    resp.raise_for_status()
    dest.write_bytes(resp.content)
    print(f"  [ok]   {dest.relative_to(ROOT)} ({len(resp.content):,} B)")


def fetch_pbr(client: httpx.Client) -> None:
    print("=== 1. Fetching Poly Haven CC0 PBR Textures (1k JPG) ===")
    for asset_id in PBR_TEXTURES:
        meta = client.get(f"https://api.polyhaven.com/files/{asset_id}").json()
        out_dir = PBR_DIR / asset_id
        for map_key, out_name in [
            ("Diffuse", "diff.jpg"),
            ("nor_gl", "nor_gl.jpg"),
            ("Rough", "rough.jpg"),
            ("arm", "arm.jpg"),
        ]:
            block = meta.get(map_key, {}).get("1k", {})
            entry = block.get("jpg") or block.get("png")
            if entry and entry.get("url"):
                ext = ".png" if "png" in block and "jpg" not in block else ".jpg"
                fname = out_name.replace(".jpg", ext)
                download_file(client, entry["url"], out_dir / fname)


def fetch_hdri(client: httpx.Client) -> None:
    print(f"\n=== 2. Fetching Poly Haven CC0 Gallery HDRI ({HDRI_ID}, 1k .hdr) ===")
    meta = client.get(f"https://api.polyhaven.com/files/{HDRI_ID}").json()
    hdr_url = meta.get("hdri", {}).get("1k", {}).get("hdr", {}).get("url")
    if not hdr_url:
        raise RuntimeError(f"No 1k .hdr URL found for {HDRI_ID}")
    download_file(client, hdr_url, HDRI_DIR / f"{HDRI_ID}_1k.hdr")


def fetch_models(client: httpx.Client) -> None:
    print("\n=== 3. Fetching Poly Haven CC0 3D Models (1k glTF + textures) ===")
    for asset_id in GLB_MODELS:
        meta = client.get(f"https://api.polyhaven.com/files/{asset_id}").json()
        gltf_1k = meta.get("gltf", {}).get("1k", {}).get("gltf")
        if not gltf_1k:
            print(f"  [warn] No 1k gltf for {asset_id}, skipping")
            continue
        out_dir = MODELS_DIR / asset_id
        main_url = gltf_1k["url"]
        main_name = Path(main_url).name
        download_file(client, main_url, out_dir / main_name)
        for rel_path, info in (gltf_1k.get("include") or {}).items():
            if info and info.get("url"):
                download_file(client, info["url"], out_dir / rel_path)


def fetch_three_loaders(client: httpx.Client) -> None:
    print("\n=== 4. Fetching Three.js r152 Loaders (patching bare 'three' import to local module) ===")
    for name, url in THREE_LOADERS.items():
        dest = VENDOR_DIR / name
        resp = client.get(url, follow_redirects=True)
        resp.raise_for_status()
        src = resp.text
        # Rewrite bare specifier 'three' and relative '../utils/BufferGeometryUtils.js' to local files!
        src = src.replace("from 'three';", "from './three.module.min.js';")
        src = src.replace('from "three";', 'from "./three.module.min.js";')
        src = src.replace("from '../utils/BufferGeometryUtils.js';", "from './BufferGeometryUtils.js';")
        dest.write_text(src, encoding="utf-8")
        print(f"  [ok]   {dest.relative_to(ROOT)} ({len(src):,} B)")


def main() -> int:
    with httpx.Client(headers=HEADERS, timeout=45.0) as client:
        fetch_three_loaders(client)
        fetch_pbr(client)
        fetch_hdri(client)
        fetch_models(client)
    print("\nAll museum PBR textures, HDRI, GLTF models, and Three.js loaders ready!")
    return 0


if __name__ == "__main__":
    sys.exit(main())
