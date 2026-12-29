/*
 * DOMINARIA · 100% WebGL Physical 3D Case-in-Hand + Removable Printed 2-Page Instruction Booklet
 *
 * ZERO HTML divs pasted over the 3D case!
 *   1. Clicking any shelf box flies THAT exact physical 3D case smoothly into the foreground.
 *   2. Opening the case shows a 100% WebGL PBR interior: real 3D plastic clips gripping a crisp
 *      matte printed manual + real spinning disc / Switch card / N64 hollow cardboard tray.
 *   3. Hovering the 3D manual inside the open case gently slides it out a few millimetres;
 *      clicking the 3D manual physically pulls it out of the clips and opens a clean 2-Page
 *      Editorial Printed Manual Spread (Left: Game dossier, synopsis & similar games; Right:
 *      classic lined "NOTAS DEL JUGADOR · 50/50" score & diary sheet).
 *   4. Saving repaints the 3D WebGL manual texture live and slides the booklet right back under
 *      the 3D plastic clips!
 */
import { mountCaseStudio } from "./case3d.js";

const F = window.DominariaFormats;
const Tex = window.DominariaTextures;
const LIFECYCLE_STEPS = [
  { id: "Pendiente", label: "Pendiente" },
  { id: "Jugando", label: "Jugando" },
  { id: "Completado", label: "Terminado" },
  { id: "Abandonado", label: "Pausado" },
];

let activeOverlay = null;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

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

function closeModal(immediate = false) {
  if (!activeOverlay) return Promise.resolve();
  const cur = activeOverlay;
  if (immediate) {
    activeOverlay = null;
    cur.destroyImmediate();
    return Promise.resolve();
  }
  return cur.closeSmooth();
}

