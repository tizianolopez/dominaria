/*
 * DOMINARIA · Discoloco-Style 3D "Rincón de los 10 Sellos" (web/js/museum/welcome-corner.js)
 *
 * Adapted from Discoloco's street3d-welcome.js for DOMINARIA's physical video game boxes:
 *   - Mounts into `anchor` (back-left bay at X=-3.15, Y=0, Z=-9.42, facing +Z, width 2.9m)
 *   - Physical 3D Stamp Board (1.95m x 0.86m, centered at Y=1.98m) framed in walnut & brass
 *     with 10 physical stamp slots (1..10), animated DOMINARIA ink-stamp impact, and
 *     "¡TARJETA COMPLETADA!" celebration at 10/10!
 *   - Walnut Tasting Shelf underneath holding 12 real millimeter-scale video game boxes
 *     via `createShelfSection` (single-atlas, zero dynamic shadows).
 *   - Lightweight diegetic paper controls (ZERO hover bubbles!):
 *       * Hovering a tasting box tilts it gently forward.
 *       * Clicking a box opens a compact vintage paper rating slip anchored strictly at
 *         the bottom edge (1-click S+/S/A/B/C presets OR 50/50 Objective/Subjective sliders
 *         OR "No lo he jugado" instant box swap!).
 *       * Slim paper search bar, "Cargar más juegos", and "Elegir géneros favoritos" index card.
 *
 * Exact exported contract:
 *   export function createWelcomeCorner({
 *     THREE, mats, anchor, F, Tex, Store, Music, createShelfSection,
 *     maxAniso, overlayContainer, onComplete, onRated
 *   })
 *   -> { prepare(), show(profile), hide(), getPickables(), handleBoxClick(mesh), setHover(meshOrNull), update(dt), dispose() }
 */

const SHELF_SLOTS_COUNT = 12;
const COLS = 6;
const PITCH_X = 0.36;
const BOX_SCALE = 0.00178; // Real mm proportions fitted cleanly across 2x6 tasting shelf beneath Stamp Board

// Geometry coordinates inside welcomeAnchor (world Z=-9.42; flush dark plaster wall is at local Z=-0.015)
const BOARD_W = 1.95;
const BOARD_H = 0.86;
const BOARD_Y = 1.98;
const BOARD_Z = 0.002;

// Two tasting rows cleanly beneath the Stamp Board frame bottom (~1.51m) with zero box clipping
const ROW_TOP_Y = 1.12; // boxes rise ~1.12..1.46m (clean breathing gap below board frame!)
const ROW_BOT_Y = 0.72; // boxes rise ~0.72..1.06m (cleanly below upper plank & above bottom rating slip!)
const BOX_Z = 0.175;

const QUICK_TIERS = [
  { tier: "S+", score: 97 },
  { tier: "S", score: 90 },
  { tier: "A", score: 82 },
  { tier: "B", score: 72 },
  { tier: "C", score: 60 },
];

const STAMP_ANGLES_DEG = [-7.5, 5.2, -4.1, 8.4, -6.0, 4.8, -8.2, 6.1, -3.6, 7.2];

function easeOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function reducedMotion() {
  return Boolean(
    typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function buildTastingSlots() {
  const slots = [];
  const half = ((COLS - 1) * PITCH_X) / 2;
  const rowsY = [ROW_TOP_Y, ROW_BOT_Y];
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      slots.push({
        x: -half + c * PITCH_X,
        y: rowsY[r],
        z: BOX_Z,
        ry: 0,
      });
    }
  }
  return slots;
}

/**
 * Creates the 3D 10-Stamp Onboarding Corner mounted inside `anchor`.
 */
