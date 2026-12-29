/*
 * DOMINARIA · Architectural 26-Console Walnut Media Wall & Modern OLED TV
 *
 * Mounted into `consoleWallAnchor` at (8.4, 0, -10.22) facing +Z inside the Private Collector Salon.
 * Fits cleanly inside W <= 5.0m (4.92m), H <= 2.90m (2.86m), D <= 0.44m (0.435m), floor at Y = 0.
 *
 * Architectural Composition (ALL 26 canonical API platform codes on open cantilevered walnut shelves
 * and a continuous low gallery credenza — ZERO boxy locker cubbies!):
 *   - Left Floating Shelves + Credenza Wing (8 PlayStation):  PS5, PS4 | PSVR, PS3 | PS2, PS1 | PSP, PSVITA
 *   - Top Floating Gallery Ledge above TV (4 Nintendo H/H):   3DS, DS, GBA, GB
 *   - Continuous Low Credenza under TV (7 Nintendo Home):     SWITCH, WIIU, WII, GC, N64, SNES, NES
 *   - Right Floating Shelves + Credenza Wing (7 Xbox/PC/Sega):PC, XBSX | XONE, X360 | XBOX, DC | MD (centered)
 *
 * Visual & Performance Discipline:
 *   - ZERO castShadow / ZERO receiveShadow anywhere in this module.
 *   - Architectural cabinetry merged per material via BufferGeometryUtils.mergeGeometries.
 *   - Studio-craft curved/beveled ExtrudeGeometry & Lathe/Cylinder hardware models for ALL 26 consoles,
 *     paired with ONE shared 2048x2048 CanvasTexture hardware detail atlas stamped with real official
 *     Wikimedia SVG logos from `web/img/logos/` (zero 404s, silky 60 FPS!).
 *   - Universal lazy GLTFLoader support (`GLB_CONSOLES` manifest -> `assets/models/consoles/<code>.glb`)
 *     loaded on-demand ONLY when owned, auto-scaled via Box3, shadow-free, cozy matte clamped.
 *   - Anti-glare 2048x1152 OLED TV UI (MeshBasicMaterial + LinearFilter, Outfit / Inter, zero glare).
 */
import * as THREE_DEFAULT from "../../vendor/three/three.module.min.js";
import { mergeGeometries } from "../../vendor/three/BufferGeometryUtils.js";
import { GLTFLoader } from "../../vendor/three/GLTFLoader.js";

/**
 * Manifest of canonical console codes that have verified lightweight `.glb` models on disk under
 * `web/assets/models/consoles/<code.toLowerCase()>.glb`. Only codes in this set are requested
 * lazily when owned, guaranteeing ZERO 404 console errors for the remaining systems.
 */
export const GLB_CONSOLES = new Set(["PS5"]);

/* ============================================================================
 * 1. CANONICAL 26-CONSOLE REGISTRY (EXACT MATCH TO api/platforms)
 * ============================================================================ */

export const ALL_26_CONSOLES = [
  // Left Zone · PlayStation (8)
  {
    code: "PS5",
    name: "PlayStation 5",
    maker: "Sony",
    year: "2020",
    era: "9ª Gen",
    section: "playstation",
    row: 0,
    col: 0,
    ledColor: 0x3b9eff,
    ledHex: "#3b9eff",
    accentHex: "#006FCD",
    logoPath: "img/logos/ps5_white.svg",
    logoDarkPath: "img/logos/ps5.svg",
  },
  {
    code: "PS4",
    name: "PlayStation 4",
    maker: "Sony",
    year: "2013",
    era: "8ª Gen",
    section: "playstation",
    row: 0,
    col: 1,
    ledColor: 0x2f8cff,
    ledHex: "#2f8cff",
    accentHex: "#00439C",
    logoPath: "img/logos/ps4_white.svg",
  },
  {
    code: "PSVR",
    name: "PlayStation VR",
    maker: "Sony",
    year: "2016",
    era: "Realidad Virtual",
    section: "playstation",
    row: 1,
    col: 0,
    ledColor: 0x26c6ff,
    ledHex: "#26c6ff",
    accentHex: "#1E88E5",
    logoPath: "img/logos/psvr_white.svg",
    logoDarkPath: "img/logos/psvr.svg",
  },
  {
    code: "PS3",
    name: "PlayStation 3",
    maker: "Sony",
    year: "2006",
    era: "7ª Gen",
    section: "playstation",
    row: 1,
    col: 1,
    ledColor: 0x22e584,
    ledHex: "#22e584",
    accentHex: "#C62828",
    logoPath: "img/logos/ps3_white.svg",
  },
  {
    code: "PS2",
    name: "PlayStation 2",
    maker: "Sony",
    year: "2000",
    era: "6ª Gen",
    section: "playstation",
    row: 2,
    col: 0,
    ledColor: 0x2b7fff,
    ledHex: "#2b7fff",
    accentHex: "#1B2A4A",
    logoPath: "img/logos/ps2_white.svg",
  },
  {
    code: "PS1",
    name: "PlayStation",
    maker: "Sony",
    year: "1994",
    era: "5ª Gen",
    section: "playstation",
    row: 2,
    col: 1,
    ledColor: 0x2ee66b,
    ledHex: "#2ee66b",
    accentHex: "#5C6BC0",
    logoPath: "img/logos/ps1.svg",
  },
  {
    code: "PSP",
    name: "PlayStation Portable",
    maker: "Sony",
    year: "2004",
    era: "Portátil",
    section: "playstation",
    row: 3,
    col: 0,
    ledColor: 0x2ee66b,
    ledHex: "#2ee66b",
    accentHex: "#37474F",
    logoPath: null,
  },
  {
    code: "PSVITA",
    name: "PlayStation Vita",
    maker: "Sony",
    year: "2011",
    era: "Portátil",
    section: "playstation",
    row: 3,
    col: 1,
    ledColor: 0x2c96ff,
    ledHex: "#2c96ff",
    accentHex: "#0277BD",
    logoPath: null,
  },

  // Top Center Ledge above TV · Nintendo Handhelds (4)
  {
    code: "3DS",
    name: "Nintendo 3DS",
    maker: "Nintendo",
    year: "2011",
    era: "Portátil",
    section: "nintendo_handheld",
    row: 0,
    col: 0,
    ledColor: 0x33b5ff,
    ledHex: "#33b5ff",
    accentHex: "#D32F2F",
    logoPath: "img/logos/n3ds.svg",
    logoPillBg: true,
  },
  {
    code: "DS",
    name: "Nintendo DS",
    maker: "Nintendo",
    year: "2004",
    era: "Portátil",
    section: "nintendo_handheld",
    row: 0,
    col: 1,
    ledColor: 0x38e878,
    ledHex: "#38e878",
    accentHex: "#78909C",
    logoPath: "img/logos/nds.svg",
    logoPillBg: true,
  },
  {
    code: "GBA",
    name: "Game Boy Advance",
    maker: "Nintendo",
    year: "2001",
    era: "Portátil",
    section: "nintendo_handheld",
    row: 0,
    col: 2,
    ledColor: 0x38e878,
    ledHex: "#38e878",
    accentHex: "#5E35B1",
    logoPath: "img/logos/gba_white.svg",
  },
  {
    code: "GB",
    name: "Game Boy",
    maker: "Nintendo",
    year: "1989",
    era: "Portátil",
    section: "nintendo_handheld",
    row: 0,
    col: 3,
    ledColor: 0xff3b30,
    ledHex: "#ff3b30",
    accentHex: "#558B2F",
    logoPath: null,
  },

  // Continuous Low Credenza under TV · Nintendo Home (7)
  {
    code: "SWITCH",
    name: "Nintendo Switch",
    maker: "Nintendo",
    year: "2017",
    era: "Híbrida",
    section: "nintendo_home",
    row: 0,
    col: 0,
    ledColor: 0x32e86c,
    ledHex: "#32e86c",
    accentHex: "#E60012",
    logoPath: "img/logos/switch.svg",
  },
  {
    code: "WIIU",
    name: "Wii U",
    maker: "Nintendo",
    year: "2012",
    era: "8ª Gen",
    section: "nintendo_home",
    row: 0,
    col: 1,
    ledColor: 0x26b9ff,
    ledHex: "#26b9ff",
    accentHex: "#009AC7",
    logoPath: null,
  },
  {
    code: "WII",
    name: "Nintendo Wii",
    maker: "Nintendo",
    year: "2006",
    era: "7ª Gen",
    section: "nintendo_home",
    row: 0,
    col: 2,
    ledColor: 0x4cc9ff,
    ledHex: "#4cc9ff",
    accentHex: "#CBD5E1",
    logoPath: "img/logos/wii.svg",
  },
  {
    code: "GC",
    name: "Nintendo GameCube",
    maker: "Nintendo",
    year: "2001",
    era: "6ª Gen",
    section: "nintendo_home",
    row: 0,
    col: 3,
    ledColor: 0xff9f2e,
    ledHex: "#ff9f2e",
    accentHex: "#6A5ACD",
    logoPath: "img/logos/gamecube_light.svg",
  },
  {
    code: "N64",
    name: "Nintendo 64",
    maker: "Nintendo",
    year: "1996",
    era: "5ª Gen",
    section: "nintendo_home",
    row: 0,
    col: 4,
    ledColor: 0xff3b30,
    ledHex: "#ff3b30",
    accentHex: "#2E7D32",
    logoPath: "img/logos/n64.svg",
  },
  {
    code: "SNES",
    name: "Super Nintendo",
    maker: "Nintendo",
    year: "1990",
    era: "16-bit",
    section: "nintendo_home",
    row: 0,
    col: 5,
    ledColor: 0xff3b30,
    ledHex: "#ff3b30",
    accentHex: "#7E57C2",
    logoPath: "img/logos/snes.svg",
  },
  {
    code: "NES",
    name: "Nintendo Entertainment System",
    maker: "Nintendo",
    year: "1983",
    era: "8-bit",
    section: "nintendo_home",
    row: 0,
    col: 6,
    ledColor: 0xff3b30,
    ledHex: "#ff3b30",
    accentHex: "#B71C1C",
    logoPath: "img/logos/nes.svg",
    logoPillBg: true,
  },

  // Right Zone · Xbox · PC · Sega (7, last centered on credenza)
  {
    code: "PC",
    name: "PC",
    maker: "PC Gaming",
    year: "Multi-Era",
    era: "Sobremesa",
    section: "xbox_pc_sega",
    row: 0,
    col: 0,
    ledColor: 0xffb347,
    ledHex: "#ffb347",
    accentHex: "#D4A359",
    logoPath: null,
  },
  {
    code: "XBSX",
    name: "Xbox Series X|S",
    maker: "Microsoft",
    year: "2020",
    era: "9ª Gen",
    section: "xbox_pc_sega",
    row: 0,
    col: 1,
    ledColor: 0x34d34b,
    ledHex: "#34d34b",
    accentHex: "#107C10",
    logoPath: "img/logos/xbox_white.svg",
  },
  {
    code: "XONE",
    name: "Xbox One",
    maker: "Microsoft",
    year: "2013",
    era: "8ª Gen",
    section: "xbox_pc_sega",
    row: 1,
    col: 0,
    ledColor: 0xf4f7fb,
    ledHex: "#f4f7fb",
    accentHex: "#1B5E20",
    logoPath: "img/logos/xbox_white.svg",
  },
  {
    code: "X360",
    name: "Xbox 360",
    maker: "Microsoft",
    year: "2005",
    era: "7ª Gen",
    section: "xbox_pc_sega",
    row: 1,
    col: 1,
    ledColor: 0x5ce63a,
    ledHex: "#5ce63a",
    accentHex: "#689F38",
    logoPath: "img/logos/xbox_white.svg",
  },
  {
    code: "XBOX",
    name: "Xbox",
    maker: "Microsoft",
    year: "2001",
    era: "6ª Gen",
    section: "xbox_pc_sega",
    row: 2,
    col: 0,
    ledColor: 0x52e536,
    ledHex: "#52e536",
    accentHex: "#33691E",
    logoPath: "img/logos/xbox_white.svg",
  },
  {
    code: "DC",
    name: "Sega Dreamcast",
    maker: "Sega",
    year: "1998",
    era: "6ª Gen",
    section: "xbox_pc_sega",
    row: 2,
    col: 1,
    ledColor: 0xff7a22,
    ledHex: "#ff7a22",
    accentHex: "#EF6C00",
    logoPath: null,
  },
  {
    code: "MD",
    name: "Mega Drive / Genesis",
    maker: "Sega",
    year: "1988",
    era: "16-bit",
    section: "xbox_pc_sega",
    row: 3,
    col: 0,
    centered: true,
    ledColor: 0xff3b30,
    ledHex: "#ff3b30",
    accentHex: "#1565C0",
    logoPath: null,
  },
];

const CONSOLE_BY_CODE = Object.fromEntries(ALL_26_CONSOLES.map((c) => [c.code, c]));
const INDEX_BY_CODE = Object.fromEntries(ALL_26_CONSOLES.map((c, i) => [c.code, i]));

/* ============================================================================
 * 2. ARCHITECTURAL FLOATING-SHELF & CREDENZA LAYOUT (4.92m x 2.86m x 0.435m)
 * ============================================================================ */

const WALL_W = 4.92; // <= 5.00m
const WALL_H = 2.86; // <= 2.90m
const BACK_Z = 0.024;

// Sleek cantilevered walnut slab thickness & stepped architectural depths
const SHELF_T = 0.028;
const CREDENZA_TOP_Y = 0.560;
const CREDENZA_D = 0.410; // front at z = 0.434 <= 0.44m
const SIDE_SHELF_D = 0.324; // front at z = 0.348
const TOP_LEDGE_D = 0.264; // front at z = 0.288

// Open cantilevered vertical datum levels (ZERO locker partitions!)
const SHELF_LEVEL_Y = [
  2.300, // Row 0 (Top floating shelves + center handheld ledge)
  1.720, // Row 1 (Upper-mid floating shelves)
  1.140, // Row 2 (Lower-mid floating shelves, aligns cleanly with TV bottom)
  CREDENZA_TOP_Y, // Row 3 (Continuous low architectural credenza top)
];

// Horizontal architectural zones
const LEFT_X0 = -2.42;
const LEFT_X1 = -1.16; // width = 1.26m
const RIGHT_X0 = 1.16;
const RIGHT_X1 = 2.42; // width = 1.26m
const TOP_LEDGE_X0 = -1.06;
const TOP_LEDGE_X1 = 1.06; // width = 2.12m
const NINTENDO_X0 = -1.14;
const NINTENDO_X1 = 1.14; // width = 2.28m

// Centerpiece Wall-Mounted Flatscreen OLED TV (1.80m x 1.02m @ X=0, Y=1.62m)
const TV_CENTER_Y = 1.620;
const TV_SCREEN_W = 1.80;
const TV_SCREEN_H = 1.02;
const TV_BEZEL_W = 1.826;
const TV_BEZEL_H = 1.046;
const TV_MOUNT_Z = BACK_Z + 0.044;

const FONT_DISPLAY = '"Outfit", "Inter", "Plus Jakarta Sans", sans-serif';
const FONT_BODY = '"Inter", "Plus Jakarta Sans", sans-serif';
const FONT_MONO = '"JetBrains Mono", "Inter", monospace';

/* ============================================================================
 * 3. STUDIO GEOMETRY PRIMITIVES (BEVELED EXTRUSIONS, CURVES & MERGING)
 * ============================================================================ */

