"""Reproducible studio-photo -> lightweight .glb pipeline for DOMINARIA 3D consoles.

Downloads a clean studio reference photograph (Wikimedia Commons by default), isolates
and frames the hardware onto a square studio canvas, calls a public Hugging Face
Image-to-3D Space (Hunyuan3D-2.1 / Hunyuan3D-2 / TRELLIS via `gradio_client`, using
optional `HF_TOKEN` from environment or `.env`), and optimizes the resulting `.glb`
to `<= 5,000` triangles and `<= 600 KB` with upright `+Z` front orientation and
downscaled PBR textures ready for Three.js `GLTFLoader`.

Usage:
    python scripts/generate_console_glb.py --console ps5
    HF_TOKEN=hf_xxx python scripts/generate_console_glb.py --console ps5 --max-tris 4500
"""
from __future__ import annotations

import argparse
import io
import os
from pathlib import Path
import shutil
import sys
import tempfile
from typing import Any, Dict, List, Optional, Tuple

from dotenv import load_dotenv
import httpx
import numpy as np
from PIL import Image, ImageDraw
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
import trimesh

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT_DIR = REPO_ROOT / "web" / "assets" / "models" / "consoles"
USER_AGENT = "DominariaMuseumBot/1.0 (https://github.com/dominaria; educational 3D museum)"

# Curated Wikimedia Commons studio references per console code.
# Optional `mask_polygons` erase co-pictured accessories (e.g., DualSense controller) in normalized coords.
CONSOLE_SOURCES: Dict[str, Dict[str, Any]] = {
    "ps5": {
        "name": "PlayStation 5",
        "url": "https://upload.wikimedia.org/wikipedia/commons/0/03/PS5DigitalEdition.png",
        # Cleanly isolate the PS5 console (removing the co-pictured DualSense on the bottom-left).
        "crop_box": (0.50, 0.00, 1.00, 0.93),
        "mask_polygons": [
            [(0.00, 0.72), (0.26, 0.72), (0.26, 1.00), (0.00, 1.00)],
        ],
        # TRELLIS aligns this 3/4 reference with front facing +X; -90° around Y turns front cleanly to +Z.
        "rot_y_deg": -90.0,
    },
    "ps5_disc": {
        "name": "PlayStation 5 Disc Edition",
        "url": "https://upload.wikimedia.org/wikipedia/commons/1/1b/PlayStation_5_and_DualSense_with_transparent_background.png",
        "crop_box": (0.28, 0.06, 0.72, 0.88),
        "mask_polygons": [
            [(0.00, 0.82), (1.00, 0.82), (1.00, 1.00), (0.00, 1.00)],
        ],
        "rot_y_deg": 0.0,
    },
}


