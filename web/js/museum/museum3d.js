/*
 * DOMINARIA · 60 FPS Cozy 2-Room 3D Boutique Controller (Swarm 3)
 *
 * Orchestrates:
 *   - 60 FPS WebGL renderer (pixelRatio <= 1.5, ZERO dynamic shadows, ACESFilmic exposure 0.90,
 *     visibilitychange pause/resume, full beforeunload disposal)
 *   - Solution A Same-Scene Zero-Pop 3D Box Flight (inline-case.js): ZERO second <canvas>,
 *     exact shelf world-pose pickup & resting 0-degree flat return!
 *   - Single-atlas beveled 3D shelf sections (shelf-atlas.js):
 *       * Window showcase (8 boxes — clickable in Escaparate, bay-window portal in Entrada)
 *       * 1-Screen Recommendations wall (2 rows x 6 boxes = 12, zero lateral scrolling!)
 *       * Private Salon Diary 50/50 (3 bays x 3 rows = 27 boxes)
 *   - Global Spotlight Quick Search (🔍 Buscar / Ctrl+K) across all 16,531 IGDB games ->
 *     opens exact physical 3D case straight into the live boutique scene!
 *   - 100% diegetic spaces with ZERO hover tooltips & ZERO black modal drawers:
 *       * Reception Counter: Discoloco top-down fanned physical cards & paper slips (counter-desk.js)
 *       * 10-Stamp Corner: 3D framed Stamp Board + 12 beveled tasting boxes (welcome-corner.js)
 *       * Private Collector Salon: 26-Console Floating Media Wall + PS5 GLB + OLED TV (console-wall.js)
 *   - Centered symmetrical cameras with calm human walking pace (~3.0 m/s, blended smootherstep,
 *     Space fast-forward) & smooth zero-whip CatmullRom splines through doors & semicircular arch
 */
import * as THREE from "../../vendor/three/three.module.min.js";
import { createMuseumMaterials } from "./materials.js";
import { buildMuseumArchitecture } from "./architecture.js";
import { createShelfSection } from "./shelf-atlas.js";
import { createConsoleWall } from "./console-wall.js";
import { createCounterDesk } from "./counter-desk.js";
import { createWelcomeCorner } from "./welcome-corner.js";
import { createInlineCaseViewer } from "./inline-case.js";

const F = window.DominariaFormats;
const Tex = window.DominariaTextures;
const S = window.DominariaStore;
const Music = window.DominariaMusic;

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

function proxiedCoverUrl(url) {
  if (!url) return "";
  const clean = String(url).trim();
  if (clean.startsWith("https://images.igdb.com/igdb/image/upload/")) {
    return `/api/cover-proxy?url=${encodeURIComponent(clean)}`;
  }
  return clean;
}

