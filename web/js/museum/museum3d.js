/*
 * DOMINARIA · 60 FPS Cozy 2-Room 3D Boutique Controller
 *
 * Orchestrates:
 *   - 60 FPS WebGL renderer (pixelRatio <= 1.5, ZERO dynamic shadows, ACESFilmic exposure 0.90,
 *     visibilitychange pause/resume, full beforeunload disposal)
 *   - Single-atlas shelf sections (shelf-atlas.js) for Window, Recommendations, Catalogue Aisle & Diary 50/50
 *   - 100% diegetic spaces with ZERO hover tooltips & ZERO black modal drawers:
 *       * Reception Counter: Discoloco top-down fanned physical cards & paper slips (counter-desk.js)
 *       * 10-Stamp Corner: 3D framed Stamp Board + 12-box tasting shelf (welcome-corner.js)
 *       * Private Collector Salon: 26-Console Media Wall + interactive wall-mounted OLED TV (console-wall.js)
 *   - 100% centered, symmetrical cameras with smooth FOV interpolation & wall-safe CatmullRom splines
 *     routed cleanly through double glass doors [0, 1.56, 0] and semicircular arch [5.20, 1.54, -7.35]
 *   - True Shelf-to-Hand 3D Case Flight via DominariaCaseModal (100% WebGL + removable manual)
 */
import * as THREE from "../../vendor/three/three.module.min.js";
import { createMuseumMaterials } from "./materials.js";
import { buildMuseumArchitecture } from "./architecture.js";
import { createShelfSection } from "./shelf-atlas.js";
import { createConsoleWall } from "./console-wall.js";
import { createCounterDesk } from "./counter-desk.js";
import { createWelcomeCorner } from "./welcome-corner.js";

const F = window.DominariaFormats;
const Tex = window.DominariaTextures;
const S = window.DominariaStore;
const Music = window.DominariaMusic;

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

/* ============================================================================
 * 1. CENTERED SYMMETRICAL CAMERA POSES & WALL-SAFE SPLINE ROUTING
 * ============================================================================ */

const ZONE_META = {
  entrance: {
    pos: [0.0, 1.62, 4.95],
    look: [0.0, 1.56, -4.5],
    fov: 45,
    room: "ext",
    page2d: "index.html",
  },
  window: {
    pos: [-3.0, 1.48, 2.25],
    look: [-3.0, 1.32, -0.68],
    fov: 44,
    room: "ext",
    page2d: "shelf.html",
  },
  counter: {
    pos: [0.0, 3.05, -6.95],
    look: [0.0, 1.02, -7.35],
    fov: 54,
    room: "shop",
    page2d: "members.html",
  },
  welcome: {
    pos: [-3.15, 1.58, -6.45],
    look: [-3.15, 1.48, -9.42],
    fov: 46,
    room: "shop",
    page2d: "onboarding.html",
  },
  shelf: {
    pos: [-2.15, 1.50, -4.90],
    look: [-5.10, 1.46, -4.90],
    fov: 46,
    room: "shop",
    page2d: "shelf.html",
  },
  catalogue: {
    pos: [3.52, 1.52, -3.20],
    look: [1.95, 1.46, -3.20],
    fov: 46,
    room: "shop",
    page2d: "catalogue.html",
  },
  salon_tv: {
    pos: [8.40, 1.48, -6.35],
    look: [8.40, 1.42, -10.22],
    fov: 46,
    room: "salon",
    page2d: "onboarding.html",
  },
  salon_diary: {
    pos: [8.35, 1.54, -7.20],
    look: [11.48, 1.52, -7.20],
    fov: 46,
    room: "salon",
    page2d: "collection.html",
  },
};

const STROLL_MIN_Z = -7.2;
const STROLL_MAX_Z = -2.6;

/**
 * Computes collision-free CatmullRom spline waypoints routed cleanly through:
 *   - Double walnut+glass entrance doors at [0, 1.56, 0] when crossing Exterior <-> Shop
 *   - Semicircular right-back arch at [5.20, 1.54, -7.35] when crossing Shop <-> Private Salon
 *   - Open south-back Catalogue Aisle mouth at [3.52, 1.54, -5.85] so the freestanding
 *     Catalogue West bookcase (X in [1.73..2.13], Z in [-5.0..-1.4]) is NEVER clipped.
 */
