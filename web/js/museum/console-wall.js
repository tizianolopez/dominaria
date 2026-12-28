/*
 * DOMINARIA · 26-Console Walnut Media Wall & Interactive Wall-Mounted OLED TV
 *
 * Mounted into `consoleWallAnchor` at (8.4, 0, -10.22) facing +Z inside the Private Collector Salon.
 * Fits cleanly inside W <= 5.0m (4.96m), H <= 2.95m (2.845m), D <= 0.44m (0.44m), floor at Y = 0.
 *
 * Layout (EXACTLY 26 canonical API platform codes symmetrically framing the 1.76m x 1.00m OLED TV at X=0, Y=1.62m):
 *   - Left Column  (8 PlayStation, 4 rows x 2):   PS5, PS4 | PSVR, PS3 | PS2, PS1 | PSP, PSVITA
 *   - Top Center   (4 Nintendo Handhelds, 1x4):   3DS, DS, GBA, GB
 *   - Bottom Center(7 Nintendo Home, 1x7 shelf):  SWITCH, WIIU, WII, GC, N64, SNES, NES
 *   - Right Column (7 Xbox · PC · Sega, 4 rows):  PC, XBSX | XONE, X360 | XBOX, DC | MD (centered)
 *
 * Performance discipline:
 *   - ZERO castShadow / ZERO receiveShadow anywhere in this module.
 *   - Cabinet millwork merged per material via BufferGeometryUtils.mergeGeometries.
 *   - All 26 brass micro-labels share ONE CanvasTexture atlas + 3 lightweight materials.
 *   - All 26 sculpted hardware consoles are ultralight (~24–68 triangles each), zero GLTFs.
 */
import * as THREE_DEFAULT from "../../vendor/three/three.module.min.js";
import { mergeGeometries } from "../../vendor/three/BufferGeometryUtils.js";

/* ============================================================================
 * 1. CANONICAL 26-CONSOLE REGISTRY (MATCHES api/platforms EXACTLY)
 * ============================================================================ */

export const ALL_26_CONSOLES = [
  // Left Column · PlayStation (8, 4 rows x 2)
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
    era: "7ª Gen · Portátil",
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
    era: "8ª Gen · Portátil",
    section: "playstation",
    row: 3,
    col: 1,
    ledColor: 0x2c96ff,
    ledHex: "#2c96ff",
    accentHex: "#0277BD",
    logoPath: null,
  },

  // Top Center above TV · Nintendo Handhelds (4, 1 row x 4)
  {
    code: "3DS",
    name: "Nintendo 3DS",
    maker: "Nintendo",
    year: "2011",
    era: "8ª Gen · Portátil",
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
    era: "7ª Gen · Portátil",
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
    era: "6ª Gen · Portátil",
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
    era: "4ª Gen · Portátil",
    section: "nintendo_handheld",
    row: 0,
    col: 3,
    ledColor: 0xff3b30,
    ledHex: "#ff3b30",
    accentHex: "#558B2F",
    logoPath: null,
  },

  // Bottom Center below TV · Nintendo Home (7, 1 credenza shelf x 7)
  {
    code: "SWITCH",
    name: "Nintendo Switch",
    maker: "Nintendo",
    year: "2017",
    era: "8ª Gen · Híbrida",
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
    era: "4ª Gen · 16-BIT",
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
    era: "3ª Gen · 8-BIT",
    section: "nintendo_home",
    row: 0,
    col: 6,
    ledColor: 0xff3b30,
    ledHex: "#ff3b30",
    accentHex: "#B71C1C",
    logoPath: "img/logos/nes.svg",
    logoPillBg: true,
  },

  // Right Column · Xbox · PC · Sega (7, 4 rows x 2 with last centered)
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
    era: "4ª Gen · 16-BIT",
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

/* ============================================================================
 * 2. ARCHITECTURAL MILLWORK GRID DIMENSIONS (FITS 4.96m x 2.845m x 0.44m)
 * ============================================================================ */

const WALL_W = 4.96; // <= 5.00m
const WALL_H = 2.845; // <= 2.95m
const WALL_D = 0.44; // <= 0.44m

const BOARD_T = 0.026;
const DIV_T = 0.020;
const DIV_THIN = 0.018;

// Horizontal bay X coordinates (symmetric around X = 0)
const OUTER_X = WALL_W / 2; // 2.480
const INNER_L_OUT = -OUTER_X + BOARD_T; // -2.454
const CENTER_L_IN = -1.260;
const INNER_L_IN = CENTER_L_IN - BOARD_T; // -1.286
const CENTER_R_IN = 1.260;
const INNER_R_IN = CENTER_R_IN + BOARD_T; // +1.286
const INNER_R_OUT = OUTER_X - BOARD_T; // +2.454

const SIDE_INNER_W = INNER_L_IN - INNER_L_OUT; // 1.168m
const SIDE_CUBBY_W = (SIDE_INNER_W - DIV_T) / 2; // 0.574m
const CENTER_INNER_W = CENTER_R_IN - CENTER_L_IN; // 2.520m

// Vertical datum Y coordinates (floor = 0.000, TV centered at Y = 1.620)
const BASE_H = 0.414;
const ROW_Y = [
  { bottom: 2.235, top: 2.800 }, // Row 0 (top):    h = 0.565m
  { bottom: 1.633, top: 2.209 }, // Row 1 (up-mid): h = 0.576m
  { bottom: 1.031, top: 1.607 }, // Row 2 (lo-mid): h = 0.576m
  { bottom: 0.440, top: 1.005 }, // Row 3 (bottom): h = 0.565m
];

const TV_CENTER_Y = 1.620;
const TV_SCREEN_W = 1.76;
const TV_SCREEN_H = 1.00;
const TV_BEZEL_W = 1.81;
const TV_BEZEL_H = 1.05;

const CAB_BACK_Z = 0.024;
const CAB_FRONT_Z = 0.412;
const CAB_DEPTH = CAB_FRONT_Z - CAB_BACK_Z; // 0.388m

/* ============================================================================
 * 3. GEOMETRY MERGE & SAFE MATERIAL HELPERS
 * ============================================================================ */

function normalizeForMerge(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const key of Object.keys(g.attributes)) {
    if (key !== "position" && key !== "normal" && key !== "uv") {
      g.deleteAttribute(key);
    }
  }
  return g;
}

function makeGeoCollector(T) {
  const buckets = new Map();
  return {
    addBox(mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
      const raw = new T.BoxGeometry(w, h, d);
      if (rx || ry || rz) {
        const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz));
        raw.applyMatrix4(m);
      }
      raw.translate(x, y, z);
      const norm = normalizeForMerge(raw);
      raw.dispose();
      if (!buckets.has(mat)) buckets.set(mat, []);
      buckets.get(mat).push(norm);
    },
    addCyl(mat, rTop, rBot, h, segs, x, y, z, rx = 0, ry = 0, rz = 0) {
      const raw = new T.CylinderGeometry(rTop, rBot, h, segs);
      if (rx || ry || rz) {
        const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz));
        raw.applyMatrix4(m);
      }
      raw.translate(x, y, z);
      const norm = normalizeForMerge(raw);
      raw.dispose();
      if (!buckets.has(mat)) buckets.set(mat, []);
      buckets.get(mat).push(norm);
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
        color: 0x2e1e13,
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
        color: 0xd1ab66,
        roughness: 0.34,
        metalness: 0.72,
        envMapIntensity: 0.25,
      })
    );

  const brassAged =
    (mats && mats.brassAged) ||
    trackMat(
      new T.MeshStandardMaterial({
        color: 0x8f723e,
        roughness: 0.42,
        metalness: 0.65,
        envMapIntensity: 0.22,
      })
    );

  const darkMetal =
    (mats && (mats.darkMetal || mats.matteBlackMetal)) ||
    trackMat(
      new T.MeshStandardMaterial({
        color: 0x16181c,
        roughness: 0.44,
        metalness: 0.58,
        envMapIntensity: 0.22,
      })
    );

  const warmGlow =
    (mats && (mats.warmGlow || mats.warmCoveGlow)) ||
    trackMat(
      new T.MeshStandardMaterial({
        color: 0xffe4b5,
        emissive: 0xffc675,
        emissiveIntensity: 0.85,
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

  // Shared hardware plastic & metallic finishes for all 26 sculpted consoles
  const hw = {
    whiteMatte: trackMat(new T.MeshStandardMaterial({ color: 0xe9ecf0, roughness: 0.52, metalness: 0.04, envMapIntensity: 0.18 })),
    whiteGloss: trackMat(new T.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.26, metalness: 0.06, envMapIntensity: 0.22 })),
    blackMatte: trackMat(new T.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.66, metalness: 0.08, envMapIntensity: 0.16 })),
    blackGloss: trackMat(new T.MeshStandardMaterial({ color: 0x111317, roughness: 0.24, metalness: 0.14, envMapIntensity: 0.24 })),
    charcoal: trackMat(new T.MeshStandardMaterial({ color: 0x2d3138, roughness: 0.62, metalness: 0.08, envMapIntensity: 0.16 })),
    greyLight: trackMat(new T.MeshStandardMaterial({ color: 0xb9bec5, roughness: 0.58, metalness: 0.04, envMapIntensity: 0.16 })),
    greyMid: trackMat(new T.MeshStandardMaterial({ color: 0x7c828c, roughness: 0.55, metalness: 0.08, envMapIntensity: 0.16 })),
    snesGrey: trackMat(new T.MeshStandardMaterial({ color: 0xc8c5be, roughness: 0.60, metalness: 0.04, envMapIntensity: 0.15 })),
    snesPurple: trackMat(new T.MeshStandardMaterial({ color: 0x7458a8, roughness: 0.48, metalness: 0.05, envMapIntensity: 0.18 })),
    gcIndigo: trackMat(new T.MeshStandardMaterial({ color: 0x4b4298, roughness: 0.42, metalness: 0.08, envMapIntensity: 0.20 })),
    aquaBlue: trackMat(new T.MeshStandardMaterial({ color: 0x136a7a, roughness: 0.28, metalness: 0.22, envMapIntensity: 0.24 })),
    silver: trackMat(new T.MeshStandardMaterial({ color: 0xbcc4ce, roughness: 0.34, metalness: 0.55, envMapIntensity: 0.24 })),
    neonBlue: trackMat(new T.MeshStandardMaterial({ color: 0x0ab9e6, roughness: 0.44, metalness: 0.04, envMapIntensity: 0.18 })),
    neonRed: trackMat(new T.MeshStandardMaterial({ color: 0xff3c28, roughness: 0.44, metalness: 0.04, envMapIntensity: 0.18 })),
    lcdOlive: trackMat(new T.MeshStandardMaterial({ color: 0x6f7f42, roughness: 0.36, metalness: 0.04, envMapIntensity: 0.16 })),
    lcdDark: trackMat(new T.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.22, metalness: 0.18, envMapIntensity: 0.24 })),
    burgundy: trackMat(new T.MeshStandardMaterial({ color: 0x8e1d4a, roughness: 0.45, metalness: 0.05, envMapIntensity: 0.16 })),
    crimson: trackMat(new T.MeshStandardMaterial({ color: 0xc9252d, roughness: 0.42, metalness: 0.08, envMapIntensity: 0.18 })),
    orange: trackMat(new T.MeshStandardMaterial({ color: 0xeb641c, roughness: 0.38, metalness: 0.06, envMapIntensity: 0.18 })),
    emeraldJewel: trackMat(new T.MeshStandardMaterial({ color: 0x1c9b38, emissive: 0x126624, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.15 })),
    acrylic: trackMat(new T.MeshStandardMaterial({ color: 0x2a313b, transparent: true, opacity: 0.42, roughness: 0.25, metalness: 0.08, depthWrite: false })),
    smokedGlass: trackMat(new T.MeshStandardMaterial({ color: 0x161b22, transparent: true, opacity: 0.52, roughness: 0.22, metalness: 0.15, depthWrite: false })),
    amberAccent: trackMat(new T.MeshStandardMaterial({ color: 0xd99b43, emissive: 0xc87d28, emissiveIntensity: 0.42, roughness: 0.36, metalness: 0.35 })),
  };

  return { walnut, walnutDark, walnutFluted, brass, brassAged, darkMetal, warmGlow, contactShadow, hw };
}

