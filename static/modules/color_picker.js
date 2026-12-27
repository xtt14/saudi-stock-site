/* ZeroGreed Modern Color Studio — Reusable HEX + Spectrum + Opacity Popover Picker */
(function () {
  "use strict";

  const PRESETS = [
    "#111111", "#ffffff", "#0f6b1e", "#11b916", "#089981", "#22d3aa",
    "#2962ff", "#3b82f6", "#6366f1", "#a855f7", "#ec4899", "#f23645",
    "#ff0000", "#b91c1c", "#f59e0b", "#8B4513", "#64748b", "#94a3b8",
  ];

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function parseColor(raw, fallbackHex, fallbackAlpha) {
    const defHex = (fallbackHex || "#2962ff").toLowerCase();
    const defA = typeof fallbackAlpha === "number" ? clamp(fallbackAlpha, 0, 1) : 1;
    if (!raw || typeof raw !== "string") return { hex: defHex, a: defA };
    const s = raw.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(s)) return { hex: s.toLowerCase(), a: defA };
    if (/^#[0-9a-fA-F]{8}$/.test(s)) {
      const a = parseInt(s.slice(7, 9), 16) / 255;
      return { hex: s.slice(0, 7).toLowerCase(), a: Number(a.toFixed(2)) };
    }
    if (/^#[0-9a-fA-F]{3}$/.test(s)) {
      const h = "#" + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
      return { hex: h.toLowerCase(), a: defA };
    }
    const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(s);
    if (m) {
      const r = clamp(Math.round(Number(m[1])), 0, 255);
      const g = clamp(Math.round(Number(m[2])), 0, 255);
      const b = clamp(Math.round(Number(m[3])), 0, 255);
      const a = m[4] !== undefined ? clamp(Number(m[4]), 0, 1) : 1;
      const toH = function (n) { return n.toString(16).padStart(2, "0"); };
      return { hex: "#" + toH(r) + toH(g) + toH(b), a: Number(a.toFixed(2)) };
    }
    return { hex: defHex, a: defA };
  }

  function formatColor(hex, alpha, allowAlpha) {
    const clean = parseColor(hex).hex;
    const a = clamp(typeof alpha === "number" ? alpha : 1, 0, 1);
    if (!allowAlpha || a >= 0.995) return clean;
    const r = parseInt(clean.slice(1, 3), 16);
    const g = parseInt(clean.slice(3, 5), 16);
    const b = parseInt(clean.slice(5, 7), 16);
    return "rgba(" + r + ", " + g + ", " + b + ", " + Number(a.toFixed(2)) + ")";
  }

  function hexToHsv(hex) {
    const clean = parseColor(hex).hex;
    const r = parseInt(clean.slice(1, 3), 16) / 255;
    const g = parseInt(clean.slice(3, 5), 16) / 255;
    const b = parseInt(clean.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    const s = max === 0 ? 0 : d / max;
    return { h: h, s: s, v: max };
  }

  function hsvToHex(h, s, v) {
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; b = 0; }
    else if (h < 120) { r = x; g = c; b = 0; }
    else if (h < 180) { r = 0; g = c; b = x; }
    else if (h < 240) { r = 0; g = x; b = c; }
    else if (h < 300) { r = x; g = 0; b = c; }
    else { r = c; g = 0; b = x; }
    const toH = function (n) { return clamp(Math.round((n + m) * 255), 0, 255).toString(16).padStart(2, "0"); };
    return "#" + toH(r) + toH(g) + toH(b);
  }

  let popEl = null;
  let svCanvas = null;
  let svKnob = null;
  let hueInput = null;
  let alphaInput = null;
  let alphaTrack = null;
  let alphaPctEl = null;
  let hexInput = null;
  let previewSwatch = null;
  let alphaRow = null;
  let activeSession = null;

  function ensurePopover() {
    if (popEl) return popEl;
    popEl = document.createElement("div");
    popEl.id = "zg-color-popover";
    popEl.className = "zg-cp-popover hidden";
    popEl.setAttribute("role", "dialog");
    popEl.setAttribute("aria-label", "Color Picker");

    // 2D Saturation / Value square
    const svWrap = document.createElement("div");
    svWrap.className = "zg-cp-sv-wrap";
    svCanvas = document.createElement("canvas");
    svCanvas.className = "zg-cp-sv-canvas";
    svCanvas.width = 220;
    svCanvas.height = 132;
    svKnob = document.createElement("span");
    svKnob.className = "zg-cp-sv-knob";
    svWrap.appendChild(svCanvas);
    svWrap.appendChild(svKnob);
    popEl.appendChild(svWrap);

    // Hue bar
    const hueRow = document.createElement("div");
    hueRow.className = "zg-cp-slider-row";
    hueInput = document.createElement("input");
    hueInput.type = "range";
    hueInput.min = "0";
    hueInput.max = "359";
    hueInput.step = "1";
    hueInput.className = "zg-cp-hue-range";
    hueInput.setAttribute("aria-label", "Hue");
    hueRow.appendChild(hueInput);
    popEl.appendChild(hueRow);

    // Opacity / Alpha bar over checkerboard
    alphaRow = document.createElement("div");
    alphaRow.className = "zg-cp-alpha-row";
    alphaTrack = document.createElement("div");
    alphaTrack.className = "zg-cp-alpha-track";
    alphaInput = document.createElement("input");
    alphaInput.type = "range";
    alphaInput.min = "0";
    alphaInput.max = "100";
    alphaInput.step = "1";
    alphaInput.className = "zg-cp-alpha-range";
    alphaInput.setAttribute("aria-label", "Opacity");
    alphaTrack.appendChild(alphaInput);
    alphaPctEl = document.createElement("span");
    alphaPctEl.className = "zg-cp-alpha-val num";
    alphaPctEl.textContent = "100%";
    alphaRow.appendChild(alphaTrack);
    alphaRow.appendChild(alphaPctEl);
    popEl.appendChild(alphaRow);

    // HEX input + preview swatch row
    const hexRow = document.createElement("div");
    hexRow.className = "zg-cp-hex-row";
    const previewWrap = document.createElement("span");
    previewWrap.className = "zg-cp-preview-checker";
    previewSwatch = document.createElement("span");
    previewSwatch.className = "zg-cp-preview-fill";
    previewWrap.appendChild(previewSwatch);
    const hexLbl = document.createElement("span");
    hexLbl.className = "zg-cp-hex-lbl";
    hexLbl.textContent = "HEX";
    hexInput = document.createElement("input");
    hexInput.type = "text";
    hexInput.maxLength = 7;
    hexInput.spellcheck = false;
    hexInput.autocomplete = "off";
    hexInput.dir = "ltr";
    hexInput.className = "zg-cp-hex-input";
    hexInput.setAttribute("aria-label", "HEX Color");
    hexRow.appendChild(previewWrap);
    hexRow.appendChild(hexLbl);
    hexRow.appendChild(hexInput);
    popEl.appendChild(hexRow);

    // Quick preset swatch grid
    const swGrid = document.createElement("div");
    swGrid.className = "zg-cp-swatches";
    for (let i = 0; i < PRESETS.length; i += 1) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "zg-cp-sw";
      b.dataset.swHex = PRESETS[i];
      b.style.backgroundColor = PRESETS[i];
      b.title = PRESETS[i];
      swGrid.appendChild(b);
    }
    popEl.appendChild(swGrid);

    document.body.appendChild(popEl);

    // Wire SV canvas drag
    const pickSv = function (ev) {
      if (!activeSession) return;
      const rect = svCanvas.getBoundingClientRect();
      const s = clamp((ev.clientX - rect.left) / rect.width, 0, 1);
      const v = clamp(1 - (ev.clientY - rect.top) / rect.height, 0, 1);
      activeSession.hsv.s = s;
      activeSession.hsv.v = v;
      activeSession.hex = hsvToHex(activeSession.hsv.h, s, v);
      syncPopoverUI(true);
    };
    let svDragging = false;
    svWrap.addEventListener("pointerdown", function (ev) {
      svDragging = true;
      ev.preventDefault();
      pickSv(ev);
    });
    window.addEventListener("pointermove", function (ev) {
      if (svDragging) pickSv(ev);
    });
    window.addEventListener("pointerup", function () { svDragging = false; });

    hueInput.addEventListener("input", function () {
      if (!activeSession) return;
      activeSession.hsv.h = Number(hueInput.value) || 0;
      activeSession.hex = hsvToHex(activeSession.hsv.h, activeSession.hsv.s, activeSession.hsv.v);
      syncPopoverUI(true);
    });

    alphaInput.addEventListener("input", function () {
      if (!activeSession) return;
      activeSession.alpha = clamp(Number(alphaInput.value) / 100, 0, 1);
      syncPopoverUI(true);
    });

    hexInput.addEventListener("input", function () {
      if (!activeSession) return;
      const val = hexInput.value.trim();
      const normalized = val.startsWith("#") ? val : ("#" + val);
      if (/^#[0-9a-fA-F]{6}$/.test(normalized)) {
        activeSession.hex = normalized.toLowerCase();
        activeSession.hsv = hexToHsv(activeSession.hex);
        syncPopoverUI(true, true);
      }
    });

    swGrid.addEventListener("click", function (ev) {
      const btn = ev.target.closest("button[data-sw-hex]");
      if (!btn || !activeSession) return;
      activeSession.hex = btn.dataset.swHex.toLowerCase();
      activeSession.hsv = hexToHsv(activeSession.hex);
      syncPopoverUI(true);
    });

    popEl.addEventListener("pointerdown", function (ev) { ev.stopPropagation(); });
    document.addEventListener("pointerdown", function (ev) {
      if (!popEl || popEl.classList.contains("hidden")) return;
      if (popEl.contains(ev.target)) return;
      if (activeSession && activeSession.anchorEl && activeSession.anchorEl.contains(ev.target)) return;
      close();
    });

    return popEl;
  }

  function renderSvSquare(hue) {
    if (!svCanvas) return;
    const ctx = svCanvas.getContext("2d");
    const w = svCanvas.width;
    const h = svCanvas.height;
    ctx.fillStyle = "hsl(" + hue + ", 100%, 50%)";
    ctx.fillRect(0, 0, w, h);

    const whiteGrad = ctx.createLinearGradient(0, 0, w, 0);
    whiteGrad.addColorStop(0, "#ffffff");
    whiteGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = whiteGrad;
    ctx.fillRect(0, 0, w, h);

    const blackGrad = ctx.createLinearGradient(0, 0, 0, h);
    blackGrad.addColorStop(0, "rgba(0,0,0,0)");
    blackGrad.addColorStop(1, "#000000");
    ctx.fillStyle = blackGrad;
    ctx.fillRect(0, 0, w, h);
  }

  function syncPopoverUI(emitChange, skipHexField) {
    if (!activeSession || !popEl) return;
    const s = activeSession;
    renderSvSquare(s.hsv.h);
    svKnob.style.left = (s.hsv.s * 100).toFixed(1) + "%";
    svKnob.style.top = ((1 - s.hsv.v) * 100).toFixed(1) + "%";
    svKnob.style.backgroundColor = s.hex;
    hueInput.value = String(Math.round(s.hsv.h));

    const pct = Math.round(s.alpha * 100);
    alphaRow.classList.toggle("hidden", !s.showAlpha);
    alphaInput.value = String(pct);
    alphaPctEl.textContent = pct + "%";
    alphaInput.style.backgroundImage = "linear-gradient(to right, rgba(0,0,0,0), " + s.hex + ")";

    const cssVal = formatColor(s.hex, s.alpha, s.showAlpha);
    previewSwatch.style.backgroundColor = cssVal;
    if (!skipHexField) hexInput.value = s.hex.toUpperCase();

    if (emitChange && typeof s.onChange === "function") {
      s.onChange({ hex: s.hex, alpha: s.alpha, css: cssVal });
    }
  }

  function open(anchorEl, options) {
    const pop = ensurePopover();
    const opts = options || {};
    const parsed = parseColor(opts.color, "#2962ff", typeof opts.alpha === "number" ? opts.alpha : 1);
    activeSession = {
      anchorEl: anchorEl,
      hex: parsed.hex,
      alpha: typeof opts.alpha === "number" ? clamp(opts.alpha, 0, 1) : parsed.a,
      hsv: hexToHsv(parsed.hex),
      showAlpha: opts.showAlpha !== false,
      onChange: opts.onChange || null,
    };

    pop.classList.remove("hidden");
    syncPopoverUI(false);

    if (anchorEl && typeof anchorEl.getBoundingClientRect === "function") {
      const r = anchorEl.getBoundingClientRect();
      const pw = pop.offsetWidth || 244;
      const ph = pop.offsetHeight || 276;
      const margin = 10;
      let left = r.left + r.width * 0.5 - pw * 0.5;
      left = clamp(left, margin, window.innerWidth - pw - margin);
      let top = r.bottom + 8;
      if (top + ph > window.innerHeight - margin) {
        top = Math.max(margin, r.top - ph - 8);
      }
      pop.style.left = Math.round(left) + "px";
      pop.style.top = Math.round(top) + "px";
    }
  }

  function close() {
    if (popEl) popEl.classList.add("hidden");
    activeSession = null;
  }

  /**
   * Bind a modern HEX + Opacity pill button to an existing hidden/managed color value.
   */
  function updatePill(btnEl, colorStr, alphaOverride) {
    if (!btnEl) return;
    const parsed = parseColor(colorStr, "#2962ff", typeof alphaOverride === "number" ? alphaOverride : 1);
    const a = typeof alphaOverride === "number" ? clamp(alphaOverride, 0, 1) : parsed.a;
    const cssVal = formatColor(parsed.hex, a, true);
    const fill = btnEl.querySelector(".cp-pill-fill");
    const hexEl = btnEl.querySelector(".cp-pill-hex");
    const pctEl = btnEl.querySelector(".cp-pill-alpha");
    if (fill) fill.style.backgroundColor = cssVal;
    if (hexEl) hexEl.textContent = parsed.hex.toUpperCase();
    if (pctEl) pctEl.textContent = Math.round(a * 100) + "%";
  }

  window.ZGColorPicker = {
    open: open,
    close: close,
    parseColor: parseColor,
    formatColor: formatColor,
    updatePill: updatePill,
  };
})();
