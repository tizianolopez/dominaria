/*
 * DOMINARIA · Official-Logo Print-Resolution Box-Art, Spine, Back Cover, Disc, Cart & Booklet Composer
 *
 * Supports ALL 26 DOMINARIA physical console formats using REAL official Wikimedia vector SVGs
 * in `web/img/logos/` AND self-hosted per-console typography (`Exo 2` PlayStation/Xbox/PC,
 * `M PLUS Rounded 1c` Nintendo modern, `Barlow Condensed` + `Silkscreen` 80s/90s retro,
 * `DM Serif Display` + `Plus Jakarta Sans` + `JetBrains Mono` editorial UI).
 *
 * ZERO hand-drawn brand logos and ZERO fake PEGI/Tier stickers obstructing cover art.
 */
(function (root) {
  "use strict";

  const F = root.DominariaFormats;
  const _imgCache = new Map();
  let _fontsPromise = null;

  /** Authentic typography stacks mapped per console family. */
  function getConsoleFonts(formatOrId) {
    const id = typeof formatOrId === "string" ? formatOrId : (formatOrId && formatOrId.id) || "ps4";
    if (["ps5", "ps4", "psvr", "ps3", "ps2", "ps1", "psp", "psvita"].includes(id)) {
      return {
        display: '"Exo 2", "Plus Jakarta Sans", sans-serif',
        body: '"Plus Jakarta Sans", sans-serif',
        mono: '"JetBrains Mono", monospace',
        editorial: '"DM Serif Display", Georgia, serif',
        accent: '"Exo 2", sans-serif',
      };
    }
    if (["switch", "wii", "wiiu", "n3ds", "nds", "gamecube"].includes(id)) {
      return {
        display: '"M PLUS Rounded 1c", "Plus Jakarta Sans", sans-serif',
        body: '"M PLUS Rounded 1c", "Plus Jakarta Sans", sans-serif',
        mono: '"JetBrains Mono", monospace',
        editorial: '"M PLUS Rounded 1c", sans-serif',
        accent: '"M PLUS Rounded 1c", sans-serif',
      };
    }
    if (["n64", "snes", "nes", "gba", "gb", "megadrive", "dreamcast"].includes(id)) {
      return {
        display: '"Barlow Condensed", "Plus Jakarta Sans", sans-serif',
        body: '"Plus Jakarta Sans", sans-serif',
        mono: '"JetBrains Mono", monospace',
        editorial: '"Special Elite", "Barlow Condensed", serif',
        accent: '"Silkscreen", "JetBrains Mono", monospace',
      };
    }
    return {
      display: '"Exo 2", "Plus Jakarta Sans", sans-serif',
      body: '"Plus Jakarta Sans", sans-serif',
      mono: '"JetBrains Mono", monospace',
      editorial: '"DM Serif Display", Georgia, serif',
      accent: '"Plus Jakarta Sans", sans-serif',
    };
  }

  /** Official SVG logo path per console (dark-bg & light-bg variants). */
  function getLogoPath(fmtId, onLightBg = false) {
    const map = {
      ps5: onLightBg ? "img/logos/ps5.svg" : "img/logos/ps5_white.svg",
      ps4: onLightBg ? "img/logos/ps4.svg" : "img/logos/ps4_white.svg",
      psvr: onLightBg ? "img/logos/ps4.svg" : "img/logos/ps4_white.svg",
      ps3: onLightBg ? "img/logos/ps3.svg" : "img/logos/ps3_white.svg",
      ps2: onLightBg ? "img/logos/ps2.svg" : "img/logos/ps2_white.svg",
      ps1: "img/logos/ps1.svg",
      switch: "img/logos/switch.svg",
      wii: "img/logos/wii.svg",
      wiiu: "img/logos/wii.svg",
      gamecube: onLightBg ? "img/logos/gamecube.svg" : "img/logos/gamecube_light.svg",
      nds: "img/logos/nds.svg",
      n3ds: "img/logos/n3ds.svg",
      n64: "img/logos/n64.svg",
      snes: "img/logos/snes.svg",
      nes: "img/logos/nes.svg",
      gba: onLightBg ? "img/logos/gba.svg" : "img/logos/gba_white.svg",
      gb: "img/logos/gba.svg",
      xbox_series: onLightBg ? "img/logos/xbox.svg" : "img/logos/xbox_white.svg",
      xbox_one: onLightBg ? "img/logos/xbox.svg" : "img/logos/xbox_white.svg",
      xbox_360: "img/logos/xbox.svg",
      xbox: "img/logos/xbox.svg",
    };
    return map[fmtId] || null;
  }

  /** Authentic catalog serial prefix per console. */
  function getSerialCode(fmt, gameId) {
    const n = String(gameId || 0).padStart(5, "0").slice(-5);
    const prefixes = {
      ps5: `PPSA-${n}`,
      ps4: `CUSA-${n}`,
      psvr: `CUSA-${n}`,
      ps3: `BLES-${n}`,
      ps2: `SLES-${n}`,
      ps1: `SLES-${n}`,
      psp: `ULES-${n}`,
      psvita: `PCSB-${n}`,
      switch: `HAC-P-${n}`,
      wiiu: `WUP-P-${n}`,
      wii: `RVL-P-${n}`,
      gamecube: `DOL-P-${n}`,
      nds: `NTR-P-${n}`,
      n3ds: `CTR-P-${n}`,
      n64: `NUS-P-${n}`,
      snes: `SNSP-${n}`,
      nes: `NES-P-${n}`,
      gba: `AGB-P-${n}`,
      gb: `DMG-P-${n}`,
      xbox_series: `XBSX-${n}`,
      xbox_one: `XONE-${n}`,
      xbox_360: `X360-${n}`,
      xbox: `XBOX-${n}`,
      dreamcast: `MK-${n}`,
      megadrive: `MD-${n}`,
      pc_dvd: `PC-DVD-${n}`,
    };
    return prefixes[fmt.id] || `DOM-${n}`;
  }

  /** Ensure all self-hosted WOFF2 console fonts are loaded before painting Canvas 2D textures. */
  function waitForFonts() {
    if (_fontsPromise) return _fontsPromise;
    if (typeof document === "undefined" || !document.fonts || !document.fonts.load) {
      _fontsPromise = Promise.resolve();
      return _fontsPromise;
    }
    const specs = [
      '600 24px "Outfit"',
      '700 24px "Outfit"',
      '400 20px "Inter"',
      '500 20px "Inter"',
      '600 20px "Inter"',
      '500 24px "Exo 2"',
      '700 24px "Exo 2"',
      '800 24px "Exo 2"',
      '500 24px "M PLUS Rounded 1c"',
      '700 24px "M PLUS Rounded 1c"',
      '800 24px "M PLUS Rounded 1c"',
      '600 24px "Barlow Condensed"',
      '700 24px "Barlow Condensed"',
      '800 24px "Barlow Condensed"',
      '400 20px "Plus Jakarta Sans"',
      '600 20px "Plus Jakarta Sans"',
      '700 20px "Plus Jakarta Sans"',
      '800 20px "Plus Jakarta Sans"',
      '500 18px "JetBrains Mono"',
      '700 18px "JetBrains Mono"',
      '400 24px "DM Serif Display"',
      '400 18px "Special Elite"',
      '400 16px "Silkscreen"',
    ];
    const loader = Promise.allSettled(specs.map((s) => document.fonts.load(s))).then(() => document.fonts.ready);
    const timeout = new Promise((r) => setTimeout(r, 1800));
    _fontsPromise = Promise.race([loader, timeout]).catch(() => {});
    return _fontsPromise;
  }

  function proxiedUrl(url) {
    if (!url) return null;
    if (url.startsWith("https://images.igdb.com/igdb/image/upload/")) {
      return `/api/cover-proxy?url=${encodeURIComponent(url)}`;
    }
    return url;
  }

  function loadHtmlImage(srcUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = srcUrl;
    });
  }

  function isSvgUrl(url) {
    return /\.svg(?:[?#]|$)/i.test(String(url || ""));
  }

  /**
   * Loads and decodes a cover or logo image with full concurrent request deduplication.
   * Raster images decode off the main thread via fetch + createImageBitmap (with automatic
   * HTMLImageElement fallback); vector SVGs use HTMLImageElement directly.
   */
  function loadImage(url) {
    if (!url) return Promise.resolve(null);
    const resolved = proxiedUrl(url);
    if (_imgCache.has(resolved)) return _imgCache.get(resolved);

    const p = (async () => {
      // SVGs decode most reliably via HTMLImageElement across all browsers
      if (isSvgUrl(resolved) || typeof fetch !== "function") {
        return loadHtmlImage(resolved);
      }
      try {
        const res = await fetch(resolved, { credentials: "same-origin" });
        if (!res.ok) return null;
        const blob = await res.blob();
        if (blob && !String(blob.type || "").includes("svg") && typeof createImageBitmap === "function") {
          try {
            return await createImageBitmap(blob);
          } catch (_) {
            // Fallback to Image() decoding below
          }
        }
        if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
          const objUrl = URL.createObjectURL(blob);
          try {
            const img = await loadHtmlImage(objUrl);
            if (img) return img;
          } finally {
            URL.revokeObjectURL(objUrl);
          }
        }
      } catch (_) {
        // Fallback to classic Image() loader if fetch fails
      }
      return loadHtmlImage(resolved);
    })();

    _imgCache.set(resolved, p);
    return p;
  }

  /**
   * Pre-warms cover images in parallel batches off the main thread so shelves reveal
   * instantaneously with real cover artwork. Silently swallows individual failures.
   */
  async function preloadCovers(urls, concurrency = 8) {
    if (!Array.isArray(urls) || !urls.length) return [];
    const unique = [];
    const seen = new Set();
    for (const u of urls) {
      if (!u || typeof u !== "string") continue;
      const key = proxiedUrl(u);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      unique.push(u);
    }
    if (!unique.length) return [];

    const limit = Math.max(1, Math.min(16, Number(concurrency) || 8));
    let cursor = 0;
    const workers = Array.from({ length: Math.min(limit, unique.length) }, async () => {
      while (cursor < unique.length) {
        const idx = cursor++;
        try {
          await loadImage(unique[idx]);
        } catch (_) {
          // Silently ignore preload errors
        }
      }
    });
    await Promise.all(workers);
    return unique;
  }

  function drawCoverFit(ctx, img, x, y, w, h) {
    if (!img) {
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, "#1c2230");
      grad.addColorStop(1, "#0e1118");
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);
      return;
    }
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = x + (w - dw) / 2;
    const dy = y + (h - dh) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
  }

  function drawSvgContain(ctx, img, x, y, maxW, maxH, align = "left") {
    if (!img) return;
    const iw = img.naturalWidth || img.width || 100;
    const ih = img.naturalHeight || img.height || 100;
    const scale = Math.min(maxW / iw, maxH / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    let dx = x;
    if (align === "center") dx = x + (maxW - dw) / 2;
    else if (align === "right") dx = x + (maxW - dw);
    const dy = y + (maxH - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function drawWrappedText(ctx, text, x, y, maxW, lineH, maxLines) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    let line = "";
    let count = 0;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        count += 1;
        if (count >= maxLines) {
          let trimmed = line;
          while (trimmed.length > 4 && ctx.measureText(`${trimmed}…`).width > maxW) {
            trimmed = trimmed.slice(0, -1);
          }
          ctx.fillText(`${trimmed}…`, x, y);
          return y + lineH;
        }
        ctx.fillText(line, x, y);
        y += lineH;
        line = words[i];
      } else {
        line = test;
      }
    }
    if (line && count < maxLines) {
      ctx.fillText(line, x, y);
      y += lineH;
    }
    return y;
  }

  function drawGoldSeal(ctx, cx, cy, r) {
    ctx.save();
    const grad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
    grad.addColorStop(0, "#FFF4BA");
    grad.addColorStop(0.55, "#E0B244");
    grad.addColorStop(1, "#9B6D12");

    ctx.beginPath();
    const spikes = 24;
    for (let i = 0; i < spikes * 2; i++) {
      const ang = (i * Math.PI) / spikes;
      const rad = i % 2 === 0 ? r : r * 0.89;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = "#6E4C09";
    ctx.lineWidth = Math.max(1.5, r * 0.055);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = "#FAF5E4";
    ctx.fill();
    ctx.strokeStyle = "#B6861E";
    ctx.lineWidth = Math.max(1, r * 0.045);
    ctx.stroke();

    ctx.fillStyle = "#7A5508";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 ${Math.round(r * 0.27)}px "Barlow Condensed", sans-serif`;
    ctx.fillText("OFFICIAL", cx, cy - r * 0.25);
    ctx.font = `800 ${Math.round(r * 0.31)}px "M PLUS Rounded 1c", sans-serif`;
    ctx.fillText("Nintendo", cx, cy + r * 0.04);
    ctx.font = `700 ${Math.round(r * 0.22)}px "Barlow Condensed", sans-serif`;
    ctx.fillText("SEAL", cx, cy + r * 0.34);
    ctx.restore();
  }

  function drawCardboardGrain(ctx, w, h, strength) {
    ctx.save();
    ctx.globalAlpha = strength || 0.06;
    for (let i = 0; i < 1600; i++) {
      const x = (i * 97.3) % w;
      const y = (i * 53.7) % h;
      ctx.fillStyle = i % 2 === 0 ? "#ffffff" : "#000000";
      ctx.fillRect(x, y, 2, 2);
    }
    const edge = ctx.createLinearGradient(0, 0, w, 0);
    edge.addColorStop(0, "rgba(255,250,240,0.18)");
    edge.addColorStop(0.025, "rgba(0,0,0,0)");
    edge.addColorStop(0.96, "rgba(0,0,0,0)");
    edge.addColorStop(1, "rgba(0,0,0,0.32)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function drawPSButtonRow(ctx, x, y, size, color) {
    ctx.save();
    ctx.strokeStyle = color || "rgba(0, 67, 156, 0.35)";
    ctx.lineWidth = Math.max(2, size * 0.14);
    const gap = size * 1.55;
    ctx.beginPath();
    ctx.moveTo(x + size * 0.5, y);
    ctx.lineTo(x + size, y + size * 0.9);
    ctx.lineTo(x, y + size * 0.9);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + gap + size * 0.5, y + size * 0.48, size * 0.44, 0, Math.PI * 2);
    ctx.stroke();
    const xx = x + gap * 2;
    ctx.beginPath();
    ctx.moveTo(xx + size * 0.12, y + size * 0.1);
    ctx.lineTo(xx + size * 0.88, y + size * 0.86);
    ctx.moveTo(xx + size * 0.88, y + size * 0.1);
    ctx.lineTo(xx + size * 0.12, y + size * 0.86);
    ctx.stroke();
    const sx = x + gap * 3;
    ctx.strokeRect(sx + size * 0.08, y + size * 0.08, size * 0.84, size * 0.84);
    ctx.restore();
  }

  function drawSwitchModes(ctx, x, y, w, h, dark = true) {
    ctx.save();
    const fg = dark ? "#E8ECF3" : "#1D222B";
    const sub = dark ? "#9AA5B8" : "#5B6474";
    const colW = w / 3;
    const labels = ["MODO TV", "SOBREMESA", "PORTÁTIL"];
    const fonts = getConsoleFonts("switch");

    for (let i = 0; i < 3; i++) {
      const cx = x + colW * i + colW * 0.5;
      const iy = y + h * 0.34;
      ctx.strokeStyle = fg;
      ctx.fillStyle = fg;
      ctx.lineWidth = 2.4;
      if (i === 0) {
        ctx.strokeRect(cx - 22, iy - 13, 44, 24);
        ctx.beginPath();
        ctx.moveTo(cx - 10, iy + 15);
        ctx.lineTo(cx + 10, iy + 15);
        ctx.stroke();
      } else if (i === 1) {
        ctx.strokeRect(cx - 18, iy - 11, 36, 22);
        ctx.beginPath();
        ctx.moveTo(cx + 8, iy + 11);
        ctx.lineTo(cx + 14, iy + 16);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.roundRect(cx - 24, iy - 11, 48, 22, 6);
        ctx.stroke();
        ctx.fillRect(cx - 15, iy - 8, 30, 16);
      }
      ctx.fillStyle = sub;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.font = `700 ${Math.round(h * 0.21)}px ${fonts.display}`;
      ctx.fillText(labels[i], cx, y + h * 0.66);
    }
    ctx.restore();
  }

  /**
   * Build print-resolution FRONT PAPER SLEEVE canvas for ALL 26 console formats!
   */
  async function renderFrontCanvas(game, formatOrCode, options) {
    await waitForFonts();
    const fmt = F.getFormat(formatOrCode);
    const fonts = getConsoleFonts(fmt);
    const scale = (options && options.pxPerMm) || 7;
    const w = Math.round(fmt.wMm * scale);
    const h = Math.round(fmt.hMm * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    const img = await loadImage(game.cover_url);
    const id = fmt.id;

    // --- 1. PLAYSTATION 5 (crisp white top header + thin royal-blue accent + official black PS5 SVG) ---
    if (id === "ps5") {
      const ps5Logo = await loadImage("img/logos/ps5.svg");
      const headerH = Math.round(h * 0.118);
      drawCoverFit(ctx, img, 0, headerH, w, h - headerH);
      const g = ctx.createLinearGradient(0, 0, 0, headerH);
      g.addColorStop(0, "#FFFFFF");
      g.addColorStop(1, "#EEF2F7");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, headerH);
      drawSvgContain(ctx, ps5Logo, Math.round(w * 0.06), Math.round(headerH * 0.18), Math.round(w * 0.44), Math.round(headerH * 0.64), "left");
      ctx.fillStyle = "#004BC2";
      ctx.fillRect(0, headerH - 5, w, 5);
      return canvas;
    }

    // --- 2. PLAYSTATION 4 / PSVR ---
    if (id === "ps4" || id === "psvr") {
      const [ps4Logo, psvrLogo] = await Promise.all([
        loadImage("img/logos/ps4_white.svg"),
        id === "psvr" ? loadImage("img/logos/psvr_white.svg") : Promise.resolve(null),
      ]);
      const headerH = Math.round(h * 0.122);
      const vrH = id === "psvr" ? Math.round(h * 0.056) : 0;
      const artY = headerH + vrH;

      drawCoverFit(ctx, img, 0, artY, w, h - artY);

      const hGrad = ctx.createLinearGradient(0, 0, w, headerH);
      hGrad.addColorStop(0, "#003791");
      hGrad.addColorStop(0.45, "#004FC4");
      hGrad.addColorStop(1, "#002E7D");
      ctx.fillStyle = hGrad;
      ctx.fillRect(0, 0, w, headerH);

      const sheen = ctx.createLinearGradient(0, 0, 0, headerH);
      sheen.addColorStop(0, "rgba(255,255,255,0.20)");
      sheen.addColorStop(0.42, "rgba(255,255,255,0.03)");
      sheen.addColorStop(1, "rgba(0,0,0,0.16)");
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, w, headerH);

      drawSvgContain(ctx, ps4Logo, Math.round(w * 0.058), Math.round(headerH * 0.17), Math.round(w * 0.50), Math.round(headerH * 0.66), "left");
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, headerH - 3, w, 3);

      if (id === "psvr") {
        ctx.fillStyle = "#F5F7FA";
        ctx.fillRect(0, headerH, w, vrH);
        const pillW = Math.round(w * 0.64);
        const pillGrad = ctx.createLinearGradient(0, headerH, pillW, headerH);
        pillGrad.addColorStop(0, "#0A1E5E");
        pillGrad.addColorStop(1, "#123A8C");
        ctx.fillStyle = pillGrad;
        ctx.beginPath();
        ctx.roundRect(0, headerH + 3, pillW, vrH - 6, [0, vrH * 0.48, vrH * 0.48, 0]);
        ctx.fill();
        drawSvgContain(ctx, psvrLogo, Math.round(w * 0.045), headerH + Math.round(vrH * 0.16), pillW - Math.round(w * 0.11), Math.round(vrH * 0.68), "left");
        ctx.fillStyle = "#102A6B";
        ctx.font = `700 ${Math.round(vrH * 0.30)}px ${fonts.display}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("COMPATIBLE", pillW + (w - pillW) / 2, headerH + vrH * 0.52);
        ctx.fillStyle = "#081430";
        ctx.fillRect(0, artY - 2, w, 2);
      }
      return canvas;
    }

    // --- 3. PLAYSTATION 3 (jet-black Slim header + official PS3 SVG + thin crimson line) ---
    if (id === "ps3") {
      const ps3Logo = await loadImage("img/logos/ps3_white.svg");
      const headerH = Math.round(h * 0.125);
      drawCoverFit(ctx, img, 0, headerH, w, h - headerH);
      const g = ctx.createLinearGradient(0, 0, w, headerH);
      g.addColorStop(0, "#0B0C10");
      g.addColorStop(0.55, "#1C2029");
      g.addColorStop(1, "#0B0C10");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, headerH);
      drawSvgContain(ctx, ps3Logo, Math.round(w * 0.06), Math.round(headerH * 0.15), Math.round(w * 0.46), Math.round(headerH * 0.70), "left");
      ctx.fillStyle = "#C62828";
      ctx.fillRect(0, headerH - 4, w, 4);
      return canvas;
    }

    // --- 4. PLAYSTATION 2 PAL (jet-black top banner + official PS2 electric-blue wordmark!) ---
    if (id === "ps2") {
      const ps2Logo = await loadImage("img/logos/ps2_white.svg");
      const headerH = Math.round(h * 0.118);
      drawCoverFit(ctx, img, 0, headerH, w, h - headerH);
      const g = ctx.createLinearGradient(0, 0, 0, headerH);
      g.addColorStop(0, "#141822");
      g.addColorStop(1, "#080A0F");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, headerH);
      drawSvgContain(ctx, ps2Logo, Math.round(w * 0.06), Math.round(headerH * 0.14), Math.round(w * 0.62), Math.round(headerH * 0.72), "left");
      ctx.fillStyle = "#1E66D0";
      ctx.fillRect(0, headerH - 4, w, 4);
      return canvas;
    }

    // --- 5. PLAYSTATION 1 PAL (thick jewel case with iconic jet-black BOTTOM banner + 4-color PS logo!) ---
    if (id === "ps1") {
      const ps1Logo = await loadImage("img/logos/ps1.svg");
      const footH = Math.round(h * 0.155);
      drawCoverFit(ctx, img, 0, 0, w, h - footH);
      ctx.fillStyle = "#0B0C10";
      ctx.fillRect(0, h - footH, w, footH);
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(0, h - footH, w, 2);
      drawSvgContain(ctx, ps1Logo, Math.round(w * 0.055), h - footH + Math.round(footH * 0.16), Math.round(footH * 0.85), Math.round(footH * 0.68), "left");
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = `700 ${Math.round(footH * 0.48)}px ${fonts.display}`;
      ctx.fillText("PlayStation", Math.round(w * 0.055 + footH * 0.88), h - footH * 0.48);
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.textAlign = "right";
      ctx.font = `700 ${Math.round(footH * 0.24)}px ${fonts.mono}`;
      ctx.fillText("PAL", w - Math.round(w * 0.05), h - footH * 0.48);
      return canvas;
    }

    // --- 6. NINTENDO SWITCH ---
    if (id === "switch") {
      const swLogo = await loadImage("img/logos/switch.svg");
      drawCoverFit(ctx, img, 0, 0, w, h);
      const badgeSize = Math.round(w * 0.27);
      if (swLogo) {
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.34)";
        ctx.shadowBlur = 10;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 3;
        ctx.drawImage(swLogo, 0, 0, badgeSize, badgeSize);
        ctx.restore();
      }
      return canvas;
    }

    // --- 7. NINTENDO WII (pearl-white curved wave top header + right-aligned official silver Wii SVG!) ---
    if (id === "wii") {
      const wiiLogo = await loadImage("img/logos/wii.svg");
      const headerH = Math.round(h * 0.125);
      drawCoverFit(ctx, img, 0, Math.round(headerH * 0.72), w, h - Math.round(headerH * 0.72));

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, headerH);
      ctx.quadraticCurveTo(w * 0.56, headerH * 1.06, 0, headerH * 0.78);
      ctx.closePath();
      const wg = ctx.createLinearGradient(0, 0, 0, headerH);
      wg.addColorStop(0, "#FFFFFF");
      wg.addColorStop(1, "#ECEFF4");
      ctx.fillStyle = wg;
      ctx.fill();
      ctx.strokeStyle = "#CBD5E1";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();

      drawSvgContain(ctx, wiiLogo, w - Math.round(w * 0.30), Math.round(headerH * 0.16), Math.round(w * 0.24), Math.round(headerH * 0.64), "right");
      return canvas;
    }

    // --- 8. NINTENDO WII U (cyan curved wave header + golden bottom line + Wii U typography!) ---
    if (id === "wiiu") {
      const wiiLogo = await loadImage("img/logos/wii.svg");
      const headerH = Math.round(h * 0.125);
      drawCoverFit(ctx, img, 0, Math.round(headerH * 0.76), w, h - Math.round(headerH * 0.76));

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, headerH);
      ctx.quadraticCurveTo(w * 0.55, headerH * 1.08, 0, headerH * 0.80);
      ctx.closePath();
      const cg = ctx.createLinearGradient(0, 0, w, headerH);
      cg.addColorStop(0, "#008BB8");
      cg.addColorStop(1, "#00A7D8");
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.strokeStyle = "#FFD600";
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.font = `800 ${Math.round(headerH * 0.54)}px ${fonts.display}`;
      ctx.fillText("Wii U", w - Math.round(w * 0.065), headerH * 0.48);
      if (wiiLogo) {
        ctx.save();
        ctx.globalAlpha = 0.18;
        drawSvgContain(ctx, wiiLogo, Math.round(w * 0.05), Math.round(headerH * 0.2), Math.round(w * 0.18), Math.round(headerH * 0.5), "left");
        ctx.restore();
      }
      return canvas;
    }

    // --- 9. NINTENDO GAMECUBE (black top banner + official purple cube + white NINTENDO GAMECUBE SVG!) ---
    if (id === "gamecube") {
      const gcLogo = await loadImage("img/logos/gamecube_light.svg");
      const headerH = Math.round(h * 0.13);
      drawCoverFit(ctx, img, 0, headerH, w, h - headerH);
      const g = ctx.createLinearGradient(0, 0, 0, headerH);
      g.addColorStop(0, "#191B26");
      g.addColorStop(1, "#0B0C12");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, headerH);
      drawSvgContain(ctx, gcLogo, Math.round(w * 0.06), Math.round(headerH * 0.16), Math.round(w * 0.78), Math.round(headerH * 0.68), "left");
      ctx.fillStyle = "#6C5CE7";
      ctx.fillRect(0, headerH - 4, w, 4);
      return canvas;
    }

    // --- 10. NINTENDO DS PAL (authentic LEFT white vertical banner + official Nintendo DS SVG!) ---
    if (id === "nds") {
      const dsLogo = await loadImage("img/logos/nds.svg");
      const stripW = Math.round(w * 0.145);
      drawCoverFit(ctx, img, stripW, 0, w - stripW, h);
      ctx.fillStyle = "#F7F9FC";
      ctx.fillRect(0, 0, stripW, h);
      ctx.fillStyle = "#CBD5E1";
      ctx.fillRect(stripW - 3, 0, 3, h);

      if (dsLogo) {
        ctx.save();
        ctx.translate(stripW * 0.5, h * 0.5);
        ctx.rotate(-Math.PI / 2);
        drawSvgContain(ctx, dsLogo, -h * 0.40, -stripW * 0.34, h * 0.80, stripW * 0.68, "center");
        ctx.restore();
      }
      return canvas;
    }

    // --- 11. NINTENDO 3DS (authentic RIGHT crisp white vertical banner + official Nintendo 3DS SVG!) ---
    if (id === "n3ds") {
      const n3dsLogo = await loadImage("img/logos/n3ds.svg");
      const stripW = Math.round(w * 0.145);
      drawCoverFit(ctx, img, 0, 0, w - stripW, h);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(w - stripW, 0, stripW, h);
      ctx.fillStyle = "#D32F2F";
      ctx.fillRect(w - stripW, 0, 3, h);

      if (n3dsLogo) {
        ctx.save();
        ctx.translate(w - stripW * 0.5, h * 0.5);
        ctx.rotate(Math.PI / 2);
        drawSvgContain(ctx, n3dsLogo, -h * 0.40, -stripW * 0.34, h * 0.80, stripW * 0.68, "center");
        ctx.restore();
      }
      return canvas;
    }

    // --- 12. NINTENDO 64 (PAL Horizontal Cardboard!) ---
    if (id === "n64") {
      const n64Logo = await loadImage("img/logos/n64.svg");
      ctx.fillStyle = "#141211";
      ctx.fillRect(0, 0, w, h);

      const stripeW = Math.round(w * 0.20);
      const border = Math.round(w * 0.026);
      drawCoverFit(ctx, img, border, border, w - stripeW - border * 1.5, h - border * 2);

      const sx = w - stripeW;
      ctx.fillStyle = "#171514";
      ctx.fillRect(sx, 0, stripeW, h);
      ctx.fillStyle = "#B71C1C";
      ctx.fillRect(sx, 0, stripeW, Math.round(h * 0.52));
      ctx.fillStyle = "#E5B43C";
      ctx.fillRect(sx - 5, 0, 5, h);

      const logoPad = Math.round(stripeW * 0.08);
      const logoBoxW = stripeW - logoPad * 2;
      const logoBoxH = Math.round(logoBoxW * 0.92);
      const logoY = Math.round(h * 0.08);
      ctx.fillStyle = "#FAF7F0";
      ctx.beginPath();
      ctx.roundRect(sx + logoPad, logoY, logoBoxW, logoBoxH, 12);
      ctx.fill();
      drawSvgContain(ctx, n64Logo, sx + logoPad + 10, logoY + 10, logoBoxW - 20, logoBoxH - 20, "center");

      drawGoldSeal(ctx, sx + stripeW * 0.5, h * 0.78, Math.round(stripeW * 0.32));

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.178, 0);
      ctx.lineTo(0, h * 0.235);
      ctx.closePath();
      ctx.fillStyle = "#FBC02D";
      ctx.fill();
      ctx.translate(w * 0.062, h * 0.082);
      ctx.rotate(-0.66);
      ctx.fillStyle = "#141211";
      ctx.textAlign = "center";
      ctx.font = `800 ${Math.round(h * 0.044)}px ${fonts.display}`;
      ctx.fillText("ONLY FOR", 0, 0);
      ctx.restore();

      drawCardboardGrain(ctx, w, h, 0.07);
      return canvas;
    }

    // --- 13. SUPER NINTENDO PAL (Horizontal Matte Black Cardboard + iconic 4-color PAL dots & SNES SVG!) ---
    if (id === "snes") {
      const snesLogo = await loadImage("img/logos/snes.svg");
      ctx.fillStyle = "#151519";
      ctx.fillRect(0, 0, w, h);

      const footH = Math.round(h * 0.175);
      const border = Math.round(w * 0.028);
      drawCoverFit(ctx, img, border, border, w - border * 2, h - footH - border * 1.4);

      // Matte black PAL SNES bottom masthead
      ctx.fillStyle = "#111115";
      ctx.fillRect(0, h - footH, w, footH);
      ctx.fillStyle = "#E53935";
      ctx.fillRect(0, h - footH, w, 4);

      // Iconic PAL Super Nintendo 4-color controller buttons accent
      const dots = ["#E53935", "#FBC02D", "#1E88E5", "#43A047"];
      const dotR = Math.round(footH * 0.16);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = dots[i];
        ctx.beginPath();
        ctx.arc(border + dotR * (1.2 + i * 2.15), h - footH * 0.5, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
      drawSvgContain(ctx, snesLogo, Math.round(w * 0.24), h - footH + Math.round(footH * 0.12), Math.round(w * 0.48), Math.round(footH * 0.76), "center");
      drawGoldSeal(ctx, w - Math.round(footH * 0.65), h - footH * 0.5, Math.round(footH * 0.36));

      drawCardboardGrain(ctx, w, h, 0.07);
      return canvas;
    }

    // --- 14. NES (Vertical Matte Black 80s Cardboard + official red Nintendo NES SVG + Gold Seal!) ---
    if (id === "nes") {
      const nesLogo = await loadImage("img/logos/nes.svg");
      ctx.fillStyle = "#131317";
      ctx.fillRect(0, 0, w, h);

      const topH = Math.round(h * 0.14);
      const border = Math.round(w * 0.045);
      drawCoverFit(ctx, img, border, topH, w - border * 2, h - topH - border * 1.5);

      ctx.strokeStyle = "#C62828";
      ctx.lineWidth = 4;
      ctx.strokeRect(border, topH, w - border * 2, h - topH - border * 1.5);

      drawSvgContain(ctx, nesLogo, border, Math.round(topH * 0.18), Math.round(w * 0.58), Math.round(topH * 0.66), "left");
      drawGoldSeal(ctx, w - border - Math.round(topH * 0.34), Math.round(topH * 0.5), Math.round(topH * 0.32));
      drawCardboardGrain(ctx, w, h, 0.075);
      return canvas;
    }

    // --- 15. GAME BOY ADVANCE / GAME BOY (Square 127×127 Cardboard + Left Vertical Purple/Grey Banner!) ---
    if (id === "gba" || id === "gb") {
      const gbaLogo = await loadImage(id === "gba" ? "img/logos/gba_white.svg" : "img/logos/gba.svg");
      const stripW = Math.round(w * 0.19);
      drawCoverFit(ctx, img, stripW, 0, w - stripW, h);

      ctx.fillStyle = id === "gba" ? "#3B2296" : "#C7CBD1";
      ctx.fillRect(0, 0, stripW, h);
      ctx.fillStyle = id === "gba" ? "#7C5CE8" : "#283593";
      ctx.fillRect(stripW - 4, 0, 4, h);

      if (gbaLogo) {
        ctx.save();
        ctx.translate(stripW * 0.5, h * 0.44);
        ctx.rotate(-Math.PI / 2);
        drawSvgContain(ctx, gbaLogo, -h * 0.34, -stripW * 0.36, h * 0.68, stripW * 0.72, "center");
        ctx.restore();
      }
      drawGoldSeal(ctx, stripW * 0.5, h * 0.87, Math.round(stripW * 0.33));
      drawCardboardGrain(ctx, w, h, 0.065);
      return canvas;
    }

    // --- 16. XBOX SERIES / XBOX ONE / XBOX 360 / XBOX ---
    if (id === "xbox_series" || id === "xbox_one" || id === "xbox_360" || id === "xbox") {
      const is360 = id === "xbox_360";
      const isOg = id === "xbox";
      const xbLogo = await loadImage(is360 || isOg ? "img/logos/xbox.svg" : "img/logos/xbox_white.svg");
      const headerH = Math.round(h * 0.122);
      drawCoverFit(ctx, img, 0, headerH, w, h - headerH);

      if (is360) {
        const g = ctx.createLinearGradient(0, 0, 0, headerH);
        g.addColorStop(0, "#FFFFFF");
        g.addColorStop(1, "#E9EFE9");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, headerH);
        ctx.fillStyle = "#58B924";
        ctx.fillRect(0, headerH - 7, w, 7);
      } else if (isOg) {
        ctx.fillStyle = "#0F1410";
        ctx.fillRect(0, 0, w, headerH);
        ctx.fillStyle = "#5EC926";
        ctx.fillRect(0, headerH - 6, w, 6);
      } else {
        const g = ctx.createLinearGradient(0, 0, w, headerH);
        g.addColorStop(0, "#0D6A0D");
        g.addColorStop(0.5, "#138D13");
        g.addColorStop(1, "#0B5B0B");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, headerH);
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.fillRect(0, headerH - 3, w, 3);
      }

      const orbSize = Math.round(headerH * 0.62);
      drawSvgContain(ctx, xbLogo, Math.round(w * 0.055), Math.round((headerH - orbSize) / 2), orbSize, orbSize, "left");
      ctx.fillStyle = is360 ? "#245C1D" : isOg ? "#76D13B" : "#FFFFFF";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = `800 ${Math.round(headerH * 0.44)}px ${fonts.display}`;
      ctx.fillText(fmt.headerMark, Math.round(w * 0.08 + orbSize), headerH * 0.50);
      return canvas;
    }

    // --- 17. PSP / PS VITA / DREAMCAST / MEGA DRIVE / PC DVD (sleek official-style top header!) ---
    const headerH = Math.round(h * 0.115);
    drawCoverFit(ctx, img, 0, headerH, w, h - headerH);
    const topGrad = ctx.createLinearGradient(0, 0, w, headerH);
    topGrad.addColorStop(0, fmt.headerBg);
    topGrad.addColorStop(1, fmt.spineCapBg || fmt.headerBg);
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, w, headerH);

    ctx.fillStyle = fmt.headerAccent || "#E5B769";
    ctx.fillRect(0, headerH - 4, w, 4);

    ctx.fillStyle = fmt.headerFg || "#FFFFFF";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = `800 ${Math.round(headerH * 0.45)}px ${fonts.display}`;
    ctx.fillText(fmt.headerMark || fmt.code, Math.round(w * 0.065), headerH * 0.50);

    ctx.fillStyle = fmt.headerFg || "#FFFFFF";
    ctx.globalAlpha = 0.65;
    ctx.textAlign = "right";
    ctx.font = `700 ${Math.round(headerH * 0.26)}px ${fonts.mono}`;
    ctx.fillText(fmt.code, w - Math.round(w * 0.06), headerH * 0.50);
    ctx.globalAlpha = 1;
    return canvas;
  }

  /** Build crisp authentic SPINE canvas for ALL 26 console formats! */
  async function renderSpineCanvas(game, formatOrCode, options) {
    await waitForFonts();
    const fmt = F.getFormat(formatOrCode);
    const fonts = getConsoleFonts(fmt);
    const scale = (options && options.pxPerMm) || 7;
    const w = Math.max(54, Math.round(fmt.dMm * scale));
    const h = Math.round(fmt.hMm * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    const id = fmt.id;
    const serial = getSerialCode(fmt, game.game_id);
    const isLightCap = ["ps5", "wii", "nds", "n3ds", "xbox_360", "gb"].includes(id);
    const logo = await loadImage(getLogoPath(id, isLightCap));

    // Switch iconic solid Nintendo Red spine
    if (id === "switch") {
      ctx.fillStyle = "#E60012";
      ctx.fillRect(0, 0, w, h);
      if (logo) ctx.drawImage(logo, w * 0.08, w * 0.22, w * 0.84, w * 0.84);
      ctx.save();
      ctx.translate(w / 2, h * 0.54);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `700 ${Math.round(w * 0.40)}px ${fonts.display}`;
      ctx.fillText(String(game.name || "").slice(0, 32), 0, 0);
      ctx.restore();
      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.textAlign = "center";
      ctx.font = `700 ${Math.round(w * 0.21)}px ${fonts.mono}`;
      ctx.fillText("HAC", w / 2, h - w * 0.42);
      return canvas;
    }

    // N64 horizontal cardboard spine
    if (id === "n64") {
      ctx.fillStyle = "#181615";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#B71C1C";
      ctx.fillRect(0, 0, w, Math.round(h * 0.26));
      ctx.fillStyle = "#E5B43C";
      ctx.fillRect(0, Math.round(h * 0.26), w, 5);
      if (logo) {
        ctx.fillStyle = "#FAF7F0";
        ctx.beginPath();
        ctx.roundRect(w * 0.14, h * 0.032, w * 0.72, h * 0.195, 10);
        ctx.fill();
        drawSvgContain(ctx, logo, w * 0.18, h * 0.042, w * 0.64, h * 0.175, "center");
      }
      ctx.save();
      ctx.translate(w / 2, h * 0.60);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = "#F7F3E9";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `800 ${Math.round(w * 0.28)}px ${fonts.display}`;
      ctx.fillText(String(game.name || "").toUpperCase().slice(0, 28), 0, 0);
      ctx.restore();
      ctx.fillStyle = "#D4AF5A";
      ctx.textAlign = "center";
      ctx.font = `700 ${Math.round(w * 0.10)}px ${fonts.mono}`;
      ctx.fillText("NUS-EUR", w / 2, h - w * 0.16);
      drawCardboardGrain(ctx, w, h, 0.07);
      return canvas;
    }

    // Universal authentic spine with console cap, SVG logo, console typography & serial code!
    const capH = Math.round(h * 0.195);
    ctx.fillStyle = fmt.spineBg || "#12151C";
    ctx.fillRect(0, 0, w, h);

    const capGrad = ctx.createLinearGradient(0, 0, w, 0);
    capGrad.addColorStop(0, fmt.spineCapBg || fmt.headerBg);
    capGrad.addColorStop(0.5, fmt.headerBg);
    capGrad.addColorStop(1, fmt.spineCapBg || fmt.headerBg);
    ctx.fillStyle = capGrad;
    ctx.fillRect(0, 0, w, capH);

    ctx.fillStyle = fmt.headerAccent || "rgba(255,255,255,0.6)";
    ctx.fillRect(0, capH - 3, w, 3);

    if (logo) {
      ctx.save();
      ctx.translate(w / 2, capH / 2);
      ctx.rotate(Math.PI / 2);
      drawSvgContain(ctx, logo, -capH * 0.42, -w * 0.36, capH * 0.84, w * 0.72, "center");
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(w / 2, capH / 2);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = fmt.spineCapFg || "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `800 ${Math.round(w * 0.34)}px ${fonts.display}`;
      ctx.fillText(fmt.code, 0, 0);
      ctx.restore();
    }

    // Game title cleanly typeset down the spine
    ctx.save();
    ctx.translate(w / 2, capH + (h - capH) * 0.46);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = fmt.spineFg || "#F5F7FA";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const fontScale = fmt.material === "cardboard" ? 0.25 : 0.41;
    const titleStr = id === "ps2" || id === "ps4" || id === "psvr" || fmt.material === "cardboard"
      ? String(game.name || "").toUpperCase().slice(0, 28)
      : String(game.name || "").slice(0, 30);
    ctx.font = `800 ${Math.round(w * fontScale)}px ${fonts.display}`;
    ctx.fillText(titleStr, 0, 0, (h - capH) * 0.74);
    ctx.restore();

    // Bottom authentic serial
    const parts = serial.split("-");
    ctx.fillStyle = fmt.spineFg || "#FFFFFF";
    ctx.globalAlpha = 0.62;
    ctx.textAlign = "center";
    ctx.font = `700 ${Math.round(w * (fmt.material === "cardboard" ? 0.11 : 0.17))}px ${fonts.mono}`;
    ctx.fillText(parts[0] || fmt.code, w / 2, h - w * 0.56);
    if (parts[parts.length - 1]) {
      ctx.fillText(parts[parts.length - 1], w / 2, h - w * 0.26);
    }
    ctx.globalAlpha = 1;

    if (fmt.material === "cardboard") drawCardboardGrain(ctx, w, h, 0.065);
    return canvas;
  }

  /** Build authentic retail BACK COVER canvas for ALL 26 console formats! */
  async function renderBackCanvas(game, formatOrCode, options) {
    await waitForFonts();
    const fmt = F.getFormat(formatOrCode);
    const fonts = getConsoleFonts(fmt);
    const scale = (options && options.pxPerMm) || 7;
    const w = Math.round(fmt.wMm * scale);
    const h = Math.round(fmt.hMm * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    const isLightHeader = ["ps5", "wii", "nds", "n3ds", "xbox_360", "gb"].includes(fmt.id);
    const [topLogo, artImg] = await Promise.all([
      loadImage(getLogoPath(fmt.id, isLightHeader)),
      loadImage(game.cover_url),
    ]);

    const isCardboard = fmt.material === "cardboard";
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    if (fmt.brand === "Nintendo" && !isCardboard && fmt.id !== "gamecube") {
      bgGrad.addColorStop(0, "#1C2029");
      bgGrad.addColorStop(1, "#101218");
    } else if (isCardboard) {
      bgGrad.addColorStop(0, "#1E1A18");
      bgGrad.addColorStop(1, "#110E0D");
    } else if (fmt.brand === "Xbox") {
      bgGrad.addColorStop(0, "#0A2210");
      bgGrad.addColorStop(0.32, "#0D1310");
      bgGrad.addColorStop(1, "#070A08");
    } else {
      bgGrad.addColorStop(0, "#091B40");
      bgGrad.addColorStop(0.32, "#0C111C");
      bgGrad.addColorStop(1, "#07090E");
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const topBarH = Math.round(h * 0.092);
    if (artImg) {
      ctx.save();
      ctx.globalAlpha = 0.24;
      drawCoverFit(ctx, artImg, 0, topBarH, w, Math.round(h * 0.34));
      ctx.globalAlpha = 1;
      const fade = ctx.createLinearGradient(0, topBarH, 0, topBarH + Math.round(h * 0.35));
      fade.addColorStop(0, "rgba(10,14,24,0.18)");
      fade.addColorStop(1, isCardboard ? "#151210" : "#0B101A");
      ctx.fillStyle = fade;
      ctx.fillRect(0, topBarH, w, Math.round(h * 0.36));
      ctx.restore();
    }

    const pad = Math.round(w * 0.072);
    ctx.fillStyle = fmt.headerBg;
    ctx.fillRect(0, 0, w, topBarH);
    if (topLogo) {
      if (fmt.id === "n64") {
        ctx.fillStyle = "#FAF7F0";
        ctx.beginPath();
        ctx.roundRect(pad - 6, Math.round(topBarH * 0.12), Math.round(w * 0.14), Math.round(topBarH * 0.76), 8);
        ctx.fill();
        drawSvgContain(ctx, topLogo, pad, Math.round(topBarH * 0.16), Math.round(w * 0.12), Math.round(topBarH * 0.68), "center");
      } else {
        drawSvgContain(ctx, topLogo, pad, Math.round(topBarH * 0.16), Math.round(w * 0.44), Math.round(topBarH * 0.68), "left");
      }
    } else {
      ctx.fillStyle = fmt.headerFg;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = `800 ${Math.round(topBarH * 0.42)}px ${fonts.display}`;
      ctx.fillText(fmt.headerMark || fmt.label, pad, topBarH * 0.52);
    }

    ctx.fillStyle = fmt.headerFg;
    ctx.font = `700 ${Math.round(topBarH * 0.32)}px ${fonts.mono}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(String(game.release_year || ""), w - pad, topBarH * 0.52);

    let y = topBarH + Math.round(h * 0.044);
    ctx.fillStyle = "#F8FAFC";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const titleSize = isCardboard ? Math.round(w * 0.070) : Math.round(w * 0.062);
    ctx.font = `800 ${titleSize}px ${fonts.display}`;
    y = drawWrappedText(ctx, isCardboard ? String(game.name || "").toUpperCase() : game.name, pad, y, w - pad * 2, Math.round(titleSize * 1.12), 2);
    y += Math.round(h * 0.008);

    const dev = (game.developers && game.developers[0]) || fmt.brand;
    ctx.fillStyle = fmt.id === "switch" ? "#FF525E" : fmt.brand === "Xbox" ? "#76E055" : "#E5B769";
    ctx.font = `700 ${Math.round(w * 0.031)}px ${fonts.display}`;
    ctx.fillText(`${dev.toUpperCase()}  ·  ${fmt.label.toUpperCase()}`, pad, y, w - pad * 2);
    y += Math.round(h * 0.046);

    ctx.fillStyle = "#D8E0EC";
    const bodySize = Math.round(w * 0.032);
    ctx.font = `400 ${bodySize}px ${fonts.body}`;
    drawWrappedText(
      ctx,
      game.summary || "Edición física oficial archivada en DOMINARIA.",
      pad,
      y,
      w - pad * 2,
      Math.round(bodySize * 1.44),
      h < w ? 4 : 6
    );

    const modeBoxH = Math.round(h * 0.092);
    const specH = Math.round(h * 0.145);
    const bcH = Math.round(h * 0.082);
    const specY = h - pad - bcH - Math.round(h * 0.024) - specH;
    const modeY = specY - modeBoxH - Math.round(h * 0.02);

    ctx.fillStyle = "rgba(255,255,255,0.05)";
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(pad, modeY, w - pad * 2, modeBoxH, 10);
    ctx.fill();
    ctx.stroke();

    if (fmt.id === "switch") {
      drawSwitchModes(ctx, pad + 12, modeY + 4, w - pad * 2 - 24, modeBoxH - 8, true);
    } else if (fmt.brand === "Sony") {
      ctx.fillStyle = "#93C5FD";
      ctx.font = `700 ${Math.round(w * 0.025)}px ${fonts.display}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const hw = {
        ps5: "DUALSENSE · ULTRA HD BLU-RAY · 4K HDR",
        psvr: "1 JUGADOR · DUALSHOCK 4 · PS VR COMPATIBLE",
        ps4: "1 JUGADOR · DUALSHOCK 4 · BLU-RAY 120MM",
        ps3: "DUALSHOCK 3 · BLU-RAY DISC · HD 1080P",
        ps2: "DUALSHOCK 2 · MEMORY CARD 8MB · DVD-ROM",
        ps1: "PLAYSTATION PAL · MEMORY CARD · CD-ROM",
      }[fmt.id] || `${fmt.label.toUpperCase()} · EDICIÓN PAL`;
      ctx.fillText(hw, pad + 18, modeY + modeBoxH / 2, w - pad * 2 - 116);
      drawPSButtonRow(ctx, w - pad - 106, modeY + modeBoxH * 0.34, 14, "rgba(147, 197, 253, 0.72)");
    } else {
      ctx.fillStyle = fmt.brand === "Xbox" ? "#86EFAC" : "#E5B769";
      ctx.font = `700 ${Math.round(w * 0.023)}px ${isCardboard ? fonts.accent : fonts.display}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const hw = {
        gamecube: "MINI-DVD 80MM · MEMORY CARD 251 · PAL",
        wii: "WII REMOTE + NUNCHUK · 120MM OPTICAL DISC",
        wiiu: "WII U GAMEPAD · HD 1080P · OPTICAL DISC",
        nds: "DOBLE PANTALLA TÁCTIL · TARJETA DS · PAL",
        n3ds: "3D ESTEREOSCÓPICO · TARJETA 3DS · PAL",
        n64: "PAL 64-BIT · CONTROLLER PAK · RUMBLE PAK",
        snes: "16-BIT PAL · SUPER NINTENDO GAME PAK",
        nes: "8-BIT PAL · NINTENDO GAME PAK",
        gba: "32-BIT PORTÁTIL · GAME BOY ADVANCE PAK",
      }[fmt.id] || `${fmt.label.toUpperCase()} · EDICIÓN FÍSICA`;
      ctx.fillText(hw, w / 2, modeY + modeBoxH / 2, w - pad * 2 - 24);
    }

    // Spec card
    ctx.fillStyle = "rgba(255,255,255,0.055)";
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(pad, specY, w - pad * 2, specH, 10);
    ctx.fill();
    ctx.stroke();

    const genres = (game.genres || []).slice(0, 3).join(" · ") || "—";
    const critic = game.critic_score != null ? `${Math.round(game.critic_score)} / 100` : "—";
    const plats = (game.platforms || [fmt.code]).slice(0, 5).join(" · ");
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#8D9AB0";
    ctx.font = `700 ${Math.round(w * 0.022)}px ${fonts.mono}`;
    ctx.fillText("GÉNEROS", pad + 18, specY + 12);
    ctx.fillText("CRÍTICA (VISUAL)", w * 0.58, specY + 12);
    ctx.fillText("PLATAFORMAS", pad + 18, specY + specH * 0.53);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 ${Math.round(w * 0.028)}px ${fonts.display}`;
    ctx.fillText(genres, pad + 18, specY + 12 + Math.round(w * 0.03), w * 0.44);
    ctx.fillText(critic, w * 0.58, specY + 12 + Math.round(w * 0.03));
    ctx.fillText(plats, pad + 18, specY + specH * 0.53 + Math.round(w * 0.03), w - pad * 2 - 36);

    // Barcode + catalog dimensions
    const bcW = Math.round(w * 0.36);
    const bcX = w - pad - bcW;
    const bcY = h - pad - bcH;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(bcX, bcY, bcW, bcH, 4);
    ctx.fill();
    ctx.fillStyle = "#111111";
    const seed = Number(game.game_id || 1000);
    let bx = bcX + 14;
    for (let i = 0; i < 36 && bx < bcX + bcW - 16; i++) {
      const barW = ((seed + i * 7) % 3 === 0 ? 5.2 : 2.5) * (w / 780);
      ctx.fillRect(bx, bcY + 7, barW, bcH - 26);
      bx += barW + (((seed + i * 11) % 3) + 1.5) * (w / 780);
    }
    ctx.font = `700 ${Math.round(bcH * 0.19)}px ${fonts.mono}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(`0 45496 ${String(seed).padStart(5, "0").slice(-5)} 9`, bcX + bcW / 2, bcY + bcH - 3);

    ctx.fillStyle = "#8C97AA";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.font = `700 ${Math.round(w * 0.022)}px ${fonts.mono}`;
    ctx.fillText(`${getSerialCode(fmt, game.game_id)} · ${fmt.wMm}×${fmt.hMm}mm`, pad, h - pad - 4);

    if (isCardboard) drawCardboardGrain(ctx, w, h, 0.06);
    return canvas;
  }

  /** Build printed optical disc artwork canvas (640x640) for Blu-ray, DVD, PS1 Black CD, Wii & 80mm GameCube Mini-DVD! */
  async function renderDiscCanvas(game, formatOrCode) {
    await waitForFonts();
    const fmt = F.getFormat(formatOrCode);
    const fonts = getConsoleFonts(fmt);
    const size = 640;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    const cx = size / 2;
    const cy = size / 2;

    const [img, brandLogo] = await Promise.all([
      loadImage(game.cover_url),
      loadImage(getLogoPath(fmt.id, fmt.id === "wii" || fmt.id === "xbox_360")),
    ]);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.492, 0, Math.PI * 2);
    ctx.clip();
    drawCoverFit(ctx, img, 0, 0, size, size);

    const glaze = ctx.createLinearGradient(0, 0, size, size);
    glaze.addColorStop(0, "rgba(255,255,255,0.16)");
    glaze.addColorStop(0.45, "rgba(255,255,255,0)");
    glaze.addColorStop(1, "rgba(0,0,0,0.18)");
    ctx.fillStyle = glaze;
    ctx.fillRect(0, 0, size, size);

    // Iconic PS1 jet-black rim or console-colored rim
    ctx.strokeStyle = fmt.id === "ps1" ? "#08090C" : (fmt.discRim || "#00439C");
    ctx.lineWidth = fmt.id === "ps1" ? 30 : 24;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.472, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255,255,255,0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.45, 0, Math.PI * 2);
    ctx.stroke();

    // Lower disc brand band
    ctx.fillStyle = fmt.id === "wii" ? "rgba(244,246,250,0.92)" : "rgba(6, 12, 26, 0.88)";
    ctx.fillRect(0, size * 0.725, size, size * 0.28);
    ctx.fillStyle = fmt.headerAccent || fmt.discRim || "#0055D4";
    ctx.fillRect(0, size * 0.722, size, 4);

    if (brandLogo) {
      drawSvgContain(ctx, brandLogo, cx - 96, size * 0.752, 192, 36, "center");
    } else {
      ctx.fillStyle = fmt.id === "wii" ? "#262B34" : "#FFFFFF";
      ctx.textAlign = "center";
      ctx.font = `800 26px ${fonts.display}`;
      ctx.fillText(fmt.code, cx, size * 0.79);
    }

    ctx.fillStyle = fmt.id === "wii" ? "#1E242E" : "#E8EEF8";
    ctx.textAlign = "center";
    ctx.font = `700 19px ${fonts.display}`;
    ctx.fillText(String(game.name || "").slice(0, 28), cx, size * 0.858);

    ctx.fillStyle = fmt.id === "wii" ? "#64748B" : "rgba(255,255,255,0.58)";
    ctx.font = `500 13px ${fonts.mono}`;
    const mediaLabel = fmt.mediaType === "gamecube_mini_80"
      ? "MINI-DVD 80MM"
      : fmt.mediaType === "ps1_cd_120"
        ? "PLAYSTATION CD-ROM"
        : fmt.mediaType === "bluray_120"
          ? "BLU-RAY DISC"
          : "OPTICAL DISC";
    ctx.fillText(`${mediaLabel} · ${getSerialCode(fmt, game.game_id)}`, cx, size * 0.905);

    const holeR = fmt.mediaType === "gamecube_mini_80" ? 66 : 48;
    const ring = ctx.createRadialGradient(cx, cy, holeR, cx, cy, holeR + 78);
    ring.addColorStop(0, "#101622");
    ring.addColorStop(0.38, "#cdd8e8");
    ring.addColorStop(0.58, "#f8fbff");
    ring.addColorStop(0.76, "#8fa2bc");
    ring.addColorStop(0.92, "rgba(180,205,235,0.45)");
    ring.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = ring;
    ctx.beginPath();
    ctx.arc(cx, cy, holeR + 78, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(cx, cy, fmt.mediaType === "gamecube_mini_80" ? 62 : 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    return canvas;
  }

  /**
   * Build high-resolution (1024px) CONSOLE-AUTHENTIC INTERIOR BOOKLET canvas for ALL consoles!
   */
  async function renderBookletCanvas(game, formatOrCode, entry) {
    await waitForFonts();
    const fmt = F.getFormat(formatOrCode);
    const fonts = getConsoleFonts(fmt);
    const e = entry || {};
    const obj = e.objective_score != null ? Number(e.objective_score) : null;
    const sub = e.subjective_score != null ? Number(e.subjective_score) : null;
    const fin = e.final_score != null ? Number(e.final_score) : F.computeFinalScore(obj, sub);
    const tier = e.tier || F.scoreToTier(fin) || "—";
    const serial = getSerialCode(fmt, game.game_id);

    const isCardboard = fmt.material === "cardboard";
    const isLandscape = fmt.wMm > fmt.hMm;
    const isLightHeader = ["ps5", "wii", "nds", "n3ds", "xbox_360", "gb"].includes(fmt.id);

    const [artImg, logoImg] = await Promise.all([
      loadImage(game.cover_url),
      loadImage(getLogoPath(fmt.id, isLightHeader)),
    ]);

    // --- A. VINTAGE CARDBOARD / LANDSCAPE BOOKLET (N64, SNES, PS1, DS, 3DS) ---
    if (isLandscape || isCardboard) {
      const w = 1024;
      const h = isLandscape ? 720 : 960;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");

      ctx.fillStyle = isCardboard ? "#F5EEDB" : "#F7F8FC";
      ctx.fillRect(0, 0, w, h);

      const headH = 112;
      ctx.fillStyle = isLightHeader ? "#FFFFFF" : (fmt.id === "n64" ? "#171413" : fmt.headerBg);
      ctx.fillRect(0, 0, w, headH);
      if (fmt.id === "n64") {
        ctx.fillStyle = "#B71C1C";
        ctx.fillRect(0, 0, 224, headH);
      }
      ctx.fillStyle = fmt.headerAccent || "#E5B43C";
      ctx.fillRect(0, headH - 6, w, 6);

      if (logoImg) {
        if (fmt.id === "n64") {
          ctx.fillStyle = "#FAF7F0";
          ctx.beginPath();
          ctx.roundRect(28, 16, 168, 76, 10);
          ctx.fill();
          drawSvgContain(ctx, logoImg, 38, 22, 148, 64, "center");
        } else {
          drawSvgContain(ctx, logoImg, 34, 18, 200, 74, "left");
        }
      }

      const headFg = isLightHeader ? "#161922" : "#F8F3E6";
      ctx.fillStyle = headFg;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = `800 34px ${fonts.display}`;
      ctx.fillText(`MANUAL · ${fmt.label.toUpperCase()}`, 254, 44, w - 280);
      ctx.fillStyle = isLightHeader ? "#64748B" : (fmt.headerAccent || "#E5B43C");
      ctx.font = `700 17px ${fonts.mono}`;
      ctx.fillText(`${serial}  ·  ${game.release_year || ""}  ·  ${fmt.wMm}×${fmt.hMm}MM`, 254, 82);

      const pad = 40;
      const leftW = isLandscape ? 510 : w - pad * 2;
      let y = headH + 30;

      ctx.fillStyle = "#171413";
      ctx.textBaseline = "top";
      ctx.font = `800 ${isLandscape ? 50 : 46}px ${fonts.display}`;
      y = drawWrappedText(ctx, isCardboard ? String(game.name || "").toUpperCase() : game.name, pad, y, leftW, 54, 2);

      ctx.fillStyle = fmt.brand === "Sony" ? "#0047B3" : "#9B1C1C";
      ctx.font = `700 22px ${fonts.display}`;
      ctx.fillText(`${(game.developers && game.developers[0]) || fmt.brand}  ·  ${(game.genres || []).slice(0, 2).join(" / ")}`, pad, y + 4, leftW);
      y += 42;

      ctx.fillStyle = "#2E2A25";
      ctx.font = `400 21px ${fonts.body}`;
      y = drawWrappedText(ctx, game.summary || "", pad, y, leftW, 31, isLandscape ? 5 : 4);

      // Warm printed paper Notes/Score section (no harsh dark web-form card!)
      const rx = isLandscape ? pad + leftW + 32 : pad;
      const ry = isLandscape ? headH + 30 : Math.max(y + 18, h - 410);
      const rw = isLandscape ? w - rx - pad : w - pad * 2;
      const rh = isLandscape ? 416 : 365;

      ctx.fillStyle = "rgba(30, 24, 16, 0.055)";
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, 12);
      ctx.fill();
      ctx.strokeStyle = "rgba(30, 24, 16, 0.22)";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = "#5C5142";
      ctx.font = `700 17px ${fonts.mono}`;
      ctx.fillText("NOTAS DEL JUGADOR · 50 / 50", rx + 26, ry + 24);

      ctx.strokeStyle = "#9B6D12";
      ctx.lineWidth = 4;
      ctx.fillStyle = "rgba(229, 183, 105, 0.28)";
      ctx.beginPath();
      ctx.roundRect(rx + 26, ry + 60, 96, 96, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#171413";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `800 50px ${fonts.display}`;
      ctx.fillText(tier, rx + 74, ry + 110);

      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#171413";
      ctx.font = `800 50px ${fonts.display}`;
      ctx.fillText(fin != null ? `${fin.toFixed(1)}` : "—", rx + 144, ry + 62);
      ctx.fillStyle = "#5C5142";
      ctx.font = `700 19px ${fonts.mono}`;
      ctx.fillText("/ 100 FINAL", rx + 146, ry + 120);

      const drawBar = (label, val, barY, fillCol) => {
        const pct = val != null ? Math.max(0, Math.min(100, val)) / 100 : 0;
        ctx.fillStyle = "#2E2A25";
        ctx.font = `700 18px ${fonts.display}`;
        ctx.fillText(label, rx + 26, barY);
        ctx.textAlign = "right";
        ctx.font = `700 18px ${fonts.mono}`;
        ctx.fillText(val != null ? `${val}` : "—", rx + rw - 26, barY);
        ctx.textAlign = "left";
        ctx.fillStyle = "rgba(23,20,19,0.14)";
        ctx.beginPath();
        ctx.roundRect(rx + 26, barY + 28, rw - 52, 10, 5);
        ctx.fill();
        ctx.fillStyle = fillCol;
        ctx.beginPath();
        ctx.roundRect(rx + 26, barY + 28, Math.max(8, (rw - 52) * pct), 10, 5);
        ctx.fill();
      };
      drawBar("VALOR OBJETIVO (50%)", obj, ry + 184, "#1E5BB8");
      drawBar("VALORACIÓN SUBJETIVA (50%)", sub, ry + 252, "#B87C1E");

      ctx.fillStyle = "#5C5142";
      ctx.font = `700 16px ${fonts.mono}`;
      ctx.fillText(`ESTADO: ${(e.status || "SIN REGISTRAR").toUpperCase()}`, rx + 26, ry + 328);

      if (isLandscape && fmt.brand === "Nintendo") {
        drawGoldSeal(ctx, rx + rw - 56, h - 76, 48);
      }
      if (isCardboard) drawCardboardGrain(ctx, w, h, 0.045);
      return canvas;
    }

    // --- B. NINTENDO SWITCH CRISP EDITORIAL INSERT (760 x 1220) ---
    if (fmt.id === "switch") {
      const w = 760;
      const h = 1220;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");

      ctx.fillStyle = "#F9FAFC";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#E60012";
      ctx.fillRect(0, 0, 22, h);
      if (logoImg) ctx.drawImage(logoImg, 22, 0, 148, 148);

      ctx.fillStyle = "#697386";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.font = `700 20px ${fonts.mono}`;
      ctx.fillText(`${serial} · EUR`, 196, 38);
      ctx.fillStyle = "#161922";
      ctx.font = `800 26px ${fonts.display}`;
      ctx.fillText("GUÍA DE EDICIÓN · SWITCH", 196, 74);
      ctx.fillStyle = "#E60012";
      ctx.fillRect(196, 122, w - 236, 3);

      const pad = 54;
      let y = 180;
      if (artImg) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(pad, y, w - pad - 40, 236, 16);
        ctx.clip();
        drawCoverFit(ctx, artImg, pad, y, w - pad - 40, 236);
        const scrim = ctx.createLinearGradient(0, y + 80, 0, y + 236);
        scrim.addColorStop(0, "rgba(15,18,26,0.05)");
        scrim.addColorStop(1, "rgba(15,18,26,0.88)");
        ctx.fillStyle = scrim;
        ctx.fillRect(pad, y, w - pad - 40, 236);
        ctx.restore();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `800 34px ${fonts.display}`;
        drawWrappedText(ctx, game.name, pad + 24, y + 144, w - pad - 88, 38, 2);
      }
      y += 264;

      ctx.fillStyle = "#E60012";
      ctx.font = `700 21px ${fonts.display}`;
      ctx.fillText(`${game.release_year || ""}  ·  ${(game.developers && game.developers[0]) || "Nintendo"}`, pad, y);
      y += 40;

      const cardW = w - pad - 40;
      const cardH = 300;
      ctx.fillStyle = "rgba(20, 24, 34, 0.045)";
      ctx.beginPath();
      ctx.roundRect(pad, y, cardW, cardH, 14);
      ctx.fill();
      ctx.strokeStyle = "rgba(20, 24, 34, 0.16)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#E60012";
      ctx.beginPath();
      ctx.roundRect(pad + 24, y + 24, 96, 96, 14);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `800 48px ${fonts.display}`;
      ctx.fillText(tier, pad + 72, y + 74);

      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#5B6475";
      ctx.font = `700 17px ${fonts.mono}`;
      ctx.fillText("NOTAS DEL JUGADOR · 50 / 50", pad + 144, y + 30);
      ctx.fillStyle = "#161922";
      ctx.font = `800 46px ${fonts.display}`;
      ctx.fillText(fin != null ? `${fin.toFixed(1)} / 100` : "Sin puntuar", pad + 144, y + 62);

      const drawSwBar = (label, val, by, col) => {
        const pct = val != null ? Math.max(0, Math.min(100, val)) / 100 : 0;
        ctx.fillStyle = "#1F2633";
        ctx.font = `700 20px ${fonts.display}`;
        ctx.fillText(label, pad + 24, by);
        ctx.textAlign = "right";
        ctx.font = `700 20px ${fonts.mono}`;
        ctx.fillText(val != null ? `${val} / 100` : "—", pad + cardW - 24, by);
        ctx.textAlign = "left";
        ctx.fillStyle = "rgba(20,24,34,0.12)";
        ctx.beginPath();
        ctx.roundRect(pad + 24, by + 30, cardW - 48, 10, 5);
        ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(pad + 24, by + 30, Math.max(8, (cardW - 48) * pct), 10, 5);
        ctx.fill();
      };
      drawSwBar("Valor Objetivo (50%)", obj, y + 148, "#1E66C8");
      drawSwBar("Valoración Subjetiva (50%)", sub, y + 216, "#D97706");
      y += cardH + 34;

      ctx.fillStyle = "#2E3545";
      ctx.font = `500 23px ${fonts.body}`;
      drawWrappedText(ctx, game.summary || "", pad, y, cardW, 36, 6);

      const footY = h - 132;
      ctx.fillStyle = "#EEF1F6";
      ctx.beginPath();
      ctx.roundRect(pad, footY, cardW, 92, 14);
      ctx.fill();
      drawSwitchModes(ctx, pad + 16, footY + 6, cardW - 32, 80, false);

      const spSh = ctx.createLinearGradient(w - 34, 0, w, 0);
      spSh.addColorStop(0, "rgba(0,0,0,0)");
      spSh.addColorStop(1, "rgba(0,0,0,0.16)");
      ctx.fillStyle = spSh;
      ctx.fillRect(w - 34, 0, 34, h);
      return canvas;
    }

    // --- C. PORTRAIT GLOSSY BOOKLET (PS5, PS4, PSVR, PS3, PS2, Wii, Wii U, GameCube, Xbox, PC, PSP, Vita) ---
    const w = 860;
    const h = Math.round(860 * (fmt.hMm / fmt.wMm));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    // Warm low-glare gallery paper stock (prevents WebGL specular washout!)
    const paper = ctx.createLinearGradient(0, 0, w, h);
    paper.addColorStop(0, "#EFECE3");
    paper.addColorStop(1, "#E4E0D4");
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, w, h);

    const headH = 122;
    const hGrad = ctx.createLinearGradient(0, 0, w, headH);
    hGrad.addColorStop(0, fmt.headerBg);
    hGrad.addColorStop(1, fmt.spineCapBg || fmt.headerBg);
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, w, headH);

    if (logoImg) {
      drawSvgContain(ctx, logoImg, 44, 24, 280, 72, "left");
    } else {
      ctx.fillStyle = fmt.headerFg;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = `800 38px ${fonts.display}`;
      ctx.fillText(fmt.headerMark || fmt.code, 44, headH / 2);
    }

    ctx.fillStyle = isLightHeader ? "#334155" : "rgba(255,255,255,0.88)";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.font = `700 20px ${fonts.mono}`;
    ctx.fillText(serial, w - 44, 46);
    ctx.fillStyle = isLightHeader ? "#0047B3" : (fmt.headerAccent || "#93C5FD");
    ctx.font = `700 18px ${fonts.display}`;
    ctx.fillText(`${fmt.label.toUpperCase()} · MANUAL`, w - 44, 82);

    ctx.fillStyle = fmt.headerAccent || "#38BDF8";
    ctx.fillRect(0, headH, w, 5);

    const pad = 48;
    let y = headH + 36;

    const thumbSize = 160;
    if (artImg) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(pad, y, thumbSize, thumbSize, 14);
      ctx.clip();
      drawCoverFit(ctx, artImg, pad, y, thumbSize, thumbSize);
      ctx.restore();
      ctx.strokeStyle = "rgba(15,23,42,0.22)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(pad, y, thumbSize, thumbSize, 14);
      ctx.stroke();
    }

    const tx = pad + thumbSize + 28;
    const tw = w - tx - pad;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#0B162C";
    ctx.font = `800 38px ${fonts.display}`;
    const afterTitle = drawWrappedText(ctx, game.name, tx, y + 4, tw, 44, 2);

    ctx.fillStyle = fmt.brand === "Xbox" ? "#107C10" : fmt.id === "gamecube" ? "#5B4BBE" : "#0047B3";
    ctx.font = `700 20px ${fonts.display}`;
    ctx.fillText(`${(game.developers && game.developers[0]) || fmt.brand}  ·  ${game.release_year || ""}`, tx, afterTitle + 8);
    ctx.fillStyle = "#5A677D";
    ctx.font = `600 18px ${fonts.body}`;
    ctx.fillText((game.genres || []).slice(0, 3).join(" · "), tx, afterTitle + 40, tw);

    y += thumbSize + 34;

    // Printed-on-the-paper Notes/Score block (matches the interactive manual seamlessly — zero dark pasted box!)
    const cardW = w - pad * 2;
    const cardH = 300;
    ctx.fillStyle = "rgba(18, 22, 32, 0.045)";
    ctx.beginPath();
    ctx.roundRect(pad, y, cardW, cardH, 14);
    ctx.fill();
    ctx.strokeStyle = "rgba(18, 22, 32, 0.18)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "rgba(229, 183, 105, 0.25)";
    ctx.strokeStyle = "#9C6E19";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(pad + 26, y + 24, 102, 102, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#16120B";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 50px ${fonts.display}`;
    ctx.fillText(tier, pad + 77, y + 77);

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#4B5568";
    ctx.font = `700 17px ${fonts.mono}`;
    ctx.fillText("NOTAS DEL JUGADOR · 50 / 50", pad + 152, y + 30);
    ctx.fillStyle = "#0F172A";
    ctx.font = `800 48px ${fonts.display}`;
    ctx.fillText(fin != null ? `${fin.toFixed(1)} / 100` : "Sin puntuar", pad + 152, y + 62);
    ctx.fillStyle = "#475569";
    ctx.font = `700 16px ${fonts.mono}`;
    ctx.fillText(`ESTADO: ${(e.status || "SIN REGISTRAR").toUpperCase()}  ·  CRÍTICA: ${game.critic_score != null ? Math.round(game.critic_score) : "—"}`, pad + 152, y + 118);

    const drawBar = (label, val, by, col) => {
      const pct = val != null ? Math.max(0, Math.min(100, val)) / 100 : 0;
      ctx.fillStyle = "#1E293B";
      ctx.font = `700 20px ${fonts.display}`;
      ctx.fillText(label, pad + 26, by);
      ctx.textAlign = "right";
      ctx.font = `700 20px ${fonts.mono}`;
      ctx.fillText(val != null ? `${val} / 100` : "—", pad + cardW - 26, by);
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(15,23,42,0.12)";
      ctx.beginPath();
      ctx.roundRect(pad + 26, by + 30, cardW - 52, 10, 5);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(pad + 26, by + 30, Math.max(8, (cardW - 52) * pct), 10, 5);
      ctx.fill();
    };
    drawBar("Valor Objetivo (50%)", obj, y + 154, "#1E5BB8");
    drawBar("Valoración Subjetiva (50%)", sub, y + 220, "#B87C1E");
    y += cardH + 34;

    if (e.tagline) {
      ctx.fillStyle = "#0F172A";
      ctx.font = `700 23px ${fonts.editorial}`;
      y = drawWrappedText(ctx, `“${e.tagline}”`, pad, y, cardW, 34, 2);
      y += 12;
    }

    ctx.fillStyle = "#111827";
    ctx.font = `600 22px ${fonts.body}`;
    drawWrappedText(ctx, e.review || game.summary || "", pad, y, cardW, 34, Math.max(4, Math.floor((h - y - 110) / 34)));

    ctx.fillStyle = "#5B6475";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 16px ${fonts.mono}`;
    ctx.fillText("▸ CLIC EN EL MANUAL PARA SACARLO Y PUNTUAR", w / 2, h - 102);

    ctx.fillStyle = "rgba(15, 23, 42, 0.12)";
    ctx.fillRect(pad, h - 84, cardW, 2);
    if (fmt.brand === "Sony") {
      drawPSButtonRow(ctx, pad, h - 64, 22, "rgba(0, 67, 156, 0.52)");
    } else {
      ctx.fillStyle = "#64748B";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = `700 17px ${fonts.mono}`;
      ctx.fillText(fmt.brand.toUpperCase(), pad, h - 52);
    }
    ctx.fillStyle = "#64748B";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.font = `700 17px ${fonts.mono}`;
    ctx.fillText(`${fmt.code} · DOMINARIA ARCHIVE`, w - pad, h - 52);

    const fold = ctx.createLinearGradient(w - 38, 0, w, 0);
    fold.addColorStop(0, "rgba(0,0,0,0)");
    fold.addColorStop(1, "rgba(0,20,60,0.18)");
    ctx.fillStyle = fold;
    ctx.fillRect(w - 38, 0, 38, h);
    return canvas;
  }

  /** Build Switch reversible inside-cover art softly blended behind frosted clear tray scan. */
  async function renderSwitchInnerArtCanvas(game) {
    const w = 520;
    const h = 838;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    const [trayImg, artImg] = await Promise.all([
      loadImage("img/cases/switch_tray.jpg?v=3"),
      loadImage(game.cover_url),
    ]);

    ctx.fillStyle = "#DFE4EC";
    ctx.fillRect(0, 0, w, h);
    if (artImg) {
      ctx.save();
      ctx.globalAlpha = 0.36;
      drawCoverFit(ctx, artImg, 14, 14, w - 28, h - 28);
      ctx.restore();
    }
    if (trayImg) {
      ctx.save();
      ctx.globalAlpha = 0.84;
      ctx.drawImage(trayImg, 0, 0, w, h);
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.42;
      ctx.drawImage(trayImg, 0, 0, w, h);
      ctx.restore();
    }
    return canvas;
  }

  /** Build authentic cartridge sticker label for N64, SNES, NES, GBA, DS, 3DS! */
  async function renderCartLabelCanvas(game, formatOrCode) {
    await waitForFonts();
    const fmt = F.getFormat(formatOrCode);
    const fonts = getConsoleFonts(fmt);
    const w = 720;
    const h = fmt.id === "nes" ? 840 : 480;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    const [artImg, logoImg] = await Promise.all([
      loadImage(game.cover_url),
      loadImage(getLogoPath(fmt.id, fmt.id === "nds" || fmt.id === "n3ds")),
    ]);

    ctx.fillStyle = "#161413";
    ctx.fillRect(0, 0, w, h);
    drawCoverFit(ctx, artImg, 12, 12, w - 24, h - 24);

    const footGrad = ctx.createLinearGradient(0, h - 116, 0, h);
    footGrad.addColorStop(0, "rgba(0,0,0,0)");
    footGrad.addColorStop(1, "rgba(0,0,0,0.84)");
    ctx.fillStyle = footGrad;
    ctx.fillRect(12, h - 116, w - 24, 104);

    if (logoImg) {
      ctx.fillStyle = "rgba(250,247,240,0.95)";
      ctx.beginPath();
      ctx.roundRect(24, h - 94, 84, 70, 8);
      ctx.fill();
      drawSvgContain(ctx, logoImg, 30, h - 88, 72, 58, "center");
    }

    if (fmt.brand === "Nintendo") {
      drawGoldSeal(ctx, w - 58, h - 58, 34);
    }

    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.font = `700 18px ${fonts.mono}`;
    ctx.fillText(`${getSerialCode(fmt, game.game_id)} · ${String(game.name || "").slice(0, 22).toUpperCase()}`, 122, h - 28);
    return canvas;
  }

  /**
   * Build procedural photorealistic molded interior tray texture for consoles without
   * dedicated scans (Xbox emerald/lime, PS2 navy, GameCube black, Wii pearl, PS1, PC, etc.)
   * so interior plastic ALWAYS has molded perimeter walls, disc well bevels & micro-grain!
   */
  function renderMoldedTrayCanvas(formatOrCode, side = "right") {
    const fmt = F.getFormat(formatOrCode);
    const w = 640;
    const h = Math.round(640 * (fmt.hMm / fmt.wMm));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    const base = fmt.trayColor || fmt.shellColor || "#181c26";
    const inner = fmt.trayInner || "#0c0f16";
    const bg = ctx.createRadialGradient(w * 0.45, h * 0.35, w * 0.08, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    bg.addColorStop(0, base);
    bg.addColorStop(1, inner);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const pad = Math.round(w * 0.045);
    ctx.strokeStyle = "rgba(0,0,0,0.36)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, 16);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(pad + 4, pad + 4, w - pad * 2 - 8, h - pad * 2 - 8, 13);
    ctx.stroke();

    ctx.strokeStyle = "rgba(0,0,0,0.13)";
    ctx.lineWidth = 2;
    for (let f = 0.14; f <= 0.88; f += 0.18) {
      const y = Math.round(h * f);
      ctx.beginPath();
      ctx.moveTo(pad + 14, y);
      ctx.lineTo(w - pad - 14, y);
      ctx.stroke();
    }

    if (side === "right" && ["bluray_120", "dvd_120", "ps1_cd_120", "wii_120", "gamecube_mini_80", "umd_60"].includes(fmt.mediaType)) {
      const hasMemBay = fmt.memoryCardSlot === "ps2_8mb" || fmt.memoryCardSlot === "gc_memcard";
      const cy = hasMemBay ? h * 0.61 : h * 0.506;
      const cx = w * 0.5;
      const rFrac = fmt.mediaType === "gamecube_mini_80" ? 0.325 : fmt.mediaType === "umd_60" ? 0.25 : 0.455;
      const r = Math.min(w, h) * rFrac;

      const well = ctx.createRadialGradient(cx, cy, r * 0.18, cx, cy, r * 1.06);
      well.addColorStop(0, "rgba(0,0,0,0.30)");
      well.addColorStop(0.84, "rgba(0,0,0,0.18)");
      well.addColorStop(0.95, "rgba(0,0,0,0.46)");
      well.addColorStop(1, "rgba(255,255,255,0.14)");
      ctx.fillStyle = well;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.06, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.arc(cx + r * 0.78, cy - r * 0.66, r * 0.16, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.78, cy + r * 0.66, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "rgba(255,255,255,0.03)";
    for (let i = 0; i < 900; i++) {
      ctx.fillRect((i * 89.3) % w, (i * 47.7) % h, 2, 2);
    }
    return canvas;
  }

  root.DominariaTextures = {
    getConsoleFonts,
    getLogoPath,
    getSerialCode,
    waitForFonts,
    proxiedUrl,
    loadImage,
    preloadCovers,
    renderFrontCanvas,
    renderSpineCanvas,
    renderBackCanvas,
    renderDiscCanvas,
    renderBookletCanvas,
    renderSwitchInnerArtCanvas,
    renderCartLabelCanvas,
    renderMoldedTrayCanvas,
    renderN64CartLabelCanvas: (game) => renderCartLabelCanvas(game, "n64"),
    drawGoldSeal,
  };
})(window);
