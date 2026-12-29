/*
 * DOMINARIA · Production Three.js WebGL PBR 3D Console Case Engine (All 26 Formats)
 *
 * Shared by:
 *   - 3D Case-in-Hand Modal across every 2D page (web/js/case-modal.js)
 *   - All-Console Showcase & Pilot Lab
 *   - 3D DOMINARIA Boutique Store (Fase 4)
 */
import * as THREE from "../vendor/three/three.module.min.js";

const F = window.DominariaFormats;
const Tex = window.DominariaTextures;

export function createStudioEnv(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0c1019);

  // Soft, controlled gallery bounce panels (NO harsh frontal white glare blowing out text!)
  const softMat = new THREE.MeshBasicMaterial({ color: 0xb8c4d8 });
  const warmMat = new THREE.MeshBasicMaterial({ color: 0xd6ba92 });
  const coolMat = new THREE.MeshBasicMaterial({ color: 0x6f96c4 });

  const topBox = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.5), softMat);
  topBox.position.set(0, 5.8, -0.5);
  topBox.rotation.x = Math.PI / 2;
  envScene.add(topBox);

  const leftBox = new THREE.Mesh(new THREE.PlaneGeometry(4, 6), coolMat);
  leftBox.position.set(-6.2, 1.4, 0.8);
  leftBox.rotation.y = Math.PI / 2.2;
  envScene.add(leftBox);

  const rightBox = new THREE.Mesh(new THREE.PlaneGeometry(4, 6), warmMat);
  rightBox.position.set(6.2, 1.1, 0.6);
  rightBox.rotation.y = -Math.PI / 2.2;
  envScene.add(rightBox);

  const envTex = pmrem.fromScene(envScene, 0.06).texture;
  pmrem.dispose();
  return envTex;
}

function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  const rr = Math.min(r, w * 0.4, h * 0.4);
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

function makeCanvasTexture(canvas, maxAniso = 8, isSRGB = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = Math.min(16, maxAniso || 8);
  if (isSRGB && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const _urlTexCache = new Map();
function loadUrlTexture(url, maxAniso = 8, isSRGB = true) {
  if (!url) return Promise.resolve(null);
  if (_urlTexCache.has(url)) {
    return _urlTexCache.get(url).then((t) => (t ? t.clone() : null)).then((c) => {
      if (c) c.needsUpdate = true;
      return c;
    });
  }
  const p = new Promise((resolve) => {
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    loader.load(
      url,
      (t) => {
        t.anisotropy = Math.min(16, maxAniso || 8);
        if (isSRGB && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
        resolve(t);
      },
      undefined,
      () => resolve(null)
    );
  });
  _urlTexCache.set(url, p);
  return p.then((t) => (t ? t.clone() : null)).then((c) => {
    if (c) c.needsUpdate = true;
    return c;
  });
}

function buildManualClip(material, width = 0.125, height = 0.068, depth = 0.022) {
  const g = new THREE.Group();
  const arm = new THREE.Mesh(
    new THREE.ExtrudeGeometry(roundedRectShape(width, height, 0.015), {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.0025,
      bevelSize: 0.0025,
      bevelSegments: 2,
    }),
    material
  );
  arm.position.set(-width * 0.42, 0, -depth);
  g.add(arm);

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.02, height * 0.84, depth + 0.005), material);
  post.position.set(0.01, 0, -depth * 0.5);
  g.add(post);
  return g;
}

function buildBookletMesh(w, h, thickness, frontTex, paperColor = 0xe8e4d9, inline = false) {
  const edgeMat = new THREE.MeshStandardMaterial({ color: paperColor, roughness: 0.92, envMapIntensity: 0.15 });
  // Matte low-glare printed manual stock so text stays razor-sharp and never washes out!
  const frontMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    roughness: inline ? 0.92 : 0.9,
    metalness: 0.0,
    envMapIntensity: inline ? 0.1 : 0.12,
    ...(inline
      ? {
          emissive: new THREE.Color(0xffffff),
          emissiveMap: frontTex,
          emissiveIntensity: 0.14,
        }
      : {}),
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, thickness), [
    edgeMat,
    edgeMat,
    edgeMat,
    edgeMat,
    frontMat,
    edgeMat,
  ]);
  mesh.userData.isCaseBooklet = true;
  return { mesh, frontMat };
}

function buildClipContrastStrip(w, h) {
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({
      color: 0x0a0d14,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    })
  );
}

function createShellMaterial(fmt, inline = false) {
  const isClear = fmt.material === "plastic_clear" || fmt.material === "jewel_clear";
  const isTranslucent = fmt.material === "plastic_translucent";
  const shellHex = new THREE.Color(fmt.shellColor || "#0046b8");
  return new THREE.MeshPhysicalMaterial({
    color: shellHex,
    roughness: inline ? (isClear ? 0.2 : isTranslucent ? 0.34 : 0.44) : isClear ? 0.12 : isTranslucent ? 0.22 : 0.30,
    metalness: 0.02,
    clearcoat: inline ? (isClear ? 0.52 : 0.32) : isClear ? 0.85 : 0.62,
    clearcoatRoughness: inline ? 0.22 : isClear ? 0.08 : 0.16,
    envMapIntensity: inline ? 0.2 : 0.72,
    transparent: isClear || isTranslucent,
    opacity: isClear ? (fmt.shellAlpha || 0.42) : isTranslucent ? (fmt.shellAlpha || 0.88) : 1.0,
    ...(inline && !isClear
      ? {
          emissive: shellHex.clone(),
          emissiveIntensity: 0.16,
        }
      : {}),
  });
}

function createClipMaterial(fmt, inline = false) {
  const isClear = fmt.material === "plastic_clear" || fmt.material === "jewel_clear";
  const c = new THREE.Color(fmt.shellEdge || fmt.shellColor || "#0b58d4");
  return new THREE.MeshPhysicalMaterial({
    color: c,
    roughness: inline ? 0.32 : 0.22,
    metalness: 0.02,
    clearcoat: inline ? 0.36 : 0.55,
    clearcoatRoughness: inline ? 0.2 : 0.16,
    envMapIntensity: inline ? 0.2 : 0.65,
    transparent: isClear || fmt.material === "plastic_translucent",
    opacity: isClear ? 0.72 : 0.94,
  });
}

/**
 * 1. OPTICAL DISC CASES (PS5, PS4, PSVR, PS3, PS2 PAL, PS1 PAL Jewel, PSP, Wii, Wii U,
 *    GameCube 80mm Mini-DVD + Memory Card bay, Xbox Series/One/360/OG, Dreamcast, PC DVD)
 */