function buildSplinePath(fromZone, toZone, currentPos, currentLook, destPose) {
  const ptsP = [currentPos.clone()];
  const ptsL = [currentLook.clone()];

  const rFrom = ZONE_META[fromZone].room;
  const rTo = ZONE_META[toZone].room;

  const push = (p, l) => {
    ptsP.push(v3(p));
    ptsL.push(v3(l));
  };

  // Helper: route inside shop without clipping the freestanding Catalogue West bookcase
  const exitCatalogueToShop = (toHub = false) => {
    push([3.52, 1.54, -5.85], [1.2, 1.48, -6.2]);
    if (toHub) push([0.35, 1.56, -5.70], [0.0, 1.54, -2.5]);
  };
  const enterCatalogueFromShop = () => {
    push([3.52, 1.54, -5.85], [3.52, 1.48, -3.20]);
  };

  if (rFrom === rTo) {
    // Same room: check freestanding Catalogue bookcase obstacle when moving inside Room 1
    if (rFrom === "shop") {
      if (fromZone === "catalogue" && toZone !== "catalogue") {
        exitCatalogueToShop(toZone === "shelf");
      } else if (fromZone !== "catalogue" && toZone === "catalogue") {
        if (fromZone === "counter") push([1.6, 1.75, -6.1], [3.52, 1.50, -4.5]);
        enterCatalogueFromShop();
      }
    }
  } else {
    // Step 1: Exit origin room toward central hub / portal
    if (rFrom === "ext") {
      if (fromZone === "window") {
        push([-0.35, 1.56, 2.05], [0.0, 1.54, -2.5]);
      }
      push([0.0, 1.56, 1.15], [0.0, 1.54, -3.5]);
      push([0.0, 1.56, 0.0], [0.0, 1.52, -4.8]);
      push([0.0, 1.56, -2.20], [0.0, 1.50, -6.4]);
    } else if (rFrom === "salon") {
      // Always pass through the semicircular arch at [5.20, 1.54, -7.35]
      push([6.85, 1.54, -7.35], [3.2, 1.50, -7.35]);
      push([5.20, 1.54, -7.35], [1.6, 1.50, -7.35]);
      push([3.35, 1.54, -7.35], [0.0, 1.50, -6.2]);
    } else if (rFrom === "shop") {
      if (fromZone === "catalogue") {
        exitCatalogueToShop(rTo === "ext");
      } else if (fromZone === "counter" && rTo === "ext") {
        push([0.0, 1.72, -5.10], [0.0, 1.56, 0.5]);
      } else if (fromZone === "welcome" && rTo === "salon") {
        push([0.2, 1.56, -5.85], [5.20, 1.52, -7.35]);
      }
    }

    // Step 2: Traverse into destination room via its exact doorway / semicircular arch
    if (rTo === "ext") {
      push([0.0, 1.56, -2.0], [0.0, 1.56, 2.5]);
      push([0.0, 1.56, 0.0], [0.0, 1.56, 4.2]);
      push([0.0, 1.58, 1.65], [toZone === "window" ? -2.4 : 0.0, 1.48, -0.5]);
    } else if (rTo === "salon") {
      if (rFrom === "ext") {
        push([0.4, 1.56, -5.60], [5.20, 1.52, -7.35]);
      }
      push([3.35, 1.54, -7.35], [7.2, 1.50, -7.35]);
      push([5.20, 1.54, -7.35], [8.40, 1.48, -7.35]);
      push([6.95, 1.54, -7.35], [destPose.look[0], destPose.look[1], destPose.look[2]]);
    } else if (rTo === "shop") {
      if (toZone === "catalogue") {
        if (rFrom === "ext") {
          push([0.2, 1.56, -5.50], [3.52, 1.50, -4.2]);
        }
        enterCatalogueFromShop();
      } else if (toZone === "welcome" && rFrom === "salon") {
        push([0.2, 1.56, -5.85], [-3.15, 1.50, -9.42]);
      }
    }
  }

  ptsP.push(v3(destPose.pos));
  ptsL.push(v3(destPose.look));

  // Filter near-duplicate consecutive control points so CatmullRomCurve3 stays smooth
  const cleanP = [ptsP[0]];
  const cleanL = [ptsL[0]];
  for (let i = 1; i < ptsP.length; i++) {
    if (ptsP[i].distanceTo(cleanP[cleanP.length - 1]) > 0.08 || i === ptsP.length - 1) {
      cleanP.push(ptsP[i]);
      cleanL.push(ptsL[i]);
    }
  }
  return { ptsP: cleanP, ptsL: cleanL };
}

/* ============================================================================
 * 2. EXACT SLOT LAYOUTS & SCREEN PROJECTION FOR 3D SHELF-TO-HAND FLIGHT
 * ============================================================================ */

function buildWindowSlots() {
  const xs = [-0.84, -0.28, 0.28, 0.84];
  const slots = [];
  // Lower front tier (y = 0.735, z = +0.16)
  for (let c = 0; c < 4; c++) slots.push({ x: xs[c], y: 0.735, z: 0.16, ry: 0 });
  // Upper rear tier (y = 1.074, z = -0.17)
  for (let c = 0; c < 4; c++) slots.push({ x: xs[c], y: 1.074, z: -0.17, ry: 0 });
  return slots;
}

/**
 * Computes 27 bay-aligned slots (3 rows x 3 bays x 3 boxes/bay) for the Private Salon Diary wall
 * so NO box ever touches the intermediate vertical walnut mullions at x = +-0.767m.
 */
function buildDiarySlots() {
  const rowsY = [1.08, 1.60, 2.12];
  const bayCenters = [-1.533, 0.0, 1.533];
  const inBayOffsets = [-0.42, 0.0, 0.42];
  const slots = [];
  for (let r = 0; r < rowsY.length; r++) {
    for (let b = 0; b < bayCenters.length; b++) {
      for (let k = 0; k < inBayOffsets.length; k++) {
        slots.push({
          x: bayCenters[b] + inBayOffsets[k],
          y: rowsY[r],
          z: 0.03,
          ry: 0,
        });
      }
    }
  }
  return slots;
}

function projectBoxRect(mesh, camera, domEl) {
  mesh.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(mesh);
  const corners = [
    new THREE.Vector3(b.min.x, b.min.y, b.min.z),
    new THREE.Vector3(b.min.x, b.min.y, b.max.z),
    new THREE.Vector3(b.min.x, b.max.y, b.min.z),
    new THREE.Vector3(b.min.x, b.max.y, b.max.z),
    new THREE.Vector3(b.max.x, b.min.y, b.min.z),
    new THREE.Vector3(b.max.x, b.min.y, b.max.z),
    new THREE.Vector3(b.max.x, b.max.y, b.min.z),
    new THREE.Vector3(b.max.x, b.max.y, b.max.z),
  ];
  const rect = domEl.getBoundingClientRect();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of corners) {
    c.project(camera);
    const sx = rect.left + (c.x * 0.5 + 0.5) * rect.width;
    const sy = rect.top + (-c.y * 0.5 + 0.5) * rect.height;
    if (sx < minX) minX = sx;
    if (sx > maxX) maxX = sx;
    if (sy < minY) minY = sy;
    if (sy > maxY) maxY = sy;
  }
  return {
    left: minX,
    top: minY,
    width: Math.max(44, maxX - minX),
    height: Math.max(58, maxY - minY),
  };
}

/* ============================================================================
 * 3. BOOT THE 60 FPS 2-ROOM DOMINARIA BOUTIQUE
 * ============================================================================ */

