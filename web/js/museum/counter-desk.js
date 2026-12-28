/*
 * DOMINARIA · Discoloco-Style Top-Down Walnut Counter Desk (web/js/museum/counter-desk.js)
 *
 * Renders tactile physical printed DOMINARIA club membership cards fanned directly on the
 * 3D dark-walnut desktop (camera looking straight down like Discoloco's POSES.counter),
 * alongside vintage cream paper slips for "Hacerse socio" (with live card preview + tactile
 * print reveal) and "Iniciar sesión", plus a signed-in member card & "Personalizar tarjeta"
 * editor. Zero heavy black floating drawers!
 *
 * Exact exported contract:
 *   export function createCounterDesk({
 *     container, Store, Music, onSignedIn, onBrowse, onSignedOut, onCardUpdated
 *   })
 *   -> { show({ profile, demoUsers, edit }), hide(), refresh(profile), isVisible(), destroy() }
 */

const USERNAME_RE = /^[A-Za-z0-9_.-]{3,32}$/;

const CARD_STYLES = [
  { id: "obsidian", label: "Obsidiana", stripe: "#181a22", accent: "#c9983c" },
  { id: "walnut", label: "Nogal", stripe: "#4a2d1a", accent: "#c9994a" },
  { id: "cobalt", label: "Cobalto", stripe: "#0d3a8a", accent: "#4d82e0" },
  { id: "crimson", label: "Carmesí", stripe: "#8c1a22", accent: "#d49a3a" },
  { id: "emerald", label: "Esmeralda", stripe: "#145438", accent: "#52b278" },
  { id: "famicom", label: "Famicom", stripe: "#8c1a22", accent: "#e4b24c" },
  { id: "crt_emerald", label: "CRT", stripe: "#15573b", accent: "#6cd49e" },
  { id: "cyber_amber", label: "Ámbar", stripe: "#9e5210", accent: "#e39d3b" },
];

const PICKER_AVATARS = [
  { id: "controller", label: "Mando" },
  { id: "sword", label: "Espada" },
  { id: "shield", label: "Escudo" },
  { id: "star", label: "Estrella" },
  { id: "cartridge", label: "Cartucho" },
  { id: "disc", label: "Disco" },
  { id: "crown", label: "Corona" },
  { id: "ghost", label: "Arcade" },
];

/** Engraved woodcut-style inline SVG emblems for all DOMINARIA avatar codes (including demo seed codes). */
const AVATAR_SVGS = {
  controller:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M6 9h12a4 4 0 0 1 3.9 4.8l-.8 3.6a2.3 2.3 0 0 1-4 .9L15 16H9l-2.1 2.3a2.3 2.3 0 0 1-4-.9l-.8-3.6A4 4 0 0 1 6 9Z"/>' +
    '<path d="M7.5 11.5v3M6 13h3"/><circle cx="15.5" cy="12" r=".8" fill="currentColor"/><circle cx="17.5" cy="13.8" r=".8" fill="currentColor"/>' +
    "</svg>",
  sword:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M19.5 4.5 10 14M19.5 4.5 15 4.5l-7 7M19.5 4.5v4.5l-7 7"/><path d="M6.5 11.5 12.5 17.5M5 19l3.5-3.5M4 20l1.5-1.5"/>' +
    "</svg>",
  katana:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M20.5 3.5C15.5 6 11.2 10 8.5 13.5l2 2C14 12.8 18 8.5 20.5 3.5Z"/><path d="M7.2 12.2 11.8 16.8M4.5 19.5l4-4"/>' +
    "</svg>",
  shield:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M12 3 5 6v5.6c0 4.6 3 8.1 7 9.4 4-1.3 7-4.8 7-9.4V6l-7-3Z"/><path d="M12 7v10M8.5 10.5h7"/>' +
    "</svg>",
  star:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="m12 3.2 2.6 5.4 6 .8-4.3 4.2 1 5.9L12 16.7 6.7 19.5l1-5.9-4.3-4.2 6-.8L12 3.2Z"/>' +
    "</svg>",
  cartridge:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M5 4h14v13l-2 3H7l-2-3V4Z"/><rect x="8" y="7" width="8" height="6" rx="1"/><path d="M8.5 17v3M12 17v3M15.5 17v3"/>' +
    "</svg>",
  disc:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.4"/><path d="M12 6.5a5.5 5.5 0 0 1 5 3.2"/>' +
    "</svg>",
  crown:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M3.5 17.5 5 8l4.5 3.5L12 6l2.5 5.5L19 8l1.5 9.5h-17Z"/><path d="M4.5 20h15"/>' +
    "</svg>",
  ghost:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M5 20v-8a7 7 0 0 1 14 0v8l-2.3-2-2.3 2-2.4-2-2.4 2-2.3-2L5 20Z"/><circle cx="9.5" cy="11" r="1" fill="currentColor"/><circle cx="14.5" cy="11" r="1" fill="currentColor"/>' +
    "</svg>",
  visor:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="3" y="8" width="18" height="8" rx="4"/><path d="M7 12h10M12 8v8"/>' +
    "</svg>",
};

