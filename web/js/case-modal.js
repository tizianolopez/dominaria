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
const STATUSES = ["Completado", "100%", "Jugando", "Pendiente", "Abandonado"];

let activeOverlay = null;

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

    const statusBtns = STATUSES.map(
      (s) =>
        `<button type="button" class="bk-st-btn ${s === draftState.status ? "is-active" : ""}" data-bk-status="${esc(s)}">${esc(s)}</button>`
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
                <img src="${esc(s.cover_url || "")}" alt="${esc(s.name)}" loading="lazy" />
                <span>${esc(s.name)}</span>
              </button>`
              )
              .join("")}
          </div>
        </div>`
      : "";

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
            ${fullGame.cover_url ? `<img class="folio-thumb" src="${esc(fullGame.cover_url)}" alt="${esc(fullGame.name)}" />` : ""}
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

      <!-- PAGE 2 · CLASSIC LINED "NOTES" PAGE (DIARIO 50/50) -->
      <section class="folio-page folio-page--right">
        <div class="folio-notes-head">
          <span class="bk-rule-head" style="margin:0">NOTAS DEL COLECCIONISTA · SISTEMA 50 / 50</span>
          <button type="button" class="folio-return-x" data-return-folio title="Devolver manual a la caja">↩ Devolver a la caja</button>
        </div>

        <form class="folio-body folio-form" data-bk-form>
          <div class="bk-notes__top">
            <span class="bk-tier-stamp" data-bk-tier>${esc(draft.tier || "—")}</span>
            <div class="bk-notes__score">
              <span class="bk-rule-head" style="margin:0">NOTA FINAL PONDERADA</span>
              <strong data-bk-final>${draft.final_score != null ? `${draft.final_score.toFixed(1)} / 100` : "Sin puntuar"}</strong>
            </div>
            <label class="bk-ink-check">
              <input type="checkbox" data-bk-enable ${draftState.scored ? "checked" : ""} />
              <span>Puntuar</span>
            </label>
          </div>

          <div class="bk-block">
            <div class="bk-rule-head">ESTADO EN TU COLECCIÓN</div>
            <div class="bk-st-row">${statusBtns}</div>
          </div>

          <div class="bk-sliders" data-bk-sliders style="opacity:${draftState.scored ? 1 : 0.35};pointer-events:${draftState.scored ? "auto" : "none"}">
            <div class="bk-ink-slider">
              <div class="bk-ink-slider__top">
                <span>Valor Objetivo (50%)</span>
                <input type="number" min="0" max="100" step="1" data-bk-obj-n value="${draftState.objective_score}" />
              </div>
              <input type="range" min="0" max="100" step="1" class="bk-range bk-range--obj" data-bk-obj-r value="${draftState.objective_score}" />
            </div>
            <div class="bk-ink-slider">
              <div class="bk-ink-slider__top">
                <span>Valoración Subjetiva (50%)</span>
                <input type="number" min="0" max="100" step="1" data-bk-sub-n value="${draftState.subjective_score}" />
              </div>
              <input type="range" min="0" max="100" step="1" class="bk-range bk-range--sub" data-bk-sub-r value="${draftState.subjective_score}" />
            </div>
          </div>

          <div class="bk-lines-grid">
            <label class="bk-line-field">
              <span>HORAS JUGADAS</span>
              <input type="number" min="0" max="9999" step="0.5" data-bk-hours value="${esc(draftState.hours_played)}" placeholder="ej. 42" />
            </label>
            <label class="bk-line-field">
              <span>FECHA COMPLETADO</span>
              <input type="date" data-bk-date value="${esc(draftState.finished_at)}" />
            </label>
          </div>

          <label class="bk-line-field">
            <span>FRASE CLAVE</span>
            <input type="text" maxlength="200" data-bk-tagline value="${esc(draftState.tagline)}" placeholder="Tu titular en una sola frase..." />
          </label>

          <label class="bk-line-field" style="flex:1">
            <span>RESEÑA Y RECUERDOS</span>
            <textarea rows="4" maxlength="4000" data-bk-review placeholder="Apuntes personales, momentos favoritos o valoración...">${esc(draftState.review)}</textarea>
          </label>

          <div class="bk-actions">
            ${
              isLoggedIn
                ? `<button type="submit" class="bk-stamp-btn" data-bk-save>Sellar y devolver a la caja</button>
                   ${fullGame.my_entry ? `<button type="button" class="bk-link-del" data-bk-del>Borrar del diario</button>` : ""}`
                : `<a href="members.html" class="bk-stamp-btn">Elige tarjeta de socio para guardar →</a>`
            }
            <span class="bk-msg" data-bk-msg></span>
          </div>
          <div class="folio-pgno">PÁG. 02 · DOMINARIA ARCHIVE</div>
        </form>
      </section>`;

    const tierEl = folioHost.querySelector("[data-bk-tier]");
    const finEl = folioHost.querySelector("[data-bk-final]");
    const enEl = folioHost.querySelector("[data-bk-enable]");
    const slWrap = folioHost.querySelector("[data-bk-sliders]");
    const objN = folioHost.querySelector("[data-bk-obj-n]");
    const objR = folioHost.querySelector("[data-bk-obj-r]");
    const subN = folioHost.querySelector("[data-bk-sub-n]");
    const subR = folioHost.querySelector("[data-bk-sub-r]");
    const hrsIn = folioHost.querySelector("[data-bk-hours]");
    const dtIn = folioHost.querySelector("[data-bk-date]");
    const tagIn = folioHost.querySelector("[data-bk-tagline]");
    const revIn = folioHost.querySelector("[data-bk-review]");
    const msgEl = folioHost.querySelector("[data-bk-msg]");

    function syncLive() {
      draftState.scored = enEl.checked;
      draftState.objective_score = Number(objN.value);
      draftState.subjective_score = Number(subN.value);
      draftState.hours_played = hrsIn.value;
      draftState.finished_at = dtIn.value;
      draftState.tagline = tagIn.value;
      draftState.review = revIn.value;
      slWrap.style.opacity = draftState.scored ? "1" : "0.35";
      slWrap.style.pointerEvents = draftState.scored ? "auto" : "none";
      const d = buildDraftEntry();
      tierEl.textContent = d.tier || "—";
      finEl.textContent = d.final_score != null ? `${d.final_score.toFixed(1)} / 100` : "Sin puntuar";
      studio.updateLiveBooklet(d);
    }

    objR.addEventListener("input", () => { objN.value = objR.value; syncLive(); });
    subR.addEventListener("input", () => { subN.value = subR.value; syncLive(); });
    objN.addEventListener("input", () => { objR.value = objN.value; syncLive(); });
    subN.addEventListener("input", () => { subR.value = subN.value; syncLive(); });
    enEl.addEventListener("change", syncLive);
    [hrsIn, dtIn, tagIn, revIn].forEach((el) => el.addEventListener("change", syncLive));

    folioHost.querySelectorAll("[data-bk-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        folioHost.querySelectorAll("[data-bk-status]").forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        draftState.status = btn.dataset.bkStatus;
        if (draftState.status === "Pendiente") enEl.checked = false;
        else if (draftState.status === "Completado" || draftState.status === "100%") enEl.checked = true;
        syncLive();
      });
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
      const saveBtn = folioHost.querySelector("[data-bk-save]");
      saveBtn.disabled = true;
      msgEl.textContent = "Sellando...";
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
        msgEl.textContent = `✓ Sellado (${saved.tier ? `Tier ${saved.tier} · ${saved.final_score.toFixed(1)}` : saved.status})`;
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