function normalizeForMerge(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const key of Object.keys(g.attributes)) {
    if (key !== "position" && key !== "normal" && key !== "uv") {
      g.deleteAttribute(key);
    }
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

function makeRoundedRectShape(T, w, h, r) {
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.92, hh * 0.92);
  const s = new T.Shape();
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

/**
 * Creates a rounded-corner chamfered/beveled industrial hardware shell centered at (0,0,0).
 * Depth runs along Z (or rotated to any axis).
 */
function createBeveledBlockGeo(T, w, h, d, r = 0.012, bevel = 0.004, curveSegs = 4) {
  const bv = Math.min(bevel, w * 0.16, h * 0.16, d * 0.30);
  const iw = Math.max(0.004, w - bv * 2);
  const ih = Math.max(0.004, h - bv * 2);
  const id = Math.max(0.002, d - bv * 2);
  const shape = makeRoundedRectShape(T, iw, ih, Math.min(r, iw * 0.45, ih * 0.45));
  const geo = new T.ExtrudeGeometry(shape, {
    depth: id,
    bevelEnabled: bv > 0.0004,
    bevelThickness: bv,
    bevelSize: bv,
    bevelSegments: 2,
    curveSegments: curveSegs,
  });
  geo.translate(0, 0, -id / 2);
  return geo;
}

/**
 * Creates a sheared parallelogram slab (for authentic PS4 angled industrial chassis).
 */
function createParallelogramGeo(T, w, h, d, shearZ = 0.24) {
  const shape = new T.Shape();
  const hh = h / 2;
  const hd = d / 2;
  const sh = h * shearZ;
  shape.moveTo(-hd - sh, -hh);
  shape.lineTo(hd - sh, -hh);
  shape.lineTo(hd + sh, hh);
  shape.lineTo(-hd + sh, hh);
  shape.closePath();
  const geo = new T.ExtrudeGeometry(shape, {
    depth: w - 0.004,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 1,
    curveSegments: 2,
  });
  geo.translate(0, 0, -(w - 0.004) / 2);
  geo.rotateY(Math.PI / 2);
  return geo;
}

/**
 * Creates PS5's iconic curved flared dual-wing side fin.
 */
function createPS5WingGeo(T, side = 1) {
  const s = new T.Shape();
  // Cross-section in XY extruded along Z (depth)
  const dir = side;
  s.moveTo(dir * 0.032, 0.0);
  s.quadraticCurveTo(dir * 0.044, 0.14, dir * 0.062, 0.328);
  s.lineTo(dir * 0.050, 0.334);
  s.quadraticCurveTo(dir * 0.033, 0.145, dir * 0.022, 0.0);
  s.closePath();
  const geo = new T.ExtrudeGeometry(s, {
    depth: 0.172,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.086);
  return geo;
}

/**
 * Creates PS3's iconic sweeping curved piano-black dome body.
 */
function createPS3DomeGeo(T, w, h, d) {
  const s = new T.Shape();
  const hd = d / 2;
  s.moveTo(-hd, 0);
  s.lineTo(hd, 0);
  s.lineTo(hd, h * 0.42);
  s.quadraticCurveTo(0, h * 1.18, -hd, h * 0.52);
  s.closePath();
  const geo = new T.ExtrudeGeometry(s, {
    depth: w - 0.008,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -(w - 0.008) / 2);
  geo.rotateY(Math.PI / 2);
  return geo;
}

/**
 * Creates Xbox 360's iconic concave-waisted vertical tower.
 */
function createX360BodyGeo(T, w, h, d) {
  const s = new T.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw, -hh);
  s.quadraticCurveTo(-hw * 0.72, 0, -hw, hh);
  s.lineTo(hw, hh);
  s.quadraticCurveTo(hw * 0.72, 0, hw, -hh);
  s.closePath();
  const geo = new T.ExtrudeGeometry(s, {
    depth: d - 0.008,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -(d - 0.008) / 2);
  return geo;
}

function makeGeoCollector(T) {
  const buckets = new Map();
  function pushGeo(mat, raw, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (rx || ry || rz) {
      const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz));
      raw.applyMatrix4(m);
    }
    if (x || y || z) raw.translate(x, y, z);
    const norm = normalizeForMerge(raw);
    raw.dispose();
    if (!buckets.has(mat)) buckets.set(mat, []);
    buckets.get(mat).push(norm);
  }
  return {
    addRaw: pushGeo,
    addBox(mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
      pushGeo(mat, new T.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
    },
    addRoundBox(mat, w, h, d, r, bevel, x, y, z, rx = 0, ry = 0, rz = 0, curveSegs = 4) {
      pushGeo(mat, createBeveledBlockGeo(T, w, h, d, r, bevel, curveSegs), x, y, z, rx, ry, rz);
    },
    addCyl(mat, rTop, rBot, h, segs, x, y, z, rx = 0, ry = 0, rz = 0) {
      pushGeo(mat, new T.CylinderGeometry(rTop, rBot, h, segs), x, y, z, rx, ry, rz);
    },
    addTorus(mat, r, tube, radSegs, tubSegs, arc, x, y, z, rx = 0, ry = 0, rz = 0) {
      pushGeo(mat, new T.TorusGeometry(r, tube, radSegs, tubSegs, arc), x, y, z, rx, ry, rz);
    },
    addAtlasPlane(mat, w, h, uvRect, x, y, z, rx = 0, ry = 0, rz = 0) {
      const geo = new T.PlaneGeometry(w, h);
      const uv = geo.attributes.uv;
      uv.setXY(0, uvRect.u0, uvRect.v1);
      uv.setXY(1, uvRect.u1, uvRect.v1);
      uv.setXY(2, uvRect.u0, uvRect.v0);
      uv.setXY(3, uvRect.u1, uvRect.v0);
      uv.needsUpdate = true;
      pushGeo(mat, geo, x, y, z, rx, ry, rz);
    },
    flushInto(parent, createdGeos) {
      let totalTris = 0;
      for (const [mat, list] of buckets.entries()) {
        if (!list.length) continue;
        const merged = mergeGeometries(list, false);
        for (const g of list) g.dispose();
        if (!merged) continue;
        createdGeos.push(merged);
        totalTris += Math.round(merged.attributes.position.count / 3);
        const mesh = new T.Mesh(merged, mat);
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        parent.add(mesh);
      }
      buckets.clear();
      return totalTris;
    },
  };
}

/* ============================================================================
 * 4. SHARED MATERIALS PALETTE (SAFE FALLBACKS + STUDIO HARDWARE FINISHES)
 * ============================================================================ */

function resolveMaterials(T, mats, ownedResources) {
  const trackMat = (m) => {
    ownedResources.mats.push(m);
    return m;
  };
  const trackTex = (t) => {
    ownedResources.texs.push(t);
    return t;
  };

  const walnut =
    (mats && mats.walnut) ||
    trackMat(
      new T.MeshStandardMaterial({
        color: 0x563925,
        roughness: 0.80,
        metalness: 0.02,
        envMapIntensity: 0.15,
      })
    );

  const walnutDark =
    (mats && mats.walnutDark) ||
    trackMat(
      new T.MeshStandardMaterial({
        color: 0x2a1b12,
        roughness: 0.84,
        metalness: 0.02,
        envMapIntensity: 0.14,
      })
    );

  const walnutFluted = (mats && mats.walnutFluted) || walnutDark;

  const brass =
    (mats && mats.brass) ||
    trackMat(
      new T.MeshStandardMaterial({
        color: 0xc9a35f,
        roughness: 0.36,
        metalness: 0.72,
        envMapIntensity: 0.24,
      })
    );

  const brassAged =
    (mats && mats.brassAged) ||
    trackMat(
      new T.MeshStandardMaterial({
        color: 0x866b3c,
        roughness: 0.44,
        metalness: 0.65,
        envMapIntensity: 0.22,
      })
    );

  const darkMetal =
    (mats && (mats.darkMetal || mats.matteBlackMetal)) ||
    trackMat(
      new T.MeshStandardMaterial({
        color: 0x15171b,
        roughness: 0.42,
        metalness: 0.56,
        envMapIntensity: 0.22,
      })
    );

  const warmGlow =
    (mats && (mats.warmGlow || mats.warmCoveGlow)) ||
    trackMat(
      new T.MeshStandardMaterial({
        color: 0xffe4b5,
        emissive: 0xffc675,
        emissiveIntensity: 0.75,
        roughness: 0.45,
      })
    );

  let contactShadow = mats && mats.contactShadow;
  if (!contactShadow && typeof document !== "undefined") {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    g.addColorStop(0, "rgba(0,0,0,0.52)");
    g.addColorStop(0.6, "rgba(0,0,0,0.22)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = trackTex(new T.CanvasTexture(c));
    contactShadow = trackMat(
      new T.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
      })
    );
  }

  // Soft radial warm gallery spotlight decal for hover / selection / edit-mode cues (ZERO wireframe boxes!)
  let spotGlowTex = null;
  if (typeof document !== "undefined") {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0, "rgba(255, 214, 145, 0.95)");
    g.addColorStop(0.45, "rgba(240, 185, 102, 0.45)");
    g.addColorStop(0.82, "rgba(218, 155, 72, 0.10)");
    g.addColorStop(1, "rgba(218, 155, 72, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    spotGlowTex = trackTex(new T.CanvasTexture(c));
    if (T.SRGBColorSpace) spotGlowTex.colorSpace = T.SRGBColorSpace;
  }

  // Dedicated bright warm-gallery indirect cove strip material (illuminates floating shelves softly)
  const shelfCoveGlow = trackMat(
    new T.MeshBasicMaterial({
      color: 0xffdfb0,
    })
  );

  // Studio-calibrated hardware plastic, anodized aluminum & optical finishes
  // Dark plastics lifted to crisp matte-graphite so silhouettes clearly separate from dark walnut!
  const hw = {
    whiteMatte: trackMat(new T.MeshStandardMaterial({ color: 0xedf1f5, roughness: 0.46, metalness: 0.04, envMapIntensity: 0.20 })),
    whiteGloss: trackMat(new T.MeshStandardMaterial({ color: 0xf6f8fb, roughness: 0.24, metalness: 0.06, envMapIntensity: 0.24 })),
    blackMatte: trackMat(new T.MeshStandardMaterial({ color: 0x2d333f, roughness: 0.54, metalness: 0.12, envMapIntensity: 0.18 })),
    blackGloss: trackMat(new T.MeshStandardMaterial({ color: 0x222833, roughness: 0.28, metalness: 0.18, envMapIntensity: 0.24 })),
    charcoal: trackMat(new T.MeshStandardMaterial({ color: 0x3e4655, roughness: 0.48, metalness: 0.14, envMapIntensity: 0.20 })),
    greyLight: trackMat(new T.MeshStandardMaterial({ color: 0xc5cad2, roughness: 0.52, metalness: 0.05, envMapIntensity: 0.18 })),
    greyMid: trackMat(new T.MeshStandardMaterial({ color: 0x828996, roughness: 0.48, metalness: 0.10, envMapIntensity: 0.18 })),
    snesGrey: trackMat(new T.MeshStandardMaterial({ color: 0xd0ccc3, roughness: 0.54, metalness: 0.04, envMapIntensity: 0.16 })),
    snesPurple: trackMat(new T.MeshStandardMaterial({ color: 0x7b5db8, roughness: 0.44, metalness: 0.06, envMapIntensity: 0.18 })),
    gcIndigo: trackMat(new T.MeshStandardMaterial({ color: 0x564bb0, roughness: 0.36, metalness: 0.10, envMapIntensity: 0.22 })),
    aquaBlue: trackMat(new T.MeshStandardMaterial({ color: 0x168196, roughness: 0.26, metalness: 0.22, envMapIntensity: 0.25 })),
    silver: trackMat(new T.MeshStandardMaterial({ color: 0xc9d1dc, roughness: 0.30, metalness: 0.58, envMapIntensity: 0.25 })),
    chrome: trackMat(new T.MeshStandardMaterial({ color: 0xe0e6ee, roughness: 0.20, metalness: 0.72, envMapIntensity: 0.25 })),
    neonBlue: trackMat(new T.MeshStandardMaterial({ color: 0x0ebef0, roughness: 0.40, metalness: 0.04, envMapIntensity: 0.18 })),
    neonRed: trackMat(new T.MeshStandardMaterial({ color: 0xff422e, roughness: 0.40, metalness: 0.04, envMapIntensity: 0.18 })),
    goldCart: trackMat(new T.MeshStandardMaterial({ color: 0xdab04c, roughness: 0.32, metalness: 0.58, envMapIntensity: 0.24 })),
    burgundy: trackMat(new T.MeshStandardMaterial({ color: 0x992252, roughness: 0.42, metalness: 0.05, envMapIntensity: 0.16 })),
    crimson: trackMat(new T.MeshStandardMaterial({ color: 0xd62b33, roughness: 0.38, metalness: 0.08, envMapIntensity: 0.18 })),
    orange: trackMat(new T.MeshStandardMaterial({ color: 0xf26b1d, roughness: 0.36, metalness: 0.06, envMapIntensity: 0.18 })),
    emeraldJewel: trackMat(new T.MeshStandardMaterial({ color: 0x1fb342, emissive: 0x147a2a, emissiveIntensity: 0.45, roughness: 0.22, metalness: 0.16 })),
    acrylic: trackMat(new T.MeshStandardMaterial({ color: 0x313a47, transparent: true, opacity: 0.38, roughness: 0.24, metalness: 0.10, depthWrite: false })),
    smokedGlass: trackMat(new T.MeshStandardMaterial({ color: 0x222a36, transparent: true, opacity: 0.52, roughness: 0.20, metalness: 0.16, depthWrite: false })),
    amberAccent: trackMat(new T.MeshStandardMaterial({ color: 0xe0a248, emissive: 0xd4852c, emissiveIntensity: 0.52, roughness: 0.34, metalness: 0.35 })),
  };

  return { walnut, walnutDark, walnutFluted, brass, brassAged, darkMetal, warmGlow, shelfCoveGlow, contactShadow, spotGlowTex, hw };
}

/* ============================================================================
 * 5. SHARED SVG LOGO LOADER (ZERO 404s, USED BY BOTH HARDWARE ATLAS & OLED TV)
 * ============================================================================ */

function createSharedAssetLoader(onLoaded) {
  const cache = new Map();
  let disposed = false;

  function request(url) {
    if (!url || typeof Image === "undefined") return null;
    const hit = cache.get(url);
    if (hit) return hit.img || null;
    const rec = { status: "loading", img: null };
    cache.set(url, rec);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (disposed) return;
      rec.status = "ok";
      rec.img = img;
      if (onLoaded) onLoaded(url);
    };
    img.onerror = () => {
      rec.status = "err";
    };
    img.src = url;
    return null;
  }

  return {
    request,
    dispose() {
      disposed = true;
      cache.clear();
    },
  };
}