const PEN_SVG =
  '<svg viewBox="0 0 220 36" width="196" height="32" aria-hidden="true" focusable="false">' +
  '<defs><linearGradient id="dm-pen-bar" x1="0" y1="0" x2="0" y2="1">' +
  '<stop offset="0" stop-color="#354266"/><stop offset="0.5" stop-color="#1d253d"/><stop offset="1" stop-color="#111629"/>' +
  "</linearGradient></defs>" +
  '<rect x="26" y="9" width="146" height="18" rx="9" fill="url(#dm-pen-bar)"/>' +
  '<rect x="64" y="9" width="6" height="18" fill="#d8b566"/>' +
  '<rect x="148" y="9" width="5" height="18" fill="#d8b566"/>' +
  '<rect x="74" y="12" width="66" height="2.4" rx="1.2" fill="#ffffff" opacity="0.22"/>' +
  '<path d="M172 10 L204 18 L172 26 Z" fill="#d8b566"/>' +
  '<path d="M172 14 L194 18 L172 22 Z" fill="#b48d39"/>' +
  '<circle cx="202" cy="18" r="1.4" fill="#3a2c0e"/>' +
  '<rect x="14" y="13" width="14" height="10" rx="4" fill="#d8b566"/>' +
  "</svg>";

function cleanStyle(style) {
  const s = String(style || "obsidian").trim().toLowerCase();
  return CARD_STYLES.some((c) => c.id === s) ? s : "obsidian";
}

function avatarSvg(code) {
  const k = String(code || "controller").trim().toLowerCase();
  return AVATAR_SVGS[k] || AVATAR_SVGS.controller;
}

function formatSince(since) {
  if (!since) {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  }
  return String(since).slice(0, 7);
}

function deskScale(width, height) {
  const w = Number(width) || 1280;
  const h = Number(height) || 800;
  const k = Math.min((w - 28) / 1120, (h - 86) / 640);
  return Number.isFinite(k) ? Math.max(0.42, Math.min(1.16, k)) : 1;
}