async function openModal(gameInput, options = {}) {
  await closeModal(true);
  const Store = window.DominariaStore;
  const gameId = gameInput.game_id ?? gameInput.id;

  if (options.onHideSlot) options.onHideSlot(true);

  let fullGame = Object.assign({}, gameInput);
  let similar = [];

  const availablePlatsInitial = (fullGame.platforms && fullGame.platforms.length)
    ? fullGame.platforms
    : [F.getFormat(fullGame.case_format || "pc_dvd").code];

  let selectedPlat =
    options.platform ||
    (fullGame.my_entry && fullGame.my_entry.platform) ||
    (availablePlatsInitial.includes(F.getFormat(fullGame.case_format || "").code)
      ? F.getFormat(fullGame.case_format).code
      : availablePlatsInitial[0]);

  let selectedFmt = F.getFormat(selectedPlat);
  const isLoggedIn = Boolean(Store && Store.getToken());

  const overlay = document.createElement("div");
  overlay.className = "dom-case-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");

  const trailerUrlFor = (g) =>
    g.youtube_video_id
      ? `https://www.youtube.com/watch?v=${encodeURIComponent(g.youtube_video_id)}`
      : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${g.name} game trailer`)}`;

  overlay.innerHTML = `
    <div class="dom-case-backdrop" data-close></div>

    <div class="dom-case-topbar">
      <div class="dom-case-topbar__left">
        <span class="dom-case-spec" data-fmt-meta>${esc(selectedFmt.label)} · ${selectedFmt.wMm}×${selectedFmt.hMm}×${selectedFmt.dMm} mm</span>
        <div class="dom-case-float-plats" data-plat-wrap></div>
      </div>
      <button type="button" class="dom-case-close" data-close aria-label="Cerrar">✕</button>
    </div>

    <!-- 100% Pure WebGL 3D Case Stage (ZERO HTML overlaid on the 3D case!) -->
    <div class="dom-case-stage">
      <canvas class="dom-case-canvas"></canvas>
      <div class="dom-case-hint" data-case-hint>Arrastra 360° · Clic en la caja para abrir</div>
    </div>

    <!-- Removable 2-Page Printed Editorial Manual Spread (ONLY shown when user physically pulls the manual out!) -->
    <div class="dom-folio-layer" data-folio-layer hidden>
      <div class="dom-folio-scrim" data-return-folio></div>
      <div class="dom-folio" data-folio></div>
    </div>

    <div class="dom-case-botbar">
      <button type="button" class="dom-btn dom-btn--gold" data-open-case>Abrir caja</button>
      <button type="button" class="dom-btn" data-pull-manual hidden>Sacar manual y puntuar</button>
      <button type="button" class="dom-btn" data-flip>Girar 180°</button>
      <button type="button" class="dom-btn" data-angle="spine">Lomo</button>
      <a class="dom-btn" data-trailer-link href="${trailerUrlFor(fullGame)}" target="_blank" rel="noopener">Tráiler ↗</a>
    </div>`;

  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add("is-mounted"));

  const canvas = overlay.querySelector(".dom-case-canvas");
  const openBtn = overlay.querySelector("[data-open-case]");
  const pullBtn = overlay.querySelector("[data-pull-manual]");
  const hintEl = overlay.querySelector("[data-case-hint]");
  const fmtMeta = overlay.querySelector("[data-fmt-meta]");
  const platWrap = overlay.querySelector("[data-plat-wrap]");
  const trailerLink = overlay.querySelector("[data-trailer-link]");
  const folioLayer = overlay.querySelector("[data-folio-layer]");
  const folioHost = overlay.querySelector("[data-folio]");

  let folioOpen = false;
  let closing = false;

  let draftState = {
    status: (fullGame.my_entry && fullGame.my_entry.status) || fullGame.status || "Completado",
    platform: selectedPlat,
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
      (fullGame.my_entry && fullGame.my_entry.hours_played != null)
        ? String(fullGame.my_entry.hours_played)
        : fullGame.hours_played != null
          ? String(fullGame.hours_played)
          : "",
    finished_at: (fullGame.my_entry && fullGame.my_entry.finished_at) || fullGame.finished_at || "",
    tagline: (fullGame.my_entry && fullGame.my_entry.tagline) || fullGame.tagline || "",
    review: (fullGame.my_entry && fullGame.my_entry.review) || fullGame.review || "",
  };

  function buildDraftEntry() {
    const obj = draftState.scored ? Number(draftState.objective_score) : null;
    const sub = draftState.scored ? Number(draftState.subjective_score) : null;
    const fin = draftState.scored ? F.computeFinalScore(obj, sub) : null;
    return {
      status: draftState.status,
      platform: selectedPlat,
      objective_score: obj,
      subjective_score: sub,
      final_score: fin,
      tier: F.scoreToTier(fin),
      tagline: draftState.tagline.trim() || null,
      review: draftState.review.trim() || null,
      hours_played: draftState.hours_played !== "" ? Number(draftState.hours_played) : null,
      finished_at: draftState.finished_at || null,
    };
  }

  function renderPlatButtons() {
    const plats = (fullGame.platforms && fullGame.platforms.length) ? fullGame.platforms : [selectedPlat];
    if (plats.length <= 1) {
      platWrap.innerHTML = "";
      return;
    }
    platWrap.innerHTML = plats
      .slice(0, 7)
      .map(
        (p) =>
          `<button type="button" class="dom-chip ${p === selectedPlat ? "is-active" : ""}" data-plat-switch="${esc(p)}">${esc(p)}</button>`
      )
      .join("");
    platWrap.querySelectorAll("[data-plat-switch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedPlat = btn.dataset.platSwitch;
        selectedFmt = F.getFormat(selectedPlat);
        fmtMeta.textContent = `${selectedFmt.label} · ${selectedFmt.wMm}×${selectedFmt.hMm}×${selectedFmt.dMm} mm`;
        renderPlatButtons();
        if (folioOpen) renderFolioSpread();
        studio.setGame(fullGame, selectedPlat, buildDraftEntry());
      });
    });
  }

  /** Build the tactile 2-Page Printed Instruction Booklet when physically pulled out of the 3D clips! */
  function renderFolioSpread() {
    const fmt = selectedFmt;
    const fonts = Tex.getConsoleFonts(fmt);
    const isLightHead = ["ps5", "wii", "nds", "n3ds", "xbox_360", "gb"].includes(fmt.id);
    const isCardboard = fmt.material === "cardboard";
    const logoUrl = Tex.getLogoPath(fmt.id, isLightHead);
    const serial = Tex.getSerialCode(fmt, fullGame.game_id);
    const draft = buildDraftEntry();

    folioHost.style.setProperty("--bk-display", fonts.display);
    folioHost.style.setProperty("--bk-body", fonts.body);
    folioHost.style.setProperty("--bk-mono", fonts.mono);
    folioHost.style.setProperty("--bk-head-bg", fmt.headerBg);
    folioHost.style.setProperty("--bk-head-fg", isLightHead ? "#141822" : "#FFFFFF");
    folioHost.style.setProperty("--bk-accent", fmt.headerAccent || "#004BC2");
    folioHost.style.setProperty("--bk-paper", isCardboard ? "#F3ECDA" : "#F1ECE2");

    const badgesHtml = (fullGame.badges || [])
      .map((b) => `<span class="bk-stamp bk-stamp--award">${esc(b)}</span>`)
      .join("");

    const isFinishedStatus = draftState.status === "Completado" || draftState.status === "100%";
    const is100Status = draftState.status === "100%";
    const activeLifecycle = isFinishedStatus ? "Completado" : draftState.status;

    const statusSegHtml = LIFECYCLE_STEPS.map(
      (st) =>
        `<button type="button" class="m50-seg__btn ${st.id === activeLifecycle ? "is-active" : ""}" data-m50-status="${esc(st.id)}">${esc(st.label)}</button>`
    ).join("");

    const simsHtml = similar.length
      ? `<div class="bk-block" style="margin-top:auto">
          <div class="bk-rule-head">TAMBIÉN EN LA GALERÍA</div>
          <div class="bk-sim-row">
            ${similar
              .slice(0, 3)
              .map(
                (s) => `
              <button type="button" class="bk-sim-card" data-open-sim="${s.game_id}">
                <img src="${esc(Tex.proxiedUrl ? Tex.proxiedUrl(s.cover_url) || s.cover_url || "" : s.cover_url || "")}" alt="${esc(s.name)}" loading="lazy" />
                <span>${esc(s.name)}</span>
              </button>`
              )
              .join("")}
          </div>
        </div>`
      : "";

    const thumbSrc = fullGame.cover_url
      ? (Tex.proxiedUrl ? Tex.proxiedUrl(fullGame.cover_url) || fullGame.cover_url : fullGame.cover_url)
      : "";
    const objVal = clamp(Math.round(Number(draftState.objective_score) || 0), 0, 100);
    const subVal = clamp(Math.round(Number(draftState.subjective_score) || 0), 0, 100);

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
            ${thumbSrc ? `<img class="folio-thumb" src="${esc(thumbSrc)}" alt="${esc(fullGame.name)}" />` : ""}
            <div>
              <h2 class="bk-title">${esc(fullGame.name)}</h2>
              <p class="bk-facts">${esc(fullGame.release_year || "—")} · ${esc((fullGame.developers || []).slice(0, 2).join(", ") || fmt.brand)}</p>
              <div class="bk-stamps">
                ${(fullGame.genres || []).slice(0, 3).map((g) => `<span class="bk-stamp">${esc(g)}</span>`).join("")}
                ${fullGame.critic_score != null ? `<span class="bk-stamp">CRÍTICA ${Math.round(fullGame.critic_score)}/100</span>` : ""}
                ${badgesHtml}
              </div>
            </div>
          </div>

          ${gameInput.because_text ? `<div class="bk-postit">${esc(gameInput.because_text)}</div>` : ""}

          <div class="bk-block">
            <div class="bk-rule-head">SINOPSIS OFICIAL</div>
            <p class="bk-synopsis">${esc(fullGame.summary || "Edición física oficial archivada en DOMINARIA.")}</p>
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
            <button type="button" class="m50-clear-btn" data-m50-clear ${draftState.scored ? "" : "hidden"}>× Quitar nota</button>
          </div>

          <div class="m50-matrix-block">
            <div class="m50-axis-top">
              <span>↑ Subjetivo · Emoción</span>
              <strong>Matriz 50·50</strong>
            </div>

            <div class="m50-pad ${draftState.scored ? "" : "is-unrated"}" data-m50-pad tabindex="0" role="application" aria-label="Matriz 50·50: eje horizontal Objetivo, eje vertical Subjetivo">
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
                <input type="number" min="0" max="100" step="1" class="m50-num" data-m50-obj value="${draftState.scored ? objVal : ""}" placeholder="—" aria-label="Valor Objetivo" />
                <button type="button" class="m50-step" data-step-obj="1" aria-label="Subir objetivo">+</button>
              </div>
            </div>
            <div class="m50-axis-chip">
              <span class="m50-axis-chip__lbl" data-scrub-axis="sub" title="Arrastra horizontalmente para ajustar">
                <span class="m50-dot m50-dot--sub"></span>Subjetivo <small>50%</small>
              </span>
              <div class="m50-stepper">
                <button type="button" class="m50-step" data-step-sub="-1" aria-label="Bajar subjetivo">−</button>
                <input type="number" min="0" max="100" step="1" class="m50-num" data-m50-sub value="${draftState.scored ? subVal : ""}" placeholder="—" aria-label="Valoración Subjetiva" />
                <button type="button" class="m50-step" data-step-sub="1" aria-label="Subir subjetivo">+</button>
              </div>
            </div>
          </div>

          <div class="m50-meta-grid">
            <label class="m50-field">
              <span class="m50-field__lbl">Horas</span>
              <span class="m50-input-wrap">
                <input type="number" min="0" max="9999" step="0.5" data-bk-hours value="${esc(draftState.hours_played)}" placeholder="0" />
                <span class="m50-unit">h</span>
              </span>
            </label>
            <label class="m50-field">
              <span class="m50-field__lbl">Fecha</span>
              <input type="date" data-bk-date value="${esc(draftState.finished_at)}" />
            </label>
          </div>

          <label class="m50-field">
            <span class="m50-field__lbl">Veredicto en una frase</span>
            <input type="text" maxlength="200" data-bk-tagline value="${esc(draftState.tagline)}" placeholder="Tu veredicto en una sola frase…" />
          </label>

          <label class="m50-field" style="flex:1">
            <span class="m50-field__lbl">Notas del diario</span>
            <textarea rows="3" maxlength="4000" data-bk-review placeholder="Recuerdos, momentos memorables o apuntes personales…">${esc(draftState.review)}</textarea>
          </label>

          <div class="m50-actions">
            ${
              isLoggedIn
                ? `<button type="submit" class="m50-save-btn" data-bk-save>Guardar y devolver</button>
                   ${fullGame.my_entry ? `<button type="button" class="m50-del-btn" data-bk-del>Quitar del diario</button>` : ""}`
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
      draftState.objective_score = clamp(Math.round(Number(draftState.objective_score) || 0), 0, 100);
      draftState.subjective_score = clamp(Math.round(Number(draftState.subjective_score) || 0), 0, 100);
      draftState.hours_played = hrsIn.value;
      draftState.finished_at = dtIn.value;
      draftState.tagline = tagIn.value;
      draftState.review = revIn.value;

      const d = buildDraftEntry();
      const ov = draftState.objective_score;
      const sv = draftState.subjective_score;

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
      clearBtn.hidden = !draftState.scored;

      padEl.classList.toggle("is-unrated", !draftState.scored);
      fillEl.style.width = `${ov}%`;
      fillEl.style.height = `${sv}%`;
      cxEl.style.left = `${ov}%`;
      cyEl.style.bottom = `${sv}%`;
      puckEl.style.left = `${ov}%`;
      puckEl.style.bottom = `${sv}%`;

      if (syncInputs) {
        objIn.value = draftState.scored ? String(ov) : "";
        subIn.value = draftState.scored ? String(sv) : "";
      }

      studio.updateLiveBooklet(d);
    }

    function applyPadPointer(e) {
      const rect = padEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const xFrac = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      const yFrac = clamp(1 - (e.clientY - rect.top) / rect.height, 0, 1);
      draftState.scored = true;
      draftState.objective_score = Math.round(xFrac * 100);
      draftState.subjective_score = Math.round(yFrac * 100);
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
      if (e.key === "ArrowRight") { e.preventDefault(); draftState.scored = true; draftState.objective_score = clamp(draftState.objective_score + step, 0, 100); syncLive(true); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); draftState.scored = true; draftState.objective_score = clamp(draftState.objective_score - step, 0, 100); syncLive(true); }
      else if (e.key === "ArrowUp") { e.preventDefault(); draftState.scored = true; draftState.subjective_score = clamp(draftState.subjective_score + step, 0, 100); syncLive(true); }
      else if (e.key === "ArrowDown") { e.preventDefault(); draftState.scored = true; draftState.subjective_score = clamp(draftState.subjective_score - step, 0, 100); syncLive(true); }
    });

    clearBtn.addEventListener("click", () => {
      draftState.scored = false;
      syncLive(true);
    });

    const bumpAxis = (axis, delta) => {
      if (!draftState.scored) draftState.scored = true;
      if (axis === "obj") draftState.objective_score = clamp(draftState.objective_score + delta, 0, 100);
      else draftState.subjective_score = clamp(draftState.subjective_score + delta, 0, 100);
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
      draftState.scored = true;
      draftState.objective_score = clamp(Math.round(Number(objIn.value) || 0), 0, 100);
      syncLive(false);
    });
    subIn.addEventListener("input", () => {
      if (subIn.value === "") return;
      draftState.scored = true;
      draftState.subjective_score = clamp(Math.round(Number(subIn.value) || 0), 0, 100);
      syncLive(false);
    });
    [objIn, subIn].forEach((el) => el.addEventListener("blur", () => syncLive(true)));

    folioHost.querySelectorAll("[data-scrub-axis]").forEach((lbl) => {
      let scrub = null;
      lbl.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        e.preventDefault();
        const axis = lbl.dataset.scrubAxis;
        const startVal = axis === "obj" ? draftState.objective_score : draftState.subjective_score;
        scrub = { axis, startX: e.clientX, startVal, id: e.pointerId };
        if (lbl.setPointerCapture) {
          try { lbl.setPointerCapture(e.pointerId); } catch {}
        }
      });
      lbl.addEventListener("pointermove", (e) => {
        if (!scrub) return;
        const nextVal = clamp(Math.round(scrub.startVal + (e.clientX - scrub.startX) * 0.5), 0, 100);
        draftState.scored = true;
        if (scrub.axis === "obj") draftState.objective_score = nextVal;
        else draftState.subjective_score = nextVal;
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
          draftState.status = starBtn.classList.contains("is-on") ? "100%" : "Completado";
          starBtn.hidden = false;
        } else {
          draftState.status = nextSt;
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
      draftState.status = nextOn ? "100%" : "Completado";
      syncLive(false);
    });

    folioHost.querySelectorAll("[data-open-sim]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sid = Number(btn.dataset.openSim);
        const found = similar.find((s) => s.game_id === sid);
        if (found) openModal(found, { onSaved: options.onSaved });
      });
    });

    folioHost.querySelectorAll("[data-return-folio]").forEach((btn) => {
      btn.addEventListener("click", () => setFolioOpen(false));
    });

    const form = folioHost.querySelector("[data-bk-form]");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!Store || !Store.getToken()) return;
      draftState.hours_played = hrsIn.value;
      draftState.finished_at = dtIn.value;
      draftState.tagline = tagIn.value;
      draftState.review = revIn.value;
      const saveBtn = folioHost.querySelector("[data-bk-save]");
      saveBtn.disabled = true;
      msgEl.textContent = "Guardando…";
      try {
        const d = buildDraftEntry();
        const saved = await Store.saveDiaryGame(fullGame.game_id, {
          status: d.status,
          platform: d.platform,
          objective_score: d.objective_score,
          subjective_score: d.subjective_score,
          tagline: d.tagline,
          review: d.review,
          hours_played: d.hours_played,
          finished_at: d.finished_at,
        });
        fullGame.my_entry = saved;
        studio.updateLiveBooklet(d);
        msgEl.textContent = `✓ Guardado (${saved.tier ? `Tier ${saved.tier} · ${saved.final_score.toFixed(1)}` : saved.status})`;
        msgEl.className = "bk-msg is-ok";
        if (options.onSaved) options.onSaved(saved);
        setTimeout(() => setFolioOpen(false), 420);
      } catch (err) {
        msgEl.textContent = err.message || "Error";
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
          await Store.deleteDiaryGame(fullGame.game_id);
          if (options.onSaved) options.onSaved(null);
          closeModal(false);
        } catch (err) {
          msgEl.textContent = err.message;
          msgEl.className = "bk-msg is-err";
          delBtn.disabled = false;
        }
      });
    }
  }

  function setFolioOpen(open) {
    folioOpen = Boolean(open);
    studio.setBookletPulled(folioOpen);
    if (folioOpen) {
      renderFolioSpread();
      folioLayer.hidden = false;
      requestAnimationFrame(() => folioLayer.classList.add("is-open"));
    } else {
      folioLayer.classList.remove("is-open");
      setTimeout(() => { if (!folioOpen) folioLayer.hidden = true; }, 240);
    }
  }

  const studio = mountCaseStudio(canvas, {
    game: fullGame,
    format: selectedPlat,
    entry: buildDraftEntry(),
    fromRect: options.fromRect || null,
    onOpenChange(isOpen, fmt) {
      openBtn.textContent = isOpen
        ? (fmt.opening === "slide_tray" ? "Guardar bandeja" : "Cerrar caja")
        : (fmt.opening === "slide_tray" ? "Abrir solapa y sacar cartucho" : "Abrir caja");
      pullBtn.hidden = !isOpen;
      hintEl.textContent = isOpen
        ? "Clic en el manual 3D para sacarlo y puntuar · Clic en el disco/cartucho para tráiler"
        : "Arrastra 360° · Clic en la caja para abrir";
    },
    onBookletHover(over) {
      if (studio.isOpen() && !folioOpen) {
        hintEl.textContent = over
          ? "▸ Pulsa para sacar el manual de los clips y abrir el diario 50/50"
          : "Clic en el manual 3D para sacarlo y puntuar · Clic en el disco/cartucho para tráiler";
      }
    },
    onBookletClick() {
      setFolioOpen(true);
    },
    onMediaClick() {
      window.open(trailerUrlFor(fullGame), "_blank", "noopener");
    },
  });

  renderPlatButtons();

  // Fetch full details asynchronously so 3D flight out of shelf starts immediately (0ms delay!)
  if (Store && gameId) {
    Promise.all([
      Store.getGame(gameId).catch(() => null),
      Store.getSimilar(gameId, 6).catch(() => ({ similar: [] })),
    ]).then(([detail, sims]) => {
      if (closing || !activeOverlay || activeOverlay.overlay !== overlay) return;
      if (detail) {
        fullGame = Object.assign({}, fullGame, detail);
        trailerLink.href = trailerUrlFor(fullGame);
        if (detail.my_entry) {
          const me = detail.my_entry;
          draftState.status = me.status || draftState.status;
          draftState.scored = me.objective_score != null && me.subjective_score != null;
          if (draftState.scored) {
            draftState.objective_score = Math.round(me.objective_score);
            draftState.subjective_score = Math.round(me.subjective_score);
          }
          draftState.hours_played = me.hours_played != null ? String(me.hours_played) : "";
          draftState.finished_at = me.finished_at || "";
          draftState.tagline = me.tagline || "";
          draftState.review = me.review || "";
        }
      }
      similar = (sims && sims.similar) || [];
      renderPlatButtons();
      studio.updateLiveBooklet(buildDraftEntry());
      if (folioOpen) renderFolioSpread();
    });
  }

  openBtn.addEventListener("click", () => {
    if (folioOpen) setFolioOpen(false);
    studio.toggleOpen();
  });
  pullBtn.addEventListener("click", () => setFolioOpen(true));
  overlay.querySelector("[data-flip]").addEventListener("click", () => {
    if (folioOpen) setFolioOpen(false);
    studio.flip180();
  });
  overlay.querySelectorAll("[data-angle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (folioOpen) setFolioOpen(false);
      studio.viewAngle(btn.dataset.angle);
    });
  });
  overlay.querySelector("[data-return-folio]").addEventListener("click", () => setFolioOpen(false));

  const onKey = (e) => {
    if (e.key === "Escape") {
      if (folioOpen) setFolioOpen(false);
      else closeModal(false);
    }
  };
  window.addEventListener("keydown", onKey);
  overlay.querySelectorAll("[data-close]").forEach((el) => el.addEventListener("click", () => closeModal(false)));

  function cleanup() {
    studio.dispose();
    window.removeEventListener("keydown", onKey);
    overlay.remove();
    if (options.onHideSlot) options.onHideSlot(false);
  }

  const handle = {
    overlay,
    destroyImmediate() {
      closing = true;
      cleanup();
    },
    async closeSmooth() {
      if (closing) return;
      closing = true;
      if (folioOpen) setFolioOpen(false);
      overlay.classList.remove("is-mounted");
      const retRect = options.getReturnRect ? options.getReturnRect() : options.fromRect;
      await studio.flyBack(retRect);
      if (activeOverlay === handle) activeOverlay = null;
      cleanup();
    },
  };
  activeOverlay = handle;
}

window.DominariaCaseModal = {
  open: openModal,
  close: closeModal,
};

export { openModal, closeModal };