function drawImageContain(ctx, img, x, y, maxW, maxH) {
  const iw = img.naturalWidth || img.width || 100;
  const ih = img.naturalHeight || img.height || 100;
  const sc = Math.min(maxW / iw, maxH / ih);
  const dw = iw * sc;
  const dh = ih * sc;
  ctx.drawImage(img, x + (maxW - dw) / 2, y + (maxH - dh) / 2, dw, dh);
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/* ============================================================================
 * 6. SHARED HARDWARE DETAIL FACEPLATE ATLAS (2048x2048 · 1 TEXTURE FOR ALL 26!)
 * ============================================================================ */

function createHardwareDetailAtlas(T, assetLoader, ownedResources) {
  const cols = 5;
  const rows = 6;
  const W = 2048;
  const H = 2048;
  const cellW = Math.floor(W / cols); // 409
  const cellH = Math.floor(H / rows); // 341

  let canvas = null;
  let tex = null;

  function uvForCode(code) {
    const idx = INDEX_BY_CODE[code] ?? 0;
    const c = idx % cols;
    const r = Math.floor(idx / cols);
    const pad = 4;
    const u0 = (c * cellW + pad) / W;
    const u1 = ((c + 1) * cellW - pad) / W;
    const v1 = 1 - (r * cellH + pad) / H;
    const v0 = 1 - ((r + 1) * cellH - pad) / H;
    return { u0, u1, v0, v1 };
  }

  function paintCell(ctx, spec, x, y, w, h) {
    const code = spec.code;
    const svgLogo = spec.logoPath ? assetLoader.request(spec.logoPath) : null;
    const darkLogo = spec.logoDarkPath ? assetLoader.request(spec.logoDarkPath) : null;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    switch (code) {
      case "PS5": {
        // Glossy black center front strip: optical slot, dual USB ports, top grille ribs & subtle PS5 mark
        ctx.fillStyle = "#111419";
        ctx.fillRect(x, y, w, h);
        // Subtle vertical cooling louvers at top
        ctx.fillStyle = "#1e232c";
        for (let i = 0; i < 8; i++) ctx.fillRect(x + 28, y + 18 + i * 10, w - 56, 4);
        // USB-A & USB-C port bay + power/eject micro-bars
        ctx.fillStyle = "#06080b";
        ctx.fillRect(x + w * 0.42, y + h * 0.62, w * 0.16, 18);
        ctx.fillRect(x + w * 0.44, y + h * 0.72, w * 0.12, 10);
        ctx.fillStyle = "#2b8fff";
        ctx.fillRect(x + 12, y + 26, 8, h - 52);
        ctx.fillRect(x + w - 20, y + 26, 8, h - 52);
        if (svgLogo) drawImageContain(ctx, svgLogo, x + 60, y + h * 0.34, w - 120, 54);
        break;
      }

      case "PS4": {
        // Dual-finish matte/gloss top shell with recessed diagonal seam + glowing PS4 emblem
        ctx.fillStyle = "#181a1f";
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = "#0e1014";
        ctx.fillRect(x, y, w * 0.36, h);
        // Light bar groove
        const lb = ctx.createLinearGradient(x + w * 0.35, y, x + w * 0.39, y);
        lb.addColorStop(0, "#1d6fff");
        lb.addColorStop(0.5, "#74c2ff");
        lb.addColorStop(1, "#1d6fff");
        ctx.fillStyle = lb;
        ctx.fillRect(x + w * 0.355, y + 14, 14, h - 28);
        if (svgLogo) drawImageContain(ctx, svgLogo, x + w * 0.45, y + h * 0.36, w * 0.44, 62);
        break;
      }

      case "PSVR": {
        // Futuristic matte black front visor plate framed in glossy white with geometric cyan LEDs
        ctx.fillStyle = "#0f1217";
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = "#f2f5f9";
        ctx.lineWidth = 18;
        drawRoundedRect(ctx, x + 12, y + 12, w - 24, h - 24, 34);
        ctx.stroke();
        // Glowing cyan tracking light geometry
        ctx.fillStyle = "#48d8ff";
        const dots = [
          [0.20, 0.28, 52, 16],
          [0.50, 0.24, 52, 16],
          [0.80, 0.28, 52, 16],
          [0.25, 0.74, 44, 15],
          [0.75, 0.74, 44, 15],
        ];
        dots.forEach(([fx, fy, dw, dh]) => {
          drawRoundedRect(ctx, x + w * fx - dw / 2, y + h * fy - dh / 2, dw, dh, 8);
          ctx.fill();
        });
        if (svgLogo) drawImageContain(ctx, svgLogo, x + w * 0.26, y + h * 0.43, w * 0.48, 54);
        break;
      }

      case "PS3": {
        // Glossy curved piano-black shell with brushed chrome strip & iconic PS3 emblem
        const gr = ctx.createLinearGradient(x, y, x, y + h);
        gr.addColorStop(0, "#1c2028");
        gr.addColorStop(0.5, "#0d0f13");
        gr.addColorStop(1, "#181b21");
        ctx.fillStyle = gr;
        ctx.fillRect(x, y, w, h);
        // Chrome optical lip strip
        const ch = ctx.createLinearGradient(x, y + h - 54, x, y + h - 24);
        ch.addColorStop(0, "#eef2f7");
        ch.addColorStop(0.5, "#9aa3b0");
        ch.addColorStop(1, "#cfd6e0");
        ctx.fillStyle = ch;
        ctx.fillRect(x + 14, y + h - 54, w - 28, 22);
        if (svgLogo) drawImageContain(ctx, svgLogo, x + 48, y + h * 0.28, w - 96, 86);
        break;
      }

      case "PS2": {
        // Deep matte-black vertical fascia with horizontal louver slats, disc tray, 2 memcard + 2 pad bays
        ctx.fillStyle = "#16181d";
        ctx.fillRect(x, y, w, h);
        // Radiator louver ribs
        ctx.fillStyle = "#0b0d10";
        for (let i = 0; i < 18; i++) {
          ctx.fillRect(x + 22, y + 18 + i * 16, w * 0.44, 7);
        }
        // Optical tray + iconic cyan-blue PS2 stripe
        ctx.fillStyle = "#20242c";
        ctx.fillRect(x + w * 0.54, y + 20, w * 0.36, h * 0.52);
        ctx.fillStyle = "#2884ff";
        ctx.fillRect(x + w * 0.50, y + 24, 9, h * 0.62);
        // Twin Memory Card & DualShock 2 port recesses
        ctx.fillStyle = "#090a0d";
        ctx.fillRect(x + w * 0.56, y + h * 0.77, w * 0.30, 18);
        ctx.fillRect(x + w * 0.56, y + h * 0.85, w * 0.30, 18);
        if (svgLogo) drawImageContain(ctx, svgLogo, x + w * 0.56, y + h * 0.34, w * 0.32, 54);
        break;
      }

      case "PS1": {
        // Classic light-grey top deck: concentric circular CD lid, colorful official PS1 logo, round buttons
        ctx.fillStyle = "#c2c6cd";
        ctx.fillRect(x, y, w, h);
        // Side vent grilles
        ctx.fillStyle = "#8a909b";
        for (let i = 0; i < 6; i++) {
          ctx.fillRect(x + 18, y + 28 + i * 16, 48, 6);
          ctx.fillRect(x + w - 66, y + 28 + i * 16, 48, 6);
        }
        // Circular CD lid ring
        const cx = x + w / 2;
        const cy = y + h * 0.48;
        ctx.beginPath();
        ctx.arc(cx, cy, h * 0.38, 0, Math.PI * 2);
        ctx.fillStyle = "#b5bac2";
        ctx.fill();
        ctx.strokeStyle = "#7c828d";
        ctx.lineWidth = 6;
        ctx.stroke();
        // Official colorful PlayStation logo right on center lid!
        if (svgLogo) drawImageContain(ctx, svgLogo, cx - 54, cy - 48, 108, 96);
        // POWER, RESET & OPEN round buttons
        const btn = (bx, by, r, lbl) => {
          ctx.beginPath();
          ctx.arc(bx, by, r, 0, Math.PI * 2);
          ctx.fillStyle = "#aeb3bc";
          ctx.fill();
          ctx.strokeStyle = "#787e88";
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStyle = "#4d525c";
          ctx.font = `700 13px ${FONT_BODY}`;
          ctx.textAlign = "center";
          ctx.fillText(lbl, bx, by + r + 15);
        };
        btn(x + 56, y + h * 0.74, 24, "POWER");
        btn(x + 56, y + h * 0.46, 15, "RESET");
        btn(x + w - 56, y + h * 0.74, 24, "OPEN");
        break;
      }

      case "PSP": {
        // Piano-black PSP front face: wide glowing XMB blue-wave screen, D-pad, face buttons, metallic ring
        ctx.fillStyle = "#101216";
        ctx.fillRect(x, y, w, h);
        // Outer silver accent rim
        ctx.strokeStyle = "#adb6c2";
        ctx.lineWidth = 8;
        drawRoundedRect(ctx, x + 10, y + 18, w - 20, h - 36, 68);
        ctx.stroke();
        // Wide 16:9 XMB wave screen
        const sx = x + 86;
        const sy = y + 54;
        const sw = w - 172;
        const sh = h - 116;
        const sc = ctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
        sc.addColorStop(0, "#102744");
        sc.addColorStop(0.5, "#1a4d82");
        sc.addColorStop(1, "#0c1b33");
        ctx.fillStyle = sc;
        ctx.fillRect(sx, sy, sw, sh);
        ctx.strokeStyle = "rgba(140,210,255,0.45)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(sx, sy + sh * 0.65);
        ctx.bezierCurveTo(sx + sw * 0.35, sy + sh * 0.35, sx + sw * 0.65, sy + sh * 0.85, sx + sw, sy + sh * 0.48);
        ctx.stroke();
        // Left D-pad & nub
        ctx.fillStyle = "#262b34";
        ctx.fillRect(x + 38, y + 100, 18, 56);
        ctx.fillRect(x + 19, y + 119, 56, 18);
        ctx.beginPath();
        ctx.arc(x + 48, y + 204, 17, 0, Math.PI * 2);
        ctx.fill();
        // Right PlayStation face buttons
        const cols4 = ["#5ad18f", "#f06595", "#6bc5ff", "#ff8787"];
        const pts4 = [
          [w - 48, 102],
          [w - 28, 124],
          [w - 48, 146],
          [w - 68, 124],
        ];
        pts4.forEach(([px, py], i) => {
          ctx.beginPath();
          ctx.arc(x + px, y + py, 11, 0, Math.PI * 2);
          ctx.fillStyle = "#1d2129";
          ctx.fill();
          ctx.strokeStyle = cols4[i];
          ctx.lineWidth = 2.5;
          ctx.stroke();
        });
        ctx.fillStyle = "#c9d2de";
        ctx.font = `700 18px ${FONT_DISPLAY}`;
        ctx.textAlign = "center";
        ctx.fillText("PSP", x + w / 2, y + h - 26);
        break;
      }

      case "PSVITA": {
        // Obsidian glass OLED Vita faceplate with twin micro sticks & glowing blue PS LiveArea orbs
        ctx.fillStyle = "#0e1015";
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = "#b8c0cc";
        ctx.lineWidth = 7;
        drawRoundedRect(ctx, x + 10, y + 16, w - 20, h - 32, 74);
        ctx.stroke();
        // Bright OLED LiveArea screen
        const sx = x + 84;
        const sy = y + 48;
        const sw = w - 168;
        const sh = h - 98;
        const sc = ctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
        sc.addColorStop(0, "#0b3b75");
        sc.addColorStop(1, "#1374c4");
        ctx.fillStyle = sc;
        ctx.fillRect(sx, sy, sw, sh);
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.arc(sx + 48 + (i % 3) * 72, sy + 64 + Math.floor(i / 3) * 76, 20, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255,255,255,0.22)";
          ctx.fill();
        }
        // Twin micro sticks + D-pad + face buttons
        ctx.fillStyle = "#222730";
        ctx.beginPath();
        ctx.arc(x + 48, y + 206, 17, 0, Math.PI * 2);
        ctx.arc(x + w - 48, y + 206, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x + 40, y + 92, 16, 52);
        ctx.fillRect(x + 22, y + 110, 52, 16);
        ctx.fillStyle = "#2c96ff";
        ctx.beginPath();
        ctx.arc(x + 56, y + 258, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#c9d2de";
        ctx.font = `700 16px ${FONT_DISPLAY}`;
        ctx.textAlign = "center";
        ctx.fillText("PS VITA", x + w / 2, y + h - 22);
        break;
      }

      case "3DS": {
        // Wide glossy black 3D upper display panel with stereo speakers & official 3DS logo
        ctx.fillStyle = "#101318";
        ctx.fillRect(x, y, w, h);
        const sx = x + 46;
        const sy = y + 36;
        const sw = w - 92;
        const sh = h - 76;
        const gr = ctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
        gr.addColorStop(0, "#1b445e");
        gr.addColorStop(1, "#122638");
        ctx.fillStyle = gr;
        ctx.fillRect(sx, sy, sw, sh);
        // Speaker pinhole dots left & right
        ctx.fillStyle = "#3f4652";
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 2; c++) {
            ctx.fillRect(x + 18 + c * 9, y + 120 + r * 14, 4, 4);
            ctx.fillRect(x + w - 30 + c * 9, y + 120 + r * 14, 4, 4);
          }
        }
        if (svgLogo) {
          drawRoundedRect(ctx, sx + 56, sy + sh * 0.34, sw - 112, 64, 10);
          ctx.fillStyle = "rgba(255,255,255,0.92)";
          ctx.fill();
          drawImageContain(ctx, svgLogo, sx + 68, sy + sh * 0.36, sw - 136, 54);
        }
        break;
      }

      case "DS": {
        // Platinum silver bezel framing classic DS display + symmetric speaker pinhole arrays
        ctx.fillStyle = "#c4ccd4";
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = "#20242b";
        ctx.fillRect(x + 68, y + 34, w - 136, h - 68);
        const gr = ctx.createLinearGradient(x + 82, y + 48, x + w - 82, y + h - 48);
        gr.addColorStop(0, "#23394f");
        gr.addColorStop(1, "#162433");
        ctx.fillStyle = gr;
        ctx.fillRect(x + 82, y + 48, w - 164, h - 96);
        if (svgLogo) {
          drawRoundedRect(ctx, x + 106, y + h * 0.36, w - 212, 74, 10);
          ctx.fillStyle = "rgba(255,255,255,0.92)";
          ctx.fill();
          drawImageContain(ctx, svgLogo, x + 118, y + h * 0.38, w - 236, 62);
        }
        break;
      }

      case "GBA": {
        // Indigo horizontal faceplate with dark charcoal screen lens, retro teal LCD & official GBA logo
        ctx.fillStyle = "#4d439f";
        ctx.fillRect(x, y, w, h);
        drawRoundedRect(ctx, x + 84, y + 38, w - 168, h - 76, 16);
        ctx.fillStyle = "#1c1e24";
        ctx.fill();
        const sc = ctx.createLinearGradient(x + 104, y + 58, x + w - 104, y + h - 98);
        sc.addColorStop(0, "#4f7c6b");
        sc.addColorStop(1, "#2f5348");
        ctx.fillStyle = sc;
        ctx.fillRect(x + 104, y + 58, w - 208, h - 144);
        if (svgLogo) drawImageContain(ctx, svgLogo, x + 114, y + h - 78, w - 228, 30);
        // Pale grey D-pad & A/B buttons
        ctx.fillStyle = "#c8cdd6";
        ctx.fillRect(x + 36, y + 104, 18, 60);
        ctx.fillRect(x + 15, y + 125, 60, 18);
        ctx.beginPath();
        ctx.arc(x + w - 34, y + 124, 15, 0, Math.PI * 2);
        ctx.arc(x + w - 64, y + 150, 15, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case "GB": {
        // Legendary DMG-01 front face: dual pinstripes, olive-green dot-matrix LCD, cross D-pad, burgundy A/B!
        ctx.fillStyle = "#cbc8bf";
        ctx.fillRect(x, y, w, h);
        // Dark grey screen lens
        drawRoundedRect(ctx, x + 44, y + 24, w - 88, 158, 12);
        ctx.fillStyle = "#5b5f66";
        ctx.fill();
        // Dual classic magenta/navy stripes
        ctx.fillStyle = "#7a2159";
        ctx.fillRect(x + 56, y + 34, w - 112, 4);
        ctx.fillStyle = "#29356e";
        ctx.fillRect(x + 56, y + 41, w - 112, 4);
        // Olive green dot-matrix LCD with subtle retro pixel horizon
        ctx.fillStyle = "#8a9b46";
        ctx.fillRect(x + 92, y + 54, w - 184, 114);
        ctx.fillStyle = "#536326";
        ctx.fillRect(x + 114, y + 126, 48, 32);
        ctx.fillRect(x + 184, y + 104, 62, 54);
        ctx.fillRect(x + 260, y + 134, 34, 24);
        // Red battery dot
        ctx.fillStyle = "#e03131";
        ctx.beginPath();
        ctx.arc(x + 68, y + 106, 6, 0, Math.PI * 2);
        ctx.fill();
        // Classic Nintendo Game Boy text
        ctx.fillStyle = "#28357d";
        ctx.font = `700 18px ${FONT_DISPLAY}`;
        ctx.textAlign = "left";
        ctx.fillText("Nintendo GAME BOY", x + 52, y + 206);
        // Black cross D-pad
        ctx.fillStyle = "#1c1e22";
        ctx.fillRect(x + 88, y + 224, 22, 68);
        ctx.fillRect(x + 65, y + 247, 68, 22);
        // Burgundy tilted A & B buttons
        ctx.fillStyle = "#911d4c";
        ctx.beginPath();
        ctx.arc(x + w - 74, y + 242, 18, 0, Math.PI * 2);
        ctx.arc(x + w - 122, y + 266, 18, 0, Math.PI * 2);
        ctx.fill();
        // Diagonal speaker grille slots
        ctx.strokeStyle = "#8a877f";
        ctx.lineWidth = 4;
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.moveTo(x + w - 92 + i * 14, y + h - 40);
          ctx.lineTo(x + w - 72 + i * 14, y + h - 16);
          ctx.stroke();
        }
        break;
      }

      case "SWITCH": {
        // Matte-black dock fascia with clean official Switch logo & glowing OLED tablet screen top
        ctx.fillStyle = "#17191e";
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = "#20242c";
        ctx.fillRect(x, y, w, 12);
        if (svgLogo) drawImageContain(ctx, svgLogo, x + w * 0.24, y + h * 0.22, w * 0.52, h * 0.56);
        break;
      }

      case "WIIU": {
        // Glossy black Wii U GamePad front faceplate with glowing widescreen & twin sticks
        ctx.fillStyle = "#121419";
        ctx.fillRect(x, y, w, h);
        const sx = x + 94;
        const sy = y + 48;
        const sw = w - 188;
        const sh = h - 98;
        const gr = ctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
        gr.addColorStop(0, "#0b5e82");
        gr.addColorStop(1, "#009ac7");
        ctx.fillStyle = gr;
        ctx.fillRect(sx, sy, sw, sh);
        ctx.fillStyle = "#f2f7fb";
        ctx.font = `700 38px ${FONT_DISPLAY}`;
        ctx.textAlign = "center";
        ctx.fillText("Wii U", x + w / 2, y + h / 2 + 12);
        // Twin white-ring analog sticks + D-pad + buttons
        ctx.fillStyle = "#2b303a";
        ctx.strokeStyle = "#5f6878";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(x + 48, y + 94, 22, 0, Math.PI * 2);
        ctx.arc(x + w - 48, y + 94, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#2a2f39";
        ctx.fillRect(x + 40, y + 158, 16, 52);
        ctx.fillRect(x + 22, y + 176, 52, 16);
        break;
      }

      case "WII": {
        // Crisp glossy white front fascia with POWER/RESET/EJECT buttons, glowing blue slot & official Wii mark
        ctx.fillStyle = "#f4f6f9";
        ctx.fillRect(x, y, w, h);
        // Glowing blue vertical optical slot
        const sl = ctx.createLinearGradient(x + w * 0.62, y, x + w * 0.72, y);
        sl.addColorStop(0, "#1592e6");
        sl.addColorStop(0.5, "#9ee6ff");
        sl.addColorStop(1, "#1592e6");
        ctx.fillStyle = sl;
        ctx.fillRect(x + w * 0.64, y + 26, 22, h * 0.56);
        ctx.fillStyle = "#161a20";
        ctx.fillRect(x + w * 0.67, y + 32, 8, h * 0.52);
        // Chrome circular buttons
        ctx.fillStyle = "#cfd5de";
        [58, 92, 198].forEach((by) => {
          ctx.beginPath();
          ctx.arc(x + w * 0.34, y + by, 10, 0, Math.PI * 2);
          ctx.fill();
        });
        if (svgLogo) drawImageContain(ctx, svgLogo, x + 56, y + h - 82, w - 112, 48);
        break;
      }

      case "GC": {
        // Pale-grey iconic front controller fascia (4 numbered ports + Slot A/B) + indigo top jewel header
        ctx.fillStyle = "#d5d8df";
        ctx.fillRect(x, y, w, h);
        // Top indigo trim bar with GameCube logo
        ctx.fillStyle = "#4c429e";
        ctx.fillRect(x, y, w, h * 0.34);
        if (svgLogo) drawImageContain(ctx, svgLogo, x + 56, y + 16, w - 112, h * 0.24);
        // Memory card Slot A & Slot B doors
        ctx.fillStyle = "#b5bac4";
        ctx.fillRect(x + 42, y + h * 0.42, 126, 32);
        ctx.fillRect(x + w - 168, y + h * 0.42, 126, 32);
        // 4 iconic numbered circular controller sockets
        for (let i = 0; i < 4; i++) {
          const px = x + 64 + i * 94;
          const py = y + h * 0.76;
          ctx.beginPath();
          ctx.arc(px, py, 26, 0, Math.PI * 2);
          ctx.fillStyle = "#222630";
          ctx.fill();
          ctx.strokeStyle = "#9da3af";
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.fillStyle = "#4d525e";
          ctx.font = `700 16px ${FONT_BODY}`;
          ctx.textAlign = "center";
          ctx.fillText(String(i + 1), px, py - 34);
        }
        break;
      }

      case "N64": {
        // Charcoal contoured fascia with iconic colorful N64 3D badge + 4 controller ports
        ctx.fillStyle = "#2a2e36";
        ctx.fillRect(x, y, w, h);
        if (svgLogo) drawImageContain(ctx, svgLogo, x + w * 0.36, y + 28, w * 0.28, 108);
        // 4 controller ports along bottom
        for (let i = 0; i < 4; i++) {
          const px = x + 46 + i * 86;
          drawRoundedRect(ctx, px, y + h - 102, 58, 42, 10);
          ctx.fillStyle = "#12151a";
          ctx.fill();
          ctx.strokeStyle = "#454b57";
          ctx.lineWidth = 3;
          ctx.stroke();
        }
        break;
      }

      case "SNES": {
        // Warm nostalgic grey deck with lavender POWER/RESET switches, EJECT bar & official SNES badge
        ctx.fillStyle = "#cbc7be";
        ctx.fillRect(x, y, w, h);
        // Recessed purple center ridge
        ctx.fillStyle = "#7659b0";
        ctx.fillRect(x + 86, y + 28, w - 172, 74);
        ctx.fillStyle = "#5c4291";
        ctx.fillRect(x + 114, y + 48, w - 228, 28);
        // Sliding lavender POWER & RESET switches
        drawRoundedRect(ctx, x + 36, y + 148, 72, 86, 8);
        ctx.fillStyle = "#7c5fb8";
        ctx.fill();
        drawRoundedRect(ctx, x + w - 108, y + 148, 72, 86, 8);
        ctx.fill();
        if (svgLogo) drawImageContain(ctx, svgLogo, x + 124, y + 162, w - 248, 56);
        // Twin front 7-pin ports
        ctx.fillStyle = "#262930";
        ctx.fillRect(x + 76, y + h - 54, 92, 30);
        ctx.fillRect(x + w - 168, y + h - 54, 92, 30);
        break;
      }

      case "NES": {
        // Two-tone iconic grey front with black vertical cooling grille stripe, red NES logo & 2 ports
        ctx.fillStyle = "#c4c7ce";
        ctx.fillRect(x, y, w, h * 0.56);
        ctx.fillStyle = "#797f8a";
        ctx.fillRect(x, y + h * 0.56, w, h * 0.44);
        // Signature black stripe down right side
        ctx.fillStyle = "#181a1f";
        ctx.fillRect(x + w * 0.72, y, w * 0.16, h);
        // Horizontal seam lip
        ctx.fillStyle = "#4e535c";
        ctx.fillRect(x + 18, y + h * 0.53, w * 0.68, 8);
        if (svgLogo) drawImageContain(ctx, svgLogo, x + 34, y + 48, w * 0.56, 72);
        // POWER / RESET + 2 controller ports
        ctx.fillStyle = "#aeb4be";
        ctx.fillRect(x + 36, y + h * 0.70, 56, 36);
        ctx.fillRect(x + 104, y + h * 0.70, 56, 36);
        ctx.fillStyle = "#17191e";
        ctx.fillRect(x + 216, y + h * 0.66, 54, 52);
        ctx.fillRect(x + 286, y + h * 0.66, 54, 52);
        break;
      }

      case "PC": {
        // Smoked tempered-glass mini-ITX side view: precision GPU shroud, dual dark fan rings & amber accent
        ctx.fillStyle = "#12151b";
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = "#2c323e";
        ctx.lineWidth = 10;
        ctx.strokeRect(x + 10, y + 10, w - 20, h - 20);
        // Dual dark precision cooling fan rings
        [y + 106, y + 230].forEach((cy) => {
          ctx.beginPath();
          ctx.arc(x + 122, cy, 48, 0, Math.PI * 2);
          ctx.strokeStyle = "#2d3440";
          ctx.lineWidth = 8;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(x + 122, cy, 16, 0, Math.PI * 2);
          ctx.fillStyle = "#232833";
          ctx.fill();
        });
        // Minimalist GPU bar + warm 2600K amber power accent line
        ctx.fillStyle = "#1c2028";
        ctx.fillRect(x + 204, y + 148, 168, 44);
        ctx.fillStyle = "#e6a94b";
        ctx.fillRect(x + 216, y + 166, 136, 7);
        break;
      }

      case "XBSX": {
        // Matte obsidian front with glowing Xbox sphere logo, optical slot & top green-core vent pattern
        ctx.fillStyle = "#17191d";
        ctx.fillRect(x, y, w, h);
        // Disc slot bottom-left
        ctx.fillStyle = "#08090c";
        ctx.fillRect(x + 36, y + h * 0.56, 14, h * 0.34);
        if (svgLogo) drawImageContain(ctx, svgLogo, x + 36, y + 36, 76, 76);
        break;
      }

      case "XONE": {
        // Sharp two-tone matte/gloss black horizontal fascia with fine louver ribs & glowing Xbox mark
        ctx.fillStyle = "#181a1f";
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = "#0e1014";
        ctx.fillRect(x, y, w * 0.48, h);
        // Louver ribs on right half
        ctx.fillStyle = "#0c0e11";
        for (let i = 0; i < 12; i++) ctx.fillRect(x + w * 0.52, y + 22 + i * 24, w * 0.42, 8);
        if (svgLogo) drawImageContain(ctx, svgLogo, x + w * 0.74, y + h * 0.36, 72, 72);
        break;
      }

      case "X360": {
        // Pearl white front with curved chrome optical tray & glowing green 4-quadrant Ring of Light!
        ctx.fillStyle = "#f2f4f7";
        ctx.fillRect(x, y, w, h);
        // Brushed chrome disc tray lip
        const ch = ctx.createLinearGradient(x + 60, y + 48, x + 140, y + 48);
        ch.addColorStop(0, "#cfd6e0");
        ch.addColorStop(0.5, "#ffffff");
        ch.addColorStop(1, "#aeb7c4");
        ctx.fillStyle = ch;
        drawRoundedRect(ctx, x + 76, y + 38, 64, 194, 14);
        ctx.fill();
        // Iconic Xbox 360 Green Ring of Light!
        const rx = x + w * 0.66;
        const ry = y + h * 0.50;
        ctx.beginPath();
        ctx.arc(rx, ry, 42, 0, Math.PI * 2);
        ctx.fillStyle = "#e1e5ec";
        ctx.fill();
        ctx.strokeStyle = "#5ae638";
        ctx.lineWidth = 10;
        ctx.stroke();
        if (svgLogo) drawImageContain(ctx, svgLogo, x + w * 0.52, y + h - 78, 120, 44);
        break;
      }

      case "XBOX": {
        // Chunky matte-black original Xbox X-ridge top with emerald jewel center & official Xbox mark
        ctx.fillStyle = "#16181c";
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = "#2b3038";
        ctx.lineWidth = 34;
        ctx.beginPath();
        ctx.moveTo(x + 30, y + 30);
        ctx.lineTo(x + w - 30, y + h - 30);
        ctx.moveTo(x + w - 30, y + 30);
        ctx.lineTo(x + 30, y + h - 30);
        ctx.stroke();
        // Emerald green central jewel
        const jg = ctx.createRadialGradient(x + w / 2, y + h / 2, 8, x + w / 2, y + h / 2, 74);
        jg.addColorStop(0, "#3be056");
        jg.addColorStop(0.6, "#168029");
        jg.addColorStop(1, "#0b3d14");
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h / 2, 74, 0, Math.PI * 2);
        ctx.fillStyle = jg;
        ctx.fill();
        if (svgLogo) drawImageContain(ctx, svgLogo, x + w / 2 - 48, y + h / 2 - 36, 96, 72);
        break;
      }

      case "DC": {
        // Pearl-white Dreamcast top lid with iconic vibrant orange spiral swirl & Dreamcast wordmark!
        ctx.fillStyle = "#f2f4f7";
        ctx.fillRect(x, y, w, h);
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h * 0.46, h * 0.36, 0, Math.PI * 2);
        ctx.strokeStyle = "#cdd2db";
        ctx.lineWidth = 5;
        ctx.stroke();
        // Iconic orange Dreamcast swirl
        ctx.strokeStyle = "#f0651a";
        ctx.lineWidth = 9;
        ctx.lineCap = "round";
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 3.8; a += 0.16) {
          const r = 4 + a * 5.2;
          const px = x + w / 2 + Math.cos(a) * r;
          const py = y + h * 0.43 + Math.sin(a) * r;
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.fillStyle = "#4d5563";
        ctx.font = `700 26px ${FONT_DISPLAY}`;
        ctx.textAlign = "center";
        ctx.fillText("Dreamcast", x + w / 2, y + h - 36);
        break;
      }

      case "MD": {
        // Iconic matte-black Sega Mega Drive Model 1 top: circular ring, silver arc & crimson 16-BIT stripe!
        ctx.fillStyle = "#16181c";
        ctx.fillRect(x, y, w, h);
        // Gloss circular ring + silver High Definition Graphics halo
        ctx.beginPath();
        ctx.arc(x + w * 0.44, y + h * 0.48, h * 0.36, 0, Math.PI * 2);
        ctx.fillStyle = "#101216";
        ctx.fill();
        ctx.strokeStyle = "#aeb6c4";
        ctx.lineWidth = 6;
        ctx.stroke();
        // Signature crimson 16-BIT accent stripe + gold 16-BIT badge
        ctx.fillStyle = "#cf242b";
        ctx.fillRect(x + w * 0.62, y + h * 0.68, w * 0.30, 14);
        ctx.fillStyle = "#e6c36e";
        ctx.font = `800 32px ${FONT_DISPLAY}`;
        ctx.textAlign = "right";
        ctx.fillText("16-BIT", x + w - 26, y + h * 0.62);
        ctx.fillStyle = "#d8dee8";
        ctx.font = `700 18px ${FONT_DISPLAY}`;
        ctx.fillText("MEGA DRIVE", x + w - 26, y + h * 0.86);
        break;
      }

      default: {
        ctx.fillStyle = "#22262e";
        ctx.fillRect(x, y, w, h);
        if (darkLogo) drawImageContain(ctx, darkLogo, x + 40, y + 40, w - 80, h - 80);
      }
    }

    ctx.restore();
  }

  function paintAll() {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#16181c";
    ctx.fillRect(0, 0, W, H);
    ALL_26_CONSOLES.forEach((spec, idx) => {
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      paintCell(ctx, spec, c * cellW, r * cellH, cellW, cellH);
    });
    if (tex) tex.needsUpdate = true;
  }

  if (typeof document !== "undefined") {
    canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    tex = new T.CanvasTexture(canvas);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 8;
    ownedResources.texs.push(tex);
    paintAll();
  }

  const mat = new T.MeshStandardMaterial({
    map: tex,
    color: 0xffffff,
    roughness: 0.34,
    metalness: 0.08,
    envMapIntensity: 0.22,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.18,
  });
  ownedResources.mats.push(mat);

  return { mat, uvForCode, repaint: paintAll };
}