/* ============================================================================
 * 4. SHARED ENGRAVED BRASS MICRO-LABEL ATLAS (1 TEXTURE FOR ALL 26 CUBBIES)
 * ============================================================================ */

function createBrassLabelAtlas(T, ownedResources) {
  const cols = 4;
  const rows = 7;
  const cellW = 256;
  const cellH = 96;
  const W = cols * cellW;
  const H = rows * cellH;

  let canvas = null;
  let tex = null;

  function paintAtlas() {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#1b140d";
    ctx.fillRect(0, 0, W, H);

    ALL_26_CONSOLES.forEach((spec, idx) => {
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const x = c * cellW;
      const y = r * cellH;

      // Brushed warm-brass metal gradient backing
      const bg = ctx.createLinearGradient(x, y, x + cellW, y + cellH);
      bg.addColorStop(0, "#3b2c1a");
      bg.addColorStop(0.5, "#261b10");
      bg.addColorStop(1, "#322414");
      ctx.fillStyle = bg;
      ctx.fillRect(x + 2, y + 2, cellW - 4, cellH - 4);

      // Engraved double hairline gold frame
      ctx.strokeStyle = "#dfb86b";
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 6, y + 6, cellW - 12, cellH - 12);

      // Corner brass rivets
      ctx.fillStyle = "#c99f52";
      const rv = 14;
      ctx.fillRect(x + rv, y + rv, 4, 4);
      ctx.fillRect(x + cellW - rv - 4, y + rv, 4, 4);
      ctx.fillRect(x + rv, y + cellH - rv - 4, 4, 4);
      ctx.fillRect(x + cellW - rv - 4, y + cellH - rv - 4, 4, 4);

      // Crisp engraved console code
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#f7e3b3";
      const fs = spec.code.length >= 6 ? 34 : spec.code.length >= 4 ? 38 : 42;
      ctx.font = `700 ${fs}px "JetBrains Mono", "Plus Jakarta Sans", monospace`;
      ctx.fillText(spec.code, x + cellW / 2, y + cellH / 2 + 2, cellW - 36);
    });

    if (tex) tex.needsUpdate = true;
  }

  if (typeof document !== "undefined") {
    canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    tex = new T.CanvasTexture(canvas);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    ownedResources.texs.push(tex);
    paintAtlas();
  }

  const matEmpty = new T.MeshStandardMaterial({
    map: tex,
    color: 0x7b6a52,
    roughness: 0.54,
    metalness: 0.45,
    envMapIntensity: 0.16,
  });
  const matOwned = new T.MeshStandardMaterial({
    map: tex,
    color: 0xfff0d4,
    emissive: 0xd9ae62,
    emissiveMap: tex,
    emissiveIntensity: 0.22,
    roughness: 0.34,
    metalness: 0.52,
    envMapIntensity: 0.22,
  });
  const matSelected = new T.MeshStandardMaterial({
    map: tex,
    color: 0xffffff,
    emissive: 0xffd27d,
    emissiveMap: tex,
    emissiveIntensity: 0.62,
    roughness: 0.28,
    metalness: 0.55,
    envMapIntensity: 0.25,
  });
  ownedResources.mats.push(matEmpty, matOwned, matSelected);

  function makePlateGeo(idx, plateW, plateH) {
    const geo = new T.PlaneGeometry(plateW, plateH);
    const c = idx % cols;
    const r = Math.floor(idx / cols);
    const u0 = (c * cellW + 3) / W;
    const u1 = ((c + 1) * cellW - 3) / W;
    // Canvas top is row 0 -> UV v = 1 at top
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
 * 5. ALL 26 ULTRALIGHT SCULPTED 3D CONSOLE MODELS (~24–68 TRIANGLES EACH!)
 * ============================================================================ */

function buildConsoleSculpt(T, code, hw, ownedResources) {
  const spec = CONSOLE_BY_CODE[code];
  const group = new T.Group();
  const collector = makeGeoCollector(T);
  const ledCollector = makeGeoCollector(T);

  const ledMat = new T.MeshStandardMaterial({
    color: spec.ledColor,
    emissive: spec.ledColor,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.05,
  });
  ownedResources.mats.push(ledMat);

  const B = (mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) =>
    collector.addBox(mat, w, h, d, x, y, z, rx, ry, rz);
  const C = (mat, rt, rb, h, segs, x, y, z, rx = 0, ry = 0, rz = 0) =>
    collector.addCyl(mat, rt, rb, h, segs, x, y, z, rx, ry, rz);
  const L = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) =>
    ledCollector.addBox(ledMat, w, h, d, x, y, z, rx, ry, rz);

  switch (code) {
    case "PS5": {
      // Tall white curved collar wings + glossy black core + circular base + twin blue LED strips (60 tris)
      B(hw.blackMatte, 0.13, 0.012, 0.13, 0, 0.006, 0);
      B(hw.blackGloss, 0.072, 0.305, 0.165, 0, 0.165, 0);
      B(hw.whiteMatte, 0.018, 0.335, 0.185, -0.052, 0.178, 0.004, 0, 0, 0.09);
      B(hw.whiteMatte, 0.018, 0.335, 0.185, 0.052, 0.178, 0.004, 0, 0, -0.09);
      L(0.008, 0.23, 0.012, -0.036, 0.19, 0.084, 0, 0, 0.05);
      L(0.008, 0.23, 0.012, 0.036, 0.19, 0.084, 0, 0, -0.05);
      group.rotation.y = 0.20;
      break;
    }

    case "PS4": {
      // Iconic angled matte-black twin-tier parallelogram + diagonal blue light bar (48 tris)
      B(hw.blackMatte, 0.27, 0.026, 0.20, 0, 0.015, 0.014, 0.14, 0, 0);
      B(hw.blackGloss, 0.11, 0.028, 0.20, -0.08, 0.046, -0.006, 0.14, 0, 0);
      B(hw.blackMatte, 0.155, 0.028, 0.20, 0.058, 0.046, -0.006, 0.14, 0, 0);
      L(0.010, 0.008, 0.19, -0.022, 0.062, -0.004, 0.14, 0, 0);
      group.rotation.y = -0.14;
      break;
    }

    case "PSVR": {
      // Iconic white/black VR visor resting on dark display stand + glowing cyan front tracking LEDs (84 tris)
      B(hw.blackMatte, 0.11, 0.012, 0.11, 0, 0.006, 0);
      B(hw.charcoal, 0.030, 0.11, 0.030, 0, 0.064, -0.02);
      // Curved white halo headband + white top brow
      B(hw.whiteGloss, 0.195, 0.040, 0.20, 0, 0.172, -0.022, -0.12, 0, 0);
      // Rounded black front visor shell + crisp white cheek bezel
      B(hw.blackGloss, 0.19, 0.095, 0.09, 0, 0.122, 0.055);
      B(hw.whiteGloss, 0.202, 0.022, 0.075, 0, 0.166, 0.056);
      // Iconic glowing PSVR cyan tracking bars across visor front
      L(0.036, 0.012, 0.010, -0.062, 0.142, 0.102);
      L(0.036, 0.012, 0.010, 0.062, 0.142, 0.102);
      L(0.028, 0.010, 0.010, 0.0, 0.098, 0.102);
      group.rotation.y = 0.12;
      break;
    }

    case "PS3": {
      // Classic glossy piano-black curved dome chassis + brushed silver lip trim + power LED (60 tris)
      B(hw.blackMatte, 0.28, 0.032, 0.21, 0, 0.016, 0);
      B(hw.blackGloss, 0.278, 0.026, 0.192, 0, 0.045, -0.005);
      B(hw.blackGloss, 0.272, 0.018, 0.138, 0, 0.066, -0.014);
      B(hw.silver, 0.276, 0.012, 0.014, 0, 0.048, 0.094);
      L(0.022, 0.008, 0.008, 0.094, 0.038, 0.106);
      group.rotation.y = -0.10;
      break;
    }

    case "PS2": {
      // Iconic vertical black monolith + asymmetrical stepped base + ribbed front + blue/green LEDs (60 tris)
      B(hw.charcoal, 0.12, 0.014, 0.18, 0, 0.007, 0);
      B(hw.blackMatte, 0.072, 0.285, 0.17, -0.008, 0.156, 0);
      B(hw.charcoal, 0.034, 0.225, 0.155, 0.032, 0.126, -0.004);
      // Iconic blue-strip logo accent + twin vertical LEDs
      B(hw.neonBlue, 0.006, 0.15, 0.006, 0.024, 0.16, 0.086);
      L(0.012, 0.012, 0.010, -0.022, 0.245, 0.086);
      L(0.012, 0.012, 0.010, -0.022, 0.220, 0.086);
      group.rotation.y = 0.22;
      break;
    }

    case "PS1": {
      // Classic light-grey square body tilted slightly on museum cradle + circular CD lid + green LED (62 tris)
      B(hw.acrylic, 0.16, 0.045, 0.07, 0, 0.022, -0.045);
      B(hw.greyLight, 0.255, 0.044, 0.195, 0, 0.058, 0.01, 0.30, 0, 0);
      C(hw.greyMid, 0.068, 0.070, 0.010, 8, 0, 0.082, 0.006, 0.30, 0, 0);
      B(hw.greyMid, 0.24, 0.018, 0.014, 0, 0.030, 0.102, 0.30, 0, 0);
      L(0.014, 0.008, 0.008, -0.095, 0.064, 0.088, 0.30, 0, 0);
      break;
    }

    case "PSP": {
      // Sleek piano-black wide handheld resting upright on clear acrylic stand + silver rim + green LED (60 tris)
      B(hw.acrylic, 0.11, 0.012, 0.09, 0, 0.006, 0);
      B(hw.acrylic, 0.09, 0.075, 0.014, 0, 0.044, -0.025, -0.22, 0, 0);
      B(hw.blackGloss, 0.235, 0.096, 0.024, 0, 0.076, 0.01, -0.22, 0, 0);
      B(hw.silver, 0.242, 0.014, 0.020, 0, 0.122, 0.001, -0.22, 0, 0);
      B(hw.lcdDark, 0.132, 0.074, 0.008, 0, 0.078, 0.022, -0.22, 0, 0);
      L(0.008, 0.014, 0.008, 0.104, 0.078, 0.022, -0.22, 0, 0);
      break;
    }

    case "PSVITA": {
      // Sleek oval obsidian handheld on acrylic stand + wide OLED screen + glowing blue PS button LED (60 tris)
      B(hw.acrylic, 0.11, 0.012, 0.09, 0, 0.006, 0);
      B(hw.acrylic, 0.09, 0.075, 0.014, 0, 0.044, -0.025, -0.22, 0, 0);
      B(hw.blackGloss, 0.248, 0.104, 0.022, 0, 0.078, 0.01, -0.22, 0, 0);
      B(hw.silver, 0.254, 0.108, 0.010, 0, 0.078, 0.004, -0.22, 0, 0);
      B(hw.lcdDark, 0.148, 0.082, 0.008, 0, 0.080, 0.022, -0.22, 0, 0);
      L(0.014, 0.010, 0.008, -0.096, 0.048, 0.026, -0.22, 0, 0);
      break;
    }

    case "3DS": {
      // Clamshell open at cozy ~118° angle, glossy Aqua Blue outer + black wide 3D screen + blue LED (60 tris)
      B(hw.aquaBlue, 0.186, 0.020, 0.108, 0, 0.010, 0.032);
      B(hw.lcdDark, 0.088, 0.006, 0.068, 0, 0.021, 0.030);
      B(hw.aquaBlue, 0.186, 0.108, 0.014, 0, 0.070, -0.038, -0.34, 0, 0);
      B(hw.blackGloss, 0.168, 0.092, 0.008, 0, 0.070, -0.031, -0.34, 0, 0);
      B(hw.lcdDark, 0.128, 0.074, 0.008, 0, 0.070, -0.028, -0.34, 0, 0);
      L(0.012, 0.008, 0.008, 0.078, 0.016, 0.086);
      break;
    }

    case "DS": {
      // Metallic platinum-silver dual-screen clamshell open at ~118° + green power LED (60 tris)
      B(hw.silver, 0.188, 0.022, 0.112, 0, 0.011, 0.032);
      B(hw.lcdDark, 0.096, 0.006, 0.072, 0, 0.023, 0.032);
      B(hw.silver, 0.188, 0.106, 0.016, 0, 0.072, -0.038, -0.34, 0, 0);
      B(hw.charcoal, 0.110, 0.082, 0.008, 0, 0.072, -0.030, -0.34, 0, 0);
      B(hw.lcdDark, 0.096, 0.070, 0.008, 0, 0.072, -0.027, -0.34, 0, 0);
      L(0.012, 0.008, 0.008, 0.074, 0.022, 0.008);
      break;
    }

    case "GBA": {
      // Indigo purple horizontal curved handheld on display stand + dark lens + pale grey buttons (60 tris)
      B(hw.acrylic, 0.11, 0.012, 0.085, 0, 0.006, 0);
      B(hw.gcIndigo, 0.215, 0.106, 0.028, 0, 0.074, 0.006, -0.24, 0, 0);
      B(hw.charcoal, 0.110, 0.078, 0.008, 0, 0.078, 0.020, -0.24, 0, 0);
      B(hw.greyLight, 0.024, 0.024, 0.010, -0.078, 0.080, 0.020, -0.24, 0, 0);
      B(hw.greyLight, 0.024, 0.018, 0.010, 0.078, 0.080, 0.020, -0.24, 0, 0);
      L(0.010, 0.010, 0.008, 0.072, 0.108, 0.016, -0.24, 0, 0);
      break;
    }

    case "GB": {
      // Classic DMG-01 warm-grey vertical brick + olive-green LCD + burgundy A/B buttons + red LED (60 tris)
      B(hw.acrylic, 0.10, 0.012, 0.09, 0, 0.006, 0);
      B(hw.snesGrey, 0.128, 0.205, 0.038, 0, 0.112, 0.004, -0.18, 0, 0);
      B(hw.greyMid, 0.104, 0.082, 0.008, 0, 0.156, 0.018, -0.18, 0, 0);
      B(hw.lcdOlive, 0.072, 0.064, 0.008, 0.004, 0.156, 0.022, -0.18, 0, 0);
      B(hw.blackMatte, 0.026, 0.026, 0.010, -0.036, 0.072, 0.028, -0.18, 0, 0);
      B(hw.burgundy, 0.018, 0.018, 0.012, 0.022, 0.068, 0.028, -0.18, 0, 0);
      B(hw.burgundy, 0.018, 0.018, 0.012, 0.044, 0.082, 0.026, -0.18, 0, 0);
      L(0.008, 0.008, 0.008, -0.038, 0.162, 0.022, -0.18, 0, 0);
      break;
    }

    case "SWITCH": {
      // Iconic matte-black dock + tablet screen + Neon Blue (L) & Neon Red (R) Joy-Cons + green LED (60 tris)
      B(hw.blackMatte, 0.168, 0.105, 0.062, 0, 0.0525, 0);
      B(hw.lcdDark, 0.152, 0.118, 0.018, 0, 0.084, -0.004);
      B(hw.neonBlue, 0.036, 0.118, 0.022, -0.094, 0.084, -0.004);
      B(hw.neonRed, 0.036, 0.118, 0.022, 0.094, 0.084, -0.004);
      L(0.010, 0.008, 0.008, -0.068, 0.024, 0.033);
      break;
    }

    case "WIIU": {
      // Glossy black rounded console base + propped Wii U GamePad with wide screen + blue LED (60 tris)
      B(hw.blackGloss, 0.195, 0.038, 0.18, 0, 0.019, -0.02);
      B(hw.blackGloss, 0.228, 0.116, 0.022, 0, 0.086, 0.052, -0.26, 0, 0);
      B(hw.lcdDark, 0.132, 0.078, 0.008, 0, 0.088, 0.062, -0.26, 0, 0);
      B(hw.greyLight, 0.016, 0.016, 0.012, -0.088, 0.106, 0.062, -0.26, 0, 0);
      B(hw.greyLight, 0.016, 0.016, 0.012, 0.088, 0.106, 0.062, -0.26, 0, 0);
      L(0.012, 0.008, 0.008, -0.072, 0.024, 0.072);
      break;
    }

    case "WII": {
      // Slim glossy white vertical tower leaning subtly on silver stand + luminous blue disc slot glow (48 tris)
      B(hw.silver, 0.11, 0.016, 0.16, 0, 0.008, 0);
      B(hw.whiteGloss, 0.048, 0.235, 0.165, 0.004, 0.128, 0, 0, 0, -0.10);
      B(hw.greyLight, 0.008, 0.18, 0.012, -0.010, 0.13, 0.082, 0, 0, -0.10);
      L(0.007, 0.125, 0.010, 0.014, 0.145, 0.084, 0, 0, -0.10);
      group.rotation.y = 0.16;
      break;
    }

    case "GC": {
      // Unmistakable Indigo Purple cube + charcoal lid + pale grey 4-port front face + amber LED (60 tris)
      B(hw.gcIndigo, 0.168, 0.132, 0.162, 0, 0.066, 0);
      B(hw.greyLight, 0.154, 0.064, 0.012, 0, 0.042, 0.082);
      B(hw.charcoal, 0.108, 0.012, 0.108, 0, 0.136, -0.004);
      // 4 dark controller port strip + handle hint
      B(hw.blackMatte, 0.124, 0.018, 0.008, 0, 0.028, 0.088);
      B(hw.gcIndigo, 0.11, 0.016, 0.022, 0, 0.112, -0.092);
      L(0.016, 0.010, 0.014, 0, 0.137, 0.056);
      group.rotation.y = -0.14;
      break;
    }

    case "N64": {
      // Curved charcoal organic body + front twin humps + inserted grey cart + red LED (60 tris)
      B(hw.charcoal, 0.235, 0.058, 0.175, 0, 0.029, 0);
      B(hw.charcoal, 0.072, 0.048, 0.050, -0.078, 0.024, 0.096);
      B(hw.charcoal, 0.072, 0.048, 0.050, 0.078, 0.024, 0.096);
      B(hw.greyLight, 0.116, 0.086, 0.024, 0, 0.094, -0.015);
      B(hw.blackMatte, 0.128, 0.020, 0.010, 0, 0.022, 0.090);
      L(0.012, 0.010, 0.010, 0, 0.046, 0.090);
      break;
    }

    case "SNES": {
      // Warm light-grey chassis + purple sliding switches & trim + inserted SNES cartridge + red LED (60 tris)
      B(hw.snesGrey, 0.228, 0.056, 0.195, 0, 0.036, 0.005, 0.18, 0, 0);
      B(hw.snesPurple, 0.140, 0.012, 0.058, 0, 0.068, 0.044, 0.18, 0, 0);
      B(hw.snesPurple, 0.026, 0.016, 0.032, -0.068, 0.072, 0.048, 0.18, 0, 0);
      B(hw.snesPurple, 0.026, 0.016, 0.032, 0.068, 0.072, 0.048, 0.18, 0, 0);
      B(hw.greyLight, 0.132, 0.064, 0.024, 0, 0.098, -0.028, 0.18, 0, 0);
      L(0.012, 0.008, 0.008, -0.086, 0.040, 0.098, 0.18, 0, 0);
      break;
    }

    case "NES": {
      // Two-tone light/dark grey crisp box + iconic vertical black vent stripe + red power LED (60 tris)
      B(hw.greyMid, 0.232, 0.034, 0.185, 0, 0.017, 0);
      B(hw.greyLight, 0.238, 0.050, 0.190, 0, 0.058, 0);
      B(hw.blackMatte, 0.042, 0.086, 0.194, 0.072, 0.044, 0.001);
      B(hw.charcoal, 0.140, 0.006, 0.010, -0.032, 0.060, 0.096);
      B(hw.blackMatte, 0.052, 0.022, 0.008, 0.018, 0.022, 0.094);
      L(0.010, 0.008, 0.008, -0.092, 0.022, 0.094);
      break;
    }

    case "PC": {
      // Minimalist matte-black glass mini-ITX tower + subtle internal silhouette + warm amber power accent (60 tris)
      B(hw.blackMatte, 0.148, 0.305, 0.205, 0, 0.156, 0);
      B(hw.charcoal, 0.152, 0.016, 0.208, 0, 0.312, 0);
      B(hw.smokedGlass, 0.010, 0.250, 0.165, -0.076, 0.160, 0);
      B(hw.amberAccent, 0.008, 0.185, 0.008, -0.046, 0.162, 0.104);
      L(0.018, 0.012, 0.008, 0.044, 0.278, 0.104);
      group.rotation.y = -0.26;
      break;
    }

    case "XBSX": {
      // Iconic matte obsidian vertical monolith + emerald top grille glow + white nexus LED (48 tris)
      B(hw.blackMatte, 0.132, 0.305, 0.132, 0, 0.156, 0);
      B(hw.charcoal, 0.120, 0.010, 0.120, 0, 0.005, 0);
      B(hw.emeraldJewel, 0.106, 0.008, 0.106, 0, 0.310, 0);
      L(0.018, 0.018, 0.008, -0.040, 0.268, 0.068);
      group.rotation.y = -0.20;
      break;
    }

    case "XONE": {
      // Two-tone sleek matte/gloss black horizontal VCR-style deck + glowing white Xbox power LED (48 tris)
      B(hw.blackMatte, 0.275, 0.066, 0.195, 0, 0.033, 0);
      B(hw.blackGloss, 0.132, 0.068, 0.197, -0.070, 0.034, 0);
      B(hw.charcoal, 0.128, 0.008, 0.155, 0.068, 0.068, 0);
      L(0.016, 0.016, 0.008, 0.105, 0.036, 0.100);
      break;
    }

    case "X360": {
      // Pearl-white concave vertical tower + brushed silver disc bezel + iconic green Ring-of-Light LED (60 tris)
      B(hw.whiteGloss, 0.072, 0.275, 0.185, 0, 0.138, 0);
      B(hw.greyMid, 0.066, 0.022, 0.165, 0, 0.282, 0);
      B(hw.silver, 0.018, 0.145, 0.012, -0.016, 0.185, 0.094);
      B(hw.whiteMatte, 0.022, 0.056, 0.010, 0.018, 0.078, 0.094);
      L(0.024, 0.024, 0.010, 0.012, 0.126, 0.095);
      group.rotation.y = -0.18;
      break;
    }

    case "XBOX": {
      // Chunky black original Xbox + raised X-embossed top ridge + emerald green jewel + power LED (60 tris)
      B(hw.blackMatte, 0.258, 0.076, 0.198, 0, 0.044, 0.004, 0.22, 0, 0);
      B(hw.charcoal, 0.210, 0.012, 0.028, 0, 0.088, 0.002, 0.22, 0.62, 0);
      B(hw.charcoal, 0.210, 0.012, 0.028, 0, 0.088, 0.002, 0.22, -0.62, 0);
      B(hw.emeraldJewel, 0.056, 0.016, 0.056, 0, 0.092, 0.002, 0.22, 0, 0);
      L(0.018, 0.014, 0.008, -0.095, 0.032, 0.104, 0.22, 0, 0);
      break;
    }

    case "DC": {
      // Compact pearl-white Sega Dreamcast + angled grey front bevel + orange swirl badge + orange LED (60 tris)
      B(hw.whiteGloss, 0.196, 0.064, 0.192, 0, 0.038, 0.004, 0.24, 0, 0);
      B(hw.greyLight, 0.182, 0.028, 0.018, 0, 0.024, 0.098, 0.24, 0, 0);
      B(hw.whiteMatte, 0.118, 0.010, 0.118, 0, 0.074, -0.004, 0.24, 0, 0);
      B(hw.orange, 0.034, 0.010, 0.034, 0, 0.080, 0.008, 0.24, 0.78, 0);
      L(0.014, 0.010, 0.010, 0.070, 0.052, 0.094, 0.24, 0, 0);
      break;
    }

    case "MD": {
      // Iconic black Mega Drive Model 1 + signature circular ring + crimson 16-BIT stripe + tall cart (64 tris)
      B(hw.blackMatte, 0.275, 0.048, 0.205, 0, 0.034, 0.005, 0.24, 0, 0);
      C(hw.charcoal, 0.068, 0.072, 0.014, 8, -0.015, 0.064, 0.002, 0.24, 0, 0);
      B(hw.crimson, 0.110, 0.008, 0.018, 0.072, 0.060, 0.058, 0.24, 0, 0);
      B(hw.blackGloss, 0.116, 0.076, 0.022, -0.015, 0.098, -0.020, 0.24, 0, 0);
      L(0.012, 0.008, 0.008, -0.096, 0.048, 0.088, 0.24, 0, 0);
      break;
    }

    default: {
      B(hw.charcoal, 0.20, 0.06, 0.16, 0, 0.03, 0);
      L(0.016, 0.008, 0.008, 0.06, 0.03, 0.082);
    }
  }

  const bodyTris = collector.flushInto(group, ownedResources.geos);
  const ledTris = ledCollector.flushInto(group, ownedResources.geos);

  // Auto-ground every console cleanly onto Y = 0 so tilted silhouettes never clip shelves
  group.updateMatrixWorld(true);
  const localBox = new T.Box3().setFromObject(group);
  if (Number.isFinite(localBox.min.y) && Math.abs(localBox.min.y) > 0.0005) {
    group.position.y -= localBox.min.y;
  }

  return {
    group,
    ledMat,
    triangleCount: bodyTris + ledTris,
  };
}