async function buildOpticalDiscCase(game, fmt, entry, maxAniso, opts = {}) {
  const inline = Boolean(opts && opts.inline);
  const ownedTextures = new Set();
  const trackTex = (tex) => {
    if (tex) ownedTextures.add(tex);
    return tex;
  };
  const shelfMatchMats = [];
  const W = fmt.wMm / 100;
  const H = fmt.hMm / 100;
  const D = fmt.dMm / 100;
  const R = Math.max(0.014, (fmt.cornerRadiusMm || 2.5) * 0.011);
  const isBluePS = ["ps5", "ps4", "psvr"].includes(fmt.id);
  const isClearCrystal = ["ps3", "psp"].includes(fmt.id);
  const isJewel = fmt.material === "jewel_clear";
  const isMiniGC = fmt.mediaType === "gamecube_mini_80";
  const isPS1 = fmt.mediaType === "ps1_cd_120";
  const isUMD = fmt.mediaType === "umd_60";

  const [frontC, spineC, backC, discC, bookletC, trayTex, leftTex] = await Promise.all([
    Tex.renderFrontCanvas(game, fmt, { pxPerMm: 7 }),
    Tex.renderSpineCanvas(game, fmt, { pxPerMm: 7 }),
    Tex.renderBackCanvas(game, fmt, { pxPerMm: 7 }),
    Tex.renderDiscCanvas(game, fmt),
    Tex.renderBookletCanvas(game, fmt, entry),
    isBluePS ? loadUrlTexture("img/cases/ps4_tray.jpg?v=3", maxAniso) : Promise.resolve(null),
    isBluePS
      ? loadUrlTexture("img/cases/ps4_left.jpg?v=3", maxAniso)
      : isClearCrystal
        ? loadUrlTexture("img/cases/switch_left.jpg?v=3", maxAniso)
        : Promise.resolve(null),
  ]);

  if (leftTex) {
    leftTex.wrapS = THREE.RepeatWrapping;
    leftTex.repeat.x = -1;
    leftTex.offset.x = 1;
  }

  const frontTex = trackTex(makeCanvasTexture(frontC, maxAniso));
  const spineTex = trackTex(makeCanvasTexture(spineC, maxAniso));
  const backTex = trackTex(makeCanvasTexture(backC, maxAniso));
  const discTex = trackTex(makeCanvasTexture(discC, maxAniso));
  let bookletTex = trackTex(makeCanvasTexture(bookletC, maxAniso));
  const finalTrayTex = trayTex || trackTex(makeCanvasTexture(Tex.renderMoldedTrayCanvas(fmt, "right"), maxAniso));
  const finalLeftTex = leftTex || trackTex(makeCanvasTexture(Tex.renderMoldedTrayCanvas(fmt, "left"), maxAniso));

  const root = new THREE.Group();
  const shellMat = createShellMaterial(fmt, inline);
  if (inline && shellMat.emissiveIntensity > 0) {
    shelfMatchMats.push({ mat: shellMat, shelfEmissive: 0.16, handEmissive: 0.04 });
  }
  const clipMat = createClipMaterial(fmt, inline);
  const trayBaseMat = new THREE.MeshPhysicalMaterial({
    map: finalTrayTex,
    color: 0xffffff,
    roughness: inline ? 0.42 : 0.34,
    clearcoat: inline ? 0.22 : 0.35,
    envMapIntensity: inline ? 0.2 : 0.48,
  });

  // --- RIGHT HALF ---
  const rightHalf = new THREE.Group();
  root.add(rightHalf);

  const backExtrude = new THREE.ExtrudeGeometry(roundedRectShape(W, H, R), {
    depth: D * 0.56,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.007,
    bevelSegments: 3,
  });
  backExtrude.translate(0, 0, -D * 0.5);
  rightHalf.add(new THREE.Mesh(backExtrude, shellMat));

  const backPaperMat = new THREE.MeshPhysicalMaterial({
    map: backTex,
    roughness: inline ? 0.52 : 0.36,
    clearcoat: inline ? 0.22 : 0.38,
    clearcoatRoughness: inline ? 0.24 : 0.18,
    envMapIntensity: inline ? 0.18 : 0.38,
    ...(inline ? { emissive: new THREE.Color(0xffffff), emissiveMap: backTex, emissiveIntensity: 0.12 } : {}),
  });
  if (inline) shelfMatchMats.push({ mat: backPaperMat, shelfEmissive: 0.12, handEmissive: 0.06 });
  const backPaper = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.048, H - 0.068), backPaperMat);
  backPaper.position.set(0, -0.008, -D * 0.5 - 0.008);
  backPaper.rotation.y = Math.PI;
  rightHalf.add(backPaper);

  const spineMat = new THREE.MeshPhysicalMaterial({
    map: spineTex,
    roughness: inline ? 0.52 : 0.34,
    clearcoat: inline ? 0.22 : 0.42,
    clearcoatRoughness: inline ? 0.22 : 0.16,
    envMapIntensity: inline ? 0.18 : 0.42,
    ...(inline ? { emissive: new THREE.Color(0xffffff), emissiveMap: spineTex, emissiveIntensity: 0.14 } : {}),
  });
  if (inline) shelfMatchMats.push({ mat: spineMat, shelfEmissive: 0.14, handEmissive: 0.06 });
  const spineMesh = new THREE.Mesh(new THREE.PlaneGeometry(D - 0.012, H - 0.056), spineMat);
  spineMesh.position.set(-W / 2 - 0.008, -0.008, 0);
  spineMesh.rotation.y = -Math.PI / 2;
  rightHalf.add(spineMesh);

  // Molded interior tray plane
  const trayPlane = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.018, H - 0.018), trayBaseMat);
  trayPlane.position.set(0, 0, D * 0.066);
  rightHalf.add(trayPlane);

  // Authentic disc radius & vertical center (PS2 & GameCube sit slightly lower to fit Memory Card bays above!)
  const hasMemBay = fmt.memoryCardSlot === "ps2_8mb" || fmt.memoryCardSlot === "gc_memcard";
  const discRadius = isMiniGC ? 0.40 : isUMD ? 0.31 : Math.min(0.575, Math.min(W, H) * 0.435);
  const discY = hasMemBay ? -H * 0.11 : -0.01;

  // Molded 3D circular well ring framing the disc cavity
  const wellRing = new THREE.Mesh(new THREE.TorusGeometry(discRadius + 0.032, 0.013, 12, 64), clipMat);
  wellRing.position.set(0, discY, D * 0.078);
  rightHalf.add(wellRing);

  // Authentic 3D Memory Card Holder Bay (PS2 8MB MagicGate & GameCube Memory Card 251!)
  if (hasMemBay) {
    const bayY = H * 0.34;
    const bayW = fmt.memoryCardSlot === "ps2_8mb" ? 0.56 : 0.44;
    const bayH = fmt.memoryCardSlot === "ps2_8mb" ? 0.34 : 0.36;
    const recessMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(fmt.trayInner || "#080c16"), roughness: 0.55 });
    const bayBack = new THREE.Mesh(new THREE.BoxGeometry(bayW, bayH, 0.018), recessMat);
    bayBack.position.set(0, bayY, D * 0.072);
    rightHalf.add(bayBack);

    // Molded retaining walls around Memory Card slot
    for (const sx of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.028, bayH + 0.03, 0.036), clipMat);
      wall.position.set(sx * (bayW / 2 + 0.012), bayY, D * 0.084);
      rightHalf.add(wall);
    }
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(bayW + 0.05, 0.026, 0.036), clipMat);
    topBar.position.set(0, bayY + bayH / 2 + 0.012, D * 0.084);
    rightHalf.add(topBar);
    const botTab = new THREE.Mesh(new THREE.BoxGeometry(bayW * 0.48, 0.024, 0.036), clipMat);
    botTab.position.set(0, bayY - bayH / 2 - 0.01, D * 0.084);
    rightHalf.add(botTab);
  }

  // Real 3D Optical Disc (120mm Blu-ray/DVD/PS1 Black CD, 80mm GameCube Mini-DVD, or 60mm PSP UMD!)
  const discGroup = new THREE.Group();
  discGroup.position.set(0, discY, D * 0.105);

  const discGeo = new THREE.CylinderGeometry(discRadius, discRadius, 0.012, 72);
  discGeo.rotateX(Math.PI / 2);
  const discSideMat = new THREE.MeshPhysicalMaterial({
    color: isPS1 ? 0x101218 : 0xc9e0ff,
    metalness: isPS1 ? 0.35 : 0.65,
    roughness: 0.12,
    iridescence: isPS1 ? 0.4 : 0.9,
    iridescenceIOR: 1.45,
  });
  const discTopMat = new THREE.MeshPhysicalMaterial({
    map: discTex,
    roughness: 0.14,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    iridescence: 0.42,
    iridescenceIOR: 1.38,
    transparent: true,
  });
  const discMesh = new THREE.Mesh(discGeo, [discSideMat, discTopMat, discSideMat]);
  discGroup.add(discMesh);

  // PSP UMD translucent white protective shell around the 60mm mini-disc!
  if (isUMD) {
    const umdFrame = new THREE.Mesh(
      new THREE.TorusGeometry(discRadius + 0.02, 0.022, 10, 48),
      new THREE.MeshPhysicalMaterial({ color: 0xf4f7fb, roughness: 0.16, clearcoat: 0.9 })
    );
    discGroup.add(umdFrame);
  }
  rightHalf.add(discGroup);

  // Sculpted 3D 3-petal push-button spindle hub!
  const hubGroup = new THREE.Group();
  hubGroup.position.set(0, discY, D * 0.092);
  const hubScale = isMiniGC ? 0.95 : isUMD ? 0.7 : 1.0;
  hubGroup.scale.setScalar(hubScale);
  const hubBase = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.088, 0.036, 28).rotateX(Math.PI / 2), clipMat);
  hubGroup.add(hubBase);
  const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.044, 24).rotateX(Math.PI / 2), shellMat);
  hubCap.position.z = 0.008;
  hubGroup.add(hubCap);
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3 + Math.PI / 6;
    const petal = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.062, 0.032), clipMat);
    petal.position.set(Math.cos(ang) * 0.054, Math.sin(ang) * 0.054, 0.008);
    petal.rotation.z = ang + Math.PI / 2;
    hubGroup.add(petal);
  }
  rightHalf.add(hubGroup);

  // --- LEFT HINGED COVER ---
  const lidPivot = new THREE.Group();
  lidPivot.position.set(-W / 2, 0, D * 0.06);
  root.add(lidPivot);

  const lidHalf = new THREE.Group();
  lidHalf.position.set(W / 2, 0, 0);
  lidPivot.add(lidHalf);

  const lidExtrude = new THREE.ExtrudeGeometry(roundedRectShape(W, H, R), {
    depth: D * 0.44,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.007,
    bevelSegments: 3,
  });
  lidHalf.add(new THREE.Mesh(lidExtrude, shellMat));

  // Leave iconic wider translucent plastic top lip on Blu-ray cases (PS5, PS4, PSVR, PS3, Xbox Series/One)!
  const hasBlurayLip = ["ps5", "ps4", "psvr", "ps3", "xbox_series", "xbox_one"].includes(fmt.id);
  const frontPadY = hasBlurayLip ? 0.092 : isJewel ? 0.048 : 0.064;
  const frontShiftY = hasBlurayLip ? -0.022 : 0;

  const frontPaperMat = new THREE.MeshPhysicalMaterial({
    map: frontTex,
    roughness: inline ? 0.54 : 0.34,
    clearcoat: inline ? 0.24 : 0.45,
    clearcoatRoughness: inline ? 0.24 : 0.16,
    envMapIntensity: inline ? 0.18 : 0.4,
    ...(inline ? { emissive: new THREE.Color(0xffffff), emissiveMap: frontTex, emissiveIntensity: 0.16 } : {}),
  });
  if (inline) shelfMatchMats.push({ mat: frontPaperMat, shelfEmissive: 0.16, handEmissive: 0.05 });
  const frontPaper = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.05, H - frontPadY), frontPaperMat);
  frontPaper.position.set(0.004, frontShiftY, D * 0.44 + 0.008);
  lidHalf.add(frontPaper);

  const leftMoldPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.018, H - 0.018),
    new THREE.MeshPhysicalMaterial({
      map: finalLeftTex,
      color: 0xffffff,
      roughness: inline ? 0.42 : 0.34,
      clearcoat: inline ? 0.22 : 0.32,
      envMapIntensity: inline ? 0.18 : 0.45,
    })
  );
  leftMoldPlane.position.set(0, 0, -0.002);
  leftMoldPlane.rotation.y = Math.PI;
  lidHalf.add(leftMoldPlane);

  const bkW = W - 0.16;
  const bkH = H - 0.19;
  const { mesh: bookletMesh, frontMat: bookletMat } = buildBookletMesh(bkW, bkH, 0.014, bookletTex, 0xe8edf7, inline);
  bookletMesh.position.set(0.016, 0, -0.011);
  bookletMesh.rotation.y = Math.PI;
  lidHalf.add(bookletMesh);

  // Two real 3D molded manual retaining clips gripping the booklet!
  const topClip = buildManualClip(clipMat, 0.125, 0.068, 0.022);
  topClip.position.set(W / 2 - 0.046, H * 0.24, -0.004);
  if (!inline) topClip.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  lidHalf.add(topClip);

  const botClip = buildManualClip(clipMat, 0.125, 0.068, 0.022);
  botClip.position.set(W / 2 - 0.046, -H * 0.24, -0.004);
  if (!inline) botClip.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  lidHalf.add(botClip);

  if (inline) {
    // Non-shadow subtle clip contrast strips over the matte 2048px manual (0 shadow-map cost!)
    for (const cy of [H * 0.24, -H * 0.24]) {
      const strip = buildClipContrastStrip(0.132, 0.076);
      strip.position.set(W / 2 - 0.102, cy - 0.006, -0.0195);
      strip.rotation.y = Math.PI;
      lidHalf.add(strip);
    }
  } else {
    bookletMesh.receiveShadow = true;
  }

  discGroup.traverse((o) => { o.userData.isCaseMedia = true; });

  const bookletBasePos = bookletMesh.position.clone();

  return {
    group: root,
    bookletInfo: { mesh: bookletMesh, basePos: bookletBasePos, pullAxis: "lid" },
    mediaTarget: discGroup,
    outerW: W + 0.014,
    outerH: H + 0.014,
    outerD: D + 0.014,
    shelfMatchMats,
    ownedTextures,
    async updateBooklet(newEntry) {
      const c = await Tex.renderBookletCanvas(game, fmt, newEntry);
      const nextTex = trackTex(makeCanvasTexture(c, maxAniso));
      const old = bookletTex;
      bookletTex = nextTex;
      bookletMat.map = nextTex;
      if (bookletMat.emissiveMap) bookletMat.emissiveMap = nextTex;
      bookletMat.needsUpdate = true;
      if (old) {
        ownedTextures.delete(old);
        old.dispose();
      }
    },
    animate(openT, dt, elapsed, bkHover = 0, bkPull = 0) {
      // Open flat to -180deg (-Math.PI) so the printed left manual lies completely flush face-forward!
      lidPivot.rotation.y = -openT * Math.PI;
      root.position.x = openT * (W * 0.50);
      discGroup.position.z = D * 0.105 + openT * 0.034;
      if (openT > 0.35) discMesh.rotation.z -= dt * 0.65;
      // Tactile hover peek + physical slide-out from beneath the 3D plastic clips!
      bookletMesh.position.set(
        bookletBasePos.x - bkHover * 0.035 - bkPull * 0.22,
        bookletBasePos.y + bkHover * 0.03 + bkPull * 0.28,
        bookletBasePos.z - bkHover * 0.015 - bkPull * 0.12
      );
      bookletMesh.rotation.z = bkPull * 0.06;
    },
  };
}