def download_reference_image(url: str, dest: Path) -> Path:
    """Download a reference photo with a clean Wikimedia-compliant User-Agent."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    with httpx.Client(timeout=30.0, headers={"User-Agent": USER_AGENT}, follow_redirects=True) as client:
        resp = client.get(url)
        resp.raise_for_status()
        dest.write_bytes(resp.content)
    return dest


def prepare_studio_input(
    src_path: Path,
    out_path: Path,
    *,
    crop_box: Optional[Tuple[float, float, float, float]] = None,
    mask_polygons: Optional[List[List[Tuple[float, float]]]] = None,
    canvas_size: int = 1024,
) -> Path:
    """Isolate the console cleanly on a padded square studio canvas for Image-to-3D."""
    img = Image.open(src_path).convert("RGBA")
    w, h = img.size

    if crop_box is not None:
        x0, y0, x1, y1 = crop_box
        img = img.crop((int(w * x0), int(h * y0), int(w * x1), int(h * y1)))
        w, h = img.size

    if mask_polygons:
        alpha = img.getchannel("A")
        draw = ImageDraw.Draw(alpha)
        for poly in mask_polygons:
            pts = [(int(px * w), int(py * h)) for px, py in poly]
            draw.polygon(pts, fill=0)
        img.putalpha(alpha)

    # Trim transparent padding around the isolated console.
    bbox = img.getbbox()
    if bbox is not None:
        img = img.crop(bbox)

    # Fit comfortably inside 84% of a clean white studio square so rembg / reconstruction stays crisp.
    inner = int(canvas_size * 0.84)
    scale = min(inner / max(img.width, 1), inner / max(img.height, 1))
    nw = max(1, int(round(img.width * scale)))
    nh = max(1, int(round(img.height * scale)))
    resized = img.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (canvas_size, canvas_size), (255, 255, 255, 255))
    ox = (canvas_size - nw) // 2
    oy = (canvas_size - nh) // 2
    canvas.paste(resized, (ox, oy), resized)
    canvas.convert("RGB").save(out_path, format="PNG")
    return out_path


def _extract_glb_path(result: Any) -> Optional[Path]:
    """Recursively locate a generated `.glb` file path inside a Gradio prediction response."""
    if isinstance(result, str):
        p = Path(result)
        if p.suffix.lower() == ".glb" and p.is_file():
            return p
        return None
    if isinstance(result, dict):
        for key in ("value", "path", "url", "name"):
            if key in result:
                found = _extract_glb_path(result[key])
                if found is not None:
                    return found
        for val in result.values():
            found = _extract_glb_path(val)
            if found is not None:
                return found
    if isinstance(result, (list, tuple)):
        # Prefer textured output (often the second File output in Hunyuan3D `/generation_all`).
        for item in reversed(result):
            found = _extract_glb_path(item)
            if found is not None:
                return found
    return None


def generate_via_hf_spaces(
    image_path: Path,
    *,
    hf_token: Optional[str] = None,
    spaces: Optional[List[str]] = None,
) -> Tuple[Path, str]:
    """Attempt Image-to-3D generation against public Hugging Face Spaces (no auth bypass)."""
    from gradio_client import Client, handle_file

    candidates = spaces or [
        "trellis-community/TRELLIS",
        "tencent/Hunyuan3D-2.1",
        "tencent/Hunyuan3D-2",
    ]
    errors: List[str] = []

    for space_id in candidates:
        print(f"[hf] Trying Space: {space_id} ...")
        try:
            client = Client(space_id, token=hf_token or None, verbose=False)
            if space_id == "trellis-community/TRELLIS":
                try:
                    client.predict(api_name="/start_session")
                except Exception:
                    pass
                pre = client.predict(
                    image=handle_file(str(image_path)),
                    api_name="/preprocess_image",
                )
                pre_img = pre if isinstance(pre, str) else str(image_path)
                res = client.predict(
                    image=handle_file(pre_img),
                    multiimages=[],
                    seed=42,
                    ss_guidance_strength=7.5,
                    ss_sampling_steps=12,
                    slat_guidance_strength=3.0,
                    slat_sampling_steps=12,
                    multiimage_algo="stochastic",
                    mesh_simplify=0.98,
                    texture_size=512,
                    api_name="/generate_and_extract_glb",
                )
            elif space_id == "tencent/Hunyuan3D-2.1":
                res = client.predict(
                    image=handle_file(str(image_path)),
                    mv_image_front=None,
                    mv_image_back=None,
                    mv_image_left=None,
                    mv_image_right=None,
                    steps=24,
                    guidance_scale=5.0,
                    seed=42,
                    octree_resolution=256,
                    check_box_rembg=True,
                    num_chunks=8000,
                    randomize_seed=False,
                    api_name="/generation_all",
                )
            else:
                res = client.predict(
                    caption="",
                    image=handle_file(str(image_path)),
                    mv_image_front=None,
                    mv_image_back=None,
                    mv_image_left=None,
                    mv_image_right=None,
                    steps=24,
                    guidance_scale=5.0,
                    seed=42,
                    octree_resolution=256,
                    check_box_rembg=True,
                    num_chunks=8000,
                    randomize_seed=False,
                    api_name="/generation_all",
                )

            glb_path = _extract_glb_path(res)
            if glb_path is not None:
                print(f"[hf] Generated GLB from {space_id}: {glb_path}")
                return glb_path, space_id
            errors.append(f"{space_id}: returned no .glb path ({type(res).__name__})")
        except Exception as exc:
            msg = f"{space_id}: {type(exc).__name__}: {exc}"
            print(f"[hf] Failed -> {msg[:240]}")
            errors.append(msg)

    raise RuntimeError("All Hugging Face Image-to-3D Spaces failed:\n  - " + "\n  - ".join(errors))


def _downscale_pil_image(im: Optional[Image.Image], max_dim: int, *, jpeg_quality: int = 84) -> Optional[Image.Image]:
    if im is None:
        return None
    if max(im.size) > max_dim:
        im = im.copy()
        im.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
    # Re-encode opaque RGB textures as JPEG bytes wrapped back into PIL so glTF stores compact JPEG buffers.
    if im.mode in ("RGB", "L"):
        buf = io.BytesIO()
        im.convert("RGB").save(buf, format="JPEG", quality=jpeg_quality, optimize=True)
        buf.seek(0)
        reloaded = Image.open(buf)
        reloaded.load()
        return reloaded
    return im


def _simplify_textured_mesh(mesh: trimesh.Trimesh, target_faces: int) -> trimesh.Trimesh:
    """Decimate mesh to <= target_faces while strictly preserving UV chart islands & PBR textures."""
    if len(mesh.faces) <= target_faces:
        return mesh

    orig_verts = np.asarray(mesh.vertices, dtype=np.float64)
    has_uv = hasattr(mesh.visual, "uv") and mesh.visual.uv is not None and len(mesh.visual.uv) == len(orig_verts)
    orig_uv = np.asarray(mesh.visual.uv, dtype=np.float64) if has_uv else None
    orig_mat = getattr(mesh.visual, "material", None)

    if not has_uv or orig_uv is None:
        simplified = mesh.simplify_quadric_decimation(face_count=int(target_faces))
        if orig_mat is not None and hasattr(simplified.visual, "material"):
            simplified.visual.material = orig_mat
        return simplified

    # Separate UV islands by UV-space triangle edge adjacency (so white side plates NEVER bleed into black core!).
    faces_arr = np.asarray(mesh.faces, dtype=np.int64)
    n_faces = len(faces_arr)
    uv_q = np.round(orig_uv * 2048.0).astype(np.int64)
    edge_to_face: Dict[Tuple[int, int, int, int], int] = {}
    rows_g: List[int] = []
    cols_g: List[int] = []
    for fi, (a, b, c) in enumerate(faces_arr):
        for u_idx, v_idx in ((a, b), (b, c), (c, a)):
            p0 = (int(uv_q[u_idx, 0]), int(uv_q[u_idx, 1]))
            p1 = (int(uv_q[v_idx, 0]), int(uv_q[v_idx, 1]))
            ekey = (p0[0], p0[1], p1[0], p1[1]) if p0 <= p1 else (p1[0], p1[1], p0[0], p0[1])
            prev = edge_to_face.get(ekey)
            if prev is None:
                edge_to_face[ekey] = fi
            else:
                rows_g.extend((prev, fi))
                cols_g.extend((fi, prev))

    adj = csr_matrix((np.ones(len(rows_g), dtype=np.int8), (rows_g, cols_g)), shape=(n_faces, n_faces))
    n_comp, labels = connected_components(adj, directed=False)

    all_v: List[np.ndarray] = []
    all_f: List[np.ndarray] = []
    all_uv: List[np.ndarray] = []
    v_offset = 0

    for cid in range(n_comp):
        f_idx = np.nonzero(labels == cid)[0]
        nf = len(f_idx)
        if nf == 0:
            continue
        sub_faces_global = faces_arr[f_idx]
        uniq_v, inv = np.unique(sub_faces_global, return_inverse=True)
        sub_orig_v = orig_verts[uniq_v]
        sub_orig_uv = orig_uv[uniq_v]
        sub_faces_local = inv.reshape(-1, 3)

        sub_target = max(4, int(round(target_faces * (nf / max(n_faces, 1)))))
        if nf > sub_target and nf > 16:
            sub_mesh = trimesh.Trimesh(vertices=sub_orig_v, faces=sub_faces_local, process=False)
            dec = sub_mesh.simplify_quadric_decimation(face_count=sub_target)
            if len(dec.faces) > 0 and len(dec.vertices) > 0:
                tree = cKDTree(sub_orig_v)
                _, idx = tree.query(np.asarray(dec.vertices, dtype=np.float64))
                v_out = np.asarray(dec.vertices, dtype=np.float64)
                f_out = np.asarray(dec.faces, dtype=np.int64)
                uv_out = sub_orig_uv[idx]
            else:
                v_out = sub_orig_v
                f_out = sub_faces_local
                uv_out = sub_orig_uv
        else:
            v_out = sub_orig_v
            f_out = sub_faces_local
            uv_out = sub_orig_uv

        all_v.append(v_out)
        all_f.append(f_out + v_offset)
        all_uv.append(uv_out)
        v_offset += len(v_out)

    merged_v = np.vstack(all_v)
    merged_f = np.vstack(all_f)
    merged_uv = np.vstack(all_uv)
    out = trimesh.Trimesh(vertices=merged_v, faces=merged_f, process=False)
    out.visual = trimesh.visual.TextureVisuals(uv=merged_uv, material=orig_mat)
    return out


def _decimate_with_pymeshlab(raw_glb: Path, target_faces: int) -> Optional[Tuple[np.ndarray, np.ndarray, np.ndarray]]:
    """Use MeshLab's UV-seam-aware quadric edge collapse with texture if pymeshlab is available."""
    try:
        import pymeshlab
    except ImportError:
        return None

    ms = pymeshlab.MeshSet()
    ms.load_new_mesh(str(raw_glb))
    cur = ms.current_mesh()
    if cur.face_number() <= target_faces or not cur.has_wedge_tex_coord():
        return None

    ms.meshing_decimation_quadric_edge_collapse_with_texture(
        targetfacenum=int(target_faces),
        preserveboundary=False,
        boundaryweight=2.0,
        preservenormal=True,
        planarquadric=True,
        extratcoordw=2.0,
        qualitythr=0.5,
    )
    m = ms.current_mesh()
    verts = m.vertex_matrix()
    faces = m.face_matrix()
    w_uv = m.wedge_tex_coord_matrix()

    # Deduplicate (vertex_idx, quantized_uv) wedges cleanly so every UV island seam stays sharp.
    flat_v = faces.reshape(-1)
    uv_q = np.round(w_uv * 4096.0).astype(np.int64)
    keys = np.column_stack([flat_v, uv_q])
    _, uniq_idx, inv = np.unique(keys, axis=0, return_index=True, return_inverse=True)
    new_verts = np.asarray(verts[flat_v[uniq_idx]], dtype=np.float64)
    new_uv = np.asarray(w_uv[uniq_idx], dtype=np.float64)
    new_faces = inv.reshape(-1, 3).astype(np.int64)
    return new_verts, new_faces, new_uv