/* ============================================================================
 * 6. INTERACTIVE WALL-MOUNTED OLED TV (1280x720 CANVAS TEXTURE)
 * ============================================================================ */

const TIER_ROWS = [
  { key: "S+", label: "S+", barStart: "#d99d3b", barEnd: "#ffe49e", badgeBg: "#4a3514", badgeFg: "#ffe5a1" },
  { key: "S", label: "S", barStart: "#c88d32", barEnd: "#f3cf7c", badgeBg: "#3d2c13", badgeFg: "#f7d788" },
  { key: "A+", label: "A+", barStart: "#b68034", barEnd: "#e3be72", badgeBg: "#332615", badgeFg: "#ebd094" },
  { key: "A", label: "A", barStart: "#9f7234", barEnd: "#cfa865", badgeBg: "#2b2216", badgeFg: "#dcc087" },
  { key: "B", label: "B", barStart: "#7b6641", barEnd: "#b09668", badgeBg: "#24211b", badgeFg: "#c7b694" },
  { key: "C", label: "C", barStart: "#5f5547", barEnd: "#8a7c68", badgeBg: "#1f1d1a", badgeFg: "#a69c8b" },
  { key: "D", label: "D", barStart: "#573d36", barEnd: "#845d51", badgeBg: "#241918", badgeFg: "#c49689" },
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
  if (game.platform) {
    return String(game.platform).toUpperCase() === target;
  }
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

function truncateText(ctx, text, maxW) {
  const str = String(text || "");
  if (ctx.measureText(str).width <= maxW) return str;
  let out = str;
  while (out.length > 2 && ctx.measureText(`${out}…`).width > maxW) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function drawImageContain(ctx, img, x, y, maxW, maxH) {
  const iw = img.naturalWidth || img.width || 100;
  const ih = img.naturalHeight || img.height || 100;
  const sc = Math.min(maxW / iw, maxH / ih);
  const dw = iw * sc;
  const dh = ih * sc;
  ctx.drawImage(img, x + (maxW - dw) / 2, y + (maxH - dh) / 2, dw, dh);
}

function drawImageCover(ctx, img, x, y, w, h) {
  const iw = img.naturalWidth || img.width || 100;
  const ih = img.naturalHeight || img.height || 100;
  const sc = Math.max(w / iw, h / ih);
  const dw = iw * sc;
  const dh = ih * sc;
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 7);
  ctx.clip();
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
}

function drawFallbackEmblem(ctx, spec, x, y, w, h) {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 10);
  const bg = ctx.createLinearGradient(x, y, x + w, y + h);
  bg.addColorStop(0, "rgba(255,255,255,0.08)");
  bg.addColorStop(1, "rgba(255,255,255,0.02)");
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = spec.ledHex || "#e2ba6d";
  ctx.lineWidth = 2;
  ctx.stroke();

  if (spec.code === "DC") {
    // Iconic Dreamcast orange swirl emblem
    const cx = x + 36;
    const cy = y + h / 2;
    ctx.strokeStyle = "#f26b1d";
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 3.4; a += 0.25) {
      const r = 3 + a * 2.1;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = "#f4efe4";
    ctx.font = '700 22px "Exo 2", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("Dreamcast", x + 68, cy + 1);
  } else if (spec.code === "MD") {
    ctx.fillStyle = "#f4efe4";
    ctx.font = '800 22px "Barlow Condensed", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("MEGA DRIVE", x + w / 2, y + h * 0.40);
    ctx.fillStyle = "#e03131";
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText("16-BIT", x + w / 2, y + h * 0.72);
  } else {
    ctx.fillStyle = "#f5ead4";
    ctx.font = '800 28px "Exo 2", "JetBrains Mono", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(spec.code, x + w / 2, y + h / 2 + 1);
  }
  ctx.restore();
}

