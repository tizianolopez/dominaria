/*
 * DOMINARIA · Same-Scene Zero-Pop 3D Box Flight & In-Hand Case Inspector
 *
 * Renders the physical 3D game case INSIDE the live boutique Three.js scene/camera/renderer
 * (ZERO second WebGL <canvas>, ZERO FOV/lighting/angle pop!):
 *   1. Clicking any shelf box spawns the detailed inline 3D case rig (case3d.js createInlineCaseRig)
 *      at the EXACT world pose of the shelf box (matching shelf lighting & millimeter scale),
 *      hides the shelf slot on the exact swap frame, and flies smoothly (0.48s) straight to the camera.
 *   2. Full 360° pointer drag + inertia + wheel zoom + click-to-open/close + 3D WebGL manual
 *      hover peek & click pull-out opening the 2-Page Editorial Manual Spread (.dom-folio) for
 *      synopsis, similar games, and live 50/50 Objective/Subjective scoring & diary notes.
 *   3. Closing slides the manual back under the 3D clips, shuts the lid/cardboard tray (0.30s),
 *      and flies the EXACT SAME 3D CASE smoothly (0.42s) back to the exact resting flat 0° shelf
 *      pose (getSlotPose) while ramping local fill lights -> 0 and shelf emissive -> 0.16.
 *   4. Only AFTER u === 1.0 renders on the shelf does the NEXT frame reveal the shelf slot and
 *      dispose the inline rig cleanly — ZERO 1-frame flicker and ZERO pop!
 */
import { createInlineCaseRig } from "../case3d.js";

const LIFECYCLE_STEPS = [
  { id: "Pendiente", label: "Pendiente" },
  { id: "Jugando", label: "Jugando" },
  { id: "Completado", label: "Terminado" },
  { id: "Abandonado", label: "Pausado" },
];
const DEFAULT_BOX_SCALE = 0.00215;

function matrixArchetype(obj, sub, fin) {
  if (fin == null) return "Toca la matriz para puntuar 50/50";
  const diff = sub - obj;
  if (fin >= 93) return "Obra maestra · equilibrio absoluto";
  if (fin >= 85 && Math.abs(diff) <= 10) return "Clásico imprescindible";
  if (diff >= 18) return "Placer culpable · pura emoción";
  if (diff <= -18) return "Impecable pero frío · brilla en técnica";
  if (fin >= 75) return "Muy disfrutable · notable en ambos ejes";
  if (fin >= 60) return "Propuesta correcta con luces y sombras";
  return "No terminó de encajar contigo";
}

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function easeOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function trailerUrlFor(game) {
  if (game && game.youtube_video_id) {
    return `https://www.youtube.com/watch?v=${encodeURIComponent(game.youtube_video_id)}`;
  }
  const name = (game && game.name) || "video game";
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} game trailer`)}`;
}

/**
 * Creates a same-scene zero-pop 3D case inspector bound to the boutique's single Three.js scene.
 *
 * @param {object} cfg
 * @param {object} cfg.THREE
 * @param {object} cfg.scene
 * @param {object} cfg.camera
 * @param {HTMLElement} cfg.domElement
 * @param {object} [cfg.F]
 * @param {object} [cfg.Tex]
 * @param {object} [cfg.Store]
 * @param {object} [cfg.Music]
 * @param {number} [cfg.maxAniso=8]
 */
