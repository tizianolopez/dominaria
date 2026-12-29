/*
 * DOMINARIA · Warm Matte Cozy 2600K Boutique Materials & Canvas Signage
 *
 * Calibrated for 60 FPS warm evening ambiance without daylight HDRI glare:
 *   - Matte walnut herringbone parquet (roughness 0.82, no glossy roughnessMap)
 *   - Matte American walnut millwork & fluted salon paneling (roughness 0.78-0.84)
 *   - Matte dark architectural slate tiles for Private Salon (roughness 0.78)
 *   - Lightweight MeshStandardMaterial transparent glass (zero clearcoat overhead)
 *   - Clean dispose() releasing every texture and material
 */
import * as THREE from "../../vendor/three/three.module.min.js";

const texLoader = new THREE.TextureLoader();

function configureTex(tex, repX = 1, repY = 1, isSRGB = true, maxAniso = 8) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = Math.min(8, maxAniso || 4);
  if (isSRGB && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Renders a 2D procedural canvas into a THREE.CanvasTexture.
 */
export function makeCanvasTex(w, h, draw, repX = 1, repY = 1, srgb = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const tex = new THREE.CanvasTexture(c);
  if (repX > 1 || repY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
  }
  tex.anisotropy = 4;
  if (srgb && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Clean architectural brushed-brass & dark-walnut gallery plaque material.
 * Uses refined modern Space Grotesk / Inter lettering with understated restraint.
 */
export function makeBrassPlaqueMat(title, subtitle = "") {
  const tex = makeCanvasTex(512, 112, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#1c1814");
    bg.addColorStop(1, "#14110e");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle single hairline brass inset accent (no ornate double-bordered boxes)
    ctx.strokeStyle = "rgba(207,168,96,0.52)";
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f2e8d4";
    ctx.font = subtitle
      ? '700 28px "Space Grotesk", "Inter", "Plus Jakarta Sans", sans-serif'
      : '700 32px "Space Grotesk", "Inter", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(title, w / 2, subtitle ? h * 0.40 : h * 0.52, w - 48);

    if (subtitle) {
      ctx.fillStyle = "#c8b38c";
      ctx.font = '500 16px "Inter", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(subtitle, w / 2, h * 0.72, w - 48);
    }
  });
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.48,
    metalness: 0.30,
    envMapIntensity: 0.2,
    emissive: new THREE.Color(0xffdfa8),
    emissiveMap: tex,
    emissiveIntensity: 0.14,
  });
  mat.userData.ownedTextures = [tex];
  return mat;
}

/**
 * Clean architectural dark-slate facade frieze with brushed-brass DOMINARIA wordmark.
 */
export function makeFacadeSignMat() {
  const drawTracked = (ctx, text, cx, cy, tracking) => {
    const chars = Array.from(text);
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + tracking * Math.max(0, chars.length - 1);
    let x = cx - total / 2;
    ctx.textAlign = "left";
    chars.forEach((ch, idx) => {
      ctx.fillText(ch, x, cy);
      x += widths[idx] + tracking;
    });
  };

  const diff = makeCanvasTex(2048, 256, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#181715");
    bg.addColorStop(0.5, "#211f1c");
    bg.addColorStop(1, "#151412");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Crisp minimalist top & bottom brushed-brass architectural trim lines
    ctx.fillStyle = "rgba(205,166,94,0.68)";
    ctx.fillRect(48, 16, w - 96, 3);
    ctx.fillRect(48, h - 19, w - 96, 3);

    ctx.textBaseline = "middle";
    ctx.font = '700 118px "Space Grotesk", "Exo 2", "Inter", sans-serif';
    ctx.fillStyle = "rgba(0,0,0,0.58)";
    drawTracked(ctx, "DOMINARIA", w / 2 + 4, h * 0.52 + 5, 34);

    const gold = ctx.createLinearGradient(0, h * 0.2, 0, h * 0.82);
    gold.addColorStop(0, "#f4dfa8");
    gold.addColorStop(0.5, "#d8ae60");
    gold.addColorStop(1, "#b5883d");
    ctx.fillStyle = gold;
    drawTracked(ctx, "DOMINARIA", w / 2, h * 0.52, 34);
  });

  const emissive = makeCanvasTex(2048, 256, (ctx, w, h) => {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);
    ctx.textBaseline = "middle";
    ctx.font = '700 118px "Space Grotesk", "Exo 2", "Inter", sans-serif';
    ctx.fillStyle = "#cfa050";
    drawTracked(ctx, "DOMINARIA", w / 2, h * 0.52, 34);
  });

  const mat = new THREE.MeshStandardMaterial({
    map: diff,
    emissiveMap: emissive,
    emissive: new THREE.Color(0xffcf80),
    emissiveIntensity: 0.40,
    roughness: 0.44,
    metalness: 0.32,
    envMapIntensity: 0.2,
  });
  mat.userData.ownedTextures = [diff, emissive];
  return mat;
}

