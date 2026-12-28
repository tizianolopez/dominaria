/*
 * DOMINARIA · Lightweight Boutique Props & Cached GLTF Helper
 *
 * Strictly zero heavy GLTFs and zero dynamic shadow maps:
 *   - loadGLTFModel(): cached loader (castShadow=false, receiveShadow=false) for the
 *     6.1k-tri cognac mid-century lounge chair in the Private Salon
 *   - buildLightweightLantern(): <100-tri brass wall sconce for the townhouse facade
 *   - buildCounterDeskProp(): matte walnut reception desk (tabletop Y=1.02m, clear center
 *     for top-down Discoloco cards, emerald banker's lamp & brass service bell on right edge)
 */
import * as THREE from "../../vendor/three/three.module.min.js";
import { GLTFLoader } from "../../vendor/three/GLTFLoader.js";
import { mergeGeometries } from "../../vendor/three/BufferGeometryUtils.js";

const gltfLoader = new GLTFLoader();
const gltfCache = new Map();

/**
 * Loads a local .gltf model once (cached), clones and scales it to targetHeight/targetWidth,
 * grounds bottom to Y=0, disables dynamic shadows, and clamps roughness for cozy matte lighting.
 */
export function loadGLTFModel(
  url,
  { targetHeight = null, targetWidth = null, castShadow = false, receiveShadow = false } = {}
) {
  if (!gltfCache.has(url)) {
    gltfCache.set(
      url,
      new Promise((resolve) => {
        gltfLoader.load(
          url,
          (gltf) => resolve(gltf.scene),
          undefined,
          (err) => {
            console.warn("[DOMINARIA GLTF] Failed to load", url, err);
            resolve(null);
          }
        );
      })
    );
  }

  return gltfCache.get(url).then((src) => {
    if (!src) return null;
    const root = src.clone(true);
    root.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box.getSize(size);

    let scale = 1;
    if (targetHeight && size.y > 0.0001) scale = targetHeight / size.y;
    else if (targetWidth && size.x > 0.0001) scale = targetWidth / size.x;

    root.scale.setScalar(scale);
    root.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(root);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);

    const wrap = new THREE.Group();
    root.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = Boolean(castShadow);
      obj.receiveShadow = Boolean(receiveShadow);
      if (obj.material) {
        const matsArr = Array.isArray(obj.material) ? obj.material : [obj.material];
        const cloned = matsArr.map((m) => {
          const c = m.clone();
          if ("roughness" in c) c.roughness = Math.max(0.72, c.roughness ?? 0.78);
          if ("envMapIntensity" in c) c.envMapIntensity = 0.15;
          return c;
        });
        obj.material = Array.isArray(obj.material) ? cloned : cloned[0];
      }
    });

    wrap.add(root);
    wrap.userData.size = new THREE.Vector3(size.x * scale, size.y * scale, size.z * scale);
    return wrap;
  });
}

function mergeParts(parts) {
  const buckets = new Map();
  for (const { geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 } of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    if (rx || ry || rz) {
      g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
    }
    if (x || y || z) g.translate(x, y, z);
    if (!buckets.has(mat)) buckets.set(mat, []);
    buckets.get(mat).push(g);
  }
  const group = new THREE.Group();
  buckets.forEach((list, mat) => {
    const merged = mergeGeometries(list, false);
    list.forEach((g) => g.dispose());
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    group.add(mesh);
  });
  return group;
}

/**
 * Builds a sleek <100-triangle Parisian brass wall sconce lantern for the facade.
 */
export function buildLightweightLantern(mats) {
  // Exact triangles: 12 (plate) + 12 (arm) + 12 (cap) + 12 (ring) + 12 (glass hex) + 12 (finial) = 72 tris!
  const parts = [
    { geo: new THREE.BoxGeometry(0.09, 0.22, 0.025), mat: mats.brassAged, x: 0, y: 0, z: -0.02 },
    { geo: new THREE.BoxGeometry(0.028, 0.028, 0.15), mat: mats.brassAged, x: 0, y: 0.06, z: 0.055 },
    { geo: new THREE.ConeGeometry(0.11, 0.085, 6, 1, true), mat: mats.brass, x: 0, y: 0.02, z: 0.13 },
    { geo: new THREE.CylinderGeometry(0.082, 0.082, 0.016, 6, 1, true), mat: mats.brass, x: 0, y: -0.028, z: 0.13 },
    { geo: new THREE.CylinderGeometry(0.066, 0.052, 0.19, 6, 1, true), mat: mats.warmGlow, x: 0, y: -0.125, z: 0.13 },
    { geo: new THREE.ConeGeometry(0.054, 0.055, 6, 1, true), mat: mats.brass, x: 0, y: -0.245, z: 0.13, rx: Math.PI },
  ];
  return mergeParts(parts);
}

