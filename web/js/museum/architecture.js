/*
 * DOMINARIA · Compact 2-Room Cozy Boutique Architecture (60 FPS Merged-Batch Builder)
 *
 * Floorplan (Floor Y = 0, Ceiling H = 3.55m):
 *   0. Exterior Street (Z >= 0): limestone townhouse facade at Z=0, brass DOMINARIA frieze,
 *      2 lightweight brass wall sconces (<100 tris each), animated double walnut+glass doors
 *      at X in [-1.20, +1.20], left bay window at X in [-4.45, -1.55] with winHolder at (-3.0, 0, -0.68),
 *      outdoor-only subtle evening rain lines.
 *   1. Room 1 · Main Boutique Shop (X in [-5.2, +5.2], Z in [-9.6, 0.0]):
 *      - Warm matte herringbone parquet floor, fluted walnut wainscoting & dark plaster
 *      - Left Wall (X=-5.10, Z in [-8.2, -1.6]): built-in Recommendations wall (6.6m) -> recHolder
 *      - Back-Left (X=-3.15, Z=-9.42, facing +Z): clean 2.9m recessed bay -> welcomeAnchor
 *      - Back-Center (X=0.0, Z=-7.35, facing +Z): matte walnut reception counter (Y=1.02m top)
 *      - Right-Front (X in [+1.95, +5.10], Z in [-5.0, -1.4]): double-sided Catalogue Aisle
 *        -> catWestHolder (X=+1.95 facing +X) & catEastHolder (X=+5.02 facing -X)
 *      - Right-Back Semicircular Arch at X=+5.20, Z=-7.35 (W=2.2m, peak 3.05m) into Room 2
 *   2. Room 2 · Private Collector Salon (X in [+5.2, +11.6], Z in [-10.4, -4.2]):
 *      - Matte dark slate tile floor, vertical fluted walnut walls, recessed brass downlights
 *      - North Wall (X=+8.40, Z=-10.22, facing +Z): clean 5.2m alcove -> consoleWallAnchor
 *      - East Wall (X=+11.48, Z=-7.20, facing -X): 3 backlit Diary 50/50 bays -> diaryHolder
 *      - South-West Corner (X=+6.55, Z=-5.25, rotY=0.55): lightweight mid-century lounge chair,
 *        slim brass reading lamp, round walnut side table & soft contact shadows.
 *
 * Performance discipline:
 *   - ZERO dynamic shadow maps (castShadow=false, receiveShadow=false everywhere)
 *   - Static architectural geometry merged per material via BufferGeometryUtils.mergeGeometries
 *   - Exactly 7 warm lights total (1 subtle HemisphereLight + 6 warm 2600K PointLights)
 */
import * as THREE from "../../vendor/three/three.module.min.js";
import { mergeGeometries } from "../../vendor/three/BufferGeometryUtils.js";
import { makeBrassPlaqueMat, makeFacadeSignMat } from "./materials.js";
import { loadGLTFModel, buildLightweightLantern, buildCounterDeskProp } from "./props.js";

const CEIL_H = 3.55;

/**
 * Collects static architectural primitives and merges them into ONE BufferGeometry per material
 * using Three.js BufferGeometryUtils.mergeGeometries.
 */
function createBatcher() {
  const buckets = new Map();
  let sourcePrimitives = 0;

  function addGeo(geo, mat, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();

    // Ensure matching attribute set (position, normal, uv) for mergeGeometries
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }

    if (rx || ry || rz) {
      g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
    }
    if (x || y || z) {
      g.translate(x, y, z);
    }

    if (!buckets.has(mat)) buckets.set(mat, []);
    buckets.get(mat).push(g);
    sourcePrimitives += 1;
  }

  function box(w, h, d, mat, x, y, z, rot = {}) {
    addGeo(new THREE.BoxGeometry(w, h, d), mat, { x, y, z, ...rot });
  }

  function plane(w, h, mat, x, y, z, rot = {}) {
    addGeo(new THREE.PlaneGeometry(w, h), mat, { x, y, z, ...rot });
  }

  function build(parent) {
    let mergedMeshes = 0;
    let approxTriangles = 0;
    buckets.forEach((list, mat) => {
      if (!list.length) return;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (!merged) return;
      approxTriangles += Math.round(merged.attributes.position.count / 3);
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      parent.add(mesh);
      mergedMeshes += 1;
    });
    buckets.clear();
    return { mergedMeshes, sourcePrimitives, approxTriangles };
  }

  return { addGeo, box, plane, build };
}

/**
 * Builds a single-contour ExtrudeGeometry wall with a true semicircular arch opening
 * (zero earcut holes) plus a matching walnut architrave trim.
 */
