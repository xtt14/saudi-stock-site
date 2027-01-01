/**
 * ZeroGreed Smart Fundamental Screener & Shared Market Fundamentals Service
 * Powered by GET /api/market-fundamentals?market=saudi|us (single 6h Edge-cached scan).
 * Pure DOM (CSP-safe, zero innerHTML with API data, zero inline style attributes).
 */
(function () {
  "use strict";

  const MARKET_FUND_TTL_MS = 4 * 60 * 60 * 1000; // 4h browser SWR cache
  const DEFAULT_API_BASE = "https://zerogreed-alerts.zerogreed.workers.dev";
  const memCache = new Map();
  const inFlight = new Map();

  function getApiBase() {
    try {
      if (window.ZEROGREED_API_BASE) return String(window.ZEROGREED_API_BASE).replace(/\/+$/, "");
      if (window.ZEROGREED_FIREBASE && window.ZEROGREED_FIREBASE.alertsApiUrl) {
        return String(window.ZEROGREED_FIREBASE.alertsApiUrl).replace(/\/+$/, "");
      }
    } catch (_) {}
    return DEFAULT_API_BASE;
  }

  function clear(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }

  function ltr(text, cls) {
    const b = document.createElement("bdi");
    b.setAttribute("dir", "ltr");
    b.className = "fin-ltr num" + (cls ? " " + cls : "");
    b.textContent = String(text);
    return b;
  }

  function median(arr) {
    const clean = arr.filter(function (v) { return typeof v === "number" && Number.isFinite(v); }).sort(function (a, b) { return a - b; });
    if (!clean.length) return null;
    const mid = Math.floor(clean.length / 2);
    return clean.length % 2 ? clean[mid] : (clean[mid - 1] + clean[mid]) / 2;
  }

  function fmtCompactMoney(v, cur, isAr) {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return "—";
    const n = Number(v);
    const abs = Math.abs(n);
    const sign = n < 0 ? "-" : "";
    const u = cur === "SAR" ? (isAr ? " ر.س" : " SAR") : "$";
    let numStr;
    if (abs >= 1e12) numStr = sign + (abs / 1e12).toFixed(2) + (isAr ? " تريليون" : "T");
    else if (abs >= 1e9) numStr = sign + (abs / 1e9).toFixed(2) + (isAr ? " مليار" : "B");
    else if (abs >= 1e6) numStr = sign + (abs / 1e6).toFixed(1) + (isAr ? " مليون" : "M");
    else numStr = sign + Math.round(abs).toLocaleString("en-US");
    return cur === "SAR" ? (numStr + u) : (u + numStr);
  }

  function fmtNum(v, dec, suffix) {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return "—";
    return Number(v).toFixed(dec) + (suffix || "");
  }

  function scoreGrade(score) {
    if (score >= 82) return { grade: "A+", cls: "tone-up" };
    if (score >= 70) return { grade: "A", cls: "tone-up" };
    if (score >= 56) return { grade: "B", cls: "tone-mid" };
    if (score >= 42) return { grade: "C", cls: "tone-mid" };
    return { grade: "D", cls: "tone-dn" };
  }

  function enrichMarketRows(rows, symbolList, market) {
    const bySym = new Map();
    if (Array.isArray(symbolList)) {
      for (let i = 0; i < symbolList.length; i += 1) {
        const it = symbolList[i];
        if (!it || !it.s) continue;
        if (market && it.m && it.m !== market) continue;
        bySym.set(String(it.s).toUpperCase(), it);
      }
    }
    const out = [];
    for (let i = 0; i < rows.length; i += 1) {
      const r = rows[i];
      if (!r || !r.s) continue;
      const meta = bySym.get(String(r.s).toUpperCase());
      const livePrice = meta && Number.isFinite(Number(meta.lp)) && Number(meta.lp) > 0 ? Number(meta.lp) : r.p;
      const liveCp = meta && Number.isFinite(Number(meta.cp)) ? Number(meta.cp) : r.cp;
      out.push(Object.assign({}, r, {
        n: (meta && meta.n) || r.en || r.s,
        ne: (meta && meta.ne) || r.en || r.s,
        secAr: (meta && meta.sec) || r.sec || "",
        secEn: (meta && meta.sece) || r.sec || "",
        inCatalog: Boolean(meta),
        p: livePrice,
        cp: liveCp,
      }));
    }
    return out;
  }

  async function fetchMarketFundamentals(market, forceRefresh) {
    const mkt = String(market || "saudi").toLowerCase() === "us" ? "us" : "saudi";
    const key = "mktfund:v1:" + mkt;
    const now = Date.now();
    if (!forceRefresh && memCache.has(key)) {
      const entry = memCache.get(key);
      if (now - entry.ts < MARKET_FUND_TTL_MS && entry.data && entry.data.ok) {
        return entry.data;
      }
    }
    if (!forceRefresh && inFlight.has(key)) {
      return inFlight.get(key);
    }

    const url = getApiBase() + "/api/market-fundamentals?market=" + encodeURIComponent(mkt) + (forceRefresh ? "&refresh=1" : "");
    const p = (async function () {
      try {
        let data = null;
        if (!forceRefresh && window.ZGCache && typeof window.ZGCache.fetchJsonSWR === "function") {
          data = await window.ZGCache.fetchJsonSWR(url, key, { ttlMs: MARKET_FUND_TTL_MS });
        } else {
          const res = await fetch(url);
          if (!res.ok) throw new Error("HTTP " + res.status);
          data = await res.json();
          if (data && data.ok && window.ZGCache && typeof window.ZGCache.set === "function") {
            try { await window.ZGCache.set(key, data); } catch (_) {}
          }
        }
        if (!data || !data.ok || !Array.isArray(data.rows)) {
          throw new Error((data && data.error) || "Invalid market fundamentals payload");
        }
        memCache.set(key, { ts: Date.now(), data: data });
        return data;
      } finally {
        inFlight.delete(key);
      }
    })();

    inFlight.set(key, p);
    return p;
  }

  window.ZGMarketFundamentals = {
    fetch: fetchMarketFundamentals,
    enrichRows: enrichMarketRows,
    median: median,
    fmtCompactMoney: fmtCompactMoney,
    scoreGrade: scoreGrade,
  };

  // =========================================================================
  // Institutional Screener Strategy Presets
  // =========================================================================
  const STRATEGY_PRESETS = [
    {
      id: "all",
      ar: "الكل (الأعلى قوة مالية)",
      en: "All Ranked by Score",
      descAr: "جميع الشركات المدرجة مرتبة حسب درجة القوة المالية المركبة (0–100).",
      descEn: "All listed companies ranked by composite fundamental strength score (0–100).",
      sortBy: "score",
      sortDir: "desc",
      test: function () { return true; },
    },
    {
      id: "dividend_hunter",
      ar: "صائد التوزيعات",
      en: "Dividend Hunter",
      descAr: "عائد توزيعات ≥ 4% + مكرر ربحية أقل من 18 + سجل ربحي إيجابي + انتظام توزيع.",
      descEn: "Dividend yield ≥ 4%, P/E < 18, consistent profitability & payout streak.",
      sortBy: "dy",
      sortDir: "desc",
      test: function (r) {
        return r.dy !== null && r.dy >= 4.0
          && r.pe !== null && r.pe > 0 && r.pe <= 18
          && (r.profY5 === null || r.profYTotal < 3 || r.profY5 >= Math.min(4, r.profYTotal))
          && (r.dStreak === null || r.dStreak >= 2);
      },
    },
    {
      id: "quality_value",
      ar: "القيمة والجودة (بافيت)",
      en: "Quality Value (Buffett)",
      descAr: "عائد على رأس المال ROIC ≥ 12% (أو ROE ≥ 14% للبنوك) + مكرر < 22 + ربحية متواصلة.",
      descEn: "ROIC ≥ 12% (or ROE ≥ 14% for banks), P/E < 22, solid profitability streak.",
      sortBy: "score",
      sortDir: "desc",
      test: function (r) {
        const retOk = r.type === "bank"
          ? (r.roe !== null && r.roe >= 14)
          : ((r.roic !== null && r.roic >= 12) || (r.roic === null && r.roe !== null && r.roe >= 15));
        return retOk
          && r.pe !== null && r.pe > 0 && r.pe <= 22
          && (r.profY5 === null || r.profYTotal < 3 || r.profY5 === r.profYTotal)
          && (r.piot === null || r.piot >= 5);
      },
    },
    {
      id: "deep_value",
      ar: "تحت القيمة الدفترية (P/B)",
      en: "Below Book Value (P/B)",
      descAr: "السعر قرب أو أقل من القيمة الدفترية (P/B ≤ 1.15) مع ربحية موجبة وملاءة آمنة.",
      descEn: "Trading near/below book value (P/B ≤ 1.15) with positive TTM earnings.",
      sortBy: "pb",
      sortDir: "asc",
      test: function (r) {
        return r.pb !== null && r.pb > 0 && r.pb <= 1.15
          && r.ni !== null && r.ni > 0
          && (r.altZ === null || r.altZ >= 1.5);
      },
    },
    {
      id: "compounders",
      ar: "النمو المركب القوي",
      en: "High Compounders",
      descAr: "نمو إيرادات وأرباح مركب 5 سنوات ≥ 10% سنوياً مع عائد حقوق ملكية ROE ≥ 12%.",
      descEn: "5Y Revenue & Net Income CAGR ≥ 10% annually with ROE ≥ 12%.",
      sortBy: "ni5y",
      sortDir: "desc",
      test: function (r) {
        return r.rev5y !== null && r.rev5y >= 10
          && r.ni5y !== null && r.ni5y >= 10
          && r.roe !== null && r.roe >= 12;
      },
    },
    {
      id: "graham_discount",
      ar: "أقل من رقم غراهام",
      en: "Below Graham Number",
      descAr: "يتداول السهم بخصم عن رقم بنجامين غراهام مع مكرر ربحية أقل من 18.",
      descEn: "Price trading below Benjamin Graham Number with P/E under 18.",
      sortBy: "grahamDisc",
      sortDir: "desc",
      test: function (r) {
        return r.grahamDisc !== null && r.grahamDisc > 0
          && r.pe !== null && r.pe > 0 && r.pe <= 18;
      },
    },
    {
      id: "shariah_quality",
      ar: "ضوابط مالية شرعية (AAOIFI)",
      en: "AAOIFI Quantitative Clean",
      descAr: "ديون ≤ 30% من القيمة السوقية والأصول + ربحية موجبة + ROE ≥ 10% (شركات تشغيلية).",
      descEn: "Debt/Mcap ≤ 30% & Debt/Assets ≤ 30% with positive earnings & ROE ≥ 10%.",
      sortBy: "score",
      sortDir: "desc",
      test: function (r) {
        return r.shariahOk === true && r.ni !== null && r.ni > 0 && r.roe !== null && r.roe >= 10;
      },
    },
    {
      id: "piotroski_elite",
      ar: "نخبة بيوتروسكي (7–9)",
      en: "Piotroski Elite (7–9)",
      descAr: "جودة محاسبية عالية على مقياس بيوتروسكي (7 إلى 9) مع تدفق نقدي حر موجب.",
      descEn: "High accounting quality (Piotroski 7–9) with positive free cash flow.",
      sortBy: "piot",
      sortDir: "desc",
      test: function (r) {
        return r.piot !== null && r.piot >= 7 && r.fcf !== null && r.fcf > 0;
      },
    },
  ];

  // =========================================================================
  // Fundamental Screener UI Controller
  // =========================================================================
  function createFundamentalScreener(ctx) {
    const ui = {
      market: "saudi",
      preset: "all",
      sector: "all",
      search: "",
      maxPe: "",
      maxPb: "",
      minRoe: "",
      minDy: "",
      minNi5y: "",
      onlyShariah: false,
      onlyProf5y: false,
      onlyTasiCatalog: true,
      sortBy: "score",
      sortDir: "desc",
      loading: false,
      error: null,
      raw: null,
      rows: [],
    };

    function isAr() { return !ctx.getLang || ctx.getLang() !== "en"; }
    function L(ar, en) { return isAr() ? ar : en; }

    async function loadMarket(mkt, forceRefresh) {
      const target = String(mkt || ui.market || "saudi").toLowerCase() === "us" ? "us" : "saudi";
      ui.market = target;
      ui.loading = true;
      ui.error = null;
      render();
      try {
        const res = await fetchMarketFundamentals(target, Boolean(forceRefresh));
        const syms = ctx.getSymbols ? ctx.getSymbols() : [];
        ui.raw = res;
        ui.rows = enrichMarketRows(res.rows || [], syms, target);
        ui.loading = false;
      } catch (err) {
        ui.loading = false;
        ui.error = String((err && err.message) || err || "Failed to load");
      }
      render();
    }

    function getFilteredRows() {
      const presetObj = STRATEGY_PRESETS.find(function (p) { return p.id === ui.preset; }) || STRATEGY_PRESETS[0];
      const q = ui.search.trim().toLowerCase();
      const maxPe = ui.maxPe !== "" ? Number(ui.maxPe) : null;
      const maxPb = ui.maxPb !== "" ? Number(ui.maxPb) : null;
      const minRoe = ui.minRoe !== "" ? Number(ui.minRoe) : null;
      const minDy = ui.minDy !== "" ? Number(ui.minDy) : null;
      const minNi5y = ui.minNi5y !== "" ? Number(ui.minNi5y) : null;

      const list = [];
      for (let i = 0; i < ui.rows.length; i += 1) {
        const r = ui.rows[i];
        // On Saudi market, default to TASI main catalog symbols unless user toggles "Include Nomu/All"
        if (ui.market === "saudi" && ui.onlyTasiCatalog && !r.inCatalog) continue;
        if (!presetObj.test(r)) continue;
        const secVal = isAr() ? (r.secAr || r.secEn) : (r.secEn || r.secAr);
        if (ui.sector !== "all" && secVal !== ui.sector) continue;
        if (q) {
          const hay = (r.s + " " + r.n + " " + r.ne + " " + r.secAr + " " + r.secEn).toLowerCase();
          if (hay.indexOf(q) === -1) continue;
        }
        if (maxPe !== null && Number.isFinite(maxPe)) {
          if (r.pe === null || r.pe <= 0 || r.pe > maxPe) continue;
        }
        if (maxPb !== null && Number.isFinite(maxPb)) {
          if (r.pb === null || r.pb <= 0 || r.pb > maxPb) continue;
        }
        if (minRoe !== null && Number.isFinite(minRoe)) {
          if (r.roe === null || r.roe < minRoe) continue;
        }
        if (minDy !== null && Number.isFinite(minDy)) {
          if (r.dy === null || r.dy < minDy) continue;
        }
        if (minNi5y !== null && Number.isFinite(minNi5y)) {
          if (r.ni5y === null || r.ni5y < minNi5y) continue;
        }
        if (ui.onlyShariah && r.shariahOk !== true) continue;
        if (ui.onlyProf5y && !(r.profY5 !== null && r.profYTotal >= 3 && r.profY5 === r.profYTotal)) continue;
        list.push(r);
      }

      const key = ui.sortBy;
      const mult = ui.sortDir === "asc" ? 1 : -1;
      list.sort(function (a, b) {
        const av = a[key];
        const bv = b[key];
        const aOk = typeof av === "number" && Number.isFinite(av);
        const bOk = typeof bv === "number" && Number.isFinite(bv);
        if (aOk && bOk) {
          if (av !== bv) return (av - bv) * mult;
          return (b.mcap || 0) - (a.mcap || 0);
        }
        if (aOk) return -1;
        if (bOk) return 1;
        return (b.mcap || 0) - (a.mcap || 0);
      });
      return list;
    }

    function exportCsv(rows) {
      const cell = (window.ZGFormat && window.ZGFormat.csvCell) || function (v, isNum) {
        if (v === null || v === undefined || v === "") return "";
        if (isNum && typeof v === "number" && Number.isFinite(v)) return String(v);
        let s = String(v);
        if (/^[\t\r\n ]*[=+\-@]/.test(s) || /^[\t\r]/.test(s)) s = "'" + s;
        return '"' + s.replace(/"/g, '""') + '"';
      };
      const headers = ["Symbol", "Name", "Sector", "Score", "Price", "MarketCap", "PE", "PB", "ROE%", "ROIC%", "NetMargin%", "DivYield%", "Rev5YCAGR%", "NI5YCAGR%", "Debt/Mcap%", "Piotroski", "Graham", "AAOIFI"];
      const lines = [headers.map(function (h) { return cell(h, false); }).join(",")];
      for (let i = 0; i < rows.length; i += 1) {
        const r = rows[i];
        const cols = [
          cell(r.s, false),
          cell(isAr() ? r.n : r.ne, false),
          cell(isAr() ? r.secAr : r.secEn, false),
          cell(r.score, true), cell(r.p ?? "", true), cell(r.mcap ?? "", true), cell(r.pe ?? "", true), cell(r.pb ?? "", true),
          cell(r.roe ?? "", true), cell(r.roic ?? "", true), cell(r.nm ?? "", true), cell(r.dy ?? "", true),
          cell(r.rev5y ?? "", true), cell(r.ni5y ?? "", true), cell(r.debtToMcap ?? "", true), cell(r.piot ?? "", true),
          cell(r.graham ?? "", true), cell(r.shariahOk === true ? "PASS" : r.shariahOk === false ? "EXCEEDS" : "FIN_SECTOR", false),
        ];
        lines.push(cols.join(","));
      }
      const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      const safeMkt = String(ui.market || "saudi").replace(/[^A-Za-z0-9_-]/g, "");
      const safePreset = String(ui.preset || "all").replace(/[^A-Za-z0-9_-]/g, "");
      a.download = "zerogreed_screener_" + safeMkt + "_" + safePreset + ".csv";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    }

    function render() {
      const box = ctx.container;
      if (!box) return;
      clear(box);

      const wrap = el("div", "fscr-root");

      // 1) Strategy Presets Bar
      const presetsBar = el("div", "fscr-presets");
      for (let i = 0; i < STRATEGY_PRESETS.length; i += 1) {
        const p = STRATEGY_PRESETS[i];
        const b = el("button", "fin-pill" + (ui.preset === p.id ? " active" : ""), isAr() ? p.ar : p.en);
        b.type = "button";
        b.title = isAr() ? p.descAr : p.descEn;
        b.addEventListener("click", function () {
          ui.preset = p.id;
          ui.sortBy = p.sortBy;
          ui.sortDir = p.sortDir;
          render();
        });
        presetsBar.appendChild(b);
      }
      wrap.appendChild(presetsBar);

      const activePreset = STRATEGY_PRESETS.find(function (p) { return p.id === ui.preset; }) || STRATEGY_PRESETS[0];
      wrap.appendChild(el("div", "fscr-preset-desc", isAr() ? activePreset.descAr : activePreset.descEn));

      // 2) Custom Filters Toolbar
      const filtersBar = el("div", "fscr-filters");

      function field(control, caption, cls) {
        const label = el("label", "fscr-field " + cls);
        label.appendChild(el("span", "fscr-caption", caption));
        label.appendChild(control);
        filtersBar.appendChild(label);
      }

      // Market selector
      const mktSel = document.createElement("select");
      mktSel.className = "ctrl-select";
      mktSel.setAttribute("aria-label", L("السوق", "Market"));
      [["saudi", L("السوق السعودي (تاسي)", "Saudi Market (TASI)")], ["us", L("السوق الأمريكي (Top 420)", "US Large-Cap (Top 420)")]].forEach(function (opt) {
        const o = document.createElement("option");
        o.value = opt[0];
        o.textContent = opt[1];
        if (ui.market === opt[0]) o.selected = true;
        mktSel.appendChild(o);
      });
      mktSel.addEventListener("change", function () {
        ui.sector = "all";
        loadMarket(mktSel.value, false);
      });
      field(mktSel, mktSel.getAttribute("aria-label"), "fscr-pick");

      // Sector selector
      const secSel = document.createElement("select");
      secSel.className = "ctrl-select";
      secSel.setAttribute("aria-label", L("القطاع", "Sector"));
      const secSet = new Set();
      for (let i = 0; i < ui.rows.length; i += 1) {
        const r = ui.rows[i];
        if (ui.market === "saudi" && ui.onlyTasiCatalog && !r.inCatalog) continue;
        const sv = isAr() ? (r.secAr || r.secEn) : (r.secEn || r.secAr);
        if (sv) secSet.add(sv);
      }
      const allSecOpt = document.createElement("option");
      allSecOpt.value = "all";
      allSecOpt.textContent = L("كل القطاعات", "All Sectors");
      secSel.appendChild(allSecOpt);
      Array.from(secSet).sort().forEach(function (sv) {
        const o = document.createElement("option");
        o.value = sv;
        o.textContent = sv;
        if (ui.sector === sv) o.selected = true;
        secSel.appendChild(o);
      });
      secSel.addEventListener("change", function () { ui.sector = secSel.value; render(); });
      field(secSel, secSel.getAttribute("aria-label"), "fscr-pick");

      // Search box
      const srch = document.createElement("input");
      srch.type = "search";
      srch.className = "field-input compact-input fscr-search";
      srch.placeholder = L("ابحث بالرمز أو الاسم...", "Search ticker or name...");
      srch.value = ui.search;
      srch.addEventListener("input", function () { ui.search = srch.value; renderTableOnly(); });
      field(srch, L("البحث", "Search"), "fscr-query");

      // Numeric quick filter inputs
      const addNumInput = function (prop, placeholder, widthCls) {
        const inp = document.createElement("input");
        inp.type = "number";
        inp.step = "any";
        inp.className = "field-input compact-input num fscr-num-inp " + (widthCls || "");
        inp.placeholder = "—";
        inp.inputMode = "decimal";
        inp.value = ui[prop];
        inp.addEventListener("input", function () { ui[prop] = inp.value; renderTableOnly(); });
        field(inp, placeholder, "fscr-number");
      };
      addNumInput("maxPe", L("أقصى P/E", "Max P/E"));
      addNumInput("maxPb", L("أقصى P/B", "Max P/B"));
      addNumInput("minRoe", L("أدنى ROE%", "Min ROE%"));
      addNumInput("minDy", L("أدنى توزيع%", "Min Yield%"));
      addNumInput("minNi5y", L("أدنى نمو 5س%", "Min 5Y%"));

      // Toggle chips
      const shBtn = el("button", "fin-toggle-chip" + (ui.onlyShariah ? " active" : ""), L("ضوابط AAOIFI", "AAOIFI ≤ 30%"));
      shBtn.type = "button";
      shBtn.addEventListener("click", function () { ui.onlyShariah = !ui.onlyShariah; render(); });
      filtersBar.appendChild(shBtn);

      const prBtn = el("button", "fin-toggle-chip" + (ui.onlyProf5y ? " active" : ""), L("5/5 ربحية", "5/5 Profitable"));
      prBtn.type = "button";
      prBtn.addEventListener("click", function () { ui.onlyProf5y = !ui.onlyProf5y; render(); });
      filtersBar.appendChild(prBtn);

      if (ui.market === "saudi") {
        const nomuBtn = el("button", "fin-toggle-chip" + (!ui.onlyTasiCatalog ? " active" : ""), L("تضمين نمو", "Include Nomu"));
        nomuBtn.type = "button";
        nomuBtn.addEventListener("click", function () { ui.onlyTasiCatalog = !ui.onlyTasiCatalog; render(); });
        filtersBar.appendChild(nomuBtn);
      }

      const resetBtn = el("button", "icon-text-btn compact-btn", L("إعادة ضبط", "Reset"));
      resetBtn.type = "button";
      resetBtn.addEventListener("click", function () {
        ui.preset = "all"; ui.sector = "all"; ui.search = "";
        ui.maxPe = ""; ui.maxPb = ""; ui.minRoe = ""; ui.minDy = ""; ui.minNi5y = "";
        ui.onlyShariah = false; ui.onlyProf5y = false;
        ui.sortBy = "score"; ui.sortDir = "desc";
        render();
      });
      filtersBar.appendChild(resetBtn);

      const csvBtn = el("button", "icon-text-btn compact-btn", L("تصدير CSV", "Export CSV"));
      csvBtn.type = "button";
      csvBtn.addEventListener("click", function () { exportCsv(getFilteredRows()); });
      filtersBar.appendChild(csvBtn);

      wrap.appendChild(filtersBar);

      // 3) Loading / Error / Table Body
      const bodySlot = el("div", "fscr-body-slot");
      wrap.appendChild(bodySlot);

      function renderTableOnly() {
        clear(bodySlot);
        if (ui.loading) {
          const sk = el("div", "fin-loading-box");
          sk.appendChild(el("div", "fin-spinner"));
          sk.appendChild(el("strong", "", L("جارٍ جلب البيانات المالية لجميع شركات السوق...", "Fetching market-wide fundamentals snapshot...")));
          bodySlot.appendChild(sk);
          return;
        }
        if (ui.error) {
          const eb = el("div", "fin-empty-state");
          eb.appendChild(el("h3", "", L("تعذّر تحميل بيانات الماسح المالي حالياً", "Unable to load fundamental screener right now")));
          eb.appendChild(el("p", "fin-muted", ui.error));
          const retry = el("button", "primary-btn compact-btn", L("إعادة المحاولة", "Retry"));
          retry.type = "button";
          retry.addEventListener("click", function () { loadMarket(ui.market, true); });
          eb.appendChild(retry);
          bodySlot.appendChild(eb);
          return;
        }

        const matched = getFilteredRows();
        const cur = ui.market === "saudi" ? "SAR" : "USD";
        const totalPool = ui.market === "saudi" && ui.onlyTasiCatalog
          ? ui.rows.filter(function (x) { return x.inCatalog; }).length
          : ui.rows.length;

        // Summary KPI bar
        const stats = el("div", "fscr-stats-bar");
        const addStat = function (k, v, cls) {
          const s = el("div", "fscr-stat-pill");
          s.appendChild(el("span", "", k));
          const st = el("strong", cls || "");
          st.appendChild(ltr(v));
          s.appendChild(st);
          stats.appendChild(s);
        };
        const medPe = median(matched.map(function (r) { return r.pe > 0 && r.pe < 120 ? r.pe : null; }));
        const medRoe = median(matched.map(function (r) { return r.roe; }));
        const medDy = median(matched.map(function (r) { return r.dy > 0 ? r.dy : null; }));
        addStat(L("الشركات المطابقة:", "Matched:"), matched.length + " / " + totalPool);
        addStat(L("وسيط P/E:", "Median P/E:"), medPe !== null ? medPe.toFixed(1) + "x" : "—");
        addStat(L("وسيط ROE:", "Median ROE:"), medRoe !== null ? medRoe.toFixed(1) + "%" : "—", medRoe >= 12 ? "c-up" : "");
        addStat(L("وسيط التوزيعات:", "Median Yield:"), medDy !== null ? medDy.toFixed(2) + "%" : "—", medDy >= 3.5 ? "c-up" : "");
        bodySlot.appendChild(stats);

        const tw = el("div", "fin-table-wrap fscr-table-wrap");
        const tbl = el("table", "fin-table fscr-table");
        const thead = el("thead");
        const hr = el("tr");

        const COLS = [
          { key: null, ar: "السهم والقطاع", en: "Company & Sector", num: false },
          { key: "score", ar: "القوة", en: "Score", num: true },
          { key: "p", ar: "السعر", en: "Price", num: true },
          { key: "mcap", ar: "القيمة السوقية", en: "Market Cap", num: true },
          { key: "pe", ar: "P/E", en: "P/E", num: true },
          { key: "pb", ar: "P/B", en: "P/B", num: true },
          { key: "roe", ar: "ROE %", en: "ROE %", num: true },
          { key: "roic", ar: "ROIC %", en: "ROIC %", num: true },
          { key: "dy", ar: "التوزيعات", en: "Yield", num: true },
          { key: "ni5y", ar: "نمو 5س", en: "5Y NI", num: true },
          { key: "debtToMcap", ar: "الديون/السوقية", en: "Debt/Mcap", num: true },
          { key: "piot", ar: "بيوتروسكي", en: "Piotroski", num: true },
          { key: null, ar: "فتح", en: "Open", num: false },
        ];

        for (let i = 0; i < COLS.length; i += 1) {
          const c = COLS[i];
          const th = el("th", (c.num ? "num " : "") + (c.key ? "fscr-sortable" : "") + (ui.sortBy === c.key ? " is-sorted" : ""));
          const label = (isAr() ? c.ar : c.en) + (ui.sortBy === c.key ? (ui.sortDir === "asc" ? " ▲" : " ▼") : "");
          th.textContent = label;
          if (c.key) {
            th.addEventListener("click", function () {
              if (ui.sortBy === c.key) ui.sortDir = ui.sortDir === "desc" ? "asc" : "desc";
              else { ui.sortBy = c.key; ui.sortDir = (c.key === "pe" || c.key === "pb" || c.key === "debtToMcap") ? "asc" : "desc"; }
              renderTableOnly();
            });
          }
          hr.appendChild(th);
        }
        thead.appendChild(hr);
        tbl.appendChild(thead);

        const tbody = el("tbody");
        if (!matched.length) {
          const tr0 = el("tr");
          const td0 = el("td", "empty-cell", L("لا توجد شركات تطابق جميع الشروط المحددة — جرّب تخفيف أحد الفلاتر.", "No companies match all active filters — try loosening one filter."));
          td0.colSpan = COLS.length;
          tr0.appendChild(td0);
          tbody.appendChild(tr0);
        } else {
          const maxShow = Math.min(matched.length, 260);
          const frag = document.createDocumentFragment();
          for (let i = 0; i < maxShow; i += 1) {
            const r = matched[i];
            const tr = el("tr", "fscr-row");
            tr.addEventListener("click", function () {
              if (ctx.onOpenFinancials) ctx.onOpenFinancials(r.s, r.m);
            });

            // Symbol & Sector
            const tdSym = el("td", "fscr-sym-cell");
            const topL = el("div", "fscr-sym-top");
            topL.appendChild(el("strong", "num", r.s));
            topL.appendChild(el("span", "fscr-name", isAr() ? r.n : r.ne));
            if (r.shariahOk === true) {
              const shTag = el("span", "fscr-sh-dot", "AAOIFI");
              shTag.title = L("الديون ضمن ضوابط 30% التقديرية", "Debt ratios within 30% quantitative limit");
              topL.appendChild(shTag);
            }
            tdSym.appendChild(topL);
            const secTxt = isAr() ? (r.secAr || r.secEn) : (r.secEn || r.secAr);
            if (secTxt) tdSym.appendChild(el("small", "fscr-sec-sub", secTxt));
            tr.appendChild(tdSym);

            // Score badge
            const sg = scoreGrade(r.score);
            const tdSc = el("td", "num");
            const scPill = el("span", "fin-status-pill fscr-score-pill " + sg.cls);
            scPill.appendChild(ltr(r.score + " " + sg.grade));
            tdSc.appendChild(scPill);
            tr.appendChild(tdSc);

            // Price + change
            const tdP = el("td", "num");
            tdP.appendChild(ltr(r.p !== null ? r.p.toFixed(2) : "—"));
            if (r.cp !== null) {
              const cpEl = el("div", "fscr-sub-num " + (r.cp > 0 ? "c-up" : r.cp < 0 ? "c-down" : ""));
              cpEl.appendChild(ltr((r.cp > 0 ? "+" : "") + r.cp.toFixed(2) + "%"));
              tdP.appendChild(cpEl);
            }
            tr.appendChild(tdP);

            // Market Cap
            const tdMc = el("td", "num");
            tdMc.appendChild(ltr(fmtCompactMoney(r.mcap, cur, isAr())));
            tr.appendChild(tdMc);

            // P/E
            const tdPe = el("td", "num");
            if (r.pe !== null && r.pe > 0) {
              tdPe.appendChild(ltr(r.pe.toFixed(1) + "x", r.pe <= 13 ? "c-up" : r.pe >= 35 ? "c-down" : ""));
            } else {
              tdPe.textContent = "—";
            }
            tr.appendChild(tdPe);

            // P/B
            const tdPb = el("td", "num");
            if (r.pb !== null && r.pb > 0) {
              tdPb.appendChild(ltr(r.pb.toFixed(2) + "x", r.pb <= 1.15 ? "c-up" : ""));
            } else {
              tdPb.textContent = "—";
            }
            tr.appendChild(tdPb);

            // ROE
            const tdRoe = el("td", "num");
            if (r.roe !== null) {
              tdRoe.appendChild(ltr(r.roe.toFixed(1) + "%", r.roe >= 15 ? "c-up" : r.roe < 0 ? "c-down" : ""));
            } else {
              tdRoe.textContent = "—";
            }
            tr.appendChild(tdRoe);

            // ROIC
            const tdRoic = el("td", "num");
            if (r.roic !== null) {
              tdRoic.appendChild(ltr(r.roic.toFixed(1) + "%", r.roic >= 12 ? "c-up" : r.roic < 0 ? "c-down" : ""));
            } else {
              tdRoic.textContent = "—";
            }
            tr.appendChild(tdRoic);

            // Dividend Yield
            const tdDy = el("td", "num");
            if (r.dy !== null && r.dy > 0) {
              tdDy.appendChild(ltr(r.dy.toFixed(2) + "%", r.dy >= 4 ? "c-up" : ""));
            } else {
              tdDy.textContent = "—";
            }
            tr.appendChild(tdDy);

            // 5Y Net Income CAGR
            const tdNi5 = el("td", "num");
            if (r.ni5y !== null) {
              tdNi5.appendChild(ltr((r.ni5y > 0 ? "+" : "") + r.ni5y.toFixed(1) + "%", r.ni5y >= 10 ? "c-up" : r.ni5y < 0 ? "c-down" : ""));
            } else {
              tdNi5.textContent = "—";
            }
            tr.appendChild(tdNi5);

            // Debt/Mcap
            const tdDm = el("td", "num");
            if (r.type === "bank" || r.type === "insurance") {
              tdDm.textContent = L("مالي", "Fin.");
              tdDm.classList.add("fin-muted-val");
            } else if (r.debtToMcap !== null) {
              tdDm.appendChild(ltr(r.debtToMcap.toFixed(1) + "%", r.debtToMcap <= 30 ? "c-up" : "c-down"));
            } else {
              tdDm.textContent = "—";
            }
            tr.appendChild(tdDm);

            // Piotroski
            const tdPiot = el("td", "num");
            if (r.piot !== null) {
              tdPiot.appendChild(ltr(r.piot + "/9", r.piot >= 7 ? "c-up" : r.piot <= 3 ? "c-down" : ""));
            } else {
              tdPiot.textContent = "—";
            }
            tr.appendChild(tdPiot);

            // Quick Actions
            const tdAct = el("td", "fscr-act-cell");
            const bFin = el("button", "fscr-act-btn is-primary", L("المالي", "Fin"));
            bFin.type = "button";
            bFin.addEventListener("click", function (ev) {
              ev.stopPropagation();
              if (ctx.onOpenFinancials) ctx.onOpenFinancials(r.s, r.m);
            });
            const bCh = el("button", "fscr-act-btn", L("الشارت", "Chart"));
            bCh.type = "button";
            bCh.addEventListener("click", function (ev) {
              ev.stopPropagation();
              if (ctx.onOpenChart) ctx.onOpenChart(r.s, r.m);
            });
            tdAct.appendChild(bFin);
            tdAct.appendChild(bCh);
            tr.appendChild(tdAct);

            frag.appendChild(tr);
          }
          tbody.appendChild(frag);
        }
        tbl.appendChild(tbody);
        tw.appendChild(tbl);
        bodySlot.appendChild(tw);

        // Compliant bottom-right disclaimer
        const disc = el("div", "fscr-disclaimer", L(
          "إخلاء مسؤولية: نتائج الماسح المالي ودرجة القوة وفحص AAOIFI حسابات رياضية آلية لأغراض الفحص التعليمي والمعلوماتي فقط وليست توصية استثمارية.",
          "Disclaimer: Screener results, composite scores, and AAOIFI ratios are automated educational calculations only — not investment advice."
        ));
        bodySlot.appendChild(disc);
      }

      ui.updateTable = renderTableOnly;
      renderTableOnly();
      box.appendChild(wrap);
    }

    return {
      open: function (market) {
        const mkt = market === "us" ? "us" : "saudi";
        if (!ui.rows.length || ui.market !== mkt) loadMarket(mkt, false);
        else {
          if (ui.raw) ui.rows = enrichMarketRows(ui.raw.rows || [], ctx.getSymbols(), mkt);
          render();
        }
      },
      onQuotesChanged: function () {
        if (!ui.raw || ui.loading || !ui.updateTable) return;
        ui.rows = enrichMarketRows(ui.raw.rows || [], ctx.getSymbols(), ui.market);
        ui.updateTable();
      },
      refresh: function () { loadMarket(ui.market, true); },
      render: render,
    };
  }

  window.ZGFundamentalScreener = { create: createFundamentalScreener };
})();
