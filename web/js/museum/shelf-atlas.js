/*
 * DOMINARIA · Single-Atlas High-FPS 3D Beveled Exterior Case Shelf Section
 *
 * Renders up to 40 real-millimeter physical console game cases per shelf section using:
 *   - Real beveled rounded-corner 3D exterior case shells (ExtrudeGeometry with authentic
 *     fmt.cornerRadiusMm & chamfered plastic/cardboard lip — CLOSED, zero interior/disc/manual
 *     geometry until clicked!) cached per (fmt.id, scale) at ~124 tris/box!
 *   - ONE 2048x2048 CanvasTexture atlas (8x5 = 40 cover cells of 256x384 + bottom solid
 *     console shell, lip-edge & spine swatch strip)
 *   - ONE shared matte MeshStandardMaterial (roughness 0.56, metalness 0.02, subtle emissive 0.16)
 *   - Throttled GPU atlas uploads (~7 Hz max while async SVG covers arrive, 0 Hz idle)
 *   - Smooth hover pull-out & forward tilt animation + cubic grow-in on restock/replace
 */

const ATLAS_SIZE = 2048;
const COLS = 8;
const ROWS = 5;
const CELL_W = 256; // 8 * 256 = 2048
const CELL_H = 384; // 5 * 384 = 1920 (leaving 128px bottom strip for shell/lip/spine swatches)
const MAX_CELLS = COLS * ROWS; // 40
const SWATCH_STEP = 50; // 40 * 50 = 2000 <= 2048
const SWATCH_SIZE = 34;
const SHELL_Y = 1926;
const LIP_Y = 1966;
const SPINE_Y = 2006;
const DEFAULT_SCALE = 0.00215; // real mm -> meters (135x170 PS5 => 0.290m x 0.366m)
const ATLAS_UPLOAD_INTERVAL = 0.045; // snappy ~22Hz max while covers stream in, 0Hz idle
const COVER_FALLBACK_TIMEOUT = 2.2; // safety net so no box can stay invisible if upstream stalls

// Face zone tags precomputed once per cached console format geometry
const ZONE_SHELL = 0;
const ZONE_LIP = 1;
const ZONE_SPINE = 2;
const ZONE_FRONT = 3;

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

function roundedRectShape(THREE, w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  const rr = Math.min(r, w * 0.35, h * 0.35);
  s.moveTo(x + rr, y);
  s.lineTo(x + w - rr, y);
  s.quadraticCurveTo(x + w, y, x + w, y + rr);
  s.lineTo(x + w, y + h - rr);
  s.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  s.lineTo(x + rr, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - rr);
  s.lineTo(x, y + rr);
  s.quadraticCurveTo(x, y, x + rr, y);
  return s;
}