export function createWelcomeCorner({
  THREE,
  mats,
  anchor,
  F,
  Tex,
  Store,
  Music,
  createShelfSection,
  maxAniso = 4,
  overlayContainer,
  onComplete,
  onRated,
} = {}) {
  const rootGroup = new THREE.Group();
  rootGroup.name = "WelcomeCorner10Stamps";
  if (anchor) anchor.add(rootGroup);

  const ownGeos = [];
  const ownMats = [];
  const ownTexs = [];

  function trackGeo(g) {
    ownGeos.push(g);
    return g;
  }
  function trackMat(m) {
    ownMats.push(m);
    return m;
  }

  function makeBox(w, h, d, material, x, y, z) {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    rootGroup.add(mesh);
    return mesh;
  }

  // Materials (reusing shared mats from materials.js with safe matte fallbacks)
  const matWalnut =
    (mats && mats.walnut) ||
    trackMat(new THREE.MeshStandardMaterial({ color: 0x4c301d, roughness: 0.78, metalness: 0.02 }));
  const matWalnutDark =
    (mats && mats.walnutDark) ||
    trackMat(new THREE.MeshStandardMaterial({ color: 0x2c1b10, roughness: 0.82, metalness: 0.02 }));
  const matWalnutFluted = (mats && mats.walnutFluted) || matWalnut;
  const matBrass =
    (mats && mats.brass) ||
    trackMat(new THREE.MeshStandardMaterial({ color: 0xcfa45a, roughness: 0.36, metalness: 0.72 }));
  const matBrassAged = (mats && mats.brassAged) || matBrass;

  // =========================================================================
  // 1. PHYSICAL 3D STAMP BOARD (1.95m x 0.86m, centered at Y=1.98m)
  // =========================================================================
  const boardCanvas = document.createElement("canvas");
  boardCanvas.width = 1024;
  boardCanvas.height = Math.round(1024 * (BOARD_H / BOARD_W)); // 452px
  const boardCtx = boardCanvas.getContext("2d");

  const boardTex = new THREE.CanvasTexture(boardCanvas);
  if (THREE.SRGBColorSpace) boardTex.colorSpace = THREE.SRGBColorSpace;
  boardTex.anisotropy = Math.min(4, maxAniso || 4);
  ownTexs.push(boardTex);

  const boardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: boardTex,
      roughness: 0.76,
      metalness: 0.0,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: boardTex,
      emissiveIntensity: 0.22,
      envMapIntensity: 0.12,
    })
  );

  const boardMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(BOARD_W, BOARD_H)), boardMat);
  boardMesh.position.set(0, BOARD_Y, BOARD_Z + 0.016);
  boardMesh.castShadow = false;
  boardMesh.receiveShadow = false;
  rootGroup.add(boardMesh);

  // Backing board & mitered walnut + brushed brass frame
  makeBox(BOARD_W + 0.04, BOARD_H + 0.04, 0.024, matWalnutDark, 0, BOARD_Y, BOARD_Z);
  const fThick = 0.036;
  const fDepth = 0.046;
  makeBox(BOARD_W + fThick * 2, fThick, fDepth, matWalnutDark, 0, BOARD_Y + BOARD_H / 2 + fThick / 2, BOARD_Z + 0.012);
  makeBox(BOARD_W + fThick * 2, fThick, fDepth, matWalnutDark, 0, BOARD_Y - BOARD_H / 2 - fThick / 2, BOARD_Z + 0.012);
  makeBox(fThick, BOARD_H, fDepth, matWalnutDark, -BOARD_W / 2 - fThick / 2, BOARD_Y, BOARD_Z + 0.012);
  makeBox(fThick, BOARD_H, fDepth, matWalnutDark, BOARD_W / 2 + fThick / 2, BOARD_Y, BOARD_Z + 0.012);

  // Subtle inner brushed-brass pinstripe trim + 4 corner brass rivets
  const bTrim = 0.008;
  makeBox(BOARD_W + 0.012, bTrim, 0.012, matBrass, 0, BOARD_Y + BOARD_H / 2 + 0.002, BOARD_Z + 0.032);
  makeBox(BOARD_W + 0.012, bTrim, 0.012, matBrass, 0, BOARD_Y - BOARD_H / 2 - 0.002, BOARD_Z + 0.032);
  makeBox(bTrim, BOARD_H + 0.012, 0.012, matBrass, -BOARD_W / 2 - 0.002, BOARD_Y, BOARD_Z + 0.032);
  makeBox(bTrim, BOARD_H + 0.012, 0.012, matBrass, BOARD_W / 2 + 0.002, BOARD_Y, BOARD_Z + 0.032);

  const rivetOffsets = [
    [-BOARD_W / 2 - 0.018, BOARD_Y + BOARD_H / 2 + 0.018],
    [BOARD_W / 2 + 0.018, BOARD_Y + BOARD_H / 2 + 0.018],
    [-BOARD_W / 2 - 0.018, BOARD_Y - BOARD_H / 2 - 0.018],
    [BOARD_W / 2 + 0.018, BOARD_Y - BOARD_H / 2 - 0.018],
  ];
  rivetOffsets.forEach(([rx, ry]) => {
    makeBox(0.016, 0.016, 0.012, matBrass, rx, ry, BOARD_Z + 0.036);
  });

  // =========================================================================
  // 2. WALNUT TASTING SHELF UNIT UNDERNEATH (2 rows x 6 real-scale boxes)
  // =========================================================================
  const cabW = 2.38;
  const cabD = 0.28;
  const cabCenterZ = 0.132; // flush against plaster wall (-0.015), spans local Z in [-0.008 .. +0.272]

  // Cozy fluted-walnut lower credenza plinth (Y=0..0.69m)
  makeBox(cabW, 0.06, cabD - 0.02, matWalnutDark, 0, 0.03, cabCenterZ - 0.008);
  makeBox(cabW - 0.04, 0.61, cabD - 0.03, matWalnutFluted, 0, 0.365, cabCenterZ - 0.01);
  makeBox(cabW - 0.02, 0.016, 0.012, matBrassAged, 0, 0.062, cabCenterZ + cabD / 2 - 0.018);

  // Back display panel + side walnut cheeks
  makeBox(cabW, 0.82, 0.020, matWalnutDark, 0, 1.10, 0.002);
  makeBox(0.042, 0.84, cabD, matWalnutDark, -cabW / 2 + 0.021, 1.10, cabCenterZ);
  makeBox(0.042, 0.84, cabD, matWalnutDark, cabW / 2 - 0.021, 1.10, cabCenterZ);

  // Lower tasting plank (top surface at ROW_BOT_Y = 0.72m)
  const plankH = 0.032;
  makeBox(cabW + 0.02, plankH, cabD + 0.02, matWalnut, 0, ROW_BOT_Y - plankH / 2, cabCenterZ + 0.008);
  makeBox(cabW + 0.02, 0.01, 0.008, matBrass, 0, ROW_BOT_Y - plankH / 2, cabCenterZ + cabD / 2 + 0.02);

  // Upper tasting plank (top surface at ROW_TOP_Y = 1.12m)
  makeBox(cabW - 0.04, plankH, cabD, matWalnut, 0, ROW_TOP_Y - plankH / 2, cabCenterZ);
  makeBox(cabW - 0.04, 0.009, 0.008, matBrass, 0, ROW_TOP_Y - plankH / 2, cabCenterZ + cabD / 2 + 0.004);

  // Soft floor contact shadow decal (zero dynamic shadow maps!)
  if (mats && mats.contactShadow) {
    const cs = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(cabW + 0.36, cabD + 0.42)), mats.contactShadow);
    cs.rotation.x = -Math.PI / 2;
    cs.position.set(0, 0.004, cabCenterZ + 0.06);
    cs.castShadow = false;
    cs.receiveShadow = false;
    rootGroup.add(cs);
  }

  // Single-atlas tasting shelf section (up to 12 real-scale boxes)
  const slots = buildTastingSlots();
  const shelfSection = createShelfSection({
    THREE,
    F,
    Tex,
    maxAniso: Math.min(8, maxAniso || 4),
    maxBoxes: SHELF_SLOTS_COUNT,
    scale: BOX_SCALE,
  });
  rootGroup.add(shelfSection.group);

  // =========================================================================
  // 3. STATE
  // =========================================================================
  let visible = false;
  let disposed = false;
  let currentProfile = null;
  let stockedForUserKey = null;
  let stampsCount = 0;
  let targetStamps = 10;
  let stampAnim = null; // { index, t }
  const stampTiers = new Map(); // slotIndex -> "S+" | "S" | "A" | ...

  let shelfGames = new Array(SHELF_SLOTS_COUNT).fill(null);
  let suggestionsBackup = [];
  let queue = [];
  const seenIds = new Set();
  const ratedIds = new Set();

  let activeQuery = "";
  let searchReserve = [];
  let searchTimer = null;
  let searchToken = 0;
  let isLoadingBatch = false;
  let completionTimer = null;
  let completionTriggered = false;
  let hoveredMesh = null;

  let selectedIndex = null;
  let allGenres = [];
  let selectedGenres = new Set();
  let genresOpen = false;
  let slidersOpen = false;
  let savingRating = false;

  // =========================================================================
  // 4. HIGH-RES 10-STAMP BOARD CANVAS DRAWING
  // =========================================================================
  function drawStampSeal(c, cx, cy, size, slotIdx, scale, alpha, tierLabel) {
    c.save();
    c.translate(cx, cy);
    const deg = STAMP_ANGLES_DEG[slotIdx % STAMP_ANGLES_DEG.length];
    c.rotate((deg * Math.PI) / 180);
    c.scale(scale, scale);
    c.globalAlpha = Math.max(0, Math.min(1, alpha));

    const rOuter = size * 0.41;
    const rInner = size * 0.31;
    c.strokeStyle = "#9b1f1a";
    c.fillStyle = "rgba(155, 31, 26, 0.11)";
    c.lineWidth = Math.max(3, size * 0.048);

    c.beginPath();
    c.arc(0, 0, rOuter, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    c.lineWidth = Math.max(1.8, size * 0.022);
    c.beginPath();
    c.arc(0, 0, rInner, 0, Math.PI * 2);
    c.stroke();

    // Central glyph (Tier badge if rated in this session, else stamped Dominaria star seal)
    c.fillStyle = "#9b1f1a";
    c.textAlign = "center";
    c.textBaseline = "middle";
    if (tierLabel) {
      c.font = `700 ${Math.round(size * 0.34)}px "Space Grotesk", "Inter", "Plus Jakarta Sans", sans-serif`;
      c.fillText(tierLabel, 0, -2);
      c.font = `400 ${Math.round(size * 0.14)}px "Special Elite", Georgia, serif`;
      c.fillText("50/50", 0, size * 0.21);
    } else {
      c.font = `400 ${Math.round(size * 0.44)}px "Special Elite", Georgia, serif`;
      c.fillText("★", 0, 3);
    }
    c.restore();
  }

  function drawBoard() {
    const c = boardCtx;
    const w = boardCanvas.width;
    const h = boardCanvas.height;
    const target = Math.max(1, targetStamps || 10);
    const filled = Math.max(0, Math.min(target, stampsCount));
    const done = filled >= target;

    // Warm archival cream cardstock
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#e5d7b8");
    bg.addColorStop(1, "#d5c39c");
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);

    // Subtle paper fibers
    c.fillStyle = "rgba(70, 50, 24, 0.035)";
    for (let y = 14; y < h; y += 22) {
      c.fillRect(24, y, w - 48, 1);
    }

    // Outer walnut-ink & brass double border
    c.strokeStyle = "#4d381d";
    c.lineWidth = 6;
    c.strokeRect(12, 12, w - 24, h - 24);
    c.strokeStyle = "#9e7a3b";
    c.lineWidth = 2;
    c.strokeRect(22, 22, w - 44, h - 44);

    // Header text (clean modern Space Grotesk + Inter in natural case)
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#6e5128";
    c.font = '600 18px "Inter", "Plus Jakarta Sans", sans-serif';
    c.fillText("Club Dominaria — Calibración 50/50", w / 2, 48);

    c.fillStyle = "#24190d";
    c.font = '700 42px "Space Grotesk", "Inter", "Plus Jakarta Sans", sans-serif';
    c.fillText("Tarjeta de nuevo socio — 10 sellos", w / 2, 90);

    c.fillStyle = "#574326";
    c.font = '500 20px "Inter", "Plus Jakarta Sans", sans-serif';
    const subLine = currentProfile
      ? `${currentProfile.display_name || currentProfile.username} — ${filled} de ${target} sellos completados`
      : "Elige una tarjeta en el Mostrador y puntúa 10 videojuegos que conozcas";
    c.fillText(subLine, w / 2, 128);

    // 10 Stamp Slots (2 rows x 5 columns)
    const cols = 5;
    const rows = Math.ceil(target / cols);
    const gapX = 22;
    const gapY = 18;
    const topY = 158;
    const availW = w - 132;
    const availH = h - topY - 34;
    const cellSize = Math.floor(Math.min((availW - gapX * (cols - 1)) / cols, (availH - gapY * (rows - 1)) / rows));
    const gridW = cols * cellSize + (cols - 1) * gapX;
    const startX = (w - gridW) / 2;

    for (let i = 0; i < target; i += 1) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const sx = startX + col * (cellSize + gapX);
      const sy = topY + row * (cellSize + gapY);

      c.fillStyle = "rgba(255, 250, 236, 0.45)";
      c.fillRect(sx, sy, cellSize, cellSize);

      c.strokeStyle = "#6b5432";
      c.lineWidth = 3;
      c.setLineDash([8, 6]);
      c.strokeRect(sx, sy, cellSize, cellSize);
      c.setLineDash([]);

      // Small corner slot number (authentic stamped numeral)
      c.fillStyle = "rgba(68, 48, 22, 0.48)";
      c.font = '400 15px "Special Elite", Georgia, serif';
      c.textAlign = "left";
      c.fillText(String(i + 1).padStart(2, "0"), sx + 8, sy + 16);
      c.textAlign = "center";

      if (i < filled) {
        const anim = stampAnim && stampAnim.index === i;
        const p = anim ? easeOutCubic(Math.min(1, stampAnim.t)) : 1;
        const sc = anim ? 1 + (1 - p) * 0.92 : 1;
        const al = anim ? 0.15 + p * 0.85 : 1;
        drawStampSeal(c, sx + cellSize / 2, sy + cellSize / 2 + 2, cellSize, i, sc, al, stampTiers.get(i));
      } else {
        c.fillStyle = "rgba(68, 48, 22, 0.34)";
        c.font = `400 ${Math.round(cellSize * 0.36)}px "Special Elite", Georgia, serif`;
        c.fillText(String(i + 1), sx + cellSize / 2, sy + cellSize / 2 + 4);
      }
    }

    // Completion ink-stamp banner at 10/10
    if (done) {
      c.save();
      c.translate(w / 2, topY + (rows * cellSize + (rows - 1) * gapY) / 2);
      c.rotate(-0.07);
      const bw = w * 0.76;
      const bh = 94;
      c.fillStyle = "rgba(148, 25, 21, 0.94)";
      c.fillRect(-bw / 2, -bh / 2, bw, bh);
      c.strokeStyle = "#f4d793";
      c.lineWidth = 4;
      c.strokeRect(-bw / 2 + 8, -bh / 2 + 8, bw - 16, bh - 16);
      c.fillStyle = "#fff5dc";
      c.font = '400 50px "Special Elite", Georgia, serif';
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("¡Tarjeta completada!", 0, 4);
      c.restore();
    }

    boardTex.needsUpdate = true;
  }

  function startStampAnimation(slotIndex) {
    stampAnim = { index: slotIndex, t: reducedMotion() ? 0.65 : 0 };
    drawBoard();
  }

  // =========================================================================
  // 5. SUBTLE PAPER OVERLAY CONTROLS (Slim top bar + Genre card + Bottom slip)
  // =========================================================================
  const host = overlayContainer || document.body;
  const overlay = el("div", "dm-wc-overlay");
  overlay.hidden = true;
  overlay.setAttribute("role", "region");
  overlay.setAttribute("aria-label", "Rincón de los 10 sellos");

  // -- Slim vintage paper toolbar below top nav --
  const topBar = el("div", "dm-wc-bar");
  const metaWrap = el("div", "dm-wc-bar__meta");
  const barTitle = el("span", "dm-wc-bar__title", "Rincón de los 10 sellos");
  const barCount = el("span", "dm-wc-bar__count", "0 / 10 sellos");
  barCount.setAttribute("aria-live", "polite");
  metaWrap.append(barTitle, barCount);

  const searchWrap = el("div", "dm-wc-search");
  searchWrap.setAttribute("role", "search");
  const searchInput = document.createElement("input");
  searchInput.type = "search";
  searchInput.placeholder = "Buscar un juego que recuerdes…";
  searchInput.autocomplete = "off";
  searchInput.spellcheck = false;
  searchInput.setAttribute("aria-label", "Buscar un videojuego para puntuar");
  const searchClear = el("button", "dm-wc-search__clear", "×");
  searchClear.type = "button";
  searchClear.hidden = true;
  searchClear.setAttribute("aria-label", "Limpiar búsqueda");
  searchWrap.append(searchInput, searchClear);

  const actionsWrap = el("div", "dm-wc-bar__actions");
  const moreBtn = el("button", "dm-wc-btn", "Cargar más juegos ↻");
  moreBtn.type = "button";
  const genresToggleBtn = el("button", "dm-wc-btn", "Elegir géneros favoritos");
  genresToggleBtn.type = "button";
  const goRecsBtn = el("button", "dm-wc-btn dm-wc-btn--stamp", "Ver mis Recomendados →");
  goRecsBtn.type = "button";
  goRecsBtn.hidden = true;
  actionsWrap.append(moreBtn, genresToggleBtn, goRecsBtn);

  topBar.append(metaWrap, searchWrap, actionsWrap);

  const statusNote = el("p", "dm-wc-note");
  statusNote.setAttribute("role", "status");

  // -- Vintage cream genre selector index card --
  const genresPanel = el("section", "dm-wc-genres");
  genresPanel.hidden = true;
  genresPanel.setAttribute("aria-label", "Elegir géneros favoritos");

  // -- Compact bottom paper rating slip (NEVER covers the 3D wall!) --
  const ratingSlip = el("section", "dm-wc-slip");
  ratingSlip.hidden = true;
  ratingSlip.setAttribute("aria-label", "Ficha rápida de puntuación 50/50");

  overlay.append(topBar, statusNote, genresPanel, ratingSlip);
  host.appendChild(overlay);

  function setNote(text) {
    statusNote.textContent = text || "";
  }

  function syncTopBar() {
    const filled = Math.min(targetStamps, stampsCount);
    barCount.textContent = `${filled} / ${targetStamps} sellos`;
    searchClear.hidden = !searchInput.value;
    moreBtn.disabled = isLoadingBatch;
    moreBtn.textContent = activeQuery ? "Volver a sugerencias" : "Cargar más juegos ↻";
    genresToggleBtn.classList.toggle("is-active", genresOpen);
    goRecsBtn.hidden = stampsCount < targetStamps;
  }

  // =========================================================================
  // 6. GAME QUEUE, PLATFORM SELECTION & SHELF STOCKING
  // =========================================================================
  function preferredPlatformFor(game) {
    if (!game) return "PC";
    const plats = Array.isArray(game.platforms) ? game.platforms : [];
    const owned = (currentProfile && Array.isArray(currentProfile.owned_platforms))
      ? currentProfile.owned_platforms
      : [];
    const match = plats.find((p) => owned.includes(p));
    return match || game.platform || plats[0] || (F && F.getFormat ? F.getFormat(game.case_format).code : "PC");
  }

  function prepareGameForShelf(game) {
    if (!game) return null;
    const plat = preferredPlatformFor(game);
    return { ...game, platform: plat };
  }

  async function refillQueue(count = 24) {
    if (!Store || typeof Store.getOnboardingGames !== "function") return [];
    const excludeArr = Array.from(seenIds).slice(-120);
    const params = {
      n: count,
      exclude: excludeArr.length ? excludeArr.join(",") : undefined,
    };
    if (currentProfile && Array.isArray(currentProfile.owned_platforms) && currentProfile.owned_platforms.length) {
      params.platform = currentProfile.owned_platforms;
    }
    if (selectedGenres.size) {
      params.genre = Array.from(selectedGenres);
    }
    try {
      const resp = await Store.getOnboardingGames(params);
      const list = (resp && Array.isArray(resp.games)) ? resp.games : [];
      const fresh = [];
      for (const g of list) {
        if (!g || ratedIds.has(g.game_id) || seenIds.has(g.game_id)) continue;
        seenIds.add(g.game_id);
        fresh.push(prepareGameForShelf(g));
      }
      queue.push(...fresh);
      return fresh;
    } catch {
      return [];
    }
  }

  async function takeNextFromQueue() {
    if (activeQuery) {
      while (searchReserve.length) {
        const cand = searchReserve.shift();
        if (cand && !ratedIds.has(cand.game_id) && !shelfGames.some((s) => s && s.game_id === cand.game_id)) {
          return prepareGameForShelf(cand);
        }
      }
      return null;
    }
    if (queue.length < 6) {
      // Top up asynchronously when queue runs low
      refillQueue(24).catch(() => {});
    }
    if (!queue.length) {
      await refillQueue(24);
    }
    while (queue.length) {
      const cand = queue.shift();
      if (cand && !ratedIds.has(cand.game_id) && !shelfGames.some((s) => s && s.game_id === cand.game_id)) {
        return cand;
      }
    }
    return null;
  }

  function applyGamesToShelf(gamesList) {
    const padded = new Array(SHELF_SLOTS_COUNT).fill(null);
    for (let i = 0; i < SHELF_SLOTS_COUNT; i += 1) {
      padded[i] = gamesList[i] ? prepareGameForShelf(gamesList[i]) : null;
    }
    shelfGames = padded;
    shelfSection.setGames(shelfGames, { slots, scale: BOX_SCALE });
    closeRatingSlip();
  }

  async function loadFreshBatch() {
    if (isLoadingBatch || disposed) return;
    isLoadingBatch = true;
    activeQuery = "";
    searchInput.value = "";
    searchReserve = [];
    syncTopBar();
    setNote("Colocando 12 cajas clásicas en la estantería de cata…");

    try {
      if (queue.length < SHELF_SLOTS_COUNT) {
        await refillQueue(24);
      }
      // If everything was exhausted, reset seenIds (except ratedIds) and re-fetch cleanly
      if (!queue.length && seenIds.size > ratedIds.size) {
        seenIds.clear();
        ratedIds.forEach((id) => seenIds.add(id));
        await refillQueue(24);
      }
      const batch = [];
      for (let i = 0; i < SHELF_SLOTS_COUNT; i += 1) {
        const next = queue.shift();
        if (!next) break;
        batch.push(next);
      }
      suggestionsBackup = batch.slice();
      applyGamesToShelf(batch);
      if (batch.length) {
        setNote("Haz clic en cualquier caja para darle tu sello 50/50 o cambiarla.");
      } else {
        setNote("No quedan más juegos con estos filtros. Prueba el buscador o cambia tus géneros.");
      }
    } finally {
      isLoadingBatch = false;
      syncTopBar();
    }
  }

  async function swapSlotAt(index) {
    if (index < 0 || index >= SHELF_SLOTS_COUNT || disposed) return;
    const nextGame = await takeNextFromQueue();
    if (disposed) return;
    shelfGames[index] = nextGame;
    if (!activeQuery) suggestionsBackup[index] = nextGame;
    shelfSection.replaceBox(index, nextGame, {
      platformOverride: nextGame ? nextGame.platform : null,
      scale: BOX_SCALE,
    });
  }

  // =========================================================================
  // 7. SEARCH BAR ("Buscar un juego que recuerdes")
  // =========================================================================
  async function runSearch(query) {
    const token = (searchToken += 1);
    const clean = String(query || "").trim();
    if (clean.length < 2) {
      if (!clean) restoreSuggestions();
      else setNote("Escribe al menos 2 letras para buscar en el archivo.");
      return;
    }
    if (!Store || typeof Store.listGames !== "function") return;
    setNote(`Buscando “${clean}” en el catálogo…`);
    try {
      const resp = await Store.listGames({ search: clean, page_size: 18, order: "most_rated" });
      if (token !== searchToken || disposed) return;
      const hits = (resp && Array.isArray(resp.games)) ? resp.games : [];
      activeQuery = clean;
      const top12 = hits.slice(0, SHELF_SLOTS_COUNT).map(prepareGameForShelf);
      searchReserve = hits.slice(SHELF_SLOTS_COUNT).map(prepareGameForShelf);
      applyGamesToShelf(top12);
      syncTopBar();
      setNote(top12.length ? `Resultados para “${clean}” — haz clic en una caja para sellarla.` : `Sin resultados para “${clean}”.`);
    } catch {
      if (token !== searchToken) return;
      setNote("No se pudo buscar en el catálogo ahora mismo.");
    }
  }

  function restoreSuggestions() {
    window.clearTimeout(searchTimer);
    searchToken += 1;
    searchInput.value = "";
    if (!activeQuery) {
      syncTopBar();
      return;
    }
    activeQuery = "";
    searchReserve = [];
    if (suggestionsBackup.length) {
      applyGamesToShelf(suggestionsBackup);
      // Swap out any suggestion that was rated while searching
      suggestionsBackup.forEach((g, idx) => {
        if (g && ratedIds.has(g.game_id)) {
          swapSlotAt(idx);
        }
      });
      setNote("De vuelta a tus sugerencias de cata.");
    } else {
      loadFreshBatch();
    }
    syncTopBar();
  }

  searchInput.addEventListener("input", () => {
    window.clearTimeout(searchTimer);
    syncTopBar();
    const val = searchInput.value.trim();
    if (!val) {
      restoreSuggestions();
      return;
    }
    searchTimer = window.setTimeout(() => runSearch(val), 280);
  });

  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      window.clearTimeout(searchTimer);
      runSearch(searchInput.value);
    } else if (e.key === "Escape" && searchInput.value) {
      e.preventDefault();
      e.stopPropagation();
      restoreSuggestions();
    }
  });

  searchClear.addEventListener("click", () => {
    restoreSuggestions();
    searchInput.focus({ preventScroll: true });
  });

  moreBtn.addEventListener("click", () => {
    playTick();
    if (activeQuery) restoreSuggestions();
    else loadFreshBatch();
  });

  goRecsBtn.addEventListener("click", () => {
    ringBell();
    if (typeof onComplete === "function") onComplete(currentProfile);
  });

  // =========================================================================
  // 8. GENRES QUICK TOGGLE ("Elegir géneros favoritos" -> Store.setGenres)
  // =========================================================================
  async function ensureGenresLoaded() {
    if (allGenres.length || !Store || typeof Store.getGenres !== "function") return;
    try {
      const resp = await Store.getGenres();
      allGenres = (resp && Array.isArray(resp.genres)) ? resp.genres : [];
    } catch {
      allGenres = [];
    }
  }

  function renderGenresPanel() {
    genresPanel.textContent = "";
    const head = el("div", "dm-wc-genres__head");
    head.append(
      el("h3", "", "Elige tus géneros favoritos"),
      el("span", "dm-wc-slip__meta", `${selectedGenres.size} seleccionados`)
    );
    genresPanel.appendChild(head);

    const chips = el("div", "dm-wc-genres__chips");
    if (!allGenres.length) {
      chips.appendChild(el("span", "dm-wc-slip__meta", "Cargando géneros…"));
    } else {
      allGenres.forEach((g) => {
        const b = el("button", `dm-wc-genre-chip${selectedGenres.has(g) ? " is-active" : ""}`, g);
        b.type = "button";
        b.addEventListener("click", () => {
          if (selectedGenres.has(g)) selectedGenres.delete(g);
          else selectedGenres.add(g);
          playTick();
          renderGenresPanel();
        });
        chips.appendChild(b);
      });
    }
    genresPanel.appendChild(chips);

    const foot = el("div", "dm-wc-genres__foot");
    const msg = el("span", "dm-wc-slip__err");
    const btnGroup = el("div", "dm-wc-bar__actions");
    const closeBtn = el("button", "dm-wc-btn", "Cerrar");
    closeBtn.type = "button";
    closeBtn.addEventListener("click", () => {
      genresOpen = false;
      genresPanel.hidden = true;
      syncTopBar();
    });
    const saveBtn = el("button", "dm-wc-btn dm-wc-btn--stamp", "Guardar y renovar estantería");
    saveBtn.type = "button";
    saveBtn.disabled = !currentProfile;
    if (!currentProfile) {
      msg.textContent = "Inicia sesión en el Mostrador para guardar géneros.";
    }
    saveBtn.addEventListener("click", async () => {
      if (!Store || !currentProfile) return;
      saveBtn.disabled = true;
      msg.textContent = "";
      try {
        await Store.setGenres(Array.from(selectedGenres));
        currentProfile = { ...currentProfile, favourite_genres: Array.from(selectedGenres) };
        genresOpen = false;
        genresPanel.hidden = true;
        syncTopBar();
        queue = [];
        seenIds.clear();
        ratedIds.forEach((id) => seenIds.add(id));
        playTick();
        await loadFreshBatch();
      } catch (err) {
        saveBtn.disabled = false;
        msg.textContent = (err && err.message) || "No se pudieron guardar los géneros.";
      }
    });
    btnGroup.append(closeBtn, saveBtn);
    foot.append(msg, btnGroup);
    genresPanel.appendChild(foot);
  }

  genresToggleBtn.addEventListener("click", async () => {
    genresOpen = !genresOpen;
    playTick();
    if (genresOpen) {
      closeRatingSlip();
      genresPanel.hidden = false;
      renderGenresPanel();
      await ensureGenresLoaded();
      if (genresOpen && !disposed) renderGenresPanel();
    } else {
      genresPanel.hidden = true;
    }
    syncTopBar();
  });

  // =========================================================================
  // 9. COMPACT BOTTOM PAPER RATING SLIP (1-click tiers OR 50/50 sliders OR Skip)
  // =========================================================================
  function closeRatingSlip() {
    selectedIndex = null;
    slidersOpen = false;
    ratingSlip.hidden = true;
    ratingSlip.textContent = "";
  }

  function openRatingSlip(index) {
    const game = shelfGames[index];
    if (!game) return;
    selectedIndex = index;
    genresOpen = false;
    genresPanel.hidden = true;
    syncTopBar();

    const plats = Array.isArray(game.platforms) && game.platforms.length ? game.platforms : [game.platform || "PC"];
    let chosenPlat = game.platform && plats.includes(game.platform) ? game.platform : plats[0];
    let objVal = 84;
    let subjVal = 86;

    function renderSlip() {
      ratingSlip.textContent = "";

      const top = el("div", "dm-wc-slip__top");
      const info = el("div", "dm-wc-slip__game");
      info.append(
        el("h3", "dm-wc-slip__title", game.name || "Videojuego"),
        el("span", "dm-wc-slip__meta", `${chosenPlat} · ${game.release_year || "—"}`)
      );

      const closeBtn = el("button", "dm-wc-slip__close", "×");
      closeBtn.type = "button";
      closeBtn.setAttribute("aria-label", "Cerrar ficha de puntuación");
      closeBtn.addEventListener("click", closeRatingSlip);
      top.append(info, closeBtn);
      ratingSlip.appendChild(top);

      const body = el("div", "dm-wc-slip__body");
      const errEl = el("span", "dm-wc-slip__err");

      if (!currentProfile) {
        const guestHint = el(
          "span",
          "dm-wc-slip__meta",
          "Elige tu tarjeta de socio en el Mostrador para sellar tus puntuaciones 50/50."
        );
        const skipBtn = el("button", "dm-wc-btn dm-wc-btn--skip", "No lo he jugado ↻");
        skipBtn.type = "button";
        skipBtn.addEventListener("click", () => handleSkip(index));
        body.append(guestHint, skipBtn);
        ratingSlip.appendChild(body);
        ratingSlip.hidden = false;
        return;
      }

      // 1-click quick 50/50 preset tiers
      const presets = el("div", "dm-wc-presets");
      QUICK_TIERS.forEach((qt) => {
        const b = el("button", "dm-wc-preset");
        b.type = "button";
        b.disabled = savingRating;
        b.append(el("strong", "", qt.tier), document.createTextNode(` ${qt.score}`));
        b.title = `Sellar rápido con ${qt.score}/100 (${qt.tier})`;
        b.addEventListener("click", () => submitRating(index, game, chosenPlat, qt.score, qt.score, errEl));
        presets.appendChild(b);
      });

      const rightControls = el("div", "dm-wc-slip__right");
      const exactBtn = el("button", `dm-wc-btn${slidersOpen ? " is-active" : ""}`, "50/50 exacto");
      exactBtn.type = "button";
      exactBtn.addEventListener("click", () => {
        slidersOpen = !slidersOpen;
        playTick();
        renderSlip();
      });

      const skipBtn = el("button", "dm-wc-btn dm-wc-btn--skip", "No lo he jugado");
      skipBtn.type = "button";
      skipBtn.disabled = savingRating;
      skipBtn.addEventListener("click", () => handleSkip(index));

      rightControls.append(exactBtn, skipBtn);
      body.append(presets, rightControls);
      ratingSlip.appendChild(body);

      // Optional compact Objective + Subjective sliders
      if (slidersOpen) {
        const slRow = el("div", "dm-wc-sliders");

        const objLbl = el("label", "dm-wc-slider-lbl");
        const objOut = el("span", "", String(objVal));
        const objInput = document.createElement("input");
        objInput.type = "range";
        objInput.min = "0";
        objInput.max = "100";
        objInput.step = "1";
        objInput.value = String(objVal);
        objLbl.append(document.createTextNode("Obj 50%: "), objInput, objOut);

        const subjLbl = el("label", "dm-wc-slider-lbl");
        const subjOut = el("span", "", String(subjVal));
        const subjInput = document.createElement("input");
        subjInput.type = "range";
        subjInput.min = "0";
        subjInput.max = "100";
        subjInput.step = "1";
        subjInput.value = String(subjVal);
        subjLbl.append(document.createTextNode("Subj 50%: "), subjInput, subjOut);

        const badge = el("span", "dm-wc-final-badge");
        const syncFinal = () => {
          const fin = Math.round(((objVal + subjVal) / 2) * 10) / 10;
          const tier = F && F.scoreToTier ? F.scoreToTier(fin) : "";
          badge.textContent = `${tier ? `${tier} · ` : ""}${fin.toFixed(1)}`;
        };
        syncFinal();

        objInput.addEventListener("input", () => {
          objVal = Number(objInput.value);
          objOut.textContent = String(objVal);
          syncFinal();
        });
        subjInput.addEventListener("input", () => {
          subjVal = Number(subjInput.value);
          subjOut.textContent = String(subjVal);
          syncFinal();
        });

        const sealBtn = el("button", "dm-wc-btn dm-wc-btn--stamp", "Sellar nota ✓");
        sealBtn.type = "button";
        sealBtn.disabled = savingRating;
        sealBtn.addEventListener("click", () => submitRating(index, game, chosenPlat, objVal, subjVal, errEl));

        slRow.append(objLbl, subjLbl, badge, sealBtn);
        ratingSlip.appendChild(slRow);
      }

      if (errEl.textContent) ratingSlip.appendChild(errEl);
      ratingSlip.hidden = false;
    }

    renderSlip();
  }

  async function handleSkip(index) {
    const game = shelfGames[index];
    if (!game) return;
    seenIds.add(game.game_id);
    playTick();
    closeRatingSlip();
    setNote(`Cambiando “${game.name}” por otro título…`);
    await swapSlotAt(index);
    if (!disposed) setNote("Haz clic en cualquier caja para sellarla o cambiarla.");
  }

  async function submitRating(index, game, platform, objectiveScore, subjectiveScore, errEl) {
    if (savingRating || !Store || !currentProfile) return;
    savingRating = true;
    ratingSlip.querySelectorAll("button").forEach((b) => {
      b.disabled = true;
    });

    const prevCount = stampsCount;
    try {
      const saved = await Store.saveDiaryGame(game.game_id, {
        platform: platform || preferredPlatformFor(game),
        status: "Completado",
        objective_score: Number(objectiveScore),
        subjective_score: Number(subjectiveScore),
      });

      ratedIds.add(game.game_id);
      seenIds.add(game.game_id);

      // Sync exact rated count from profile (or increment optimistically)
      let updatedProfile = currentProfile;
      try {
        if (typeof Store.getMe === "function") {
          updatedProfile = await Store.getMe();
        }
      } catch {}

      if (updatedProfile && Number.isFinite(Number(updatedProfile.n_rated))) {
        currentProfile = updatedProfile;
        stampsCount = Number(updatedProfile.n_rated);
        targetStamps = Number(updatedProfile.onboarding_target || 10);
      } else {
        stampsCount += 1;
      }

      const finalScore = (Number(objectiveScore) + Number(subjectiveScore)) / 2;
      const tier = (saved && saved.tier) || (F && F.scoreToTier ? F.scoreToTier(finalScore) : "");
      const stampedSlot = Math.max(0, Math.min(targetStamps - 1, stampsCount - 1));
      if (tier) stampTiers.set(stampedSlot, tier);

      startStampAnimation(stampedSlot);
      playTick();
      closeRatingSlip();
      syncTopBar();

      setNote(`¡Sello guardado para “${game.name}” (${tier || finalScore.toFixed(0)})!`);

      if (typeof onRated === "function") {
        onRated({
          game,
          entry: saved,
          profile: currentProfile,
          stamps: stampsCount,
          target: targetStamps,
        });
      }

      const justCompleted = prevCount < targetStamps && stampsCount >= targetStamps;
      if (justCompleted && !completionTriggered) {
        completionTriggered = true;
        ringBell();
        drawBoard();
        syncTopBar();
        setNote("¡Tarjeta completada! Caminando hacia tus Recomendaciones personalizadas…");
        completionTimer = window.setTimeout(() => {
          completionTimer = null;
          if (!disposed && typeof onComplete === "function") {
            onComplete(currentProfile);
          }
        }, reducedMotion() ? 1050 : 1750);
      } else {
        // Immediately swap the rated box out for the next game in the queue
        await swapSlotAt(index);
      }
    } catch (err) {
      if (errEl) {
        errEl.textContent = (err && err.message) || "No se pudo guardar el sello.";
        if (!errEl.parentElement) ratingSlip.appendChild(errEl);
      }
      ratingSlip.querySelectorAll("button").forEach((b) => {
        b.disabled = false;
      });
    } finally {
      savingRating = false;
    }
  }

  function ringBell() {
    try {
      if (Music && typeof Music.playDoorBell === "function") Music.playDoorBell();
    } catch {}
  }

  function playTick() {
    try {
      if (Music && typeof Music.playTick === "function") Music.playTick();
    } catch {}
  }

  // =========================================================================
  // 10. PUBLIC API
  // =========================================================================
  async function prepare() {
    drawBoard();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!disposed) drawBoard();
      });
    }
    ensureGenresLoaded().catch(() => {});
    if (!shelfGames.some(Boolean)) {
      await loadFreshBatch();
    }
  }

  async function show(profile) {
    if (disposed) return;
    if (profile !== undefined) currentProfile = profile;

    const userKey = currentProfile ? `${currentProfile.id || currentProfile.username}` : "guest";
    stampsCount = Number((currentProfile && currentProfile.n_rated) || 0);
    targetStamps = Number((currentProfile && currentProfile.onboarding_target) || 10);
    selectedGenres = new Set((currentProfile && currentProfile.favourite_genres) || []);

    if (stockedForUserKey !== userKey) {
      stockedForUserKey = userKey;
      completionTriggered = false;
      stampTiers.clear();
      queue = [];
      seenIds.clear();
      ratedIds.clear();
      activeQuery = "";
      searchReserve = [];
      searchInput.value = "";
      suggestionsBackup = [];
      await loadFreshBatch();
    }

    visible = true;
    overlay.hidden = false;
    genresOpen = false;
    genresPanel.hidden = true;
    closeRatingSlip();
    drawBoard();
    syncTopBar();
    setNote(
      stampsCount >= targetStamps
        ? "¡Tarjeta completada! Puedes seguir sellando juegos o ver tus Recomendados."
        : "Haz clic en una caja para darle tu nota 50/50 o pulsa «No lo he jugado»."
    );
  }

  function hide() {
    visible = false;
    overlay.hidden = true;
    genresOpen = false;
    genresPanel.hidden = true;
    closeRatingSlip();
    setHover(null);
    if (completionTimer) {
      window.clearTimeout(completionTimer);
      completionTimer = null;
    }
  }

  function getPickables() {
    return shelfSection.getPickables();
  }

  function handleBoxClick(mesh) {
    if (!mesh || !mesh.userData) return false;
    let idx = Number.isInteger(mesh.userData.index) ? mesh.userData.index : -1;
    if (idx < 0 || !shelfGames[idx]) {
      const gid = mesh.userData.game && mesh.userData.game.game_id;
      if (gid != null) idx = shelfGames.findIndex((g) => g && g.game_id === gid);
    }
    if (idx < 0 || !shelfGames[idx]) return false;
    playTick();
    openRatingSlip(idx);
    return true;
  }

  function setHover(meshOrNull) {
    if (meshOrNull !== hoveredMesh) {
      hoveredMesh = meshOrNull || null;
      if (hoveredMesh) playTick();
    }
    shelfSection.setHover(hoveredMesh);
  }

  function update(dt) {
    const step = Math.min(0.05, dt || 0.016);
    shelfSection.update(step);
    if (stampAnim) {
      stampAnim.t += step / (reducedMotion() ? 0.22 : 0.42);
      if (stampAnim.t >= 1) stampAnim = null;
      drawBoard();
    }
  }

  function dispose() {
    disposed = true;
    visible = false;
    window.clearTimeout(searchTimer);
    if (completionTimer) window.clearTimeout(completionTimer);
    shelfSection.dispose();
    if (anchor && rootGroup.parent === anchor) anchor.remove(rootGroup);
    ownGeos.forEach((g) => g.dispose());
    ownMats.forEach((m) => m.dispose());
    ownTexs.forEach((t) => t.dispose());
    overlay.remove();
  }

  // Initial board paint so it looks crisp even before entering the corner
  drawBoard();

  return {
    prepare,
    show,
    hide,
    getPickables,
    handleBoxClick,
    setHover,
    update,
    dispose,
  };
}