function addSemicircularArchWall(batch, { x, z, ry, width, height, thickness, archW, peakY, wallMat, trimMat, brassMat }) {
  const r = archW / 2;
  const springY = peakY - r;

  // Single continuous CCW contour with semicircular arch cutout
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(-r, 0);
  shape.lineTo(-r, springY);
  shape.absarc(0, springY, r, Math.PI, 0, true);
  shape.lineTo(r, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(width / 2, height);
  shape.lineTo(-width / 2, height);
  shape.closePath();

  const wallGeo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 20,
  });
  wallGeo.translate(0, 0, -thickness / 2);
  const uv = wallGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * 0.4, uv.getY(i) * 0.4);
  }
  uv.needsUpdate = true;
  batch.addGeo(wallGeo, wallMat, { x, y: 0, z, ry });

  // Sculpted walnut architrave molding hugging the semicircular opening on both faces
  const trimW = 0.12;
  const trimShape = new THREE.Shape();
  trimShape.moveTo(-r - trimW, 0);
  trimShape.lineTo(-r, 0);
  trimShape.lineTo(-r, springY);
  trimShape.absarc(0, springY, r, Math.PI, 0, true);
  trimShape.lineTo(r, 0);
  trimShape.lineTo(r + trimW, 0);
  trimShape.lineTo(r + trimW, springY);
  trimShape.absarc(0, springY, r + trimW, 0, Math.PI, false);
  trimShape.closePath();

  const trimGeo = new THREE.ExtrudeGeometry(trimShape, {
    depth: thickness + 0.05,
    bevelEnabled: false,
    curveSegments: 20,
  });
  trimGeo.translate(0, 0, -(thickness + 0.05) / 2);
  batch.addGeo(trimGeo, trimMat, { x, y: 0, z, ry });

  // Brushed brass keystone accent at arch peak
  batch.box(0.14, 0.12, thickness + 0.09, brassMat, x, peakY + 0.05, z, { ry });
}

/**
 * Adds a built-in walnut boutique shelving wall into the static geometry batcher
 * in world coordinates, returning a properly oriented holder Group for shelf-atlas.js.
 * Shelf board TOP surfaces sit at exact `rowsY` so boxes sit flush with zero floating.
 */
function addBuiltInShelfWall(batch, parent, mats, {
  x,
  z,
  ry,
  length,
  rowsY,
  depth = 0.36,
  bays = 1,
  topHeight = CEIL_H,
  plaques = [],
}) {
  const cos = Math.cos(ry);
  const sin = Math.sin(ry);
  // Local (lx, ly, lz) -> World (wx, wy, wz) where +lz is shelf forward direction
  const toWorld = (lx, ly, lz) => ({
    x: x + lx * cos + lz * sin,
    y: ly,
    z: z - lx * sin + lz * cos,
  });
  const wBox = (w, h, d, mat, lx, ly, lz) => {
    const p = toWorld(lx, ly, lz);
    batch.box(w, h, d, mat, p.x, p.y, p.z, { ry });
  };

  // Lower walnut credenza cabinet + recessed brass toe-kick
  wBox(length, 0.07, depth - 0.04, mats.brassAged, 0, 0.035, (depth - 0.04) / 2);
  wBox(length, 0.80, depth, mats.walnutDark, 0, 0.47, depth / 2);
  wBox(length + 0.03, 0.038, depth + 0.03, mats.walnut, 0, 0.889, depth / 2 + 0.01);

  // Subtle vertical cabinet door seams
  const nDoors = Math.max(3, Math.round(length / 0.92));
  for (let i = 1; i < nDoors; i++) {
    const dx = -length / 2 + (i / nDoors) * length;
    wBox(0.008, 0.74, 0.010, mats.darkMetal, dx, 0.47, depth + 0.004);
  }

  // Upper walnut valance soffit + concealed 2600K warm LED wash strip
  const soffitBot = Math.max(2.74, rowsY[rowsY.length - 1] + 0.62);
  const soffitH = Math.max(0.26, topHeight - soffitBot);
  wBox(length, soffitH, depth + 0.06, mats.walnutDark, 0, soffitBot + soffitH / 2, (depth + 0.06) / 2);
  wBox(length - 0.16, 0.018, 0.04, mats.warmGlow, 0, soffitBot - 0.01, depth - 0.06);

  // Side vertical cheeks + optional intermediate bay mullions (e.g. 3 bays for Private Salon Diary)
  const dividers = Math.max(1, bays);
  for (let i = 0; i <= dividers; i++) {
    const mx = -length / 2 + (i / dividers) * length;
    const isOuter = i === 0 || i === dividers;
    const mw = isOuter ? 0.11 : 0.085;
    const shift = isOuter ? (i === 0 ? mw / 2 : -mw / 2) : 0;
    wBox(mw, topHeight, depth + 0.06, mats.walnutDark, mx + shift, topHeight / 2, (depth + 0.06) / 2);
  }

  // Matte dark backing panel behind boxes
  wBox(length - 0.12, soffitBot - 0.90, 0.025, mats.plasterDark, 0, (soffitBot + 0.90) / 2, 0.015);

  // Continuous matte walnut shelves (TOP surface at exact `sy`) + brass front lip + concealed LED strip
  const shelfThick = 0.036;
  rowsY.forEach((sy) => {
    wBox(length - 0.16, shelfThick, depth - 0.02, mats.walnut, 0, sy - shelfThick / 2, (depth - 0.02) / 2);
    wBox(length - 0.16, 0.008, 0.010, mats.brass, 0, sy - shelfThick + 0.006, depth - 0.018);
    wBox(length - 0.24, 0.012, 0.022, mats.warmGlow, 0, sy - shelfThick - 0.008, depth * 0.65);
  });

  // Brushed-brass shelf section plaques (unmerged Planes with dedicated canvas textures)
  plaques.forEach((p, idx) => {
    const px = plaques.length > 1
      ? -length * 0.28 + (idx / (plaques.length - 1)) * (length * 0.56)
      : 0;
    const pl = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.12),
      makeBrassPlaqueMat(p.title, p.sub || "")
    );
    const wp = toWorld(px, rowsY[0] - 0.13, depth + 0.012);
    pl.position.set(wp.x, wp.y, wp.z);
    pl.rotation.y = ry;
    pl.castShadow = false;
    pl.receiveShadow = false;
    parent.add(pl);
  });

  // Holder positioned cleanly along shelf center depth, local +Z facing outward
  const holder = new THREE.Group();
  const hp = toWorld(0, 0, depth * 0.50);
  holder.position.set(hp.x, hp.y, hp.z);
  holder.rotation.y = ry;
  holder.userData = { length, rowsY: rowsY.slice(), depth };
  parent.add(holder);

  return holder;
}