/**
 * 2. HINGED CARTRIDGE CASES (Nintendo Switch, PS Vita, Nintendo DS PAL w/ upper GBA bay, Nintendo 3DS)
 */
async function buildHingedCartCase(game, fmt, entry, maxAniso, opts = {}) {
  const inline = Boolean(opts && opts.inline);
  const ownedTextures = new Set();
  const trackTex = (tex) => {
    if (tex) ownedTextures.add(tex);
    return tex;
  };
  const shelfMatchMats = [];
  const W = fmt.wMm / 100;
  const H = fmt.hMm / 100;
  const D = fmt.dMm / 100;
  const R = 0.026;
  const isSwitch = fmt.id === "switch";
  const isDS = fmt.id === "nds";
  const is3DS = fmt.id === "n3ds";

  const [frontC, spineC, backC, bookletC, innerTrayC, leftTex, coverArtTex] = await Promise.all([
    Tex.renderFrontCanvas(game, fmt, { pxPerMm: 7 }),
    Tex.renderSpineCanvas(game, fmt, { pxPerMm: 7 }),
    Tex.renderBackCanvas(game, fmt, { pxPerMm: 7 }),
    Tex.renderBookletCanvas(game, fmt, entry),
    isSwitch ? Tex.renderSwitchInnerArtCanvas(game) : Promise.resolve(null),
    isSwitch || isDS ? loadUrlTexture("img/cases/switch_left.jpg?v=3", maxAniso) : Promise.resolve(null),
    loadUrlTexture(Tex.proxiedUrl(game.cover_url), maxAniso),
  ]);

  if (leftTex) {
    leftTex.wrapS = THREE.RepeatWrapping;
    leftTex.repeat.x = -1;
    leftTex.offset.x = 1;
  }

  const frontTex = trackTex(makeCanvasTexture(frontC, maxAniso));
  const spineTex = trackTex(makeCanvasTexture(spineC, maxAniso));
  const backTex = trackTex(makeCanvasTexture(backC, maxAniso));
  const trayTex = innerTrayC ? trackTex(makeCanvasTexture(innerTrayC, maxAniso)) : null;
  let bookletTex = trackTex(makeCanvasTexture(bookletC, maxAniso));

  const root = new THREE.Group();
  const shellMat = createShellMaterial(fmt, inline);
  if (inline && shellMat.emissiveIntensity > 0) {
    shelfMatchMats.push({ mat: shellMat, shelfEmissive: 0.16, handEmissive: 0.04 });
  }
  const clipMat = createClipMaterial(fmt, inline);

  const rightHalf = new THREE.Group();
  root.add(rightHalf);

  const backExtrude = new THREE.ExtrudeGeometry(roundedRectShape(W, H, R), {
    depth: D * 0.56,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 3,
  });
  backExtrude.translate(0, 0, -D * 0.5);
  rightHalf.add(new THREE.Mesh(backExtrude, shellMat));

  const backPaperMat = new THREE.MeshPhysicalMaterial({
    map: backTex,
    roughness: inline ? 0.52 : 0.24,
    clearcoat: inline ? 0.22 : 0.72,
    envMapIntensity: inline ? 0.18 : 0.45,
    ...(inline ? { emissive: new THREE.Color(0xffffff), emissiveMap: backTex, emissiveIntensity: 0.12 } : {}),
  });
  if (inline) shelfMatchMats.push({ mat: backPaperMat, shelfEmissive: 0.12, handEmissive: 0.06 });
  const backPaper = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.04, H - 0.05), backPaperMat);
  backPaper.position.set(0, 0, -D * 0.5 - 0.007);
  backPaper.rotation.y = Math.PI;
  rightHalf.add(backPaper);

  const spineMat = new THREE.MeshPhysicalMaterial({
    map: spineTex,
    roughness: inline ? 0.52 : 0.22,
    clearcoat: inline ? 0.22 : 0.78,
    envMapIntensity: inline ? 0.18 : 0.45,
    ...(inline ? { emissive: new THREE.Color(0xffffff), emissiveMap: spineTex, emissiveIntensity: 0.14 } : {}),
  });
  if (inline) shelfMatchMats.push({ mat: spineMat, shelfEmissive: 0.14, handEmissive: 0.06 });
  const spineMesh = new THREE.Mesh(new THREE.PlaneGeometry(D - 0.008, H - 0.04), spineMat);
  spineMesh.position.set(-W / 2 - 0.007, 0, 0);
  spineMesh.rotation.y = -Math.PI / 2;
  rightHalf.add(spineMesh);

  const trayPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.018, H - 0.018),
    new THREE.MeshPhysicalMaterial({
      map: trayTex || null,
      color: trayTex ? 0xffffff : new THREE.Color(fmt.trayColor || "#e4eaf2"),
      roughness: 0.19,
      clearcoat: 0.55,
    })
  );
  trayPlane.position.set(0, 0, D * 0.064);
  rightHalf.add(trayPlane);

  // Authentic DS PAL upper GBA cartridge holder slot!
  if (isDS) {
    const gbaBay = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.36, 0.022),
      new THREE.MeshStandardMaterial({ color: 0xc2cdd9, roughness: 0.45 })
    );
    gbaBay.position.set(0, H * 0.26, D * 0.072);
    rightHalf.add(gbaBay);
    for (const sx of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.38, 0.04), clipMat);
      r.position.set(sx * 0.33, H * 0.26, D * 0.088);
      rightHalf.add(r);
    }
  }

  // Cartridge cradle & authentic 3D Game Card / DS / 3DS Cart!
  const cradleX = isSwitch ? -0.028 : 0;
  const cradleY = isSwitch ? -0.525 : isDS ? -0.22 : -0.06;
  const cw = isDS || is3DS ? 0.35 : 0.232;
  const ch = isDS || is3DS ? 0.35 : 0.335;

  const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.022, ch + 0.03, 0.038), clipMat);
  leftRail.position.set(cradleX - cw / 2 - 0.016, cradleY, D * 0.088);
  rightHalf.add(leftRail);
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.04, 0.022, 0.038), clipMat);
  topRail.position.set(cradleX, cradleY + ch / 2 + 0.016, D * 0.088);
  rightHalf.add(topRail);
  const botRail = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.04, 0.022, 0.038), clipMat);
  botRail.position.set(cradleX, cradleY - ch / 2 - 0.016, D * 0.088);
  rightHalf.add(botRail);

  const cartGroup = new THREE.Group();
  cartGroup.position.set(cradleX, cradleY, D * 0.108);

  const cartShape = new THREE.Shape();
  cartShape.moveTo(-cw / 2, -ch / 2);
  cartShape.lineTo(cw / 2, -ch / 2);
  if (is3DS) {
    // Authentic Nintendo 3DS right-upper anti-DS protrusion notch!
    cartShape.lineTo(cw / 2, ch / 2 - 0.08);
    cartShape.lineTo(cw / 2 + 0.038, ch / 2 - 0.08);
    cartShape.lineTo(cw / 2 + 0.038, ch / 2);
  } else {
    cartShape.lineTo(cw / 2, ch / 2 - 0.036);
    cartShape.lineTo(cw / 2 - 0.036, ch / 2);
  }
  cartShape.lineTo(-cw / 2 + 0.014, ch / 2);
  cartShape.quadraticCurveTo(-cw / 2, ch / 2, -cw / 2, ch / 2 - 0.014);
  cartShape.closePath();

  const cartGeo = new THREE.ExtrudeGeometry(cartShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  cartGeo.translate(0, 0, -0.016);
  const cartColor = is3DS ? 0xeef1f5 : isDS ? 0x3b4048 : 0x20232a;
  cartGroup.add(new THREE.Mesh(cartGeo, new THREE.MeshStandardMaterial({ color: cartColor, roughness: 0.42, metalness: 0.05 })));

  const stickerMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(cw * 0.80, ch * 0.70),
    new THREE.MeshPhysicalMaterial({ map: coverArtTex, roughness: 0.22, clearcoat: 0.65 })
  );
  stickerMesh.position.set(-0.003, 0.012, 0.021);
  cartGroup.add(stickerMesh);

  if (isSwitch) {
    const redStrip = new THREE.Mesh(new THREE.PlaneGeometry(cw * 0.80, 0.038), new THREE.MeshBasicMaterial({ color: 0xe60012 }));
    redStrip.position.set(-0.003, ch * 0.352, 0.0215);
    cartGroup.add(redStrip);
  }

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf0c960, metalness: 0.94, roughness: 0.16 });
  for (let i = 0; i < 8; i++) {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(cw * 0.065, 0.048, 0.036), goldMat);
    pin.position.set(-cw * 0.36 + i * (cw * 0.103), -ch / 2 + 0.022, -0.002);
    cartGroup.add(pin);
  }
  rightHalf.add(cartGroup);

  // --- LEFT HINGED FRONT COVER ---
  const lidPivot = new THREE.Group();
  lidPivot.position.set(-W / 2, 0, D * 0.06);
  root.add(lidPivot);

  const lidHalf = new THREE.Group();
  lidHalf.position.set(W / 2, 0, 0);
  lidPivot.add(lidHalf);

  const lidExtrude = new THREE.ExtrudeGeometry(roundedRectShape(W, H, R), {
    depth: D * 0.44,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 3,
  });
  lidHalf.add(new THREE.Mesh(lidExtrude, shellMat));

  const frontPaperMat = new THREE.MeshPhysicalMaterial({
    map: frontTex,
    roughness: inline ? 0.54 : 0.22,
    clearcoat: inline ? 0.24 : 0.88,
    clearcoatRoughness: inline ? 0.22 : 0.06,
    envMapIntensity: inline ? 0.18 : 0.5,
    ...(inline ? { emissive: new THREE.Color(0xffffff), emissiveMap: frontTex, emissiveIntensity: 0.16 } : {}),
  });
  if (inline) shelfMatchMats.push({ mat: frontPaperMat, shelfEmissive: 0.16, handEmissive: 0.05 });
  const frontPaper = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.042, H - 0.056), frontPaperMat);
  frontPaper.position.set(0.004, 0, D * 0.44 + 0.007);
  lidHalf.add(frontPaper);

  const leftMoldPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.018, H - 0.018),
    new THREE.MeshPhysicalMaterial({
      map: leftTex || null,
      color: leftTex ? 0xffffff : new THREE.Color(fmt.trayColor || "#e4eaf2"),
      roughness: inline ? 0.34 : 0.18,
      clearcoat: inline ? 0.24 : 0.56,
      envMapIntensity: inline ? 0.18 : 0.45,
    })
  );
  leftMoldPlane.position.set(0, 0, -0.002);
  leftMoldPlane.rotation.y = Math.PI;
  lidHalf.add(leftMoldPlane);

  const bkW = W - 0.145;
  const bkH = H - 0.185;
  const { mesh: bookletMesh, frontMat: bookletMat } = buildBookletMesh(bkW, bkH, 0.011, bookletTex, 0xf4f5f8, inline);
  bookletMesh.position.set(0.012, 0, -0.009);
  bookletMesh.rotation.y = Math.PI;
  lidHalf.add(bookletMesh);

  const topClip = buildManualClip(clipMat, 0.115, 0.065, 0.018);
  topClip.position.set(W / 2 - 0.04, H * 0.23, -0.003);
  if (!inline) topClip.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  lidHalf.add(topClip);
  const botClip = buildManualClip(clipMat, 0.115, 0.065, 0.018);
  botClip.position.set(W / 2 - 0.04, -H * 0.23, -0.003);
  if (!inline) botClip.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  lidHalf.add(botClip);

  if (inline) {
    for (const cy of [H * 0.23, -H * 0.23]) {
      const strip = buildClipContrastStrip(0.122, 0.072);
      strip.position.set(W / 2 - 0.092, cy - 0.005, -0.0155);
      strip.rotation.y = Math.PI;
      lidHalf.add(strip);
    }
  } else {
    bookletMesh.receiveShadow = true;
  }

  cartGroup.traverse((o) => { o.userData.isCaseMedia = true; });
  const bookletBasePos = bookletMesh.position.clone();

  return {
    group: root,
    bookletInfo: { mesh: bookletMesh, basePos: bookletBasePos, pullAxis: "lid" },
    mediaTarget: cartGroup,
    outerW: W + 0.012,
    outerH: H + 0.012,
    outerD: D + 0.012,
    shelfMatchMats,
    ownedTextures,
    async updateBooklet(newEntry) {
      const c = await Tex.renderBookletCanvas(game, fmt, newEntry);
      const nextTex = trackTex(makeCanvasTexture(c, maxAniso));
      const old = bookletTex;
      bookletTex = nextTex;
      bookletMat.map = nextTex;
      if (bookletMat.emissiveMap) bookletMat.emissiveMap = nextTex;
      bookletMat.needsUpdate = true;
      if (old) {
        ownedTextures.delete(old);
        old.dispose();
      }
    },
    animate(openT, dt, elapsed, bkHover = 0, bkPull = 0) {
      lidPivot.rotation.y = -openT * Math.PI;
      root.position.x = openT * (W * 0.50);
      cartGroup.position.z = D * 0.108 + openT * 0.042;
      cartGroup.rotation.y = openT > 0.5 ? Math.sin(elapsed * 1.35) * 0.12 : 0;
      bookletMesh.position.set(
        bookletBasePos.x - bkHover * 0.03 - bkPull * 0.18,
        bookletBasePos.y + bkHover * 0.03 + bkPull * 0.26,
        bookletBasePos.z - bkHover * 0.014 - bkPull * 0.10
      );
      bookletMesh.rotation.z = bkPull * 0.05;
    },
  };
}