function reducedMotion() {
  return Boolean(
    typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

/**
 * Renders an authentic physical printed DOMINARIA club membership card.
 * variant: "normal" | "mini" | "hero"
 */
function buildPhysicalCard(member, variant = "normal") {
  const data = member || {};
  const style = cleanStyle(data.card_style);
  const name = (data.display_name || data.username || "Nuevo socio").trim();
  const platforms = Array.isArray(data.owned_platforms) ? data.owned_platforms : [];
  const platText = platforms.length ? platforms.slice(0, 4).join(" · ") + (platforms.length > 4 ? " +" : "") : "Por elegir";
  const tagline = (data.tagline || "Coleccionista de DOMINARIA").trim();
  const memberNo = data.member_no ? `Nº ${data.member_no}` : "SOCIO";
  const nGames = Number.isFinite(Number(data.n_games)) ? Number(data.n_games) : null;

  const sizeClass = variant === "mini" ? " dm-card--mini" : variant === "hero" ? " dm-card--hero" : "";
  const card = el("article", `dm-card dm-card--${style}${sizeClass}`);
  card.setAttribute("aria-label", `Tarjeta de socio de ${name}`);

  const stripe = el("div", "dm-card__stripe");
  stripe.setAttribute("aria-hidden", "true");
  stripe.appendChild(el("span", "dm-card__stripe-txt", "SOCIO"));

  const body = el("div", "dm-card__body");

  const top = el("div", "dm-card__top");
  top.append(el("span", "dm-card__brand", "DOMINARIA"), el("span", "dm-card__no", memberNo));

  const main = el("div", "dm-card__main");
  const emblem = el("div", "dm-card__emblem");
  emblem.setAttribute("aria-hidden", "true");
  emblem.innerHTML = avatarSvg(data.avatar);

  const fields = el("dl", "dm-card__fields");
  const addRow = (label, value, extraClass = "") => {
    const row = el("div", "dm-card__row");
    row.append(el("dt", "dm-card__lbl", label), el("dd", `dm-card__val${extraClass ? ` ${extraClass}` : ""}`, value));
    fields.appendChild(row);
  };
  addRow("Nombre", name);
  addRow("Sistemas", platText);
  addRow("Lema", tagline, "dm-card__val--tagline");
  addRow("Desde", formatSince(data.since));

  main.append(emblem, fields);

  const foot = el("div", "dm-card__foot");
  const meta = el("div", "dm-card__meta");
  if (nGames !== null) {
    meta.appendChild(el("span", "dm-card__count", `${nGames} ${nGames === 1 ? "juego" : "juegos"}`));
  } else {
    meta.appendChild(el("span", "dm-card__count", "CLUB 50/50"));
  }
  const barcode = el("div", "dm-card__barcode");
  barcode.setAttribute("aria-hidden", "true");
  foot.append(meta, barcode);

  body.append(top, main, foot);
  card.append(stripe, body);
  return card;
}

/** Tactile card-printer reveal animation adapted from Discoloco's DiscoCard.print. */
async function animateCardPrint(cardEl) {
  if (!cardEl || reducedMotion()) return;
  const vals = Array.from(cardEl.querySelectorAll(".dm-card__val"));
  const texts = vals.map((v) => v.textContent);
  vals.forEach((v) => {
    v.textContent = "";
  });

  cardEl.classList.remove("dm-card--printing");
  void cardEl.offsetWidth;
  cardEl.classList.add("dm-card--printing");
  await wait(860);

  const total = texts.reduce((sum, t) => sum + t.length, 0) || 1;
  const step = Math.max(10, Math.floor(620 / total));
  for (let i = 0; i < vals.length; i += 1) {
    for (let c = 1; c <= texts[i].length; c += 1) {
      vals[i].textContent = texts[i].slice(0, c);
      if (!document.hidden) await wait(step);
    }
  }
  cardEl.classList.remove("dm-card--printing");
}

function normalizeDemoList(raw) {
  if (Array.isArray(raw)) return raw;
  if (raw && Array.isArray(raw.demo_users)) return raw.demo_users;
  return [];
}

/**
 * Creates the Discoloco-style Top-Down Walnut Counter Desk overlay.
 */
export function createCounterDesk({
  container,
  Store,
  Music,
  onSignedIn,
  onBrowse,
  onSignedOut,
  onCardUpdated,
} = {}) {
  const host = container || document.body;

  const root = el("div", "dm-desk-overlay");
  root.hidden = true;
  root.setAttribute("role", "region");
  root.setAttribute("aria-label", "Mostrador de socios de DOMINARIA");

  const stage = el("div", "dm-desk-stage");
  root.appendChild(stage);
  host.appendChild(root);

  let visible = false;
  let busy = false;
  let destroyed = false;
  let currentProfile = null;
  let cachedDemos = [];
  let switchMode = false; // true when logged-in user clicks "Cambiar de socio"
  let editOpen = false; // true when logged-in user opens "Personalizar tarjeta"
  let frontSlip = "join"; // "join" | "login"
  let printRedirectTimer = null;

  function applyScale() {
    root.style.setProperty("--dm-s", String(deskScale(window.innerWidth, window.innerHeight)));
  }

  function onResize() {
    if (visible) applyScale();
  }
  window.addEventListener("resize", onResize);

  function ringBell() {
    try {
      if (Music && typeof Music.playDoorBell === "function") Music.playDoorBell();
    } catch {}
  }

  function playTick() {
    try {
      if (Music && typeof Music.playTick === "function") Music.playTick();
    } catch {}
  }

  async function ensureDemos(passed) {
    const list = normalizeDemoList(passed);
    if (list.length) {
      cachedDemos = list;
      return cachedDemos;
    }
    if (cachedDemos.length) return cachedDemos;
    if (Store && typeof Store.getDemoUsers === "function") {
      try {
        const res = await Store.getDemoUsers();
        cachedDemos = normalizeDemoList(res);
      } catch {
        cachedDemos = [];
      }
    }
    return cachedDemos;
  }

  async function leaveCurrentSession() {
    if (!Store || !Store.getToken || !Store.getToken()) return;
    try {
      await Store.logout();
    } catch {}
  }

  async function fetchFullProfile(fallbackUser) {
    if (Store && typeof Store.getMe === "function") {
      try {
        return await Store.getMe();
      } catch {}
    }
    return fallbackUser || null;
  }

  function clearTimers() {
    if (printRedirectTimer) {
      window.clearTimeout(printRedirectTimer);
      printRedirectTimer = null;
    }
  }

  // =========================================================================
  // RENDER MODE A: GUEST / SWITCH MEMBER (Fanned Demo Cards + Paper Slips)
  // =========================================================================
  function renderGuestDesk() {
    stage.textContent = "";
    const grid = el("div", "dm-desk-grid");

    // --- Left side: Fanned physical demo cards resting on walnut wood ---
    const left = el("div", "dm-desk-left");
    const placard = el("div", "dm-desk-placard");
    placard.append(
      el("h2", "dm-desk-placard__title", "Mostrador de Socios"),
      el("span", "dm-desk-placard__sub", "Elige una tarjeta demo (sin contraseña)")
    );
    if (currentProfile && switchMode) {
      const backBtn = el("button", "dm-back-chip", "← Mi tarjeta");
      backBtn.type = "button";
      backBtn.addEventListener("click", () => {
        switchMode = false;
        playTick();
        render();
      });
      placard.appendChild(backBtn);
    }
    left.appendChild(placard);

    const fan = el("ul", "dm-card-fan");
    fan.setAttribute("aria-label", "Tarjetas de socios demo");
    const fanAngles = [
      { r: -3.2, y: 4 },
      { r: 2.3, y: 0 },
      { r: 2.1, y: 2 },
      { r: -2.7, y: 6 },
    ];
    const fanStatus = el("p", "dm-fan-status");
    fanStatus.setAttribute("role", "status");

    if (!cachedDemos.length) {
      fanStatus.textContent = "Cargando tarjetas demo del mostrador…";
    } else {
      cachedDemos.slice(0, 6).forEach((demo, idx) => {
        const spot = fanAngles[idx % fanAngles.length];
        const li = el("li", "dm-card-fan__item");
        li.style.setProperty("--fan-r", `${spot.r}deg`);
        li.style.setProperty("--fan-y", `${spot.y}px`);

        const card = buildPhysicalCard(demo, "normal");
        card.setAttribute("aria-hidden", "true");

        const btn = el("button", "dm-card-fan__btn");
        btn.type = "button";
        btn.dataset.demoId = demo.demo_id;
        btn.setAttribute(
          "aria-label",
          `Entrar como ${demo.display_name}. ${demo.tagline || ""} (${demo.n_games || 0} juegos)`
        );
        btn.addEventListener("mouseenter", () => {
          if (!busy) {
            fanStatus.className = "dm-fan-status";
            fanStatus.textContent = `${demo.display_name} — ${demo.tagline || "Socio del club"}`;
          }
        });
        btn.addEventListener("mouseleave", () => {
          if (!busy) fanStatus.textContent = "";
        });
        btn.addEventListener("click", async () => {
          if (busy || !Store) return;
          busy = true;
          setDeskBusy(true);
          fanStatus.className = "dm-fan-status";
          fanStatus.textContent = `Abriendo ficha de ${demo.display_name}…`;
          ringBell();
          try {
            await leaveCurrentSession();
            const authRes = await Store.loginDemo(demo.demo_id);
            const fullProfile = await fetchFullProfile(authRes && authRes.user);
            currentProfile = fullProfile;
            switchMode = false;
            busy = false;
            if (typeof onSignedIn === "function") onSignedIn(fullProfile, { isNew: false });
          } catch (err) {
            busy = false;
            setDeskBusy(false);
            fanStatus.className = "dm-fan-status is-err";
            fanStatus.textContent = (err && err.message) || "No se pudo abrir esa tarjeta demo.";
          }
        });

        li.append(card, btn);
        fan.appendChild(li);
      });
    }
    left.append(fan, fanStatus);

    // Subtle brass-rimmed paper tag: "Solo mirando -> Estantería"
    const browseBtn = el("button", "dm-browse-tag");
    browseBtn.type = "button";
    browseBtn.append(
      el("span", "dm-browse-tag__kicker", "Invitado"),
      el("span", "dm-browse-tag__txt", "Solo mirando → Estantería")
    );
    browseBtn.addEventListener("click", () => {
      playTick();
      if (typeof onBrowse === "function") onBrowse();
    });
    left.appendChild(browseBtn);

    // --- Right side: Stacked vintage paper slips ("Hacerse socio" & "Iniciar sesión") ---
    const right = el("div", "dm-desk-right");
    const stack = el("div", "dm-paper-stack");
    stack.dataset.front = frontSlip;

    const tabs = el("div", "dm-paper-tabs");
    const tabJoin = el("button", "dm-paper-tab", "Hacerse socio");
    tabJoin.type = "button";
    tabJoin.setAttribute("aria-pressed", String(frontSlip === "join"));
    const tabLogin = el("button", "dm-paper-tab", "Iniciar sesión");
    tabLogin.type = "button";
    tabLogin.setAttribute("aria-pressed", String(frontSlip === "login"));

    function setFront(which, shouldFocus) {
      frontSlip = which;
      stack.dataset.front = which;
      tabJoin.setAttribute("aria-pressed", String(which === "join"));
      tabLogin.setAttribute("aria-pressed", String(which === "login"));
      playTick();
      if (shouldFocus) {
        const target =
          which === "login"
            ? loginForm.querySelector('input[name="username"]')
            : joinForm.querySelector('input[name="display_name"]');
        if (target) target.focus({ preventScroll: true });
      }
    }

    tabJoin.addEventListener("click", () => setFront("join", true));
    tabLogin.addEventListener("click", () => setFront("login", true));
    tabs.append(tabJoin, tabLogin);

    // -- Slip 1: "Hacerse socio" (Form DOM-01) --
    const joinForm = el("form", "dm-slip dm-slip--join");
    joinForm.noValidate = true;
    joinForm.addEventListener(
      "pointerdown",
      () => {
        if (frontSlip !== "join") setFront("join", false);
      },
      true
    );

    const joinHead = el("div", "dm-slip__head");
    joinHead.append(
      el("span", "dm-slip__shop", "DOMINARIA · CLUB"),
      el("span", "dm-slip__ref", "ALTA DE SOCIO · FORM DOM-01")
    );
    joinForm.appendChild(joinHead);

    const row1 = el("div", "dm-slip__row2");
    const fName = makeField("Nombre en tarjeta", "display_name", "text", {
      placeholder: "Ej. Alex",
      maxLength: 64,
      autocomplete: "nickname",
    });
    const fUser = makeField("Usuario (3–32)", "username", "text", {
      placeholder: "ej. alex_retro",
      maxLength: 32,
      autocomplete: "username",
    });
    row1.append(fName.wrap, fUser.wrap);

    const fPass = makeField("Contraseña (mín. 6 caracteres)", "password", "password", {
      placeholder: "••••••••",
      maxLength: 128,
      autocomplete: "new-password",
    });
    joinForm.append(row1, fPass.wrap);

    // Style swatch picker
    let chosenStyle = "obsidian";
    let chosenAvatar = "controller";

    const styleGroup = el("fieldset", "dm-slip__group");
    styleGroup.appendChild(el("legend", "", "Estilo de tarjeta"));
    const swatchRow = el("div", "dm-swatch-row");
    CARD_STYLES.forEach((st) => {
      const b = el("button", `dm-swatch-btn${st.id === chosenStyle ? " is-active" : ""}`);
      b.type = "button";
      const dot = el("span", "dm-swatch-dot");
      dot.style.background = `linear-gradient(135deg, ${st.stripe} 0 55%, ${st.accent} 55%)`;
      b.append(dot, el("span", "", st.label));
      b.addEventListener("click", () => {
        chosenStyle = st.id;
        swatchRow.querySelectorAll(".dm-swatch-btn").forEach((n) => n.classList.remove("is-active"));
        b.classList.add("is-active");
        playTick();
        refreshJoinPreview();
      });
      swatchRow.appendChild(b);
    });
    styleGroup.appendChild(swatchRow);

    // Avatar emblem picker
    const avGroup = el("fieldset", "dm-slip__group");
    avGroup.appendChild(el("legend", "", "Emblema"));
    const avRow = el("div", "dm-avatar-row");
    PICKER_AVATARS.forEach((av) => {
      const b = el("button", `dm-avatar-btn${av.id === chosenAvatar ? " is-active" : ""}`);
      b.type = "button";
      b.title = av.label;
      b.setAttribute("aria-label", av.label);
      b.innerHTML = avatarSvg(av.id);
      b.addEventListener("click", () => {
        chosenAvatar = av.id;
        avRow.querySelectorAll(".dm-avatar-btn").forEach((n) => n.classList.remove("is-active"));
        b.classList.add("is-active");
        playTick();
        refreshJoinPreview();
      });
      avRow.appendChild(b);
    });
    avGroup.appendChild(avRow);
    joinForm.append(styleGroup, avGroup);

    // Live miniature DOMINARIA card preview + submit button
    const prevRow = el("div", "dm-join-preview-row");
    const previewHost = el("div");
    const submitCol = el("div", "dm-join-preview-col");
    const joinMsg = el("p", "dm-slip__msg");
    joinMsg.setAttribute("role", "alert");
    const joinBtn = el("button", "dm-stamp-btn", "Imprimir mi tarjeta →");
    joinBtn.type = "submit";
    submitCol.append(
      el("span", "dm-slip__ref", "Vista previa en tiempo real"),
      joinBtn,
      joinMsg
    );
    prevRow.append(previewHost, submitCol);
    joinForm.appendChild(prevRow);

    function refreshJoinPreview() {
      previewHost.textContent = "";
      previewHost.appendChild(
        buildPhysicalCard(
          {
            display_name: fName.input.value.trim() || fUser.input.value.trim() || "Tu nombre",
            card_style: chosenStyle,
            avatar: chosenAvatar,
            tagline: "Nuevo socio · 10 sellos",
            since: formatSince(null),
          },
          "mini"
        )
      );
    }
    refreshJoinPreview();
    fName.input.addEventListener("input", refreshJoinPreview);
    fUser.input.addEventListener("input", refreshJoinPreview);

    joinForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (busy || !Store) return;
      const username = fUser.input.value.trim();
      const displayName = fName.input.value.trim();
      const password = fPass.input.value;

      fUser.input.removeAttribute("aria-invalid");
      fPass.input.removeAttribute("aria-invalid");
      joinMsg.className = "dm-slip__msg";
      joinMsg.textContent = "";

      if (!USERNAME_RE.test(username)) {
        fUser.input.setAttribute("aria-invalid", "true");
        joinMsg.textContent = "Usuario: 3–32 caracteres (letras, números, _ . -).";
        fUser.input.focus();
        return;
      }
      if (password.length < 6) {
        fPass.input.setAttribute("aria-invalid", "true");
        joinMsg.textContent = "La contraseña debe tener al menos 6 caracteres.";
        fPass.input.focus();
        return;
      }

      busy = true;
      setDeskBusy(true);
      joinMsg.textContent = "Imprimiendo ficha de socio…";
      try {
        await leaveCurrentSession();
        const authRes = await Store.signup({
          username,
          password,
          display_name: displayName || undefined,
          card_style: chosenStyle,
          avatar: chosenAvatar,
        });
        const fullProfile = await fetchFullProfile(authRes && authRes.user);
        currentProfile = fullProfile;
        switchMode = false;
        busy = false;
        await showCardPrintReveal(right, fullProfile);
      } catch (err) {
        busy = false;
        setDeskBusy(false);
        joinMsg.className = "dm-slip__msg";
        joinMsg.textContent = (err && err.message) || "No se pudo crear la cuenta.";
      }
    });

    // -- Slip 2: "Iniciar sesión" (compact vintage lined index card) --
    const loginForm = el("form", "dm-slip dm-slip--login");
    loginForm.noValidate = true;
    loginForm.addEventListener(
      "pointerdown",
      () => {
        if (frontSlip !== "login") setFront("login", false);
      },
      true
    );

    const loginHead = el("div", "dm-slip__head");
    loginHead.append(
      el("span", "dm-slip__shop", "Iniciar sesión"),
      el("span", "dm-slip__ref", "SOCIO EXISTENTE")
    );
    const lUser = makeField("Usuario", "username", "text", {
      placeholder: "tu_usuario",
      autocomplete: "username",
    });
    const lPass = makeField("Contraseña", "password", "password", {
      placeholder: "••••••••",
      autocomplete: "current-password",
    });
    const loginMsg = el("p", "dm-slip__msg");
    loginMsg.setAttribute("role", "alert");
    const loginBtn = el("button", "dm-stamp-btn dm-stamp-btn--rubber", "ENTRAR");
    loginBtn.type = "submit";
    loginForm.append(loginHead, lUser.wrap, lPass.wrap, loginBtn, loginMsg);

    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (busy || !Store) return;
      const username = lUser.input.value.trim();
      const password = lPass.input.value;
      loginMsg.className = "dm-slip__msg";
      loginMsg.textContent = "";
      if (!username || !password) {
        loginMsg.textContent = "Introduce tu usuario y contraseña.";
        (!username ? lUser.input : lPass.input).focus();
        return;
      }
      busy = true;
      setDeskBusy(true);
      loginMsg.textContent = "Verificando tarjeta…";
      try {
        await leaveCurrentSession();
        const authRes = await Store.login(username, password);
        const fullProfile = await fetchFullProfile(authRes && authRes.user);
        currentProfile = fullProfile;
        switchMode = false;
        busy = false;
        ringBell();
        if (typeof onSignedIn === "function") onSignedIn(fullProfile, { isNew: false });
      } catch (err) {
        busy = false;
        setDeskBusy(false);
        loginMsg.textContent = (err && err.message) || "Usuario o contraseña incorrectos.";
      }
    });

    const pen = el("div", "dm-desk-pen");
    pen.setAttribute("aria-hidden", "true");
    pen.innerHTML = PEN_SVG;

    stack.append(tabs, joinForm, loginForm, pen);
    right.appendChild(stack);
    grid.append(left, right);
    stage.appendChild(grid);
  }

  /** Plays tactile card-print slide & typewriter reveal, then sends the new member to the 10-Stamp Corner. */
  async function showCardPrintReveal(rightHost, profile) {
    clearTimers();
    rightHost.textContent = "";
    const box = el("div", "dm-print-stage");
    const status = el("p", "dm-print-status", "Imprimiendo tu tarjeta de socio…");
    const slot = el("div", "dm-card-slot");
    const printedCard = buildPhysicalCard(profile, "normal");
    slot.appendChild(printedCard);
    const sub = el("p", "dm-print-sub", "Preparamos tu tarjeta de 10 sellos en el rincón de bienvenida.");
    const goBtn = el("button", "dm-stamp-btn", "Ir al Rincón de los 10 Sellos →");
    goBtn.type = "button";
    goBtn.hidden = true;

    box.append(status, slot, sub, goBtn);
    rightHost.appendChild(box);
    ringBell();

    await animateCardPrint(printedCard);
    if (destroyed) return;

    const displayName = (profile && (profile.display_name || profile.username)) || "Socio";
    status.textContent = `¡Bienvenido al club, ${displayName}!`;
    goBtn.hidden = false;

    let fired = false;
    const proceed = () => {
      if (fired || destroyed) return;
      fired = true;
      clearTimers();
      if (typeof onSignedIn === "function") onSignedIn(profile, { isNew: true });
    };

    goBtn.addEventListener("click", proceed);
    printRedirectTimer = window.setTimeout(proceed, reducedMotion() ? 900 : 1450);
  }

  // =========================================================================
  // RENDER MODE B: ALREADY SIGNED IN (Hero Card + Customize Editor / Actions)
  // =========================================================================
  function renderMemberDesk() {
    stage.textContent = "";
    const profile = currentProfile;
    const wrap = el("div", "dm-member-stage");

    // --- Left: Member's own printed physical card + receipt + actions ---
    const left = el("div", "dm-member-left");
    const heroWrap = el("div", "dm-member-hero-wrap");
    heroWrap.appendChild(buildPhysicalCard(profile, "hero"));

    const receipt = el("div", "dm-member-receipt");
    const nGames = profile.n_games || 0;
    const nRated = profile.n_rated || 0;
    const target = profile.onboarding_target || 10;
    const nPlats = (profile.owned_platforms || []).length;
    receipt.append(
      el("span", "", `DIARIO: ${nGames} juegos`),
      el("span", "", `SELLOS: ${Math.min(nRated, target)} / ${target}`),
      el("span", "", `CONSOLAS: ${nPlats}`)
    );

    const actions = el("div", "dm-member-actions");
    const editBtn = el("button", "dm-stamp-btn", editOpen ? "Ver resumen" : "Personalizar tarjeta");
    editBtn.type = "button";
    editBtn.addEventListener("click", () => {
      editOpen = !editOpen;
      playTick();
      render();
    });

    const switchBtn = el("button", "dm-stamp-btn dm-stamp-btn--paper", "Cambiar de socio");
    switchBtn.type = "button";
    switchBtn.addEventListener("click", async () => {
      switchMode = true;
      playTick();
      await ensureDemos();
      render();
    });

    const logoutBtn = el("button", "dm-stamp-btn dm-stamp-btn--danger", "Cerrar sesión");
    logoutBtn.type = "button";
    logoutBtn.addEventListener("click", async () => {
      if (busy || !Store) return;
      busy = true;
      setDeskBusy(true);
      try {
        await Store.logout();
      } catch {}
      currentProfile = null;
      switchMode = false;
      editOpen = false;
      busy = false;
      await ensureDemos();
      render();
      if (typeof onSignedOut === "function") onSignedOut();
    });

    const browseBtn = el("button", "dm-stamp-btn dm-stamp-btn--paper", "Ir a la Estantería →");
    browseBtn.type = "button";
    browseBtn.addEventListener("click", () => {
      playTick();
      if (typeof onBrowse === "function") onBrowse();
    });

    actions.append(editBtn, switchBtn, logoutBtn, browseBtn);
    left.append(heroWrap, receipt, actions);

    // --- Right: Either Card Editor ("Personalizar tarjeta") or Club Dossier Slip ---
    const right = el("div", "dm-member-right");
    const sheet = el("div", "dm-member-sheet");

    if (editOpen) {
      const form = el("form");
      form.noValidate = true;

      const head = el("div", "dm-slip__head");
      head.append(
        el("span", "dm-slip__shop", "Personalizar tarjeta"),
        el("span", "dm-slip__ref", "FORM DOM-02")
      );
      form.appendChild(head);

      const fName = makeField("Nombre en tarjeta", "display_name", "text", {
        value: profile.display_name || "",
        maxLength: 64,
        placeholder: profile.username || "Tu nombre",
      });
      const fTag = makeField("Lema personal", "tagline", "text", {
        value: profile.tagline || "",
        maxLength: 160,
        placeholder: "Tu lema coleccionista…",
      });
      form.append(fName.wrap, fTag.wrap);

      let editStyle = cleanStyle(profile.card_style);
      let editAvatar = profile.avatar || "controller";

      const updateLiveHero = () => {
        heroWrap.textContent = "";
        heroWrap.appendChild(
          buildPhysicalCard(
            {
              ...profile,
              display_name: fName.input.value.trim() || profile.username,
              tagline: fTag.input.value.trim(),
              card_style: editStyle,
              avatar: editAvatar,
            },
            "hero"
          )
        );
      };

      fName.input.addEventListener("input", updateLiveHero);
      fTag.input.addEventListener("input", updateLiveHero);

      const styleGroup = el("fieldset", "dm-slip__group");
      styleGroup.appendChild(el("legend", "", "Estilo de tarjeta"));
      const swatchRow = el("div", "dm-swatch-row");
      CARD_STYLES.forEach((st) => {
        const b = el("button", `dm-swatch-btn${st.id === editStyle ? " is-active" : ""}`);
        b.type = "button";
        const dot = el("span", "dm-swatch-dot");
        dot.style.background = `linear-gradient(135deg, ${st.stripe} 0 55%, ${st.accent} 55%)`;
        b.append(dot, el("span", "", st.label));
        b.addEventListener("click", () => {
          editStyle = st.id;
          swatchRow.querySelectorAll(".dm-swatch-btn").forEach((n) => n.classList.remove("is-active"));
          b.classList.add("is-active");
          playTick();
          updateLiveHero();
        });
        swatchRow.appendChild(b);
      });
      styleGroup.appendChild(swatchRow);

      const avGroup = el("fieldset", "dm-slip__group");
      avGroup.appendChild(el("legend", "", "Emblema"));
      const avRow = el("div", "dm-avatar-row");
      const allPickerAvatars = [...PICKER_AVATARS];
      if (!allPickerAvatars.some((a) => a.id === editAvatar) && AVATAR_SVGS[editAvatar]) {
        allPickerAvatars.unshift({ id: editAvatar, label: editAvatar });
      }
      allPickerAvatars.forEach((av) => {
        const b = el("button", `dm-avatar-btn${av.id === editAvatar ? " is-active" : ""}`);
        b.type = "button";
        b.title = av.label;
        b.setAttribute("aria-label", av.label);
        b.innerHTML = avatarSvg(av.id);
        b.addEventListener("click", () => {
          editAvatar = av.id;
          avRow.querySelectorAll(".dm-avatar-btn").forEach((n) => n.classList.remove("is-active"));
          b.classList.add("is-active");
          playTick();
          updateLiveHero();
        });
        avRow.appendChild(b);
      });
      avGroup.appendChild(avRow);

      const msg = el("p", "dm-slip__msg");
      const btnRow = el("div", "dm-swatch-row");
      btnRow.style.marginTop = "10px";
      const saveBtn = el("button", "dm-stamp-btn", "Guardar tarjeta");
      saveBtn.type = "submit";
      const cancelBtn = el("button", "dm-stamp-btn dm-stamp-btn--paper", "Cancelar");
      cancelBtn.type = "button";
      cancelBtn.addEventListener("click", () => {
        editOpen = false;
        render();
      });
      btnRow.append(saveBtn, cancelBtn);

      form.append(styleGroup, avGroup, btnRow, msg);
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (busy || !Store) return;
        busy = true;
        saveBtn.disabled = true;
        msg.className = "dm-slip__msg";
        msg.textContent = "Guardando cambios…";
        try {
          const updated = await Store.updateCard({
            display_name: fName.input.value.trim(),
            card_style: editStyle,
            avatar: editAvatar,
            tagline: fTag.input.value.trim(),
          });
          currentProfile = updated;
          busy = false;
          saveBtn.disabled = false;
          ringBell();
          msg.className = "dm-slip__msg is-ok";
          msg.textContent = "✓ Tarjeta actualizada en tu ficha de socio.";
          if (typeof onCardUpdated === "function") onCardUpdated(updated);
        } catch (err) {
          busy = false;
          saveBtn.disabled = false;
          msg.className = "dm-slip__msg";
          msg.textContent = (err && err.message) || "No se pudo actualizar la tarjeta.";
        }
      });

      sheet.appendChild(form);
    } else {
      const head = el("div", "dm-slip__head");
      head.append(
        el("span", "dm-slip__shop", "Ficha de Socio"),
        el("span", "dm-slip__ref", profile.member_no ? `Nº ${profile.member_no}` : "ACTIVO")
      );
      sheet.appendChild(head);

      const pName = el(
        "p",
        "",
        `Bienvenido de nuevo, ${profile.display_name || profile.username}. Tu tarjeta abre tus recomendaciones 50/50 y tu salón privado de 26 consolas.`
      );
      pName.style.margin = "4px 0 12px";
      pName.style.fontSize = "13.5px";
      sheet.appendChild(pName);

      sheet.appendChild(el("div", "dm-slip__ref", "CONSOLAS EN TU MUEBLE"));
      const platChips = el("div", "dm-dossier-chips");
      const owned = profile.owned_platforms || [];
      if (owned.length) {
        owned.forEach((p) => platChips.appendChild(el("span", "dm-dossier-chip", p)));
      } else {
        platChips.appendChild(el("span", "dm-dossier-chip", "Sin consolas aún (puedes ponerlas en Mi Salón)"));
      }
      sheet.appendChild(platChips);

      sheet.appendChild(el("div", "dm-slip__ref", "GÉNEROS FAVORITOS"));
      const gChips = el("div", "dm-dossier-chips");
      const genres = profile.favourite_genres || [];
      if (genres.length) {
        genres.forEach((g) => gChips.appendChild(el("span", "dm-dossier-chip", g)));
      } else {
        gChips.appendChild(el("span", "dm-dossier-chip", "Por calibrar en el Rincón de los 10 Sellos"));
      }
      sheet.appendChild(gChips);

      const ctaEdit = el("button", "dm-stamp-btn", "Personalizar tarjeta ✎");
      ctaEdit.type = "button";
      ctaEdit.style.marginTop = "6px";
      ctaEdit.addEventListener("click", () => {
        editOpen = true;
        playTick();
        render();
      });
      sheet.appendChild(ctaEdit);
    }

    const pen = el("div", "dm-desk-pen");
    pen.setAttribute("aria-hidden", "true");
    pen.innerHTML = PEN_SVG;

    right.append(sheet, pen);
    wrap.append(left, right);
    stage.appendChild(wrap);
  }

  function makeField(labelText, name, type, opts = {}) {
    const wrap = el("div", "dm-slip__field");
    const id = `dm-${name}-${Math.random().toString(36).slice(2, 7)}`;
    const label = el("label", "", labelText);
    label.htmlFor = id;
    const input = document.createElement("input");
    input.id = id;
    input.name = name;
    input.type = type;
    if (opts.value != null) input.value = opts.value;
    if (opts.placeholder) input.placeholder = opts.placeholder;
    if (opts.maxLength) input.maxLength = opts.maxLength;
    if (opts.autocomplete) input.autocomplete = opts.autocomplete;
    input.spellcheck = false;
    wrap.append(label, input);
    return { wrap, input };
  }

  function setDeskBusy(on) {
    root.querySelectorAll("button").forEach((b) => {
      b.disabled = on;
    });
  }

  function render() {
    if (destroyed) return;
    clearTimers();
    if (currentProfile && !switchMode) renderMemberDesk();
    else renderGuestDesk();
  }

  // =========================================================================
  // PUBLIC API
  // =========================================================================
  async function show({ profile, demoUsers, edit } = {}) {
    if (destroyed) return;
    if (profile !== undefined) currentProfile = profile;
    if (edit !== undefined) editOpen = Boolean(edit);
    switchMode = false;

    applyScale();
    visible = true;
    root.hidden = false;

    if (!currentProfile) {
      await ensureDemos(demoUsers);
    } else if (demoUsers) {
      normalizeDemoList(demoUsers).length && (cachedDemos = normalizeDemoList(demoUsers));
    }

    if (!visible || destroyed) return;
    render();
    requestAnimationFrame(() => {
      if (visible && !destroyed) root.classList.add("is-on");
    });
  }

  function hide() {
    visible = false;
    clearTimers();
    root.classList.remove("is-on");
    root.hidden = true;
  }

  function refresh(profile) {
    currentProfile = profile || null;
    if (!currentProfile) {
      switchMode = false;
      editOpen = false;
    }
    if (visible && !destroyed) render();
  }

  function isVisible() {
    return visible;
  }

  function destroy() {
    destroyed = true;
    visible = false;
    clearTimers();
    window.removeEventListener("resize", onResize);
    root.remove();
  }

  return { show, hide, refresh, isVisible, destroy };
}