/**
 * Builds the animated walnut-and-glass entrance door leaf pivoted at its hinge edge.
 */
function buildDoorLeaf(hingeX, dir, mats) {
  const pivot = new THREE.Group();
  pivot.position.set(hingeX, 0, 0.04);

  const leafW = 1.19;
  const leafH = 2.64;
  const cx = dir * (leafW / 2);
  const b = createBatcher();

  // Stiles, rails & walnut lower panel
  b.box(0.11, leafH, 0.068, mats.walnutDark, dir * 0.055, leafH / 2, 0);
  b.box(0.11, leafH, 0.068, mats.walnutDark, dir * (leafW - 0.055), leafH / 2, 0);
  b.box(leafW, 0.28, 0.068, mats.walnutDark, cx, 0.14, 0);
  b.box(leafW, 0.14, 0.068, mats.walnutDark, cx, leafH - 0.07, 0);
  b.box(leafW - 0.04, 0.12, 0.074, mats.brassAged, cx, 0.06, 0);
  // Crystal door pane (lightweight transparent MeshStandardMaterial)
  b.box(leafW - 0.22, leafH - 0.42, 0.016, mats.glass, cx, leafH / 2 + 0.07, 0);

  // Vertical brushed-brass architectural pull handles (both inside & outside)
  const hx = dir * (leafW - 0.16);
  [-0.062, 0.062].forEach((hz) => {
    b.addGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.64, 10), mats.brass, { x: hx, y: 1.24, z: hz });
    [-0.24, 0.24].forEach((dy) => {
      b.addGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.055, 8), mats.brass, {
        x: hx,
        y: 1.24 + dy,
        z: hz * 0.5,
        rx: Math.PI / 2,
      });
    });
  });

  b.build(pivot);
  return pivot;
}

/**
 * Builds the entire compact 2-room DOMINARIA Boutique Store and returns anchors,
 * shelf holders, animated doors, interactive hitboxes, rain geometry, and build stats.
 */
