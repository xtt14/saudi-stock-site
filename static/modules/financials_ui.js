/* ZeroGreed Full-Page Financials Terminal & Interactive Charts (CSP-Safe Pure DOM/SVG)
 * Connects to Cloudflare Worker /api/financials + window.ZGFinancialEngine + window.ZGCache.
 */
(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const FIN_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12h SWR browser cache (live price overlaid real-time)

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
    b.dir = "ltr";
    b.className = "fin-ltr num" + (cls ? " " + cls : "");
    b.textContent = String(text === undefined || text === null ? "" : text);
    return b;
  }

  function fmtAxisCompact(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return "";
    const abs = Math.abs(n);
    const sign = n < 0 ? "-" : "";
    if (abs >= 1e12) return sign + (abs / 1e12).toFixed(abs >= 1e13 ? 1 : 2) + "T";
    if (abs >= 1e9) return sign + (abs / 1e9).toFixed(abs >= 1e11 ? 0 : 1) + "B";
    if (abs >= 1e6) return sign + (abs / 1e6).toFixed(abs >= 1e8 ? 0 : 1) + "M";
    if (abs >= 1e3) return sign + (abs / 1e3).toFixed(0) + "K";
    return sign + (abs === 0 ? "0" : abs.toFixed(abs < 10 ? 1 : 0));
  }

  function fmtDivFreq(raw, isArabic) {
    const s = String(raw || "").trim().toLowerCase();
    if (!s) return "";
    if (!isArabic) return String(raw);
    if (s.includes("quarter")) return "ربع سنوي";
    if (s.includes("semi")) return "نصف سنوي";
    if (s.includes("annual") || s.includes("year")) return "سنوي";
    if (s.includes("month")) return "شهري";
    return String(raw);
  }

  function svgEl(tag, attrs, text) {
    const n = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      const keys = Object.keys(attrs);
      for (let i = 0; i < keys.length; i += 1) {
        if (attrs[keys[i]] !== undefined && attrs[keys[i]] !== null) {
          n.setAttribute(keys[i], String(attrs[keys[i]]));
        }
      }
    }
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }

  function num(v) {
    if (v === null || v === undefined || v === "" || typeof v === "boolean") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  function getApiBase() {
    const cfg = window.ZEROGREED_CONFIG;
    return String((cfg && cfg.liveUsApiUrl) || "https://zerogreed-alerts.zerogreed.workers.dev").replace(/\/+$/, "");
  }

  function createFinancialsController(ctx) {
    // ctx: { container, getLang, getTheme, getDict, getSymbols, getSelectedItem, onSelectSymbol, onBackToChart, onOpenQuickSearch }
    const ui = {
      active: false,
      symbol: "",
      market: "",
      seq: 0,
      tab: "overview",       // overview | valuation | statements | quality | dividends | compare
      chartPreset: "rev_ni", // rev_ni | eps_dps | cashflow | balance | multiples | margins
      chartFreq: "annual",   // annual | quarterly
      stmtKind: "income",    // income | balance | cashflow | ratios
      stmtFreq: "annual",    // annual | quarterly
      showYoY: true,
      showCommonSize: false,
      raw: null,
      analysis: null,
      dcfOverrides: {},
      dripState: { initialAmount: 100000, monthlyAdd: 2000, years: 10, divGrowthPct: 5, priceGrowthPct: 7, reinvest: true },
      peerSymbol: "",
      peerMarket: "",
      peerRaw: null,
      peerAnalysis: null,
      peerLoading: false,
      compareMode: "sector",
      sectorSortBy: "score",
      sectorSortDir: "desc",
      sectorMarket: "",
      sectorRows: null,
      sectorLoading: false,
      sectorError: "",
      loading: false,
      error: "",
    };

    const isAr = function () { return (ctx.getLang ? ctx.getLang() : "ar") !== "en"; };
    const L = function (ar, en) { return isAr() ? ar : en; };

    function fmtCompact(val, cur) {
      const n = num(val);
      if (n === null) return "—";
      const t = ctx.getDict ? ctx.getDict() : {};
      if (window.ZGFormat) {
        return cur ? window.ZGFormat.fmtFinMoney(n, cur, t, true) : window.ZGFormat.fmtCompactMetric(n, t);
      }
      return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
    }

    function fmtPrice(val, cur) {
      const n = num(val);
      if (n === null) return "—";
      const t = ctx.getDict ? ctx.getDict() : {};
      if (window.ZGFormat && cur) {
        return window.ZGFormat.fmtFinMoney(n, cur, t, false);
      }
      return n.toFixed(2);
    }

    function fmtPct(val, signed) {
      const n = num(val);
      if (n === null) return "—";
      return (signed && n > 0 ? "+" : "") + n.toFixed(2) + "%";
    }

    function fmtMult(val) {
      const n = num(val);
      if (n === null) return "—";
      return n.toFixed(2) + "x";
    }

    function getCompanyDisplayName(sym, raw) {
      const syms = ctx.getSymbols ? ctx.getSymbols() : [];
      const rec = syms.find(function (x) { return x.s === sym; });
      if (rec) {
        return isAr() ? (rec.n || rec.ne || sym) : (rec.ne || rec.n || sym);
      }
      return (raw && raw.profile && raw.profile.name) || sym;
    }

    function getSectorDisplay(sym, raw) {
      const syms = ctx.getSymbols ? ctx.getSymbols() : [];
      const rec = syms.find(function (x) { return x.s === sym; });
      if (rec) {
        const s = isAr() ? (rec.sec || rec.sece) : (rec.sece || rec.sec);
        if (s) return s;
      }
      return (raw && raw.profile && (raw.profile.sector || raw.profile.industry)) || "";
    }

    function companyTypeBadge(type) {
      if (type === "bank") return L("قطاع مصرفي (نموذج بنكي)", "Banking Model");
      if (type === "reit") return L("صندوق عقاري متداول (REIT)", "REIT Model");
      if (type === "insurance") return L("قطاع تأمين", "Insurance Model");
      return L("شركة تشغيلية", "Corporate Model");
    }

    async function fetchFinancialsData(symbol, market, forceRefresh) {
      const sym = String(symbol || "").trim().toUpperCase();
      const mkt = String(market || (/^\d{4,6}$/.test(sym) ? "saudi" : "us")).toLowerCase();
      const url = getApiBase() + "/api/financials?symbol=" + encodeURIComponent(sym) + "&market=" + encodeURIComponent(mkt);
      const cacheKey = "fin:v2:" + mkt + ":" + sym;

      if (!forceRefresh && window.ZGCache && typeof window.ZGCache.fetchJsonSWR === "function") {
        return window.ZGCache.fetchJsonSWR(url, cacheKey, { ttlMs: FIN_CACHE_TTL_MS });
      }
      const resp = await fetch(url, { cache: forceRefresh ? "no-cache" : "default" });
      if (!resp.ok) throw new Error("HTTP " + resp.status);
      const data = await resp.json();
      if (window.ZGCache && typeof window.ZGCache.setCached === "function" && data && data.ok) {
        window.ZGCache.setCached(cacheKey, data);
      }
      return data;
    }

    function recomputeAnalysis() {
      if (!ui.raw || !ui.raw.ok || ui.raw.unsupported || !window.ZGFinancialEngine) {
        ui.analysis = null;
        return;
      }
      const sel = ctx.getSelectedItem ? ctx.getSelectedItem() : null;
      const livePrice = sel && sel.s === ui.symbol && num(sel.lp) > 0 ? num(sel.lp) : null;
      ui.analysis = window.ZGFinancialEngine.analyze(ui.raw, {
        livePrice: livePrice,
        valuationInputs: ui.dcfOverrides,
      });
    }

    async function loadSymbol(item, forceRefresh) {
      if (!item || !item.s) return;
      const sym = String(item.s).trim().toUpperCase();
      const mkt = String(item.m || (/^\d{4,6}$/.test(sym) ? "saudi" : "us")).toLowerCase();
      if (!forceRefresh && sym === ui.symbol && mkt === ui.market && ui.raw && !ui.error) {
        recomputeAnalysis();
        render();
        return;
      }

      const token = (ui.seq += 1);
      ui.symbol = sym;
      ui.market = mkt;
      ui.loading = true;
      ui.error = "";
      ui.raw = null;
      ui.analysis = null;
      ui.dcfOverrides = {};
      ui.peerSymbol = "";
      ui.peerRaw = null;
      ui.peerAnalysis = null;
      render();

      try {
        const data = await fetchFinancialsData(sym, mkt, forceRefresh);
        if (token !== ui.seq) return;
        ui.raw = data;
        ui.loading = false;
        if (data && data.ok && !data.unsupported) {
          recomputeAnalysis();
          // Seed DRIP defaults from stock's real yield
          if (ui.analysis && ui.analysis.data && ui.analysis.data.snapshot) {
            const dy = num(ui.analysis.data.snapshot.dividendYield);
            ui.dripState.yieldPct = dy !== null && dy > 0 ? dy : 4.0;
          }
        }
        render();
      } catch (err) {
        if (token !== ui.seq) return;
        ui.loading = false;
        ui.error = (err && err.message) || "fetch_error";
        render();
      }
    }

    async function loadPeer(peerItem) {
      if (!peerItem || !peerItem.s) return;
      ui.peerSymbol = peerItem.s;
      ui.peerMarket = peerItem.m || (/^\d{4,6}$/.test(peerItem.s) ? "saudi" : "us");
      ui.peerLoading = true;
      ui.peerRaw = null;
      ui.peerAnalysis = null;
      render();
      try {
        const data = await fetchFinancialsData(ui.peerSymbol, ui.peerMarket, false);
        ui.peerRaw = data;
        ui.peerLoading = false;
        if (data && data.ok && !data.unsupported && window.ZGFinancialEngine) {
          const lp = num(peerItem.lp) > 0 ? num(peerItem.lp) : null;
          ui.peerAnalysis = window.ZGFinancialEngine.analyze(data, { livePrice: lp });
        }
        render();
      } catch (_) {
        ui.peerLoading = false;
        render();
      }
    }

    // =========================================================================
    // Custom High-DPI Interactive SVG Charts (Zero External Dependencies)
    // =========================================================================

    function buildScoreGaugeSvg(score, grade) {
      const size = 126;
      const cx = 63;
      const cy = 63;
      const r = 50;
      const circ = 2 * Math.PI * r;
      const pct = Math.max(0, Math.min(100, Number(score) || 0)) / 100;
      const dash = circ * pct;
      const color = score >= 70 ? "var(--up)" : score >= 50 ? "var(--star)" : "var(--down)";

      const svg = svgEl("svg", { viewBox: "0 0 " + size + " " + size, class: "fin-gauge-svg", dir: "ltr", "aria-label": "Score " + score });
      svg.appendChild(svgEl("circle", { cx: cx, cy: cy, r: r, fill: "none", stroke: "var(--border-strong)", "stroke-width": "9" }));
      const arc = svgEl("circle", {
        cx: cx, cy: cy, r: r, fill: "none", stroke: color, "stroke-width": "9",
        "stroke-linecap": "round",
        "stroke-dasharray": dash.toFixed(1) + " " + circ.toFixed(1),
        transform: "rotate(-90 " + cx + " " + cy + ")",
      });
      svg.appendChild(arc);
      svg.appendChild(svgEl("text", { x: cx, y: cy - 2, "text-anchor": "middle", class: "fin-gauge-num" }, String(score)));
      svg.appendChild(svgEl("text", { x: cx, y: cy + 17, "text-anchor": "middle", class: "fin-gauge-sub" }, grade + " · 100"));
      return svg;
    }

    function buildHistoryChart(analysis, preset, freq) {
      const wrap = el("div", "fin-chart-wrap");
      const rawList = freq === "quarterly"
        ? (analysis.data.quarterly || []).slice(0, 32)
        : (analysis.data.annual || []).slice(0, 20);
      // Chronological order (oldest -> newest left-to-right for clear financial timeline!)
      const rows = rawList.slice().reverse();
      const cur = analysis.data.currency;

      const PRESETS = {
        rev_ni: {
          bars: [
            { key: "revenue", label: L("الإيرادات", "Revenue"), color: "#2962ff" },
            { key: "netIncome", label: L("صافي الربح", "Net Income"), color: "#089981" },
          ],
          line: { key: "netMargin", label: L("هامش صافي الربح %", "Net Margin %"), color: "#f59e0b", suffix: "%" },
          isMoney: true,
        },
        eps_dps: {
          bars: [
            { key: "epsDiluted", label: L("ربحية السهم EPS", "Diluted EPS"), color: "#2962ff" },
            { key: "dps", label: L("التوزيعات DPS", "Dividend / Share"), color: "#089981" },
          ],
          line: null,
          isPerShare: true,
        },
        cashflow: {
          bars: [
            { key: "ocf", label: L("التدفق التشغيلي OCF", "Operating CF"), color: "#2962ff" },
            { key: "fcf", label: L("التدفق الحر FCF", "Free Cash Flow"), color: "#089981" },
          ],
          line: { key: "fcfMargin", label: L("هامش التدفق الحر %", "FCF Margin %"), color: "#f59e0b", suffix: "%" },
          isMoney: true,
        },
        balance: {
          bars: [
            { key: "assets", label: L("إجمالي الأصول", "Total Assets"), color: "#2962ff" },
            { key: "equity", label: L("حقوق المساهمين", "Total Equity"), color: "#089981" },
            { key: "debt", label: L("إجمالي الديون", "Total Debt"), color: "#f23645" },
          ],
          line: null,
          isMoney: true,
        },
        multiples: {
          bars: [
            { key: "pe", label: L("مكرر الربحية التاريخي P/E", "Historical P/E"), color: "#2962ff" },
          ],
          line: { key: "divYieldPct", label: L("عائد التوزيع التاريخي %", "Dividend Yield %"), color: "#089981", suffix: "%" },
          isMult: true,
        },
        margins: {
          bars: [
            { key: "grossMargin", label: L("هامش مجمل الربح %", "Gross Margin %"), color: "#2962ff" },
            { key: "operatingMargin", label: L("الهامش التشغيلي %", "Operating Margin %"), color: "#06b6d4" },
            { key: "netMargin", label: L("هامش صافي الربح %", "Net Margin %"), color: "#089981" },
          ],
          line: null,
          isPct: true,
        },
      };

      const cfg = PRESETS[preset] || PRESETS.rev_ni;
      const getVal = function (row, key) {
        if (key === "divYieldPct") {
          const dy = num(row.dividendYield);
          return dy !== null ? (Math.abs(dy) <= 1 ? dy * 100 : dy) : null;
        }
        return num(row[key]);
      };

      // Filter rows that have at least one value
      const pts = rows.filter(function (r) {
        for (let b = 0; b < cfg.bars.length; b += 1) {
          if (getVal(r, cfg.bars[b].key) !== null) return true;
        }
        if (cfg.line && getVal(r, cfg.line.key) !== null) return true;
        return false;
      });

      if (!pts.length) {
        wrap.appendChild(el("div", "fin-empty-chart", L("لا تتوفر بيانات كافية لهذا المخطط في هذه الفترة.", "No data available for this chart in the selected period.")));
        return wrap;
      }

      // Legend
      const legend = el("div", "fin-chart-legend");
      for (let b = 0; b < cfg.bars.length; b += 1) {
        const item = el("span", "fin-legend-item");
        const dot = el("i", "fin-legend-dot");
        dot.style.background = cfg.bars[b].color;
        item.appendChild(dot);
        item.appendChild(document.createTextNode(cfg.bars[b].label));
        legend.appendChild(item);
      }
      if (cfg.line) {
        const item = el("span", "fin-legend-item");
        const dot = el("i", "fin-legend-line");
        dot.style.background = cfg.line.color;
        item.appendChild(dot);
        item.appendChild(document.createTextNode(cfg.line.label));
        legend.appendChild(item);
      }
      wrap.appendChild(legend);

      // Compute Y bounds
      let minBar = 0;
      let maxBar = 0;
      for (let i = 0; i < pts.length; i += 1) {
        for (let b = 0; b < cfg.bars.length; b += 1) {
          const v = getVal(pts[i], cfg.bars[b].key);
          if (v !== null) {
            if (v > maxBar) maxBar = v;
            if (v < minBar) minBar = v;
          }
        }
      }
      if (maxBar === minBar) maxBar = minBar + 1;
      const padTop = (maxBar - minBar) * 0.12;
      maxBar += padTop;
      if (minBar < 0) minBar -= (maxBar - minBar) * 0.08;

      let minLine = Infinity;
      let maxLine = -Infinity;
      if (cfg.line) {
        for (let i = 0; i < pts.length; i += 1) {
          const lv = getVal(pts[i], cfg.line.key);
          if (lv !== null) {
            if (lv < minLine) minLine = lv;
            if (lv > maxLine) maxLine = lv;
          }
        }
        if (minLine === Infinity) { minLine = 0; maxLine = 100; }
        else if (maxLine === minLine) { minLine -= 5; maxLine += 5; }
        else { const lp = (maxLine - minLine) * 0.18; minLine -= lp; maxLine += lp; }
      }

      const W = 880;
      const H = 290;
      const padL = 68;
      const padR = cfg.line ? 54 : 20;
      const padT = 18;
      const padB = 34;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;

      const yBar = function (v) { return padT + plotH - ((v - minBar) / (maxBar - minBar)) * plotH; };
      const yLine = function (v) { return padT + plotH - ((v - minLine) / (maxLine - minLine)) * plotH; };
      const zeroY = yBar(0);

      const svgBox = el("div", "fin-svg-box");
      const tooltip = el("div", "fin-chart-tooltip hidden");
      svgBox.appendChild(tooltip);

      const svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, class: "fin-hist-svg", dir: "ltr" });

      // Horizontal grid lines (4 ticks)
      for (let g = 0; g <= 4; g += 1) {
        const val = minBar + ((maxBar - minBar) * g) / 4;
        const gy = yBar(val);
        svg.appendChild(svgEl("line", { x1: padL, y1: gy, x2: W - padR, y2: gy, class: "fin-grid-line" }));
        const lbl = cfg.isMoney ? fmtAxisCompact(val)
          : cfg.isPct ? val.toFixed(0) + "%"
          : cfg.isMult ? val.toFixed(1) + "x"
          : val.toFixed(2);
        svg.appendChild(svgEl("text", { x: padL - 10, y: gy + 4, "text-anchor": "end", class: "fin-axis-txt" }, lbl));
      }
      if (minBar < 0 && maxBar > 0) {
        svg.appendChild(svgEl("line", { x1: padL, y1: zeroY, x2: W - padR, y2: zeroY, class: "fin-zero-line" }));
      }
      if (cfg.line) {
        for (let g = 0; g <= 4; g += 2) {
          const lval = minLine + ((maxLine - minLine) * g) / 4;
          const ly = yLine(lval);
          svg.appendChild(svgEl("text", { x: W - padR + 8, y: ly + 4, "text-anchor": "start", class: "fin-axis-txt fin-axis-line" }, lval.toFixed(0) + (cfg.line.suffix || "")));
        }
      }

      const slotW = plotW / pts.length;
      const barCount = cfg.bars.length;
      const groupW = Math.min(slotW * 0.72, barCount * 22);
      const singleBarW = Math.max(3, (groupW - (barCount - 1) * 2) / barCount);
      const linePts = [];

      const fmtValCell = function (v) {
        if (v === null) return "—";
        if (cfg.isMoney) return fmtCompact(v, cur);
        if (cfg.isPct) return v.toFixed(2) + "%";
        if (cfg.isMult) return v.toFixed(2) + "x";
        return fmtPrice(v, cur);
      };

      const labelStep = pts.length > 18 ? Math.ceil(pts.length / 10) : pts.length > 11 ? 2 : 1;

      for (let i = 0; i < pts.length; i += 1) {
        const r = pts[i];
        const cx = padL + slotW * (i + 0.5);
        const startX = cx - groupW / 2;

        for (let b = 0; b < barCount; b += 1) {
          const v = getVal(r, cfg.bars[b].key);
          if (v === null) continue;
          const yTop = v >= 0 ? yBar(v) : zeroY;
          const yBot = v >= 0 ? zeroY : yBar(v);
          const bh = Math.max(1.5, Math.abs(yBot - yTop));
          const fill = v < 0 && cfg.bars[b].key === "netIncome" ? "#f23645" : cfg.bars[b].color;
          svg.appendChild(svgEl("rect", {
            x: (startX + b * (singleBarW + 2)).toFixed(1),
            y: yTop.toFixed(1),
            width: singleBarW.toFixed(1),
            height: bh.toFixed(1),
            rx: "2",
            fill: fill,
            opacity: "0.9",
          }));
        }

        if (cfg.line) {
          const lv = getVal(r, cfg.line.key);
          if (lv !== null) linePts.push({ x: cx, y: yLine(lv), v: lv });
        }

        if (i % labelStep === 0 || i === pts.length - 1) {
          svg.appendChild(svgEl("text", { x: cx, y: H - 10, "text-anchor": "middle", class: "fin-axis-txt" }, String(r.period)));
        }

        // Hover hit zone
        const hit = svgEl("rect", {
          x: (padL + slotW * i).toFixed(1),
          y: padT,
          width: slotW.toFixed(1),
          height: plotH,
          fill: "transparent",
          class: "fin-hit-bar",
        });
        hit.addEventListener("mouseenter", function () {
          clear(tooltip);
          tooltip.appendChild(el("div", "fin-tt-head", String(r.period) + (r.date && r.date !== r.period ? " (" + r.date + ")" : "")));
          for (let b = 0; b < barCount; b += 1) {
            const v = getVal(r, cfg.bars[b].key);
            const rowEl = el("div", "fin-tt-row");
            const dot = el("i", "fin-legend-dot");
            dot.style.background = cfg.bars[b].color;
            rowEl.appendChild(dot);
            rowEl.appendChild(el("span", "", cfg.bars[b].label + ":"));
            rowEl.appendChild(el("strong", "num", fmtValCell(v)));
            tooltip.appendChild(rowEl);
          }
          if (cfg.line) {
            const lv = getVal(r, cfg.line.key);
            const rowEl = el("div", "fin-tt-row");
            const dot = el("i", "fin-legend-dot");
            dot.style.background = cfg.line.color;
            rowEl.appendChild(dot);
            rowEl.appendChild(el("span", "", cfg.line.label + ":"));
            rowEl.appendChild(el("strong", "num", lv !== null ? lv.toFixed(2) + (cfg.line.suffix || "") : "—"));
            tooltip.appendChild(rowEl);
          }
          tooltip.classList.remove("hidden");
          const pctX = (cx / W) * 100;
          tooltip.style.left = pctX > 65 ? "auto" : Math.max(4, pctX) + "%";
          tooltip.style.right = pctX > 65 ? Math.max(4, 100 - pctX) + "%" : "auto";
        });
        svg.appendChild(hit);
      }

      if (cfg.line && linePts.length >= 2) {
        const dPath = linePts.map(function (p, idx) {
          return (idx === 0 ? "M" : "L") + p.x.toFixed(1) + "," + p.y.toFixed(1);
        }).join(" ");
        svg.appendChild(svgEl("path", { d: dPath, fill: "none", stroke: cfg.line.color, "stroke-width": "2.2", "stroke-linejoin": "round", "pointer-events": "none" }));
        for (let k = 0; k < linePts.length; k += 1) {
          svg.appendChild(svgEl("circle", { cx: linePts[k].x.toFixed(1), cy: linePts[k].y.toFixed(1), r: "2.8", fill: cfg.line.color, "pointer-events": "none" }));
        }
      }

      svgBox.addEventListener("mouseleave", function () {
        tooltip.classList.add("hidden");
      });
      svgBox.appendChild(svg);
      wrap.appendChild(svgBox);
      return wrap;
    }

    function buildFootballFieldSvg(val, cur) {
      const models = val.models || [];
      if (!models.length || !(val.price > 0)) return el("div", "fin-empty-chart", L("لا تتوفر نماذج تقييم كافية لهذا السهم.", "Insufficient data for valuation range."));

      const vals = models.map(function (m) { return m.fairValue; }).concat([val.price]);
      if (val.compositeFair) vals.push(val.compositeFair);
      const minV = Math.max(0, Math.min.apply(null, vals) * 0.82);
      const maxV = Math.max.apply(null, vals) * 1.08;
      const span = Math.max(1, maxV - minV);
      const pctOf = function (v) { return Math.max(1, Math.min(99, ((v - minV) / span) * 100)); };
      const pricePct = pctOf(val.price);

      const wrap = el("div", "fin-ff-grid");

      // Scale Header Row
      const scaleRow = el("div", "fin-ff-row fin-ff-head-row");
      scaleRow.appendChild(el("div", "fin-ff-col-name", L("استراتيجية التقييم", "Valuation Model")));
      const scaleTrack = el("div", "fin-ff-scale-track");
      scaleTrack.dir = "ltr";
      const priceTag = el("span", "fin-ff-price-pill");
      priceTag.appendChild(document.createTextNode(L("السعر: ", "Price: ")));
      priceTag.appendChild(ltr(val.price.toFixed(2)));
      priceTag.style.left = Math.max(12, Math.min(88, pricePct)).toFixed(1) + "%";
      scaleTrack.appendChild(priceTag);
      scaleRow.appendChild(scaleTrack);
      scaleRow.appendChild(el("div", "fin-ff-col-val", L("القيمة العادلة", "Fair Value")));
      wrap.appendChild(scaleRow);

      for (let i = 0; i < models.length; i += 1) {
        const m = models[i];
        const mPct = pctOf(m.fairValue);
        const isUp = m.fairValue >= val.price;

        const row = el("div", "fin-ff-row");
        const nameCol = el("div", "fin-ff-col-name");
        nameCol.appendChild(el("span", "", isAr() ? m.nameAr : m.nameEn));
        if (m.primary) nameCol.appendChild(el("span", "fin-tag-mini", L("أساسي", "Core")));
        row.appendChild(nameCol);

        const track = el("div", "fin-ff-track-box");
        track.dir = "ltr";
        if (val.lowFair && val.highFair && val.highFair > val.lowFair) {
          const band = el("div", "fin-ff-band");
          const b1 = pctOf(val.lowFair);
          const b2 = pctOf(val.highFair);
          band.style.left = b1.toFixed(2) + "%";
          band.style.width = Math.max(1, b2 - b1).toFixed(2) + "%";
          track.appendChild(band);
        }
        const bar = el("div", "fin-ff-bar " + (isUp ? "is-up" : "is-dn") + (m.primary ? " is-core" : ""));
        bar.style.left = Math.min(pricePct, mPct).toFixed(2) + "%";
        bar.style.width = Math.max(1.2, Math.abs(mPct - pricePct)).toFixed(2) + "%";
        track.appendChild(bar);

        const dot = el("div", "fin-ff-dot " + (isUp ? "is-up" : "is-dn"));
        dot.style.left = mPct.toFixed(2) + "%";
        track.appendChild(dot);

        const pLine = el("div", "fin-ff-price-line");
        pLine.style.left = pricePct.toFixed(2) + "%";
        track.appendChild(pLine);
        row.appendChild(track);

        const valCol = el("div", "fin-ff-col-val " + (isUp ? "c-up" : "c-down"));
        valCol.appendChild(ltr(fmtPrice(m.fairValue, cur)));
        valCol.appendChild(document.createTextNode(" "));
        valCol.appendChild(ltr("(" + (m.upsidePct > 0 ? "+" : "") + m.upsidePct + "%)", "fin-ff-pct"));
        row.appendChild(valCol);

        wrap.appendChild(row);
      }

      // Axis Footer
      const foot = el("div", "fin-ff-row fin-ff-foot-row");
      foot.appendChild(el("div", "fin-ff-col-name", ""));
      const ticks = el("div", "fin-ff-ticks");
      ticks.dir = "ltr";
      for (let g = 0; g <= 4; g += 1) {
        const tv = minV + (span * g) / 4;
        ticks.appendChild(el("span", "num", tv.toFixed(1)));
      }
      foot.appendChild(ticks);
      foot.appendChild(el("div", "fin-ff-col-val", ""));
      wrap.appendChild(foot);

      return wrap;
    }

    function buildDripSvg(sim, cur) {
      const yrs = sim.yearly || [];
      if (!yrs.length) return el("div");
      const W = 720;
      const H = 210;
      const padL = 68;
      const padR = 18;
      const padT = 16;
      const padB = 28;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const maxV = Math.max(1, sim.finalValue * 1.1);
      const yOf = function (v) { return padT + plotH - (v / maxV) * plotH; };
      const slot = plotW / yrs.length;
      const bw = Math.max(6, Math.min(24, slot * 0.65));

      const svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, class: "fin-hist-svg", dir: "ltr" });
      for (let g = 0; g <= 3; g += 1) {
        const tv = (maxV * g) / 3;
        const gy = yOf(tv);
        svg.appendChild(svgEl("line", { x1: padL, y1: gy, x2: W - padR, y2: gy, class: "fin-grid-line" }));
        svg.appendChild(svgEl("text", { x: padL - 10, y: gy + 4, "text-anchor": "end", class: "fin-axis-txt" }, fmtAxisCompact(tv)));
      }
      for (let i = 0; i < yrs.length; i += 1) {
        const y = yrs[i];
        const cx = padL + slot * (i + 0.5);
        const yTot = yOf(y.value);
        const yInv = yOf(y.invested);
        svg.appendChild(svgEl("rect", { x: cx - bw / 2, y: yTot, width: bw, height: Math.max(1, padT + plotH - yTot), rx: "2", fill: "#089981", opacity: "0.85" }));
        svg.appendChild(svgEl("rect", { x: cx - bw / 2, y: yInv, width: bw, height: Math.max(1, padT + plotH - yInv), rx: "2", fill: "#2962ff", opacity: "0.9" }));
        if (yrs.length <= 12 || i % 2 === 0 || i === yrs.length - 1) {
          svg.appendChild(svgEl("text", { x: cx, y: H - 8, "text-anchor": "middle", class: "fin-axis-txt" }, "Y" + y.year));
        }
      }
      return svg;
    }

    // =========================================================================
    // CSV Exporter for Financial Statements
    // =========================================================================
    function exportStatementCsv(title, periods, rowDefs) {
      const cell = (window.ZGFormat && window.ZGFormat.csvCell) || function (v, isNum) {
        if (v === null || v === undefined || v === "") return "";
        if (isNum && typeof v === "number" && Number.isFinite(v)) return String(v);
        let s = String(v);
        if (/^[\t\r\n ]*[=+\-@]/.test(s) || /^[\t\r]/.test(s)) s = "'" + s;
        return '"' + s.replace(/"/g, '""') + '"';
      };
      const headers = [L("البند المالي", "Line Item")].concat(periods.map(function (p) { return p.period; }));
      const lines = [headers.map(function (h) { return cell(h, false); }).join(",")];
      for (let i = 0; i < rowDefs.length; i += 1) {
        const rd = rowDefs[i];
        const cols = [cell(isAr() ? rd.ar : rd.en, false)];
        for (let j = 0; j < periods.length; j += 1) {
          const v = num(periods[j][rd.key]);
          cols.push(v !== null ? cell(v, true) : "");
        }
        lines.push(cols.join(","));
      }
      const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const safeSym = String(ui.symbol || "stock").replace(/[^A-Za-z0-9._-]/g, "");
      const safeTitle = String(title || "statement").replace(/[^A-Za-z0-9._-]/g, "");
      a.download = "zerogreed_" + safeSym + "_" + safeTitle + ".csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }

    // =========================================================================
    // Tab Renderers
    // =========================================================================

    function renderOverviewTab(analysis) {
      const root = el("div", "fin-tab-body");
      const data = analysis.data;
      const snap = data.snapshot || {};
      const prof = data.profile || {};
      const val = analysis.valuation;
      const sc = analysis.scorecard;
      const cur = data.currency;

      // 1) Top Executive Row: 5-Pillar Scorecard + Automated Reasoning Brief
      const execGrid = el("div", "fin-exec-grid");

      // Scorecard card
      const scCard = el("section", "fin-card fin-score-card");
      scCard.appendChild(el("h3", "fin-card-title", L("تقييم القوة المالية المركّب", "ZeroGreed Fundamental Score")));
      const scBody = el("div", "fin-score-body");
      scBody.appendChild(buildScoreGaugeSvg(sc.total, sc.grade));
      const pillarsWrap = el("div", "fin-pillars");
      for (let i = 0; i < sc.pillars.length; i += 1) {
        const p = sc.pillars[i];
        const row = el("div", "fin-pillar-row");
        const top = el("div", "fin-pillar-top");
        top.appendChild(el("span", "", isAr() ? p.labelAr : p.labelEn));
        top.appendChild(el("strong", "num", p.score + " / " + p.max));
        row.appendChild(top);
        const track = el("div", "fin-bar-track");
        const fill = el("div", "fin-bar-fill " + (p.score >= 14 ? "tone-up" : p.score >= 9 ? "tone-mid" : "tone-dn"));
        fill.style.width = Math.round((p.score / p.max) * 100) + "%";
        track.appendChild(fill);
        row.appendChild(track);
        pillarsWrap.appendChild(row);
      }
      scBody.appendChild(pillarsWrap);
      scCard.appendChild(scBody);
      execGrid.appendChild(scCard);

      // Automated Reasoning Thesis Card
      const reasonCard = el("section", "fin-card fin-reason-card");
      reasonCard.appendChild(el("h3", "fin-card-title", L("الاستدلال المالي التلقائي (نقاط القوة والمخاطر)", "Automated Financial Reasoning")));
      const reasonCols = el("div", "fin-reason-cols");

      const strCol = el("div", "fin-reason-col");
      strCol.appendChild(el("div", "fin-reason-head c-up", L("نقاط القوة والمزايا", "Key Strengths")));
      if (sc.strengths.length) {
        const ul = el("ul", "fin-reason-list");
        for (let i = 0; i < sc.strengths.length; i += 1) {
          ul.appendChild(el("li", "fin-reason-item is-pos", isAr() ? sc.strengths[i].ar : sc.strengths[i].en));
        }
        strCol.appendChild(ul);
      } else {
        strCol.appendChild(el("p", "fin-muted", L("لا توجد مزايا مالية بارزة حالياً بناءً على الأرقام المسجلة.", "No major fundamental tailwinds highlighted.")));
      }

      const riskCol = el("div", "fin-reason-col");
      riskCol.appendChild(el("div", "fin-reason-head c-down", L("المخاطر ونقاط الانتباه", "Risks & Watchpoints")));
      if (sc.risks.length) {
        const ul = el("ul", "fin-reason-list");
        for (let i = 0; i < sc.risks.length; i += 1) {
          ul.appendChild(el("li", "fin-reason-item is-neg", isAr() ? sc.risks[i].ar : sc.risks[i].en));
        }
        riskCol.appendChild(ul);
      } else {
        riskCol.appendChild(el("p", "fin-muted", L("المؤشرات الأساسية متوازنة دون إشارات خطر محاسبي أو ملاءة حرجة.", "Core ratios look balanced with no acute solvency or accounting red flags.")));
      }
      reasonCols.appendChild(strCol);
      reasonCols.appendChild(riskCol);
      reasonCard.appendChild(reasonCols);
      execGrid.appendChild(reasonCard);
      root.appendChild(execGrid);

      // 2) 8 Institutional KPI Strip (including IPO history & Fair Value)
      const kpiGrid = el("div", "fin-kpi-strip");
      const addKpi = function (label, valTxt, subPrefix, subLtr, tone) {
        const c = el("div", "fin-kpi-box");
        c.appendChild(el("span", "fin-kpi-lbl", label));
        const valEl = el("strong", "fin-kpi-val " + (tone || ""));
        valEl.appendChild(ltr(valTxt));
        c.appendChild(valEl);
        if (subPrefix || subLtr) {
          const sm = el("small", "fin-kpi-sub");
          if (subPrefix) sm.appendChild(document.createTextNode(subPrefix));
          if (subLtr) sm.appendChild(ltr(subLtr));
          c.appendChild(sm);
        }
        kpiGrid.appendChild(c);
      };
      addKpi(
        L("القيمة السوقية", "Market Cap"),
        fmtCompact(snap.marketCap, cur),
        snap.sharesOutstanding ? (L("عدد الأسهم: ", "Shares: ")) : "",
        snap.sharesOutstanding ? fmtCompact(snap.sharesOutstanding, null) : ""
      );
      addKpi(
        L("القيمة العادلة المركّبة", "Composite Fair Value"),
        val.compositeFair ? fmtPrice(val.compositeFair, cur) : "—",
        val.upsidePct !== null ? L("الفرق: ", "Diff: ") : "",
        val.upsidePct !== null ? ((val.upsidePct > 0 ? "+" : "") + val.upsidePct + "%") : "",
        val.upsidePct > 8 ? "c-up" : val.upsidePct < -10 ? "c-down" : ""
      );
      addKpi(
        L("مكرر الربحية (P/E)", "P/E Ratio (TTM)"),
        snap.pe > 0 ? fmtMult(snap.pe) : "—",
        val.historicalMedPe ? L("متوسط تاريخي: ", "Hist Median: ") : "",
        val.historicalMedPe ? (val.historicalMedPe + "x") : ""
      );
      addKpi(
        L("مضاعف القيمة الدفترية", "Price / Book"),
        snap.pb > 0 ? fmtMult(snap.pb) : "—",
        snap.bvps ? L("الدفترية: ", "BVPS: ") : "",
        snap.bvps ? fmtPrice(snap.bvps, cur) : ""
      );
      addKpi(
        data.companyType === "bank" ? L("العائد على الحقوق ROE", "Return on Equity") : L("العائد على رأس المال ROIC", "ROIC / ROE"),
        data.companyType === "bank" ? fmtPct(snap.roe) : (snap.roic !== null ? fmtPct(snap.roic) : fmtPct(snap.roe)),
        analysis.roicEva ? L("فارق تكلفة المال: ", "Spread: ") : "",
        analysis.roicEva ? ((analysis.roicEva.spread > 0 ? "+" : "") + analysis.roicEva.spread + "%") : "",
        (analysis.roicEva && analysis.roicEva.spread > 0) ? "c-up" : (analysis.roicEva && analysis.roicEva.spread < 0) ? "c-down" : ""
      );
      addKpi(
        L("عائد التوزيعات", "Dividend Yield"),
        snap.dividendYield > 0 ? fmtPct(snap.dividendYield) : "—",
        snap.continuousDivYears > 0 ? L("سجل متواصل: ", "Streak: ") : (snap.payoutRatio ? L("نسبة التوزيع: ", "Payout: ") : ""),
        snap.continuousDivYears > 0 ? (snap.continuousDivYears + " " + L("سنة", "yrs")) : (snap.payoutRatio ? (snap.payoutRatio + "%") : ""),
        snap.dividendYield >= 3.5 ? "c-up" : ""
      );
      addKpi(
        L("مقياس بيوتروسكي", "Piotroski F-Score"),
        analysis.piotroski ? (analysis.piotroski.score + " / " + analysis.piotroski.maxScore) : "—",
        analysis.solvency ? (analysis.solvency.mode === "altman_z" ? "Altman Z: " : L("الملاءة: ", "Solvency: ")) : "",
        analysis.solvency ? (analysis.solvency.mode === "altman_z" ? String(analysis.solvency.zScore) : (analysis.solvency.score + " / " + analysis.solvency.maxScore)) : "",
        analysis.piotroski && analysis.piotroski.normalized9 >= 7 ? "c-up" : analysis.piotroski && analysis.piotroski.normalized9 <= 3 ? "c-down" : ""
      );
      addKpi(
        L("تاريخ الإدراج / التغطية", "Listing & History"),
        prof.firstTradeDate || prof.ipoDate || (data.meta.spanFrom ? String(data.meta.spanFrom) : "—"),
        prof.ipoTotalReturnPct !== null ? L("العائد الكلي منذ الإدراج: ", "Total Return: ") : "",
        prof.ipoTotalReturnPct !== null
          ? ((prof.ipoTotalReturnPct > 0 ? "+" : "") + Math.round(prof.ipoTotalReturnPct) + "%")
          : ((data.meta.annualYears || 0) + " " + L("سنة مالية", "fiscal yrs")),
        prof.ipoTotalReturnPct > 0 ? "c-up" : ""
      );
      root.appendChild(kpiGrid);

      // 3) Full Historical Interactive Chart Since IPO
      const chartCard = el("section", "fin-card");
      const chartHead = el("div", "fin-card-head-row");
      chartHead.appendChild(el("h3", "fin-card-title", L("الأداء المالي التاريخي منذ الإدراج", "Historical Financial Trajectory Since IPO") + (data.meta.spanFrom ? (" (" + data.meta.spanFrom + " — " + data.meta.spanTo + ")") : "")));

      const chartCtrls = el("div", "fin-ctrl-row");
      const presetGroup = el("div", "fin-pill-tabs");
      const presetDefs = [
        ["rev_ni", L("الإيرادات والأرباح", "Revenue & Profit")],
        ["eps_dps", L("الربحية والتوزيعات", "EPS & DPS")],
        ["cashflow", L("التدفقات النقدية", "Cash Flow")],
        ["balance", L("الأصول والديون", "Balance Sheet")],
        ["multiples", L("المضاعفات التاريخية", "Historical P/E")],
        ["margins", L("الهوامش %", "Margins %")],
      ];
      for (let i = 0; i < presetDefs.length; i += 1) {
        const key = presetDefs[i][0];
        const btn = el("button", "fin-pill" + (ui.chartPreset === key ? " active" : ""), presetDefs[i][1]);
        btn.type = "button";
        btn.addEventListener("click", function () { ui.chartPreset = key; render(); });
        presetGroup.appendChild(btn);
      }
      chartCtrls.appendChild(presetGroup);

      const freqGroup = el("div", "seg-group");
      const bAnn = el("button", "seg-btn" + (ui.chartFreq === "annual" ? " active" : ""), L("سنوي (" + (data.meta.annualYears || 0) + ")", "Annual (" + (data.meta.annualYears || 0) + ")"));
      bAnn.type = "button";
      bAnn.addEventListener("click", function () { ui.chartFreq = "annual"; render(); });
      const bQtr = el("button", "seg-btn" + (ui.chartFreq === "quarterly" ? " active" : ""), L("ربع سنوي (" + (data.meta.quarterlyCount || 0) + ")", "Quarterly (" + (data.meta.quarterlyCount || 0) + ")"));
      bQtr.type = "button";
      bQtr.addEventListener("click", function () { ui.chartFreq = "quarterly"; render(); });
      freqGroup.appendChild(bAnn);
      freqGroup.appendChild(bQtr);
      chartCtrls.appendChild(freqGroup);

      chartHead.appendChild(chartCtrls);
      chartCard.appendChild(chartHead);
      chartCard.appendChild(buildHistoryChart(analysis, ui.chartPreset, ui.chartFreq));
      root.appendChild(chartCard);

      // 4) Multi-Horizon Compound Growth Matrix (1Y / 3Y / 5Y / 10Y / Since IPO)
      if (analysis.growth && analysis.growth.length) {
        const gCard = el("section", "fin-card");
        gCard.appendChild(el("h3", "fin-card-title", L("مصفوفة معدلات النمو السنوي المركب (CAGR) منذ الإدراج", "Multi-Horizon Compound Growth Rates (CAGR)")));
        const tblWrap = el("div", "fin-table-wrap");
        const tbl = el("table", "fin-table");
        const thead = el("thead");
        const hr = el("tr");
        [L("المؤشر المالي", "Metric"), L("سنة (1Y)", "1Y"), L("3 سنوات", "3Y CAGR"), L("5 سنوات", "5Y CAGR"), L("10 سنوات", "10Y CAGR"), L("منذ الإدراج (كامل الفترة)", "Since IPO (Max)")].forEach(function (h, idx) {
          hr.appendChild(el("th", idx > 0 ? "num" : "", h));
        });
        thead.appendChild(hr);
        tbl.appendChild(thead);

        const tbody = el("tbody");
        const fmtCagrCell = function (cell) {
          const td = el("td", "num");
          if (!cell) { td.textContent = "—"; return td; }
          if (cell.turnaround) { td.textContent = L("تحول للربحية", "Turnaround"); td.classList.add("c-up"); return td; }
          if (cell.turnedNegative) { td.textContent = L("تحول للخسارة", "Loss"); td.classList.add("c-down"); return td; }
          if (cell.pct === null) { td.textContent = "—"; return td; }
          td.textContent = (cell.pct > 0 ? "+" : "") + cell.pct.toFixed(1) + "%";
          if (cell.pct > 0) td.classList.add("c-up");
          else if (cell.pct < 0) td.classList.add("c-down");
          return td;
        };
        for (let i = 0; i < analysis.growth.length; i += 1) {
          const g = analysis.growth[i];
          const tr = el("tr");
          tr.appendChild(el("td", "fin-sticky-col", isAr() ? g.labelAr : g.labelEn));
          tr.appendChild(fmtCagrCell(g.y1));
          tr.appendChild(fmtCagrCell(g.y3));
          tr.appendChild(fmtCagrCell(g.y5));
          tr.appendChild(fmtCagrCell(g.y10));
          const maxTd = fmtCagrCell(g.max);
          if (g.maxSpan >= 2 && g.max) {
            maxTd.title = g.oldestYear + " → " + g.latestYear + " (" + g.maxSpan + "Y)";
          }
          tr.appendChild(maxTd);
          tbody.appendChild(tr);
        }
        tbl.appendChild(tbody);
        tblWrap.appendChild(tbl);
        gCard.appendChild(tblWrap);
        root.appendChild(gCard);
      }

      return root;
    }

    function renderValuationTab(analysis) {
      const root = el("div", "fin-tab-body");
      const data = analysis.data;
      const val = analysis.valuation;
      const wacc = analysis.wacc;
      const cur = data.currency;

      // 1) Composite Intrinsic Value & Margin of Safety Strip
      const hero = el("section", "fin-card fin-val-hero");
      const heroGrid = el("div", "fin-val-hero-grid");

      const addBox = function (lbl, big, subPrefix, subLtr, cls) {
        const b = el("div", "fin-val-stat");
        b.appendChild(el("span", "fin-kpi-lbl", lbl));
        const bigEl = el("strong", "fin-val-big " + (cls || ""));
        bigEl.appendChild(ltr(big));
        b.appendChild(bigEl);
        if (subPrefix || subLtr) {
          const sm = el("small", "fin-kpi-sub");
          if (subPrefix) sm.appendChild(document.createTextNode(subPrefix));
          if (subLtr) sm.appendChild(ltr(subLtr));
          b.appendChild(sm);
        }
        heroGrid.appendChild(b);
      };

      addBox(L("السعر السوقي الحالي", "Current Market Price"), fmtPrice(val.price, cur), "", data.symbol);
      addBox(
        L("متوسط القيمة العادلة المركّب", "Composite Fair Value"),
        val.compositeFair ? fmtPrice(val.compositeFair, cur) : "—",
        (val.lowFair && val.highFair) ? L("النطاق: ", "Range: ") : "",
        (val.lowFair && val.highFair) ? (fmtPrice(val.lowFair, cur) + " — " + fmtPrice(val.highFair, cur)) : "",
        val.upsidePct > 5 ? "c-up" : val.upsidePct < -10 ? "c-down" : ""
      );
      addBox(
        L("هامش الأمان (Margin of Safety)", "Margin of Safety"),
        val.marginOfSafetyPct !== null ? ((val.marginOfSafetyPct > 0 ? "+" : "") + val.marginOfSafetyPct + "%") : "—",
        val.upsidePct !== null ? L("فرصة الصعود/الهبوط: ", "Upside/Downside: ") : "",
        val.upsidePct !== null ? ((val.upsidePct > 0 ? "+" : "") + val.upsidePct + "%") : "",
        val.marginOfSafetyPct >= 15 ? "c-up" : val.marginOfSafetyPct < 0 ? "c-down" : ""
      );
      if (val.buyZones) {
        addBox(
          L("نطاقات القيمة بهامش أمان", "Margin of Safety Valuation Zones"),
          fmtPrice(val.buyZones.mos25, cur),
          "",
          "15%: " + val.buyZones.mos15 + " · 25%: " + val.buyZones.mos25 + " · 35%: " + val.buyZones.mos35,
          ""
        );
      }
      hero.appendChild(heroGrid);
      root.appendChild(hero);

      // 2) Football Field Valuation Chart + Models Table
      const ffCard = el("section", "fin-card");
      ffCard.appendChild(el("h3", "fin-card-title", L("ملعب التقييم المقارن (مقارنة جميع الاستراتيجيات المالية)", "Valuation Football Field — Multi-Strategy Comparison")));
      ffCard.appendChild(buildFootballFieldSvg(val, cur));

      if (val.models.length) {
        const tblWrap = el("div", "fin-table-wrap");
        const tbl = el("table", "fin-table");
        const thead = el("thead");
        const hr = el("tr");
        [L("استراتيجية التقييم", "Valuation Strategy"), L("القيمة العادلة", "Fair Value"), L("الفارق %", "Upside %"), L("الافتراضات المستخدمة", "Key Inputs"), L("المعادلة", "Formula")].forEach(function (h, i) {
          hr.appendChild(el("th", i === 1 || i === 2 ? "num" : "", h));
        });
        thead.appendChild(hr);
        tbl.appendChild(thead);
        const tbody = el("tbody");
        for (let i = 0; i < val.models.length; i += 1) {
          const m = val.models[i];
          const tr = el("tr");
          const nameTd = el("td", "fin-sticky-col");
          nameTd.appendChild(el("strong", "", isAr() ? m.nameAr : m.nameEn));
          if (m.primary) nameTd.appendChild(el("span", "fin-tag-mini", L("أساسي", "Core")));
          tr.appendChild(nameTd);
          tr.appendChild(el("td", "num fin-bold", fmtPrice(m.fairValue, cur)));
          const upTd = el("td", "num " + (m.upsidePct >= 0 ? "c-up" : "c-down"), m.upsidePct !== null ? ((m.upsidePct > 0 ? "+" : "") + m.upsidePct + "%") : "—");
          tr.appendChild(upTd);
          tr.appendChild(el("td", "fin-muted-cell", isAr() ? m.assumptionsAr : m.assumptionsEn));
          tr.appendChild(el("td", "fin-formula-cell", m.formula));
          tbody.appendChild(tr);
        }
        tbl.appendChild(tbody);
        tblWrap.appendChild(tbl);
        ffCard.appendChild(tblWrap);
      }
      root.appendChild(ffCard);

      // 3) Interactive DCF Lab + Reverse DCF + CAPM/WACC + 5x5 Sensitivity Matrix
      const labGrid = el("div", "fin-two-col");

      // Interactive DCF & Reverse DCF
      const dcfCard = el("section", "fin-card");
      const dcfHead = el("div", "fin-card-head-row");
      dcfHead.appendChild(el("h3", "fin-card-title", L("مختبر التدفقات النقدية المخصومة التفاعلي (DCF + Reverse DCF)", "Interactive DCF & Reverse-DCF Lab")));
      if (Object.keys(ui.dcfOverrides).length) {
        const resetBtn = el("button", "link-btn", L("إعادة ضبط الافتراضي", "Reset Defaults"));
        resetBtn.type = "button";
        resetBtn.addEventListener("click", function () {
          ui.dcfOverrides = {};
          recomputeAnalysis();
          render();
        });
        dcfHead.appendChild(resetBtn);
      }
      dcfCard.appendChild(dcfHead);

      if (val.dcfDetail && val.dcfInputs) {
        const slidersWrap = el("div", "fin-sliders");
        const addSlider = function (key, label, min, max, step, value, suffix) {
          const row = el("div", "fin-slider-row");
          const top = el("div", "fin-slider-top");
          top.appendChild(el("span", "", label));
          top.appendChild(el("strong", "num", value + suffix));
          row.appendChild(top);
          const inp = document.createElement("input");
          inp.type = "range";
          inp.className = "fin-range";
          inp.min = String(min);
          inp.max = String(max);
          inp.step = String(step);
          inp.value = String(value);
          inp.addEventListener("change", function () {
            ui.dcfOverrides[key] = Number(inp.value);
            recomputeAnalysis();
            render();
          });
          row.appendChild(inp);
          slidersWrap.appendChild(row);
        };
        addSlider("dcfGrowth", L("معدل نمو التدفق الحر (5 سنوات)", "5Y FCF Growth Rate"), -5, 30, 0.5, val.dcfInputs.growthPct, "%");
        addSlider("dcfWacc", L("معدل الخصم (WACC)", "Discount Rate (WACC)"), 5.5, 18, 0.25, val.dcfInputs.waccPct, "%");
        addSlider("dcfTerminal", L("معدل النمو النهائي الدائم (Terminal g)", "Terminal Growth Rate"), 0.5, 4.5, 0.25, val.dcfInputs.terminalPct, "%");
        dcfCard.appendChild(slidersWrap);

        // DCF Summary Stats
        const dcfSummary = el("div", "fin-mini-stats");
        const addMini = function (k, v) {
          const m = el("div", "fin-mini-stat");
          m.appendChild(el("span", "", k));
          m.appendChild(el("strong", "num", v));
          dcfSummary.appendChild(m);
        };
        addMini(L("التدفق الحر الأساسي", "Base FCF"), fmtCompact(val.dcfInputs.baseFcf, cur));
        addMini(L("القيمة العادلة (DCF)", "DCF Fair Value"), fmtPrice(val.dcfDetail.fairValue, cur));
        addMini(L("قيمة المنشأة EV", "Implied EV"), fmtCompact(val.dcfDetail.enterpriseVal, cur));
        addMini(L("وزن القيمة النهائية", "Terminal Weight"), val.dcfDetail.termSharePct + "%");
        dcfCard.appendChild(dcfSummary);

        // Reverse DCF Callout
        if (val.reverseDcf) {
          const rBox = el("div", "fin-callout " + (val.reverseDcf.gapPct > 4 ? "is-warn" : val.reverseDcf.gapPct < -2 ? "is-good" : ""));
          rBox.appendChild(el("strong", "", L("الاستدلال العكسي (Reverse DCF — ماذا يسعّر السوق الآن؟)", "Reverse DCF — Market-Implied Growth")));
          const msg = isAr()
            ? ("السعر الحالي (" + val.price + ") يفترض نمواً سنوياً للتدفق النقدي الحر بنسبة " + val.reverseDcf.impliedGrowthPct + "% لمدة 5 سنوات، مقارنة بمتوسط النمو التاريخي للشركة (" + val.reverseDcf.historicalGrowthPct + "%). " + (val.reverseDcf.gapPct > 4 ? "السوق يراهن على تسارع نمو أعلى من التاريخي." : val.reverseDcf.gapPct < -2 ? "التسعير الحالي متحفظ جداً مقارنة بالأداء التاريخي." : "توقعات السوق قريبة من الأداء التاريخي للشركة."))
            : ("Today's price (" + val.price + ") prices in " + val.reverseDcf.impliedGrowthPct + "% annual FCF growth over 5 years vs historical " + val.reverseDcf.historicalGrowthPct + "%. " + (val.reverseDcf.gapPct > 4 ? "Market expects notable acceleration." : val.reverseDcf.gapPct < -2 ? "Market expectations look conservative." : "Priced close to historical pace."));
          rBox.appendChild(el("p", "", msg));
          dcfCard.appendChild(rBox);
        }
      } else {
        dcfCard.appendChild(el("p", "fin-muted", data.companyType === "bank"
          ? L("للمصارف: لا يُستخدم نموذج DCF الصناعي لأن الودائع والقروض تمثل رأس المال العامل؛ يُعتمد بدلاً منه على نموذج الدخل المتبقي (2-Stage Excess Return) ونموذج خصم التوزيعات (DDM) الظاهرين أعلاه.", "For Banks: Corporate FCFF DCF is structurally unsuitable because deposits and loans are working capital; rely on the 2-Stage Residual Income and DDM models above.")
          : L("التدفق النقدي الحر الحالي سالب أو غير متاح لحساب DCF — راجع التقييم عبر المضاعفات التاريخية والقيمة الدفترية.", "Free Cash Flow is negative or unavailable for DCF; review historical multiples and asset-based valuation.")));
      }
      labGrid.appendChild(dcfCard);

      // CAPM / WACC Breakdown Card
      const waccCard = el("section", "fin-card");
      waccCard.appendChild(el("h3", "fin-card-title", L("حساب تكلفة رأس المال (CAPM & WACC)", "Cost of Capital Derivation (CAPM & WACC)")));
      const wList = el("div", "fin-kv-list");
      const addKv = function (k, v) {
        const r = el("div", "fin-kv-row");
        r.appendChild(el("span", "", k));
        r.appendChild(el("strong", "num", v));
        wList.appendChild(r);
      };
      addKv(L("العائد الخالي من المخاطر (Rf)", "Risk-Free Rate (Rf)"), wacc.rf + "%");
      addKv(L("علاوة مخاطر السوق (ERP)", "Equity Risk Premium (ERP)"), wacc.erp + "%");
      addKv(L("معامل التذبذب (Beta)", "Beta (5Y / 3Y / 1Y)"), String(wacc.beta));
      addKv(L("تكلفة حقوق الملكية (Ke = Rf + β×ERP)", "Cost of Equity (Ke)"), wacc.ke + "%");
      if (data.companyType !== "bank") {
        addKv(L("تكلفة الدين قبل الضريبة (Kd)", "Pre-Tax Cost of Debt (Kd)"), wacc.kd + "%");
        addKv(L("معدل الزكاة / الضريبة الفعلي", "Effective Tax / Zakat Rate"), wacc.taxRate + "%");
        addKv(L("هيكل رأس المال (ملكية / دين)", "Capital Structure (Equity / Debt)"), wacc.equityWeight + "% / " + wacc.debtWeight + "%");
      }
      addKv(L("متوسط تكلفة رأس المال (WACC)", "Weighted Avg Cost of Capital (WACC)"), wacc.wacc + "%");
      waccCard.appendChild(wList);
      labGrid.appendChild(waccCard);
      root.appendChild(labGrid);

      // 4) 5x5 Sensitivity Heatmap Matrix (WACC x Terminal Growth)
      if (val.sensitivity) {
        const sCard = el("section", "fin-card");
        sCard.appendChild(el("h3", "fin-card-title", L("مصفوفة الحساسية (WACC × معدل النمو النهائي)", "DCF Sensitivity Matrix (WACC × Terminal Growth)")));
        const tblWrap = el("div", "fin-table-wrap");
        const tbl = el("table", "fin-table fin-sens-table");
        const thead = el("thead");
        const hr = el("tr");
        hr.appendChild(el("th", "", "WACC \\ Terminal g"));
        for (let c = 0; c < val.sensitivity.termSteps.length; c += 1) {
          hr.appendChild(el("th", "num", val.sensitivity.termSteps[c] + "%"));
        }
        thead.appendChild(hr);
        tbl.appendChild(thead);
        const tbody = el("tbody");
        for (let r = 0; r < val.sensitivity.matrix.length; r += 1) {
          const tr = el("tr");
          tr.appendChild(el("td", "fin-bold num", val.sensitivity.waccSteps[r] + "%"));
          for (let c = 0; c < val.sensitivity.matrix[r].length; c += 1) {
            const cell = val.sensitivity.matrix[r][c];
            const td = el("td", "num fin-sens-cell" + (cell.isCenter ? " is-center" : ""));
            if (cell.fairValue !== null) {
              if (cell.upsidePct >= 15) td.classList.add("sens-up-2");
              else if (cell.upsidePct >= 0) td.classList.add("sens-up-1");
              else if (cell.upsidePct <= -15) td.classList.add("sens-dn-2");
              else td.classList.add("sens-dn-1");
              td.appendChild(el("div", "fin-sens-val", cell.fairValue.toFixed(2)));
              td.appendChild(el("small", "fin-sens-pct", (cell.upsidePct > 0 ? "+" : "") + cell.upsidePct + "%"));
            } else {
              td.textContent = "—";
            }
            tr.appendChild(td);
          }
          tbody.appendChild(tr);
        }
        tbl.appendChild(tbody);
        tblWrap.appendChild(tbl);
        sCard.appendChild(tblWrap);
        root.appendChild(sCard);
      }

      return root;
    }

    function renderStatementsTab(analysis) {
      const root = el("div", "fin-tab-body");
      const data = analysis.data;
      const cur = data.currency;
      const isBank = data.companyType === "bank";

      const card = el("section", "fin-card");
      const bar = el("div", "fin-stmt-bar");

      const stmtTabs = el("div", "fin-pill-tabs");
      [
        ["income", L("قائمة الدخل", "Income Statement")],
        ["balance", L("الميزانية العمومية", "Balance Sheet")],
        ["cashflow", L("التدفقات النقدية", "Cash Flow")],
        ["ratios", L("النسب التاريخية", "Historical Ratios")],
      ].forEach(function (it) {
        const b = el("button", "fin-pill" + (ui.stmtKind === it[0] ? " active" : ""), it[1]);
        b.type = "button";
        b.addEventListener("click", function () { ui.stmtKind = it[0]; render(); });
        stmtTabs.appendChild(b);
      });
      bar.appendChild(stmtTabs);

      const rightCtrls = el("div", "fin-ctrl-row");
      const freqSeg = el("div", "seg-group");
      const bAnn = el("button", "seg-btn" + (ui.stmtFreq === "annual" ? " active" : ""), L("سنوي منذ الإدراج", "Annual (Full)"));
      bAnn.type = "button";
      bAnn.addEventListener("click", function () { ui.stmtFreq = "annual"; render(); });
      const bQtr = el("button", "seg-btn" + (ui.stmtFreq === "quarterly" ? " active" : ""), L("ربع سنوي (32)", "Quarterly (32)"));
      bQtr.type = "button";
      bQtr.addEventListener("click", function () { ui.stmtFreq = "quarterly"; render(); });
      freqSeg.appendChild(bAnn);
      freqSeg.appendChild(bQtr);
      rightCtrls.appendChild(freqSeg);

      const yoyBtn = el("button", "fin-toggle-chip" + (ui.showYoY ? " active" : ""), L("نمو YoY %", "YoY %"));
      yoyBtn.type = "button";
      yoyBtn.addEventListener("click", function () { ui.showYoY = !ui.showYoY; render(); });
      rightCtrls.appendChild(yoyBtn);

      if (ui.stmtKind === "income" || ui.stmtKind === "balance") {
        const csBtn = el("button", "fin-toggle-chip" + (ui.showCommonSize ? " active" : ""), L("تحليل رأسي %", "Common-Size %"));
        csBtn.type = "button";
        csBtn.addEventListener("click", function () { ui.showCommonSize = !ui.showCommonSize; render(); });
        rightCtrls.appendChild(csBtn);
      }

      const periods = ui.stmtFreq === "quarterly"
        ? (data.quarterly || [])
        : ((data.ttm ? [data.ttm] : []).concat(data.annual || []));

      const ROW_SCHEMAS = {
        income: isBank ? [
          { key: "interestIncomeBank", ar: "إيرادات التمويل والاستثمار", en: "Interest & Financing Income", fmt: "money" },
          { key: "interestDepositsBank", ar: "تكلفة الودائع والتمويل", en: "Interest on Deposits", fmt: "money" },
          { key: "netInterestIncome", ar: "صافي دخل العمولات الخاصة (NII)", en: "Net Interest Income", fmt: "money", bold: true },
          { key: "nonInterestIncome", ar: "الدخل غير التمويلي (رسوم وغيرها)", en: "Non-Interest Income", fmt: "money" },
          { key: "revenue", ar: "إجمالي دخل العمليات", en: "Total Operating Income", fmt: "money", bold: true },
          { key: "loanLosses", ar: "مخصص خسائر الائتمان", en: "Provision for Credit Losses", fmt: "money" },
          { key: "nonInterestExpense", ar: "مصاريف العمليات", en: "Non-Interest Expenses", fmt: "money" },
          { key: "pretaxIncome", ar: "الربح قبل الزكاة والضريبة", en: "Pretax Income", fmt: "money" },
          { key: "taxExpense", ar: "الزكاة وضريبة الدخل", en: "Zakat & Income Tax", fmt: "money" },
          { key: "netIncome", ar: "صافي الربح", en: "Net Income", fmt: "money", bold: true },
          { key: "epsDiluted", ar: "ربحية السهم المخففة (EPS)", en: "Diluted EPS", fmt: "price", bold: true },
          { key: "dps", ar: "التوزيعات النقدية للسهم (DPS)", en: "Dividends / Share", fmt: "price" },
          { key: "sharesBasic", ar: "متوسط عدد الأسهم", en: "Weighted Shares", fmt: "count" },
          { key: "netMargin", ar: "هامش صافي الربح %", en: "Net Profit Margin %", fmt: "pct" },
        ] : [
          { key: "revenue", ar: "الإيرادات (المبيعات)", en: "Total Revenue", fmt: "money", bold: true },
          { key: "costOfRevenue", ar: "تكلفة الإيرادات", en: "Cost of Revenue", fmt: "money" },
          { key: "grossProfit", ar: "إجمالي الربح", en: "Gross Profit", fmt: "money", bold: true },
          { key: "sga", ar: "مصاريف عمومية وإدارية وتسويقية", en: "SG&A Expenses", fmt: "money" },
          { key: "rnd", ar: "البحث والتطوير (R&D)", en: "R&D Expenses", fmt: "money" },
          { key: "opex", ar: "إجمالي المصاريف التشغيلية", en: "Operating Expenses", fmt: "money" },
          { key: "operatingIncome", ar: "الربح التشغيلي (EBIT)", en: "Operating Income (EBIT)", fmt: "money", bold: true },
          { key: "ebitda", ar: "الأرباح قبل الفوائد والضرائب والإهلاك (EBITDA)", en: "EBITDA", fmt: "money" },
          { key: "interestExpense", ar: "تكاليف التمويل (الفوائد)", en: "Interest Expense", fmt: "money" },
          { key: "pretaxIncome", ar: "الربح قبل الزكاة والضريبة", en: "Pretax Income", fmt: "money" },
          { key: "taxExpense", ar: "الزكاة وضريبة الدخل", en: "Zakat & Tax", fmt: "money" },
          { key: "netIncome", ar: "صافي الربح", en: "Net Income", fmt: "money", bold: true },
          { key: "epsDiluted", ar: "ربحية السهم المخففة (EPS)", en: "Diluted EPS", fmt: "price", bold: true },
          { key: "dps", ar: "التوزيعات النقدية للسهم (DPS)", en: "Dividends / Share", fmt: "price" },
          { key: "sharesBasic", ar: "عدد الأسهم", en: "Shares Outstanding", fmt: "count" },
          { key: "grossMargin", ar: "هامش مجمل الربح %", en: "Gross Margin %", fmt: "pct" },
          { key: "operatingMargin", ar: "الهامش التشغيلي %", en: "Operating Margin %", fmt: "pct" },
          { key: "netMargin", ar: "هامش صافي الربح %", en: "Net Margin %", fmt: "pct" },
        ],
        balance: isBank ? [
          { key: "cash", ar: "النقد وأرصدة لدى البنك المركزي", en: "Cash & Central Bank Balances", fmt: "money" },
          { key: "grossLoans", ar: "إجمالي محفظة التمويل والقروض", en: "Gross Loans & Financing", fmt: "money" },
          { key: "loanLossAllowance", ar: "مخصص خسائر الائتمان المتراكمة", en: "Loan Loss Allowance", fmt: "money" },
          { key: "netLoans", ar: "صافي محفظة التمويل والقروض", en: "Net Loans", fmt: "money", bold: true },
          { key: "assets", ar: "إجمالي الموجودات (الأصول)", en: "Total Assets", fmt: "money", bold: true },
          { key: "totalDeposits", ar: "إجمالي ودائع العملاء", en: "Total Customer Deposits", fmt: "money", bold: true },
          { key: "debt", ar: "إجمالي الديون والصكوك", en: "Total Debt", fmt: "money" },
          { key: "liabilities", ar: "إجمالي المطلوبات", en: "Total Liabilities", fmt: "money", bold: true },
          { key: "retainedEarnings", ar: "الأرباح المبقاة", en: "Retained Earnings", fmt: "money" },
          { key: "equity", ar: "إجمالي حقوق المساهمين", en: "Total Shareholders' Equity", fmt: "money", bold: true },
          { key: "bvps", ar: "القيمة الدفترية للسهم (BVPS)", en: "Book Value / Share", fmt: "price" },
          { key: "tbvps", ar: "القيمة الدفترية الملموسة للسهم", en: "Tangible Book / Share", fmt: "price" },
        ] : [
          { key: "cash", ar: "النقد والاستثمارات القصيرة", en: "Cash & ST Investments", fmt: "money" },
          { key: "receivables", ar: "الذمم المدينة", en: "Accounts Receivable", fmt: "money" },
          { key: "inventory", ar: "المخزون", en: "Inventory", fmt: "money" },
          { key: "currentAssets", ar: "إجمالي الأصول المتداولة", en: "Total Current Assets", fmt: "money", bold: true },
          { key: "netPpe", ar: "الممتلكات والآلات والمعدات (صافي)", en: "Net PP&E", fmt: "money" },
          { key: "goodwill", ar: "الشهرة (Goodwill)", en: "Goodwill", fmt: "money" },
          { key: "intangibles", ar: "الأصول غير الملموسة", en: "Intangible Assets", fmt: "money" },
          { key: "assets", ar: "إجمالي الأصول", en: "Total Assets", fmt: "money", bold: true },
          { key: "payables", ar: "الذمم الدائنة", en: "Accounts Payable", fmt: "money" },
          { key: "shortTermDebt", ar: "الديون قصيرة الأجل", en: "Short-Term Debt", fmt: "money" },
          { key: "currentLiabilities", ar: "إجمالي المطلوبات المتداولة", en: "Total Current Liabilities", fmt: "money", bold: true },
          { key: "longTermDebt", ar: "الديون طويلة الأجل", en: "Long-Term Debt", fmt: "money" },
          { key: "debt", ar: "إجمالي الديون", en: "Total Debt", fmt: "money", bold: true },
          { key: "liabilities", ar: "إجمالي المطلوبات", en: "Total Liabilities", fmt: "money", bold: true },
          { key: "retainedEarnings", ar: "الأرباح المبقاة", en: "Retained Earnings", fmt: "money" },
          { key: "equity", ar: "إجمالي حقوق المساهمين", en: "Total Equity", fmt: "money", bold: true },
          { key: "netCash", ar: "صافي النقد / (صافي الدين)", en: "Net Cash / (Debt)", fmt: "money" },
          { key: "bvps", ar: "القيمة الدفترية للسهم (BVPS)", en: "Book Value / Share", fmt: "price" },
        ],
        cashflow: [
          { key: "netIncome", ar: "صافي الربح", en: "Net Income", fmt: "money" },
          { key: "depAmort", ar: "الإهلاك والاستهلاك (D&A)", en: "Depreciation & Amortization", fmt: "money" },
          { key: "ocf", ar: "التدفق النقدي التشغيلي (OCF)", en: "Operating Cash Flow", fmt: "money", bold: true },
          { key: "capex", ar: "النفقات الرأسمالية (CapEx)", en: "Capital Expenditures", fmt: "money" },
          { key: "icf", ar: "التدفقات من الأنشطة الاستثمارية", en: "Investing Cash Flow", fmt: "money" },
          { key: "dividendsPaid", ar: "توزيعات الأرباح المدفوعة نقداً", en: "Cash Dividends Paid", fmt: "money" },
          { key: "cff", ar: "التدفقات من الأنشطة التمويلية", en: "Financing Cash Flow", fmt: "money" },
          { key: "fcf", ar: "التدفق النقدي الحر (FCF)", en: "Free Cash Flow", fmt: "money", bold: true },
          { key: "fcfps", ar: "التدفق الحر للسهم (FCFPS)", en: "Free Cash Flow / Share", fmt: "price" },
          { key: "fcfMargin", ar: "هامش التدفق النقدي الحر %", en: "FCF Margin %", fmt: "pct" },
        ],
        ratios: [
          { key: "yearEndPrice", ar: "سعر الإغلاق نهاية الفترة", en: "Period-End Close Price", fmt: "price" },
          { key: "marketCap", ar: "القيمة السوقية", en: "Market Cap", fmt: "money" },
          { key: "pe", ar: "مكرر الربحية (P/E)", en: "P/E Ratio", fmt: "mult", bold: true },
          { key: "pb", ar: "السعر للقيمة الدفترية (P/B)", en: "P/B Ratio", fmt: "mult" },
          { key: "ps", ar: "السعر للمبيعات (P/S)", en: "P/S Ratio", fmt: "mult" },
          { key: "pfcf", ar: "السعر للتدفق الحر (P/FCF)", en: "P/FCF Ratio", fmt: "mult" },
          { key: "evEbitda", ar: "قيمة المنشأة / EBITDA", en: "EV / EBITDA", fmt: "mult" },
          { key: "roe", ar: "العائد على حقوق الملكية (ROE)", en: "ROE", fmt: "ratioPct", bold: true },
          { key: "roa", ar: "العائد على الأصول (ROA)", en: "ROA", fmt: "ratioPct" },
          { key: "roic", ar: "العائد على رأس المال المستثمر (ROIC)", en: "ROIC", fmt: "ratioPct" },
          { key: "currentRatio", ar: "نسبة السيولة الجارية", en: "Current Ratio", fmt: "mult" },
          { key: "debtToEquity", ar: "الديون إلى حقوق الملكية", en: "Debt / Equity", fmt: "mult" },
          { key: "assetTurnover", ar: "معدل دوران الأصول", en: "Asset Turnover", fmt: "mult" },
          { key: "dividendYield", ar: "عائد التوزيعات %", en: "Dividend Yield", fmt: "ratioPct" },
          { key: "payoutRatio", ar: "نسبة التوزيع من الأرباح %", en: "Payout Ratio", fmt: "ratioPct" },
        ],
      };

      const schema = (ROW_SCHEMAS[ui.stmtKind] || ROW_SCHEMAS.income).filter(function (rd) {
        return periods.some(function (p) { return num(p[rd.key]) !== null; });
      });

      const csvBtn = el("button", "fin-toggle-chip", L("تصدير CSV", "Export CSV"));
      csvBtn.type = "button";
      csvBtn.addEventListener("click", function () { exportStatementCsv(ui.stmtKind + "_" + ui.stmtFreq, periods, schema); });
      rightCtrls.appendChild(csvBtn);

      bar.appendChild(rightCtrls);
      card.appendChild(bar);

      const tblWrap = el("div", "fin-table-wrap fin-stmt-scroll");
      const tbl = el("table", "fin-table fin-stmt-table");
      const thead = el("thead");
      const hr = el("tr");
      hr.appendChild(el("th", "fin-sticky-col", L("البند المالي (" + cur + ")", "Line Item (" + cur + ")")));
      for (let j = 0; j < periods.length; j += 1) {
        const th = el("th", "num" + (periods[j].isTtm ? " fin-ttm-col" : ""), periods[j].period);
        if (periods[j].date && periods[j].date !== periods[j].period) th.title = periods[j].date;
        hr.appendChild(th);
      }
      thead.appendChild(hr);
      tbl.appendChild(thead);

      const tbody = el("tbody");
      const baseKey = ui.stmtKind === "balance" ? "assets" : "revenue";

      for (let r = 0; r < schema.length; r += 1) {
        const rd = schema[r];
        const tr = el("tr", rd.bold ? "fin-row-bold" : "");
        tr.appendChild(el("td", "fin-sticky-col", isAr() ? rd.ar : rd.en));

        for (let j = 0; j < periods.length; j += 1) {
          const p = periods[j];
          const v = num(p[rd.key]);
          const td = el("td", "num" + (p.isTtm ? " fin-ttm-col" : ""));

          if (v === null) {
            td.textContent = "—";
            td.classList.add("fin-muted-val");
          } else {
            let txt = "";
            if (ui.showCommonSize && rd.fmt === "money" && num(p[baseKey]) > 0) {
              txt = ((v / p[baseKey]) * 100).toFixed(1) + "%";
            } else if (rd.fmt === "money") {
              txt = fmtCompact(v, null);
              td.title = v.toLocaleString("en-US") + " " + cur;
            } else if (rd.fmt === "count") {
              txt = fmtCompact(v, null);
            } else if (rd.fmt === "price") {
              txt = v.toFixed(2);
            } else if (rd.fmt === "pct") {
              txt = v.toFixed(2) + "%";
            } else if (rd.fmt === "ratioPct") {
              const pctVal = Math.abs(v) <= 2 ? v * 100 : v;
              txt = pctVal.toFixed(2) + "%";
            } else if (rd.fmt === "mult") {
              txt = v.toFixed(2) + "x";
            } else {
              txt = String(v);
            }
            const mainDiv = el("div", "fin-cell-main");
            mainDiv.appendChild(ltr(txt));
            td.appendChild(mainDiv);

            // Inline YoY growth (skip TTM vs FY0; compare same period 1 year back: j+1 for annual, j+4 for quarterly)
            if (ui.showYoY && !p.isTtm && !ui.showCommonSize && (rd.fmt === "money" || rd.fmt === "price")) {
              const prevIdx = ui.stmtFreq === "quarterly" ? j + 4 : j + 1;
              if (prevIdx < periods.length) {
                const pv = num(periods[prevIdx][rd.key]);
                if (pv !== null && Math.abs(pv) > 1e-6 && pv > 0) {
                  const chg = ((v - pv) / Math.abs(pv)) * 100;
                  if (Number.isFinite(chg) && Math.abs(chg) < 999) {
                    const sub = el("small", "fin-yoy " + (chg > 0 ? "c-up" : chg < 0 ? "c-down" : ""));
                    sub.appendChild(ltr((chg > 0 ? "+" : "") + chg.toFixed(1) + "%"));
                    td.appendChild(sub);
                  }
                }
              }
            }
          }
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      }
      tbl.appendChild(tbody);
      tblWrap.appendChild(tbl);
      card.appendChild(tblWrap);
      root.appendChild(card);

      return root;
    }

    function renderQualityTab(analysis) {
      const root = el("div", "fin-tab-body");
      const data = analysis.data;
      const cur = data.currency;

      // Row 1: Piotroski F-Score + Altman Z / Bank / REIT Solvency Radar
      const grid1 = el("div", "fin-two-col");

      // Piotroski Card
      const pCard = el("section", "fin-card");
      const pio = analysis.piotroski;
      const pHead = el("div", "fin-card-head-row");
      pHead.appendChild(el("h3", "fin-card-title", L("مقياس بيوتروسكي للقوة المالية (Piotroski F-Score)", "Piotroski F-Score (0–9)")));
      if (pio) {
        const badge = el("span", "fin-status-pill " + (pio.zone === "strong" ? "tone-up" : pio.zone === "moderate" ? "tone-mid" : "tone-dn"), pio.score + " / " + pio.maxScore);
        pHead.appendChild(badge);
      }
      pCard.appendChild(pHead);

      if (pio) {
        const list = el("div", "fin-check-list");
        for (let i = 0; i < pio.checks.length; i += 1) {
          const ch = pio.checks[i];
          const row = el("div", "fin-check-row");
          const icon = el("span", "fin-check-ico " + (ch.pass === true ? "c-up" : ch.pass === false ? "c-down" : "fin-muted"), ch.pass === true ? "✓" : ch.pass === false ? "✕" : "•");
          row.appendChild(icon);
          row.appendChild(el("span", "fin-check-txt", isAr() ? ch.titleAr : ch.titleEn));
          const valSt = el("strong", "fin-check-val");
          valSt.appendChild(ltr(ch.detail));
          row.appendChild(valSt);
          list.appendChild(row);
        }
        pCard.appendChild(list);
      } else {
        pCard.appendChild(el("p", "fin-muted", L("يلزم توفر سنتين ماليتين على الأقل لحساب مقياس بيوتروسكي.", "Requires at least 2 annual periods to compute Piotroski F-Score.")));
      }
      grid1.appendChild(pCard);

      // Solvency Radar (Altman Z or Bank / REIT Radar)
      const sCard = el("section", "fin-card");
      const sol = analysis.solvency;
      const sHead = el("div", "fin-card-head-row");
      const sTitle = sol && sol.mode === "bank_radar"
        ? L("رادار الملاءة المصرفية وكفاية رأس المال", "Bank Solvency & Capital Radar")
        : sol && sol.mode === "reit_radar"
        ? L("رادار ملاءة صناديق الريت (ضوابط CMA)", "REIT Leverage & Coverage Radar (CMA)")
        : L("مقياس ألتمان للملاءة المالية (Altman Z-Score)", "Altman Z-Score Solvency Radar");
      sHead.appendChild(el("h3", "fin-card-title", sTitle));
      if (sol) {
        const pill = el("span", "fin-status-pill " + (sol.zone === "safe" ? "tone-up" : sol.zone === "grey" ? "tone-mid" : "tone-dn"));
        if (sol.mode === "altman_z") {
          pill.appendChild(ltr("Z = " + sol.zScore));
          pill.appendChild(document.createTextNode(" · " + (sol.zone === "safe" ? L("آمن", "Safe") : sol.zone === "grey" ? L("رمادي", "Grey") : L("حذر", "Distress"))));
        } else {
          pill.appendChild(ltr(sol.score + " / " + sol.maxScore));
          pill.appendChild(document.createTextNode(" · " + (sol.zone === "safe" ? L("قوي", "Strong") : sol.zone === "grey" ? L("متوسط", "Moderate") : L("حذر", "Caution"))));
        }
        sHead.appendChild(pill);
      }
      sCard.appendChild(sHead);

      if (sol && sol.mode === "altman_z") {
        // Visual zone gauge (Arabic prose avoids BiDi < > mirroring)
        const scale = el("div", "fin-z-scale");
        scale.appendChild(el("div", "fin-z-seg is-dn", L("حذر (أقل من 1.81)", "Distress (< 1.81)")));
        scale.appendChild(el("div", "fin-z-seg is-mid", L("رمادي (1.81 – 2.99)", "Grey (1.81 – 2.99)")));
        scale.appendChild(el("div", "fin-z-seg is-up", L("آمن (أكبر من 2.99)", "Safe (> 2.99)")));
        sCard.appendChild(scale);

        const kv = el("div", "fin-kv-list");
        const addZ = function (k, v) { const r = el("div", "fin-kv-row"); r.appendChild(el("span", "", k)); const st = el("strong"); st.appendChild(ltr(v)); r.appendChild(st); kv.appendChild(r); };
        addZ(L("Z-Score القياسي (الشركات المدرجة)", "Classic Altman Z-Score"), String(sol.zScore));
        addZ(L("Z''-Score للأسواق الناشئة والخدمات", "Emerging-Market Z''-Score"), String(sol.zEmerging));
        addZ(L("X1: رأس المال العامل / الأصول", "X1: Working Capital / Assets"), String(sol.components.x1));
        addZ(L("X2: الأرباح المبقاة / الأصول", "X2: Retained Earnings / Assets"), String(sol.components.x2));
        addZ(L("X3: الربح التشغيلي EBIT / الأصول", "X3: EBIT / Assets"), String(sol.components.x3));
        addZ(L("X4: القيمة السوقية / المطلوبات", "X4: Market Cap / Liabilities"), sol.components.x4 + "x");
        addZ(L("X5: المبيعات / الأصول", "X5: Sales / Assets"), sol.components.x5 + "x");
        sCard.appendChild(kv);
      } else if (sol && sol.items) {
        const list = el("div", "fin-check-list");
        for (let i = 0; i < sol.items.length; i += 1) {
          const it = sol.items[i];
          const row = el("div", "fin-check-row");
          row.appendChild(el("span", "fin-check-ico " + (it.ok === true ? "c-up" : it.ok === false ? "c-down" : "fin-muted"), it.ok === true ? "✓" : it.ok === false ? "!" : "•"));
          const lblSpan = el("span", "fin-check-txt");
          lblSpan.appendChild(document.createTextNode((isAr() ? it.labelAr : it.labelEn) + " ("));
          lblSpan.appendChild(ltr(it.benchAr));
          lblSpan.appendChild(document.createTextNode(")"));
          row.appendChild(lblSpan);
          const valSt = el("strong", "fin-check-val");
          valSt.appendChild(ltr(it.value));
          row.appendChild(valSt);
          list.appendChild(row);
        }
        sCard.appendChild(list);
      }
      grid1.appendChild(sCard);
      root.appendChild(grid1);

      // Row 2: ROIC vs WACC Economic Moat + Beneish M-Score & Cash Conversion
      const grid2 = el("div", "fin-two-col");

      // ROIC vs WACC Card
      const evaCard = el("section", "fin-card");
      const eva = analysis.roicEva;
      evaCard.appendChild(el("h3", "fin-card-title", eva && eva.isBank ? L("خلق القيمة المصرفي (ROE مقابل تكلفة الملكية Ke)", "Value Creation (ROE vs Cost of Equity)") : L("الخندق الاقتصادي وخلق القيمة (ROIC مقابل WACC)", "Economic Moat (ROIC vs WACC)")));
      if (eva) {
        const maxBar = Math.max(20, Math.abs(eva.returnRate), eva.costRate) * 1.15;
        const bars = el("div", "fin-eva-bars");
        const addBar = function (lbl, valNum, cls) {
          const r = el("div", "fin-pillar-row");
          const top = el("div", "fin-pillar-top");
          top.appendChild(el("span", "", lbl));
          const st = el("strong", cls);
          st.appendChild(ltr(valNum.toFixed(2) + "%"));
          top.appendChild(st);
          r.appendChild(top);
          const trk = el("div", "fin-bar-track");
          const fl = el("div", "fin-bar-fill " + (cls === "c-up" ? "tone-up" : cls === "c-down" ? "tone-dn" : "tone-accent"));
          fl.style.width = Math.max(4, Math.min(100, (Math.abs(valNum) / maxBar) * 100)) + "%";
          trk.appendChild(fl);
          r.appendChild(trk);
          bars.appendChild(r);
        };
        addBar(eva.isBank ? L("العائد على حقوق الملكية (ROE)", "Return on Equity (ROE)") : L("العائد على رأس المال المستثمر (ROIC)", "Return on Invested Capital (ROIC)"), eva.returnRate, eva.creatingValue ? "c-up" : "c-down");
        addBar(eva.isBank ? L("تكلفة حقوق الملكية (Ke)", "Cost of Equity (Ke)") : L("تكلفة رأس المال المرجحة (WACC)", "Weighted Cost of Capital (WACC)"), eva.costRate, "");
        evaCard.appendChild(bars);

        const callout = el("div", "fin-callout " + (eva.creatingValue ? "is-good" : "is-warn"));
        const cHead = el("strong");
        cHead.appendChild(document.createTextNode(L("فارق القيمة الاقتصادية (Spread): ", "EVA Spread: ")));
        cHead.appendChild(ltr((eva.spread > 0 ? "+" : "") + eva.spread + "%"));
        callout.appendChild(cHead);
        callout.appendChild(el("p", "", eva.creatingValue
          ? L("الشركة تخلق قيمة اقتصادية حقيقية للمساهمين بتحقيق عائد يفوق تكلفة التمويل", "Company generates positive economic value above its cost of capital") + (eva.economicProfit ? (" (" + L("الربح الاقتصادي السنوي ≈ ", "Est. Annual EVA ≈ ") + fmtCompact(eva.economicProfit, cur) + ").") : ".")
          : L("العائد على رأس المال أقل من تكلفته — الشركة تحتاج لتحسين الكفاءة التشغيلية أو خفض التكلفة.", "Return on capital currently trails cost of capital.")));
        evaCard.appendChild(callout);
      } else {
        evaCard.appendChild(el("p", "fin-muted", L("بيانات ROIC غير مكتملة لهذا السهم.", "Insufficient ROIC data.")));
      }
      grid2.appendChild(evaCard);

      // Beneish M-Score & Cash Conversion Card
      const benCard = el("section", "fin-card");
      benCard.appendChild(el("h3", "fin-card-title", L("جودة الأرباح والتدفق النقدي + مقياس بينيش (Beneish M-Score)", "Earnings Quality, Cash Conversion & Beneish M-Score")));
      const cq = analysis.cashQuality;
      const kv2 = el("div", "fin-kv-list");
      const addKv2 = function (k, vNode, cls) {
        const r = el("div", "fin-kv-row");
        r.appendChild(el("span", "", k));
        const st = el("strong", cls || "");
        if (typeof vNode === "string") st.appendChild(ltr(vNode));
        else st.appendChild(vNode);
        r.appendChild(st);
        kv2.appendChild(r);
      };
      addKv2(L("تحويل الأرباح لتدفق تشغيلي (OCF / NI)", "Cash Conversion (OCF / Net Income)"), cq.ocfToNi !== null ? cq.ocfToNi + "%" : "—", cq.ocfToNi >= 100 ? "c-up" : cq.ocfToNi < 60 ? "c-down" : "");
      addKv2(L("تحويل الأرباح لتدفق حر (FCF / NI)", "FCF Conversion (FCF / Net Income)"), cq.fcfToNi !== null ? cq.fcfToNi + "%" : "—", cq.fcfToNi >= 80 ? "c-up" : "");
      addKv2(L("نسبة الاستحقاقات (Sloan Accruals)", "Sloan Accruals Ratio"), cq.sloanAccruals !== null ? cq.sloanAccruals + "%" : "—", cq.sloanAccruals !== null && Math.abs(cq.sloanAccruals) <= 8 ? "c-up" : "c-down");
      addKv2(L("سنوات الربح الموجب منذ الإدراج", "Profitable Years Recorded"), cq.niPosYears + " / " + cq.niTotalYears, cq.niPosYears === cq.niTotalYears ? "c-up" : "");
      addKv2(L("سنوات التدفق الحر الموجب", "Positive FCF Years"), cq.fcfPosYears + " / " + cq.fcfTotalYears, "");
      if (analysis.beneish) {
        const benWrap = el("span", "");
        benWrap.appendChild(ltr(String(analysis.beneish.mScore)));
        benWrap.appendChild(document.createTextNode(" · " + (analysis.beneish.clean ? L("نظيف", "Clean") : L("تنبيه استحقاقات", "Flagged"))));
        const benLbl = el("span", "");
        benLbl.appendChild(document.createTextNode(L("مقياس بينيش لجودة الأرباح (النظيف أقل من ", "Beneish M-Score (Clean < ")));
        benLbl.appendChild(ltr("-1.78"));
        benLbl.appendChild(document.createTextNode(")"));
        const r = el("div", "fin-kv-row");
        r.appendChild(benLbl);
        const st = el("strong", analysis.beneish.clean ? "c-up" : "c-down");
        st.appendChild(benWrap);
        r.appendChild(st);
        kv2.appendChild(r);
      }
      benCard.appendChild(kv2);
      grid2.appendChild(benCard);
      root.appendChild(grid2);

      // Row 3: DuPont 5-Step ROE Decomposition Table
      if (analysis.dupont && analysis.dupont.length) {
        const dpCard = el("section", "fin-card");
        dpCard.appendChild(el("h3", "fin-card-title", L("تحليل دوبونت المتقدم (تفكيك محركات العائد على حقوق المساهمين ROE)", "DuPont 5-Step ROE Decomposition")));
        const tblWrap = el("div", "fin-table-wrap");
        const tbl = el("table", "fin-table");
        const thead = el("thead");
        const hr = el("tr");
        [L("السنة", "Year"), "ROE %", L("هامش صافي الربح", "Net Margin"), L("الهامش التشغيلي", "Oper Margin"), L("دوران الأصول", "Asset Turnover"), L("الرافعة المالية", "Leverage (A/E)"), L("عبء الفائدة", "Interest Burden"), L("عبء الضريبة", "Tax Burden")].forEach(function (h, i) {
          hr.appendChild(el("th", i > 0 ? "num" : "", h));
        });
        thead.appendChild(hr);
        tbl.appendChild(thead);
        const tbody = el("tbody");
        for (let i = 0; i < analysis.dupont.length; i += 1) {
          const d = analysis.dupont[i];
          const tr = el("tr");
          tr.appendChild(el("td", "fin-bold", d.period));
          const tdRoe = el("td", "num fin-bold " + (d.roe >= 15 ? "c-up" : d.roe < 0 ? "c-down" : ""));
          tdRoe.appendChild(ltr(d.roe + "%"));
          tr.appendChild(tdRoe);
          const tdNm = el("td", "num"); tdNm.appendChild(ltr(d.netMargin + "%")); tr.appendChild(tdNm);
          const tdOm = el("td", "num"); tdOm.appendChild(ltr(d.operMargin !== null ? d.operMargin + "%" : "—")); tr.appendChild(tdOm);
          const tdAt = el("td", "num"); tdAt.appendChild(ltr(d.assetTurnover + "x")); tr.appendChild(tdAt);
          const tdLv = el("td", "num"); tdLv.appendChild(ltr(d.finLeverage + "x")); tr.appendChild(tdLv);
          const tdIb = el("td", "num"); tdIb.appendChild(ltr(d.interestBurden !== null ? d.interestBurden + "x" : "—")); tr.appendChild(tdIb);
          const tdTb = el("td", "num"); tdTb.appendChild(ltr(d.taxBurden !== null ? d.taxBurden + "x" : "—")); tr.appendChild(tdTb);
          tbody.appendChild(tr);
        }
        tbl.appendChild(tbody);
        tblWrap.appendChild(tbl);
        dpCard.appendChild(tblWrap);
        root.appendChild(dpCard);
      }

      // Row 4: AAOIFI Quantitative Shariah Ratios Indicator (Saudi/Muslim investor value-add)
      const sh = analysis.shariah;
      if (sh) {
        const shCard = el("section", "fin-card");
        const shHead = el("div", "fin-card-head-row");
        shHead.appendChild(el("h3", "fin-card-title", L("فحص النسب المالية للضوابط الشرعية (تقديري — معيار AAOIFI)", "AAOIFI Quantitative Shariah Financial Ratios (Informational)")));
        const shTag = sh.isFinancialSector
          ? el("span", "fin-status-pill tone-mid", L("قطاع مالي — تحقق من الصفة الشرعية للنشاط", "Financial Sector — Verify Activity"))
          : el("span", "fin-status-pill " + (sh.quantitativePass ? "tone-up" : "tone-dn"), sh.quantitativePass ? L("النسب المالية ضمن الحد (أقل من 30%)", "Within Financial Limits (< 30%)") : L("تجاوز في نسبة الديون", "Exceeds Debt Threshold"));
        shHead.appendChild(shTag);
        shCard.appendChild(shHead);

        const shGrid = el("div", "fin-shariah-grid");
        for (let i = 0; i < sh.checks.length; i += 1) {
          const ch = sh.checks[i];
          const b = el("div", "fin-sh-item");
          const top = el("div", "fin-pillar-top");
          top.appendChild(el("span", "", isAr() ? ch.labelAr : ch.labelEn));
          const shVal = el("strong", ch.pass === true ? "c-up" : ch.pass === false ? "c-down" : "");
          shVal.appendChild(ltr(ch.valuePct !== null ? (ch.valuePct + "% / " + ch.limitPct + "%") : "—"));
          top.appendChild(shVal);
          b.appendChild(top);
          const trk = el("div", "fin-bar-track");
          const fl = el("div", "fin-bar-fill " + (ch.pass === true ? "tone-up" : ch.pass === false ? "tone-dn" : "tone-mid"));
          fl.style.width = ch.valuePct !== null ? Math.min(100, Math.round((ch.valuePct / (ch.limitPct * 1.5)) * 100)) + "%" : "0%";
          trk.appendChild(fl);
          b.appendChild(trk);
          shGrid.appendChild(b);
        }
        shCard.appendChild(shGrid);
        shCard.appendChild(el("p", "fin-disclaimer-note", L("تنويه: هذا الفحص يقيس النسب المالية الميزانية آلياً فقط (الديون والنقد والذمم) ولا يتحقق من طبيعة النشاط التشغيلي أو القروض الربوية مقابل الإسلامية — يُرجى التحقق دائماً عبر القوائم الشرعية المعتمدة (العصيمي / الراجحي المالية / الإنماء).", "Note: Automated balance-sheet ratio check only; does not classify business activity or Islamic vs conventional debt. Always verify with certified Shariah screening lists.")));
        root.appendChild(shCard);
      }

      return root;
    }

    function renderDividendsTab(analysis) {
      const root = el("div", "fin-tab-body");
      const data = analysis.data;
      const snap = data.snapshot || {};
      const cur = data.currency;

      // 1) Dividend KPI Strip
      const kpi = el("div", "fin-kpi-strip fin-kpi-strip-4");
      const addK = function (l, v, subPrefix, subLtr, cls) {
        const c = el("div", "fin-kpi-box");
        c.appendChild(el("span", "fin-kpi-lbl", l));
        const st = el("strong", "fin-kpi-val " + (cls || ""));
        st.appendChild(ltr(v));
        c.appendChild(st);
        if (subPrefix || subLtr) {
          const sm = el("small", "fin-kpi-sub");
          if (subPrefix) sm.appendChild(document.createTextNode(subPrefix));
          if (subLtr) sm.appendChild(ltr(subLtr));
          c.appendChild(sm);
        }
        kpi.appendChild(c);
      };
      addK(L("عائد التوزيع السنوي", "Dividend Yield"), snap.dividendYield > 0 ? fmtPct(snap.dividendYield) : "—", fmtDivFreq(snap.divFrequency, isAr()), "", snap.dividendYield >= 3.5 ? "c-up" : "");
      addK(L("نسبة التوزيع من الأرباح", "Payout Ratio"), snap.payoutRatio !== null ? fmtPct(snap.payoutRatio) : "—", snap.divCoverage ? L("تغطية التدفق: ", "Cash Cov: ") : "", snap.divCoverage ? (snap.divCoverage + "x") : "");
      addK(L("سنوات الانتظام / النمو", "Payout / Growth Streak"), (snap.continuousDivYears || 0) + " / " + (snap.continuousDivGrowthYears || 0) + " " + L("سنة", "yrs"), L("إجمالي التوزيعات المسجلة: ", "Recorded payouts: "), String(data.dividends?.totalPayoutsCount || 0));
      addK(L("آخر تاريخ استحقاق", "Latest Ex-Dividend"), snap.recentDivExDate || (data.dividends?.history?.[0]?.exDate) || "—", "", snap.recentDivAmount ? fmtPrice(snap.recentDivAmount, cur) : "");
      root.appendChild(kpi);

      // 2) Annual DPS Chart Since IPO
      const dpsCard = el("section", "fin-card");
      dpsCard.appendChild(el("h3", "fin-card-title", L("تطور التوزيعات النقدية وربحية السهم منذ الإدراج", "Historical EPS & Dividends Per Share Since IPO")));
      dpsCard.appendChild(buildHistoryChart(analysis, "eps_dps", "annual"));
      root.appendChild(dpsCard);

      // 3) Interactive DRIP / Compounding Calculator
      const dripCard = el("section", "fin-card");
      dripCard.appendChild(el("h3", "fin-card-title", L("حاسبة النمو المركب وإعادة استثمار التوزيعات (DRIP Simulator)", "Dividend Reinvestment & Compounding Calculator (DRIP)")));
      const dInputs = el("div", "fin-drip-inputs");
      const addNumInput = function (key, label, step, min, max) {
        const g = el("label", "fin-drip-field");
        g.appendChild(el("span", "", label));
        const inp = document.createElement("input");
        inp.type = "number";
        inp.className = "field-input compact-input num";
        inp.step = String(step);
        inp.min = String(min);
        inp.max = String(max);
        inp.value = String(ui.dripState[key] ?? 0);
        inp.addEventListener("change", function () {
          ui.dripState[key] = Number(inp.value);
          render();
        });
        g.appendChild(inp);
        dInputs.appendChild(g);
      };
      addNumInput("initialAmount", L("المبلغ الابتدائي (" + cur + ")", "Initial Amount (" + cur + ")"), 5000, 0, 100000000);
      addNumInput("monthlyAdd", L("إضافة شهرية (" + cur + ")", "Monthly Addition"), 500, 0, 1000000);
      addNumInput("years", L("المدة (سنوات)", "Horizon (Years)"), 1, 1, 30);
      addNumInput("yieldPct", L("عائد التوزيع البدائي %", "Starting Yield %"), 0.25, 0, 20);
      addNumInput("divGrowthPct", L("نمو التوزيع السنوي %", "Annual Div Growth %"), 0.5, -5, 20);
      addNumInput("priceGrowthPct", L("نمو سعر السهم سنوياً %", "Annual Price Growth %"), 0.5, -5, 25);

      const chkWrap = el("label", "fin-drip-chk");
      const chk = document.createElement("input");
      chk.type = "checkbox";
      chk.checked = ui.dripState.reinvest !== false;
      chk.addEventListener("change", function () { ui.dripState.reinvest = chk.checked; render(); });
      chkWrap.appendChild(chk);
      chkWrap.appendChild(el("span", "", L("إعادة استثمار التوزيعات تلقائياً (DRIP)", "Auto-Reinvest Dividends (DRIP)")));
      dInputs.appendChild(chkWrap);
      dripCard.appendChild(dInputs);

      const sim = window.ZGFinancialEngine.simulateDrip(ui.dripState);
      const dRes = el("div", "fin-mini-stats");
      const addDR = function (k, v, cls) {
        const b = el("div", "fin-mini-stat");
        b.appendChild(el("span", "", k));
        b.appendChild(el("strong", "num " + (cls || ""), v));
        dRes.appendChild(b);
      };
      addDR(L("القيمة المتوقعة للمحفظة", "Projected Portfolio Value"), fmtCompact(sim.finalValue, cur), "c-up");
      addDR(L("إجمالي المبالغ المستثمرة", "Total Invested"), fmtCompact(sim.totalInvested, cur));
      addDR(L("الدخل السنوي السلبي المتوقع", "Annual Passive Income"), fmtCompact(sim.finalAnnualIncome, cur), "c-up");
      addDR(L("العائد على التكلفة (Yield on Cost)", "Yield on Cost (YoC)"), sim.finalYieldOnCostPct + "%", "c-up");
      dripCard.appendChild(dRes);
      dripCard.appendChild(buildDripSvg(sim, cur));
      root.appendChild(dripCard);

      // 4) Full Dividend History + Splits/Bonus Shares Tables
      const histGrid = el("div", "fin-two-col");

      const divHistCard = el("section", "fin-card");
      const divHist = (data.dividends && data.dividends.history) || [];
      divHistCard.appendChild(el("h3", "fin-card-title", L("سجل التوزيعات النقدية منذ الإدراج (" + divHist.length + ")", "Dividend Payout History Since IPO (" + divHist.length + ")")));
      if (divHist.length) {
        const tw = el("div", "fin-table-wrap fin-short-scroll");
        const tbl = el("table", "fin-table");
        const th = el("thead");
        const hr = el("tr");
        [L("تاريخ الأحقية (Ex-Date)", "Ex-Date"), L("تاريخ التوزيع", "Pay Date"), L("المبلغ للسهم", "Amount / Share")].forEach(function (h, i) {
          hr.appendChild(el("th", i === 2 ? "num" : "", h));
        });
        th.appendChild(hr);
        tbl.appendChild(th);
        const tb = el("tbody");
        for (let i = 0; i < divHist.length; i += 1) {
          const d = divHist[i];
          const tr = el("tr");
          tr.appendChild(el("td", "num", d.exDate || "—"));
          tr.appendChild(el("td", "num fin-muted-val", d.payDate || "—"));
          tr.appendChild(el("td", "num fin-bold c-up", fmtPrice(d.amount, cur)));
          tb.appendChild(tr);
        }
        tbl.appendChild(tb);
        tw.appendChild(tbl);
        divHistCard.appendChild(tw);
      } else {
        divHistCard.appendChild(el("p", "fin-muted", L("لا توجد توزيعات نقدية مسجلة لهذا السهم.", "No dividend payouts recorded for this stock.")));
      }
      histGrid.appendChild(divHistCard);

      const spCard = el("section", "fin-card");
      const splits = data.splits || [];
      spCard.appendChild(el("h3", "fin-card-title", L("سجل المنح وتجزئات رأس المال منذ الإدراج (" + splits.length + ")", "Stock Splits & Bonus Shares History (" + splits.length + ")")));
      if (splits.length) {
        const tw = el("div", "fin-table-wrap fin-short-scroll");
        const tbl = el("table", "fin-table");
        const th = el("thead");
        const hr = el("tr");
        [L("التاريخ", "Date"), L("النسبة", "Ratio"), L("النوع", "Action")].forEach(function (h) { hr.appendChild(el("th", "", h)); });
        th.appendChild(hr);
        tbl.appendChild(th);
        const tb = el("tbody");
        for (let i = 0; i < splits.length; i += 1) {
          const s = splits[i];
          const tr = el("tr");
          tr.appendChild(el("td", "num", s.date));
          tr.appendChild(el("td", "num fin-bold", s.ratio));
          const isBonus = s.numerator > s.denominator;
          tr.appendChild(el("td", isBonus ? "c-up" : "c-down", isBonus ? L("منحة أسهم / تجزئة", "Split / Bonus Shares") : L("تخفيض رأس مال (تجزئة عكسية)", "Reverse Split / Capital Reduction")));
          tb.appendChild(tr);
        }
        tbl.appendChild(tb);
        tw.appendChild(tbl);
        spCard.appendChild(tw);
      } else {
        spCard.appendChild(el("p", "fin-muted", L("لا توجد تجزئات أو منح أسهم مسجلة في السجل التاريخي.", "No stock splits or bonus issues recorded.")));
      }
      histGrid.appendChild(spCard);
      root.appendChild(histGrid);

      return root;
    }

    async function ensureSectorMatrixData(market, forceRefresh) {
      const mkt = market === "us" ? "us" : "saudi";
      if (!forceRefresh && ui.sectorMarket === mkt && Array.isArray(ui.sectorRows) && ui.sectorRows.length) {
        return;
      }
      if (ui.sectorLoading && ui.sectorMarket === mkt) return;
      ui.sectorMarket = mkt;
      ui.sectorLoading = true;
      ui.sectorError = "";
      if (ui.tab === "compare") render();
      try {
        if (!window.ZGMarketFundamentals || typeof window.ZGMarketFundamentals.fetch !== "function") {
          throw new Error("Market fundamentals module unavailable");
        }
        const res = await window.ZGMarketFundamentals.fetch(mkt, Boolean(forceRefresh));
        const syms = ctx.getSymbols ? ctx.getSymbols() : [];
        ui.sectorRows = window.ZGMarketFundamentals.enrichRows(res.rows || [], syms, mkt);
        ui.sectorLoading = false;
      } catch (err) {
        ui.sectorLoading = false;
        ui.sectorError = String((err && err.message) || err || "Error");
      }
      if (ui.tab === "compare") render();
    }

    function quartileBounds(values) {
      const clean = values.filter(function (v) { return typeof v === "number" && Number.isFinite(v); }).sort(function (a, b) { return a - b; });
      if (clean.length < 3) return null;
      const q25 = clean[Math.floor((clean.length - 1) * 0.25)];
      const q50 = clean.length % 2 ? clean[Math.floor(clean.length / 2)] : (clean[clean.length / 2 - 1] + clean[clean.length / 2]) / 2;
      const q75 = clean[Math.floor((clean.length - 1) * 0.75)];
      return { q25: q25, q50: q50, q75: q75 };
    }

    function heatClassFor(val, q, higherBetter, positiveOnly) {
      if (!q || val === null || val === undefined || !Number.isFinite(val)) return "";
      if (positiveOnly && val <= 0) return "";
      if (higherBetter) {
        if (val >= q.q75) return "fin-hm-good";
        if (val <= q.q25) return "fin-hm-bad";
      } else {
        if (val <= q.q25) return "fin-hm-good";
        if (val >= q.q75) return "fin-hm-bad";
      }
      return "";
    }

    function renderCompareTab(analysis) {
      const root = el("div", "fin-tab-body");
      const data = analysis.data;
      const syms = ctx.getSymbols ? ctx.getSymbols() : [];
      const curRec = syms.find(function (x) { return x.s === data.symbol; });
      const curSecAr = (curRec && curRec.sec) || "";
      const curSecEn = (curRec && curRec.sece) || (data.profile && data.profile.sector) || "";
      const curInd = (data.profile && data.profile.industry) || "";
      const curSecDisplay = getSectorDisplay(data.symbol, data) || L("القطاع", "Sector");

      // Mode Switcher Bar: Full Sector Matrix vs Head-to-Head Peer Compare
      const modeCard = el("section", "fin-card fin-cmp-mode-card");
      const modeBar = el("div", "fin-card-head-row");
      const modeSeg = el("div", "seg-group");
      const bSec = el("button", "seg-btn" + (ui.compareMode === "sector" ? " active" : ""), L("مصفوفة القطاع كامل (" + curSecDisplay + ")", "Full Sector Matrix (" + curSecDisplay + ")"));
      bSec.type = "button";
      bSec.addEventListener("click", function () {
        ui.compareMode = "sector";
        ensureSectorMatrixData(data.market, false);
        render();
      });
      const bPeer = el("button", "seg-btn" + (ui.compareMode === "peer" ? " active" : ""), L("مقارنة ثنائية مفصّلة (سهم مقابل سهم)", "Deep Head-to-Head Compare"));
      bPeer.type = "button";
      bPeer.addEventListener("click", function () { ui.compareMode = "peer"; render(); });
      modeSeg.appendChild(bSec);
      modeSeg.appendChild(bPeer);
      modeBar.appendChild(modeSeg);

      if (ctx.onOpenScreener) {
        const scrBtn = el("button", "icon-text-btn compact-btn", L("الماسح المالي لكل السوق ↗", "Full Market Screener ↗"));
        scrBtn.type = "button";
        scrBtn.addEventListener("click", function () { ctx.onOpenScreener(); });
        modeBar.appendChild(scrBtn);
      }
      modeCard.appendChild(modeBar);
      root.appendChild(modeCard);

      // =====================================================================
      // MODE A: FULL SECTOR MATRIX (مقارنة بالقطاع كامل)
      // =====================================================================
      if (ui.compareMode === "sector") {
        if (ui.sectorMarket !== data.market || (!ui.sectorRows && !ui.sectorLoading && !ui.sectorError)) {
          ensureSectorMatrixData(data.market, false);
        }

        if (ui.sectorLoading) {
          const sk = el("div", "fin-loading-box");
          sk.appendChild(el("div", "fin-spinner"));
          sk.appendChild(el("strong", "", L("جارٍ بناء مصفوفة القطاع الحرارية لـ ", "Building full sector valuation matrix for ") + curSecDisplay + "..."));
          root.appendChild(sk);
          return root;
        }

        if (ui.sectorError) {
          const eb = el("div", "fin-empty-state");
          eb.appendChild(el("h3", "", L("تعذّر تحميل بيانات مصفوفة القطاع حالياً", "Unable to load sector matrix right now")));
          eb.appendChild(el("p", "fin-muted", ui.sectorError));
          const retry = el("button", "primary-btn compact-btn", L("إعادة المحاولة", "Retry"));
          retry.type = "button";
          retry.addEventListener("click", function () { ensureSectorMatrixData(data.market, true); });
          eb.appendChild(retry);
          root.appendChild(eb);
          return root;
        }

        const allMktRows = Array.isArray(ui.sectorRows) ? ui.sectorRows : [];
        const selfMktRow = allMktRows.find(function (r) { return r.s === data.symbol; }) || null;
        const targetSecAr = (selfMktRow && selfMktRow.secAr) || curSecAr;
        const targetSecEn = (selfMktRow && selfMktRow.secEn) || curSecEn;
        const targetInd = (selfMktRow && selfMktRow.ind) || curInd;

        // Match companies belonging to the same sector (Saudi uses exact TASI catalog sector; US uses industry then sector)
        let peersList = [];
        if (data.market === "saudi" && targetSecAr) {
          peersList = allMktRows.filter(function (r) {
            return (r.inCatalog || r.s === data.symbol) && (r.secAr === targetSecAr || (targetSecEn && r.secEn === targetSecEn));
          });
        } else if (targetInd) {
          peersList = allMktRows.filter(function (r) { return r.ind === targetInd; });
        }
        if (peersList.length < 2 && targetSecEn) {
          peersList = allMktRows.filter(function (r) { return r.secEn === targetSecEn || r.sec === targetSecEn; });
        }
        if (peersList.length < 2) {
          peersList = allMktRows.filter(function (r) { return r.type === data.companyType; }).slice(0, 20);
        }
        if (selfMktRow && !peersList.some(function (r) { return r.s === data.symbol; })) {
          peersList = [selfMktRow].concat(peersList);
        }

        // Compute Sector Quartiles & Medians
        const qPe = quartileBounds(peersList.map(function (r) { return r.pe > 0 && r.pe < 120 ? r.pe : null; }));
        const qPb = quartileBounds(peersList.map(function (r) { return r.pb > 0 && r.pb < 50 ? r.pb : null; }));
        const qRoe = quartileBounds(peersList.map(function (r) { return r.roe; }));
        const qRoic = quartileBounds(peersList.map(function (r) { return r.roic; }));
        const qNm = quartileBounds(peersList.map(function (r) { return r.nm; }));
        const qDy = quartileBounds(peersList.map(function (r) { return r.dy > 0 ? r.dy : null; }));
        const qNi5 = quartileBounds(peersList.map(function (r) { return r.ni5y; }));
        const qDm = quartileBounds(peersList.map(function (r) { return (r.type !== "bank" && r.type !== "insurance") ? r.debtToMcap : null; }));

        // Rank by score for benchmark hero
        const byScore = peersList.slice().sort(function (a, b) {
          if (b.score !== a.score) return b.score - a.score;
          return (b.mcap || 0) - (a.mcap || 0);
        });
        const myRank = byScore.findIndex(function (r) { return r.s === data.symbol; }) + 1;
        const mySnap = data.snapshot || {};
        const myPe = (selfMktRow && selfMktRow.pe) || mySnap.pe;
        const myPb = (selfMktRow && selfMktRow.pb) || mySnap.pb;
        const myRoe = (selfMktRow && selfMktRow.roe) || mySnap.roe;
        const myDy = (selfMktRow && selfMktRow.dy) || mySnap.dividendYield;

        // 1) Sector Position Hero KPIs
        const benchCard = el("section", "fin-card");
        const benchHead = el("div", "fin-card-head-row");
        benchHead.appendChild(el("h3", "fin-card-title", L("موقع السهم وسط قطاع «" + curSecDisplay + "»", "Sector Benchmark Position — " + curSecDisplay)));
        benchHead.appendChild(el("span", "fin-status-pill tone-accent num", peersList.length + " " + L("شركة في القطاع", "Sector Peers")));
        benchCard.appendChild(benchHead);

        const bGrid = el("div", "fin-sec-bench-grid");
        const addBench = function (lbl, valStr, subLbl, subVal, tone) {
          const box = el("div", "fin-kpi-box");
          box.appendChild(el("span", "fin-kpi-lbl", lbl));
          const vEl = el("strong", "fin-kpi-val" + (tone ? " " + tone : ""));
          vEl.appendChild(ltr(valStr));
          box.appendChild(vEl);
          if (subLbl || subVal) {
            const sm = el("small", "fin-kpi-sub");
            if (subLbl) sm.appendChild(document.createTextNode(subLbl));
            if (subVal) sm.appendChild(ltr(subVal));
            box.appendChild(sm);
          }
          bGrid.appendChild(box);
        };

        addBench(
          L("الترتيب بالقوة المالية", "Sector Strength Rank"),
          myRank > 0 ? ("#" + myRank + " / " + peersList.length) : "—",
          selfMktRow ? L("الدرجة: ", "Score: ") : "",
          selfMktRow ? (selfMktRow.score + "/100") : "",
          myRank > 0 && myRank <= Math.max(2, Math.ceil(peersList.length * 0.3)) ? "c-up" : ""
        );
        addBench(
          L("مكرر الربحية مقابل القطاع", "P/E vs Sector Median"),
          myPe > 0 ? (Number(myPe).toFixed(1) + "x") : "—",
          qPe ? L("وسيط القطاع: ", "Sector Med: ") : "",
          qPe ? (qPe.q50.toFixed(1) + "x") : "",
          myPe > 0 && qPe ? (myPe <= qPe.q50 ? "c-up" : "c-down") : ""
        );
        addBench(
          L("السعر للدفترية مقابل القطاع", "P/B vs Sector Median"),
          myPb > 0 ? (Number(myPb).toFixed(2) + "x") : "—",
          qPb ? L("وسيط القطاع: ", "Sector Med: ") : "",
          qPb ? (qPb.q50.toFixed(2) + "x") : "",
          myPb > 0 && qPb ? (myPb <= qPb.q50 ? "c-up" : "") : ""
        );
        addBench(
          L("العائد على الحقوق ROE", "ROE vs Sector Median"),
          myRoe !== null && myRoe !== undefined ? (Number(myRoe).toFixed(1) + "%") : "—",
          qRoe ? L("وسيط القطاع: ", "Sector Med: ") : "",
          qRoe ? (qRoe.q50.toFixed(1) + "%") : "",
          myRoe !== null && qRoe ? (myRoe >= qRoe.q50 ? "c-up" : "c-down") : ""
        );
        addBench(
          L("عائد التوزيعات النقدية", "Yield vs Sector Median"),
          myDy > 0 ? (Number(myDy).toFixed(2) + "%") : "—",
          qDy ? L("وسيط القطاع: ", "Sector Med: ") : "",
          qDy ? (qDy.q50.toFixed(2) + "%") : "",
          myDy > 0 && qDy ? (myDy >= qDy.q50 ? "c-up" : "") : ""
        );
        benchCard.appendChild(bGrid);
        root.appendChild(benchCard);

        // 2) Full Interactive Sector Heatmap Matrix Table
        const matCard = el("section", "fin-card");
        const matHead = el("div", "fin-card-head-row");
        matHead.appendChild(el("h3", "fin-card-title", L("جدول المقارنة الحراري لجميع شركات القطاع", "Full Sector Multiples & Quality Heatmap")));
        const leg = el("div", "fin-sec-legend");
        leg.appendChild(el("span", "fin-hm-pill is-good", L("الأفضل في القطاع (الربع الأعلى)", "Top Quartile")));
        leg.appendChild(el("span", "fin-hm-pill is-bad", L("الأضعف / الأعلى مضاعفاً", "Bottom Quartile")));
        matHead.appendChild(leg);
        matCard.appendChild(matHead);

        // Sort peersList according to ui.sectorSortBy / ui.sectorSortDir
        const sKey = ui.sectorSortBy || "score";
        const sMult = ui.sectorSortDir === "asc" ? 1 : -1;
        const sortedPeers = peersList.slice().sort(function (a, b) {
          const av = a[sKey];
          const bv = b[sKey];
          const aOk = typeof av === "number" && Number.isFinite(av);
          const bOk = typeof bv === "number" && Number.isFinite(bv);
          if (aOk && bOk && av !== bv) return (av - bv) * sMult;
          if (aOk && !bOk) return -1;
          if (!aOk && bOk) return 1;
          return (b.mcap || 0) - (a.mcap || 0);
        });

        const cur = data.currency;
        const fmtMcap = window.ZGMarketFundamentals && window.ZGMarketFundamentals.fmtCompactMoney
          ? function (v) { return window.ZGMarketFundamentals.fmtCompactMoney(v, cur, isAr()); }
          : function (v) { return fmtCompact(v, cur); };

        const COLS = [
          { key: null, ar: "#", en: "#", num: true },
          { key: null, ar: "الشركة", en: "Company", num: false },
          { key: "score", ar: "القوة", en: "Score", num: true },
          { key: "mcap", ar: "القيمة السوقية", en: "Market Cap", num: true },
          { key: "p", ar: "السعر", en: "Price", num: true },
          { key: "pe", ar: "P/E", en: "P/E", num: true, ascDefault: true },
          { key: "pb", ar: "P/B", en: "P/B", num: true, ascDefault: true },
          { key: "roe", ar: "ROE %", en: "ROE %", num: true },
          { key: "roic", ar: "ROIC %", en: "ROIC %", num: true },
          { key: "nm", ar: "هامش صافي", en: "Net Margin", num: true },
          { key: "dy", ar: "التوزيعات", en: "Yield", num: true },
          { key: "ni5y", ar: "نمو 5س", en: "5Y NI", num: true },
          { key: "debtToMcap", ar: "الديون/السوقية", en: "Debt/Mcap", num: true, ascDefault: true },
          { key: null, ar: "مقارنة", en: "Compare", num: false },
        ];

        const tw = el("div", "fin-table-wrap");
        const tbl = el("table", "fin-table fin-sec-table");
        const thead = el("thead");
        const hr = el("tr");
        for (let i = 0; i < COLS.length; i += 1) {
          const c = COLS[i];
          const th = el("th", (c.num ? "num " : "") + (c.key ? "fscr-sortable" : "") + (sKey === c.key ? " is-sorted" : ""));
          th.textContent = (isAr() ? c.ar : c.en) + (sKey === c.key ? (ui.sectorSortDir === "asc" ? " ▲" : " ▼") : "");
          if (c.key) {
            th.addEventListener("click", function () {
              if (ui.sectorSortBy === c.key) ui.sectorSortDir = ui.sectorSortDir === "desc" ? "asc" : "desc";
              else { ui.sectorSortBy = c.key; ui.sectorSortDir = c.ascDefault ? "asc" : "desc"; }
              render();
            });
          }
          hr.appendChild(th);
        }
        thead.appendChild(hr);
        tbl.appendChild(thead);

        const tbody = el("tbody");
        for (let i = 0; i < sortedPeers.length; i += 1) {
          const r = sortedPeers[i];
          const isCur = r.s === data.symbol;
          const tr = el("tr", "fin-sec-row" + (isCur ? " is-current" : ""));

          // Rank
          const tdRk = el("td", "num fin-muted-val");
          tdRk.appendChild(ltr(String(i + 1)));
          tr.appendChild(tdRk);

          // Company cell (click opens that company's full financials)
          const tdCo = el("td", "fin-sticky-col fin-sec-co-cell");
          const coBtn = el("button", "fin-sec-co-btn");
          coBtn.type = "button";
          coBtn.appendChild(el("strong", "num", r.s));
          coBtn.appendChild(el("span", "", isAr() ? r.n : r.ne));
          if (isCur) coBtn.appendChild(el("span", "fin-sec-cur-tag", L("الحالي", "Current")));
          coBtn.addEventListener("click", function () {
            if (!isCur && ctx.onSelectSymbol) ctx.onSelectSymbol(r.s, r.m);
          });
          tdCo.appendChild(coBtn);
          tr.appendChild(tdCo);

          // Score
          const sg = window.ZGMarketFundamentals ? window.ZGMarketFundamentals.scoreGrade(r.score) : { grade: "", cls: "" };
          const tdSc = el("td", "num");
          const scP = el("span", "fin-status-pill fscr-score-pill " + sg.cls);
          scP.appendChild(ltr(r.score + " " + sg.grade));
          tdSc.appendChild(scP);
          tr.appendChild(tdSc);

          // Market Cap
          const tdMc = el("td", "num");
          tdMc.appendChild(ltr(fmtMcap(r.mcap)));
          tr.appendChild(tdMc);

          // Price
          const tdPr = el("td", "num");
          tdPr.appendChild(ltr(r.p !== null ? Number(r.p).toFixed(2) : "—"));
          tr.appendChild(tdPr);

          // Heatmap cells helper
          const addHmCell = function (val, txt, q, higherBetter, positiveOnly) {
            const hc = heatClassFor(val, q, higherBetter, positiveOnly);
            const td = el("td", "num" + (hc ? " " + hc : ""));
            if (txt === "—") td.textContent = "—";
            else td.appendChild(ltr(txt));
            tr.appendChild(td);
          };

          addHmCell(r.pe, r.pe > 0 ? (r.pe.toFixed(1) + "x") : "—", qPe, false, true);
          addHmCell(r.pb, r.pb > 0 ? (r.pb.toFixed(2) + "x") : "—", qPb, false, true);
          addHmCell(r.roe, r.roe !== null ? (r.roe.toFixed(1) + "%") : "—", qRoe, true, false);
          addHmCell(r.roic, r.roic !== null ? (r.roic.toFixed(1) + "%") : "—", qRoic, true, false);
          addHmCell(r.nm, r.nm !== null ? (r.nm.toFixed(1) + "%") : "—", qNm, true, false);
          addHmCell(r.dy, r.dy > 0 ? (r.dy.toFixed(2) + "%") : "—", qDy, true, true);
          addHmCell(r.ni5y, r.ni5y !== null ? ((r.ni5y > 0 ? "+" : "") + r.ni5y.toFixed(1) + "%") : "—", qNi5, true, false);
          if (r.type === "bank" || r.type === "insurance") {
            const tdFin = el("td", "num fin-muted-val", L("مالي", "Fin."));
            tr.appendChild(tdFin);
          } else {
            addHmCell(r.debtToMcap, r.debtToMcap !== null ? (r.debtToMcap.toFixed(1) + "%") : "—", qDm, false, false);
          }

          // Compare Head-to-Head button
          const tdAct = el("td", "fscr-act-cell");
          if (!isCur) {
            const cmpB = el("button", "fscr-act-btn is-primary", L("قارن ⇄", "Compare ⇄"));
            cmpB.type = "button";
            cmpB.addEventListener("click", function () {
              ui.compareMode = "peer";
              loadPeer({ s: r.s, m: r.m });
            });
            tdAct.appendChild(cmpB);
          } else {
            tdAct.appendChild(el("span", "fin-muted-val", "—"));
          }
          tr.appendChild(tdAct);
          tbody.appendChild(tr);
        }
        tbl.appendChild(tbody);

        // Sector Median Footer Row
        const tfoot = el("tfoot");
        const fr = el("tr", "fin-sec-median-row");
        fr.appendChild(el("td", "num", "—"));
        fr.appendChild(el("td", "fin-sticky-col", L("وسيط القطاع (Median)", "Sector Median")));
        const medSc = quartileBounds(peersList.map(function (r) { return r.score; }));
        fr.appendChild(el("td", "num", medSc ? Math.round(medSc.q50) + "/100" : "—"));
        fr.appendChild(el("td", "num", "—"));
        fr.appendChild(el("td", "num", "—"));
        fr.appendChild(el("td", "num", qPe ? qPe.q50.toFixed(1) + "x" : "—"));
        fr.appendChild(el("td", "num", qPb ? qPb.q50.toFixed(2) + "x" : "—"));
        fr.appendChild(el("td", "num", qRoe ? qRoe.q50.toFixed(1) + "%" : "—"));
        fr.appendChild(el("td", "num", qRoic ? qRoic.q50.toFixed(1) + "%" : "—"));
        fr.appendChild(el("td", "num", qNm ? qNm.q50.toFixed(1) + "%" : "—"));
        fr.appendChild(el("td", "num", qDy ? qDy.q50.toFixed(2) + "%" : "—"));
        fr.appendChild(el("td", "num", qNi5 ? (qNi5.q50 > 0 ? "+" : "") + qNi5.q50.toFixed(1) + "%" : "—"));
        fr.appendChild(el("td", "num", qDm ? qDm.q50.toFixed(1) + "%" : "—"));
        fr.appendChild(el("td", "", ""));
        tfoot.appendChild(fr);
        tbl.appendChild(tfoot);

        tw.appendChild(tbl);
        matCard.appendChild(tw);
        root.appendChild(matCard);
        return root;
      }

      // =====================================================================
      // MODE B: HEAD-TO-HEAD DEEP PEER COMPARE (مقارنة ثنائية مفصّلة)
      // =====================================================================
      const curSec = curRec && (curRec.sec || curRec.sece);
      const pickerCard = el("section", "fin-card");
      pickerCard.appendChild(el("h3", "fin-card-title", L("المقارنة المالية المباشرة مع سهم منافس (Peer Comparison)", "Head-to-Head Peer Financial Comparison")));

      // Suggested peers from same market & sector
      const peers = syms.filter(function (x) {
        return x.s !== data.symbol && x.m === data.market && (!curSec || x.sec === curSec || x.sece === curSec);
      }).slice(0, 8);
      const fallbackPeers = peers.length >= 3 ? peers : syms.filter(function (x) {
        return x.s !== data.symbol && x.m === data.market && !/^(TASI|9400|9402)$/.test(x.s);
      }).slice(0, 8);

      const chips = el("div", "fin-peer-chips");
      chips.appendChild(el("span", "fin-muted", L("منافسون مقترحون:", "Suggested peers:")));
      for (let i = 0; i < fallbackPeers.length; i += 1) {
        const p = fallbackPeers[i];
        const b = el("button", "fin-pill" + (ui.peerSymbol === p.s ? " active" : ""), p.s + " · " + (isAr() ? (p.n || p.ne) : (p.ne || p.n)));
        b.type = "button";
        b.addEventListener("click", function () { loadPeer(p); });
        chips.appendChild(b);
      }
      pickerCard.appendChild(chips);

      // Custom symbol input
      const searchForm = el("form", "fin-peer-form");
      const sInp = document.createElement("input");
      sInp.type = "search";
      sInp.className = "field-input compact-input";
      sInp.placeholder = L("أو اكتب رمز أي سهم سعودي أو أمريكي للمقارنة (مثال: 1180، 2010، MSFT)...", "Or enter any Saudi / US ticker (e.g. 1180, 2010, MSFT)...");
      const sBtn = el("button", "primary-btn compact-btn", L("قارن الآن", "Compare"));
      sBtn.type = "submit";
      searchForm.appendChild(sInp);
      searchForm.appendChild(sBtn);
      searchForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        const q = sInp.value.trim().toUpperCase();
        if (!q) return;
        const found = syms.find(function (x) { return x.s === q; }) || { s: q, m: /^\d{4,6}$/.test(q) ? "saudi" : "us" };
        loadPeer(found);
      });
      pickerCard.appendChild(searchForm);
      root.appendChild(pickerCard);

      if (ui.peerLoading) {
        root.appendChild(el("div", "fin-loading-box", L("جارٍ جلب البيانات المالية للسهم المنافس ", "Loading peer financials for ") + ui.peerSymbol + "..."));
        return root;
      }

      if (ui.peerAnalysis) {
        const A = analysis;
        const B = ui.peerAnalysis;
        const sA = A.data.snapshot || {};
        const sB = B.data.snapshot || {};
        const curA = A.data.currency;
        const curB = B.data.currency;

        const getG5 = function (an, key) {
          const g = an.growth.find(function (x) { return x.key === key; });
          return g && g.y5 && g.y5.pct !== null ? g.y5.pct : (g && g.max && g.max.pct !== null ? g.max.pct : null);
        };

        const rows = [
          { lbl: L("تقييم القوة المالية (0–100)", "ZeroGreed Score"), a: A.scorecard.total, b: B.scorecard.total, fmt: function (v) { return v + "/100"; }, higherBetter: true },
          { lbl: L("القيمة السوقية", "Market Cap"), a: sA.marketCap, b: sB.marketCap, fmt: function (v, c) { return fmtCompact(v, c); }, higherBetter: null },
          { lbl: L("هامش الأمان (Margin of Safety)", "Margin of Safety"), a: A.valuation.marginOfSafetyPct, b: B.valuation.marginOfSafetyPct, fmt: function (v) { return fmtPct(v, true); }, higherBetter: true },
          { lbl: L("مكرر الربحية (P/E)", "P/E Ratio"), a: sA.pe, b: sB.pe, fmt: fmtMult, higherBetter: false, positiveOnly: true },
          { lbl: L("السعر للقيمة الدفترية (P/B)", "P/B Ratio"), a: sA.pb, b: sB.pb, fmt: fmtMult, higherBetter: false, positiveOnly: true },
          { lbl: L("السعر للتدفق الحر (P/FCF)", "P/FCF Ratio"), a: sA.pfcf, b: sB.pfcf, fmt: fmtMult, higherBetter: false, positiveOnly: true },
          { lbl: L("العائد على الحقوق (ROE)", "ROE"), a: sA.roe, b: sB.roe, fmt: function (v) { return fmtPct(v); }, higherBetter: true },
          { lbl: L("العائد على رأس المال (ROIC)", "ROIC"), a: sA.roic, b: sB.roic, fmt: function (v) { return fmtPct(v); }, higherBetter: true },
          { lbl: L("هامش صافي الربح", "Net Margin"), a: sA.netMargin, b: sB.netMargin, fmt: function (v) { return fmtPct(v); }, higherBetter: true },
          { lbl: L("نمو الإيرادات المركب (5Y CAGR)", "5Y Revenue CAGR"), a: getG5(A, "revenue"), b: getG5(B, "revenue"), fmt: function (v) { return fmtPct(v, true); }, higherBetter: true },
          { lbl: L("نمو ربحية السهم (5Y CAGR)", "5Y EPS CAGR"), a: getG5(A, "epsDiluted"), b: getG5(B, "epsDiluted"), fmt: function (v) { return fmtPct(v, true); }, higherBetter: true },
          { lbl: L("مقياس بيوتروسكي (0–9)", "Piotroski F-Score"), a: A.piotroski ? A.piotroski.normalized9 : null, b: B.piotroski ? B.piotroski.normalized9 : null, fmt: function (v) { return v + "/9"; }, higherBetter: true },
          { lbl: L("الديون / حقوق الملكية", "Debt / Equity"), a: sA.debtToEquity, b: sB.debtToEquity, fmt: fmtMult, higherBetter: false },
          { lbl: L("عائد التوزيعات النقدية", "Dividend Yield"), a: sA.dividendYield, b: sB.dividendYield, fmt: function (v) { return fmtPct(v); }, higherBetter: true },
          { lbl: L("سنوات التوزيع المتواصلة", "Dividend Streak"), a: sA.continuousDivYears, b: sB.continuousDivYears, fmt: function (v) { return v + " " + L("سنة", "yrs"); }, higherBetter: true },
        ];

        let winsA = 0;
        let winsB = 0;
        const cmpCard = el("section", "fin-card");
        const tw = el("div", "fin-table-wrap");
        const tbl = el("table", "fin-table fin-cmp-table");
        const thead = el("thead");
        const hr = el("tr");
        hr.appendChild(el("th", "", L("المعيار المالي", "Financial Metric")));
        hr.appendChild(el("th", "num", A.data.symbol + " · " + getCompanyDisplayName(A.data.symbol, A.data)));
        hr.appendChild(el("th", "num", B.data.symbol + " · " + getCompanyDisplayName(B.data.symbol, B.data)));
        thead.appendChild(hr);
        tbl.appendChild(thead);

        const tbody = el("tbody");
        for (let i = 0; i < rows.length; i += 1) {
          const r = rows[i];
          const va = num(r.a);
          const vb = num(r.b);
          let win = "";
          if (r.higherBetter !== null && va !== null && vb !== null && (!r.positiveOnly || (va > 0 && vb > 0))) {
            if (r.higherBetter ? va > vb : va < vb) { win = "a"; winsA += 1; }
            else if (r.higherBetter ? vb > va : vb < va) { win = "b"; winsB += 1; }
          }
          const tr = el("tr");
          tr.appendChild(el("td", "fin-sticky-col", r.lbl));
          tr.appendChild(el("td", "num" + (win === "a" ? " fin-cmp-win" : ""), va !== null ? r.fmt(va, curA) : "—"));
          tr.appendChild(el("td", "num" + (win === "b" ? " fin-cmp-win" : ""), vb !== null ? r.fmt(vb, curB) : "—"));
          tbody.appendChild(tr);
        }
        tbl.appendChild(tbody);
        tw.appendChild(tbl);

        const headBar = el("div", "fin-card-head-row");
        headBar.appendChild(el("h3", "fin-card-title", L("نتيجة المقارنة المباشرة", "Head-to-Head Scorecard")));
        headBar.appendChild(el("span", "fin-status-pill tone-accent num", A.data.symbol + " (" + winsA + ")  vs  " + B.data.symbol + " (" + winsB + ")"));
        cmpCard.appendChild(headBar);
        cmpCard.appendChild(tw);
        root.appendChild(cmpCard);
      }

      return root;
    }

    // =========================================================================
    // Master Render
    // =========================================================================
    function render() {
      const box = ctx.container;
      if (!box) return;
      clear(box);

      const page = el("div", "fin-page");

      // Persistent Header
      const header = el("header", "fin-header");
      const idGroup = el("div", "fin-id-group");
      const titleLine = el("div", "fin-title-line");
      titleLine.appendChild(el("span", "fin-sym-badge num", ui.symbol || "—"));
      titleLine.appendChild(el("h1", "fin-company-name", getCompanyDisplayName(ui.symbol, ui.raw)));
      if (ui.raw && ui.raw.ok && !ui.raw.unsupported) {
        titleLine.appendChild(el("span", "fin-type-badge", companyTypeBadge(ui.raw.companyType)));
      }
      idGroup.appendChild(titleLine);

      const metaLine = el("div", "fin-meta-line");
      const sec = getSectorDisplay(ui.symbol, ui.raw);
      if (sec) metaLine.appendChild(el("span", "", sec));
      if (ui.raw && ui.raw.meta && ui.raw.meta.spanFrom) {
        metaLine.appendChild(el("span", "num", L("بيانات مالية منذ ", "Financials since ") + ui.raw.meta.spanFrom + " — " + ui.raw.meta.spanTo + " (" + ui.raw.meta.annualYears + " " + L("سنة", "Y") + " · " + ui.raw.meta.quarterlyCount + " " + L("ربع", "Q") + ")"));
      }
      idGroup.appendChild(metaLine);
      header.appendChild(idGroup);

      const actions = el("div", "fin-header-actions");
      if (ui.analysis && ui.analysis.data && ui.analysis.data.snapshot) {
        const snap = ui.analysis.data.snapshot;
        const pricePill = el("div", "fin-live-price-box");
        const pStrong = el("strong");
        pStrong.appendChild(ltr(fmtPrice(snap.price, ui.analysis.data.currency)));
        pricePill.appendChild(pStrong);
        const fv = ui.analysis.valuation.compositeFair;
        if (fv) {
          const up = ui.analysis.valuation.upsidePct;
          const fvSm = el("small", up >= 0 ? "c-up" : "c-down");
          fvSm.appendChild(document.createTextNode(L("العادلة: ", "Fair: ")));
          fvSm.appendChild(ltr(String(fv)));
          fvSm.appendChild(document.createTextNode(" "));
          fvSm.appendChild(ltr("(" + (up > 0 ? "+" : "") + up + "%)"));
          pricePill.appendChild(fvSm);
        }
        actions.appendChild(pricePill);
      }

      if (ctx.onOpenScreener) {
        const scrBtn = el("button", "icon-text-btn", "");
        scrBtn.type = "button";
        scrBtn.appendChild(el("span", "", L("الماسح المالي الذكي", "Fundamental Screener")));
        scrBtn.addEventListener("click", function () { ctx.onOpenScreener(); });
        actions.appendChild(scrBtn);
      }

      const pickBtn = el("button", "icon-text-btn", "");
      pickBtn.type = "button";
      pickBtn.appendChild(el("span", "", L("تبديل السهم (/)", "Switch Stock (/)")));
      pickBtn.addEventListener("click", function () { if (ctx.onOpenQuickSearch) ctx.onOpenQuickSearch(); });
      actions.appendChild(pickBtn);

      const refBtn = el("button", "icon-text-btn", "");
      refBtn.type = "button";
      refBtn.appendChild(el("span", "", L("تحديث", "Refresh")));
      refBtn.addEventListener("click", function () {
        const sel = ctx.getSelectedItem ? ctx.getSelectedItem() : { s: ui.symbol, m: ui.market };
        loadSymbol(sel, true);
      });
      actions.appendChild(refBtn);

      const chartBtn = el("button", "primary-btn compact-btn", L("عرض على الشارت ↗", "View Chart ↗"));
      chartBtn.type = "button";
      chartBtn.addEventListener("click", function () { if (ctx.onBackToChart) ctx.onBackToChart(); });
      actions.appendChild(chartBtn);

      header.appendChild(actions);
      page.appendChild(header);

      // Sub-Navigation Tabs
      const nav = el("nav", "fin-subnav");
      nav.setAttribute("role", "tablist");
      const tabs = [
        ["overview", L("الملخص والاستدلال", "Overview & Reasoning")],
        ["valuation", L("استراتيجيات التقييم (DCF)", "Valuation Strategies")],
        ["statements", L("القوائم المالية منذ الإدراج", "Full Statements")],
        ["quality", L("الجودة والملاءة والشرعية", "Quality, DuPont & Shariah")],
        ["dividends", L("التوزيعات والمنح (DRIP)", "Dividends & DRIP")],
        ["compare", L("القطاع والمنافسون", "Sector & Peers")],
      ];
      for (let i = 0; i < tabs.length; i += 1) {
        const key = tabs[i][0];
        const b = el("button", "fin-subtab" + (ui.tab === key ? " active" : ""), tabs[i][1]);
        b.type = "button";
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", ui.tab === key ? "true" : "false");
        b.addEventListener("click", function () { ui.tab = key; render(); });
        nav.appendChild(b);
      }
      page.appendChild(nav);

      // Content Body
      const content = el("div", "fin-scroll-area");
      if (ui.loading) {
        const sk = el("div", "fin-loading-box");
        sk.appendChild(el("div", "fin-spinner"));
        sk.appendChild(el("strong", "", L("جارٍ جلب القوائم المالية التاريخية منذ الإدراج وتشغيل استراتيجيات التقييم لـ ", "Fetching full financial history since IPO and running valuation models for ") + ui.symbol + "..."));
        sk.appendChild(el("span", "fin-muted", L("مصادر مدمجة: TradingView (20 سنة) + StockAnalysis (3 قوائم مفصلة) + سجل التوزيعات والمنح", "Fusing 20Y TradingView + 3-Statement StockAnalysis + IPO Dividends & Splits")));
        content.appendChild(sk);
      } else if (ui.raw && ui.raw.unsupported) {
        const un = el("div", "fin-empty-state");
        un.appendChild(el("h3", "", L("التحليل المالي متاح لأسهم الشركات المدرجة (السوق السعودي والأمريكي)", "Fundamental Financials are available for listed equities (Saudi TASI & US Stocks)")));
        un.appendChild(el("p", "fin-muted", L("الأصل المحدد حالياً (" + ui.symbol + ") هو مؤشر عام أو سلعة أو عملة رقمية لا تصدر قوائم مالية. اختر أي شركة من قائمة الأسهم على الجانب (مثل الراجحي 1120، أرامكو 2222، سابك 2010، AAPL).", "The currently selected asset (" + ui.symbol + ") is an index, commodity, or crypto asset. Pick any Saudi or US company from the watchlist.")));
        const quickRow = el("div", "fin-peer-chips");
        [["1120", "saudi", L("1120 · الراجحي", "1120 · Al Rajhi")], ["2222", "saudi", L("2222 · أرامكو", "2222 · Aramco")], ["2010", "saudi", L("2010 · سابك", "2010 · SABIC")], ["7010", "saudi", L("7010 · stc", "7010 · stc")], ["AAPL", "us", "AAPL · Apple"]].forEach(function (q) {
          const qb = el("button", "fin-pill", q[2]);
          qb.type = "button";
          qb.addEventListener("click", function () {
            if (ctx.onSelectSymbol) ctx.onSelectSymbol(q[0], q[1]);
          });
          quickRow.appendChild(qb);
        });
        un.appendChild(quickRow);
        content.appendChild(un);
      } else if (ui.error || !ui.analysis) {
        const errBox = el("div", "fin-empty-state");
        errBox.appendChild(el("h3", "", L("تعذّر تحميل البيانات المالية حالياً", "Unable to load financial data right now")));
        errBox.appendChild(el("p", "fin-muted", ui.error ? String(ui.error) : L("اختر سهماً من القائمة للبدء.", "Select a stock from the watchlist to start.")));
        const retry = el("button", "primary-btn compact-btn", L("إعادة المحاولة", "Retry"));
        retry.type = "button";
        retry.addEventListener("click", function () {
          const sel = ctx.getSelectedItem ? ctx.getSelectedItem() : { s: ui.symbol, m: ui.market };
          loadSymbol(sel, true);
        });
        errBox.appendChild(retry);
        content.appendChild(errBox);
      } else {
        if (ui.tab === "overview") content.appendChild(renderOverviewTab(ui.analysis));
        else if (ui.tab === "valuation") content.appendChild(renderValuationTab(ui.analysis));
        else if (ui.tab === "statements") content.appendChild(renderStatementsTab(ui.analysis));
        else if (ui.tab === "quality") content.appendChild(renderQualityTab(ui.analysis));
        else if (ui.tab === "dividends") content.appendChild(renderDividendsTab(ui.analysis));
        else if (ui.tab === "compare") content.appendChild(renderCompareTab(ui.analysis));
      }

      page.appendChild(content);

      // Persistent Bottom-Right Disclaimer Bar
      const footer = el("footer", "fin-footer-disclaimer");
      footer.appendChild(el("span", "", L(
        "إخلاء مسؤولية: البيانات والنماذج التقييمية المعروضة (DCF وغيرها) حسابات رياضية آلية لأغراض تعليمية وبحثية فقط، ولا تُعد توصية استثمارية أو مشورة مالية مرخّصة.",
        "Disclaimer: Financial data and valuation models (DCF, etc.) are automated mathematical calculations for educational and informational purposes only — not licensed investment advice."
      )));
      page.appendChild(footer);

      box.appendChild(page);
    }

    return {
      open: function (item) {
        ui.active = true;
        if (item) loadSymbol(item, false);
        else render();
      },
      close: function () {
        ui.active = false;
      },
      isActive: function () { return ui.active; },
      onQuoteChanged: function () {
        if (!ui.active || !ui.raw || ui.loading || document.activeElement?.matches("input, textarea")) return;
        recomputeAnalysis();
        render();
      },
      onSymbolChanged: function (item) {
        if (ui.active && item) loadSymbol(item, false);
      },
      onLanguageOrThemeChanged: function () {
        if (ui.active) render();
      },
      setTab: function (tab) {
        ui.tab = tab;
        if (ui.active) render();
      },
    };
  }

  window.ZGFinancialsUI = { create: createFinancialsController };
})();