/**
 * Builds the cozy matte 2600K material palette for DOMINARIA's 2-room boutique.
 * No HDRI environment map is loaded; every surface stays tactile, warm, and glare-free.
 */
export function createMuseumMaterials(renderer) {
  const maxAniso = Math.min(8, (renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy()) || 4);
  const ownedTextures = [];
  const ownedMaterials = [];

  const trackTex = (tex) => {
    ownedTextures.push(tex);
    return tex;
  };
  const trackMat = (mat) => {
    ownedMaterials.push(mat);
    return mat;
  };
  const loadTex = (url, repX, repY, isSRGB) =>
    trackTex(configureTex(texLoader.load(url), repX, repY, isSRGB, maxAniso));
  const canvasTex = (w, h, draw, repX = 1, repY = 1, srgb = true) => {
    const tex = makeCanvasTex(w, h, draw, repX, repY, srgb);
    tex.anisotropy = Math.min(8, maxAniso);
    return trackTex(tex);
  };

  // 1. Warm Matte Walnut Herringbone Parquet Floor (NO glossy roughnessMap!)
  const parquetDiff = loadTex("assets/pbr/herringbone_parquet/diff.jpg", 4.5, 4.5, true);
  const parquetNorm = loadTex("assets/pbr/herringbone_parquet/nor_gl.jpg", 4.5, 4.5, false);
  const parquetFloor = trackMat(
    new THREE.MeshStandardMaterial({
      map: parquetDiff,
      normalMap: parquetNorm,
      normalScale: new THREE.Vector2(0.45, 0.45),
      color: new THREE.Color(0x9a714d),
      roughness: 0.82,
      metalness: 0.02,
      envMapIntensity: 0.15,
    })
  );

  // 2. Warm Matte American Walnut Millwork (shelves, arches, counter, trim)
  const walnutDiff = loadTex("assets/pbr/black_walnut_veneer_02/diff.jpg", 2, 2, true);
  const walnutNorm = loadTex("assets/pbr/black_walnut_veneer_02/nor_gl.jpg", 2, 2, false);
  const walnut = trackMat(
    new THREE.MeshStandardMaterial({
      map: walnutDiff,
      normalMap: walnutNorm,
      normalScale: new THREE.Vector2(0.42, 0.42),
      color: new THREE.Color(0x9e7452),
      roughness: 0.78,
      metalness: 0.02,
      envMapIntensity: 0.15,
    })
  );

  const walnutDark = trackMat(
    new THREE.MeshStandardMaterial({
      map: walnutDiff,
      normalMap: walnutNorm,
      normalScale: new THREE.Vector2(0.45, 0.45),
      color: new THREE.Color(0x63442e),
      roughness: 0.82,
      metalness: 0.02,
      envMapIntensity: 0.15,
    })
  );

  // Ultra-matte walnut tabletop for top-down Discoloco cards (zero specular glare)
  const walnutDesk = trackMat(
    new THREE.MeshStandardMaterial({
      map: walnutDiff,
      normalMap: walnutNorm,
      normalScale: new THREE.Vector2(0.28, 0.28),
      color: new THREE.Color(0x5a3e2a),
      roughness: 0.84,
      metalness: 0.0,
      envMapIntensity: 0.12,
    })
  );

  // 3. Matte Vertical Fluted Walnut Paneling (wainscoting & Private Collector Salon)
  const flutedDiff = canvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = "#17100b";
      ctx.fillRect(0, 0, w, h);
      const slats = 24;
      const step = w / slats;
      for (let i = 0; i < slats; i++) {
        const x = i * step;
        const shade = ((i * 19) % 14) - 7;
        const g = ctx.createLinearGradient(x, 0, x + step, 0);
        g.addColorStop(0.0, "#150e0a");
        g.addColorStop(0.16, `rgb(${62 + shade}, ${40 + Math.round(shade * 0.7)}, ${26 + Math.round(shade * 0.5)})`);
        g.addColorStop(0.48, `rgb(${88 + shade}, ${59 + Math.round(shade * 0.7)}, ${38 + Math.round(shade * 0.5)})`);
        g.addColorStop(0.84, `rgb(${64 + shade}, ${42 + Math.round(shade * 0.7)}, ${27 + Math.round(shade * 0.5)})`);
        g.addColorStop(1.0, "#120c08");
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, step, h);
        ctx.fillStyle = "rgba(0,0,0,0.08)";
        for (let y = 0; y < h; y += 13) {
          if ((i + y) % 3 === 0) ctx.fillRect(x + 2, y, step - 4, 2);
        }
      }
    },
    4,
    2,
    true
  );

  const flutedBump = canvasTex(
    512,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, w, h);
      const slats = 24;
      const step = w / slats;
      for (let i = 0; i < slats; i++) {
        const x = i * step;
        const g = ctx.createLinearGradient(x, 0, x + step, 0);
        g.addColorStop(0, "#141414");
        g.addColorStop(0.2, "#c8c8c8");
        g.addColorStop(0.5, "#ffffff");
        g.addColorStop(0.8, "#c0c0c0");
        g.addColorStop(1, "#141414");
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, step, h);
      }
    },
    4,
    2,
    false
  );

  const walnutFluted = trackMat(
    new THREE.MeshStandardMaterial({
      map: flutedDiff,
      bumpMap: flutedBump,
      bumpScale: 0.032,
      roughness: 0.80,
      metalness: 0.02,
      envMapIntensity: 0.15,
    })
  );

  // 4. Matte Dark Architectural Slate Tile Floor (Private Collector Salon)
  const slateDiff = canvasTex(
    1024,
    1024,
    (ctx, w, h) => {
      ctx.fillStyle = "#18191c";
      ctx.fillRect(0, 0, w, h);
      const cols = 4;
      const rows = 4;
      const tw = w / cols;
      const th = h / rows;
      for (let r = 0; r < rows; r++) {
        const shift = (r % 2) * (tw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * tw + shift;
          const y = r * th;
          const v = 40 + ((r * 17 + c * 29 + 50) % 14);
          const g = ctx.createLinearGradient(x, y, x + tw, y + th);
          g.addColorStop(0, `rgb(${v + 4}, ${v + 4}, ${v + 6})`);
          g.addColorStop(0.5, `rgb(${v - 2}, ${v - 2}, ${v})`);
          g.addColorStop(1, `rgb(${v + 2}, ${v + 2}, ${v + 4})`);
          ctx.fillStyle = g;
          ctx.fillRect(x + 3, y + 3, tw - 6, th - 6);
          ctx.strokeStyle = "rgba(255,245,230,0.025)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x + 14, y + ((r * 41 + c * 23) % (th - 24)) + 12);
          ctx.lineTo(x + tw - 14, y + ((r * 29 + c * 37) % (th - 24)) + 12);
          ctx.stroke();
        }
      }
      for (let i = 0; i < 2400; i++) {
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.018)" : "rgba(0,0,0,0.03)";
        ctx.fillRect((i * 131.7) % w, (i * 83.3) % h, 2, 2);
      }
    },
    3.5,
    3.5,
    true
  );

  const slateNorm = loadTex("assets/pbr/brushed_concrete_03/nor_gl.jpg", 3.5, 3.5, false);
  const slateFloor = trackMat(
    new THREE.MeshStandardMaterial({
      map: slateDiff,
      normalMap: slateNorm,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.78,
      metalness: 0.03,
      envMapIntensity: 0.15,
    })
  );

  // 5. Exterior Townhouse Limestone, Sidewalk & Evening Asphalt
  const limestoneDiff = loadTex("assets/pbr/beige_wall_002/diff.jpg", 3, 2, true);
  const limestoneNorm = loadTex("assets/pbr/beige_wall_002/nor_gl.jpg", 3, 2, false);
  const limestone = trackMat(
    new THREE.MeshStandardMaterial({
      map: limestoneDiff,
      normalMap: limestoneNorm,
      normalScale: new THREE.Vector2(0.55, 0.55),
      color: new THREE.Color(0x9e917e),
      roughness: 0.88,
      metalness: 0.01,
      envMapIntensity: 0.15,
    })
  );

  const limestoneTrim = trackMat(
    new THREE.MeshStandardMaterial({
      map: limestoneDiff,
      normalMap: limestoneNorm,
      normalScale: new THREE.Vector2(0.45, 0.45),
      color: new THREE.Color(0x837766),
      roughness: 0.86,
      metalness: 0.01,
      envMapIntensity: 0.15,
    })
  );

  const sidewalkTex = canvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = "#292623";
      ctx.fillRect(0, 0, w, h);
      const cols = 4;
      const rows = 4;
      const cw = w / cols;
      const ch = h / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = -1; c <= cols; c++) {
          const x = c * cw + (r % 2) * (cw * 0.5);
          const s = 60 + ((r * 13 + c * 19 + 40) % 16);
          ctx.fillStyle = `rgb(${s + 4},${s + 1},${s - 3})`;
          ctx.fillRect(x + 2, r * ch + 2, cw - 4, ch - 4);
        }
      }
      for (let i = 0; i < 1600; i++) {
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,245,230,0.025)" : "rgba(0,0,0,0.035)";
        ctx.fillRect((i * 89.3) % w, (i * 53.1) % h, 2, 2);
      }
    },
    7,
    2.5,
    true
  );

  const sidewalk = trackMat(
    new THREE.MeshStandardMaterial({
      map: sidewalkTex,
      roughness: 0.84,
      metalness: 0.02,
      envMapIntensity: 0.15,
    })
  );

  const asphaltTex = canvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = "#191b1f";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 3600; i++) {
        const g = 20 + ((i * 29) % 22);
        ctx.fillStyle = `rgb(${g},${g + 1},${g + 3})`;
        ctx.fillRect((i * 73.7) % w, (i * 41.3) % h, 2, 2);
      }
    },
    8,
    4,
    true
  );

  const asphalt = trackMat(
    new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.82,
      metalness: 0.03,
      envMapIntensity: 0.15,
    })
  );

  // 6. Cozy Dark Boutique Plaster & Ceilings
  const plasterDiff = loadTex("assets/pbr/brushed_concrete_03/diff.jpg", 3, 2, true);
  const plasterNorm = loadTex("assets/pbr/brushed_concrete_03/nor_gl.jpg", 3, 2, false);
  const plasterDark = trackMat(
    new THREE.MeshStandardMaterial({
      map: plasterDiff,
      normalMap: plasterNorm,
      normalScale: new THREE.Vector2(0.35, 0.35),
      color: new THREE.Color(0x3a332d),
      roughness: 0.90,
      metalness: 0.01,
      envMapIntensity: 0.12,
    })
  );

  const darkCeiling = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x26211c),
      roughness: 0.92,
      metalness: 0.01,
      envMapIntensity: 0.10,
    })
  );

  const warmCovePlaster = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x9a8974),
      roughness: 0.90,
      metalness: 0.0,
      envMapIntensity: 0.12,
    })
  );

  // 7. Brushed Antique Brass, Architectural Dark Metal & Lightweight Standard Glass
  const brass = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xd2aa60),
      roughness: 0.34,
      metalness: 0.72,
      envMapIntensity: 0.25,
    })
  );

  const brassAged = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x8f713e),
      roughness: 0.44,
      metalness: 0.66,
      envMapIntensity: 0.22,
    })
  );

  const darkMetal = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x1b1a18),
      roughness: 0.56,
      metalness: 0.45,
      envMapIntensity: 0.20,
    })
  );

  // Lightweight transparent glass (standard material, zero clearcoat overhead)
  const glass = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xd8e8f2),
      transparent: true,
      opacity: 0.16,
      roughness: 0.18,
      metalness: 0.06,
      envMapIntensity: 0.24,
      depthWrite: false,
    })
  );

  // 8. Warm 2600K Concealed LED Glow & Emerald Banker's Shade
  const warmGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xffe7bf),
      emissive: new THREE.Color(0xffb960),
      emissiveIntensity: 1.25,
      roughness: 0.45,
      metalness: 0.0,
      envMapIntensity: 0.1,
    })
  );

  const bankerGreen = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x136a3a),
      emissive: new THREE.Color(0x159a50),
      emissiveIntensity: 0.65,
      roughness: 0.28,
      metalness: 0.06,
      envMapIntensity: 0.2,
    })
  );

  // 9. Soft Contact Shadow Decal Material (replaces expensive dynamic shadow maps!)
  const contactShadowTex = canvasTex(
    256,
    256,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.06, w / 2, h / 2, w * 0.5);
      g.addColorStop(0, "rgba(0,0,0,0.62)");
      g.addColorStop(0.55, "rgba(0,0,0,0.28)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    1,
    1,
    false
  );

  const contactShadow = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );

  function dispose() {
    ownedMaterials.forEach((m) => m.dispose());
    ownedTextures.forEach((t) => t.dispose());
    ownedMaterials.length = 0;
    ownedTextures.length = 0;
  }

  return {
    parquetFloor,
    walnut,
    walnutDark,
    walnutDesk,
    walnutFluted,
    slateFloor,
    limestone,
    limestoneTrim,
    sidewalk,
    asphalt,
    plasterDark,
    darkCeiling,
    warmCovePlaster,
    brass,
    brassAged,
    darkMetal,
    glass,
    warmGlow,
    bankerGreen,
    contactShadow,
    dispose,
  };
}