/**
 * 3. VINTAGE CARDBOARD SLIDE-TRAY BOXES (N64, SNES PAL, NES, GBA, GB, Mega Drive)
 */
async function buildCardboardBox(game, fmt, entry, maxAniso, opts = {}) {
  const inline = Boolean(opts && opts.inline);
  const ownedTextures = new Set();
  const trackTex = (tex) => {
    if (tex) ownedTextures.add(tex);
    return tex;
  };
  const shelfMatchMats = [];
  const W = fmt.wMm / 100;
  const H = fmt.hMm / 100;
  const D = fmt.dMm / 100;

  const [frontC, spineC, backC, bookletC, cartLabelC, cardTex] = await Promise.all([
    Tex.renderFrontCanvas(game, fmt, { pxPerMm: 6.5 }),
    Tex.renderSpineCanvas(game, fmt, { pxPerMm: 6.5 }),
    Tex.renderBackCanvas(game, fmt, { pxPerMm: 6.5 }),
    Tex.renderBookletCanvas(game, fmt, entry),
    Tex.renderCartLabelCanvas(game, fmt),
    loadUrlTexture("img/cases/n64_cardboard_tex.jpg?v=3", maxAniso),
  ]);

  const frontTex = trackTex(makeCanvasTexture(frontC, maxAniso));
  const spineTex = trackTex(makeCanvasTexture(spineC, maxAniso));
  const backTex = trackTex(makeCanvasTexture(backC, maxAniso));
  const cartLabelTex = trackTex(makeCanvasTexture(cartLabelC, maxAniso));
  let bookletTex = trackTex(makeCanvasTexture(bookletC, maxAniso));

  const root = new THREE.Group();
  const matte = (map, color = 0xffffff, shelfEmissive = 0, handEmissive = 0) => {
    const m = new THREE.MeshStandardMaterial({
      map: map || null,
      color,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: inline ? 0.16 : 0.25,
      ...(inline && shelfEmissive > 0
        ? {
            emissive: map ? new THREE.Color(0xffffff) : new THREE.Color(color),
            emissiveMap: map || null,
            emissiveIntensity: shelfEmissive,
          }
        : {}),
    });
    if (inline && shelfEmissive > 0) {
      shelfMatchMats.push({ mat: m, shelfEmissive, handEmissive });
    }
    return m;
  };
  const darkCard = matte(null, new THREE.Color(fmt.shellColor || "#181513"), inline ? 0.14 : 0, 0.04);
  const innerKraft = matte(cardTex, 0xd8cdb8);
  const frontMat = matte(frontTex, 0xffffff, inline ? 0.16 : 0, 0.05);
  const backMat = matte(backTex, 0xffffff, inline ? 0.12 : 0, 0.06);
  const spineMat = matte(spineTex, 0xffffff, inline ? 0.14 : 0, 0.06);

  const t = 0.012;
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, t), [darkCard, darkCard, darkCard, darkCard, frontMat, innerKraft]);
  frontWall.position.z = D / 2 - t / 2;
  root.add(frontWall);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, t), [darkCard, darkCard, darkCard, darkCard, innerKraft, backMat]);
  backWall.position.z = -D / 2 + t / 2;
  root.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(t, H, D), [innerKraft, spineMat, darkCard, darkCard, darkCard, darkCard]);
  leftWall.position.x = -W / 2 + t / 2;
  root.add(leftWall);

  const topWall = new THREE.Mesh(new THREE.BoxGeometry(W, t, D), [darkCard, darkCard, darkCard, innerKraft, darkCard, darkCard]);
  topWall.position.y = H / 2 - t / 2;
  root.add(topWall);

  const botWall = new THREE.Mesh(new THREE.BoxGeometry(W, t, D), [darkCard, darkCard, innerKraft, darkCard, darkCard, darkCard]);
  botWall.position.y = -H / 2 + t / 2;
  root.add(botWall);

  // Hinged right-side tuck flap + tongue
  const flapPivot = new THREE.Group();
  flapPivot.position.set(W / 2, 0, -D / 2);
  root.add(flapPivot);
  const flapMesh = new THREE.Mesh(new THREE.BoxGeometry(t, H - 0.012, D), [spineMat, innerKraft, darkCard, darkCard, darkCard, darkCard]);
  flapMesh.position.set(0, 0, D / 2);
  flapPivot.add(flapMesh);
  const tuckTongue = new THREE.Mesh(new THREE.BoxGeometry(0.11, H - 0.06, 0.008), innerKraft);
  tuckTongue.position.set(-0.055, 0, D - 0.006);
  flapPivot.add(tuckTongue);

  // True 3D hollow recessed white corrugated cardboard tray!
  const trayGroup = new THREE.Group();
  root.add(trayGroup);

  const tw = W - 0.045;
  const th = H - 0.045;
  const td = D - 0.052;
  const isNES = fmt.id === "nes";
  const isGBA = fmt.id === "gba" || fmt.id === "gb";
  const cw = isNES ? 0.92 : isGBA ? 0.68 : 1.12;
  const ch = isNES ? 1.24 : isGBA ? 0.44 : 0.74;
  const cavW = cw + 0.06;
  const cavH = ch + 0.05;
  const wallX = Math.max(0.06, (tw - cavW) / 2);
  const wallY = Math.max(0.06, (th - cavH) / 2);

  const whiteCardMat = new THREE.MeshStandardMaterial({ map: cardTex, color: 0xf4eee0, roughness: 0.92 });
  const recessFloorMat = new THREE.MeshStandardMaterial({ map: cardTex, color: 0xd8cfbe, roughness: 0.95 });

  const trayFloor = new THREE.Mesh(new THREE.BoxGeometry(tw, th, 0.032), [
    whiteCardMat, whiteCardMat, whiteCardMat, whiteCardMat, recessFloorMat, whiteCardMat,
  ]);
  trayFloor.position.z = -td / 2 + 0.016;
  trayGroup.add(trayFloor);

  const sideDepth = Math.max(0.08, td - 0.032);
  const leftWing = new THREE.Mesh(new THREE.BoxGeometry(wallX, th, sideDepth), whiteCardMat);
  leftWing.position.set(-tw / 2 + wallX / 2, 0, 0.016);
  trayGroup.add(leftWing);

  const rightWing = new THREE.Mesh(new THREE.BoxGeometry(wallX, th, sideDepth), whiteCardMat);
  rightWing.position.set(tw / 2 - wallX / 2, 0, 0.016);
  trayGroup.add(rightWing);

  const topRim = new THREE.Mesh(new THREE.BoxGeometry(cavW, wallY, sideDepth), whiteCardMat);
  topRim.position.set(0, th / 2 - wallY / 2, 0.016);
  trayGroup.add(topRim);

  const botRim = new THREE.Mesh(new THREE.BoxGeometry(cavW, wallY, sideDepth), whiteCardMat);
  botRim.position.set(0, -th / 2 + wallY / 2, 0.016);
  trayGroup.add(botRim);

  // Era-authentic 3D sculpted cartridge!
  const cartGroup = new THREE.Group();
  cartGroup.position.set(0, 0, 0.01);

  const cs = new THREE.Shape();
  if (isNES) {
    cs.moveTo(-cw / 2, -ch / 2);
    cs.lineTo(cw / 2, -ch / 2);
    cs.lineTo(cw / 2, ch / 2);
    cs.lineTo(-cw / 2, ch / 2);
    cs.closePath();
  } else if (isGBA) {
    cs.moveTo(-cw / 2, -ch / 2);
    cs.lineTo(cw / 2, -ch / 2);
    cs.lineTo(cw / 2, ch * 0.34);
    cs.quadraticCurveTo(cw / 2, ch / 2, cw * 0.36, ch / 2);
    cs.lineTo(-cw * 0.36, ch / 2);
    cs.quadraticCurveTo(-cw / 2, ch / 2, -cw / 2, ch * 0.34);
    cs.closePath();
  } else {
    // Arched N64 / PAL SNES classic silhouette!
    cs.moveTo(-cw / 2, -ch / 2);
    cs.lineTo(cw / 2, -ch / 2);
    cs.lineTo(cw / 2, ch * 0.24);
    cs.quadraticCurveTo(cw / 2, ch / 2, cw * 0.24, ch / 2);
    cs.lineTo(-cw * 0.24, ch / 2);
    cs.quadraticCurveTo(-cw / 2, ch / 2, -cw / 2, ch * 0.24);
    cs.closePath();
  }

  const cartDepth = isGBA ? 0.11 : 0.16;
  const cartGeo = new THREE.ExtrudeGeometry(cs, {
    depth: cartDepth,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  cartGeo.translate(0, 0, -cartDepth / 2);
  const bodyHex = isGBA ? 0x525763 : fmt.id === "megadrive" ? 0x1e2026 : fmt.id === "snes" ? 0x9ca2ac : 0x8d939c;
  const cartMat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.52, metalness: 0.05 });
  const darkMat = new THREE.MeshStandardMaterial({ color: isGBA ? 0x3a3f4a : 0x707680, roughness: 0.58 });
  cartGroup.add(new THREE.Mesh(cartGeo, cartMat));

  // Sculpted side grip grooves (N64/SNES) or left ribbed vent (NES)!
  if (isNES) {
    for (let g = 0; g < 6; g++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.022, cartDepth + 0.032), darkMat);
      rib.position.set(-cw * 0.33, ch * 0.34 - g * 0.065, 0);
      cartGroup.add(rib);
    }
  } else if (!isGBA) {
    for (const side of [-1, 1]) {
      const chn = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.44, cartDepth + 0.03), darkMat);
      chn.position.set(side * (cw * 0.44), -0.08, 0);
      cartGroup.add(chn);
    }
  }

  const lblW = isNES ? cw * 0.52 : cw * 0.65;
  const lblH = isNES ? ch * 0.64 : ch * 0.62;
  const lblX = isNES ? cw * 0.14 : 0;
  const labelMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(lblW, lblH),
    new THREE.MeshPhysicalMaterial({ map: cartLabelTex, roughness: 0.2, clearcoat: 0.72 })
  );
  labelMesh.position.set(lblX, 0.04, cartDepth / 2 + 0.017);
  cartGroup.add(labelMesh);

  const slotMesh = new THREE.Mesh(
    new THREE.BoxGeometry(cw * 0.76, 0.042, cartDepth * 0.58),
    new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.85 })
  );
  slotMesh.position.set(0, -ch / 2 + 0.012, 0);
  cartGroup.add(slotMesh);
  const pcbMesh = new THREE.Mesh(
    new THREE.BoxGeometry(cw * 0.68, 0.026, 0.015),
    new THREE.MeshStandardMaterial({ color: 0x2a7a30, metalness: 0.25, roughness: 0.35 })
  );
  pcbMesh.position.set(0, -ch / 2 + 0.016, 0);
  cartGroup.add(pcbMesh);

  trayGroup.add(cartGroup);

  // Sliding vintage printed Instruction Booklet!
  const bkW = W - 0.14;
  const bkH = H - 0.14;
  const { mesh: bookletMesh, frontMat: bookletMat } = buildBookletMesh(bkW, bkH, 0.018, bookletTex, 0xeee5ce, inline);
  bookletMesh.position.set(0, 0, D / 2 - 0.025);
  bookletMesh.visible = false;
  root.add(bookletMesh);

  cartGroup.traverse((o) => { o.userData.isCaseMedia = true; });

  return {
    group: root,
    bookletInfo: { mesh: bookletMesh, pullAxis: "box" },
    mediaTarget: cartGroup,
    outerW: W,
    outerH: H,
    outerD: D,
    shelfMatchMats,
    ownedTextures,
    async updateBooklet(newEntry) {
      const c = await Tex.renderBookletCanvas(game, fmt, newEntry);
      const nextTex = trackTex(makeCanvasTexture(c, maxAniso));
      const old = bookletTex;
      bookletTex = nextTex;
      bookletMat.map = nextTex;
      if (bookletMat.emissiveMap) bookletMat.emissiveMap = nextTex;
      bookletMat.needsUpdate = true;
      if (old) {
        ownedTextures.delete(old);
        old.dispose();
      }
    },
    animate(openT, dt, elapsed, bkHover = 0, bkPull = 0) {
      const flapT = Math.min(1, openT / 0.32);
      flapPivot.rotation.y = flapT * 2.15;
      const slideT = Math.max(0, (openT - 0.16) / 0.84);
      const ease = 1 - Math.pow(1 - slideT, 3);
      trayGroup.position.x = ease * (W * 1.03);
      root.position.x = -ease * (W * 0.51);
      cartGroup.position.z = 0.01 + Math.max(0, (ease - 0.45) / 0.55) * 0.16;
      cartGroup.rotation.x = ease > 0.7 ? Math.sin(elapsed * 1.15) * 0.05 : 0;

      bookletMesh.visible = openT > 0.18;
      const bkEase = Math.max(0, (openT - 0.25) / 0.75);
      const bkSmooth = 1 - Math.pow(1 - bkEase, 3);
      bookletMesh.position.set(0, bkHover * 0.03 + bkPull * 0.24, D / 2 + 0.018 + bkSmooth * 0.03 + bkHover * 0.02 + bkPull * 0.14);
      bookletMesh.scale.setScalar(0.92 + bkSmooth * 0.08);
    },
  };
}

