/*
 * DOMINARIA · Shared Frontend API Client, Session, Theme, Navigation & Real-Scale Shelf Cards
 */
(function (root) {
  "use strict";

  const TOKEN_KEY = "dominaria_token";
  const MODE_KEY = "dominaria_mode";

  const F = root.DominariaFormats;
  const Tex = root.DominariaTextures;

  function getToken() {
    try { return root.localStorage.getItem(TOKEN_KEY) || ""; } catch { return ""; }
  }

  function setToken(token) {
    try {
      if (token) root.localStorage.setItem(TOKEN_KEY, token);
      else root.localStorage.removeItem(TOKEN_KEY);
    } catch {}
  }

  function getMode() {
    try { return root.localStorage.getItem(MODE_KEY) || "dark"; } catch { return "dark"; }
  }

  function applyMode(mode) {
    const clean = mode === "light" ? "light" : "dark";
    document.documentElement.dataset.mode = clean;
    try { root.localStorage.setItem(MODE_KEY, clean); } catch {}
    return clean;
  }

  applyMode(getMode());

  async function api(method, path, body) {
    const headers = { Accept: "application/json" };
    const tok = getToken();
    if (tok) headers.Authorization = `Bearer ${tok}`;
    let payload;
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }
    const res = await fetch(path, { method, headers, body: payload });
    if (res.status === 204) return null;
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!res.ok) {
      const msg = (data && data.detail)
        ? (typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail))
        : `HTTP ${res.status}`;
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function toQuery(params) {
    const sp = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v === undefined || v === null || v === "") return;
      if (Array.isArray(v)) v.forEach((item) => { if (item) sp.append(k, String(item)); });
      else sp.append(k, String(v));
    });
    const qs = sp.toString();
    return qs ? `?${qs}` : "";
  }

  const Store = {
    getToken,
    setToken,
    getMode,
    applyMode,
    toggleMode() { return applyMode(getMode() === "dark" ? "light" : "dark"); },

    getHealth: () => api("GET", "/health"),
    getPlatforms: () => api("GET", "/platforms"),
    getGenres: () => api("GET", "/genres"),
    getMoods: () => api("GET", "/moods"),
    getTiers: () => api("GET", "/tiers"),

    getDemoUsers: () => api("GET", "/auth/demo-users"),
    async loginDemo(demoId) {
      const res = await api("POST", "/auth/demo", { demo_id: demoId });
      setToken(res.token);
      return res;
    },
    async signup(payload) {
      const res = await api("POST", "/auth/signup", payload);
      setToken(res.token);
      return res;
    },
    async login(username, password) {
      const res = await api("POST", "/auth/login", { username, password });
      setToken(res.token);
      return res;
    },
    async logout() {
      try { await api("POST", "/auth/logout"); } catch {}
      setToken("");
    },

    getMe: () => api("GET", "/me"),
    updateCard: (payload) => api("PUT", "/me/card", payload),
    setPlatforms: (platforms) => api("PUT", "/me/platforms", { platforms }),
    setGenres: (genres) => api("PUT", "/me/genres", { genres }),
    getMyGames: (params) => api("GET", `/me/games${toQuery(params)}`),
    saveDiaryGame: (gameId, payload) => api("PUT", `/me/games/${gameId}`, payload),
    deleteDiaryGame: (gameId) => api("DELETE", `/me/games/${gameId}`),
    getMyStats: () => api("GET", "/me/stats"),

    async downloadExport(format = "json") {
      const tok = getToken();
      const res = await fetch(`/me/export?format=${encodeURIComponent(format)}`, {
        headers: tok ? { Authorization: `Bearer ${tok}` } : {},
      });
      if (!res.ok) throw new Error("No se pudo exportar tu diario.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `dominaria_diario.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },

    recommend: (payload) => api("POST", "/recommend", payload || {}),
    listGames: (params) => api("GET", `/games${toQuery(params)}`),
    getGame: (gameId) => api("GET", `/games/${gameId}`),
    getSimilar: (gameId, n = 6, platforms) => api("GET", `/games/${gameId}/similar${toQuery({ n, platform: platforms })}`),
    getOnboardingGames: (params) => api("GET", `/onboarding/games${toQuery(params)}`),

    esc(str) {
      return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    },

    avatarEmoji(code) {
      const map = {
        controller: "🎮",
        sword: "⚔️",
        shield: "🛡️",
        star: "✦",
        cartridge: "📼",
        disc: "💿",
        crown: "👑",
        ghost: "👾",
      };
      return map[code] || "🎮";
    },
  };

  /**
   * Render shared DOMINARIA top boutique navbar into #dom-nav and return current ProfileOut (or null).
   */
  Store.mountNav = async function mountNav(activeId) {
    const host = document.getElementById("dom-nav");
    let profile = null;
    if (getToken()) {
      try {
        profile = await Store.getMe();
      } catch (err) {
        if (err.status === 401) setToken("");
      }
    }
    if (!host) return profile;

    const links = [
      { id: "home", href: "index.html", label: "Inicio" },
      { id: "store3d", href: "store3d.html", label: "Tienda 3D ✦" },
      { id: "shelf", href: "shelf.html", label: "Recomendados" },
      { id: "collection", href: "collection.html", label: "Mi Diario" },
      { id: "catalogue", href: "catalogue.html", label: "Catálogo" },
      { id: "onboarding", href: "onboarding.html", label: "Mis Consolas" },
      { id: "showcase", href: "showcase.html", label: "Cajas 3D" },
    ];

    const memberPill = profile
      ? `<a href="members.html" class="dom-member-pill" title="Cambiar tarjeta o cerrar sesión">
          <span class="dom-member-pill__av">${Store.avatarEmoji(profile.avatar)}</span>
          <span class="dom-member-pill__txt">
            <strong>${Store.esc(profile.display_name || profile.username)}</strong>
            <small>${profile.n_games} juegos · ${profile.owned_platforms.length} consolas</small>
          </span>
        </a>`
      : `<a href="members.html" class="dom-btn dom-btn--gold">Tarjetas de socio</a>`;

    host.innerHTML = `
      <header class="dom-header">
        <div class="dom-header__inner">
          <a href="index.html" class="dom-brand">
            <span class="dom-brand__mark">D</span>
            <span class="dom-brand__word">DOMINARIA</span>
          </a>
          <nav class="dom-nav-links" aria-label="Principal">
            ${links
              .map(
                (l) =>
                  `<a href="${l.href}" class="dom-nav-link ${l.id === activeId ? "is-active" : ""}">${l.label}</a>`
              )
              .join("")}
          </nav>
          <div class="dom-header__right">
            <button type="button" class="dom-icon-btn" id="dom-mode-toggle" title="Cambiar tema claro/oscuro" aria-label="Tema">${getMode() === "dark" ? "☀" : "☾"}</button>
            ${memberPill}
          </div>
        </div>
      </header>`;

    const modeBtn = host.querySelector("#dom-mode-toggle");
    if (modeBtn) {
      modeBtn.addEventListener("click", () => {
        const next = Store.toggleMode();
        modeBtn.textContent = next === "dark" ? "☀" : "☾";
      });
    }
    return profile;
  };

  /**
   * Lazy-observed authentic millimeter-scale physical game box for wooden shelves.
   * Uses the exact same official-SVG front-sleeve renderer as the Three.js 3D engine!
   */
  const _frontCache = new Map();
  let _shelfObserver = null;

  function getShelfObserver() {
    if (_shelfObserver || typeof IntersectionObserver === "undefined") return _shelfObserver;
    _shelfObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          _shelfObserver.unobserve(el);
          if (el._paintFront) el._paintFront();
        });
      },
      { rootMargin: "260px" }
    );
    return _shelfObserver;
  }

  Store.createShelfBox = function createShelfBox(game, opts = {}) {
    const chosenPlat =
      opts.platform ||
      game.platform ||
      (game.my_entry && game.my_entry.platform) ||
      game.case_format ||
      (game.platforms && game.platforms[0]) ||
      "pc_dvd";

    const fmt = F.getFormat(chosenPlat);
    const scale = opts.pxPerMm || 1.04;
    const dims = F.shelfSizePx(fmt, scale);

    const card = document.createElement("article");
    card.className = "dom-box-item";
    card.style.setProperty("--bw", `${dims.width}px`);
    card.style.setProperty("--bh", `${dims.height}px`);
    card.style.setProperty("--bd", `${Math.max(9, Math.min(28, dims.depth))}px`);
    card.style.setProperty("--br", `${Math.max(3, Math.round((fmt.cornerRadiusMm || 2) * 2.2))}px`);
    card.style.setProperty("--shell", fmt.shellColor);
    card.style.setProperty("--edge", fmt.shellEdge);
    card.style.setProperty("--spine", fmt.spineBg);

    const finalScore =
      game.final_score != null
        ? Number(game.final_score)
        : game.my_entry && game.my_entry.final_score != null
          ? Number(game.my_entry.final_score)
          : null;
    const tier = game.tier || (game.my_entry && game.my_entry.tier) || F.scoreToTier(finalScore);
    const status = game.status || (game.my_entry && game.my_entry.status) || null;
    const award = game.badges && game.badges.length ? game.badges[0] : null;

    const metaPills = [];
    if (tier && finalScore != null) {
      metaPills.push(`<span class="dom-pill dom-pill--tier">${Store.esc(tier)} · ${finalScore.toFixed(1)}</span>`);
    } else if (status) {
      metaPills.push(`<span class="dom-pill">${Store.esc(status)}</span>`);
    }
    if (award) {
      metaPills.push(`<span class="dom-pill dom-pill--award">${Store.esc(award)}</span>`);
    }

    card.innerHTML = `
      <button type="button" class="dom-box-btn" aria-label="Inspeccionar ${Store.esc(game.name)} en 3D">
        <span class="dom-box-3d">
          <span class="dom-box-spine"></span>
          <span class="dom-box-front">
            <img class="dom-box-img" alt="${Store.esc(game.name)}" />
            <span class="dom-box-glaze"></span>
          </span>
        </span>
      </button>
      <div class="dom-box-caption">
        <strong class="dom-box-title" title="${Store.esc(game.name)}">${Store.esc(game.name)}</strong>
        <span class="dom-box-sub">${Store.esc(fmt.code)} · ${Store.esc(game.release_year || "—")}</span>
        ${metaPills.length ? `<div class="dom-box-pills">${metaPills.join("")}</div>` : ""}
        ${game.because_text ? `<span class="dom-box-because" title="${Store.esc(game.because_text)}">${Store.esc(game.because_text)}</span>` : ""}
      </div>`;

    const imgEl = card.querySelector(".dom-box-img");
    const cacheKey = `${game.game_id || game.name}__${fmt.id}`;

    const paintFront = async () => {
      if (_frontCache.has(cacheKey)) {
        imgEl.src = _frontCache.get(cacheKey);
        return;
      }
      if (!Tex) {
        if (game.cover_url) imgEl.src = game.cover_url;
        return;
      }
      try {
        const c = await Tex.renderFrontCanvas(game, fmt, { pxPerMm: 2.5 });
        const url = c.toDataURL("image/jpeg", 0.88);
        _frontCache.set(cacheKey, url);
        imgEl.src = url;
      } catch {
        if (game.cover_url) imgEl.src = game.cover_url;
      }
    };

    card._paintFront = paintFront;
    const obs = getShelfObserver();
    if (obs) obs.observe(card);
    else paintFront();

    const boxBtn = card.querySelector(".dom-box-btn");
    const box3d = card.querySelector(".dom-box-3d");
    boxBtn.addEventListener("click", () => {
      if (opts.onClick) {
        opts.onClick(game, fmt, box3d);
        return;
      }
      if (root.DominariaCaseModal) {
        const rect = box3d ? box3d.getBoundingClientRect() : null;
        root.DominariaCaseModal.open(game, {
          platform: fmt.code,
          fromRect: rect,
          getReturnRect: () => (box3d && document.contains(box3d) ? box3d.getBoundingClientRect() : null),
          onHideSlot: (hide) => { if (box3d) box3d.style.visibility = hide ? "hidden" : ""; },
          onSaved: opts.onSaved,
        });
      }
    });

    return card;
  };

  root.DominariaStore = Store;
})(window);