/**
 * Builds the cozy walnut reception counter (width 2.60m, depth 0.95m, tabletop Y=1.02m).
 * Keeps the wide matte dark-walnut center completely unobstructed for top-down Discoloco cards,
 * with an emerald banker's lamp and brass service bell tucked cleanly on the right edge.
 */
export function buildCounterDeskProp(mats) {
  const g = new THREE.Group();
  const deskTopMat = mats.walnutDesk || mats.walnutDark;

  const parts = [
    // Recessed brass toe-kick base
    { geo: new THREE.BoxGeometry(2.44, 0.08, 0.80), mat: mats.brassAged, y: 0.04 },
    // Matte dark-walnut counter body
    { geo: new THREE.BoxGeometry(2.50, 0.87, 0.86), mat: mats.walnutDark, y: 0.515 },
    // Subtle vertical front millwork reveals (3 clean panels facing +Z)
    { geo: new THREE.BoxGeometry(0.016, 0.78, 0.014), mat: mats.brassAged, x: -0.82, y: 0.52, z: 0.432 },
    { geo: new THREE.BoxGeometry(0.016, 0.78, 0.014), mat: mats.brassAged, x: 0.0, y: 0.52, z: 0.432 },
    { geo: new THREE.BoxGeometry(0.016, 0.78, 0.014), mat: mats.brassAged, x: 0.82, y: 0.52, z: 0.432 },
    // Brushed brass reveal molding just below tabletop
    { geo: new THREE.BoxGeometry(2.54, 0.022, 0.89), mat: mats.brass, y: 0.955 },
    // Cantilevered matte dark-walnut tabletop slab (exact TOP surface at Y = 1.02m!)
    { geo: new THREE.BoxGeometry(2.60, 0.056, 0.95), mat: deskTopMat, y: 0.992 },
    // Subtle edge molding strip along front edge (flush with tabletop)
    { geo: new THREE.BoxGeometry(2.61, 0.014, 0.014), mat: mats.brassAged, y: 1.012, z: 0.475 },

    // Right edge (x = +1.08, z = -0.22): Emerald glass banker's lamp
    { geo: new THREE.CylinderGeometry(0.072, 0.088, 0.024, 12), mat: mats.brass, x: 1.08, y: 1.032, z: -0.22 },
    { geo: new THREE.CylinderGeometry(0.011, 0.013, 0.30, 8), mat: mats.brass, x: 1.08, y: 1.19, z: -0.22 },
    {
      geo: new THREE.CylinderGeometry(0.052, 0.082, 0.21, 12, 1, false, 0, Math.PI),
      mat: mats.bankerGreen,
      x: 1.08,
      y: 1.345,
      z: -0.20,
      ry: 0.22,
      rz: Math.PI / 2,
    },
    { geo: new THREE.BoxGeometry(0.14, 0.014, 0.036), mat: mats.warmGlow, x: 1.08, y: 1.32, z: -0.20 },

    // Right edge (x = +1.08, z = +0.25): Tactile brass reception service bell
    { geo: new THREE.CylinderGeometry(0.068, 0.076, 0.018, 12), mat: mats.darkMetal, x: 1.08, y: 1.029, z: 0.25 },
    {
      geo: new THREE.SphereGeometry(0.064, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.52),
      mat: mats.brass,
      x: 1.08,
      y: 1.036,
      z: 0.25,
    },
    { geo: new THREE.CylinderGeometry(0.012, 0.014, 0.022, 8), mat: mats.brass, x: 1.08, y: 1.106, z: 0.25 },
  ];

  g.add(mergeParts(parts));

  // Soft floor contact shadow decal
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.05, 1.45), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.004;
  g.add(shadow);

  // Invisible raycast hitbox for reception counter (clicking walks to top-down cards!)
  const counterHit = new THREE.Mesh(
    new THREE.BoxGeometry(2.62, 1.04, 0.98),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  counterHit.position.set(0, 0.52, 0);
  counterHit.userData.interact = { type: "counter", targetZone: "counter" };
  g.add(counterHit);

  // Invisible raycast hitbox specifically for the brass service bell
  const bellHit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, 0.14, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  bellHit.position.set(1.08, 1.09, 0.25);
  bellHit.userData.interact = { type: "bell" };
  g.add(bellHit);

  return { group: g, counterHit, bellHit };
}