export function createInlineCaseViewer({
  THREE,
  scene,
  camera,
  domElement,
  F = typeof window !== "undefined" ? window.DominariaFormats : null,
  Tex = typeof window !== "undefined" ? window.DominariaTextures : null,
  Store = typeof window !== "undefined" ? window.DominariaStore : null,
  Music = typeof window !== "undefined" ? window.DominariaMusic : null,
  maxAniso = 8,
} = {}) {
  const raycaster = new THREE.Raycaster();
  const ptrNdc = new THREE.Vector2();
  const tmpForward = new THREE.Vector3();
  const tmpUp = new THREE.Vector3();
  const tmpInspectPos = new THREE.Vector3();
  const tmpInspectQuat = new THREE.Quaternion();

  let disposed = false;
  let sessionToken = 0;
  let phase = "idle"; // "idle" | "loading" | "fly_in" | "inspect" | "closing_lid" | "fly_out" | "landing_swap"
  let session = null; // Active inspection session object
  let rig = null; // Active createInlineCaseRig instance

  // Interactive case state
  let isOpen = false;
  let openProgress = 0;
  let bookletHovered = false;
  let bookletHoverT = 0;
  let bookletPulled = false;
  let bookletPullT = 0;
  let rotY = 0;
  let rotX = 0;
  let velY = 0;
  let velX = 0;
  let targetY = null;
  let targetX = null;
  let zoomMul = 1.0;
  let curDist = 0.85;
  let dragging = null;

  // Flight / transition state
  let flight = null;
  let closingLidTimer = 0;
  let folioCloseDelay = 0;
  let scoreDebounce = null;
  let landingRafId = 0;
  let closeWaiters = [];

  function coverUrlFor(url) {
    if (!url) return "";
    if (Tex && typeof Tex.proxiedUrl === "function") {
      return Tex.proxiedUrl(url) || url;
    }
    return url;
  }

  function isActive() {
    return !disposed && phase !== "idle";
  }

  /**
   * Resolves the exact resting world pose (hoverT = 0, flat 0° shelf orientation) and live pickup pose.
   * Uses `getSlotPose()` (from shelf-atlas.js `getBoxWorldPose(mesh)`) with Box3 fallback.
   */
  function resolveSlotPose(s) {
    if (!s) return null;
    if (typeof s.getSlotPose === "function") {
      const p = s.getSlotPose();
      if (p && p.position && p.quaternion && Number.isFinite(p.position.x)) {
        return {
          position: p.position.clone(),
          quaternion: p.quaternion.clone(),
          scale: p.scale || DEFAULT_BOX_SCALE,
          w: p.w || null,
          h: p.h || null,
          d: p.d || null,
          currentPosition: p.currentPosition ? p.currentPosition.clone() : p.position.clone(),
          currentQuaternion: p.currentQuaternion ? p.currentQuaternion.clone() : p.quaternion.clone(),
        };
      }
    }

    const mesh = s.sourceMesh;
    if (!mesh) return null;

    const ud = mesh.userData || {};
    mesh.updateWorldMatrix(true, false);
    const box = new THREE.Box3().setFromObject(mesh);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const curQuat = new THREE.Quaternion();
    mesh.getWorldQuaternion(curQuat);

    let restPos = center.clone();
    let restQuat = curQuat.clone();
    if (mesh.parent && ud.baseX != null && ud.h != null) {
      mesh.parent.updateWorldMatrix(true, false);
      restPos = new THREE.Vector3(ud.baseX, (ud.baseY || 0) + ud.h * 0.5, ud.baseZ || 0).applyMatrix4(
        mesh.parent.matrixWorld
      );
      const pq = new THREE.Quaternion();
      mesh.parent.getWorldQuaternion(pq);
      const lq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ud.baseRy || 0, 0, "YXZ"));
      restQuat = pq.multiply(lq);
    }

    return {
      position: restPos,
      quaternion: restQuat,
      scale: ud.boxScale || DEFAULT_BOX_SCALE,
      w: ud.w || size.x,
      h: ud.h || size.y,
      d: ud.d || size.z,
      currentPosition: center,
      currentQuaternion: curQuat,
    };
  }

  /** Computes ideal camera-space inspection distance so closed & opened cases fit clear of HUD bars. */
  function computeInspectDistance(openState, pulledState) {
    const fovRad = THREE.MathUtils.degToRad(camera.fov || 44);
    const tanHalf = Math.tan(fovRad * 0.5);
    const aspect = Math.max(
      0.6,
      camera.aspect || (typeof window !== "undefined" ? window.innerWidth / Math.max(1, window.innerHeight) : 1.77)
    );
    const w = (rig && rig.dimensions && rig.dimensions.w) || 0.29;
    const h = (rig && rig.dimensions && rig.dimensions.h) || 0.36;
    const isSlide = Boolean(session && session.selectedFmt && session.selectedFmt.opening === "slide_tray");

    const targetHFrac = pulledState ? 0.45 : openState ? 0.50 : 0.54;
    const targetWFrac = pulledState ? 0.62 : openState ? (isSlide ? 0.72 : 0.70) : 0.56;
    const effW = openState ? w * (isSlide ? 2.15 : 2.08) : w;

    const distH = h / (2 * tanHalf * targetHFrac);
    const distW = effW / (2 * tanHalf * aspect * targetWFrac);
    return Math.max(0.46, Math.max(distH, distW));
  }

  function computeCameraAnchor(dist, outPos, outQuat) {
    camera.updateMatrixWorld(false);
    tmpForward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    tmpUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    outPos.copy(camera.position).addScaledVector(tmpForward, dist).addScaledVector(tmpUp, 0.01);
    outQuat.copy(camera.quaternion);
  }

  function resetSourceMeshRestPose(s) {
    const mesh = s && s.sourceMesh;
    if (!mesh || !mesh.userData) return;
    const ud = mesh.userData;
    if (ud.baseX != null) {
      ud.hoverT = 0;
      mesh.position.set(ud.baseX, ud.baseY || 0, ud.baseZ || 0);
      mesh.rotation.set(0, ud.baseRy || 0, 0);
    }
  }

  function flushCloseWaiters() {
    const waiters = closeWaiters;
    closeWaiters = [];
    for (const resolve of waiters) resolve();
  }

  /** Final teardown: reveals shelf slot (if hidden), removes & disposes inline rig and HUD cleanly. */
  function finalizeTeardown() {
    if (landingRafId) {
      cancelAnimationFrame(landingRafId);
      landingRafId = 0;
    }
    if (scoreDebounce) {
      clearTimeout(scoreDebounce);
      scoreDebounce = null;
    }

    const activeSession = session;
    const activeRig = rig;

    session = null;
    rig = null;
    flight = null;
    dragging = null;
    isOpen = false;
    openProgress = 0;
    bookletHovered = false;
    bookletHoverT = 0;
    bookletPulled = false;
    bookletPullT = 0;
    rotY = 0;
    rotX = 0;
    velY = 0;
    velX = 0;
    targetY = null;
    targetX = null;
    zoomMul = 1.0;
    closingLidTimer = 0;
    folioCloseDelay = 0;
    phase = "idle";

    if (activeSession) {
      if (activeSession.slotHidden) {
        activeSession.slotHidden = false;
        resetSourceMeshRestPose(activeSession);
        if (typeof activeSession.onHideSlot === "function") {
          activeSession.onHideSlot(false);
        }
      }
      if (activeSession.overlay && activeSession.overlay.parentNode) {
        activeSession.overlay.remove();
      }
    }

    if (activeRig) {
      scene.remove(activeRig.group);
      activeRig.dispose();
    }

    if (domElement && domElement.style) {
      domElement.style.cursor = "default";
    }

    if (activeSession && typeof activeSession.onClosed === "function") {
      activeSession.onClosed();
    }
    flushCloseWaiters();
  }

  /* ============================================================================
   * MINIMAL INLINE HUD + REMOVABLE 2-PAGE EDITORIAL MANUAL SPREAD (.dom-folio)
   * ============================================================================ */

  function buildDraftEntry(s) {
    const d = s.draftState;
    const obj = d.scored ? Number(d.objective_score) : null;
    const sub = d.scored ? Number(d.subjective_score) : null;
    const fin = d.scored && F ? F.computeFinalScore(obj, sub) : null;
    return {
      status: d.status,
      platform: s.selectedPlat,
      objective_score: obj,
      subjective_score: sub,
      final_score: fin,
      tier: F ? F.scoreToTier(fin) : null,
      tagline: d.tagline.trim() || null,
      review: d.review.trim() || null,
      hours_played: d.hours_played !== "" ? Number(d.hours_played) : null,
      finished_at: d.finished_at || null,
    };
  }

  function scheduleLiveBookletUpdate(s) {
    if (!rig || !rig.updateBooklet) return;
    const entrySnapshot = buildDraftEntry(s);
    const myToken = s.token;
    if (scoreDebounce) clearTimeout(scoreDebounce);
    scoreDebounce = setTimeout(() => {
      scoreDebounce = null;
      if (disposed || !session || session.token !== myToken || !rig) return;
      rig.updateBooklet(entrySnapshot);
    }, 45);
  }

  function syncHudState(s) {
    if (!s || !s.els) return;
    const fmt = s.selectedFmt;
    s.els.openBtn.textContent = isOpen
      ? fmt.opening === "slide_tray"
        ? "Guardar bandeja"
        : "Cerrar caja"
      : fmt.opening === "slide_tray"
        ? "Abrir solapa y sacar cartucho"
        : "Abrir caja";
    s.els.pullBtn.hidden = !isOpen;
    if (isOpen && !s.folioOpen && bookletHovered) {
      s.els.hintEl.textContent = "▸ Pulsa para sacar el manual de los clips y abrir el diario 50/50";
    } else {
      s.els.hintEl.textContent = isOpen
        ? "Clic en el manual 3D para sacarlo y puntuar · Clic en el disco/cartucho para tráiler"
        : "Arrastra 360° · Clic en la caja para abrir";
    }
  }

  function setFolioOpen(s, open) {
    if (!s || !s.els) return;
    const next = Boolean(open);
    s.folioOpen = next;
    bookletPulled = next;
    if (next && !isOpen) {
      toggleOpen();
    }
    if (next) {
      renderFolioSpread(s);
      s.els.folioLayer.hidden = false;
      requestAnimationFrame(() => {
        if (session === s && s.folioOpen) s.els.folioLayer.classList.add("is-open");
      });
    } else {
      s.els.folioLayer.classList.remove("is-open");
      setTimeout(() => {
        if (session === s && !s.folioOpen && s.els && s.els.folioLayer) {
          s.els.folioLayer.hidden = true;
        }
      }, 240);
    }
    syncHudState(s);
  }

  function renderPlatButtons(s) {
    if (!s || !s.els) return;
    const plats =
      s.fullGame.platforms && s.fullGame.platforms.length ? s.fullGame.platforms : [s.selectedPlat];
    if (plats.length <= 1) {
      s.els.platWrap.innerHTML = "";
      return;
    }
    s.els.platWrap.innerHTML = plats
      .slice(0, 7)
      .map(
        (p) =>
          `<button type="button" class="dom-chip ${p === s.selectedPlat ? "is-active" : ""}" data-plat-switch="${esc(p)}">${esc(p)}</button>`
      )
      .join("");

    s.els.platWrap.querySelectorAll("[data-plat-switch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextPlat = btn.dataset.platSwitch;
        if (!session || session !== s || nextPlat === s.selectedPlat) return;
        if (phase !== "inspect" && phase !== "fly_in") return;
        switchPlatform(s, nextPlat);
      });
    });
  }

  async function switchPlatform(s, nextPlat) {
    s.selectedPlat = nextPlat;
    s.selectedFmt = F.getFormat(nextPlat);
    s.draftState.platform = nextPlat;
    s.els.fmtMeta.textContent = `${s.selectedFmt.label} · ${s.selectedFmt.wMm}×${s.selectedFmt.hMm}×${s.selectedFmt.dMm} mm`;
    renderPlatButtons(s);
    if (s.folioOpen) renderFolioSpread(s);

    const swapToken = ++s.platformSwapToken;
    const slotScale = (s.cachedSlotPose && s.cachedSlotPose.scale) || DEFAULT_BOX_SCALE;
    const nextRig = await createInlineCaseRig({
      THREE,
      game: s.fullGame,
      format: nextPlat,
      entry: buildDraftEntry(s),
      scale: slotScale,
      maxAniso,
    });

    if (disposed || !session || session !== s || s.platformSwapToken !== swapToken || phase === "closing_lid" || phase === "fly_out" || phase === "landing_swap") {
      nextRig.dispose();
      return;
    }

    const oldRig = rig;
    if (oldRig) {
      nextRig.group.position.copy(oldRig.group.position);
      nextRig.group.quaternion.copy(oldRig.group.quaternion);
      nextRig.group.scale.copy(oldRig.group.scale);
      nextRig.spinGroup.rotation.copy(oldRig.spinGroup.rotation);
      scene.remove(oldRig.group);
      oldRig.dispose();
    }
    nextRig.setFlightProgress(phase === "inspect" ? 1 : flight ? easeOutCubic(flight.t) : 1);
    nextRig.animate(openProgress, 0, 0, bookletHoverT, bookletPullT);
    rig = nextRig;
    scene.add(rig.group);
    syncHudState(s);
  }

  function renderFolioSpread(s) {
    const fmt = s.selectedFmt;
    const fonts = Tex.getConsoleFonts(fmt);
    const isLightHead = ["ps5", "wii", "nds", "n3ds", "xbox_360", "gb"].includes(fmt.id);
    const isCardboard = fmt.material === "cardboard";
    const logoUrl = Tex.getLogoPath(fmt.id, isLightHead);
    const serial = Tex.getSerialCode(fmt, s.fullGame.game_id ?? s.fullGame.id);
    const draft = buildDraftEntry(s);
    const folioHost = s.els.folioHost;
    const isLoggedIn = Boolean(Store && Store.getToken());

    folioHost.style.setProperty("--bk-display", fonts.display);
    folioHost.style.setProperty("--bk-body", fonts.body);
    folioHost.style.setProperty("--bk-mono", fonts.mono);
    folioHost.style.setProperty("--bk-head-bg", fmt.headerBg);
    folioHost.style.setProperty("--bk-head-fg", isLightHead ? "#141822" : "#FFFFFF");
    folioHost.style.setProperty("--bk-accent", fmt.headerAccent || "#004BC2");
    folioHost.style.setProperty("--bk-paper", isCardboard ? "#F3ECDA" : "#F1ECE2");

    const badgesHtml = (s.fullGame.badges || [])
      .map((b) => `<span class="bk-stamp bk-stamp--award">${esc(b)}</span>`)
      .join("");

    const isFinishedStatus = s.draftState.status === "Completado" || s.draftState.status === "100%";
    const is100Status = s.draftState.status === "100%";
    const activeLifecycle = isFinishedStatus ? "Completado" : s.draftState.status;

    const statusSegHtml = LIFECYCLE_STEPS.map(
      (st) =>
        `<button type="button" class="m50-seg__btn ${st.id === activeLifecycle ? "is-active" : ""}" data-m50-status="${esc(st.id)}">${esc(st.label)}</button>`
    ).join("");

    const simsHtml = s.similar.length
      ? `<div class="bk-block" style="margin-top:auto">
          <div class="bk-rule-head">TAMBIÉN EN LA GALERÍA</div>
          <div class="bk-sim-row">
            ${s.similar
              .slice(0, 3)
              .map(
                (sim) => `
              <button type="button" class="bk-sim-card" data-open-sim="${sim.game_id ?? sim.id}">
                <img src="${esc(coverUrlFor(sim.cover_url))}" alt="${esc(sim.name)}" loading="lazy" />
                <span>${esc(sim.name)}</span>
              </button>`
              )
              .join("")}
          </div>
        </div>`
      : "";

    const thumbSrc = coverUrlFor(s.fullGame.cover_url);
    const objVal = clamp(Math.round(Number(s.draftState.objective_score) || 0), 0, 100);
    const subVal = clamp(Math.round(Number(s.draftState.subjective_score) || 0), 0, 100);

    folioHost.innerHTML = `
      <!-- PAGE 1 · OFFICIAL CONSOLE DOSSIER, SYNOPSIS & SIMILAR GAMES -->
      <section class="folio-page folio-page--left">
        <div class="bk-masthead">
          ${logoUrl ? `<img class="bk-logo" src="${esc(logoUrl)}" alt="${esc(fmt.label)}" />` : `<span class="bk-logo-txt">${esc(fmt.headerMark || fmt.code)}</span>`}
          <div class="bk-masthead__meta">
            <span>${esc(serial)}</span>
            <small>${esc(fmt.label.toUpperCase())} · MANUAL</small>
          </div>
        </div>
        <div class="folio-body">
          <div class="folio-hero-row">
            ${thumbSrc ? `<img class="folio-thumb" src="${esc(thumbSrc)}" alt="${esc(s.fullGame.name)}" />` : ""}
            <div>
              <h2 class="bk-title">${esc(s.fullGame.name)}</h2>
              <p class="bk-facts">${esc(s.fullGame.release_year || "—")} · ${esc((s.fullGame.developers || []).slice(0, 2).join(", ") || fmt.brand)}</p>
              <div class="bk-stamps">
                ${(s.fullGame.genres || []).slice(0, 3).map((g) => `<span class="bk-stamp">${esc(g)}</span>`).join("")}
                ${s.fullGame.critic_score != null ? `<span class="bk-stamp">CRÍTICA ${Math.round(s.fullGame.critic_score)}/100</span>` : ""}
                ${badgesHtml}
              </div>
            </div>
          </div>

          ${s.becauseText ? `<div class="bk-postit">${esc(s.becauseText)}</div>` : ""}

          <div class="bk-block">
            <div class="bk-rule-head">SINOPSIS OFICIAL</div>
            <p class="bk-synopsis">${esc(s.fullGame.summary || "Edición física oficial archivada en DOMINARIA.")}</p>
          </div>

          ${simsHtml}
          <div class="folio-pgno">PÁG. 01 · ${esc(fmt.wMm)}×${esc(fmt.hMm)}×${esc(fmt.dMm)} MM</div>
        </div>
      </section>

      <!-- PAGE 2 · REINVENTED EDITORIAL "MATRIZ 50·50" SCORING & DIARY SHEET -->
      <section class="folio-page folio-page--right">
        <div class="folio-notes-head">
          <span class="bk-rule-head" style="margin:0">DIARIO · MATRIZ 50·50</span>
          <button type="button" class="folio-return-x" data-return-folio title="Devolver manual a la caja">↩ Devolver a la caja</button>
        </div>

        <form class="folio-body m50-form" data-bk-form>
          <div class="m50-status-row">
            <div class="m50-seg" role="group" aria-label="Progreso">
              ${statusSegHtml}
            </div>
            <button type="button" class="m50-star-pill ${is100Status ? "is-on" : ""}" data-m50-100 aria-pressed="${is100Status}" ${isFinishedStatus ? "" : "hidden"}>★ 100%</button>
          </div>

          <div class="m50-hero">
            <span class="m50-tier" data-m50-tier data-tier="${esc(draft.tier || "none")}">${esc(draft.tier || "—")}</span>
            <div class="m50-hero__copy">
              <div class="m50-score-line">
                <strong class="m50-score-num ${draft.final_score == null ? "is-empty" : ""}" data-m50-final>${draft.final_score != null ? draft.final_score.toFixed(1) : "Sin nota"}</strong>
                <span class="m50-score-den" data-m50-den ${draft.final_score == null ? "hidden" : ""}>/ 100</span>
              </div>
              <span class="m50-archetype" data-m50-arch>${esc(matrixArchetype(objVal, subVal, draft.final_score))}</span>
            </div>
            <button type="button" class="m50-clear-btn" data-m50-clear ${s.draftState.scored ? "" : "hidden"}>× Quitar nota</button>
          </div>

          <div class="m50-matrix-block">
            <div class="m50-axis-top">
              <span>↑ Subjetivo · Emoción</span>
              <strong>Matriz 50·50</strong>
            </div>

            <div class="m50-pad ${s.draftState.scored ? "" : "is-unrated"}" data-m50-pad tabindex="0" role="application" aria-label="Matriz 50·50: eje horizontal Objetivo, eje vertical Subjetivo">
              <svg class="m50-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <polygon points="60,0 100,0 100,40" fill="rgba(27,86,179,0.045)" />
                <polygon points="80,0 100,0 100,20" fill="rgba(218,168,64,0.16)" />
                <polygon points="94,0 100,0 100,6" fill="rgba(218,158,36,0.34)" />
                <line x1="20" y1="0" x2="20" y2="100" stroke="rgba(26,22,16,0.07)" stroke-width="0.45" />
                <line x1="40" y1="0" x2="40" y2="100" stroke="rgba(26,22,16,0.07)" stroke-width="0.45" />
                <line x1="50" y1="0" x2="50" y2="100" stroke="rgba(26,22,16,0.13)" stroke-width="0.55" />
                <line x1="60" y1="0" x2="60" y2="100" stroke="rgba(26,22,16,0.07)" stroke-width="0.45" />
                <line x1="80" y1="0" x2="80" y2="100" stroke="rgba(26,22,16,0.07)" stroke-width="0.45" />
                <line x1="0" y1="20" x2="100" y2="20" stroke="rgba(26,22,16,0.07)" stroke-width="0.45" />
                <line x1="0" y1="40" x2="100" y2="40" stroke="rgba(26,22,16,0.07)" stroke-width="0.45" />
                <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(26,22,16,0.13)" stroke-width="0.55" />
                <line x1="0" y1="60" x2="100" y2="60" stroke="rgba(26,22,16,0.07)" stroke-width="0.45" />
                <line x1="0" y1="80" x2="100" y2="80" stroke="rgba(26,22,16,0.07)" stroke-width="0.45" />
                <line x1="80" y1="0" x2="100" y2="20" stroke="rgba(166,116,24,0.48)" stroke-width="0.65" stroke-dasharray="2 1.6" />
                <line x1="60" y1="0" x2="100" y2="40" stroke="rgba(27,86,179,0.28)" stroke-width="0.55" stroke-dasharray="2 2" />
                <line x1="40" y1="0" x2="100" y2="60" stroke="rgba(26,22,16,0.18)" stroke-width="0.5" stroke-dasharray="2 2" />
                <line x1="20" y1="0" x2="100" y2="80" stroke="rgba(26,22,16,0.12)" stroke-width="0.45" stroke-dasharray="2 2.4" />
              </svg>

              <span class="m50-quad m50-quad--tl">Placer culpable</span>
              <span class="m50-quad m50-quad--tr">Obra maestra</span>
              <span class="m50-quad m50-quad--br">Impecable pero frío</span>
              <span class="m50-tier-mark m50-tier-mark--s">S</span>
              <span class="m50-tier-mark m50-tier-mark--a">A</span>
              <span class="m50-tier-mark m50-tier-mark--b">B</span>

              <div class="m50-fill-box" data-m50-fill style="width:${objVal}%;height:${subVal}%"></div>
              <div class="m50-cross-x" data-m50-cx style="left:${objVal}%"></div>
              <div class="m50-cross-y" data-m50-cy style="bottom:${subVal}%"></div>
              <div class="m50-puck" data-m50-puck style="left:${objVal}%;bottom:${subVal}%"></div>

              <div class="m50-unrated-veil">
                <span class="m50-unrated-pill">Toca o arrastra en la matriz para puntuar 50/50</span>
              </div>
            </div>

            <div class="m50-axis-bot">
              <span>0</span>
              <span>Objetivo · Diseño, técnica y arte →</span>
            </div>
          </div>

          <div class="m50-axes-row">
            <div class="m50-axis-chip">
              <span class="m50-axis-chip__lbl" data-scrub-axis="obj" title="Arrastra horizontalmente para ajustar">
                <span class="m50-dot m50-dot--obj"></span>Objetivo <small>50%</small>
              </span>
              <div class="m50-stepper">
                <button type="button" class="m50-step" data-step-obj="-1" aria-label="Bajar objetivo">−</button>
                <input type="number" min="0" max="100" step="1" class="m50-num" data-m50-obj value="${s.draftState.scored ? objVal : ""}" placeholder="—" aria-label="Valor Objetivo" />
                <button type="button" class="m50-step" data-step-obj="1" aria-label="Subir objetivo">+</button>
              </div>
            </div>
            <div class="m50-axis-chip">
              <span class="m50-axis-chip__lbl" data-scrub-axis="sub" title="Arrastra horizontalmente para ajustar">
                <span class="m50-dot m50-dot--sub"></span>Subjetivo <small>50%</small>
              </span>
              <div class="m50-stepper">
                <button type="button" class="m50-step" data-step-sub="-1" aria-label="Bajar subjetivo">−</button>
                <input type="number" min="0" max="100" step="1" class="m50-num" data-m50-sub value="${s.draftState.scored ? subVal : ""}" placeholder="—" aria-label="Valoración Subjetiva" />
                <button type="button" class="m50-step" data-step-sub="1" aria-label="Subir subjetivo">+</button>
              </div>
            </div>
          </div>

          <div class="m50-meta-grid">
            <label class="m50-field">
              <span class="m50-field__lbl">Horas</span>
              <span class="m50-input-wrap">
                <input type="number" min="0" max="9999" step="0.5" data-bk-hours value="${esc(s.draftState.hours_played)}" placeholder="0" />
                <span class="m50-unit">h</span>
              </span>
            </label>
            <label class="m50-field">
              <span class="m50-field__lbl">Fecha</span>
              <input type="date" data-bk-date value="${esc(s.draftState.finished_at)}" />
            </label>
          </div>

          <label class="m50-field">
            <span class="m50-field__lbl">Veredicto en una frase</span>
            <input type="text" maxlength="200" data-bk-tagline value="${esc(s.draftState.tagline)}" placeholder="Tu veredicto en una sola frase…" />
          </label>

          <label class="m50-field" style="flex:1">
            <span class="m50-field__lbl">Notas del diario</span>
            <textarea rows="3" maxlength="4000" data-bk-review placeholder="Recuerdos, momentos memorables o apuntes personales…">${esc(s.draftState.review)}</textarea>
          </label>

          <div class="m50-actions">
            ${
              isLoggedIn
                ? `<button type="submit" class="m50-save-btn" data-bk-save>Guardar y devolver</button>
                   ${s.fullGame.my_entry ? `<button type="button" class="m50-del-btn" data-bk-del>Quitar del diario</button>` : ""}`
                : `<a href="members.html" class="m50-save-btn">Elige tarjeta de socio para guardar →</a>`
            }
            <span class="bk-msg" data-bk-msg></span>
          </div>
          <div class="folio-pgno">PÁG. 02 · DOMINARIA ARCHIVE</div>
        </form>
      </section>`;

    const tierEl = folioHost.querySelector("[data-m50-tier]");
    const finEl = folioHost.querySelector("[data-m50-final]");
    const denEl = folioHost.querySelector("[data-m50-den]");
    const archEl = folioHost.querySelector("[data-m50-arch]");
    const clearBtn = folioHost.querySelector("[data-m50-clear]");
    const starBtn = folioHost.querySelector("[data-m50-100]");
    const padEl = folioHost.querySelector("[data-m50-pad]");
    const fillEl = folioHost.querySelector("[data-m50-fill]");
    const cxEl = folioHost.querySelector("[data-m50-cx]");
    const cyEl = folioHost.querySelector("[data-m50-cy]");
    const puckEl = folioHost.querySelector("[data-m50-puck]");
    const objIn = folioHost.querySelector("[data-m50-obj]");
    const subIn = folioHost.querySelector("[data-m50-sub]");
    const hrsIn = folioHost.querySelector("[data-bk-hours]");
    const dtIn = folioHost.querySelector("[data-bk-date]");
    const tagIn = folioHost.querySelector("[data-bk-tagline]");
    const revIn = folioHost.querySelector("[data-bk-review]");
    const msgEl = folioHost.querySelector("[data-bk-msg]");

    function syncLive(syncInputs = true) {
      s.draftState.objective_score = clamp(Math.round(Number(s.draftState.objective_score) || 0), 0, 100);
      s.draftState.subjective_score = clamp(Math.round(Number(s.draftState.subjective_score) || 0), 0, 100);
      s.draftState.hours_played = hrsIn.value;
      s.draftState.finished_at = dtIn.value;
      s.draftState.tagline = tagIn.value;
      s.draftState.review = revIn.value;

      const d = buildDraftEntry(s);
      const ov = s.draftState.objective_score;
      const sv = s.draftState.subjective_score;

      tierEl.textContent = d.tier || "—";
      tierEl.dataset.tier = d.tier || "none";
      if (d.final_score != null) {
        finEl.textContent = d.final_score.toFixed(1);
        finEl.classList.remove("is-empty");
        denEl.hidden = false;
      } else {
        finEl.textContent = "Sin nota";
        finEl.classList.add("is-empty");
        denEl.hidden = true;
      }
      archEl.textContent = matrixArchetype(ov, sv, d.final_score);
      clearBtn.hidden = !s.draftState.scored;

      padEl.classList.toggle("is-unrated", !s.draftState.scored);
      fillEl.style.width = `${ov}%`;
      fillEl.style.height = `${sv}%`;
      cxEl.style.left = `${ov}%`;
      cyEl.style.bottom = `${sv}%`;
      puckEl.style.left = `${ov}%`;
      puckEl.style.bottom = `${sv}%`;

      if (syncInputs) {
        objIn.value = s.draftState.scored ? String(ov) : "";
        subIn.value = s.draftState.scored ? String(sv) : "";
      }

      scheduleLiveBookletUpdate(s);
    }

    function applyPadPointer(e) {
      const rect = padEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const xFrac = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      const yFrac = clamp(1 - (e.clientY - rect.top) / rect.height, 0, 1);
      s.draftState.scored = true;
      s.draftState.objective_score = Math.round(xFrac * 100);
      s.draftState.subjective_score = Math.round(yFrac * 100);
      syncLive(true);
    }

    let padDragId = null;
    padEl.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      e.preventDefault();
      padDragId = e.pointerId;
      padEl.classList.add("is-dragging");
      if (padEl.setPointerCapture) {
        try { padEl.setPointerCapture(e.pointerId); } catch {}
      }
      applyPadPointer(e);
    });
    padEl.addEventListener("pointermove", (e) => {
      if (padDragId === null) return;
      applyPadPointer(e);
    });
    const endPadDrag = (e) => {
      if (padDragId === null) return;
      padDragId = null;
      padEl.classList.remove("is-dragging");
      if (padEl.releasePointerCapture) {
        try { padEl.releasePointerCapture(e.pointerId); } catch {}
      }
    };
    padEl.addEventListener("pointerup", endPadDrag);
    padEl.addEventListener("pointercancel", endPadDrag);
    padEl.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 5 : 1;
      if (e.key === "ArrowRight") { e.preventDefault(); s.draftState.scored = true; s.draftState.objective_score = clamp(s.draftState.objective_score + step, 0, 100); syncLive(true); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); s.draftState.scored = true; s.draftState.objective_score = clamp(s.draftState.objective_score - step, 0, 100); syncLive(true); }
      else if (e.key === "ArrowUp") { e.preventDefault(); s.draftState.scored = true; s.draftState.subjective_score = clamp(s.draftState.subjective_score + step, 0, 100); syncLive(true); }
      else if (e.key === "ArrowDown") { e.preventDefault(); s.draftState.scored = true; s.draftState.subjective_score = clamp(s.draftState.subjective_score - step, 0, 100); syncLive(true); }
    });

    clearBtn.addEventListener("click", () => {
      s.draftState.scored = false;
      syncLive(true);
    });

    const bumpAxis = (axis, delta) => {
      if (!s.draftState.scored) {
        s.draftState.scored = true;
      }
      if (axis === "obj") s.draftState.objective_score = clamp(s.draftState.objective_score + delta, 0, 100);
      else s.draftState.subjective_score = clamp(s.draftState.subjective_score + delta, 0, 100);
      syncLive(true);
    };

    folioHost.querySelectorAll("[data-step-obj]").forEach((btn) => {
      btn.addEventListener("click", () => bumpAxis("obj", Number(btn.dataset.stepObj)));
    });
    folioHost.querySelectorAll("[data-step-sub]").forEach((btn) => {
      btn.addEventListener("click", () => bumpAxis("sub", Number(btn.dataset.stepSub)));
    });

    objIn.addEventListener("input", () => {
      if (objIn.value === "") return;
      s.draftState.scored = true;
      s.draftState.objective_score = clamp(Math.round(Number(objIn.value) || 0), 0, 100);
      syncLive(false);
    });
    subIn.addEventListener("input", () => {
      if (subIn.value === "") return;
      s.draftState.scored = true;
      s.draftState.subjective_score = clamp(Math.round(Number(subIn.value) || 0), 0, 100);
      syncLive(false);
    });
    [objIn, subIn].forEach((el) => el.addEventListener("blur", () => syncLive(true)));

    folioHost.querySelectorAll("[data-scrub-axis]").forEach((lbl) => {
      let scrub = null;
      lbl.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        e.preventDefault();
        const axis = lbl.dataset.scrubAxis;
        const startVal = axis === "obj" ? s.draftState.objective_score : s.draftState.subjective_score;
        scrub = { axis, startX: e.clientX, startVal, id: e.pointerId };
        if (lbl.setPointerCapture) {
          try { lbl.setPointerCapture(e.pointerId); } catch {}
        }
      });
      lbl.addEventListener("pointermove", (e) => {
        if (!scrub) return;
        const nextVal = clamp(Math.round(scrub.startVal + (e.clientX - scrub.startX) * 0.5), 0, 100);
        s.draftState.scored = true;
        if (scrub.axis === "obj") s.draftState.objective_score = nextVal;
        else s.draftState.subjective_score = nextVal;
        syncLive(true);
      });
      const endScrub = (e) => {
        if (!scrub) return;
        const pid = scrub.id;
        scrub = null;
        if (lbl.releasePointerCapture) {
          try { lbl.releasePointerCapture(pid); } catch {}
        }
      };
      lbl.addEventListener("pointerup", endScrub);
      lbl.addEventListener("pointercancel", endScrub);
    });

    [hrsIn, dtIn, tagIn, revIn].forEach((el) => el.addEventListener("change", () => syncLive(false)));

    folioHost.querySelectorAll("[data-m50-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        folioHost.querySelectorAll("[data-m50-status]").forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        const nextSt = btn.dataset.m50Status;
        if (nextSt === "Completado") {
          s.draftState.status = starBtn.classList.contains("is-on") ? "100%" : "Completado";
          starBtn.hidden = false;
        } else {
          s.draftState.status = nextSt;
          starBtn.hidden = true;
          starBtn.classList.remove("is-on");
          starBtn.setAttribute("aria-pressed", "false");
        }
        syncLive(false);
      });
    });

    starBtn.addEventListener("click", () => {
      const nextOn = !starBtn.classList.contains("is-on");
      starBtn.classList.toggle("is-on", nextOn);
      starBtn.setAttribute("aria-pressed", String(nextOn));
      s.draftState.status = nextOn ? "100%" : "Completado";
      syncLive(false);
    });

    folioHost.querySelectorAll("[data-open-sim]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sid = Number(btn.dataset.openSim);
        const found = s.similar.find((item) => Number(item.game_id ?? item.id) === sid);
        if (found) {
          const onSavedCb = s.onSaved;
          const onClosedCb = s.onClosed;
          open(found, { onSaved: onSavedCb, onClosed: onClosedCb });
        }
      });
    });

    folioHost.querySelectorAll("[data-return-folio]").forEach((btn) => {
      btn.addEventListener("click", () => setFolioOpen(s, false));
    });

    const form = folioHost.querySelector("[data-bk-form]");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!Store || !Store.getToken()) return;
      s.draftState.hours_played = hrsIn.value;
      s.draftState.finished_at = dtIn.value;
      s.draftState.tagline = tagIn.value;
      s.draftState.review = revIn.value;
      const saveBtn = folioHost.querySelector("[data-bk-save]");
      saveBtn.disabled = true;
      msgEl.textContent = "Guardando…";
      try {
        const d = buildDraftEntry(s);
        const gid = s.fullGame.game_id ?? s.fullGame.id;
        const saved = await Store.saveDiaryGame(gid, {
          status: d.status,
          platform: d.platform,
          objective_score: d.objective_score,
          subjective_score: d.subjective_score,
          tagline: d.tagline,
          review: d.review,
          hours_played: d.hours_played,
          finished_at: d.finished_at,
        });
        s.fullGame.my_entry = saved;
        if (rig && rig.updateBooklet) rig.updateBooklet(d);
        if (Music && typeof Music.playTick === "function") Music.playTick();
        msgEl.textContent = `✓ Guardado (${saved.tier ? `Tier ${saved.tier} · ${saved.final_score.toFixed(1)}` : saved.status})`;
        msgEl.className = "bk-msg is-ok";
        if (typeof s.onSaved === "function") s.onSaved(saved);
        setTimeout(() => {
          if (session === s && s.folioOpen) setFolioOpen(s, false);
        }, 420);
      } catch (err) {
        msgEl.textContent = (err && err.message) || "Error";
        msgEl.className = "bk-msg is-err";
      } finally {
        saveBtn.disabled = false;
      }
    });

    const delBtn = folioHost.querySelector("[data-bk-del]");
    if (delBtn) {
      delBtn.addEventListener("click", async () => {
        delBtn.disabled = true;
        try {
          const gid = s.fullGame.game_id ?? s.fullGame.id;
          await Store.deleteDiaryGame(gid);
          if (typeof s.onSaved === "function") s.onSaved(null);
          close(false);
        } catch (err) {
          msgEl.textContent = (err && err.message) || "Error";
          msgEl.className = "bk-msg is-err";
          delBtn.disabled = false;
        }
      });
    }
  }

  function mountHudOverlay(s) {
    const overlay = document.createElement("div");
    overlay.className = "dom-case-overlay dom-inline-case";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", s.fullGame.name || "Inspección de caja 3D");

    const fmt = s.selectedFmt;
    overlay.innerHTML = `
      <div class="dom-inline-scrim" aria-hidden="true"></div>

      <div class="dom-case-topbar">
        <div class="dom-case-topbar__left">
          <span class="dom-case-spec" data-fmt-meta>${esc(fmt.label)} · ${fmt.wMm}×${fmt.hMm}×${fmt.dMm} mm</span>
          <div class="dom-case-float-plats" data-plat-wrap></div>
        </div>
        <button type="button" class="dom-case-close" data-close aria-label="Cerrar">✕</button>
      </div>

      <div class="dom-case-stage dom-inline-stage">
        <div class="dom-case-hint" data-case-hint>Arrastra 360° · Clic en la caja para abrir</div>
      </div>

      <div class="dom-folio-layer" data-folio-layer hidden>
        <div class="dom-folio-scrim" data-return-folio></div>
        <div class="dom-folio" data-folio></div>
      </div>

      <div class="dom-case-botbar">
        <button type="button" class="dom-btn dom-btn--gold" data-open-case>Abrir caja</button>
        <button type="button" class="dom-btn" data-pull-manual hidden>Sacar manual y puntuar</button>
        <button type="button" class="dom-btn" data-flip>Girar 180°</button>
        <button type="button" class="dom-btn" data-angle="spine">Lomo</button>
        <a class="dom-btn" data-trailer-link href="${trailerUrlFor(s.fullGame)}" target="_blank" rel="noopener">Tráiler ↗</a>
      </div>`;

    document.body.appendChild(overlay);
    requestAnimationFrame(() => {
      if (session === s) overlay.classList.add("is-mounted");
    });

    s.overlay = overlay;
    s.els = {
      openBtn: overlay.querySelector("[data-open-case]"),
      pullBtn: overlay.querySelector("[data-pull-manual]"),
      hintEl: overlay.querySelector("[data-case-hint]"),
      fmtMeta: overlay.querySelector("[data-fmt-meta]"),
      platWrap: overlay.querySelector("[data-plat-wrap]"),
      trailerLink: overlay.querySelector("[data-trailer-link]"),
      folioLayer: overlay.querySelector("[data-folio-layer]"),
      folioHost: overlay.querySelector("[data-folio]"),
    };

    s.els.openBtn.addEventListener("click", () => {
      if (s.folioOpen) setFolioOpen(s, false);
      toggleOpen();
    });
    s.els.pullBtn.addEventListener("click", () => setFolioOpen(s, true));
    overlay.querySelector("[data-flip]").addEventListener("click", () => {
      if (s.folioOpen) setFolioOpen(s, false);
      flip180();
    });
    overlay.querySelectorAll("[data-angle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (s.folioOpen) setFolioOpen(s, false);
        viewAngle(btn.dataset.angle);
      });
    });
    overlay.querySelector("[data-return-folio]").addEventListener("click", () => setFolioOpen(s, false));
    overlay.querySelectorAll("[data-close]").forEach((el) => el.addEventListener("click", () => close(false)));

    renderPlatButtons(s);
    syncHudState(s);
  }

  /* ============================================================================
   * CASE MANIPULATION CONTROLS (OPEN, FLIP, SPINE, DRAG, RAYCAST)
   * ============================================================================ */

  function toggleOpen() {
    if (!session || (phase !== "inspect" && phase !== "fly_in")) return;
    isOpen = !isOpen;
    if (isOpen) {
      targetY = Math.round(rotY / (Math.PI * 2)) * Math.PI * 2;
      targetX = 0.0;
    } else {
      targetY = Math.round(rotY / (Math.PI * 2)) * Math.PI * 2 - 0.24;
      targetX = 0.04;
      bookletHovered = false;
    }
    if (Music && typeof Music.playTick === "function") Music.playTick();
    syncHudState(session);
  }

  function flip180() {
    if (!session || phase !== "inspect") return;
    if (isOpen) toggleOpen();
    const nearestHalf = Math.round(rotY / Math.PI) * Math.PI;
    targetY = nearestHalf + Math.PI;
    targetX = 0.03;
  }

  function viewAngle(preset) {
    if (!session || phase !== "inspect") return;
    const base = Math.round(rotY / (Math.PI * 2)) * Math.PI * 2;
    if (isOpen) toggleOpen();
    if (preset === "front") {
      targetY = base;
      targetX = 0.02;
    } else if (preset === "spine") {
      targetY = base + Math.PI * 0.5;
      targetX = 0.03;
    } else if (preset === "back") {
      targetY = base + Math.PI;
      targetX = 0.03;
    }
  }

  function setPointerNdc(e) {
    const rect = domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    ptrNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ptrNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    return true;
  }

  const onPointerDown = (e) => {
    if (!isActive() || !session || session.folioOpen || phase !== "inspect" || !rig) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    dragging = {
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      moved: 0,
      pointerId: e.pointerId,
    };
    targetY = null;
    targetX = null;
    velY = 0;
    velX = 0;
    if (domElement.setPointerCapture) {
      try {
        domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors on synthetic events
      }
    }
    domElement.style.cursor = "grabbing";
  };

  const onPointerMove = (e) => {
    if (!isActive() || !session || session.folioOpen || !rig) return;
    if (dragging) {
      const dx = e.clientX - dragging.x;
      const dy = e.clientY - dragging.y;
      dragging.x = e.clientX;
      dragging.y = e.clientY;
      dragging.moved = Math.max(dragging.moved, Math.hypot(e.clientX - dragging.startX, e.clientY - dragging.startY));
      rotY += dx * 0.0095;
      rotX = clamp(rotX + dy * 0.007, -0.72, 0.72);
      velY = dx * 0.0095;
      velX = dy * 0.007;
      return;
    }

    if (phase !== "inspect") return;
    if (!setPointerNdc(e)) return;
    raycaster.setFromCamera(ptrNdc, camera);

    if (isOpen && !bookletPulled) {
      const bkMesh = rig.getBookletMesh();
      const medMesh = rig.getMediaMesh();
      const hitBk = Boolean(bkMesh && bkMesh.visible && raycaster.intersectObject(bkMesh, true).length > 0);
      const hitMed = Boolean(medMesh && raycaster.intersectObject(medMesh, true).length > 0);
      if (hitBk !== bookletHovered) {
        bookletHovered = hitBk;
        syncHudState(session);
      }
      if (hitBk || hitMed) {
        domElement.style.cursor = "pointer";
        return;
      }
    } else if (bookletHovered) {
      bookletHovered = false;
      syncHudState(session);
    }

    const hitCase = raycaster.intersectObject(rig.spinGroup, true).length > 0;
    domElement.style.cursor = hitCase ? "grab" : "default";
  };

  const onPointerUp = (e) => {
    if (!dragging) return;
    const wasClick = dragging.moved < 6;
    const pid = dragging.pointerId;
    dragging = null;
    if (domElement.releasePointerCapture) {
      try {
        domElement.releasePointerCapture(pid);
      } catch {
        // Ignore release errors
      }
    }
    domElement.style.cursor = "grab";

    if (!wasClick || !session || session.folioOpen || phase !== "inspect" || !rig) return;
    if (!setPointerNdc(e)) return;
    raycaster.setFromCamera(ptrNdc, camera);

    if (isOpen && !bookletPulled) {
      const bkMesh = rig.getBookletMesh();
      if (bkMesh && bkMesh.visible && raycaster.intersectObject(bkMesh, true).length > 0) {
        if (Music && typeof Music.playTick === "function") Music.playTick();
        setFolioOpen(session, true);
        return;
      }
      const medMesh = rig.getMediaMesh();
      if (medMesh && raycaster.intersectObject(medMesh, true).length > 0) {
        window.open(trailerUrlFor(session.fullGame), "_blank", "noopener");
        return;
      }
    }

    const hitCase = raycaster.intersectObject(rig.spinGroup, true).length > 0;
    if (hitCase) {
      toggleOpen();
    } else {
      close(false);
    }
  };

  const onWheel = (e) => {
    if (!isActive() || !session || session.folioOpen) return;
    if (phase !== "inspect" && phase !== "fly_in") return;
    e.preventDefault();
    zoomMul = clamp(zoomMul + e.deltaY * 0.0012, 0.65, 1.75);
  };

  const onKeyDown = (e) => {
    if (!isActive() || !session) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (session.folioOpen) {
        setFolioOpen(session, false);
      } else {
        close(false);
      }
    }
  };

  if (domElement) {
    domElement.addEventListener("pointerdown", onPointerDown);
    domElement.addEventListener("pointermove", onPointerMove);
    domElement.addEventListener("pointerup", onPointerUp);
    domElement.addEventListener("pointercancel", onPointerUp);
    domElement.addEventListener("wheel", onWheel, { passive: false });
  }
  if (typeof window !== "undefined") {
    window.addEventListener("keydown", onKeyDown, true);
  }

  /* ============================================================================
   * LIFECYCLE: OPEN (SAME-SCENE ZERO-POP LAUNCH) & CLOSE (ZERO-POP RETURN)
   * ============================================================================ */

  async function open(gameInput, options = {}) {
    if (disposed || !gameInput) return;

    // Immediately clean up any previous session so original shelf slots are always restored
    if (phase !== "idle") {
      finalizeTeardown();
    }

    const myToken = ++sessionToken;
    phase = "loading";

    const fullGame = Object.assign({}, gameInput);
    const gameId = fullGame.game_id ?? fullGame.id;
    const availInitial =
      fullGame.platforms && fullGame.platforms.length
        ? fullGame.platforms
        : [F.getFormat(fullGame.case_format || "pc_dvd").code];

    const chosenPlat =
      options.platform ||
      (fullGame.my_entry && fullGame.my_entry.platform) ||
      (availInitial.includes(F.getFormat(fullGame.case_format || "").code)
        ? F.getFormat(fullGame.case_format).code
        : availInitial[0]);

    const selectedFmt = F.getFormat(chosenPlat);

    const nextSession = {
      token: myToken,
      platformSwapToken: 0,
      fullGame,
      similar: [],
      becauseText: gameInput.because_text || "",
      selectedPlat: chosenPlat,
      selectedFmt,
      initialFmtId: selectedFmt.id,
      sourceMesh: options.sourceMesh || null,
      getSlotPose: options.getSlotPose || null,
      onHideSlot: options.onHideSlot || null,
      onSaved: options.onSaved || null,
      onClosed: options.onClosed || null,
      slotHidden: false,
      cachedSlotPose: null,
      folioOpen: false,
      overlay: null,
      els: null,
      draftState: {
        status: (fullGame.my_entry && fullGame.my_entry.status) || fullGame.status || "Completado",
        platform: chosenPlat,
        scored: Boolean(
          (fullGame.my_entry && fullGame.my_entry.objective_score != null) ||
            fullGame.objective_score != null
        ),
        objective_score: Math.round(
          (fullGame.my_entry && fullGame.my_entry.objective_score) ?? fullGame.objective_score ?? 85
        ),
        subjective_score: Math.round(
          (fullGame.my_entry && fullGame.my_entry.subjective_score) ?? fullGame.subjective_score ?? 85
        ),
        hours_played:
          fullGame.my_entry && fullGame.my_entry.hours_played != null
            ? String(fullGame.my_entry.hours_played)
            : fullGame.hours_played != null
              ? String(fullGame.hours_played)
              : "",
        finished_at: (fullGame.my_entry && fullGame.my_entry.finished_at) || fullGame.finished_at || "",
        tagline: (fullGame.my_entry && fullGame.my_entry.tagline) || fullGame.tagline || "",
        review: (fullGame.my_entry && fullGame.my_entry.review) || fullGame.review || "",
      },
    };
    session = nextSession;

    // Resolve initial scale before building the rig so outer dimensions match shelf box to the sub-mm!
    const prePose = resolveSlotPose(nextSession);
    if (prePose) nextSession.cachedSlotPose = prePose;

    const builtRig = await createInlineCaseRig({
      THREE,
      game: nextSession.fullGame,
      format: nextSession.selectedPlat,
      entry: buildDraftEntry(nextSession),
      scale: prePose ? prePose.scale : DEFAULT_BOX_SCALE,
      targetHeight: prePose && prePose.h ? prePose.h : null,
      maxAniso,
    });

    if (disposed || !session || session.token !== myToken) {
      builtRig.dispose();
      return;
    }

    rig = builtRig;
    isOpen = false;
    openProgress = 0;
    bookletHovered = false;
    bookletHoverT = 0;
    bookletPulled = false;
    bookletPullT = 0;
    rotY = 0;
    rotX = 0;
    velY = 0;
    velX = 0;
    targetY = null;
    targetX = null;
    zoomMul = 1.0;

    curDist = computeInspectDistance(false, false);
    computeCameraAnchor(curDist, tmpInspectPos, tmpInspectQuat);

    // Re-query exact swap pose on the VERY frame we hide the shelf box -> ZERO pickup jump!
    const swapPose = resolveSlotPose(nextSession) || nextSession.cachedSlotPose;
    if (swapPose) {
      nextSession.cachedSlotPose = swapPose;
      const launchPos = (swapPose.currentPosition || swapPose.position).clone();
      const launchQuat = (swapPose.currentQuaternion || swapPose.quaternion).clone();
      rig.group.position.copy(launchPos);
      rig.group.quaternion.copy(launchQuat);
      rig.group.scale.setScalar(1);
      rig.spinGroup.rotation.set(0, 0, 0);
      rig.setFlightProgress(0);
      scene.add(rig.group);

      // Hide shelf slot synchronously in the EXACT same frame rig enters the scene!
      if (typeof nextSession.onHideSlot === "function") {
        nextSession.slotHidden = true;
        nextSession.onHideSlot(true);
      }

      flight = {
        mode: "in",
        fromShelf: true,
        startPos: launchPos,
        startQuat: launchQuat,
        startScale: 1.0,
        endScale: 1.0,
        targetRotY: -0.18,
        targetRotX: 0.03,
        t: 0,
        dur: 0.48,
      };
    } else {
      // Opened from Ctrl+K Quick Search or Similar Games (no shelf slot): gentle rise from below-center
      const launchPos = tmpInspectPos
        .clone()
        .addScaledVector(tmpUp, -0.36)
        .addScaledVector(tmpForward, 0.24);
      const launchQuat = tmpInspectQuat.clone();
      rig.group.position.copy(launchPos);
      rig.group.quaternion.copy(launchQuat);
      rig.group.scale.setScalar(0.72);
      rig.spinGroup.rotation.set(0, 0.14, 0);
      rig.setFlightProgress(0.15);
      scene.add(rig.group);

      flight = {
        mode: "in",
        fromShelf: false,
        startPos: launchPos,
        startQuat: launchQuat,
        startScale: 0.72,
        endScale: 1.0,
        targetRotY: -0.18,
        targetRotX: 0.03,
        t: 0,
        dur: 0.44,
      };
    }

    phase = "fly_in";
    mountHudOverlay(nextSession);

    // Fetch full details & similar games asynchronously so flight starts with 0ms network delay
    if (Store && gameId) {
      Promise.all([
        Store.getGame(gameId).catch(() => null),
        Store.getSimilar(gameId, 6).catch(() => ({ similar: [] })),
      ]).then(([detail, sims]) => {
        if (disposed || !session || session.token !== myToken) return;
        if (detail) {
          nextSession.fullGame = Object.assign({}, nextSession.fullGame, detail);
          if (nextSession.els && nextSession.els.trailerLink) {
            nextSession.els.trailerLink.href = trailerUrlFor(nextSession.fullGame);
          }
          if (detail.my_entry) {
            const me = detail.my_entry;
            nextSession.draftState.status = me.status || nextSession.draftState.status;
            nextSession.draftState.scored = me.objective_score != null && me.subjective_score != null;
            if (nextSession.draftState.scored) {
              nextSession.draftState.objective_score = Math.round(me.objective_score);
              nextSession.draftState.subjective_score = Math.round(me.subjective_score);
            }
            nextSession.draftState.hours_played = me.hours_played != null ? String(me.hours_played) : "";
            nextSession.draftState.finished_at = me.finished_at || "";
            nextSession.draftState.tagline = me.tagline || "";
            nextSession.draftState.review = me.review || "";
          }
        }
        nextSession.similar = (sims && sims.similar) || [];
        renderPlatButtons(nextSession);
        if (rig && rig.updateBooklet) {
          rig.updateBooklet(buildDraftEntry(nextSession));
        }
        if (nextSession.folioOpen) {
          renderFolioSpread(nextSession);
        }
      });
    }
  }

  function startReturnFlight() {
    if (!session || !rig) {
      finalizeTeardown();
      return;
    }

    // Re-query exact resting shelf pose (hoverT = 0, flat 0° tilt!)
    const returnPose = resolveSlotPose(session) || session.cachedSlotPose;

    // Fold current spinGroup orientation into rig.group so slerp unwinds cleanly along shortest arc -> 0°!
    const startPos = rig.group.position.clone();
    const startQuat = rig.group.quaternion.clone().multiply(rig.spinGroup.quaternion);
    rig.group.quaternion.copy(startQuat);
    rig.spinGroup.rotation.set(0, 0, 0);
    rotY = 0;
    rotX = 0;
    velY = 0;
    velX = 0;
    targetY = null;
    targetX = null;

    if (returnPose) {
      const endScale =
        returnPose.h && rig.dimensions && rig.dimensions.h && session.selectedFmt.id !== session.initialFmtId
          ? clamp(returnPose.h / rig.dimensions.h, 0.5, 1.5)
          : 1.0;

      flight = {
        mode: "out",
        toShelf: true,
        startPos,
        startQuat,
        endPos: returnPose.position.clone(),
        endQuat: returnPose.quaternion.clone(),
        startScale: rig.group.scale.x,
        endScale,
        t: 0,
        dur: 0.42,
      };
    } else {
      // No shelf slot (opened from Quick Search): glide smoothly down & out
      computeCameraAnchor(curDist + 0.35, tmpInspectPos, tmpInspectQuat);
      const endPos = tmpInspectPos.clone().addScaledVector(tmpUp, -0.40);
      flight = {
        mode: "out",
        toShelf: false,
        startPos,
        startQuat,
        endPos,
        endQuat: tmpInspectQuat.clone(),
        startScale: rig.group.scale.x,
        endScale: 0.62,
        t: 0,
        dur: 0.30,
      };
    }

    phase = "fly_out";
  }

  function close(immediate = false) {
    if (phase === "idle") return Promise.resolve();
    if (immediate || phase === "loading" || !rig) {
      finalizeTeardown();
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      closeWaiters.push(resolve);
      if (phase === "closing_lid" || phase === "fly_out" || phase === "landing_swap") {
        return;
      }

      dragging = null;
      bookletHovered = false;

      if (session && session.overlay) {
        session.overlay.classList.remove("is-mounted");
      }

      // Step 1: If 2-page folio is open, slide manual back under clips first!
      const hadFolio = Boolean(session && session.folioOpen);
      if (hadFolio) {
        setFolioOpen(session, false);
      }

      // Step 2: If lid / slide-tray is open, smoothly close it first (0.30s) before flying back!
      if (hadFolio || isOpen || openProgress > 0.015) {
        isOpen = false;
        targetY = Math.round(rotY / (Math.PI * 2)) * Math.PI * 2;
        targetX = 0;
        velY = 0;
        velX = 0;
        folioCloseDelay = hadFolio ? 0.16 : 0;
        closingLidTimer = 0;
        phase = "closing_lid";
        return;
      }

      // Step 3: Already closed -> fly smoothly back to exact shelf pose right away!
      startReturnFlight();
    });
  }

  /* ============================================================================
   * SINGLE-LOOP PER-FRAME UPDATE (CALLED BY museum3d.js animate(dt, elapsed))
   * ============================================================================ */

  function update(dt, elapsed = 0) {
    if (disposed || phase === "idle" || phase === "loading") return;

    // Next-frame landing swap: runs BEFORE renderer.render so shelf box appears seamlessly on Frame N+1!
    if (phase === "landing_swap") {
      finalizeTeardown();
      return;
    }

    if (!rig || !session) return;

    const step = Math.min(0.05, Math.max(0.0001, dt || 0.016));

    // Advance booklet & lid animations (keep lid open while manual slides back under clips first!)
    const targetOpen = isOpen || (phase === "closing_lid" && folioCloseDelay > 0) ? 1 : 0;
    const openRate = phase === "closing_lid" ? 13.5 : 7.5;
    openProgress += (targetOpen - openProgress) * Math.min(1, step * openRate);
    if (!targetOpen && openProgress < 0.002) openProgress = 0;

    bookletHoverT += ((isOpen && bookletHovered && !bookletPulled ? 1 : 0) - bookletHoverT) * Math.min(1, step * 11);
    bookletPullT += ((isOpen && bookletPulled ? 1 : 0) - bookletPullT) * Math.min(1, step * 9.5);
    if (!bookletPulled && bookletPullT < 0.002) bookletPullT = 0;

    // --- PHASE: FLY IN (0.48s ease-out cubic from exact shelf slot to camera) ---
    if (phase === "fly_in" && flight) {
      flight.t = Math.min(1, flight.t + step / flight.dur);
      const u = flight.t;
      const ease = easeOutCubic(u);

      const goalDist = computeInspectDistance(isOpen, bookletPulled) * zoomMul;
      curDist = goalDist;
      computeCameraAnchor(curDist, tmpInspectPos, tmpInspectQuat);

      rig.group.position.lerpVectors(flight.startPos, tmpInspectPos, ease);
      rig.group.quaternion.slerpQuaternions(flight.startQuat, tmpInspectQuat, ease);
      const sc = flight.startScale + (flight.endScale - flight.startScale) * ease;
      rig.group.scale.setScalar(sc);

      rotY = flight.targetRotY * ease;
      rotX = flight.targetRotX * ease;
      rig.spinGroup.rotation.y = rotY;
      rig.spinGroup.rotation.x = rotX;
      rig.setFlightProgress(flight.fromShelf ? ease : 0.15 + 0.85 * ease);

      if (u >= 1) {
        flight = null;
        phase = "inspect";
        rig.setFlightProgress(1);
      }
      rig.animate(openProgress, step, elapsed, bookletHoverT, bookletPullT);
      return;
    }

    // --- PHASE: INSPECT (LIVE IN-HAND 360° INTERACTION) ---
    if (phase === "inspect") {
      const goalDist = Math.max(0.42, computeInspectDistance(isOpen, bookletPulled) * zoomMul);
      curDist += (goalDist - curDist) * Math.min(1, step * 7.0);
      computeCameraAnchor(curDist, tmpInspectPos, tmpInspectQuat);
      rig.group.position.copy(tmpInspectPos);
      rig.group.quaternion.copy(tmpInspectQuat);
      rig.setFlightProgress(1);

      if (!dragging) {
        if (targetY !== null) {
          rotY += (targetY - rotY) * Math.min(1, step * 7.5);
          const goalX = targetX !== null ? targetX : 0.03;
          rotX += (goalX - rotX) * Math.min(1, step * 7.5);
          if (Math.abs(targetY - rotY) < 0.004 && Math.abs(goalX - rotX) < 0.004) {
            rotY = targetY;
            rotX = goalX;
            targetY = null;
            targetX = null;
          }
        } else {
          rotY += velY;
          rotX = clamp(rotX + velX, -0.72, 0.72);
          velY *= Math.exp(-4.8 * step);
          velX *= Math.exp(-5.6 * step);
        }
      }

      rig.spinGroup.rotation.y = rotY;
      rig.spinGroup.rotation.x = rotX;
      rig.animate(openProgress, step, elapsed, bookletHoverT, bookletPullT);
      return;
    }

    // --- PHASE: CLOSING LID / TRAY FIRST (0.30s) ---
    if (phase === "closing_lid") {
      computeCameraAnchor(curDist, tmpInspectPos, tmpInspectQuat);
      rig.group.position.copy(tmpInspectPos);
      rig.group.quaternion.copy(tmpInspectQuat);

      if (folioCloseDelay > 0) {
        folioCloseDelay = Math.max(0, folioCloseDelay - step);
        // Keep case lid open briefly while the 3D manual slides back under the clips
        rig.animate(openProgress, step, elapsed, 0, bookletPullT);
        return;
      }

      closingLidTimer += step;
      if (targetY !== null) {
        rotY += (targetY - rotY) * Math.min(1, step * 10);
        rotX += (0 - rotX) * Math.min(1, step * 10);
      }
      rig.spinGroup.rotation.y = rotY;
      rig.spinGroup.rotation.x = rotX;
      rig.animate(openProgress, step, elapsed, 0, 0);

      if (closingLidTimer >= 0.30 || (openProgress <= 0.006 && closingLidTimer >= 0.22)) {
        openProgress = 0;
        bookletHoverT = 0;
        bookletPullT = 0;
        rig.animate(0, 0, elapsed, 0, 0);
        startReturnFlight();
      }
      return;
    }

    // --- PHASE: FLY OUT (0.42s ZERO-POP RETURN TO EXACT SHELF POSE) ---
    if (phase === "fly_out" && flight) {
      flight.t = Math.min(1, flight.t + step / flight.dur);
      const u = flight.t;
      const ease = easeOutCubic(u);

      rig.group.position.lerpVectors(flight.startPos, flight.endPos, ease);
      rig.group.quaternion.slerpQuaternions(flight.startQuat, flight.endQuat, ease);
      const sc = flight.startScale + (flight.endScale - flight.startScale) * ease;
      rig.group.scale.setScalar(sc);
      rig.spinGroup.rotation.set(0, 0, 0);

      // Smoothly dim the 2 local fill lights -> 0 & restore shelf emissive -> 0.16!
      rig.setFlightProgress(1 - ease);
      rig.animate(0, 0, elapsed, 0, 0);

      if (u >= 1) {
        // Snap to exact millimeter & 0° match on the shelf, render THIS exact landed frame,
        // then reveal shelf slot & dispose inline rig on the NEXT frame (ZERO flicker, ZERO pop!)
        rig.group.position.copy(flight.endPos);
        rig.group.quaternion.copy(flight.endQuat);
        rig.group.scale.setScalar(flight.endScale);
        rig.spinGroup.rotation.set(0, 0, 0);
        rig.setFlightProgress(0);
        rig.animate(0, 0, elapsed, 0, 0);
        flight = null;
        phase = "landing_swap";

        // Safety rAF fallback in case visibilitychange pauses update() between Frame N and Frame N+1
        if (typeof requestAnimationFrame === "function") {
          landingRafId = requestAnimationFrame(() => {
            landingRafId = 0;
            if (phase === "landing_swap") {
              finalizeTeardown();
            }
          });
        }
      }
    }
  }

  function dispose() {
    if (disposed) return;
    finalizeTeardown();
    disposed = true;
    if (domElement) {
      domElement.removeEventListener("pointerdown", onPointerDown);
      domElement.removeEventListener("pointermove", onPointerMove);
      domElement.removeEventListener("pointerup", onPointerUp);
      domElement.removeEventListener("pointercancel", onPointerUp);
      domElement.removeEventListener("wheel", onWheel);
    }
    if (typeof window !== "undefined") {
      window.removeEventListener("keydown", onKeyDown, true);
    }
  }

  return {
    open,
    isActive,
    update,
    close,
    dispose,
  };
}