/** Universal factory: build ANY of DOMINARIA's 26 physical console cases in Three.js! */
export async function buildCase3D(game, formatOrCode, entry = {}, maxAniso = 8, opts = {}) {
  await Tex.waitForFonts();
  const fmt = F.getFormat(formatOrCode || game.case_format || (game.platforms && game.platforms[0]) || "pc_dvd");
  if (fmt.opening === "slide_tray") {
    return buildCardboardBox(game, fmt, entry, maxAniso, opts);
  }
  if (["switch_card", "ds_cart", "n3ds_cart"].includes(fmt.mediaType)) {
    return buildHingedCartCase(game, fmt, entry, maxAniso, opts);
  }
  return buildOpticalDiscCase(game, fmt, entry, maxAniso, opts);
}

/**
 * Reusable Same-Scene Inline 3D Case Rig for DOMINARIA's 3D Boutique (Zero Second Canvas, Zero Pop!).
 *
 * Constructs ONLY the exact physical 3D case Group scaled to real world meters matching shelf-atlas.js
 * (`fmt.wMm * scale` × `fmt.hMm * scale` × `fmt.dMm * scale`, centered at (0,0,0), closed front facing +Z),
 * with ZERO dynamic shadow casting and 2 subtle local non-shadow fill lights that fade from 0 at the shelf
 * (`flightProgress = 0`, matching boutique shelf lighting 100%) to gentle hand-held illumination in front of camera.
 */