def optimize_glb(
    raw_glb: Path,
    out_glb: Path,
    *,
    max_tris: int = 4800,
    max_kb: int = 600,
    tex_size: int = 512,
    rot_y_deg: float = 0.0,
) -> Dict[str, Any]:
    """Decimate, bake upright +Z front orientation (Y-up, floor at Y=0), compress textures, and save `.glb`."""
    loaded = trimesh.load(str(raw_glb), force="scene", process=False)
    scene = loaded if isinstance(loaded, trimesh.Scene) else trimesh.Scene(loaded)

    meshes = [g for g in scene.geometry.values() if isinstance(g, trimesh.Trimesh)]
    if not meshes:
        raise RuntimeError(f"No triangle meshes found inside {raw_glb}")

    total_orig_faces = sum(len(m.faces) for m in meshes)
    out_scene = trimesh.Scene()

    # Prefer MeshLab's UV-preserving QEM decimation for single-mesh textured models (TRELLIS / Hunyuan3D).
    ml_result = (
        _decimate_with_pymeshlab(raw_glb, max_tris)
        if len(meshes) == 1 and total_orig_faces > max_tris
        else None
    )

    if ml_result is not None:
        new_verts, new_faces, new_uv = ml_result
        orig_mat = getattr(meshes[0].visual, "material", None)
        dec_mesh = trimesh.Trimesh(vertices=new_verts, faces=new_faces, process=False)
        dec_mesh.visual = trimesh.visual.TextureVisuals(uv=new_uv, material=orig_mat)
        out_scene.add_geometry(dec_mesh, node_name="console", geom_name="console")
    else:
        ratio = min(1.0, max_tris / max(total_orig_faces, 1))
        for node_name in scene.graph.nodes_geometry:
            xform, geom_name = scene.graph[node_name]
            geom = scene.geometry.get(geom_name)
            if not isinstance(geom, trimesh.Trimesh):
                continue
            m = geom.copy()
            m.apply_transform(xform)
            if ratio < 1.0:
                target = max(120, int(len(m.faces) * ratio))
                m = _simplify_textured_mesh(m, target)
            out_scene.add_geometry(m, node_name=node_name, geom_name=geom_name)

    # Bake Y rotation & floor centering directly into vertex arrays so geometry is canonical identity-transform!
    rot_m = (
        trimesh.transformations.rotation_matrix(np.deg2rad(rot_y_deg), [0, 1, 0])
        if abs(rot_y_deg) > 0.01
        else None
    )
    if rot_m is not None:
        for geom in out_scene.geometry.values():
            if isinstance(geom, trimesh.Trimesh):
                geom.apply_transform(rot_m)

    all_v = np.vstack([g.vertices for g in out_scene.geometry.values() if isinstance(g, trimesh.Trimesh)])
    bmin = all_v.min(axis=0)
    bmax = all_v.max(axis=0)
    shift = np.array([-0.5 * (bmin[0] + bmax[0]), -bmin[1], -0.5 * (bmin[2] + bmax[2])], dtype=np.float64)
    for geom in out_scene.geometry.values():
        if isinstance(geom, trimesh.Trimesh):
            geom.vertices = np.asarray(geom.vertices, dtype=np.float64) + shift

    # Downscale embedded PBR textures to keep GLB compact and GPU-friendly.
    for tex_cap, jpg_q in [(tex_size, 84), (min(tex_size, 384), 76), (256, 70)]:
        for geom in out_scene.geometry.values():
            mat = getattr(getattr(geom, "visual", None), "material", None)
            if mat is None:
                continue
            for attr in ("baseColorTexture", "image", "metallicRoughnessTexture", "normalTexture", "emissiveTexture"):
                if hasattr(mat, attr):
                    val = getattr(mat, attr)
                    if isinstance(val, Image.Image):
                        setattr(mat, attr, _downscale_pil_image(val, tex_cap, jpeg_quality=jpg_q))

        out_glb.parent.mkdir(parents=True, exist_ok=True)
        glb_bytes = out_scene.export(file_type="glb")
        out_glb.write_bytes(glb_bytes)
        kb = len(glb_bytes) / 1024.0
        if kb <= max_kb:
            break

    final_tris = sum(len(g.faces) for g in out_scene.geometry.values() if isinstance(g, trimesh.Trimesh))
    final_kb = out_glb.stat().st_size / 1024.0
    final_v = np.vstack([g.vertices for g in out_scene.geometry.values() if isinstance(g, trimesh.Trimesh)])
    dims = (final_v.max(axis=0) - final_v.min(axis=0)).tolist()

    return {
        "path": str(out_glb),
        "orig_tris": int(total_orig_faces),
        "final_tris": int(final_tris),
        "size_kb": round(final_kb, 1),
        "dims": [round(float(v), 4) for v in dims],
    }


