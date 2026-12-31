(function () {
  "use strict";

  const STORAGE_PREFIX = "tv_drawings_v1_";
  const FIB_RETRACE_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.272, 1.618];
  const FIB_EXT_LEVELS = [0, 0.618, 1, 1.272, 1.618, 2.618];

  const TOOL_META = {
    cursor: { ar: "تحديد / تحريك", points: 0 },
    trendline: { ar: "خط اتجاه", points: 2 },
    ray: { ar: "شعاع اتجاه", points: 2 },
    extended: { ar: "خط ممتد", points: 2 },
    arrow: { ar: "سهم اتجاهي", points: 2 },
    hline: { ar: "خط أفقي", points: 1 },
    hray: { ar: "شعاع أفقي", points: 1 },
    vline: { ar: "خط عمودي", points: 1 },
    channel: { ar: "قناة متوازية", points: 3 },
    pitchfork: { ar: "شوكة أندروز", points: 3 },
    rect: { ar: "مستطيل / منطقة", points: 2 },
    demand_zone: { ar: "منطقة طلب", points: 2 },
    supply_zone: { ar: "منطقة عرض", points: 2 },
    triangle: { ar: "مثلث فني", points: 3 },
    ellipse: { ar: "دائرة / بيضاوي", points: 2 },
    fib: { ar: "تصحيح فيبوناتشي", points: 2 },
    fib_ext: { ar: "امتداد فيبوناتشي", points: 3 },
    long_pos: { ar: "صفقة شراء (R:R)", points: 2 },
    short_pos: { ar: "صفقة بيع (R:R)", points: 2 },
    price_range: { ar: "نطاق السعر", points: 2 },
    date_range: { ar: "نطاق الزمن", points: 2 },
    date_price_range: { ar: "نطاق السعر والزمن", points: 2 },
    frvp: { ar: "بروفايل الحجم لنطاق السعر (FRVP)", points: 2 },
    avwap: { ar: "VWAP مربوط بنقطة (AVWAP)", points: 1 },
    measure: { ar: "مسطرة قياس", points: 2 },
    polyline: { ar: "مسار / موجات", points: -1 },
    brush: { ar: "فرشاة حرة", points: -2 },
    text: { ar: "نص / ملاحظة", points: 1 },
    callout: { ar: "ملاحظة بسهم", points: 2 },
  };

  const CANVAS_FONT_STACK = '"IBM Plex Sans Arabic", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Tahoma, Arial, sans-serif';

  function fmtPrice(v) {
    if (typeof v !== "number" || !Number.isFinite(v)) return "";
    return Math.abs(v) >= 10 ? v.toFixed(2) : v.toFixed(3);
  }

  function fmtQty(v) {
    if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) return "0";
    if (v >= 10) return Math.floor(v).toLocaleString("en-US");
    if (v >= 1) return Number(v.toFixed(2)).toLocaleString("en-US");
    return v.toFixed(4);
  }

  function fmtMoney(v) {
    if (typeof v !== "number" || !Number.isFinite(v)) return "0";
    const abs = Math.abs(v);
    if (abs >= 100) return Math.round(v).toLocaleString("en-US");
    return v.toFixed(2);
  }

  function fmtVol(v) {
    if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) return "0";
    if (v >= 1e9) return (v / 1e9).toFixed(2) + "B";
    if (v >= 1e6) return (v / 1e6).toFixed(2) + "M";
    if (v >= 1e3) return (v / 1e3).toFixed(1) + "K";
    return Math.round(v).toString();
  }

  function drawRoundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function drawArrowHead(ctx, x, y, angle, size) {
    const sz = size || 7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - sz * Math.cos(angle - 0.45), y - sz * Math.sin(angle - 0.45));
    ctx.moveTo(x, y);
    ctx.lineTo(x - sz * Math.cos(angle + 0.45), y - sz * Math.sin(angle + 0.45));
    ctx.stroke();
  }

  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function distToInfiniteLine(px, py, x1, y1, x2, y2, rayOnly) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    if (rayOnly && t < 0) t = 0;
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function hexToRgba(hex, alpha) {
    const raw = String(hex || "#2962ff").trim();
    const rgbm = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(raw);
    if (rgbm) {
      const r = Math.max(0, Math.min(255, Math.round(Number(rgbm[1]))));
      const g = Math.max(0, Math.min(255, Math.round(Number(rgbm[2]))));
      const b = Math.max(0, Math.min(255, Math.round(Number(rgbm[3]))));
      const baseA = rgbm[4] !== undefined ? Math.max(0, Math.min(1, Number(rgbm[4]))) : 1;
      return "rgba(" + r + "," + g + "," + b + "," + Number((baseA * alpha).toFixed(3)) + ")";
    }
    const clean = raw.replace("#", "");
    if (clean.length !== 6) return "rgba(41, 98, 255, " + alpha + ")";
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
      return "rgba(41, 98, 255, " + alpha + ")";
    }
    return "rgba(" + r + "," + g + "," + b + "," + alpha + ")";
  }

  function makeId() {
    return "d_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
  }

  function toEpochSec(t) {
    if (typeof t === "number" && Number.isFinite(t)) return t;
    const s = String(t || "").trim();
    if (!s) return null;
    if (/^\d+$/.test(s)) {
      const n = Number(s);
      return Number.isFinite(n) ? n : null;
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      const ms = Date.parse(s.slice(0, 10) + "T00:00:00Z");
      return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
    }
    return null;
  }

  function epochToChartTime(ep, isIntraday) {
    if (isIntraday) return Math.round(ep);
    const d = new Date(ep * 1000);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    return yyyy + "-" + mm + "-" + dd;
  }

  function splitChartKey(chartKey) {
    const raw = String(chartKey || "");
    const idx = raw.lastIndexOf("_");
    if (idx <= 0 || idx >= raw.length - 1) {
      return { symbol: raw, tf: "", sharedKey: "" };
    }
    const sym = raw.slice(0, idx);
    const tf = raw.slice(idx + 1);
    const shared = (sym && sym.length <= 28) ? (sym + "_ALL") : "";
    return { symbol: sym, tf: tf, sharedKey: shared };
  }

  class ChartDrawingManager {
    constructor(options) {
      this.container = options.container;
      this.chart = options.chart;
      this.series = options.series;
      this.readOnly = Boolean(options.readOnly);
      this.getTheme = options.getTheme || function () { return "dark"; };
      this.getLang = options.getLang || function () { return "ar"; };
      this.onStateChange = options.onStateChange || function () {};
      this.onRequestText = options.onRequestText || null;
      this.onRequestEdit = options.onRequestEdit || null;
      this.onDrawingsChange = options.onDrawingsChange || null;
      this.onAlertDragEnd = options.onAlertDragEnd || null;
      this.onFocus = typeof options.onFocus === "function" ? options.onFocus : null;

      this.candles = [];
      this.timeToIdx = new Map();
      this.candleTimes = [];
      this.candleEpochs = [];
      this.medianBarSec = 86400;
      this.isIntradayChart = false;
      this.chartKey = "";
      this.symbolKey = "";
      this.timeframe = "";
      this.sharedChartKey = "";
      this._lastSharedJson = null;
      this._lastTfJson = null;

      this.drawings = [];
      this.autoZones = [];
      this.autoTouchpoints = [];
      this.priceAlerts = [];
      this.ichimokuCloud = [];
      this.strategyOverlay = null;
      this.vpvrEnabled = false;
      this.vpvrRows = 28;
      this.riskConfig = { capital: 100000, riskPct: 1, riskMode: "amount", riskAmount: 1000, rrRatio: 2 };
      this.undoStack = [];
      this.hidden = false;
      this.locked = false;
      this.magnet = true;
      this.magnetMode = "weak"; // off | weak | strong
      this.magnetRadius = 24;
      this.stayInDrawingMode = false;
      this.handleSize = 5;
      this.highLowLines = false;
      this.activeTool = "cursor";
      this.defaultColor = "#2962ff";
      this.defaultOpacity = 1;
      this.defaultWidth = 2;
      this.defaultLineStyle = "solid"; // solid | dashed | dotted
      this.defaultFillEnabled = true;
      this.defaultFillColor = "#2962ff";
      this.defaultFillOpacity = 0.14;
      this.defaultDemandColor = "#0F6B1E";
      this.defaultDemandFillColor = "#0F6B1E";
      this.defaultSupplyColor = "#B91C1C";
      this.defaultSupplyFillColor = "#B91C1C";
      this.defaultSyncScope = "all"; // all | tf
      this.defaultExtendRight = false;
      this.defaultShowMidline = false;
      this.defaultShowLabels = true;
      this.defaultLabelStyle = "pill"; // pill | clean | outlined
      this.defaultLabelPos = "right"; // left | center | right
      this.defaultFontSize = 12;
      this.defaultFibSingleColor = false;
      this.defaultZoneFillOpacity = 0.18;
      this.toolDefaults = {};
      try {
        const savedTD = window.localStorage.getItem("zg_draw_tool_defaults_v1");
        if (savedTD) {
          const parsed = JSON.parse(savedTD);
          if (parsed && typeof parsed === "object") this.toolDefaults = parsed;
        }
      } catch (_) {}
      this.activeTemplate = null;
      this.activeTemplateTool = "";

      this.selectedId = null;
      this.draft = null; // drawing currently being placed
      this.hoverPt = null; // { logical, price, x, y }
      this.dragState = null; // { mode: 'handle'|'move', id, handleIdx, startPt, origPts }
      this.alertDragState = null; // { id, origPrice, price, condition, alert }
      this.rafId = null;
      this._rendering = false;
      this._paneCellEl = null;
      this._chartHpr = 0;
      this._chartVpr = 0;
      this._syncPrimitive = null;
      this._primitiveAttached = false;
      this._requestPrimitiveUpdate = null;

      this.canvas = document.createElement("canvas");
      this.canvas.className = "draw-canvas" + (this.readOnly ? " read-only" : "");
      this.container.appendChild(this.canvas);
      this.ctx = this.canvas.getContext("2d");

      this._initSyncPrimitive();
      this._bindChartSync();
      if (!this.readOnly) {
        this._bindPointerEvents();
      }
      this.resize();
      this._updateInteractivity();
    }

    _initSyncPrimitive() {
      const self = this;
      const renderer = {
        draw: function (target) {
          if (target && typeof target.useBitmapCoordinateSpace === "function") {
            target.useBitmapCoordinateSpace(function (scope) {
              self._chartHpr = scope.horizontalPixelRatio || (window.devicePixelRatio || 1);
              self._chartVpr = scope.verticalPixelRatio || self._chartHpr;
              if (self.strategyOverlay) {
                self._drawStrategyOverlayBitmap(scope);
              }
            });
          }
          if (!self._rendering) {
            if (self.rafId !== null) {
              window.cancelAnimationFrame(self.rafId);
              self.rafId = null;
            }
            self.render();
          }
        },
      };
      const views = [{
        zOrder: function () { return "top"; },
        renderer: function () { return renderer; },
      }];
      this._syncPrimitive = {
        attached: function (param) {
          self._requestPrimitiveUpdate = param && typeof param.requestUpdate === "function" ? param.requestUpdate : null;
        },
        detached: function () {
          self._requestPrimitiveUpdate = null;
        },
        paneViews: function () { return views; },
      };
      this._attachSyncPrimitive(this.series);
    }

    _attachSyncPrimitive(seriesObj) {
      this._primitiveAttached = false;
      if (!seriesObj || !this._syncPrimitive || typeof seriesObj.attachPrimitive !== "function") return;
      try {
        seriesObj.attachPrimitive(this._syncPrimitive);
        this._primitiveAttached = true;
      } catch (_) {
        this._primitiveAttached = false;
      }
    }

    _bindChartSync() {
      const self = this;
      const schedule = function () { self.requestRender(); };
      this.chart.timeScale().subscribeVisibleLogicalRangeChange(schedule);
      this.chart.timeScale().subscribeVisibleTimeRangeChange(schedule);
      this.chart.subscribeCrosshairMove(schedule);
      this.container.addEventListener("wheel", schedule, { passive: true });
      this.container.addEventListener("pointermove", function () {
        if (self.drawings.length || self.draft || self.autoZones.length || self.autoTouchpoints.length || self.priceAlerts.length || self.vpvrEnabled || self.ichimokuCloud.length || self.highLowLines || self.strategyOverlay) {
          self.requestRender();
        }
      }, { passive: true });

      if (typeof ResizeObserver === "function") {
        this._ro = new ResizeObserver(function () {
          self.resize();
        });
        this._ro.observe(this.container);
      }
    }

    resize() {
      this._paneCellEl = null;
      const rect = this.container.getBoundingClientRect();
      const w = Math.max(1, rect.width || this.container.clientWidth || 1);
      const h = Math.max(1, rect.height || this.container.clientHeight || 1);
      const dpr = Math.min(4, window.devicePixelRatio || 1);
      this.width = w;
      this.height = h;
      this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.requestRender();
    }

    setSeries(newSeries) {
      if (!newSeries) return;
      if (this.series && this.series !== newSeries && this._syncPrimitive && typeof this.series.detachPrimitive === "function") {
        try { this.series.detachPrimitive(this._syncPrimitive); } catch (_) {}
      }
      this.series = newSeries;
      this._paneCellEl = null;
      this._attachSyncPrimitive(newSeries);
      if (this._requestPrimitiveUpdate) {
        try { this._requestPrimitiveUpdate(); } catch (_) {}
      }
      this.requestRender();
    }

    setContext(chartKey, candles) {
      this.finishDraft(true);
      this.chartKey = String(chartKey || "");
      const parts = splitChartKey(this.chartKey);
      this.symbolKey = parts.symbol;
      this.timeframe = parts.tf;
      this.sharedChartKey = parts.sharedKey;

      this.candles = Array.isArray(candles) ? candles : [];
      this.timeToIdx = new Map();
      this.candleTimes = new Array(this.candles.length);
      this.candleEpochs = new Array(this.candles.length);
      this.isIntradayChart = Boolean(this.candles.length && typeof this.candles[0].time === "number");
      for (let i = 0; i < this.candles.length; i += 1) {
        const key = String(this.candles[i].time);
        this.timeToIdx.set(key, i);
        this.candleTimes[i] = key;
        this.candleEpochs[i] = toEpochSec(this.candles[i].time);
      }
      // Compute median bar spacing in seconds for accurate cross-TF extrapolation
      const diffs = [];
      const sampleEnd = Math.min(this.candleEpochs.length - 1, 60);
      const startOff = Math.max(0, this.candleEpochs.length - 1 - sampleEnd);
      for (let i = startOff + 1; i < this.candleEpochs.length; i += 1) {
        const d = this.candleEpochs[i] - this.candleEpochs[i - 1];
        if (Number.isFinite(d) && d > 0) diffs.push(d);
      }
      if (diffs.length) {
        diffs.sort(function (a, b) { return a - b; });
        this.medianBarSec = diffs[diffs.length >> 1] || 86400;
      } else {
        this.medianBarSec = this.isIntradayChart ? 900 : 86400;
      }

      this.selectedId = null;
      this.undoStack = [];
      this.autoZones = [];
      this.autoTouchpoints = [];
      this._loadCombinedDrawings();
      this._emitState();
      this.requestRender();
    }

    _loadCombinedDrawings() {
      const shared = this.sharedChartKey ? this._loadFromStorage(this.sharedChartKey) : [];
      const tfOnly = this.chartKey ? this._loadFromStorage(this.chartKey) : [];
      const merged = [];
      const seen = new Set();
      for (let i = 0; i < shared.length; i += 1) {
        const d = shared[i];
        if (seen.has(d.id)) continue;
        if (d.syncScope !== "custom") d.syncScope = "all";
        seen.add(d.id);
        merged.push(d);
      }
      for (let i = 0; i < tfOnly.length; i += 1) {
        const d = tfOnly[i];
        if (seen.has(d.id)) continue;
        d.syncScope = "tf";
        if (!d.originTf) d.originTf = this.timeframe;
        seen.add(d.id);
        merged.push(d);
      }
      this.drawings = merged;
      this._lastSharedJson = JSON.stringify(shared);
      this._lastTfJson = JSON.stringify(tfOnly);
    }

    reloadFromStorage() {
      if (!this.chartKey) return;
      this._loadCombinedDrawings();
      if (this.selectedId && !this.drawings.some(function (d) { return d.id === this.selectedId; }, this)) {
        this.selectedId = null;
      }
      this.requestRender();
    }

    getSharedChartKey() {
      return this.sharedChartKey || "";
    }

    getDrawingsForKey(targetKey) {
      if (!targetKey) return [];
      if (targetKey === this.sharedChartKey) {
        return this.drawings.filter(function (d) { return d.syncScope !== "tf"; });
      }
      if (targetKey === this.chartKey) {
        return this.drawings.filter(function (d) { return d.syncScope === "tf"; });
      }
      return [];
    }

    setAutoZones(zones) {
      this.autoZones = Array.isArray(zones) ? zones.slice(0, 8) : [];
      this.requestRender();
    }

    setAutoTouchpoints(tps) {
      this.autoTouchpoints = Array.isArray(tps) ? tps.slice(0, 24) : [];
      this.requestRender();
    }

    hasAutoZones() {
      return this.autoZones.length > 0 || this.autoTouchpoints.length > 0 || this.vpvrEnabled || this.ichimokuCloud.length > 0 || this.priceAlerts.length > 0;
    }

    _applyPositionRR(item, ratio) {
      if (!item || (item.type !== "long_pos" && item.type !== "short_pos")) return false;
      if (!Array.isArray(item.points) || item.points.length < 3) return false;
      const r = Number(ratio);
      if (!Number.isFinite(r) || r < 0.1 || r > 50) return false;
      const entry = Number(item.points[0].price);
      const stop = Number(item.points[2].price);
      if (!Number.isFinite(entry) || !Number.isFinite(stop) || entry <= 0) return false;
      const dir = item.type === "long_pos" ? 1 : -1;
      const risk = Math.abs(entry - stop);
      if (risk > 1e-6) {
        const nextTarget = Math.max(0.001, entry + dir * risk * r);
        item.points[1].price = Number(nextTarget.toFixed(4));
      }
      item.rrRatio = Number(r.toFixed(2));
      return true;
    }

    setRiskConfig(cfg, silent) {
      if (!cfg || typeof cfg !== "object") return;
      const cap = Number(cfg.capital);
      const pct = Number(cfg.riskPct);
      const amt = Number(cfg.riskAmount);
      const rr = Number(cfg.rrRatio);
      if (Number.isFinite(cap) && cap > 0) this.riskConfig.capital = cap;
      if (Number.isFinite(pct) && pct > 0 && pct <= 100) this.riskConfig.riskPct = pct;
      if (cfg.riskMode === "amount" || cfg.riskMode === "pct") this.riskConfig.riskMode = cfg.riskMode;
      if (Number.isFinite(amt) && amt >= 1 && amt <= 100000000) this.riskConfig.riskAmount = Number(amt.toFixed(2));
      if (Number.isFinite(rr) && rr >= 0.1 && rr <= 50) this.riskConfig.rrRatio = Number(rr.toFixed(2));
      if (!silent) {
        const sel = this.getSelected();
        if (sel && (sel.type === "long_pos" || sel.type === "short_pos")) {
          sel.capital = this.riskConfig.capital;
          sel.riskPct = this.riskConfig.riskPct;
          sel.riskMode = this.riskConfig.riskMode;
          sel.riskAmount = this.riskConfig.riskAmount;
          if (cfg.applyRR && Number.isFinite(rr) && rr >= 0.1 && rr <= 50) {
            this._pushUndo();
            this._applyPositionRR(sel, rr);
          }
          this._saveToStorage();
          this._emitState();
        }
      }
      this.requestRender();
    }

    setPriceAlerts(alerts) {
      this.priceAlerts = Array.isArray(alerts) ? alerts.slice(0, 30) : [];
      this.requestRender();
    }

    setVolumeProfileConfig(enabled, rows) {
      this.vpvrEnabled = Boolean(enabled);
      const r = Math.round(Number(rows) || 28);
      this.vpvrRows = Math.max(10, Math.min(60, r));
      this.requestRender();
    }

    setIchimokuCloud(cloudArr) {
      this.ichimokuCloud = Array.isArray(cloudArr) ? cloudArr : [];
      this.requestRender();
    }

    setStrategyOverlay(data) {
      this.strategyOverlay = data && typeof data === "object" ? data : null;
      if (this._requestPrimitiveUpdate) {
        try { this._requestPrimitiveUpdate(); } catch (_) {}
      }
      this.requestRender();
    }

    hitTestAlertAtClient(clientX, clientY) {
      const pos = this._clientToPaneXY(clientX, clientY);
      return this._hitTestAlert(pos.x, pos.y);
    }

    _hitTestAlert(mx, my) {
      if (!this.priceAlerts.length || !this.series) return null;
      const bounds = this._getPlotBounds();
      if (mx < 0 || mx > bounds.plotW || my < 0 || my > bounds.plotH) return null;
      for (let i = this.priceAlerts.length - 1; i >= 0; i -= 1) {
        const a = this.priceAlerts[i];
        if (!a || a.active === false || typeof a.targetPrice !== "number") continue;
        const y = this.series.priceToCoordinate(a.targetPrice);
        if (y === null || !Number.isFinite(y)) continue;
        if (Math.abs(my - y) <= 7) {
          return a;
        }
      }
      return null;
    }

    setTool(tool, silent) {
      if (!TOOL_META[tool]) return;
      if (this.draft) this.finishDraft(true, silent);
      if (tool !== "cursor" && this.activeTemplate && this.activeTemplateTool && tool !== this.activeTemplateTool) {
        this.activeTemplate = null;
        this.activeTemplateTool = "";
      }
      this.activeTool = tool;
      if (tool !== "cursor") {
        this.selectedId = null;
      } else {
        this.hoverPt = null;
      }
      this._updateInteractivity();
      if (!silent) this._emitState();
      this.requestRender();
    }

    setMagnet(enabled, silent) {
      this.magnet = Boolean(enabled);
      if (!this.magnet) this.magnetMode = "off";
      else if (this.magnetMode === "off") this.magnetMode = "weak";
      if (!silent) this._emitState();
    }

    setHighLowLines(enabled) {
      this.highLowLines = Boolean(enabled);
      this.requestRender();
    }

    setGlobalConfig(cfg, silent) {
      if (!cfg || typeof cfg !== "object") return;
      const isHex = function (v) { return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v); };
      if (isHex(cfg.drawDefaultColor)) this.defaultColor = cfg.drawDefaultColor;
      if (Number.isFinite(Number(cfg.drawDefaultOpacity))) {
        this.defaultOpacity = Math.max(0.05, Math.min(1, Number(cfg.drawDefaultOpacity)));
      }
      if (Number.isFinite(Number(cfg.drawDefaultWidth))) {
        this.defaultWidth = Math.max(1, Math.min(6, Math.round(Number(cfg.drawDefaultWidth))));
      }
      if (cfg.drawDefaultLineStyle === "solid" || cfg.drawDefaultLineStyle === "dashed" || cfg.drawDefaultLineStyle === "dotted") {
        this.defaultLineStyle = cfg.drawDefaultLineStyle;
      }
      if (typeof cfg.drawDefaultFillEnabled === "boolean") this.defaultFillEnabled = cfg.drawDefaultFillEnabled;
      if (isHex(cfg.drawDefaultFillColor)) this.defaultFillColor = cfg.drawDefaultFillColor;
      if (Number.isFinite(Number(cfg.drawDefaultFillOpacity))) {
        this.defaultFillOpacity = Math.max(0, Math.min(0.85, Number(cfg.drawDefaultFillOpacity)));
      }
      if (isHex(cfg.drawDemandColor)) this.defaultDemandColor = cfg.drawDemandColor;
      if (isHex(cfg.drawDemandFillColor)) this.defaultDemandFillColor = cfg.drawDemandFillColor;
      if (isHex(cfg.drawSupplyColor)) this.defaultSupplyColor = cfg.drawSupplyColor;
      if (isHex(cfg.drawSupplyFillColor)) this.defaultSupplyFillColor = cfg.drawSupplyFillColor;
      if (Number.isFinite(Number(cfg.drawZoneFillOpacity))) {
        this.defaultZoneFillOpacity = Math.max(0, Math.min(0.85, Number(cfg.drawZoneFillOpacity)));
      }
      if (typeof cfg.drawStayMode === "boolean") this.stayInDrawingMode = cfg.drawStayMode;
      if (cfg.drawMagnetMode === "off" || cfg.drawMagnetMode === "weak" || cfg.drawMagnetMode === "strong") {
        this.magnetMode = cfg.drawMagnetMode;
        this.magnet = cfg.drawMagnetMode !== "off";
      }
      if (Number.isFinite(Number(cfg.drawMagnetRadius))) {
        this.magnetRadius = Math.max(6, Math.min(60, Math.round(Number(cfg.drawMagnetRadius))));
      }
      if (Number.isFinite(Number(cfg.drawHandleSize))) {
        this.handleSize = Math.max(3, Math.min(9, Math.round(Number(cfg.drawHandleSize))));
      }
      if (cfg.drawDefaultSyncScope === "all" || cfg.drawDefaultSyncScope === "tf") {
        this.defaultSyncScope = cfg.drawDefaultSyncScope;
      }
      if (typeof cfg.drawDefaultExtendRight === "boolean") this.defaultExtendRight = cfg.drawDefaultExtendRight;
      if (typeof cfg.drawDefaultShowMidline === "boolean") this.defaultShowMidline = cfg.drawDefaultShowMidline;
      if (typeof cfg.drawDefaultShowLabels === "boolean") this.defaultShowLabels = cfg.drawDefaultShowLabels;
      if (cfg.drawDefaultLabelStyle === "pill" || cfg.drawDefaultLabelStyle === "clean" || cfg.drawDefaultLabelStyle === "outlined") {
        this.defaultLabelStyle = cfg.drawDefaultLabelStyle;
      }
      if (cfg.drawDefaultLabelPos === "left" || cfg.drawDefaultLabelPos === "center" || cfg.drawDefaultLabelPos === "right") {
        this.defaultLabelPos = cfg.drawDefaultLabelPos;
      }
      if (Number.isFinite(Number(cfg.drawDefaultFontSize))) {
        this.defaultFontSize = Math.max(9, Math.min(28, Math.round(Number(cfg.drawDefaultFontSize))));
      }
      if (typeof cfg.drawFibSingleColor === "boolean") this.defaultFibSingleColor = cfg.drawFibSingleColor;
      if (typeof cfg.highLowLines === "boolean") this.highLowLines = cfg.highLowLines;
      if (!silent) this._emitState();
      this.requestRender();
    }

    setToolDefault(type, source) {
      if (!type || !source || typeof source !== "object") return false;
      const keys = [
        "color", "strokeEnabled", "width", "lineStyle", "opacity", "borderRadius",
        "leftEnd", "rightEnd", "fillEnabled", "fillColor", "fillOpacity", "fillGradient",
        "extendLeft", "extendRight", "showMidline", "midlineColor", "midlineStyle",
        "showLabel", "showPrice", "labelPos", "labelVAlign", "labelStyle", "labelBgColor",
        "textColor", "fontSize", "fontBold", "fontItalic",
        "showPriceDiff", "showBarsCount", "showAngle", "showMidDot",
        "reverseFib", "fibShowPercent", "fibShowPrices", "fibSingleColor", "fibLevels", "fibLevelColors",
        "profitColor", "stopColor", "entryColor",
        "frvpRows", "frvpPocColor", "frvpVaColor",
        "avwapBand2", "avwapBandColor", "syncScope", "visibleTfs"
      ];
      const snap = {};
      for (let i = 0; i < keys.length; i += 1) {
        const k = keys[i];
        if (source[k] !== undefined) snap[k] = JSON.parse(JSON.stringify(source[k]));
      }
      this.toolDefaults[type] = snap;
      try {
        window.localStorage.setItem("zg_draw_tool_defaults_v1", JSON.stringify(this.toolDefaults));
      } catch (_) {}
      return true;
    }

    _reloadToolDefaults() {
      try {
        const savedTD = window.localStorage.getItem("zg_draw_tool_defaults_v1");
        if (savedTD) {
          const parsed = JSON.parse(savedTD);
          if (parsed && typeof parsed === "object") this.toolDefaults = parsed;
        } else {
          this.toolDefaults = {};
        }
      } catch (_) {}
    }

    getToolDefault(type) {
      this._reloadToolDefaults();
      return (type && this.toolDefaults && this.toolDefaults[type]) ? this.toolDefaults[type] : null;
    }

    getFactoryToolDefaults(type) {
      const base = {
        color: "#2962ff",
        strokeEnabled: true,
        width: 1,
        lineStyle: "solid",
        opacity: 1,
        borderRadius: 0,
        leftEnd: "normal",
        rightEnd: "normal",
        fillEnabled: true,
        fillColor: "#2962ff",
        fillOpacity: 0.14,
        fillGradient: false,
        extendLeft: false,
        extendRight: false,
        showMidline: false,
        midlineStyle: "dashed",
        showLabel: true,
        showPrice: true,
        labelPos: "right",
        labelVAlign: "middle",
        labelStyle: "pill",
        textColor: "",
        fontSize: 12,
        fontBold: true,
        fontItalic: false,
        showPriceDiff: true,
        showBarsCount: true,
        showAngle: false,
        showMidDot: false,
        syncScope: "all",
      };
      if (type === "demand_zone") {
        return Object.assign(base, {
          color: "#0F6B1E",
          fillColor: "#0F6B1E",
          fillOpacity: 0.18,
          extendRight: true,
          labelPos: "right",
        });
      }
      if (type === "supply_zone") {
        return Object.assign(base, {
          color: "#B91C1C",
          fillColor: "#B91C1C",
          fillOpacity: 0.18,
          extendRight: true,
          labelPos: "right",
        });
      }
      if (type === "fib" || type === "fib_ext") {
        return Object.assign(base, {
          labelPos: "left",
          fibLevels: (type === "fib_ext" ? FIB_EXT_LEVELS : FIB_RETRACE_LEVELS).slice(),
          fibLevelColors: {},
          reverseFib: false,
          fibShowPercent: true,
          fibShowPrices: true,
          fibSingleColor: false,
        });
      }
      if (type === "long_pos" || type === "short_pos") {
        return Object.assign(base, {
          profitColor: "#089981",
          stopColor: "#f23645",
          entryColor: "#787b86",
          fillOpacity: 0.22,
        });
      }
      if (type === "frvp") {
        return Object.assign(base, {
          frvpRows: 24,
          frvpPocColor: "#f59e0b",
          frvpVaColor: "#2962ff",
        });
      }
      if (type === "avwap") {
        return Object.assign(base, {
          avwapBand2: false,
          avwapBandColor: "#2962ff",
        });
      }
      return base;
    }

    resetToolDefault(type, applyToId) {
      if (!type) return null;
      this._reloadToolDefaults();
      delete this.toolDefaults[type];
      try {
        window.localStorage.setItem("zg_draw_tool_defaults_v1", JSON.stringify(this.toolDefaults));
      } catch (_) {}
      if (type === "demand_zone") {
        this.defaultDemandColor = "#0F6B1E";
        this.defaultDemandFillColor = "#0F6B1E";
        this.defaultZoneFillOpacity = 0.18;
      } else if (type === "supply_zone") {
        this.defaultSupplyColor = "#B91C1C";
        this.defaultSupplyFillColor = "#B91C1C";
        this.defaultZoneFillOpacity = 0.18;
      }
      const factory = this.getFactoryToolDefaults(type);
      if (applyToId) {
        const item = this.drawings.find(function (d) { return d.id === applyToId; });
        if (item) {
          delete item.midlineColor;
          delete item.labelBgColor;
          if (type === "fib" || type === "fib_ext") item.fibLevelColors = {};
          this.updateDrawingById(applyToId, factory, false, true);
          return item;
        }
      }
      this._emitState();
      this.requestRender();
      return null;
    }

    applyDefaultsToAll() {
      if (!this.drawings.length) return 0;
      this._pushUndo();
      let count = 0;
      for (let i = 0; i < this.drawings.length; i += 1) {
        const d = this.drawings[i];
        if (d.locked) continue;
        if (d.type === "demand_zone") {
          d.color = this.defaultDemandColor;
          d.fillColor = this.defaultDemandFillColor;
          d.fillOpacity = this.defaultZoneFillOpacity;
        } else if (d.type === "supply_zone") {
          d.color = this.defaultSupplyColor;
          d.fillColor = this.defaultSupplyFillColor;
          d.fillOpacity = this.defaultZoneFillOpacity;
        } else {
          d.color = this.defaultColor;
          d.fillColor = this.defaultFillColor;
          d.fillOpacity = this.defaultFillOpacity;
        }
        d.width = this.defaultWidth;
        d.lineStyle = this.defaultLineStyle;
        d.opacity = this.defaultOpacity;
        d.fillEnabled = this.defaultFillEnabled;
        d.showLabel = this.defaultShowLabels;
        d.labelStyle = this.defaultLabelStyle;
        d.labelPos = this.defaultLabelPos;
        d.fontSize = this.defaultFontSize;
        if (d.type === "fib" || d.type === "fib_ext") d.fibSingleColor = this.defaultFibSingleColor;
        count += 1;
      }
      this._saveToStorage();
      this._emitState();
      this.requestRender();
      return count;
    }

    reorderDrawingById(id, dir) {
      const idx = this.drawings.findIndex(function (d) { return d.id === id; });
      if (idx === -1) return false;
      const len = this.drawings.length;
      if (len < 2) return false;
      let target = idx;
      if (dir === "front") target = len - 1;
      else if (dir === "back") target = 0;
      else if (dir === "up") target = Math.min(len - 1, idx + 1);
      else if (dir === "down") target = Math.max(0, idx - 1);
      if (target === idx) return false;
      this._pushUndo();
      const item = this.drawings.splice(idx, 1)[0];
      this.drawings.splice(target, 0, item);
      if (!skipRemember && item.type) {
        const nonStyleKeys = { locked: 1, hidden: 1, pointPrices: 1, labelText: 1, capital: 1, riskPct: 1, riskMode: 1, riskAmount: 1, rrRatio: 1 };
        const patchKeys = Object.keys(patch);
        let hasStyleEdit = false;
        for (let i = 0; i < patchKeys.length; i += 1) {
          if (!nonStyleKeys[patchKeys[i]]) { hasStyleEdit = true; break; }
        }
        if (hasStyleEdit) {
          this._reloadToolDefaults();
          this.setToolDefault(item.type, item);
        }
      }
      this._saveToStorage();
      this._emitState();
      this.requestRender();
      return true;
    }

    shiftPointLogical(id, ptIdx, delta) {
      const item = this.drawings.find(function (d) { return d.id === id; });
      if (!item || !Array.isArray(item.points) || ptIdx < 0 || ptIdx >= item.points.length) return false;
      const step = Number(delta);
      if (!Number.isFinite(step) || step === 0) return false;
      this._pushUndo();
      const curLog = this._resolveLogical(item.points[ptIdx]);
      item.points[ptIdx] = this._anchorPoint(curLog + step, item.points[ptIdx].price);
      this._saveToStorage();
      this._emitState();
      this.requestRender();
      return true;
    }

    _isVisibleOnCurrentTf(d) {
      if (!d) return false;
      if (d.syncScope === "custom" && Array.isArray(d.visibleTfs)) {
        if (!this.timeframe) return true;
        return d.visibleTfs.indexOf(this.timeframe) !== -1;
      }
      return true;
    }

    setHidden(hidden, silent) {
      this.hidden = Boolean(hidden);
      if (this.hidden) this.selectedId = null;
      if (!silent) this._emitState();
      this.requestRender();
    }

    setLocked(locked, silent) {
      this.locked = Boolean(locked);
      if (this.locked) {
        this.selectedId = null;
        this.dragState = null;
      }
      if (!silent) this._emitState();
      this.requestRender();
    }

    setDefaultStyle(patch) {
      if (!patch || typeof patch !== "object") return;
      if (patch.color) this.defaultColor = patch.color;
      if (patch.width) this.defaultWidth = Number(patch.width) || 1;
      if (patch.lineStyle) this.defaultLineStyle = patch.lineStyle;
      if (patch.opacity !== undefined) {
        const op = Number(patch.opacity);
        if (Number.isFinite(op)) this.defaultOpacity = Math.max(0.05, Math.min(1, Number(op.toFixed(2))));
      }
      if (patch.labelPos === "left" || patch.labelPos === "center" || patch.labelPos === "right") {
        this.defaultLabelPos = patch.labelPos;
      }
      if (patch.fillOpacity !== undefined) {
        const fo = Number(patch.fillOpacity);
        if (Number.isFinite(fo)) this.defaultZoneFillOpacity = Math.max(0, Math.min(0.85, Number(fo.toFixed(2))));
      }
    }

    clearSelection(silent) {
      if (!this.selectedId && !this.dragState) return;
      this.selectedId = null;
      this.dragState = null;
      if (!silent) this._emitState();
      this.requestRender();
    }

    hitTestAtClient(clientX, clientY) {
      const pos = this._clientToPaneXY(clientX, clientY);
      return this._hitTest(pos.x, pos.y);
    }

    deleteById(id) {
      const idx = this.drawings.findIndex(function (d) { return d.id === id; });
      if (idx === -1) return false;
      this._pushUndo();
      this.drawings.splice(idx, 1);
      if (this.selectedId === id) this.selectedId = null;
      this._saveToStorage();
      this._emitState();
      this.requestRender();
      return true;
    }

    duplicateById(id) {
      const orig = this.drawings.find(function (d) { return d.id === id; });
      if (!orig) return false;
      this._pushUndo();
      const clone = JSON.parse(JSON.stringify(orig));
      clone.id = makeId();
      for (let i = 0; i < clone.points.length; i += 1) {
        const curLog = this._resolveLogical(clone.points[i]) + 3;
        clone.points[i] = this._anchorPoint(curLog, clone.points[i].price);
      }
      this.drawings.push(clone);
      this.selectedId = clone.id;
      this._saveToStorage();
      this._emitState();
      this.requestRender();
      return true;
    }

    setStyle(patch) {
      if (patch.color) this.defaultColor = patch.color;
      if (patch.width) this.defaultWidth = Number(patch.width) || 1;
      if (patch.lineStyle) this.defaultLineStyle = patch.lineStyle;
      if (patch.opacity !== undefined) {
        const op = Number(patch.opacity);
        if (Number.isFinite(op)) this.defaultOpacity = Math.max(0.05, Math.min(1, Number(op.toFixed(2))));
      }
      if (patch.labelPos === "left" || patch.labelPos === "center" || patch.labelPos === "right") {
        this.defaultLabelPos = patch.labelPos;
      }
      if (patch.fillOpacity !== undefined) {
        const fo = Number(patch.fillOpacity);
        if (Number.isFinite(fo)) this.defaultZoneFillOpacity = Math.max(0, Math.min(0.85, Number(fo.toFixed(2))));
      }

      if (this.selectedId) {
        const nextPatch = Object.assign({}, patch);
        const cur = this.getSelected();
        if (cur && nextPatch.color && !nextPatch.fillColor && (cur.type === "demand_zone" || cur.type === "supply_zone" || cur.type === "rect" || cur.type === "price_range")) {
          if (!cur.fillColor || cur.fillColor === cur.color) nextPatch.fillColor = nextPatch.color;
        }
        this.updateDrawingById(this.selectedId, nextPatch, false);
        return;
      }
      if (this.activeTool && this.activeTool !== "cursor") {
        this._reloadToolDefaults();
        const prevDef = Object.assign({}, this.toolDefaults[this.activeTool] || {});
        const nextDef = Object.assign(prevDef, patch);
        if (patch.color && !patch.fillColor && (this.activeTool === "demand_zone" || this.activeTool === "supply_zone" || this.activeTool === "rect" || this.activeTool === "price_range")) {
          nextDef.fillColor = patch.color;
        }
        this.setToolDefault(this.activeTool, nextDef);
      }
      this._emitState();
      this.requestRender();
    }

    updateDrawingById(id, patch, skipUndo, skipRemember) {
      const item = this.drawings.find(function (d) { return d.id === id; });
      if (!item || !patch || typeof patch !== "object") return false;
      if (!skipUndo) this._pushUndo();

      const isHex = function (v) { return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v); };
      const isColorStr = function (v) {
        return typeof v === "string" && (
          /^#[0-9a-fA-F]{6}$/.test(v) ||
          /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i.test(v)
        );
      };

      if (isHex(patch.color)) item.color = patch.color;
      if (typeof patch.strokeEnabled === "boolean") item.strokeEnabled = patch.strokeEnabled;
      if (patch.width !== undefined) item.width = Math.max(1, Math.min(6, Number(patch.width) || 1));
      if (patch.lineStyle === "solid" || patch.lineStyle === "dashed" || patch.lineStyle === "dotted") item.lineStyle = patch.lineStyle;
      if (patch.opacity !== undefined) {
        const op = Number(patch.opacity);
        if (Number.isFinite(op)) item.opacity = Math.max(0.05, Math.min(1, Number(op.toFixed(2))));
      }
      if (patch.borderRadius !== undefined) {
        const br = Math.round(Number(patch.borderRadius));
        if (Number.isFinite(br)) item.borderRadius = Math.max(0, Math.min(14, br));
      }
      if (patch.leftEnd === "normal" || patch.leftEnd === "arrow" || patch.leftEnd === "dot") item.leftEnd = patch.leftEnd;
      if (patch.rightEnd === "normal" || patch.rightEnd === "arrow" || patch.rightEnd === "dot") item.rightEnd = patch.rightEnd;
      if (typeof patch.fillEnabled === "boolean") item.fillEnabled = patch.fillEnabled;
      if (isHex(patch.fillColor)) item.fillColor = patch.fillColor;
      if (typeof patch.fillGradient === "boolean") item.fillGradient = patch.fillGradient;
      if (patch.fillOpacity !== undefined) {
        const fo = Number(patch.fillOpacity);
        if (Number.isFinite(fo)) {
          item.fillOpacity = Math.max(0, Math.min(0.9, Number(fo.toFixed(2))));
          if (item.type === "demand_zone" || item.type === "supply_zone") {
            this.defaultZoneFillOpacity = Math.min(0.85, item.fillOpacity);
          }
        }
      }
      if (typeof patch.extendLeft === "boolean") item.extendLeft = patch.extendLeft;
      if (typeof patch.extendRight === "boolean") item.extendRight = patch.extendRight;
      if (typeof patch.showMidline === "boolean") item.showMidline = patch.showMidline;
      if (isHex(patch.midlineColor)) item.midlineColor = patch.midlineColor;
      if (patch.midlineStyle === "solid" || patch.midlineStyle === "dashed" || patch.midlineStyle === "dotted") item.midlineStyle = patch.midlineStyle;

      if (typeof patch.showLabel === "boolean") item.showLabel = patch.showLabel;
      if (typeof patch.showPrice === "boolean") item.showPrice = patch.showPrice;
      if (patch.labelPos === "left" || patch.labelPos === "center" || patch.labelPos === "right") {
        item.labelPos = patch.labelPos;
        this.defaultLabelPos = patch.labelPos;
      }
      if (patch.labelVAlign === "top" || patch.labelVAlign === "middle" || patch.labelVAlign === "bottom") {
        item.labelVAlign = patch.labelVAlign;
      }
      if (patch.labelStyle === "pill" || patch.labelStyle === "clean" || patch.labelStyle === "outlined") {
        item.labelStyle = patch.labelStyle;
      }
      if (isColorStr(patch.labelBgColor)) item.labelBgColor = patch.labelBgColor;
      if (patch.textColor === "" || isHex(patch.textColor)) item.textColor = patch.textColor;
      if (typeof patch.fontBold === "boolean") item.fontBold = patch.fontBold;
      if (typeof patch.fontItalic === "boolean") item.fontItalic = patch.fontItalic;

      if (typeof patch.showPriceDiff === "boolean") item.showPriceDiff = patch.showPriceDiff;
      if (typeof patch.showBarsCount === "boolean") item.showBarsCount = patch.showBarsCount;
      if (typeof patch.showAngle === "boolean") item.showAngle = patch.showAngle;
      if (typeof patch.showMidDot === "boolean") item.showMidDot = patch.showMidDot;

      if (typeof patch.locked === "boolean") item.locked = patch.locked;
      if (typeof patch.hidden === "boolean") item.hidden = patch.hidden;
      if (typeof patch.reverseFib === "boolean") item.reverseFib = patch.reverseFib;
      if (typeof patch.fibShowPercent === "boolean") item.fibShowPercent = patch.fibShowPercent;
      if (typeof patch.fibShowPrices === "boolean") item.fibShowPrices = patch.fibShowPrices;
      if (typeof patch.fibSingleColor === "boolean") item.fibSingleColor = patch.fibSingleColor;
      if (Array.isArray(patch.fibLevels)) {
        item.fibLevels = patch.fibLevels.map(Number).filter(function (v) { return Number.isFinite(v) && v >= -5 && v <= 10; }).slice(0, 20);
      }
      if (patch.fibLevelColors && typeof patch.fibLevelColors === "object") {
        const nextCols = {};
        const prevCols = item.fibLevelColors && typeof item.fibLevelColors === "object" ? item.fibLevelColors : {};
        const prevKeys = Object.keys(prevCols);
        for (let k = 0; k < prevKeys.length; k += 1) {
          const pk = prevKeys[k];
          if (pk !== "__proto__" && pk !== "constructor" && pk !== "prototype" && isHex(prevCols[pk])) {
            nextCols[pk] = prevCols[pk];
          }
        }
        const patchKeys = Object.keys(patch.fibLevelColors);
        for (let k = 0; k < patchKeys.length; k += 1) {
          const pk = patchKeys[k];
          if (pk !== "__proto__" && pk !== "constructor" && pk !== "prototype" && isHex(patch.fibLevelColors[pk])) {
            nextCols[pk] = patch.fibLevelColors[pk];
          }
        }
        item.fibLevelColors = nextCols;
      }

      if (isHex(patch.profitColor)) item.profitColor = patch.profitColor;
      if (isHex(patch.stopColor)) item.stopColor = patch.stopColor;
      if (isHex(patch.entryColor)) item.entryColor = patch.entryColor;

      if (patch.frvpRows !== undefined) {
        const rr = Math.round(Number(patch.frvpRows));
        if (Number.isFinite(rr)) item.frvpRows = Math.max(12, Math.min(60, rr));
      }
      if (isHex(patch.frvpPocColor)) item.frvpPocColor = patch.frvpPocColor;
      if (isHex(patch.frvpVaColor)) item.frvpVaColor = patch.frvpVaColor;

      if (typeof patch.avwapBand2 === "boolean") item.avwapBand2 = patch.avwapBand2;
      if (isHex(patch.avwapBandColor)) item.avwapBandColor = patch.avwapBandColor;

      if (typeof patch.labelText === "string") {
        const clean = patch.labelText.trim().slice(0, 100);
        if (item.type === "text" || item.type === "callout") item.text = clean || item.text || "";
        else item.labelText = clean;
      }
      if (patch.syncScope === "all" || patch.syncScope === "tf" || patch.syncScope === "custom") {
        item.syncScope = patch.syncScope;
        if (patch.syncScope === "tf" && !item.originTf) item.originTf = this.timeframe;
      }
      if (Array.isArray(patch.visibleTfs)) {
        item.visibleTfs = patch.visibleTfs.map(String).slice(0, 16);
      }
      if (patch.fontSize !== undefined) {
        const fs = Math.round(Number(patch.fontSize));
        if (Number.isFinite(fs)) item.fontSize = Math.max(9, Math.min(28, fs));
      }
      if (patch.capital !== undefined) {
        const cap = Number(patch.capital);
        if (Number.isFinite(cap) && cap >= 100 && cap <= 100000000) item.capital = Math.round(cap);
      }
      if (patch.riskPct !== undefined) {
        const rp = Number(patch.riskPct);
        if (Number.isFinite(rp) && rp >= 0.1 && rp <= 50) item.riskPct = Number(rp.toFixed(2));
      }
      if (patch.riskMode === "amount" || patch.riskMode === "pct") {
        item.riskMode = patch.riskMode;
      }
      if (patch.riskAmount !== undefined) {
        const ra = Number(patch.riskAmount);
        if (Number.isFinite(ra) && ra >= 1 && ra <= 100000000) item.riskAmount = Number(ra.toFixed(2));
      }
      if (patch.rrRatio !== undefined) {
        if (patch.rrRatio === null) {
          item.rrRatio = null;
        } else {
          this._applyPositionRR(item, patch.rrRatio);
        }
      }
      if (Array.isArray(patch.pointPrices)) {
        for (let i = 0; i < patch.pointPrices.length && i < item.points.length; i += 1) {
          const pv = Number(patch.pointPrices[i]);
          if (Number.isFinite(pv) && pv > 0) item.points[i].price = pv;
        }
      }

      this._saveToStorage();
      this._emitState();
      this.requestRender();
      return true;
    }

    setActiveTemplate(tpl, silent) {
      if (!tpl || typeof tpl !== "object") {
        this.activeTemplate = null;
        this.activeTemplateTool = "";
        if (!silent) this._emitState();
        return;
      }
      this.activeTemplate = JSON.parse(JSON.stringify(tpl));
      const sel = this.getSelected();
      this.activeTemplateTool = sel ? sel.type : (this.activeTool !== "cursor" ? this.activeTool : "");
      if (typeof tpl.color === "string" && /^#[0-9a-fA-F]{6}$/.test(tpl.color)) this.defaultColor = tpl.color;
      if (tpl.width !== undefined) this.defaultWidth = Math.max(1, Math.min(6, Number(tpl.width) || 1));
      if (tpl.lineStyle === "solid" || tpl.lineStyle === "dashed" || tpl.lineStyle === "dotted") this.defaultLineStyle = tpl.lineStyle;
      if (!silent && this.selectedId) {
        this.applyTemplateToDrawing(this.selectedId, tpl);
        return;
      }
      if (!silent) this._emitState();
      this.requestRender();
    }

    applyTemplateToDrawing(id, tpl) {
      if (!id || !tpl || typeof tpl !== "object") return false;
      const patch = {};
      const copyKeys = [
        "color", "strokeEnabled", "width", "lineStyle", "opacity", "borderRadius",
        "leftEnd", "rightEnd", "fillEnabled", "fillColor", "fillOpacity", "fillGradient",
        "extendLeft", "extendRight", "showMidline", "midlineColor", "midlineStyle",
        "showLabel", "showPrice", "labelText", "labelPos", "labelVAlign", "labelStyle", "labelBgColor",
        "textColor", "fontSize", "fontBold", "fontItalic",
        "showPriceDiff", "showBarsCount", "showAngle", "showMidDot",
        "fibLevels", "fibLevelColors", "reverseFib", "fibShowPercent", "fibShowPrices", "fibSingleColor",
        "profitColor", "stopColor", "entryColor",
        "frvpRows", "frvpPocColor", "frvpVaColor",
        "avwapBand2", "avwapBandColor", "syncScope", "visibleTfs"
      ];
      for (let i = 0; i < copyKeys.length; i += 1) {
        const k = copyKeys[i];
        if (tpl[k] !== undefined) patch[k] = tpl[k];
      }
      return this.updateDrawingById(id, patch, false);
    }

    _buildNewDrawing(type, points, extra) {
      const isDemand = type === "demand_zone";
      const isSupply = type === "supply_zone";
      this._reloadToolDefaults();
      const savedToolDef = (this.toolDefaults && this.toolDefaults[type]) ? JSON.parse(JSON.stringify(this.toolDefaults[type])) : null;
      const zoneDefaults = isDemand
        ? {
            color: this.defaultDemandColor || "#0F6B1E",
            fillEnabled: true,
            fillColor: this.defaultDemandFillColor || "#0F6B1E",
            fillOpacity: this.defaultZoneFillOpacity,
            extendRight: true,
            extendLeft: false,
            showMidline: this.defaultShowMidline,
            showLabel: true,
            labelPos: this.defaultLabelPos || "right",
          }
        : isSupply
          ? {
              color: this.defaultSupplyColor || "#B91C1C",
              fillEnabled: true,
              fillColor: this.defaultSupplyFillColor || "#B91C1C",
              fillOpacity: this.defaultZoneFillOpacity,
              extendRight: true,
              extendLeft: false,
              showMidline: this.defaultShowMidline,
              showLabel: true,
              labelPos: this.defaultLabelPos || "right",
            }
          : (type === "fib" || type === "fib_ext")
            ? {
                labelPos: this.defaultLabelPos || "left",
                fibSingleColor: this.defaultFibSingleColor,
                extendRight: this.defaultExtendRight,
              }
            : {
                fillEnabled: this.defaultFillEnabled,
                fillColor: this.defaultFillColor || this.defaultColor,
                fillOpacity: this.defaultFillOpacity,
                extendRight: this.defaultExtendRight,
                showMidline: this.defaultShowMidline,
              };

      const d = Object.assign({
        id: makeId(),
        type: type,
        color: this.defaultColor,
        strokeEnabled: true,
        width: this.defaultWidth,
        opacity: typeof this.defaultOpacity === "number" ? this.defaultOpacity : 1,
        lineStyle: this.defaultLineStyle,
        labelStyle: this.defaultLabelStyle || "pill",
        labelPos: this.defaultLabelPos || "right",
        fontSize: this.defaultFontSize || 12,
        fontBold: true,
        fontItalic: false,
        showLabel: this.defaultShowLabels,
        showPrice: true,
        syncScope: this.defaultSyncScope,
        originTf: this.timeframe,
        points: points,
      }, zoneDefaults, savedToolDef || {}, extra || {});

      const tpl = this.activeTemplate;
      if (tpl && typeof tpl === "object" && !isDemand && !isSupply) {
        const copyKeys = [
          "color", "strokeEnabled", "width", "lineStyle", "opacity", "borderRadius",
          "leftEnd", "rightEnd", "fillEnabled", "fillColor", "fillOpacity", "fillGradient",
          "extendLeft", "extendRight", "showMidline", "midlineColor", "midlineStyle",
          "showLabel", "showPrice", "labelPos", "labelVAlign", "labelStyle", "labelBgColor",
          "textColor", "fontSize", "fontBold", "fontItalic", "syncScope"
        ];
        for (let i = 0; i < copyKeys.length; i += 1) {
          const k = copyKeys[i];
          if (tpl[k] !== undefined) d[k] = tpl[k];
        }
        if (typeof tpl.labelText === "string" && tpl.labelText && type !== "text" && type !== "callout") d.labelText = tpl.labelText;
        if (Array.isArray(tpl.fibLevels) && tpl.fibLevels.length && (type === "fib" || type === "fib_ext")) d.fibLevels = tpl.fibLevels.slice();
        if (typeof tpl.reverseFib === "boolean" && (type === "fib" || type === "fib_ext")) d.reverseFib = tpl.reverseFib;
      }
      return d;
    }

    selectById(id) {
      const exists = this.drawings.some(function (d) { return d.id === id; });
      this.selectedId = exists ? id : null;
      this._emitState();
      this.requestRender();
    }

    getAllDrawings() {
      return this.drawings.slice();
    }

    getSelected() {
      if (!this.selectedId) return null;
      return this.drawings.find(function (d) { return d.id === this.selectedId; }, this) || null;
    }

    deleteSelected() {
      if (!this.selectedId) return false;
      const idx = this.drawings.findIndex(function (d) { return d.id === this.selectedId; }, this);
      if (idx === -1) return false;
      this._pushUndo();
      this.drawings.splice(idx, 1);
      this.selectedId = null;
      this._saveToStorage();
      this._emitState();
      this.requestRender();
      return true;
    }

    clearAll() {
      if (!this.drawings.length && !this.draft) return;
      this.finishDraft(true);
      this._pushUndo();
      this.drawings = [];
      this.selectedId = null;
      this._saveToStorage();
      this._emitState();
      this.requestRender();
    }

    undo() {
      if (this.draft) {
        this.finishDraft(true);
        return true;
      }
      if (!this.undoStack.length) return false;
      this.drawings = this.undoStack.pop();
      this.selectedId = null;
      this._saveToStorage();
      this._emitState();
      this.requestRender();
      return true;
    }

    getCanvas() {
      return this.canvas;
    }

    exportAllJSON() {
      const bundle = { v: 1, drawings: {} };
      try {
        for (let i = 0; i < window.localStorage.length; i += 1) {
          const k = window.localStorage.key(i);
          if (k && k.indexOf(STORAGE_PREFIX) === 0) {
            const symKey = k.slice(STORAGE_PREFIX.length);
            const raw = window.localStorage.getItem(k);
            if (raw) bundle.drawings[symKey] = JSON.parse(raw);
          }
        }
      } catch (_) {}
      return JSON.stringify(bundle, null, 2);
    }

    _sanitizeDrawingItem(d) {
      if (!d || typeof d !== "object" || typeof d.id !== "string") return null;
      if (!Object.prototype.hasOwnProperty.call(TOOL_META, d.type)) return null;
      if (!Array.isArray(d.points) || d.points.length > 500) return null;
      const isHex = function (v) { return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v); };
      const isColorStr = function (v) {
        return typeof v === "string" && (
          /^#[0-9a-fA-F]{6}$/.test(v) ||
          /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i.test(v)
        );
      };
      const clean = Object.assign({}, d);
      clean.id = d.id.slice(0, 64);
      if (clean.color !== undefined && !isHex(clean.color)) clean.color = "#2962ff";
      if (clean.fillColor !== undefined && !isHex(clean.fillColor)) clean.fillColor = clean.color || "#2962ff";
      if (clean.midlineColor !== undefined && !isHex(clean.midlineColor)) delete clean.midlineColor;
      if (clean.textColor !== undefined && clean.textColor !== "" && !isHex(clean.textColor)) clean.textColor = "";
      if (clean.labelBgColor !== undefined && !isColorStr(clean.labelBgColor)) delete clean.labelBgColor;
      if (clean.profitColor !== undefined && !isHex(clean.profitColor)) delete clean.profitColor;
      if (clean.stopColor !== undefined && !isHex(clean.stopColor)) delete clean.stopColor;
      if (clean.entryColor !== undefined && !isHex(clean.entryColor)) delete clean.entryColor;
      if (clean.frvpPocColor !== undefined && !isHex(clean.frvpPocColor)) delete clean.frvpPocColor;
      if (clean.frvpVaColor !== undefined && !isHex(clean.frvpVaColor)) delete clean.frvpVaColor;
      if (clean.avwapBandColor !== undefined && !isHex(clean.avwapBandColor)) delete clean.avwapBandColor;
      if (typeof clean.text === "string") clean.text = clean.text.slice(0, 200);
      if (typeof clean.labelText === "string") clean.labelText = clean.labelText.slice(0, 120);
      if (clean.fibLevelColors && typeof clean.fibLevelColors === "object") {
        const safeFibCols = {};
        const fk = Object.keys(clean.fibLevelColors);
        for (let i = 0; i < fk.length && i < 30; i += 1) {
          const k = fk[i];
          if (k !== "__proto__" && k !== "constructor" && k !== "prototype" && isHex(clean.fibLevelColors[k])) {
            safeFibCols[k] = clean.fibLevelColors[k];
          }
        }
        clean.fibLevelColors = safeFibCols;
      }
      if (clean.riskMode !== undefined && clean.riskMode !== "amount" && clean.riskMode !== "pct") delete clean.riskMode;
      if (clean.riskAmount !== undefined) {
        const ra = Number(clean.riskAmount);
        if (Number.isFinite(ra) && ra >= 1 && ra <= 100000000) clean.riskAmount = Number(ra.toFixed(2));
        else delete clean.riskAmount;
      }
      if (clean.rrRatio !== undefined && clean.rrRatio !== null) {
        const rr = Number(clean.rrRatio);
        if (Number.isFinite(rr) && rr >= 0.1 && rr <= 50) clean.rrRatio = Number(rr.toFixed(2));
        else delete clean.rrRatio;
      }
      return clean;
    }

    importAllJSON(text) {
      try {
        const rawText = String(text || "");
        if (rawText.length > 2 * 1024 * 1024) return -1;
        const parsed = JSON.parse(rawText);
        const map = parsed && parsed.drawings && typeof parsed.drawings === "object" ? parsed.drawings : null;
        if (!map) return 0;
        let count = 0;
        let savedKeys = 0;
        const keys = Object.keys(map);
        for (let i = 0; i < keys.length && savedKeys < 200; i += 1) {
          const k = keys[i];
          if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
          if (!/^[A-Za-z0-9._-]{1,32}$/.test(k)) continue;
          const arr = Array.isArray(map[k]) ? map[k] : [];
          const valid = [];
          for (let j = 0; j < arr.length && valid.length < 300; j += 1) {
            const item = this._sanitizeDrawingItem(arr[j]);
            if (item) valid.push(item);
          }
          if (valid.length) {
            window.localStorage.setItem(STORAGE_PREFIX + k, JSON.stringify(valid));
            count += valid.length;
            savedKeys += 1;
          }
        }
        if (this.chartKey) {
          this._loadCombinedDrawings();
          this._emitState();
          this.requestRender();
        }
        return count;
      } catch (_) {
        return -1;
      }
    }

    _pushUndo() {
      const snap = JSON.parse(JSON.stringify(this.drawings));
      this.undoStack.push(snap);
      if (this.undoStack.length > 40) this.undoStack.shift();
    }

    _updateInteractivity() {
      if (this.readOnly) {
        this.canvas.classList.remove("drawing-active");
        this.canvas.style.cursor = "default";
        return;
      }
      // Capture pointer events directly on canvas when drawing; in cursor mode, intercept on container capture phase.
      if (this.activeTool !== "cursor") {
        this.canvas.classList.add("drawing-active");
        this.canvas.style.cursor = this.activeTool === "text" ? "text" : "crosshair";
      } else {
        this.canvas.classList.remove("drawing-active");
        this.canvas.style.cursor = "default";
      }
    }

    getStateSnapshot() {
      const sel = this.getSelected();
      const activeFillOp = sel && typeof sel.fillOpacity === "number"
        ? sel.fillOpacity
        : this.defaultZoneFillOpacity;
      const activeLabelPos = (sel && sel.labelPos) || this.defaultLabelPos || "right";
      return {
        tool: this.activeTool,
        magnet: this.magnet,
        hidden: this.hidden,
        locked: this.locked,
        count: this.drawings.length,
        canUndo: this.undoStack.length > 0 || Boolean(this.draft),
        selected: sel,
        color: this.defaultColor,
        width: this.defaultWidth,
        lineStyle: this.defaultLineStyle,
        labelPos: activeLabelPos,
        fillOpacity: activeFillOp,
        activeTemplateId: this.activeTemplate ? (this.activeTemplate.id || "") : "",
      };
    }

    _emitState() {
      if (this.readOnly) return;
      this.onStateChange(this.getStateSnapshot());
    }

    _loadFromStorage(key) {
      if (!key) return [];
      try {
        const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        const out = [];
        for (let i = 0; i < parsed.length && out.length < 300; i += 1) {
          const item = this._sanitizeDrawingItem(parsed[i]);
          if (item) out.push(item);
        }
        return out;
      } catch (_) {
        return [];
      }
    }

    _anchorPoint(logical, price) {
      const cleanLog = Number(logical);
      const cleanPrice = Number(price);
      const pt = { logical: cleanLog, price: cleanPrice, originTf: this.timeframe };
      if (this.candles.length && Number.isFinite(cleanLog)) {
        const lastIdx = this.candles.length - 1;
        if (cleanLog >= 0 && cleanLog <= lastIdx) {
          const clampedIdx = Math.round(cleanLog);
          pt.time = this.candleTimes[clampedIdx];
          pt.barOffset = Math.round((cleanLog - clampedIdx) * 1000) / 1000;
        } else if (cleanLog > lastIdx) {
          const extraBars = cleanLog - lastIdx;
          const lastEp = this.candleEpochs[lastIdx];
          if (Number.isFinite(lastEp)) {
            pt.time = epochToChartTime(lastEp + extraBars * this.medianBarSec, this.isIntradayChart);
            pt.barOffset = 0;
          } else {
            pt.time = this.candleTimes[lastIdx];
            pt.barOffset = Math.round(extraBars * 1000) / 1000;
          }
        } else {
          const firstEp = this.candleEpochs[0];
          if (Number.isFinite(firstEp)) {
            pt.time = epochToChartTime(firstEp + cleanLog * this.medianBarSec, this.isIntradayChart);
            pt.barOffset = 0;
          } else {
            pt.time = this.candleTimes[0];
            pt.barOffset = Math.round(cleanLog * 1000) / 1000;
          }
        }
      }
      return pt;
    }

    _resolveLogical(pt) {
      if (!pt) return 0;
      if (pt.time !== undefined && pt.time !== null && this.candles.length) {
        const tKey = String(pt.time);
        const sameTf = !pt.originTf || pt.originTf === this.timeframe;
        const exact = this.timeToIdx.get(tKey);
        if (exact !== undefined && sameTf) {
          return exact + (Number(pt.barOffset) || 0);
        }
        const ep = toEpochSec(pt.time);
        const epochs = this.candleEpochs;
        const lastIdx = epochs.length - 1;
        if (ep !== null && epochs.length && Number.isFinite(epochs[0]) && Number.isFinite(epochs[lastIdx])) {
          const offsetBars = sameTf ? (Number(pt.barOffset) || 0) : 0;
          if (ep <= epochs[0]) {
            return ((ep - epochs[0]) / Math.max(1, this.medianBarSec)) + offsetBars;
          }
          if (ep >= epochs[lastIdx]) {
            return lastIdx + ((ep - epochs[lastIdx]) / Math.max(1, this.medianBarSec)) + offsetBars;
          }
          // Binary search largest index lo with epochs[lo] <= ep
          let lo = 0;
          let hi = lastIdx;
          while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            if (epochs[mid] <= ep) lo = mid + 1;
            else hi = mid - 1;
          }
          const idx = Math.max(0, Math.min(lastIdx - 1, hi));
          const span = Math.max(1, epochs[idx + 1] - epochs[idx]);
          const frac = Math.max(0, Math.min(0.99, (ep - epochs[idx]) / span));
          return idx + frac + offsetBars;
        }
        if (exact !== undefined) {
          return exact + (Number(pt.barOffset) || 0);
        }
      }
      return Number(pt.logical) || 0;
    }

    _anchorDrawingPoints(d, forceReanchor) {
      if (!d || !Array.isArray(d.points)) return;
      for (let i = 0; i < d.points.length; i += 1) {
        const p = d.points[i];
        if (forceReanchor || p.time === undefined || p.time === null) {
          d.points[i] = this._anchorPoint(this._resolveLogical(p), p.price);
        }
      }
    }

    _saveToStorage(skipCloudNotify) {
      if (this.readOnly || !this.chartKey) return;
      const sharedArr = [];
      const tfArr = [];
      for (let i = 0; i < this.drawings.length; i += 1) {
        const d = this.drawings[i];
        this._anchorDrawingPoints(d, false);
        if (d.syncScope === "tf") tfArr.push(d);
        else sharedArr.push(d);
      }

      const sharedJson = JSON.stringify(sharedArr);
      const tfJson = JSON.stringify(tfArr);
      const sharedChanged = sharedJson !== this._lastSharedJson;
      const tfChanged = tfJson !== this._lastTfJson;

      try {
        if (this.sharedChartKey) {
          if (!sharedArr.length) window.localStorage.removeItem(STORAGE_PREFIX + this.sharedChartKey);
          else window.localStorage.setItem(STORAGE_PREFIX + this.sharedChartKey, sharedJson);
        }
        if (!tfArr.length) window.localStorage.removeItem(STORAGE_PREFIX + this.chartKey);
        else window.localStorage.setItem(STORAGE_PREFIX + this.chartKey, tfJson);
      } catch (_) {
        // Ignore quota / private browsing errors.
      }

      this._lastSharedJson = sharedJson;
      this._lastTfJson = tfJson;

      if (!skipCloudNotify && typeof this.onDrawingsChange === "function") {
        try {
          if (this.sharedChartKey && sharedChanged) {
            this.onDrawingsChange(this.sharedChartKey, sharedArr);
          }
          if (tfChanged) {
            this.onDrawingsChange(this.chartKey, tfArr);
          }
        } catch (_) {}
      }
    }

    applyCloudDrawings(chartKey, items) {
      const isShared = Boolean(this.sharedChartKey && chartKey === this.sharedChartKey);
      const isTf = Boolean(this.chartKey && chartKey === this.chartKey);
      if ((!isShared && !isTf) || !Array.isArray(items)) return false;
      const valid = [];
      for (let i = 0; i < items.length && valid.length < 300; i += 1) {
        const clean = this._sanitizeDrawingItem(items[i]);
        if (clean) valid.push(clean);
      }
      if (!valid.length) return false;
      const scopeTag = isShared ? "all" : "tf";
      // Merge local unsynced drawings with cloud drawings by unique id so nothing is lost.
      const byId = new Map();
      for (let i = 0; i < valid.length; i += 1) {
        const item = valid[i];
        if (!(isShared && item.syncScope === "custom")) item.syncScope = scopeTag;
        if (isTf && !item.originTf) item.originTf = this.timeframe;
        byId.set(item.id, item);
      }
      for (let i = 0; i < this.drawings.length; i += 1) {
        if (!byId.has(this.drawings[i].id)) byId.set(this.drawings[i].id, this.drawings[i]);
      }
      this.drawings = Array.from(byId.values());
      this._saveToStorage(true);
      this._emitState();
      this.requestRender();
      return true;
    }

    _getPaneMetrics() {
      const contRect = this.container.getBoundingClientRect();
      const cw = Math.max(1, contRect.width || this.container.clientWidth || this.width || 1);
      const ch = Math.max(1, contRect.height || this.container.clientHeight || this.height || 1);
      let offsetX = 0;
      let offsetY = 0;
      let plotW = 0;
      let plotH = 0;
      let paneEl = this._paneCellEl;
      if (!paneEl || !paneEl.isConnected) {
        paneEl = this.container.querySelector(".tv-lightweight-charts table tr:first-child td:nth-child(2)");
        this._paneCellEl = paneEl || null;
      }
      if (paneEl) {
        const pr = paneEl.getBoundingClientRect();
        if (pr.width > 10 && pr.height > 10) {
          offsetX = pr.left - contRect.left;
          offsetY = pr.top - contRect.top;
          plotW = pr.width;
          plotH = pr.height;
        }
      }
      if (plotW <= 10 || plotH <= 10) {
        const leftPsW = (this.chart && this.chart.priceScale && this.chart.priceScale("left").width()) || 0;
        const rightPsW = (this.chart && this.chart.priceScale && this.chart.priceScale("right").width()) || 56;
        const tsHeight = (this.chart && this.chart.timeScale && this.chart.timeScale().height()) || 26;
        offsetX = leftPsW;
        offsetY = 0;
        plotW = Math.max(40, cw - leftPsW - rightPsW);
        plotH = Math.max(40, ch - tsHeight);
      }
      return {
        contRect: contRect,
        cw: cw,
        ch: ch,
        offsetX: offsetX,
        offsetY: offsetY,
        plotW: plotW,
        plotH: plotH,
      };
    }

    _getPlotBounds() {
      const m = this._getPaneMetrics();
      return {
        plotW: m.plotW,
        plotH: m.plotH,
        offsetX: m.offsetX,
        offsetY: m.offsetY,
      };
    }

    _clientToPaneXY(clientX, clientY) {
      const m = this._getPaneMetrics();
      return {
        x: clientX - m.contRect.left - m.offsetX,
        y: clientY - m.contRect.top - m.offsetY,
        bounds: m,
      };
    }

    _alignBarX(x) {
      if (x === null || !Number.isFinite(x)) return null;
      const hpr = this._chartHpr || this.dpr || (window.devicePixelRatio || 1);
      const halfPix = (Math.max(1, Math.floor(hpr)) % 2) * 0.5;
      return (Math.round(x * hpr) + halfPix) / hpr;
    }

    _screenToPoint(clientX, clientY, allowMagnet) {
      const pos = this._clientToPaneXY(clientX, clientY);
      const x = pos.x;
      const y = pos.y;
      const bounds = pos.bounds;
      if (x < 0 || y < 0 || x > bounds.plotW || y > bounds.plotH) {
        return null;
      }

      const ts = this.chart.timeScale();
      const intLogical = ts.coordinateToLogical(x);
      let price = this.series.coordinateToPrice(y);
      if (intLogical === null || price === null || !Number.isFinite(intLogical) || !Number.isFinite(price)) {
        return null;
      }

      let exactLogical = intLogical;
      const x0 = ts.logicalToCoordinate(intLogical);
      const x1 = ts.logicalToCoordinate(intLogical + 1);
      if (x0 !== null && x1 !== null && Math.abs(x1 - x0) > 1e-6) {
        const ax0 = this._alignBarX(x0);
        const ax1 = this._alignBarX(x1);
        if (ax0 !== null && ax1 !== null && Math.abs(ax1 - ax0) > 1e-6) {
          exactLogical = intLogical + (x - ax0) / (ax1 - ax0);
        }
      }

      let snappedLogical = exactLogical;
      let snappedPrice = price;
      const magMode = this.magnet ? (this.magnetMode === "off" ? "weak" : this.magnetMode) : "off";

      if (allowMagnet && magMode !== "off" && this.candles.length) {
        const idx = Math.round(exactLogical);
        if (idx >= 0 && idx < this.candles.length) {
          const c = this.candles[idx];
          const candidates = [c.high, c.low, c.open, c.close];
          let bestDist = Infinity;
          let bestVal = price;
          for (let i = 0; i < candidates.length; i += 1) {
            const cy = this.series.priceToCoordinate(candidates[i]);
            if (cy === null) continue;
            const d = Math.abs(cy - y);
            if (d < bestDist) {
              bestDist = d;
              bestVal = candidates[i];
            }
          }
          const maxDist = magMode === "strong" ? Infinity : (this.magnetRadius || 24);
          if (bestDist <= maxDist) {
            snappedLogical = idx;
            snappedPrice = bestVal;
          }
        }
      }

      return { logical: snappedLogical, price: snappedPrice, x: x, y: y };
    }

    _logicalToX(logIdx) {
      if (typeof logIdx !== "number" || !Number.isFinite(logIdx)) return null;
      const base = Math.floor(logIdx);
      const frac = logIdx - base;
      const x0 = this.chart.timeScale().logicalToCoordinate(base);
      if (x0 === null || !Number.isFinite(x0)) return null;
      const ax0 = this._alignBarX(x0);
      if (Math.abs(frac) < 1e-6) return ax0;
      const x1 = this.chart.timeScale().logicalToCoordinate(base + 1);
      if (x1 === null || !Number.isFinite(x1)) return ax0;
      const ax1 = this._alignBarX(x1);
      return ax0 + (ax1 - ax0) * frac;
    }

    _pointToScreen(pt) {
      if (!pt) return null;
      const logIdx = this._resolveLogical(pt);
      const x = this._logicalToX(logIdx);
      const y = this.series.priceToCoordinate(pt.price);
      if (x === null || y === null || !Number.isFinite(x) || !Number.isFinite(y)) return null;
      return { x: x, y: y };
    }

    _handlePointsForDrawing(d) {
      const pts = [];
      for (let i = 0; i < d.points.length; i += 1) {
        const sc = this._pointToScreen(d.points[i]);
        if (!sc) return null;
        pts.push(sc);
      }
      return pts;
    }

    _hitTest(mx, my) {
      if (this.hidden) return null;
      const bounds = this._getPlotBounds();
      const HANDLE_R = Math.max(8, (this.handleSize || 5) + 4);
      const LINE_TOL = 8;

      // 1) Check handles of currently selected drawing first
      const sel = this.getSelected();
      if (sel && !sel.hidden && !sel.locked && this._isVisibleOnCurrentTf(sel) && sel.type !== "brush") {
        const hpts = this._handlePointsForDrawing(sel);
        if (hpts) {
          for (let i = 0; i < hpts.length; i += 1) {
            if (Math.hypot(mx - hpts[i].x, my - hpts[i].y) <= HANDLE_R) {
              return { id: sel.id, handleIdx: i };
            }
          }
        }
      }

      // 2) Check drawing bodies from top to bottom
      for (let i = this.drawings.length - 1; i >= 0; i -= 1) {
        const d = this.drawings[i];
        if (d.hidden || !this._isVisibleOnCurrentTf(d)) continue;
        const pts = this._handlePointsForDrawing(d);
        if (!pts || !pts.length) continue;

        if (d.type === "hline" && Math.abs(my - pts[0].y) <= LINE_TOL) {
          return { id: d.id, handleIdx: -1 };
        }
        if (d.type === "hray" && (d.extendLeft || mx >= pts[0].x - LINE_TOL) && Math.abs(my - pts[0].y) <= LINE_TOL) {
          return { id: d.id, handleIdx: -1 };
        }
        if (d.type === "vline" && Math.abs(mx - pts[0].x) <= LINE_TOL) {
          return { id: d.id, handleIdx: -1 };
        }
        if ((d.type === "trendline" || d.type === "arrow" || d.type === "callout") && pts.length >= 2) {
          const hitDist = (d.extendLeft && d.extendRight)
            ? distToInfiniteLine(mx, my, pts[0].x, pts[0].y, pts[1].x, pts[1].y, false)
            : d.extendRight
              ? distToInfiniteLine(mx, my, pts[0].x, pts[0].y, pts[1].x, pts[1].y, true)
              : d.extendLeft
                ? distToInfiniteLine(mx, my, pts[1].x, pts[1].y, pts[0].x, pts[0].y, true)
                : distToSegment(mx, my, pts[0].x, pts[0].y, pts[1].x, pts[1].y);
          if (hitDist <= LINE_TOL) {
            return { id: d.id, handleIdx: -1 };
          }
          if (d.type === "callout" && mx >= pts[1].x - 10 && mx <= pts[1].x + 150 && my >= pts[1].y - 18 && my <= pts[1].y + 12) {
            return { id: d.id, handleIdx: -1 };
          }
        }
        if ((d.type === "ray" || d.type === "extended") && pts.length >= 2) {
          if (distToInfiniteLine(mx, my, pts[0].x, pts[0].y, pts[1].x, pts[1].y, d.type === "ray" && !d.extendLeft) <= LINE_TOL) {
            return { id: d.id, handleIdx: -1 };
          }
        }
        if ((d.type === "rect" || d.type === "demand_zone" || d.type === "supply_zone" || d.type === "measure" || d.type === "price_range" || d.type === "date_range" || d.type === "date_price_range" || d.type === "frvp") && pts.length >= 2) {
          const isZone = d.type === "demand_zone" || d.type === "supply_zone";
          const canExt = d.type === "rect" || d.type === "price_range" || isZone;
          const extR = isZone ? (d.extendRight !== false) : Boolean(d.extendRight);
          const minX = (canExt && d.extendLeft) ? 0 : (Math.min(pts[0].x, pts[1].x) - 6);
          const maxX = (canExt && extR) ? bounds.plotW : (Math.max(pts[0].x, pts[1].x) + 6);
          const minY = d.type === "frvp" ? 0 : (Math.min(pts[0].y, pts[1].y) - 8);
          const maxY = d.type === "frvp" ? bounds.plotH : (Math.max(pts[0].y, pts[1].y) + 8);
          if (mx >= minX && mx <= maxX && my >= minY && my <= maxY) {
            return { id: d.id, handleIdx: -1 };
          }
        }
        if (d.type === "avwap" && pts.length >= 1) {
          if (Math.hypot(mx - pts[0].x, my - pts[0].y) <= 12) {
            return { id: d.id, handleIdx: -1 };
          }
          if (this.candles.length && window.TechnicalIndicators && window.TechnicalIndicators.calcAnchoredVWAP) {
            const startIdx = Math.max(0, Math.min(this.candles.length - 1, Math.round(this._resolveLogical(d.points[0]))));
            const av = window.TechnicalIndicators.calcAnchoredVWAP(this.candles, startIdx);
            const step = Math.max(1, Math.floor(av.length / 120));
            let prevX = null;
            let prevY = null;
            for (let k = 0; k < av.length; k += step) {
              const cx = this._logicalToX(av[k].idx);
              const cy = this.series.priceToCoordinate(av[k].value);
              if (cx === null || cy === null) continue;
              if (prevX !== null && distToSegment(mx, my, prevX, prevY, cx, cy) <= LINE_TOL + 2) {
                return { id: d.id, handleIdx: -1 };
              }
              prevX = cx;
              prevY = cy;
            }
          }
        }
        if (d.type === "triangle" && pts.length >= 3) {
          if (
            distToSegment(mx, my, pts[0].x, pts[0].y, pts[1].x, pts[1].y) <= LINE_TOL ||
            distToSegment(mx, my, pts[1].x, pts[1].y, pts[2].x, pts[2].y) <= LINE_TOL ||
            distToSegment(mx, my, pts[2].x, pts[2].y, pts[0].x, pts[0].y) <= LINE_TOL
          ) {
            return { id: d.id, handleIdx: -1 };
          }
        }
        if (d.type === "pitchfork" && pts.length >= 3) {
          const midX = (pts[1].x + pts[2].x) / 2;
          const midY = (pts[1].y + pts[2].y) / 2;
          const dx = midX - pts[0].x;
          const dy = midY - pts[0].y;
          if (
            distToInfiniteLine(mx, my, pts[0].x, pts[0].y, midX, midY, true) <= LINE_TOL ||
            distToInfiniteLine(mx, my, pts[1].x, pts[1].y, pts[1].x + dx, pts[1].y + dy, true) <= LINE_TOL ||
            distToInfiniteLine(mx, my, pts[2].x, pts[2].y, pts[2].x + dx, pts[2].y + dy, true) <= LINE_TOL
          ) {
            return { id: d.id, handleIdx: -1 };
          }
        }
        if (d.type === "ellipse" && pts.length >= 2) {
          const cx = (pts[0].x + pts[1].x) / 2;
          const cy = (pts[0].y + pts[1].y) / 2;
          const rx = Math.max(8, Math.abs(pts[1].x - pts[0].x) / 2);
          const ry = Math.max(8, Math.abs(pts[1].y - pts[0].y) / 2);
          const norm = ((mx - cx) * (mx - cx)) / (rx * rx) + ((my - cy) * (my - cy)) / (ry * ry);
          if (norm <= 1.15) return { id: d.id, handleIdx: -1 };
        }
        if (d.type === "channel" && pts.length >= 3) {
          const dy = pts[2].y - (pts[0].y + (pts[1].y - pts[0].y) * ((pts[2].x - pts[0].x) / (pts[1].x - pts[0].x || 1)));
          const checkCh = function (ax, ay, bx, by) {
            if (d.extendLeft && d.extendRight) return distToInfiniteLine(mx, my, ax, ay, bx, by, false);
            if (d.extendRight) return distToInfiniteLine(mx, my, ax, ay, bx, by, true);
            if (d.extendLeft) return distToInfiniteLine(mx, my, bx, by, ax, ay, true);
            return distToSegment(mx, my, ax, ay, bx, by);
          };
          const d1 = checkCh(pts[0].x, pts[0].y, pts[1].x, pts[1].y);
          const d2 = checkCh(pts[0].x, pts[0].y + dy, pts[1].x, pts[1].y + dy);
          if (d1 <= LINE_TOL || d2 <= LINE_TOL) return { id: d.id, handleIdx: -1 };
        }
        if (d.type === "fib" && pts.length >= 2) {
          const minX = d.extendLeft ? 0 : Math.min(pts[0].x, pts[1].x);
          const maxX = d.extendRight ? bounds.plotW : Math.max(pts[0].x, pts[1].x, bounds.plotW * 0.98);
          const lvls = Array.isArray(d.fibLevels) && d.fibLevels.length ? d.fibLevels : FIB_RETRACE_LEVELS;
          if (mx >= minX - 4 && mx <= maxX) {
            for (let k = 0; k < lvls.length; k += 1) {
              const lvlY = pts[1].y + (pts[0].y - pts[1].y) * lvls[k];
              if (Math.abs(my - lvlY) <= 6) return { id: d.id, handleIdx: -1 };
            }
          }
        }
        if (d.type === "fib_ext" && pts.length >= 3) {
          const minX = d.extendLeft ? 0 : Math.min(pts[0].x, pts[1].x, pts[2].x);
          const lvls = Array.isArray(d.fibLevels) && d.fibLevels.length ? d.fibLevels : FIB_EXT_LEVELS;
          if (mx >= minX - 4) {
            const diffY = pts[1].y - pts[0].y;
            for (let k = 0; k < lvls.length; k += 1) {
              const lvlY = pts[2].y + diffY * lvls[k];
              if (Math.abs(my - lvlY) <= 6) return { id: d.id, handleIdx: -1 };
            }
          }
        }
        if ((d.type === "long_pos" || d.type === "short_pos") && pts.length >= 3) {
          // pts[0]=entry, pts[1]=target, pts[2]=stop, pts[3]=edge
          const x1 = pts[0].x;
          const x2 = d.extendRight ? bounds.plotW : (pts.length >= 4 ? pts[3].x : pts[0].x + 120);
          const rawW = x2 - x1;
          const boxW = Math.max(40, Math.abs(rawW));
          const left = rawW >= 0 ? x1 : (x1 - boxW);
          const topY = Math.min(pts[0].y, pts[1].y, pts[2].y);
          const botY = Math.max(pts[0].y, pts[1].y, pts[2].y);
          if (mx >= left - 4 && mx <= left + boxW + 4 && my >= topY - 4 && my <= botY + 4) {
            return { id: d.id, handleIdx: -1 };
          }
        }
        if ((d.type === "polyline" || d.type === "brush") && pts.length >= 2) {
          for (let k = 0; k < pts.length - 1; k += 1) {
            if (distToSegment(mx, my, pts[k].x, pts[k].y, pts[k + 1].x, pts[k + 1].y) <= LINE_TOL) {
              return { id: d.id, handleIdx: -1 };
            }
          }
        }
        if (d.type === "text" && pts.length >= 1) {
          if (mx >= pts[0].x - 10 && mx <= pts[0].x + 140 && my >= pts[0].y - 18 && my <= pts[0].y + 10) {
            return { id: d.id, handleIdx: -1 };
          }
        }
      }
      return null;
    }

    _bindPointerEvents() {
      const self = this;

      // Capture pointerdown on container so we can select/drag drawings even in cursor mode without breaking chart pan
      this.container.addEventListener("pointerdown", function (ev) {
        if (ev.button !== 0) return;
        if (self.onFocus) self.onFocus();

        if (self.activeTool === "cursor") {
          const pos = self._clientToPaneXY(ev.clientX, ev.clientY);
          const mx = pos.x;
          const my = pos.y;

          // Check draggable price alert lines first (works even if drawings are locked)
          const hitAlert = self._hitTestAlert(mx, my);
          if (hitAlert) {
            ev.stopPropagation();
            ev.preventDefault();
            self.alertDragState = {
              id: hitAlert.id,
              origPrice: hitAlert.targetPrice,
              price: hitAlert.targetPrice,
              condition: hitAlert.condition === "below" ? "below" : "above",
              alert: hitAlert,
            };
            self.requestRender();
            return;
          }

          if (self.locked) return;
          const hit = self._hitTest(mx, my);
          if (hit) {
            ev.stopPropagation();
            ev.preventDefault();
            self.selectedId = hit.id;
            const item = self.getSelected();
            const startPt = self._screenToPoint(ev.clientX, ev.clientY, false);
            if (item && !item.locked && startPt) {
              self._pushUndo();
              self.dragState = {
                mode: hit.handleIdx >= 0 ? "handle" : "move",
                id: item.id,
                handleIdx: hit.handleIdx,
                startPt: startPt,
                origPts: item.points.map(function (p) { return { logical: self._resolveLogical(p), price: p.price }; }),
              };
            }
            self._emitState();
            self.requestRender();
          } else if (self.selectedId) {
            self.selectedId = null;
            self._emitState();
            self.requestRender();
          }
          return;
        }

        // Active drawing tool
        const pt = self._screenToPoint(ev.clientX, ev.clientY, self.activeTool !== "brush" && self.activeTool !== "text");
        if (!pt) return;
        ev.stopPropagation();
        ev.preventDefault();
        self._handleToolClick(pt);
      }, true);

      window.addEventListener("pointermove", function (ev) {
        if (self.alertDragState) {
          const pos = self._clientToPaneXY(ev.clientX, ev.clientY);
          const my = Math.max(4, Math.min(pos.bounds.plotH - 4, pos.y));
          const nextPrice = self.series ? self.series.coordinateToPrice(my) : null;
          if (typeof nextPrice === "number" && Number.isFinite(nextPrice) && nextPrice > 0) {
            self.alertDragState.price = nextPrice;
            if (self.candles.length) {
              const lastClose = self.candles[self.candles.length - 1].close;
              if (Number.isFinite(lastClose) && lastClose > 0) {
                self.alertDragState.condition = nextPrice >= lastClose ? "above" : "below";
              }
            }
            self.requestRender();
          }
          return;
        }

        if (self.dragState) {
          const item = self.drawings.find(function (d) { return d.id === self.dragState.id; });
          const curPt = self._screenToPoint(ev.clientX, ev.clientY, self.dragState.mode === "handle");
          if (item && curPt) {
            if (self.dragState.mode === "handle") {
              const hIdx = self.dragState.handleIdx;
              if (item.type === "long_pos" || item.type === "short_pos") {
                if (hIdx === 0) {
                  // Move entire position vertically/horizontally from entry handle
                  const dl = curPt.logical - self.dragState.startPt.logical;
                  const dp = curPt.price - self.dragState.startPt.price;
                  for (let i = 0; i < item.points.length; i += 1) {
                    item.points[i] = self._anchorPoint(self.dragState.origPts[i].logical + dl, self.dragState.origPts[i].price + dp);
                  }
                } else if (hIdx === 1) {
                  item.points[1].price = curPt.price;
                  item.rrRatio = null;
                } else if (hIdx === 2) {
                  item.points[2].price = curPt.price;
                  if (typeof item.rrRatio === "number" && Number.isFinite(item.rrRatio) && item.rrRatio >= 0.1) {
                    const entryP = Number(item.points[0].price);
                    const stopP = Number(item.points[2].price);
                    const dirP = item.type === "long_pos" ? 1 : -1;
                    const validSide = dirP === 1 ? (stopP < entryP) : (stopP > entryP);
                    if (validSide) {
                      self._applyPositionRR(item, item.rrRatio);
                    }
                  }
                } else if (hIdx === 3) {
                  const baseLog = self._resolveLogical(item.points[0]);
                  let nextLog = curPt.logical;
                  if (Math.abs(nextLog - baseLog) < 2) {
                    nextLog = baseLog + (nextLog < baseLog ? -2 : 2);
                  }
                  item.points[3] = self._anchorPoint(nextLog, item.points[3].price);
                }
                const nowMs = Date.now();
                if ((hIdx === 1 || hIdx === 2) && (!self._lastPosEmit || nowMs - self._lastPosEmit > 60)) {
                  self._lastPosEmit = nowMs;
                  self._emitState();
                }
              } else {
                item.points[hIdx] = self._anchorPoint(curPt.logical, curPt.price);
              }
            } else {
              const dl = curPt.logical - self.dragState.startPt.logical;
              const dp = curPt.price - self.dragState.startPt.price;
              for (let i = 0; i < item.points.length; i += 1) {
                item.points[i] = self._anchorPoint(self.dragState.origPts[i].logical + dl, self.dragState.origPts[i].price + dp);
              }
            }
            self.requestRender();
          }
          return;
        }

        if (self.activeTool !== "cursor") {
          const pt = self._screenToPoint(ev.clientX, ev.clientY, self.activeTool !== "brush" && self.activeTool !== "text");
          if (!pt && !self.hoverPt && !self.draft) return;
          self.hoverPt = pt;
          if (self.draft && self.draft.type === "brush" && pt) {
            const last = self.draft.points[self.draft.points.length - 1];
            const ls = self._pointToScreen(last);
            if (!ls || Math.hypot(pt.x - ls.x, pt.y - ls.y) >= 4) {
              self.draft.points.push({ logical: pt.logical, price: pt.price });
            }
          }
          self.requestRender();
        } else if (self.priceAlerts.length) {
          const pos = self._clientToPaneXY(ev.clientX, ev.clientY);
          const overAlert = self._hitTestAlert(pos.x, pos.y);
          self.container.style.cursor = overAlert ? "ns-resize" : "";
        }
      });

      this.container.addEventListener("pointerleave", function () {
        if (self.hoverPt && !self.dragState) {
          self.hoverPt = null;
          self.requestRender();
        }
      });

      window.addEventListener("pointerup", function () {
        if (self.alertDragState) {
          const st = self.alertDragState;
          self.alertDragState = null;
          self.container.style.cursor = "";
          const moved = Math.abs(st.price - st.origPrice) > Math.max(1e-5, st.origPrice * 0.0002);
          if (moved && st.price > 0) {
            const rounded = Math.abs(st.price) >= 10 ? Number(st.price.toFixed(2)) : Number(st.price.toFixed(3));
            st.alert.targetPrice = rounded;
            st.alert.condition = st.condition;
            if (typeof self.onAlertDragEnd === "function") {
              self.onAlertDragEnd(st.id, rounded, st.condition, st.alert);
            }
          }
          self.requestRender();
          return;
        }
        if (self.dragState) {
          self.dragState = null;
          self._saveToStorage();
          self._emitState();
          self.requestRender();
          return;
        }
        if (self.draft && self.draft.type === "brush") {
          self.finishDraft(false);
        }
      });

      this.container.addEventListener("dblclick", function (ev) {
        if (self.draft && self.draft.type === "polyline") {
          ev.preventDefault();
          ev.stopPropagation();
          self.finishDraft(false);
          return;
        }
        if (self.activeTool === "cursor") {
          const hit = self.hitTestAtClient(ev.clientX, ev.clientY);
          if (hit) {
            const item = self.drawings.find(function (d) { return d.id === hit.id; });
            if (item) {
              ev.preventDefault();
              ev.stopPropagation();
              self.selectedId = item.id;
              self._emitState();
              self.requestRender();
              if (typeof self.onRequestEdit === "function") {
                self.onRequestEdit(item);
              } else if (!self.locked && !item.locked && self.onRequestText && (item.type === "text" || item.type === "callout")) {
                self.onRequestText(function (nextVal) {
                  const clean = String(nextVal || "").trim();
                  if (!clean) return;
                  self._pushUndo();
                  item.text = clean;
                  self._saveToStorage();
                  self.requestRender();
                }, item.text || "");
              }
            }
          }
        }
      });
    }

    _handleToolClick(pt) {
      const tool = this.activeTool;
      const meta = TOOL_META[tool];
      if (!meta) return;

      // Text tool asks caller for input text
      if (tool === "text") {
        const self = this;
        const placeText = function (label) {
          const clean = String(label || "").trim();
          if (!clean) return;
          self._pushUndo();
          const d = self._buildNewDrawing("text", [self._anchorPoint(pt.logical, pt.price)], { lineStyle: "solid", text: clean });
          self.drawings.push(d);
          self.selectedId = d.id;
          self._saveToStorage();
          if (!self.stayInDrawingMode) self.setTool("cursor");
          else { self._emitState(); self.requestRender(); }
        };
        if (this.onRequestText) {
          this.onRequestText(placeText);
        }
        return;
      }

      // Risk/Reward Long & Short position: 2-click flow (Click 1 = Entry, Click 2 = Stop/Exit -> calculates Target & Qty)
      if (tool === "long_pos" || tool === "short_pos") {
        const rr = (typeof this.riskConfig.rrRatio === "number" && Number.isFinite(this.riskConfig.rrRatio) && this.riskConfig.rrRatio >= 0.1)
          ? this.riskConfig.rrRatio
          : 2.0;
        if (!this.draft || this.draft.type !== tool) {
          this.draft = this._buildNewDrawing(tool, [this._anchorPoint(pt.logical, pt.price)], {
            lineStyle: "solid",
            capital: this.riskConfig.capital,
            riskPct: this.riskConfig.riskPct,
            riskMode: this.riskConfig.riskMode || "amount",
            riskAmount: this.riskConfig.riskAmount || 1000,
            rrRatio: rr,
          });
          this._emitState();
          this.requestRender();
          return;
        }
        const entryPt = this.draft.points[0];
        const entry = Number(entryPt.price);
        const secondPrice = Number(pt.price);
        if (!Number.isFinite(entry) || !Number.isFinite(secondPrice) || secondPrice <= 0 || Math.abs(secondPrice - entry) < 1e-6) {
          return;
        }
        const dir = tool === "long_pos" ? 1 : -1;
        const isStopClick = dir === 1 ? (secondPrice < entry) : (secondPrice > entry);
        let stop;
        let target;
        if (isStopClick) {
          stop = Math.max(0.001, secondPrice);
          const risk = Math.abs(entry - stop);
          target = Math.max(0.001, entry + dir * risk * rr);
        } else {
          target = Math.max(0.001, secondPrice);
          const reward = Math.abs(target - entry);
          const risk = reward / rr;
          stop = Math.max(0.001, entry - dir * risk);
        }
        const edgeLog = Math.abs(pt.logical - entryPt.logical) >= 3 ? pt.logical : (entryPt.logical + 16);
        this.draft = null;
        this._pushUndo();
        const d = this._buildNewDrawing(tool, [
          entryPt,
          this._anchorPoint(entryPt.logical, Number(target.toFixed(4))),
          this._anchorPoint(entryPt.logical, Number(stop.toFixed(4))),
          this._anchorPoint(edgeLog, entry),
        ], {
          lineStyle: "solid",
          capital: this.riskConfig.capital,
          riskPct: this.riskConfig.riskPct,
          riskMode: this.riskConfig.riskMode || "amount",
          riskAmount: this.riskConfig.riskAmount || 1000,
          rrRatio: Number(rr.toFixed(2)),
        });
        this.drawings.push(d);
        this.selectedId = d.id;
        this._saveToStorage();
        if (!this.stayInDrawingMode) this.setTool("cursor");
        else { this._emitState(); this.requestRender(); }
        return;
      }

      // Callout tool: 2 points (anchor + box) then prompts for text
      if (tool === "callout") {
        if (!this.draft) {
          this.draft = this._buildNewDrawing("callout", [this._anchorPoint(pt.logical, pt.price)], { lineStyle: "solid", text: "..." });
          this._emitState();
          this.requestRender();
          return;
        }
        const firstPt = this.draft.points[0];
        const secondPt = this._anchorPoint(pt.logical, pt.price);
        this.draft = null;
        const self = this;
        const placeCallout = function (label) {
          const clean = String(label || "").trim();
          if (!clean) {
            self._emitState();
            self.requestRender();
            return;
          }
          self._pushUndo();
          const d = self._buildNewDrawing("callout", [firstPt, secondPt], { lineStyle: "solid", text: clean });
          self.drawings.push(d);
          self.selectedId = d.id;
          self._saveToStorage();
          if (!self.stayInDrawingMode) self.setTool("cursor");
          else { self._emitState(); self.requestRender(); }
        };
        if (this.onRequestText) this.onRequestText(placeCallout, "");
        return;
      }

      // Single-point tools (hline, hray, vline, avwap)
      if (meta.points === 1) {
        this._pushUndo();
        const d = this._buildNewDrawing(tool, [this._anchorPoint(pt.logical, pt.price)]);
        this.drawings.push(d);
        this.selectedId = d.id;
        this._saveToStorage();
        if (!this.stayInDrawingMode) this.setTool("cursor");
        else { this._emitState(); this.requestRender(); }
        return;
      }

      // Brush starts on pointerdown and finishes on pointerup
      if (tool === "brush") {
        this.draft = this._buildNewDrawing("brush", [this._anchorPoint(pt.logical, pt.price)], { lineStyle: "solid" });
        this._emitState();
        this.requestRender();
        return;
      }

      // Polyline: unlimited clicks until Enter/Esc/DoubleClick
      if (tool === "polyline") {
        if (!this.draft) {
          this.draft = this._buildNewDrawing("polyline", [this._anchorPoint(pt.logical, pt.price)]);
        } else {
          this.draft.points.push(this._anchorPoint(pt.logical, pt.price));
        }
        this._emitState();
        this.requestRender();
        return;
      }

      // 2-point or 3-point tools
      if (!this.draft) {
        this.draft = this._buildNewDrawing(tool, [this._anchorPoint(pt.logical, pt.price)]);
        this._emitState();
        this.requestRender();
        return;
      }

      this.draft.points.push(this._anchorPoint(pt.logical, pt.price));
      if (this.draft.points.length >= meta.points) {
        this.finishDraft(false);
      } else {
        this.requestRender();
      }
    }

    finishDraft(cancel, silent) {
      if (!this.draft) return;
      const d = this.draft;
      this.draft = null;
      const minPts = (d.type === "long_pos" || d.type === "short_pos") ? 3 : 2;
      if (!cancel && d.points.length >= minPts) {
        this._pushUndo();
        this.drawings.push(d);
        this.selectedId = d.id;
        this._saveToStorage();
        if (!this.stayInDrawingMode) {
          this.activeTool = "cursor";
        }
        this._updateInteractivity();
      }
      if (!silent) this._emitState();
      this.requestRender();
    }

    requestRender() {
      if (this.rafId !== null) return;
      const self = this;
      this.rafId = window.requestAnimationFrame(function () {
        self.rafId = null;
        self.render();
      });
    }

    render() {
      const ctx = this.ctx;
      if (!ctx || this._rendering) return;
      this._rendering = true;
      try {
        const m = this._getPaneMetrics();
        const curDpr = Math.min(4, window.devicePixelRatio || 1);
        const targetW = Math.max(1, Math.round(m.cw * curDpr));
        const targetH = Math.max(1, Math.round(m.ch * curDpr));
        if (this.canvas.width !== targetW || this.canvas.height !== targetH || Math.abs(curDpr - this.dpr) > 0.01) {
          this.dpr = curDpr;
          this.width = m.cw;
          this.height = m.ch;
          this.canvas.width = targetW;
          this.canvas.height = targetH;
        } else {
          this.width = m.cw;
          this.height = m.ch;
        }

        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        const sx = this.canvas.width / m.cw;
        const sy = this.canvas.height / m.ch;
        ctx.setTransform(sx, 0, 0, sy, m.offsetX * sx, m.offsetY * sy);
        ctx.direction = "ltr";
        ctx.textAlign = "left";
        ctx.lineJoin = "round";
        ctx.lineCap = "round";

        const bounds = { plotW: m.plotW, plotH: m.plotH, offsetX: m.offsetX, offsetY: m.offsetY };
        ctx.beginPath();
        ctx.rect(0, 0, bounds.plotW, bounds.plotH);
        ctx.clip();

        if (this.ichimokuCloud.length) {
          this._drawIchimokuCloud(ctx, bounds);
        }

        if (this.strategyOverlay && !this._primitiveAttached) {
          this._drawStrategyOverlay(ctx, bounds);
        }

        if (this.vpvrEnabled) {
          this._drawVolumeProfile(ctx, bounds);
        }

        if (this.highLowLines) {
          this._drawHighLowLines(ctx, bounds);
        }

        if (this.autoZones.length) {
          this._drawAutoZones(ctx, bounds);
        }

        if (this.autoTouchpoints.length) {
          this._drawAutoTouchpoints(ctx, bounds);
        }

        if (!this.hidden) {
          for (let i = 0; i < this.drawings.length; i += 1) {
            this._drawItem(ctx, this.drawings[i], this.drawings[i].id === this.selectedId, bounds, false);
          }
        }

        if (this.priceAlerts.length) {
          this._drawPriceAlerts(ctx, bounds);
        }

        if (this.draft) {
          const preview = Object.assign({}, this.draft, {
            points: this.draft.points.slice(),
          });
          if (this.hoverPt && this.draft.type !== "brush") {
            preview.points.push({
              logical: this.hoverPt.logical,
              price: this.hoverPt.price,
              time: this.hoverPt.time,
            });
          }
          this._drawItem(ctx, preview, true, bounds, true);
        }

        // Magnet / cursor indicator dot while hovering with an active drawing tool
        if (this.activeTool !== "cursor" && this.hoverPt) {
          const sp = this._pointToScreen(this.hoverPt);
          if (sp) {
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, Math.max(3, (this.handleSize || 5) - 1), 0, Math.PI * 2);
            ctx.fillStyle = this.defaultColor;
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = "#ffffff";
            ctx.stroke();
          }
        }

        ctx.restore();
      } finally {
        this._rendering = false;
      }
    }

    _drawHighLowLines(ctx, bounds) {
      if (!this.candles.length || !this.series) return;
      const vis = this.chart.timeScale().getVisibleLogicalRange();
      if (!vis) return;
      const i0 = Math.max(0, Math.floor(vis.from));
      const i1 = Math.min(this.candles.length - 1, Math.ceil(vis.to));
      if (i1 < i0) return;
      let hi = -Infinity;
      let lo = Infinity;
      for (let i = i0; i <= i1; i += 1) {
        const c = this.candles[i];
        if (c.high > hi) hi = c.high;
        if (c.low < lo) lo = c.low;
      }
      if (!Number.isFinite(hi) || !Number.isFinite(lo)) return;
      const yHi = this.series.priceToCoordinate(hi);
      const yLo = this.series.priceToCoordinate(lo);
      const isEn = this.getLang() === "en";
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      if (yHi !== null && Number.isFinite(yHi) && yHi >= 0 && yHi <= bounds.plotH) {
        const py = Math.round(yHi) + 0.5;
        ctx.strokeStyle = "rgba(8, 153, 129, 0.62)";
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(bounds.plotW, py);
        ctx.stroke();
        this._drawTag(ctx, Math.max(6, bounds.plotW - 96), Math.max(12, py - 10), (isEn ? "H " : "أعلى ") + fmtPrice(hi), "rgba(8, 153, 129, 0.85)", "#ffffff", 10.5);
      }
      if (yLo !== null && Number.isFinite(yLo) && yLo >= 0 && yLo <= bounds.plotH) {
        const py = Math.round(yLo) + 0.5;
        ctx.strokeStyle = "rgba(242, 54, 69, 0.62)";
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(bounds.plotW, py);
        ctx.stroke();
        this._drawTag(ctx, Math.max(6, bounds.plotW - 96), Math.min(bounds.plotH - 12, py + 10), (isEn ? "L " : "أدنى ") + fmtPrice(lo), "rgba(242, 54, 69, 0.85)", "#ffffff", 10.5);
      }
      ctx.restore();
    }

    _applyLineDash(ctx, lineStyle) {
      if (lineStyle === "dashed") ctx.setLineDash([7, 5]);
      else if (lineStyle === "dotted") ctx.setLineDash([2, 4]);
      else ctx.setLineDash([]);
    }

    _drawHandles(ctx, pts, color) {
      const dark = this.getTheme() === "dark";
      const r = Math.max(3, Math.min(9, Number(this.handleSize) || 5));
      ctx.setLineDash([]);
      for (let i = 0; i < pts.length; i += 1) {
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, r, 0, Math.PI * 2);
        ctx.fillStyle = dark ? "#0f141e" : "#ffffff";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
    }

    _drawIchimokuCloud(ctx, bounds) {
      if (!this.ichimokuCloud.length || !this.series) return;
      const vis = this.chart.timeScale().getVisibleLogicalRange();
      if (!vis) return;
      const fromIdx = Math.floor(vis.from) - 2;
      const toIdx = Math.ceil(vis.to) + 2;
      const dark = this.getTheme() === "dark";
      const bullFill = dark ? "rgba(38, 166, 154, 0.14)" : "rgba(15, 123, 85, 0.13)";
      const bearFill = dark ? "rgba(239, 83, 80, 0.14)" : "rgba(201, 42, 42, 0.13)";

      ctx.save();
      for (let i = 1; i < this.ichimokuCloud.length; i += 1) {
        const prev = this.ichimokuCloud[i - 1];
        const curr = this.ichimokuCloud[i];
        if (curr.idx < fromIdx || prev.idx > toIdx) continue;
        if (curr.idx - prev.idx > 2) continue;
        const x1 = this._logicalToX(prev.idx);
        const x2 = this._logicalToX(curr.idx);
        const ya1 = this.series.priceToCoordinate(prev.a);
        const yb1 = this.series.priceToCoordinate(prev.b);
        const ya2 = this.series.priceToCoordinate(curr.a);
        const yb2 = this.series.priceToCoordinate(curr.b);
        if (x1 === null || x2 === null || ya1 === null || yb1 === null || ya2 === null || yb2 === null) continue;
        ctx.fillStyle = curr.a >= curr.b ? bullFill : bearFill;
        ctx.beginPath();
        ctx.moveTo(x1, ya1);
        ctx.lineTo(x2, ya2);
        ctx.lineTo(x2, yb2);
        ctx.lineTo(x1, yb1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    _drawVolumeProfile(ctx, bounds) {
      if (!this.vpvrEnabled || !this.candles.length || !this.series || !window.TechnicalIndicators) return;
      const vis = this.chart.timeScale().getVisibleLogicalRange();
      if (!vis) return;
      const vp = window.TechnicalIndicators.calcVolumeProfile(this.candles, vis.from, vis.to, this.vpvrRows);
      if (!vp || !vp.bins.length || vp.maxVol <= 0) return;

      const dark = this.getTheme() === "dark";
      const maxBarW = Math.min(140, Math.max(50, bounds.plotW * 0.18));
      const upVaCol = dark ? "rgba(38, 166, 154, 0.36)" : "rgba(15, 123, 85, 0.30)";
      const dnVaCol = dark ? "rgba(239, 83, 80, 0.36)" : "rgba(201, 42, 42, 0.30)";
      const upOutCol = dark ? "rgba(38, 166, 154, 0.16)" : "rgba(15, 123, 85, 0.14)";
      const dnOutCol = dark ? "rgba(239, 83, 80, 0.16)" : "rgba(201, 42, 42, 0.14)";

      ctx.save();
      for (let i = 0; i < vp.bins.length; i += 1) {
        const b = vp.bins[i];
        const yTop = this.series.priceToCoordinate(b.high);
        const yBot = this.series.priceToCoordinate(b.low);
        if (yTop === null || yBot === null || !Number.isFinite(yTop) || !Number.isFinite(yBot)) continue;
        const inVa = typeof vp.vaLowIdx === "number" ? (i >= vp.vaLowIdx && i <= vp.vaHighIdx) : true;
        const top = Math.min(yTop, yBot);
        const h = Math.max(1.5, Math.abs(yBot - yTop) - 1);
        const totalW = (b.total / vp.maxVol) * maxBarW;
        const upW = (b.upVol / vp.maxVol) * maxBarW;
        const dnW = Math.max(0, totalW - upW);

        if (dnW > 0.5) {
          ctx.fillStyle = inVa ? dnVaCol : dnOutCol;
          ctx.fillRect(bounds.plotW - totalW, top, dnW, h);
        }
        if (upW > 0.5) {
          ctx.fillStyle = inVa ? upVaCol : upOutCol;
          ctx.fillRect(bounds.plotW - upW, top, upW, h);
        }
      }

      // VAH / VAL dashed blue lines (70% Value Area)
      if (typeof vp.vahPrice === "number" && typeof vp.valPrice === "number") {
        const yVah = this.series.priceToCoordinate(vp.vahPrice);
        const yVal = this.series.priceToCoordinate(vp.valPrice);
        ctx.strokeStyle = dark ? "rgba(96, 165, 250, 0.45)" : "rgba(37, 99, 235, 0.42)";
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        if (yVah !== null && Number.isFinite(yVah) && yVah >= 4 && yVah <= bounds.plotH - 4) {
          ctx.beginPath();
          ctx.moveTo(bounds.plotW - maxBarW - 24, Math.round(yVah) + 0.5);
          ctx.lineTo(bounds.plotW, Math.round(yVah) + 0.5);
          ctx.stroke();
        }
        if (yVal !== null && Number.isFinite(yVal) && yVal >= 4 && yVal <= bounds.plotH - 4) {
          ctx.beginPath();
          ctx.moveTo(bounds.plotW - maxBarW - 24, Math.round(yVal) + 0.5);
          ctx.lineTo(bounds.plotW, Math.round(yVal) + 0.5);
          ctx.stroke();
        }
      }

      // POC (Point of Control) dashed amber line
      const yPoc = this.series.priceToCoordinate(vp.pocPrice);
      if (yPoc !== null && Number.isFinite(yPoc) && yPoc >= 4 && yPoc <= bounds.plotH - 4) {
        const py = Math.round(yPoc) + 0.5;
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(bounds.plotW, py);
        ctx.stroke();
        ctx.setLineDash([]);
        this._drawTag(ctx, Math.max(6, bounds.plotW - maxBarW - 84), yPoc, "POC " + fmtPrice(vp.pocPrice), "#b45309", "#ffffff");
      }
      ctx.restore();
    }

    _drawPriceAlerts(ctx, bounds) {
      if (!this.priceAlerts.length || !this.series) return;
      const dark = this.getTheme() === "dark";
      ctx.save();
      for (let i = 0; i < this.priceAlerts.length; i += 1) {
        const a = this.priceAlerts[i];
        if (!a || a.active === false || typeof a.targetPrice !== "number") continue;
        const dragging = Boolean(this.alertDragState && this.alertDragState.id === a.id);
        const price = dragging ? this.alertDragState.price : a.targetPrice;
        const cond = dragging ? this.alertDragState.condition : (a.condition === "below" ? "below" : "above");
        const y = this.series.priceToCoordinate(price);
        if (y === null || !Number.isFinite(y) || y < 2 || y > bounds.plotH - 2) continue;

        const py = Math.round(y) + 0.5;
        const col = dragging ? "#fbbf24" : "#f59e0b";
        ctx.strokeStyle = col;
        ctx.lineWidth = dragging ? 2 : 1.35;
        ctx.setLineDash(dragging ? [] : [6, 4]);
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(bounds.plotW, py);
        ctx.stroke();

        const op = cond === "below" ? "≤" : "≥";
        const noteShort = a.note ? (" · " + String(a.note).slice(0, 18)) : "";
        const pillText = "🔔 " + op + " " + fmtPrice(price) + noteShort + " ⇅";
        ctx.font = "600 11px " + CANVAS_FONT_STACK;
        const padX = 8;
        const pillW = ctx.measureText(pillText).width + padX * 2;
        const pillH = 21;
        const pillX = Math.max(6, bounds.plotW - pillW - 6);
        ctx.setLineDash([]);
        drawRoundRect(ctx, pillX, y - pillH / 2, pillW, pillH, 5);
        ctx.fillStyle = dragging ? "#d97706" : (dark ? "rgba(180, 83, 9, 0.95)" : "rgba(217, 119, 6, 0.96)");
        ctx.fill();
        ctx.strokeStyle = "#fcd34d";
        ctx.lineWidth = dragging ? 1.5 : 0.9;
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.textBaseline = "middle";
        ctx.fillText(pillText, pillX + padX, y + 0.5);
      }
      ctx.restore();
    }

    _drawAutoZones(ctx, bounds) {
      if (!this.autoZones.length || !this.candles.length) return;
      const dark = this.getTheme() === "dark";
      const isEn = this.getLang() === "en";
      const vis = this.chart.timeScale().getVisibleLogicalRange();
      if (!vis) return;

      ctx.save();
      for (let i = 0; i < this.autoZones.length; i += 1) {
        const z = this.autoZones[i];
        if (!z || typeof z.t !== "number" || typeof z.b !== "number") continue;
        const isDemand = z.k === "demand";
        const col = isDemand ? (dark ? "#26a69a" : "#0f7b55") : (dark ? "#ef5350" : "#c92a2a");
        const fill = isDemand
          ? (dark ? "rgba(38, 166, 154, 0.16)" : "rgba(15, 123, 85, 0.14)")
          : (dark ? "rgba(239, 83, 80, 0.16)" : "rgba(201, 42, 42, 0.14)");

        const logStart = this._resolveLogical({ time: String(z.sd || ""), barOffset: 0 });
        const logEnd = this._resolveLogical({ time: String(z.ed || ""), barOffset: 0.45 });
        const x1Raw = this._logicalToX(logStart);
        const x2Raw = this._logicalToX(logEnd);
        const x1 = x1Raw !== null && Number.isFinite(x1Raw) ? Math.max(0, x1Raw) : (logStart <= vis.from ? 0 : bounds.plotW);
        const x2 = x2Raw !== null && Number.isFinite(x2Raw) ? Math.min(bounds.plotW, x2Raw) : (logEnd >= vis.to ? bounds.plotW : 0);
        if (x2 <= x1 + 2) continue;

        const yTop = this.series.priceToCoordinate(z.t);
        const yBot = this.series.priceToCoordinate(z.b);
        const prVal = typeof z.pr === "number" ? z.pr : (isDemand ? z.t : z.b);
        const dsVal = typeof z.ds === "number" ? z.ds : (isDemand ? z.b : z.t);
        const yPr = this.series.priceToCoordinate(prVal);
        const yDs = this.series.priceToCoordinate(dsVal);
        if (yTop === null || yBot === null || !Number.isFinite(yTop) || !Number.isFinite(yBot)) continue;

        const rectY = Math.min(yTop, yBot);
        const rectH = Math.max(2, Math.abs(yBot - yTop));

        // Shaded Demand/Supply zone rectangle
        ctx.fillStyle = fill;
        ctx.fillRect(x1, rectY, x2 - x1, rectH);

        // Solid Proximal edge (body entry level)
        if (yPr !== null && Number.isFinite(yPr)) {
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(x1, Math.round(yPr) + 0.5);
          ctx.lineTo(x2, Math.round(yPr) + 0.5);
          ctx.stroke();
        }

        // Dashed Distal edge (wick stop level)
        if (yDs !== null && Number.isFinite(yDs)) {
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(x1, Math.round(yDs) + 0.5);
          ctx.lineTo(x2, Math.round(yDs) + 0.5);
          ctx.stroke();
        }

        // Clean corner badge (Proximal price + book zone type + optional MTF confluence star)
        let tagText = String(z.tag || (isDemand ? "طلب" : "عرض"));
        if (isEn) {
          tagText = tagText
            .replace(/^طلب\s*/, "Demand ")
            .replace(/^عرض\s*/, "Supply ")
            .replace(/ابتلاعية/g, "Engulf")
            .trim();
        }
        const mtfBadge = z.mtf ? (" ★ MTF(" + String(z.mtf).replace("1wk", isEn ? "1W" : "W").replace("1mo", isEn ? "1M" : "M") + ")") : "";
        const label = tagText + " · " + fmtPrice(prVal) + mtfBadge;
        ctx.setLineDash([]);
        const tagY = rectH >= 20 ? (rectY + 11) : (isDemand ? Math.max(13, rectY - 11) : Math.min(bounds.plotH - 13, rectY + rectH + 11));
        this._drawTag(ctx, Math.min(bounds.plotW - 140, x1 + 4), tagY, label, z.mtf ? "#b45309" : col, "#ffffff");
      }
      ctx.restore();
    }

    _drawAutoTouchpoints(ctx, bounds) {
      if (!this.autoTouchpoints.length || !this.candles.length) return;
      const dark = this.getTheme() === "dark";
      const ringCol = dark ? "#0f172a" : "#ffffff";
      ctx.save();
      ctx.setLineDash([]);
      for (let i = 0; i < this.autoTouchpoints.length; i += 1) {
        const tp = this.autoTouchpoints[i];
        if (!Array.isArray(tp) || tp.length < 3) continue;
        const dt = String(tp[0] || "");
        const price = Number(tp[1]);
        const kind = String(tp[2] || "");
        if (!dt || !Number.isFinite(price)) continue;
        const logical = this._resolveLogical({ time: dt, barOffset: 0 });
        const x = this._logicalToX(logical);
        const y = this.series.priceToCoordinate(price);
        if (x === null || y === null || !Number.isFinite(x) || !Number.isFinite(y)) continue;
        if (x < -12 || x > bounds.plotW + 12 || y < -12 || y > bounds.plotH + 12) continue;

        const isHigh = kind === "H";
        const col = isHigh ? (dark ? "#ef5350" : "#c92a2a") : (dark ? "#26a69a" : "#0f7b55");
        const halo = isHigh ? "rgba(239, 83, 80, 0.24)" : "rgba(38, 166, 154, 0.24)";

        // Soft outer halo
        ctx.beginPath();
        ctx.arc(x, y, 7.2, 0, Math.PI * 2);
        ctx.fillStyle = halo;
        ctx.fill();

        // Crisp pivot anchor dot with contrasting ring
        ctx.beginPath();
        ctx.arc(x, y, 4.1, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = ringCol;
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawTag(ctx, x, y, text, bgColor, textColor, fontSize, opts) {
      const o = opts && typeof opts === "object" ? opts : {};
      const fs = Math.max(9, Math.min(28, Number(fontSize) || 11.5));
      const style = o.style || "pill"; // pill | clean | outlined
      const weight = o.bold === false ? "400" : "600";
      const slant = o.italic ? "italic " : "";
      const finalTextCol = o.textColor || textColor;
      const finalBgCol = o.bgColor || bgColor;
      ctx.save();
      ctx.setLineDash([]);
      ctx.font = slant + weight + " " + fs + "px " + CANVAS_FONT_STACK;
      const padX = style === "clean" ? 3 : 7;
      const w = ctx.measureText(text).width + padX * 2;
      const h = fs + (style === "clean" ? 4 : 8);
      if (style === "pill") {
        drawRoundRect(ctx, Math.round(x), Math.round(y - h / 2), Math.round(w), Math.round(h), 4);
        ctx.fillStyle = finalBgCol;
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      } else if (style === "outlined") {
        drawRoundRect(ctx, Math.round(x), Math.round(y - h / 2), Math.round(w), Math.round(h), 4);
        ctx.fillStyle = o.bgColor || (this.getTheme() === "dark" ? "rgba(18, 21, 28, 0.78)" : "rgba(255, 255, 255, 0.86)");
        ctx.fill();
        ctx.strokeStyle = o.borderColor || bgColor;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.fillStyle = style === "clean" ? (o.textColor || bgColor) : (style === "outlined" ? (o.textColor || (this.getTheme() === "dark" ? "#f2f4f8" : "#131722")) : finalTextCol);
      ctx.textBaseline = "middle";
      ctx.fillText(text, Math.round(x) + padX, Math.round(y) + 0.5);
      ctx.restore();
      return w;
    }

    _drawLineCap(ctx, x, y, angle, capType, color, lw) {
      if (!capType || capType === "normal") return;
      ctx.save();
      ctx.setLineDash([]);
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      if (capType === "dot") {
        ctx.beginPath();
        ctx.arc(x, y, Math.max(3.5, lw * 1.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (capType === "arrow") {
        const head = Math.max(9, lw * 4.2);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - head * Math.cos(angle - 0.42), y - head * Math.sin(angle - 0.42));
        ctx.lineTo(x - head * Math.cos(angle + 0.42), y - head * Math.sin(angle + 0.42));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    _makeFillStyle(ctx, x, y, h, baseCol, alpha, useGradient) {
      if (!useGradient || h < 4) return hexToRgba(baseCol, alpha);
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, hexToRgba(baseCol, Math.min(0.92, alpha * 1.25)));
      grad.addColorStop(1, hexToRgba(baseCol, Math.max(0.02, alpha * 0.28)));
      return grad;
    }

    _drawStrategyOverlayBitmap(scope) {
      const ov = this.strategyOverlay;
      if (!ov || !scope || !scope.context || !this.chart || !this.series) return;
      const ctx = scope.context;
      const hpr = scope.horizontalPixelRatio || 1;
      const vpr = scope.verticalPixelRatio || hpr;
      const pxScale = (hpr + vpr) * 0.5;
      const halfPix = (Math.max(1, Math.floor(hpr)) % 2) * 0.5;
      const bw = (scope.bitmapSize && scope.bitmapSize.width) || (scope.mediaSize ? Math.round(scope.mediaSize.width * hpr) : 2400);
      const bh = (scope.bitmapSize && scope.bitmapSize.height) || (scope.mediaSize ? Math.round(scope.mediaSize.height * vpr) : 1400);
      const ts = this.chart.timeScale();
      const showMa = ov.showMa !== false;
      const showBase = ov.showBase !== false;
      const maColor = ov.maColor || "#089981";
      const maStyle = ov.maStyle || "line";
      const maWidth = Math.max(0.75, Math.min(6, Number(ov.maWidth) || 1));
      const baseColor = ov.baseColor || "#ff0000";
      const baseStyle = ov.baseStyle || "circles";
      const baseSize = Math.max(1, Math.min(8, Number(ov.baseSize) || 2.5));

      if (showMa && Array.isArray(ov.ema) && ov.ema.length) {
        const screenPts = [];
        const padX = 30 * hpr;
        for (let i = 0; i < ov.ema.length; i += 1) {
          const p = ov.ema[i];
          const rx = ts.timeToCoordinate(p.time);
          const ry = this.series.priceToCoordinate(p.value);
          if (rx === null || ry === null || !Number.isFinite(rx) || !Number.isFinite(ry)) continue;
          const x = Math.round(rx * hpr) + halfPix;
          const y = Math.round(ry * vpr);
          if (x < -padX || x > bw + padX) continue;
          screenPts.push({ x: x, y: y });
        }
        if (screenPts.length) {
          ctx.save();
          if (maStyle === "circles") {
            ctx.fillStyle = maColor;
            const maDotR = Math.max(1.2, maWidth * 1.15) * pxScale;
            for (let i = 0; i < screenPts.length; i += 1) {
              ctx.beginPath();
              ctx.arc(screenPts[i].x, screenPts[i].y, maDotR, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            if (maStyle === "area" && screenPts.length >= 2) {
              const grad = ctx.createLinearGradient(0, 0, 0, bh);
              grad.addColorStop(0, hexToRgba(maColor, 0.24));
              grad.addColorStop(1, hexToRgba(maColor, 0.01));
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.moveTo(screenPts[0].x, bh);
              for (let i = 0; i < screenPts.length; i += 1) ctx.lineTo(screenPts[i].x, screenPts[i].y);
              ctx.lineTo(screenPts[screenPts.length - 1].x, bh);
              ctx.closePath();
              ctx.fill();
            }
            ctx.strokeStyle = maColor;
            ctx.lineWidth = Math.max(1, maWidth * pxScale);
            ctx.lineJoin = "round";
            ctx.lineCap = "round";
            if (maStyle === "dotted") {
              ctx.setLineDash([Math.max(1.5, maWidth * 1.4) * pxScale, Math.max(3, maWidth * 2.8) * pxScale]);
            } else if (maStyle === "dashed") {
              ctx.setLineDash([Math.max(5, maWidth * 4.5) * pxScale, Math.max(3.5, maWidth * 3) * pxScale]);
            } else if (maStyle === "large_dashed") {
              ctx.setLineDash([Math.max(10, maWidth * 8) * pxScale, Math.max(5, maWidth * 4) * pxScale]);
            } else {
              ctx.setLineDash([]);
            }
            ctx.beginPath();
            ctx.moveTo(screenPts[0].x, screenPts[0].y);
            for (let i = 1; i < screenPts.length; i += 1) ctx.lineTo(screenPts[i].x, screenPts[i].y);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.restore();
        }
      }

      if (showBase && Array.isArray(ov.basePoints) && ov.basePoints.length) {
        const barSpacing = (ts.options && ts.options().barSpacing) || 8;
        const halfDash = Math.max(2, Math.min(8, barSpacing * 0.34 + (baseSize - 2) * 0.4)) * hpr;
        const dotR = baseSize * pxScale;
        const padX = 16 * hpr;
        const padY = 16 * vpr;
        ctx.save();
        ctx.fillStyle = baseColor;
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = Math.max(1, baseSize * 0.85 * pxScale);
        ctx.lineCap = "round";
        for (let i = 0; i < ov.basePoints.length; i += 1) {
          const bp = ov.basePoints[i];
          const rx = ts.timeToCoordinate(bp.time);
          const ry = this.series.priceToCoordinate(bp.value);
          if (rx === null || ry === null || !Number.isFinite(rx) || !Number.isFinite(ry)) continue;
          const x = Math.round(rx * hpr) + halfPix;
          const y = Math.round(ry * vpr);
          if (x < -padX || x > bw + padX || y < -padY || y > bh + padY) continue;
          if (baseStyle === "line") {
            ctx.beginPath();
            ctx.moveTo(x - halfDash, y);
            ctx.lineTo(x + halfDash, y);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(x, y, dotR, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    _drawStrategyOverlay(ctx, bounds) {
      const ov = this.strategyOverlay;
      if (!ov || !this.chart || !this.series) return;
      const ts = this.chart.timeScale();
      const showMa = ov.showMa !== false;
      const showBase = ov.showBase !== false;
      const maColor = ov.maColor || "#089981";
      const maStyle = ov.maStyle || "line"; // "line" | "circles" | "area"
      const maWidth = Math.max(0.75, Math.min(6, Number(ov.maWidth) || 1));
      const baseColor = ov.baseColor || "#ff0000";
      const baseStyle = ov.baseStyle || "circles"; // "circles" | "line"
      const baseSize = Math.max(1, Math.min(8, Number(ov.baseSize) || 2.5));

      // 1) EMA plot (line / circles / area with customizable width & opacity-aware color)
      if (showMa && Array.isArray(ov.ema) && ov.ema.length) {
        const screenPts = [];
        for (let i = 0; i < ov.ema.length; i += 1) {
          const p = ov.ema[i];
          const rx = ts.timeToCoordinate(p.time);
          const y = this.series.priceToCoordinate(p.value);
          if (rx === null || y === null || !Number.isFinite(rx) || !Number.isFinite(y)) continue;
          const x = this._alignBarX(rx);
          if (x < -30 || x > bounds.plotW + 30) continue;
          screenPts.push({ x: x, y: y });
        }
        if (screenPts.length) {
          ctx.save();
          if (maStyle === "circles") {
            ctx.fillStyle = maColor;
            const maDotR = Math.max(1.2, maWidth * 1.15);
            for (let i = 0; i < screenPts.length; i += 1) {
              ctx.beginPath();
              ctx.arc(screenPts[i].x, screenPts[i].y, maDotR, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            if (maStyle === "area" && screenPts.length >= 2) {
              const grad = ctx.createLinearGradient(0, 0, 0, bounds.plotH);
              grad.addColorStop(0, hexToRgba(maColor, 0.24));
              grad.addColorStop(1, hexToRgba(maColor, 0.01));
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.moveTo(screenPts[0].x, bounds.plotH);
              for (let i = 0; i < screenPts.length; i += 1) ctx.lineTo(screenPts[i].x, screenPts[i].y);
              ctx.lineTo(screenPts[screenPts.length - 1].x, bounds.plotH);
              ctx.closePath();
              ctx.fill();
            }
            ctx.strokeStyle = maColor;
            ctx.lineWidth = maWidth;
            if (maStyle === "dotted") {
              ctx.setLineDash([Math.max(1.5, maWidth * 1.4), Math.max(3, maWidth * 2.8)]);
            } else if (maStyle === "dashed") {
              ctx.setLineDash([Math.max(5, maWidth * 4.5), Math.max(3.5, maWidth * 3)]);
            } else if (maStyle === "large_dashed") {
              ctx.setLineDash([Math.max(10, maWidth * 8), Math.max(5, maWidth * 4)]);
            } else {
              ctx.setLineDash([]);
            }
            ctx.beginPath();
            ctx.moveTo(screenPts[0].x, screenPts[0].y);
            for (let i = 1; i < screenPts.length; i += 1) ctx.lineTo(screenPts[i].x, screenPts[i].y);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.restore();
        }
      }

      // 2) Base Candle midpoint markers (body <= 50% of candle range) with user-controlled dot/line size
      if (showBase && Array.isArray(ov.basePoints) && ov.basePoints.length) {
        const barSpacing = (ts.options && ts.options().barSpacing) || 8;
        const halfDash = Math.max(2, Math.min(8, barSpacing * 0.34 + (baseSize - 2) * 0.4));
        const dotR = baseSize;
        ctx.save();
        ctx.fillStyle = baseColor;
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = Math.max(1, baseSize * 0.85);
        for (let i = 0; i < ov.basePoints.length; i += 1) {
          const bp = ov.basePoints[i];
          const rx = ts.timeToCoordinate(bp.time);
          const y = this.series.priceToCoordinate(bp.value);
          if (rx === null || y === null || !Number.isFinite(rx) || !Number.isFinite(y)) continue;
          const x = this._alignBarX(rx);
          if (x < -16 || x > bounds.plotW + 16 || y < -16 || y > bounds.plotH + 16) continue;
          if (baseStyle === "line") {
            ctx.beginPath();
            ctx.moveTo(x - halfDash, y);
            ctx.lineTo(x + halfDash, y);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(x, y, dotR, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    _drawItem(ctx, d, isSelected, bounds, isDraft) {
      if (!isDraft && (d.hidden || !this._isVisibleOnCurrentTf(d))) return;
      const pts = this._handlePointsForDrawing(d);
      if (!pts || !pts.length) return;
      const dark = this.getTheme() === "dark";
      const col = d.color || "#2962ff";
      const strokeOn = d.strokeEnabled !== false;
      const lw = d.width || 1;
      const strokeAlpha = typeof d.opacity === "number" && Number.isFinite(d.opacity) ? Math.max(0.05, Math.min(1, d.opacity)) : 1;
      const strokeCol = hexToRgba(col, strokeAlpha);
      const fillEnabled = d.fillEnabled !== false;
      const fillColBase = d.fillColor || col;
      const fillAlpha = typeof d.fillOpacity === "number" && Number.isFinite(d.fillOpacity) ? Math.max(0, Math.min(0.9, d.fillOpacity)) : 0.14;
      const useGrad = Boolean(d.fillGradient);
      const cornerRad = Math.max(0, Math.min(14, Number(d.borderRadius) || 0));
      const showLabel = d.showLabel !== false;
      const showPrice = d.showPrice !== false;
      const customNote = typeof d.labelText === "string" ? d.labelText.trim() : "";
      const fs = Math.max(9, Math.min(28, Number(d.fontSize) || 12));
      const fontWeight = d.fontBold === false ? "400" : "600";
      const fontSlant = d.fontItalic ? "italic " : "";
      const tagOpts = {
        style: d.labelStyle || this.defaultLabelStyle || "pill",
        bold: d.fontBold !== false,
        italic: Boolean(d.fontItalic),
        textColor: d.textColor || "",
        bgColor: d.labelBgColor || "",
        borderColor: strokeCol,
      };
      const midCol = d.midlineColor || col;
      const midStyle = d.midlineStyle || "dashed";

      ctx.save();
      ctx.strokeStyle = strokeCol;
      ctx.fillStyle = strokeCol;
      ctx.lineWidth = lw;
      this._applyLineDash(ctx, d.lineStyle);

      if (d.type === "hline") {
        const y = pts[0].y;
        if (strokeOn) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(bounds.plotW, y);
          ctx.stroke();
        }
        if (showLabel && (customNote || showPrice)) {
          const pTxt = showPrice ? fmtPrice(d.points[0].price) : "";
          const lbl = customNote ? (pTxt ? (customNote + " · " + pTxt) : customNote) : pTxt;
          const align = d.labelPos || "left";
          const estW = lbl.length * (fs * 0.6) + 18;
          const lx = align === "right" ? Math.max(6, bounds.plotW - estW - 8) : align === "center" ? Math.max(6, (bounds.plotW - estW) * 0.5) : 6;
          const ly = d.labelVAlign === "bottom" ? Math.min(bounds.plotH - 12, y + 12) : d.labelVAlign === "middle" ? y : Math.max(12, y - 12);
          this._drawTag(ctx, lx, ly, lbl, strokeCol, "#ffffff", fs - 1, tagOpts);
        }
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "hray") {
        const y = pts[0].y;
        const xStart = d.extendLeft ? 0 : pts[0].x;
        if (strokeOn) {
          ctx.beginPath();
          ctx.moveTo(xStart, y);
          ctx.lineTo(bounds.plotW, y);
          ctx.stroke();
        }
        if (showLabel && (customNote || showPrice)) {
          const pTxt = showPrice ? fmtPrice(d.points[0].price) : "";
          const lbl = customNote ? (pTxt ? (customNote + " · " + pTxt) : customNote) : pTxt;
          const ly = d.labelVAlign === "bottom" ? Math.min(bounds.plotH - 12, y + 12) : d.labelVAlign === "middle" ? y : Math.max(12, y - 12);
          this._drawTag(ctx, Math.max(6, xStart + 6), ly, lbl, strokeCol, "#ffffff", fs - 1, tagOpts);
        }
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "vline") {
        const x = pts[0].x;
        if (strokeOn) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, bounds.plotH);
          ctx.stroke();
        }
        if (showLabel && customNote) {
          const ly = d.labelVAlign === "bottom" ? bounds.plotH - 18 : d.labelVAlign === "middle" ? bounds.plotH * 0.5 : 18;
          this._drawTag(ctx, Math.max(4, Math.min(bounds.plotW - 120, x + 6)), ly, customNote, strokeCol, "#ffffff", fs - 1, tagOpts);
        }
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if ((d.type === "trendline" || d.type === "ray" || d.type === "extended") && pts.length >= 2) {
        const dx = pts[1].x - pts[0].x;
        const dy = pts[1].y - pts[0].y;
        const dist = Math.hypot(dx, dy);
        const extL = d.type === "extended" || Boolean(d.extendLeft);
        const extR = d.type === "ray" || d.type === "extended" || Boolean(d.extendRight);
        let xStart = pts[0].x;
        let yStart = pts[0].y;
        let xEnd = pts[1].x;
        let yEnd = pts[1].y;
        if (dist > 0.5 && (extL || extR)) {
          const scale = Math.max(bounds.plotW, bounds.plotH) * 2.5 / dist;
          if (extL) { xStart = pts[0].x - dx * scale; yStart = pts[0].y - dy * scale; }
          if (extR) { xEnd = pts[0].x + dx * scale; yEnd = pts[0].y + dy * scale; }
        }
        if (strokeOn) {
          ctx.beginPath();
          ctx.moveTo(xStart, yStart);
          ctx.lineTo(xEnd, yEnd);
          ctx.stroke();
        }
        const ang = Math.atan2(dy, dx);
        if (d.leftEnd && d.leftEnd !== "normal" && !extL) this._drawLineCap(ctx, pts[0].x, pts[0].y, ang + Math.PI, d.leftEnd, strokeCol, lw);
        if (d.rightEnd && d.rightEnd !== "normal" && !extR) this._drawLineCap(ctx, pts[1].x, pts[1].y, ang, d.rightEnd, strokeCol, lw);
        if (d.showMidDot) {
          ctx.save();
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc((pts[0].x + pts[1].x) * 0.5, (pts[0].y + pts[1].y) * 0.5, Math.max(3, lw + 1.5), 0, Math.PI * 2);
          ctx.fillStyle = strokeCol;
          ctx.fill();
          ctx.restore();
        }
        const statParts = [];
        if (customNote) statParts.push(customNote);
        if (d.showPriceDiff) {
          const dp = d.points[1].price - d.points[0].price;
          const pct = d.points[0].price > 0 ? (dp / d.points[0].price) * 100 : 0;
          const sg = dp >= 0 ? "+" : "";
          statParts.push(sg + fmtPrice(dp) + " (" + sg + pct.toFixed(2) + "%)");
        }
        if (d.showBarsCount) {
          const bc = Math.abs(Math.round(this._resolveLogical(d.points[1]) - this._resolveLogical(d.points[0])));
          statParts.push(bc + (this.getLang() === "en" ? " bars" : " شمعة"));
        }
        if (d.showAngle) {
          const deg = (-Math.atan2(dy, dx) * 180 / Math.PI).toFixed(1);
          statParts.push(deg + "°");
        }
        if (showLabel && statParts.length) {
          const mx = (pts[0].x + pts[1].x) * 0.5;
          const my = (pts[0].y + pts[1].y) * 0.5 + (d.labelVAlign === "bottom" ? 16 : d.labelVAlign === "middle" ? 0 : -15);
          this._drawTag(ctx, Math.max(4, Math.min(bounds.plotW - 160, mx - 28)), Math.max(14, Math.min(bounds.plotH - 14, my)), statParts.join(" · "), strokeCol, "#ffffff", fs - 1, tagOpts);
        }
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "arrow" && pts.length >= 2) {
        if (strokeOn) {
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          ctx.lineTo(pts[1].x, pts[1].y);
          ctx.stroke();
        }
        const ang = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
        this._drawLineCap(ctx, pts[1].x, pts[1].y, ang, d.rightEnd || "arrow", strokeCol, lw);
        if (d.leftEnd && d.leftEnd !== "normal") this._drawLineCap(ctx, pts[0].x, pts[0].y, ang + Math.PI, d.leftEnd, strokeCol, lw);
        if (showLabel && customNote) {
          this._drawTag(ctx, Math.max(4, (pts[0].x + pts[1].x) * 0.5 - 20), Math.max(14, (pts[0].y + pts[1].y) * 0.5 - 14), customNote, strokeCol, "#ffffff", fs - 1, tagOpts);
        }
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "triangle" && pts.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        if (pts.length >= 3) {
          ctx.lineTo(pts[2].x, pts[2].y);
          ctx.closePath();
          if (fillEnabled) {
            ctx.fillStyle = hexToRgba(fillColBase, fillAlpha);
            ctx.fill();
          }
        }
        ctx.stroke();
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "pitchfork" && pts.length >= 2) {
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        if (pts.length >= 3) {
          ctx.moveTo(pts[1].x, pts[1].y);
          ctx.lineTo(pts[2].x, pts[2].y);
        }
        ctx.stroke();
        ctx.restore();

        if (pts.length >= 3) {
          const midX = (pts[1].x + pts[2].x) / 2;
          const midY = (pts[1].y + pts[2].y) / 2;
          const dx = midX - pts[0].x;
          const dy = midY - pts[0].y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.5) {
            const scale = Math.max(bounds.plotW, bounds.plotH) * 2.2 / dist;
            const ex = dx * scale;
            const ey = dy * scale;
            ctx.fillStyle = hexToRgba(col, 0.08);
            ctx.beginPath();
            ctx.moveTo(pts[1].x, pts[1].y);
            ctx.lineTo(pts[1].x + ex, pts[1].y + ey);
            ctx.lineTo(pts[2].x + ex, pts[2].y + ey);
            ctx.lineTo(pts[2].x, pts[2].y);
            ctx.closePath();
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            ctx.lineTo(pts[0].x + ex, pts[0].y + ey);
            ctx.moveTo(pts[1].x, pts[1].y);
            ctx.lineTo(pts[1].x + ex, pts[1].y + ey);
            ctx.moveTo(pts[2].x, pts[2].y);
            ctx.lineTo(pts[2].x + ex, pts[2].y + ey);
            ctx.stroke();
          }
        }
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "price_range" && pts.length >= 2) {
        const x = d.extendLeft ? 0 : Math.min(pts[0].x, pts[1].x);
        const rightX = d.extendRight ? bounds.plotW : Math.max(pts[0].x, pts[1].x);
        const y = Math.min(pts[0].y, pts[1].y);
        const w = Math.max(44, rightX - x);
        const h = Math.abs(pts[1].y - pts[0].y);
        const diff = d.points[1].price - d.points[0].price;
        const pct = d.points[0].price > 0 ? (diff / d.points[0].price) * 100 : 0;
        const up = diff >= 0;
        const autoCol = up ? "#1fb89a" : "#f05454";
        const useCustom = d.color && d.color !== "#2962ff";
        const rCol = useCustom ? d.color : autoCol;
        const rStroke = hexToRgba(rCol, strokeAlpha);
        const rFillCol = d.fillColor ? d.fillColor : rCol;
        const rFillAlpha = typeof d.fillOpacity === "number" ? d.fillOpacity : 0.15;

        if (fillEnabled) {
          ctx.fillStyle = hexToRgba(rFillCol, rFillAlpha);
          ctx.fillRect(x, y, w, h);
        }

        // Crisp top & bottom horizontal price boundary lines
        ctx.strokeStyle = rStroke;
        ctx.lineWidth = Math.max(1, lw);
        this._applyLineDash(ctx, d.lineStyle);
        const y0 = Math.round(pts[0].y) + 0.5;
        const y1 = Math.round(pts[1].y) + 0.5;
        const midX = Math.round(x + w * 0.5) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.lineTo(x + w, y0);
        ctx.moveTo(x, y1);
        ctx.lineTo(x + w, y1);
        ctx.stroke();

        // Optional 50% midpoint line
        if (d.showMidline) {
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1;
          ctx.strokeStyle = hexToRgba(rCol, strokeAlpha * 0.75);
          const ym = Math.round(y + h * 0.5) + 0.5;
          ctx.beginPath();
          ctx.moveTo(x, ym);
          ctx.lineTo(x + w, ym);
          ctx.stroke();
          ctx.restore();
        }

        // Crisp vertical center arrow with directional arrowhead
        ctx.setLineDash([]);
        ctx.lineWidth = Math.max(1, lw);
        ctx.beginPath();
        ctx.moveTo(midX, y0);
        ctx.lineTo(midX, y1);
        ctx.stroke();
        if (h >= 12) {
          drawArrowHead(ctx, midX, y1, pts[1].y < pts[0].y ? -Math.PI / 2 : Math.PI / 2, 7.5);
        }

        if (showLabel) {
          const sign = diff >= 0 ? "+" : "";
          const baseLbl =
            sign + fmtPrice(diff) + " (" + sign + pct.toFixed(2) + "%)  ·  " +
            fmtPrice(d.points[0].price) + " → " + fmtPrice(d.points[1].price);
          const label = customNote ? (customNote + " · " + baseLbl) : baseLbl;
          ctx.font = "600 " + (fs - 0.5) + "px " + CANVAS_FONT_STACK;
          const estW = ctx.measureText(label).width + 16;
          const tagX = Math.max(6, Math.min(bounds.plotW - estW - 6, midX - estW * 0.5));
          const tagY = up ? Math.max(15, y - 14) : Math.min(bounds.plotH - 15, y + h + 14);
          this._drawTag(ctx, tagX, tagY, label, rCol, "#ffffff", fs - 0.5);
        }
        if (isSelected) this._drawHandles(ctx, pts, rCol);
      } else if (d.type === "date_range" && pts.length >= 2) {
        const x = Math.min(pts[0].x, pts[1].x);
        const y = Math.min(pts[0].y, pts[1].y);
        const w = Math.abs(pts[1].x - pts[0].x);
        const h = Math.max(40, Math.abs(pts[1].y - pts[0].y));
        const l0 = this._resolveLogical(d.points[0]);
        const l1 = this._resolveLogical(d.points[1]);
        const iStart = Math.max(0, Math.min(this.candles.length - 1, Math.round(Math.min(l0, l1))));
        const iEnd = Math.max(iStart, Math.min(this.candles.length - 1, Math.round(Math.max(l0, l1))));
        const bars = Math.abs(Math.round(l1 - l0));
        let daysText = "";
        const tA = d.points[0].time || (this.candles[iStart] && this.candles[iStart].time);
        const tB = d.points[1].time || (this.candles[iEnd] && this.candles[iEnd].time);
        if (tA && tB && /^\d{4}-\d{2}-\d{2}$/.test(String(tA)) && /^\d{4}-\d{2}-\d{2}$/.test(String(tB))) {
          const days = Math.abs(Math.round((Date.parse(String(tB)) - Date.parse(String(tA))) / 86400000));
          daysText = " · " + days + (this.getLang() === "en" ? "d" : " يوم");
        }
        let volSum = 0;
        for (let vi = iStart; vi <= iEnd && vi < this.candles.length; vi += 1) {
          volSum += this.candles[vi].volume || 0;
        }
        const volText = volSum > 0 ? (" · Vol " + fmtVol(volSum)) : "";

        if (fillEnabled) {
          ctx.fillStyle = hexToRgba(fillColBase, fillAlpha);
          ctx.fillRect(x, y, w, h);
        }
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = Math.max(1, lw);
        this._applyLineDash(ctx, d.lineStyle);
        const x0 = Math.round(pts[0].x) + 0.5;
        const x1 = Math.round(pts[1].x) + 0.5;
        const midY = Math.round(y + h * 0.5) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x0, y + h);
        ctx.moveTo(x1, y);
        ctx.lineTo(x1, y + h);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(x0, midY);
        ctx.lineTo(x1, midY);
        ctx.stroke();
        if (w >= 14) {
          drawArrowHead(ctx, x1, midY, pts[1].x >= pts[0].x ? 0 : Math.PI, 7.5);
        }

        if (showLabel) {
          const barUnit = this.getLang() === "en" ? " bars" : " شمعة";
          const baseLbl = bars + barUnit + daysText + volText;
          const label = customNote ? (customNote + " · " + baseLbl) : baseLbl;
          ctx.font = "600 " + (fs - 0.5) + "px " + CANVAS_FONT_STACK;
          const estW = ctx.measureText(label).width + 16;
          const tagX = Math.max(6, Math.min(bounds.plotW - estW - 6, x + w * 0.5 - estW * 0.5));
          this._drawTag(ctx, tagX, Math.min(bounds.plotH - 15, y + h + 14), label, col, "#ffffff", fs - 0.5);
        }
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "date_price_range" && pts.length >= 2) {
        const x = Math.min(pts[0].x, pts[1].x);
        const y = Math.min(pts[0].y, pts[1].y);
        const w = Math.max(36, Math.abs(pts[1].x - pts[0].x));
        const h = Math.max(24, Math.abs(pts[1].y - pts[0].y));
        const diff = d.points[1].price - d.points[0].price;
        const pct = d.points[0].price > 0 ? (diff / d.points[0].price) * 100 : 0;
        const up = diff >= 0;
        const autoCol = up ? "#1fb89a" : "#f05454";
        const useCustom = d.color && d.color !== "#2962ff";
        const rCol = useCustom ? d.color : autoCol;
        const rStroke = hexToRgba(rCol, strokeAlpha);

        const l0 = this._resolveLogical(d.points[0]);
        const l1 = this._resolveLogical(d.points[1]);
        const iStart = Math.max(0, Math.min(this.candles.length - 1, Math.round(Math.min(l0, l1))));
        const iEnd = Math.max(iStart, Math.min(this.candles.length - 1, Math.round(Math.max(l0, l1))));
        const bars = Math.abs(Math.round(l1 - l0));
        let daysText = "";
        const tA = d.points[0].time || (this.candles[iStart] && this.candles[iStart].time);
        const tB = d.points[1].time || (this.candles[iEnd] && this.candles[iEnd].time);
        if (tA && tB && /^\d{4}-\d{2}-\d{2}$/.test(String(tA)) && /^\d{4}-\d{2}-\d{2}$/.test(String(tB))) {
          const days = Math.abs(Math.round((Date.parse(String(tB)) - Date.parse(String(tA))) / 86400000));
          daysText = " · " + days + (this.getLang() === "en" ? "d" : " يوم");
        }
        let volSum = 0;
        for (let vi = iStart; vi <= iEnd && vi < this.candles.length; vi += 1) {
          volSum += this.candles[vi].volume || 0;
        }

        if (fillEnabled) {
          ctx.fillStyle = hexToRgba(d.fillColor || rCol, typeof d.fillOpacity === "number" ? d.fillOpacity : 0.14);
          ctx.fillRect(x, y, w, h);
        }
        ctx.strokeStyle = rStroke;
        ctx.lineWidth = Math.max(1, lw);
        this._applyLineDash(ctx, d.lineStyle);
        ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w), Math.round(h));

        // Cross arrows inside the box
        const midX = Math.round(x + w * 0.5) + 0.5;
        const midY = Math.round(y + h * 0.5) + 0.5;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(midX, pts[0].y);
        ctx.lineTo(midX, pts[1].y);
        ctx.moveTo(pts[0].x, midY);
        ctx.lineTo(pts[1].x, midY);
        ctx.stroke();
        if (h >= 14) drawArrowHead(ctx, midX, pts[1].y, pts[1].y < pts[0].y ? -Math.PI / 2 : Math.PI / 2, 6.5);
        if (w >= 14) drawArrowHead(ctx, pts[1].x, midY, pts[1].x >= pts[0].x ? 0 : Math.PI, 6.5);

        if (showLabel) {
          const sign = diff >= 0 ? "+" : "";
          const barUnit = this.getLang() === "en" ? " bars" : " شمعة";
          const line1 = sign + fmtPrice(diff) + " (" + sign + pct.toFixed(2) + "%)  ·  " + bars + barUnit + daysText + (volSum > 0 ? ("  ·  Vol " + fmtVol(volSum)) : "");
          const label = customNote ? (customNote + " | " + line1) : line1;
          ctx.font = "600 " + (fs - 0.5) + "px " + CANVAS_FONT_STACK;
          const estW = ctx.measureText(label).width + 16;
          const tagX = Math.max(6, Math.min(bounds.plotW - estW - 6, midX - estW * 0.5));
          const tagY = up ? Math.max(15, y - 14) : Math.min(bounds.plotH - 15, y + h + 14);
          this._drawTag(ctx, tagX, tagY, label, rCol, "#ffffff", fs - 0.5);
        }
        if (isSelected) this._drawHandles(ctx, pts, rCol);
      } else if (d.type === "frvp" && pts.length >= 2) {
        const l0 = this._resolveLogical(d.points[0]);
        const l1 = this._resolveLogical(d.points[1]);
        const iStart = Math.max(0, Math.min(this.candles.length - 1, Math.round(Math.min(l0, l1))));
        const iEnd = Math.max(iStart, Math.min(this.candles.length - 1, Math.round(Math.max(l0, l1))));
        const xLeft = Math.min(pts[0].x, pts[1].x);
        const xRight = Math.max(pts[0].x, pts[1].x);
        const spanW = Math.max(24, xRight - xLeft);
        const pocCol = d.frvpPocColor || "#f59e0b";
        const vaCol = d.frvpVaColor || col;
        const frvpRows = Math.max(12, Math.min(60, Math.round(Number(d.frvpRows) || 28)));

        ctx.save();
        if (strokeOn) {
          ctx.strokeStyle = hexToRgba(vaCol, strokeAlpha * 0.6);
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(Math.round(xLeft) + 0.5, 0);
          ctx.lineTo(Math.round(xLeft) + 0.5, bounds.plotH);
          ctx.moveTo(Math.round(xRight) + 0.5, 0);
          ctx.lineTo(Math.round(xRight) + 0.5, bounds.plotH);
          ctx.stroke();
        }

        const vp = (this.candles.length && window.TechnicalIndicators && window.TechnicalIndicators.calcVolumeProfile)
          ? window.TechnicalIndicators.calcVolumeProfile(this.candles, iStart, iEnd, frvpRows)
          : null;

        if (vp && vp.bins && vp.bins.length && vp.maxVol > 0) {
          const maxBarW = Math.max(24, Math.min(spanW * 0.78, 220));
          const upVa = dark ? "rgba(8, 153, 129, 0.58)" : "rgba(8, 153, 129, 0.48)";
          const dnVa = dark ? "rgba(242, 54, 69, 0.58)" : "rgba(242, 54, 69, 0.48)";
          const upOut = dark ? "rgba(8, 153, 129, 0.22)" : "rgba(8, 153, 129, 0.20)";
          const dnOut = dark ? "rgba(242, 54, 69, 0.22)" : "rgba(242, 54, 69, 0.20)";

          const yVah = this.series.priceToCoordinate(vp.vahPrice);
          const yVal = this.series.priceToCoordinate(vp.valPrice);
          if (fillEnabled && yVah !== null && yVal !== null) {
            ctx.fillStyle = hexToRgba(vaCol, Math.min(0.28, fillAlpha * 0.8));
            ctx.fillRect(xLeft, Math.min(yVah, yVal), spanW, Math.abs(yVal - yVah));
          }

          for (let bi = 0; bi < vp.bins.length; bi += 1) {
            const b = vp.bins[bi];
            const yt = this.series.priceToCoordinate(b.high);
            const yb = this.series.priceToCoordinate(b.low);
            if (yt === null || yb === null) continue;
            const top = Math.min(yt, yb);
            const bh = Math.max(1.5, Math.abs(yb - yt) - 1);
            const totW = (b.total / vp.maxVol) * maxBarW;
            const uW = (b.upVol / vp.maxVol) * maxBarW;
            const dW = Math.max(0, totW - uW);
            const inVa = bi >= vp.vaLowIdx && bi <= vp.vaHighIdx;
            if (uW > 0.5) {
              ctx.fillStyle = inVa ? upVa : upOut;
              ctx.fillRect(xLeft, top, uW, bh);
            }
            if (dW > 0.5) {
              ctx.fillStyle = inVa ? dnVa : dnOut;
              ctx.fillRect(xLeft + uW, top, dW, bh);
            }
          }

          const extX = d.extendRight ? bounds.plotW : xRight;
          if (yVah !== null && yVal !== null) {
            ctx.strokeStyle = hexToRgba(vaCol, 0.82);
            ctx.lineWidth = 1.1;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(xLeft, Math.round(yVah) + 0.5);
            ctx.lineTo(extX, Math.round(yVah) + 0.5);
            ctx.moveTo(xLeft, Math.round(yVal) + 0.5);
            ctx.lineTo(extX, Math.round(yVal) + 0.5);
            ctx.stroke();
          }

          const yPoc = this.series.priceToCoordinate(vp.pocPrice);
          if (yPoc !== null && Number.isFinite(yPoc)) {
            const py = Math.round(yPoc) + 0.5;
            ctx.strokeStyle = pocCol;
            ctx.lineWidth = Math.max(1.5, lw);
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(xLeft, py);
            ctx.lineTo(extX, py);
            ctx.stroke();
            if (showLabel) {
              const pocLbl = "POC " + fmtPrice(vp.pocPrice) + " · VA " + fmtPrice(vp.valPrice) + "–" + fmtPrice(vp.vahPrice) + " · Vol " + fmtVol(vp.totalVol);
              const tagX = Math.max(6, Math.min(bounds.plotW - 260, xLeft + 6));
              this._drawTag(ctx, tagX, Math.max(15, yPoc - 13), pocLbl, pocCol, "#ffffff", fs - 1, tagOpts);
            }
          }
        }
        ctx.restore();
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "avwap" && pts.length >= 1) {
        if (this.candles.length && window.TechnicalIndicators && window.TechnicalIndicators.calcAnchoredVWAP) {
          const startIdx = Math.max(0, Math.min(this.candles.length - 1, Math.round(this._resolveLogical(d.points[0]))));
          const av = window.TechnicalIndicators.calcAnchoredVWAP(this.candles, startIdx);
          if (av.length >= 1) {
            ctx.save();
            const bandCol = d.avwapBandColor || col;
            if ((d.showMidline || d.avwapBand2) && av.length >= 2) {
              const drawBand = (mult, alphaMul, dashArr) => {
                ctx.strokeStyle = hexToRgba(bandCol, strokeAlpha * alphaMul);
                ctx.lineWidth = 1;
                ctx.setLineDash(dashArr);
                for (let side = -1; side <= 1; side += 2) {
                  ctx.beginPath();
                  let started = false;
                  for (let k = 0; k < av.length; k += 1) {
                    const sd = Math.abs((av[k].upper || av[k].value) - av[k].value);
                    const bv = av[k].value + side * sd * mult;
                    const ax = this._logicalToX(av[k].idx);
                    const ay = this.series.priceToCoordinate(bv);
                    if (ax === null || ay === null) continue;
                    if (!started) { ctx.moveTo(ax, ay); started = true; }
                    else ctx.lineTo(ax, ay);
                  }
                  ctx.stroke();
                }
              };
              if (d.showMidline) drawBand(1, 0.5, [4, 4]);
              if (d.avwapBand2) drawBand(2, 0.35, [2, 4]);
            }

            if (strokeOn) {
              ctx.strokeStyle = strokeCol;
              ctx.lineWidth = Math.max(1, lw);
              this._applyLineDash(ctx, d.lineStyle);
              ctx.beginPath();
              let started = false;
              let lastX = pts[0].x;
              let lastY = pts[0].y;
              let lastVal = av[av.length - 1].value;
              for (let k = 0; k < av.length; k += 1) {
                const ax = this._logicalToX(av[k].idx);
                const ay = this.series.priceToCoordinate(av[k].value);
                if (ax === null || ay === null) continue;
                if (!started) { ctx.moveTo(ax, ay); started = true; }
                else ctx.lineTo(ax, ay);
                lastX = ax;
                lastY = ay;
              }
              ctx.stroke();

              ctx.setLineDash([]);
              ctx.fillStyle = col;
              ctx.beginPath();
              ctx.arc(pts[0].x, pts[0].y, 4.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = "#ffffff";
              ctx.lineWidth = 1.4;
              ctx.stroke();

              if (showLabel) {
                const avLbl = (customNote ? (customNote + " · ") : "AVWAP ") + (showPrice ? fmtPrice(lastVal) : "");
                const tagX = Math.max(6, Math.min(bounds.plotW - 140, Math.min(lastX + 6, bounds.plotW - 120)));
                this._drawTag(ctx, tagX, Math.max(15, Math.min(bounds.plotH - 15, lastY)), avLbl.trim(), col, "#ffffff", fs - 1, tagOpts);
              }
            }
            ctx.restore();
          }
        }
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "callout" && pts.length >= 2) {
        ctx.setLineDash([]);
        if (strokeOn) {
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          ctx.lineTo(pts[1].x, pts[1].y);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(pts[0].x, pts[0].y, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();

        const label = String(d.text || "...");
        ctx.font = fontSlant + fontWeight + " " + fs + "px " + CANVAS_FONT_STACK;
        const padX = 8;
        const tw = Math.max(40, ctx.measureText(label).width + padX * 2);
        const bh = fs + 12;
        drawRoundRect(ctx, Math.round(pts[1].x), Math.round(pts[1].y - bh / 2), Math.round(tw), Math.round(bh), Math.max(4, cornerRad));
        if (fillEnabled) {
          ctx.fillStyle = d.labelBgColor || (dark ? "rgba(18, 21, 28, 0.94)" : "rgba(255, 255, 255, 0.96)");
          ctx.fill();
        }
        if (strokeOn) {
          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = Math.max(1, lw * 0.8);
          ctx.stroke();
        }
        ctx.fillStyle = d.textColor || (dark ? "#f2f4f8" : "#131722");
        ctx.textBaseline = "middle";
        ctx.fillText(label, Math.round(pts[1].x) + padX, Math.round(pts[1].y) + 0.5);
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "channel" && pts.length >= 2) {
        const dxSeg = pts[1].x - pts[0].x;
        const dySeg = pts[1].y - pts[0].y;
        const distSeg = Math.hypot(dxSeg, dySeg);
        let ax = pts[0].x;
        let ay = pts[0].y;
        let bx = pts[1].x;
        let by = pts[1].y;
        if (distSeg > 0.5 && (d.extendLeft || d.extendRight)) {
          const sc = Math.max(bounds.plotW, bounds.plotH) * 2.5 / distSeg;
          if (d.extendLeft) { ax = pts[0].x - dxSeg * sc; ay = pts[0].y - dySeg * sc; }
          if (d.extendRight) { bx = pts[0].x + dxSeg * sc; by = pts[0].y + dySeg * sc; }
        }
        if (strokeOn) {
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
        }
        if (pts.length >= 3) {
          const dx = pts[1].x - pts[0].x || 1;
          const baseYAt2 = pts[0].y + (pts[1].y - pts[0].y) * ((pts[2].x - pts[0].x) / dx);
          const dy = pts[2].y - baseYAt2;

          if (fillEnabled) {
            ctx.fillStyle = this._makeFillStyle(ctx, Math.min(ax, bx), Math.min(ay, ay + dy), Math.abs(dy), fillColBase, fillAlpha, useGrad);
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.lineTo(bx, by + dy);
            ctx.lineTo(ax, ay + dy);
            ctx.closePath();
            ctx.fill();
          }

          if (strokeOn) {
            ctx.beginPath();
            ctx.moveTo(ax, ay + dy);
            ctx.lineTo(bx, by + dy);
            ctx.stroke();
          }

          if (d.showMidline !== false) {
            ctx.save();
            ctx.strokeStyle = hexToRgba(midCol, strokeAlpha * 0.8);
            this._applyLineDash(ctx, midStyle);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(ax, ay + dy * 0.5);
            ctx.lineTo(bx, by + dy * 0.5);
            ctx.stroke();
            ctx.restore();
          }
        }
        if (showLabel && customNote) {
          this._drawTag(ctx, Math.max(4, pts[0].x + 6), Math.max(14, pts[0].y - 12), customNote, strokeCol, "#ffffff", fs - 1, tagOpts);
        }
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "rect" && pts.length >= 2) {
        const x = d.extendLeft ? 0 : Math.min(pts[0].x, pts[1].x);
        const rightX = d.extendRight ? bounds.plotW : Math.max(pts[0].x, pts[1].x);
        const y = Math.min(pts[0].y, pts[1].y);
        const w = Math.max(2, rightX - x);
        const h = Math.abs(pts[1].y - pts[0].y);
        if (cornerRad > 0) {
          drawRoundRect(ctx, x, y, w, h, cornerRad);
          if (fillEnabled) {
            ctx.fillStyle = this._makeFillStyle(ctx, x, y, h, fillColBase, fillAlpha, useGrad);
            ctx.fill();
          }
          if (strokeOn) ctx.stroke();
        } else {
          if (fillEnabled) {
            ctx.fillStyle = this._makeFillStyle(ctx, x, y, h, fillColBase, fillAlpha, useGrad);
            ctx.fillRect(x, y, w, h);
          }
          if (strokeOn) ctx.strokeRect(x, y, w, h);
        }
        if (d.showMidline) {
          ctx.save();
          ctx.strokeStyle = hexToRgba(midCol, strokeAlpha * 0.8);
          this._applyLineDash(ctx, midStyle);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, y + h * 0.5);
          ctx.lineTo(x + w, y + h * 0.5);
          ctx.stroke();
          ctx.restore();
        }
        if (showLabel && customNote) {
          const ly = d.labelVAlign === "bottom" ? (y + h - 12) : d.labelVAlign === "middle" ? (y + h * 0.5) : (h >= 22 ? (y + 12) : Math.max(14, y - 12));
          const lx = d.labelPos === "center" ? Math.max(4, x + w * 0.5 - 30) : d.labelPos === "right" ? Math.max(4, Math.min(bounds.plotW - 140, x + w - 80)) : Math.max(4, Math.min(bounds.plotW - 140, x + 6));
          this._drawTag(ctx, lx, ly, customNote, strokeCol, "#ffffff", fs - 1, tagOpts);
        }
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if ((d.type === "demand_zone" || d.type === "supply_zone") && pts.length >= 2) {
        const isDemand = d.type === "demand_zone";
        const zoneCol = d.color || (isDemand ? "#089981" : "#f23645");
        const zoneFillCol = d.fillColor || (isDemand ? "#089981" : "#f23645");
        const zoneFillAlpha = typeof d.fillOpacity === "number" ? d.fillOpacity : 0.18;
        const extRight = d.extendRight !== false;
        const x1 = d.extendLeft ? 0 : Math.min(pts[0].x, pts[1].x);
        const x2 = extRight ? bounds.plotW : Math.max(pts[0].x, pts[1].x);
        const yTop = Math.min(pts[0].y, pts[1].y);
        const yBot = Math.max(pts[0].y, pts[1].y);
        const w = Math.max(4, x2 - x1);
        const h = Math.max(1, yBot - yTop);
        const pTop = Math.max(d.points[0].price, d.points[1].price);
        const pBot = Math.min(d.points[0].price, d.points[1].price);

        if (fillEnabled && zoneFillAlpha > 0) {
          ctx.fillStyle = this._makeFillStyle(ctx, x1, yTop, h, zoneFillCol, zoneFillAlpha, useGrad);
          if (cornerRad > 0) {
            drawRoundRect(ctx, x1, yTop, w, h, cornerRad);
            ctx.fill();
          } else {
            ctx.fillRect(x1, yTop, w, h);
          }
        }

        if (strokeOn) {
          const yTopPx = Math.round(yTop) + 0.5;
          const yBotPx = Math.round(yBot) + 0.5;
          ctx.strokeStyle = hexToRgba(zoneCol, strokeAlpha);
          ctx.lineWidth = lw;
          this._applyLineDash(ctx, d.lineStyle);
          if (cornerRad > 0) {
            drawRoundRect(ctx, x1, yTop, w, h, cornerRad);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.moveTo(x1, yTopPx);
            ctx.lineTo(x2, yTopPx);
            ctx.moveTo(x1, yBotPx);
            ctx.lineTo(x2, yBotPx);
            ctx.stroke();
          }
        }

        if (d.showMidline) {
          const yMidPx = Math.round(yTop + h * 0.5) + 0.5;
          ctx.save();
          ctx.strokeStyle = hexToRgba(d.midlineColor || zoneCol, strokeAlpha * 0.78);
          this._applyLineDash(ctx, midStyle);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x1, yMidPx);
          ctx.lineTo(x2, yMidPx);
          ctx.stroke();
          ctx.restore();
        }

        if (showLabel) {
          const align = (d.labelPos === "left" || d.labelPos === "center" || d.labelPos === "right") ? d.labelPos : "right";
          const labelFontSize = Math.max(10, fs);
          const priceFont = fontSlant + fontWeight + " " + labelFontSize + "px " + CANVAS_FONT_STACK;
          const isDefaultDemandCol = isDemand && (zoneCol.toLowerCase() === "#0f6b1e" || zoneCol.toLowerCase() === "#089981");
          const isDefaultSupplyCol = !isDemand && (zoneCol.toLowerCase() === "#b91c1c" || zoneCol.toLowerCase() === "#f23645");
          const autoTextCol = dark
            ? (isDefaultDemandCol ? "#4ade80" : isDefaultSupplyCol ? "#f87171" : zoneCol)
            : zoneCol;
          const priceTextCol = d.textColor || autoTextCol;
          const fmtZonePrice = function (p) {
            if (!Number.isFinite(p)) return "—";
            const dec = Math.abs(p) >= 10 ? 2 : 3;
            return "(" + p.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + ")";
          };
          const drawZonePriceText = function (txt, lineY, placeAbove) {
            ctx.save();
            ctx.font = priceFont;
            ctx.direction = "ltr";
            ctx.fillStyle = priceTextCol;
            ctx.textAlign = align;
            let tx;
            if (align === "left") tx = Math.max(8, Math.min(bounds.plotW - 8, x1 + 8));
            else if (align === "center") tx = Math.max(8, Math.min(bounds.plotW - 8, x1 + w * 0.5));
            else tx = Math.max(8, Math.min(bounds.plotW - 10, x2 - 10));
            const offset = 6;
            let ty;
            if (placeAbove) {
              ctx.textBaseline = "bottom";
              ty = lineY - offset;
              if (ty < labelFontSize + 2) {
                ctx.textBaseline = "top";
                ty = lineY + offset;
              }
            } else {
              ctx.textBaseline = "top";
              ty = lineY + offset;
              if (ty > bounds.plotH - labelFontSize - 2) {
                ctx.textBaseline = "bottom";
                ty = lineY - offset;
              }
            }
            ctx.fillText(txt, tx, ty);
            ctx.restore();
          };

          if (showPrice) {
            drawZonePriceText(fmtZonePrice(pTop), yTop, true);
            drawZonePriceText(fmtZonePrice(pBot), yBot, h >= labelFontSize + 10);
          }

          if (customNote && h >= 16) {
            ctx.save();
            ctx.font = fontSlant + fontWeight + " " + Math.max(10, fs - 1) + "px " + CANVAS_FONT_STACK;
            const noteY = d.labelVAlign === "top" ? (yTop + 12) : d.labelVAlign === "bottom" ? (yBot - 12) : (yTop + h * 0.5);
            let tx;
            if (align === "left") {
              ctx.textAlign = "left";
              tx = Math.max(8, x1 + 10);
            } else if (align === "center") {
              ctx.textAlign = "center";
              tx = x1 + w * 0.5;
            } else {
              ctx.textAlign = "right";
              tx = Math.min(bounds.plotW - 10, x2 - 10);
            }
            ctx.textBaseline = "middle";
            ctx.fillStyle = priceTextCol;
            ctx.fillText(customNote, tx, noteY);
            ctx.restore();
          }
        }
        if (isSelected) this._drawHandles(ctx, pts, zoneCol);
      } else if (d.type === "ellipse" && pts.length >= 2) {
        const cx = (pts[0].x + pts[1].x) / 2;
        const cy = (pts[0].y + pts[1].y) / 2;
        const rx = Math.max(2, Math.abs(pts[1].x - pts[0].x) / 2);
        const ry = Math.max(2, Math.abs(pts[1].y - pts[0].y) / 2);
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        if (fillEnabled) {
          ctx.fillStyle = this._makeFillStyle(ctx, cx - rx, cy - ry, ry * 2, fillColBase, fillAlpha, useGrad);
          ctx.fill();
        }
        if (strokeOn) ctx.stroke();
        if (showLabel && customNote) {
          this._drawTag(ctx, Math.max(4, cx - 24), cy, customNote, strokeCol, "#ffffff", fs - 1, tagOpts);
        }
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "fib" && pts.length >= 2) {
        const x1 = d.extendLeft ? 0 : Math.min(pts[0].x, pts[1].x);
        const x2 = d.extendRight ? bounds.plotW : Math.max(pts[0].x, pts[1].x);
        const lineEndX = Math.max(x2, x1 + 90);
        const fibAlign = (d.labelPos === "left" || d.labelPos === "center" || d.labelPos === "right") ? d.labelPos : "left";
        const p0 = d.reverseFib ? d.points[1].price : d.points[0].price;
        const p1 = d.reverseFib ? d.points[0].price : d.points[1].price;
        const lvls = Array.isArray(d.fibLevels) && d.fibLevels.length ? d.fibLevels : FIB_RETRACE_LEVELS;
        const showPct = d.fibShowPercent !== false;
        const showFibPr = d.fibShowPrices !== false && showPrice;
        const singleCol = Boolean(d.fibSingleColor);
        const customCols = d.fibLevelColors && typeof d.fibLevelColors === "object" ? d.fibLevelColors : {};

        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.strokeStyle = dark ? "#5b6375" : "#9aa3b2";
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.stroke();
        ctx.restore();

        const levelColors = ["#787b86", "#f23645", "#ff9800", "#4caf50", "#089981", "#2962ff", "#787b86", "#ab47bc", "#ec407a"];
        ctx.font = fontSlant + fontWeight + " " + (fs - 1) + "px " + CANVAS_FONT_STACK;
        ctx.textBaseline = "bottom";

        for (let k = 0; k < lvls.length; k += 1) {
          const lvl = lvls[k];
          const priceVal = p1 + (p0 - p1) * lvl;
          const y = this.series.priceToCoordinate(priceVal);
          if (y === null) continue;
          const lvlKey = String(lvl);
          const lc = singleCol ? col : (customCols[lvlKey] || levelColors[k % levelColors.length]);

          if (fillEnabled && k > 0 && lvl <= 1.001) {
            const prevPrice = p1 + (p0 - p1) * lvls[k - 1];
            const prevY = this.series.priceToCoordinate(prevPrice);
            if (prevY !== null) {
              ctx.fillStyle = hexToRgba(lc, Math.min(0.4, fillAlpha * 0.5));
              ctx.fillRect(x1, Math.min(y, prevY), Math.max(40, lineEndX - x1), Math.abs(y - prevY));
            }
          }

          if (strokeOn) {
            ctx.strokeStyle = hexToRgba(lc, strokeAlpha);
            ctx.lineWidth = Math.max(1, lw);
            this._applyLineDash(ctx, d.lineStyle);
            ctx.beginPath();
            ctx.moveTo(x1, y);
            ctx.lineTo(lineEndX, y);
            ctx.stroke();
          }

          if (showLabel && (showPct || showFibPr)) {
            ctx.save();
            ctx.fillStyle = d.textColor || hexToRgba(lc, strokeAlpha);
            ctx.textAlign = fibAlign;
            const lblX = fibAlign === "right"
              ? Math.min(bounds.plotW - 6, lineEndX - 6)
              : fibAlign === "center"
                ? (x1 + lineEndX) * 0.5
                : (x1 + 4);
            const txt = showPct && showFibPr
              ? (lvl.toFixed(3) + " (" + fmtPrice(priceVal) + ")")
              : showPct
                ? lvl.toFixed(3)
                : fmtPrice(priceVal);
            ctx.fillText(txt, lblX, y - 2);
            ctx.restore();
          }
        }
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "fib_ext" && pts.length >= 2) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        if (pts.length >= 3) ctx.lineTo(pts[2].x, pts[2].y);
        ctx.stroke();
        ctx.restore();

        if (pts.length >= 3) {
          const p0 = d.points[0].price;
          const p1 = d.points[1].price;
          const p2 = d.points[2].price;
          const diff = p1 - p0;
          const xStart = d.extendLeft ? 0 : pts[2].x;
          const xEnd = d.extendRight ? bounds.plotW : Math.min(bounds.plotW - 10, Math.max(pts[2].x + 160, bounds.plotW * 0.92));
          const fibAlign = (d.labelPos === "left" || d.labelPos === "center" || d.labelPos === "right") ? d.labelPos : "left";
          const lvls = Array.isArray(d.fibLevels) && d.fibLevels.length ? d.fibLevels : FIB_EXT_LEVELS;
          const showPct = d.fibShowPercent !== false;
          const showFibPr = d.fibShowPrices !== false && showPrice;
          const singleCol = Boolean(d.fibSingleColor);
          const customCols = d.fibLevelColors && typeof d.fibLevelColors === "object" ? d.fibLevelColors : {};
          const levelColors = ["#787b86", "#089981", "#2962ff", "#ff9800", "#f23645", "#ab47bc"];
          ctx.font = fontSlant + fontWeight + " " + (fs - 1) + "px " + CANVAS_FONT_STACK;
          ctx.textBaseline = "bottom";

          for (let k = 0; k < lvls.length; k += 1) {
            const lvl = lvls[k];
            const val = p2 + diff * lvl;
            const y = this.series.priceToCoordinate(val);
            if (y === null) continue;
            const lc = singleCol ? col : (customCols[String(lvl)] || levelColors[k % levelColors.length]);
            if (strokeOn) {
              ctx.strokeStyle = hexToRgba(lc, strokeAlpha);
              ctx.lineWidth = Math.max(1, lw);
              this._applyLineDash(ctx, d.lineStyle);
              ctx.beginPath();
              ctx.moveTo(xStart, y);
              ctx.lineTo(xEnd, y);
              ctx.stroke();
            }
            if (showLabel && (showPct || showFibPr)) {
              ctx.save();
              ctx.fillStyle = d.textColor || hexToRgba(lc, strokeAlpha);
              ctx.textAlign = fibAlign;
              const lblX = fibAlign === "right"
                ? Math.min(bounds.plotW - 6, xEnd - 6)
                : fibAlign === "center"
                  ? (xStart + xEnd) * 0.5
                  : (xStart + 4);
              const txt = showPct && showFibPr
                ? (lvl.toFixed(3) + " (" + fmtPrice(val) + ")")
                : showPct
                  ? lvl.toFixed(3)
                  : fmtPrice(val);
              ctx.fillText(txt, lblX, y - 2);
              ctx.restore();
            }
          }
        }
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if ((d.type === "long_pos" || d.type === "short_pos") && isDraft && pts.length >= 1 && pts.length < 3) {
        const entry = d.points[0].price;
        const x1 = pts[0].x;
        const yEntry = pts[0].y;
        const hasHover = pts.length >= 2 && d.points.length >= 2;
        const curPrice = hasHover ? Number(d.points[1].price) : entry;
        const rawDx = hasHover ? (pts[1].x - x1) : 140;
        const x2 = hasHover && Math.abs(rawDx) >= 24 ? pts[1].x : (x1 + (rawDx < 0 ? -140 : 140));
        const rawW = x2 - x1;
        const width = Math.max(40, Math.abs(rawW));
        const left = rawW >= 0 ? x1 : (x1 - width);
        const posFillAlpha = typeof d.fillOpacity === "number" ? d.fillOpacity : 0.22;
        const profCol = d.profitColor || "#089981";
        const stpCol = d.stopColor || "#f23645";
        const entCol = dark ? "#d1d4dc" : "#000000";
        const isAr = this.getLang() !== "en";
        const isShort = d.type === "short_pos";
        const dir = isShort ? -1 : 1;

        if (hasHover && Number.isFinite(curPrice) && Math.abs(curPrice - entry) > 1e-6 && this.series) {
          const rrCfg = (typeof this.riskConfig.rrRatio === "number" && Number.isFinite(this.riskConfig.rrRatio) && this.riskConfig.rrRatio >= 0.1)
            ? this.riskConfig.rrRatio
            : ((typeof d.rrRatio === "number" && d.rrRatio >= 0.1) ? d.rrRatio : 2.0);
          const isStopSide = dir === 1 ? (curPrice < entry) : (curPrice > entry);
          let stop;
          let target;
          if (isStopSide) {
            stop = Math.max(0.001, curPrice);
            target = Math.max(0.001, entry + dir * Math.abs(entry - stop) * rrCfg);
          } else {
            target = Math.max(0.001, curPrice);
            stop = Math.max(0.001, entry - dir * (Math.abs(target - entry) / rrCfg));
          }
          const yTarget = this.series.priceToCoordinate(target);
          const yStop = this.series.priceToCoordinate(stop);
          if (yTarget !== null && yStop !== null && Number.isFinite(yTarget) && Number.isFinite(yStop)) {
            const pTopY = Math.min(yEntry, yTarget);
            const pH = Math.abs(yTarget - yEntry);
            if (fillEnabled) {
              ctx.fillStyle = this._makeFillStyle(ctx, left, pTopY, pH, profCol, posFillAlpha, useGrad);
              ctx.fillRect(left, pTopY, width, pH);
            }
            ctx.strokeStyle = hexToRgba(profCol, 0.9);
            ctx.lineWidth = Math.max(1, lw * 0.85);
            ctx.setLineDash([4, 3]);
            ctx.strokeRect(left, pTopY, width, pH);

            const sTopY = Math.min(yEntry, yStop);
            const sH = Math.abs(yStop - yEntry);
            if (fillEnabled) {
              ctx.fillStyle = this._makeFillStyle(ctx, left, sTopY, sH, stpCol, posFillAlpha, useGrad);
              ctx.fillRect(left, sTopY, width, sH);
            }
            ctx.strokeStyle = hexToRgba(stpCol, 0.9);
            ctx.strokeRect(left, sTopY, width, sH);
            ctx.setLineDash([]);

            ctx.strokeStyle = entCol;
            ctx.lineWidth = Math.max(1.5, lw);
            ctx.beginPath();
            ctx.moveTo(left, yEntry);
            ctx.lineTo(left + width, yEntry);
            ctx.stroke();

            const reward = Math.abs(target - entry);
            const risk = Math.abs(entry - stop);
            const rrVal = risk > 1e-6 ? (reward / risk) : null;
            const rrTxt = rrVal !== null ? (Math.abs(rrVal - Math.round(rrVal)) < 0.01 ? String(Math.round(rrVal)) : rrVal.toFixed(2)) : "—";
            const rewPct = entry > 0 ? ((reward / entry) * 100).toFixed(2) : "0.00";
            const riskPctMove = entry > 0 ? ((risk / entry) * 100).toFixed(2) : "0.00";

            const riskMode = this.riskConfig.riskMode || d.riskMode || "amount";
            const cap = this.riskConfig.capital;
            const rPct = this.riskConfig.riskPct;
            const rAmtCfg = this.riskConfig.riskAmount || (cap * (rPct / 100));
            const riskAmt = riskMode === "amount" ? rAmtCfg : (cap * (rPct / 100));
            const rawQty = risk > 1e-6 ? (riskAmt / risk) : 0;
            const qty = (entry >= 1000 && rawQty < 1) ? Number(rawQty.toFixed(4)) : Math.floor(rawQty);
            const posVal = qty * entry;
            const estProfit = qty * reward;
            const estLoss = qty * risk;

            const tpLbl = isAr
              ? ("هدف " + fmtPrice(target) + " (+" + rewPct + "%) · ربح " + fmtMoney(estProfit))
              : ("TP " + fmtPrice(target) + " (+" + rewPct + "%) | +" + fmtMoney(estProfit));
            const slLbl = isAr
              ? (riskMode === "amount"
                ? ("وقف " + fmtPrice(stop) + " (-" + riskPctMove + "%) · مخاطرة " + fmtMoney(estLoss))
                : ("وقف " + fmtPrice(stop) + " (-" + riskPctMove + "%) · مخاطرة " + rPct + "% (" + fmtMoney(estLoss) + ")"))
              : (riskMode === "amount"
                ? ("SL " + fmtPrice(stop) + " (-" + riskPctMove + "%) | Risk -" + fmtMoney(estLoss))
                : ("SL " + fmtPrice(stop) + " (-" + riskPctMove + "%) | Risk " + rPct + "% (-" + fmtMoney(estLoss) + ")"));
            const enLbl = isAr
              ? ("دخول " + fmtPrice(entry) + " · " + (isShort ? "بع " : "اشترِ ") + fmtQty(qty) + " سهم (" + fmtMoney(posVal) + ") · 1:" + rrTxt)
              : ("1:" + rrTxt + " | Entry " + fmtPrice(entry) + " | " + (isShort ? "Sell " : "Buy ") + fmtQty(qty) + " sh (" + fmtMoney(posVal) + ")");

            const tagX = Math.max(4, Math.min(bounds.plotW - 260, left + 4));
            this._drawTag(ctx, tagX, yTarget + (yTarget < yEntry ? -10 : 10), tpLbl, profCol, "#ffffff", fs - 1, tagOpts);
            this._drawTag(ctx, tagX, yStop + (yStop > yEntry ? 10 : -10), slLbl, stpCol, "#ffffff", fs - 1, tagOpts);
            this._drawTag(ctx, tagX, yEntry, enLbl, dark ? "#2a3140" : "#000000", "#ffffff", fs - 1, tagOpts);
            this._drawHandles(ctx, [pts[0], { x: x1, y: yTarget }, { x: x1, y: yStop }, { x: x2, y: yEntry }], entCol);
          }
        } else {
          ctx.strokeStyle = entCol;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(left, yEntry);
          ctx.lineTo(left + width, yEntry);
          ctx.stroke();

          const entryTagX = Math.max(4, Math.min(bounds.plotW - 240, left + 4));
          const entryHint = isAr
            ? ("دخول " + fmtPrice(entry) + " — اسحب لتحديد الوقف أو الهدف")
            : ("Entry " + fmtPrice(entry) + " — Move to set Stop / Target");
          this._drawTag(ctx, entryTagX, yEntry, entryHint, dark ? "#2a3140" : "#000000", "#ffffff", fs - 1, tagOpts);
          this._drawHandles(ctx, [pts[0]], entCol);
        }
      } else if ((d.type === "long_pos" || d.type === "short_pos") && pts.length >= 3) {
        const entry = d.points[0].price;
        const target = d.points[1].price;
        const stop = d.points[2].price;
        const x1 = pts[0].x;
        const x2 = d.extendRight ? bounds.plotW : (pts.length >= 4 ? pts[3].x : x1 + 120);
        const rawW = x2 - x1;
        const width = Math.max(40, Math.abs(rawW));
        const left = rawW >= 0 ? x1 : (x1 - width);
        const yEntry = pts[0].y;
        const yTarget = pts[1].y;
        const yStop = pts[2].y;
        const posFillAlpha = typeof d.fillOpacity === "number" ? d.fillOpacity : 0.22;
        const profCol = d.profitColor || "#089981";
        const stpCol = d.stopColor || "#f23645";
        const entCol = d.entryColor || (dark ? "#d1d4dc" : "#000000");

        const pTopY = Math.min(yEntry, yTarget);
        const pH = Math.abs(yTarget - yEntry);
        if (fillEnabled) {
          ctx.fillStyle = this._makeFillStyle(ctx, left, pTopY, pH, profCol, posFillAlpha, useGrad);
          ctx.fillRect(left, pTopY, width, pH);
        }
        if (strokeOn) {
          ctx.strokeStyle = hexToRgba(profCol, strokeAlpha);
          ctx.lineWidth = Math.max(1, lw * 0.8);
          ctx.setLineDash([]);
          ctx.strokeRect(left, pTopY, width, pH);
        }

        const sTopY = Math.min(yEntry, yStop);
        const sH = Math.abs(yStop - yEntry);
        if (fillEnabled) {
          ctx.fillStyle = this._makeFillStyle(ctx, left, sTopY, sH, stpCol, posFillAlpha, useGrad);
          ctx.fillRect(left, sTopY, width, sH);
        }
        if (strokeOn) {
          ctx.strokeStyle = hexToRgba(stpCol, strokeAlpha);
          ctx.strokeRect(left, sTopY, width, sH);
        }

        ctx.strokeStyle = entCol;
        ctx.lineWidth = Math.max(1.4, lw);
        ctx.beginPath();
        ctx.moveTo(left, yEntry);
        ctx.lineTo(left + width, yEntry);
        ctx.stroke();

        if (showLabel) {
          const reward = Math.abs(target - entry);
          const risk = Math.abs(entry - stop);
          const rrVal = risk > 1e-6 ? (reward / risk) : null;
          const rr = rrVal !== null ? (Math.abs(rrVal - Math.round(rrVal)) < 0.01 ? String(Math.round(rrVal)) : rrVal.toFixed(2)) : "—";
          const rewPct = entry > 0 ? ((reward / entry) * 100).toFixed(2) : "0.00";
          const riskPctMove = entry > 0 ? ((risk / entry) * 100).toFixed(2) : "0.00";

          const riskMode = (d.riskMode === "amount" || d.riskMode === "pct") ? d.riskMode : (this.riskConfig.riskMode || "amount");
          const cap = (typeof d.capital === "number" && Number.isFinite(d.capital) && d.capital > 0) ? d.capital : this.riskConfig.capital;
          const rPct = (typeof d.riskPct === "number" && Number.isFinite(d.riskPct) && d.riskPct > 0) ? d.riskPct : this.riskConfig.riskPct;
          const rAmtCfg = (typeof d.riskAmount === "number" && Number.isFinite(d.riskAmount) && d.riskAmount > 0)
            ? d.riskAmount
            : (this.riskConfig.riskAmount || (cap * (rPct / 100)));
          const riskAmt = riskMode === "amount" ? rAmtCfg : (cap * (rPct / 100));
          const rawQty = risk > 1e-6 ? (riskAmt / risk) : 0;
          const qty = (entry >= 1000 && rawQty < 1) ? Number(rawQty.toFixed(4)) : Math.floor(rawQty);
          const posVal = qty * entry;
          const estProfit = qty * reward;
          const estLoss = qty * risk;

          const isAr = this.getLang() !== "en";
          const isShort = d.type === "short_pos";
          const tpLbl = isAr
            ? ("هدف " + fmtPrice(target) + " (+" + rewPct + "%) · ربح " + fmtMoney(estProfit))
            : ("TP " + fmtPrice(target) + " (+" + rewPct + "%) | +" + fmtMoney(estProfit));
          const slLbl = isAr
            ? (riskMode === "amount"
              ? ("وقف " + fmtPrice(stop) + " (-" + riskPctMove + "%) · مخاطرة " + fmtMoney(estLoss))
              : ("وقف " + fmtPrice(stop) + " (-" + riskPctMove + "%) · مخاطرة " + rPct + "% (" + fmtMoney(estLoss) + ")"))
            : (riskMode === "amount"
              ? ("SL " + fmtPrice(stop) + " (-" + riskPctMove + "%) | Risk -" + fmtMoney(estLoss))
              : ("SL " + fmtPrice(stop) + " (-" + riskPctMove + "%) | Risk " + rPct + "% (-" + fmtMoney(estLoss) + ")"));
          const enLbl = isAr
            ? ("دخول " + fmtPrice(entry) + " · " + (isShort ? "بع " : "اشترِ ") + fmtQty(qty) + " سهم (" + fmtMoney(posVal) + ") · 1:" + rr)
            : ("1:" + rr + " | Entry " + fmtPrice(entry) + " | " + (isShort ? "Sell " : "Buy ") + fmtQty(qty) + " sh (" + fmtMoney(posVal) + ")");

          const tagX = Math.max(4, Math.min(bounds.plotW - 260, left + 4));
          this._drawTag(ctx, tagX, yTarget + (yTarget < yEntry ? -10 : 10), tpLbl, profCol, "#ffffff", fs - 1, tagOpts);
          this._drawTag(ctx, tagX, yStop + (yStop > yEntry ? 10 : -10), slLbl, stpCol, "#ffffff", fs - 1, tagOpts);
          this._drawTag(ctx, tagX, yEntry, enLbl, dark ? "#2a3140" : "#000000", "#ffffff", fs - 1, tagOpts);
        }

        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "measure" && pts.length >= 2) {
        const x = Math.min(pts[0].x, pts[1].x);
        const y = Math.min(pts[0].y, pts[1].y);
        const w = Math.abs(pts[1].x - pts[0].x);
        const h = Math.abs(pts[1].y - pts[0].y);
        const diff = d.points[1].price - d.points[0].price;
        const pct = d.points[0].price > 0 ? (diff / d.points[0].price) * 100 : 0;
        const bars = Math.abs(Math.round(this._resolveLogical(d.points[1]) - this._resolveLogical(d.points[0])));
        const up = diff >= 0;
        const boxCol = up ? "#089981" : "#f23645";

        ctx.fillStyle = hexToRgba(boxCol, 0.16);
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = boxCol;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(x, y, w, h);

        const barUnit = this.getLang() === "en" ? " bars" : " شمعة";
        const label =
          (diff >= 0 ? "+" : "") + fmtPrice(diff) + " (" + (pct >= 0 ? "+" : "") + pct.toFixed(2) + "%) | " + bars + barUnit;
        const tagX = Math.max(4, Math.min(bounds.plotW - 190, x + w / 2 - 80));
        const tagY = up ? Math.max(14, y - 12) : Math.min(bounds.plotH - 14, y + h + 12);
        this._drawTag(ctx, tagX, tagY, label, boxCol, "#ffffff");
        if (isSelected && !isDraft) this._drawHandles(ctx, pts, boxCol);
      } else if ((d.type === "polyline" || d.type === "brush") && pts.length >= 2) {
        if (strokeOn) {
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let k = 1; k < pts.length; k += 1) {
            ctx.lineTo(pts[k].x, pts[k].y);
          }
          ctx.stroke();
        }
        if (isSelected && d.type === "polyline") this._drawHandles(ctx, pts, col);
      } else if (d.type === "text" && pts.length >= 1) {
        const label = String(d.text || "");
        const lStyle = d.labelStyle || "pill";
        ctx.font = fontSlant + fontWeight + " " + fs + "px " + CANVAS_FONT_STACK;
        const padX = lStyle === "clean" ? 4 : 8;
        const tw = ctx.measureText(label).width + padX * 2;
        const bh = fs + 11;
        if (lStyle !== "clean") {
          drawRoundRect(ctx, Math.round(pts[0].x), Math.round(pts[0].y - bh / 2), Math.round(tw), Math.round(bh), Math.max(4, cornerRad));
          if (fillEnabled) {
            ctx.fillStyle = d.labelBgColor || (dark ? "rgba(18, 21, 28, " + Math.max(0.45, strokeAlpha * 0.94) + ")" : "rgba(255, 255, 255, " + Math.max(0.45, strokeAlpha * 0.96) + ")");
            ctx.fill();
          }
          if (strokeOn) {
            ctx.strokeStyle = isSelected || lStyle === "outlined" ? strokeCol : (dark ? "#2b303c" : "#cbd5e1");
            ctx.lineWidth = isSelected ? 1.4 : 1;
            ctx.setLineDash([]);
            ctx.stroke();
          }
        }
        ctx.fillStyle = d.textColor || strokeCol;
        ctx.textBaseline = "middle";
        ctx.fillText(label, Math.round(pts[0].x) + padX, Math.round(pts[0].y) + 0.5);
        if (isSelected) this._drawHandles(ctx, pts, col);
      }

      ctx.restore();
    }
  }

  window.ChartDrawingManager = ChartDrawingManager;
  window.CHART_DRAWING_TOOLS = TOOL_META;
})();