/* ============================================================================
 * 7. HIGH-CONTRAST READABLE CONSOLE NAMEPLATE ATLAS (MeshBasicMaterial, ZERO GLARE)
 * ============================================================================ */

function createInlayLabelAtlas(T, ownedResources) {
  const cols = 4;
  const rows = 7;
  const cellW = 512;
  const cellH = 112;
  const W = cols * cellW;
  const H = rows * cellH;

  let canvas = null;
  let tex = null;

  function paintAtlas() {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#141210";
    ctx.fillRect(0, 0, W, H);

    ALL_26_CONSOLES.forEach((spec, idx) => {
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const x = c * cellW;
      const y = r * cellH;

      // Crisp dark matte charcoal gallery plaque
      ctx.fillStyle = "#141210";
      ctx.fillRect(x + 2, y + 2, cellW - 4, cellH - 4);

      // Subtle architectural top highlight bar + hairline bottom edge
      ctx.fillStyle = "rgba(255, 255, 255, 0.34)";
      ctx.fillRect(x + 18, y + 8, cellW - 36, 4);
      ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
      ctx.fillRect(x + 18, y + cellH - 10, cellW - 36, 2);

      // Large, razor-sharp Outfit 700 label filling ~68% of plate height (white tinted cleanly per state!)
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";
      const fs = spec.code.length >= 6 ? 68 : spec.code.length >= 4 ? 74 : 78;
      ctx.font = `700 ${fs}px ${FONT_DISPLAY}`;
      ctx.fillText(spec.code, x + cellW / 2, y + cellH / 2 + 4, cellW - 44);
    });

    if (tex) tex.needsUpdate = true;
  }

  if (typeof document !== "undefined") {
    canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    tex = new T.CanvasTexture(canvas);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    tex.minFilter = T.LinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.generateMipmaps = false;
    tex.anisotropy = 8;
    ownedResources.texs.push(tex);
    paintAtlas();
  }

  // Self-lit matte MeshBasicMaterial -> 100% legible at 3.9m even in shadow, zero glare!
  const matEmpty = new T.MeshBasicMaterial({
    map: tex,
    color: 0xa49a89,
  });
  const matOwned = new T.MeshBasicMaterial({
    map: tex,
    color: 0xf6f1e6,
  });
  const matSelected = new T.MeshBasicMaterial({
    map: tex,
    color: 0xf2c66d,
  });
  ownedResources.mats.push(matEmpty, matOwned, matSelected);

  function makePlateGeo(idx, plateW, plateH) {
    const geo = new T.PlaneGeometry(plateW, plateH);
    const c = idx % cols;
    const r = Math.floor(idx / cols);
    const u0 = (c * cellW + 3) / W;
    const u1 = ((c + 1) * cellW - 3) / W;
    const v1 = 1 - (r * cellH + 3) / H;
    const v0 = 1 - ((r + 1) * cellH - 3) / H;
    const uv = geo.attributes.uv;
    uv.setXY(0, u0, v1);
    uv.setXY(1, u1, v1);
    uv.setXY(2, u0, v0);
    uv.setXY(3, u1, v0);
    uv.needsUpdate = true;
    ownedResources.geos.push(geo);
    return geo;
  }

  return { matEmpty, matOwned, matSelected, makePlateGeo, repaint: paintAtlas };
}

/* ============================================================================
 * 8. STUDIO-CRAFT 3D HARDWARE SCULPTS FOR ALL 26 CONSOLES
 * ============================================================================ */

