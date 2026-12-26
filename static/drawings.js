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
    triangle: { ar: "مثلث فني", points: 3 },
    ellipse: { ar: "دائرة / بيضاوي", points: 2 },
    fib: { ar: "تصحيح فيبوناتشي", points: 2 },
    fib_ext: { ar: "امتداد فيبوناتشي", points: 3 },
    long_pos: { ar: "صفقة شراء (R:R)", points: 1 },
    short_pos: { ar: "صفقة بيع (R:R)", points: 1 },
    price_range: { ar: "مدى السعر", points: 2 },
    date_range: { ar: "مدى الزمن", points: 2 },
    measure: { ar: "مسطرة قياس", points: 2 },
    polyline: { ar: "مسار / موجات", points: -1 },
    brush: { ar: "فرشاة حرة", points: -2 },
    text: { ar: "نص / ملاحظة", points: 1 },
    callout: { ar: "ملاحظة بسهم", points: 2 },
  };

  function fmtPrice(v) {
    if (typeof v !== "number" || !Number.isFinite(v)) return "";
    return Math.abs(v) >= 10 ? v.toFixed(2) : v.toFixed(3);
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
    const clean = String(hex || "#2962ff").replace("#", "");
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

  class ChartDrawingManager {
    constructor(options) {
      this.container = options.container;
      this.chart = options.chart;
      this.series = options.series;
      this.getTheme = options.getTheme || function () { return "dark"; };
      this.getLang = options.getLang || function () { return "ar"; };
      this.onStateChange = options.onStateChange || function () {};
      this.onRequestText = options.onRequestText || null;
      this.onDrawingsChange = options.onDrawingsChange || null;

      this.candles = [];
      this.timeToIdx = new Map();
      this.candleTimes = [];
      this.chartKey = "";
      this.drawings = [];
      this.autoZones = [];
      this.undoStack = [];
      this.hidden = false;
      this.locked = false;
      this.magnet = true;
      this.activeTool = "cursor";
      this.defaultColor = "#2962ff";
      this.defaultWidth = 2;
      this.defaultLineStyle = "solid"; // solid | dashed | dotted

      this.selectedId = null;
      this.draft = null; // drawing currently being placed
      this.hoverPt = null; // { logical, price, x, y }
      this.dragState = null; // { mode: 'handle'|'move', id, handleIdx, startPt, origPts }
      this.rafId = null;

      this.canvas = document.createElement("canvas");
      this.canvas.className = "draw-canvas";
      this.container.appendChild(this.canvas);
      this.ctx = this.canvas.getContext("2d");

      this._bindChartSync();
      this._bindPointerEvents();
      this.resize();
      this._updateInteractivity();
    }

    _bindChartSync() {
      const self = this;
      const schedule = function () { self.requestRender(); };
      this.chart.timeScale().subscribeVisibleLogicalRangeChange(schedule);
      this.chart.timeScale().subscribeVisibleTimeRangeChange(schedule);
      this.chart.subscribeCrosshairMove(schedule);
      this.container.addEventListener("wheel", schedule, { passive: true });
      this.container.addEventListener("pointermove", function () {
        if (self.drawings.length || self.draft || self.autoZones.length) self.requestRender();
      }, { passive: true });

      if (typeof ResizeObserver === "function") {
        this._ro = new ResizeObserver(function () {
          self.resize();
        });
        this._ro.observe(this.container);
      }
    }

    resize() {
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      const dpr = window.devicePixelRatio || 1;
      this.width = w;
      this.height = h;
      this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.requestRender();
    }

    setSeries(newSeries) {
      if (!newSeries) return;
      this.series = newSeries;
      this.requestRender();
    }

    setContext(chartKey, candles) {
      this.finishDraft(true);
      this.chartKey = String(chartKey || "");
      this.candles = Array.isArray(candles) ? candles : [];
      this.timeToIdx = new Map();
      this.candleTimes = new Array(this.candles.length);
      for (let i = 0; i < this.candles.length; i += 1) {
        const key = String(this.candles[i].time);
        this.timeToIdx.set(key, i);
        this.candleTimes[i] = key;
      }
      this.selectedId = null;
      this.undoStack = [];
      this.autoZones = [];
      this.drawings = this._loadFromStorage(this.chartKey);
      this._emitState();
      this.requestRender();
    }

    setAutoZones(zones) {
      this.autoZones = Array.isArray(zones) ? zones.slice(0, 8) : [];
      this.requestRender();
    }

    hasAutoZones() {
      return this.autoZones.length > 0;
    }

    setTool(tool) {
      if (!TOOL_META[tool]) return;
      this.finishDraft(true);
      this.activeTool = tool;
      if (tool !== "cursor") {
        this.selectedId = null;
      }
      this._updateInteractivity();
      this._emitState();
      this.requestRender();
    }

    setMagnet(enabled) {
      this.magnet = Boolean(enabled);
      this._emitState();
    }

    setHidden(hidden) {
      this.hidden = Boolean(hidden);
      if (this.hidden) this.selectedId = null;
      this._emitState();
      this.requestRender();
    }

    setLocked(locked) {
      this.locked = Boolean(locked);
      if (this.locked) {
        this.selectedId = null;
        this.dragState = null;
      }
      this._emitState();
      this.requestRender();
    }

    hitTestAtClient(clientX, clientY) {
      const rect = this.container.getBoundingClientRect();
      const mx = clientX - rect.left;
      const my = clientY - rect.top;
      return this._hitTest(mx, my);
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
      if (patch.width) this.defaultWidth = Number(patch.width) || 2;
      if (patch.lineStyle) this.defaultLineStyle = patch.lineStyle;

      if (this.selectedId) {
        const item = this.drawings.find(function (d) { return d.id === this.selectedId; }, this);
        if (item) {
          this._pushUndo();
          if (patch.color) item.color = patch.color;
          if (patch.width) item.width = Number(patch.width) || 2;
          if (patch.lineStyle) item.lineStyle = patch.lineStyle;
          this._saveToStorage();
        }
      }
      this._emitState();
      this.requestRender();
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

    importAllJSON(text) {
      try {
        const parsed = JSON.parse(String(text || ""));
        const map = parsed && parsed.drawings && typeof parsed.drawings === "object" ? parsed.drawings : null;
        if (!map) return 0;
        let count = 0;
        const keys = Object.keys(map);
        for (let i = 0; i < keys.length; i += 1) {
          const k = keys[i];
          if (!/^[A-Za-z0-9._-]{1,32}$/.test(k)) continue;
          const arr = Array.isArray(map[k]) ? map[k] : [];
          const valid = arr.filter(function (d) {
            return d && typeof d.id === "string" && TOOL_META[d.type] && Array.isArray(d.points);
          });
          if (valid.length) {
            window.localStorage.setItem(STORAGE_PREFIX + k, JSON.stringify(valid));
            count += valid.length;
          }
        }
        if (this.chartKey) {
          this.drawings = this._loadFromStorage(this.chartKey);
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
      // Capture pointer events directly on canvas when drawing; in cursor mode, intercept on container capture phase.
      if (this.activeTool !== "cursor") {
        this.canvas.classList.add("drawing-active");
        this.canvas.style.cursor = this.activeTool === "text" ? "text" : "crosshair";
      } else {
        this.canvas.classList.remove("drawing-active");
        this.canvas.style.cursor = "default";
      }
    }

    _emitState() {
      this.onStateChange({
        tool: this.activeTool,
        magnet: this.magnet,
        hidden: this.hidden,
        locked: this.locked,
        count: this.drawings.length,
        canUndo: this.undoStack.length > 0 || Boolean(this.draft),
        selected: this.getSelected(),
        color: this.defaultColor,
        width: this.defaultWidth,
        lineStyle: this.defaultLineStyle,
      });
    }

    _loadFromStorage(key) {
      if (!key) return [];
      try {
        const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(function (d) {
          return d && typeof d.id === "string" && TOOL_META[d.type] && Array.isArray(d.points);
        });
      } catch (_) {
        return [];
      }
    }

    _anchorPoint(logical, price) {
      const cleanLog = Number(logical);
      const cleanPrice = Number(price);
      const pt = { logical: cleanLog, price: cleanPrice };
      if (this.candles.length && Number.isFinite(cleanLog)) {
        const clampedIdx = Math.max(0, Math.min(this.candles.length - 1, Math.round(cleanLog)));
        pt.time = this.candleTimes[clampedIdx];
        pt.barOffset = Math.round((cleanLog - clampedIdx) * 1000) / 1000;
      }
      return pt;
    }

    _resolveLogical(pt) {
      if (!pt) return 0;
      if (pt.time !== undefined && pt.time !== null && this.candles.length) {
        const tKey = String(pt.time);
        const exact = this.timeToIdx.get(tKey);
        if (exact !== undefined) {
          return exact + (Number(pt.barOffset) || 0);
        }
        // Binary search nearest candle timestamp so drawings stay aligned across rolling windows
        let lo = 0;
        let hi = this.candleTimes.length - 1;
        if (tKey <= this.candleTimes[0]) {
          // Estimate bars before window start
          if (/^\d{4}-\d{2}-\d{2}$/.test(tKey) && /^\d{4}-\d{2}-\d{2}$/.test(this.candleTimes[0])) {
            const diffDays = (Date.parse(tKey) - Date.parse(this.candleTimes[0])) / 86400000;
            const estBars = Math.round(diffDays * 0.71);
            return estBars + (Number(pt.barOffset) || 0);
          }
          return (Number(pt.barOffset) || 0);
        }
        if (tKey >= this.candleTimes[hi]) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(tKey) && /^\d{4}-\d{2}-\d{2}$/.test(this.candleTimes[hi])) {
            const diffDays = (Date.parse(tKey) - Date.parse(this.candleTimes[hi])) / 86400000;
            const estBars = Math.round(diffDays * 0.71);
            return hi + estBars + (Number(pt.barOffset) || 0);
          }
          return hi + (Number(pt.barOffset) || 0);
        }
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          if (this.candleTimes[mid] < tKey) lo = mid + 1;
          else hi = mid - 1;
        }
        return lo + (Number(pt.barOffset) || 0);
      }
      return Number(pt.logical) || 0;
    }

    _anchorDrawingPoints(d) {
      if (!d || !Array.isArray(d.points)) return;
      for (let i = 0; i < d.points.length; i += 1) {
        const p = d.points[i];
        d.points[i] = this._anchorPoint(this._resolveLogical(p), p.price);
      }
    }

    _saveToStorage(skipCloudNotify) {
      if (!this.chartKey) return;
      for (let i = 0; i < this.drawings.length; i += 1) {
        this._anchorDrawingPoints(this.drawings[i]);
      }
      try {
        if (!this.drawings.length) {
          window.localStorage.removeItem(STORAGE_PREFIX + this.chartKey);
        } else {
          window.localStorage.setItem(STORAGE_PREFIX + this.chartKey, JSON.stringify(this.drawings));
        }
      } catch (_) {
        // Ignore quota / private browsing errors.
      }
      if (!skipCloudNotify && typeof this.onDrawingsChange === "function") {
        try {
          this.onDrawingsChange(this.chartKey, this.drawings);
        } catch (_) {}
      }
    }

    applyCloudDrawings(chartKey, items) {
      if (!chartKey || chartKey !== this.chartKey || !Array.isArray(items)) return false;
      const valid = items.filter(function (d) {
        return d && typeof d.id === "string" && TOOL_META[d.type] && Array.isArray(d.points);
      });
      if (!valid.length) return false;
      // Merge local unsynced drawings with cloud drawings by unique id so nothing is lost.
      const byId = new Map();
      for (let i = 0; i < valid.length; i += 1) byId.set(valid[i].id, valid[i]);
      for (let i = 0; i < this.drawings.length; i += 1) {
        if (!byId.has(this.drawings[i].id)) byId.set(this.drawings[i].id, this.drawings[i]);
      }
      this.drawings = Array.from(byId.values());
      this._saveToStorage(true);
      this._emitState();
      this.requestRender();
      return true;
    }

    _getPlotBounds() {
      const psWidth = this.chart.priceScale("right").width() || 56;
      const tsHeight = this.chart.timeScale().height() || 26;
      return {
        plotW: Math.max(40, this.width - psWidth),
        plotH: Math.max(40, this.height - tsHeight),
      };
    }

    _screenToPoint(clientX, clientY, allowMagnet) {
      const rect = this.container.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const bounds = this._getPlotBounds();
      if (x < 0 || y < 0 || x > bounds.plotW || y > bounds.plotH) {
        return null;
      }

      const logical = this.chart.timeScale().coordinateToLogical(x);
      let price = this.series.coordinateToPrice(y);
      if (logical === null || price === null || !Number.isFinite(logical) || !Number.isFinite(price)) {
        return null;
      }

      let snappedLogical = logical;
      let snappedPrice = price;

      if (allowMagnet && this.magnet && this.candles.length) {
        const idx = Math.round(logical);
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
          if (bestDist <= 28) {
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
      if (Math.abs(frac) < 1e-6) return x0;
      const x1 = this.chart.timeScale().logicalToCoordinate(base + 1);
      if (x1 === null || !Number.isFinite(x1)) return x0;
      return x0 + (x1 - x0) * frac;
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
      const HANDLE_R = 9;
      const LINE_TOL = 8;

      // 1) Check handles of currently selected drawing first
      const sel = this.getSelected();
      if (sel && sel.type !== "brush") {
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
        const pts = this._handlePointsForDrawing(d);
        if (!pts || !pts.length) continue;

        if (d.type === "hline" && Math.abs(my - pts[0].y) <= LINE_TOL) {
          return { id: d.id, handleIdx: -1 };
        }
        if (d.type === "hray" && mx >= pts[0].x - LINE_TOL && Math.abs(my - pts[0].y) <= LINE_TOL) {
          return { id: d.id, handleIdx: -1 };
        }
        if (d.type === "vline" && Math.abs(mx - pts[0].x) <= LINE_TOL) {
          return { id: d.id, handleIdx: -1 };
        }
        if ((d.type === "trendline" || d.type === "arrow" || d.type === "callout") && pts.length >= 2) {
          if (distToSegment(mx, my, pts[0].x, pts[0].y, pts[1].x, pts[1].y) <= LINE_TOL) {
            return { id: d.id, handleIdx: -1 };
          }
          if (d.type === "callout" && mx >= pts[1].x - 10 && mx <= pts[1].x + 150 && my >= pts[1].y - 18 && my <= pts[1].y + 12) {
            return { id: d.id, handleIdx: -1 };
          }
        }
        if ((d.type === "ray" || d.type === "extended") && pts.length >= 2) {
          if (distToInfiniteLine(mx, my, pts[0].x, pts[0].y, pts[1].x, pts[1].y, d.type === "ray") <= LINE_TOL) {
            return { id: d.id, handleIdx: -1 };
          }
        }
        if ((d.type === "rect" || d.type === "measure" || d.type === "price_range" || d.type === "date_range") && pts.length >= 2) {
          const minX = Math.min(pts[0].x, pts[1].x) - 4;
          const maxX = Math.max(pts[0].x, pts[1].x) + 4;
          const minY = Math.min(pts[0].y, pts[1].y) - 4;
          const maxY = Math.max(pts[0].y, pts[1].y) + 4;
          if (mx >= minX && mx <= maxX && my >= minY && my <= maxY) {
            return { id: d.id, handleIdx: -1 };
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
          const d1 = distToSegment(mx, my, pts[0].x, pts[0].y, pts[1].x, pts[1].y);
          const d2 = distToSegment(mx, my, pts[0].x, pts[0].y + dy, pts[1].x, pts[1].y + dy);
          if (d1 <= LINE_TOL || d2 <= LINE_TOL) return { id: d.id, handleIdx: -1 };
        }
        if (d.type === "fib" && pts.length >= 2) {
          const minX = Math.min(pts[0].x, pts[1].x);
          const maxX = Math.max(pts[0].x, pts[1].x, bounds.plotW * 0.98);
          if (mx >= minX - 4 && mx <= maxX) {
            for (let k = 0; k < FIB_RETRACE_LEVELS.length; k += 1) {
              const lvlY = pts[1].y + (pts[0].y - pts[1].y) * FIB_RETRACE_LEVELS[k];
              if (Math.abs(my - lvlY) <= 6) return { id: d.id, handleIdx: -1 };
            }
          }
        }
        if (d.type === "fib_ext" && pts.length >= 3) {
          const minX = Math.min(pts[0].x, pts[1].x, pts[2].x);
          if (mx >= minX - 4) {
            const diffY = pts[1].y - pts[0].y;
            for (let k = 0; k < FIB_EXT_LEVELS.length; k += 1) {
              const lvlY = pts[2].y + diffY * FIB_EXT_LEVELS[k];
              if (Math.abs(my - lvlY) <= 6) return { id: d.id, handleIdx: -1 };
            }
          }
        }
        if ((d.type === "long_pos" || d.type === "short_pos") && pts.length >= 3) {
          // pts[0]=entry, pts[1]=target, pts[2]=stop, pts[3]=rightEdge
          const x1 = pts[0].x;
          const x2 = pts.length >= 4 ? pts[3].x : pts[0].x + 120;
          const topY = Math.min(pts[0].y, pts[1].y, pts[2].y);
          const botY = Math.max(pts[0].y, pts[1].y, pts[2].y);
          if (mx >= Math.min(x1, x2) - 4 && mx <= Math.max(x1, x2) + 4 && my >= topY - 4 && my <= botY + 4) {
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

        if (self.activeTool === "cursor") {
          if (self.locked) return;
          const rect = self.container.getBoundingClientRect();
          const mx = ev.clientX - rect.left;
          const my = ev.clientY - rect.top;
          const hit = self._hitTest(mx, my);
          if (hit) {
            ev.stopPropagation();
            ev.preventDefault();
            self.selectedId = hit.id;
            const item = self.getSelected();
            const startPt = self._screenToPoint(ev.clientX, ev.clientY, false);
            if (item && startPt) {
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
                } else if (hIdx === 1 || hIdx === 2) {
                  item.points[hIdx].price = curPt.price;
                } else if (hIdx === 3) {
                  const baseLog = self._resolveLogical(item.points[0]);
                  item.points[3] = self._anchorPoint(Math.max(baseLog + 3, curPt.logical), item.points[3].price);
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
          self.hoverPt = pt;
          if (self.draft && self.draft.type === "brush" && pt) {
            const last = self.draft.points[self.draft.points.length - 1];
            const ls = self._pointToScreen(last);
            if (!ls || Math.hypot(pt.x - ls.x, pt.y - ls.y) >= 4) {
              self.draft.points.push({ logical: pt.logical, price: pt.price });
            }
          }
          self.requestRender();
        }
      });

      window.addEventListener("pointerup", function () {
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
        if (self.activeTool === "cursor" && !self.locked && self.onRequestText) {
          const hit = self.hitTestAtClient(ev.clientX, ev.clientY);
          if (hit) {
            const item = self.drawings.find(function (d) { return d.id === hit.id; });
            if (item && (item.type === "text" || item.type === "callout")) {
              ev.preventDefault();
              ev.stopPropagation();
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
          const d = {
            id: makeId(),
            type: "text",
            color: self.defaultColor,
            width: self.defaultWidth,
            lineStyle: "solid",
            text: clean,
            points: [{ logical: pt.logical, price: pt.price }],
          };
          self.drawings.push(d);
          self.selectedId = d.id;
          self._saveToStorage();
          self.setTool("cursor");
        };
        if (this.onRequestText) {
          this.onRequestText(placeText);
        }
        return;
      }

      // Risk/Reward Long & Short position: 1 click places entry + default 2:1 R/R box immediately draggable
      if (tool === "long_pos" || tool === "short_pos") {
        const step = Math.max(pt.price * 0.03, 0.05);
        const dir = tool === "long_pos" ? 1 : -1;
        const entry = pt.price;
        const target = entry + dir * step * 2.0;
        const stop = Math.max(0.001, entry - dir * step);
        const rightLog = pt.logical + 16;
        this._pushUndo();
        const d = {
          id: makeId(),
          type: tool,
          color: this.defaultColor,
          width: this.defaultWidth,
          lineStyle: "solid",
          points: [
            { logical: pt.logical, price: entry },
            { logical: pt.logical, price: target },
            { logical: pt.logical, price: stop },
            { logical: rightLog, price: entry },
          ],
        };
        this.drawings.push(d);
        this.selectedId = d.id;
        this._saveToStorage();
        this.setTool("cursor");
        return;
      }

      // Callout tool: 2 points (anchor + box) then prompts for text
      if (tool === "callout") {
        if (!this.draft) {
          this.draft = {
            id: makeId(),
            type: "callout",
            color: this.defaultColor,
            width: this.defaultWidth,
            lineStyle: "solid",
            text: "...",
            points: [this._anchorPoint(pt.logical, pt.price)],
          };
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
          const d = {
            id: makeId(),
            type: "callout",
            color: self.defaultColor,
            width: self.defaultWidth,
            lineStyle: "solid",
            text: clean,
            points: [firstPt, secondPt],
          };
          self.drawings.push(d);
          self.selectedId = d.id;
          self._saveToStorage();
          self.setTool("cursor");
        };
        if (this.onRequestText) this.onRequestText(placeCallout, "");
        return;
      }

      // Single-point tools (hline, hray, vline)
      if (meta.points === 1) {
        this._pushUndo();
        const d = {
          id: makeId(),
          type: tool,
          color: this.defaultColor,
          width: this.defaultWidth,
          lineStyle: this.defaultLineStyle,
          points: [{ logical: pt.logical, price: pt.price }],
        };
        this.drawings.push(d);
        this.selectedId = d.id;
        this._saveToStorage();
        this.setTool("cursor");
        return;
      }

      // Brush starts on pointerdown and finishes on pointerup
      if (tool === "brush") {
        this.draft = {
          id: makeId(),
          type: "brush",
          color: this.defaultColor,
          width: this.defaultWidth,
          lineStyle: "solid",
          points: [{ logical: pt.logical, price: pt.price }],
        };
        this._emitState();
        this.requestRender();
        return;
      }

      // Polyline: unlimited clicks until Enter/Esc/DoubleClick
      if (tool === "polyline") {
        if (!this.draft) {
          this.draft = {
            id: makeId(),
            type: "polyline",
            color: this.defaultColor,
            width: this.defaultWidth,
            lineStyle: this.defaultLineStyle,
            points: [{ logical: pt.logical, price: pt.price }],
          };
        } else {
          this.draft.points.push({ logical: pt.logical, price: pt.price });
        }
        this._emitState();
        this.requestRender();
        return;
      }

      // 2-point or 3-point tools
      if (!this.draft) {
        this.draft = {
          id: makeId(),
          type: tool,
          color: this.defaultColor,
          width: this.defaultWidth,
          lineStyle: this.defaultLineStyle,
          points: [{ logical: pt.logical, price: pt.price }],
        };
        this._emitState();
        this.requestRender();
        return;
      }

      this.draft.points.push({ logical: pt.logical, price: pt.price });
      if (this.draft.points.length >= meta.points) {
        this.finishDraft(false);
      } else {
        this.requestRender();
      }
    }

    finishDraft(cancel) {
      if (!this.draft) return;
      const d = this.draft;
      this.draft = null;
      if (!cancel && d.points.length >= 2) {
        this._pushUndo();
        this.drawings.push(d);
        this.selectedId = d.id;
        this._saveToStorage();
        this.activeTool = "cursor";
        this._updateInteractivity();
      }
      this._emitState();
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
      if (!ctx) return;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.direction = "ltr";
      ctx.textAlign = "left";
      ctx.clearRect(0, 0, this.width, this.height);

      const bounds = this._getPlotBounds();
      ctx.beginPath();
      ctx.rect(0, 0, bounds.plotW, bounds.plotH);
      ctx.clip();

      if (this.autoZones.length) {
        this._drawAutoZones(ctx, bounds);
      }

      if (!this.hidden) {
        for (let i = 0; i < this.drawings.length; i += 1) {
          this._drawItem(ctx, this.drawings[i], this.drawings[i].id === this.selectedId, bounds, false);
        }
      }

      if (this.draft) {
        const preview = Object.assign({}, this.draft, {
          points: this.draft.points.slice(),
        });
        if (this.hoverPt && this.draft.type !== "brush") {
          preview.points.push({ logical: this.hoverPt.logical, price: this.hoverPt.price });
        }
        this._drawItem(ctx, preview, true, bounds, true);
      }

      // Magnet snap indicator dot while hovering with an active drawing tool
      if (this.activeTool !== "cursor" && this.hoverPt) {
        const sp = this._pointToScreen(this.hoverPt);
        if (sp) {
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 4, 0, Math.PI * 2);
          ctx.fillStyle = this.defaultColor;
          ctx.fill();
        }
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
      ctx.setLineDash([]);
      for (let i = 0; i < pts.length; i += 1) {
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = dark ? "#131722" : "#ffffff";
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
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
          ctx.moveTo(x1, yPr);
          ctx.lineTo(x2, yPr);
          ctx.stroke();
        }

        // Dashed Distal edge (wick stop level)
        if (yDs !== null && Number.isFinite(yDs)) {
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(x1, yDs);
          ctx.lineTo(x2, yDs);
          ctx.stroke();
        }

        // Clean corner badge (Proximal price + book zone type)
        let tagText = String(z.tag || (isDemand ? "طلب" : "عرض"));
        if (isEn) {
          tagText = tagText
            .replace(/^طلب\s*/, "Demand ")
            .replace(/^عرض\s*/, "Supply ")
            .replace(/ابتلاعية/g, "Engulf")
            .trim();
        }
        const label = tagText + " · " + fmtPrice(prVal);
        ctx.setLineDash([]);
        const tagY = rectH >= 20 ? (rectY + 10) : (isDemand ? Math.max(12, rectY - 10) : Math.min(bounds.plotH - 12, rectY + rectH + 10));
        this._drawTag(ctx, Math.min(bounds.plotW - 110, x1 + 4), tagY, label, col, "#ffffff");
      }
      ctx.restore();
    }

    _drawTag(ctx, x, y, text, bgColor, textColor) {
      ctx.font = '11px Tahoma, "Segoe UI", Arial, sans-serif';
      const padX = 5;
      const w = ctx.measureText(text).width + padX * 2;
      const h = 18;
      ctx.fillStyle = bgColor;
      ctx.fillRect(x, y - h / 2, w, h);
      ctx.fillStyle = textColor;
      ctx.textBaseline = "middle";
      ctx.fillText(text, x + padX, y);
    }

    _drawItem(ctx, d, isSelected, bounds, isDraft) {
      const pts = this._handlePointsForDrawing(d);
      if (!pts || !pts.length) return;
      const dark = this.getTheme() === "dark";
      const col = d.color || "#2962ff";
      const lw = d.width || 2;

      ctx.save();
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = lw;
      this._applyLineDash(ctx, d.lineStyle);

      if (d.type === "hline") {
        const y = pts[0].y;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(bounds.plotW, y);
        ctx.stroke();
        this._drawTag(ctx, 6, y - 11, fmtPrice(d.points[0].price), col, "#ffffff");
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "hray") {
        const y = pts[0].y;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, y);
        ctx.lineTo(bounds.plotW, y);
        ctx.stroke();
        this._drawTag(ctx, pts[0].x + 6, y - 11, fmtPrice(d.points[0].price), col, "#ffffff");
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "vline") {
        const x = pts[0].x;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, bounds.plotH);
        ctx.stroke();
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "trendline" && pts.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.stroke();
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "arrow" && pts.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.stroke();
        const ang = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
        const head = Math.max(9, lw * 4.2);
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(pts[1].x, pts[1].y);
        ctx.lineTo(pts[1].x - head * Math.cos(ang - 0.42), pts[1].y - head * Math.sin(ang - 0.42));
        ctx.lineTo(pts[1].x - head * Math.cos(ang + 0.42), pts[1].y - head * Math.sin(ang + 0.42));
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "triangle" && pts.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        if (pts.length >= 3) {
          ctx.lineTo(pts[2].x, pts[2].y);
          ctx.closePath();
          ctx.fillStyle = hexToRgba(col, 0.14);
          ctx.fill();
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
        const x = Math.min(pts[0].x, pts[1].x);
        const y = Math.min(pts[0].y, pts[1].y);
        const w = Math.max(36, Math.abs(pts[1].x - pts[0].x));
        const h = Math.abs(pts[1].y - pts[0].y);
        const diff = d.points[1].price - d.points[0].price;
        const pct = d.points[0].price > 0 ? (diff / d.points[0].price) * 100 : 0;
        const up = diff >= 0;
        const rCol = up ? "#26a69a" : "#ef5350";
        ctx.fillStyle = hexToRgba(rCol, 0.14);
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = rCol;
        ctx.lineWidth = 1.3;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(x, pts[0].y);
        ctx.lineTo(x + w, pts[0].y);
        ctx.moveTo(x, pts[1].y);
        ctx.lineTo(x + w, pts[1].y);
        ctx.moveTo(x + w / 2, pts[0].y);
        ctx.lineTo(x + w / 2, pts[1].y);
        ctx.stroke();
        const label = (diff >= 0 ? "+" : "") + fmtPrice(diff) + " (" + (pct >= 0 ? "+" : "") + pct.toFixed(2) + "%)";
        this._drawTag(ctx, Math.max(4, x + 4), up ? Math.max(14, y - 12) : Math.min(bounds.plotH - 14, y + h + 12), label, rCol, "#ffffff");
        if (isSelected) this._drawHandles(ctx, pts, rCol);
      } else if (d.type === "date_range" && pts.length >= 2) {
        const x = Math.min(pts[0].x, pts[1].x);
        const y = Math.min(pts[0].y, pts[1].y);
        const w = Math.abs(pts[1].x - pts[0].x);
        const h = Math.max(36, Math.abs(pts[1].y - pts[0].y));
        const l0 = this._resolveLogical(d.points[0]);
        const l1 = this._resolveLogical(d.points[1]);
        const bars = Math.abs(Math.round(l1 - l0));
        let daysText = "";
        if (d.points[0].time && d.points[1].time && /^\d{4}-\d{2}-\d{2}$/.test(String(d.points[0].time)) && /^\d{4}-\d{2}-\d{2}$/.test(String(d.points[1].time))) {
          const days = Math.abs(Math.round((Date.parse(String(d.points[1].time)) - Date.parse(String(d.points[0].time))) / 86400000));
          daysText = " · " + days + (this.getLang() === "en" ? "d" : " يوم");
        }
        ctx.fillStyle = hexToRgba(col, 0.14);
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.3;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(pts[0].x, y);
        ctx.lineTo(pts[0].x, y + h);
        ctx.moveTo(pts[1].x, y);
        ctx.lineTo(pts[1].x, y + h);
        ctx.moveTo(pts[0].x, y + h / 2);
        ctx.lineTo(pts[1].x, y + h / 2);
        ctx.stroke();
        const barUnit = this.getLang() === "en" ? " bars" : " شمعة";
        this._drawTag(ctx, Math.max(4, x + 4), Math.min(bounds.plotH - 14, y + h + 12), bars + barUnit + daysText, col, "#ffffff");
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "callout" && pts.length >= 2) {
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(pts[0].x, pts[0].y, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();

        const label = String(d.text || "...");
        ctx.font = 'bold 12px Tahoma, "Segoe UI", Arial, sans-serif';
        const padX = 7;
        const tw = Math.max(36, ctx.measureText(label).width + padX * 2);
        ctx.fillStyle = dark ? "rgba(19, 23, 34, 0.94)" : "rgba(255, 255, 255, 0.96)";
        ctx.fillRect(pts[1].x, pts[1].y - 12, tw, 24);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.3;
        ctx.strokeRect(pts[1].x, pts[1].y - 12, tw, 24);
        ctx.fillStyle = dark ? "#eef0f4" : "#0d1015";
        ctx.textBaseline = "middle";
        ctx.fillText(label, pts[1].x + padX, pts[1].y);
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if ((d.type === "ray" || d.type === "extended") && pts.length >= 2) {
        const dx = pts[1].x - pts[0].x;
        const dy = pts[1].y - pts[0].y;
        if (Math.hypot(dx, dy) > 0.5) {
          const scale = Math.max(bounds.plotW, bounds.plotH) * 2.5 / Math.hypot(dx, dy);
          const xStart = d.type === "extended" ? pts[0].x - dx * scale : pts[0].x;
          const yStart = d.type === "extended" ? pts[0].y - dy * scale : pts[0].y;
          const xEnd = pts[0].x + dx * scale;
          const yEnd = pts[0].y + dy * scale;
          ctx.beginPath();
          ctx.moveTo(xStart, yStart);
          ctx.lineTo(xEnd, yEnd);
          ctx.stroke();
        }
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "channel" && pts.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.stroke();
        if (pts.length >= 3) {
          const dx = pts[1].x - pts[0].x || 1;
          const baseYAt2 = pts[0].y + (pts[1].y - pts[0].y) * ((pts[2].x - pts[0].x) / dx);
          const dy = pts[2].y - baseYAt2;

          ctx.fillStyle = hexToRgba(col, 0.11);
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          ctx.lineTo(pts[1].x, pts[1].y);
          ctx.lineTo(pts[1].x, pts[1].y + dy);
          ctx.lineTo(pts[0].x, pts[0].y + dy);
          ctx.closePath();
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y + dy);
          ctx.lineTo(pts[1].x, pts[1].y + dy);
          ctx.stroke();

          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y + dy * 0.5);
          ctx.lineTo(pts[1].x, pts[1].y + dy * 0.5);
          ctx.stroke();
          ctx.restore();
        }
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "rect" && pts.length >= 2) {
        const x = Math.min(pts[0].x, pts[1].x);
        const y = Math.min(pts[0].y, pts[1].y);
        const w = Math.abs(pts[1].x - pts[0].x);
        const h = Math.abs(pts[1].y - pts[0].y);
        ctx.fillStyle = hexToRgba(col, 0.14);
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "ellipse" && pts.length >= 2) {
        const cx = (pts[0].x + pts[1].x) / 2;
        const cy = (pts[0].y + pts[1].y) / 2;
        const rx = Math.max(2, Math.abs(pts[1].x - pts[0].x) / 2);
        const ry = Math.max(2, Math.abs(pts[1].y - pts[0].y) / 2);
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(col, 0.12);
        ctx.fill();
        ctx.stroke();
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if (d.type === "fib" && pts.length >= 2) {
        const x1 = Math.min(pts[0].x, pts[1].x);
        const x2 = Math.max(pts[0].x, pts[1].x);
        const p0 = d.points[0].price;
        const p1 = d.points[1].price;

        // Guide diagonal
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.strokeStyle = dark ? "#5b6375" : "#9aa3b2";
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.stroke();
        ctx.restore();

        const levelColors = ["#787b86", "#ef5350", "#ff9800", "#4caf50", "#26a69a", "#2962ff", "#787b86", "#ab47bc", "#ec407a"];
        ctx.font = '11px Tahoma, "Segoe UI", Arial, sans-serif';
        ctx.textBaseline = "bottom";

        for (let k = 0; k < FIB_RETRACE_LEVELS.length; k += 1) {
          const lvl = FIB_RETRACE_LEVELS[k];
          const priceVal = p1 + (p0 - p1) * lvl;
          const y = this.series.priceToCoordinate(priceVal);
          if (y === null) continue;
          const lc = levelColors[k % levelColors.length];

          if (k > 0 && lvl <= 1) {
            const prevPrice = p1 + (p0 - p1) * FIB_RETRACE_LEVELS[k - 1];
            const prevY = this.series.priceToCoordinate(prevPrice);
            if (prevY !== null) {
              ctx.fillStyle = hexToRgba(lc, 0.06);
              ctx.fillRect(x1, Math.min(y, prevY), Math.max(40, x2 - x1), Math.abs(y - prevY));
            }
          }

          ctx.strokeStyle = lc;
          ctx.lineWidth = lvl === 0 || lvl === 0.5 || lvl === 0.618 || lvl === 1 ? 1.5 : 1;
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(x1, y);
          ctx.lineTo(Math.max(x2, x1 + 90), y);
          ctx.stroke();

          ctx.fillStyle = lc;
          ctx.fillText(lvl.toFixed(3) + " (" + fmtPrice(priceVal) + ")", x1 + 4, y - 2);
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
          const xStart = pts[2].x;
          const xEnd = Math.min(bounds.plotW - 10, Math.max(pts[2].x + 160, bounds.plotW * 0.92));
          ctx.font = '11px Tahoma, "Segoe UI", Arial, sans-serif';
          ctx.textBaseline = "bottom";

          for (let k = 0; k < FIB_EXT_LEVELS.length; k += 1) {
            const lvl = FIB_EXT_LEVELS[k];
            const val = p2 + diff * lvl;
            const y = this.series.priceToCoordinate(val);
            if (y === null) continue;
            ctx.strokeStyle = col;
            ctx.lineWidth = lvl === 1 || lvl === 1.618 ? 1.6 : 1;
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(xStart, y);
            ctx.lineTo(xEnd, y);
            ctx.stroke();
            ctx.fillStyle = col;
            ctx.fillText(lvl.toFixed(3) + " (" + fmtPrice(val) + ")", xStart + 4, y - 2);
          }
        }
        if (isSelected) this._drawHandles(ctx, pts, col);
      } else if ((d.type === "long_pos" || d.type === "short_pos") && pts.length >= 3) {
        const entry = d.points[0].price;
        const target = d.points[1].price;
        const stop = d.points[2].price;
        const x1 = pts[0].x;
        const x2 = pts.length >= 4 ? pts[3].x : x1 + 120;
        const left = Math.min(x1, x2);
        const width = Math.max(40, Math.abs(x2 - x1));
        const yEntry = pts[0].y;
        const yTarget = pts[1].y;
        const yStop = pts[2].y;

        // Profit zone (green)
        ctx.fillStyle = "rgba(38, 166, 154, 0.22)";
        ctx.fillRect(left, Math.min(yEntry, yTarget), width, Math.abs(yTarget - yEntry));
        ctx.strokeStyle = "#26a69a";
        ctx.lineWidth = 1.2;
        ctx.setLineDash([]);
        ctx.strokeRect(left, Math.min(yEntry, yTarget), width, Math.abs(yTarget - yEntry));

        // Risk zone (red)
        ctx.fillStyle = "rgba(239, 83, 80, 0.22)";
        ctx.fillRect(left, Math.min(yEntry, yStop), width, Math.abs(yStop - yEntry));
        ctx.strokeStyle = "#ef5350";
        ctx.strokeRect(left, Math.min(yEntry, yStop), width, Math.abs(yStop - yEntry));

        // Entry middle line
        ctx.strokeStyle = dark ? "#d1d4dc" : "#1c2026";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(left, yEntry);
        ctx.lineTo(left + width, yEntry);
        ctx.stroke();

        const reward = Math.abs(target - entry);
        const risk = Math.abs(entry - stop);
        const rr = risk > 1e-6 ? (reward / risk).toFixed(2) : "—";
        const rewPct = entry > 0 ? ((reward / entry) * 100).toFixed(2) : "0.00";
        const riskPct = entry > 0 ? ((risk / entry) * 100).toFixed(2) : "0.00";

        const isAr = this.getLang() !== "en";
        const tpLbl = (isAr ? "هدف " : "TP ") + fmtPrice(target) + " (+" + rewPct + "%)";
        const slLbl = (isAr ? "وقف " : "SL ") + fmtPrice(stop) + " (-" + riskPct + "%)";
        const enLbl = "R:R " + rr + " | " + (isAr ? "دخول " : "Entry ") + fmtPrice(entry);

        this._drawTag(ctx, left + 4, yTarget + (yTarget < yEntry ? -10 : 10), tpLbl, "#167a63", "#ffffff");
        this._drawTag(ctx, left + 4, yStop + (yStop > yEntry ? 10 : -10), slLbl, "#b91c1c", "#ffffff");
        this._drawTag(ctx, left + 4, yEntry, enLbl, dark ? "#2a3140" : "#374151", "#ffffff");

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
        const boxCol = up ? "#26a69a" : "#ef5350";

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
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let k = 1; k < pts.length; k += 1) {
          ctx.lineTo(pts[k].x, pts[k].y);
        }
        ctx.stroke();
        if (isSelected && d.type === "polyline") this._drawHandles(ctx, pts, col);
      } else if (d.type === "text" && pts.length >= 1) {
        const label = String(d.text || "");
        ctx.font = 'bold 12px Tahoma, "Segoe UI", Arial, sans-serif';
        const padX = 6;
        const tw = ctx.measureText(label).width + padX * 2;
        ctx.fillStyle = dark ? "rgba(19, 23, 34, 0.88)" : "rgba(255, 255, 255, 0.92)";
        ctx.fillRect(pts[0].x, pts[0].y - 11, tw, 22);
        ctx.strokeStyle = isSelected ? col : (dark ? "#343b4d" : "#c2c8d1");
        ctx.lineWidth = 1;
        ctx.setLineDash([]);
        ctx.strokeRect(pts[0].x, pts[0].y - 11, tw, 22);
        ctx.fillStyle = col;
        ctx.textBaseline = "middle";
        ctx.fillText(label, pts[0].x + padX, pts[0].y);
        if (isSelected) this._drawHandles(ctx, pts, col);
      }

      ctx.restore();
    }
  }

  window.ChartDrawingManager = ChartDrawingManager;
  window.CHART_DRAWING_TOOLS = TOOL_META;
})();