async function bootMuseum() {
  const mount = document.getElementById("s3d-mount");
  const diegeticHost = document.getElementById("s3d-diegetic") || document.body;
  if (!mount) return;

  // 60 FPS disciplined renderer: hard cap pixelRatio <= 1.5, ZERO dynamic shadows, cozy exposure 0.90
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.90;
  if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
  mount.appendChild(renderer.domElement);

  const maxAniso = Math.min(8, (renderer.capabilities && renderer.capabilities.getMaxAnisotropy()) || 4);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0a09);
  scene.fog = new THREE.FogExp2(0x0d0b09, 0.018);

  const mats = createMuseumMaterials(renderer);
  const museum = buildMuseumArchitecture(scene, mats);

  const camera = new THREE.PerspectiveCamera(
    ZONE_META.entrance.fov,
    window.innerWidth / window.innerHeight,
    0.12,
    55
  );
  const camPos = v3(ZONE_META.entrance.pos);
  const camLook = v3(ZONE_META.entrance.look);
  let targetFov = ZONE_META.entrance.fov;
  camera.position.copy(camPos);
  camera.lookAt(camLook);

  /* ============================================================================
   * 4. MOUNT SINGLE-ATLAS SHELVES, 26-CONSOLE MEDIA WALL, COUNTER & 10-STAMP CORNER
   * ============================================================================ */
  const winSlots = buildWindowSlots();
  const diarySlots = buildDiarySlots();

  const winShelf = createShelfSection({ THREE, F, Tex, maxAniso, maxBoxes: 8, scale: 0.00192 });
  museum.winHolder.add(winShelf.group);

  const recShelf = createShelfSection({ THREE, F, Tex, maxAniso, maxBoxes: 24, scale: 0.00205 });
  museum.recHolder.add(recShelf.group);

  const catWestShelf = createShelfSection({ THREE, F, Tex, maxAniso, maxBoxes: 16, scale: 0.00205 });
  museum.catWestHolder.add(catWestShelf.group);

  const catEastShelf = createShelfSection({ THREE, F, Tex, maxAniso, maxBoxes: 16, scale: 0.00205 });
  museum.catEastHolder.add(catEastShelf.group);

  const diaryShelf = createShelfSection({ THREE, F, Tex, maxAniso, maxBoxes: 27, scale: 0.00190 });
  museum.diaryHolder.add(diaryShelf.group);

  const allBoxShelves = [winShelf, recShelf, catWestShelf, catEastShelf, diaryShelf];

  // Physical 26-Console Media Wall + Interactive Wall-Mounted OLED TV
  const consoleWall = createConsoleWall({ THREE, mats, F });
  museum.consoleWallAnchor.add(consoleWall.group);

  /* ============================================================================
   * 5. LIVE STATE & DIEGETIC CONTROLLERS
   * ============================================================================ */
  let currentZone = "entrance";
  let shelfStrollZ = -4.90;
  let catSide = "west"; // "west" | "east"

  let profile = null;
  let allPlatforms = [];
  let allMoods = [];
  let demoUsers = [];
  let myGames = [];
  let myStats = null;
  let salonHint = "";

  const recState = { platform: "__mine__", mood: "", mode: "discover", diverse: true };
  const catState = { search: "", platform: "", page: 1 };
  const colState = { view: "unified", platform: "" };

  const streetCta = document.getElementById("s3d-street-cta");
  const dockEl = document.getElementById("s3d-dock");
  const memberBtn = document.getElementById("s3d-member-btn");
  const link2d = document.getElementById("s3d-2d-link");

  function updateMemberPill() {
    memberBtn.textContent = profile
      ? `${S.avatarEmoji(profile.avatar)} ${profile.display_name || profile.username}`
      : "Tarjetas";
    const subEl = document.getElementById("s3d-street-sub");
    if (subEl) {
      subEl.textContent = profile
        ? `Bienvenido de nuevo, ${profile.display_name || profile.username} · ${profile.n_games} juegos · ${(profile.owned_platforms || []).length} consolas`
        : "16.531 videojuegos · 26 consolas físicas · Diario 50/50";
    }
  }

  // Discoloco Top-Down Counter Desk (fanned physical cards + paper slips)
  const counterDesk = createCounterDesk({
    container: diegeticHost,
    Store: S,
    Music,
    async onSignedIn(nextProfile, { isNew } = {}) {
      if (nextProfile) profile = nextProfile;
      salonHint = "";
      await refreshAll();
      goTo(isNew ? "welcome" : "shelf");
    },
    onBrowse() {
      goTo("shelf");
    },
    async onSignedOut() {
      profile = null;
      salonHint = "";
      await refreshAll();
    },
    onCardUpdated(updated) {
      if (updated) profile = updated;
      updateMemberPill();
      consoleWall.setUserData({ profile, stats: myStats, games: myGames });
    },
  });

  // Discoloco-Style 3D 10-Stamp Onboarding Corner (3D stamp board + 12 tasting boxes)
  const welcomeCorner = createWelcomeCorner({
    THREE,
    mats,
    anchor: museum.welcomeAnchor,
    F,
    Tex,
    Store: S,
    Music,
    createShelfSection,
    maxAniso,
    overlayContainer: diegeticHost,
    async onComplete() {
      await refreshAll();
      goTo("shelf");
    },
    async onRated({ profile: updatedProfile } = {}) {
      if (updatedProfile) profile = updatedProfile;
      updateMemberPill();
      await Promise.all([loadRecs(), loadCollection()]);
    },
  });

  function activePoseFor(zone) {
    if (zone === "shelf") {
      return {
        pos: [-2.15, 1.50, shelfStrollZ],
        look: [-5.10, 1.46, shelfStrollZ],
        fov: ZONE_META.shelf.fov,
      };
    }
    if (zone === "catalogue") {
      return {
        pos: [3.52, 1.52, -3.20],
        look: [catSide === "west" ? 1.95 : 5.10, 1.46, -3.20],
        fov: ZONE_META.catalogue.fov,
      };
    }
    return ZONE_META[zone];
  }

  /* ============================================================================
   * 6. LIVE API DATA LOADERS
   * ============================================================================ */

  async function refreshAll() {
    profile = S.getToken() ? await S.getMe().catch(() => null) : null;
    updateMemberPill();
    consoleWall.setOwned((profile && profile.owned_platforms) || []);
    counterDesk.refresh(profile);
    await Promise.all([loadRecs(), loadCatalogue(), loadCollection()]);
    if (currentZone === "welcome") {
      welcomeCorner.show(profile);
    }
    renderUI();
  }

  async function loadRecs() {
    const pv = recState.platform;
    const useMine = pv === "__mine__" && Boolean(profile && profile.owned_platforms && profile.owned_platforms.length);
    const resp = await S.recommend({
      n: 20,
      mode: recState.mode,
      diverse_franchises: recState.diverse,
      use_my_platforms: useMine,
      platforms: pv === "__mine__" || pv === "__all__" ? null : [pv],
      mood: recState.mood || null,
    }).catch(() => ({ recommendations: [] }));
    const recs = resp.recommendations || [];
    const platOverride = pv !== "__mine__" && pv !== "__all__" ? pv : null;

    recShelf.setGames(recs, {
      width: 6.4,
      rowsY: [1.12, 1.66],
      perRow: 10,
      z: 0.03,
      platformOverride: platOverride,
    });
    winShelf.setGames(recs.slice(0, 8), {
      slots: winSlots,
      platformOverride: platOverride,
    });
  }

  async function loadCatalogue() {
    const resp = await S.listGames({
      search: catState.search || undefined,
      platform: catState.platform || undefined,
      page: catState.page,
      page_size: 24,
      order: "most_rated",
    }).catch(() => ({ games: [] }));
    const items = resp.games || [];
    const platOverride = catState.platform || null;

    catWestShelf.setGames(items.slice(0, 12), {
      width: 3.45,
      rowsY: [1.12, 1.66],
      perRow: 6,
      z: 0.03,
      platformOverride: platOverride,
    });
    catEastShelf.setGames(items.slice(12, 24), {
      width: 3.45,
      rowsY: [1.12, 1.66],
      perRow: 6,
      z: 0.03,
      platformOverride: platOverride,
    });
  }

  async function loadCollection() {
    if (!profile) {
      myGames = [];
      myStats = null;
      diaryShelf.setGames([], { slots: diarySlots });
      consoleWall.setUserData({ profile: null, stats: null, games: [] });
      return;
    }
    const [gResp, stResp] = await Promise.all([
      S.getMyGames().catch(() => ({ games: [] })),
      S.getMyStats().catch(() => null),
    ]);
    myGames = gResp.games || [];
    myStats = stResp;
    consoleWall.setUserData({ profile, stats: myStats, games: myGames });
    renderDiaryShelves();
  }

  function renderDiaryShelves() {
    const list =
      colState.view === "by_console" && colState.platform
        ? myGames.filter((g) => String(g.platform || "").toUpperCase() === String(colState.platform).toUpperCase())
        : myGames;
    diaryShelf.setGames(list.slice(0, 27), {
      slots: diarySlots,
      platformOverride: colState.view === "by_console" && colState.platform ? colState.platform : null,
    });
  }

  /* ============================================================================
   * 7. MINIMAL CONTEXTUAL BOTTOM BAR (ZERO HOVER BUBBLES, ZERO BLACK DRAWERS)
   * ============================================================================ */

  function renderUI() {
    document.querySelectorAll("#s3d-zones [data-zone]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.zone === currentZone);
    });
    link2d.href = (ZONE_META[currentZone] && ZONE_META[currentZone].page2d) || "index.html";

    streetCta.hidden = currentZone !== "entrance";

    // Counter & Welcome are 100% diegetic — ZERO redundant bottom dock clutter!
    if (currentZone === "entrance" || currentZone === "counter" || currentZone === "welcome") {
      dockEl.hidden = true;
      dockEl.innerHTML = "";
      return;
    }

    dockEl.hidden = false;
    dockEl.innerHTML = "";

    if (currentZone === "window") {
      dockEl.innerHTML = `
        <span class="s3d-dock__title">Escaparate</span>
        <button type="button" class="s3d-pill-btn s3d-pill-btn--gold" id="d-w-in">Abrir puertas y entrar →</button>
        <button type="button" class="s3d-pill-btn" id="d-w-out">← Fachada</button>`;
      dockEl.querySelector("#d-w-in").addEventListener("click", () => goTo(profile ? "shelf" : "counter"));
      dockEl.querySelector("#d-w-out").addEventListener("click", () => goTo("entrance"));
      return;
    }

    if (currentZone === "shelf") {
      const platOpts = [
        `<option value="__mine__" ${recState.platform === "__mine__" ? "selected" : ""}>Mis consolas</option>`,
        `<option value="__all__" ${recState.platform === "__all__" ? "selected" : ""}>Todas</option>`,
        ...allPlatforms.map(
          (p) =>
            `<option value="${S.esc(p.code)}" ${recState.platform === p.code ? "selected" : ""}>${S.esc(p.name)}</option>`
        ),
      ].join("");
      const moodOpts = [
        `<option value="">Cualquier mood</option>`,
        ...allMoods.map(
          (m) => `<option value="${S.esc(m)}" ${recState.mood === m ? "selected" : ""}>${S.esc(m)}</option>`
        ),
      ].join("");

      dockEl.innerHTML = `
        <span class="s3d-dock__title">Recomendados</span>
        <button type="button" class="s3d-pill-btn" id="d-stroll-l" title="Pasear izquierda">←</button>
        <button type="button" class="s3d-pill-btn" id="d-stroll-r" title="Pasear derecha">→</button>
        <select id="d-r-mode" aria-label="Modo">
          <option value="discover" ${recState.mode === "discover" ? "selected" : ""}>Descubrir</option>
          <option value="backlog" ${recState.mode === "backlog" ? "selected" : ""}>Backlog</option>
        </select>
        <select id="d-r-plat" aria-label="Consola">${platOpts}</select>
        <select id="d-r-mood" aria-label="Mood">${moodOpts}</select>
        <label class="s3d-check">
          <input type="checkbox" id="d-r-div" ${recState.diverse ? "checked" : ""} /> Anti-saga
        </label>`;
      dockEl.querySelector("#d-stroll-l").addEventListener("click", () => strollShelf(-1.15));
      dockEl.querySelector("#d-stroll-r").addEventListener("click", () => strollShelf(1.15));
      dockEl.querySelector("#d-r-mode").addEventListener("change", (e) => {
        recState.mode = e.target.value;
        loadRecs();
      });
      dockEl.querySelector("#d-r-plat").addEventListener("change", (e) => {
        recState.platform = e.target.value;
        loadRecs();
      });
      dockEl.querySelector("#d-r-mood").addEventListener("change", (e) => {
        recState.mood = e.target.value;
        loadRecs();
      });
      dockEl.querySelector("#d-r-div").addEventListener("change", (e) => {
        recState.diverse = e.target.checked;
        loadRecs();
      });
      return;
    }

    if (currentZone === "catalogue") {
      const platOpts = [
        `<option value="">Todas las consolas</option>`,
        ...allPlatforms.map(
          (p) =>
            `<option value="${S.esc(p.code)}" ${catState.platform === p.code ? "selected" : ""}>${S.esc(p.name)}</option>`
        ),
      ].join("");

      dockEl.innerHTML = `
        <span class="s3d-dock__title">Catálogo</span>
        <button type="button" class="s3d-pill-btn s3d-pill-btn--gold" id="d-turn-cat">⟲ Girar 180°</button>
        <input type="text" id="d-c-search" value="${S.esc(catState.search)}" placeholder="Buscar entre 16.531 juegos..." style="width:195px" />
        <select id="d-c-plat" aria-label="Consola">${platOpts}</select>
        <button type="button" class="s3d-pill-btn" id="d-c-prev" ${catState.page <= 1 ? "disabled" : ""}>←</button>
        <span class="s3d-mono">Estante ${catState.page}</span>
        <button type="button" class="s3d-pill-btn" id="d-c-next">→</button>`;

      dockEl.querySelector("#d-turn-cat").addEventListener("click", () => {
        catSide = catSide === "west" ? "east" : "west";
        turnCatalogue180();
      });
      let searchDebounce = null;
      dockEl.querySelector("#d-c-search").addEventListener("input", (e) => {
        catState.search = e.target.value.trim();
        catState.page = 1;
        if (searchDebounce) clearTimeout(searchDebounce);
        searchDebounce = setTimeout(() => {
          loadCatalogue();
          const label = dockEl.querySelector(".s3d-mono");
          if (label) label.textContent = `Estante ${catState.page}`;
          const prev = dockEl.querySelector("#d-c-prev");
          if (prev) prev.disabled = catState.page <= 1;
        }, 240);
      });
      dockEl.querySelector("#d-c-plat").addEventListener("change", (e) => {
        catState.platform = e.target.value;
        catState.page = 1;
        loadCatalogue();
        renderUI();
      });
      dockEl.querySelector("#d-c-prev").addEventListener("click", () => {
        if (catState.page > 1) {
          catState.page--;
          loadCatalogue();
          renderUI();
        }
      });
      dockEl.querySelector("#d-c-next").addEventListener("click", () => {
        catState.page++;
        loadCatalogue();
        renderUI();
      });
      return;
    }

    if (currentZone === "salon_tv") {
      const editOn = consoleWall.isEditMode();
      const selCode = consoleWall.getSelectedConsole();

      dockEl.innerHTML = `
        <button type="button" class="s3d-pill-btn ${editOn ? "is-on" : ""}" id="d-con-edit">
          ${editOn ? "✓ Organizando mueble (Clic para poner / quitar)" : "Organizar mueble (Poner / Quitar consolas)"}
        </button>
        ${
          selCode
            ? `<button type="button" class="s3d-pill-btn" id="d-tv-global">Ver Tier List global</button>
               <button type="button" class="s3d-pill-btn s3d-pill-btn--gold" id="d-tv-diary">Ver sus cajas en Mi Diario →</button>`
            : ""
        }
        ${
          profile
            ? `<button type="button" class="s3d-pill-btn" id="d-exp-json">⬇ Backup JSON</button>
               <button type="button" class="s3d-pill-btn" id="d-exp-csv">⬇ CSV</button>`
            : `<button type="button" class="s3d-pill-btn s3d-pill-btn--gold" id="d-tv-counter">Elegir tarjeta en Mostrador →</button>`
        }
        ${salonHint ? `<span class="s3d-dock__msg">${S.esc(salonHint)}</span>` : ""}`;

      dockEl.querySelector("#d-con-edit").addEventListener("click", () => {
        consoleWall.setEditMode(!consoleWall.isEditMode());
        if (Music) Music.playTick();
        renderUI();
      });

      const globBtn = dockEl.querySelector("#d-tv-global");
      if (globBtn) {
        globBtn.addEventListener("click", () => {
          consoleWall.selectConsole(null);
          if (Music) Music.playTick();
          renderUI();
        });
      }

      const toDiaryBtn = dockEl.querySelector("#d-tv-diary");
      if (toDiaryBtn && selCode) {
        toDiaryBtn.addEventListener("click", () => {
          colState.view = "by_console";
          colState.platform = selCode;
          renderDiaryShelves();
          goTo("salon_diary");
        });
      }

      const expJson = dockEl.querySelector("#d-exp-json");
      if (expJson) expJson.addEventListener("click", () => S.downloadExport("json"));
      const expCsv = dockEl.querySelector("#d-exp-csv");
      if (expCsv) expCsv.addEventListener("click", () => S.downloadExport("csv"));

      const toCounter = dockEl.querySelector("#d-tv-counter");
      if (toCounter) toCounter.addEventListener("click", () => goTo("counter"));
      return;
    }

    if (currentZone === "salon_diary") {
      const statConsoles = (myStats && myStats.consoles) || [];
      const consoleOptions = [...statConsoles];
      if (
        colState.platform &&
        !consoleOptions.some((c) => String(c.platform).toUpperCase() === String(colState.platform).toUpperCase())
      ) {
        const platInfo = allPlatforms.find((p) => p.code === colState.platform);
        consoleOptions.unshift({
          platform: colState.platform,
          platform_name: (platInfo && platInfo.name) || colState.platform,
          total_games: 0,
          avg_final: null,
        });
      }

      const conSelect =
        colState.view === "by_console"
          ? `<select id="d-col-plat" aria-label="Filtrar por consola">
              <option value="">Todas (${myGames.length})</option>
              ${consoleOptions
                .map(
                  (c) =>
                    `<option value="${S.esc(c.platform)}" ${
                      colState.platform === c.platform ? "selected" : ""
                    }>${S.esc(c.platform_name)} (${c.total_games}${
                      c.avg_final != null ? ` · ★${c.avg_final.toFixed(1)}` : ""
                    })</option>`
                )
                .join("")}
            </select>`
          : "";

      dockEl.innerHTML = `
        <button type="button" class="s3d-pill-btn" id="d-to-tv">← Ver Mueble 26 Consolas + TV</button>
        <button type="button" class="s3d-pill-btn ${colState.view === "unified" ? "is-on" : ""}" id="d-col-all">Todo junto</button>
        <button type="button" class="s3d-pill-btn ${colState.view === "by_console" ? "is-on" : ""}" id="d-col-con">Por consolas</button>
        ${conSelect}`;

      dockEl.querySelector("#d-to-tv").addEventListener("click", () => goTo("salon_tv"));
      dockEl.querySelector("#d-col-all").addEventListener("click", () => {
        colState.view = "unified";
        renderDiaryShelves();
        renderUI();
      });
      dockEl.querySelector("#d-col-con").addEventListener("click", () => {
        colState.view = "by_console";
        if (!colState.platform && consoleOptions[0]) colState.platform = consoleOptions[0].platform;
        renderDiaryShelves();
        renderUI();
      });
      const sel = dockEl.querySelector("#d-col-plat");
      if (sel) {
        sel.addEventListener("change", (e) => {
          colState.platform = e.target.value;
          renderDiaryShelves();
        });
      }
    }
  }

  /* ============================================================================
   * 8. CINEMATIC CATMULL-ROM SPLINES, FOV INTERPOLATION & ZONE TRANSITIONS
   * ============================================================================ */

  let activeSpline = null;
  let doorTarget = 0;
  let doorOpen = 0;
  let doorCloseTimer = null;
  let mouseNX = 0;
  let mouseNY = 0;
  let hoveredTarget = null;
  let arrivalTriggered = true;

  function onZoneArrive(zone) {
    if (zone === "counter") {
      counterDesk.show({ profile, demoUsers });
    } else if (zone === "welcome") {
      welcomeCorner.show(profile);
    }
  }

  function startSpline(ptsP, ptsL, dur, destFov) {
    if (ptsP.length < 2) {
      if (destFov != null) targetFov = destFov;
      if (!arrivalTriggered) {
        arrivalTriggered = true;
        onZoneArrive(currentZone);
      }
      return;
    }
    const curveP = new THREE.CatmullRomCurve3(ptsP, false, "catmullrom", 0.35);
    const curveL = new THREE.CatmullRomCurve3(ptsL, false, "catmullrom", 0.35);
    if (destFov != null) targetFov = destFov;
    activeSpline = { curveP, curveL, t: 0, dur };
  }

  function smoothMoveTo(pose, dur = 0.56) {
    startSpline([camPos.clone(), v3(pose.pos)], [camLook.clone(), v3(pose.look)], dur, pose.fov);
  }

  /** Clean 180-degree horizontal swivel inside the Catalogue Aisle (never pitches through floor!). */
  function turnCatalogue180() {
    const dest = activePoseFor("catalogue");
    const midLook = new THREE.Vector3(3.52, 1.48, -1.65);
    startSpline(
      [camPos.clone(), v3(dest.pos), v3(dest.pos)],
      [camLook.clone(), midLook, v3(dest.look)],
      0.72,
      dest.fov
    );
  }

  function strollShelf(dz) {
    if (currentZone !== "shelf") return;
    shelfStrollZ = Math.max(STROLL_MIN_Z, Math.min(STROLL_MAX_Z, shelfStrollZ + dz));
    smoothMoveTo(activePoseFor("shelf"), 0.42);
  }

  function clearAllHovers() {
    hoveredTarget = null;
    for (const s of allBoxShelves) s.setHover(null);
    welcomeCorner.setHover(null);
    consoleWall.setHover(null);
    renderer.domElement.style.cursor = "default";
  }

  function goTo(zone) {
    if (!ZONE_META[zone]) return;
    const prevZone = currentZone;
    const prevOutside = ZONE_META[prevZone].room === "ext";
    const nextOutside = ZONE_META[zone].room === "ext";

    if (prevOutside !== nextOutside) {
      doorTarget = 1;
      if (Music) Music.playDoorBell();
      if (doorCloseTimer) clearTimeout(doorCloseTimer);
      doorCloseTimer = setTimeout(() => {
        doorTarget = 0;
        doorCloseTimer = null;
      }, 2800);
    }

    if (prevZone === "counter" && zone !== "counter") counterDesk.hide();
    if (prevZone === "welcome" && zone !== "welcome") welcomeCorner.hide();
    if (prevZone === "salon_tv" && zone !== "salon_tv") {
      consoleWall.setEditMode(false);
      salonHint = "";
    }

    clearAllHovers();
    currentZone = zone;
    arrivalTriggered = false;

    if (Music) Music.setPlace(zone);
    renderUI();

    const destPose = activePoseFor(zone);
    if (prevZone === zone) {
      smoothMoveTo(destPose, 0.45);
      arrivalTriggered = true;
      onZoneArrive(zone);
      return;
    }

    const { ptsP, ptsL } = buildSplinePath(prevZone, zone, camPos, camLook, destPose);
    let totalDist = 0;
    for (let i = 1; i < ptsP.length; i++) totalDist += ptsP[i].distanceTo(ptsP[i - 1]);
    const dur = Math.max(0.62, Math.min(1.95, totalDist * 0.14));
    startSpline(ptsP, ptsL, dur, destPose.fov);
  }

  /* ============================================================================
   * 9. HUD & INTERACTIVE 3D RAYCASTING (ZERO HOVER BUBBLES!)
   * ============================================================================ */

  document.getElementById("s3d-enter-btn").addEventListener("click", () => {
    goTo(profile ? "shelf" : "counter");
  });
  document.getElementById("s3d-window-btn").addEventListener("click", () => goTo("window"));
  memberBtn.addEventListener("click", () => goTo("counter"));

  document.querySelectorAll("#s3d-zones [data-zone]").forEach((btn) => {
    btn.addEventListener("click", () => goTo(btn.dataset.zone));
  });

  const audioBtn = document.getElementById("s3d-audio-btn");
  audioBtn.addEventListener("click", () => {
    if (!Music) return;
    const on = Music.toggle();
    Music.setPlace(currentZone);
    audioBtn.textContent = on ? "♪ Lo-Fi ON" : "♪ Silencio";
    audioBtn.classList.toggle("is-on", on);
  });

  // Wheel & Arrow keys smoothly stroll along the Recommendations wall
  const onWheel = (e) => {
    if (currentZone !== "shelf" || document.querySelector(".dom-case-overlay")) return;
    strollShelf(e.deltaY > 0 ? 0.68 : -0.68);
  };
  window.addEventListener("wheel", onWheel, { passive: true });

  const onKeyDown = (e) => {
    if (document.querySelector(".dom-case-overlay") || e.target.closest("input,textarea,select")) return;
    if (currentZone === "shelf" && e.key === "ArrowLeft") strollShelf(-0.95);
    if (currentZone === "shelf" && e.key === "ArrowRight") strollShelf(0.95);
    if (currentZone === "salon_tv" && e.key === "Escape") {
      if (consoleWall.isEditMode()) {
        consoleWall.setEditMode(false);
        renderUI();
      } else if (consoleWall.getSelectedConsole()) {
        consoleWall.selectConsole(null);
        renderUI();
      }
    }
  };
  window.addEventListener("keydown", onKeyDown);

  const raycaster = new THREE.Raycaster();
  const ptr = new THREE.Vector2();

  function getActivePickTargets() {
    const list = [];
    const inRoom = ZONE_META[currentZone].room;

    if (inRoom === "ext") {
      list.push(...winShelf.getPickables());
      for (const obj of museum.interactables) {
        if (obj.userData.interact && obj.userData.interact.type === "entrance_door") {
          list.push(obj);
        }
      }
      return list;
    }

    if (inRoom === "salon") {
      list.push(...consoleWall.pickables);
      list.push(...diaryShelf.getPickables());
      for (const obj of museum.interactables) {
        if (obj.userData.interact && obj.userData.interact.type === "portal") {
          list.push(obj);
        }
      }
      return list;
    }

    // Room 1 · Main Boutique Shop
    if (currentZone === "welcome") {
      list.push(...welcomeCorner.getPickables());
      return list;
    }
    if (currentZone === "counter") {
      for (const obj of museum.interactables) {
        if (obj.userData.interact && obj.userData.interact.type === "bell") {
          list.push(obj);
        }
      }
      return list;
    }

    list.push(...recShelf.getPickables());
    list.push(...catWestShelf.getPickables());
    list.push(...catEastShelf.getPickables());
    list.push(...welcomeCorner.getPickables());
    for (const obj of museum.interactables) {
      const kind = obj.userData.interact && obj.userData.interact.type;
      if (kind && kind !== "entrance_door") list.push(obj);
    }
    return list;
  }

  function findShelfOwner(mesh) {
    if (!mesh) return null;
    for (const shelf of allBoxShelves) {
      if (mesh.parent === shelf.group) return shelf;
    }
    return null;
  }

  const onPointerMove = (e) => {
    mouseNX = (e.clientX / window.innerWidth) * 2 - 1;
    mouseNY = (e.clientY / window.innerHeight) * 2 - 1;

    if (
      document.querySelector(".dom-case-overlay") ||
      e.target !== renderer.domElement ||
      activeSpline
    ) {
      if (hoveredTarget) clearAllHovers();
      return;
    }

    ptr.x = mouseNX;
    ptr.y = -mouseNY;
    raycaster.setFromCamera(ptr, camera);

    const hits = raycaster.intersectObjects(getActivePickTargets(), false);
    const hit = hits.find((h) => h.distance < 12.0)?.object || null;

    if (hit !== hoveredTarget) {
      hoveredTarget = hit;
      if (hit && (hit.userData.isGameBox || hit.userData.isConsoleCubby) && Music) {
        Music.playTick();
      }
    }

    // Pure physical/diegetic hover feedback (ZERO HTML hover bubbles!)
    const ownerShelf = findShelfOwner(hoveredTarget);
    for (const shelf of allBoxShelves) {
      shelf.setHover(shelf === ownerShelf ? hoveredTarget : null);
    }

    const isWelcomeBox =
      hoveredTarget &&
      hoveredTarget.userData.isGameBox &&
      !ownerShelf &&
      welcomeCorner.getPickables().includes(hoveredTarget);
    welcomeCorner.setHover(isWelcomeBox ? hoveredTarget : null);

    const isConsolePick =
      hoveredTarget && (hoveredTarget.userData.isConsoleCubby || hoveredTarget.userData.isConsoleWallTV);
    consoleWall.setHover(isConsolePick ? hoveredTarget : null);

    renderer.domElement.style.cursor = hoveredTarget ? "pointer" : "default";
  };
  renderer.domElement.addEventListener("pointermove", onPointerMove);

  async function handleConsoleToggle(code, nextOwnedFlag) {
    if (!profile) {
      salonHint = "Vista previa · Elige tarjeta en el Mostrador para guardar tus consolas";
      renderUI();
      return;
    }
    const prevOwned = Array.isArray(profile.owned_platforms) ? [...profile.owned_platforms] : [];
    const nextSet = new Set(prevOwned);
    if (nextOwnedFlag) nextSet.add(code);
    else nextSet.delete(code);
    const nextList = Array.from(nextSet);

    salonHint = "";
    try {
      await S.setPlatforms(nextList);
      profile.owned_platforms = nextList;
      updateMemberPill();
      consoleWall.setUserData({ profile, stats: myStats, games: myGames });
      counterDesk.refresh(profile);
      await loadRecs();
      renderUI();
    } catch {
      consoleWall.setOwned(prevOwned);
      salonHint = "No se pudo guardar el cambio de consola.";
      renderUI();
    }
  }

  const onCanvasClick = () => {
    if (!hoveredTarget || document.querySelector(".dom-case-overlay") || activeSpline) return;
    const target = hoveredTarget;

    // 1. 10-Stamp Onboarding Tasting Box -> compact paper rating slip
    const ownerShelf = findShelfOwner(target);
    if (target.userData.isGameBox && !ownerShelf) {
      if (currentZone !== "welcome") {
        goTo("welcome");
        return;
      }
      welcomeCorner.handleBoxClick(target);
      return;
    }

    // 2. TRUE SEAMLESS SHELF-TO-HAND 3D BOX FLIGHT (Window, Recommended, Catalogue, Diary)
    if (target.userData.isGameBox && ownerShelf) {
      const { game, platform } = target.userData;
      const fromRect = projectBoxRect(target, camera, renderer.domElement);
      clearAllHovers();
      if (window.DominariaCaseModal) {
        window.DominariaCaseModal.open(game, {
          platform,
          fromRect,
          getReturnRect: () => projectBoxRect(target, camera, renderer.domElement),
          onHideSlot: (hide) => ownerShelf.setHidden(target, hide),
          onSaved: () => refreshAll(),
        });
      }
      return;
    }

    // 3. 26-Console Media Wall & Wall-Mounted OLED TV
    if (target.userData.isConsoleCubby || target.userData.isConsoleWallTV) {
      if (currentZone !== "salon_tv") {
        goTo("salon_tv");
        return;
      }
      const res = consoleWall.handleClick(target);
      if (!res) return;
      if (Music) Music.playTick();
      if (res.action === "toggle_console") {
        handleConsoleToggle(res.code, res.owned);
      } else {
        salonHint = "";
        renderUI();
      }
      return;
    }

    // 4. Architectural & Boutique Interactions (Doors, Reception Counter, Bell, Semicircular Arch)
    const info = target.userData.interact;
    if (!info) return;
    if (info.type === "entrance_door") {
      goTo(profile ? "shelf" : "counter");
      return;
    }
    if (info.type === "counter") {
      goTo("counter");
      return;
    }
    if (info.type === "bell") {
      if (Music) Music.playDoorBell();
      if (currentZone !== "counter") goTo("counter");
      return;
    }
    if (info.type === "portal") {
      goTo(ZONE_META[currentZone].room === "salon" ? "shelf" : info.targetZone || "salon_tv");
    }
  };
  renderer.domElement.addEventListener("click", onCanvasClick);

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener("resize", onResize);

  /* ============================================================================
   * 10. 60 FPS ANIMATION LOOP WITH VISIBILITY PAUSE & CLEAN DISPOSAL
   * ============================================================================ */
  const clock = new THREE.Clock();
  let rafId = null;
  let disposed = false;

  function animate() {
    if (disposed || document.hidden) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(animate);

    const dt = Math.min(0.05, clock.getDelta());

    // Animate outdoor evening rain ONLY when exterior is visible (saves CPU inside rooms!)
    if (ZONE_META[currentZone].room === "ext" || activeSpline) {
      const rp = museum.rainGeo.attributes.position.array;
      for (let i = 0; i < museum.RAIN_N; i++) {
        const dy = museum.rainSpeed[i] * dt;
        rp[i * 6 + 1] -= dy;
        rp[i * 6 + 4] -= dy;
        if (rp[i * 6 + 1] < 0) {
          const ny = 5.4 + Math.random() * 1.4;
          rp[i * 6 + 1] = ny;
          rp[i * 6 + 4] = ny - 0.22;
        }
      }
      museum.rainGeo.attributes.position.needsUpdate = true;
    }

    // Smooth double walnut+glass entrance door swing
    if (Math.abs(doorTarget - doorOpen) > 0.001) {
      doorOpen += (doorTarget - doorOpen) * Math.min(1, dt * 4.4);
      museum.leftDoorPivot.rotation.y = -doorOpen * 1.56;
      museum.rightDoorPivot.rotation.y = doorOpen * 1.56;
    }

    // Wall-safe CatmullRom spline camera travel
    if (activeSpline) {
      activeSpline.t += dt / activeSpline.dur;
      const u = Math.min(1, activeSpline.t);
      const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      activeSpline.curveP.getPoint(ease, camPos);
      activeSpline.curveL.getPoint(ease, camLook);

      if (!arrivalTriggered && u >= 0.86) {
        arrivalTriggered = true;
        onZoneArrive(currentZone);
      }
      if (u >= 1) {
        activeSpline = null;
        if (!arrivalTriggered) {
          arrivalTriggered = true;
          onZoneArrive(currentZone);
        }
      }
    }

    // Smooth per-zone FOV interpolation
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6.5);
      camera.updateProjectionMatrix();
    }

    // Subtle human parallax while standing still (locked steady at top-down Counter & 10-Stamp Wall!)
    const steadyZone = currentZone === "counter" || currentZone === "welcome";
    const px = activeSpline || steadyZone ? 0 : mouseNX * 0.10;
    const py = activeSpline || steadyZone ? 0 : -mouseNY * 0.06;
    camera.position.set(camPos.x + px * 0.20, camPos.y + py * 0.12, camPos.z);
    camera.lookAt(camLook.x + px, camLook.y + py, camLook.z);

    // Update single-atlas shelf sections, 10-Stamp Corner & 26-Console Media Wall
    for (const shelf of allBoxShelves) shelf.update(dt);
    welcomeCorner.update(dt);
    consoleWall.update(dt);

    renderer.render(scene, camera);
  }

  function startLoop() {
    if (disposed || rafId !== null || document.hidden) return;
    clock.getDelta(); // Discard elapsed paused time cleanly
    rafId = requestAnimationFrame(animate);
  }

  const onVisibilityChange = () => {
    if (document.hidden) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else {
      startLoop();
    }
  };
  document.addEventListener("visibilitychange", onVisibilityChange);

  function disposeAll() {
    if (disposed) return;
    disposed = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (doorCloseTimer) clearTimeout(doorCloseTimer);

    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("wheel", onWheel);
    window.removeEventListener("keydown", onKeyDown);
    renderer.domElement.removeEventListener("pointermove", onPointerMove);
    renderer.domElement.removeEventListener("click", onCanvasClick);

    for (const shelf of allBoxShelves) shelf.dispose();
    welcomeCorner.dispose();
    consoleWall.dispose();
    counterDesk.destroy();
    mats.dispose();

    scene.traverse((obj) => {
      if (obj.geometry && typeof obj.geometry.dispose === "function") {
        obj.geometry.dispose();
      }
      if (obj.material) {
        const arr = Array.isArray(obj.material) ? obj.material : [obj.material];
        arr.forEach((m) => {
          if (m && m.userData && Array.isArray(m.userData.ownedTextures)) {
            m.userData.ownedTextures.forEach((t) => t && t.dispose && t.dispose());
          }
          if (m && typeof m.dispose === "function") m.dispose();
        });
      }
    });
    renderer.dispose();
  }
  window.addEventListener("beforeunload", disposeAll);

  startLoop();

  // Fetch initial metadata + stock all 4 shelf sections, 10-Stamp Corner & 26-Console Media Wall
  const [platsResp, moodsResp, demosResp] = await Promise.all([
    S.getPlatforms().catch(() => ({ platforms: [] })),
    S.getMoods().catch(() => ({ moods: {} })),
    S.getDemoUsers().catch(() => ({ demo_users: [] })),
  ]);
  allPlatforms = platsResp.platforms || [];
  allMoods = Object.keys(moodsResp.moods || {});
  demoUsers = demosResp.demo_users || [];

  await Promise.all([refreshAll(), welcomeCorner.prepare()]);

  // Optional direct zone deep link (?zone=salon_tv, etc.)
  const initialZone = new URLSearchParams(window.location.search).get("zone");
  if (initialZone && ZONE_META[initialZone] && initialZone !== "entrance") {
    goTo(initialZone);
  }
}

bootMuseum();