/* ============================================================================
 * 1. CENTERED SYMMETRICAL CAMERA POSES (7 ZONES) & ZERO-WHIP SPLINE ROUTING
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
  // 1-screen centered framing on 2x6 = 12 beveled Recommendations wall (zero lateral scrolling!)
  shelf: {
    pos: [-2.22, 1.54, -4.90],
    look: [-4.92, 1.52, -4.90],
    fov: 44,
    room: "shop",
    page2d: "shelf.html",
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

/**
 * Computes collision-free, zero-whip CatmullRom spline waypoints routed cleanly through:
 *   - Double walnut+glass entrance doors at [0, 1.56, 0] when crossing Exterior <-> Shop
 *   - Semicircular right-back arch at [5.20, 1.54, -7.35] when crossing Shop <-> Private Salon
 *   - Wide smooth yaw arcs (keeping camPos.distanceTo(camLook) >= 2.0m & gentle monotonic yaw)
 *     so transitions like Recomendados (shelf) <-> Mi Salón / Mi Diario NEVER spin 180° abruptly!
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

  if (rFrom === rTo) {
    // Same-room gentle arc adjustments (keep camPos.distanceTo(camLook) >= 2.06m everywhere!)
    if (fromZone === "shelf" && toZone === "counter") {
      push([-1.20, 2.05, -5.75], [-2.20, 1.28, -9.20]);
    } else if (fromZone === "counter" && toZone === "shelf") {
      push([-1.10, 2.15, -5.85], [-2.80, 1.32, -9.10]);
    } else if (fromZone === "counter" && toZone === "welcome") {
      push([-1.60, 2.35, -6.55], [-1.60, 1.25, -9.60]);
    } else if (fromZone === "welcome" && toZone === "counter") {
      push([-1.60, 2.35, -6.55], [-1.60, 1.25, -9.60]);
    } else if (fromZone === "welcome" && toZone === "shelf") {
      push([-2.68, 1.56, -5.68], [-5.25, 1.50, -8.25]);
    } else if (fromZone === "shelf" && toZone === "welcome") {
      push([-2.68, 1.56, -5.68], [-5.25, 1.50, -8.25]);
    }
  } else {
    // =========================================================================
    // STEP 1: EXIT ORIGIN ROOM CLEANLY WITH WIDE MONOTONIC LOOK ARC
    // =========================================================================
    if (rFrom === "ext") {
      if (fromZone === "window") {
        push([-0.35, 1.56, 2.05], [-0.40, 1.52, -2.60]);
      }
      push([0.0, 1.56, 1.15], [0.0, 1.54, -3.50]);
      push([0.0, 1.56, 0.0], [0.0, 1.52, -4.80]);
      push([0.0, 1.56, -2.20], [0.0, 1.50, -6.60]);
    } else if (rFrom === "salon") {
      // If starting at salon_diary (+X), pivot smoothly north (-Z) BEFORE turning -X through arch!
      if (fromZone === "salon_diary") {
        push([8.10, 1.54, -6.95], [10.40, 1.48, -9.75]);
        push([7.65, 1.54, -6.90], [7.80, 1.48, -10.80]);
        push([7.15, 1.54, -7.12], [4.90, 1.49, -10.10]);
      } else {
        // Starting at salon_tv (-Z): turn gently counter-clockwise -Z -> -X toward arch
        push([7.55, 1.52, -6.90], [5.00, 1.48, -10.20]);
      }
      push([6.55, 1.54, -7.35], [2.40, 1.50, -7.80]);
      push([5.20, 1.54, -7.35], [1.00, 1.50, -7.45]);
      push([3.35, 1.54, -7.35], [-0.85, 1.50, -7.20]);
    } else if (rFrom === "shop") {
      if (rTo === "salon") {
        // Smooth clockwise yaw pivot toward semicircular arch [5.20, 1.54, -7.35]!
        if (fromZone === "shelf") {
          // Turn clockwise: -X -> -Z -> +X (zero 180° whip, look stays > 3.2m ahead!)
          push([-1.25, 1.54, -5.20], [-3.40, 1.52, -8.30]);
          push([-0.35, 1.54, -5.55], [0.65, 1.52, -9.20]);
          push([1.15, 1.54, -6.35], [4.55, 1.50, -8.90]);
          push([2.55, 1.54, -7.10], [6.80, 1.50, -7.35]);
        } else if (fromZone === "counter") {
          // Descend softly from top-down desk facing -Z, then swing right toward arch
          push([0.45, 2.20, -6.35], [1.60, 1.28, -9.70]);
          push([1.95, 1.60, -7.05], [5.85, 1.48, -8.10]);
        } else if (fromZone === "welcome") {
          // Turn smoothly clockwise from -Z toward arch
          push([-1.40, 1.56, -6.10], [-0.15, 1.50, -9.55]);
          push([0.85, 1.55, -6.55], [4.40, 1.50, -8.70]);
          push([2.55, 1.54, -7.15], [6.80, 1.50, -7.35]);
        }
      } else if (rTo === "ext") {
        // Cinematic dolly-out keeping the boutique warmly framed (-Z) — ZERO 180° flip!
        if (fromZone === "shelf") {
          push([-1.15, 1.55, -4.10], [-3.10, 1.52, -7.35]);
          push([-0.35, 1.56, -3.05], [-0.95, 1.52, -6.80]);
        } else if (fromZone === "counter") {
          push([0.0, 2.20, -5.20], [0.0, 1.28, -8.70]);
          push([0.0, 1.65, -3.40], [0.0, 1.52, -7.40]);
        } else if (fromZone === "welcome") {
          push([-1.65, 1.57, -4.60], [-1.70, 1.50, -8.20]);
          push([-0.45, 1.56, -3.00], [-0.50, 1.52, -7.00]);
        }
      }
    }

    // =========================================================================
    // STEP 2: ENTER DESTINATION ROOM THROUGH DOORWAY / SEMICIRCULAR ARCH
    // =========================================================================
    if (rTo === "ext") {
      if (rFrom === "salon") {
        // Smooth turn from -X (leaving arch) clockwise to -Z (facing boutique) before backing out!
        push([1.65, 1.55, -5.85], [-1.45, 1.50, -8.10]);
        push([0.35, 1.56, -3.80], [-0.30, 1.52, -7.50]);
      }
      push([0.0, 1.56, -1.85], [0.0, 1.52, -5.60]);
      push([0.0, 1.56, 0.0], [0.0, 1.52, -4.40]);
      if (toZone === "window") {
        push([-0.35, 1.54, 1.80], [-0.65, 1.44, -2.00]);
        push([-1.75, 1.50, 2.15], [-2.10, 1.36, -1.20]);
      } else {
        push([0.0, 1.60, 2.35], [0.0, 1.54, -4.45]);
      }
    } else if (rTo === "salon") {
      if (rFrom === "ext") {
        push([0.45, 1.56, -5.15], [1.95, 1.52, -8.75]);
        push([2.45, 1.54, -7.00], [6.60, 1.50, -7.65]);
      }
      push([5.20, 1.54, -7.35], [9.40, 1.48, -7.35]);
      if (toZone === "salon_tv") {
        // Smooth gentle left turn +X -> -Z onto centered 26-console wall + OLED TV
        push([7.05, 1.51, -7.25], [10.30, 1.46, -9.20]);
        push([8.00, 1.49, -6.70], [9.45, 1.44, -10.35]);
      } else {
        // Arriving straight into salon_diary (+X)
        push([6.95, 1.54, -7.30], [11.20, 1.51, -7.25]);
      }
    } else if (rTo === "shop") {
      if (rFrom === "ext") {
        if (toZone === "shelf") {
          push([-0.85, 1.55, -3.95], [-2.85, 1.52, -7.00]);
        } else if (toZone === "counter") {
          push([0.0, 2.25, -5.30], [0.0, 1.24, -8.90]);
          push([0.0, 2.75, -6.30], [0.0, 1.10, -8.25]);
        } else if (toZone === "welcome") {
          push([-1.55, 1.57, -4.65], [-2.15, 1.50, -8.35]);
        }
      } else if (rFrom === "salon") {
        if (toZone === "shelf") {
          // Stay smoothly facing -X all the way across the shop into Recomendados!
          push([0.65, 1.54, -6.25], [-3.40, 1.52, -6.00]);
          push([-0.95, 1.54, -5.35], [-4.55, 1.52, -5.20]);
        } else if (toZone === "welcome") {
          push([0.60, 1.56, -6.55], [-2.45, 1.50, -9.05]);
          push([-1.55, 1.57, -6.45], [-3.15, 1.48, -9.42]);
        } else if (toZone === "counter") {
          push([1.45, 2.05, -6.90], [-1.35, 1.26, -9.35]);
          push([0.45, 2.68, -6.92], [-0.30, 1.08, -8.60]);
        }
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
 * 2. EXACT SLOT LAYOUTS (WINDOW, 1-SCREEN 2x6 RECOMMENDED, 3-BAY DIARY)
 * ============================================================================ */