function createOledTvController(T, F, ownedResources) {
  const W = 1280;
  const H = 720;
  let canvas = null;
  let tex = null;

  if (typeof document !== "undefined") {
    canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    tex = new T.CanvasTexture(canvas);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 8;
    ownedResources.texs.push(tex);
  }

  // Subtle matte cinema glow (NEVER blown out white!)
  const mat = new T.MeshStandardMaterial({
    map: tex,
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.74,
    roughness: 0.28,
    metalness: 0.04,
    envMapIntensity: 0.16,
  });
  ownedResources.mats.push(mat);

  const imgCache = new Map();
  let disposed = false;
  let repaintScheduled = false;
  let currentState = {
    profile: null,
    stats: null,
    games: [],
    ownedSet: new Set(),
    selectedCode: null,
    editMode: false,
  };

  function requestAsset(url) {
    if (!url || typeof Image === "undefined") return null;
    const entry = imgCache.get(url);
    if (entry) return entry.img || null;
    const rec = { status: "loading", img: null };
    imgCache.set(url, rec);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (disposed) return;
      rec.status = "ok";
      rec.img = img;
      scheduleRepaint();
    };
    img.onerror = () => {
      rec.status = "err";
    };
    img.src = url;
    return null;
  }

  function scheduleRepaint() {
    if (disposed || repaintScheduled) return;
    repaintScheduled = true;
    const flush = () => {
      repaintScheduled = false;
      if (!disposed) paint();
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(flush);
    else setTimeout(flush, 16);
  }

  function drawCinemaBackdrop(ctx, accentHex) {
    // Deep matte obsidian OLED canvas
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#101216");
    bg.addColorStop(0.55, "#0b0d11");
    bg.addColorStop(1, "#090a0d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle warm 2600K ambient cinema vignette glow in upper-left
    const glow = ctx.createRadialGradient(220, 120, 20, 220, 120, 560);
    glow.addColorStop(0, "rgba(229, 183, 105, 0.08)");
    glow.addColorStop(1, "rgba(229, 183, 105, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    if (accentHex) {
      const cg = ctx.createRadialGradient(W - 180, 110, 20, W - 180, 110, 440);
      cg.addColorStop(0, "rgba(232, 192, 118, 0.07)");
      cg.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = cg;
      ctx.fillRect(0, 0, W, H);
    }

    // Hairline champagne-brass inner frame
    ctx.strokeStyle = "rgba(218, 178, 104, 0.24)";
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 18, W - 40, H - 36);
  }

  function drawBottomBar(ctx, text, highlight = false) {
    ctx.strokeStyle = "rgba(218, 178, 104, 0.22)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(46, H - 62);
    ctx.lineTo(W - 46, H - 62);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = highlight ? "#f5cf7d" : "#bfa370";
    ctx.font = '700 17px "JetBrains Mono", monospace';
    ctx.fillText(text, W / 2, H - 38);
  }

  function paintGlobalMode(ctx) {
    const { profile, stats, games, ownedSet, editMode } = currentState;
    drawCinemaBackdrop(ctx, null);

    // Top Header Bar
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#e8c47a";
    ctx.font = '400 38px "DM Serif Display", Georgia, serif';
    ctx.fillText("DOMINARIA", 48, 72);

    ctx.fillStyle = "#a99268";
    ctx.font = '700 17px "JetBrains Mono", monospace';
    ctx.fillText("·  DIARIO 50/50", 268, 69);

    // Right status badges
    const userLabel = profile
      ? (profile.display_name || profile.username || "SOCIO").toUpperCase()
      : "INVITADO";
    const ownedLabel = `${ownedSet.size}/26 CONSOLAS`;

    ctx.textAlign = "right";
    ctx.fillStyle = "#f2e7d0";
    ctx.font = '700 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(userLabel, W - 52, 58);

    ctx.fillStyle = "#c9a55e";
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillText(`HDMI · GLOBAL   ·   ${ownedLabel}`, W - 52, 82);

    // Header divider
    ctx.strokeStyle = "rgba(218, 178, 104, 0.26)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(48, 100);
    ctx.lineTo(W - 48, 100);
    ctx.stroke();

    // Compute resilient metrics from stats + games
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

    // Guest welcome state when no profile AND no games
    if (!profile && gameList.length === 0) {
      drawRoundedRect(ctx, 110, 178, W - 220, 390, 18);
      ctx.fillStyle = "rgba(255, 246, 224, 0.03)";
      ctx.fill();
      ctx.strokeStyle = "rgba(218, 178, 104, 0.28)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = "#e8c47a";
      ctx.font = '700 17px "JetBrains Mono", monospace';
      ctx.fillText("SALÓN DEL COLECCIONISTA · 26 SISTEMAS", W / 2, 246);

      ctx.fillStyle = "#f4ebd7";
      ctx.font = '400 46px "DM Serif Display", Georgia, serif';
      ctx.fillText("Tu Diario 50/50 & Tier List en vivo", W / 2, 314);

      ctx.fillStyle = "#b8ae9c";
      ctx.font = '400 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("Elige una tarjeta de socio en el Mostrador para iluminar tus consolas,", W / 2, 378);
      ctx.fillText("ver tu media 50% Objetivo / 50% Subjetivo y explorar tus mejores juegos.", W / 2, 414);

      ctx.fillStyle = "#d9b163";
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillText("▸ HAZ CLIC EN CUALQUIER HUECO DEL MUEBLE PARA COLOCAR UNA CONSOLA", W / 2, 496);

      drawBottomBar(
        ctx,
        editMode
          ? "MODO ORGANIZAR ACTIVO · CLIC EN CUALQUIER HUECO PARA PONER O QUITAR CONSOLAS"
          : "CLIC EN UNA CONSOLA DEL MUEBLE PARA VER SUS MEJORES JUEGOS",
        editMode
      );
      return;
    }

    // LEFT COLUMN: Global 50/50 Average + Obj/Sub Split + KPIs
    const lx = 48;
    const lw = 382;
    drawRoundedRect(ctx, lx, 122, lw, 514, 14);
    ctx.fillStyle = "rgba(255, 245, 225, 0.032)";
    ctx.fill();
    ctx.strokeStyle = "rgba(218, 178, 104, 0.22)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#bfa370";
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.fillText("MEDIA GLOBAL 50/50", lx + 26, 158);

    const overallTier = scoreToExactTier(avgFinal, F);
    ctx.fillStyle = "#f5d78e";
    ctx.font = '400 84px "DM Serif Display", Georgia, serif';
    ctx.fillText(avgFinal != null ? avgFinal.toFixed(1) : "—", lx + 24, 242);

    if (overallTier) {
      drawRoundedRect(ctx, lx + lw - 104, 174, 78, 48, 10);
      ctx.fillStyle = "rgba(232, 196, 122, 0.16)";
      ctx.fill();
      ctx.strokeStyle = "#e8c47a";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffe5a3";
      ctx.font = '800 26px "JetBrains Mono", monospace';
      ctx.fillText(overallTier, lx + lw - 65, 199);
      ctx.textBaseline = "alphabetic";
    }

    // Objective 50% vs Subjective 50% horizontal gauges
    const drawSplitGauge = (label, val, y, c0, c1) => {
      ctx.textAlign = "left";
      ctx.fillStyle = "#b9ae9a";
      ctx.font = '600 14px "JetBrains Mono", monospace';
      ctx.fillText(label, lx + 26, y);
      ctx.textAlign = "right";
      ctx.fillStyle = "#f2e8d4";
      ctx.font = '700 16px "JetBrains Mono", monospace';
      ctx.fillText(val != null ? val.toFixed(1) : "—", lx + lw - 26, y);

      const bx = lx + 26;
      const bw = lw - 52;
      const by = y + 10;
      drawRoundedRect(ctx, bx, by, bw, 12, 6);
      ctx.fillStyle = "rgba(255,255,255,0.07)";
      ctx.fill();
      if (val != null && val > 0) {
        const fw = Math.max(10, (Math.min(100, val) / 100) * bw);
        drawRoundedRect(ctx, bx, by, fw, 12, 6);
        const gr = ctx.createLinearGradient(bx, 0, bx + fw, 0);
        gr.addColorStop(0, c0);
        gr.addColorStop(1, c1);
        ctx.fillStyle = gr;
        ctx.fill();
      }
    };

    drawSplitGauge("OBJETIVO · 50%", avgObj, 286, "#b48132", "#f0cb78");
    drawSplitGauge("SUBJETIVO · 50%", avgSub, 344, "#b86b3a", "#f2b272");

    // 3 KPI Tiles: Juegos · Completados · Horas
    const kpis = [
      { label: "JUEGOS", val: String(totalGames) },
      { label: "COMPLET.", val: String(completedGames) },
      { label: "HORAS", val: totalHours > 0 ? `${Math.round(totalHours)}h` : "—" },
    ];
    const tileW = (lw - 52 - 16) / 3;
    kpis.forEach((k, i) => {
      const tx = lx + 26 + i * (tileW + 8);
      const ty = 402;
      drawRoundedRect(ctx, tx, ty, tileW, 92, 10);
      ctx.fillStyle = "rgba(255,255,255,0.035)";
      ctx.fill();
      ctx.strokeStyle = "rgba(218, 178, 104, 0.16)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = "#9d8d71";
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillText(k.label, tx + tileW / 2, ty + 28);

      ctx.fillStyle = "#f4ebd7";
      ctx.font = '400 32px "DM Serif Display", Georgia, serif';
      ctx.fillText(k.val, tx + tileW / 2, ty + 70);
    });

    // Top Consoles Mini-Summary at bottom of Left Column
    ctx.textAlign = "left";
    ctx.fillStyle = "#9d8d71";
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText("CONSOLAS PRINCIPALES", lx + 26, 532);

    const topCons = (stats && Array.isArray(stats.consoles) ? stats.consoles : []).slice(0, 3);
    if (topCons.length) {
      topCons.forEach((c, idx) => {
        const y = 558 + idx * 24;
        ctx.textAlign = "left";
        ctx.fillStyle = "#e6dcc8";
        ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(truncateText(ctx, c.platform_name || c.platform, 195), lx + 26, y);
        ctx.textAlign = "right";
        ctx.fillStyle = "#d9b468";
        ctx.font = '700 14px "JetBrains Mono", monospace';
        const avgS = c.avg_final != null ? `★ ${Number(c.avg_final).toFixed(1)}` : "—";
        ctx.fillText(`${c.total_games} · ${avgS}`, lx + lw - 26, y);
      });
    } else {
      ctx.fillStyle = "#7f7668";
      ctx.font = '400 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("Sin consolas valoradas aún", lx + 26, 562);
    }

    // RIGHT COLUMN: VISUAL TIER LIST (S+, S, A+, A, B, C, D)
    const rx = 454;
    const rw = W - rx - 48;
    drawRoundedRect(ctx, rx, 122, rw, 514, 14);
    ctx.fillStyle = "rgba(255, 245, 225, 0.028)";
    ctx.fill();
    ctx.strokeStyle = "rgba(218, 178, 104, 0.22)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#e8c47a";
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.fillText("TIER LIST · DISTRIBUCIÓN 50/50", rx + 26, 158);

    ctx.textAlign = "right";
    ctx.fillStyle = "#9d8d71";
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(`${ratedGames.length} VALORADOS`, rx + rw - 26, 158);

    // Aggregate counts + top game titles per Tier Row
    const rowCounts = Object.fromEntries(TIER_ROWS.map((r) => [r.key, 0]));
    const rowGames = Object.fromEntries(TIER_ROWS.map((r) => [r.key, []]));

    const sortedRated = [...ratedGames].sort((a, b) => (b._final || 0) - (a._final || 0));
    sortedRated.forEach((g) => {
      const exactTier = g.tier || scoreToExactTier(g._final, F);
      const rk = mapTierToRowKey(exactTier);
      if (rk) {
        rowGames[rk].push(g);
      }
    });

    const rawDist = (stats && (stats.tier_distribution || stats.tier_counts)) || null;
    if (rawDist) {
      Object.entries(rawDist).forEach(([k, v]) => {
        const rk = mapTierToRowKey(k);
        if (rk) rowCounts[rk] += Number(v) || 0;
      });
    }
    // Ensure counts are at least as high as actual loaded ratedGames
    TIER_ROWS.forEach((r) => {
      if (rowGames[r.key].length > rowCounts[r.key]) {
        rowCounts[r.key] = rowGames[r.key].length;
      }
    });

    const maxCount = Math.max(1, ...TIER_ROWS.map((r) => rowCounts[r.key]));

    TIER_ROWS.forEach((row, idx) => {
      const count = rowCounts[row.key];
      const topTitles = rowGames[row.key]
        .slice(0, 3)
        .map((g) => g.name || `#${g.game_id}`)
        .join(" · ");

      const ry = 182 + idx * 63;

      // Subtle row band
      drawRoundedRect(ctx, rx + 22, ry, rw - 44, 52, 9);
      ctx.fillStyle = count > 0 ? "rgba(255, 245, 224, 0.036)" : "rgba(255,255,255,0.014)";
      ctx.fill();

      // Tier pill
      drawRoundedRect(ctx, rx + 30, ry + 8, 56, 36, 7);
      ctx.fillStyle = row.badgeBg;
      ctx.fill();
      ctx.strokeStyle = count > 0 ? row.barEnd : "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = count > 0 ? row.badgeFg : "#6f695e";
      ctx.font = '800 20px "JetBrains Mono", monospace';
      ctx.fillText(row.label, rx + 58, ry + 27);

      // Golden bar track + filled bar
      const barX = rx + 100;
      const barMaxW = 225;
      const barY = ry + 18;
      drawRoundedRect(ctx, barX, barY, barMaxW, 16, 6);
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fill();

      if (count > 0) {
        const bw = Math.max(14, (count / maxCount) * barMaxW);
        drawRoundedRect(ctx, barX, barY, bw, 16, 6);
        const gr = ctx.createLinearGradient(barX, 0, barX + bw, 0);
        gr.addColorStop(0, row.barStart);
        gr.addColorStop(1, row.barEnd);
        ctx.fillStyle = gr;
        ctx.fill();
      }

      // Numeric count
      ctx.textAlign = "right";
      ctx.fillStyle = count > 0 ? "#f4dfb0" : "#5e584e";
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillText(String(count), barX + barMaxW + 34, ry + 27);

      // Top game titles in this tier
      ctx.textAlign = "left";
      const titleX = barX + barMaxW + 52;
      const titleMaxW = rx + rw - 38 - titleX;
      if (topTitles) {
        ctx.fillStyle = "#e6dcc8";
        ctx.font = '500 15.5px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(truncateText(ctx, topTitles, titleMaxW), titleX, ry + 27);
      } else {
        ctx.fillStyle = "#565047";
        ctx.font = '400 14px "Plus Jakarta Sans", sans-serif';
        ctx.fillText("—", titleX, ry + 27);
      }
      ctx.textBaseline = "alphabetic";
    });

    drawBottomBar(
      ctx,
      editMode
        ? "MODO ORGANIZAR ACTIVO · CLIC EN CUALQUIER HUECO PARA PONER O QUITAR CONSOLAS"
        : "CLIC EN UNA CONSOLA DEL MUEBLE PARA VER SUS MEJORES JUEGOS",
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
    drawCinemaBackdrop(ctx, spec.accentHex);

    // Filter games belonging to this console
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

    // Header Logo Box (Official SVG when verified available, else crisp typographic emblem)
    const logoX = 48;
    const logoY = 36;
    const logoW = 196;
    const logoH = 74;
    const svgImg = spec.logoPath ? requestAsset(spec.logoPath) : null;

    if (svgImg) {
      if (spec.logoPillBg) {
        drawRoundedRect(ctx, logoX, logoY, logoW, logoH, 10);
        ctx.fillStyle = "#ece7dc";
        ctx.fill();
        drawImageContain(ctx, svgImg, logoX + 14, logoY + 10, logoW - 28, logoH - 20);
      } else {
        drawImageContain(ctx, svgImg, logoX, logoY + 4, logoW, logoH - 8);
      }
    } else {
      drawFallbackEmblem(ctx, spec, logoX, logoY, logoW, logoH);
    }

    // Console Title & Era Metadata
    const hx = logoX + logoW + 26;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#f5ecd8";
    ctx.font = '400 38px "DM Serif Display", Georgia, serif';
    ctx.fillText(spec.name, hx, 74);

    ctx.fillStyle = "#bfa370";
    ctx.font = '600 16px "JetBrains Mono", monospace';
    const ratedWord = ratedConsoleGames.length === 1 ? "JUEGO VALORADO" : "JUEGOS VALORADOS";
    ctx.fillText(
      `${spec.maker.toUpperCase()} · ${spec.year} (${spec.era.toUpperCase()}) · ${ratedConsoleGames.length} ${ratedWord}`,
      hx,
      102
    );

    // Top-Right Channel Indicator + Console 50/50 Average
    const pillW = 248;
    const pillX = W - 48 - pillW;
    drawRoundedRect(ctx, pillX, 34, pillW, 78, 12);
    ctx.fillStyle = "rgba(255, 245, 224, 0.045)";
    ctx.fill();
    ctx.strokeStyle = "rgba(218, 178, 104, 0.30)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Glowing HDMI dot matching console LED
    ctx.beginPath();
    ctx.arc(pillX + 22, 54, 5, 0, Math.PI * 2);
    ctx.fillStyle = spec.ledHex || "#e8c47a";
    ctx.fill();

    ctx.textAlign = "left";
    ctx.fillStyle = "#c9a867";
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.fillText(`HDMI · ${spec.code}`, pillX + 36, 59);

    ctx.fillStyle = "#f4d489";
    ctx.font = '400 34px "DM Serif Display", Georgia, serif';
    ctx.fillText(consoleAvg != null ? consoleAvg.toFixed(1) : "—", pillX + 18, 98);

    ctx.textAlign = "right";
    ctx.fillStyle = "#a89d8a";
    ctx.font = '600 13px "JetBrains Mono", monospace';
    if (consoleObj != null && consoleSub != null) {
      ctx.fillText(`OBJ ${consoleObj.toFixed(0)} · SUB ${consoleSub.toFixed(0)}`, pillX + pillW - 16, 94);
    } else {
      ctx.fillText("MEDIA 50/50", pillX + pillW - 16, 94);
    }

    // Header divider
    ctx.strokeStyle = "rgba(218, 178, 104, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(48, 128);
    ctx.lineTo(W - 48, 128);
    ctx.stroke();

    // Warm Empty State when user has 0 rated games on this console
    if (top5.length === 0) {
      drawRoundedRect(ctx, 110, 198, W - 220, 360, 16);
      ctx.fillStyle = "rgba(255, 245, 224, 0.03)";
      ctx.fill();
      ctx.strokeStyle = "rgba(218, 178, 104, 0.26)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = "#e8c47a";
      ctx.font = '700 16px "JetBrains Mono", monospace';
      ctx.fillText(`CANAL ${spec.code} · DIARIO 50/50`, W / 2, 264);

      ctx.fillStyle = "#f4ebd7";
      ctx.font = '400 38px "DM Serif Display", Georgia, serif';
      ctx.fillText(`Aún no has valorado juegos de ${spec.name}`, W / 2, 330);

      ctx.fillStyle = "#b8ae9c";
      ctx.font = '400 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("Explora sus recomendaciones en la Galería o tu catálogo para añadir tus favoritos.", W / 2, 388);

      if (consoleGames.length > 0) {
        ctx.fillStyle = "#d9b468";
        ctx.font = '600 18px "JetBrains Mono", monospace';
        const wText = consoleGames.length === 1 ? "juego en tu lista sin puntuar" : "juegos en tu lista sin puntuar";
        ctx.fillText(`Tienes ${consoleGames.length} ${wText} en ${spec.name}.`, W / 2, 444);
      }

      drawBottomBar(ctx, "CLIC EN LA PANTALLA PARA VOLVER A LA TIER LIST GLOBAL");
      return;
    }

    // Section Label
    ctx.textAlign = "left";
    ctx.fillStyle = "#c9a55e";
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.fillText(`TOP ${top5.length} MEJOR VALORADOS EN ${spec.name.toUpperCase()}`, 52, 158);

    // TOP 5 Ranked Rows with Cover Thumbnail, Title, Tier Badge, Obj/Sub split & Final 50/50
    top5.forEach((g, idx) => {
      const ry = 176 + idx * 94;
      const rh = 84;
      const rx = 48;
      const rw = W - 96;

      drawRoundedRect(ctx, rx, ry, rw, rh, 12);
      ctx.fillStyle = idx === 0 ? "rgba(232, 196, 122, 0.085)" : "rgba(255, 245, 224, 0.032)";
      ctx.fill();
      ctx.strokeStyle = idx === 0 ? "rgba(232, 196, 122, 0.36)" : "rgba(218, 178, 104, 0.14)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Rank #1..#5
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = idx === 0 ? "#ffe29a" : "#b99c68";
      ctx.font = '800 24px "JetBrains Mono", monospace';
      ctx.fillText(`#${idx + 1}`, rx + 36, ry + rh / 2 + 1);

      // Cover Thumbnail via /api/cover-proxy
      const covX = rx + 70;
      const covY = ry + 6;
      const covW = 54;
      const covH = 72;
      const cUrl = proxiedCoverUrl(g.cover_url);
      const covImg = cUrl ? requestAsset(cUrl) : null;

      if (covImg) {
        drawImageCover(ctx, covImg, covX, covY, covW, covH);
      } else {
        drawRoundedRect(ctx, covX, covY, covW, covH, 7);
        const cg = ctx.createLinearGradient(covX, covY, covX + covW, covY + covH);
        cg.addColorStop(0, "#232833");
        cg.addColorStop(1, "#12151c");
        ctx.fillStyle = cg;
        ctx.fill();
        ctx.fillStyle = "#8a7c64";
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.fillText(spec.code.slice(0, 4), covX + covW / 2, covY + covH / 2);
      }
      drawRoundedRect(ctx, covX, covY, covW, covH, 7);
      ctx.strokeStyle = "rgba(232, 196, 122, 0.35)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Title + Metadata subline
      const tx = covX + covW + 22;
      const rightReserve = 370;
      const titleMaxW = rw - (tx - rx) - rightReserve;

      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "#f5edd9";
      ctx.font = '700 23px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(truncateText(ctx, g.name || `Juego #${g.game_id}`, titleMaxW), tx, ry + 37);

      const metaParts = [];
      if (g.release_year) metaParts.push(String(g.release_year));
      if (g.status) metaParts.push(g.status);
      if (g.hours_played != null && Number(g.hours_played) > 0) {
        metaParts.push(`${Math.round(Number(g.hours_played))}h`);
      }
      ctx.fillStyle = "#9e9484";
      ctx.font = '500 15px "JetBrains Mono", monospace';
      ctx.fillText(metaParts.join("  ·  ") || spec.name, tx, ry + 63);

      // Objective / Subjective 50/50 split
      const splitX = rx + rw - 246;
      ctx.textAlign = "right";
      ctx.fillStyle = "#b9ae9a";
      ctx.font = '600 15px "JetBrains Mono", monospace';
      const oTxt = g.objective_score != null ? Number(g.objective_score).toFixed(0) : "—";
      const sTxt = g.subjective_score != null ? Number(g.subjective_score).toFixed(0) : "—";
      ctx.fillText(`OBJ ${oTxt} · SUB ${sTxt}`, splitX, ry + 48);

      // Tier Badge
      const tier = g.tier || scoreToExactTier(g._final, F) || "—";
      const badgeX = rx + rw - 222;
      drawRoundedRect(ctx, badgeX, ry + 20, 68, 44, 9);
      ctx.fillStyle = idx === 0 ? "rgba(232, 196, 122, 0.22)" : "rgba(218, 178, 104, 0.12)";
      ctx.fill();
      ctx.strokeStyle = "#dfb86b";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffe5a3";
      ctx.font = '800 22px "JetBrains Mono", monospace';
      ctx.fillText(tier, badgeX + 34, ry + 43);

      // Final 50/50 Score
      ctx.textAlign = "right";
      ctx.fillStyle = "#f5d78e";
      ctx.font = '400 38px "DM Serif Display", Georgia, serif';
      ctx.fillText(g._final.toFixed(1), rx + rw - 26, ry + 44);
      ctx.textBaseline = "alphabetic";
    });

    drawBottomBar(
      ctx,
      "CLIC EN LA PANTALLA PARA VOLVER A LA TIER LIST GLOBAL · CLIC EN OTRA CONSOLA PARA CAMBIAR CANAL"
    );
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
      imgCache.clear();
    },
  };
}

