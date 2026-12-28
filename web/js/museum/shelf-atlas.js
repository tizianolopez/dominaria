/*
 * DOMINARIA · Single-Atlas High-FPS 3D Shelf Section (inspired by Discoloco street3d-shop.js)
 *
 * Renders up to 40 real-millimeter physical console game cases per shelf section using:
 *   - ONE 2048x2048 CanvasTexture atlas (8x5 = 40 cover cells of 256x384 + bottom solid color strip)
 *   - ONE shared matte MeshStandardMaterial (roughness 0.62, metalness 0.0, subtle emissive 0.16)
 *   - Throttled GPU atlas uploads (~7 Hz max while async SVG covers arrive, 0 Hz idle)
 *   - Authentic per-console millimeter dimensions via F.getFormat(chosenPlat)
 *   - Smooth hover pull-out & forward tilt animation + cubic grow-in on restock/replace
 */

const ATLAS_SIZE = 2048;
const COLS = 8;
const ROWS = 5;
const CELL_W = 256; // 8 * 256 = 2048
const CELL_H = 384; // 5 * 384 = 1920 (leaving 128px bottom strip for solid shell & spine swatches!)
const MAX_CELLS = COLS * ROWS; // 40
const SWATCH_STEP = 50; // 40 * 50 = 2000 <= 2048
const SWATCH_SIZE = 40;
const SHELL_Y = 1926;
const SPINE_Y = 1982;
const DEFAULT_SCALE = 0.00205; // real mm -> meters (135x190 DVD => 0.277m x 0.390m)

function coverCell(index) {
  const i = Math.max(0, Math.min(MAX_CELLS - 1, index));
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  return { x: col * CELL_W, y: row * CELL_H, w: CELL_W, h: CELL_H };
}

function swatchCenterUV(index, rowY) {
  const i = Math.max(0, Math.min(MAX_CELLS - 1, index));
  const cx = i * SWATCH_STEP + 4 + SWATCH_SIZE * 0.5;
  const cy = rowY + SWATCH_SIZE * 0.5;
  return { u: cx / ATLAS_SIZE, v: 1 - cy / ATLAS_SIZE };
}