/**
 * Creates a self-contained single-atlas beveled-case shelf section for DOMINARIA's 3D store.
 *
 * @param {object} cfg
 * @param {object} cfg.THREE     Three.js namespace
 * @param {object} cfg.F         window.DominariaFormats
 * @param {object} cfg.Tex       window.DominariaTextures
 * @param {number} [cfg.maxAniso=4]
 * @param {number} [cfg.maxBoxes=32]
 * @param {number} [cfg.scale=0.00215]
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

  // Single shared warm-matte material for ALL beveled game cases in this section
  const material = new THREE.MeshStandardMaterial({
    map: atlas,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: atlas,
    emissiveIntensity: 0.16,
    roughness: 0.56,
    metalness: 0.02,
    envMapIntensity: 0.18,
  });

  // Per-(fmt.id, scale) cache of beveled ExtrudeGeometry templates + precomputed face zones
  const baseGeoCache = new Map();

  let dirty = false;
  let sinceUpload = 1.0; // Allow immediate first paint upload
  let generation = 0;
  let hoveredMesh = null;
  let boxes = []; // { index, mesh, game, fmt, boxScale, token, animT, delay, hidden }

  function pickFormat(game, platformOverride) {
    const chosenPlat =
      platformOverride ||
      (game && game.platform) ||
      (game && game.my_entry && game.my_entry.platform) ||
      (game && game.case_format) ||
      (game && game.platforms && game.platforms[0]) ||
      "pc_dvd";
    return F && F.getFormat
      ? F.getFormat(chosenPlat)
      : {
          id: "pc_dvd",
          code: "PC",
          wMm: 135,
          hMm: 190,
          dMm: 15,
          material: "plastic_opaque",
          cornerRadiusMm: 2.0,
          shellColor: "#1b1f26",
          shellEdge: "#2d333d",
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

  /**
   * Builds (once per console format + scale) a real beveled, rounded-corner 3D exterior case
   * ExtrudeGeometry (~124 tris) matching case3d.js proportions, with bottom resting at y=0.
   */
  function getBeveledTemplate(fmt, boxScale) {
    const s = boxScale || scale;
    const key = `${fmt.id}__${s.toFixed(5)}`;
    if (baseGeoCache.has(key)) return baseGeoCache.get(key);

    const { w, h, d } = dimsFor(fmt, s);
    const isCardboard = fmt.material === "cardboard";
    const bevelT = isCardboard ? Math.min(0.0018, d * 0.08) : Math.min(0.0034, d * 0.14);
    const bevelS = isCardboard ? 0.0014 : 0.0028;

    // Inner flat face size so total beveled exterior matches real millimeter (w, h, d)
    const innerW = Math.max(0.12, w - bevelS * 2);
    const innerH = Math.max(0.14, h - bevelS * 2);
    const extrudeDepth = Math.max(0.012, d - bevelT * 2);
    const cornerR = isCardboard
      ? Math.max(0.002, (fmt.cornerRadiusMm || 1.2) * s * 1.1)
      : Math.max(0.0045, (fmt.cornerRadiusMm || 2.5) * s * 1.65);

    const shape = roundedRectShape(THREE, innerW, innerH, cornerR);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: extrudeDepth,
      bevelEnabled: true,
      bevelThickness: bevelT,
      bevelSize: bevelS,
      bevelSegments: 1,
      curveSegments: 3,
    });
    // Bottom edge at exact y = 0, centered on X and Z
    geo.translate(0, innerH / 2 + bevelS, -extrudeDepth / 2);
    geo.computeVertexNormals();

    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const count = pos.count;
    const zones = new Uint8Array(count);
    const frontLU = new Float32Array(count);
    const frontLV = new Float32Array(count);
    const frontZCut = extrudeDepth * 0.5 + bevelT * 0.72;

    // Classify every triangle cleanly so shared beveled vertices never bleed across zones
    for (let i = 0; i < count; i += 3) {
      const nz = (norm.getZ(i) + norm.getZ(i + 1) + norm.getZ(i + 2)) / 3;
      const nx = (norm.getX(i) + norm.getX(i + 1) + norm.getX(i + 2)) / 3;
      const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;

      let zone = ZONE_SHELL;
      if (nz > 0.92 && cz >= frontZCut) {
        zone = ZONE_FRONT;
      } else if (nz > 0.25 && cz > 0) {
        // Front chamfered plastic/cardboard bevel lip around the cover!
        zone = ZONE_LIP;
      } else if (nx < -0.78 && Math.abs(nz) < 0.45) {
        // Left spine edge (-X)
        zone = ZONE_SPINE;
      }

      for (let k = 0; k < 3; k++) {
        const vi = i + k;
        zones[vi] = zone;
        if (zone === ZONE_FRONT) {
          const lx = (pos.getX(vi) + innerW / 2) / innerW;
          const ly = (pos.getY(vi) - bevelS) / innerH;
          frontLU[vi] = Math.max(0, Math.min(1, lx));
          frontLV[vi] = Math.max(0, Math.min(1, ly));
        }
      }
    }

    const tpl = { geo, zones, frontLU, frontLV, w, h, d };
    baseGeoCache.set(key, tpl);
    return tpl;
  }

  /**
   * Clones the cached beveled ExtrudeGeometry for `fmt` and maps its UVs to atlas slot `index`
   * (front flat cap -> cover cell, front bevel lip -> shell edge tint, spine -> spineBg, shell -> shellColor).
   */
  function createSlottedBeveledGeo(index, fmt, boxScale) {
    const tpl = getBeveledTemplate(fmt, boxScale);
    const geo = tpl.geo.clone();

    const cell = coverCell(index);
    const pad = 3;
    const u0 = (cell.x + pad) / ATLAS_SIZE;
    const u1 = (cell.x + cell.w - pad) / ATLAS_SIZE;
    const vTop = 1 - (cell.y + pad) / ATLAS_SIZE;
    const vBot = 1 - (cell.y + cell.h - pad) / ATLAS_SIZE;

    const shellUV = swatchCenterUV(index, SHELL_Y);
    const lipUV = swatchCenterUV(index, LIP_Y);
    const spineUV = swatchCenterUV(index, SPINE_Y);

    const uv = geo.attributes.uv;
    const { zones, frontLU, frontLV } = tpl;
    for (let v = 0; v < uv.count; v++) {
      const z = zones[v];
      if (z === ZONE_FRONT) {
        uv.setXY(v, u0 + frontLU[v] * (u1 - u0), vBot + frontLV[v] * (vTop - vBot));
      } else if (z === ZONE_LIP) {
        uv.setXY(v, lipUV.u, lipUV.v);
      } else if (z === ZONE_SPINE) {
        uv.setXY(v, spineUV.u, spineUV.v);
      } else {
        uv.setXY(v, shellUV.u, shellUV.v);
      }
    }
    uv.needsUpdate = true;
    return { geo, w: tpl.w, h: tpl.h, d: tpl.d };
  }

  /** Paints console shell, beveled lip-edge & spine solid swatches in the atlas bottom strip. */
  function paintSwatches(index, fmt) {
    const sx = index * SWATCH_STEP + 4;
    ctx.fillStyle = fmt.shellColor || "#1a1816";
    ctx.fillRect(sx, SHELL_Y, SWATCH_SIZE, SWATCH_SIZE);
    ctx.fillStyle = fmt.shellEdge || fmt.shellColor || "#2c2824";
    ctx.fillRect(sx, LIP_Y, SWATCH_SIZE, SWATCH_SIZE);
    ctx.fillStyle = fmt.spineBg || fmt.shellColor || "#1a1816";
    ctx.fillRect(sx, SPINE_Y, SWATCH_SIZE, SWATCH_SIZE);
    dirty = true;
  }

  /** Draws an instant clean modern sleeve placeholder while official cover art loads. */
  function paintPlaceholder(index, game, fmt) {
    const cell = coverCell(index);
    const { x, y, w, h } = cell;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    ctx.fillStyle = "#1b1714";
    ctx.fillRect(x, y, w, h);

    // Console header band
    const hdrH = Math.round(h * 0.13);
    ctx.fillStyle = fmt.headerBg || fmt.shellColor || "#2a241e";
    ctx.fillRect(x, y, w, hdrH);
    ctx.fillStyle = fmt.headerFg || "#f2e7d0";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '600 20px "Outfit", "Inter", sans-serif';
    ctx.fillText(String(fmt.code || fmt.headerMark || "GAME"), x + w / 2, y + hdrH * 0.52, w - 24);

    // Subtle inset rule
    ctx.strokeStyle = "rgba(210,174,104,0.32)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 12, y + hdrH + 12, w - 24, h - hdrH - 24);

    // Wrapped clean modern title
    const title = String((game && (game.name || game.title)) || "DOMINARIA");
    ctx.fillStyle = "#efe5d4";
    ctx.font = '600 22px "Outfit", "Inter", "Plus Jakarta Sans", sans-serif';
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
      ty += 29;
    });

    ctx.restore();
    paintSwatches(index, fmt);
    dirty = true;
  }

  /** Asynchronously paints the official SVG cover sleeve into atlas cell `index` before revealing box. */
  function paintCoverAsync(entry) {
    if (!entry.game) return;
    const myGen = generation;
    const myToken = entry.token;
    const cell = coverCell(entry.index);

    if (!Tex || typeof Tex.renderFrontCanvas !== "function") {
      paintPlaceholder(entry.index, entry.game, entry.fmt);
      entry.pendingUpload = true;
      dirty = true;
      return;
    }

    Tex.renderFrontCanvas(entry.game, entry.fmt, { pxPerMm: 2.2 })
      .then((frontCanvas) => {
        if (myGen !== generation || entry.token !== myToken) return;
        if (frontCanvas) {
          ctx.drawImage(frontCanvas, cell.x, cell.y, cell.w, cell.h);
          paintSwatches(entry.index, entry.fmt);
        } else {
          paintPlaceholder(entry.index, entry.game, entry.fmt);
        }
        entry.pendingUpload = true;
        dirty = true;
      })
      .catch(() => {
        if (myGen !== generation || entry.token !== myToken) return;
        paintPlaceholder(entry.index, entry.game, entry.fmt);
        entry.pendingUpload = true;
        dirty = true;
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
    const rowsY = (opts && opts.rowsY) || [1.08, 1.62];
    const perRow = (opts && opts.perRow) || Math.max(1, Math.ceil(total / rowsY.length));
    const width = (opts && opts.width) || 3.2;
    const row = Math.floor(idx / perRow);
    const col = idx % perRow;
    if (row >= rowsY.length) return null;
    const span = (opts && opts.slotSpan != null) ? opts.slotSpan : Math.max(0.4, width - 0.56);
    const x = perRow > 1 ? -span / 2 + (col / (perRow - 1)) * span : 0;
    return {
      x,
      y: rowsY[row],
      z: opts && opts.z != null ? opts.z : 0.0,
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
   * Populates the shelf section with up to `maxBoxes` beveled real-scale 3D exterior cases.
   * All boxes share ONE 2048x2048 atlas texture & ONE MeshStandardMaterial.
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
      const { geo, w, h, d } = createSlottedBeveledGeo(idx, fmt, boxScale);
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
      // Zero-placeholder reveal: stay hidden at micro-scale until real cover paints & uploads!
      mesh.scale.setScalar(0.0001);

      mesh.userData = {
        isGameBox: true,
        index: idx,
        game,
        platform: fmt.code,
        fmt,
        boxScale,
        baseX,
        baseY,
        baseZ,
        baseRy,
        hoverT: 0,
        ready: false,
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
        boxScale,
        token: 1,
        ready: false,
        pendingUpload: false,
        waitElapsed: 0,
        animT: 0,
        delay: idx * 0.012,
        hidden: false,
      };
      boxes.push(entry);
      paintSwatches(idx, fmt);
      paintCoverAsync(entry);
    }

    sinceUpload = 1.0;
    return boxes.length;
  }

  /**
   * Swaps a single box at `index` in-place (used for 10-Stamp "No lo he jugado" swaps).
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
    const boxScale = opts.scale || entry.boxScale || scale;
    const fmt = pickFormat(game, platformOverride);

    let { w, h, d } = dimsFor(fmt, boxScale);
    if (!entry.fmt || entry.fmt.id !== fmt.id || entry.boxScale !== boxScale) {
      const built = createSlottedBeveledGeo(entry.index, fmt, boxScale);
      entry.mesh.geometry.dispose();
      entry.mesh.geometry = built.geo;
      w = built.w;
      h = built.h;
      d = built.d;
    }

    entry.game = game;
    entry.fmt = fmt;
    entry.boxScale = boxScale;
    entry.hidden = false;
    entry.ready = false;
    entry.pendingUpload = false;
    entry.waitElapsed = 0;
    entry.mesh.visible = true;
    entry.animT = opts.grow === false ? 1 : 0;
    entry.delay = 0;
    entry.mesh.scale.setScalar(0.0001);

    Object.assign(entry.mesh.userData, {
      isGameBox: true,
      index: entry.index,
      game,
      platform: fmt.code,
      fmt,
      boxScale,
      hoverT: 0,
      ready: false,
      w,
      h,
      d,
    });

    paintSwatches(entry.index, fmt);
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
    const hide = Boolean(hidden);
    entry.hidden = hide;
    entry.mesh.visible = !hide;
    // Reset transient hover tilt/pull cleanly so revealing on return has ZERO pop!
    const ud = entry.mesh.userData;
    if (hide) {
      if (hoveredMesh === entry.mesh) hoveredMesh = null;
      ud.hoverT = 0;
      entry.mesh.position.set(ud.baseX || 0, ud.baseY || 0, ud.baseZ || 0);
      entry.mesh.rotation.set(0, ud.baseRy || 0, 0);
    }
  }

  /**
   * Returns the exact world-space resting visual-center pose for zero-pop same-scene
   * 3D flight (position = visual center at hoverT=0, quaternion = flat 0° resting orientation,
   * scale = mm-to-m boxScale, plus exact w/h/d and current hovered pickup pose).
   */
  function getBoxWorldPose(meshOrIndex) {
    const entry =
      typeof meshOrIndex === "number"
        ? boxes.find((b) => b.index === meshOrIndex)
        : boxes.find((b) => b.mesh === meshOrIndex);
    const mesh = entry ? entry.mesh : (meshOrIndex && meshOrIndex.isObject3D ? meshOrIndex : null);
    if (!mesh) return null;

    const ud = mesh.userData || {};
    const w = ud.w || 0.28;
    const h = ud.h || 0.36;
    const d = ud.d || 0.035;
    const baseX = ud.baseX != null ? ud.baseX : mesh.position.x;
    const baseY = ud.baseY != null ? ud.baseY : mesh.position.y;
    const baseZ = ud.baseZ != null ? ud.baseZ : mesh.position.z;
    const baseRy = ud.baseRy != null ? ud.baseRy : 0;
    const boxScale = (entry && entry.boxScale) || ud.boxScale || scale;

    const parent = mesh.parent || group;
    parent.updateWorldMatrix(true, false);

    // Exact resting visual center in world space (hoverT = 0, bottom at baseY -> center at baseY + h/2)
    const position = new THREE.Vector3(baseX, baseY + h * 0.5, baseZ).applyMatrix4(parent.matrixWorld);

    // Exact resting world quaternion (parent world orientation * local resting Y rotation, flat 0° tilt)
    const parentQuat = new THREE.Quaternion();
    parent.getWorldQuaternion(parentQuat);
    const localRestQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, baseRy, 0, "YXZ"));
    const quaternion = parentQuat.multiply(localRestQuat);

    // Live (potentially hovered) visual center & quaternion for seamless launch if desired
    mesh.updateWorldMatrix(true, false);
    const currentPosition = new THREE.Vector3(0, h * 0.5, 0).applyMatrix4(mesh.matrixWorld);
    const currentQuaternion = new THREE.Quaternion();
    mesh.getWorldQuaternion(currentQuaternion);

    return {
      position,
      quaternion,
      scale: boxScale,
      w,
      h,
      d,
      currentPosition,
      currentQuaternion,
    };
  }

  /**
   * Per-frame animation & snappy throttled atlas GPU upload (~22 Hz max while loading, 0 Hz idle).
   * Boxes stay hidden at micro-scale until their real cover has painted AND uploaded to the GPU
   * (with a 2.2s fallback timeout safety net so no box can ever remain invisible).
   */
  function update(dt) {
    const step = Math.min(0.05, dt || 0.016);
    sinceUpload += step;

    // Timeout safety net for boxes whose upstream cover stalls
    for (const b of boxes) {
      if (b.hidden || b.ready || b.pendingUpload || !b.game) continue;
      if (b.delay > 0) b.delay = Math.max(0, b.delay - step);
      b.waitElapsed += step;
      if (b.waitElapsed >= COVER_FALLBACK_TIMEOUT) {
        paintPlaceholder(b.index, b.game, b.fmt);
        b.pendingUpload = true;
        dirty = true;
      }
    }

    // Upload freshly painted atlas cells to GPU & promote newly painted boxes to ready simultaneously
    if (dirty && sinceUpload >= ATLAS_UPLOAD_INTERVAL) {
      atlas.needsUpdate = true;
      dirty = false;
      sinceUpload = 0;
      for (const b of boxes) {
        if (b.pendingUpload) {
          b.pendingUpload = false;
          b.ready = true;
          b.mesh.userData.ready = true;
        }
      }
    }

    for (const b of boxes) {
      if (b.hidden) {
        b.mesh.visible = false;
        continue;
      }
      b.mesh.visible = true;

      if (!b.ready) {
        b.mesh.scale.setScalar(0.0001);
        continue;
      }

      if (b.delay > 0) {
        b.delay = Math.max(0, b.delay - step);
        b.mesh.scale.setScalar(0.0001);
        continue;
      }

      if (b.animT < 1) {
        b.animT = Math.min(1, b.animT + step / 0.26);
        b.mesh.scale.set(1, Math.max(0.001, easeOutCubic(b.animT)), 1);
      } else {
        b.mesh.scale.set(1, 1, 1);
      }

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
    baseGeoCache.forEach((tpl) => tpl.geo.dispose());
    baseGeoCache.clear();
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
    getBoxWorldPose,
    update,
    dispose,
  };
}