/* ============================================================================
 * 7. CUBBY COMPUTATION & CABINET MILLWORK CONSTRUCTION
 * ============================================================================ */

function computeCubbySlots() {
  const slots = [];

  for (let i = 0; i < ALL_26_CONSOLES.length; i++) {
    const spec = ALL_26_CONSOLES[i];
    let xMin = 0;
    let xMax = 0;
    let yMin = 0;
    let yMax = 0;

    if (spec.section === "playstation") {
      const rowBounds = ROW_Y[spec.row];
      yMin = rowBounds.bottom;
      yMax = rowBounds.top;
      xMin = INNER_L_OUT + spec.col * (SIDE_CUBBY_W + DIV_T);
      xMax = xMin + SIDE_CUBBY_W;
    } else if (spec.section === "nintendo_handheld") {
      yMin = ROW_Y[0].bottom;
      yMax = ROW_Y[0].top;
      const cellW = (CENTER_INNER_W - 3 * DIV_T) / 4;
      xMin = CENTER_L_IN + spec.col * (cellW + DIV_T);
      xMax = xMin + cellW;
    } else if (spec.section === "nintendo_home") {
      yMin = ROW_Y[3].bottom;
      yMax = ROW_Y[3].top;
      const cellW = (CENTER_INNER_W - 6 * DIV_THIN) / 7;
      xMin = CENTER_L_IN + spec.col * (cellW + DIV_THIN);
      xMax = xMin + cellW;
    } else if (spec.section === "xbox_pc_sega") {
      const rowBounds = ROW_Y[spec.row];
      yMin = rowBounds.bottom;
      yMax = rowBounds.top;
      if (spec.centered) {
        const cx = (INNER_R_IN + INNER_R_OUT) / 2;
        xMin = cx - SIDE_CUBBY_W / 2;
        xMax = cx + SIDE_CUBBY_W / 2;
      } else {
        xMin = INNER_R_IN + spec.col * (SIDE_CUBBY_W + DIV_T);
        xMax = xMin + SIDE_CUBBY_W;
      }
    }

    slots.push({
      index: i,
      spec,
      xMin,
      xMax,
      yMin,
      yMax,
      cx: (xMin + xMax) / 2,
      cy: (yMin + yMax) / 2,
      w: xMax - xMin,
      h: yMax - yMin,
      zMin: CAB_BACK_Z,
      zMax: CAB_FRONT_Z,
    });
  }

  return slots;
}