function easeOutCubic(t) {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

/**
 * Creates a self-contained single-atlas shelf section for DOMINARIA's 3D store.
 *
 * @param {object} cfg
 * @param {object} cfg.THREE     Three.js namespace
 * @param {object} cfg.F         window.DominariaFormats
 * @param {object} cfg.Tex       window.DominariaTextures
 * @param {number} [cfg.maxAniso=4]
 * @param {number} [cfg.maxBoxes=32]
 * @param {number} [cfg.scale=0.00205]
 */
export function createShelfSection({ THREE, F, Tex, maxAniso = 4, maxBoxes = 32, scale = DEFAULT_SCALE }) {
  const limit = Math.max(1, Math.min(MAX_CELLS, maxBoxes));
  const group = new THREE.Group();

  // Single 2048x2048 CanvasTexture atlas for the entire shelf section
  const canvas = document.createElement("canvas");
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#181411";
  ctx.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

  const atlas = new THREE.CanvasTexture(canvas);
  if (THREE.SRGBColorSpace) atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = Math.min(8, maxAniso || 4);
  atlas.needsUpdate = true;

  // Single shared warm-matte material for ALL game boxes in this section
  const material = new THREE.MeshStandardMaterial({
    map: atlas,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: atlas,
    emissiveIntensity: 0.16,
    roughness: 0.62,
    metalness: 0.0,
    envMapIntensity: 0.16,
  });

  let dirty = false;
  let sinceUpload = 1.0; // Allow first paint upload immediately
  let generation = 0;
  let hoveredMesh = null;
  let boxes = []; // { index, mesh, game, fmt, token, animT, delay, hidden }

  function pickFormat(game, platformOverride) {
    const chosenPlat =
      platformOverride ||
      (game && game.platform) ||
      (game && game.my_entry && game.my_entry.platform) ||
      (game && game.case_format) ||
      (game && game.platforms && game.platforms[0]) ||
      "pc_dvd";
    return F && F.getFormat ? F.getFormat(chosenPlat) : {
      id: "pc_dvd",
      code: "PC",
      wMm: 135,
      hMm: 190,
      dMm: 15,
      shellColor: "#1b1f26",
      spineBg: "#14171d",
      headerBg: "#1b1f26",
      headerFg: "#f2e8d5",
      headerMark: "PC",
    };
  }

  function dimsFor(fmt, boxScale) {
    const s = boxScale || scale;
    const w = Math.max(0.16, fmt.wMm * s);
    const h = Math.max(0.18, fmt.hMm * s);
    const d = Math.max(0.024, fmt.dMm * s * 1.32);
    return { w, h, d };
  }

  /** Paints console shell & spine solid swatches in the atlas bottom strip for slot `index`. */
  function paintSwatches(index, fmt) {
    const sx = index * SWATCH_STEP + 4;
    ctx.fillStyle = fmt.shellColor || "#1a1816";
    ctx.fillRect(sx, SHELL_Y, SWATCH_SIZE, SWATCH_SIZE);
    ctx.fillStyle = fmt.spineBg || fmt.shellColor || "#1a1816";
    ctx.fillRect(sx, SPINE_Y, SWATCH_SIZE, SWATCH_SIZE);
    dirty = true;
  }

  /** Draws an instant warm boutique typographic sleeve placeholder while cover art loads. */
  function paintPlaceholder(index, game, fmt) {
    const cell = coverCell(index);
    const { x, y, w, h } = cell;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    // Base cover backdrop tinted by console palette
    ctx.fillStyle = "#1b1714";
    ctx.fillRect(x, y, w, h);

    // Console header band
    const hdrH = Math.round(h * 0.13);
    ctx.fillStyle = fmt.headerBg || fmt.shellColor || "#2a241e";
    ctx.fillRect(x, y, w, hdrH);
    ctx.fillStyle = fmt.headerFg || "#f2e7d0";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(String(fmt.code || fmt.headerMark || "GAME"), x + w / 2, y + hdrH * 0.52, w - 24);

    // Subtle hairline frame
    ctx.strokeStyle = "rgba(210,174,104,0.38)";
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 12, y + hdrH + 12, w - 24, h - hdrH - 24);

    // Wrapped title text
    const title = String((game && (game.name || game.title)) || "DOMINARIA");
    ctx.fillStyle = "#efe3cc";
    ctx.font = '400 24px "DM Serif Display", Georgia, serif';
    const words = title.split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = "";
    for (const word of words) {
      const next = cur ? `${cur} ${word}` : word;
      if (ctx.measureText(next).width > w - 42 && cur) {
        lines.push(cur);
        cur = word;
        if (lines.length >= 4) break;
      } else {
        cur = next;
      }
    }
    if (cur && lines.length < 4) lines.push(cur);

    let ty = y + hdrH + (h - hdrH) * 0.36;
    lines.forEach((line) => {
      ctx.fillText(line, x + w / 2, ty, w - 38);
      ty += 30;
    });

    ctx.restore();
    paintSwatches(index, fmt);
    dirty = true;
  }

  /**
   * Builds a BoxGeometry with pivot at bottom-center (y=0), front face (+Z) UV-mapped
   * to atlas cover cell `index`, left face (-X) mapped to spine swatch, and remaining
   * faces mapped to console shell swatch.
   */
  function buildBoxGeo(index, w, h, d) {
    const geo = new THREE.BoxGeometry(w, h, d);
    geo.translate(0, h / 2, 0);

    const cell = coverCell(index);
    const pad = 3;
    const u0 = (cell.x + pad) / ATLAS_SIZE;
    const u1 = (cell.x + cell.w - pad) / ATLAS_SIZE;
    const vTop = 1 - (cell.y + pad) / ATLAS_SIZE;
    const vBot = 1 - (cell.y + cell.h - pad) / ATLAS_SIZE;

    const shellUV = swatchCenterUV(index, SHELL_Y);
    const spineUV = swatchCenterUV(index, SPINE_Y);

    const uv = geo.attributes.uv;
    // Three.js BoxGeometry faces (4 verts each):
    // 0..3: +X (right), 4..7: -X (left/spine), 8..11: +Y (top),
    // 12..15: -Y (bottom), 16..19: +Z (FRONT), 20..23: -Z (back)
    for (let v = 0; v < uv.count; v++) {
      if (v >= 16 && v < 20) {
        // Front cover (+Z)
        const lu = uv.getX(v);
        const lv = uv.getY(v);
        uv.setXY(v, u0 + lu * (u1 - u0), vBot + lv * (vTop - vBot));
      } else if (v >= 4 && v < 8) {
        // Spine (-X)
        uv.setXY(v, spineUV.u, spineUV.v);
      } else {
        // Shell sides / top / bottom / back
        uv.setXY(v, shellUV.u, shellUV.v);
      }
    }
    uv.needsUpdate = true;
    return geo;
  }

  /** Asynchronously paints the official SVG cover sleeve into atlas cell `index`. */
  function paintCoverAsync(entry) {
    if (!Tex || typeof Tex.renderFrontCanvas !== "function" || !entry.game) return;
    const myGen = generation;
    const myToken = entry.token;
    const cell = coverCell(entry.index);
    // Request crisp ~256x384 target scale (~2.2 px/mm) instead of full 7 px/mm print canvas
    Tex.renderFrontCanvas(entry.game, entry.fmt, { pxPerMm: 2.2 })
      .then((frontCanvas) => {
        if (!frontCanvas || myGen !== generation || entry.token !== myToken) return;
        ctx.drawImage(frontCanvas, cell.x, cell.y, cell.w, cell.h);
        dirty = true;
      })
      .catch(() => {
        // Placeholder stays cleanly painted
      });
  }

  function resolveSlot(idx, total, opts) {
    const slots = opts && opts.slots;
    if (Array.isArray(slots)) {
      return slots[idx] || null;
    }
    if (typeof slots === "function") {
      return slots(idx, total) || null;
    }
    // Convenience grid fallback when width / rowsY / perRow are supplied
    const rowsY = (opts && opts.rowsY) || [1.12, 1.66];
    const perRow = (opts && opts.perRow) || Math.max(1, Math.ceil(total / rowsY.length));
    const width = (opts && opts.width) || 4.0;
    const row = Math.floor(idx / perRow);
    const col = idx % perRow;
    if (row >= rowsY.length) return null;
    const span = Math.max(0.4, width - 0.48);
    const x = perRow > 1 ? -span / 2 + (col / (perRow - 1)) * span : 0;
    return {
      x,
      y: rowsY[row],
      z: (opts && opts.z != null) ? opts.z : 0.0,
      ry: (opts && opts.ry) || 0,
    };
  }

  function clearBoxes() {
    for (const b of boxes) {
      group.remove(b.mesh);
      b.mesh.geometry.dispose();
    }
    boxes = [];
    hoveredMesh = null;
  }

  /**
   * Populates the shelf section with up to `maxBoxes` real-scale game boxes.
   * All boxes share the single 2048x2048 atlas texture & single MeshStandardMaterial.
   */
  function setGames(games, opts = {}) {
    clearBoxes();
    generation += 1;

    const list = (games || []).slice(0, limit);
    const platformOverride = opts.platformOverride || null;
    const boxScale = opts.scale || scale;

    for (let idx = 0; idx < list.length; idx++) {
      const game = list[idx];
      if (!game) continue;
      const slot = resolveSlot(idx, list.length, opts);
      if (!slot) continue;

      const fmt = pickFormat(game, platformOverride);
      const { w, h, d } = dimsFor(fmt, boxScale);
      const geo = buildBoxGeo(idx, w, h, d);
      const mesh = new THREE.Mesh(geo, material);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.rotation.order = "YXZ";

      const baseX = slot.x || 0;
      const baseY = slot.y || 0;
      const baseZ = slot.z || 0;
      const baseRy = slot.ry != null ? slot.ry : (slot.rotY || 0);

      mesh.position.set(baseX, baseY, baseZ);
      mesh.rotation.set(0, baseRy, 0);
      mesh.scale.set(1, 0.001, 1);

      mesh.userData = {
        isGameBox: true,
        index: idx,
        game,
        platform: fmt.code,
        fmt,
        baseX,
        baseY,
        baseZ,
        baseRy,
        hoverT: 0,
        w,
        h,
        d,
      };

      group.add(mesh);
      const entry = {
        index: idx,
        mesh,
        game,
        fmt,
        token: 1,
        animT: 0,
        delay: idx * 0.016,
        hidden: false,
      };
      boxes.push(entry);
      paintPlaceholder(idx, game, fmt);
      paintCoverAsync(entry);
    }

    // Flush placeholders cleanly on next frame
    sinceUpload = 1.0;
    return boxes.length;
  }

  /**
   * Swaps a single box at `index` in-place (ideal for 10-Stamp "No lo he jugado" swaps!).
   */
  function replaceBox(index, game, opts = {}) {
    const entry = boxes.find((b) => b.index === index);
    if (!entry) return false;

    entry.token += 1;

    if (!game) {
      entry.hidden = true;
      entry.mesh.visible = false;
      entry.game = null;
      entry.mesh.userData.game = null;
      return true;
    }

    const platformOverride = opts.platformOverride || null;
    const boxScale = opts.scale || scale;
    const fmt = pickFormat(game, platformOverride);
    const { w, h, d } = dimsFor(fmt, boxScale);

    // Update geometry if console dimensions changed
    if (!entry.fmt || entry.fmt.id !== fmt.id) {
      entry.mesh.geometry.dispose();
      entry.mesh.geometry = buildBoxGeo(entry.index, w, h, d);
    }

    entry.game = game;
    entry.fmt = fmt;
    entry.hidden = false;
    entry.mesh.visible = true;
    entry.animT = opts.grow === false ? 1 : 0;
    entry.delay = 0;
    if (opts.grow !== false) entry.mesh.scale.set(1, 0.001, 1);

    Object.assign(entry.mesh.userData, {
      isGameBox: true,
      index: entry.index,
      game,
      platform: fmt.code,
      fmt,
      hoverT: 0,
      w,
      h,
      d,
    });

    paintPlaceholder(entry.index, game, fmt);
    paintCoverAsync(entry);
    sinceUpload = 1.0;
    return true;
  }

  function getPickables() {
    const out = [];
    for (const b of boxes) {
      if (!b.hidden && b.mesh.visible && b.game) out.push(b.mesh);
    }
    return out;
  }

  function setHover(meshOrIndex) {
    if (meshOrIndex == null) {
      hoveredMesh = null;
      return;
    }
    if (typeof meshOrIndex === "number") {
      const entry = boxes.find((b) => b.index === meshOrIndex);
      hoveredMesh = entry ? entry.mesh : null;
      return;
    }
    hoveredMesh = meshOrIndex;
  }

  function setHidden(meshOrIndex, hidden) {
    const entry =
      typeof meshOrIndex === "number"
        ? boxes.find((b) => b.index === meshOrIndex)
        : boxes.find((b) => b.mesh === meshOrIndex);
    if (!entry) return;
    entry.hidden = Boolean(hidden);
    entry.mesh.visible = !entry.hidden;
  }

  /**
   * Per-frame animation & throttled atlas GPU upload (~7 Hz max while textures stream in).
   */
  function update(dt) {
    const step = Math.min(0.05, dt || 0.016);
    sinceUpload += step;
    if (dirty && sinceUpload >= 0.14) {
      atlas.needsUpdate = true;
      dirty = false;
      sinceUpload = 0;
    }

    for (const b of boxes) {
      if (b.hidden) {
        b.mesh.visible = false;
        continue;
      }
      b.mesh.visible = true;

      // Grow-in entrance animation
      if (b.delay > 0) {
        b.delay -= step;
      } else if (b.animT < 1) {
        b.animT = Math.min(1, b.animT + step / 0.26);
        b.mesh.scale.y = Math.max(0.001, easeOutCubic(b.animT));
      }

      // Smooth hover pull-out & forward tilt
      const ud = b.mesh.userData;
      const target = hoveredMesh === b.mesh ? 1 : 0;
      const nextHover = ud.hoverT + (target - ud.hoverT) * Math.min(1, step * 11);
      if (Math.abs(nextHover - ud.hoverT) > 0.0005 || target !== 0 || ud.hoverT > 0) {
        ud.hoverT = nextHover < 0.001 && target === 0 ? 0 : nextHover;
        const pull = ud.hoverT * 0.058;
        const ry = ud.baseRy || 0;
        b.mesh.position.x = (ud.baseX || 0) + Math.sin(ry) * pull;
        b.mesh.position.y = (ud.baseY || 0) + ud.hoverT * 0.008;
        b.mesh.position.z = (ud.baseZ || 0) + Math.cos(ry) * pull;
        b.mesh.rotation.x = ud.hoverT * 0.15;
      }
    }
  }

  function dispose() {
    clearBoxes();
    material.dispose();
    atlas.dispose();
  }

  return {
    group,
    setGames,
    replaceBox,
    getPickables,
    setHover,
    setHidden,
    update,
    dispose,
  };
}