function buildConsoleSculpt(T, code, hw, detailAtlas, ownedResources) {
  const spec = CONSOLE_BY_CODE[code];
  const group = new T.Group();
  const baseCol = makeGeoCollector(T);
  const bodyCol = makeGeoCollector(T);
  const ledCol = makeGeoCollector(T);
  const uv = detailAtlas.uvForCode(code);
  const D = detailAtlas.mat;

  const ledMat = new T.MeshStandardMaterial({
    color: spec.ledColor,
    emissive: spec.ledColor,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.05,
  });
  ownedResources.mats.push(ledMat);

  // Body & LEDs sit in `bodyGroup` so easel-tilted consoles keep 100% CAD-coplanar plates, lids & buttons!
  const bodyGroup = new T.Group();
  let bodyTiltX = 0;
  let bodyOffsetY = 0;
  let bodyOffsetZ = 0;

  // Base-collector helpers (always stay flat on walnut shelf, e.g. acrylic museum easels)
  const E = (mat, w, h, d, r, bv, x, y, z, rx = 0, ry = 0, rz = 0) =>
    baseCol.addRoundBox(mat, w, h, d, r, bv, x, y, z, rx, ry, rz);

  // Body-collector helpers (defined cleanly in upright local coordinates)
  const B = (mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => bodyCol.addBox(mat, w, h, d, x, y, z, rx, ry, rz);
  const R = (mat, w, h, d, r, bv, x, y, z, rx = 0, ry = 0, rz = 0, segs = 4) =>
    bodyCol.addRoundBox(mat, w, h, d, r, bv, x, y, z, rx, ry, rz, segs);
  const C = (mat, rt, rb, h, segs, x, y, z, rx = 0, ry = 0, rz = 0) =>
    bodyCol.addCyl(mat, rt, rb, h, segs, x, y, z, rx, ry, rz);
  const Tor = (mat, r, tube, rs, ts, arc, x, y, z, rx = 0, ry = 0, rz = 0) =>
    bodyCol.addTorus(mat, r, tube, rs, ts, arc, x, y, z, rx, ry, rz);
  const P = (w, h, x, y, z, rx = 0, ry = 0, rz = 0) => bodyCol.addAtlasPlane(D, w, h, uv, x, y, z, rx, ry, rz);
  const L = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => ledCol.addBox(ledMat, w, h, d, x, y, z, rx, ry, rz);

  switch (code) {
    case "PS5": {
      // Sculpted dual-wing flared collar PS5 + rounded glossy black core + circular pedestal + blue strips
      C(hw.blackMatte, 0.068, 0.072, 0.012, 16, 0, 0.006, 0);
      R(hw.blackGloss, 0.068, 0.305, 0.162, 0.020, 0.005, 0, 0.165, 0);
      bodyCol.addRaw(hw.whiteMatte, createPS5WingGeo(T, -1), 0, 0.012, 0.004);
      bodyCol.addRaw(hw.whiteMatte, createPS5WingGeo(T, 1), 0, 0.012, 0.004);
      R(hw.whiteMatte, 0.016, 0.175, 0.140, 0.006, 0.003, 0.056, 0.115, 0.006, 0, 0, -0.07);
      P(0.062, 0.255, 0, 0.172, 0.083);
      L(0.006, 0.235, 0.008, -0.033, 0.185, 0.083, 0, 0, 0.05);
      L(0.006, 0.235, 0.008, 0.033, 0.185, 0.083, 0, 0, -0.05);
      group.rotation.y = 0.22;
      break;
    }

    case "PS4": {
      // Authentic slanted matte/gloss twin parallelogram slabs + recessed glowing blue bar + top detail
      bodyCol.addRaw(hw.blackMatte, createParallelogramGeo(T, 0.278, 0.026, 0.205, 0.28), 0, 0.016, 0.008);
      bodyCol.addRaw(hw.blackGloss, createParallelogramGeo(T, 0.105, 0.026, 0.205, 0.28), -0.086, 0.044, -0.005);
      bodyCol.addRaw(hw.blackMatte, createParallelogramGeo(T, 0.166, 0.026, 0.205, 0.28), 0.056, 0.044, -0.005);
      P(0.266, 0.192, 0, 0.059, -0.005, -Math.PI / 2, 0, 0);
      L(0.008, 0.007, 0.194, -0.028, 0.059, -0.004);
      bodyTiltX = 0.18;
      group.rotation.y = -0.14;
      break;
    }

    case "PSVR": {
      // Sculpted rounded VR visor + true curved halo headband arc on dark museum pedestal + cyan LEDs
      C(hw.blackMatte, 0.056, 0.062, 0.012, 16, 0, 0.006, -0.005);
      C(hw.charcoal, 0.012, 0.015, 0.120, 12, 0, 0.066, -0.012);
      Tor(hw.whiteGloss, 0.095, 0.018, 8, 18, Math.PI * 2, 0, 0.162, -0.018, Math.PI / 2 + 0.18, 0, 0);
      R(hw.whiteGloss, 0.202, 0.104, 0.072, 0.028, 0.008, 0, 0.124, 0.046);
      R(hw.blackGloss, 0.184, 0.088, 0.068, 0.022, 0.006, 0, 0.124, 0.058);
      P(0.166, 0.080, 0, 0.124, 0.094);
      L(0.026, 0.009, 0.006, -0.056, 0.144, 0.095);
      L(0.026, 0.009, 0.006, 0.056, 0.144, 0.095);
      L(0.024, 0.009, 0.006, 0.0, 0.147, 0.095);
      group.rotation.y = 0.14;
      break;
    }

    case "PS3": {
      // Sweeping curved piano-black PS3 dome body + brushed chrome lip + crisp top emblem
      bodyCol.addRaw(hw.blackGloss, createPS3DomeGeo(T, 0.285, 0.078, 0.210), 0, 0.004, 0);
      R(hw.blackMatte, 0.278, 0.014, 0.198, 0.010, 0.002, 0, 0.007, 0);
      B(hw.chrome, 0.276, 0.011, 0.012, 0, 0.036, 0.102);
      P(0.252, 0.150, 0, 0.074, -0.004, -Math.PI / 2 + 0.10, 0, 0);
      L(0.018, 0.007, 0.006, 0.098, 0.026, 0.106);
      bodyTiltX = 0.14;
      group.rotation.y = -0.10;
      break;
    }

    case "PS2": {
      // Iconic vertical monolith on sculpted stand + stepped twin chassis + high-detail louver fascia
      R(hw.charcoal, 0.118, 0.014, 0.178, 0.010, 0.003, 0, 0.007, 0);
      R(hw.blackMatte, 0.068, 0.286, 0.168, 0.006, 0.003, -0.010, 0.156, 0);
      R(hw.charcoal, 0.034, 0.228, 0.154, 0.005, 0.002, 0.030, 0.128, -0.004);
      P(0.088, 0.256, 0.002, 0.156, 0.085);
      L(0.010, 0.010, 0.006, -0.026, 0.258, 0.086);
      L(0.010, 0.010, 0.006, -0.026, 0.236, 0.086);
      group.rotation.y = 0.24;
      break;
    }

    case "PS1": {
      // Classic light-grey sculpted chassis tilted cleanly on museum easel + coplanar CD lid & colorful PS1 logo!
      E(hw.acrylic, 0.152, 0.048, 0.058, 0.006, 0.002, 0, 0.024, -0.048);
      R(hw.greyLight, 0.262, 0.044, 0.194, 0.010, 0.004, 0, 0.022, 0);
      C(hw.greyLight, 0.070, 0.072, 0.005, 18, 0, 0.046, -0.004);
      P(0.248, 0.180, 0, 0.050, 0, -Math.PI / 2, 0, 0);
      R(hw.greyMid, 0.234, 0.018, 0.010, 0.003, 0.002, 0, 0.018, 0.097);
      L(0.012, 0.006, 0.006, -0.094, 0.046, 0.072);
      bodyTiltX = 0.42;
      bodyOffsetY = 0.046;
      bodyOffsetZ = 0.008;
      break;
    }

    case "PSP": {
      // Sleek pill-shaped glossy-black handheld resting on smoked acrylic stand + coplanar XMB front detail!
      E(hw.acrylic, 0.115, 0.010, 0.088, 0.008, 0.002, 0, 0.005, 0);
      E(hw.acrylic, 0.086, 0.074, 0.012, 0.006, 0.002, 0, 0.042, -0.024, -0.24, 0, 0);
      R(hw.silver, 0.246, 0.102, 0.016, 0.044, 0.004, 0, 0.052, -0.003, 0, 0, 0, 6);
      R(hw.blackGloss, 0.240, 0.096, 0.024, 0.040, 0.005, 0, 0.052, 0, 0, 0, 0, 6);
      P(0.222, 0.086, 0, 0.052, 0.0135);
      L(0.007, 0.014, 0.006, 0.106, 0.052, 0.014);
      bodyTiltX = -0.24;
      bodyOffsetY = 0.026;
      bodyOffsetZ = 0.012;
      break;
    }

    case "PSVITA": {
      // Sleek oval obsidian OLED handheld on acrylic stand + coplanar metallic rim & Vita LiveArea faceplate
      E(hw.acrylic, 0.115, 0.010, 0.088, 0.008, 0.002, 0, 0.005, 0);
      E(hw.acrylic, 0.086, 0.074, 0.012, 0.006, 0.002, 0, 0.042, -0.024, -0.24, 0, 0);
      R(hw.silver, 0.256, 0.108, 0.014, 0.048, 0.003, 0, 0.054, -0.003, 0, 0, 0, 6);
      R(hw.blackGloss, 0.250, 0.102, 0.022, 0.044, 0.005, 0, 0.054, 0, 0, 0, 0, 6);
      P(0.232, 0.092, 0, 0.054, 0.0125);
      L(0.012, 0.009, 0.006, -0.092, 0.024, 0.013);
      bodyTiltX = -0.24;
      bodyOffsetY = 0.026;
      bodyOffsetZ = 0.012;
      break;
    }

    case "3DS": {
      // Sculpted Aqua-Blue clamshell open at cozy ~118° angle with rounded hinge barrel + glowing 3D upper screen
      E(hw.aquaBlue, 0.194, 0.020, 0.112, 0.014, 0.004, 0, 0.010, 0.032);
      E(hw.charcoal, 0.094, 0.005, 0.072, 0.004, 0.001, 0, 0.021, 0.030);
      baseCol.addCyl(hw.aquaBlue, 0.011, 0.011, 0.168, 12, 0, 0.022, -0.022, 0, 0, Math.PI / 2);
      baseCol.addCyl(hw.greyLight, 0.012, 0.012, 0.006, 12, -0.072, 0.022, 0.024);
      // Hinged upper 3D display lid (100% coplanar screen!)
      R(hw.aquaBlue, 0.194, 0.110, 0.014, 0.014, 0.003, 0, 0.056, 0);
      P(0.174, 0.094, 0, 0.056, 0.0085);
      L(0.010, 0.007, 0.006, 0.080, 0.012, 0.009);
      bodyTiltX = -0.34;
      bodyOffsetY = 0.022;
      bodyOffsetZ = -0.022;
      break;
    }

    case "DS": {
      // Metallic platinum-silver dual-screen clamshell open at ~118° + hinge barrel + coplanar screen faceplate
      E(hw.silver, 0.196, 0.022, 0.114, 0.014, 0.004, 0, 0.011, 0.032);
      E(hw.charcoal, 0.096, 0.005, 0.074, 0.004, 0.001, 0, 0.023, 0.032);
      baseCol.addCyl(hw.silver, 0.012, 0.012, 0.172, 12, 0, 0.024, -0.022, 0, 0, Math.PI / 2);
      R(hw.silver, 0.196, 0.108, 0.015, 0.014, 0.003, 0, 0.055, 0);
      P(0.178, 0.094, 0, 0.055, 0.009);
      L(0.010, 0.007, 0.006, 0.078, 0.012, 0.009);
      bodyTiltX = -0.34;
      bodyOffsetY = 0.024;
      bodyOffsetZ = -0.022;
      break;
    }

    case "GBA": {
      // Curved Indigo Purple horizontal GBA resting on museum stand + coplanar shoulder bumpers & detailed lens!
      E(hw.acrylic, 0.108, 0.010, 0.082, 0.008, 0.002, 0, 0.005, 0);
      E(hw.acrylic, 0.080, 0.070, 0.012, 0.006, 0.002, 0, 0.040, -0.022, -0.24, 0, 0);
      R(hw.greyLight, 0.046, 0.018, 0.020, 0.008, 0.002, -0.074, 0.098, 0);
      R(hw.greyLight, 0.046, 0.018, 0.020, 0.008, 0.002, 0.074, 0.098, 0);
      R(hw.gcIndigo, 0.218, 0.108, 0.028, 0.036, 0.006, 0, 0.054, 0, 0, 0, 0, 6);
      P(0.196, 0.092, 0, 0.054, 0.0155);
      L(0.009, 0.009, 0.006, 0.072, 0.086, 0.016);
      bodyTiltX = -0.24;
      bodyOffsetY = 0.022;
      bodyOffsetZ = 0.012;
      break;
    }

    case "GB": {
      // Legendary DMG-01 warm-grey vertical brick + coplanar olive dot-matrix LCD, D-pad & raised burgundy A/B!
      E(hw.acrylic, 0.102, 0.010, 0.088, 0.008, 0.002, 0, 0.005, 0);
      E(hw.acrylic, 0.074, 0.088, 0.012, 0.006, 0.002, 0, 0.048, -0.026, -0.20, 0, 0);
      R(hw.snesGrey, 0.132, 0.210, 0.038, 0.014, 0.005, 0, 0.105, 0);
      P(0.122, 0.198, 0, 0.105, 0.0205);
      C(hw.burgundy, 0.0095, 0.0095, 0.006, 12, 0.036, 0.068, 0.022, Math.PI / 2, 0, 0);
      C(hw.burgundy, 0.0095, 0.0095, 0.006, 12, 0.016, 0.056, 0.022, Math.PI / 2, 0, 0);
      B(hw.blackMatte, 0.0085, 0.026, 0.006, -0.032, 0.064, 0.022);
      B(hw.blackMatte, 0.026, 0.0085, 0.006, -0.032, 0.064, 0.022);
      L(0.007, 0.007, 0.005, -0.039, 0.148, 0.0215);
      bodyTiltX = -0.20;
      bodyOffsetY = 0.012;
      bodyOffsetZ = 0.014;
      break;
    }

    case "SWITCH": {
      // Sculpted rounded Switch dock with engraved official logo + tablet + curved Neon Blue/Red Joy-Cons with sticks!
      R(hw.blackMatte, 0.172, 0.106, 0.058, 0.008, 0.004, 0, 0.053, 0);
      P(0.156, 0.094, 0, 0.054, 0.0305);
      R(hw.blackGloss, 0.154, 0.124, 0.016, 0.006, 0.002, 0, 0.088, -0.004);
      R(hw.neonBlue, 0.038, 0.124, 0.020, 0.016, 0.004, -0.095, 0.088, -0.004, 0, 0, 0, 5);
      R(hw.neonRed, 0.038, 0.124, 0.020, 0.016, 0.004, 0.095, 0.088, -0.004, 0, 0, 0, 5);
      C(hw.blackMatte, 0.009, 0.009, 0.010, 10, -0.095, 0.114, 0.008, Math.PI / 2, 0, 0);
      C(hw.blackMatte, 0.009, 0.009, 0.010, 10, 0.095, 0.082, 0.008, Math.PI / 2, 0, 0);
      L(0.009, 0.007, 0.006, -0.068, 0.022, 0.0305);
      break;
    }

    case "WIIU": {
      // Sleek rounded glossy-black console base + propped rounded Wii U GamePad with coplanar display & twin sticks!
      E(hw.blackGloss, 0.194, 0.038, 0.180, 0.016, 0.005, 0, 0.019, -0.024);
      R(hw.blackGloss, 0.232, 0.120, 0.024, 0.024, 0.006, 0, 0.060, 0, 0, 0, 0, 5);
      P(0.214, 0.104, 0, 0.060, 0.0135);
      C(hw.charcoal, 0.010, 0.010, 0.008, 10, -0.088, 0.078, 0.014, Math.PI / 2, 0, 0);
      C(hw.charcoal, 0.010, 0.010, 0.008, 10, 0.088, 0.078, 0.014, Math.PI / 2, 0, 0);
      L(0.011, 0.007, 0.006, -0.072, 0.016, 0.014);
      bodyTiltX = -0.26;
      bodyOffsetY = 0.024;
      bodyOffsetZ = 0.056;
      break;
    }

    case "WII": {
      // Glossy-white vertical Wii leaning gracefully on sculpted silver pedestal + coplanar glowing blue disc-slot!
      E(hw.silver, 0.114, 0.014, 0.168, 0.014, 0.003, 0, 0.007, 0);
      R(hw.whiteGloss, 0.050, 0.238, 0.166, 0.006, 0.003, 0, 0.120, 0);
      P(0.046, 0.228, 0, 0.120, 0.0845);
      L(0.006, 0.132, 0.006, 0.010, 0.138, 0.085);
      bodyGroup.rotation.z = -0.10;
      bodyOffsetY = 0.012;
      group.rotation.y = 0.16;
      break;
    }

    case "GC": {
      // Chamfered Indigo Purple GameCube + circular charcoal disc jewel + real curved rear handle + 4-port front!
      R(hw.gcIndigo, 0.168, 0.132, 0.160, 0.010, 0.005, 0, 0.066, 0);
      C(hw.charcoal, 0.052, 0.054, 0.007, 18, 0, 0.134, -0.004);
      C(hw.greyLight, 0.011, 0.011, 0.008, 10, -0.054, 0.135, 0.046);
      C(hw.greyLight, 0.011, 0.011, 0.008, 10, 0.054, 0.135, 0.046);
      Tor(hw.gcIndigo, 0.046, 0.008, 6, 12, Math.PI, 0, 0.106, -0.082, Math.PI / 2, 0, Math.PI);
      P(0.156, 0.120, 0, 0.064, 0.0815);
      L(0.014, 0.009, 0.010, 0, 0.137, 0.054);
      group.rotation.y = -0.14;
      break;
    }

    case "N64": {
      // Organic curved charcoal N64 body + sculpted rounded twin front feet + expansion bay + gold cart + N64 logo!
      R(hw.charcoal, 0.236, 0.056, 0.172, 0.024, 0.008, 0, 0.030, 0, 0, 0, 0, 6);
      C(hw.charcoal, 0.036, 0.040, 0.050, 14, -0.076, 0.026, 0.076);
      C(hw.charcoal, 0.036, 0.040, 0.050, 14, 0.076, 0.026, 0.076);
      R(hw.charcoal, 0.124, 0.024, 0.118, 0.016, 0.006, 0, 0.062, -0.006);
      R(hw.goldCart, 0.114, 0.086, 0.022, 0.014, 0.004, 0, 0.100, -0.014);
      P(0.168, 0.054, 0, 0.032, 0.0875);
      L(0.011, 0.008, 0.006, 0, 0.052, 0.088);
      break;
    }

    case "SNES": {
      // Warm-grey beveled deck tilted gracefully on easel + coplanar lavender switches, SNES cart & official logo!
      E(hw.acrylic, 0.14, 0.036, 0.056, 0.006, 0.002, 0, 0.018, -0.048);
      R(hw.snesGrey, 0.232, 0.052, 0.194, 0.010, 0.005, 0, 0.026, 0);
      P(0.220, 0.180, 0, 0.0535, 0, -Math.PI / 2, 0, 0);
      R(hw.snesPurple, 0.026, 0.012, 0.034, 0.004, 0.002, -0.072, 0.058, 0.034);
      R(hw.snesPurple, 0.026, 0.012, 0.034, 0.004, 0.002, 0.072, 0.058, 0.034);
      R(hw.greyLight, 0.134, 0.068, 0.024, 0.006, 0.003, 0, 0.086, -0.034);
      L(0.010, 0.007, 0.006, -0.092, 0.024, 0.098);
      bodyTiltX = 0.30;
      bodyOffsetY = 0.032;
      bodyOffsetZ = 0.008;
      break;
    }

    case "NES": {
      // Crisp beveled two-tone grey NES deck + vertical black cooling stripe + full iconic front fascia with red NES logo!
      R(hw.greyMid, 0.232, 0.034, 0.184, 0.004, 0.002, 0, 0.017, 0);
      R(hw.greyLight, 0.238, 0.052, 0.190, 0.005, 0.003, 0, 0.060, 0);
      R(hw.blackMatte, 0.042, 0.088, 0.192, 0.003, 0.002, 0.072, 0.044, 0.001);
      P(0.230, 0.082, 0, 0.046, 0.0965);
      L(0.009, 0.007, 0.006, -0.094, 0.024, 0.0975);
      break;
    }

    case "PC": {
      // Minimalist anodized matte-black mini-ITX tower + chamfered top bezel + smoked tempered glass revealing GPU/fans!
      R(hw.blackMatte, 0.148, 0.306, 0.204, 0.008, 0.004, 0, 0.156, 0);
      R(hw.charcoal, 0.152, 0.014, 0.208, 0.008, 0.003, 0, 0.312, 0);
      P(0.184, 0.264, -0.0755, 0.158, 0, 0, -Math.PI / 2, 0);
      B(hw.amberAccent, 0.007, 0.190, 0.006, -0.048, 0.162, 0.104);
      L(0.016, 0.011, 0.006, 0.042, 0.278, 0.104);
      group.rotation.y = 0.38;
      break;
    }

    case "XBSX": {
      // Matte obsidian monolith + chamfered edges + recessed emerald green top grille + glowing Xbox sphere front!
      C(hw.charcoal, 0.062, 0.064, 0.008, 16, 0, 0.004, 0);
      R(hw.blackMatte, 0.132, 0.304, 0.132, 0.006, 0.004, 0, 0.158, 0);
      C(hw.emeraldJewel, 0.052, 0.052, 0.005, 18, 0, 0.311, 0);
      P(0.126, 0.292, 0, 0.158, 0.0675);
      L(0.016, 0.016, 0.006, -0.042, 0.270, 0.0685);
      group.rotation.y = -0.20;
      break;
    }

    case "XONE": {
      // Sharp two-tone matte/gloss black horizontal VCR-style deck + crisp louver/logo fascia
      R(hw.blackMatte, 0.278, 0.066, 0.194, 0.005, 0.003, 0, 0.033, 0);
      R(hw.blackGloss, 0.134, 0.068, 0.196, 0.004, 0.002, -0.070, 0.034, 0);
      P(0.268, 0.060, 0, 0.034, 0.0985);
      L(0.014, 0.014, 0.006, 0.108, 0.036, 0.0995);
      break;
    }

    case "X360": {
      // True sculpted concave-waisted pearl-white vertical Xbox 360 tower + chrome bezel + glowing Ring of Light!
      bodyCol.addRaw(hw.whiteGloss, createX360BodyGeo(T, 0.074, 0.278, 0.184), 0, 0.140, 0);
      R(hw.greyMid, 0.064, 0.022, 0.162, 0.008, 0.003, 0, 0.284, 0);
      P(0.064, 0.262, 0, 0.140, 0.0935);
      L(0.020, 0.020, 0.006, 0.012, 0.140, 0.0945);
      group.rotation.y = -0.18;
      break;
    }

    case "XBOX": {
      // Chunky beveled original Xbox tilted cleanly on easel so coplanar X-embossed top & emerald jewel shine!
      E(hw.acrylic, 0.15, 0.042, 0.062, 0.006, 0.002, 0, 0.021, -0.048);
      R(hw.blackMatte, 0.262, 0.074, 0.196, 0.010, 0.005, 0, 0.037, 0);
      P(0.246, 0.184, 0, 0.0755, 0, -Math.PI / 2, 0, 0);
      C(hw.emeraldJewel, 0.034, 0.038, 0.009, 16, 0, 0.078, 0);
      L(0.016, 0.012, 0.006, -0.096, 0.024, 0.0995);
      bodyTiltX = 0.34;
      bodyOffsetY = 0.036;
      bodyOffsetZ = 0.008;
      break;
    }

    case "DC": {
      // Compact rounded pearl-white Sega Dreamcast tilted on museum easel with coplanar circular lid & orange swirl!
      E(hw.acrylic, 0.13, 0.040, 0.056, 0.006, 0.002, 0, 0.020, -0.044);
      R(hw.whiteGloss, 0.198, 0.062, 0.192, 0.014, 0.005, 0, 0.031, 0);
      R(hw.greyLight, 0.184, 0.026, 0.014, 0.005, 0.002, 0, 0.016, 0.095);
      P(0.184, 0.178, 0, 0.0635, 0, -Math.PI / 2, 0, 0);
      L(0.012, 0.009, 0.006, 0.072, 0.064, 0.072);
      bodyTiltX = 0.36;
      bodyOffsetY = 0.036;
      bodyOffsetZ = 0.006;
      break;
    }

    case "MD": {
      // Iconic black Mega Drive Model 1 tilted cleanly + coplanar circular ring, 16-BIT stripe & tall black cart!
      E(hw.acrylic, 0.16, 0.040, 0.060, 0.006, 0.002, 0, 0.020, -0.048);
      R(hw.blackMatte, 0.278, 0.048, 0.204, 0.014, 0.005, 0, 0.024, 0);
      C(hw.charcoal, 0.068, 0.072, 0.008, 18, -0.016, 0.050, 0);
      P(0.264, 0.190, 0, 0.0545, 0, -Math.PI / 2, 0, 0);
      R(hw.blackGloss, 0.118, 0.078, 0.022, 0.010, 0.003, -0.016, 0.088, -0.030);
      L(0.011, 0.007, 0.006, -0.102, 0.049, 0.074);
      bodyTiltX = 0.34;
      bodyOffsetY = 0.034;
      bodyOffsetZ = 0.008;
      break;
    }

    default: {
      R(hw.charcoal, 0.20, 0.06, 0.16, 0.010, 0.004, 0, 0.03, 0);
      L(0.014, 0.008, 0.006, 0.06, 0.03, 0.082);
    }
  }

  const baseTris = baseCol.flushInto(group, ownedResources.geos);
  const bodyTris = bodyCol.flushInto(bodyGroup, ownedResources.geos);
  const ledTris = ledCol.flushInto(bodyGroup, ownedResources.geos);
  if (bodyTiltX) bodyGroup.rotation.x = bodyTiltX;
  bodyGroup.position.set(0, bodyOffsetY, bodyOffsetZ);
  group.add(bodyGroup);

  // Auto-ground every sculpted console cleanly onto Y = 0 so tilted silhouettes rest flush on walnut!
  group.updateMatrixWorld(true);
  const localBox = new T.Box3().setFromObject(group);
  if (Number.isFinite(localBox.min.y) && Math.abs(localBox.min.y) > 0.0005) {
    group.position.y -= localBox.min.y;
  }

  return {
    group,
    ledMat,
    triangleCount: baseTris + bodyTris + ledTris,
  };
}

/* ============================================================================
 * 9. MODERN WALL-MOUNTED OLED TV UI (ANALOGUE OS / APPLE TV STYLE, ZERO SERIF)
 * ============================================================================ */

const TIER_ROWS = [
  { key: "S+", label: "S+", barStart: "#d9a23b", barEnd: "#ffe08a", pillBg: "rgba(232, 186, 92, 0.20)", pillFg: "#ffe194" },
  { key: "S", label: "S", barStart: "#c88d36", barEnd: "#f2c86e", pillBg: "rgba(220, 166, 74, 0.18)", pillFg: "#f5d080" },
  { key: "A+", label: "A+", barStart: "#b67e3d", barEnd: "#e5b874", pillBg: "rgba(202, 148, 84, 0.16)", pillFg: "#ecc68b" },
  { key: "A", label: "A", barStart: "#8c7d4b", barEnd: "#c7b67a", pillBg: "rgba(176, 160, 102, 0.16)", pillFg: "#d6c893" },
  { key: "B", label: "B", barStart: "#497978", barEnd: "#76b2b0", pillBg: "rgba(96, 158, 156, 0.16)", pillFg: "#92ccc9" },
  { key: "C", label: "C", barStart: "#55647c", barEnd: "#8396b3", pillBg: "rgba(116, 134, 162, 0.16)", pillFg: "#a6b7d1" },
  { key: "D", label: "D", barStart: "#7d4c45", barEnd: "#b5746a", pillBg: "rgba(164, 96, 86, 0.16)", pillFg: "#d4988f" },
];

function scoreToExactTier(score, F) {
  if (score == null || !Number.isFinite(Number(score))) return null;
  if (F && typeof F.scoreToTier === "function") return F.scoreToTier(score);
  const v = Number(score);
  if (v >= 97) return "S+";
  if (v >= 93) return "S";
  if (v >= 90) return "S-";
  if (v >= 87) return "A+";
  if (v >= 83) return "A";
  if (v >= 80) return "A-";
  if (v >= 70) return "B";
  if (v >= 60) return "C";
  if (v >= 50) return "D";
  return "F";
}

function mapTierToRowKey(tier) {
  if (!tier) return null;
  const t = String(tier).toUpperCase();
  if (t === "S+") return "S+";
  if (t === "S" || t === "S-") return "S";
  if (t === "A+") return "A+";
  if (t === "A" || t === "A-") return "A";
  if (t === "B") return "B";
  if (t === "C") return "C";
  if (t === "D" || t === "F") return "D";
  return null;
}

function resolveFinalScore(game) {
  if (!game) return null;
  if (game.final_score != null && Number.isFinite(Number(game.final_score))) {
    return Number(game.final_score);
  }
  if (
    game.objective_score != null &&
    game.subjective_score != null &&
    Number.isFinite(Number(game.objective_score)) &&
    Number.isFinite(Number(game.subjective_score))
  ) {
    return Math.round(((Number(game.objective_score) + Number(game.subjective_score)) / 2) * 10) / 10;
  }
  return null;
}

function gameMatchesConsole(game, code) {
  if (!game || !code) return false;
  const target = String(code).toUpperCase();
  if (game.platform) return String(game.platform).toUpperCase() === target;
  if (Array.isArray(game.platforms) && game.platforms.length > 0) {
    return String(game.platforms[0]).toUpperCase() === target;
  }
  return false;
}

function proxiedCoverUrl(url) {
  if (!url) return null;
  const clean = String(url).trim();
  if (clean.startsWith("https://images.igdb.com/igdb/image/upload/")) {
    return `/api/cover-proxy?url=${encodeURIComponent(clean)}`;
  }
  return clean;
}

function truncateText(ctx, text, maxW) {
  const str = String(text || "");
  if (ctx.measureText(str).width <= maxW) return str;
  let out = str;
  while (out.length > 2 && ctx.measureText(`${out}…`).width > maxW) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function drawImageCoverRounded(ctx, img, x, y, w, h, r = 10) {
  const iw = img.naturalWidth || img.width || 100;
  const ih = img.naturalHeight || img.height || 100;
  const sc = Math.max(w / iw, h / ih);
  const dw = iw * sc;
  const dh = ih * sc;
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
}

function drawModernFallbackEmblem(ctx, spec, x, y, w, h) {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, Math.round(h * 0.20));
  ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
  ctx.fill();

  if (spec.code === "DC") {
    const cx = x + h * 0.48;
    const cy = y + h / 2;
    ctx.strokeStyle = "#f26b1d";
    ctx.lineWidth = Math.max(4, h * 0.055);
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 3.4; a += 0.24) {
      const r = h * 0.04 + a * (h * 0.030);
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = "#f6f8fb";
    ctx.font = `700 ${Math.round(h * 0.34)}px ${FONT_DISPLAY}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("Dreamcast", x + h * 0.92, cy + 2);
  } else if (spec.code === "MD") {
    ctx.fillStyle = "#f6f8fb";
    ctx.font = `700 ${Math.round(h * 0.33)}px ${FONT_DISPLAY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Mega Drive", x + w / 2, y + h * 0.39);
    ctx.fillStyle = "#eb4d4d";
    ctx.font = `700 ${Math.round(h * 0.22)}px ${FONT_BODY}`;
    ctx.fillText("16-bit", x + w / 2, y + h * 0.72);
  } else {
    ctx.fillStyle = "#f6f8fb";
    ctx.font = `700 ${Math.round(h * 0.44)}px ${FONT_DISPLAY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(spec.code, x + w / 2, y + h / 2 + 2);
  }
  ctx.restore();
}

function createOledTvController(T, F, assetLoader, ownedResources) {
  // High-DPI 2048x1152 anti-glare OLED canvas (LinearFilter eliminates mipmap text blur at 3.9m!)
  const W = 2048;
  const H = 1152;
  let canvas = null;
  let tex = null;

  if (typeof document !== "undefined") {
    canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    tex = new T.CanvasTexture(canvas);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    tex.minFilter = T.LinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.generateMipmaps = false;
    tex.anisotropy = 8;
    ownedResources.texs.push(tex);
  }

  // Self-lit anti-glare OLED MeshBasicMaterial: ZERO specular light blobs ever!
  const mat = new T.MeshBasicMaterial({
    map: tex,
    color: 0xffffff,
  });
  ownedResources.mats.push(mat);

  let disposed = false;
  let currentState = {
    profile: null,
    stats: null,
    games: [],
    ownedSet: new Set(),
    selectedCode: null,
    editMode: false,
  };

  function drawModernBackdrop(ctx, accentHex) {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#12161e");
    bg.addColorStop(0.55, "#0d1017");
    bg.addColorStop(1, "#090b10");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const warm = ctx.createRadialGradient(400, 70, 20, 400, 70, 900);
    warm.addColorStop(0, "rgba(232, 190, 114, 0.085)");
    warm.addColorStop(1, "rgba(232, 190, 114, 0)");
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, W, H);

    if (accentHex) {
      const tint = ctx.createRadialGradient(W - 340, 120, 20, W - 340, 120, 820);
      tint.addColorStop(0, "rgba(255, 255, 255, 0.055)");
      tint.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawQuietFooter(ctx, text, accent = false) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = accent ? "#f5cf7a" : "#adb6c7";
    ctx.font = `500 30px ${FONT_BODY}`;
    ctx.fillText(text, W / 2, H - 44);
  }

  function paintGlobalMode(ctx) {
    const { profile, stats, games, ownedSet, editMode } = currentState;
    drawModernBackdrop(ctx, null);

    // Clean Top Bar (+40% crisp scale for effortless reading at 3.9m)
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#f7f8fa";
    ctx.font = `700 76px ${FONT_DISPLAY}`;
    ctx.fillText("Dominaria", 72, 112);

    // Clean pill badge beside title
    drawRoundedRect(ctx, 476, 56, 224, 58, 29);
    ctx.fillStyle = "rgba(232, 190, 114, 0.16)";
    ctx.fill();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f3ce80";
    ctx.font = `600 30px ${FONT_BODY}`;
    ctx.fillText("Diario 50/50", 588, 86);

    // Right status: member name + console count
    const userLabel = profile ? profile.display_name || profile.username || "Socio" : "Modo invitado";
    const ownedText = `${ownedSet.size} de 26 consolas`;

    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#f7f8fa";
    ctx.font = `700 42px ${FONT_DISPLAY}`;
    ctx.fillText(userLabel, W - 72, 86);

    ctx.fillStyle = "#aab4c5";
    ctx.font = `500 28px ${FONT_BODY}`;
    ctx.fillText(ownedText, W - 72, 126);

    // Compute resilient metrics
    const gameList = Array.isArray(games) ? games : [];
    const ratedGames = gameList
      .map((g) => ({ ...g, _final: resolveFinalScore(g) }))
      .filter((g) => g._final != null);

    const totalGames = stats && stats.total_games != null ? stats.total_games : gameList.length;
    const completedGames =
      stats && stats.completed_games != null
        ? stats.completed_games
        : stats && stats.status_counts
          ? (stats.status_counts.Completado || 0) + (stats.status_counts["100%"] || 0)
          : gameList.filter((g) => g.status === "Completado" || g.status === "100%").length;
    const totalHours =
      stats && stats.total_hours != null
        ? stats.total_hours
        : gameList.reduce((acc, g) => acc + (Number(g.hours_played) || 0), 0);

    const avgFinal =
      stats && stats.avg_final != null
        ? Number(stats.avg_final)
        : ratedGames.length
          ? ratedGames.reduce((a, g) => a + g._final, 0) / ratedGames.length
          : null;
    const avgObj =
      stats && stats.avg_objective != null
        ? Number(stats.avg_objective)
        : ratedGames.filter((g) => g.objective_score != null).length
          ? ratedGames.reduce((a, g) => a + (Number(g.objective_score) || 0), 0) /
            ratedGames.filter((g) => g.objective_score != null).length
          : null;
    const avgSub =
      stats && stats.avg_subjective != null
        ? Number(stats.avg_subjective)
        : ratedGames.filter((g) => g.subjective_score != null).length
          ? ratedGames.reduce((a, g) => a + (Number(g.subjective_score) || 0), 0) /
            ratedGames.filter((g) => g.subjective_score != null).length
          : null;

    // Guest Welcome Surface when no profile & no games
    if (!profile && gameList.length === 0) {
      drawRoundedRect(ctx, 136, 212, W - 272, 740, 34);
      ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
      ctx.fill();

      ctx.textAlign = "center";
      ctx.fillStyle = "#f2cd7e";
      ctx.font = `600 34px ${FONT_BODY}`;
      ctx.fillText("Salón del Coleccionista · 26 sistemas", W / 2, 344);

      ctx.fillStyle = "#f7f8fa";
      ctx.font = `700 84px ${FONT_DISPLAY}`;
      ctx.fillText("Tu colección y Tier List en vivo", W / 2, 468);

      ctx.fillStyle = "#b5bece";
      ctx.font = `400 38px ${FONT_BODY}`;
      ctx.fillText("Elige una tarjeta de socio en el Mostrador para iluminar tus consolas,", W / 2, 580);
      ctx.fillText("ver tu media 50/50 y abrir el Top 5 de cada sistema.", W / 2, 638);

      drawRoundedRect(ctx, W / 2 - 480, 736, 960, 94, 47);
      ctx.fillStyle = "rgba(232, 190, 114, 0.16)";
      ctx.fill();
      ctx.fillStyle = "#f6d486";
      ctx.font = `600 32px ${FONT_BODY}`;
      ctx.textBaseline = "middle";
      ctx.fillText("Haz clic en cualquier espacio vacío para colocar una consola", W / 2, 783);
      ctx.textBaseline = "alphabetic";

      drawQuietFooter(
        ctx,
        editMode
          ? "Modo organizar activo — haz clic en cualquier espacio para poner o quitar consolas"
          : "Haz clic en una consola de la estantería para ver sus mejores juegos",
        editMode
      );
      return;
    }

    // LEFT PANEL: Clean Soft Translucent Hero Score Surface
    const lx = 72;
    const ly = 166;
    const lw = 640;
    const lh = 890;
    drawRoundedRect(ctx, lx, ly, lw, lh, 28);
    ctx.fillStyle = "rgba(255, 255, 255, 0.048)";
    ctx.fill();

    ctx.textAlign = "left";
    ctx.fillStyle = "#aab4c5";
    ctx.font = `600 32px ${FONT_BODY}`;
    ctx.fillText("Media global 50/50", lx + 44, ly + 72);

    const overallTier = scoreToExactTier(avgFinal, F);
    ctx.fillStyle = "#f8f9fb";
    ctx.font = `700 148px ${FONT_DISPLAY}`;
    ctx.fillText(avgFinal != null ? avgFinal.toFixed(1) : "—", lx + 40, ly + 224);

    if (overallTier) {
      drawRoundedRect(ctx, lx + lw - 170, ly + 114, 126, 84, 20);
      ctx.fillStyle = "rgba(232, 190, 114, 0.20)";
      ctx.fill();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffe296";
      ctx.font = `700 46px ${FONT_DISPLAY}`;
      ctx.fillText(overallTier, lx + lw - 107, ly + 158);
      ctx.textBaseline = "alphabetic";
    }

    // Dual 50/50 Progress Bars
    const drawGauge = (label, val, y, c0, c1) => {
      ctx.textAlign = "left";
      ctx.fillStyle = "#cfd5e1";
      ctx.font = `500 28px ${FONT_BODY}`;
      ctx.fillText(label, lx + 44, y);

      ctx.textAlign = "right";
      ctx.fillStyle = "#f7f8fa";
      ctx.font = `700 32px ${FONT_DISPLAY}`;
      ctx.fillText(val != null ? val.toFixed(1) : "—", lx + lw - 44, y);

      const bx = lx + 44;
      const bw = lw - 88;
      const by = y + 20;
      drawRoundedRect(ctx, bx, by, bw, 18, 9);
      ctx.fillStyle = "rgba(255, 255, 255, 0.09)";
      ctx.fill();
      if (val != null && val > 0) {
        const fw = Math.max(18, (Math.min(100, val) / 100) * bw);
        drawRoundedRect(ctx, bx, by, fw, 18, 9);
        const gr = ctx.createLinearGradient(bx, 0, bx + fw, 0);
        gr.addColorStop(0, c0);
        gr.addColorStop(1, c1);
        ctx.fillStyle = gr;
        ctx.fill();
      }
    };

    drawGauge("Objetivo (50%)", avgObj, ly + 314, "#c28c34", "#f5cf7a");
    drawGauge("Subjetivo (50%)", avgSub, ly + 412, "#c46d46", "#f2a878");

    // Clean Open 3-Metric Row
    const metrics = [
      { label: "Juegos", val: String(totalGames) },
      { label: "Completados", val: String(completedGames) },
      { label: "Horas", val: totalHours > 0 ? `${Math.round(totalHours)}h` : "—" },
    ];
    const colW = (lw - 88) / 3;
    metrics.forEach((m, i) => {
      const cx = lx + 44 + colW * i + colW / 2;
      ctx.textAlign = "center";
      ctx.fillStyle = "#f7f8fa";
      ctx.font = `700 56px ${FONT_DISPLAY}`;
      ctx.fillText(m.val, cx, ly + 566);
      ctx.fillStyle = "#9da7b8";
      ctx.font = `500 24px ${FONT_BODY}`;
      ctx.fillText(m.label, cx, ly + 606);
    });

    // Subtle hairline separator
    ctx.fillStyle = "rgba(255, 255, 255, 0.09)";
    ctx.fillRect(lx + 44, ly + 642, lw - 88, 2);

    // Top Consoles Summary
    ctx.textAlign = "left";
    ctx.fillStyle = "#9da7b8";
    ctx.font = `600 26px ${FONT_BODY}`;
    ctx.fillText("Consolas más jugadas", lx + 44, ly + 690);

    const topCons = (stats && Array.isArray(stats.consoles) ? stats.consoles : []).slice(0, 3);
    if (topCons.length) {
      topCons.forEach((c, idx) => {
        const cy = ly + 746 + idx * 50;
        const cSpec = CONSOLE_BY_CODE[String(c.platform || "").toUpperCase()];
        ctx.beginPath();
        ctx.arc(lx + 54, cy - 8, 8, 0, Math.PI * 2);
        ctx.fillStyle = (cSpec && cSpec.ledHex) || "#e5be74";
        ctx.fill();

        ctx.textAlign = "left";
        ctx.fillStyle = "#eef1f6";
        ctx.font = `500 28px ${FONT_BODY}`;
        ctx.fillText(truncateText(ctx, c.platform_name || c.platform, 310), lx + 78, cy);

        ctx.textAlign = "right";
        ctx.fillStyle = "#f0c978";
        ctx.font = `700 28px ${FONT_DISPLAY}`;
        const avgS = c.avg_final != null ? Number(c.avg_final).toFixed(1) : "—";
        ctx.fillText(`${c.total_games} · ${avgS}`, lx + lw - 44, cy);
      });
    } else {
      ctx.fillStyle = "#7d8697";
      ctx.font = `400 26px ${FONT_BODY}`;
      ctx.fillText("Aún sin juegos valorados", lx + 44, ly + 754);
    }

    // RIGHT PANEL: Modern Vibrant Horizontal Tier List (S+ to D)
    const rx = 744;
    const rw = W - rx - 72;
    drawRoundedRect(ctx, rx, ly, rw, lh, 28);
    ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
    ctx.fill();

    ctx.textAlign = "left";
    ctx.fillStyle = "#f7f8fa";
    ctx.font = `700 42px ${FONT_DISPLAY}`;
    ctx.fillText("Tier List", rx + 44, ly + 74);

    ctx.textAlign = "right";
    ctx.fillStyle = "#aab4c5";
    ctx.font = `500 28px ${FONT_BODY}`;
    ctx.fillText(`${ratedGames.length} valorados`, rx + rw - 44, ly + 74);

    const rowCounts = Object.fromEntries(TIER_ROWS.map((r) => [r.key, 0]));
    const rowGames = Object.fromEntries(TIER_ROWS.map((r) => [r.key, []]));

    const sortedRated = [...ratedGames].sort((a, b) => (b._final || 0) - (a._final || 0));
    sortedRated.forEach((g) => {
      const exactTier = g.tier || scoreToExactTier(g._final, F);
      const rk = mapTierToRowKey(exactTier);
      if (rk) rowGames[rk].push(g);
    });

    const rawDist = (stats && (stats.tier_distribution || stats.tier_counts)) || null;
    if (rawDist) {
      Object.entries(rawDist).forEach(([k, v]) => {
        const rk = mapTierToRowKey(k);
        if (rk) rowCounts[rk] += Number(v) || 0;
      });
    }
    TIER_ROWS.forEach((r) => {
      if (rowGames[r.key].length > rowCounts[r.key]) rowCounts[r.key] = rowGames[r.key].length;
    });

    const maxCount = Math.max(1, ...TIER_ROWS.map((r) => rowCounts[r.key]));

    TIER_ROWS.forEach((row, idx) => {
      const count = rowCounts[row.key];
      const topTitles = rowGames[row.key]
        .slice(0, 2)
        .map((g) => g.name || `#${g.game_id}`)
        .join(" · ");

      const rowY = ly + 114 + idx * 107;
      const rowH = 90;

      drawRoundedRect(ctx, rx + 34, rowY, rw - 68, rowH, 18);
      ctx.fillStyle = count > 0 ? "rgba(255, 255, 255, 0.05)" : "rgba(255, 255, 255, 0.018)";
      ctx.fill();

      // Bold Tier Badge Pill
      drawRoundedRect(ctx, rx + 50, rowY + 14, 96, 62, 16);
      ctx.fillStyle = count > 0 ? row.pillBg : "rgba(255, 255, 255, 0.045)";
      ctx.fill();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = count > 0 ? row.pillFg : "#68707f";
      ctx.font = `700 36px ${FONT_DISPLAY}`;
      ctx.fillText(row.label, rx + 98, rowY + 46);

      // Vibrant proportional bar
      const barX = rx + 170;
      const barMaxW = 310;
      const barY = rowY + 32;
      drawRoundedRect(ctx, barX, barY, barMaxW, 26, 13);
      ctx.fillStyle = "rgba(255, 255, 255, 0.075)";
      ctx.fill();

      if (count > 0) {
        const bw = Math.max(26, (count / maxCount) * barMaxW);
        drawRoundedRect(ctx, barX, barY, bw, 26, 13);
        const gr = ctx.createLinearGradient(barX, 0, barX + bw, 0);
        gr.addColorStop(0, row.barStart);
        gr.addColorStop(1, row.barEnd);
        ctx.fillStyle = gr;
        ctx.fill();
      }

      // Count
      ctx.textAlign = "right";
      ctx.fillStyle = count > 0 ? "#f7f8fa" : "#626a78";
      ctx.font = `700 36px ${FONT_DISPLAY}`;
      ctx.fillText(String(count), barX + barMaxW + 64, rowY + 46);

      // Readable Top Game Titles
      ctx.textAlign = "left";
      const titleX = barX + barMaxW + 94;
      const titleMaxW = rx + rw - 54 - titleX;
      if (topTitles) {
        ctx.fillStyle = "#eef1f6";
        ctx.font = `500 29px ${FONT_BODY}`;
        ctx.fillText(truncateText(ctx, topTitles, titleMaxW), titleX, rowY + 46);
      } else {
        ctx.fillStyle = "#596170";
        ctx.font = `400 26px ${FONT_BODY}`;
        ctx.fillText("Sin juegos todavía", titleX, rowY + 46);
      }
      ctx.textBaseline = "alphabetic";
    });

    drawQuietFooter(
      ctx,
      editMode
        ? "Modo organizar activo — haz clic en cualquier espacio para poner o quitar consolas"
        : "Haz clic en cualquier consola de la estantería para ver sus mejores juegos",
      editMode
    );
  }

  function paintConsoleMode(ctx, code) {
    const spec = CONSOLE_BY_CODE[code];
    if (!spec) {
      paintGlobalMode(ctx);
      return;
    }

    const { games } = currentState;
    drawModernBackdrop(ctx, spec.accentHex);

    const consoleGames = (Array.isArray(games) ? games : []).filter((g) => gameMatchesConsole(g, code));
    const ratedConsoleGames = consoleGames
      .map((g) => ({ ...g, _final: resolveFinalScore(g) }))
      .filter((g) => g._final != null)
      .sort((a, b) => {
        if (b._final !== a._final) return b._final - a._final;
        return (Number(b.subjective_score) || 0) - (Number(a.subjective_score) || 0);
      });

    const top5 = ratedConsoleGames.slice(0, 5);
    const consoleAvg = ratedConsoleGames.length
      ? ratedConsoleGames.reduce((a, g) => a + g._final, 0) / ratedConsoleGames.length
      : null;
    const consoleObj = ratedConsoleGames.length
      ? ratedConsoleGames.reduce((a, g) => a + (Number(g.objective_score) || 0), 0) / ratedConsoleGames.length
      : null;
    const consoleSub = ratedConsoleGames.length
      ? ratedConsoleGames.reduce((a, g) => a + (Number(g.subjective_score) || 0), 0) / ratedConsoleGames.length
      : null;

    // Crisp Header Bar with Official Console SVG Mark (+40% larger text!)
    const logoX = 72;
    const logoY = 48;
    const logoW = 280;
    const logoH = 114;
    const svgImg = spec.logoPath ? assetLoader.request(spec.logoPath) : null;

    if (svgImg) {
      if (spec.logoPillBg) {
        drawRoundedRect(ctx, logoX, logoY, logoW, logoH, 22);
        ctx.fillStyle = "#eef1f6";
        ctx.fill();
        drawImageContain(ctx, svgImg, logoX + 20, logoY + 14, logoW - 40, logoH - 28);
      } else {
        drawImageContain(ctx, svgImg, logoX, logoY + 6, logoW, logoH - 12);
      }
    } else {
      drawModernFallbackEmblem(ctx, spec, logoX, logoY, logoW, logoH);
    }

    // Console Name + Crisp Subtitle
    const hx = logoX + logoW + 44;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#f7f9fc";
    ctx.font = `700 76px ${FONT_DISPLAY}`;
    ctx.fillText(truncateText(ctx, spec.name, W - hx - 490), hx, 110);

    ctx.fillStyle = "#b0b9c9";
    ctx.font = `500 30px ${FONT_BODY}`;
    const ratedWord = ratedConsoleGames.length === 1 ? "juego valorado" : "juegos valorados";
    ctx.fillText(`${spec.maker} · ${spec.year} (${spec.era}) · ${ratedConsoleGames.length} ${ratedWord}`, hx, 158);

    // Top-Right Clean Channel Score Card
    const pillW = 412;
    const pillX = W - 72 - pillW;
    drawRoundedRect(ctx, pillX, 46, pillW, 128, 24);
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(pillX + 36, 82, 9, 0, Math.PI * 2);
    ctx.fillStyle = spec.ledHex || "#e6be73";
    ctx.fill();

    ctx.textAlign = "left";
    ctx.fillStyle = "#b7c0d0";
    ctx.font = `600 24px ${FONT_BODY}`;
    ctx.fillText(`Canal ${spec.code}`, pillX + 58, 90);

    ctx.fillStyle = "#f6d88c";
    ctx.font = `700 58px ${FONT_DISPLAY}`;
    ctx.fillText(consoleAvg != null ? consoleAvg.toFixed(1) : "—", pillX + 30, 156);

    ctx.textAlign = "right";
    ctx.fillStyle = "#b0b9c9";
    ctx.font = `600 24px ${FONT_MONO}`;
    if (consoleObj != null && consoleSub != null) {
      ctx.fillText(`Obj ${consoleObj.toFixed(0)} · Sub ${consoleSub.toFixed(0)}`, pillX + pillW - 28, 150);
    } else {
      ctx.fillText("Media 50/50", pillX + pillW - 28, 150);
    }

    // Warm Empty State when user has 0 rated games on this console
    if (top5.length === 0) {
      drawRoundedRect(ctx, 136, 252, W - 272, 680, 32);
      ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
      ctx.fill();

      ctx.textAlign = "center";
      ctx.fillStyle = "#f2cd7e";
      ctx.font = `600 32px ${FONT_BODY}`;
      ctx.fillText(`Diario 50/50 · ${spec.name}`, W / 2, 386);

      ctx.fillStyle = "#f7f8fa";
      ctx.font = `700 68px ${FONT_DISPLAY}`;
      ctx.fillText(`Aún no has valorado juegos de ${spec.name}`, W / 2, 496);

      ctx.fillStyle = "#b5bece";
      ctx.font = `400 36px ${FONT_BODY}`;
      ctx.fillText("Explora sus recomendaciones o busca tus favoritos con Buscar (Ctrl+K).", W / 2, 594);

      if (consoleGames.length > 0) {
        drawRoundedRect(ctx, W / 2 - 420, 682, 840, 86, 43);
        ctx.fillStyle = "rgba(232, 190, 114, 0.16)";
        ctx.fill();
        ctx.fillStyle = "#f6d486";
        ctx.font = `600 30px ${FONT_BODY}`;
        ctx.textBaseline = "middle";
        const wText = consoleGames.length === 1 ? "juego pendiente sin puntuar" : "juegos pendientes sin puntuar";
        ctx.fillText(`Tienes ${consoleGames.length} ${wText} en ${spec.name}`, W / 2, 726);
        ctx.textBaseline = "alphabetic";
      }

      drawQuietFooter(ctx, "Haz clic en la pantalla para volver a tu Tier List global");
      return;
    }

    // Section Label
    ctx.textAlign = "left";
    ctx.fillStyle = "#bcc5d4";
    ctx.font = `600 32px ${FONT_BODY}`;
    ctx.fillText(`Tus mejores ${top5.length} juegos en ${spec.name}`, 76, 232);

    // LARGE CRISP GALLERY COVER-ART CARDS (Up to 5 side-by-side, legible from 3.9m!)
    const cardW = 356;
    const cardH = 796;
    const gap = 31;
    const totalCardsW = top5.length * cardW + (top5.length - 1) * gap;
    const startX = top5.length === 5 ? 72 : Math.max(72, Math.round((W - totalCardsW) / 2));
    const cardY = 264;

    top5.forEach((g, idx) => {
      const cx = startX + idx * (cardW + gap);

      drawRoundedRect(ctx, cx, cardY, cardW, cardH, 24);
      ctx.fillStyle = idx === 0 ? "rgba(232, 190, 114, 0.10)" : "rgba(255, 255, 255, 0.048)";
      ctx.fill();

      // Large Portrait Cover Art (332 x 448)
      const covX = cx + 12;
      const covY = cardY + 12;
      const covW = cardW - 24;
      const covH = 448;
      const cUrl = proxiedCoverUrl(g.cover_url);
      const covImg = cUrl ? assetLoader.request(cUrl) : null;

      if (covImg) {
        drawImageCoverRounded(ctx, covImg, covX, covY, covW, covH, 18);
      } else {
        drawRoundedRect(ctx, covX, covY, covW, covH, 18);
        const cg = ctx.createLinearGradient(covX, covY, covX + covW, covY + covH);
        cg.addColorStop(0, "#242a38");
        cg.addColorStop(1, "#141822");
        ctx.fillStyle = cg;
        ctx.fill();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#8a94a6";
        ctx.font = `700 42px ${FONT_DISPLAY}`;
        ctx.fillText(spec.code, covX + covW / 2, covY + covH / 2);
        ctx.textBaseline = "alphabetic";
      }

      // Rank pill overlay top-left on cover
      drawRoundedRect(ctx, covX + 14, covY + 14, 74, 52, 14);
      ctx.fillStyle = "rgba(10, 12, 17, 0.84)";
      ctx.fill();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = idx === 0 ? "#ffe296" : "#eef1f6";
      ctx.font = `700 28px ${FONT_DISPLAY}`;
      ctx.fillText(`#${idx + 1}`, covX + 51, covY + 41);

      // Tier pill overlay top-right on cover
      const tier = g.tier || scoreToExactTier(g._final, F) || "—";
      drawRoundedRect(ctx, covX + covW - 96, covY + 14, 82, 52, 14);
      ctx.fillStyle = idx === 0 ? "rgba(232, 190, 114, 0.94)" : "rgba(16, 20, 28, 0.88)";
      ctx.fill();
      ctx.fillStyle = idx === 0 ? "#12151c" : "#f5cf7a";
      ctx.font = `700 28px ${FONT_DISPLAY}`;
      ctx.fillText(tier, covX + covW - 55, covY + 41);
      ctx.textBaseline = "alphabetic";

      // Title (up to 2 crisp large lines!)
      const infoX = cx + 22;
      const infoW = cardW - 44;
      ctx.textAlign = "left";
      ctx.fillStyle = "#f7f9fc";
      ctx.font = `700 34px ${FONT_DISPLAY}`;
      const rawTitle = String(g.name || `Juego #${g.game_id}`);
      const words = rawTitle.split(/\s+/);
      let line1 = "";
      let line2 = "";
      for (const word of words) {
        const test = line1 ? `${line1} ${word}` : word;
        if (!line2 && ctx.measureText(test).width <= infoW) {
          line1 = test;
        } else {
          line2 = line2 ? `${line2} ${word}` : word;
        }
      }
      ctx.fillText(truncateText(ctx, line1 || rawTitle, infoW), infoX, cardY + 516);
      if (line2) {
        ctx.fillText(truncateText(ctx, line2, infoW), infoX, cardY + 558);
      }

      // Year & hours metadata
      const subParts = [];
      if (g.release_year) subParts.push(String(g.release_year));
      if (g.hours_played != null && Number(g.hours_played) > 0) subParts.push(`${Math.round(Number(g.hours_played))}h`);
      ctx.fillStyle = "#a2acc0";
      ctx.font = `500 24px ${FONT_BODY}`;
      ctx.fillText(subParts.join(" · ") || g.status || spec.name, infoX, cardY + 614);

      // Bottom Score Footer on card: Large Final 50/50 + Obj/Sub split
      ctx.fillStyle = "#f6d482";
      ctx.font = `700 60px ${FONT_DISPLAY}`;
      ctx.fillText(g._final.toFixed(1), infoX, cardY + 752);

      const oTxt = g.objective_score != null ? Number(g.objective_score).toFixed(0) : "—";
      const sTxt = g.subjective_score != null ? Number(g.subjective_score).toFixed(0) : "—";
      ctx.textAlign = "right";
      ctx.fillStyle = "#b0bacb";
      ctx.font = `600 24px ${FONT_MONO}`;
      ctx.fillText(`O ${oTxt} / S ${sTxt}`, cx + cardW - 22, cardY + 746);
    });

    drawQuietFooter(ctx, "Haz clic en la pantalla para volver a la Tier List global · o elige otra consola");
  }

  function paint() {
    if (!canvas || !tex || disposed) return;
    const ctx = canvas.getContext("2d");
    if (currentState.selectedCode) {
      paintConsoleMode(ctx, currentState.selectedCode);
    } else {
      paintGlobalMode(ctx);
    }
    tex.needsUpdate = true;
  }

  paint();

  return {
    mat,
    setState(patch) {
      currentState = { ...currentState, ...patch };
      paint();
    },
    repaint: paint,
    dispose() {
      disposed = true;
    },
  };
}