export async function createInlineCaseRig({ game, format, entry = {}, scale = 0.00215, targetHeight = null, maxAniso = 8 } = {}) {
  const fmt = F.getFormat(format || (game && game.case_format) || (game && game.platforms && game.platforms[0]) || "pc_dvd");
  const built = await buildCase3D(game, fmt, entry, maxAniso, { inline: true });

  const desiredH = targetHeight != null ? targetHeight : Math.max(0.18, fmt.hMm * scale);
  const unitScale = desiredH / (built.outerH || fmt.hMm / 100);
  const worldW = (built.outerW || fmt.wMm / 100) * unitScale;
  const worldH = (built.outerH || fmt.hMm / 100) * unitScale;
  const worldD = (built.outerD || fmt.dMm / 100) * unitScale;

  const rigGroup = new THREE.Group();
  const spinGroup = new THREE.Group();
  const scaleGroup = new THREE.Group();
  scaleGroup.scale.setScalar(unitScale);
  scaleGroup.add(built.group);
  spinGroup.add(scaleGroup);
  rigGroup.add(spinGroup);

  // 2 subtle local non-shadow fill lights attached directly to the viewer-facing rig (intensity = 0 at shelf!)
  const lightRig = new THREE.Group();
  const keyFill = new THREE.PointLight(0xfff4e2, 0, 2.6, 1.55);
  keyFill.position.set(-0.48, 0.52, 0.84);
  keyFill.castShadow = false;
  lightRig.add(keyFill);

  const rimFill = new THREE.PointLight(0xeaf2ff, 0, 2.6, 1.55);
  rimFill.position.set(0.56, -0.16, 0.72);
  rimFill.castShadow = false;
  lightRig.add(rimFill);
  rigGroup.add(lightRig);

  // Enforce 60 FPS shadow discipline: ZERO dynamic shadow casters/receivers inside boutique scene
  rigGroup.traverse((obj) => {
    if (obj.isMesh || obj.isLight) {
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
  });

  let disposed = false;

  function setFlightProgress(progress) {
    const f = Math.max(0, Math.min(1, Number(progress) || 0));
    keyFill.intensity = f * 0.65;
    rimFill.intensity = f * 0.42;
    if (built.shelfMatchMats) {
      for (const item of built.shelfMatchMats) {
        item.mat.emissiveIntensity = item.shelfEmissive + (item.handEmissive - item.shelfEmissive) * f;
      }
    }
  }

  // Start at exact shelf lighting parity (flightProgress = 0)
  setFlightProgress(0);

  return {
    group: rigGroup,
    spinGroup,
    scaleGroup,
    fmt,
    dimensions: { w: worldW, h: worldH, d: worldD, scale, unitScale },
    lights: [keyFill, rimFill],
    setFlightProgress,
    animate(openProgress, dt, elapsed, bookletHoverT = 0, bookletPullT = 0) {
      if (disposed) return;
      built.animate(openProgress, dt, elapsed, bookletHoverT, bookletPullT);
    },
    async updateBooklet(newEntry) {
      if (disposed || !built.updateBooklet) return;
      await built.updateBooklet(newEntry);
    },
    getBookletMesh() {
      return built.bookletInfo ? built.bookletInfo.mesh : null;
    },
    getMediaMesh() {
      return built.mediaTarget || null;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      keyFill.intensity = 0;
      rimFill.intensity = 0;
      const disposedMats = new Set();
      const disposedGeos = new Set();
      rigGroup.traverse((obj) => {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m && !disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          }
        }
      });
      if (built.ownedTextures) {
        built.ownedTextures.forEach((t) => {
          if (t && typeof t.dispose === "function") t.dispose();
        });
        built.ownedTextures.clear();
      }
    },
  };
}