function buildCubbyOutlineGeo(T, w, h) {
  // 4 thin framing strips merged into 1 lightweight 48-tri border mesh (no GL lineWidth limitations!)
  const t = 0.008;
  const d = 0.006;
  const g1 = normalizeForMerge(new T.BoxGeometry(w, t, d).translate(0, h / 2 - t / 2, 0));
  const g2 = normalizeForMerge(new T.BoxGeometry(w, t, d).translate(0, -h / 2 + t / 2, 0));
  const g3 = normalizeForMerge(new T.BoxGeometry(t, h - 2 * t, d).translate(-w / 2 + t / 2, 0, 0));
  const g4 = normalizeForMerge(new T.BoxGeometry(t, h - 2 * t, d).translate(w / 2 - t / 2, 0, 0));
  const merged = mergeGeometries([g1, g2, g3, g4], false);
  g1.dispose();
  g2.dispose();
  g3.dispose();
  g4.dispose();
  return merged;
}

/* ============================================================================
 * 8. MAIN EXPORT: createConsoleWall({ THREE, mats, F })
 * ============================================================================ */

export function createConsoleWall({ THREE, mats, F } = {}) {
  const T = THREE || THREE_DEFAULT;
  const group = new T.Group();
  group.name = "ConsoleMediaWall26";

  const ownedResources = { geos: [], mats: [], texs: [] };
  const palette = resolveMaterials(T, mats, ownedResources);
  const labelAtlas = createBrassLabelAtlas(T, ownedResources);
  const tvCtrl = createOledTvController(T, F, ownedResources);

  /* -------------------------------------------------------------------------
   * A. MERGED BESPOKE DARK-WALNUT MEDIA WALL CABINETRY
   * ------------------------------------------------------------------------- */
  const cab = makeGeoCollector(T);
  const midZ = (CAB_BACK_Z + CAB_FRONT_Z) / 2;

  // 1. Full matte-walnut back panel (0.00..0.024)
  cab.addBox(palette.walnutDark, WALL_W, WALL_H - 0.04, CAB_BACK_Z, 0, (WALL_H - 0.04) / 2, CAB_BACK_Z / 2);

  // 2. Warm fluted walnut acoustic panel recessed behind the OLED TV
  const tvNicheH = ROW_Y[1].top - ROW_Y[2].bottom;
  const tvNicheCY = (ROW_Y[1].top + ROW_Y[2].bottom) / 2;
  cab.addBox(palette.walnutFluted, CENTER_INNER_W, tvNicheH, 0.022, 0, tvNicheCY, CAB_BACK_Z + 0.012);

  // 3. Recessed toe-kick plinth resting squarely on Y = 0
  cab.addBox(palette.walnutDark, WALL_W - 0.08, 0.075, 0.35, 0, 0.0375, 0.185);

  // 4. Lower closed credenza cabinet doors (Y in [0.075, 0.414]) with crisp hairline brass pulls
  const credenzaH = BASE_H - 0.075;
  const credenzaCY = 0.075 + credenzaH / 2;
  cab.addBox(palette.walnut, WALL_W, credenzaH, CAB_DEPTH, 0, credenzaCY, midZ);

  const doorCount = 6;
  const doorGap = 0.012;
  const doorW = (WALL_W - 0.10 - (doorCount - 1) * doorGap) / doorCount;
  for (let d = 0; d < doorCount; d++) {
    const dx = -WALL_W / 2 + 0.05 + doorW / 2 + d * (doorW + doorGap);
    cab.addBox(palette.walnutDark, doorW, credenzaH - 0.036, 0.016, dx, credenzaCY, CAB_FRONT_Z + 0.006);
    cab.addBox(palette.brassAged, 0.12, 0.009, 0.012, dx, BASE_H - 0.052, CAB_FRONT_Z + 0.017);
  }

  // 5. Outer vertical stiles & main center-bay vertical stiles (full cabinet height above base)
  const colSpanH = ROW_Y[0].top - BASE_H;
  const colSpanCY = BASE_H + colSpanH / 2;
  cab.addBox(palette.walnut, BOARD_T, colSpanH, CAB_DEPTH, -OUTER_X + BOARD_T / 2, colSpanCY, midZ);
  cab.addBox(palette.walnut, BOARD_T, colSpanH, CAB_DEPTH, OUTER_X - BOARD_T / 2, colSpanCY, midZ);
  cab.addBox(palette.walnut, BOARD_T, colSpanH, CAB_DEPTH, CENTER_L_IN - BOARD_T / 2, colSpanCY, midZ);
  cab.addBox(palette.walnut, BOARD_T, colSpanH, CAB_DEPTH, CENTER_R_IN + BOARD_T / 2, colSpanCY, midZ);

  // 6. Continuous horizontal museum shelf rails
  // Bottom deck above credenza (y = 0.414..0.440)
  cab.addBox(palette.walnut, WALL_W + 0.01, BOARD_T, WALL_D - 0.01, 0, BASE_H + BOARD_T / 2, (WALL_D - 0.01) / 2);
  // Lower continuous rail above Nintendo Home row (y = 1.005..1.031)
  cab.addBox(palette.walnut, WALL_W, BOARD_T, CAB_DEPTH + 0.008, 0, ROW_Y[3].top + BOARD_T / 2, midZ + 0.004);
  // Upper continuous rail above TV niche (y = 2.209..2.235)
  cab.addBox(palette.walnut, WALL_W, BOARD_T, CAB_DEPTH + 0.008, 0, ROW_Y[1].top + BOARD_T / 2, midZ + 0.004);
  // Crown cornice top cap (y = 2.800..2.845, depth <= 0.436m)
  cab.addBox(palette.walnut, WALL_W + 0.02, 0.045, WALL_D - 0.010, 0, ROW_Y[0].top + 0.0225, (WALL_D - 0.010) / 2);
  // Hairline brushed-brass cornice fillet (fits strictly within 0.440m envelope)
  cab.addBox(palette.brass, WALL_W + 0.01, 0.009, 0.006, 0, ROW_Y[0].top + 0.006, WALL_D - 0.006);
  // Subtle brass inlay fillet along credenza shelf front
  cab.addBox(palette.brassAged, WALL_W - 0.04, 0.006, 0.006, 0, BASE_H + 0.004, WALL_D - 0.010);

  // Mid horizontal shelf in Left & Right columns (aligned with TV horizontal equator Y = 1.620!)
  const midShelfY = ROW_Y[2].top + BOARD_T / 2;
  const leftColCX = (INNER_L_OUT + INNER_L_IN) / 2;
  const rightColCX = (INNER_R_IN + INNER_R_OUT) / 2;
  cab.addBox(palette.walnut, SIDE_INNER_W, BOARD_T, CAB_DEPTH, leftColCX, midShelfY, midZ);
  cab.addBox(palette.walnut, SIDE_INNER_W, BOARD_T, CAB_DEPTH, rightColCX, midShelfY, midZ);

  // 7. Interior vertical dividers
  // Left Column vertical center divider across all 4 rows
  const leftDivX = INNER_L_OUT + SIDE_CUBBY_W + DIV_T / 2;
  ROW_Y.forEach((rb) => {
    cab.addBox(palette.walnut, DIV_T, rb.top - rb.bottom, CAB_DEPTH - 0.016, leftDivX, (rb.top + rb.bottom) / 2, midZ - 0.008);
  });

  // Right Column vertical center divider across top 3 rows + twin symmetric framing dividers for centered MD in bottom row
  const rightDivX = INNER_R_IN + SIDE_CUBBY_W + DIV_T / 2;
  for (let r = 0; r < 3; r++) {
    const rb = ROW_Y[r];
    cab.addBox(palette.walnut, DIV_T, rb.top - rb.bottom, CAB_DEPTH - 0.016, rightDivX, (rb.top + rb.bottom) / 2, midZ - 0.008);
  }
  // Bottom row of Right Column: centered MD cubby flanked by recessed fluted-walnut acoustic end pockets
  const mdRow = ROW_Y[3];
  const mdRowH = mdRow.top - mdRow.bottom;
  const mdRowCY = (mdRow.top + mdRow.bottom) / 2;
  const mdLeftX = rightColCX - SIDE_CUBBY_W / 2;
  const mdRightX = rightColCX + SIDE_CUBBY_W / 2;
  cab.addBox(palette.walnut, DIV_T, mdRowH, CAB_DEPTH - 0.012, mdLeftX - DIV_T / 2, mdRowCY, midZ - 0.006);
  cab.addBox(palette.walnut, DIV_T, mdRowH, CAB_DEPTH - 0.012, mdRightX + DIV_T / 2, mdRowCY, midZ - 0.006);
  const pocketW = (SIDE_INNER_W - SIDE_CUBBY_W - 2 * DIV_T) / 2;
  if (pocketW > 0.02) {
    cab.addBox(palette.walnutFluted, pocketW, mdRowH - 0.01, 0.036, INNER_R_IN + pocketW / 2, mdRowCY, CAB_FRONT_Z - 0.05);
    cab.addBox(palette.walnutFluted, pocketW, mdRowH - 0.01, 0.036, INNER_R_OUT - pocketW / 2, mdRowCY, CAB_FRONT_Z - 0.05);
  }

  // Top Center (4 Nintendo Handhelds -> 3 dividers)
  const topCellW = (CENTER_INNER_W - 3 * DIV_T) / 4;
  for (let c = 1; c < 4; c++) {
    const dx = CENTER_L_IN + c * topCellW + (c - 0.5) * DIV_T;
    const rb = ROW_Y[0];
    cab.addBox(palette.walnut, DIV_T, rb.top - rb.bottom, CAB_DEPTH - 0.016, dx, (rb.top + rb.bottom) / 2, midZ - 0.008);
  }

  // Bottom Center (7 Nintendo Home -> 6 dividers)
  const botCellW = (CENTER_INNER_W - 6 * DIV_THIN) / 7;
  for (let c = 1; c < 7; c++) {
    const dx = CENTER_L_IN + c * botCellW + (c - 0.5) * DIV_THIN;
    const rb = ROW_Y[3];
    cab.addBox(palette.walnut, DIV_THIN, rb.top - rb.bottom, CAB_DEPTH - 0.016, dx, (rb.top + rb.bottom) / 2, midZ - 0.008);
  }

  // 8. Wall-Mounted Flatscreen OLED TV Chassis & Slim Brushed Dark Metal Frame
  const tvMountZ = CAB_BACK_Z + 0.056;
  // Wall VESA bracket stem (hidden behind screen)
  cab.addBox(palette.darkMetal, 0.42, 0.24, 0.052, 0, TV_CENTER_Y, CAB_BACK_Z + 0.030);
  // Ultra-thin OLED body
  cab.addBox(palette.darkMetal, TV_BEZEL_W, TV_BEZEL_H, 0.034, 0, TV_CENTER_Y, tvMountZ + 0.017);
  // Micro-thin champagne-brass perimeter hairline accent around OLED frame
  cab.addBox(palette.brassAged, TV_BEZEL_W + 0.006, 0.006, 0.008, 0, TV_CENTER_Y - TV_BEZEL_H / 2 - 0.002, tvMountZ + 0.034);
  cab.addBox(palette.brassAged, TV_BEZEL_W + 0.006, 0.006, 0.008, 0, TV_CENTER_Y + TV_BEZEL_H / 2 + 0.002, tvMountZ + 0.034);

  const cabinetTriangles = cab.flushInto(group, ownedResources.geos);

  /* -------------------------------------------------------------------------
   * B. OLED TV INTERACTIVE SCREEN MESH (1.76m x 1.00m @ X=0, Y=1.62m)
   * ------------------------------------------------------------------------- */
  const tvScreenGeo = new T.PlaneGeometry(TV_SCREEN_W, TV_SCREEN_H);
  ownedResources.geos.push(tvScreenGeo);
  const tvScreenMesh = new T.Mesh(tvScreenGeo, tvCtrl.mat);
  tvScreenMesh.position.set(0, TV_CENTER_Y, tvMountZ + 0.036);
  tvScreenMesh.castShadow = false;
  tvScreenMesh.receiveShadow = false;
  tvScreenMesh.name = "ConsoleWallOLEDScreen";
  tvScreenMesh.userData = {
    isConsoleWallTV: true,
    isConsoleWallPickable: true,
  };
  group.add(tvScreenMesh);

  // Subtle warm LED power dot under bottom-center of TV bezel
  const tvLedGeo = new T.BoxGeometry(0.022, 0.005, 0.005);
  ownedResources.geos.push(tvLedGeo);
  const tvLedMesh = new T.Mesh(tvLedGeo, palette.warmGlow);
  tvLedMesh.position.set(0, TV_CENTER_Y - TV_BEZEL_H / 2 - 0.003, tvMountZ + 0.038);
  tvLedMesh.castShadow = false;
  tvLedMesh.receiveShadow = false;
  group.add(tvLedMesh);

  /* -------------------------------------------------------------------------
   * C. ALL 26 DEDICATED CUBBIES: HITBOXES, BRASS PLATES, GLOW RIMS & CONSOLES
   * ------------------------------------------------------------------------- */
  const slots = computeCubbySlots();
  const pickables = [tvScreenMesh];

  // Shared invisible raycast hitbox material (zero pixel overdraw!)
  const hitboxMat = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });
  ownedResources.mats.push(hitboxMat);

  // Shared contact shadow plane geometry for grounded consoles
  const shadowPlaneGeo = new T.PlaneGeometry(1, 1);
  shadowPlaneGeo.rotateX(-Math.PI / 2);
  ownedResources.geos.push(shadowPlaneGeo);

  // Cache outline border geometries by cubby width/height key
  const outlineGeoCache = new Map();
  const getOutlineGeo = (w, h) => {
    const key = `${w.toFixed(3)}x${h.toFixed(3)}`;
    if (!outlineGeoCache.has(key)) {
      const g = buildCubbyOutlineGeo(T, w, h);
      ownedResources.geos.push(g);
      outlineGeoCache.set(key, g);
    }
    return outlineGeoCache.get(key);
  };

  const cubbyByCode = new Map();
  let totalConsoleTriangles = 0;

  slots.forEach((slot) => {
    const { spec, index, cx, cy, w, h, yMin, yMax } = slot;

    // 1. Clean invisible raycast hitbox covering entire cubby opening
    const hitGeo = new T.BoxGeometry(w - 0.008, h - 0.008, CAB_DEPTH * 0.85);
    ownedResources.geos.push(hitGeo);
    const hitMesh = new T.Mesh(hitGeo, hitboxMat);
    hitMesh.position.set(cx, cy, CAB_BACK_Z + CAB_DEPTH * 0.56);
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

    // 2. Engraved brass micro-label plate mounted at front-center lip of cubby
    const plateW = Math.min(0.145, w * 0.44);
    const plateH = 0.036;
    const plateGeo = labelAtlas.makePlateGeo(index, plateW, plateH);
    const plateMesh = new T.Mesh(plateGeo, labelAtlas.matEmpty);
    plateMesh.position.set(cx, yMin + 0.019, CAB_FRONT_Z - 0.018);
    plateMesh.rotation.x = -0.34;
    plateMesh.castShadow = false;
    plateMesh.receiveShadow = false;
    group.add(plateMesh);

    // 3. Subtle warm under-shelf LED light bar (illuminates when hovered or selected!)
    const stripGeo = new T.BoxGeometry(w - 0.05, 0.008, 0.014);
    ownedResources.geos.push(stripGeo);
    const stripMat = new T.MeshBasicMaterial({
      color: 0xffd185,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    ownedResources.mats.push(stripMat);
    const stripMesh = new T.Mesh(stripGeo, stripMat);
    stripMesh.position.set(cx, yMax - 0.008, CAB_FRONT_Z - 0.042);
    stripMesh.visible = false;
    stripMesh.castShadow = false;
    stripMesh.receiveShadow = false;
    group.add(stripMesh);

    // 4. Subtle warm framing border on cubby edge (visible on hover / editMode / selected)
    const rimGeo = getOutlineGeo(w - 0.014, h - 0.014);
    const rimMat = new T.MeshBasicMaterial({
      color: 0xe8be70,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    ownedResources.mats.push(rimMat);
    const rimMesh = new T.Mesh(rimGeo, rimMat);
    rimMesh.position.set(cx, cy, CAB_FRONT_Z - 0.004);
    rimMesh.visible = false;
    rimMesh.castShadow = false;
    rimMesh.receiveShadow = false;
    group.add(rimMesh);

    // 5. Soft contact shadow decal underneath console
    let contactMesh = null;
    if (palette.contactShadow) {
      contactMesh = new T.Mesh(shadowPlaneGeo, palette.contactShadow);
      const sw = Math.min(w * 0.72, 0.30);
      contactMesh.scale.set(sw, 1, 0.24);
      contactMesh.position.set(cx, yMin + 0.002, CAB_BACK_Z + CAB_DEPTH * 0.46);
      contactMesh.visible = false;
      contactMesh.castShadow = false;
      contactMesh.receiveShadow = false;
      group.add(contactMesh);
    }

    // 6. Ultralight sculpted 3D console model resting inside cubby
    const sculpt = buildConsoleSculpt(T, spec.code, palette.hw, ownedResources);
    totalConsoleTriangles += sculpt.triangleCount;

    const consoleHolder = new T.Group();
    consoleHolder.name = `Console_${spec.code}`;
    consoleHolder.position.set(cx, yMin + 0.003, CAB_BACK_Z + CAB_DEPTH * 0.46);
    consoleHolder.visible = false;
    consoleHolder.add(sculpt.group);
    group.add(consoleHolder);

    cubbyByCode.set(spec.code, {
      slot,
      spec,
      hitMesh,
      plateMesh,
      stripMesh,
      stripMat,
      rimMesh,
      rimMat,
      contactMesh,
      consoleHolder,
      ledMat: sculpt.ledMat,
      triangleCount: sculpt.triangleCount,
      baseY: yMin + 0.003,
      owned: false,
      animT: 0, // 0 = removed/hidden, 1 = seated physically in cubby
      hoverT: 0,
    });
  });

  /* -------------------------------------------------------------------------
   * D. INTERACTIVE STATE, OWNERSHIP, SELECTION, HOVER & ANIMATION LOOP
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
      if (immediate) {
        entry.animT = isNowOwned ? 1 : 0;
        entry.consoleHolder.visible = isNowOwned;
        entry.consoleHolder.scale.setScalar(1);
        entry.consoleHolder.position.y = entry.baseY;
        if (entry.contactMesh) entry.contactMesh.visible = isNowOwned;
      } else if (isNowOwned && entry.animT <= 0.001) {
        // Trigger crisp drop-in animation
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

    // 1. Clicking OLED TV returns to Mode A (Global Tier List)
    if (mesh.userData.isConsoleWallTV) {
      selectConsole(null);
      return { action: "tv_overview" };
    }

    // 2. Clicking one of the 26 console cubbies
    if (mesh.userData.isConsoleCubby) {
      const code = mesh.userData.consoleCode;
      if (!cubbyByCode.has(code)) return null;

      const currentlyOwned = ownedSet.has(code);

      // Empty cubby -> place console physically immediately
      if (!currentlyOwned) {
        const nextOwned = new Set(ownedSet);
        nextOwned.add(code);
        setOwned(nextOwned);
        return { action: "toggle_console", code, owned: true };
      }

      // Owned cubby in Edit Mode -> physically take console off shelf
      if (editMode) {
        const nextOwned = new Set(ownedSet);
        nextOwned.delete(code);
        setOwned(nextOwned);
        return { action: "toggle_console", code, owned: false };
      }

      // Owned cubby in Normal Mode -> illuminate console & tune OLED TV to its channel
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
          // Crisp overshoot-pop settle on place, smooth shrink on remove
          const easeOut = 1 - Math.pow(1 - t, 3);
          const pop = entry.owned ? 1 + Math.sin(t * Math.PI) * 0.08 : easeOut;
          const sc = entry.owned ? Math.max(0.01, easeOut * pop) : Math.max(0.01, easeOut);
          entry.consoleHolder.scale.setScalar(sc);
          entry.consoleHolder.position.y = entry.baseY + (1 - easeOut) * 0.06;
          if (entry.contactMesh) {
            entry.contactMesh.visible = t > 0.25;
          }
        }
      }

      // Smooth hover interpolation
      const isHovered = hoveredCode === code;
      const targetHover = isHovered ? 1 : 0;
      entry.hoverT += (targetHover - entry.hoverT) * Math.min(1, step * 12);

      const isSelected = entry.owned && selectedCode === code;

      // Authentic console power LED pulse when selected, calm standby when owned
      if (isSelected) {
        const pulse = 1.75 + Math.sin(elapsed * 3.4) * 0.35;
        entry.ledMat.emissiveIntensity = pulse;
      } else if (entry.owned) {
        entry.ledMat.emissiveIntensity = 0.38 + entry.hoverT * 0.55;
      } else {
        entry.ledMat.emissiveIntensity = 0.0;
      }

      // Subtle warm under-shelf gallery light strip
      const stripOpacity = isSelected
        ? 0.56 + Math.sin(elapsed * 2.6) * 0.08
        : entry.owned
          ? entry.hoverT * 0.36
          : entry.hoverT * 0.24 + (editMode ? 0.08 : 0);
      entry.stripMat.opacity = stripOpacity;
      entry.stripMesh.visible = stripOpacity > 0.01;

      // Warm cubby framing border on empty hover, editMode, or active selection
      const rimOpacity = isSelected
        ? 0.62
        : !entry.owned && isHovered
          ? 0.55
          : editMode && isHovered
            ? 0.65
            : editMode && !entry.owned
              ? 0.16
              : entry.owned && isHovered
                ? 0.26
                : 0.0;

      if (editMode && entry.owned && isHovered) {
        entry.rimMat.color.setHex(0xe88b5a);
      } else if (isSelected) {
        entry.rimMat.color.setHex(0xffd786);
      } else {
        entry.rimMat.color.setHex(0xdfb66b);
      }
      entry.rimMat.opacity = rimOpacity;
      entry.rimMesh.visible = rimOpacity > 0.01;
    });
  }

  // Repaint typography once custom webfonts settle
  if (typeof document !== "undefined" && document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      labelAtlas.repaint();
      tvCtrl.repaint();
    });
  }

  function dispose() {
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
      cabinetTriangles,
      totalConsoleTriangles,
      avgConsoleTriangles: Math.round(totalConsoleTriangles / ALL_26_CONSOLES.length),
    },
  };
}