def main(argv: Optional[List[str]] = None) -> int:
    load_dotenv(REPO_ROOT / ".env")

    parser = argparse.ArgumentParser(description="Generate & optimize a console .glb for DOMINARIA.")
    parser.add_argument("--console", default="ps5", help="Console code (default: ps5)")
    parser.add_argument("--input", type=Path, default=None, help="Optional local reference image path")
    parser.add_argument("--raw-glb", type=Path, default=None, help="Optional local raw .glb to optimize directly")
    parser.add_argument("--output", type=Path, default=None, help="Output .glb path")
    parser.add_argument("--max-tris", type=int, default=4800, help="Maximum triangles (default: 4800)")
    parser.add_argument("--max-kb", type=int, default=600, help="Maximum file size in KB (default: 600)")
    parser.add_argument("--tex-size", type=int, default=512, help="Max texture dimension px (default: 512)")
    parser.add_argument("--rot-y", type=float, default=None, help="Optional Y rotation in degrees to face +Z")
    parser.add_argument("--space", action="append", default=None, help="Specific HF Space(s) to try")
    args = parser.parse_args(argv)

    code = args.console.strip().lower()
    src_cfg = CONSOLE_SOURCES.get(code, {})
    out_glb = args.output or (DEFAULT_OUT_DIR / f"{code.replace('_disc', '')}.glb")
    rot_y = args.rot_y if args.rot_y is not None else float(src_cfg.get("rot_y_deg", 0.0))

    with tempfile.TemporaryDirectory(prefix=f"dom_glb_{code}_") as tmp_str:
        tmp = Path(tmp_str)

        if args.raw_glb is not None:
            raw_glb = args.raw_glb
            source_used = "local-glb"
        else:
            if args.input is not None:
                ref_img = args.input
                studio_img = prepare_studio_input(ref_img, tmp / f"{code}_studio.png")
            else:
                url = src_cfg.get("url")
                if not url:
                    print(f"[error] No built-in studio photo URL for '{code}'. Pass --input <image>.", file=sys.stderr)
                    return 2
                raw_img = download_reference_image(url, tmp / f"{code}_raw.png")
                studio_img = prepare_studio_input(
                    raw_img,
                    tmp / f"{code}_studio.png",
                    crop_box=src_cfg.get("crop_box"),
                    mask_polygons=src_cfg.get("mask_polygons"),
                )

            hf_token = os.getenv("HF_TOKEN") or os.getenv("HUGGINGFACE_TOKEN") or None
            gen_glb, source_used = generate_via_hf_spaces(studio_img, hf_token=hf_token, spaces=args.space)
            raw_glb = tmp / f"{code}_gen.glb"
            shutil.copy2(gen_glb, raw_glb)

        stats = optimize_glb(
            raw_glb,
            out_glb,
            max_tris=args.max_tris,
            max_kb=args.max_kb,
            tex_size=args.tex_size,
            rot_y_deg=rot_y,
        )
        print(f"[done] source={source_used} -> {stats}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