/**
 * Mount a clean, disposable interactive Three.js PBR Case Studio on any <canvas>.
 * Supports single-case inspection, live 50/50 booklet updates, format switching, and clean disposal.
 */
export function mountCaseStudio(canvas, { game, format, entry = {}, fromRect = null, onOpenChange, onBookletClick, onBookletHover, onMediaClick } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;

  const maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 8;
  const scene = new THREE.Scene();
  const envTex = createStudioEnv(renderer);
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
  camera.position.set(0, 0.04, 4.05);

  // Balanced off-axis gallery lighting with gentle shadow from the 3D plastic clips onto the matte paper manual!
  scene.add(new THREE.AmbientLight(0xd4deee, 0.44));
  scene.add(new THREE.HemisphereLight(0xf6f8fc, 0x222836, 0.34));
  const key = new THREE.DirectionalLight(0xfff4e4, 0.94);
  key.position.set(-2.8, 3.8, 2.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0008;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x7eb8ff, 0.72);
  rim.position.set(4.0, 2.2, -3.2);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffe0b2, 0.22);
  fill.position.set(2.4, -2.0, 2.0);
  scene.add(fill);

  // Outer flight wrapper smoothly flies the physical 3D case out of its exact shelf slot & back!
  const flyGroup = new THREE.Group();
  scene.add(flyGroup);
  const stageGroup = new THREE.Group();
  flyGroup.add(stageGroup);
  const raycaster = new THREE.Raycaster();
  const ptrNdc = new THREE.Vector2();

  let disposed = false;
  let rafId = 0;
  let currentCase = null;
  let currentFmt = F.getFormat(format || (game && game.case_format) || "pc_dvd");
  let isOpen = false;
  let openProgress = 0;
  let bookletHovered = false;
  let bookletHoverT = 0;
  let bookletPulled = false;
  let bookletPullT = 0;
  let rotY = -0.26;
  let rotX = 0.04;
  let velY = 0;
  let velX = 0;
  let targetY = null;
  let targetX = null;
  let camZ = 4.05;
  let dragging = null;
  let scoreTimer = null;

  // Shelf-to-hand physical flight state (FLIP in true 3D space!)
  let flight = null; // { mode: "in"|"out", startPos, endPos, startScale, endScale, t, dur, resolve }

  function screenRectToWorldPose(rect, fmt) {
    const cRect = canvas.getBoundingClientRect();
    if (!rect || !cRect.width || !cRect.height) return { pos: new THREE.Vector3(0, 0, 0), scale: 1 };
    const cx = rect.left + rect.width / 2 - cRect.left;
    const cy = rect.top + rect.height / 2 - cRect.top;
    const ndcX = (cx / cRect.width) * 2 - 1;
    const ndcY = -((cy / cRect.height) * 2 - 1);
    const visH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * camera.position.z;
    const visW = visH * camera.aspect;
    const worldX = ndcX * (visW * 0.5);
    const worldY = ndcY * (visH * 0.5);
    const worldH = (rect.height / cRect.height) * visH;
    const caseH = (fmt.hMm || 170) / 100;
    const scale = Math.max(0.16, Math.min(1.15, worldH / caseH));
    return { pos: new THREE.Vector3(worldX, worldY, 0), scale };
  }

  function resize() {
    if (disposed || !canvas.parentElement) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width));
    const h = Math.max(380, Math.round(rect.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize);

  async function setGame(nextGame, nextFormat, nextEntry, { animateFlight = false } = {}) {
    if (disposed) return;
    currentFmt = F.getFormat(nextFormat || nextGame.case_format || (nextGame.platforms && nextGame.platforms[0]) || "pc_dvd");
    const built = await buildCase3D(nextGame, currentFmt, nextEntry || {}, maxAniso);
    if (disposed) return;
    while (stageGroup.children.length) stageGroup.remove(stageGroup.children[0]);
    currentCase = built;
    stageGroup.add(built.group);
    camZ = isOpen ? (currentFmt.opening === "slide_tray" ? 5.1 : 4.55) : Math.max(3.85, (currentFmt.hMm / 100) * 2.2);
    camera.position.z = camZ;

    if (animateFlight && fromRect) {
      const start = screenRectToWorldPose(fromRect, currentFmt);
      flyGroup.position.copy(start.pos);
      flyGroup.scale.setScalar(start.scale);
      rotY = -0.14;
      rotX = 0.02;
      targetY = -0.26;
      targetX = 0.04;
      flight = {
        mode: "in",
        startPos: start.pos.clone(),
        endPos: new THREE.Vector3(0, 0, 0),
        startScale: start.scale,
        endScale: 1,
        t: 0,
        dur: 0.46,
        resolve: null,
      };
    }
    if (onOpenChange) onOpenChange(isOpen, currentFmt);
  }

  const onDown = (e) => {
    dragging = { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, moved: 0 };
    targetY = null;
    targetX = null;
    velY = 0;
    velX = 0;
    canvas.setPointerCapture(e.pointerId);
  };
  const onMove = (e) => {
    if (dragging) {
      const dx = e.clientX - dragging.x;
      const dy = e.clientY - dragging.y;
      dragging.x = e.clientX;
      dragging.y = e.clientY;
      dragging.moved = Math.max(dragging.moved, Math.hypot(e.clientX - dragging.startX, e.clientY - dragging.startY));
      rotY += dx * 0.0095;
      rotX = Math.max(-0.72, Math.min(0.72, rotX + dy * 0.007));
      velY = dx * 0.0095;
      velX = dy * 0.007;
      return;
    }
    // Tactile hover detection on the 3D manual & spinning 3D disc/cartridge when open!
    if (isOpen && !bookletPulled && currentCase) {
      const rect = canvas.getBoundingClientRect();
      ptrNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ptrNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ptrNdc, camera);
      const hitBk = currentCase.bookletInfo && raycaster.intersectObject(currentCase.bookletInfo.mesh, true).length > 0;
      const hitMed = currentCase.mediaTarget && raycaster.intersectObject(currentCase.mediaTarget, true).length > 0;
      if (hitBk !== bookletHovered) {
        bookletHovered = hitBk;
        if (onBookletHover) onBookletHover(hitBk);
      }
      canvas.style.cursor = hitBk || hitMed ? "pointer" : "grab";
    } else if (bookletHovered) {
      bookletHovered = false;
      if (onBookletHover) onBookletHover(false);
    }
  };
  const onUp = (e) => {
    if (!dragging) return;
    const wasClick = dragging.moved < 5;
    dragging = null;
    if (wasClick) {
      if (isOpen && !bookletPulled && currentCase) {
        const rect = canvas.getBoundingClientRect();
        ptrNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        ptrNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ptrNdc, camera);
        // 1. Clicking the 3D manual physically pulls it out from under the clips to read & score!
        if (currentCase.bookletInfo && raycaster.intersectObject(currentCase.bookletInfo.mesh, true).length > 0) {
          if (onBookletClick) onBookletClick();
          return;
        }
        // 2. Clicking the spinning 3D disc / cartridge opens the trailer!
        if (onMediaClick && currentCase.mediaTarget && raycaster.intersectObject(currentCase.mediaTarget, true).length > 0) {
          onMediaClick();
          return;
        }
      }
      if (!bookletPulled) api.toggleOpen();
    }
  };
  const onWheel = (e) => {
    e.preventDefault();
    camZ = Math.max(2.4, Math.min(7.8, camZ + e.deltaY * 0.0025));
  };

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });

  const clock = new THREE.Clock();
  function loop() {
    if (disposed) return;
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(0.05, clock.getDelta());
    const elapsed = clock.elapsedTime;

    const targetOpen = isOpen ? 1 : 0;
    openProgress += (targetOpen - openProgress) * Math.min(1, dt * 7.2);
    bookletHoverT += ((isOpen && bookletHovered && !bookletPulled ? 1 : 0) - bookletHoverT) * Math.min(1, dt * 11);
    bookletPullT += ((isOpen && bookletPulled ? 1 : 0) - bookletPullT) * Math.min(1, dt * 8);

    // Smooth 3D shelf-to-hand & hand-to-shelf physical flight!
    if (flight) {
      flight.t += dt / flight.dur;
      const u = Math.min(1, flight.t);
      const ease = 1 - Math.pow(1 - u, 3);
      flyGroup.position.lerpVectors(flight.startPos, flight.endPos, ease);
      flyGroup.scale.setScalar(flight.startScale + (flight.endScale - flight.startScale) * ease);
      if (u >= 1) {
        const done = flight.resolve;
        flight = null;
        if (done) done();
      }
    }

    if (!dragging) {
      if (targetY !== null) {
        rotY += (targetY - rotY) * Math.min(1, dt * 7.2);
        const goalX = targetX !== null ? targetX : 0.04;
        rotX += (goalX - rotX) * Math.min(1, dt * 7.2);
        if (Math.abs(targetY - rotY) < 0.005 && Math.abs(goalX - rotX) < 0.005) {
          rotY = targetY;
          rotX = goalX;
          targetY = null;
          targetX = null;
        }
      } else {
        rotY += velY;
        rotX = Math.max(-0.72, Math.min(0.72, rotX + velX));
        velY *= Math.exp(-4.5 * dt);
        velX *= Math.exp(-5.5 * dt);
      }
    }

    stageGroup.rotation.y = rotY;
    stageGroup.rotation.x = rotX;
    camera.position.z += (camZ - camera.position.z) * Math.min(1, dt * 6);

    if (currentCase) currentCase.animate(openProgress, dt, elapsed, bookletHoverT, bookletPullT);
    renderer.render(scene, camera);
  }

  const api = {
    setGame,
    toggleOpen() {
      isOpen = !isOpen;
      if (isOpen) {
        targetY = Math.round(rotY / (Math.PI * 2)) * Math.PI * 2;
        targetX = 0.0;
        camZ = currentFmt.opening === "slide_tray" ? 5.1 : 4.55;
      } else {
        targetY = Math.round(rotY / (Math.PI * 2)) * Math.PI * 2 - 0.36;
        targetX = 0.06;
        camZ = Math.max(3.85, (currentFmt.hMm / 100) * 2.2);
      }
      if (onOpenChange) onOpenChange(isOpen, currentFmt);
    },
    flip180() {
      if (isOpen) api.toggleOpen();
      const nearestHalf = Math.round(rotY / Math.PI) * Math.PI;
      targetY = nearestHalf + Math.PI;
      targetX = 0.03;
    },
    viewAngle(preset) {
      const base = Math.round(rotY / (Math.PI * 2)) * Math.PI * 2;
      if (isOpen) api.toggleOpen();
      if (preset === "front") { targetY = base; targetX = 0.02; camZ = 4.15; }
      else if (preset === "edge") { targetY = base - 0.6; targetX = 0.14; camZ = 3.9; }
      else if (preset === "spine") { targetY = base + Math.PI * 0.5; targetX = 0.03; camZ = 3.9; }
      else if (preset === "back") { targetY = base + Math.PI; targetX = 0.03; camZ = 4.15; }
    },
    setBookletPulled(pulled) {
      bookletPulled = Boolean(pulled);
      if (bookletPulled && !isOpen) api.toggleOpen();
      if (bookletPulled) {
        camZ = currentFmt.opening === "slide_tray" ? 5.8 : 5.35;
      } else if (isOpen) {
        camZ = currentFmt.opening === "slide_tray" ? 5.1 : 4.55;
      }
    },
    isOpen: () => isOpen,
    updateLiveBooklet(newEntry) {
      if (!currentCase || !currentCase.updateBooklet) return;
      if (scoreTimer) clearTimeout(scoreTimer);
      scoreTimer = setTimeout(() => {
        if (!disposed && currentCase) currentCase.updateBooklet(newEntry);
      }, 45);
    },
    /** Smoothly close lid (if open) and fly the 3D physical case straight back into its shelf slot! */
    async flyBack(returnRect) {
      const targetRect = returnRect || fromRect;
      if (isOpen) {
        isOpen = false;
        targetY = Math.round(rotY / (Math.PI * 2)) * Math.PI * 2;
        targetX = 0;
        camZ = Math.max(3.85, (currentFmt.hMm / 100) * 2.2);
        if (onOpenChange) onOpenChange(false, currentFmt);
        await new Promise((r) => setTimeout(r, 340));
      }
      if (!targetRect || disposed) return;
      const end = screenRectToWorldPose(targetRect, currentFmt);
      targetY = Math.round(rotY / (Math.PI * 2)) * Math.PI * 2 - 0.12;
      targetX = 0.02;
      await new Promise((resolve) => {
        flight = {
          mode: "out",
          startPos: flyGroup.position.clone(),
          endPos: end.pos,
          startScale: flyGroup.scale.x,
          endScale: end.scale,
          t: 0,
          dur: 0.40,
          resolve,
        };
      });
    },
    dispose() {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (scoreTimer) clearTimeout(scoreTimer);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("wheel", onWheel);
      envTex.dispose();
      renderer.dispose();
    },
  };

  if (game) setGame(game, format, entry, { animateFlight: Boolean(fromRect) });
  loop();
  return api;
}