/* ============================================================================
 * 10. SLOT POSITION COMPUTATION (26 OPEN FLOATING-SHELF & CREDENZA PERCHES)
 * ============================================================================ */

function computeConsoleSlots() {
  const slots = [];

  for (let i = 0; i < ALL_26_CONSOLES.length; i++) {
    const spec = ALL_26_CONSOLES[i];
    let cx = 0;
    let slotW = 0.58;
    let shelfTopY = CREDENZA_TOP_Y;
    let headroom = 0.54;
    let shelfFrontZ = BACK_Z + SIDE_SHELF_D;
    let consoleZ = BACK_Z + 0.175;

    if (spec.section === "playstation") {
      const span = LEFT_X1 - LEFT_X0;
      slotW = span / 2;
      cx = LEFT_X0 + slotW * (spec.col + 0.5);
      shelfTopY = SHELF_LEVEL_Y[spec.row];
      headroom = spec.row === 0 ? 0.50 : 0.54;
      const isCredenza = spec.row === 3;
      shelfFrontZ = BACK_Z + (isCredenza ? CREDENZA_D : SIDE_SHELF_D);
      consoleZ = BACK_Z + (isCredenza ? 0.215 : 0.172);
    } else if (spec.section === "nintendo_handheld") {
      const span = TOP_LEDGE_X1 - TOP_LEDGE_X0;
      slotW = span / 4;
      cx = TOP_LEDGE_X0 + slotW * (spec.col + 0.5);
      shelfTopY = SHELF_LEVEL_Y[0];
      headroom = 0.50;
      shelfFrontZ = BACK_Z + TOP_LEDGE_D;
      consoleZ = BACK_Z + 0.148;
    } else if (spec.section === "nintendo_home") {
      const span = NINTENDO_X1 - NINTENDO_X0;
      slotW = span / 7;
      cx = NINTENDO_X0 + slotW * (spec.col + 0.5);
      shelfTopY = CREDENZA_TOP_Y;
      headroom = 0.52;
      shelfFrontZ = BACK_Z + CREDENZA_D;
      consoleZ = BACK_Z + 0.215;
    } else if (spec.section === "xbox_pc_sega") {
      const span = RIGHT_X1 - RIGHT_X0;
      slotW = span / 2;
      cx = spec.centered ? (RIGHT_X0 + RIGHT_X1) / 2 : RIGHT_X0 + slotW * (spec.col + 0.5);
      shelfTopY = SHELF_LEVEL_Y[spec.row];
      headroom = spec.row === 0 ? 0.50 : 0.54;
      const isCredenza = spec.row === 3;
      shelfFrontZ = BACK_Z + (isCredenza ? CREDENZA_D : SIDE_SHELF_D);
      consoleZ = BACK_Z + (isCredenza ? 0.215 : 0.172);
    }

    slots.push({
      index: i,
      spec,
      cx,
      w: slotW,
      h: headroom,
      shelfTopY,
      shelfFrontZ,
      consoleZ,
    });
  }

  return slots;
}