export function buildMuseumArchitecture(scene, mats) {
  const archGroup = new THREE.Group();
  scene.add(archGroup);

  const batch = createBatcher();
  const interactables = [];

  /* ============================================================================
   * 0. EXTERIOR EUROPEAN TOWNHOUSE FACADE & EVENING STREET (Z >= 0)
   * ============================================================================ */
  // Sidewalk, stone curb & evening asphalt avenue
  batch.plane(26, 3.85, mats.sidewalk, 0, 0.002, 1.925, { rx: -Math.PI / 2 });
  batch.box(26, 0.13, 0.24, mats.limestoneTrim, 0, 0.065, 3.88);
  batch.plane(30, 12.5, mats.asphalt, 0, -0.04, 10.2, { rx: -Math.PI / 2 });

  // Townhouse limestone facade at Z = 0 (thickness 0.36m, Z in [-0.18, +0.18])
  // Outer flanks wide enough to frame the shop from oblique street views
  batch.box(7.8, 6.2, 0.38, mats.limestone, -8.35, 3.1, 0.0);
  batch.box(7.8, 6.2, 0.38, mats.limestone, 8.35, 3.1, 0.0);
  // Piers separating double doors ([-1.20..+1.20]) from bay windows ([-4.45..-1.55], [+1.55..+4.45])
  batch.box(0.35, 2.74, 0.38, mats.limestoneTrim, -1.375, 1.37, 0.0);
  batch.box(0.35, 2.74, 0.38, mats.limestoneTrim, 1.375, 1.37, 0.0);
  // Lower window sills (Y in [0, 0.42])
  batch.box(2.90, 0.42, 0.38, mats.limestoneTrim, -3.00, 0.21, 0.0);
  batch.box(2.90, 0.42, 0.38, mats.limestoneTrim, 3.00, 0.21, 0.0);
  // Upper townhouse facade above doors & windows (Y in [2.66, 6.20])
  batch.box(9.1, 3.54, 0.38, mats.limestone, 0.0, 4.43, 0.0);

  // Classical stone pilasters framing outer corners & entrance
  [-4.68, -1.38, 1.38, 4.68].forEach((px, idx) => {
    const outer = idx === 0 || idx === 3;
    const pw = outer ? 0.52 : 0.28;
    batch.box(pw, 3.50, 0.46, mats.limestoneTrim, px, 1.75, 0.04);
    batch.box(pw + 0.08, 0.26, 0.52, mats.limestone, px, 0.13, 0.06);
    batch.box(pw + 0.10, 0.20, 0.54, mats.limestone, px, 3.44, 0.06);
  });

  // Stepped classical stone cornice above frieze
  batch.box(11.6, 0.20, 0.70, mats.limestoneTrim, 0, 3.64, 0.14);
  batch.box(11.9, 0.11, 0.80, mats.limestone, 0, 3.79, 0.18);

  // Upper floor architectural French windows with dark iron Juliet railings
  [-3.0, 0.0, 3.0].forEach((wx) => {
    batch.box(1.48, 1.48, 0.09, mats.darkMetal, wx, 4.95, 0.20);
    batch.plane(1.32, 1.32, mats.darkCeiling, wx, 4.95, 0.255);
    batch.box(1.62, 0.04, 0.04, mats.darkMetal, wx, 4.60, 0.34);
    batch.box(1.62, 0.04, 0.04, mats.darkMetal, wx, 4.24, 0.34);
  });

  // Brass & Dark Slate "DOMINARIA" Facade Frieze
  batch.box(9.2, 0.68, 0.10, mats.darkMetal, 0, 3.08, 0.21);
  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(9.06, 0.64), makeFacadeSignMat());
  signFace.position.set(0, 3.08, 0.266);
  signFace.castShadow = false;
  signFace.receiveShadow = false;
  archGroup.add(signFace);

  // Two lightweight Parisian brass wall sconces (<100 tris each!) on outer pilasters
  [-4.68, 4.68].forEach((lx) => {
    const sconce = buildLightweightLantern(mats);
    sconce.position.set(lx, 2.25, 0.28);
    archGroup.add(sconce);
  });

  // Left & Right Bay Window Walnut/Brass Frames + Lightweight Transparent Glass Panes
  [-3.0, 3.0].forEach((wx) => {
    batch.box(2.90, 0.07, 0.16, mats.brassAged, wx, 0.455, 0.03);
    batch.box(2.90, 0.08, 0.16, mats.walnutDark, wx, 2.64, 0.03);
    batch.plane(2.86, 2.14, mats.glass, wx, 1.54, 0.04);
  });

  // Animated Double Walnut & Glass Entrance Doors (X in [-1.20, +1.20])
  const leftDoorPivot = buildDoorLeaf(-1.20, 1, mats);
  const rightDoorPivot = buildDoorLeaf(1.20, -1, mats);
  archGroup.add(leftDoorPivot, rightDoorPivot);

  const entranceDoorHit = new THREE.Mesh(
    new THREE.PlaneGeometry(2.40, 2.64),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  entranceDoorHit.position.set(0, 1.32, 0.18);
  entranceDoorHit.userData.interact = { type: "entrance_door", targetZone: "counter" };
  archGroup.add(entranceDoorHit);
  interactables.push(entranceDoorHit);

  // Left Bay Window Stepped Walnut Showcase Plinth + winHolder at (-3.0, 0, -0.68)
  batch.box(2.60, 0.72, 0.68, mats.walnutDark, -3.0, 0.36, -0.68);
  batch.box(2.64, 0.03, 0.70, mats.walnut, -3.0, 0.72, -0.68);
  batch.box(2.42, 0.32, 0.32, mats.walnutDark, -3.0, 0.895, -0.85);
  batch.box(2.46, 0.028, 0.34, mats.walnut, -3.0, 1.06, -0.85);
  batch.box(2.50, 0.016, 0.03, mats.warmGlow, -3.0, 2.52, -0.56);
  const winHolder = new THREE.Group();
  winHolder.position.set(-3.0, 0, -0.68);
  winHolder.userData = { width: 2.30, rowsY: [0.735, 1.074], tierZ: [0.16, -0.17] };
  archGroup.add(winHolder);

  // Cozy low walnut window credenza bench behind the right bay window (clear of Catalogue Aisle)
  batch.box(2.45, 0.52, 0.42, mats.walnutDark, 3.0, 0.26, -0.42);
  batch.box(2.52, 0.036, 0.46, mats.walnut, 3.0, 0.538, -0.42);

  // Subtle evening rain lines strictly outdoors (Z in [0.9, 8.2])
  const RAIN_N = 120;
  const rainPos = new Float32Array(RAIN_N * 6);
  const rainSpeed = new Float32Array(RAIN_N);
  for (let i = 0; i < RAIN_N; i++) {
    const rx = (Math.random() - 0.5) * 18;
    const ry = Math.random() * 5.8;
    const rz = 0.9 + Math.random() * 7.3;
    rainPos[i * 6 + 0] = rx;
    rainPos[i * 6 + 1] = ry;
    rainPos[i * 6 + 2] = rz;
    rainPos[i * 6 + 3] = rx - 0.025;
    rainPos[i * 6 + 4] = ry - 0.22;
    rainPos[i * 6 + 5] = rz;
    rainSpeed[i] = 4.2 + Math.random() * 2.2;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rainLines = new THREE.LineSegments(
    rainGeo,
    new THREE.LineBasicMaterial({ color: 0xa7bbd4, transparent: true, opacity: 0.14, depthWrite: false })
  );
  archGroup.add(rainLines);

  /* ============================================================================
   * 1. ROOM 1 · MAIN BOUTIQUE SHOP (X in [-5.2, +5.2], Z in [-9.6, 0.0], H = 3.55)
   * ============================================================================ */
  // Warm matte herringbone parquet floor
  batch.plane(10.4, 9.6, mats.parquetFloor, 0.0, 0.0, -4.8, { rx: -Math.PI / 2 });

  // Recessed cozy ceiling with warm cove tray, walnut perimeter soffits & 2 ceiling cross-beams
  batch.plane(10.4, 9.6, mats.warmCovePlaster, 0.0, CEIL_H, -4.8, { rx: Math.PI / 2 });
  batch.box(10.4, 0.22, 0.56, mats.walnutDark, 0.0, CEIL_H - 0.11, -0.28);
  batch.box(10.4, 0.22, 0.56, mats.walnutDark, 0.0, CEIL_H - 0.11, -9.32);
  batch.box(0.56, 0.22, 8.48, mats.walnutDark, -4.92, CEIL_H - 0.11, -4.80);
  batch.box(0.56, 0.22, 8.48, mats.walnutDark, 4.92, CEIL_H - 0.11, -4.80);
  // Warm 2600K concealed perimeter ceiling cove glow strips
  batch.box(8.8, 0.02, 0.03, mats.warmGlow, 0.0, CEIL_H - 0.19, -0.57);
  batch.box(8.8, 0.02, 0.03, mats.warmGlow, 0.0, CEIL_H - 0.19, -9.03);
  batch.box(0.03, 0.02, 8.2, mats.warmGlow, -4.63, CEIL_H - 0.19, -4.80);
  batch.box(0.03, 0.02, 8.2, mats.warmGlow, 4.63, CEIL_H - 0.19, -4.80);
  // Two slim walnut ceiling cross-beams for cozy human scale
  [-3.2, -6.4].forEach((bz) => {
    batch.box(9.6, 0.14, 0.18, mats.walnutDark, 0.0, CEIL_H - 0.07, bz);
  });

  // West Wall (X = -5.20, Z in [-9.6, 0.0]): dark plaster + fluted walnut wainscoting
  batch.box(0.22, CEIL_H, 9.6, mats.plasterDark, -5.31, CEIL_H / 2, -4.8);
  batch.box(0.06, 0.94, 9.6, mats.walnutFluted, -5.17, 0.47, -4.8);
  batch.box(0.08, 0.04, 9.6, mats.walnut, -5.16, 0.95, -4.8);

  // North Back Wall (Z = -9.60, X in [-5.2, +5.2]): dark plaster + fluted wainscoting
  batch.box(10.4, CEIL_H, 0.22, mats.plasterDark, 0.0, CEIL_H / 2, -9.71);
  // Wainscoting on center-right portion of north wall (keeping welcomeAnchor bay clean!)
  batch.box(6.8, 0.94, 0.06, mats.walnutFluted, 1.80, 0.47, -9.57);
  batch.box(6.8, 0.04, 0.08, mats.walnut, 1.80, 0.95, -9.56);
  // Warm fluted walnut backdrop frame behind Reception Counter (X in [-1.4, +1.4])
  batch.box(2.70, 2.35, 0.05, mats.walnutFluted, 0.0, 2.12, -9.57);
  batch.box(2.78, 0.06, 0.08, mats.walnut, 0.0, 3.30, -9.55);
  const counterBackPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(1.56, 0.34),
    makeBrassPlaqueMat("DOMINARIA", "CLUB & ARCHIVO DE VIDEOJUEGOS")
  );
  counterBackPlaque.position.set(0.0, 2.38, -9.53);
  counterBackPlaque.castShadow = false;
  counterBackPlaque.receiveShadow = false;
  archGroup.add(counterBackPlaque);

  // LEFT WALL (X=-5.10, Z in [-8.2, -1.6]): Built-in Recommendations Shelf Wall (6.6m) -> recHolder
  const recHolder = addBuiltInShelfWall(batch, archGroup, mats, {
    x: -5.10,
    z: -4.90,
    ry: Math.PI / 2,
    length: 6.6,
    rowsY: [1.12, 1.66],
    depth: 0.36,
    bays: 1,
    plaques: [
      { title: "RECOMENDADOS", sub: "Selección Híbrida EASE + BGE" },
      { title: "PARA TUS CONSOLAS", sub: "Cajas a Escala Real" },
    ],
  });

  // BACK-LEFT (X=-3.15, Z=-9.42, facing +Z): Clean 2.9m Recessed Bay -> welcomeAnchor
  // Flush matte dark backing at Z=-9.435 framed cleanly by walnut pilasters & upper warm valance;
  // completely unobstructed inside (width 2.88m, height 2.88m) for welcome-corner.js!
  batch.box(2.90, 2.88, 0.16, mats.plasterDark, -3.15, 1.44, -9.515);
  batch.box(0.11, CEIL_H, 0.34, mats.walnutDark, -4.64, CEIL_H / 2, -9.43);
  batch.box(0.11, CEIL_H, 0.34, mats.walnutDark, -1.66, CEIL_H / 2, -9.43);
  batch.box(3.08, 0.66, 0.36, mats.walnutDark, -3.15, CEIL_H - 0.33, -9.42);
  batch.box(2.86, 0.018, 0.03, mats.warmGlow, -3.15, CEIL_H - 0.67, -9.31);
  const welcomeAnchor = new THREE.Group();
  welcomeAnchor.position.set(-3.15, 0, -9.42);
  welcomeAnchor.userData = { width: 2.9, height: 2.88, depth: 0.42 };
  archGroup.add(welcomeAnchor);

  // BACK-CENTER (X=0.0, Z=-7.35, facing +Z): Cozy Matte Walnut Reception Counter (top at Y=1.02m)
  const counterDesk = buildCounterDeskProp(mats);
  counterDesk.group.position.set(0.0, 0.0, -7.35);
  archGroup.add(counterDesk.group);
  interactables.push(counterDesk.counterHit, counterDesk.bellHit);

  // RIGHT-FRONT (X in [+1.95, +5.10], Z in [-5.0, -1.4]): Intimate Double-Sided Catalogue Aisle (length 3.6m)
  // Solid east wall behind Catalogue East side (Z in [-5.10, 0.0])
  batch.box(0.22, CEIL_H, 5.10, mats.plasterDark, 5.31, CEIL_H / 2, -2.55);
  batch.box(0.06, 0.94, 5.10, mats.walnutFluted, 5.17, 0.47, -2.55);

  // West freestanding aisle bookcase (boxes centered at X = +1.95 facing +X)
  // Back panel sits at X = +1.77 (facing west with neat walnut millwork), shelves extend to X = +2.13
  batch.box(0.04, 2.48, 3.64, mats.walnutDark, 1.75, 1.24, -3.20);
  batch.box(0.08, 0.05, 3.66, mats.walnut, 1.75, 2.50, -3.20);
  // Subtle slim brass hanger rods to ceiling for boutique gondola stability
  [-4.85, -1.55].forEach((rz) => {
    batch.addGeo(new THREE.CylinderGeometry(0.009, 0.009, 1.06, 6), mats.brassAged, {
      x: 1.94,
      y: 3.02,
      z: rz,
    });
  });
  const catWestHolder = addBuiltInShelfWall(batch, archGroup, mats, {
    x: 1.77,
    z: -3.20,
    ry: Math.PI / 2,
    length: 3.6,
    rowsY: [1.12, 1.66],
    depth: 0.36,
    topHeight: 2.52,
    plaques: [{ title: "CATÁLOGO · OESTE", sub: "Archivo IGDB 16k" }],
  });

  // East built-in aisle bookcase (against X=+5.20, boxes centered at X=+5.02 facing -X)
  const catEastHolder = addBuiltInShelfWall(batch, archGroup, mats, {
    x: 5.20,
    z: -3.20,
    ry: -Math.PI / 2,
    length: 3.6,
    rowsY: [1.12, 1.66],
    depth: 0.36,
    topHeight: CEIL_H,
    plaques: [{ title: "CATÁLOGO · ESTE", sub: "26 Formatos Físicos" }],
  });

  // RIGHT-BACK SEMICIRCULAR ARCH at X=+5.20, Z=-7.35 (W=2.2m, peak 3.05m) leading into Room 2!
  addSemicircularArchWall(batch, {
    x: 5.20,
    z: -7.35,
    ry: -Math.PI / 2,
    width: 4.50, // Spans Z in [-9.60, -5.10], matching Room 1 north wall & east aisle wall seamlessly
    height: CEIL_H,
    thickness: 0.28,
    archW: 2.20,
    peakY: 3.05,
    wallMat: mats.walnutFluted,
    trimMat: mats.walnut,
    brassMat: mats.brass,
  });

  // Brushed brass directional plaques above arch on both Room 1 (-X) and Room 2 (+X) faces
  const archPlaqueMat = makeBrassPlaqueMat("SALÓN PRIVADO", "26 Consolas · TV OLED · Diario 50/50");
  const archPlaqueShop = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.24), archPlaqueMat);
  archPlaqueShop.position.set(5.03, 3.26, -7.35);
  archPlaqueShop.rotation.y = -Math.PI / 2;
  archGroup.add(archPlaqueShop);

  const archPlaqueSalon = new THREE.Mesh(
    new THREE.PlaneGeometry(0.96, 0.22),
    makeBrassPlaqueMat("TIENDA PRINCIPAL", "Recomendados · Mostrador · Catálogo")
  );
  archPlaqueSalon.position.set(5.37, 3.26, -7.35);
  archPlaqueSalon.rotation.y = Math.PI / 2;
  archGroup.add(archPlaqueSalon);

  const salonPortalHit = new THREE.Mesh(
    new THREE.PlaneGeometry(2.05, 2.85),
    new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
  );
  salonPortalHit.position.set(5.20, 1.44, -7.35);
  salonPortalHit.rotation.y = -Math.PI / 2;
  salonPortalHit.userData.interact = { type: "portal", targetZone: "salon_tv" };
  archGroup.add(salonPortalHit);
  interactables.push(salonPortalHit);

  /* ============================================================================
   * 2. ROOM 2 · PRIVATE COLLECTOR SALON (X in [+5.2, +11.6], Z in [-10.4, -4.2], H = 3.55)
   * ============================================================================ */
  // Matte dark architectural slate tile floor
  batch.plane(6.4, 6.2, mats.slateFloor, 8.40, 0.0, -7.30, { rx: -Math.PI / 2 });

  // Warm recessed salon ceiling + walnut perimeter crown + 6 cozy recessed brass downlights
  batch.plane(6.4, 6.2, mats.warmCovePlaster, 8.40, CEIL_H, -7.30, { rx: Math.PI / 2 });
  batch.box(6.4, 0.20, 0.44, mats.walnutDark, 8.40, CEIL_H - 0.10, -10.18);
  batch.box(6.4, 0.20, 0.44, mats.walnutDark, 8.40, CEIL_H - 0.10, -4.42);
  batch.box(0.44, 0.20, 5.32, mats.walnutDark, 11.38, CEIL_H - 0.10, -7.30);
  batch.box(0.44, 0.20, 5.32, mats.walnutDark, 5.42, CEIL_H - 0.10, -7.30);

  [
    [6.8, -8.8],
    [8.4, -8.8],
    [10.0, -8.8],
    [6.8, -5.8],
    [8.4, -5.8],
    [10.0, -5.8],
  ].forEach(([dx, dz]) => {
    batch.addGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.016, 12), mats.brassAged, { x: dx, y: CEIL_H - 0.01, z: dz });
    batch.addGeo(new THREE.CircleGeometry(0.044, 10), mats.warmGlow, {
      x: dx,
      y: CEIL_H - 0.02,
      z: dz,
      rx: Math.PI / 2,
    });
  });

  // Floor-to-ceiling Vertical Fluted Walnut Perimeter Walls (North, South, East, West returns)
  batch.box(6.4, CEIL_H, 0.22, mats.walnutFluted, 8.40, CEIL_H / 2, -10.51);
  batch.box(6.4, CEIL_H, 0.22, mats.walnutFluted, 8.40, CEIL_H / 2, -4.09);
  batch.box(0.22, CEIL_H, 6.2, mats.walnutFluted, 11.71, CEIL_H / 2, -7.30);
  // Short west return closing the Z in [-10.4, -9.6] corner seamlessly next to the arch wall
  batch.box(0.24, CEIL_H, 0.84, mats.walnutFluted, 5.20, CEIL_H / 2, -10.00);
  // Baseboards along South & North flanks
  batch.box(6.4, 0.12, 0.05, mats.walnutDark, 8.40, 0.06, -4.22);

  // NORTH WALL (X=+8.40, Z=-10.22, facing +Z): Clean 5.2m Wide Recessed Alcove -> consoleWallAnchor
  // Flush matte dark backing at Z=-10.235 framed cleanly by walnut cheeks & upper warm valance
  batch.box(5.22, 3.02, 0.16, mats.plasterDark, 8.40, 1.51, -10.315);
  batch.box(0.14, CEIL_H, 0.34, mats.walnutDark, 5.73, CEIL_H / 2, -10.23);
  batch.box(0.14, CEIL_H, 0.34, mats.walnutDark, 11.07, CEIL_H / 2, -10.23);
  batch.box(5.48, 0.52, 0.36, mats.walnutDark, 8.40, CEIL_H - 0.26, -10.22);
  batch.box(5.16, 0.018, 0.03, mats.warmGlow, 8.40, CEIL_H - 0.53, -10.10);

  const consoleWallAnchor = new THREE.Group();
  consoleWallAnchor.position.set(8.40, 0, -10.22);
  consoleWallAnchor.userData = { width: 5.2, height: 3.0 };
  archGroup.add(consoleWallAnchor);

  // EAST WALL (X=+11.48, Z=-7.20, facing -X): 3 Recessed Backlit Matte-Walnut Diary 50/50 Bays -> diaryHolder
  const diaryHolder = addBuiltInShelfWall(batch, archGroup, mats, {
    x: 11.58,
    z: -7.20,
    ry: -Math.PI / 2,
    length: 4.6,
    rowsY: [1.08, 1.60, 2.12],
    depth: 0.36,
    bays: 3,
    plaques: [
      { title: "MI DIARIO 50/50", sub: "Valoración Objetivo · Subjetivo" },
    ],
  });

  // SOUTH-WEST CORNER (X=+6.55, Z=-5.25, rotY=0.55): Lightweight Mid-Century Lounge Chair + Reading Lamp + Side Table
  const lounge = new THREE.Group();
  lounge.position.set(6.55, 0, -5.25);
  lounge.rotation.y = 0.55;
  archGroup.add(lounge);

  // Cached 6.1k-tri cognac leather lounge chair (zero shadows!)
  loadGLTFModel("assets/models/mid_century_lounge_chair/mid_century_lounge_chair_1k.gltf", {
    targetHeight: 0.84,
    castShadow: false,
    receiveShadow: false,
  }).then((chair) => {
    if (chair) lounge.add(chair);
  });

  // Chair contact shadow
  const chairShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.12), mats.contactShadow);
  chairShadow.rotation.x = -Math.PI / 2;
  chairShadow.position.y = 0.004;
  lounge.add(chairShadow);

  // Merged slim brass floor reading lamp & small round walnut side table
  const loungeBatch = createBatcher();
  // Floor reading lamp (left of chair)
  loungeBatch.addGeo(new THREE.CylinderGeometry(0.13, 0.14, 0.02, 14), mats.brass, { x: -0.62, y: 0.01, z: -0.18 });
  loungeBatch.addGeo(new THREE.CylinderGeometry(0.011, 0.013, 1.44, 8), mats.brass, { x: -0.62, y: 0.73, z: -0.18 });
  loungeBatch.box(0.24, 0.018, 0.018, mats.brass, -0.51, 1.44, -0.18);
  loungeBatch.box(0.20, 0.042, 0.062, mats.brass, -0.40, 1.42, -0.18);
  loungeBatch.plane(0.16, 0.038, mats.warmGlow, -0.40, 1.396, -0.18, { rx: Math.PI / 2 });
  // Round walnut-and-brass side table (right of chair)
  loungeBatch.addGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.026, 16), mats.walnut, { x: 0.68, y: 0.54, z: -0.16 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    loungeBatch.addGeo(new THREE.CylinderGeometry(0.009, 0.007, 0.53, 6), mats.brass, {
      x: 0.68 + Math.cos(a) * 0.14,
      y: 0.265,
      z: -0.16 + Math.sin(a) * 0.14,
    });
  }
  loungeBatch.build(lounge);

  const tableShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56), mats.contactShadow);
  tableShadow.rotation.x = -Math.PI / 2;
  tableShadow.position.set(0.68, 0.004, -0.16);
  lounge.add(tableShadow);

  // Build all merged static architectural geometry into ONE mesh per material!
  const mergeStats = batch.build(archGroup);

  /* ============================================================================
   * 3. COZY 2600K EVENING LIGHTING RIG (EXACTLY 7 LIGHTS TOTAL, ZERO SHADOW MAPS!)
   * ============================================================================ */
  // Light 1: Subtle warm bounce fill (keeps dark tones cozy espresso, never blown out)
  const hemi = new THREE.HemisphereLight(0xffe7c2, 0x1a140f, 0.34);
  scene.add(hemi);

  // Lights 2..7: 6 warm 2600K PointLights with short bounded distance & smooth decay
  const pointConfigs = [
    // Exterior townhouse facade & brass sign warm wash
    { color: 0xffb868, intensity: 1.45, distance: 10.5, decay: 1.7, pos: [0.0, 2.95, 2.35] },
    // Left bay window showcase warm glow
    { color: 0xffc97d, intensity: 1.35, distance: 5.2, decay: 1.7, pos: [-3.0, 2.30, -0.45] },
    // Room 1: Main Shop & Recommendations walnut wall
    { color: 0xffc57a, intensity: 1.75, distance: 10.5, decay: 1.55, pos: [-1.65, 3.05, -4.85] },
    // Room 1: Reception Counter top-down desk & 10-Stamp Onboarding Corner
    { color: 0xffbf70, intensity: 1.55, distance: 8.5, decay: 1.65, pos: [-1.15, 2.85, -7.55] },
    // Room 1: Intimate double-sided Catalogue Aisle
    { color: 0xffc478, intensity: 1.40, distance: 7.2, decay: 1.65, pos: [3.52, 2.95, -3.20] },
    // Room 2: Private Collector Salon (26-Console Media Wall, Diary 50/50 Bays & Lounge)
    { color: 0xffc174, intensity: 1.80, distance: 10.5, decay: 1.55, pos: [8.65, 3.05, -7.35] },
  ];

  pointConfigs.forEach((cfg) => {
    const l = new THREE.PointLight(cfg.color, cfg.intensity, cfg.distance, cfg.decay);
    l.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    l.castShadow = false;
    scene.add(l);
  });

  const stats = {
    mergedStaticMeshes: mergeStats.mergedMeshes,
    sourcePrimitives: mergeStats.sourcePrimitives,
    approxStaticTriangles: mergeStats.approxTriangles,
    lightCount: 1 + pointConfigs.length,
    dynamicShadowCasters: 0,
  };

  return {
    leftDoorPivot,
    rightDoorPivot,
    winHolder,
    recHolder,
    catWestHolder,
    catEastHolder,
    diaryHolder,
    welcomeAnchor,
    consoleWallAnchor,
    counterPos: [0, 1.02, -7.35],
    interactables,
    rainGeo,
    rainSpeed,
    RAIN_N,
    stats,
  };
}