function buildWindowSlots() {
  const xs = [-0.84, -0.28, 0.28, 0.84];
  const slots = [];
  for (let c = 0; c < 4; c++) slots.push({ x: xs[c], y: 0.735, z: 0.16, ry: 0 });
  for (let c = 0; c < 4; c++) slots.push({ x: xs[c], y: 1.074, z: -0.17, ry: 0 });
  return slots;
}

/**
 * Computes 12 symmetrical slots (2 rows x 6 cols) matching recHolder's 3.44m 1-screen wall
 * (rowsY = [1.08, 1.62], slotSpan = 2.65m, 0.53m pitch -> clean spacing even for wide N64 boxes!).
 */
function buildRecSlots() {
  const rowsY = [1.08, 1.62];
  const cols = 6;
  const span = 2.65;
  const slots = [];
  for (let r = 0; r < rowsY.length; r++) {
    for (let c = 0; c < cols; c++) {
      slots.push({
        x: -span / 2 + (c / (cols - 1)) * span,
        y: rowsY[r],
        z: 0.03,
        ry: 0,
      });
    }
  }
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
   * 4. MOUNT SINGLE-ATLAS BEVELED SHELVES, INLINE CASE FLIGHT & DIEGETIC SPACES
   * ============================================================================ */
  const winSlots = buildWindowSlots();
  const recSlots = buildRecSlots();
  const diarySlots = buildDiarySlots();

  const winShelf = createShelfSection({ THREE, F, Tex, maxAniso, maxBoxes: 8, scale: 0.00192 });
  museum.winHolder.add(winShelf.group);

  const recShelf = createShelfSection({ THREE, F, Tex, maxAniso, maxBoxes: 12, scale: 0.00215 });
  museum.recHolder.add(recShelf.group);

  const diaryShelf = createShelfSection({ THREE, F, Tex, maxAniso, maxBoxes: 27, scale: 0.00190 });
  museum.diaryHolder.add(diaryShelf.group);

  const allBoxShelves = [winShelf, recShelf, diaryShelf];

  // Solution A: Same-Scene Zero-Pop 3D Box Flight & In-Hand Case Inspector (ZERO second <canvas>!)
  const inlineCase = createInlineCaseViewer({
    THREE,
    scene,
    camera,
    domElement: renderer.domElement,
    F,
    Tex,
    Store: S,
    Music,
    maxAniso,
  });

  // Reimagined 26-Console Floating Walnut Media Wall + PS5 GLB + Interactive Wall-Mounted OLED TV
  const consoleWall = createConsoleWall({ THREE, mats, F });
  museum.consoleWallAnchor.add(consoleWall.group);

  /* ============================================================================
   * 5. LIVE STATE & DIEGETIC CONTROLLERS
   * ============================================================================ */
  let currentZone = "entrance";
  let profile = null;
  let allPlatforms = [];
  let allMoods = [];
  let demoUsers = [];
  let myGames = [];
  let myStats = null;
  let salonHint = "";
  let pendingShelfRefresh = false;

  const recState = { platform: "__mine__", mood: "", mode: "discover", diverse: true };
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

  // Discoloco-Style 3D 10-Stamp Onboarding Corner (3D stamp board + 12 beveled tasting boxes)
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

  /* ============================================================================
   * 6. GLOBAL SPOTLIGHT QUICK SEARCH (🔍 Buscar / Ctrl+K -> Same-Scene 3D Case!)
   * ============================================================================ */
  const searchOverlay = document.getElementById("s3d-search-overlay");
  const searchScrim = document.getElementById("s3d-search-scrim");
  const searchInput = document.getElementById("s3d-search-input");
  const searchPlat = document.getElementById("s3d-search-plat");
  const searchClose = document.getElementById("s3d-search-close");
  const searchMeta = document.getElementById("s3d-search-meta");
  const searchResultsEl = document.getElementById("s3d-search-results");
  const searchBtn = document.getElementById("s3d-search-btn");

  let searchOpen = false;
  let searchItems = [];
  let searchActiveIdx = -1;
  let searchToken = 0;
  let searchDebounce = null;

  function populateSearchPlatforms() {
    if (!searchPlat) return;
    const prev = searchPlat.value;
    searchPlat.innerHTML = [
      `<option value="">Todas las consolas</option>`,
      ...allPlatforms.map((p) => `<option value="${S.esc(p.code)}">${S.esc(p.name)}</option>`),
    ].join("");
    if (prev) searchPlat.value = prev;
  }

  function pickSearchPlatform(game) {
    const filterPlat = searchPlat ? searchPlat.value : "";
    if (filterPlat) return filterPlat;
    const plats = Array.isArray(game.platforms) ? game.platforms : [];
    const owned = (profile && Array.isArray(profile.owned_platforms)) ? profile.owned_platforms : [];
    const ownedHit = plats.find((p) => owned.includes(p));
    return (
      ownedHit ||
      (game.my_entry && game.my_entry.platform) ||
      game.platform ||
      plats[0] ||
      (F && F.getFormat ? F.getFormat(game.case_format || "pc_dvd").code : "PC")
    );
  }

  function openGameFromSearch(game) {
    if (!game) return;
    const platform = pickSearchPlatform(game);
    closeQuickSearch();
    clearAllHovers();
    if (Music) Music.playTick();
    inlineCase.open(game, {
      platform,
      onSaved: () => refreshAll(),
    });
  }

  function renderSearchResults() {
    searchResultsEl.innerHTML = "";
    if (!searchItems.length) {
      searchResultsEl.innerHTML = `<div class="s3d-search-empty">No se encontraron videojuegos con ese filtro.</div>`;
      return;
    }

    searchItems.forEach((game, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `s3d-search-item${idx === searchActiveIdx ? " is-selected" : ""}`;
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", String(idx === searchActiveIdx));

      const coverSrc = proxiedCoverUrl(game.cover_url);
      const thumbHtml = coverSrc
        ? `<img class="s3d-search-thumb" src="${S.esc(coverSrc)}" alt="" loading="lazy" />`
        : `<div class="s3d-search-thumb" aria-hidden="true"></div>`;

      const platsText = Array.isArray(game.platforms) && game.platforms.length
        ? game.platforms.slice(0, 4).join(" · ") + (game.platforms.length > 4 ? ` +${game.platforms.length - 4}` : "")
        : game.platform || "PC";
      const subText = `${game.release_year || "—"} · ${platsText}`;

      const badges = [];
      if (game.my_entry && game.my_entry.tier) {
        badges.push(`<span class="s3d-search-badge s3d-search-badge--accent">${S.esc(game.my_entry.tier)}</span>`);
      }
      if (game.critic_score != null) {
        badges.push(`<span class="s3d-search-badge">${Math.round(Number(game.critic_score))}/100</span>`);
      }

      btn.innerHTML = `
        ${thumbHtml}
        <span class="s3d-search-info">
          <span class="s3d-search-title">${S.esc(game.name)}</span>
          <span class="s3d-search-sub">${S.esc(subText)}</span>
        </span>
        <span class="s3d-search-badges">${badges.join("")}</span>`;

      btn.addEventListener("mouseenter", () => {
        searchActiveIdx = idx;
        syncSearchSelection();
      });
      btn.addEventListener("click", () => openGameFromSearch(game));
      searchResultsEl.appendChild(btn);
    });
  }

  function syncSearchSelection() {
    searchResultsEl.querySelectorAll(".s3d-search-item").forEach((el, idx) => {
      const active = idx === searchActiveIdx;
      el.classList.toggle("is-selected", active);
      el.setAttribute("aria-selected", String(active));
      if (active) el.scrollIntoView({ block: "nearest" });
    });
  }

  async function runQuickSearch() {
    const token = ++searchToken;
    const q = searchInput.value.trim();
    const plat = searchPlat.value;
    searchMeta.textContent = q ? `Buscando «${q}»…` : "Cargando destacados del catálogo…";

    try {
      const resp = await S.listGames({
        search: q || undefined,
        platform: plat || undefined,
        page_size: 12,
        order: "most_rated",
      });
      if (token !== searchToken || !searchOpen) return;
      searchItems = (resp && Array.isArray(resp.games)) ? resp.games : [];
      searchActiveIdx = searchItems.length ? 0 : -1;
      const total = resp && resp.total != null ? Number(resp.total) : searchItems.length;
      searchMeta.textContent = q
        ? `${total.toLocaleString("es-ES")} resultados · clic o Enter para abrir caja 3D`
        : `${total.toLocaleString("es-ES")} juegos en archivo · escribe un título o pulsa para coger la caja 3D`;
      renderSearchResults();
    } catch {
      if (token !== searchToken || !searchOpen) return;
      searchItems = [];
      searchActiveIdx = -1;
      searchMeta.textContent = "No se pudo consultar el catálogo en este momento.";
      renderSearchResults();
    }
  }

  function openQuickSearch() {
    if (inlineCase.isActive()) return;
    searchOpen = true;
    clearAllHovers();
    searchOverlay.hidden = false;
    requestAnimationFrame(() => {
      searchInput.focus();
      searchInput.select();
    });
    runQuickSearch();
  }

  function closeQuickSearch() {
    if (!searchOpen) return;
    searchOpen = false;
    searchToken++;
    if (searchDebounce) {
      clearTimeout(searchDebounce);
      searchDebounce = null;
    }
    searchOverlay.hidden = true;
  }

  searchBtn.addEventListener("click", () => {
    if (searchOpen) closeQuickSearch();
    else openQuickSearch();
  });
  searchScrim.addEventListener("click", closeQuickSearch);
  searchClose.addEventListener("click", closeQuickSearch);

  searchInput.addEventListener("input", () => {
    if (searchDebounce) clearTimeout(searchDebounce);
    searchDebounce = setTimeout(runQuickSearch, 200);
  });
  searchPlat.addEventListener("change", () => {
    if (searchDebounce) clearTimeout(searchDebounce);
    runQuickSearch();
  });
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" && searchItems.length) {
      e.preventDefault();
      searchActiveIdx = (searchActiveIdx + 1) % searchItems.length;
      syncSearchSelection();
    } else if (e.key === "ArrowUp" && searchItems.length) {
      e.preventDefault();
      searchActiveIdx = (searchActiveIdx - 1 + searchItems.length) % searchItems.length;
      syncSearchSelection();
    } else if (e.key === "Enter" && searchActiveIdx >= 0 && searchItems[searchActiveIdx]) {
      e.preventDefault();
      openGameFromSearch(searchItems[searchActiveIdx]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeQuickSearch();
    }
  });

  /* ============================================================================
   * 7. LIVE API DATA LOADERS
   * ============================================================================ */

  async function refreshAll() {
    profile = S.getToken() ? await S.getMe().catch(() => null) : null;
    updateMemberPill();
    consoleWall.setOwned((profile && profile.owned_platforms) || []);
    counterDesk.refresh(profile);
    await Promise.all([loadRecs(), loadCollection()]);
    if (currentZone === "welcome") {
      welcomeCorner.show(profile);
    }
    renderUI();
  }

  function preloadGameCovers(games) {
    if (!Tex || typeof Tex.preloadCovers !== "function" || !Array.isArray(games) || !games.length) return;
    const urls = [];
    for (const g of games) {
      if (g && g.cover_url) urls.push(g.cover_url);
    }
    if (urls.length) {
      Promise.resolve(Tex.preloadCovers(urls, 8)).catch(() => {});
    }
  }

  async function loadRecs() {
    const pv = recState.platform;
    const useMine = pv === "__mine__" && Boolean(profile && profile.owned_platforms && profile.owned_platforms.length);
    const resp = await S.recommend({
      n: 12,
      mode: recState.mode,
      diverse_franchises: recState.diverse,
      use_my_platforms: useMine,
      platforms: pv === "__mine__" || pv === "__all__" ? null : [pv],
      mood: recState.mood || null,
    }).catch(() => ({ recommendations: [] }));
    const recs = (resp.recommendations || []).slice(0, 12);
    const platOverride = pv !== "__mine__" && pv !== "__all__" ? pv : null;

    // Warm cover cache silently off-main-thread while user is still at Entrada
    preloadGameCovers(recs);

    recShelf.setGames(recs, {
      slots: recSlots,
      scale: 0.00215,
      platformOverride: platOverride,
    });
    winShelf.setGames(recs.slice(0, 8), {
      slots: winSlots,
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
    preloadGameCovers(myGames.slice(0, 32));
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
   * 8. MINIMAL CONTEXTUAL BOTTOM BAR (ZERO HOVER BUBBLES, ZERO BLACK DRAWERS)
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

      // All 12 recommendations fit on ONE centered screen — zero lateral stroll controls!
      dockEl.innerHTML = `
        <span class="s3d-dock__title">Recomendados</span>
        <select id="d-r-mode" aria-label="Modo">
          <option value="discover" ${recState.mode === "discover" ? "selected" : ""}>Descubrir</option>
          <option value="backlog" ${recState.mode === "backlog" ? "selected" : ""}>Backlog</option>
        </select>
        <select id="d-r-plat" aria-label="Consola">${platOpts}</select>
        <select id="d-r-mood" aria-label="Mood">${moodOpts}</select>
        <label class="s3d-check">
          <input type="checkbox" id="d-r-div" ${recState.diverse ? "checked" : ""} /> Anti-saga
        </label>`;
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
   * 9. HUMAN WALKING PACE SPLINES (~3.0 m/s), FOV LERP & ZONE TRANSITIONS
   * ============================================================================ */

  let activeSpline = null;
  let splineFastForward = false;
  let doorTarget = 0;
  let doorOpen = 0;
  let doorCloseTimer = null;
  let mouseNX = 0;
  let mouseNY = 0;
  let smoothPX = 0;
  let smoothPY = 0;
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
    splineFastForward = false;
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

  function clearAllHovers() {
    hoveredTarget = null;
    for (const s of allBoxShelves) s.setHover(null);
    welcomeCorner.setHover(null);
    consoleWall.setHover(null);
    renderer.domElement.style.cursor = "default";
  }

  function goTo(zone) {
    if (!ZONE_META[zone]) return;
    if (searchOpen) closeQuickSearch();
    if (inlineCase.isActive()) inlineCase.close(true);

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

    const destPose = ZONE_META[zone];
    if (prevZone === zone) {
      startSpline([camPos.clone(), v3(destPose.pos)], [camLook.clone(), v3(destPose.look)], 0.60, destPose.fov);
      arrivalTriggered = true;
      onZoneArrive(zone);
      return;
    }

    const { ptsP, ptsL } = buildSplinePath(prevZone, zone, camPos, camLook, destPose);
    let totalDist = 0;
    for (let i = 1; i < ptsP.length; i++) totalDist += ptsP[i].distanceTo(ptsP[i - 1]);
    // Brisk, natural strolling pace (~4.8 m/s; ~2.4s shelf->salon_tv, ~0.6s adjacent turn)
    const dur = Math.max(0.60, Math.min(2.65, totalDist / 4.8));
    startSpline(ptsP, ptsL, dur, destPose.fov);
  }

  /* ============================================================================
   * 10. HUD, SHORTCUTS (Ctrl+K, Space, Esc) & INTERACTIVE 3D RAYCASTING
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

  const onKeyDown = (e) => {
    // Global Spotlight Quick Search shortcut: Ctrl+K or Cmd+K
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (searchOpen) closeQuickSearch();
      else openQuickSearch();
      return;
    }

    if (searchOpen) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeQuickSearch();
      }
      return;
    }

    if (inlineCase.isActive() || e.target.closest("input,textarea,select")) return;

    // Gentle fast-forward on Space during long walks
    if (e.code === "Space" && activeSpline) {
      e.preventDefault();
      splineFastForward = true;
      return;
    }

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

    // Entrada (street facade): bay window acts as portal to Escaparate (NO hover/click on window boxes!)
    if (currentZone === "entrance") {
      for (const obj of museum.interactables) {
        const kind = obj.userData.interact && obj.userData.interact.type;
        if (kind === "entrance_door" || kind === "window_portal") list.push(obj);
      }
      if (museum.windowPortalHit && !list.includes(museum.windowPortalHit)) {
        list.push(museum.windowPortalHit);
      }
      return list;
    }

    // Escaparate (left bay window): showcase boxes active; window portal excluded!
    if (currentZone === "window") {
      list.push(...winShelf.getPickables());
      for (const obj of museum.interactables) {
        const kind = obj.userData.interact && obj.userData.interact.type;
        if (kind === "entrance_door") list.push(obj);
      }
      return list;
    }

    const inRoom = ZONE_META[currentZone].room;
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
    list.push(...welcomeCorner.getPickables());
    for (const obj of museum.interactables) {
      const kind = obj.userData.interact && obj.userData.interact.type;
      if (kind && kind !== "entrance_door" && kind !== "window_portal") list.push(obj);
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
      searchOpen ||
      inlineCase.isActive() ||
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
    if (!hoveredTarget || searchOpen || inlineCase.isActive() || activeSpline) return;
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

    // 2. SOLUTION A — SAME-SCENE ZERO-POP 3D BOX FLIGHT (Window, Recommended, Diary)
    if (target.userData.isGameBox && ownerShelf) {
      const { game, platform } = target.userData;
      pendingShelfRefresh = false;
      clearAllHovers();
      inlineCase.open(game, {
        platform,
        sourceMesh: target,
        getSlotPose: () => ownerShelf.getBoxWorldPose(target),
        onHideSlot: (hide) => ownerShelf.setHidden(target, hide),
        onSaved: () => {
          pendingShelfRefresh = true;
        },
        onClosed: () => {
          if (pendingShelfRefresh) {
            pendingShelfRefresh = false;
            refreshAll();
          }
        },
      });
      return;
    }

    // 3. 26-Console Floating Media Wall & Wall-Mounted OLED TV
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

    // 4. Architectural & Boutique Interactions (Doors, Bay Window Portal, Counter, Bell, Arch)
    const info = target.userData.interact;
    if (!info) return;
    if (info.type === "window_portal") {
      goTo("window");
      return;
    }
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
   * 11. 60 FPS ANIMATION LOOP WITH VISIBILITY PAUSE & CLEAN DISPOSAL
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
    const elapsed = clock.elapsedTime;
    const caseBusy = inlineCase.isActive();

    // Animate outdoor evening rain ONLY when exterior is visible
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

    // Calm human-pace CatmullRom spline camera travel (Space gently fast-forwards)
    if (activeSpline) {
      const paceMul = splineFastForward ? 3.4 : 1.0;
      activeSpline.t += (dt * paceMul) / activeSpline.dur;
      const u = Math.min(1, activeSpline.t);
      const smoother = u * u * u * (u * (u * 6 - 15) + 10);
      const ease = 0.35 * u + 0.65 * smoother;
      activeSpline.curveP.getPoint(ease, camPos);
      activeSpline.curveL.getPoint(ease, camLook);

      if (!arrivalTriggered && u >= 0.88) {
        arrivalTriggered = true;
        onZoneArrive(currentZone);
      }
      if (u >= 1) {
        activeSpline = null;
        splineFastForward = false;
        if (!arrivalTriggered) {
          arrivalTriggered = true;
          onZoneArrive(currentZone);
        }
      }
    }

    // Smooth per-zone FOV interpolation
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6.0);
      camera.updateProjectionMatrix();
    }

    // Smooth exponentially-damped parallax: frozen while holding a 3D case (zero drift),
    // glides softly from the frozen offset back to live mouse on release (zero jump!)
    if (!caseBusy) {
      const steadyZone = currentZone === "counter" || currentZone === "welcome" || searchOpen;
      const targetPX = activeSpline || steadyZone ? 0 : mouseNX * 0.085;
      const targetPY = activeSpline || steadyZone ? 0 : -mouseNY * 0.048;
      const damp = 1 - Math.exp(-5.2 * dt);
      smoothPX += (targetPX - smoothPX) * damp;
      smoothPY += (targetPY - smoothPY) * damp;
      if (targetPX === 0 && Math.abs(smoothPX) < 0.0001) smoothPX = 0;
      if (targetPY === 0 && Math.abs(smoothPY) < 0.0001) smoothPY = 0;
      camera.position.set(camPos.x + smoothPX * 0.18, camPos.y + smoothPY * 0.10, camPos.z);
      camera.lookAt(camLook.x + smoothPX, camLook.y + smoothPY, camLook.z);
    }

    // Update single-atlas beveled shelf sections, 10-Stamp Corner, 26-Console Wall & Same-Scene Case Flight
    for (const shelf of allBoxShelves) shelf.update(dt);
    welcomeCorner.update(dt);
    consoleWall.update(dt);
    inlineCase.update(dt, elapsed);

    renderer.render(scene, camera);
  }

  function startLoop() {
    if (disposed || rafId !== null || document.hidden) return;
    clock.getDelta();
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
    if (searchDebounce) clearTimeout(searchDebounce);

    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("keydown", onKeyDown);
    renderer.domElement.removeEventListener("pointermove", onPointerMove);
    renderer.domElement.removeEventListener("click", onCanvasClick);

    inlineCase.dispose();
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

  // Fetch initial metadata + populate Quick Search consoles, shelves, 10-Stamp Corner & 26-Console Wall
  const [platsResp, moodsResp, demosResp] = await Promise.all([
    S.getPlatforms().catch(() => ({ platforms: [] })),
    S.getMoods().catch(() => ({ moods: {} })),
    S.getDemoUsers().catch(() => ({ demo_users: [] })),
  ]);
  allPlatforms = platsResp.platforms || [];
  allMoods = Object.keys(moodsResp.moods || {});
  demoUsers = demosResp.demo_users || [];
  populateSearchPlatforms();

  await Promise.all([refreshAll(), welcomeCorner.prepare()]);

  // Optional direct zone deep link (?zone=salon_tv, etc.)
  const initialZone = new URLSearchParams(window.location.search).get("zone");
  if (initialZone && ZONE_META[initialZone] && initialZone !== "entrance") {
    goTo(initialZone);
  }
}

bootMuseum();