/* ============================================================================
 * 11. MAIN EXPORT: createConsoleWall({ THREE, mats, F })
 * ============================================================================ */

export function createConsoleWall({ THREE, mats, F } = {}) {
  const T = THREE || THREE_DEFAULT;
  const group = new T.Group();
  group.name = "ConsoleMediaWall26";

  const ownedResources = { geos: [], mats: [], texs: [] };
  const palette = resolveMaterials(T, mats, ownedResources);

  let repaintPending = false;
  let detailAtlas = null;
  let tvCtrl = null;

  const scheduleAllRepaint = () => {
    if (repaintPending) return;
    repaintPending = true;
    const run = () => {
      repaintPending = false;
      if (detailAtlas) detailAtlas.repaint();
      if (tvCtrl) tvCtrl.repaint();
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
    else setTimeout(run, 16);
  };

  const assetLoader = createSharedAssetLoader(scheduleAllRepaint);
  detailAtlas = createHardwareDetailAtlas(T, assetLoader, ownedResources);
  const labelAtlas = createInlayLabelAtlas(T, ownedResources);
  tvCtrl = createOledTvController(T, F, assetLoader, ownedResources);

  /* -------------------------------------------------------------------------
   * A. MERGED ARCHITECTURAL FLOATING-SHELF WALNUT MEDIA WALL (ZERO LOCKER GRID!)
   * ------------------------------------------------------------------------- */
  const cab = makeGeoCollector(T);

  // 1. Calm architectural full-width dark-walnut backing wall
  cab.addBox(palette.walnutDark, WALL_W, WALL_H - 0.04, BACK_Z, 0, (WALL_H - 0.04) / 2, BACK_Z / 2);

  // 2. Vertical fluted dark-walnut acoustic feature panel behind the OLED TV & upper zone
  cab.addBox(palette.walnutFluted, 2.34, 2.26, 0.020, 0, CREDENZA_TOP_Y + 1.13, BACK_Z + 0.010);

  // 3. Recessed shadow toe-kick plinth resting squarely on Y = 0
  cab.addBox(palette.walnutDark, WALL_W - 0.14, 0.080, 0.32, 0, 0.040, 0.184);

  // 4. Continuous full-width floating low architectural walnut credenza (Y = 0.08..0.56)
  const credBodyH = CREDENZA_TOP_Y - 0.080 - SHELF_T;
  const credBodyCY = 0.080 + credBodyH / 2;
  const credBodyD = CREDENZA_D - 0.016;
  cab.addBox(palette.walnut, WALL_W - 0.04, credBodyH, credBodyD, 0, credBodyCY, BACK_Z + credBodyD / 2);

  // Minimalist flush architectural credenza drawer fronts (vertical shadow reveals, NO clunky handles)
  const panelCount = 6;
  const pGap = 0.014;
  const pW = (WALL_W - 0.12 - (panelCount - 1) * pGap) / panelCount;
  for (let p = 0; p < panelCount; p++) {
    const px = -(WALL_W - 0.12) / 2 + pW / 2 + p * (pW + pGap);
    cab.addBox(palette.walnutDark, pW, credBodyH - 0.024, 0.014, px, credBodyCY, BACK_Z + credBodyD + 0.005);
  }

  // Continuous sleek beveled credenza top deck slab (Y = 0.532..0.560, front Z = 0.434 <= 0.44m)
  cab.addBox(palette.walnut, WALL_W, SHELF_T, CREDENZA_D, 0, CREDENZA_TOP_Y - SHELF_T / 2, BACK_Z + CREDENZA_D / 2);
  // Razor-thin brushed dark-brass front edge inlay along credenza top
  cab.addBox(palette.brassAged, WALL_W - 0.02, 0.004, 0.004, 0, CREDENZA_TOP_Y - 0.005, BACK_Z + CREDENZA_D + 0.001);

  // Subtle low architectural dark-brass divider pins separating the 7 Nintendo Home consoles on credenza
  const nSpan = NINTENDO_X1 - NINTENDO_X0;
  const nStep = nSpan / 7;
  for (let d = 0; d <= 7; d++) {
    const dx = NINTENDO_X0 + d * nStep;
    const isOuter = d === 0 || d === 7;
    cab.addBox(
      palette.brassAged,
      isOuter ? 0.005 : 0.003,
      isOuter ? 0.012 : 0.007,
      0.28,
      dx,
      CREDENZA_TOP_Y + (isOuter ? 0.006 : 0.0035),
      BACK_Z + 0.215
    );
  }

  // 5. Left & Right Cantilevered Floating Walnut Shelves (3 open floating shelves per side — ZERO vertical box walls!)
  const sideW = LEFT_X1 - LEFT_X0; // 1.26m
  const leftCX = (LEFT_X0 + LEFT_X1) / 2;
  const rightCX = (RIGHT_X0 + RIGHT_X1) / 2;
  for (let r = 0; r < 3; r++) {
    const sy = SHELF_LEVEL_Y[r];
    // Left floating slab + brass lip + bright warm indirect under-shelf LED cove strip
    cab.addBox(palette.walnut, sideW, SHELF_T, SIDE_SHELF_D, leftCX, sy - SHELF_T / 2, BACK_Z + SIDE_SHELF_D / 2);
    cab.addBox(palette.brassAged, sideW - 0.01, 0.004, 0.004, leftCX, sy - 0.005, BACK_Z + SIDE_SHELF_D + 0.001);
    cab.addBox(palette.shelfCoveGlow, sideW - 0.12, 0.005, 0.012, leftCX, sy - SHELF_T - 0.0025, BACK_Z + 0.062);

    // Right floating slab + brass lip + bright warm indirect under-shelf LED cove strip
    cab.addBox(palette.walnut, sideW, SHELF_T, SIDE_SHELF_D, rightCX, sy - SHELF_T / 2, BACK_Z + SIDE_SHELF_D / 2);
    cab.addBox(palette.brassAged, sideW - 0.01, 0.004, 0.004, rightCX, sy - 0.005, BACK_Z + SIDE_SHELF_D + 0.001);
    cab.addBox(palette.shelfCoveGlow, sideW - 0.12, 0.005, 0.012, rightCX, sy - SHELF_T - 0.0025, BACK_Z + 0.062);
  }

  // 6. Top Floating Handheld Gallery Ledge above TV (continuous open cantilevered shelf for 3DS, DS, GBA, GB)
  const topLedgeW = TOP_LEDGE_X1 - TOP_LEDGE_X0;
  cab.addBox(
    palette.walnut,
    topLedgeW,
    SHELF_T,
    TOP_LEDGE_D,
    0,
    SHELF_LEVEL_Y[0] - SHELF_T / 2,
    BACK_Z + TOP_LEDGE_D / 2
  );
  cab.addBox(
    palette.brassAged,
    topLedgeW - 0.01,
    0.004,
    0.004,
    0,
    SHELF_LEVEL_Y[0] - 0.005,
    BACK_Z + TOP_LEDGE_D + 0.001
  );
  // Warm down-wash strip underneath the handheld ledge illuminating the TV alcove
  cab.addBox(palette.shelfCoveGlow, TV_SCREEN_W - 0.10, 0.005, 0.012, 0, SHELF_LEVEL_Y[0] - SHELF_T - 0.0025, BACK_Z + 0.062);

  // 7. Architectural Top Canopy Valance (Y = 2.815..2.860) with warm indirect gallery cove wash
  cab.addBox(palette.walnut, WALL_W, 0.045, 0.360, 0, WALL_H - 0.0225, 0.180);
  cab.addBox(palette.brass, WALL_W - 0.04, 0.005, 0.005, 0, WALL_H - 0.042, 0.360);
  cab.addBox(palette.shelfCoveGlow, WALL_W - 0.22, 0.006, 0.014, 0, WALL_H - 0.048, 0.095);

  // 8. Frameless Wall-Mounted OLED TV Slim Chassis & Floating Bracket (X=0, Y=1.62m)
  cab.addBox(palette.darkMetal, 0.44, 0.22, 0.044, 0, TV_CENTER_Y, BACK_Z + 0.022);
  cab.addBox(palette.darkMetal, TV_BEZEL_W, TV_BEZEL_H, 0.024, 0, TV_CENTER_Y, TV_MOUNT_Z + 0.012);

  const cabinetTriangles = cab.flushInto(group, ownedResources.geos);

  // 9. Dedicated Subtle Front-Wash Non-Shadow Light (illuminates ALL 26 shelves evenly; TV uses MeshBasicMaterial -> ZERO glare!)
  const frontWashLight = new T.PointLight(0xfff1dc, 1.25, 8.5, 1.4);
  frontWashLight.position.set(0, 1.85, 1.85);
  frontWashLight.castShadow = false;
  frontWashLight.name = "ConsoleWallFrontWashLight";
  group.add(frontWashLight);

  /* -------------------------------------------------------------------------
   * B. OLED TV INTERACTIVE SCREEN MESH (1.80m x 1.02m @ X=0, Y=1.62m)
   * ------------------------------------------------------------------------- */
  const tvScreenGeo = new T.PlaneGeometry(TV_SCREEN_W, TV_SCREEN_H);
  ownedResources.geos.push(tvScreenGeo);
  const tvScreenMesh = new T.Mesh(tvScreenGeo, tvCtrl.mat);
  tvScreenMesh.position.set(0, TV_CENTER_Y, TV_MOUNT_Z + 0.026);
  tvScreenMesh.castShadow = false;
  tvScreenMesh.receiveShadow = false;
  tvScreenMesh.name = "ConsoleWallOLEDScreen";
  tvScreenMesh.userData = {
    isConsoleWallTV: true,
    isConsoleWallPickable: true,
  };
  group.add(tvScreenMesh);

  // Soft indirect warm cinema bias light strip behind TV (subtle glow onto fluted walnut)
  const biasMat = new T.MeshBasicMaterial({
    color: 0xffcf88,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  ownedResources.mats.push(biasMat);
  const biasGeo = new T.PlaneGeometry(TV_BEZEL_W + 0.10, TV_BEZEL_H + 0.10);
  ownedResources.geos.push(biasGeo);
  const biasMesh = new T.Mesh(biasGeo, biasMat);
  biasMesh.position.set(0, TV_CENTER_Y, BACK_Z + 0.022);
  biasMesh.castShadow = false;
  biasMesh.receiveShadow = false;
  group.add(biasMesh);

  /* -------------------------------------------------------------------------
   * C. ALL 26 DEDICATED FLOATING-SHELF POSITIONS: HITBOXES, INLAYS & STUDIO CONSOLES
   * ------------------------------------------------------------------------- */
  const slots = computeConsoleSlots();
  const pickables = [tvScreenMesh];

  const hitboxMat = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });
  ownedResources.mats.push(hitboxMat);

  const discPlaneGeo = new T.PlaneGeometry(1, 1);
  discPlaneGeo.rotateX(-Math.PI / 2);
  ownedResources.geos.push(discPlaneGeo);

  const cubbyByCode = new Map();
  let totalConsoleTriangles = 0;

  slots.forEach((slot) => {
    const { spec, index, cx, w, h, shelfTopY, shelfFrontZ, consoleZ } = slot;

    // 1. Clean invisible raycast hitbox spanning the console display perch
    const hitW = Math.max(0.24, w - 0.02);
    const hitH = Math.min(0.46, h - 0.04);
    const hitD = shelfFrontZ - BACK_Z;
    const hitGeo = new T.BoxGeometry(hitW, hitH, hitD);
    ownedResources.geos.push(hitGeo);
    const hitMesh = new T.Mesh(hitGeo, hitboxMat);
    hitMesh.position.set(cx, shelfTopY + hitH / 2, BACK_Z + hitD / 2);
    hitMesh.castShadow = false;
    hitMesh.receiveShadow = false;
    hitMesh.name = `CubbyHitbox_${spec.code}`;
    hitMesh.userData = {
      isConsoleCubby: true,
      isConsoleWallPickable: true,
      consoleCode: spec.code,
      consoleSpec: spec,
    };
    group.add(hitMesh);
    pickables.push(hitMesh);

    // 2. Enlarged, razor-sharp gallery nameplate centered flush along the shelf/credenza front lip
    const plateW = Math.min(0.24, Math.max(0.17, w * 0.62));
    const plateH = 0.048;
    const plateGeo = labelAtlas.makePlateGeo(index, plateW, plateH);
    const plateMesh = new T.Mesh(plateGeo, labelAtlas.matEmpty);
    plateMesh.name = `ConsoleNameplate_${spec.code}`;
    plateMesh.position.set(cx, shelfTopY - 0.026, shelfFrontZ + 0.004);
    plateMesh.castShadow = false;
    plateMesh.receiveShadow = false;
    group.add(plateMesh);

    // 3. Subtle warm gallery spotlight halo on the walnut perch (ZERO harsh wireframe boxes!)
    const spotMat = new T.MeshBasicMaterial({
      map: palette.spotGlowTex || null,
      color: 0xffd594,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    ownedResources.mats.push(spotMat);
    const spotMesh = new T.Mesh(discPlaneGeo, spotMat);
    const spotW = Math.min(w * 0.78, 0.34);
    const spotD = Math.min((shelfFrontZ - BACK_Z) * 0.80, 0.28);
    spotMesh.scale.set(spotW, 1, spotD);
    spotMesh.position.set(cx, shelfTopY + 0.0018, consoleZ);
    spotMesh.visible = false;
    spotMesh.castShadow = false;
    spotMesh.receiveShadow = false;
    group.add(spotMesh);

    // 4. Soft contact shadow decal grounding owned consoles on the walnut slab
    let contactMesh = null;
    if (palette.contactShadow) {
      contactMesh = new T.Mesh(discPlaneGeo, palette.contactShadow);
      const sw = Math.min(w * 0.68, 0.30);
      contactMesh.scale.set(sw, 1, Math.min(0.24, spotD * 0.85));
      contactMesh.position.set(cx, shelfTopY + 0.0012, consoleZ);
      contactMesh.visible = false;
      contactMesh.castShadow = false;
      contactMesh.receiveShadow = false;
      group.add(contactMesh);
    }

    // 5. Studio-craft 3D hardware console sculpt (immediate display + fallback; lazily upgraded by GLB if listed in GLB_CONSOLES)
    const sculpt = buildConsoleSculpt(T, spec.code, palette.hw, detailAtlas, ownedResources);
    totalConsoleTriangles += sculpt.triangleCount;

    const consoleHolder = new T.Group();
    consoleHolder.name = `Console_${spec.code}`;
    consoleHolder.position.set(cx, shelfTopY + 0.002, consoleZ);
    consoleHolder.visible = false;
    consoleHolder.add(sculpt.group);
    group.add(consoleHolder);

    cubbyByCode.set(spec.code, {
      slot,
      spec,
      hitMesh,
      plateMesh,
      spotMesh,
      spotMat,
      contactMesh,
      consoleHolder,
      proceduralGroup: sculpt.group,
      glbGroup: null,
      glbLoading: false,
      glbLoaded: false,
      ledMat: sculpt.ledMat,
      triangleCount: sculpt.triangleCount,
      baseY: shelfTopY + 0.002,
      owned: false,
      animT: 0,
      hoverT: 0,
    });
  });

  /* -------------------------------------------------------------------------
   * D. UNIVERSAL LAZY `.glb` CONSOLE LOADER (OWNED-ONLY, ZERO 404s, SHADOW-FREE)
   * ------------------------------------------------------------------------- */
  let disposed = false;
  let sharedGltfLoader = null;
  const loadedGlbCodes = new Set();

  function trackGlbResources(root, code) {
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = false;
      obj.receiveShadow = false;
      if (obj.geometry) ownedResources.geos.push(obj.geometry);
      const matsArr = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
      matsArr.forEach((m) => {
        if (!m) return;
        // Clamp overly glossy materials to match DOMINARIA's cozy warm matte lighting
        if ("roughness" in m) {
          m.roughness = Math.max(0.28, Number.isFinite(m.roughness) ? m.roughness : 0.55);
        }
        if ("envMapIntensity" in m) {
          m.envMapIntensity = Math.min(0.25, Number.isFinite(m.envMapIntensity) ? m.envMapIntensity : 0.20);
        }
        // Gentle self-lit albedo calibration so white wings on ps5.glb pop crisply against dark walnut
        if (code === "PS5") {
          if (m.color && m.color.setHex) m.color.setHex(0xffffff);
          if ("emissive" in m && m.emissive && m.emissive.setHex) {
            m.emissive.setHex(0xfff8ee);
            if (m.map && !m.emissiveMap) m.emissiveMap = m.map;
            m.emissiveIntensity = 0.22;
          }
          if ("metalness" in m) {
            m.metalness = Math.min(Number.isFinite(m.metalness) ? m.metalness : 0.1, 0.18);
          }
        }
        ownedResources.mats.push(m);
        for (const texKey of ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap", "aoMap"]) {
          if (m[texKey]) ownedResources.texs.push(m[texKey]);
        }
      });
    });
  }

  function ensureGlbLoaded(code) {
    if (disposed || !GLB_CONSOLES.has(code)) return;
    const entry = cubbyByCode.get(code);
    if (!entry || entry.glbLoaded || entry.glbLoading) return;
    if (typeof window === "undefined" || (typeof fetch !== "function" && typeof XMLHttpRequest === "undefined")) {
      return;
    }

    entry.glbLoading = true;
    if (!sharedGltfLoader) sharedGltfLoader = new GLTFLoader();
    const url = `assets/models/consoles/${code.toLowerCase()}.glb`;

    try {
      sharedGltfLoader.load(
        url,
        (gltf) => {
          entry.glbLoading = false;
          if (disposed || !gltf || !gltf.scene) return;

          const root = gltf.scene;
          trackGlbResources(root, code);

          // Compute raw bounding box & auto-scale cleanly to fit exact shelf slot envelope
          root.updateMatrixWorld(true);
          const rawBox = new T.Box3().setFromObject(root);
          const rawSize = new T.Vector3();
          rawBox.getSize(rawSize);
          if (rawSize.x <= 1e-5 || rawSize.y <= 1e-5 || rawSize.z <= 1e-5) return;

          const { slot, spec } = entry;
          const shelfDepth = slot.shelfFrontZ - BACK_Z;
          const maxW = Math.min(slot.w * 0.72, 0.30);
          const maxH = Math.min(slot.h * 0.74, 0.365);
          const maxD = Math.min(shelfDepth * 0.78, 0.265);

          const scale = Math.min(maxW / rawSize.x, maxH / rawSize.y, maxD / rawSize.z);
          root.scale.setScalar(scale);
          root.updateMatrixWorld(true);

          const scaledBox = new T.Box3().setFromObject(root);
          const scaledCenter = new T.Vector3();
          scaledBox.getCenter(scaledCenter);
          root.position.x -= scaledCenter.x;
          root.position.z -= scaledCenter.z;
          root.position.y -= scaledBox.min.y;

          const glbWrapper = new T.Group();
          glbWrapper.name = `GLB_${code}`;
          glbWrapper.rotation.y = spec.glbRotY ?? (code === "PS5" ? 0.18 : 0.0);
          glbWrapper.add(root);

          // Swap procedural placeholder cleanly for real 3D hardware model
          entry.proceduralGroup.visible = false;
          entry.consoleHolder.add(glbWrapper);
          entry.glbGroup = glbWrapper;
          entry.glbLoaded = true;
          loadedGlbCodes.add(code);
        },
        undefined,
        () => {
          entry.glbLoading = false;
          // Silently keep studio-craft procedural fallback visible if GLB is unavailable
        }
      );
    } catch {
      entry.glbLoading = false;
    }
  }

  /* -------------------------------------------------------------------------
   * E. INTERACTIVE STATE, OWNERSHIP, SELECTION, HOVER & ANIMATION LOOP
   * ------------------------------------------------------------------------- */
  let ownedSet = new Set();
  let selectedCode = null;
  let editMode = false;
  let hoveredMesh = null;
  let elapsed = 0;

  let userProfile = null;
  let userStats = null;
  let userGames = [];

  function syncVisualPlates() {
    cubbyByCode.forEach((entry, code) => {
      if (selectedCode === code && entry.owned) {
        entry.plateMesh.material = labelAtlas.matSelected;
      } else if (entry.owned) {
        entry.plateMesh.material = labelAtlas.matOwned;
      } else {
        entry.plateMesh.material = labelAtlas.matEmpty;
      }
    });
  }

  function pushTvState() {
    tvCtrl.setState({
      profile: userProfile,
      stats: userStats,
      games: userGames,
      ownedSet,
      selectedCode,
      editMode,
    });
  }

  function setOwned(codes, { immediate = false } = {}) {
    const next = new Set();
    if (codes) {
      for (const raw of codes) {
        const clean = String(raw || "").trim().toUpperCase();
        if (cubbyByCode.has(clean)) next.add(clean);
      }
    }
    ownedSet = next;

    cubbyByCode.forEach((entry, code) => {
      const isNowOwned = ownedSet.has(code);
      entry.owned = isNowOwned;
      if (isNowOwned) {
        ensureGlbLoaded(code);
      }
      if (immediate) {
        entry.animT = isNowOwned ? 1 : 0;
        entry.consoleHolder.visible = isNowOwned;
        entry.consoleHolder.scale.setScalar(1);
        entry.consoleHolder.position.y = entry.baseY;
        if (entry.contactMesh) entry.contactMesh.visible = isNowOwned;
      } else if (isNowOwned && entry.animT <= 0.001) {
        entry.consoleHolder.visible = true;
        entry.consoleHolder.scale.setScalar(0.01);
        entry.consoleHolder.position.y = entry.baseY + 0.055;
      }
    });

    if (selectedCode && !ownedSet.has(selectedCode)) {
      selectedCode = null;
    }

    syncVisualPlates();
    pushTvState();
  }

  function setUserData({ profile = null, stats = null, games = [] } = {}) {
    userProfile = profile || null;
    userStats = stats || null;
    userGames = Array.isArray(games) ? games : [];
    pushTvState();
  }

  function selectConsole(codeOrNull) {
    if (!codeOrNull) {
      selectedCode = null;
    } else {
      const clean = String(codeOrNull).trim().toUpperCase();
      selectedCode = cubbyByCode.has(clean) ? clean : null;
    }
    syncVisualPlates();
    pushTvState();
  }

  function getSelectedConsole() {
    return selectedCode;
  }

  function setEditMode(bool) {
    const next = Boolean(bool);
    if (editMode === next) return;
    editMode = next;
    pushTvState();
  }

  function isEditMode() {
    return editMode;
  }

  function setHover(meshOrNull) {
    hoveredMesh = meshOrNull || null;
  }

  function handleClick(mesh) {
    if (!mesh || !mesh.userData) return null;

    if (mesh.userData.isConsoleWallTV) {
      selectConsole(null);
      return { action: "tv_overview" };
    }

    if (mesh.userData.isConsoleCubby) {
      const code = mesh.userData.consoleCode;
      if (!cubbyByCode.has(code)) return null;

      const currentlyOwned = ownedSet.has(code);

      if (!currentlyOwned) {
        const nextOwned = new Set(ownedSet);
        nextOwned.add(code);
        setOwned(nextOwned);
        return { action: "toggle_console", code, owned: true };
      }

      if (editMode) {
        const nextOwned = new Set(ownedSet);
        nextOwned.delete(code);
        setOwned(nextOwned);
        return { action: "toggle_console", code, owned: false };
      }

      selectConsole(code);
      return { action: "select_console", code };
    }

    return null;
  }

  function update(dt) {
    const step = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
    elapsed += step;

    const hoveredCode =
      hoveredMesh && hoveredMesh.userData && hoveredMesh.userData.isConsoleCubby
        ? hoveredMesh.userData.consoleCode
        : null;

    cubbyByCode.forEach((entry, code) => {
      const targetAnim = entry.owned ? 1 : 0;
      if (Math.abs(entry.animT - targetAnim) > 0.001) {
        const speed = entry.owned ? 5.8 : 7.0;
        if (entry.animT < targetAnim) {
          entry.animT = Math.min(1, entry.animT + step * speed);
        } else {
          entry.animT = Math.max(0, entry.animT - step * speed);
        }

        const t = entry.animT;
        if (t <= 0.001) {
          entry.consoleHolder.visible = false;
          if (entry.contactMesh) entry.contactMesh.visible = false;
        } else {
          entry.consoleHolder.visible = true;
          const easeOut = 1 - Math.pow(1 - t, 3);
          const pop = entry.owned ? 1 + Math.sin(t * Math.PI) * 0.08 : easeOut;
          const sc = entry.owned ? Math.max(0.01, easeOut * pop) : Math.max(0.01, easeOut);
          entry.consoleHolder.scale.setScalar(sc);
          entry.consoleHolder.position.y = entry.baseY + (1 - easeOut) * 0.055;
          if (entry.contactMesh) entry.contactMesh.visible = t > 0.25;
        }
      }

      const isHovered = hoveredCode === code;
      entry.hoverT += ((isHovered ? 1 : 0) - entry.hoverT) * Math.min(1, step * 12);

      const isSelected = entry.owned && selectedCode === code;

      // Authentic console power LED pulse when selected, calm standby when owned
      if (isSelected) {
        entry.ledMat.emissiveIntensity = 1.75 + Math.sin(elapsed * 3.4) * 0.35;
      } else if (entry.owned) {
        entry.ledMat.emissiveIntensity = 0.38 + entry.hoverT * 0.55;
      } else {
        entry.ledMat.emissiveIntensity = 0.0;
      }

      // Subtle warm gallery shelf-spot highlight on hover / editMode / selection (ZERO wireframe boxes!)
      const editPulse = editMode && !entry.owned ? 0.14 + Math.sin(elapsed * 2.2 + entry.slot.index * 0.4) * 0.05 : 0;
      const spotOpacity = isSelected
        ? 0.54 + Math.sin(elapsed * 2.6) * 0.06
        : isHovered
          ? 0.46
          : editPulse;

      if (editMode && entry.owned && isHovered) {
        entry.spotMat.color.setHex(0xe8895a);
      } else if (isSelected) {
        entry.spotMat.color.setHex(0xffd78a);
      } else {
        entry.spotMat.color.setHex(0xf2c578);
      }
      entry.spotMat.opacity = spotOpacity;
      entry.spotMesh.visible = spotOpacity > 0.01;
    });
  }

  // Repaint typography once Outfit / Inter finish loading
  if (typeof document !== "undefined" && document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      labelAtlas.repaint();
      detailAtlas.repaint();
      tvCtrl.repaint();
    });
  }

  function dispose() {
    disposed = true;
    assetLoader.dispose();
    tvCtrl.dispose();
    ownedResources.geos.forEach((g) => g && g.dispose && g.dispose());
    ownedResources.mats.forEach((m) => m && m.dispose && m.dispose());
    ownedResources.texs.forEach((t) => t && t.dispose && t.dispose());
    ownedResources.geos.length = 0;
    ownedResources.mats.length = 0;
    ownedResources.texs.length = 0;
  }

  return {
    group,
    pickables,
    setOwned,
    setUserData,
    selectConsole,
    getSelectedConsole,
    setEditMode,
    isEditMode,
    setHover,
    handleClick,
    update,
    dispose,
    stats: {
      consoleCount: ALL_26_CONSOLES.length,
      glbManifestCount: GLB_CONSOLES.size,
      cabinetTriangles,
      totalConsoleTriangles,
      avgConsoleTriangles: Math.round(totalConsoleTriangles / ALL_26_CONSOLES.length),
    },
  };
}
