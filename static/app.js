(function () {
  "use strict";

  const SAFE_CHART_KEY = /^[A-Za-z0-9._-]{1,32}$/;
  const SAFE_SYM = /^[A-Za-z0-9._-]{1,20}$/;
  const quoteBook = window.ZGQuotes.createBook();
  const THEME_KEY = "tv_patterns_theme";
  const LANG_KEY = "tv_patterns_lang";
  const FAVS_KEY = "tv_patterns_favs";
  const IND_KEY = "tv_patterns_inds";
  const CHART_SETTINGS_KEY = "zg_chart_settings_v1";
  const CUSTOM_WL_KEY = "zg_custom_watchlists_v1";
  const LAYOUT_KEY = "zg_multi_layout_v1";
  const JOURNAL_KEY = "zg_trade_journal_v1";
  const PANEL_SIZES_KEY = "zg_panel_sizes_v1";
  const MAX_CUSTOM_WLS = 10;
  const MAX_CUSTOM_WL_SYMS = 100;
  const MAX_JOURNAL_ENTRIES = 80;
  const MAX_IND_TEMPLATES = 6;
  const MACRO_TF_MONTHS = { "3M": 3, "6M": 6, "12M": 12 };
  const COMPARE_COLORS = ["#f59e0b", "#a855f7", "#06b6d4"];
  const DEFAULT_FAV_TOOLS = ["trendline", "hline", "demand_zone", "supply_zone", "fib", "price_range", "frvp", "long_pos"];
  const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
  const CSS_COLOR_RE = /^(#[0-9a-fA-F]{6}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\))$/;
  const VALID_CHART_TYPES = new Set(["candles", "hollow", "heikin_ashi", "bars", "line", "area"]);
  const VALID_PRICE_MODES = new Set(["normal", "log", "percent"]);
  const VALID_UI_SCALES = [0.9, 0.95, 1, 1.08, 1.16];
  const SVG_NS = "http://www.w3.org/2000/svg";

  const DEFAULT_CHART_SETTINGS = {
    // Tab 1: Symbol, Candles & Volume
    chartType: "candles",
    upColor: "#089981",
    downColor: "#f23645",
    borderVisible: true,
    borderUpColor: "#089981",
    borderDownColor: "#f23645",
    wickVisible: true,
    wickUpColor: "#089981",
    wickDownColor: "#f23645",
    lineWidth: 2,
    areaOpacity: 28,
    lastPriceLine: true,
    lastPriceLabel: true,
    lastPriceLineStyle: "dashed",
    useCustomLastPriceColor: false,
    lastPriceLineColor: "#2962ff",
    highLowLines: false,
    useCustomVolColors: false,
    volUpColor: "rgba(8, 153, 129, 0.42)",
    volDownColor: "rgba(242, 54, 69, 0.42)",
    volHeight: 18,
    // Tab 2: Status Line / Legend
    showHeadline: true,
    showOhlc: true,
    showBarChange: true,
    showVolLegend: true,
    showIndLegend: true,
    legendBackdrop: false,
    legendFontSize: 12,
    // Tab 3: Scales & Axes
    priceMode: "normal",
    scalePos: "right",
    pricePrecision: "auto",
    autoScale: true,
    invertScale: false,
    priceAxisBorder: true,
    timeAxisBorder: true,
    wheelZoom: true,
    rightOffset: 8,
    marginTop: 8,
    marginBottom: 8,
    barSpacing: 8,
    // Tab 4: Canvas, Grid, Crosshair & UI
    accentColor: "#2962ff",
    useCustomBg: false,
    bgType: "solid",
    bgColor: "#0e1117",
    bgColor2: "#141923",
    vertGrid: true,
    horzGrid: true,
    gridStyle: "solid",
    useCustomGrid: false,
    gridColor: "rgba(255, 255, 255, 0.045)",
    crosshairMode: "normal",
    crosshairMagnet: false,
    crosshairStyle: "dashed",
    crosshairColor: "rgba(148, 163, 184, 0.65)",
    useCustomAxis: false,
    axisTextColor: "#9aa0ae",
    axisBorderColor: "#1f2430",
    watermark: false,
    watermarkColor: "rgba(209, 218, 236, 0.06)",
    watermarkSize: 44,
    chartFontSize: 12,
    uiScale: 1,
    panelRadius: "balanced",
    uiDensity: "standard",
    // Tab 5: Drawings Studio Defaults
    drawColor: "#2962ff",
    drawFillColor: "rgba(41, 98, 255, 0.14)",
    drawWidth: 2,
    drawLineStyle: "solid",
    drawDemandColor: "#0F6B1E",
    drawSupplyColor: "#B91C1C",
    drawStayMode: false,
    drawMagnetMode: "weak",
    drawMagnetRadius: 24,
    drawHandleSize: 5,
    drawSyncScope: "all",
    drawExtendRight: false,
    drawShowMidline: false,
    drawAutoProps: true,
    drawShowLabels: true,
    drawLabelStyle: "pill",
    drawLabelPos: "right",
    drawFontSize: 12,
    drawFibMode: "multi",
    // Tab 6: Workspace & Panels
    showWatchlist: true,
    showDetails: true,
    showFinancials: true,
    showBreadth: true,
    showDrawBar: true,
    showFavBar: true,
    showBottomBar: true,
    riskCapital: 100000,
    riskPct: 1,
    riskMode: "amount",
    riskAmount: 1000,
    defaultRR: 2,
    favTools: DEFAULT_FAV_TOOLS.slice(),
    drawTemplates: [],
  };

  const CHART_THEME_PRESETS = {
    white_ink: {
      theme: "light",
      chartType: "hollow",
      upColor: "#131722", downColor: "#131722",
      borderVisible: true, borderUpColor: "#131722", borderDownColor: "#131722",
      wickVisible: true, wickUpColor: "#131722", wickDownColor: "#131722",
      useCustomBg: true, bgType: "solid", bgColor: "#ffffff", bgColor2: "#f8fafc",
      useCustomGrid: false, gridColor: "#eef2f7",
      vertGrid: false, horzGrid: false,
      watermark: true,
    },
    pro: {
      theme: "dark",
      upColor: "#089981", downColor: "#f23645",
      borderUpColor: "#089981", borderDownColor: "#f23645",
      wickUpColor: "#089981", wickDownColor: "#f23645",
      useCustomBg: false, bgType: "solid", bgColor: "#0e1117", bgColor2: "#141923",
      useCustomGrid: false, gridColor: "rgba(255, 255, 255, 0.045)",
      vertGrid: true, horzGrid: true,
    },
    oled: {
      theme: "dark",
      upColor: "#22d3aa", downColor: "#ff5c6c",
      borderUpColor: "#22d3aa", borderDownColor: "#ff5c6c",
      wickUpColor: "#22d3aa", wickDownColor: "#ff5c6c",
      useCustomBg: true, bgType: "solid", bgColor: "#030407", bgColor2: "#090c12",
      useCustomGrid: true, gridColor: "rgba(255, 255, 255, 0.04)",
      vertGrid: true, horzGrid: true,
    },
    classic: {
      theme: "dark",
      upColor: "#26a69a", downColor: "#ef5350",
      borderUpColor: "#26a69a", borderDownColor: "#ef5350",
      wickUpColor: "#26a69a", wickDownColor: "#ef5350",
      useCustomBg: true, bgType: "solid", bgColor: "#131722", bgColor2: "#1a2030",
      useCustomGrid: true, gridColor: "#1e222d",
      vertGrid: true, horzGrid: true,
    },
    emerald: {
      theme: "dark",
      upColor: "#34d399", downColor: "#fb7185",
      borderUpColor: "#34d399", borderDownColor: "#fb7185",
      wickUpColor: "#34d399", wickDownColor: "#fb7185",
      useCustomBg: true, bgType: "solid", bgColor: "#081214", bgColor2: "#0d1c20",
      useCustomGrid: true, gridColor: "#122429",
      vertGrid: false, horzGrid: true,
    },
    light: {
      theme: "light",
      chartType: "candles",
      upColor: "#089981", downColor: "#f23645",
      borderUpColor: "#089981", borderDownColor: "#f23645",
      wickUpColor: "#089981", wickDownColor: "#f23645",
      useCustomBg: false, bgType: "solid", bgColor: "#ffffff", bgColor2: "#f4f7fb",
      useCustomGrid: false, gridColor: "#eef1f6",
      vertGrid: true, horzGrid: true,
    },
  };

  const CRYPTO_INTRADAY_TFS = new Set(["1m", "5m", "15m", "1h", "4h"]);
  const MAX_DRAW_TEMPLATES = 10;
  const LAYOUT_SYNC_XHAIR_KEY = "tv_layout_sync_xhair";

  const DEFAULT_IND_CFG = {
    sd_nawaf: {
      showMa: true,
      maType: "EMA",
      maPeriod: 20,
      maSource: "close",
      maOffset: 0,
      maStyle: "line",
      maWidth: 1,
      maColor: "#089981",
      maSmoothType: "none",
      maSmoothPeriod: 5,
      showBase: true,
      baseStyle: "circles",
      baseSize: 2.5,
      baseColor: "#ff0000",
      showBull: true,
      bullColor: "#11b916",
      showBear: true,
      bearColor: "#ff0000",
    },
    ema20: { maType: "EMA", period: 20, source: "close", offset: 0, color: "#f59e0b", lineWidth: 1, lineStyle: "solid", priceLine: false, lastValue: false, smoothType: "none", smoothPeriod: 5 },
    ema50: { maType: "EMA", period: 50, source: "close", offset: 0, color: "#2962ff", lineWidth: 1, lineStyle: "solid", priceLine: false, lastValue: false, smoothType: "none", smoothPeriod: 5 },
    ema200: { maType: "EMA", period: 200, source: "close", offset: 0, color: "#ab47bc", lineWidth: 1, lineStyle: "solid", priceLine: false, lastValue: false, smoothType: "none", smoothPeriod: 5 },
    sma20: { maType: "SMA", period: 20, source: "close", offset: 0, color: "#06b6d4", lineWidth: 1, lineStyle: "solid", priceLine: false, lastValue: false, smoothType: "none", smoothPeriod: 5 },
    bb: { period: 20, mult: 2, color: "#64748b" },
    vwap: { period: 20, color: "#ec4899" },
    ichimoku: { conv: 9, base: 26, spanB: 52 },
    supertrend: { period: 10, mult: 3 },
    vpvr: { rows: 28 },
    rsi: { period: 14, color: "#ab47bc", lineWidth: 1.5, lineStyle: "solid", ob: 70, os: 30, obColor: "#ef5350", osColor: "#26a69a" },
    macd: { fast: 12, slow: 26, signal: 9, macdColor: "#2962ff", macdWidth: 1.5, macdStyle: "solid", signalColor: "#f59e0b", signalWidth: 1.5, signalStyle: "solid", histUpColor: "rgba(38, 166, 154, 0.72)", histDownColor: "rgba(239, 83, 80, 0.72)" },
    stoch: { k: 14, smoothK: 3, d: 3, kColor: "#2962ff", dColor: "#f59e0b", lineWidth: 1.5, lineStyle: "solid", ob: 80, os: 20 },
    atr: { period: 14, color: "#f59e0b", lineWidth: 1.5, lineStyle: "solid" },
  };

  function cloneDefaultIndCfg() {
    return JSON.parse(JSON.stringify(DEFAULT_IND_CFG));
  }

  const PATTERN_CATEGORIES = [
    { id: "wedges", i18nKey: "catWedges", keys: ["falling_wedge", "rising_wedge"] },
    { id: "reversals", i18nKey: "catReversals", keys: ["head_and_shoulders", "inverse_head_and_shoulders", "double_bottom", "double_top"] },
    { id: "triangles", i18nKey: "catTriangles", keys: ["ascending_triangle", "descending_triangle", "symmetrical_triangle"] },
    { id: "continuation", i18nKey: "catContinuation", keys: ["cup_and_handle", "bull_flag", "bear_flag"] },
    { id: "supply_demand", i18nKey: "catSupplyDemand", keys: ["demand_zone", "supply_zone"] },
  ];

  const COLOR_SWATCHES = [
    { hex: "#2962ff", cls: "swatch-blue", label: "Blue" },
    { hex: "#f59e0b", cls: "swatch-amber", label: "Amber" },
    { hex: "#089981", cls: "swatch-teal", label: "Teal" },
    { hex: "#f23645", cls: "swatch-red", label: "Red" },
    { hex: "#ab47bc", cls: "swatch-purple", label: "Purple" },
    { hex: "#e2e8f0", cls: "swatch-white", label: "White" },
    { hex: "#9aa0ae", cls: "swatch-gray", label: "Gray" },
  ];

  // Crisp 24x24 TradingView-style vector drawing & action icons
  const TOOLBAR_SPEC = [
    { kind: "tool", id: "cursor", paths: ["M12 3v6", "M12 15v6", "M3 12h6", "M15 12h6"], circles: [[12, 12, 1.3]] },
    { kind: "sep" },
    { kind: "tool", id: "trendline", paths: ["M6.5 17.5L17.5 6.5"], circles: [[5, 19, 2], [19, 5, 2]] },
    { kind: "tool", id: "ray", paths: ["M6.5 17.5L20 4", "M14 4h6v6"], circles: [[5, 19, 2]] },
    { kind: "tool", id: "extended", paths: ["M3 21L21 3"], circles: [[8.5, 15.5, 1.8], [15.5, 8.5, 1.8]] },
    { kind: "tool", id: "arrow", paths: ["M5 19L19 5", "M11.5 5H19v7.5"] },
    { kind: "tool", id: "hline", paths: ["M3 12h7", "M14 12h7"], circles: [[12, 12, 2]] },
    { kind: "tool", id: "hray", paths: ["M8 12h13"], circles: [[6, 12, 2]] },
    { kind: "tool", id: "vline", paths: ["M12 3v7", "M12 14v7"], circles: [[12, 12, 2]] },
    { kind: "tool", id: "channel", paths: ["M3.5 14.5L16.5 4.5", "M7.5 19.5L20.5 9.5"], dashPaths: ["M5.5 17L18.5 7"] },
    { kind: "tool", id: "pitchfork", paths: ["M4 19l8-8", "M8 7l12-3", "M12 11l9-2.2", "M15.5 15.5l5.5-1.3"], circles: [[4, 19, 1.5]] },
    { kind: "sep" },
    { kind: "tool", id: "fib", paths: ["M3.5 5h17", "M3.5 9.7h17", "M3.5 14.3h17", "M3.5 19h17"], circles: [[6, 5, 1.3], [18, 19, 1.3]] },
    { kind: "tool", id: "fib_ext", paths: ["M3.5 18l5-10 4 5.5 7.5-9"], dashPaths: ["M12 7h9", "M12 12h9"] },
    { kind: "sep" },
    { kind: "tool", id: "demand_zone", paths: ["M4 6h16", "M4 18h16", "M4 6v12", "M12 15.5V9.5", "M9.2 12.2L12 9.2l2.8 3"] },
    { kind: "tool", id: "supply_zone", paths: ["M4 6h16", "M4 18h16", "M4 6v12", "M12 8.5v6", "M9.2 11.8L12 14.8l2.8-3"] },
    { kind: "tool", id: "rect", rects: [[4.5, 6, 15, 12, 2]], circles: [[4.5, 6, 1.4], [19.5, 18, 1.4]] },
    { kind: "tool", id: "triangle", paths: ["M12 4.5L20 19H4z"] },
    { kind: "tool", id: "ellipse", ellipses: [[12, 12, 8.2, 5.8]] },
    { kind: "tool", id: "polyline", paths: ["M3.5 17l4.5-8 4 5.5 4.5-9 4 5"], circles: [[3.5, 17, 1.3], [8, 9, 1.3], [12, 14.5, 1.3], [16.5, 5.5, 1.3]] },
    { kind: "tool", id: "brush", paths: ["M18.5 3.5a2.1 2.1 0 0 1 2 2.8L11 16l-4.5 1.5L8 13l10.5-9.5z", "M4 20c1.5-1.5 3-1 4.5 0"] },
    { kind: "tool", id: "text", paths: ["M5 6V4.5h14V6", "M12 4.5v15", "M9 19.5h6"] },
    { kind: "tool", id: "callout", paths: ["M5 18.5l4-5.5h10.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5h-12A1.5 1.5 0 0 0 6 6v5.5"] },
    { kind: "sep" },
    { kind: "tool", id: "long_pos", rects: [[4.5, 4.5, 15, 8, 1.5], [4.5, 12.5, 15, 7, 1.5]], paths: ["M12 10.5V6.5", "M9.8 8.7L12 6.5l2.2 2.2"] },
    { kind: "tool", id: "short_pos", rects: [[4.5, 4.5, 15, 7, 1.5], [4.5, 11.5, 15, 8, 1.5]], paths: ["M12 13.5v4", "M9.8 15.3L12 17.5l2.2-2.2"] },
    { kind: "tool", id: "price_range", paths: ["M4.5 5h15", "M4.5 19h15", "M12 5v14", "M9 8.2L12 5l3 3.2", "M9 15.8L12 19l3-3.2"] },
    { kind: "tool", id: "date_price_range", rects: [[4.5, 5, 15, 14, 1.8]], paths: ["M12 7.5v9", "M7.5 12h9"] },
    { kind: "tool", id: "date_range", paths: ["M5 4.5v15", "M19 4.5v15", "M5 12h14", "M15.8 9L19 12l-3.2 3"] },
    { kind: "tool", id: "frvp", paths: ["M4.5 3.5v17", "M19.5 3.5v17", "M4.5 6.5h7.5", "M4.5 10h12", "M4.5 13.5h9.5", "M4.5 17h5.5"] },
    { kind: "tool", id: "avwap", paths: ["M4.5 17.5C8 11.5 12 9.5 20 5.5"], dashPaths: ["M4.5 13c3.5-3.5 7.5-4.5 15.5-7"], circles: [[4.5, 17.5, 2]] },
    { kind: "tool", id: "measure", paths: ["M3.5 15.5L15.5 3.5l5 5-12 12z", "M7.5 11.5l2 2", "M10.5 8.5l2 2", "M13.5 5.5l2 2"] },
    { kind: "sep" },
    { kind: "action", id: "magnet", paths: ["M6 4v7.5a6 6 0 0 0 12 0V4h-3.5v7.5a2.5 2.5 0 0 1-5 0V4H6z", "M6 8h3.5", "M14.5 8H18"] },
    { kind: "action", id: "lock", rects: [[5, 11, 14, 9.5, 2]], paths: ["M8 11V7.5a4 4 0 0 1 8 0V11"], circles: [[12, 15.8, 1]] },
    { kind: "action", id: "hide", paths: ["M2.2 12S5.8 5.5 12 5.5 21.8 12 21.8 12 18.2 18.5 12 18.5 2.2 12 2.2 12z"], circles: [[12, 12, 2.8]] },
    { kind: "action", id: "objects", paths: ["M12 3.5L3 8l9 4.5L21 8l-9-4.5z", "M3 12.5L12 17l9-4.5", "M3 16.5L12 21l9-4.5"] },
    { kind: "action", id: "undo", paths: ["M9 14L4 9l5-5", "M4 9h10.5a5.5 5.5 0 0 1 0 11H11"] },
    { kind: "action", id: "clear", paths: ["M3.5 6.5h17", "M8.5 6.5V4.5a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5v2", "M6 6.5l1 13a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5l1-13", "M10 11v5.5", "M14 11v5.5"] },
  ];

  const DRAW_GROUPS = [
    { id: "cursor", tools: ["cursor"] },
    { id: "lines", i18nKey: "drawGroupLines", tools: ["trendline", "ray", "extended", "arrow", "hline", "hray", "vline", "channel", "pitchfork"] },
    { id: "fibs", i18nKey: "drawGroupFib", tools: ["fib", "fib_ext"] },
    { id: "shapes", i18nKey: "drawGroupShapes", tools: ["demand_zone", "supply_zone", "rect", "triangle", "ellipse", "polyline", "brush"] },
    { id: "notes", i18nKey: "drawGroupNotes", tools: ["text", "callout"] },
    { id: "trade", i18nKey: "drawGroupTrade", tools: ["long_pos", "short_pos"] },
    { id: "measure", i18nKey: "drawGroupMeasure", tools: ["price_range", "date_price_range", "date_range", "frvp", "avwap", "measure"] },
  ];

  const TOOL_SPEC_BY_ID = {};
  for (let _ti = 0; _ti < TOOLBAR_SPEC.length; _ti += 1) {
    if (TOOLBAR_SPEC[_ti].id) TOOL_SPEC_BY_ID[TOOLBAR_SPEC[_ti].id] = TOOLBAR_SPEC[_ti];
  }

  const state = {
    lang: "ar",
    theme: "dark",
    wlTab: "saudi", // Separate lists: saudi | us | global_crypto | favs | patterns
    groupBySector: (function () {
      try {
        const saved = window.localStorage.getItem("zg_wl_group_sector");
        return saved === null ? true : saved === "1";
      } catch (_) {
        return true;
      }
    })(),
    collapsedSectors: new Set(),
    groupActiveTool: {
      cursor: "cursor",
      lines: "trendline",
      fibs: "fib",
      shapes: "rect",
      notes: "text",
      trade: "long_pos",
      measure: "price_range",
    },
    activeFlyoutGroup: null,
    editingDrawingId: null,
    activeRange: "",
    catalog: [],
    catalogCounts: {},
    metaInfo: { scanned: 0, at: "" },
    patternItems: [],
    allSymbolItems: [],
    symbolByCode: new Map(),
    byId: new Map(),
    filtered: [],
    selectedId: null,
    selectedItem: null,
    currentCandles: [],
    favorites: new Set(),
    customWatchlists: [],
    wlModalMode: null,
    priceAlerts: [],
    mtfCount: 0,
    indicators: {
      sd_nawaf: false,
      volume: true,
      ema20: false,
      ema50: false,
      ema200: false,
      sma20: false,
      bb: false,
      vwap: false,
      ichimoku: false,
      supertrend: false,
      vpvr: false,
      rsi: false,
      macd: false,
      stoch: false,
      atr: false,
    },
    indCfg: cloneDefaultIndCfg(),
    indTemplates: [],
    journalEntries: [],
    compareSymbols: [],
    compareSeries: [],
    prevPriceModeBeforeCompare: null,
    replay: {
      active: false,
      picking: false,
      playing: false,
      fullCandles: [],
      idx: 0,
      timer: null,
      speedMs: 650,
      paper: {
        initialBalance: 100000,
        balance: 100000,
        pos: null, // { dir: "long"|"short", entry, qty, time }
        entryLine: null,
        trades: 0,
        wins: 0,
        lastClosed: null,
      },
    },
    screener: {
      view: "heatmap",
      market: "saudi",
      filter: "all",
      search: "",
      scanning: false,
      metrics: new Map(), // sym -> { rsi, ema200, aboveEma200, volRatio }
    },
    settingsSaveTimer: null,
    qsActiveIdx: 0,
    qsResults: [],
    logScale: false,
    chartSettings: Object.assign({}, DEFAULT_CHART_SETTINGS),
    activeSeriesType: "candles",
    showAutoLines: false,
    prevWlTab: "saudi",
    chartTf: "1d",
    filters: {
      pattern: "all",
      market: "all",
      patTf: "all",
      status: "all",
      direction: "all",
      mtfOnly: false,
      search: "",
    },
    sortKey: "sc",
    sortDir: "desc",
    chartCache: new Map(),
    inflight: new Map(),
    chart: null,
    watermarkHandle: null,
    candleSeries: null,
    volumeSeries: null,
    overlaySeries: [],
    indicatorSeries: [],
    priceLines: [],
    rsiChart: null,
    rsiSeries: null,
    rsiPriceLines: [],
    macdChart: null,
    macdSeries: [],
    stochChart: null,
    stochSeries: [],
    stochPriceLines: [],
    atrChart: null,
    atrSeries: null,
    hiddenIndicators: {},
    indPopoverKey: "",
    layoutCount: 1,
    layoutSyncSymbol: true,
    layoutSyncCrosshair: true,
    syncingCrosshair: false,
    chartFullscreen: false,
    panelSizes: {
      sidebarW: 320,
      sidebarCollapsed: false,
      detailsH: 0,
      subH: { rsi: 116, macd: 116, stoch: 116, atr: 116 },
      mcCols: { 2: [50, 50], 3: [34, 33, 33], 4: [50, 50] },
      mcRows: [50, 50],
    },
    mcPanes: [
      null,
      { idx: 1, el: null, bodyEl: null, symEl: null, priceEl: null, chart: null, series: null, seriesType: "candles", overlaySeries: [], candles: [], drawingManager: null, tfMode: "", tf: "1wk", symbol: null, renderSeq: 0 },
      { idx: 2, el: null, bodyEl: null, symEl: null, priceEl: null, chart: null, series: null, seriesType: "candles", overlaySeries: [], candles: [], drawingManager: null, tfMode: "", tf: "1mo", symbol: null, renderSeq: 0 },
      { idx: 3, el: null, bodyEl: null, symEl: null, priceEl: null, chart: null, series: null, seriesType: "candles", overlaySeries: [], candles: [], drawingManager: null, tfMode: "", tf: "1d", symbol: null, renderSeq: 0 },
    ],
    syncingRange: false,
    drawingManager: null,
    activeDrawPaneIdx: 0,
    editingDrawingPaneIdx: 0,
    syncingDrawState: false,
    drawPropsPos: null,
    favBarPos: null,
    authUI: null,
    activeChartKey: "",
    renderSeq: 0,
    liveFeed: typeof window.LiveCryptoFeed === "function" ? new window.LiveCryptoFeed() : null,
    usLiveFeed: typeof window.LiveUsFeed === "function" ? new window.LiveUsFeed() : null,
    saudiLiveFeed: typeof window.LiveSaudiFeed === "function" ? new window.LiveSaudiFeed() : null,
    pendingTextCallback: null,
    searchTimer: null,
    workspaceMode: "chart",
    finController: null,
    _chartDirty: false,
  };

  const els = {
    root: document.documentElement,
    brandName: document.getElementById("brand-name"),
    modeChartBtn: document.getElementById("mode-chart-btn"),
    modeFinancialsBtn: document.getElementById("mode-financials-btn"),
    finStage: document.getElementById("financials-stage"),
    finOpenBtn: document.getElementById("fin-open-btn"),
    dtFinOpenBtn: document.getElementById("dt-fin-open-btn"),
    metaSummary: document.getElementById("meta-summary"),
    liveBadge: document.getElementById("live-badge"),
    themeToggle: document.getElementById("theme-toggle"),
    themeIconSun: document.getElementById("theme-icon-sun"),
    themeIconMoon: document.getElementById("theme-icon-moon"),
    langToggle: document.getElementById("lang-toggle"),
    toggleLog: document.getElementById("toggle-log"),
    bottomPctBtn: document.getElementById("bottom-pct-btn"),
    bottomAutoBtn: document.getElementById("bottom-auto-btn"),
    chartHistorySpan: document.getElementById("chart-history-span"),
    tfDdBtn: document.getElementById("tf-dd-btn"),
    tfDdMenu: document.getElementById("tf-dd-menu"),
    tfActiveExtra: document.getElementById("tf-active-extra"),
    styleDdBtn: document.getElementById("style-dd-btn"),
    styleDdLabel: document.getElementById("style-dd-label"),
    styleDdMenu: document.getElementById("style-dd-menu"),
    toolsDdBtn: document.getElementById("tools-dd-btn"),
    toolsDdMenu: document.getElementById("tools-dd-menu"),
    ddLogScale: document.getElementById("dd-log-scale"),
    ddAutoScale: document.getElementById("dd-auto-scale"),
    ddResetView: document.getElementById("dd-reset-view"),
    chkAutoLines: document.getElementById("chk-auto-lines"),
    chkLogScale: document.getElementById("chk-log-scale"),
    chkAutoScale: document.getElementById("chk-auto-scale"),
    btnChartSettings: document.getElementById("btn-chart-settings"),
    toggleAutoLines: document.getElementById("toggle-auto-lines"),
    btnExportPng: document.getElementById("btn-export-png"),
    btnShareLink: document.getElementById("btn-share-link"),
    indicatorsBtn: document.getElementById("indicators-btn"),
    indicatorsMenu: document.getElementById("indicators-menu"),
    indBadge: document.getElementById("ind-badge"),
    btnClearInds: document.getElementById("btn-clear-inds"),
    btnResetIndCfg: document.getElementById("btn-reset-ind-cfg"),
    indTemplatesList: document.getElementById("ind-templates-list"),
    indTplName: document.getElementById("ind-tpl-name"),
    indTplSaveBtn: document.getElementById("ind-tpl-save-btn"),
    compareDdBtn: document.getElementById("compare-dd-btn"),
    compareDdMenu: document.getElementById("compare-dd-menu"),
    compareClearBtn: document.getElementById("compare-clear-btn"),
    compareActiveList: document.getElementById("compare-active-list"),
    compareSearchInput: document.getElementById("compare-search-input"),
    compareResultsList: document.getElementById("compare-results-list"),
    comparePresets: document.getElementById("compare-presets"),
    replayBtn: document.getElementById("replay-btn"),
    replayBar: document.getElementById("replay-bar"),
    replayPickStrip: document.getElementById("replay-pick-strip"),
    replayPlayStrip: document.getElementById("replay-play-strip"),
    replayCancelPick: document.getElementById("replay-cancel-pick"),
    replayPrevBtn: document.getElementById("replay-prev-btn"),
    replayPlayBtn: document.getElementById("replay-play-btn"),
    replayNextBtn: document.getElementById("replay-next-btn"),
    replaySpeed: document.getElementById("replay-speed"),
    replayProgress: document.getElementById("replay-progress"),
    replayCutBtn: document.getElementById("replay-cut-btn"),
    replayExitBtn: document.getElementById("replay-exit-btn"),
    favDrawBar: document.getElementById("fav-draw-bar"),
    ddFavDrawBar: document.getElementById("dd-fav-draw-bar"),
    chkFavDrawBar: document.getElementById("chk-fav-draw-bar"),
    sidebarToggleBtn: document.getElementById("sidebar-toggle-btn"),
    fullscreenBtn: document.getElementById("fullscreen-btn"),
    ddFullscreenBtn: document.getElementById("dd-fullscreen-btn"),
    ddResetPanelSizes: document.getElementById("dd-reset-panel-sizes"),
    fsExitBtn: document.getElementById("fs-exit-btn"),
    rightSidebar: document.getElementById("right-sidebar"),
    detailsPane: document.getElementById("details-pane"),
    resizerSidebar: document.getElementById("resizer-sidebar"),
    resizerWlDetails: document.getElementById("resizer-wl-details"),
    quickSearchBtn: document.getElementById("quick-search-btn"),
    quickSearchBackdrop: document.getElementById("quick-search-backdrop"),
    qsInput: document.getElementById("qs-input"),
    qsCloseBtn: document.getElementById("qs-close-btn"),
    qsList: document.getElementById("qs-list"),
    journalOpenBtn: document.getElementById("journal-open-btn"),
    ddJournalBtn: document.getElementById("dd-journal-btn"),
    ddShortcutsBtn: document.getElementById("dd-shortcuts-btn"),
    drawLogTrade: document.getElementById("draw-log-trade"),
    drawCustomColor: document.getElementById("draw-custom-color"),
    drawTplSelect: document.getElementById("draw-tpl-select"),
    drawOpacityWrap: document.getElementById("draw-opacity-wrap"),
    drawFillOpacity: document.getElementById("draw-fill-opacity"),
    drawFillOpacityVal: document.getElementById("draw-fill-opacity-val"),
    drawLabelPosWrap: document.getElementById("draw-label-pos-wrap"),
    drawSelActions: document.getElementById("draw-sel-actions"),
    drawExtRight: document.getElementById("draw-ext-right"),
    drawExtLeft: document.getElementById("draw-ext-left"),
    drawSyncTf: document.getElementById("draw-sync-tf"),
    drawLockOne: document.getElementById("draw-lock-one"),
    drawCloneSel: document.getElementById("draw-clone-sel"),
    drawSettingsOpen: document.getElementById("draw-settings-open"),
    objTreePopover: document.getElementById("obj-tree-popover"),
    objTreeClose: document.getElementById("obj-tree-close"),
    objTreeList: document.getElementById("obj-tree-list"),
    mobileSheetBackdrop: document.getElementById("mobile-sheet-backdrop"),
    accountMenu: document.getElementById("account-menu"),
    dsBackdrop: document.getElementById("draw-settings-backdrop"),
    dsModalTitle: document.getElementById("ds-modal-title"),
    dsCloseBtn: document.getElementById("ds-close-btn"),
    dsDoneBtn: document.getElementById("ds-done-btn"),
    dsDeleteBtn: document.getElementById("ds-delete-btn"),
    dsPanelStyle: document.getElementById("ds-panel-style"),
    dsPanelCoords: document.getElementById("ds-panel-coords"),
    dsTplSelect: document.getElementById("ds-tpl-select"),
    dsTplName: document.getElementById("ds-tpl-name"),
    dsTplSaveBtn: document.getElementById("ds-tpl-save-btn"),
    dsTplDelBtn: document.getElementById("ds-tpl-del-btn"),
    dsSyncScope: document.getElementById("ds-sync-scope"),
    dsColorPill: document.getElementById("ds-color-pill"),
    dsFillColorPill: document.getElementById("ds-fill-color-pill"),
    dsColor: document.getElementById("ds-color"),
    dsWidth: document.getElementById("ds-width"),
    dsLineStyle: document.getElementById("ds-linestyle"),
    dsOpacity: document.getElementById("ds-opacity"),
    dsOpacityVal: document.getElementById("ds-opacity-val"),
    dsFillSection: document.getElementById("ds-fill-section"),
    dsFillEnabled: document.getElementById("ds-fill-enabled"),
    dsLabelPosRow: document.getElementById("ds-label-pos-row"),
    dsLabelPos: document.getElementById("ds-label-pos"),
    dsFillColor: document.getElementById("ds-fill-color"),
    dsFillOpacity: document.getElementById("ds-fill-opacity"),
    dsFillOpacityVal: document.getElementById("ds-fill-opacity-val"),
    dsExtendSection: document.getElementById("ds-extend-section"),
    dsExtendRight: document.getElementById("ds-extend-right"),
    dsExtendLeft: document.getElementById("ds-extend-left"),
    dsMidlineRow: document.getElementById("ds-midline-row"),
    dsShowMidline: document.getElementById("ds-show-midline"),
    dsShowLabel: document.getElementById("ds-show-label"),
    dsLabelText: document.getElementById("ds-label-text"),
    dsFontSize: document.getElementById("ds-font-size"),
    dsFibSection: document.getElementById("ds-fib-section"),
    dsFibReverse: document.getElementById("ds-fib-reverse"),
    dsFibLevelsGrid: document.getElementById("ds-fib-levels-grid"),
    dsLockOne: document.getElementById("ds-lock-one"),
    dsHideOne: document.getElementById("ds-hide-one"),
    dsCoordsList: document.getElementById("ds-coords-list"),
    dsPosRiskBox: document.getElementById("ds-pos-risk-box"),
    dsRrPills: document.getElementById("ds-rr-pills"),
    dsRrInput: document.getElementById("ds-rr-input"),
    dsRiskModePills: document.getElementById("ds-risk-mode-pills"),
    dsRiskAmtRow: document.getElementById("ds-risk-amt-row"),
    dsRiskAmount: document.getElementById("ds-risk-amount"),
    dsRiskCapRow: document.getElementById("ds-risk-cap-row"),
    dsRiskPctRow: document.getElementById("ds-risk-pct-row"),
    dsRiskCap: document.getElementById("ds-risk-cap"),
    dsRiskPct: document.getElementById("ds-risk-pct"),
    shortcutsBackdrop: document.getElementById("shortcuts-modal-backdrop"),
    shortcutsCloseBtn: document.getElementById("shortcuts-close-btn"),
    shortcutsGrid: document.getElementById("shortcuts-grid"),
    journalModalBackdrop: document.getElementById("journal-modal-backdrop"),
    journalModalClose: document.getElementById("journal-modal-close"),
    journalExportCsv: document.getElementById("journal-export-csv"),
    jKpiTotal: document.getElementById("j-kpi-total"),
    jKpiWinrate: document.getElementById("j-kpi-winrate"),
    jKpiAvgrr: document.getElementById("j-kpi-avgrr"),
    jKpiNetpl: document.getElementById("j-kpi-netpl"),
    journalForm: document.getElementById("journal-form"),
    jfSymbol: document.getElementById("jf-symbol"),
    jfDir: document.getElementById("jf-dir"),
    jfStatus: document.getElementById("jf-status"),
    jfEntry: document.getElementById("jf-entry"),
    jfTarget: document.getElementById("jf-target"),
    jfStop: document.getElementById("jf-stop"),
    jfQty: document.getElementById("jf-qty"),
    jfPnl: document.getElementById("jf-pnl"),
    jfNote: document.getElementById("jf-note"),
    journalList: document.getElementById("journal-list"),
    patternsDdBtn: document.getElementById("patterns-dd-btn"),
    patternsDdMenu: document.getElementById("patterns-dd-menu"),
    patternsDdList: document.getElementById("patterns-dd-list"),
    patternsDdAll: document.getElementById("patterns-dd-all"),
    patternsDdMtf: document.getElementById("patterns-dd-mtf"),
    patternsMtfCnt: document.getElementById("patterns-mtf-cnt"),
    patternsOpenBtn: document.getElementById("patterns-open-btn"),
    patternsBadge: document.getElementById("patterns-badge"),
    layoutDdBtn: document.getElementById("layout-dd-btn"),
    layoutDdLabel: document.getElementById("layout-dd-label"),
    layoutDdMenu: document.getElementById("layout-dd-menu"),
    layoutSyncSym: document.getElementById("layout-sync-sym"),
    layoutSyncCrosshair: document.getElementById("layout-sync-crosshair"),
    chartStage: document.querySelector(".chart-stage"),
    mainChartPane: document.getElementById("main-chart-pane"),
    multiChartGrid: document.getElementById("multi-chart-grid"),
    mcPane1: document.getElementById("mc-pane-1"),
    mcPane2: document.getElementById("mc-pane-2"),
    mcPane3: document.getElementById("mc-pane-3"),
    marketDdBtn: document.getElementById("market-dd-btn"),
    marketDdMenu: document.getElementById("market-dd-menu"),
    customWlMenuList: document.getElementById("custom-wl-menu-list"),
    wlMenuCreateBtn: document.getElementById("wl-menu-create-btn"),
    wlNewBtn: document.getElementById("wl-new-btn"),
    customWlBar: document.getElementById("custom-wl-bar"),
    customWlBarName: document.getElementById("custom-wl-bar-name"),
    customWlAddCur: document.getElementById("custom-wl-add-cur"),
    customWlRename: document.getElementById("custom-wl-rename"),
    customWlDelete: document.getElementById("custom-wl-delete"),
    dtWlAddBtn: document.getElementById("dt-wl-add-btn"),
    dtWlAddMenu: document.getElementById("dt-wl-add-menu"),
    wlModalBackdrop: document.getElementById("wl-modal-backdrop"),
    wlModalTitle: document.getElementById("wl-modal-title"),
    wlModalClose: document.getElementById("wl-modal-close"),
    wlModalForm: document.getElementById("wl-modal-form"),
    wlModalInput: document.getElementById("wl-modal-input"),
    wlModalMsg: document.getElementById("wl-modal-msg"),
    wlModalCancel: document.getElementById("wl-modal-cancel"),
    marketBreadthBar: document.getElementById("market-breadth-bar"),
    breadthAdv: document.getElementById("breadth-adv"),
    breadthPct: document.getElementById("breadth-pct"),
    breadthDec: document.getElementById("breadth-dec"),
    breadthFill: document.getElementById("breadth-fill"),
    drawFlyout: document.getElementById("draw-flyout"),
    patternsModalBackdrop: document.getElementById("patterns-modal-backdrop"),
    patternsModalClose: document.getElementById("patterns-modal-close"),
    pmMarket: document.getElementById("pm-market"),
    pmTf: document.getElementById("pm-tf"),
    pmStatus: document.getElementById("pm-status"),
    pmDirection: document.getElementById("pm-direction"),
    pmMtfOnly: document.getElementById("pm-mtf-only"),
    pmShowAll: document.getElementById("pm-show-all"),
    pmGrid: document.getElementById("pm-grid"),
    activePatternBar: document.getElementById("active-pattern-bar"),
    activePatText: document.getElementById("active-pat-text"),
    activePatChange: document.getElementById("active-pat-change"),
    activePatClear: document.getElementById("active-pat-clear"),
    btnExportDrawings: document.getElementById("btn-export-drawings"),
    btnImportDrawings: document.getElementById("btn-import-drawings"),
    importDrawingsFile: document.getElementById("import-drawings-file"),
    filterSearch: document.getElementById("filter-search"),
    watchlistTitle: document.getElementById("watchlist-title"),
    watchlistCount: document.getElementById("watchlist-count"),
    colSecondHead: document.getElementById("col-second-head"),
    tbody: document.getElementById("watchlist-tbody"),
    dtFavBtn: document.getElementById("dt-fav-btn"),
    dtSymbol: document.getElementById("dt-symbol"),
    dtName: document.getElementById("dt-name"),
    dtStatus: document.getElementById("dt-status"),
    dtPrice: document.getElementById("dt-price"),
    quoteSession: document.getElementById("quote-session"),
    dtChange: document.getElementById("dt-change"),
    dtMeta: document.getElementById("dt-meta"),
    dtFinBox: document.getElementById("dt-fin-box"),
    dtFinEps: document.getElementById("dt-fin-eps"),
    dtFinFloat: document.getElementById("dt-fin-float"),
    dtFinRev: document.getElementById("dt-fin-rev"),
    dtFinMcap: document.getElementById("dt-fin-mcap"),
    dtFinExtra: document.getElementById("dt-fin-extra"),
    dtLevelsGrid: document.getElementById("dt-levels-grid"),
    dtBreakout: document.getElementById("dt-breakout"),
    dtTarget: document.getElementById("dt-target"),
    dtStop: document.getElementById("dt-stop"),
    dtDates: document.getElementById("dt-dates"),
    dtSummary: document.getElementById("dt-summary"),
    chartHeadline: document.getElementById("chart-headline"),
    chartOhlc: document.getElementById("chart-ohlc"),
    chartIndLegend: document.getElementById("chart-ind-legend"),
    chartBox: document.getElementById("chart-box"),
    rsiPane: document.getElementById("rsi-pane"),
    rsiPaneTag: document.getElementById("rsi-pane-tag"),
    rsiBox: document.getElementById("rsi-box"),
    macdPane: document.getElementById("macd-pane"),
    macdPaneTag: document.getElementById("macd-pane-tag"),
    macdBox: document.getElementById("macd-box"),
    stochPane: document.getElementById("stoch-pane"),
    stochPaneTag: document.getElementById("stoch-pane-tag"),
    stochBox: document.getElementById("stoch-box"),
    atrPane: document.getElementById("atr-pane"),
    atrPaneTag: document.getElementById("atr-pane-tag"),
    atrBox: document.getElementById("atr-box"),
    drawToolbar: document.getElementById("draw-toolbar"),
    drawProps: document.getElementById("draw-props"),
    drawPropsDrag: document.getElementById("draw-props-drag"),
    drawToolLabel: document.getElementById("draw-tool-label"),
    drawColorPill: document.getElementById("draw-color-pill"),
    drawWidthPills: document.getElementById("draw-width-pills"),
    drawStylePills: document.getElementById("draw-style-pills"),
    drawColors: document.getElementById("draw-colors"),
    drawWidth: document.getElementById("draw-width"),
    drawLineStyle: document.getElementById("draw-linestyle"),
    drawRiskWrap: document.getElementById("draw-risk-wrap"),
    drawRrPills: document.getElementById("draw-rr-pills"),
    drawRrInput: document.getElementById("draw-rr-input"),
    drawRiskModePills: document.getElementById("draw-risk-mode-pills"),
    drawRiskAmtField: document.getElementById("draw-risk-amt-field"),
    drawRiskAmount: document.getElementById("draw-risk-amount"),
    drawRiskPctFields: document.getElementById("draw-risk-pct-fields"),
    drawRiskCapital: document.getElementById("draw-risk-capital"),
    drawRiskPct: document.getElementById("draw-risk-pct"),
    drawRiskQtyPill: document.getElementById("draw-risk-qty-pill"),
    drawDeleteSel: document.getElementById("draw-delete-sel"),
    drawDone: document.getElementById("draw-done"),
    textModal: document.getElementById("text-modal"),
    textModalInput: document.getElementById("text-modal-input"),
    textModalOk: document.getElementById("text-modal-ok"),
    textModalCancel: document.getElementById("text-modal-cancel"),
    chartCtxMenu: document.getElementById("chart-ctx-menu"),
    csBackdrop: document.getElementById("chart-settings-backdrop"),
    csCloseBtn: document.getElementById("cs-close-btn"),
    csResetBtn: document.getElementById("cs-reset-btn"),
    csDoneBtn: document.getElementById("cs-done-btn"),
    csPanelCandles: document.getElementById("cs-panel-candles"),
    csPanelScales: document.getElementById("cs-panel-scales"),
    csPanelAppearance: document.getElementById("cs-panel-appearance"),
    csChartType: document.getElementById("cs-chart-type"),
    csUpColor: document.getElementById("cs-up-color"),
    csDownColor: document.getElementById("cs-down-color"),
    csBorderVis: document.getElementById("cs-border-vis"),
    csBorderUp: document.getElementById("cs-border-up"),
    csBorderDown: document.getElementById("cs-border-down"),
    csWickVis: document.getElementById("cs-wick-vis"),
    csWickUp: document.getElementById("cs-wick-up"),
    csWickDown: document.getElementById("cs-wick-down"),
    csLastPrice: document.getElementById("cs-last-price"),
    csPriceMode: document.getElementById("cs-price-mode"),
    csAutoScale: document.getElementById("cs-auto-scale"),
    csInvertScale: document.getElementById("cs-invert-scale"),
    csRightOffset: document.getElementById("cs-right-offset"),
    csRightOffsetVal: document.getElementById("cs-right-offset-val"),
    csMarginTop: document.getElementById("cs-margin-top"),
    csMarginTopVal: document.getElementById("cs-margin-top-val"),
    csMarginBottom: document.getElementById("cs-margin-bottom"),
    csMarginBottomVal: document.getElementById("cs-margin-bottom-val"),
    csBarSpacing: document.getElementById("cs-bar-spacing"),
    csBarSpacingVal: document.getElementById("cs-bar-spacing-val"),
    csCustomBg: document.getElementById("cs-custom-bg"),
    csBgColor: document.getElementById("cs-bg-color"),
    csVertGrid: document.getElementById("cs-vert-grid"),
    csHorzGrid: document.getElementById("cs-horz-grid"),
    csCustomGrid: document.getElementById("cs-custom-grid"),
    csGridColor: document.getElementById("cs-grid-color"),
    csCrosshairMagnet: document.getElementById("cs-crosshair-magnet"),
    csWatermark: document.getElementById("cs-watermark"),
    csPanelWorkspace: document.getElementById("cs-panel-workspace"),
    csFontSize: document.getElementById("cs-font-size"),
    csFontSizeVal: document.getElementById("cs-font-size-val"),
    csUiScale: document.getElementById("cs-ui-scale"),
    csUiScaleVal: document.getElementById("cs-ui-scale-val"),
    csThemePresets: document.getElementById("cs-theme-presets"),
    csRiskCapital: document.getElementById("cs-risk-capital"),
    csRiskPct: document.getElementById("cs-risk-pct"),
    csShowFavBar: document.getElementById("cs-show-fav-bar"),
    csResetLayoutBtn: document.getElementById("cs-reset-layout-btn"),
    quickSettingsBtn: document.getElementById("quick-settings-btn"),
    // Replay Paper Trading
    rpBuyBtn: document.getElementById("rp-buy-btn"),
    rpSellBtn: document.getElementById("rp-sell-btn"),
    rpCloseBtn: document.getElementById("rp-close-btn"),
    rpStatus: document.getElementById("rp-status"),
    rpLogBtn: document.getElementById("rp-log-btn"),
    // Screener & Heatmap Modal
    screenerOpenBtn: document.getElementById("screener-open-btn"),
    fundScreenerOpenBtn: document.getElementById("fund-screener-open-btn"),
    screenerBackdrop: document.getElementById("screener-modal-backdrop"),
    screenerCloseBtn: document.getElementById("screener-close-btn"),
    scrTechToolbar: document.getElementById("scr-tech-toolbar"),
    scrMarket: document.getElementById("scr-market"),
    scrSearch: document.getElementById("scr-search"),
    scrFilterChips: document.getElementById("scr-filter-chips"),
    scrScanBtn: document.getElementById("scr-scan-btn"),
    scrScanNote: document.getElementById("scr-scan-note"),
    scrHeatmapWrap: document.getElementById("scr-heatmap-wrap"),
    scrHeatmapGrid: document.getElementById("scr-heatmap-grid"),
    scrTableWrap: document.getElementById("scr-table-wrap"),
    scrTableBody: document.getElementById("scr-table-body"),
    scrFundWrap: document.getElementById("scr-fund-wrap"),
    // Seasonality Modal
    seasonOpenBtn: document.getElementById("season-open-btn"),
    seasonBackdrop: document.getElementById("season-modal-backdrop"),
    seasonCloseBtn: document.getElementById("season-close-btn"),
    seasonTitle: document.getElementById("season-modal-title"),
    seasonKpis: document.getElementById("season-kpis"),
    seasonMonthsGrid: document.getElementById("season-months-grid"),
    seasonYearsGrid: document.getElementById("season-years-grid"),
  };

  function tr() {
    const dict = window.APP_I18N || {};
    return dict[state.lang] || dict.ar || {};
  }

  function patLabel(key) {
    const t = tr();
    return (t.patterns && t.patterns[key]) || key;
  }

  function mktLabel(code, fallback) {
    const t = tr();
    if (state.lang === "en") return (t.markets && t.markets[code]) || code;
    return fallback || (t.markets && t.markets[code]) || code;
  }

  function tfLabel(tf) {
    const t = tr();
    if (tf === "1m") return t.tf1m || "1m";
    if (tf === "5m") return t.tf5m || "5m";
    if (tf === "15m") return t.tf15m || "15m";
    if (tf === "1h") return t.tf1h || "1H";
    if (tf === "4h") return t.tf4h || "4H";
    if (tf === "3M") return t.tf3m || "3M";
    if (tf === "6M") return t.tf6m || "6M";
    if (tf === "12M") return t.tf12m || "12M";
    if (tf === "1mo" || tf === "1M") return t.monthly || "1M";
    if (tf === "1wk" || tf === "1w") return t.weekly || "1W";
    if (tf === "1d") return t.daily || "1D";
    return String(tf || "1d").toUpperCase();
  }

  function clearNode(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function fmtNum(v) {
    if (typeof v !== "number" || !Number.isFinite(v)) return "—";
    return Math.abs(v) >= 10 ? v.toFixed(2) : v.toFixed(3);
  }

  function fmtPct(v) {
    if (typeof v !== "number" || !Number.isFinite(v)) return "—";
    return (v > 0 ? "+" : "") + v.toFixed(2) + "%";
  }

  function loadFavorites() {
    try {
      const raw = window.localStorage.getItem(FAVS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) {
        for (let i = 0; i < arr.length; i += 1) {
          if (typeof arr[i] === "string" && SAFE_SYM.test(arr[i])) state.favorites.add(arr[i]);
        }
      }
    } catch (_) {}
  }

  function saveFavorites() {
    try {
      window.localStorage.setItem(FAVS_KEY, JSON.stringify(Array.from(state.favorites)));
    } catch (_) {}
  }

  function toggleFavorite(symbol) {
    if (!symbol) return;
    if (state.favorites.has(symbol)) state.favorites.delete(symbol);
    else state.favorites.add(symbol);
    saveFavorites();
    if (state.authUI) state.authUI.onFavoritesChanged(Array.from(state.favorites));
    if (state.selectedItem && state.selectedItem.s === symbol) {
      updateFavStar(els.dtFavBtn, symbol);
    }
    if (state.wlTab === "favs") applyFilters();
    else renderWatchlist();
  }

  function updateFavStar(btn, symbol) {
    const starred = Boolean(symbol && state.favorites.has(symbol));
    btn.textContent = starred ? "★" : "☆";
    btn.classList.toggle("starred", starred);
  }

  function sanitizeIndCfg(raw) {
    const out = cloneDefaultIndCfg();
    const src = raw && typeof raw === "object" ? raw : {};
    const clampP = function (v, lo, hi, fb) {
      const n = Math.round(Number(v));
      return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fb;
    };
    const clampF = function (v, lo, hi, fb) {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Number(n.toFixed(2)))) : fb;
    };
    const pickCol = function (v, fb) { return CSS_COLOR_RE.test(String(v || "")) ? String(v) : fb; };

    const hasOwn = Object.prototype.hasOwnProperty;
    const validMaTypes = { EMA: 1, SMA: 1, WMA: 1, SMMA: 1 };
    const validSmoothTypes = { none: 1, EMA: 1, SMA: 1, WMA: 1, SMMA: 1 };
    const validSources = { close: 1, open: 1, high: 1, low: 1, hl2: 1, hlc3: 1, ohlc4: 1 };
    const validMaLineStyles = { solid: 1, dotted: 1, dashed: 1, large_dashed: 1, circles: 1 };
    const validSdMaStyles = { line: 1, dotted: 1, dashed: 1, large_dashed: 1, circles: 1, area: 1 };

    if (src.sd_nawaf && typeof src.sd_nawaf === "object") {
      if (typeof src.sd_nawaf.showMa === "boolean") out.sd_nawaf.showMa = src.sd_nawaf.showMa;
      if (hasOwn.call(validMaTypes, src.sd_nawaf.maType)) out.sd_nawaf.maType = src.sd_nawaf.maType;
      out.sd_nawaf.maPeriod = clampP(src.sd_nawaf.maPeriod, 2, 200, out.sd_nawaf.maPeriod);
      if (hasOwn.call(validSources, src.sd_nawaf.maSource)) out.sd_nawaf.maSource = src.sd_nawaf.maSource;
      out.sd_nawaf.maOffset = clampP(src.sd_nawaf.maOffset, -100, 100, out.sd_nawaf.maOffset);
      if (hasOwn.call(validSdMaStyles, src.sd_nawaf.maStyle)) out.sd_nawaf.maStyle = src.sd_nawaf.maStyle;
      out.sd_nawaf.maWidth = clampF(src.sd_nawaf.maWidth, 1, 5, out.sd_nawaf.maWidth);
      out.sd_nawaf.maColor = pickCol(src.sd_nawaf.maColor, out.sd_nawaf.maColor);
      if (hasOwn.call(validSmoothTypes, src.sd_nawaf.maSmoothType)) out.sd_nawaf.maSmoothType = src.sd_nawaf.maSmoothType;
      out.sd_nawaf.maSmoothPeriod = clampP(src.sd_nawaf.maSmoothPeriod, 2, 200, out.sd_nawaf.maSmoothPeriod);
      if (typeof src.sd_nawaf.showBase === "boolean") out.sd_nawaf.showBase = src.sd_nawaf.showBase;
      if (src.sd_nawaf.baseStyle === "circles" || src.sd_nawaf.baseStyle === "line") {
        out.sd_nawaf.baseStyle = src.sd_nawaf.baseStyle;
      }
      out.sd_nawaf.baseSize = clampF(src.sd_nawaf.baseSize, 1, 8, out.sd_nawaf.baseSize);
      out.sd_nawaf.baseColor = pickCol(src.sd_nawaf.baseColor, out.sd_nawaf.baseColor);
      if (typeof src.sd_nawaf.showBull === "boolean") out.sd_nawaf.showBull = src.sd_nawaf.showBull;
      out.sd_nawaf.bullColor = pickCol(src.sd_nawaf.bullColor, out.sd_nawaf.bullColor);
      if (typeof src.sd_nawaf.showBear === "boolean") out.sd_nawaf.showBear = src.sd_nawaf.showBear;
      out.sd_nawaf.bearColor = pickCol(src.sd_nawaf.bearColor, out.sd_nawaf.bearColor);
    }

    ["ema20", "ema50", "ema200", "sma20"].forEach(function (k) {
      if (src[k] && typeof src[k] === "object") {
        if (hasOwn.call(validMaTypes, src[k].maType)) out[k].maType = src[k].maType;
        out[k].period = clampP(src[k].period, 2, 400, out[k].period);
        if (hasOwn.call(validSources, src[k].source)) out[k].source = src[k].source;
        out[k].offset = clampP(src[k].offset, -100, 100, out[k].offset);
        out[k].color = pickCol(src[k].color, out[k].color);
        out[k].lineWidth = clampF(src[k].lineWidth, 1, 5, out[k].lineWidth);
        if (hasOwn.call(validMaLineStyles, src[k].lineStyle)) out[k].lineStyle = src[k].lineStyle;
        if (typeof src[k].priceLine === "boolean") out[k].priceLine = src[k].priceLine;
        if (typeof src[k].lastValue === "boolean") out[k].lastValue = src[k].lastValue;
        if (hasOwn.call(validSmoothTypes, src[k].smoothType)) out[k].smoothType = src[k].smoothType;
        out[k].smoothPeriod = clampP(src[k].smoothPeriod, 2, 200, out[k].smoothPeriod);
      }
    });
    const validSubLineStyles = { solid: 1, dotted: 1, dashed: 1, large_dashed: 1 };
    ["vwap", "rsi", "atr"].forEach(function (k) {
      if (src[k] && typeof src[k] === "object") {
        out[k].period = clampP(src[k].period, 2, 400, out[k].period);
        out[k].color = pickCol(src[k].color, out[k].color);
        if (k === "rsi" || k === "atr") {
          out[k].lineWidth = clampF(src[k].lineWidth, 1, 5, out[k].lineWidth);
          if (hasOwn.call(validSubLineStyles, src[k].lineStyle)) out[k].lineStyle = src[k].lineStyle;
        }
        if (k === "rsi") {
          out.rsi.ob = clampP(src.rsi.ob, 50, 95, out.rsi.ob);
          out.rsi.os = clampP(src.rsi.os, 5, 50, out.rsi.os);
          out.rsi.obColor = pickCol(src.rsi.obColor, out.rsi.obColor);
          out.rsi.osColor = pickCol(src.rsi.osColor, out.rsi.osColor);
        }
      }
    });
    if (src.bb && typeof src.bb === "object") {
      out.bb.period = clampP(src.bb.period, 2, 200, out.bb.period);
      out.bb.mult = clampF(src.bb.mult, 0.5, 5, out.bb.mult);
      out.bb.color = pickCol(src.bb.color, out.bb.color);
    }
    if (src.ichimoku && typeof src.ichimoku === "object") {
      out.ichimoku.conv = clampP(src.ichimoku.conv, 2, 100, out.ichimoku.conv);
      out.ichimoku.base = clampP(src.ichimoku.base, out.ichimoku.conv + 1, 200, out.ichimoku.base);
      out.ichimoku.spanB = clampP(src.ichimoku.spanB, out.ichimoku.base + 1, 300, out.ichimoku.spanB);
    }
    if (src.supertrend && typeof src.supertrend === "object") {
      out.supertrend.period = clampP(src.supertrend.period, 2, 100, out.supertrend.period);
      out.supertrend.mult = clampF(src.supertrend.mult, 0.5, 10, out.supertrend.mult);
    }
    if (src.vpvr && typeof src.vpvr === "object") {
      out.vpvr.rows = clampP(src.vpvr.rows, 10, 60, out.vpvr.rows);
    }
    if (src.macd && typeof src.macd === "object") {
      out.macd.fast = clampP(src.macd.fast, 2, 100, out.macd.fast);
      out.macd.slow = clampP(src.macd.slow, out.macd.fast + 1, 200, out.macd.slow);
      out.macd.signal = clampP(src.macd.signal, 2, 100, out.macd.signal);
      out.macd.macdColor = pickCol(src.macd.macdColor, out.macd.macdColor);
      out.macd.macdWidth = clampF(src.macd.macdWidth, 1, 5, out.macd.macdWidth);
      if (hasOwn.call(validSubLineStyles, src.macd.macdStyle)) out.macd.macdStyle = src.macd.macdStyle;
      out.macd.signalColor = pickCol(src.macd.signalColor, out.macd.signalColor);
      out.macd.signalWidth = clampF(src.macd.signalWidth, 1, 5, out.macd.signalWidth);
      if (hasOwn.call(validSubLineStyles, src.macd.signalStyle)) out.macd.signalStyle = src.macd.signalStyle;
      out.macd.histUpColor = pickCol(src.macd.histUpColor, out.macd.histUpColor);
      out.macd.histDownColor = pickCol(src.macd.histDownColor, out.macd.histDownColor);
    }
    if (src.stoch && typeof src.stoch === "object") {
      out.stoch.k = clampP(src.stoch.k, 2, 100, out.stoch.k);
      out.stoch.smoothK = clampP(src.stoch.smoothK, 1, 30, out.stoch.smoothK);
      out.stoch.d = clampP(src.stoch.d, 1, 30, out.stoch.d);
      out.stoch.kColor = pickCol(src.stoch.kColor, out.stoch.kColor);
      out.stoch.dColor = pickCol(src.stoch.dColor, out.stoch.dColor);
      out.stoch.lineWidth = clampF(src.stoch.lineWidth, 1, 5, out.stoch.lineWidth);
      if (hasOwn.call(validSubLineStyles, src.stoch.lineStyle)) out.stoch.lineStyle = src.stoch.lineStyle;
      out.stoch.ob = clampP(src.stoch.ob, 50, 95, out.stoch.ob);
      out.stoch.os = clampP(src.stoch.os, 5, 50, out.stoch.os);
    }
    return out;
  }

  function sanitizeIndTemplates(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (let i = 0; i < raw.length && out.length < MAX_IND_TEMPLATES; i += 1) {
      const it = raw[i];
      if (!it || typeof it !== "object") continue;
      const id = String(it.id || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 20);
      const name = String(it.name || "").trim().slice(0, 24);
      if (!id || !name) continue;
      const active = {};
      const keys = Object.keys(state.indicators);
      const srcAct = it.active && typeof it.active === "object" ? it.active : {};
      for (let j = 0; j < keys.length; j += 1) active[keys[j]] = Boolean(srcAct[keys[j]]);
      out.push({ id: id, name: name, active: active, cfg: sanitizeIndCfg(it.cfg) });
    }
    return out;
  }

  function applyIndicatorPayload(obj) {
    if (!obj || typeof obj !== "object") return;
    const activeSrc = obj.active && typeof obj.active === "object" ? obj.active : obj;
    const keys = Object.keys(state.indicators);
    for (let i = 0; i < keys.length; i += 1) {
      if (typeof activeSrc[keys[i]] === "boolean") state.indicators[keys[i]] = activeSrc[keys[i]];
    }
    if (obj.cfg && typeof obj.cfg === "object") {
      state.indCfg = sanitizeIndCfg(obj.cfg);
    }
    if (Array.isArray(obj.tpls)) {
      state.indTemplates = sanitizeIndTemplates(obj.tpls);
    }
  }

  function loadIndicators() {
    try {
      const raw = window.localStorage.getItem(IND_KEY);
      if (!raw) return;
      applyIndicatorPayload(JSON.parse(raw));
    } catch (_) {}
  }

  function saveIndicators(skipCloud) {
    const payload = { active: state.indicators, cfg: state.indCfg, tpls: state.indTemplates };
    try {
      window.localStorage.setItem(IND_KEY, JSON.stringify(payload));
    } catch (_) {}
    if (!skipCloud && state.authUI) {
      state.authUI.onIndicatorsChanged(payload);
    }
  }

  function renderIndTemplatesList() {
    if (!els.indTemplatesList) return;
    clearNode(els.indTemplatesList);
    for (let i = 0; i < state.indTemplates.length; i += 1) {
      const tpl = state.indTemplates[i];
      const row = document.createElement("div");
      row.className = "ind-tpl-row";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dd-item";
      btn.textContent = tpl.name;
      btn.addEventListener("click", function () {
        const keys = Object.keys(state.indicators);
        for (let k = 0; k < keys.length; k += 1) state.indicators[keys[k]] = Boolean(tpl.active[keys[k]]);
        state.indCfg = sanitizeIndCfg(tpl.cfg);
        saveIndicators();
        syncIndicatorCheckboxes();
        updateIndicatorLabels();
        refreshMainSeriesForStrategy();
        renderIndicators(getDisplayedCandles());
      });
      row.appendChild(btn);

      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "wl-rm-btn";
      rm.textContent = "×";
      rm.title = tr().deleteBtn || "Delete";
      rm.addEventListener("click", function (ev) {
        ev.stopPropagation();
        state.indTemplates = state.indTemplates.filter(function (x) { return x.id !== tpl.id; });
        saveIndicators();
        renderIndTemplatesList();
      });
      row.appendChild(rm);
      els.indTemplatesList.appendChild(row);
    }
  }

  function applyIndPreset(presetName) {
    const keys = Object.keys(state.indicators);
    for (let i = 0; i < keys.length; i += 1) state.indicators[keys[i]] = false;
    if (presetName === "trend") {
      state.indicators.volume = true;
      state.indicators.ema20 = true;
      state.indicators.ema50 = true;
      state.indicators.supertrend = true;
    } else if (presetName === "momentum") {
      state.indicators.volume = true;
      state.indicators.rsi = true;
      state.indicators.macd = true;
      state.indicators.vwap = true;
    }
    saveIndicators();
    syncIndicatorCheckboxes();
    updateIndicatorLabels();
    refreshMainSeriesForStrategy();
    renderIndicators(getDisplayedCandles());
  }

  function getDisplayedCandles() {
    if (state.replay.active && !state.replay.picking && state.replay.fullCandles.length) {
      return state.replay.fullCandles.slice(0, state.replay.idx + 1);
    }
    return state.currentCandles;
  }

  function updateIndicatorLabels() {
    const c = state.indCfg;
    const isAr = state.lang !== "en";
    const labels = {
      sd_nawaf: isAr ? "العرض والطلب | Nawaf" : "Supply & Demand | Nawaf",
      ema20: (isAr ? "متوسط " : "") + (c.ema20.maType || "EMA") + " " + c.ema20.period,
      ema50: (isAr ? "متوسط " : "") + (c.ema50.maType || "EMA") + " " + c.ema50.period,
      ema200: (isAr ? "متوسط " : "") + (c.ema200.maType || "EMA") + " " + c.ema200.period,
      sma20: (isAr ? "متوسط " : "") + (c.sma20.maType || "SMA") + " " + c.sma20.period,
      bb: (isAr ? "بولنجر باند " : "Bollinger ") + "(" + c.bb.period + ", " + c.bb.mult + ")",
      vwap: (isAr ? "متوسط الحجم VWAP " : "VWAP ") + "(" + c.vwap.period + ")",
      ichimoku: (isAr ? "سحابة إيشيموكو " : "Ichimoku ") + "(" + c.ichimoku.conv + "," + c.ichimoku.base + "," + c.ichimoku.spanB + ")",
      supertrend: (isAr ? "سوبر ترند " : "SuperTrend ") + "(" + c.supertrend.period + ", " + c.supertrend.mult + ")",
      vpvr: (isAr ? "ملف الحجم السعري VPVR " : "Volume Profile VPVR ") + "(" + c.vpvr.rows + ")",
      rsi: (isAr ? "القوة النسبية RSI " : "RSI ") + "(" + c.rsi.period + ")",
      macd: (isAr ? "الماكد MACD " : "MACD ") + "(" + c.macd.fast + "," + c.macd.slow + "," + c.macd.signal + ")",
      stoch: (isAr ? "ستوكاستيك Stoch " : "Stochastic ") + "(" + c.stoch.k + "," + c.stoch.smoothK + "," + c.stoch.d + ")",
      atr: (isAr ? "التذبذب ATR " : "ATR ") + "(" + c.atr.period + ")",
    };
    const keys = Object.keys(labels);
    for (let i = 0; i < keys.length; i += 1) {
      const node = els.indicatorsMenu ? els.indicatorsMenu.querySelector('[data-ind-label="' + keys[i] + '"]') : null;
      if (node) node.textContent = labels[keys[i]];
    }
    if (els.rsiPaneTag && !els.rsiPaneTag.querySelector(".ind-legend-pill")) els.rsiPaneTag.textContent = "RSI (" + c.rsi.period + ")";
    if (els.macdPaneTag && !els.macdPaneTag.querySelector(".ind-legend-pill")) els.macdPaneTag.textContent = "MACD (" + c.macd.fast + ", " + c.macd.slow + ", " + c.macd.signal + ")";
    if (els.stochPaneTag && !els.stochPaneTag.querySelector(".ind-legend-pill")) els.stochPaneTag.textContent = "Stoch (" + c.stoch.k + ", " + c.stoch.smoothK + ", " + c.stoch.d + ")";
    if (els.atrPaneTag && !els.atrPaneTag.querySelector(".ind-legend-pill")) els.atrPaneTag.textContent = "ATR (" + c.atr.period + ")";
  }

  function renderIndCfgPanel(key, panelEl) {
    if (!panelEl || !state.indCfg[key]) return;
    const t = tr();
    const cfg = state.indCfg[key];
    clearNode(panelEl);

    const commitCfg = function (refreshBars) {
      state.indCfg[key] = cfg;
      state.indCfg = sanitizeIndCfg(state.indCfg);
      Object.assign(cfg, state.indCfg[key]);
      state.indCfg[key] = cfg;
      state.indicators[key] = true;
      saveIndicators();
      syncIndicatorCheckboxes();
      updateIndicatorLabels();
      if (refreshBars) refreshMainSeriesForStrategy();
      renderIndicators(getDisplayedCandles());
    };

    const makeColorPill = function (field) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cp-pill-btn cp-pill-ind";
      btn.dataset.indColorField = field;
      const checker = document.createElement("span");
      checker.className = "cp-pill-checker";
      const fill = document.createElement("span");
      fill.className = "cp-pill-fill";
      checker.appendChild(fill);
      const hexSp = document.createElement("span");
      hexSp.className = "cp-pill-hex";
      const alphaSp = document.createElement("span");
      alphaSp.className = "cp-pill-alpha num";
      btn.appendChild(checker);
      btn.appendChild(hexSp);
      btn.appendChild(alphaSp);
      if (window.ZGColorPicker) {
        window.ZGColorPicker.updatePill(btn, cfg[field] || "#2962ff");
      }
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        if (!window.ZGColorPicker) return;
        window.ZGColorPicker.open(btn, {
          color: cfg[field] || "#2962ff",
          showAlpha: true,
          onChange: function (res) {
            cfg[field] = res.css;
            window.ZGColorPicker.updatePill(btn, res.css);
            commitCfg(key === "sd_nawaf");
          },
        });
      });
      return btn;
    };

    const addNum = function (field, labelText, min, max, step, parentEl) {
      const wrap = document.createElement("label");
      wrap.className = "ind-cfg-field";
      const sp = document.createElement("span");
      sp.textContent = labelText;
      const inp = document.createElement("input");
      inp.type = "number";
      inp.className = "ind-cfg-num";
      inp.min = String(min);
      inp.max = String(max);
      inp.step = String(step || 1);
      inp.value = String(cfg[field]);
      inp.addEventListener("change", function () {
        const val = Number(inp.value);
        if (!Number.isFinite(val)) return;
        cfg[field] = step && step < 1 ? Math.max(min, Math.min(max, Number(val.toFixed(2)))) : Math.max(min, Math.min(max, Math.round(val)));
        commitCfg(key === "sd_nawaf");
        inp.value = String(state.indCfg[key][field]);
      });
      wrap.appendChild(sp);
      wrap.appendChild(inp);
      (parentEl || panelEl).appendChild(wrap);
    };

    const addColor = function (field, labelText, parentEl) {
      const wrap = document.createElement("div");
      wrap.className = "ind-cfg-field";
      const sp = document.createElement("span");
      sp.textContent = labelText || t.indColorLbl || "Color";
      wrap.appendChild(sp);
      wrap.appendChild(makeColorPill(field));
      (parentEl || panelEl).appendChild(wrap);
    };

    const addSelect = function (field, labelText, options, parentEl) {
      const wrap = document.createElement("label");
      wrap.className = "ind-cfg-field";
      const sp = document.createElement("span");
      sp.textContent = labelText;
      const sel = document.createElement("select");
      sel.className = "ind-cfg-select";
      for (let i = 0; i < options.length; i += 1) {
        const opt = document.createElement("option");
        opt.value = options[i].v;
        opt.textContent = options[i].l;
        if (cfg[field] === options[i].v) opt.selected = true;
        sel.appendChild(opt);
      }
      sel.addEventListener("change", function () {
        cfg[field] = sel.value;
        commitCfg(key === "sd_nawaf");
      });
      wrap.appendChild(sp);
      wrap.appendChild(sel);
      (parentEl || panelEl).appendChild(wrap);
    };

    const addRange = function (field, labelText, min, max, step, unit, parentEl) {
      const wrap = document.createElement("label");
      wrap.className = "sd-size-wrap";
      const sp = document.createElement("span");
      sp.textContent = labelText;
      const inp = document.createElement("input");
      inp.type = "range";
      inp.className = "sd-size-range";
      inp.min = String(min);
      inp.max = String(max);
      inp.step = String(step);
      inp.value = String(cfg[field]);
      const valEl = document.createElement("span");
      valEl.className = "sd-size-val num";
      valEl.textContent = String(cfg[field]) + (unit || "");
      inp.addEventListener("input", function () {
        const v = Number(inp.value);
        if (!Number.isFinite(v)) return;
        cfg[field] = Number(v.toFixed(1));
        valEl.textContent = String(cfg[field]) + (unit || "");
        commitCfg(key === "sd_nawaf");
      });
      wrap.appendChild(sp);
      wrap.appendChild(inp);
      wrap.appendChild(valEl);
      (parentEl || panelEl).appendChild(wrap);
    };

    if (key === "sd_nawaf") {
      const stack = document.createElement("div");
      stack.className = "sd-cfg-stack";

      const makeItemCard = function (toggleField, titleText, colorField, buildControls) {
        const card = document.createElement("div");
        card.className = "sd-cfg-card" + (cfg[toggleField] === false ? " is-off" : "");
        const head = document.createElement("div");
        head.className = "sd-cfg-head";

        const lbl = document.createElement("label");
        lbl.className = "sd-cfg-toggle";
        const chk = document.createElement("input");
        chk.type = "checkbox";
        chk.checked = cfg[toggleField] !== false;
        chk.dataset.sdToggle = toggleField;
        chk.addEventListener("change", function () {
          cfg[toggleField] = Boolean(chk.checked);
          card.classList.toggle("is-off", !cfg[toggleField]);
          commitCfg(true);
        });
        const ttl = document.createElement("span");
        ttl.textContent = titleText;
        lbl.appendChild(chk);
        lbl.appendChild(ttl);
        head.appendChild(lbl);
        head.appendChild(makeColorPill(colorField));
        card.appendChild(head);

        if (typeof buildControls === "function") {
          const ctrls = document.createElement("div");
          ctrls.className = "sd-cfg-controls";
          buildControls(ctrls);
          card.appendChild(ctrls);
        }
        stack.appendChild(card);
      };

      const isArMa = state.lang !== "en";
      const maTypeOpts = [
        { v: "EMA", l: "EMA" },
        { v: "SMA", l: "SMA" },
        { v: "WMA", l: "WMA" },
        { v: "SMMA", l: "SMMA (RMA)" },
      ];
      const maSourceOpts = [
        { v: "close", l: isArMa ? "الإغلاق" : "Close" },
        { v: "open", l: isArMa ? "الافتتاح" : "Open" },
        { v: "high", l: isArMa ? "الأعلى" : "High" },
        { v: "low", l: isArMa ? "الأدنى" : "Low" },
        { v: "hl2", l: "HL2" },
        { v: "hlc3", l: "HLC3" },
        { v: "ohlc4", l: "OHLC4" },
      ];
      const maSmoothOpts = [
        { v: "none", l: isArMa ? "بدون" : "None" },
        { v: "SMA", l: "SMA" },
        { v: "EMA", l: "EMA" },
        { v: "WMA", l: "WMA" },
        { v: "SMMA", l: "SMMA" },
      ];

      // 1) Moving Average — full TradingView settings (method, period, source, offset, dotted/dashed/circles/area, 1px default)
      makeItemCard("showMa", t.sdMaColorLbl || "المتوسط المتحرك", "maColor", function (ctrls) {
        addSelect("maType", isArMa ? "النوع" : "Method", maTypeOpts, ctrls);
        addNum("maPeriod", t.indPeriodLbl || (isArMa ? "الطول" : "Length"), 2, 200, 1, ctrls);
        addSelect("maSource", isArMa ? "المصدر" : "Source", maSourceOpts, ctrls);
        addNum("maOffset", isArMa ? "الإزاحة" : "Offset", -100, 100, 1, ctrls);
        addSelect("maStyle", t.sdMaStyleLbl || (isArMa ? "الشكل" : "Style"), [
          { v: "line", l: isArMa ? "خط متصل" : "Line" },
          { v: "dotted", l: isArMa ? "منقط" : "Dotted" },
          { v: "dashed", l: isArMa ? "متقطع" : "Dashed" },
          { v: "large_dashed", l: isArMa ? "متقطع طويل" : "Large Dashed" },
          { v: "circles", l: t.sdOptCircles || (isArMa ? "دوائر" : "Circles") },
          { v: "area", l: t.sdOptArea || (isArMa ? "مساحة" : "Area") },
        ], ctrls);
        addRange("maWidth", t.sdMaWidthLbl || (isArMa ? "السمك" : "Width"), 1, 5, 0.5, "px", ctrls);
        addSelect("maSmoothType", isArMa ? "تنعيم" : "Smoothing", maSmoothOpts, ctrls);
        addNum("maSmoothPeriod", isArMa ? "طول التنعيم" : "Smooth Len", 2, 200, 1, ctrls);
      });

      // 2) Base Candle — independent toggle + style + dot size slider + HEX/opacity
      makeItemCard("showBase", t.sdBaseColorLbl || "شمعة البيس", "baseColor", function (ctrls) {
        addSelect("baseStyle", t.sdMaStyleLbl || "الشكل", [
          { v: "circles", l: t.sdOptCircles || "دوائر" },
          { v: "line", l: t.sdOptBaseLine || "خطي" },
        ], ctrls);
        addRange("baseSize", t.sdBaseSizeLbl || "حجم النقطة", 1, 8, 0.5, "px", ctrls);
      });

      // 3) Bullish Engulfing — independent toggle + HEX/opacity
      makeItemCard("showBull", t.sdBullColorLbl || "ابتلاع صاعد", "bullColor");

      // 4) Bearish Engulfing — independent toggle + HEX/opacity
      makeItemCard("showBear", t.sdBearColorLbl || "ابتلاع هابط", "bearColor");

      panelEl.appendChild(stack);
    } else if (key === "ema20" || key === "ema50" || key === "ema200" || key === "sma20") {
      const isArMa = state.lang !== "en";
      const stack = document.createElement("div");
      stack.className = "sd-cfg-stack";

      const addCheck = function (field, labelText, parentEl) {
        const lbl = document.createElement("label");
        lbl.className = "sd-cfg-toggle";
        const chk = document.createElement("input");
        chk.type = "checkbox";
        chk.checked = Boolean(cfg[field]);
        chk.addEventListener("change", function () {
          cfg[field] = Boolean(chk.checked);
          commitCfg(false);
        });
        const sp = document.createElement("span");
        sp.textContent = labelText;
        lbl.appendChild(chk);
        lbl.appendChild(sp);
        (parentEl || panelEl).appendChild(lbl);
      };

      // Card 1: Inputs (المدخلات — exact TradingView MA Inputs)
      const inCard = document.createElement("div");
      inCard.className = "sd-cfg-card";
      const inHead = document.createElement("div");
      inHead.className = "sd-cfg-head";
      const inTitle = document.createElement("span");
      inTitle.style.fontWeight = "600";
      inTitle.style.fontSize = "11px";
      inTitle.textContent = isArMa ? "المدخلات" : "Inputs";
      inHead.appendChild(inTitle);
      inCard.appendChild(inHead);
      const inCtrls = document.createElement("div");
      inCtrls.className = "sd-cfg-controls";
      addSelect("maType", isArMa ? "النوع" : "Method", [
        { v: "EMA", l: "EMA" },
        { v: "SMA", l: "SMA" },
        { v: "WMA", l: "WMA" },
        { v: "SMMA", l: "SMMA (RMA)" },
      ], inCtrls);
      addNum("period", isArMa ? "الطول" : "Length", 2, 400, 1, inCtrls);
      addSelect("source", isArMa ? "المصدر" : "Source", [
        { v: "close", l: isArMa ? "الإغلاق" : "Close" },
        { v: "open", l: isArMa ? "الافتتاح" : "Open" },
        { v: "high", l: isArMa ? "الأعلى" : "High" },
        { v: "low", l: isArMa ? "الأدنى" : "Low" },
        { v: "hl2", l: "HL2" },
        { v: "hlc3", l: "HLC3" },
        { v: "ohlc4", l: "OHLC4" },
      ], inCtrls);
      addNum("offset", isArMa ? "الإزاحة" : "Offset", -100, 100, 1, inCtrls);
      addSelect("smoothType", isArMa ? "التنعيم" : "Smoothing", [
        { v: "none", l: isArMa ? "بدون" : "None" },
        { v: "SMA", l: "SMA" },
        { v: "EMA", l: "EMA" },
        { v: "WMA", l: "WMA" },
        { v: "SMMA", l: "SMMA" },
      ], inCtrls);
      addNum("smoothPeriod", isArMa ? "طول التنعيم" : "Smooth Len", 2, 200, 1, inCtrls);
      inCard.appendChild(inCtrls);
      stack.appendChild(inCard);

      // Card 2: Style (النمط — exact TradingView MA Style: Color+Opacity, Dotted/Dashed/Solid/Circles, 1px default width, Price Line, Axis Label)
      const stCard = document.createElement("div");
      stCard.className = "sd-cfg-card";
      const stHead = document.createElement("div");
      stHead.className = "sd-cfg-head";
      const stTitle = document.createElement("span");
      stTitle.style.fontWeight = "600";
      stTitle.style.fontSize = "11px";
      stTitle.textContent = isArMa ? "النمط" : "Style";
      stHead.appendChild(stTitle);
      stHead.appendChild(makeColorPill("color"));
      stCard.appendChild(stHead);
      const stCtrls = document.createElement("div");
      stCtrls.className = "sd-cfg-controls";
      addSelect("lineStyle", isArMa ? "شكل الخط" : "Line Style", [
        { v: "solid", l: isArMa ? "خط متصل" : "Solid" },
        { v: "dotted", l: isArMa ? "منقط" : "Dotted" },
        { v: "dashed", l: isArMa ? "متقطع" : "Dashed" },
        { v: "large_dashed", l: isArMa ? "متقطع طويل" : "Large Dashed" },
        { v: "circles", l: isArMa ? "دوائر" : "Circles" },
      ], stCtrls);
      addRange("lineWidth", isArMa ? "السمك" : "Width", 1, 5, 0.5, "px", stCtrls);
      addCheck("priceLine", isArMa ? "خط السعر" : "Price Line", stCtrls);
      addCheck("lastValue", isArMa ? "قيمة المحور" : "Axis Value", stCtrls);
      stCard.appendChild(stCtrls);
      stack.appendChild(stCard);

      panelEl.appendChild(stack);
    } else if (key === "vwap") {
      addNum("period", t.indPeriodLbl || "Period", 2, 400, 1);
      addColor("color");
    } else if (key === "rsi" || key === "atr") {
      const isArSub = state.lang !== "en";
      const stack = document.createElement("div");
      stack.className = "sd-cfg-stack";
      const lineOpts = [
        { v: "solid", l: isArSub ? "خط متصل" : "Solid" },
        { v: "dotted", l: isArSub ? "منقط" : "Dotted" },
        { v: "dashed", l: isArSub ? "متقطع" : "Dashed" },
        { v: "large_dashed", l: isArSub ? "متقطع طويل" : "Large Dashed" },
      ];
      const card = document.createElement("div");
      card.className = "sd-cfg-card";
      const head = document.createElement("div");
      head.className = "sd-cfg-head";
      const ttl = document.createElement("span");
      ttl.style.fontWeight = "600";
      ttl.style.fontSize = "11px";
      ttl.textContent = key === "rsi" ? (isArSub ? "إعدادات RSI" : "RSI Style & Inputs") : (isArSub ? "إعدادات ATR" : "ATR Style & Inputs");
      head.appendChild(ttl);
      head.appendChild(makeColorPill("color"));
      card.appendChild(head);
      const ctrls = document.createElement("div");
      ctrls.className = "sd-cfg-controls";
      addNum("period", isArSub ? "الطول" : "Length", 2, 400, 1, ctrls);
      addSelect("lineStyle", isArSub ? "شكل الخط" : "Line Style", lineOpts, ctrls);
      addRange("lineWidth", isArSub ? "السمك" : "Width", 1, 5, 0.5, "px", ctrls);
      if (key === "rsi") {
        addNum("ob", isArSub ? "تشبع شرائي" : "Upper", 50, 95, 1, ctrls);
        addColor("obColor", isArSub ? "لون العلوي" : "Upper Col", ctrls);
        addNum("os", isArSub ? "تشبع بيعي" : "Lower", 5, 50, 1, ctrls);
        addColor("osColor", isArSub ? "لون السفلي" : "Lower Col", ctrls);
      }
      card.appendChild(ctrls);
      stack.appendChild(card);
      panelEl.appendChild(stack);
    } else if (key === "bb") {
      addNum("period", t.indPeriodLbl || "Period", 2, 200, 1);
      addNum("mult", t.indMultLbl || "Mult", 0.5, 5, 0.1);
      addColor("color");
    } else if (key === "ichimoku") {
      addNum("conv", "Tenkan", 2, 100, 1);
      addNum("base", "Kijun", 3, 200, 1);
      addNum("spanB", "SpanB", 4, 300, 1);
    } else if (key === "supertrend") {
      addNum("period", t.indPeriodLbl || "Period", 2, 100, 1);
      addNum("mult", t.indMultLbl || "Mult", 0.5, 10, 0.25);
    } else if (key === "vpvr") {
      addNum("rows", t.indRowsLbl || "Rows", 10, 60, 2);
    } else if (key === "macd") {
      const isArSub = state.lang !== "en";
      const stack = document.createElement("div");
      stack.className = "sd-cfg-stack";
      const lineOpts = [
        { v: "solid", l: isArSub ? "خط متصل" : "Solid" },
        { v: "dotted", l: isArSub ? "منقط" : "Dotted" },
        { v: "dashed", l: isArSub ? "متقطع" : "Dashed" },
        { v: "large_dashed", l: isArSub ? "متقطع طويل" : "Large Dashed" },
      ];
      const inCard = document.createElement("div");
      inCard.className = "sd-cfg-card";
      const inCtrls = document.createElement("div");
      inCtrls.className = "sd-cfg-controls";
      addNum("fast", isArSub ? "سريع" : "Fast", 2, 100, 1, inCtrls);
      addNum("slow", isArSub ? "بطيء" : "Slow", 3, 200, 1, inCtrls);
      addNum("signal", isArSub ? "الإشارة" : "Signal", 2, 100, 1, inCtrls);
      inCard.appendChild(inCtrls);
      stack.appendChild(inCard);

      const stCard = document.createElement("div");
      stCard.className = "sd-cfg-card";
      const stCtrls = document.createElement("div");
      stCtrls.className = "sd-cfg-controls";
      addColor("macdColor", "MACD", stCtrls);
      addSelect("macdStyle", isArSub ? "الشكل" : "Style", lineOpts, stCtrls);
      addRange("macdWidth", isArSub ? "سمك MACD" : "MACD Width", 1, 5, 0.5, "px", stCtrls);
      addColor("signalColor", isArSub ? "الإشارة" : "Signal", stCtrls);
      addSelect("signalStyle", isArSub ? "الشكل" : "Style", lineOpts, stCtrls);
      addRange("signalWidth", isArSub ? "سمك الإشارة" : "Sig Width", 1, 5, 0.5, "px", stCtrls);
      addColor("histUpColor", isArSub ? "أعمدة صاعدة" : "Hist Up", stCtrls);
      addColor("histDownColor", isArSub ? "أعمدة هابطة" : "Hist Down", stCtrls);
      stCard.appendChild(stCtrls);
      stack.appendChild(stCard);
      panelEl.appendChild(stack);
    } else if (key === "stoch") {
      const isArSub = state.lang !== "en";
      const stack = document.createElement("div");
      stack.className = "sd-cfg-stack";
      const lineOpts = [
        { v: "solid", l: isArSub ? "خط متصل" : "Solid" },
        { v: "dotted", l: isArSub ? "منقط" : "Dotted" },
        { v: "dashed", l: isArSub ? "متقطع" : "Dashed" },
      ];
      const card = document.createElement("div");
      card.className = "sd-cfg-card";
      const ctrls = document.createElement("div");
      ctrls.className = "sd-cfg-controls";
      addNum("k", "%K", 2, 100, 1, ctrls);
      addNum("smoothK", isArSub ? "تنعيم" : "Smooth", 1, 30, 1, ctrls);
      addNum("d", "%D", 1, 30, 1, ctrls);
      addColor("kColor", "%K", ctrls);
      addColor("dColor", "%D", ctrls);
      addSelect("lineStyle", isArSub ? "الشكل" : "Style", lineOpts, ctrls);
      addRange("lineWidth", isArSub ? "السمك" : "Width", 1, 5, 0.5, "px", ctrls);
      addNum("ob", isArSub ? "علوي" : "Upper", 50, 95, 1, ctrls);
      addNum("os", isArSub ? "سفلي" : "Lower", 5, 50, 1, ctrls);
      card.appendChild(ctrls);
      stack.appendChild(card);
      panelEl.appendChild(stack);
    }
  }

  // Custom Watchlists (multiple named lists synced to localStorage + Cloud Firestore)
  function sanitizeCustomWatchlists(raw) {
    const arr = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.lists) ? raw.lists : []);
    const out = [];
    const seenIds = new Set();
    for (let i = 0; i < arr.length && out.length < MAX_CUSTOM_WLS; i += 1) {
      const item = arr[i];
      if (!item || typeof item !== "object") continue;
      const id = String(item.id || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 24);
      const name = String(item.name || "").trim().slice(0, 32);
      if (!id || !name || seenIds.has(id)) continue;
      seenIds.add(id);
      const syms = [];
      const seenSyms = new Set();
      const rawSyms = Array.isArray(item.symbols) ? item.symbols : [];
      for (let j = 0; j < rawSyms.length && syms.length < MAX_CUSTOM_WL_SYMS; j += 1) {
        const s = String(rawSyms[j] || "").trim().toUpperCase();
        if (SAFE_SYM.test(s) && !seenSyms.has(s)) {
          seenSyms.add(s);
          syms.push(s);
        }
      }
      out.push({ id: id, name: name, symbols: syms });
    }
    return out;
  }

  function loadCustomWatchlists() {
    try {
      const raw = window.localStorage.getItem(CUSTOM_WL_KEY);
      if (raw) state.customWatchlists = sanitizeCustomWatchlists(JSON.parse(raw));
    } catch (_) {}
  }

  function saveCustomWatchlists(skipCloud) {
    const payload = { lists: state.customWatchlists };
    try {
      window.localStorage.setItem(CUSTOM_WL_KEY, JSON.stringify(payload));
    } catch (_) {}
    if (!skipCloud && state.authUI) {
      state.authUI.onWatchlistsChanged(payload);
    }
  }

  function getActiveCustomWatchlist() {
    if (String(state.wlTab || "").indexOf("custom:") !== 0) return null;
    const id = state.wlTab.slice(7);
    return state.customWatchlists.find(function (w) { return w.id === id; }) || null;
  }

  function renderCustomWatchlistsMenu() {
    if (!els.customWlMenuList) return;
    clearNode(els.customWlMenuList);
    if (!state.customWatchlists.length) {
      const empty = document.createElement("div");
      empty.className = "dd-section";
      empty.textContent = tr().wlNoCustomYet || "—";
      els.customWlMenuList.appendChild(empty);
      return;
    }
    for (let i = 0; i < state.customWatchlists.length; i += 1) {
      const w = state.customWatchlists[i];
      const tabKey = "custom:" + w.id;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dd-item" + (state.wlTab === tabKey ? " active-soft" : "");
      btn.dataset.customWlTab = tabKey;

      const nm = document.createElement("span");
      nm.textContent = w.name + " (" + w.symbols.length + ")";
      btn.appendChild(nm);

      const chk = document.createElement("span");
      chk.className = "dd-check";
      chk.textContent = state.wlTab === tabKey ? "✓" : "";
      btn.appendChild(chk);

      els.customWlMenuList.appendChild(btn);
    }
  }

  function renderDtWatchlistPicker() {
    if (!els.dtWlAddMenu) return;
    const t = tr();
    const sym = state.selectedItem ? state.selectedItem.s : "";
    clearNode(els.dtWlAddMenu);

    const head = document.createElement("div");
    head.className = "dd-section";
    head.textContent = (t.wlAddSymTitle || "Watchlists") + (sym ? (" · " + sym) : "");
    els.dtWlAddMenu.appendChild(head);

    if (!state.customWatchlists.length) {
      const empty = document.createElement("div");
      empty.className = "dd-section";
      empty.textContent = t.wlNoCustomYet || "—";
      els.dtWlAddMenu.appendChild(empty);
    } else {
      for (let i = 0; i < state.customWatchlists.length; i += 1) {
        const w = state.customWatchlists[i];
        const lbl = document.createElement("label");
        lbl.className = "ind-item";
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = Boolean(sym && w.symbols.indexOf(sym) !== -1);
        cb.addEventListener("change", function () {
          if (!sym) return;
          toggleSymbolInWatchlist(w.id, sym, cb.checked);
        });
        const sp = document.createElement("span");
        sp.textContent = w.name + " (" + w.symbols.length + ")";
        lbl.appendChild(cb);
        lbl.appendChild(sp);
        els.dtWlAddMenu.appendChild(lbl);
      }
    }

    const sep = document.createElement("div");
    sep.className = "dd-divider";
    els.dtWlAddMenu.appendChild(sep);

    const createBtn = document.createElement("button");
    createBtn.type = "button";
    createBtn.className = "dd-item dd-item-accent";
    createBtn.textContent = t.wlNewBtn || "+ New Watchlist";
    createBtn.addEventListener("click", function () {
      closeAllDropdowns(null);
      openWlModal("create");
    });
    els.dtWlAddMenu.appendChild(createBtn);
  }

  function toggleSymbolInWatchlist(wlId, sym, addFlag) {
    const clean = String(sym || "").trim().toUpperCase();
    if (!SAFE_SYM.test(clean)) return;
    const wl = state.customWatchlists.find(function (w) { return w.id === wlId; });
    if (!wl) return;
    const idx = wl.symbols.indexOf(clean);
    if (addFlag && idx === -1 && wl.symbols.length < MAX_CUSTOM_WL_SYMS) {
      wl.symbols.push(clean);
    } else if (!addFlag && idx !== -1) {
      wl.symbols.splice(idx, 1);
    }
    saveCustomWatchlists();
    renderCustomWatchlistsMenu();
    if (state.wlTab === "custom:" + wlId) applyFilters();
  }

  function openWlModal(mode) {
    const t = tr();
    if (mode === "create" && state.customWatchlists.length >= MAX_CUSTOM_WLS) {
      if (els.wlModalMsg) {
        els.wlModalMsg.textContent = t.wlMaxReached;
        els.wlModalMsg.className = "form-msg msg-error";
      }
      return;
    }
    state.wlModalMode = mode === "rename" ? "rename" : "create";
    const activeWl = getActiveCustomWatchlist();
    if (els.wlModalTitle) {
      els.wlModalTitle.textContent = state.wlModalMode === "rename" ? t.wlModalRenameTitle : t.wlModalCreateTitle;
    }
    if (els.wlModalInput) {
      els.wlModalInput.placeholder = t.wlNamePlaceholder || "";
      els.wlModalInput.value = state.wlModalMode === "rename" && activeWl ? activeWl.name : "";
    }
    if (els.wlModalMsg) {
      els.wlModalMsg.textContent = "";
      els.wlModalMsg.className = "form-msg hidden";
    }
    if (els.wlModalBackdrop) {
      els.wlModalBackdrop.classList.remove("hidden");
      if (els.wlModalInput) {
        els.wlModalInput.focus();
        els.wlModalInput.select();
      }
    }
  }

  function closeWlModal() {
    if (els.wlModalBackdrop) els.wlModalBackdrop.classList.add("hidden");
    state.wlModalMode = null;
  }

  function syncChartPriceAlerts() {
    if (!state.drawingManager) return;
    if (!state.selectedItem) {
      state.drawingManager.setPriceAlerts([]);
      return;
    }
    const sym = String(state.selectedItem.s || "").toUpperCase();
    const list = (state.priceAlerts || []).filter(function (a) {
      return a && a.type === "price" && a.active !== false && String(a.symbol || "").toUpperCase() === sym;
    });
    state.drawingManager.setPriceAlerts(list);
  }

  function hexToRgbaSafe(hex, alpha) {
    const raw = String(hex || "").trim();
    const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(raw);
    if (m) return "rgba(" + Math.round(Number(m[1])) + "," + Math.round(Number(m[2])) + "," + Math.round(Number(m[3])) + "," + alpha + ")";
    const clean = HEX_COLOR_RE.test(raw) ? raw.slice(1) : "26a69a";
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return "rgba(" + r + "," + g + "," + b + "," + alpha + ")";
  }

  function clampInt(val, min, max, fallback) {
    const n = Math.round(Number(val));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function sanitizeChartSettings(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const out = Object.assign({}, DEFAULT_CHART_SETTINGS);
    const setColor = function (k) {
      if (CSS_COLOR_RE.test(String(src[k] || ""))) out[k] = src[k];
    };
    const setBool = function (k) {
      if (typeof src[k] === "boolean") out[k] = src[k];
    };
    const setEnum = function (k, allowed) {
      if (allowed.indexOf(src[k]) !== -1) out[k] = src[k];
    };

    if (VALID_CHART_TYPES.has(src.chartType)) out.chartType = src.chartType;
    ["upColor", "downColor", "borderUpColor", "borderDownColor", "wickUpColor", "wickDownColor",
     "lastPriceLineColor", "volUpColor", "volDownColor", "accentColor", "bgColor", "bgColor2",
     "gridColor", "crosshairColor", "axisTextColor", "axisBorderColor", "watermarkColor",
     "drawColor", "drawFillColor", "drawDemandColor", "drawSupplyColor"].forEach(setColor);

    ["borderVisible", "wickVisible", "lastPriceLine", "lastPriceLabel", "useCustomLastPriceColor",
     "highLowLines", "useCustomVolColors", "showHeadline", "showOhlc", "showBarChange",
     "showVolLegend", "showIndLegend", "legendBackdrop", "autoScale", "invertScale",
     "priceAxisBorder", "timeAxisBorder", "wheelZoom", "useCustomBg", "vertGrid", "horzGrid",
     "useCustomGrid", "crosshairMagnet", "useCustomAxis", "watermark",
     "drawStayMode", "drawExtendRight", "drawShowMidline", "drawAutoProps", "drawShowLabels",
     "showWatchlist", "showDetails", "showFinancials", "showBreadth", "showDrawBar",
     "showFavBar", "showBottomBar"].forEach(setBool);

    setEnum("lastPriceLineStyle", ["solid", "dashed", "dotted"]);
    setEnum("scalePos", ["right", "left", "both"]);
    setEnum("pricePrecision", ["auto", "2", "3", "4"]);
    setEnum("bgType", ["solid", "gradient"]);
    setEnum("gridStyle", ["solid", "dashed", "dotted"]);
    setEnum("crosshairMode", ["normal", "magnet", "hidden"]);
    setEnum("crosshairStyle", ["solid", "dashed", "dotted"]);
    setEnum("panelRadius", ["sharp", "balanced", "soft"]);
    setEnum("uiDensity", ["compact", "standard", "spacious"]);
    setEnum("drawLineStyle", ["solid", "dashed", "dotted"]);
    setEnum("drawMagnetMode", ["off", "weak", "strong"]);
    setEnum("drawSyncScope", ["all", "tf"]);
    setEnum("drawLabelStyle", ["pill", "clean", "outlined"]);
    setEnum("drawLabelPos", ["left", "center", "right"]);
    setEnum("drawFibMode", ["multi", "single"]);

    if (VALID_PRICE_MODES.has(src.priceMode)) out.priceMode = src.priceMode;
    // Sync legacy crosshairMagnet boolean with crosshairMode
    if (src.crosshairMode === undefined && typeof src.crosshairMagnet === "boolean") {
      out.crosshairMode = src.crosshairMagnet ? "magnet" : "normal";
    }
    out.crosshairMagnet = out.crosshairMode === "magnet";

    out.lineWidth = clampInt(src.lineWidth, 1, 4, DEFAULT_CHART_SETTINGS.lineWidth);
    out.areaOpacity = clampInt(src.areaOpacity, 5, 70, DEFAULT_CHART_SETTINGS.areaOpacity);
    out.volHeight = clampInt(src.volHeight, 8, 35, DEFAULT_CHART_SETTINGS.volHeight);
    out.legendFontSize = clampInt(src.legendFontSize, 10, 16, DEFAULT_CHART_SETTINGS.legendFontSize);
    out.rightOffset = clampInt(src.rightOffset, 0, 60, DEFAULT_CHART_SETTINGS.rightOffset);
    out.marginTop = clampInt(src.marginTop, 0, 45, DEFAULT_CHART_SETTINGS.marginTop);
    out.marginBottom = clampInt(src.marginBottom, 0, 45, DEFAULT_CHART_SETTINGS.marginBottom);
    out.barSpacing = clampInt(src.barSpacing, 2, 28, DEFAULT_CHART_SETTINGS.barSpacing);
    out.watermarkSize = clampInt(src.watermarkSize, 20, 84, DEFAULT_CHART_SETTINGS.watermarkSize);
    out.chartFontSize = clampInt(src.chartFontSize, 10, 16, DEFAULT_CHART_SETTINGS.chartFontSize);
    out.drawWidth = clampInt(src.drawWidth, 1, 5, DEFAULT_CHART_SETTINGS.drawWidth);
    out.drawMagnetRadius = clampInt(src.drawMagnetRadius, 6, 56, DEFAULT_CHART_SETTINGS.drawMagnetRadius);
    out.drawHandleSize = clampInt(src.drawHandleSize, 3, 9, DEFAULT_CHART_SETTINGS.drawHandleSize);
    out.drawFontSize = clampInt(src.drawFontSize, 9, 24, DEFAULT_CHART_SETTINGS.drawFontSize);

    const uiSc = Number(src.uiScale);
    if (VALID_UI_SCALES.indexOf(uiSc) !== -1) out.uiScale = uiSc;
    const cap = Number(src.riskCapital);
    if (Number.isFinite(cap) && cap >= 100 && cap <= 100000000) out.riskCapital = Math.round(cap);
    const rp = Number(src.riskPct);
    if (Number.isFinite(rp) && rp >= 0.1 && rp <= 50) out.riskPct = Number(rp.toFixed(2));
    if (src.riskMode === "amount" || src.riskMode === "pct") out.riskMode = src.riskMode;
    const ra = Number(src.riskAmount);
    if (Number.isFinite(ra) && ra >= 1 && ra <= 100000000) {
      out.riskAmount = Number(ra.toFixed(2));
    } else {
      out.riskAmount = Math.max(1, Math.round(out.riskCapital * (out.riskPct / 100)));
    }
    const drr = Number(src.defaultRR);
    if (Number.isFinite(drr) && drr >= 0.1 && drr <= 50) out.defaultRR = Number(drr.toFixed(2));

    if (Array.isArray(src.favTools)) {
      const cleanTools = [];
      for (let i = 0; i < src.favTools.length && cleanTools.length < 10; i += 1) {
        const tid = String(src.favTools[i] || "");
        if (TOOL_SPEC_BY_ID[tid] && TOOL_SPEC_BY_ID[tid].kind === "tool" && tid !== "cursor" && cleanTools.indexOf(tid) === -1) {
          cleanTools.push(tid);
        }
      }
      out.favTools = cleanTools;
    }
    if (Array.isArray(src.drawTemplates)) {
      const cleanTpls = [];
      for (let i = 0; i < src.drawTemplates.length && cleanTpls.length < MAX_DRAW_TEMPLATES; i += 1) {
        const it = src.drawTemplates[i];
        if (!it || typeof it !== "object") continue;
        const id = String(it.id || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 24);
        const name = String(it.name || "").trim().slice(0, 28);
        if (!id || !name) continue;
        const clean = { id: id, name: name };
        if (HEX_COLOR_RE.test(String(it.color || ""))) clean.color = it.color;
        if (it.width !== undefined) clean.width = clampInt(it.width, 1, 6, 2);
        if (it.lineStyle === "solid" || it.lineStyle === "dashed" || it.lineStyle === "dotted") clean.lineStyle = it.lineStyle;
        if (typeof it.opacity === "number" && Number.isFinite(it.opacity)) clean.opacity = Math.max(0.1, Math.min(1, Number(it.opacity.toFixed(2))));
        if (typeof it.fillEnabled === "boolean") clean.fillEnabled = it.fillEnabled;
        if (HEX_COLOR_RE.test(String(it.fillColor || ""))) clean.fillColor = it.fillColor;
        if (typeof it.fillOpacity === "number" && Number.isFinite(it.fillOpacity)) clean.fillOpacity = Math.max(0, Math.min(0.85, Number(it.fillOpacity.toFixed(2))));
        if (typeof it.extendRight === "boolean") clean.extendRight = it.extendRight;
        if (typeof it.extendLeft === "boolean") clean.extendLeft = it.extendLeft;
        if (typeof it.showMidline === "boolean") clean.showMidline = it.showMidline;
        if (typeof it.showLabel === "boolean") clean.showLabel = it.showLabel;
        if (typeof it.labelText === "string" && it.labelText.trim()) clean.labelText = it.labelText.trim().slice(0, 48);
        if (it.fontSize !== undefined) clean.fontSize = clampInt(it.fontSize, 9, 28, 12);
        if (Array.isArray(it.fibLevels) && it.fibLevels.length) {
          clean.fibLevels = it.fibLevels.map(Number).filter(function (v) { return Number.isFinite(v) && v >= -5 && v <= 10; }).slice(0, 16);
        }
        if (typeof it.reverseFib === "boolean") clean.reverseFib = it.reverseFib;
        if (it.syncScope === "all" || it.syncScope === "tf" || it.syncScope === "custom") clean.syncScope = it.syncScope;
        cleanTpls.push(clean);
      }
      out.drawTemplates = cleanTpls;
    }
    return out;
  }

  function applyWorkspaceUiPrefs() {
    const cs = state.chartSettings;
    const root = document.documentElement;
    const isDefaultBlueAcc = !cs.accentColor || String(cs.accentColor).toLowerCase() === "#2962ff";
    if (state.theme === "light" && isDefaultBlueAcc) {
      root.style.setProperty("--accent", "#000000");
    } else if (cs.accentColor && HEX_COLOR_RE.test(cs.accentColor)) {
      root.style.setProperty("--accent", cs.accentColor);
    }
    const radMap = { sharp: "0", balanced: "8", soft: "12" };
    root.dataset.panelRadius = radMap[cs.panelRadius] || "8";
    root.dataset.uiDensity = cs.uiDensity || "standard";

    document.body.classList.toggle("hide-watchlist", cs.showWatchlist === false);
    document.body.classList.toggle("hide-details", cs.showDetails === false);
    document.body.classList.toggle("hide-financials", cs.showFinancials === false);
    document.body.classList.toggle("hide-breadth", cs.showBreadth === false);
    document.body.classList.toggle("hide-drawbar", cs.showDrawBar === false);
    document.body.classList.toggle("hide-favbar", cs.showFavBar === false);
    document.body.classList.toggle("hide-bottombar", cs.showBottomBar === false);

    // Status line / Legend controls
    const legendEl = document.getElementById("chart-legend");
    if (legendEl) {
      legendEl.classList.toggle("has-backdrop", Boolean(cs.legendBackdrop));
      legendEl.style.fontSize = clampInt(cs.legendFontSize, 10, 16, 12) + "px";
    }
    if (els.chartHeadline) els.chartHeadline.classList.toggle("hidden", cs.showHeadline === false);
    if (els.chartOhlc) els.chartOhlc.classList.toggle("hidden", cs.showOhlc === false);
    if (els.chartIndLegend) els.chartIndLegend.classList.toggle("hidden", cs.showIndLegend === false);
  }

  function applyUiScale() {
    const sc = state.chartSettings.uiScale || 1;
    document.documentElement.dataset.uiScale = String(sc);
    document.documentElement.style.setProperty("--ui-scale", String(sc));
    applyWorkspaceUiPrefs();
    if (state.chart && els.chartBox) {
      window.requestAnimationFrame(function () {
        const cw = els.chartBox.clientWidth;
        const ch = els.chartBox.clientHeight;
        if (cw > 100 && ch > 100) state.chart.resize(cw, ch);
        if (state.drawingManager) state.drawingManager.resize();
        resizeMcPanes();
      });
    }
  }

  function loadChartSettings() {
    try {
      const raw = window.localStorage.getItem(CHART_SETTINGS_KEY);
      if (raw) state.chartSettings = sanitizeChartSettings(JSON.parse(raw));
      if (window.localStorage.getItem("zg_zone_colors_v2") !== "1") {
        const dc = String(state.chartSettings.drawDemandColor || "").toLowerCase();
        const sc = String(state.chartSettings.drawSupplyColor || "").toLowerCase();
        let migrated = false;
        if (!dc || dc === "#089981" || dc.indexOf("rgba(8, 153, 129") === 0) {
          state.chartSettings.drawDemandColor = "#0F6B1E";
          migrated = true;
        }
        if (!sc || sc === "#f23645" || sc.indexOf("rgba(242, 54, 69") === 0) {
          state.chartSettings.drawSupplyColor = "#B91C1C";
          migrated = true;
        }
        window.localStorage.setItem("zg_zone_colors_v2", "1");
        if (migrated) window.localStorage.setItem(CHART_SETTINGS_KEY, JSON.stringify(state.chartSettings));
      }
    } catch (_) {}
    state.logScale = state.chartSettings.priceMode === "log";
    applyUiScale();
    try {
      const xh = window.localStorage.getItem(LAYOUT_SYNC_XHAIR_KEY);
      if (xh === "0") state.layoutSyncCrosshair = false;
    } catch (_) {}
  }

  function saveChartSettings(skipCloud) {
    if (state.settingsSaveTimer) {
      clearTimeout(state.settingsSaveTimer);
      state.settingsSaveTimer = null;
    }
    const doSave = function () {
      try {
        window.localStorage.setItem(CHART_SETTINGS_KEY, JSON.stringify(state.chartSettings));
      } catch (_) {}
      if (!skipCloud && state.authUI) {
        // Store compact diff against DEFAULT_CHART_SETTINGS so Firestore stays well under 4000 chars
        const payload = { theme: state.theme };
        const keys = Object.keys(state.chartSettings);
        for (let i = 0; i < keys.length; i += 1) {
          const k = keys[i];
          const v = state.chartSettings[k];
          const defV = DEFAULT_CHART_SETTINGS[k];
          if (k === "favTools" || k === "drawTemplates" || v !== defV) {
            payload[k] = v;
          }
        }
        if (JSON.stringify(payload).length > 3800 && Array.isArray(payload.drawTemplates)) {
          payload.drawTemplates = payload.drawTemplates.slice(0, 5);
        }
        state.authUI.onChartSettingsChanged(payload);
      }
    };
    state.settingsSaveTimer = setTimeout(doSave, 180);
  }

  function applyChartThemePreset(presetKey) {
    const p = CHART_THEME_PRESETS[presetKey];
    if (!p) return;
    if (p.theme && p.theme !== state.theme && typeof applyTheme === "function") {
      applyTheme(p.theme, true);
    }
    Object.assign(state.chartSettings, {
      upColor: p.upColor,
      downColor: p.downColor,
      borderUpColor: p.borderUpColor,
      borderDownColor: p.borderDownColor,
      wickUpColor: p.wickUpColor,
      wickDownColor: p.wickDownColor,
      useCustomBg: p.useCustomBg,
      bgType: p.bgType || "solid",
      bgColor: p.bgColor,
      bgColor2: p.bgColor2 || p.bgColor,
      useCustomGrid: p.useCustomGrid,
      gridColor: p.gridColor,
      vertGrid: p.vertGrid,
      horzGrid: p.horzGrid,
    });
    if (p.chartType) state.chartSettings.chartType = p.chartType;
    if (typeof p.borderVisible === "boolean") state.chartSettings.borderVisible = p.borderVisible;
    if (typeof p.wickVisible === "boolean") state.chartSettings.wickVisible = p.wickVisible;
    if (typeof p.watermark === "boolean") state.chartSettings.watermark = p.watermark;
    if (els.csThemePresets) {
      const cards = els.csThemePresets.querySelectorAll("[data-cs-preset]");
      for (let i = 0; i < cards.length; i += 1) {
        cards[i].classList.toggle("active", cards[i].dataset.csPreset === presetKey);
      }
    }
    applyChartSettings(false);
  }

  function syncSegGroup(containerId, attrName, activeVal) {
    const box = document.getElementById(containerId);
    if (!box) return;
    const btns = box.querySelectorAll("button");
    const target = String(activeVal);
    for (let i = 0; i < btns.length; i += 1) {
      btns[i].classList.toggle("active", String(btns[i].getAttribute(attrName)) === target);
    }
  }

  function syncChartSettingsModalUI() {
    const cs = state.chartSettings;
    if (!els.csBackdrop) return;
    const byId = function (id) { return document.getElementById(id); };
    const setChk = function (id, val) { const n = byId(id); if (n) n.checked = Boolean(val); };
    const setVal = function (id, val, txtId, txt) {
      const n = byId(id);
      if (n) n.value = String(val);
      if (txtId) { const tn = byId(txtId); if (tn) tn.textContent = txt; }
    };
    const toHex = function (v, fb) {
      return window.ZGColorPicker ? window.ZGColorPicker.parseColor(v, fb).hex : (HEX_COLOR_RE.test(String(v || "")) ? v : fb);
    };

    // Tab 1: Candles & Volume
    if (els.csChartType) els.csChartType.value = cs.chartType;
    syncSegGroup("cs-chart-type-pills", "data-cs-chart-type", cs.chartType);
    if (els.csUpColor) els.csUpColor.value = toHex(cs.upColor, "#089981");
    if (els.csDownColor) els.csDownColor.value = toHex(cs.downColor, "#f23645");
    setChk("cs-border-vis", cs.borderVisible);
    if (els.csBorderUp) els.csBorderUp.value = toHex(cs.borderUpColor, "#089981");
    if (els.csBorderDown) els.csBorderDown.value = toHex(cs.borderDownColor, "#f23645");
    setChk("cs-wick-vis", cs.wickVisible);
    if (els.csWickUp) els.csWickUp.value = toHex(cs.wickUpColor, "#089981");
    if (els.csWickDown) els.csWickDown.value = toHex(cs.wickDownColor, "#f23645");
    syncSegGroup("cs-line-width-pills", "data-cs-lw", cs.lineWidth || 2);
    setVal("cs-area-opacity", cs.areaOpacity, "cs-area-opacity-val", cs.areaOpacity + "%");
    setChk("cs-last-price", cs.lastPriceLine);
    setChk("cs-last-price-label", cs.lastPriceLabel);
    syncSegGroup("cs-lp-style-pills", "data-cs-lp-style", cs.lastPriceLineStyle || "dashed");
    setChk("cs-custom-lp-color", cs.useCustomLastPriceColor);
    setChk("cs-hl-lines", cs.highLowLines);
    setChk("cs-vol-custom", cs.useCustomVolColors);
    setVal("cs-vol-height", cs.volHeight, "cs-vol-height-val", cs.volHeight + "%");

    // Tab 2: Status Line
    setChk("cs-show-headline", cs.showHeadline);
    setChk("cs-show-ohlc", cs.showOhlc);
    setChk("cs-show-bar-change", cs.showBarChange);
    setChk("cs-show-vol-legend", cs.showVolLegend);
    setChk("cs-show-ind-legend", cs.showIndLegend);
    setChk("cs-legend-backdrop", cs.legendBackdrop);
    setVal("cs-legend-size", cs.legendFontSize, "cs-legend-size-val", cs.legendFontSize + "px");

    // Tab 3: Scales & Axes
    if (els.csPriceMode) els.csPriceMode.value = cs.priceMode;
    syncSegGroup("cs-price-mode-pills", "data-cs-price-mode", cs.priceMode);
    syncSegGroup("cs-scale-pos-pills", "data-cs-scale-pos", cs.scalePos || "right");
    syncSegGroup("cs-precision-pills", "data-cs-prec", cs.pricePrecision || "auto");
    setChk("cs-auto-scale", cs.autoScale);
    setChk("cs-invert-scale", cs.invertScale);
    setChk("cs-price-border", cs.priceAxisBorder);
    setChk("cs-time-border", cs.timeAxisBorder);
    setChk("cs-wheel-zoom", cs.wheelZoom);
    setVal("cs-right-offset", cs.rightOffset, "cs-right-offset-val", String(cs.rightOffset));
    setVal("cs-margin-top", cs.marginTop, "cs-margin-top-val", cs.marginTop + "%");
    setVal("cs-margin-bottom", cs.marginBottom, "cs-margin-bottom-val", cs.marginBottom + "%");
    setVal("cs-bar-spacing", cs.barSpacing, "cs-bar-spacing-val", String(cs.barSpacing));

    // Tab 4: Canvas, Grid, Crosshair & UI
    syncSegGroup("cs-theme-pills", "data-cs-theme", state.theme);
    const accSw = byId("cs-accent-swatches");
    if (accSw) {
      const dots = accSw.querySelectorAll("[data-accent-hex]");
      const curAcc = String(cs.accentColor || "#2962ff").toLowerCase();
      for (let i = 0; i < dots.length; i += 1) {
        dots[i].classList.toggle("active", String(dots[i].dataset.accentHex || "").toLowerCase() === curAcc);
      }
    }
    syncSegGroup("cs-bg-type-pills", "data-cs-bg-type", cs.bgType || "solid");
    setChk("cs-custom-bg", cs.useCustomBg);
    const bg2Btn = byId("cs-bg-color2-btn");
    if (bg2Btn) bg2Btn.classList.toggle("hidden", cs.bgType !== "gradient");
    if (els.csBgColor) els.csBgColor.value = toHex(cs.bgColor, "#0e1117");
    setChk("cs-vert-grid", cs.vertGrid);
    setChk("cs-horz-grid", cs.horzGrid);
    syncSegGroup("cs-grid-style-pills", "data-cs-grid-style", cs.gridStyle || "solid");
    setChk("cs-custom-grid", cs.useCustomGrid);
    if (els.csGridColor) els.csGridColor.value = toHex(cs.gridColor, "#1e222d");
    syncSegGroup("cs-xhair-mode-pills", "data-cs-xhair-mode", cs.crosshairMode || "normal");
    setChk("cs-crosshair-magnet", cs.crosshairMode === "magnet");
    syncSegGroup("cs-xhair-style-pills", "data-cs-xhair-style", cs.crosshairStyle || "dashed");
    setChk("cs-custom-axis", cs.useCustomAxis);
    setChk("cs-watermark", cs.watermark);
    setVal("cs-watermark-size", cs.watermarkSize, "cs-watermark-size-val", cs.watermarkSize + "px");
    setVal("cs-font-size", cs.chartFontSize || 12, "cs-font-size-val", (cs.chartFontSize || 12) + "px");
    if (els.csUiScaleVal) els.csUiScaleVal.textContent = Math.round((cs.uiScale || 1) * 100) + "%";
    if (els.csUiScale) {
      const pills = els.csUiScale.querySelectorAll("[data-ui-scale]");
      for (let i = 0; i < pills.length; i += 1) {
        pills[i].classList.toggle("active", Number(pills[i].dataset.uiScale) === Number(cs.uiScale || 1));
      }
    }
    syncSegGroup("cs-radius-pills", "data-cs-radius", cs.panelRadius || "balanced");
    syncSegGroup("cs-density-pills", "data-cs-density", cs.uiDensity || "standard");

    // Tab 5: Drawings Studio Defaults
    syncSegGroup("cs-draw-width-pills", "data-cs-dw", cs.drawWidth || 2);
    syncSegGroup("cs-draw-style-pills", "data-cs-ds", cs.drawLineStyle || "solid");
    setChk("cs-stay-draw", cs.drawStayMode);
    syncSegGroup("cs-magnet-pills", "data-cs-magnet", cs.drawMagnetMode || "weak");
    setVal("cs-magnet-radius", cs.drawMagnetRadius, "cs-magnet-radius-val", cs.drawMagnetRadius + "px");
    setVal("cs-handle-size", cs.drawHandleSize, "cs-handle-size-val", cs.drawHandleSize + "px");
    syncSegGroup("cs-draw-scope-pills", "data-cs-draw-scope", cs.drawSyncScope || "all");
    setChk("cs-draw-ext-right", cs.drawExtendRight);
    setChk("cs-draw-midline", cs.drawShowMidline);
    setChk("cs-draw-auto-props", cs.drawAutoProps);
    setChk("cs-draw-show-labels", cs.drawShowLabels);
    syncSegGroup("cs-draw-lbl-style-pills", "data-cs-lbl-style", cs.drawLabelStyle || "pill");
    syncSegGroup("cs-draw-lbl-pos-pills", "data-cs-lbl-pos", cs.drawLabelPos || "right");
    setVal("cs-draw-font-size", cs.drawFontSize, "cs-draw-font-size-val", cs.drawFontSize + "px");
    syncSegGroup("cs-fib-mode-pills", "data-cs-fib-mode", cs.drawFibMode || "multi");

    // Tab 6: Workspace & Panels
    setChk("cs-show-watchlist", cs.showWatchlist);
    setChk("cs-show-details", cs.showDetails);
    setChk("cs-show-financials", cs.showFinancials);
    setChk("cs-show-breadth", cs.showBreadth);
    setChk("cs-show-draw-bar", cs.showDrawBar);
    setChk("cs-show-fav-bar", cs.showFavBar);
    setChk("cs-show-bottom-bar", cs.showBottomBar);
    if (els.csRiskCapital) els.csRiskCapital.value = String(cs.riskCapital || 100000);
    if (els.csRiskPct) els.csRiskPct.value = String(cs.riskPct || 1);

    // Refresh all color picker pills inside Settings Studio
    if (window.ZGColorPicker) {
      const cpBtns = els.csBackdrop.querySelectorAll("button[data-cs-color]");
      for (let i = 0; i < cpBtns.length; i += 1) {
        const key = cpBtns[i].dataset.csColor;
        if (key && cs[key] !== undefined) window.ZGColorPicker.updatePill(cpBtns[i], cs[key]);
      }
    }
    syncScaleAndStyleUI();
  }

  function syncScaleAndStyleUI() {
    const cs = state.chartSettings;
    const t = tr();
    if (els.toggleLog) els.toggleLog.classList.toggle("active", cs.priceMode === "log");
    if (els.bottomPctBtn) els.bottomPctBtn.classList.toggle("active", cs.priceMode === "percent");
    if (els.bottomAutoBtn) els.bottomAutoBtn.classList.toggle("active", Boolean(cs.autoScale));
    if (els.chkLogScale) els.chkLogScale.textContent = cs.priceMode === "log" ? "✓" : "";
    if (els.chkAutoScale) els.chkAutoScale.textContent = cs.autoScale ? "✓" : "";
    if (els.chkAutoLines) els.chkAutoLines.textContent = state.showAutoLines ? "✓" : "";
    if (els.chkFavDrawBar) els.chkFavDrawBar.textContent = cs.showFavBar ? "✓" : "";
    if (els.toggleAutoLines) els.toggleAutoLines.classList.toggle("active-soft", state.showAutoLines);

    const styleNameMap = {
      candles: t.csTypeCandles || "Candles",
      hollow: t.csTypeHollow || "Hollow",
      heikin_ashi: t.csTypeHeikinAshi || "Heikin Ashi",
      bars: t.csTypeBars || "Bars",
      line: t.csTypeLine || "Line",
      area: t.csTypeArea || "Area",
    };
    if (els.styleDdLabel) {
      const full = styleNameMap[cs.chartType] || t.chartStyleBtn || "Candles";
      els.styleDdLabel.textContent = full.split(" (")[0];
    }
    const styleChecks = document.querySelectorAll("[data-style-check]");
    for (let i = 0; i < styleChecks.length; i += 1) {
      styleChecks[i].textContent = styleChecks[i].dataset.styleCheck === cs.chartType ? "✓" : "";
    }
  }

  function isMobileSheetViewport() {
    return (window.innerWidth || 1200) <= 768;
  }

  function syncMobileSheetBackdrop() {
    if (!els.mobileSheetBackdrop) return;
    if (!isMobileSheetViewport()) {
      els.mobileSheetBackdrop.classList.add("hidden");
      document.body.classList.remove("mobile-sheet-open");
      return;
    }
    const indPop = document.getElementById("ind-quick-popover");
    const menus = [
      els.tfDdMenu,
      els.compareDdMenu,
      els.styleDdMenu,
      els.indicatorsMenu,
      els.patternsDdMenu,
      els.layoutDdMenu,
      els.toolsDdMenu,
      els.marketDdMenu,
      els.dtWlAddMenu,
      els.drawFlyout,
      els.objTreePopover,
      els.accountMenu,
      indPop,
    ];
    let anyOpen = false;
    for (let i = 0; i < menus.length; i += 1) {
      if (menus[i] && !menus[i].classList.contains("hidden")) {
        anyOpen = true;
        break;
      }
    }
    els.mobileSheetBackdrop.classList.toggle("hidden", !anyOpen);
    document.body.classList.toggle("mobile-sheet-open", anyOpen);
  }

  function clampDropdownToViewport(menuEl) {
    if (!menuEl) return;
    menuEl.style.transform = "";
    if (isMobileSheetViewport()) return;
    const rect = menuEl.getBoundingClientRect();
    const vw = window.innerWidth || 1200;
    const margin = 8;
    let dx = 0;
    if (rect.left < margin) dx = margin - rect.left;
    else if (rect.right > vw - margin) dx = (vw - margin) - rect.right;
    if (dx !== 0) {
      menuEl.style.transform = "translateX(" + Math.round(dx) + "px)";
    }
  }

  function closeAllDropdowns(exceptMenu) {
    const menus = [
      els.tfDdMenu,
      els.compareDdMenu,
      els.styleDdMenu,
      els.indicatorsMenu,
      els.patternsDdMenu,
      els.layoutDdMenu,
      els.toolsDdMenu,
      els.marketDdMenu,
      els.dtWlAddMenu,
      els.drawFlyout,
      els.objTreePopover,
    ];
    for (let i = 0; i < menus.length; i += 1) {
      const m = menus[i];
      if (m && m !== exceptMenu) {
        m.classList.add("hidden");
        m.style.transform = "";
      }
    }
    if (!exceptMenu && els.accountMenu) els.accountMenu.classList.add("hidden");
    if (exceptMenu !== els.drawFlyout) state.activeFlyoutGroup = null;
    const triggers = [
      [els.tfDdBtn, els.tfDdMenu],
      [els.compareDdBtn, els.compareDdMenu],
      [els.styleDdBtn, els.styleDdMenu],
      [els.indicatorsBtn, els.indicatorsMenu],
      [els.patternsDdBtn, els.patternsDdMenu],
      [els.layoutDdBtn, els.layoutDdMenu],
      [els.toolsDdBtn, els.toolsDdMenu],
      [els.marketDdBtn, els.marketDdMenu],
    ];
    for (let i = 0; i < triggers.length; i += 1) {
      const btn = triggers[i][0];
      const m = triggers[i][1];
      if (btn && m) btn.setAttribute("aria-expanded", String(!m.classList.contains("hidden")));
    }
    syncMobileSheetBackdrop();
  }

  function toggleDropdown(menuEl, triggerEl) {
    if (!menuEl) return;
    const willOpen = menuEl.classList.contains("hidden");
    closeAllDropdowns(willOpen ? menuEl : null);
    if (willOpen) {
      menuEl.classList.remove("hidden");
      if (triggerEl) triggerEl.setAttribute("aria-expanded", "true");
      clampDropdownToViewport(menuEl);
    } else if (triggerEl) {
      triggerEl.setAttribute("aria-expanded", "false");
    }
    syncMobileSheetBackdrop();
  }

  function updateHistorySpan(candles) {
    if (!els.chartHistorySpan) return;
    if (!candles || !candles.length) {
      els.chartHistorySpan.textContent = "—";
      return;
    }
    const t = tr();
    const first = String(candles[0].time || "");
    const last = String(candles[candles.length - 1].time || "");
    const fmtD = function (v) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
      const n = Number(v);
      if (Number.isFinite(n) && n > 1000000000) {
        const d = new Date(n * 1000);
        return d.toISOString().slice(0, 10);
      }
      return v;
    };
    const arrow = state.lang === "en" ? " → " : " ← ";
    const countStr = candles.length.toLocaleString("en-US");
    els.chartHistorySpan.textContent = fmtD(first) + arrow + fmtD(last) + " · " + countStr + " " + (t.barsUnit || "bars");
  }

  function syncRangeButtons(activeCode) {
    state.activeRange = activeCode || "";
    const btns = document.querySelectorAll("button[data-range]");
    for (let i = 0; i < btns.length; i += 1) {
      btns[i].classList.toggle("active", btns[i].dataset.range === state.activeRange);
    }
  }

  function applyHistoryRange(rangeCode) {
    if (!state.chart || !state.currentCandles.length) return;
    const candles = state.currentCandles;
    const total = candles.length;
    const ro = state.chartSettings.rightOffset;
    syncRangeButtons(rangeCode);

    if (rangeCode === "ALL") {
      state.chart.timeScale().applyOptions({ minBarSpacing: 0.03 });
      state.chart.timeScale().fitContent();
      const rAll = state.chart.timeScale().getVisibleLogicalRange();
      syncSubChartsRange(state.chart, rAll);
      if (state.drawingManager) state.drawingManager.requestRender();
      return;
    }

    const daysMap = { "3M": 92, "6M": 183, "1Y": 366, "3Y": 1096, "5Y": 1826 };
    const days = daysMap[rangeCode] || 366;
    const lastT = candles[total - 1].time;
    let startIdx = 0;
    if (typeof lastT === "string" && /^\d{4}-\d{2}-\d{2}$/.test(lastT)) {
      const lastMs = Date.parse(lastT);
      const cutMs = lastMs - days * 86400000;
      const cutIso = new Date(cutMs).toISOString().slice(0, 10);
      for (let i = 0; i < total; i += 1) {
        if (String(candles[i].time) >= cutIso) {
          startIdx = i;
          break;
        }
      }
    } else if (typeof lastT === "number") {
      const cutSec = lastT - days * 86400;
      for (let i = 0; i < total; i += 1) {
        if (Number(candles[i].time) >= cutSec) {
          startIdx = i;
          break;
        }
      }
    }

    state.chart.timeScale().setVisibleLogicalRange({
      from: Math.max(-1, startIdx - 1),
      to: total - 1 + ro,
    });
    const r = state.chart.timeScale().getVisibleLogicalRange();
    syncSubChartsRange(state.chart, r);
    if (state.drawingManager) state.drawingManager.requestRender();
  }

  function openChartSettingsModal() {
    closeChartContextMenu();
    syncChartSettingsModalUI();
    if (els.csBackdrop) els.csBackdrop.classList.remove("hidden");
  }

  function closeChartSettingsModal() {
    if (els.csBackdrop) els.csBackdrop.classList.add("hidden");
    if (window.ZGColorPicker) window.ZGColorPicker.close();
  }

  function setChartSettingsTab(tab) {
    const btns = document.querySelectorAll("button[data-cs-tab]");
    for (let i = 0; i < btns.length; i += 1) {
      btns[i].classList.toggle("active", btns[i].dataset.csTab === tab);
    }
    const map = {
      candles: "cs-panel-candles",
      status: "cs-panel-status",
      scales: "cs-panel-scales",
      appearance: "cs-panel-appearance",
      drawings: "cs-panel-drawings",
      workspace: "cs-panel-workspace",
    };
    const keys = Object.keys(map);
    for (let i = 0; i < keys.length; i += 1) {
      const panel = document.getElementById(map[keys[i]]);
      if (panel) panel.classList.toggle("hidden", keys[i] !== tab);
    }
  }

  function makeModalDraggable(modalEl, handleEl) {
    if (!modalEl || !handleEl || handleEl.dataset.dragBound === "1") return;
    handleEl.dataset.dragBound = "1";
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let origLeft = 0;
    let origTop = 0;

    handleEl.addEventListener("pointerdown", function (ev) {
      if (ev.button !== 0) return;
      if (ev.target.closest("button, input, select")) return;
      const rect = modalEl.getBoundingClientRect();
      dragging = true;
      startX = ev.clientX;
      startY = ev.clientY;
      origLeft = rect.left;
      origTop = rect.top;
      modalEl.classList.add("is-dragged");
      modalEl.style.left = origLeft + "px";
      modalEl.style.top = origTop + "px";
      try { handleEl.setPointerCapture(ev.pointerId); } catch (_) {}
      ev.preventDefault();
    });

    handleEl.addEventListener("pointermove", function (ev) {
      if (!dragging) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      const maxX = Math.max(12, window.innerWidth - modalEl.offsetWidth - 12);
      const maxY = Math.max(12, window.innerHeight - 60);
      const nx = Math.max(12, Math.min(maxX, origLeft + dx));
      const ny = Math.max(12, Math.min(maxY, origTop + dy));
      modalEl.style.left = nx + "px";
      modalEl.style.top = ny + "px";
    });

    const stopDrag = function (ev) {
      if (!dragging) return;
      dragging = false;
      try { handleEl.releasePointerCapture(ev.pointerId); } catch (_) {}
    };
    handleEl.addEventListener("pointerup", stopDrag);
    handleEl.addEventListener("pointercancel", stopDrag);
  }

  function closeChartContextMenu() {
    if (els.chartCtxMenu) els.chartCtxMenu.classList.add("hidden");
  }

  function syncIndicatorCheckboxes() {
    const boxes = els.indicatorsMenu.querySelectorAll("input[data-ind]");
    let activeCount = 0;
    for (let i = 0; i < boxes.length; i += 1) {
      const k = boxes[i].dataset.ind;
      const checked = Boolean(state.indicators[k]);
      boxes[i].checked = checked;
      if (checked) activeCount += 1;
    }
    els.indicatorsBtn.classList.toggle("active-soft", activeCount > 0);
    if (els.indBadge) {
      els.indBadge.textContent = String(activeCount);
      els.indBadge.classList.toggle("hidden", activeCount === 0);
    }
  }

  function readInitialLang() {
    const params = new URLSearchParams(window.location.search);
    const urlLang = params.get("lang");
    if (urlLang === "en" || urlLang === "ar") return urlLang;
    try {
      const saved = window.localStorage.getItem(LANG_KEY);
      if (saved === "en" || saved === "ar") return saved;
    } catch (_) {}
    return "ar";
  }

  function applyLang(lang, rerender) {
    state.lang = lang === "en" ? "en" : "ar";
    const t = tr();
    els.root.lang = state.lang;
    els.root.dir = t.dir || "rtl";
    document.title = t.pageTitle || t.brand;
    els.brandName.textContent = t.brand;
    els.langToggle.textContent = t.langBtn;
    els.filterSearch.placeholder = t.searchPlaceholder;
    els.textModalInput.placeholder = t.notePlaceholder;

    const nodes = document.querySelectorAll("[data-i18n]");
    for (let i = 0; i < nodes.length; i += 1) {
      const key = nodes[i].dataset.i18n;
      if (key && typeof t[key] === "string") {
        nodes[i].textContent = t[key];
      }
    }

    const toolBtns = els.drawToolbar.querySelectorAll("button[data-draw-tool], button[data-draw-action]");
    for (let i = 0; i < toolBtns.length; i += 1) {
      const id = toolBtns[i].dataset.drawTool || toolBtns[i].dataset.drawAction;
      const tip = (t.tools && t.tools[id]) || id;
      toolBtns[i].title = tip;
      toolBtns[i].setAttribute("aria-label", tip);
    }

    const caretBtns = els.drawToolbar.querySelectorAll("button[data-flyout-group]");
    for (let i = 0; i < caretBtns.length; i += 1) {
      const grp = DRAW_GROUPS.find(function (g) { return g.id === caretBtns[i].dataset.flyoutGroup; });
      if (grp && grp.i18nKey && t[grp.i18nKey]) {
        caretBtns[i].title = t[grp.i18nKey];
        caretBtns[i].setAttribute("aria-label", t[grp.i18nKey]);
      }
    }

    updateMetaBanner();
    try {
      window.localStorage.setItem(LANG_KEY, state.lang);
    } catch (_) {}

    if (state.authUI) state.authUI.syncThemeAndLangIcons();
    syncScaleAndStyleUI();
    updateIndicatorLabels();
    renderIndTemplatesList();
    renderCustomWatchlistsMenu();
    renderFavDrawBar();
    syncLayoutUI();
    if (els.compareSearchInput) els.compareSearchInput.placeholder = t.compareSearchPh || "";
    if (els.indTplName) els.indTplName.placeholder = t.indTemplateNamePh || "";
    if (els.qsInput) els.qsInput.placeholder = t.quickSearchPh || "";
    if (els.jfNote) els.jfNote.placeholder = t.journalNotePh || "";
    if (els.dsLabelText) els.dsLabelText.placeholder = t.dsCustomTextPh || "";
    if (els.dsTplName) els.dsTplName.placeholder = t.dsTplSavePh || "";
    populateDrawTemplateSelects();
    updateHistorySpan(state.currentCandles);

    if (rerender) {
      renderPatternsModalGrid();
      renderPatternsQuickMenu();
      updateActivePatternBar();
      applyFilters();
      if (state.selectedItem) {
        updateDetails(Object.assign({}, state.selectedItem, { tf: state.chartTf || state.selectedItem.tf }));
        updateShareUrl(state.selectedItem);
      }
      refreshMultiCharts();
      if (state.drawingManager) state.drawingManager.requestRender();
      if (state.finController) state.finController.onLanguageOrThemeChanged();
      if (state.ownerAnalytics) state.ownerAnalytics.onLanguageChanged();
    }
  }

  function updateMetaBanner() {
    if (!state.metaInfo.scanned) return;
    els.metaSummary.textContent = state.metaInfo.at;
  }

  function buildSvgIcon(spec) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    if (spec.rects) {
      for (let i = 0; i < spec.rects.length; i += 1) {
        const r = document.createElementNS(SVG_NS, "rect");
        r.setAttribute("x", String(spec.rects[i][0]));
        r.setAttribute("y", String(spec.rects[i][1]));
        r.setAttribute("width", String(spec.rects[i][2]));
        r.setAttribute("height", String(spec.rects[i][3]));
        if (spec.rects[i][4] !== undefined) r.setAttribute("rx", String(spec.rects[i][4]));
        svg.appendChild(r);
      }
    }
    if (spec.paths) {
      for (let i = 0; i < spec.paths.length; i += 1) {
        const p = document.createElementNS(SVG_NS, "path");
        p.setAttribute("d", spec.paths[i]);
        svg.appendChild(p);
      }
    }
    if (spec.dashPaths) {
      for (let i = 0; i < spec.dashPaths.length; i += 1) {
        const p = document.createElementNS(SVG_NS, "path");
        p.setAttribute("d", spec.dashPaths[i]);
        p.setAttribute("stroke-dasharray", "2.5 2.5");
        svg.appendChild(p);
      }
    }
    if (spec.circles) {
      for (let i = 0; i < spec.circles.length; i += 1) {
        const c = document.createElementNS(SVG_NS, "circle");
        c.setAttribute("cx", String(spec.circles[i][0]));
        c.setAttribute("cy", String(spec.circles[i][1]));
        c.setAttribute("r", String(spec.circles[i][2]));
        svg.appendChild(c);
      }
    }
    if (spec.ellipses) {
      for (let i = 0; i < spec.ellipses.length; i += 1) {
        const e = document.createElementNS(SVG_NS, "ellipse");
        e.setAttribute("cx", String(spec.ellipses[i][0]));
        e.setAttribute("cy", String(spec.ellipses[i][1]));
        e.setAttribute("rx", String(spec.ellipses[i][2]));
        e.setAttribute("ry", String(spec.ellipses[i][3]));
        svg.appendChild(e);
      }
    }
    return svg;
  }

  function makeMiniSvg(paths, circles) {
    return buildSvgIcon({ paths: paths || [], circles: circles || [] });
  }

  function buildDrawingToolbar() {
    const t = tr();
    clearNode(els.drawToolbar);

    for (let i = 0; i < DRAW_GROUPS.length; i += 1) {
      const grp = DRAW_GROUPS[i];
      const activeToolId = state.groupActiveTool[grp.id] || grp.tools[0];
      const spec = TOOL_SPEC_BY_ID[activeToolId];
      if (!spec) continue;

      const slot = document.createElement("div");
      slot.className = "tool-slot";
      slot.dataset.groupSlot = grp.id;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tool-btn" + (activeToolId === "cursor" ? " active" : "");
      btn.dataset.drawGroup = grp.id;
      btn.dataset.drawTool = activeToolId;
      const tip = (t.tools && t.tools[activeToolId]) || activeToolId;
      btn.title = tip;
      btn.setAttribute("aria-label", tip);
      btn.appendChild(buildSvgIcon(spec));
      slot.appendChild(btn);

      if (grp.tools.length > 1) {
        const caret = document.createElement("button");
        caret.type = "button";
        caret.className = "tool-caret-btn";
        caret.dataset.flyoutGroup = grp.id;
        caret.title = (grp.i18nKey && t[grp.i18nKey]) || grp.id;
        caret.setAttribute("aria-label", caret.title);
        caret.appendChild(makeMiniSvg(["M9 18l6-6-6-6"]));
        slot.appendChild(caret);
      }

      els.drawToolbar.appendChild(slot);
    }

    const sep = document.createElement("div");
    sep.className = "dt-sep";
    els.drawToolbar.appendChild(sep);

    const actions = ["magnet", "lock", "hide", "objects", "undo", "clear"];
    for (let i = 0; i < actions.length; i += 1) {
      const id = actions[i];
      const spec = TOOL_SPEC_BY_ID[id];
      if (!spec) continue;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tool-btn";
      btn.dataset.drawAction = id;
      if (id === "magnet") btn.classList.add("active-toggle");
      const tip = (t.tools && t.tools[id]) || id;
      btn.title = tip;
      btn.setAttribute("aria-label", tip);
      btn.appendChild(buildSvgIcon(spec));
      els.drawToolbar.appendChild(btn);
    }

    clearNode(els.drawColors);
    for (let i = 0; i < COLOR_SWATCHES.length; i += 1) {
      const sw = COLOR_SWATCHES[i];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "swatch " + sw.cls + (i === 0 ? " active" : "");
      btn.dataset.colorHex = sw.hex;
      btn.title = sw.label;
      els.drawColors.appendChild(btn);
    }
  }

  function openDrawFlyout(groupId, anchorEl) {
    if (!els.drawFlyout) return;
    const grp = DRAW_GROUPS.find(function (g) { return g.id === groupId; });
    if (!grp || grp.tools.length <= 1) return;

    if (state.activeFlyoutGroup === groupId && !els.drawFlyout.classList.contains("hidden")) {
      closeAllDropdowns(null);
      return;
    }

    closeAllDropdowns(els.drawFlyout);
    state.activeFlyoutGroup = groupId;
    const t = tr();
    const currentTool = state.drawingManager ? state.drawingManager.activeTool : "cursor";
    clearNode(els.drawFlyout);

    const head = document.createElement("div");
    head.className = "dd-section";
    head.textContent = (grp.i18nKey && t[grp.i18nKey]) || grp.id;
    els.drawFlyout.appendChild(head);

    for (let i = 0; i < grp.tools.length; i += 1) {
      const tid = grp.tools[i];
      const spec = TOOL_SPEC_BY_ID[tid];
      if (!spec) continue;
      const wrap = document.createElement("div");
      wrap.className = "flyout-row-wrap";

      const item = document.createElement("button");
      item.type = "button";
      item.className = "dd-item" + (currentTool === tid ? " active-soft" : "");
      item.dataset.flyoutTool = tid;
      item.dataset.flyoutGroupId = groupId;

      const row = document.createElement("span");
      row.className = "dd-item-row";
      row.appendChild(buildSvgIcon(spec));
      const lbl = document.createElement("span");
      lbl.textContent = (t.tools && t.tools[tid]) || tid;
      row.appendChild(lbl);
      item.appendChild(row);

      const chk = document.createElement("span");
      chk.className = "dd-check";
      chk.textContent = currentTool === tid ? "✓" : "";
      item.appendChild(chk);
      wrap.appendChild(item);

      const starred = (state.chartSettings.favTools || []).indexOf(tid) !== -1;
      const starBtn = document.createElement("button");
      starBtn.type = "button";
      starBtn.className = "flyout-star-btn" + (starred ? " starred" : "");
      starBtn.dataset.favToolToggle = tid;
      starBtn.title = t.favStarTip || "Pin to bar";
      starBtn.textContent = starred ? "★" : "☆";
      wrap.appendChild(starBtn);

      els.drawFlyout.appendChild(wrap);
    }

    els.drawFlyout.classList.remove("hidden");
    if (isMobileSheetViewport()) {
      els.drawFlyout.style.top = "";
      els.drawFlyout.style.left = "";
    } else {
      const rect = anchorEl.getBoundingClientRect();
      const fh = els.drawFlyout.offsetHeight || 220;
      const fw = els.drawFlyout.offsetWidth || 235;
      const top = Math.max(50, Math.min(window.innerHeight - fh - 12, rect.top));
      const left = rect.right + 8 + fw <= window.innerWidth ? rect.right + 8 : Math.max(8, rect.left - fw - 8);
      els.drawFlyout.style.top = top + "px";
      els.drawFlyout.style.left = left + "px";
    }
    syncMobileSheetBackdrop();
  }

  const FAV_BAR_POS_KEY = "zg_fav_bar_pos_v1";

  function loadFavBarPos() {
    try {
      const raw = window.localStorage.getItem(FAV_BAR_POS_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (obj && Number.isFinite(Number(obj.x)) && Number.isFinite(Number(obj.y))) {
        return { x: Number(obj.x), y: Number(obj.y) };
      }
    } catch (_) {}
    return null;
  }

  function saveFavBarPos(pos) {
    state.favBarPos = pos;
    try {
      if (!pos) window.localStorage.removeItem(FAV_BAR_POS_KEY);
      else window.localStorage.setItem(FAV_BAR_POS_KEY, JSON.stringify({ x: Math.round(pos.x), y: Math.round(pos.y) }));
    } catch (_) {}
  }

  function applyFavBarPosition() {
    if (!els.favDrawBar || els.favDrawBar.classList.contains("hidden")) return;
    if (!state.favBarPos) {
      els.favDrawBar.classList.remove("is-moved");
      els.favDrawBar.style.left = "";
      els.favDrawBar.style.top = "";
      els.favDrawBar.style.right = "";
      els.favDrawBar.style.bottom = "";
      return;
    }
    els.favDrawBar.classList.add("is-moved");
    const vw = window.innerWidth || 1200;
    const vh = window.innerHeight || 800;
    const bw = els.favDrawBar.offsetWidth || 260;
    const bh = els.favDrawBar.offsetHeight || 36;
    const maxX = Math.max(6, vw - bw - 6);
    const maxY = Math.max(6, vh - bh - 6);
    const clampedX = Math.max(6, Math.min(maxX, state.favBarPos.x));
    const clampedY = Math.max(6, Math.min(maxY, state.favBarPos.y));
    els.favDrawBar.style.left = Math.round(clampedX) + "px";
    els.favDrawBar.style.top = Math.round(clampedY) + "px";
    els.favDrawBar.style.right = "auto";
    els.favDrawBar.style.bottom = "auto";
  }

  function bindFavBarDrag() {
    if (!els.favDrawBar) return;
    state.favBarPos = loadFavBarPos();
    let drag = null;
    let lastHandleDownMs = 0;

    const resetPos = function () {
      drag = null;
      els.favDrawBar.classList.remove("dragging");
      saveFavBarPos(null);
      applyFavBarPosition();
    };

    els.favDrawBar.addEventListener("pointerdown", function (ev) {
      if (ev.button !== 0) return;
      const onGrip = Boolean(ev.target.closest("#fav-draw-drag"));
      const onToolBtn = Boolean(ev.target.closest("button[data-fav-draw-tool]"));
      if (onToolBtn && !onGrip) return;

      if (onGrip) {
        const now = Date.now();
        if (now - lastHandleDownMs <= 380) {
          lastHandleDownMs = 0;
          ev.preventDefault();
          ev.stopPropagation();
          resetPos();
          return;
        }
        lastHandleDownMs = now;
      }

      ev.stopPropagation();
      const barRect = els.favDrawBar.getBoundingClientRect();
      drag = {
        startX: ev.clientX,
        startY: ev.clientY,
        origLeft: barRect.left,
        origTop: barRect.top,
        moved: false,
      };
    });

    window.addEventListener("pointermove", function (ev) {
      if (!drag) return;
      const dx = ev.clientX - drag.startX;
      const dy = ev.clientY - drag.startY;
      if (!drag.moved) {
        if (Math.hypot(dx, dy) < 3) return;
        drag.moved = true;
        lastHandleDownMs = 0;
        els.favDrawBar.classList.add("dragging");
      }
      const vw = window.innerWidth || 1200;
      const vh = window.innerHeight || 800;
      const bw = els.favDrawBar.offsetWidth || 260;
      const bh = els.favDrawBar.offsetHeight || 36;
      const nx = Math.max(6, Math.min(Math.max(6, vw - bw - 6), drag.origLeft + dx));
      const ny = Math.max(6, Math.min(Math.max(6, vh - bh - 6), drag.origTop + dy));
      state.favBarPos = { x: nx, y: ny };
      els.favDrawBar.classList.add("is-moved");
      els.favDrawBar.style.left = Math.round(nx) + "px";
      els.favDrawBar.style.top = Math.round(ny) + "px";
      els.favDrawBar.style.right = "auto";
      els.favDrawBar.style.bottom = "auto";
    });

    const endDrag = function () {
      if (!drag) return;
      const didMove = drag.moved;
      drag = null;
      els.favDrawBar.classList.remove("dragging");
      if (didMove && state.favBarPos) {
        saveFavBarPos(state.favBarPos);
      }
    };
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);

    els.favDrawBar.addEventListener("dblclick", function (ev) {
      if (!ev.target.closest("#fav-draw-drag")) return;
      ev.preventDefault();
      ev.stopPropagation();
      resetPos();
    });

    window.addEventListener("resize", applyFavBarPosition);
    window.requestAnimationFrame(applyFavBarPosition);
  }

  function renderFavDrawBar() {
    if (!els.favDrawBar) return;
    const tools = Array.isArray(state.chartSettings.favTools) ? state.chartSettings.favTools : [];
    const visible = Boolean(state.chartSettings.showFavBar && tools.length);
    els.favDrawBar.classList.toggle("hidden", !visible);
    if (!visible) return;
    const t = tr();
    const curTool = state.drawingManager ? state.drawingManager.activeTool : "cursor";
    clearNode(els.favDrawBar);

    // 6-dot drag grip handle
    const grip = document.createElement("button");
    grip.id = "fav-draw-drag";
    grip.type = "button";
    grip.className = "dp-drag-handle fav-drag-handle";
    grip.title = state.lang === "en" ? "Drag to move bar (double-click to reset)" : "اسحب لتحريك الشريط (دبل كلك لإعادة الموقع)";
    grip.setAttribute("aria-label", "Move favorite tools bar");
    const gripSvg = document.createElementNS(SVG_NS, "svg");
    gripSvg.setAttribute("viewBox", "0 0 12 16");
    gripSvg.setAttribute("aria-hidden", "true");
    const dots = [[3.5, 3.5], [8.5, 3.5], [3.5, 8], [8.5, 8], [3.5, 12.5], [8.5, 12.5]];
    for (let d = 0; d < dots.length; d += 1) {
      const c = document.createElementNS(SVG_NS, "circle");
      c.setAttribute("cx", String(dots[d][0]));
      c.setAttribute("cy", String(dots[d][1]));
      c.setAttribute("r", "1.15");
      gripSvg.appendChild(c);
    }
    grip.appendChild(gripSvg);
    els.favDrawBar.appendChild(grip);

    const sep = document.createElement("span");
    sep.className = "dp-sep";
    sep.setAttribute("aria-hidden", "true");
    els.favDrawBar.appendChild(sep);

    for (let i = 0; i < tools.length; i += 1) {
      const tid = tools[i];
      const spec = TOOL_SPEC_BY_ID[tid];
      if (!spec) continue;
      const btn = document.createElement("button");
      btn.type = "button";
      const extraCls = tid === "demand_zone" ? " tool-demand" : (tid === "supply_zone" ? " tool-supply" : "");
      btn.className = "tool-btn" + extraCls + (curTool === tid ? " active" : "");
      btn.dataset.favDrawTool = tid;
      const tip = (t.tools && t.tools[tid]) || tid;
      btn.title = tip;
      btn.setAttribute("aria-label", tip);
      btn.appendChild(buildSvgIcon(spec));
      els.favDrawBar.appendChild(btn);
    }
    window.requestAnimationFrame(applyFavBarPosition);
  }

  function toggleFavDrawingTool(tid) {
    if (!TOOL_SPEC_BY_ID[tid] || tid === "cursor") return;
    const list = Array.isArray(state.chartSettings.favTools) ? state.chartSettings.favTools.slice() : [];
    const idx = list.indexOf(tid);
    if (idx !== -1) list.splice(idx, 1);
    else if (list.length < 10) list.push(tid);
    state.chartSettings.favTools = list;
    saveChartSettings(false);
    renderFavDrawBar();
  }

  function renderPatternsQuickMenu() {
    if (!els.patternsDdList) return;
    const t = tr();
    clearNode(els.patternsDdList);

    for (let i = 0; i < PATTERN_CATEGORIES.length; i += 1) {
      const cat = PATTERN_CATEGORIES[i];
      const sec = document.createElement("div");
      sec.className = "dd-pat-cat";

      const title = document.createElement("div");
      title.className = "dd-section";
      title.textContent = t[cat.i18nKey] || cat.id;
      sec.appendChild(title);

      const grid = document.createElement("div");
      grid.className = "dd-pat-grid";
      for (let j = 0; j < cat.keys.length; j += 1) {
        const key = cat.keys[j];
        const cnt = Number(state.catalogCounts[key]) || 0;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "dd-pat-btn" + (state.wlTab === "patterns" && state.filters.pattern === key ? " active" : "");
        btn.dataset.quickPattern = key;

        const nm = document.createElement("span");
        nm.textContent = patLabel(key);
        btn.appendChild(nm);

        const c = document.createElement("span");
        c.className = "dd-pat-cnt";
        c.textContent = String(cnt);
        btn.appendChild(c);

        grid.appendChild(btn);
      }
      sec.appendChild(grid);
      els.patternsDdList.appendChild(sec);
    }
  }

  function renderPatternsModalGrid() {
    const t = tr();
    clearNode(els.pmGrid);

    for (let i = 0; i < PATTERN_CATEGORIES.length; i += 1) {
      const cat = PATTERN_CATEGORIES[i];
      const section = document.createElement("div");

      const heading = document.createElement("h3");
      heading.className = "pm-cat-title";
      heading.textContent = t[cat.i18nKey] || cat.id;
      section.appendChild(heading);

      const grid = document.createElement("div");
      grid.className = "pm-cards";

      for (let j = 0; j < cat.keys.length; j += 1) {
        const key = cat.keys[j];
        const cnt = Number(state.catalogCounts[key]) || 0;
        const card = document.createElement("button");
        card.type = "button";
        card.className = "pm-card" + (state.wlTab === "patterns" && state.filters.pattern === key ? " active" : "");
        card.dataset.pickPattern = key;

        const nameEl = document.createElement("span");
        nameEl.className = "pm-card-name";
        nameEl.textContent = patLabel(key);
        card.appendChild(nameEl);

        const cntEl = document.createElement("span");
        cntEl.className = "pm-card-cnt";
        cntEl.textContent = String(cnt);
        card.appendChild(cntEl);

        grid.appendChild(card);
      }

      section.appendChild(grid);
      els.pmGrid.appendChild(section);
    }
  }

  function openPatternsModal() {
    if (els.pmMarket) {
      els.pmMarket.value =
        state.wlTab === "saudi" ? "saudi" :
        state.wlTab === "us" ? "us" :
        state.filters.market;
    }
    els.pmTf.value = state.filters.patTf;
    els.pmStatus.value = state.filters.status;
    els.pmDirection.value = state.filters.direction;
    if (els.pmMtfOnly) els.pmMtfOnly.classList.toggle("active-soft", Boolean(state.filters.mtfOnly));
    renderPatternsModalGrid();
    els.patternsModalBackdrop.classList.remove("hidden");
  }

  function closePatternsModal() {
    els.patternsModalBackdrop.classList.add("hidden");
  }

  function updateActivePatternBar() {
    const isPat = state.wlTab === "patterns";
    els.activePatternBar.classList.toggle("hidden", !isPat);
    if (els.patternsDdBtn) els.patternsDdBtn.classList.toggle("active-soft", isPat);
    if (els.patternsDdMtf) els.patternsDdMtf.classList.toggle("active", isPat && Boolean(state.filters.mtfOnly));
    if (!isPat) return;

    const t = tr();
    const parts = [];
    if (state.filters.mtfOnly) parts.push(t.mtfFilterShort || "★ MTF");
    parts.push(state.filters.pattern === "all" ? t.allPatterns : patLabel(state.filters.pattern));
    if (state.filters.market !== "all") parts.push(mktLabel(state.filters.market));
    if (state.filters.patTf !== "all") parts.push(tfLabel(state.filters.patTf));
    if (state.filters.status === "breakout") parts.push(t.breakoutShort);
    else if (state.filters.status === "forming") parts.push(t.forming);
    if (state.filters.direction === "bullish") parts.push(t.bullish);
    else if (state.filters.direction === "bearish") parts.push(t.bearish);
    els.activePatText.textContent = parts.join(" · ");
  }

  // =========================================================================
  // Multi-Pane Drawing Coordinator & Draggable Style Bar Positioning
  // =========================================================================
  const DRAW_PROPS_POS_KEY = "zg_draw_props_pos_v1";

  function loadDrawPropsPos() {
    try {
      const raw = window.localStorage.getItem(DRAW_PROPS_POS_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (obj && Number.isFinite(Number(obj.x)) && Number.isFinite(Number(obj.y))) {
        return { x: Number(obj.x), y: Number(obj.y) };
      }
    } catch (_) {}
    return null;
  }

  function saveDrawPropsPos(pos) {
    state.drawPropsPos = pos;
    try {
      if (!pos) window.localStorage.removeItem(DRAW_PROPS_POS_KEY);
      else window.localStorage.setItem(DRAW_PROPS_POS_KEY, JSON.stringify({ x: Math.round(pos.x), y: Math.round(pos.y) }));
    } catch (_) {}
  }

  function applyDrawPropsPosition() {
    if (!els.drawProps || els.drawProps.classList.contains("hidden")) return;
    const stage = els.chartStage || els.drawProps.parentElement;
    if (!stage) return;
    if (!state.drawPropsPos || isMobileSheetViewport()) {
      els.drawProps.classList.remove("is-moved");
      els.drawProps.style.left = "";
      els.drawProps.style.top = "";
      els.drawProps.style.right = "";
      els.drawProps.style.bottom = "";
      return;
    }
    els.drawProps.classList.add("is-moved");
    const sw = stage.clientWidth || window.innerWidth;
    const sh = stage.clientHeight || window.innerHeight;
    const bw = els.drawProps.offsetWidth || 320;
    const bh = els.drawProps.offsetHeight || 40;
    const maxX = Math.max(8, sw - bw - 8);
    const maxY = Math.max(8, sh - bh - 44);
    const clampedX = Math.max(8, Math.min(maxX, state.drawPropsPos.x));
    const clampedY = Math.max(8, Math.min(maxY, state.drawPropsPos.y));
    els.drawProps.style.left = Math.round(clampedX) + "px";
    els.drawProps.style.top = Math.round(clampedY) + "px";
    els.drawProps.style.right = "auto";
    els.drawProps.style.bottom = "auto";
  }

  function bindDrawPropsDrag() {
    if (!els.drawProps) return;
    state.drawPropsPos = loadDrawPropsPos();
    let drag = null;
    let lastHandleDownMs = 0;

    const resetPos = function () {
      drag = null;
      els.drawProps.classList.remove("dragging");
      saveDrawPropsPos(null);
      applyDrawPropsPosition();
    };

    els.drawProps.addEventListener("pointerdown", function (ev) {
      if (ev.button !== 0) return;
      const onGrip = Boolean(ev.target.closest("#draw-props-drag"));
      const isHandle = onGrip || Boolean(ev.target.closest("#draw-tool-label"));
      const isInteractive = Boolean(ev.target.closest("button, input, select, option, label, a"));
      if (!isHandle && isInteractive) return;
      const stage = els.chartStage || els.drawProps.parentElement;
      if (!stage) return;

      if (onGrip) {
        const now = Date.now();
        if (now - lastHandleDownMs <= 380) {
          lastHandleDownMs = 0;
          ev.preventDefault();
          ev.stopPropagation();
          resetPos();
          return;
        }
        lastHandleDownMs = now;
      }

      ev.stopPropagation();
      const stageRect = stage.getBoundingClientRect();
      const barRect = els.drawProps.getBoundingClientRect();
      drag = {
        startX: ev.clientX,
        startY: ev.clientY,
        origLeft: barRect.left - stageRect.left,
        origTop: barRect.top - stageRect.top,
        moved: false,
      };
    });

    window.addEventListener("pointermove", function (ev) {
      if (!drag) return;
      const dx = ev.clientX - drag.startX;
      const dy = ev.clientY - drag.startY;
      if (!drag.moved) {
        if (Math.hypot(dx, dy) < 3) return;
        drag.moved = true;
        lastHandleDownMs = 0;
        els.drawProps.classList.add("dragging");
      }
      const stage = els.chartStage || els.drawProps.parentElement;
      if (!stage) return;
      const sw = stage.clientWidth || window.innerWidth;
      const sh = stage.clientHeight || window.innerHeight;
      const bw = els.drawProps.offsetWidth || 320;
      const bh = els.drawProps.offsetHeight || 40;
      const nx = Math.max(8, Math.min(Math.max(8, sw - bw - 8), drag.origLeft + dx));
      const ny = Math.max(8, Math.min(Math.max(8, sh - bh - 44), drag.origTop + dy));
      state.drawPropsPos = { x: nx, y: ny };
      els.drawProps.classList.add("is-moved");
      els.drawProps.style.left = Math.round(nx) + "px";
      els.drawProps.style.top = Math.round(ny) + "px";
      els.drawProps.style.right = "auto";
      els.drawProps.style.bottom = "auto";
    });

    const endDrag = function () {
      if (!drag) return;
      const didMove = drag.moved;
      drag = null;
      els.drawProps.classList.remove("dragging");
      if (didMove && state.drawPropsPos) {
        saveDrawPropsPos(state.drawPropsPos);
      }
    };
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);

    if (els.drawPropsDrag) {
      els.drawPropsDrag.addEventListener("dblclick", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        resetPos();
      });
    }
    window.addEventListener("resize", applyDrawPropsPosition);
  }

  function getAllDrawingManagers() {
    const out = [];
    if (state.drawingManager) out.push({ idx: 0, dm: state.drawingManager, pane: null });
    for (let i = 1; i <= 3; i += 1) {
      const p = state.mcPanes[i];
      if (p && p.drawingManager) out.push({ idx: i, dm: p.drawingManager, pane: p });
    }
    return out;
  }

  function getDrawingManagerByIdx(idx) {
    if (idx >= 1 && idx <= 3) {
      const p = state.mcPanes[idx];
      if (p && p.drawingManager) return p.drawingManager;
    }
    return state.drawingManager;
  }

  function getActiveDrawingManager() {
    if (state.activeDrawPaneIdx > 0 && state.activeDrawPaneIdx < state.layoutCount) {
      const p = state.mcPanes[state.activeDrawPaneIdx];
      if (p && p.drawingManager && p.el && !p.el.classList.contains("hidden")) {
        return p.drawingManager;
      }
    }
    state.activeDrawPaneIdx = 0;
    return state.drawingManager;
  }

  function getActivePaneSymbol() {
    if (state.activeDrawPaneIdx > 0 && state.activeDrawPaneIdx < state.layoutCount) {
      const p = state.mcPanes[state.activeDrawPaneIdx];
      if (p && p.symbol) return p.symbol;
    }
    return state.selectedItem ? state.selectedItem.s : "";
  }

  function getActivePaneTf() {
    if (state.activeDrawPaneIdx > 0 && state.activeDrawPaneIdx < state.layoutCount) {
      const p = state.mcPanes[state.activeDrawPaneIdx];
      if (p && p.tf) return p.tf;
    }
    return state.chartTf || "1d";
  }

  function setActiveDrawingPane(idx) {
    const valid = (idx >= 1 && idx < state.layoutCount && state.mcPanes[idx] && state.mcPanes[idx].el && !state.mcPanes[idx].el.classList.contains("hidden")) ? idx : 0;
    const changed = state.activeDrawPaneIdx !== valid;
    state.activeDrawPaneIdx = valid;
    const split = state.layoutCount > 1;
    if (els.mainChartPane) els.mainChartPane.classList.toggle("mc-active", split && valid === 0);
    for (let i = 1; i <= 3; i += 1) {
      const p = state.mcPanes[i];
      if (p && p.el) p.el.classList.toggle("mc-active", split && valid === i);
    }
    if (changed && !state.syncingDrawState) {
      const dm = getActiveDrawingManager();
      if (dm && typeof dm.getStateSnapshot === "function") {
        syncDrawingUI(dm.getStateSnapshot());
      }
    }
  }

  function syncNewPaneDrawingSettings(dm) {
    if (!dm || !state.drawingManager) return;
    const src = state.drawingManager;
    dm.setMagnet(src.magnet, true);
    dm.setLocked(src.locked, true);
    dm.setHidden(src.hidden, true);
    dm.setDefaultStyle({
      color: src.defaultColor,
      width: src.defaultWidth,
      lineStyle: src.defaultLineStyle,
      labelPos: src.defaultLabelPos,
      fillOpacity: src.defaultZoneFillOpacity,
    });
    dm.setRiskConfig(buildRiskConfigPayload(), true);
    if (src.activeTemplate) dm.setActiveTemplate(src.activeTemplate, true);
    dm.setTool(src.activeTool, true);
  }

  function buildRiskConfigPayload(extra) {
    const cs = state.chartSettings;
    return Object.assign({
      capital: cs.riskCapital,
      riskPct: cs.riskPct,
      riskMode: cs.riskMode === "pct" ? "pct" : "amount",
      riskAmount: typeof cs.riskAmount === "number" && Number.isFinite(cs.riskAmount) ? cs.riskAmount : 1000,
      rrRatio: typeof cs.defaultRR === "number" && Number.isFinite(cs.defaultRR) ? cs.defaultRR : 2,
    }, extra || {});
  }

  function computePositionSizing(drawing) {
    if (!drawing || !Array.isArray(drawing.points) || drawing.points.length < 3) return null;
    const cs = state.chartSettings;
    const entry = Number(drawing.points[0].price);
    const target = Number(drawing.points[1].price);
    const stop = Number(drawing.points[2].price);
    if (!Number.isFinite(entry) || !Number.isFinite(target) || !Number.isFinite(stop)) return null;
    const reward = Math.abs(target - entry);
    const risk = Math.abs(entry - stop);
    const rrNum = risk > 1e-6 ? (reward / risk) : null;
    const rrLabel = rrNum !== null ? String(Number(rrNum.toFixed(2))) : "—";
    const riskMode = (drawing.riskMode === "amount" || drawing.riskMode === "pct")
      ? drawing.riskMode
      : (cs.riskMode === "pct" ? "pct" : "amount");
    const capital = typeof drawing.capital === "number" ? drawing.capital : cs.riskCapital;
    const riskPct = typeof drawing.riskPct === "number" ? drawing.riskPct : cs.riskPct;
    const riskAmount = typeof drawing.riskAmount === "number" ? drawing.riskAmount : (cs.riskAmount || 1000);
    const riskAmt = riskMode === "amount" ? riskAmount : (capital * (riskPct / 100));
    const rawQty = risk > 1e-6 ? (riskAmt / risk) : 0;
    const qty = (entry >= 1000 && rawQty < 1) ? Number(rawQty.toFixed(4)) : Math.floor(rawQty);
    const posVal = qty * entry;
    const estProfit = qty * reward;
    const estLoss = qty * risk;
    return {
      entry: entry,
      target: target,
      stop: stop,
      reward: reward,
      risk: risk,
      rr: rrNum,
      rrLabel: rrLabel,
      riskMode: riskMode,
      capital: capital,
      riskPct: riskPct,
      riskAmount: riskAmount,
      riskAmt: riskAmt,
      qty: qty,
      posVal: posVal,
      estProfit: estProfit,
      estLoss: estLoss,
      isShort: drawing.type === "short_pos",
    };
  }

  function handleDrawingStateChange(paneIdx, ds) {
    if (state.syncingDrawState) return;
    state.syncingDrawState = true;
    try {
      const all = getAllDrawingManagers();
      if (ds.selected) {
        state.activeDrawPaneIdx = paneIdx;
        const split = state.layoutCount > 1;
        if (els.mainChartPane) els.mainChartPane.classList.toggle("mc-active", split && paneIdx === 0);
        for (let i = 1; i <= 3; i += 1) {
          const p = state.mcPanes[i];
          if (p && p.el) p.el.classList.toggle("mc-active", split && paneIdx === i);
        }
        for (let i = 0; i < all.length; i += 1) {
          if (all[i].idx !== paneIdx) all[i].dm.clearSelection(true);
        }
      }
      // Keep active drawing tool synchronized across all panes (e.g. after completing a drawing in pane 2)
      for (let i = 0; i < all.length; i += 1) {
        if (all[i].idx !== paneIdx && all[i].dm.activeTool !== ds.tool) {
          all[i].dm.setTool(ds.tool, true);
        }
      }
      if (paneIdx === state.activeDrawPaneIdx || ds.selected || ds.tool !== "cursor") {
        syncDrawingUI(ds);
      }
    } finally {
      state.syncingDrawState = false;
    }
  }

  function broadcastDrawTool(tool) {
    const all = getAllDrawingManagers();
    if (!all.length) return;
    state.syncingDrawState = true;
    try {
      for (let i = 0; i < all.length; i += 1) {
        all[i].dm.setTool(tool, true);
      }
    } finally {
      state.syncingDrawState = false;
    }
    const active = getActiveDrawingManager();
    if (active) syncDrawingUI(active.getStateSnapshot());
  }

  function broadcastDrawMagnet(enabled) {
    const all = getAllDrawingManagers();
    for (let i = 0; i < all.length; i += 1) all[i].dm.setMagnet(enabled, true);
    const active = getActiveDrawingManager();
    if (active) syncDrawingUI(active.getStateSnapshot());
  }

  function broadcastDrawLocked(locked) {
    const all = getAllDrawingManagers();
    for (let i = 0; i < all.length; i += 1) all[i].dm.setLocked(locked, true);
    const active = getActiveDrawingManager();
    if (active) syncDrawingUI(active.getStateSnapshot());
  }

  function broadcastDrawHidden(hidden) {
    const all = getAllDrawingManagers();
    for (let i = 0; i < all.length; i += 1) all[i].dm.setHidden(hidden, true);
    const active = getActiveDrawingManager();
    if (active) syncDrawingUI(active.getStateSnapshot());
  }

  function broadcastDrawStyle(patch) {
    const active = getActiveDrawingManager();
    if (!active) return;
    const all = getAllDrawingManagers();
    for (let i = 0; i < all.length; i += 1) {
      if (all[i].dm !== active) all[i].dm.setDefaultStyle(patch);
    }
    active.setStyle(patch);
  }

  function broadcastDrawRiskConfig(cfg) {
    const active = getActiveDrawingManager();
    const all = getAllDrawingManagers();
    for (let i = 0; i < all.length; i += 1) {
      all[i].dm.setRiskConfig(cfg, all[i].dm !== active);
    }
  }

  function broadcastDrawTemplate(tpl) {
    const active = getActiveDrawingManager();
    if (!active) return;
    const all = getAllDrawingManagers();
    for (let i = 0; i < all.length; i += 1) {
      if (all[i].dm !== active) all[i].dm.setActiveTemplate(tpl, true);
    }
    active.setActiveTemplate(tpl, false);
  }

  function syncDrawingUI(ds) {
    const t = tr();
    // Keep group slot icons synced if active tool belongs to a group
    for (let i = 0; i < DRAW_GROUPS.length; i += 1) {
      const grp = DRAW_GROUPS[i];
      if (grp.tools.indexOf(ds.tool) !== -1) {
        state.groupActiveTool[grp.id] = ds.tool;
      }
      const btn = els.drawToolbar.querySelector('button[data-draw-group="' + grp.id + '"]');
      if (!btn) continue;
      const curId = state.groupActiveTool[grp.id] || grp.tools[0];
      if (btn.dataset.drawTool !== curId) {
        btn.dataset.drawTool = curId;
        const spec = TOOL_SPEC_BY_ID[curId];
        if (spec) {
          clearNode(btn);
          btn.appendChild(buildSvgIcon(spec));
        }
        const tip = (t.tools && t.tools[curId]) || curId;
        btn.title = tip;
        btn.setAttribute("aria-label", tip);
      }
      btn.classList.toggle("active", grp.tools.indexOf(ds.tool) !== -1);
    }
    if (els.favDrawBar) {
      const favBtns = els.favDrawBar.querySelectorAll("button[data-fav-draw-tool]");
      for (let i = 0; i < favBtns.length; i += 1) {
        favBtns[i].classList.toggle("active", favBtns[i].dataset.favDrawTool === ds.tool);
      }
    }
    const magBtn = els.drawToolbar.querySelector('button[data-draw-action="magnet"]');
    if (magBtn) magBtn.classList.toggle("active-toggle", ds.magnet);
    const lockBtn = els.drawToolbar.querySelector('button[data-draw-action="lock"]');
    if (lockBtn) lockBtn.classList.toggle("active-toggle", Boolean(ds.locked));
    const hideBtn = els.drawToolbar.querySelector('button[data-draw-action="hide"]');
    if (hideBtn) hideBtn.classList.toggle("active-toggle", ds.hidden);
    const undoBtn = els.drawToolbar.querySelector('button[data-draw-action="undo"]');
    if (undoBtn) undoBtn.disabled = !ds.canUndo;
    const clearBtn = els.drawToolbar.querySelector('button[data-draw-action="clear"]');
    if (clearBtn) clearBtn.disabled = ds.count === 0;

    const showProps = (state.chartSettings.drawAutoProps !== false) && (ds.tool !== "cursor" || Boolean(ds.selected));
    const wasHidden = els.drawProps.classList.contains("hidden");
    els.drawProps.classList.toggle("hidden", !showProps);

    if (showProps) {
      const activeType = ds.selected ? ds.selected.type : ds.tool;
      const rawToolLabel = (t.tools && t.tools[activeType]) || activeType;
      els.drawToolLabel.textContent = rawToolLabel.split(" (")[0].split(" — ")[0].trim();
      els.drawToolLabel.classList.toggle("dp-lbl-demand", activeType === "demand_zone");
      els.drawToolLabel.classList.toggle("dp-lbl-supply", activeType === "supply_zone");

      const dmCur = getActiveDrawingManager();
      const savedToolDef = (activeType && dmCur && typeof dmCur.getToolDefault === "function")
        ? dmCur.getToolDefault(activeType)
        : null;
      const defaultColForTool = (savedToolDef && savedToolDef.color)
        ? savedToolDef.color
        : (activeType === "demand_zone"
          ? (state.chartSettings.drawDemandColor || "#0F6B1E")
          : (activeType === "supply_zone" ? (state.chartSettings.drawSupplyColor || "#B91C1C") : ds.color));
      const curColor = (ds.selected && ds.selected.color) || defaultColForTool;
      const curOpacity = (ds.selected && typeof ds.selected.opacity === "number") ? ds.selected.opacity : (typeof ds.opacity === "number" ? ds.opacity : 1);
      const curWidth = String((ds.selected && ds.selected.width) || ds.width || 1);
      const curStyle = (ds.selected && ds.selected.lineStyle) || ds.lineStyle || "solid";

      if (els.drawColorPill && window.ZGColorPicker) {
        window.ZGColorPicker.updatePill(els.drawColorPill, curColor, curOpacity);
      }
      const drawFillPill = document.getElementById("draw-fill-pill");
      const showOpacity = FILLABLE_DRAW_TYPES.has(activeType);
      if (drawFillPill) {
        drawFillPill.classList.toggle("hidden", !showOpacity);
        if (showOpacity && window.ZGColorPicker) {
          const defFo = (activeType === "demand_zone" || activeType === "supply_zone")
            ? (typeof ds.fillOpacity === "number" ? ds.fillOpacity : 0.18)
            : (activeType === "long_pos" || activeType === "short_pos" ? 0.22 : 0.14);
          const curFillCol = (ds.selected && ds.selected.fillColor) || curColor;
          const curFo = (ds.selected && typeof ds.selected.fillOpacity === "number") ? ds.selected.fillOpacity : defFo;
          window.ZGColorPicker.updatePill(drawFillPill, curFillCol, curFo);
        }
      }
      if (els.drawWidthPills) {
        const wBtns = els.drawWidthPills.querySelectorAll("button[data-dp-width]");
        for (let i = 0; i < wBtns.length; i += 1) {
          wBtns[i].classList.toggle("active", wBtns[i].dataset.dpWidth === curWidth);
        }
      }
      if (els.drawStylePills) {
        const sBtns = els.drawStylePills.querySelectorAll("button[data-dp-style]");
        for (let i = 0; i < sBtns.length; i += 1) {
          sBtns[i].classList.toggle("active", sBtns[i].dataset.dpStyle === curStyle);
        }
      }
      const swatches = els.drawColors.querySelectorAll("button.swatch");
      for (let i = 0; i < swatches.length; i += 1) {
        swatches[i].classList.toggle("active", swatches[i].dataset.colorHex === curColor);
      }
      els.drawWidth.value = curWidth;
      els.drawLineStyle.value = curStyle;
      if (els.drawCustomColor && /^#[0-9a-fA-F]{6}$/.test(curColor)) els.drawCustomColor.value = curColor;

      if (els.drawOpacityWrap) {
        els.drawOpacityWrap.classList.toggle("hidden", !showOpacity);
        if (showOpacity) {
          const defFo = (activeType === "demand_zone" || activeType === "supply_zone")
            ? (typeof ds.fillOpacity === "number" ? ds.fillOpacity : 0.18)
            : (activeType === "long_pos" || activeType === "short_pos" ? 0.22 : 0.14);
          const curFo = (ds.selected && typeof ds.selected.fillOpacity === "number") ? ds.selected.fillOpacity : defFo;
          const pct = Math.round(curFo * 100);
          if (els.drawFillOpacity && document.activeElement !== els.drawFillOpacity) els.drawFillOpacity.value = String(pct);
          if (els.drawFillOpacityVal) els.drawFillOpacityVal.textContent = pct + "%";
        }
      }

      // Quick price label alignment pills (Right / Center / Left) for Demand/Supply Zones & Fibs
      const showLabelPos = LABEL_POS_DRAW_TYPES.has(activeType);
      if (els.drawLabelPosWrap) {
        els.drawLabelPosWrap.classList.toggle("hidden", !showLabelPos);
        if (showLabelPos) {
          const defAlign = (activeType === "fib" || activeType === "fib_ext") ? "left" : "right";
          const curAlign = (ds.selected && ds.selected.labelPos) || ds.labelPos || defAlign;
          const posBtns = els.drawLabelPosWrap.querySelectorAll("button[data-label-pos]");
          for (let i = 0; i < posBtns.length; i += 1) {
            posBtns[i].classList.toggle("active", posBtns[i].dataset.labelPos === curAlign);
          }
        }
      }

      els.drawDeleteSel.classList.toggle("hidden", !ds.selected);
      els.drawDone.classList.toggle("hidden", ds.tool !== "polyline");

      const sel = ds.selected;
      if (els.drawSelActions) {
        els.drawSelActions.classList.toggle("hidden", !sel);
        if (sel) {
          const isZone = sel.type === "demand_zone" || sel.type === "supply_zone";
          const canExtR = ["trendline", "ray", "extended", "channel", "rect", "demand_zone", "supply_zone", "fib", "fib_ext", "long_pos", "short_pos", "price_range", "frvp"].indexOf(sel.type) !== -1;
          const canExtL = ["trendline", "ray", "extended", "hray", "channel", "rect", "demand_zone", "supply_zone", "fib", "fib_ext", "price_range"].indexOf(sel.type) !== -1;
          if (els.drawExtRight) {
            els.drawExtRight.classList.toggle("hidden", !canExtR);
            const isExtR = isZone ? (sel.extendRight !== false) : Boolean(sel.extendRight || sel.type === "ray" || sel.type === "extended");
            els.drawExtRight.classList.toggle("active", isExtR);
          }
          if (els.drawExtLeft) {
            els.drawExtLeft.classList.toggle("hidden", !canExtL);
            els.drawExtLeft.classList.toggle("active", Boolean(sel.extendLeft || sel.type === "extended"));
          }
          if (els.drawLockOne) {
            els.drawLockOne.classList.toggle("active", Boolean(sel.locked));
            const iconLocked = els.drawLockOne.querySelector(".dp-lock-closed");
            const iconOpen = els.drawLockOne.querySelector(".dp-lock-open");
            if (iconLocked && iconOpen) {
              iconLocked.classList.toggle("hidden", !sel.locked);
              iconOpen.classList.toggle("hidden", Boolean(sel.locked));
            }
          }
          if (els.drawSyncTf) {
            const isAll = sel.syncScope !== "tf";
            els.drawSyncTf.classList.toggle("active", isAll);
            els.drawSyncTf.textContent = isAll ? (t.dsSyncShortAll || "All TFs") : (t.dsSyncShortTf || "This TF");
          }
        }
      }

      if (els.drawTplSelect) {
        const hideTpl = activeType === "demand_zone" || activeType === "supply_zone";
        els.drawTplSelect.classList.toggle("hidden", hideTpl);
        if (!hideTpl && document.activeElement !== els.drawTplSelect) {
          if (!sel && ds.activeTemplateId) els.drawTplSelect.value = ds.activeTemplateId;
          else if (!ds.activeTemplateId) els.drawTplSelect.value = "";
        }
      }

      const isPosTool = activeType === "long_pos" || activeType === "short_pos";
      if (els.drawRiskWrap) {
        els.drawRiskWrap.classList.toggle("hidden", !isPosTool);
        if (isPosTool) {
          const posSel = (ds.selected && (ds.selected.type === "long_pos" || ds.selected.type === "short_pos")) ? ds.selected : null;
          const mode = (posSel && (posSel.riskMode === "amount" || posSel.riskMode === "pct"))
            ? posSel.riskMode
            : (state.chartSettings.riskMode === "pct" ? "pct" : "amount");
          const cap = posSel && typeof posSel.capital === "number" ? posSel.capital : state.chartSettings.riskCapital;
          const rp = posSel && typeof posSel.riskPct === "number" ? posSel.riskPct : state.chartSettings.riskPct;
          const rAmt = posSel && typeof posSel.riskAmount === "number" ? posSel.riskAmount : (state.chartSettings.riskAmount || 1000);

          if (els.drawRiskModePills) {
            const mBtns = els.drawRiskModePills.querySelectorAll("button[data-risk-mode]");
            for (let i = 0; i < mBtns.length; i += 1) {
              mBtns[i].classList.toggle("active", mBtns[i].dataset.riskMode === mode);
            }
          }
          if (els.drawRiskAmtField) els.drawRiskAmtField.classList.toggle("hidden", mode !== "amount");
          if (els.drawRiskPctFields) els.drawRiskPctFields.classList.toggle("hidden", mode !== "pct");
          if (els.drawRiskAmount && document.activeElement !== els.drawRiskAmount) els.drawRiskAmount.value = String(rAmt);
          if (els.drawRiskCapital && document.activeElement !== els.drawRiskCapital) els.drawRiskCapital.value = String(cap);
          if (els.drawRiskPct && document.activeElement !== els.drawRiskPct) els.drawRiskPct.value = String(rp);

          const sizing = posSel ? computePositionSizing(posSel) : null;
          const curRR = (sizing && sizing.rr !== null)
            ? sizing.rr
            : (typeof state.chartSettings.defaultRR === "number" ? state.chartSettings.defaultRR : 2);

          if (els.drawRrPills) {
            const rrBtns = els.drawRrPills.querySelectorAll("button[data-rr]");
            for (let i = 0; i < rrBtns.length; i += 1) {
              const btnRr = Number(rrBtns[i].dataset.rr);
              rrBtns[i].classList.toggle("active", Number.isFinite(btnRr) && Math.abs(btnRr - curRR) < 0.02);
            }
          }
          if (els.drawRrInput && document.activeElement !== els.drawRrInput) {
            els.drawRrInput.value = Number.isFinite(curRR) ? String(Number(curRR.toFixed(2))) : "";
          }

          if (els.drawRiskQtyPill) {
            if (sizing && sizing.risk > 1e-6) {
              const actLbl = sizing.isShort ? (t.sellQtyShort || "بع") : (t.buyQtyShort || "اشترِ");
              const unitLbl = t.sharesUnit || "سهم";
              const qtyStr = sizing.qty >= 1 ? sizing.qty.toLocaleString("en-US") : String(sizing.qty);
              els.drawRiskQtyPill.textContent = actLbl + " " + qtyStr + " " + unitLbl;
              els.drawRiskQtyPill.classList.toggle("is-short", sizing.isShort);
              els.drawRiskQtyPill.classList.remove("hidden");
              els.drawRiskQtyPill.title = (t.posCostShort || "قيمة الصفقة") + ": " + Math.round(sizing.posVal).toLocaleString("en-US") +
                "  |  " + (t.dsRiskAmtShort || "المخاطرة") + ": " + Math.round(sizing.estLoss).toLocaleString("en-US") +
                "  |  " + (t.posProfitShort || "الربح المتوقع") + ": +" + Math.round(sizing.estProfit).toLocaleString("en-US");
            } else {
              els.drawRiskQtyPill.classList.add("hidden");
            }
          }
        }
      }

      if (wasHidden || state.drawPropsPos) {
        window.requestAnimationFrame(applyDrawPropsPosition);
      }
    }
    if (els.objTreePopover && !els.objTreePopover.classList.contains("hidden")) {
      renderObjectTree();
    }
  }

  // =========================================================================
  // Built-in & Custom Drawing Templates (1-Click Apply + Cloud Sync)
  // =========================================================================
  function getBuiltinDrawTemplates() {
    const t = tr();
    return [
      {
        id: "builtin_demand",
        builtin: true,
        name: t.tplDemand || "Demand Zone",
        color: "#089981",
        width: 2,
        lineStyle: "solid",
        opacity: 0.95,
        fillEnabled: true,
        fillColor: "#089981",
        fillOpacity: 0.22,
        extendRight: true,
        extendLeft: false,
        showMidline: true,
        showLabel: true,
        labelText: t.tplDemandBadge || "Demand Zone",
        syncScope: "all",
      },
      {
        id: "builtin_supply",
        builtin: true,
        name: t.tplSupply || "Supply Zone",
        color: "#f23645",
        width: 2,
        lineStyle: "solid",
        opacity: 0.95,
        fillEnabled: true,
        fillColor: "#f23645",
        fillOpacity: 0.22,
        extendRight: true,
        extendLeft: false,
        showMidline: true,
        showLabel: true,
        labelText: t.tplSupplyBadge || "Supply Zone",
        syncScope: "all",
      },
      {
        id: "builtin_key_sr",
        builtin: true,
        name: t.tplKeySr || "Key S/R Level",
        color: "#f59e0b",
        width: 2,
        lineStyle: "solid",
        opacity: 1,
        extendRight: true,
        extendLeft: false,
        showLabel: true,
        labelText: "",
        syncScope: "all",
      },
      {
        id: "builtin_golden_fib",
        builtin: true,
        name: t.tplGoldenFib || "Golden Fib (0.618/0.786)",
        color: "#f59e0b",
        width: 2,
        lineStyle: "dashed",
        opacity: 0.95,
        extendRight: true,
        extendLeft: false,
        showLabel: true,
        fibLevels: [0, 0.5, 0.618, 0.786, 1],
        reverseFib: false,
        syncScope: "all",
      },
      {
        id: "builtin_subtle_trend",
        builtin: true,
        name: t.tplSubtleTrend || "Subtle Dashed Trend",
        color: "#7c8698",
        width: 1,
        lineStyle: "dashed",
        opacity: 0.75,
        extendRight: false,
        extendLeft: false,
        showLabel: false,
        labelText: "",
        syncScope: "all",
      },
    ];
  }

  function findDrawTemplateById(tplId) {
    if (!tplId) return null;
    const builtins = getBuiltinDrawTemplates();
    for (let i = 0; i < builtins.length; i += 1) {
      if (builtins[i].id === tplId) return builtins[i];
    }
    const custom = Array.isArray(state.chartSettings.drawTemplates) ? state.chartSettings.drawTemplates : [];
    for (let i = 0; i < custom.length; i += 1) {
      if (custom[i].id === tplId) return custom[i];
    }
    return null;
  }

  function populateDrawTemplateSelects() {
    const t = tr();
    const builtins = getBuiltinDrawTemplates();
    const custom = Array.isArray(state.chartSettings.drawTemplates) ? state.chartSettings.drawTemplates : [];
    const targets = [els.drawTplSelect, els.dsTplSelect];
    for (let idx = 0; idx < targets.length; idx += 1) {
      const sel = targets[idx];
      if (!sel) continue;
      const prevVal = sel.value;
      clearNode(sel);

      const opt0 = document.createElement("option");
      opt0.value = "";
      opt0.textContent = t.dsTplNone || "Templates...";
      sel.appendChild(opt0);

      const optReset = document.createElement("option");
      optReset.value = "__reset__";
      optReset.textContent = t.dsTplReset || "Default Style";
      sel.appendChild(optReset);

      const gBuilt = document.createElement("optgroup");
      gBuilt.label = t.dsTplGroupBuiltIn || "Built-in Presets";
      for (let i = 0; i < builtins.length; i += 1) {
        const o = document.createElement("option");
        o.value = builtins[i].id;
        o.textContent = builtins[i].name;
        gBuilt.appendChild(o);
      }
      sel.appendChild(gBuilt);

      if (custom.length) {
        const gCust = document.createElement("optgroup");
        gCust.label = t.dsTplGroupCustom || "My Saved Templates";
        for (let i = 0; i < custom.length; i += 1) {
          const o = document.createElement("option");
          o.value = custom[i].id;
          o.textContent = custom[i].name;
          gCust.appendChild(o);
        }
        sel.appendChild(gCust);
      }

      if (prevVal && sel.querySelector('option[value="' + (typeof CSS !== "undefined" && CSS.escape ? CSS.escape(prevVal) : prevVal.replace(/["\\]/g, "")) + '"]')) {
        sel.value = prevVal;
      } else {
        sel.value = "";
      }
    }
    syncDsTplDeleteBtn();
  }

  function syncDsTplDeleteBtn() {
    if (!els.dsTplDelBtn || !els.dsTplSelect) return;
    const tpl = findDrawTemplateById(els.dsTplSelect.value);
    const isCustom = Boolean(tpl && !tpl.builtin);
    els.dsTplDelBtn.classList.toggle("hidden", !isCustom);
  }

  function applyDrawingTemplateById(tplId, targetDrawingId) {
    const activeDm = getActiveDrawingManager();
    if (!activeDm) return;
    if (tplId === "__reset__") {
      broadcastDrawTemplate(null);
      if (els.drawTplSelect) els.drawTplSelect.value = "";
      if (els.dsTplSelect) els.dsTplSelect.value = "";
      syncDsTplDeleteBtn();
      return;
    }
    const tpl = findDrawTemplateById(tplId);
    if (!tpl) return;
    if (targetDrawingId) {
      const editDm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
      if (editDm) editDm.applyTemplateToDrawing(targetDrawingId, tpl);
      const updated = getEditingDrawing();
      if (updated) openDrawingSettingsModal(updated, state.editingDrawingPaneIdx);
      if (els.dsTplSelect) els.dsTplSelect.value = tpl.id;
      syncDsTplDeleteBtn();
    } else {
      broadcastDrawTemplate(tpl);
    }
  }

  function saveCustomDrawTemplateFromDrawing(name, drawing) {
    const cleanName = String(name || "").trim().slice(0, 28);
    if (!cleanName || !drawing) return null;
    const list = Array.isArray(state.chartSettings.drawTemplates) ? state.chartSettings.drawTemplates.slice() : [];
    if (list.length >= MAX_DRAW_TEMPLATES) list.shift();
    const tpl = {
      id: "dtpl_" + Date.now().toString(36),
      name: cleanName,
      color: drawing.color || "#2962ff",
      width: Number(drawing.width) || 2,
      lineStyle: drawing.lineStyle || "solid",
      opacity: typeof drawing.opacity === "number" ? drawing.opacity : 1,
      fillEnabled: drawing.fillEnabled !== false,
      fillColor: drawing.fillColor || drawing.color || "#2962ff",
      fillOpacity: typeof drawing.fillOpacity === "number" ? drawing.fillOpacity : 0.14,
      extendRight: Boolean(drawing.extendRight),
      extendLeft: Boolean(drawing.extendLeft),
      showMidline: Boolean(drawing.showMidline),
      showLabel: drawing.showLabel !== false,
      labelText: (drawing.type === "text" || drawing.type === "callout") ? "" : String(drawing.labelText || "").slice(0, 48),
      fontSize: Number(drawing.fontSize) || 12,
      syncScope: drawing.syncScope === "tf" ? "tf" : "all",
    };
    if (Array.isArray(drawing.fibLevels) && drawing.fibLevels.length) tpl.fibLevels = drawing.fibLevels.slice();
    if (typeof drawing.reverseFib === "boolean") tpl.reverseFib = drawing.reverseFib;
    list.push(tpl);
    state.chartSettings.drawTemplates = list;
    saveChartSettings(false);
    populateDrawTemplateSelects();
    if (els.dsTplSelect) els.dsTplSelect.value = tpl.id;
    syncDsTplDeleteBtn();
    return tpl;
  }

  function deleteCustomDrawTemplate(tplId) {
    if (!tplId) return;
    const list = Array.isArray(state.chartSettings.drawTemplates) ? state.chartSettings.drawTemplates : [];
    state.chartSettings.drawTemplates = list.filter(function (x) { return x.id !== tplId; });
    saveChartSettings(false);
    populateDrawTemplateSelects();
  }

  // =========================================================================
  // Per-Drawing Settings Modal, Object Tree & Keyboard Shortcuts Guide
  // =========================================================================
  const FILLABLE_DRAW_TYPES = new Set(["rect", "demand_zone", "supply_zone", "channel", "triangle", "ellipse", "pitchfork", "fib", "long_pos", "short_pos", "price_range", "date_range", "date_price_range", "frvp", "measure", "text"]);
  const EXTENDABLE_DRAW_TYPES = new Set(["trendline", "ray", "extended", "hray", "channel", "rect", "demand_zone", "supply_zone", "fib", "fib_ext", "long_pos", "short_pos", "price_range", "frvp"]);
  const MIDLINE_DRAW_TYPES = new Set(["rect", "demand_zone", "supply_zone", "channel", "price_range", "avwap"]);
  const LABEL_POS_DRAW_TYPES = new Set(["demand_zone", "supply_zone", "fib", "fib_ext", "hline", "rect"]);
  const END_CAP_DRAW_TYPES = new Set(["trendline", "ray", "extended", "arrow"]);
  const ROUNDABLE_DRAW_TYPES = new Set(["rect", "demand_zone", "supply_zone", "text", "callout"]);
  const TREND_STAT_DRAW_TYPES = new Set(["trendline", "ray", "extended"]);
  const ALL_FIB_RETRACE_OPTS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.272, 1.618, 2.618];
  const ALL_FIB_EXT_OPTS = [0, 0.5, 0.618, 1, 1.272, 1.618, 2, 2.618];
  const FIB_DEF_COLORS = ["#787b86", "#f23645", "#ff9800", "#4caf50", "#089981", "#2962ff", "#787b86", "#ab47bc", "#ec407a", "#0ea5e9"];

  function setDrawingSettingsTab(tab) {
    const btns = document.querySelectorAll("button[data-ds-tab]");
    for (let i = 0; i < btns.length; i += 1) {
      btns[i].classList.toggle("active", btns[i].dataset.dsTab === tab);
    }
    const map = {
      style: "ds-panel-style",
      text: "ds-panel-text",
      coords: "ds-panel-coords",
      visibility: "ds-panel-visibility",
    };
    const keys = Object.keys(map);
    for (let i = 0; i < keys.length; i += 1) {
      const p = document.getElementById(map[keys[i]]);
      if (p) p.classList.toggle("hidden", keys[i] !== tab);
    }
  }

  function getEditingDrawing() {
    const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
    if (!dm || !state.editingDrawingId) return null;
    return dm.getAllDrawings().find(function (d) { return d.id === state.editingDrawingId; }) || null;
  }

  function renderDsFibLevels(drawing) {
    if (!els.dsFibLevelsGrid || !drawing) return;
    clearNode(els.dsFibLevelsGrid);
    const baseOpts = drawing.type === "fib_ext" ? ALL_FIB_EXT_OPTS.slice() : ALL_FIB_RETRACE_OPTS.slice();
    const curLvls = Array.isArray(drawing.fibLevels) && drawing.fibLevels.length
      ? drawing.fibLevels.slice()
      : (drawing.type === "fib_ext" ? [0, 0.618, 1, 1.272, 1.618, 2.618] : [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.272, 1.618]);
    for (let i = 0; i < curLvls.length; i += 1) {
      if (baseOpts.indexOf(curLvls[i]) === -1) baseOpts.push(curLvls[i]);
    }
    baseOpts.sort(function (a, b) { return a - b; });
    const activeSet = new Set(curLvls);
    const customCols = drawing.fibLevelColors && typeof drawing.fibLevelColors === "object" ? drawing.fibLevelColors : {};

    for (let i = 0; i < baseOpts.length; i += 1) {
      const val = baseOpts[i];
      const key = String(val);
      const chip = document.createElement("div");
      chip.className = "ds-fib-chip";

      const leftLbl = document.createElement("label");
      leftLbl.className = "ds-fib-chip-left";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.value = key;
      cb.checked = activeSet.has(val);
      cb.addEventListener("change", function () {
        const checked = [];
        const boxes = els.dsFibLevelsGrid.querySelectorAll("input[type='checkbox']:checked");
        for (let k = 0; k < boxes.length; k += 1) checked.push(Number(boxes[k].value));
        const editDm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        if (editDm && state.editingDrawingId && checked.length) {
          editDm.updateDrawingById(state.editingDrawingId, { fibLevels: checked }, true);
        }
      });
      const sp = document.createElement("span");
      sp.className = "num";
      sp.textContent = key;
      leftLbl.appendChild(cb);
      leftLbl.appendChild(sp);

      const swBtn = document.createElement("button");
      swBtn.type = "button";
      swBtn.className = "ds-fib-swatch";
      const rawCol = Object.prototype.hasOwnProperty.call(customCols, key) ? customCols[key] : "";
      const curCol = CSS_COLOR_RE.test(String(rawCol || "")) ? String(rawCol) : FIB_DEF_COLORS[i % FIB_DEF_COLORS.length];
      swBtn.style.backgroundColor = curCol;
      swBtn.title = key;
      swBtn.addEventListener("click", function () {
        if (!window.ZGColorPicker) return;
        const cur = getEditingDrawing();
        const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        if (!cur || !dm) return;
        const startC = (cur.fibLevelColors && Object.prototype.hasOwnProperty.call(cur.fibLevelColors, key) && CSS_COLOR_RE.test(String(cur.fibLevelColors[key] || ""))) ? cur.fibLevelColors[key] : curCol;
        window.ZGColorPicker.open(swBtn, {
          color: startC,
          showAlpha: false,
          onChange: function (res) {
            if (CSS_COLOR_RE.test(String(res.hex || ""))) swBtn.style.backgroundColor = res.hex;
            const patchCols = {};
            patchCols[key] = res.hex;
            dm.updateDrawingById(cur.id, { fibSingleColor: false, fibLevelColors: patchCols }, true);
            const singleChk = document.getElementById("ds-fib-single-color");
            if (singleChk) singleChk.checked = false;
          },
        });
      });

      chip.appendChild(leftLbl);
      chip.appendChild(swBtn);
      els.dsFibLevelsGrid.appendChild(chip);
    }
  }

  function renderDsPositionSummary(drawing) {
    const sumEl = document.getElementById("ds-pos-summary");
    const sizing = computePositionSizing(drawing);
    if (!sizing) return;
    if (els.dsRrPills) {
      const rrBtns = els.dsRrPills.querySelectorAll("button[data-ds-rr]");
      for (let i = 0; i < rrBtns.length; i += 1) {
        const bVal = Number(rrBtns[i].dataset.dsRr);
        rrBtns[i].classList.toggle("active", sizing.rr !== null && Number.isFinite(bVal) && Math.abs(bVal - sizing.rr) < 0.02);
      }
    }
    if (els.dsRrInput && document.activeElement !== els.dsRrInput) {
      els.dsRrInput.value = sizing.rr !== null ? String(Number(sizing.rr.toFixed(2))) : "";
    }
    if (!sumEl) return;
    const t = tr();
    const actLbl = sizing.isShort ? (t.sellQtyShort || "بع") : (t.buyQtyShort || "اشترِ");
    const unitLbl = t.sharesUnit || "سهم";
    const qtyStr = sizing.qty >= 1 ? sizing.qty.toLocaleString("en-US") : String(sizing.qty);
    sumEl.textContent = "1:" + sizing.rrLabel +
      "  ·  " + actLbl + " " + qtyStr + " " + unitLbl +
      "  ·  " + (t.posCostShort || "قيمة الصفقة") + ": " + Math.round(sizing.posVal).toLocaleString("en-US") +
      "  ·  " + (t.dsRiskAmtShort || "المخاطرة") + ": " + Math.round(sizing.estLoss).toLocaleString("en-US") +
      "  ·  " + (t.posProfitShort || "الربح المتوقع") + ": +" + Math.round(sizing.estProfit).toLocaleString("en-US");
  }

  function renderDsCoordsList(drawing) {
    if (!els.dsCoordsList || !drawing) return;
    const t = tr();
    clearNode(els.dsCoordsList);
    const pts = Array.isArray(drawing.points) ? drawing.points : [];
    const isPos = drawing.type === "long_pos" || drawing.type === "short_pos";
    const maxPts = isPos ? Math.min(3, pts.length) : Math.min(4, pts.length);
    const posNames = [t.dsEntryPrice || "Entry", t.dsTargetPrice || "Target", t.dsStopPrice || "Stop"];

    for (let i = 0; i < maxPts; i += 1) {
      const card = document.createElement("div");
      card.className = "ds-coord-row";

      const top = document.createElement("div");
      top.className = "ds-coord-top";
      const lbl = document.createElement("label");
      lbl.className = "cs-label";
      lbl.textContent = isPos ? posNames[i] : ((t.dsPricePt || "Price") + " " + (i + 1));
      const inp = document.createElement("input");
      inp.type = "number";
      inp.step = "any";
      inp.min = "0.0001";
      inp.dir = "ltr";
      inp.className = "field-input ds-num-field";
      inp.value = String(Number(pts[i].price.toFixed(4)));
      (function (ptIdx) {
        inp.addEventListener("input", function () {
          const cur = getEditingDrawing();
          const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
          const nv = Number(inp.value);
          if (!cur || !dm || !Number.isFinite(nv) || nv <= 0) return;
          const prices = cur.points.map(function (p) { return p.price; });
          prices[ptIdx] = nv;
          const patch = { pointPrices: prices };
          if (isPos && ptIdx === 1) patch.rrRatio = null;
          dm.updateDrawingById(cur.id, patch, true);
          if (isPos) renderDsPositionSummary(getEditingDrawing());
        });
      })(i);
      top.appendChild(lbl);
      top.appendChild(inp);
      card.appendChild(top);

      // Bar time readout + -1 / +1 bar nudge controls
      if (drawing.type !== "hline") {
        const bot = document.createElement("div");
        bot.className = "ds-coord-time";
        const timeSpan = document.createElement("span");
        timeSpan.className = "num";
        const rawT = pts[i].time;
        timeSpan.textContent = rawT ? String(rawT) : ("Bar #" + Math.round(pts[i].logical || 0));
        const nudge = document.createElement("div");
        nudge.className = "ds-nudge-group";
        const mkNudge = function (delta, txt) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "ds-nudge-btn num";
          b.textContent = txt;
          b.addEventListener("click", function () {
            const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
            if (!dm || !state.editingDrawingId) return;
            dm.shiftPointLogical(state.editingDrawingId, i, delta);
            const updated = getEditingDrawing();
            if (updated) renderDsCoordsList(updated);
          });
          return b;
        };
        nudge.appendChild(mkNudge(-5, "-5"));
        nudge.appendChild(mkNudge(-1, "-1"));
        nudge.appendChild(mkNudge(1, "+1"));
        nudge.appendChild(mkNudge(5, "+5"));
        bot.appendChild(timeSpan);
        bot.appendChild(nudge);
        card.appendChild(bot);
      }

      els.dsCoordsList.appendChild(card);
    }

    if (els.dsPosRiskBox) {
      els.dsPosRiskBox.classList.toggle("hidden", !isPos);
      if (isPos) {
        const mode = (drawing.riskMode === "amount" || drawing.riskMode === "pct")
          ? drawing.riskMode
          : (state.chartSettings.riskMode === "pct" ? "pct" : "amount");
        if (els.dsRiskModePills) {
          const mBtns = els.dsRiskModePills.querySelectorAll("button[data-ds-risk-mode]");
          for (let k = 0; k < mBtns.length; k += 1) {
            mBtns[k].classList.toggle("active", mBtns[k].dataset.dsRiskMode === mode);
          }
        }
        if (els.dsRiskAmtRow) els.dsRiskAmtRow.classList.toggle("hidden", mode !== "amount");
        if (els.dsRiskCapRow) els.dsRiskCapRow.classList.toggle("hidden", mode !== "pct");
        if (els.dsRiskPctRow) els.dsRiskPctRow.classList.toggle("hidden", mode !== "pct");
        if (els.dsRiskAmount && document.activeElement !== els.dsRiskAmount) {
          els.dsRiskAmount.value = String(typeof drawing.riskAmount === "number" ? drawing.riskAmount : (state.chartSettings.riskAmount || 1000));
        }
        if (els.dsRiskCap && document.activeElement !== els.dsRiskCap) {
          els.dsRiskCap.value = String(typeof drawing.capital === "number" ? drawing.capital : state.chartSettings.riskCapital);
        }
        if (els.dsRiskPct && document.activeElement !== els.dsRiskPct) {
          els.dsRiskPct.value = String(typeof drawing.riskPct === "number" ? drawing.riskPct : state.chartSettings.riskPct);
        }
        renderDsPositionSummary(drawing);
      }
    }
  }

  function openDrawingSettingsModal(drawing, paneIdx) {
    if (!drawing || !els.dsBackdrop) return;
    closeAllDropdowns(null);
    closeChartContextMenu();
    state.editingDrawingId = drawing.id;
    state.editingDrawingPaneIdx = typeof paneIdx === "number" ? paneIdx : state.activeDrawPaneIdx;
    const t = tr();
    const byId = function (id) { return document.getElementById(id); };
    setDrawingSettingsTab("style");

    const toolTitle = (t.tools && t.tools[drawing.type]) || drawing.type;
    if (els.dsModalTitle) els.dsModalTitle.textContent = (t.dsTitle || "Drawing Settings") + " — " + toolTitle.split(" (")[0];
    populateDrawTemplateSelects();
    if (els.dsTplName) els.dsTplName.value = "";

    // Tab 1: Style & Stroke
    const col = drawing.color || "#2962ff";
    const strokeAlpha = typeof drawing.opacity === "number" ? drawing.opacity : 1;
    const strokeChk = byId("ds-stroke-enabled");
    if (strokeChk) strokeChk.checked = drawing.strokeEnabled !== false;
    if (els.dsColor) els.dsColor.value = /^#[0-9a-fA-F]{6}$/.test(col) ? col : "#2962ff";
    if (els.dsColorPill && window.ZGColorPicker) window.ZGColorPicker.updatePill(els.dsColorPill, col, strokeAlpha);
    const wStr = String(drawing.width || 2);
    if (els.dsWidth) els.dsWidth.value = wStr;
    syncSegGroup("ds-width-pills", "data-ds-width", wStr);
    const stStr = drawing.lineStyle || "solid";
    if (els.dsLineStyle) els.dsLineStyle.value = stStr;
    syncSegGroup("ds-linestyle-pills", "data-ds-style", stStr);

    const opPct = Math.round(strokeAlpha * 100);
    if (els.dsOpacity) els.dsOpacity.value = String(opPct);
    if (els.dsOpacityVal) els.dsOpacityVal.textContent = opPct + "%";

    // End caps & Corner rounding
    const hasCaps = END_CAP_DRAW_TYPES.has(drawing.type);
    const capsRow = byId("ds-end-caps-row");
    if (capsRow) {
      capsRow.classList.toggle("hidden", !hasCaps);
      if (hasCaps) {
        const le = byId("ds-left-end");
        const re = byId("ds-right-end");
        if (le) le.value = drawing.leftEnd || "normal";
        if (re) re.value = drawing.rightEnd || (drawing.type === "arrow" ? "arrow" : "normal");
      }
    }
    const hasRad = ROUNDABLE_DRAW_TYPES.has(drawing.type);
    const radRow = byId("ds-radius-row");
    if (radRow) {
      radRow.classList.toggle("hidden", !hasRad);
      if (hasRad) {
        const rv = clampInt(drawing.borderRadius, 0, 14, 0);
        const rInp = byId("ds-border-radius");
        const rVal = byId("ds-border-radius-val");
        if (rInp) rInp.value = String(rv);
        if (rVal) rVal.textContent = rv + "px";
      }
    }

    // Fill section
    const hasFill = FILLABLE_DRAW_TYPES.has(drawing.type);
    if (els.dsFillSection) els.dsFillSection.classList.toggle("hidden", !hasFill);
    if (hasFill) {
      if (els.dsFillEnabled) els.dsFillEnabled.checked = drawing.fillEnabled !== false;
      const fc = drawing.fillColor || col;
      if (els.dsFillColor) els.dsFillColor.value = /^#[0-9a-fA-F]{6}$/.test(fc) ? fc : "#2962ff";
      const defFill = (drawing.type === "long_pos" || drawing.type === "short_pos") ? 0.22 : ((drawing.type === "demand_zone" || drawing.type === "supply_zone") ? 0.18 : 0.14);
      const fillAlpha = typeof drawing.fillOpacity === "number" ? drawing.fillOpacity : defFill;
      const foPct = Math.round(fillAlpha * 100);
      if (els.dsFillOpacity) els.dsFillOpacity.value = String(foPct);
      if (els.dsFillOpacityVal) els.dsFillOpacityVal.textContent = foPct + "%";
      if (els.dsFillColorPill && window.ZGColorPicker) window.ZGColorPicker.updatePill(els.dsFillColorPill, fc, fillAlpha);
      const gradChk = byId("ds-fill-gradient");
      if (gradChk) gradChk.checked = Boolean(drawing.fillGradient);
    }

    // Extend & Midline
    const canExt = EXTENDABLE_DRAW_TYPES.has(drawing.type);
    const hasMid = MIDLINE_DRAW_TYPES.has(drawing.type);
    const extMidBlock = byId("ds-ext-mid-block");
    if (extMidBlock) extMidBlock.classList.toggle("hidden", !canExt && !hasMid);
    if (els.dsExtendSection) els.dsExtendSection.classList.toggle("hidden", !canExt);
    if (canExt) {
      const isZone = drawing.type === "demand_zone" || drawing.type === "supply_zone";
      if (els.dsExtendRight) els.dsExtendRight.checked = isZone ? (drawing.extendRight !== false) : Boolean(drawing.extendRight || drawing.type === "ray" || drawing.type === "extended");
      if (els.dsExtendLeft) els.dsExtendLeft.checked = Boolean(drawing.extendLeft || drawing.type === "extended");
    }
    if (els.dsMidlineRow) els.dsMidlineRow.classList.toggle("hidden", !hasMid);
    if (hasMid) {
      if (els.dsShowMidline) els.dsShowMidline.checked = drawing.type === "channel" ? (drawing.showMidline !== false) : Boolean(drawing.showMidline);
      const midPill = byId("ds-midline-color-pill");
      if (midPill && window.ZGColorPicker) window.ZGColorPicker.updatePill(midPill, drawing.midlineColor || col);
      const midSel = byId("ds-midline-style");
      if (midSel) midSel.value = drawing.midlineStyle || "dashed";
    }

    // Tool-specific blocks: Trendline stats, Position colors, FRVP, AVWAP, Fibonacci
    const isTrend = TREND_STAT_DRAW_TYPES.has(drawing.type);
    const trendBox = byId("ds-trend-extras");
    if (trendBox) {
      trendBox.classList.toggle("hidden", !isTrend);
      if (isTrend) {
        const sPd = byId("ds-show-price-diff"); if (sPd) sPd.checked = Boolean(drawing.showPriceDiff);
        const sBc = byId("ds-show-bars"); if (sBc) sBc.checked = Boolean(drawing.showBarsCount);
        const sAn = byId("ds-show-angle"); if (sAn) sAn.checked = Boolean(drawing.showAngle);
        const sMd = byId("ds-show-mid-dot"); if (sMd) sMd.checked = Boolean(drawing.showMidDot);
      }
    }

    const isPos = drawing.type === "long_pos" || drawing.type === "short_pos";
    const posColBox = byId("ds-pos-colors-section");
    if (posColBox) {
      posColBox.classList.toggle("hidden", !isPos);
      if (isPos && window.ZGColorPicker) {
        window.ZGColorPicker.updatePill(byId("ds-profit-color-pill"), drawing.profitColor || "#089981");
        window.ZGColorPicker.updatePill(byId("ds-stop-color-pill"), drawing.stopColor || "#f23645");
        window.ZGColorPicker.updatePill(byId("ds-entry-color-pill"), drawing.entryColor || "#94a3b8");
      }
    }

    const isFrvp = drawing.type === "frvp";
    const frvpBox = byId("ds-frvp-section");
    if (frvpBox) {
      frvpBox.classList.toggle("hidden", !isFrvp);
      if (isFrvp) {
        const rCnt = clampInt(drawing.frvpRows, 12, 60, 28);
        const fRows = byId("ds-frvp-rows"); if (fRows) fRows.value = String(rCnt);
        const fVal = byId("ds-frvp-rows-val"); if (fVal) fVal.textContent = String(rCnt);
        if (window.ZGColorPicker) {
          window.ZGColorPicker.updatePill(byId("ds-frvp-poc-pill"), drawing.frvpPocColor || "#f59e0b");
          window.ZGColorPicker.updatePill(byId("ds-frvp-va-pill"), drawing.frvpVaColor || col);
        }
      }
    }

    const isAvwap = drawing.type === "avwap";
    const avwapBox = byId("ds-avwap-section");
    if (avwapBox) {
      avwapBox.classList.toggle("hidden", !isAvwap);
      if (isAvwap) {
        const b2 = byId("ds-avwap-band2"); if (b2) b2.checked = Boolean(drawing.avwapBand2);
        if (window.ZGColorPicker) window.ZGColorPicker.updatePill(byId("ds-avwap-band-pill"), drawing.avwapBandColor || col);
      }
    }

    const isFib = drawing.type === "fib" || drawing.type === "fib_ext";
    if (els.dsFibSection) els.dsFibSection.classList.toggle("hidden", !isFib);
    if (isFib) {
      if (els.dsFibReverse) els.dsFibReverse.checked = Boolean(drawing.reverseFib);
      const fPct = byId("ds-fib-show-pct"); if (fPct) fPct.checked = drawing.fibShowPercent !== false;
      const fPr = byId("ds-fib-show-prices"); if (fPr) fPr.checked = drawing.fibShowPrices !== false;
      const fSin = byId("ds-fib-single-color"); if (fSin) fSin.checked = Boolean(drawing.fibSingleColor);
      renderDsFibLevels(drawing);
    }

    // Tab 2: Text, Typography & Placement
    if (els.dsShowLabel) els.dsShowLabel.checked = drawing.showLabel !== false;
    const spChk = byId("ds-show-price"); if (spChk) spChk.checked = drawing.showPrice !== false;
    if (els.dsLabelText) els.dsLabelText.value = (drawing.type === "text" || drawing.type === "callout") ? (drawing.text || "") : (drawing.labelText || "");
    const tcAuto = byId("ds-text-color-auto");
    if (tcAuto) tcAuto.checked = !drawing.textColor;
    if (window.ZGColorPicker) {
      window.ZGColorPicker.updatePill(byId("ds-text-color-pill"), drawing.textColor || (state.theme === "dark" ? "#f2f4f8" : "#131722"));
      window.ZGColorPicker.updatePill(byId("ds-label-bg-pill"), drawing.labelBgColor || (state.theme === "dark" ? "rgba(18, 21, 28, 0.9)" : "rgba(255, 255, 255, 0.94)"));
    }
    if (els.dsFontSize) els.dsFontSize.value = String(drawing.fontSize || 12);
    const bBtn = byId("ds-font-bold");
    if (bBtn) { const on = drawing.fontBold !== false; bBtn.setAttribute("aria-pressed", String(on)); bBtn.classList.toggle("active", on); }
    const iBtn = byId("ds-font-italic");
    if (iBtn) { const on = Boolean(drawing.fontItalic); iBtn.setAttribute("aria-pressed", String(on)); iBtn.classList.toggle("active", on); }
    syncSegGroup("ds-label-style-pills", "data-ds-lstyle", drawing.labelStyle || state.chartSettings.drawLabelStyle || "pill");
    const defPos = (drawing.type === "fib" || drawing.type === "fib_ext") ? "left" : "right";
    const curLPos = drawing.labelPos || defPos;
    if (els.dsLabelPos) els.dsLabelPos.value = curLPos;
    syncSegGroup("ds-label-pos-pills", "data-ds-lpos", curLPos);
    syncSegGroup("ds-label-valign-pills", "data-ds-valign", drawing.labelVAlign || "middle");

    // Tab 3: Coordinates
    renderDsCoordsList(drawing);

    // Tab 4: Visibility & Layering
    const curScope = drawing.syncScope === "tf" ? "tf" : drawing.syncScope === "custom" ? "custom" : "all";
    if (els.dsSyncScope) els.dsSyncScope.value = curScope;
    const customTfsWrap = byId("ds-custom-tfs-wrap");
    if (customTfsWrap) {
      customTfsWrap.classList.toggle("hidden", curScope !== "custom");
      const visSet = Array.isArray(drawing.visibleTfs) ? new Set(drawing.visibleTfs) : null;
      const boxes = customTfsWrap.querySelectorAll("input[type='checkbox']");
      for (let i = 0; i < boxes.length; i += 1) {
        boxes[i].checked = visSet ? visSet.has(boxes[i].value) : true;
      }
    }
    if (els.dsLockOne) els.dsLockOne.checked = Boolean(drawing.locked);
    if (els.dsHideOne) els.dsHideOne.checked = Boolean(drawing.hidden);

    els.dsBackdrop.classList.remove("hidden");
  }

  function closeDrawingSettingsModal() {
    if (els.dsBackdrop) els.dsBackdrop.classList.add("hidden");
    if (window.ZGColorPicker) window.ZGColorPicker.close();
    state.editingDrawingId = null;
  }

  function renderObjectTree() {
    const dm = getActiveDrawingManager();
    if (!els.objTreeList || !dm) return;
    const t = tr();
    const list = dm.getAllDrawings();
    const selId = dm.selectedId;
    clearNode(els.objTreeList);
    if (!list.length) {
      const empty = document.createElement("div");
      empty.className = "empty-cell";
      empty.textContent = t.objTreeEmpty || "No drawings.";
      els.objTreeList.appendChild(empty);
      return;
    }

    for (let i = list.length - 1; i >= 0; i -= 1) {
      const d = list[i];
      const row = document.createElement("div");
      row.className = "obj-row" + (d.id === selId ? " selected" : "");

      const mainBtn = document.createElement("button");
      mainBtn.type = "button";
      mainBtn.className = "obj-row-main";
      const dot = document.createElement("span");
      dot.className = "cmp-dot";
      dot.style.backgroundColor = CSS_COLOR_RE.test(String(d.color || "")) ? d.color : "#2962ff";
      mainBtn.appendChild(dot);
      const nameSpan = document.createElement("span");
      const baseName = ((t.tools && t.tools[d.type]) || d.type).split(" (")[0];
      const extra = d.labelText || d.text || (d.points && d.points[0] ? fmtNum(d.points[0].price) : "");
      nameSpan.textContent = extra ? (baseName + " · " + extra) : baseName;
      mainBtn.appendChild(nameSpan);
      const scopeTag = document.createElement("span");
      const isAllScope = d.syncScope !== "tf";
      scopeTag.className = "obj-scope-tag" + (isAllScope ? " mtf" : "");
      scopeTag.textContent = d.syncScope === "custom" ? (t.dsSyncShortCustom || "Custom") : (isAllScope ? (t.dsSyncShortAll || "All TFs") : tfLabel(d.originTf || getActivePaneTf()));
      mainBtn.appendChild(scopeTag);
      mainBtn.addEventListener("click", function () {
        dm.selectById(d.id);
      });
      row.appendChild(mainBtn);

      const btns = document.createElement("div");
      btns.className = "obj-row-btns";

      const eyeBtn = document.createElement("button");
      eyeBtn.type = "button";
      eyeBtn.className = "obj-act-btn" + (d.hidden ? " active" : "");
      eyeBtn.appendChild(d.hidden
        ? makeMiniSvg(["M17.94 17.94A10.1 10.1 0 0 1 12 20c-7 0-11-8-11-8a18.5 18.5 0 0 1 5.06-5.94M9.9 4.24A9.1 9.1 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19", "M1 1l22 22"])
        : makeMiniSvg(["M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"], [[12, 12, 3]]));
      eyeBtn.title = t.dsHideOne || "Hide";
      eyeBtn.addEventListener("click", function () {
        dm.updateDrawingById(d.id, { hidden: !d.hidden }, false);
      });
      btns.appendChild(eyeBtn);

      const lockBtn = document.createElement("button");
      lockBtn.type = "button";
      lockBtn.className = "obj-act-btn" + (d.locked ? " active" : "");
      lockBtn.appendChild(d.locked
        ? buildSvgIcon({ rects: [[5, 11, 14, 10, 2]], paths: ["M8 11V7a4 4 0 0 1 8 0v4"] })
        : buildSvgIcon({ rects: [[5, 11, 14, 10, 2]], paths: ["M8 11V7a4 4 0 0 1 7.6-1.7"] }));
      lockBtn.title = t.dsLockOne || "Lock";
      lockBtn.addEventListener("click", function () {
        dm.updateDrawingById(d.id, { locked: !d.locked }, false);
      });
      btns.appendChild(lockBtn);

      const cfgBtn = document.createElement("button");
      cfgBtn.type = "button";
      cfgBtn.className = "obj-act-btn";
      cfgBtn.appendChild(makeMiniSvg(["M12 3v3M12 18v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M3 12h3M18 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12"], [[12, 12, 3.2]]));
      cfgBtn.title = t.dsTitle || "Settings";
      cfgBtn.addEventListener("click", function () {
        openDrawingSettingsModal(d, state.activeDrawPaneIdx);
      });
      btns.appendChild(cfgBtn);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "obj-act-btn danger";
      delBtn.appendChild(makeMiniSvg(["M18 6L6 18M6 6l12 12"]));
      delBtn.title = t.deleteBtn || "Delete";
      delBtn.addEventListener("click", function () {
        dm.deleteById(d.id);
      });
      btns.appendChild(delBtn);

      row.appendChild(btns);
      els.objTreeList.appendChild(row);
    }
  }

  function openObjectTree(anchorEl) {
    if (!els.objTreePopover) return;
    const willOpen = els.objTreePopover.classList.contains("hidden");
    closeAllDropdowns(willOpen ? els.objTreePopover : null);
    if (!willOpen) return;
    renderObjectTree();
    els.objTreePopover.classList.remove("hidden");
    if (isMobileSheetViewport()) {
      els.objTreePopover.style.top = "";
      els.objTreePopover.style.left = "";
    } else {
      const rect = anchorEl ? anchorEl.getBoundingClientRect() : { top: 120, right: 52, left: 52 };
      const top = Math.max(54, Math.min(window.innerHeight - 360, rect.top - 80));
      const left = rect.right + 8 + 280 <= window.innerWidth ? rect.right + 8 : Math.max(8, rect.left - 288);
      els.objTreePopover.style.top = top + "px";
      els.objTreePopover.style.left = left + "px";
    }
    syncMobileSheetBackdrop();
  }

  function renderShortcutsGrid() {
    if (!els.shortcutsGrid) return;
    const t = tr();
    clearNode(els.shortcutsGrid);
    const groups = [
      {
        title: t.scCatDraw || "Drawing Tools",
        items: [
          ["Ctrl + F", (t.tools && t.tools.demand_zone) || "Demand Zone"],
          ["Ctrl + D", (t.tools && t.tools.supply_zone) || "Supply Zone"],
          ["Alt + T", (t.tools && t.tools.trendline) || "Trendline"],
          ["Alt + H", (t.tools && t.tools.hline) || "Horizontal Line"],
          ["Alt + V", (t.tools && t.tools.vline) || "Vertical Line"],
          ["Alt + J", (t.tools && t.tools.hray) || "Horizontal Ray"],
          ["Alt + C", (t.tools && t.tools.channel) || "Parallel Channel"],
          ["Alt + R", state.lang !== "en" ? "تحجيم تلقائي وإعادة ضبط الشارت" : "Auto-Scale & Reset Chart View"],
          ["Alt + F", (t.tools && t.tools.fib) || "Fibonacci Retracement"],
          ["Alt + E", (t.tools && t.tools.fib_ext) || "Fibonacci Extension"],
          ["Alt + L", (t.tools && t.tools.long_pos) || "Long Position"],
          ["Alt + S", (t.tools && t.tools.short_pos) || "Short Position"],
          ["Alt + Q", (t.tools && t.tools.price_range) || "Price Range"],
          ["Alt + K", (t.tools && t.tools.frvp) || "Fixed Range Volume Profile"],
          ["Alt + A", (t.tools && t.tools.avwap) || "Anchored VWAP"],
          ["Alt + M", (t.tools && t.tools.measure) || "Measure"],
          ["Alt + N", (t.tools && t.tools.text) || "Text Note"],
          ["Alt + B", (t.tools && t.tools.brush) || "Brush"],
          ["Alt + P", (t.tools && t.tools.polyline) || "Polyline"],
        ],
      },
      {
        title: t.scCatNav || "Chart & Controls",
        items: [
          ["Alt + G", (t.tools && t.tools.magnet) || "OHLC Magnet"],
          ["Alt + O", (t.tools && t.tools.objects) || "Object Tree"],
          ["Alt + D", t.ctxDuplicateDrawing || "Duplicate Drawing"],
          ["Double Click", t.ctxEditDrawing || "Drawing Settings"],
          ["Delete", t.ctxDeleteDrawing || "Delete Selected"],
          ["Ctrl + Z", (t.tools && t.tools.undo) || "Undo"],
          ["Shift + F", t.fullscreenMenu || "Chart Fullscreen"],
          ["Shift + L", t.ctxLogScale || "Log Scale"],
          ["/  or  Ctrl+K", t.quickSearchPh ? t.quickSearchPh.split("(")[0].trim() : "Quick Search"],
          ["↑ / ↓", t.watchlistTitle || "Navigate Watchlist"],
          ["Esc", (t.tools && t.tools.cursor) || "Cursor / Close"],
          ["?", t.shortcutsMenu || "Shortcuts Guide"],
        ],
      },
    ];

    for (let i = 0; i < groups.length; i += 1) {
      const g = groups[i];
      const col = document.createElement("div");
      col.className = "sc-group";
      const h = document.createElement("h3");
      h.className = "sc-group-title";
      h.textContent = g.title;
      col.appendChild(h);
      for (let j = 0; j < g.items.length; j += 1) {
        const row = document.createElement("div");
        row.className = "sc-row";
        const lbl = document.createElement("span");
        lbl.textContent = g.items[j][1].split(" (")[0];
        const kbd = document.createElement("kbd");
        kbd.className = "sc-kbd";
        kbd.textContent = g.items[j][0];
        row.appendChild(lbl);
        row.appendChild(kbd);
        col.appendChild(row);
      }
      els.shortcutsGrid.appendChild(col);
    }
  }

  function openShortcutsModal() {
    if (!els.shortcutsBackdrop) return;
    closeAllDropdowns(null);
    renderShortcutsGrid();
    els.shortcutsBackdrop.classList.remove("hidden");
  }

  function closeShortcutsModal() {
    if (els.shortcutsBackdrop) els.shortcutsBackdrop.classList.add("hidden");
  }

  function openTextModal(callback, initialValue) {
    state.pendingTextCallback = callback;
    els.textModalInput.value = typeof initialValue === "string" ? initialValue : "";
    els.textModal.classList.remove("hidden");
    els.textModalInput.focus();
    els.textModalInput.select();
  }

  function closeTextModal(submit) {
    const cb = state.pendingTextCallback;
    const val = els.textModalInput.value;
    state.pendingTextCallback = null;
    els.textModal.classList.add("hidden");
    if (submit && typeof cb === "function") cb(val);
  }

  function readSavedTheme() {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch (_) {}
    return "dark";
  }

  function parseChartTimeParts(time) {
    if (typeof time === "number" && Number.isFinite(time)) {
      const d = new Date(time * 1000);
      return {
        isIntraday: true,
        year: d.getFullYear(),
        month: d.getMonth() + 1,
        day: d.getDate(),
        hour: d.getHours(),
        min: d.getMinutes(),
      };
    }
    if (typeof time === "string") {
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(time);
      if (m) {
        return { isIntraday: false, year: Number(m[1]), month: Number(m[2]), day: Number(m[3]), hour: 0, min: 0 };
      }
    }
    if (time && typeof time === "object" && Number.isFinite(time.year)) {
      return { isIntraday: false, year: time.year, month: time.month, day: time.day, hour: 0, min: 0 };
    }
    return null;
  }

  function formatChartClock12(hour, min) {
    const isEn = state.lang === "en";
    const suffix = hour >= 12 ? (isEn ? "PM" : "م") : (isEn ? "AM" : "ص");
    const h12 = (hour % 12) || 12;
    return h12 + ":" + String(min).padStart(2, "0") + " " + suffix;
  }

  function formatChartTimeTooltip(time) {
    const p = parseChartTimeParts(time);
    if (!p) return String(time || "");
    const mm = String(p.month).padStart(2, "0");
    const dd = String(p.day).padStart(2, "0");
    const dateStr = p.year + "/" + mm + "/" + dd;
    if (p.isIntraday) {
      return dateStr + "  " + formatChartClock12(p.hour, p.min);
    }
    return dateStr;
  }

  function formatChartTickMark(time, tickMarkType) {
    const p = parseChartTimeParts(time);
    if (!p) return "";
    const mm = String(p.month).padStart(2, "0");
    const dd = String(p.day).padStart(2, "0");
    if (tickMarkType === 0) return String(p.year);
    if (tickMarkType === 1) return p.year + "/" + mm;
    if (tickMarkType === 2) return dd + "/" + mm;
    if (p.isIntraday) return formatChartClock12(p.hour, p.min);
    return dd + "/" + mm;
  }

  function chartThemeOptions() {
    const dark = state.theme === "dark";
    const cs = state.chartSettings;
    const bgCol = cs.useCustomBg ? cs.bgColor : (dark ? "#0e1117" : "#ffffff");
    const bgSpec = (cs.useCustomBg && cs.bgType === "gradient")
      ? { type: "vertical-gradient", topColor: bgCol, bottomColor: cs.bgColor2 || bgCol }
      : { type: "solid", color: bgCol };
    const gridCol = cs.useCustomGrid ? cs.gridColor : (dark ? "rgba(255, 255, 255, 0.045)" : "#eef1f6");
    const gridStyleNum = window.ZGChart && window.ZGChart.lineStyleNum ? window.ZGChart.lineStyleNum(cs.gridStyle) : 0;
    const xhairStyleNum = window.ZGChart && window.ZGChart.lineStyleNum ? window.ZGChart.lineStyleNum(cs.crosshairStyle || "dashed") : 2;
    const borderCol = cs.useCustomAxis ? (cs.axisBorderColor || (dark ? "#1f2430" : "#000000")) : (dark ? "#1e232e" : "#000000");
    const axisTextCol = cs.useCustomAxis ? (cs.axisTextColor || (dark ? "#9aa0ae" : "#000000")) : (dark ? "#8b92a1" : "#000000");
    const modeNum = cs.priceMode === "log" ? 1 : cs.priceMode === "percent" ? 2 : 0;
    const axisFontSize = clampInt(cs.chartFontSize, 10, 16, 12);
    const scalePos = cs.scalePos || "right";
    const scaleOpts = {
      borderVisible: cs.priceAxisBorder !== false,
      borderColor: borderCol,
      mode: modeNum,
      autoScale: cs.autoScale,
      invertScale: cs.invertScale,
      scaleMargins: {
        top: cs.marginTop / 100,
        bottom: cs.marginBottom / 100,
      },
    };
    const xMode = cs.crosshairMode === "magnet" ? 1 : cs.crosshairMode === "hidden" ? 2 : 0;
    const xVis = cs.crosshairMode !== "hidden";
    const xCol = cs.crosshairColor || (dark ? "rgba(148, 163, 184, 0.65)" : "rgba(0, 0, 0, 0.55)");
    const isDefaultBlueAccent = !cs.accentColor || String(cs.accentColor).toLowerCase() === "#2962ff";
    const xLblBg = (!dark && isDefaultBlueAccent) ? "#000000" : (cs.accentColor || "#2962ff");
    return {
      layout: {
        background: bgSpec,
        textColor: axisTextCol,
        fontFamily: '"IBM Plex Sans Arabic", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
        fontSize: axisFontSize,
        attributionLogo: false,
      },
      localization: {
        timeFormatter: formatChartTimeTooltip,
      },
      grid: {
        vertLines: { visible: cs.vertGrid, color: gridCol, style: gridStyleNum },
        horzLines: { visible: cs.horzGrid, color: gridCol, style: gridStyleNum },
      },
      rightPriceScale: Object.assign({ visible: scalePos === "right" || scalePos === "both" }, scaleOpts),
      leftPriceScale: Object.assign({ visible: scalePos === "left" || scalePos === "both" }, scaleOpts),
      timeScale: {
        borderVisible: cs.timeAxisBorder !== false,
        borderColor: borderCol,
        rightOffset: cs.rightOffset,
        barSpacing: cs.barSpacing,
        minBarSpacing: 0.03,
        timeVisible: false,
        tickMarkFormatter: formatChartTickMark,
      },
      handleScale: {
        mouseWheel: cs.wheelZoom !== false,
        pinch: true,
        axisPressedMouseMove: true,
        axisDoubleClickReset: true,
      },
      crosshair: {
        mode: xMode,
        vertLine: { visible: xVis, color: xCol, width: 1, style: xhairStyleNum, labelVisible: xVis, labelBackgroundColor: xLblBg },
        horzLine: { visible: xVis, color: xCol, width: 1, style: xhairStyleNum, labelVisible: xVis, labelBackgroundColor: xLblBg },
      },
    };
  }

  function syncMainWatermark() {
    if (!state.chart || !window.ZGChart) return;
    const dark = state.theme === "dark";
    const cs = state.chartSettings;
    const wmText = state.selectedItem ? (state.selectedItem.s + " · " + tfLabel(state.selectedItem.tf)) : "";
    const wmDefaultCol = dark ? "rgba(209, 218, 236, 0.06)" : "rgba(28, 32, 38, 0.055)";
    state.watermarkHandle = window.ZGChart.syncWatermark(state.chart, state.watermarkHandle, {
      visible: Boolean(cs.watermark && wmText),
      text: wmText,
      fontSize: clampInt(cs.watermarkSize, 20, 84, 44),
      color: cs.watermarkColor || wmDefaultCol,
    });
  }

  function formatMainSeriesBar(bar) {
    if (state.activeSeriesType === "line" || state.activeSeriesType === "area") {
      return { time: bar.time, value: bar.close };
    }
    return { time: bar.time, open: bar.open, high: bar.high, low: bar.low, close: bar.close };
  }

  function applyStrategyBarColors(bars, rawCandles) {
    if (!state.indicators.sd_nawaf || !bars || !bars.length) return bars;
    const TI = window.TechnicalIndicators;
    if (!TI || typeof TI.calcSupplyDemandNawaf !== "function") return bars;
    const sd = TI.calcSupplyDemandNawaf(rawCandles || bars, state.indCfg.sd_nawaf);
    if (!sd || !sd.barColors || !sd.barColors.size) return bars;
    const dark = state.theme === "dark";
    const isHollow = state.chartSettings.chartType === "hollow";
    const out = new Array(bars.length);
    for (let i = 0; i < bars.length; i += 1) {
      const b = bars[i];
      const col = sd.barColors.get(b.time);
      if (col) {
        out[i] = {
          time: b.time,
          open: b.open,
          high: b.high,
          low: b.low,
          close: b.close,
          color: col,
          borderColor: (!dark && isHollow) ? "#111111" : col,
          wickColor: (!dark && isHollow) ? "#111111" : col,
        };
      } else {
        out[i] = b;
      }
    }
    return out;
  }

  function refreshMainSeriesForStrategy() {
    if (state.candleSeries && state.currentCandles.length) {
      state.candleSeries.setData(formatMainSeriesData(getDisplayedCandles()));
    }
    if (state.layoutCount > 1) refreshMultiCharts(false);
  }

  function formatMainSeriesData(candles) {
    if (state.activeSeriesType === "line" || state.activeSeriesType === "area") {
      return candles.map(function (b) { return { time: b.time, value: b.close }; });
    }
    let bars = candles;
    if (state.activeSeriesType === "heikin_ashi" && window.TechnicalIndicators && window.TechnicalIndicators.calcHeikinAshi) {
      bars = window.TechnicalIndicators.calcHeikinAshi(candles);
    }
    return applyStrategyBarColors(bars, candles);
  }

  function buildMainSeries() {
    if (!state.chart) return;
    if (state.candleSeries) {
      for (let i = 0; i < state.priceLines.length; i += 1) {
        try { state.candleSeries.removePriceLine(state.priceLines[i]); } catch (_) {}
      }
      state.priceLines = [];
      try { state.chart.removeSeries(state.candleSeries); } catch (_) {}
      state.candleSeries = null;
    }

    const cs = state.chartSettings;
    state.activeSeriesType = cs.chartType;
    state.candleSeries = window.ZGChart.buildPrimarySeries(state.chart, cs, 0.28);

    if (state.drawingManager) {
      state.drawingManager.setSeries(state.candleSeries);
    }
  }

  function applyMainSeriesOptions() {
    if (!state.candleSeries) return;
    const cs = state.chartSettings;
    if (cs.chartType !== state.activeSeriesType) {
      buildMainSeries();
      if (state.currentCandles.length) {
        state.candleSeries.setData(formatMainSeriesData(getDisplayedCandles()));
      }
      if (state.selectedItem && !state.replay.active) renderChart(state.selectedItem);
      return;
    }
    window.ZGChart.applyPrimarySeriesOptions(state.candleSeries, cs, 0.28);
    if (state.indicators.sd_nawaf && state.currentCandles.length) {
      state.candleSeries.setData(formatMainSeriesData(getDisplayedCandles()));
    }
  }

  function broadcastGlobalDrawConfig() {
    const cs = state.chartSettings;
    const parseCol = function (v, fbHex, fbAlpha) {
      if (window.ZGColorPicker) return window.ZGColorPicker.parseColor(v, fbHex);
      return { hex: HEX_COLOR_RE.test(String(v || "")) ? v : fbHex, alpha: fbAlpha };
    };
    const strokeP = parseCol(cs.drawColor, "#2962ff", 1);
    const fillP = parseCol(cs.drawFillColor, "#2962ff", 0.14);
    const demP = parseCol(cs.drawDemandColor, "#0F6B1E", 0.18);
    const supP = parseCol(cs.drawSupplyColor, "#B91C1C", 0.18);
    const cfg = {
      drawDefaultColor: strokeP.hex,
      drawDefaultOpacity: strokeP.alpha,
      drawDefaultWidth: cs.drawWidth || 2,
      drawDefaultLineStyle: cs.drawLineStyle || "solid",
      drawDefaultFillEnabled: fillP.alpha > 0,
      drawDefaultFillColor: fillP.hex,
      drawDefaultFillOpacity: fillP.alpha,
      drawDemandColor: demP.hex,
      drawDemandFillColor: demP.hex,
      drawSupplyColor: supP.hex,
      drawSupplyFillColor: supP.hex,
      drawZoneFillOpacity: Math.max(0.06, Math.min(0.65, demP.alpha < 0.9 ? demP.alpha : 0.18)),
      drawStayMode: Boolean(cs.drawStayMode),
      drawMagnetMode: cs.drawMagnetMode || "weak",
      drawMagnetRadius: cs.drawMagnetRadius || 24,
      drawHandleSize: cs.drawHandleSize || 5,
      drawDefaultSyncScope: cs.drawSyncScope || "all",
      drawDefaultExtendRight: Boolean(cs.drawExtendRight),
      drawDefaultShowMidline: Boolean(cs.drawShowMidline),
      drawDefaultShowLabels: cs.drawShowLabels !== false,
      drawDefaultLabelStyle: cs.drawLabelStyle || "pill",
      drawDefaultLabelPos: cs.drawLabelPos || "right",
      drawDefaultFontSize: cs.drawFontSize || 12,
      drawFibSingleColor: cs.drawFibMode === "single",
      highLowLines: Boolean(cs.highLowLines),
    };
    const active = getActiveDrawingManager();
    const all = getAllDrawingManagers();
    for (let i = 0; i < all.length; i += 1) {
      if (typeof all[i].dm.setGlobalConfig === "function") {
        all[i].dm.setGlobalConfig(cfg, all[i].dm !== active);
      }
    }
  }

  function applyChartSettings(skipCloud) {
    const cs = state.chartSettings;
    state.logScale = cs.priceMode === "log";
    syncChartSettingsModalUI();
    applyUiScale();
    if (typeof renderFavDrawBar === "function") renderFavDrawBar();
    saveChartSettings(skipCloud);

    const opts = chartThemeOptions();
    if (state.chart) {
      state.chart.applyOptions(opts);
      syncMainWatermark();
      applyMainSeriesOptions();
      if (state.candleSeries) {
        try {
          state.candleSeries.applyOptions({ priceScaleId: cs.scalePos === "left" ? "left" : "right" });
        } catch (_) {}
      }
      if (state.indicators.volume && state.volumeSeries && state.currentCandles.length) {
        const TI = window.TechnicalIndicators;
        if (TI && TI.calcVolumeHistogram) {
          const customVol = cs.useCustomVolColors ? { upColor: cs.volUpColor, downColor: cs.volDownColor } : null;
          state.volumeSeries.setData(TI.calcVolumeHistogram(getDisplayedCandles(), state.theme === "dark", customVol));
        }
        const vh = clampInt(cs.volHeight, 8, 35, 18);
        try { state.chart.priceScale("vol").applyOptions({ scaleMargins: { top: (100 - vh) / 100, bottom: 0 }, visible: false }); } catch (_) {}
      }
      if (state.currentCandles.length > 0) {
        try { state.chart.timeScale().applyOptions({ rightOffset: cs.rightOffset, barSpacing: cs.barSpacing }); } catch (_) {}
      }
    }
    if (state.rsiChart) {
      state.rsiChart.applyOptions({
        layout: opts.layout,
        grid: opts.grid,
        timeScale: { borderColor: opts.timeScale.borderColor, rightOffset: cs.rightOffset, barSpacing: cs.barSpacing, visible: false },
      });
    }
    if (state.macdChart) {
      state.macdChart.applyOptions({
        layout: opts.layout,
        grid: opts.grid,
        timeScale: { borderColor: opts.timeScale.borderColor, rightOffset: cs.rightOffset, barSpacing: cs.barSpacing, visible: false },
      });
    }
    if (state.stochChart) {
      state.stochChart.applyOptions({
        layout: opts.layout,
        grid: opts.grid,
        timeScale: { borderColor: opts.timeScale.borderColor, rightOffset: cs.rightOffset, barSpacing: cs.barSpacing, visible: false },
      });
    }
    if (state.atrChart) {
      state.atrChart.applyOptions({
        layout: opts.layout,
        grid: opts.grid,
        timeScale: { borderColor: opts.timeScale.borderColor, rightOffset: cs.rightOffset, barSpacing: cs.barSpacing, visible: false },
      });
    }
    if (typeof applyThemeToMcSubCharts === "function") {
      applyThemeToMcSubCharts(opts, cs);
    }
    if (state.drawingManager) {
      broadcastDrawRiskConfig(buildRiskConfigPayload());
      broadcastGlobalDrawConfig();
      state.drawingManager.requestRender();
    }
    refreshMultiCharts(true);
  }

  function fitChartPriceScale(chartInst, restoreManual) {
    if (!chartInst) return;
    try {
      chartInst.priceScale("right").applyOptions({ autoScale: true });
    } catch (_) {}
    window.requestAnimationFrame(function () {
      if (!chartInst) return;
      try {
        chartInst.priceScale("right").applyOptions({ autoScale: true });
      } catch (_) {}
      if (restoreManual && !state.chartSettings.autoScale) {
        window.requestAnimationFrame(function () {
          try {
            if (!state.chartSettings.autoScale) {
              chartInst.priceScale("right").applyOptions({ autoScale: false });
            }
          } catch (_) {}
        });
      }
    });
  }

  function applyPreferredScale(chartInst, candlesCount, forceAutoScale) {
    if (!chartInst) return;
    const cs = state.chartSettings;
    const ro = clampInt(cs.rightOffset, 0, 60, 8);
    const bs = clampInt(cs.barSpacing, 2, 28, 8);
    try {
      chartInst.priceScale("right").applyOptions({ autoScale: true });
      chartInst.timeScale().applyOptions({ rightOffset: ro, barSpacing: bs });
      if (candlesCount > 10) {
        chartInst.timeScale().scrollToRealTime();
      } else {
        chartInst.timeScale().fitContent();
      }
    } catch (_) {}
    fitChartPriceScale(chartInst, !forceAutoScale);
  }

  function resetChartView() {
    state.chartSettings.autoScale = true;
    applyChartSettings(false);
    if (state.chart) {
      applyPreferredScale(state.chart, state.currentCandles.length, true);
      const range = state.chart.timeScale().getVisibleLogicalRange();
      syncSubChartsRange(state.chart, range);
    }
    for (let i = 1; i < state.layoutCount; i += 1) {
      const pane = state.mcPanes[i];
      if (pane && pane.chart && pane.el && !pane.el.classList.contains("hidden")) {
        applyPreferredScale(pane.chart, Array.isArray(pane.candles) ? pane.candles.length : 0, true);
        if (pane.drawingManager) pane.drawingManager.requestRender();
      }
    }
    if (state.drawingManager) state.drawingManager.requestRender();
  }

  function openChartContextMenu(ev, paneIdx) {
    const idx = typeof paneIdx === "number" ? paneIdx : 0;
    const pane = idx >= 1 && idx <= 3 ? state.mcPanes[idx] : null;
    const boxEl = pane ? pane.bodyEl : els.chartBox;
    const chartObj = pane ? pane.chart : state.chart;
    const seriesObj = pane ? pane.series : state.candleSeries;
    const dm = pane ? pane.drawingManager : state.drawingManager;
    const targetItem = pane
      ? (state.allSymbolItems.find(function (x) { return x.s === pane.symbol; }) || state.selectedItem)
      : state.selectedItem;
    if (!els.chartCtxMenu || !chartObj || !seriesObj || !boxEl) return;
    ev.preventDefault();
    ev.stopPropagation();
    setActiveDrawingPane(idx);

    const t = tr();
    const cs = state.chartSettings;
    const rect = boxEl.getBoundingClientRect();
    const relY = ev.clientY - rect.top;
    const clickedPrice = seriesObj.coordinateToPrice(relY);
    const hitAlert = dm ? dm.hitTestAlertAtClient(ev.clientX, ev.clientY) : null;
    const hitDrawing = dm ? dm.hitTestAtClient(ev.clientX, ev.clientY) : null;

    clearNode(els.chartCtxMenu);
    const addItem = function (label, checked, onClick, isDanger) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ctx-item" + (isDanger ? " danger" : "");
      const txt = document.createElement("span");
      txt.textContent = label;
      btn.appendChild(txt);
      if (checked !== null) {
        const chk = document.createElement("span");
        chk.className = "ctx-check";
        chk.textContent = checked ? "✓" : "";
        btn.appendChild(chk);
      }
      btn.addEventListener("click", function () {
        closeChartContextMenu();
        onClick();
      });
      els.chartCtxMenu.appendChild(btn);
    };
    const addSep = function () {
      const sep = document.createElement("div");
      sep.className = "ctx-sep";
      els.chartCtxMenu.appendChild(sep);
    };

    if (hitAlert && state.authUI) {
      addItem((t.ctxDeleteAlert || "Delete Alert") + " (" + fmtNum(hitAlert.targetPrice) + ")", null, function () {
        state.authUI.deleteAlert(hitAlert.id).catch(function () {});
      }, true);
      addSep();
    }

    if (hitDrawing && dm) {
      const hitItem = dm.getAllDrawings().find(function (d) { return d.id === hitDrawing.id; });
      if (hitItem) {
        addItem(t.ctxEditDrawing || "Drawing Settings...", null, function () {
          openDrawingSettingsModal(hitItem, idx);
        }, false);
        if (EXTENDABLE_DRAW_TYPES.has(hitItem.type)) {
          addItem(t.ctxExtRight || "Extend Right", Boolean(hitItem.extendRight), function () {
            dm.updateDrawingById(hitItem.id, { extendRight: !hitItem.extendRight }, false);
          }, false);
        }
        addItem(t.ctxLockOne || "Lock Drawing", Boolean(hitItem.locked), function () {
          dm.updateDrawingById(hitItem.id, { locked: !hitItem.locked }, false);
        }, false);
      }
      addItem(t.ctxDuplicateDrawing, null, function () {
        dm.duplicateById(hitDrawing.id);
      }, false);
      addItem(t.ctxDeleteDrawing, null, function () {
        dm.deleteById(hitDrawing.id);
      }, true);
      addSep();
    }

    addItem(t.ctxResetChart, "Alt+R", resetChartView, false);
    addItem(t.ctxLogScale, cs.priceMode === "log", function () {
      state.chartSettings.priceMode = state.chartSettings.priceMode === "log" ? "normal" : "log";
      applyChartSettings(false);
    }, false);
    addItem(t.ctxAutoScale, cs.autoScale, function () {
      state.chartSettings.autoScale = !state.chartSettings.autoScale;
      applyChartSettings(false);
    }, false);
    addItem(t.ctxPercentScale, cs.priceMode === "percent", function () {
      state.chartSettings.priceMode = state.chartSettings.priceMode === "percent" ? "normal" : "percent";
      applyChartSettings(false);
    }, false);

    if (targetItem && typeof clickedPrice === "number" && Number.isFinite(clickedPrice) && clickedPrice > 0 && state.authUI) {
      addSep();
      addItem(t.ctxAddAlertAt + " " + fmtNum(clickedPrice), null, function () {
        state.authUI.openAlertsForPrice(targetItem, clickedPrice);
      }, false);
    }

    addSep();
    addItem(t.ctxAutoLines, state.showAutoLines, function () {
      state.showAutoLines = !state.showAutoLines;
      syncScaleAndStyleUI();
      if (state.selectedItem) renderChart(state.selectedItem);
      if (state.layoutCount > 1) refreshMultiCharts(false);
    }, false);

    if (dm) {
      addItem(t.ctxShowDrawings, !dm.hidden, function () {
        broadcastDrawHidden(!dm.hidden);
      }, false);
      addItem(t.ctxLockDrawings, dm.locked, function () {
        broadcastDrawLocked(!dm.locked);
      }, false);
      if (dm.drawings.length > 0) {
        addItem(t.ctxClearDrawings, null, function () {
          dm.clearAll();
        }, true);
      }
    }

    addSep();
    addItem(t.ctxChartSettings, null, openChartSettingsModal, false);

    els.chartCtxMenu.classList.remove("hidden");
    const mw = els.chartCtxMenu.offsetWidth || 230;
    const mh = els.chartCtxMenu.offsetHeight || 260;
    const left = Math.max(8, Math.min(window.innerWidth - mw - 8, ev.clientX));
    const top = Math.max(8, Math.min(window.innerHeight - mh - 8, ev.clientY));
    els.chartCtxMenu.style.left = left + "px";
    els.chartCtxMenu.style.top = top + "px";
  }

  function applyTheme(theme) {
    const next = theme === "light" ? "light" : "dark";
    state.theme = next;
    els.root.setAttribute("data-theme", next);
    applyWorkspaceUiPrefs();
    els.themeIconSun.classList.toggle("hidden", next !== "dark");
    els.themeIconMoon.classList.toggle("hidden", next === "dark");
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch (_) {}

    const opts = chartThemeOptions();
    if (state.chart) {
      state.chart.applyOptions(opts);
      syncMainWatermark();
    }
    if (state.rsiChart) state.rsiChart.applyOptions(Object.assign({}, opts, { rightPriceScale: { borderColor: opts.rightPriceScale.borderColor, mode: 0 } }));
    if (state.macdChart) state.macdChart.applyOptions(Object.assign({}, opts, { rightPriceScale: { borderColor: opts.rightPriceScale.borderColor, mode: 0 } }));
    if (state.stochChart) state.stochChart.applyOptions(Object.assign({}, opts, { rightPriceScale: { borderColor: opts.rightPriceScale.borderColor, mode: 0 } }));
    if (state.atrChart) state.atrChart.applyOptions(Object.assign({}, opts, { rightPriceScale: { borderColor: opts.rightPriceScale.borderColor, mode: 0 } }));
    applyThemeToMcSubCharts(opts, state.chartSettings);

    if (state.selectedItem) renderChart(state.selectedItem);
    refreshMultiCharts(true);
    if (state.drawingManager) state.drawingManager.requestRender();
    if (state.authUI) state.authUI.syncThemeAndLangIcons();
    syncSegGroup("cs-theme-pills", "data-cs-theme", next);
  }

  const SUB_PANE_KINDS = ["rsi", "macd", "stoch", "atr"];

  function getEffectiveSubPaneHeight(kind) {
    const raw = Number((state.panelSizes && state.panelSizes.subH && state.panelSizes.subH[kind]) || 116);
    if (state.layoutCount === 4) return Math.max(58, Math.min(raw, 72));
    if (state.layoutCount > 1) return Math.max(70, Math.min(raw, 94));
    return Math.max(70, raw);
  }

  function applyThemeToMcSubCharts(opts, cs) {
    const cfg = cs || state.chartSettings;
    for (let i = 1; i <= 3; i += 1) {
      const p = state.mcPanes[i];
      if (!p || !p.subCharts) continue;
      for (let k = 0; k < SUB_PANE_KINDS.length; k += 1) {
        const sc = p.subCharts[SUB_PANE_KINDS[k]];
        if (!sc || !sc.chart) continue;
        try {
          sc.chart.applyOptions({
            layout: opts.layout,
            grid: opts.grid,
            rightPriceScale: { borderColor: opts.rightPriceScale.borderColor, mode: 0, minimumWidth: 56 },
            timeScale: { borderColor: opts.timeScale.borderColor, rightOffset: cfg.rightOffset, barSpacing: cfg.barSpacing, visible: false },
          });
        } catch (_) {}
      }
    }
  }

  function getSubChartSource() {
    return { idx: 0, chart: state.chart, candles: state.currentCandles || [], tf: getActiveMainTf() };
  }

  function padSubSeriesToCandles(candles, seriesData) {
    if (!Array.isArray(candles) || !candles.length) return [];
    const byTime = new Map();
    if (Array.isArray(seriesData)) {
      for (let i = 0; i < seriesData.length; i += 1) {
        byTime.set(String(seriesData[i].time), seriesData[i]);
      }
    }
    const out = new Array(candles.length);
    for (let i = 0; i < candles.length; i += 1) {
      const t = candles[i].time;
      out[i] = byTime.get(String(t)) || { time: t };
    }
    return out;
  }

  function syncSubChartsRange(sourceChart, range) {
    if (state.syncingRange || !range) return;
    const isSubChart = sourceChart === state.rsiChart || sourceChart === state.macdChart || sourceChart === state.stochChart || sourceChart === state.atrChart;
    if (!isSubChart && state.chart && sourceChart !== state.chart) return;
    state.syncingRange = true;
    try {
      if (state.chart && state.chart !== sourceChart) state.chart.timeScale().setVisibleLogicalRange(range);
      if (state.rsiChart && state.rsiChart !== sourceChart && state.indicators.rsi) state.rsiChart.timeScale().setVisibleLogicalRange(range);
      if (state.macdChart && state.macdChart !== sourceChart && state.indicators.macd) state.macdChart.timeScale().setVisibleLogicalRange(range);
      if (state.stochChart && state.stochChart !== sourceChart && state.indicators.stoch) state.stochChart.timeScale().setVisibleLogicalRange(range);
      if (state.atrChart && state.atrChart !== sourceChart && state.indicators.atr) state.atrChart.timeScale().setVisibleLogicalRange(range);
    } catch (_) {}
    state.syncingRange = false;
  }

  function syncSubChartsCrosshair(sourceIdx, param) {
    if (sourceIdx !== 0) return;
    const subs = [];
    if (state.rsiChart && state.rsiSeries && state.indicators.rsi) subs.push({ c: state.rsiChart, s: state.rsiSeries });
    if (state.macdChart && state.macdSeries[1] && state.indicators.macd) subs.push({ c: state.macdChart, s: state.macdSeries[1] });
    if (state.stochChart && state.stochSeries[0] && state.indicators.stoch) subs.push({ c: state.stochChart, s: state.stochSeries[0] });
    if (state.atrChart && state.atrSeries && state.indicators.atr) subs.push({ c: state.atrChart, s: state.atrSeries });
    if (!subs.length) return;
    const hasPoint = Boolean(param && param.time !== undefined && param.time !== null && (!param.point || (param.point.x >= 0 && param.point.y >= 0)));
    for (let i = 0; i < subs.length; i += 1) {
      try {
        if (!hasPoint) subs[i].c.clearCrosshairPosition();
        else subs[i].c.setCrosshairPosition(0, param.time, subs[i].s);
      } catch (_) {}
    }
  }

  function syncMcPaneSubChartsRange(pane, sourceChart, range) {
    if (!pane || pane.syncingSubRange || !range) return;
    pane.syncingSubRange = true;
    try {
      if (pane.chart && pane.chart !== sourceChart) pane.chart.timeScale().setVisibleLogicalRange(range);
      if (pane.subCharts) {
        for (let k = 0; k < SUB_PANE_KINDS.length; k += 1) {
          const kind = SUB_PANE_KINDS[k];
          const sc = pane.subCharts[kind];
          if (sc && sc.chart && sc.chart !== sourceChart && state.indicators[kind] && sc.wrap && !sc.wrap.classList.contains("hidden")) {
            sc.chart.timeScale().setVisibleLogicalRange(range);
          }
        }
      }
    } catch (_) {}
    pane.syncingSubRange = false;
  }

  function syncMcPaneSubChartsCrosshair(pane, param) {
    if (!pane || !pane.subCharts) return;
    const subs = [];
    for (let k = 0; k < SUB_PANE_KINDS.length; k += 1) {
      const kind = SUB_PANE_KINDS[k];
      const sc = pane.subCharts[kind];
      if (!sc || !sc.chart || !state.indicators[kind] || !sc.wrap || sc.wrap.classList.contains("hidden")) continue;
      const anchorSeries = kind === "macd" ? (sc.series && sc.series[1]) : (kind === "stoch" ? (sc.series && sc.series[0]) : sc.series);
      if (anchorSeries) subs.push({ c: sc.chart, s: anchorSeries });
    }
    if (!subs.length) return;
    const hasPoint = Boolean(param && param.time !== undefined && param.time !== null && (!param.point || (param.point.x >= 0 && param.point.y >= 0)));
    for (let i = 0; i < subs.length; i += 1) {
      try {
        if (!hasPoint) subs[i].c.clearCrosshairPosition();
        else subs[i].c.setCrosshairPosition(0, param.time, subs[i].s);
      } catch (_) {}
    }
  }

  function ensureMcSubChart(pane, kind) {
    if (!pane || !pane.el || !window.LightweightCharts) return null;
    if (!pane.subCharts) pane.subCharts = {};
    if (pane.subCharts[kind]) return pane.subCharts[kind];

    const wrap = document.createElement("div");
    wrap.className = "mc-sub-pane hidden";
    wrap.dataset.mcSub = kind;
    wrap.style.height = getEffectiveSubPaneHeight(kind) + "px";

    const tag = document.createElement("span");
    tag.className = "sub-pane-tag";
    wrap.appendChild(tag);

    const box = document.createElement("div");
    box.className = "sub-box";
    wrap.appendChild(box);

    // Keep consistent visual order inside each pane: rsi -> macd -> stoch -> atr
    const orderIdx = SUB_PANE_KINDS.indexOf(kind);
    let inserted = false;
    const existing = pane.el.querySelectorAll(".mc-sub-pane");
    for (let i = 0; i < existing.length; i += 1) {
      if (SUB_PANE_KINDS.indexOf(existing[i].dataset.mcSub) > orderIdx) {
        pane.el.insertBefore(wrap, existing[i]);
        inserted = true;
        break;
      }
    }
    if (!inserted) pane.el.appendChild(wrap);

    const opts = chartThemeOptions();
    const chart = window.LightweightCharts.createChart(box, {
      width: Math.max(160, box.clientWidth || pane.el.clientWidth || 300),
      height: Math.max(54, getEffectiveSubPaneHeight(kind)),
      layout: opts.layout,
      grid: opts.grid,
      rightPriceScale: { borderColor: opts.rightPriceScale.borderColor, autoScale: true, minimumWidth: 56 },
      timeScale: { borderColor: opts.timeScale.borderColor, visible: false, rightOffset: state.chartSettings.rightOffset },
      crosshair: { mode: 0 },
    });

    let series = null;
    const priceLines = [];
    if (kind === "rsi") {
      series = window.ZGChart.addSeries(chart, "line", { color: "#ab47bc", lineWidth: 1.5, priceLineVisible: false });
    } else if (kind === "macd") {
      const hSr = window.ZGChart.addSeries(chart, "histogram", { priceLineVisible: false });
      const mSr = window.ZGChart.addSeries(chart, "line", { color: "#2962ff", lineWidth: 1.5, priceLineVisible: false });
      const sSr = window.ZGChart.addSeries(chart, "line", { color: "#f59e0b", lineWidth: 1.5, priceLineVisible: false });
      series = [hSr, mSr, sSr];
    } else if (kind === "stoch") {
      const kSr = window.ZGChart.addSeries(chart, "line", { color: "#2962ff", lineWidth: 1.5, priceLineVisible: false });
      const dSr = window.ZGChart.addSeries(chart, "line", { color: "#f59e0b", lineWidth: 1.5, priceLineVisible: false });
      series = [kSr, dSr];
    } else if (kind === "atr") {
      series = window.ZGChart.addSeries(chart, "line", { color: "#f59e0b", lineWidth: 1.5, priceLineVisible: false });
    }

    const sc = { kind: kind, wrap: wrap, tag: tag, box: box, chart: chart, series: series, priceLines: priceLines };
    chart.timeScale().subscribeVisibleLogicalRangeChange(function (range) {
      syncMcPaneSubChartsRange(pane, chart, range);
    });
    pane.subCharts[kind] = sc;
    return sc;
  }

  function resizeMcPaneSubCharts(pane) {
    if (!pane || !pane.el || pane.el.classList.contains("hidden")) return;
    if (pane.chart && pane.bodyEl) {
      const bw = pane.bodyEl.clientWidth;
      const bh = pane.bodyEl.clientHeight;
      if (bw > 60 && bh > 50) {
        pane.chart.resize(bw, bh);
        if (pane.drawingManager) pane.drawingManager.resize();
      }
    }
    if (pane.subCharts) {
      for (let k = 0; k < SUB_PANE_KINDS.length; k += 1) {
        const kind = SUB_PANE_KINDS[k];
        const sc = pane.subCharts[kind];
        if (!sc || !sc.chart || !sc.wrap || sc.wrap.classList.contains("hidden")) continue;
        const sw = sc.box.clientWidth;
        const sh = sc.box.clientHeight;
        if (sw > 60 && sh > 34) sc.chart.resize(sw, sh);
      }
    }
  }

  function renderMcPaneSubCharts(pane) {
    if (!pane || !pane.el || pane.el.classList.contains("hidden")) return;
    const ind = state.indicators;
    const cfg = state.indCfg;
    const TI = window.TechnicalIndicators;
    const candles = Array.isArray(pane.candles) ? pane.candles : [];
    const hasCandles = Boolean(TI && candles.length);

    const setTagPill = function (tagEl, key, label, val, col) {
      if (!tagEl) return;
      clearNode(tagEl);
      tagEl.appendChild(buildIndLegendPill(key, label, val, col, true));
    };

    const setKindVisibility = function (kind, show) {
      if (pane.subCharts && pane.subCharts[kind] && pane.subCharts[kind].wrap) {
        pane.subCharts[kind].wrap.classList.toggle("hidden", !show);
        if (show) pane.subCharts[kind].wrap.style.height = getEffectiveSubPaneHeight(kind) + "px";
      }
    };

    // 1. RSI
    if (ind.rsi && hasCandles) {
      const sc = ensureMcSubChart(pane, "rsi");
      if (sc) {
        sc.wrap.style.height = getEffectiveSubPaneHeight("rsi") + "px";
        sc.wrap.classList.remove("hidden");
        const rc = cfg.rsi || {};
        const hidden = Boolean(state.hiddenIndicators.rsi);
        sc.series.applyOptions({
          color: rc.color || "#ab47bc",
          lineWidth: Math.max(1, Math.min(5, Number(rc.lineWidth) || 1.5)),
          lineStyle: maLineStyleToNum(rc.lineStyle),
          visible: !hidden,
        });
        for (let i = 0; i < sc.priceLines.length; i += 1) {
          try { sc.series.removePriceLine(sc.priceLines[i]); } catch (_) {}
        }
        sc.priceLines = hidden ? [] : [
          sc.series.createPriceLine({ price: Number(rc.ob) || 70, color: rc.obColor || "#ef5350", lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: "" }),
          sc.series.createPriceLine({ price: Number(rc.os) || 30, color: rc.osColor || "#26a69a", lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: "" }),
        ];
        const rsiRaw = TI.calcRSI(candles, rc.period);
        sc.series.setData(padSubSeriesToCandles(candles, rsiRaw));
        const lastRsi = rsiRaw.length ? rsiRaw[rsiRaw.length - 1].value.toFixed(1) : "";
        setTagPill(sc.tag, "rsi", "RSI (" + (rc.period || 14) + ")", lastRsi, rc.color || "#ab47bc");
      }
    } else {
      setKindVisibility("rsi", false);
    }

    // 2. MACD
    if (ind.macd && hasCandles) {
      const sc = ensureMcSubChart(pane, "macd");
      if (sc) {
        sc.wrap.style.height = getEffectiveSubPaneHeight("macd") + "px";
        sc.wrap.classList.remove("hidden");
        const mc = cfg.macd || {};
        const hidden = Boolean(state.hiddenIndicators.macd);
        const upCol = mc.histUpColor || "rgba(38, 166, 154, 0.72)";
        const dnCol = mc.histDownColor || "rgba(239, 83, 80, 0.72)";
        const m = TI.calcMACD(candles, mc.fast, mc.slow, mc.signal);
        const coloredHist = m.hist.map(function (pt) {
          return { time: pt.time, value: pt.value, color: pt.value >= 0 ? upCol : dnCol };
        });
        sc.series[0].applyOptions({ visible: !hidden });
        sc.series[1].applyOptions({
          color: mc.macdColor || "#2962ff",
          lineWidth: Math.max(1, Math.min(5, Number(mc.macdWidth) || 1.5)),
          lineStyle: maLineStyleToNum(mc.macdStyle),
          visible: !hidden,
        });
        sc.series[2].applyOptions({
          color: mc.signalColor || "#f59e0b",
          lineWidth: Math.max(1, Math.min(5, Number(mc.signalWidth) || 1.5)),
          lineStyle: maLineStyleToNum(mc.signalStyle),
          visible: !hidden,
        });
        sc.series[0].setData(padSubSeriesToCandles(candles, coloredHist));
        sc.series[1].setData(padSubSeriesToCandles(candles, m.macd));
        sc.series[2].setData(padSubSeriesToCandles(candles, m.signal));
        const lastM = m.macd.length ? fmtNum(m.macd[m.macd.length - 1].value) : "";
        setTagPill(sc.tag, "macd", "MACD (" + mc.fast + ", " + mc.slow + ", " + mc.signal + ")", lastM, mc.macdColor || "#2962ff");
      }
    } else {
      setKindVisibility("macd", false);
    }

    // 3. Stochastic
    if (ind.stoch && hasCandles && typeof TI.calcStochastic === "function") {
      const sc = ensureMcSubChart(pane, "stoch");
      if (sc) {
        sc.wrap.style.height = getEffectiveSubPaneHeight("stoch") + "px";
        sc.wrap.classList.remove("hidden");
        const stcCfg = cfg.stoch || {};
        const hidden = Boolean(state.hiddenIndicators.stoch);
        const lw = Math.max(1, Math.min(5, Number(stcCfg.lineWidth) || 1.5));
        const ls = maLineStyleToNum(stcCfg.lineStyle);
        sc.series[0].applyOptions({ color: stcCfg.kColor || "#2962ff", lineWidth: lw, lineStyle: ls, visible: !hidden });
        sc.series[1].applyOptions({ color: stcCfg.dColor || "#f59e0b", lineWidth: lw, lineStyle: ls, visible: !hidden });
        for (let i = 0; i < sc.priceLines.length; i += 1) {
          try { sc.series[0].removePriceLine(sc.priceLines[i]); } catch (_) {}
        }
        sc.priceLines = hidden ? [] : [
          sc.series[0].createPriceLine({ price: Number(stcCfg.ob) || 80, color: "#ef5350", lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: "" }),
          sc.series[0].createPriceLine({ price: Number(stcCfg.os) || 20, color: "#26a69a", lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: "" }),
        ];
        const stc = TI.calcStochastic(candles, stcCfg.k, stcCfg.smoothK, stcCfg.d);
        sc.series[0].setData(padSubSeriesToCandles(candles, stc.k));
        sc.series[1].setData(padSubSeriesToCandles(candles, stc.d));
        const lastK = stc.k.length ? stc.k[stc.k.length - 1].value.toFixed(1) : "";
        setTagPill(sc.tag, "stoch", "Stoch (" + stcCfg.k + ", " + stcCfg.smoothK + ", " + stcCfg.d + ")", lastK, stcCfg.kColor || "#2962ff");
      }
    } else {
      setKindVisibility("stoch", false);
    }

    // 4. ATR
    if (ind.atr && hasCandles && typeof TI.calcATR === "function") {
      const sc = ensureMcSubChart(pane, "atr");
      if (sc) {
        sc.wrap.style.height = getEffectiveSubPaneHeight("atr") + "px";
        sc.wrap.classList.remove("hidden");
        const ac = cfg.atr || {};
        const hidden = Boolean(state.hiddenIndicators.atr);
        sc.series.applyOptions({
          color: ac.color || "#f59e0b",
          lineWidth: Math.max(1, Math.min(5, Number(ac.lineWidth) || 1.5)),
          lineStyle: maLineStyleToNum(ac.lineStyle),
          visible: !hidden,
        });
        const atrRaw = TI.calcATR(candles, ac.period);
        sc.series.setData(padSubSeriesToCandles(candles, atrRaw));
        const lastAtr = atrRaw.length ? fmtNum(atrRaw[atrRaw.length - 1].value) : "";
        setTagPill(sc.tag, "atr", "ATR (" + (ac.period || 14) + ")", lastAtr, ac.color || "#f59e0b");
      }
    } else {
      setKindVisibility("atr", false);
    }

    window.requestAnimationFrame(function () {
      resizeMcPaneSubCharts(pane);
      if (pane.chart) {
        const range = pane.chart.timeScale().getVisibleLogicalRange();
        syncMcPaneSubChartsRange(pane, pane.chart, range);
      }
    });
  }

  function ensureChart() {
    if (state.chart || !window.LightweightCharts) return;
    const w = Math.max(300, els.chartBox.clientWidth || 700);
    const h = Math.max(220, els.chartBox.clientHeight || 460);
    state.chart = window.LightweightCharts.createChart(
      els.chartBox,
      Object.assign({ width: w, height: h }, chartThemeOptions())
    );
    buildMainSeries();

    state.chart.timeScale().subscribeVisibleLogicalRangeChange(function (range) {
      syncSubChartsRange(state.chart, range);
    });

    state.chart.subscribeCrosshairMove(function (param) {
      syncCrosshairFrom(0, param);
      syncSubChartsCrosshair(0, param);
      if (!param || !param.time || !state.candleSeries) return;
      const bar = param.seriesData.get(state.candleSeries);
      if (!bar) return;
      if (typeof bar.open === "number") {
        els.chartOhlc.textContent =
          "O " + fmtNum(bar.open) + "   H " + fmtNum(bar.high) + "   L " + fmtNum(bar.low) + "   C " + fmtNum(bar.close);
      } else if (typeof bar.value === "number") {
        els.chartOhlc.textContent = "C " + fmtNum(bar.value);
      }
    });

    state.chart.subscribeClick(function (param) {
      if (!state.replay.active || !state.replay.picking || !param) return;
      const full = state.replay.fullCandles;
      if (!full.length) return;
      let idx = -1;
      if (typeof param.logical === "number" && Number.isFinite(param.logical)) {
        idx = Math.round(param.logical);
      } else if (param.time !== undefined) {
        const key = String(param.time);
        idx = full.findIndex(function (c) { return String(c.time) === key; });
      }
      if (idx >= 5 && idx < full.length) {
        applyReplayCutoff(idx);
      }
    });

    els.chartBox.addEventListener("contextmenu", function (ev) {
      openChartContextMenu(ev, 0);
    });
    if (els.mainChartPane) {
      els.mainChartPane.addEventListener("pointerdown", function () {
        setActiveDrawingPane(0);
      });
    }

    if (typeof window.ChartDrawingManager === "function") {
      state.drawingManager = new window.ChartDrawingManager({
        container: els.chartBox,
        chart: state.chart,
        series: state.candleSeries,
        getTheme: function () { return state.theme; },
        getLang: function () { return state.lang; },
        onFocus: function () { setActiveDrawingPane(0); },
        onStateChange: function (ds) { handleDrawingStateChange(0, ds); },
        onRequestText: function (cb, initialVal) { setActiveDrawingPane(0); openTextModal(cb, initialVal); },
        onRequestEdit: function (item) { setActiveDrawingPane(0); openDrawingSettingsModal(item, 0); },
        onDrawingsChange: function (chartKey, items) {
          if (state.authUI) state.authUI.onDrawingsChanged(chartKey, items);
          syncMultiChartDrawings(0);
        },
        onAlertDragEnd: function (alertId, nextPrice, nextCond) {
          if (state.authUI && typeof state.authUI.updateAlertPrice === "function") {
            state.authUI.updateAlertPrice(alertId, nextPrice, nextCond).catch(function () {
              syncChartPriceAlerts();
            });
          }
        },
      });
      state.drawingManager.setRiskConfig(buildRiskConfigPayload(), true);
      broadcastGlobalDrawConfig();
    }

    if (typeof ResizeObserver === "function") {
      const ro = new ResizeObserver(function () {
        if (state.chart) {
          const cw = els.chartBox.clientWidth;
          const ch = els.chartBox.clientHeight;
          if (cw > 60 && ch > 50) {
            state.chart.resize(cw, ch);
            if (state.drawingManager) state.drawingManager.resize();
          }
        }
        if (state.rsiChart && !els.rsiPane.classList.contains("hidden")) {
          const rw = els.rsiBox.clientWidth;
          const rh = els.rsiBox.clientHeight;
          if (rw > 60 && rh > 34) state.rsiChart.resize(rw, rh);
        }
        if (state.macdChart && !els.macdPane.classList.contains("hidden")) {
          const mw = els.macdBox.clientWidth;
          const mh = els.macdBox.clientHeight;
          if (mw > 60 && mh > 34) state.macdChart.resize(mw, mh);
        }
        if (state.stochChart && els.stochPane && !els.stochPane.classList.contains("hidden")) {
          const sw = els.stochBox.clientWidth;
          const sh = els.stochBox.clientHeight;
          if (sw > 60 && sh > 34) state.stochChart.resize(sw, sh);
        }
        if (state.atrChart && els.atrPane && !els.atrPane.classList.contains("hidden")) {
          const aw = els.atrBox.clientWidth;
          const ah = els.atrBox.clientHeight;
          if (aw > 60 && ah > 34) state.atrChart.resize(aw, ah);
        }
        resizeMcPanes();
      });
      ro.observe(els.chartBox);
      ro.observe(els.rsiBox);
      ro.observe(els.macdBox);
      if (els.stochBox) ro.observe(els.stochBox);
      if (els.atrBox) ro.observe(els.atrBox);
      if (els.multiChartGrid) ro.observe(els.multiChartGrid);
    }
  }

  function ensureRsiChart() {
    if (state.rsiChart || !window.LightweightCharts) return;
    const opts = chartThemeOptions();
    state.rsiChart = window.LightweightCharts.createChart(els.rsiBox, {
      width: Math.max(300, els.rsiBox.clientWidth || 700),
      height: Math.max(80, els.rsiBox.clientHeight || 118),
      layout: opts.layout,
      grid: opts.grid,
      rightPriceScale: { borderColor: opts.rightPriceScale.borderColor, autoScale: true, minimumWidth: 64 },
      timeScale: { borderColor: opts.timeScale.borderColor, visible: false, rightOffset: state.chartSettings.rightOffset },
      crosshair: { mode: 0 },
    });
    state.rsiSeries = window.ZGChart.addSeries(state.rsiChart, "line", { color: "#ab47bc", lineWidth: 1.5, priceLineVisible: false });
    state.rsiPriceLines = [];
    state.rsiChart.timeScale().subscribeVisibleLogicalRangeChange(function (range) {
      syncSubChartsRange(state.rsiChart, range);
    });
  }

  function ensureMacdChart() {
    if (state.macdChart || !window.LightweightCharts) return;
    const opts = chartThemeOptions();
    state.macdChart = window.LightweightCharts.createChart(els.macdBox, {
      width: Math.max(300, els.macdBox.clientWidth || 700),
      height: Math.max(80, els.macdBox.clientHeight || 118),
      layout: opts.layout,
      grid: opts.grid,
      rightPriceScale: { borderColor: opts.rightPriceScale.borderColor, autoScale: true, minimumWidth: 64 },
      timeScale: { borderColor: opts.timeScale.borderColor, visible: false, rightOffset: state.chartSettings.rightOffset },
      crosshair: { mode: 0 },
    });
    const histSeries = window.ZGChart.addSeries(state.macdChart, "histogram", { priceLineVisible: false });
    const macdLine = window.ZGChart.addSeries(state.macdChart, "line", { color: "#2962ff", lineWidth: 1.5, priceLineVisible: false });
    const sigLine = window.ZGChart.addSeries(state.macdChart, "line", { color: "#f59e0b", lineWidth: 1.5, priceLineVisible: false });
    state.macdSeries = [histSeries, macdLine, sigLine];
    state.macdChart.timeScale().subscribeVisibleLogicalRangeChange(function (range) {
      syncSubChartsRange(state.macdChart, range);
    });
  }

  function ensureStochChart() {
    if (state.stochChart || !window.LightweightCharts || !els.stochBox) return;
    const opts = chartThemeOptions();
    state.stochChart = window.LightweightCharts.createChart(els.stochBox, {
      width: Math.max(300, els.stochBox.clientWidth || 700),
      height: Math.max(80, els.stochBox.clientHeight || 116),
      layout: opts.layout,
      grid: opts.grid,
      rightPriceScale: { borderColor: opts.rightPriceScale.borderColor, autoScale: true, minimumWidth: 64 },
      timeScale: { borderColor: opts.timeScale.borderColor, visible: false, rightOffset: state.chartSettings.rightOffset },
      crosshair: { mode: 0 },
    });
    const kLine = window.ZGChart.addSeries(state.stochChart, "line", { color: "#2962ff", lineWidth: 1.5, priceLineVisible: false });
    const dLine = window.ZGChart.addSeries(state.stochChart, "line", { color: "#f59e0b", lineWidth: 1.5, priceLineVisible: false });
    state.stochPriceLines = [];
    state.stochSeries = [kLine, dLine];
    state.stochChart.timeScale().subscribeVisibleLogicalRangeChange(function (range) {
      syncSubChartsRange(state.stochChart, range);
    });
  }

  function ensureAtrChart() {
    if (state.atrChart || !window.LightweightCharts || !els.atrBox) return;
    const opts = chartThemeOptions();
    state.atrChart = window.LightweightCharts.createChart(els.atrBox, {
      width: Math.max(300, els.atrBox.clientWidth || 700),
      height: Math.max(80, els.atrBox.clientHeight || 116),
      layout: opts.layout,
      grid: opts.grid,
      rightPriceScale: { borderColor: opts.rightPriceScale.borderColor, autoScale: true, minimumWidth: 64 },
      timeScale: { borderColor: opts.timeScale.borderColor, visible: false, rightOffset: state.chartSettings.rightOffset },
      crosshair: { mode: 0 },
    });
    state.atrSeries = window.ZGChart.addSeries(state.atrChart, "line", { color: state.indCfg.atr.color || "#f59e0b", lineWidth: 1.5, priceLineVisible: false });
    state.atrChart.timeScale().subscribeVisibleLogicalRangeChange(function (range) {
      syncSubChartsRange(state.atrChart, range);
    });
  }

  // Multi-Chart Split View Engine (1 / 2 / 3-MTF / 4 charts)
  function timeToEpochSec(t) {
    if (typeof t === "number" && Number.isFinite(t)) return t;
    if (t && typeof t === "object" && typeof t.year === "number") {
      return Math.floor(Date.UTC(t.year, (t.month || 1) - 1, t.day || 1) / 1000);
    }
    const s = String(t || "").trim();
    if (!s) return null;
    if (/^\d+$/.test(s)) return Number(s);
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      const ms = Date.parse(s.slice(0, 10) + "T00:00:00Z");
      return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
    }
    return null;
  }

  function findCandleByEpoch(candles, ep, targetTf) {
    if (!Array.isArray(candles) || !candles.length || ep === null) return null;
    let lo = 0;
    let hi = candles.length - 1;
    let best = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const mEp = timeToEpochSec(candles[mid].time);
      if (mEp === null) break;
      if (mEp <= ep) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    const bestEp = timeToEpochSec(candles[best].time);
    const isFineTf = targetTf === "1d" || CRYPTO_INTRADAY_TFS.has(targetTf);
    if (isFineTf && bestEp !== null && bestEp < ep && best + 1 < candles.length) {
      const nextEp = timeToEpochSec(candles[best + 1].time);
      if (nextEp !== null && (nextEp - ep) <= 5 * 86400) {
        best = best + 1;
      }
    }
    return candles[best] || null;
  }

  function syncCrosshairFrom(sourceIdx, param) {
    if (state.syncingCrosshair || !state.layoutSyncCrosshair || state.layoutCount <= 1) return;
    state.syncingCrosshair = true;
    try {
      const mainSym = state.selectedItem ? state.selectedItem.s : "";
      const mainTf = (state.selectedItem && state.selectedItem.tf) || state.chartTf || "1d";
      const srcPane = sourceIdx === 0 ? null : state.mcPanes[sourceIdx];
      const sourceSeries = sourceIdx === 0 ? state.candleSeries : (srcPane ? srcPane.series : null);
      const sourceSym = sourceIdx === 0 ? mainSym : (srcPane ? (srcPane.renderedSymbol || srcPane.symbol || mainSym) : mainSym);

      const targets = [];
      if (sourceIdx !== 0 && state.chart && state.candleSeries && state.currentCandles.length) {
        targets.push({ idx: 0, pane: null, chart: state.chart, series: state.candleSeries, candles: state.currentCandles, sym: mainSym, tf: mainTf });
      }
      for (let i = 1; i < state.layoutCount; i += 1) {
        if (i === sourceIdx) continue;
        const p = state.mcPanes[i];
        if (p && p.chart && p.series && p.el && !p.el.classList.contains("hidden") && Array.isArray(p.candles) && p.candles.length) {
          targets.push({ idx: i, pane: p, chart: p.chart, series: p.series, candles: p.candles, sym: p.renderedSymbol || p.symbol || mainSym, tf: p.renderedTf || p.tf || "1wk" });
        }
      }
      if (!targets.length) return;

      const hasPoint = Boolean(param && param.time !== undefined && param.time !== null && param.point && param.point.x >= 0 && param.point.y >= 0);
      if (!hasPoint) {
        for (let i = 0; i < targets.length; i += 1) {
          try { targets[i].chart.clearCrosshairPosition(); } catch (_) {}
          if (targets[i].idx === 0) syncSubChartsCrosshair(0, null);
          else syncMcPaneSubChartsCrosshair(targets[i].pane, null);
        }
        return;
      }

      const ep = timeToEpochSec(param.time);
      if (ep === null) return;
      let hoverPrice = null;
      if (sourceSeries && typeof sourceSeries.coordinateToPrice === "function") {
        try {
          const pr = sourceSeries.coordinateToPrice(param.point.y);
          if (Number.isFinite(pr) && pr > 0) hoverPrice = pr;
        } catch (_) {}
      }
      for (let i = 0; i < targets.length; i += 1) {
        const tg = targets[i];
        const matched = findCandleByEpoch(tg.candles, ep, tg.tf);
        if (!matched) continue;
        const syncPrice = (hoverPrice !== null && tg.sym && tg.sym === sourceSym) ? hoverPrice : matched.close;
        try {
          tg.chart.setCrosshairPosition(syncPrice, matched.time, tg.series);
        } catch (_) {}
        if (tg.idx === 0) syncSubChartsCrosshair(0, { time: matched.time });
        else syncMcPaneSubChartsCrosshair(tg.pane, { time: matched.time });
      }
    } finally {
      state.syncingCrosshair = false;
    }
  }

  function syncMultiChartDrawings(sourceIdx) {
    if (sourceIdx !== 0 && state.drawingManager) {
      state.drawingManager.reloadFromStorage();
    }
    if (state.layoutCount <= 1) return;
    for (let i = 1; i < state.layoutCount; i += 1) {
      if (i === sourceIdx) continue;
      const pane = state.mcPanes[i];
      if (pane && pane.drawingManager && pane.el && !pane.el.classList.contains("hidden")) {
        pane.drawingManager.reloadFromStorage();
      }
    }
  }

  function syncLayoutUI() {
    const t = tr();
    if (els.layoutDdLabel) {
      els.layoutDdLabel.textContent = state.layoutCount > 1 ? ((t.layoutBtn || "Layout") + " (" + state.layoutCount + ")") : (t.layoutBtn || "Layout");
    }
    if (els.layoutDdBtn) els.layoutDdBtn.classList.toggle("active-soft", state.layoutCount > 1);
    const checks = document.querySelectorAll("[data-layout-check]");
    for (let i = 0; i < checks.length; i += 1) {
      checks[i].textContent = Number(checks[i].dataset.layoutCheck) === state.layoutCount ? "✓" : "";
    }
    if (els.layoutSyncSym) els.layoutSyncSym.checked = state.layoutSyncSymbol;
    if (els.layoutSyncCrosshair) els.layoutSyncCrosshair.checked = state.layoutSyncCrosshair;
  }

  function resizeMcPanes() {
    for (let i = 1; i <= 3; i += 1) {
      const pane = state.mcPanes[i];
      if (!pane || !pane.el || pane.el.classList.contains("hidden")) continue;
      resizeMcPaneSubCharts(pane);
    }
  }

  const STOCK_MTF_LADDER = ["1d", "1wk", "1mo", "3M", "6M", "12M"];
  const CRYPTO_MTF_LADDER = ["1m", "5m", "15m", "1h", "4h", "1d", "1wk", "1mo", "3M", "6M", "12M"];

  function getActiveMainTf() {
    if (state.selectedItem && state.selectedItem.isFreeAsset && state.chartTf) return state.chartTf;
    return (state.selectedItem && state.selectedItem.tf) || state.chartTf || "1d";
  }

  function getAutoSplitTimeframe(mainTf, paneIdx, isLive) {
    const ladder = isLive ? CRYPTO_MTF_LADDER : STOCK_MTF_LADDER;
    let idx = ladder.indexOf(mainTf);
    if (idx === -1) idx = ladder.indexOf("1d");
    const candidates = ladder.slice(idx + 1).concat(ladder.slice(0, idx).reverse());
    return candidates[paneIdx - 1] || ladder[Math.min(ladder.length - 1, paneIdx)] || "1wk";
  }

  function rebuildMcPaneTfButtons(pane, isLive) {
    if (!pane || !pane.tfGrpEl) return;
    const allTfs = isLive ? CRYPTO_MTF_LADDER : STOCK_MTF_LADDER;
    const quickTfs = ["1d", "1wk", "1mo", "3M"];
    const modeKey = (isLive ? "live:" : "stock:") + state.lang;

    const applyTfChoice = function (tfCode) {
      pane.tf = tfCode;
      pane.manualTf = true;
      const allB = pane.tfGrpEl.querySelectorAll("button[data-mc-tf]");
      for (let j = 0; j < allB.length; j += 1) allB[j].classList.toggle("active", allB[j].dataset.mcTf === tfCode);
      if (pane.tfSelEl) pane.tfSelEl.value = tfCode;
      renderMcPane(pane);
    };

    if (pane.tfMode !== modeKey || !pane.tfGrpEl.children.length) {
      pane.tfMode = modeKey;
      clearNode(pane.tfGrpEl);
      for (let i = 0; i < quickTfs.length; i += 1) {
        const tfCode = quickTfs[i];
        const b = document.createElement("button");
        b.type = "button";
        b.className = "mc-tf-btn" + (pane.tf === tfCode ? " active" : "");
        b.dataset.mcTf = tfCode;
        b.textContent = tfLabel(tfCode);
        b.addEventListener("click", function () { applyTfChoice(tfCode); });
        pane.tfGrpEl.appendChild(b);
      }
      const sel = document.createElement("select");
      sel.className = "mc-tf-select";
      sel.title = state.lang !== "en" ? "كل الأطر الزمنية" : "All timeframes";
      for (let i = 0; i < allTfs.length; i += 1) {
        const opt = document.createElement("option");
        opt.value = allTfs[i];
        opt.textContent = tfLabel(allTfs[i]);
        if (pane.tf === allTfs[i]) opt.selected = true;
        sel.appendChild(opt);
      }
      sel.addEventListener("change", function () { applyTfChoice(sel.value); });
      pane.tfSelEl = sel;
      pane.tfGrpEl.appendChild(sel);
    } else {
      const btns = pane.tfGrpEl.querySelectorAll("button[data-mc-tf]");
      for (let i = 0; i < btns.length; i += 1) {
        btns[i].textContent = tfLabel(btns[i].dataset.mcTf);
        btns[i].classList.toggle("active", btns[i].dataset.mcTf === pane.tf);
      }
      if (pane.tfSelEl && pane.tf) pane.tfSelEl.value = pane.tf;
    }
  }

  function ensureMcPane(pane) {
    if (!pane || !pane.el || !window.LightweightCharts) return;
    if (!pane.bodyEl) {
      clearNode(pane.el);
      const head = document.createElement("div");
      head.className = "mc-head";

      const left = document.createElement("div");
      left.className = "mc-head-left";
      const symSpan = document.createElement("span");
      symSpan.className = "mc-sym";
      symSpan.textContent = "—";
      left.appendChild(symSpan);

      const symSel = document.createElement("select");
      symSel.className = "mc-sym-select hidden";
      symSel.setAttribute("aria-label", "Pane Symbol");
      symSel.addEventListener("change", function () {
        pane.symbol = symSel.value;
        renderMcPane(pane);
      });
      left.appendChild(symSel);

      const tfGrp = document.createElement("div");
      tfGrp.className = "mc-tf-group";
      const tfs = ["1d", "1wk", "1mo", "3M"];
      for (let i = 0; i < tfs.length; i += 1) {
        const tfCode = tfs[i];
        const b = document.createElement("button");
        b.type = "button";
        b.className = "mc-tf-btn" + (pane.tf === tfCode ? " active" : "");
        b.dataset.mcTf = tfCode;
        b.textContent = tfLabel(tfCode);
        b.addEventListener("click", function () {
          pane.tf = tfCode;
          pane.manualTf = true;
          const allB = tfGrp.querySelectorAll("button[data-mc-tf]");
          for (let j = 0; j < allB.length; j += 1) allB[j].classList.toggle("active", allB[j].dataset.mcTf === tfCode);
          renderMcPane(pane);
        });
        tfGrp.appendChild(b);
      }
      left.appendChild(tfGrp);
      head.appendChild(left);

      const right = document.createElement("div");
      right.className = "mc-head-right";
      const priceEl = document.createElement("span");
      priceEl.className = "mc-price num";
      priceEl.textContent = "—";
      right.appendChild(priceEl);

      const expBtn = document.createElement("button");
      expBtn.type = "button";
      expBtn.className = "mc-expand-btn";
      expBtn.textContent = "⤢";
      expBtn.title = tr().layoutExpandTip || "Open";
      expBtn.addEventListener("click", function () {
        const targetSym = pane.symbol || (state.selectedItem && state.selectedItem.s);
        const targetTf = pane.tf || "1d";
        setMultiChartLayout(1);
        if (targetSym) {
          state.chartTf = targetTf;
          const symObj = state.allSymbolItems.find(function (x) { return x.s === targetSym; });
          if (symObj) {
            const id = "free_" + symObj.s + "_" + targetTf;
            const entry = {
              id: id,
              isFreeAsset: true,
              s: symObj.s,
              n: symObj.n,
              ne: symObj.ne || symObj.n,
              m: symObj.m,
              ml: symObj.ml,
              tf: targetTf,
              p: "",
              d: "neutral",
              st: "forming",
              sc: symObj.pc || 0,
              lp: symObj.lp,
              cp: symObj.cp,
              ck: symObj.s + "_" + targetTf,
              _q: symObj._q,
            };
            state.byId.set(id, entry);
            selectItem(entry, -1);
          }
        }
      });
      right.appendChild(expBtn);
      head.appendChild(right);

      const body = document.createElement("div");
      body.className = "mc-body";

      if (pane.idx === 1 || pane.idx === 2) {
        const colGrip = document.createElement("div");
        colGrip.className = "mc-col-grip";
        colGrip.dataset.mcColGrip = String(pane.idx);
        colGrip.title = "اسحب لتغيير عرض الشارت (دبل كلك للإعادة)";
        pane.el.appendChild(colGrip);
      }
      if (pane.idx === 2 || pane.idx === 3) {
        const rowGrip = document.createElement("div");
        rowGrip.className = "mc-row-grip";
        rowGrip.dataset.mcRowGrip = String(pane.idx);
        rowGrip.title = "اسحب لتغيير ارتفاع الشارت (دبل كلك للإعادة)";
        pane.el.appendChild(rowGrip);
      }

      pane.el.appendChild(head);
      pane.el.appendChild(body);
      pane.symEl = symSpan;
      pane.symSelEl = symSel;
      pane.tfGrpEl = tfGrp;
      pane.priceEl = priceEl;
      pane.bodyEl = body;
      applyMultiChartGridTracks();
    }

    if (!pane.chart) {
      const opts = chartThemeOptions();
      pane.chart = window.LightweightCharts.createChart(pane.bodyEl, Object.assign({
        width: Math.max(180, pane.bodyEl.clientWidth || 320),
        height: Math.max(140, pane.bodyEl.clientHeight || 260),
      }, opts));
      buildMcSeries(pane);
      pane.chart.subscribeCrosshairMove(function (param) {
        syncCrosshairFrom(pane.idx, param);
        syncMcPaneSubChartsCrosshair(pane, param);
      });
      pane.chart.timeScale().subscribeVisibleLogicalRangeChange(function (range) {
        syncMcPaneSubChartsRange(pane, pane.chart, range);
      });
      pane.el.addEventListener("pointerdown", function () {
        setActiveDrawingPane(pane.idx);
      });
      pane.bodyEl.addEventListener("contextmenu", function (ev) {
        openChartContextMenu(ev, pane.idx);
      });
      if (typeof window.ChartDrawingManager === "function") {
        pane.drawingManager = new window.ChartDrawingManager({
          container: pane.bodyEl,
          chart: pane.chart,
          series: pane.series,
          readOnly: false,
          getTheme: function () { return state.theme; },
          getLang: function () { return state.lang; },
          onFocus: function () { setActiveDrawingPane(pane.idx); },
          onStateChange: function (ds) { handleDrawingStateChange(pane.idx, ds); },
          onRequestText: function (cb, initialVal) { setActiveDrawingPane(pane.idx); openTextModal(cb, initialVal); },
          onRequestEdit: function (item) { setActiveDrawingPane(pane.idx); openDrawingSettingsModal(item, pane.idx); },
          onDrawingsChange: function (chartKey, items) {
            if (state.authUI) state.authUI.onDrawingsChanged(chartKey, items);
            syncMultiChartDrawings(pane.idx);
          },
        });
        syncNewPaneDrawingSettings(pane.drawingManager);
      }
    }
  }

  function buildMcSeries(pane) {
    if (!pane || !pane.chart) return;
    if (pane.series) {
      try { pane.chart.removeSeries(pane.series); } catch (_) {}
      pane.series = null;
    }
    const cs = state.chartSettings;
    pane.seriesType = cs.chartType;
    pane.series = window.ZGChart.buildPrimarySeries(pane.chart, cs, 0.25);
    if (pane.drawingManager && pane.series) {
      pane.drawingManager.setSeries(pane.series);
    }
  }

  function populateMcSymSelect(pane, activeSym) {
    if (!pane.symSelEl) return;
    const unlocked = !state.layoutSyncSymbol;
    pane.symEl.classList.toggle("hidden", unlocked);
    pane.symSelEl.classList.toggle("hidden", !unlocked);
    if (!unlocked) return;

    if (pane.symSelEl.options.length === 0 && state.allSymbolItems.length) {
      const frag = document.createDocumentFragment();
      const cap = Math.min(state.allSymbolItems.length, 260);
      for (let i = 0; i < cap; i += 1) {
        const s = state.allSymbolItems[i];
        const opt = document.createElement("option");
        opt.value = s.s;
        opt.textContent = s.s + " · " + (state.lang === "en" && s.ne ? s.ne : s.n).slice(0, 14);
        frag.appendChild(opt);
      }
      pane.symSelEl.appendChild(frag);
    }
    if (activeSym) pane.symSelEl.value = activeSym;
  }

  async function renderMcPane(pane, styleUpdated) {
    if (!pane || !pane.el || pane.el.classList.contains("hidden")) return;
    ensureMcPane(pane);
    if (!pane.chart) return;

    const opts = chartThemeOptions();
    pane.chart.applyOptions(Object.assign({}, opts, {
      rightPriceScale: Object.assign({}, opts.rightPriceScale, { autoScale: true }),
    }));
    if (styleUpdated || pane.seriesType !== state.chartSettings.chartType) {
      buildMcSeries(pane);
    }

    const activeSym = state.layoutSyncSymbol
      ? (state.selectedItem ? state.selectedItem.s : null)
      : (pane.symbol || (state.selectedItem ? state.selectedItem.s : null));
    if (!activeSym) return;
    const prevSym = pane.renderedSymbol || "";
    const prevTf = pane.renderedTf || "";
    pane.symbol = activeSym;

    const paneFeed = getLiveFeedFor(activeSym);
    const isLivePane = Boolean(paneFeed);
    const mainTf = getActiveMainTf();
    // Reset incompatible intraday TF if user switched to a symbol without live intraday support
    if (!isLivePane && CRYPTO_INTRADAY_TFS.has(pane.tf)) {
      pane.tf = getAutoSplitTimeframe(mainTf, pane.idx, false);
      pane.manualTf = false;
    }

    // Automatically cascade higher timeframes (e.g. 1D->1W->1M, 1W->1M->3M, 1H->4H->1D) unless user changed pane manually
    if (state.layoutSyncSymbol && !pane.manualTf && state.selectedItem) {
      pane.tf = getAutoSplitTimeframe(mainTf, pane.idx, isLivePane);
    }

    rebuildMcPaneTfButtons(pane, isLivePane);
    pane.symEl.textContent = tfLabel(pane.tf);
    pane.symEl.className = "mc-sym mc-tf-badge";
    populateMcSymSelect(pane, activeSym);

    // Clear stale overlays & MA series immediately before async fetch so previous symbol's lines never stretch the Y-axis
    for (let i = 0; i < pane.overlaySeries.length; i += 1) {
      try { pane.chart.removeSeries(pane.overlaySeries[i]); } catch (_) {}
    }
    pane.overlaySeries = [];
    if (Array.isArray(pane.maSeries)) {
      for (let i = 0; i < pane.maSeries.length; i += 1) {
        try { pane.chart.removeSeries(pane.maSeries[i]); } catch (_) {}
      }
    }
    pane.maSeries = [];

    const seq = (pane.renderSeq += 1);
    let candles = [];
    let isIntradayPane = false;
    if (isLivePane) {
      const macroSpan = MACRO_TF_MONTHS[pane.tf] || 0;
      const isSaudiPaneFeed = paneFeed === state.saudiLiveFeed;
      const fetchTf = macroSpan && !isSaudiPaneFeed ? "1mo" : pane.tf;
      try {
        const res = await paneFeed.fetchKlines(activeSym, fetchTf);
        candles = res.candles;
        isIntradayPane = !macroSpan && res.isIntraday;
        if (!isIntradayPane && !res.fullHistory && candles.length && (fetchTf === "1d" || fetchTf === "1wk" || fetchTf === "1mo")) {
          try {
            const hist = await fetchCandles(activeSym + "_" + fetchTf);
            if (hist.length) {
              const firstLive = String(candles[0].time);
              const earlier = hist.filter(function (b) { return String(b.time) < firstLive; });
              if (earlier.length) {
                const pf = Number(res.preFactor) || 1;
                if (pf > 0 && Math.abs(Math.log(pf)) > 0.02) {
                  const seam = candles[0].open / earlier[earlier.length - 1].close;
                  if (seam > 0 && Math.abs(Math.log(seam / pf)) < Math.abs(Math.log(seam)) * 0.6) {
                    for (let k = 0; k < earlier.length; k += 1) {
                      const b = earlier[k];
                      earlier[k] = {
                        time: b.time,
                        open: Number((b.open * pf).toFixed(4)),
                        high: Number((b.high * pf).toFixed(4)),
                        low: Number((b.low * pf).toFixed(4)),
                        close: Number((b.close * pf).toFixed(4)),
                        volume: b.volume > 0 ? Math.round(b.volume / pf) : 0,
                      };
                    }
                  }
                }
                candles = earlier.concat(candles);
                if (/^\d{4,6}$/.test(String(activeSym || "")) && window.ZGFormat && typeof window.ZGFormat.repairSaudiCorporateActionJumps === "function") {
                  candles = window.ZGFormat.repairSaudiCorporateActionJumps(candles, fetchTf === "1mo");
                }
              }
            }
          } catch (_) {}
        }
        if (macroSpan && (fetchTf === "1mo" || !res.fullHistory) && candles.length) {
          candles = window.ZGFormat
            ? window.ZGFormat.aggregateMonthlyCandles(candles, macroSpan)
            : aggregateMonthlyCandles(candles, macroSpan);
        }
      } catch (_) {}
    }
    if (!candles.length) {
      try {
        candles = await fetchCandles(activeSym + "_" + pane.tf);
      } catch (_) {
        return;
      }
    }
    if (seq !== pane.renderSeq || !pane.chart || !pane.series) return;

    pane.candles = candles;
    pane.chart.applyOptions({
      timeScale: {
        timeVisible: isIntradayPane,
        secondsVisible: false,
      },
    });

    // Ensure crisp pixel size after grid reflow
    if (pane.bodyEl) {
      const pw = pane.bodyEl.clientWidth;
      const ph = pane.bodyEl.clientHeight;
      if (pw > 60 && ph > 60) {
        pane.chart.resize(pw, ph);
        if (pane.drawingManager) pane.drawingManager.resize();
      }
    }

    const symbolOrTfChanged = prevSym !== activeSym || prevTf !== pane.tf;
    pane.renderedSymbol = activeSym;
    pane.renderedTf = pane.tf;

    // Always force autoScale ON before loading new symbol data so old symbol's Y-axis never hides candles
    try { pane.chart.priceScale("right").applyOptions({ autoScale: true }); } catch (_) {}

    let data;
    if (pane.seriesType === "line" || pane.seriesType === "area") {
      data = candles.map(function (b) { return { time: b.time, value: b.close }; });
    } else if (pane.seriesType === "heikin_ashi" && window.TechnicalIndicators && typeof window.TechnicalIndicators.calcHeikinAshi === "function") {
      data = applyStrategyBarColors(window.TechnicalIndicators.calcHeikinAshi(candles), candles);
    } else {
      data = applyStrategyBarColors(candles, candles);
    }
    pane.series.setData(data);
    applyMcPaneIndicators(pane);
    if (pane.drawingManager && typeof pane.drawingManager.setStrategyOverlay === "function") {
      if (state.indicators.sd_nawaf && window.TechnicalIndicators && typeof window.TechnicalIndicators.calcSupplyDemandNawaf === "function") {
        const sc = state.indCfg.sd_nawaf || {};
        const sd = window.TechnicalIndicators.calcSupplyDemandNawaf(candles, sc);
        pane.drawingManager.setStrategyOverlay({
          showMa: sc.showMa !== false,
          ema: sd.ema,
          maStyle: sc.maStyle || "line",
          maWidth: sc.maWidth || 1,
          maColor: sc.maColor || "#089981",
          showBase: sc.showBase !== false,
          basePoints: sd.basePoints,
          baseStyle: sc.baseStyle || "circles",
          baseSize: sc.baseSize || 2.5,
          baseColor: sc.baseColor || "#ff0000",
        });
      } else {
        pane.drawingManager.setStrategyOverlay(null);
      }
    }

    if (candles.length >= 2) {
      const last = candles[candles.length - 1];
      const prev = candles[candles.length - 2];
      const pct = prev.close > 0 ? ((last.close - prev.close) / prev.close) * 100 : 0;
      pane.priceEl.textContent = fmtNum(last.close) + " (" + fmtPct(pct) + ")";
      pane.priceEl.className = "mc-price num " + (pct > 0 ? "c-up" : pct < 0 ? "c-down" : "c-neutral");
    }

    // Draw pattern / S&D lines on secondary pane ONLY when viewing Patterns (الأنماط)
    let paneAutoZones = [];
    let paneAutoTouchpoints = [];
    if (state.showAutoLines && state.wlTab === "patterns" && candles.length) {
      const wantPat = (state.filters.pattern && state.filters.pattern !== "all")
        ? state.filters.pattern
        : (state.selectedItem && !state.selectedItem.isFreeAsset ? state.selectedItem.p : null);
      const pat = state.patternItems.find(function (p) {
        return p.s === activeSym && p.tf === pane.tf && (!wantPat || p.p === wantPat);
      }) || (state.filters.pattern === "all"
        ? state.patternItems.find(function (p) { return p.s === activeSym && p.tf === pane.tf; })
        : null);
      if (pat && Array.isArray(pat.zn) && pat.zn.length) {
        paneAutoZones = pat.zn;
      } else if (pat && Array.isArray(pat.ln)) {
        const validDates = new Set();
        for (let i = 0; i < candles.length; i += 1) validDates.add(candles[i].time);
        for (let i = 0; i < pat.ln.length; i += 1) {
          const pair = pat.ln[i];
          if (!Array.isArray(pair) || pair.length < 2) continue;
          const pts = [];
          const rawPts = Array.isArray(pair[1]) ? pair[1] : [];
          for (let j = 0; j < rawPts.length; j += 1) {
            const dt = resolvePatternDate(rawPts[j][0], candles, validDates, pane.tf);
            const v = Number(rawPts[j][1]);
            if (!dt || !Number.isFinite(v)) continue;
            if (pts.length && pts[pts.length - 1].time === dt) continue;
            pts.push({ time: dt, value: v });
          }
          if (pts.length >= 2) {
            const st = lineStyle(String(pair[0]));
            const ls = window.ZGChart.addSeries(pane.chart, "line", {
              color: st.color,
              lineWidth: 2,
              lineStyle: st.lineStyle,
              priceLineVisible: false,
              lastValueVisible: false,
              crosshairMarkerVisible: false,
            });
            ls.setData(pts);
            pane.overlaySeries.push(ls);
          }
        }
        if (Array.isArray(pat.tp) && pat.tp.length) {
          for (let i = 0; i < pat.tp.length; i += 1) {
            const tp = pat.tp[i];
            if (!Array.isArray(tp) || tp.length < 3) continue;
            const dt = resolvePatternDate(tp[0], candles, validDates, pane.tf);
            const v = Number(tp[1]);
            if (dt && Number.isFinite(v)) paneAutoTouchpoints.push([dt, v, String(tp[2])]);
          }
        }
      }
    }

    applyPreferredScale(pane.chart, candles.length, symbolOrTfChanged);
    if (pane.drawingManager) {
      pane.drawingManager.setContext(activeSym + "_" + pane.tf, candles);
      if (typeof pane.drawingManager.setAutoZones === "function") {
        pane.drawingManager.setAutoZones(paneAutoZones);
      }
      if (typeof pane.drawingManager.setAutoTouchpoints === "function") {
        pane.drawingManager.setAutoTouchpoints(paneAutoTouchpoints);
      }
    }
    renderMcPaneSubCharts(pane);
  }

  function refreshMultiCharts(styleUpdated) {
    if (state.layoutCount <= 1) return;
    for (let i = 1; i < state.layoutCount; i += 1) {
      renderMcPane(state.mcPanes[i], styleUpdated);
    }
  }

  function setMultiChartLayout(count) {
    const n = [1, 2, 3, 4].indexOf(Number(count)) !== -1 ? Number(count) : 1;
    state.layoutCount = n;
    try { window.localStorage.setItem(LAYOUT_KEY, String(n)); } catch (_) {}

    if (els.multiChartGrid) {
      els.multiChartGrid.classList.remove("layout-1", "layout-2", "layout-3", "layout-4");
      els.multiChartGrid.classList.add("layout-" + n);
    }

    const paneEls = [null, els.mcPane1, els.mcPane2, els.mcPane3];
    const mainTf = getActiveMainTf();
    const isLiveMain = Boolean(state.selectedItem && getLiveFeedFor(state.selectedItem.s, state.selectedItem.m));
    for (let i = 1; i <= 3; i += 1) {
      const pane = state.mcPanes[i];
      pane.el = paneEls[i];
      if (!pane.el) continue;
      const visible = i < n;
      pane.el.classList.toggle("hidden", !visible);
      if (visible) {
        pane.manualTf = false;
        pane.tf = getAutoSplitTimeframe(mainTf, i, isLiveMain);
        if (!pane.symbol && state.selectedItem) pane.symbol = state.selectedItem.s;
      }
    }

    syncLayoutUI();
    setActiveDrawingPane(state.activeDrawPaneIdx < n ? state.activeDrawPaneIdx : 0);
    applyPanelSizes();
    window.requestAnimationFrame(function () {
      if (state.chart) {
        const cw = els.chartBox.clientWidth;
        const ch = els.chartBox.clientHeight;
        if (cw > 60 && ch > 50) state.chart.resize(cw, ch);
        fitChartPriceScale(state.chart, true);
        if (state.drawingManager) state.drawingManager.resize();
      }
      renderSubChartsForActiveSource();
      refreshMultiCharts(false);
      window.requestAnimationFrame(resizeAllCharts);
    });
  }

  // =========================================================================
  // Panel Resizers & Chart-Only Fullscreen Mode
  // =========================================================================
  function resizeAllCharts() {
    window.requestAnimationFrame(function () {
      if (state.chart && els.chartBox) {
        const cw = els.chartBox.clientWidth;
        const ch = els.chartBox.clientHeight;
        if (cw > 60 && ch > 50) state.chart.resize(cw, ch);
        if (state.drawingManager) state.drawingManager.resize();
      }
      if (state.rsiChart && els.rsiPane && !els.rsiPane.classList.contains("hidden")) {
        const rw = els.rsiBox.clientWidth;
        const rh = els.rsiBox.clientHeight;
        if (rw > 60 && rh > 34) state.rsiChart.resize(rw, rh);
      }
      if (state.macdChart && els.macdPane && !els.macdPane.classList.contains("hidden")) {
        const mw = els.macdBox.clientWidth;
        const mh = els.macdBox.clientHeight;
        if (mw > 80 && mh > 35) state.macdChart.resize(mw, mh);
      }
      if (state.stochChart && els.stochPane && !els.stochPane.classList.contains("hidden")) {
        const sw = els.stochBox.clientWidth;
        const sh = els.stochBox.clientHeight;
        if (sw > 80 && sh > 35) state.stochChart.resize(sw, sh);
      }
      if (state.atrChart && els.atrPane && !els.atrPane.classList.contains("hidden")) {
        const aw = els.atrBox.clientWidth;
        const ah = els.atrBox.clientHeight;
        if (aw > 80 && ah > 35) state.atrChart.resize(aw, ah);
      }
      resizeMcPanes();
    });
  }

  function applyMultiChartGridTracks() {
    if (!els.multiChartGrid) return;
    if (window.innerWidth <= 960 || state.layoutCount <= 1) {
      els.multiChartGrid.style.gridTemplateColumns = "";
      els.multiChartGrid.style.gridTemplateRows = "";
      return;
    }
    const cols = state.panelSizes.mcCols[state.layoutCount];
    if (Array.isArray(cols) && cols.length >= 2) {
      els.multiChartGrid.style.gridTemplateColumns = cols.map(function (w) { return "minmax(0, " + w.toFixed(2) + "fr)"; }).join(" ");
    } else {
      els.multiChartGrid.style.gridTemplateColumns = "";
    }
    if (state.layoutCount === 4 && Array.isArray(state.panelSizes.mcRows) && state.panelSizes.mcRows.length === 2) {
      els.multiChartGrid.style.gridTemplateRows = state.panelSizes.mcRows.map(function (h) { return "minmax(0, " + h.toFixed(2) + "fr)"; }).join(" ");
    } else {
      els.multiChartGrid.style.gridTemplateRows = "";
    }
    // Hide row grips unless layout-4, hide col grip on pane 2 unless layout-3
    const colGrips = els.multiChartGrid.querySelectorAll(".mc-col-grip");
    for (let i = 0; i < colGrips.length; i += 1) {
      const idx = Number(colGrips[i].dataset.mcColGrip);
      const show = (idx === 1 && state.layoutCount >= 2) || (idx === 2 && state.layoutCount === 3);
      colGrips[i].classList.toggle("hidden", !show);
    }
    const rowGrips = els.multiChartGrid.querySelectorAll(".mc-row-grip");
    for (let i = 0; i < rowGrips.length; i += 1) {
      rowGrips[i].classList.toggle("hidden", state.layoutCount !== 4);
    }
  }

  function loadPanelSizes() {
    try {
      const raw = window.localStorage.getItem(PANEL_SIZES_KEY);
      if (!raw) return;
      const obj = JSON.parse(raw);
      if (!obj || typeof obj !== "object") return;
      const sw = Number(obj.sidebarW);
      if (Number.isFinite(sw) && sw >= 200 && sw <= 600) state.panelSizes.sidebarW = Math.round(sw);
      if (typeof obj.sidebarCollapsed === "boolean") state.panelSizes.sidebarCollapsed = obj.sidebarCollapsed;
      const dh = Number(obj.detailsH);
      if (Number.isFinite(dh) && dh >= 90 && dh <= 480) state.panelSizes.detailsH = Math.round(dh);
      if (obj.subH && typeof obj.subH === "object") {
        ["rsi", "macd", "stoch", "atr"].forEach(function (k) {
          const h = Number(obj.subH[k]);
          if (Number.isFinite(h) && h >= 68 && h <= 340) state.panelSizes.subH[k] = Math.round(h);
        });
      }
      if (obj.mcCols && typeof obj.mcCols === "object") {
        [2, 3, 4].forEach(function (cnt) {
          const arr = obj.mcCols[cnt];
          const exp = cnt === 3 ? 3 : 2;
          if (Array.isArray(arr) && arr.length === exp && arr.every(function (v) { return Number.isFinite(Number(v)) && Number(v) >= 12; })) {
            state.panelSizes.mcCols[cnt] = arr.map(Number);
          }
        });
      }
      if (Array.isArray(obj.mcRows) && obj.mcRows.length === 2 && obj.mcRows.every(function (v) { return Number.isFinite(Number(v)) && Number(v) >= 15; })) {
        state.panelSizes.mcRows = obj.mcRows.map(Number);
      }
    } catch (_) {}
  }

  function savePanelSizes() {
    try {
      window.localStorage.setItem(PANEL_SIZES_KEY, JSON.stringify(state.panelSizes));
    } catch (_) {}
  }

  function applyPanelSizes() {
    const ps = state.panelSizes;
    const isDesktop = window.innerWidth > 960;
    if (els.rightSidebar) {
      els.rightSidebar.classList.toggle("collapsed", Boolean(ps.sidebarCollapsed));
      els.rightSidebar.style.width = isDesktop && !ps.sidebarCollapsed ? (ps.sidebarW + "px") : "";
    }
    if (els.resizerSidebar) {
      els.resizerSidebar.classList.toggle("collapsed", Boolean(ps.sidebarCollapsed));
    }
    if (els.sidebarToggleBtn) {
      els.sidebarToggleBtn.classList.toggle("active-soft", !ps.sidebarCollapsed);
    }
    if (els.detailsPane) {
      if (isDesktop && ps.detailsH > 0) {
        els.detailsPane.style.flex = "0 0 " + ps.detailsH + "px";
        els.detailsPane.style.height = ps.detailsH + "px";
      } else {
        els.detailsPane.style.flex = "";
        els.detailsPane.style.height = "";
      }
    }
    const subMap = { rsi: els.rsiPane, macd: els.macdPane, stoch: els.stochPane, atr: els.atrPane };
    Object.keys(subMap).forEach(function (k) {
      const hPx = getEffectiveSubPaneHeight(k) + "px";
      if (subMap[k]) subMap[k].style.height = hPx;
      for (let i = 1; i <= 3; i += 1) {
        const p = state.mcPanes[i];
        if (p && p.subCharts && p.subCharts[k] && p.subCharts[k].wrap) {
          p.subCharts[k].wrap.style.height = hPx;
        }
      }
    });
    applyMultiChartGridTracks();
    resizeAllCharts();
  }

  function resetPanelSizes() {
    state.panelSizes = {
      sidebarW: 320,
      sidebarCollapsed: false,
      detailsH: 0,
      subH: { rsi: 116, macd: 116, stoch: 116, atr: 116 },
      mcCols: { 2: [50, 50], 3: [34, 33, 33], 4: [50, 50] },
      mcRows: [50, 50],
    };
    savePanelSizes();
    applyPanelSizes();
  }

  function setChartFullscreen(enable, fromNativeEvent) {
    const next = Boolean(enable);
    state.chartFullscreen = next;
    document.body.classList.toggle("chart-fullscreen", next);
    if (els.fsExitBtn) els.fsExitBtn.classList.toggle("hidden", !next);
    if (els.fullscreenBtn) els.fullscreenBtn.classList.toggle("active-soft", next);
    closeAllDropdowns(null);

    if (!fromNativeEvent) {
      if (next) {
        if (!document.fullscreenElement && document.documentElement && typeof document.documentElement.requestFullscreen === "function") {
          try {
            const p = document.documentElement.requestFullscreen();
            if (p && typeof p.catch === "function") p.catch(function () {});
          } catch (_) {}
        }
      } else if (document.fullscreenElement && typeof document.exitFullscreen === "function") {
        try {
          const p = document.exitFullscreen();
          if (p && typeof p.catch === "function") p.catch(function () {});
        } catch (_) {}
      }
    }

    resizeAllCharts();
    setTimeout(resizeAllCharts, 120);
  }

  function bindPanelResizers() {
    // 1. Right Sidebar Width Resizer
    if (els.resizerSidebar && els.rightSidebar) {
      els.resizerSidebar.addEventListener("pointerdown", function (ev) {
        if (ev.button !== 0 || window.innerWidth <= 960) return;
        ev.preventDefault();
        const startX = ev.clientX;
        const startW = els.rightSidebar.getBoundingClientRect().width || state.panelSizes.sidebarW;
        const isRtl = els.root.dir === "rtl";
        els.resizerSidebar.classList.add("dragging");
        document.body.classList.add("resizing-col");

        const onMove = function (e) {
          const delta = isRtl ? (startX - e.clientX) : (e.clientX - startX);
          const maxW = Math.max(260, Math.min(580, window.innerWidth - 360));
          state.panelSizes.sidebarW = Math.round(Math.max(210, Math.min(maxW, startW + delta)));
          els.rightSidebar.style.width = state.panelSizes.sidebarW + "px";
          resizeAllCharts();
        };
        const onUp = function () {
          els.resizerSidebar.classList.remove("dragging");
          document.body.classList.remove("resizing-col");
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          savePanelSizes();
          resizeAllCharts();
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });
      els.resizerSidebar.addEventListener("dblclick", function () {
        state.panelSizes.sidebarW = 320;
        savePanelSizes();
        applyPanelSizes();
      });
    }

    // 2. Watchlist vs Details Vertical Resizer
    if (els.resizerWlDetails && els.detailsPane && els.rightSidebar) {
      els.resizerWlDetails.addEventListener("pointerdown", function (ev) {
        if (ev.button !== 0 || window.innerWidth <= 960) return;
        ev.preventDefault();
        const startY = ev.clientY;
        const startH = els.detailsPane.getBoundingClientRect().height || 190;
        const sidebarH = els.rightSidebar.getBoundingClientRect().height || 700;
        els.resizerWlDetails.classList.add("dragging");
        document.body.classList.add("resizing-row");

        const onMove = function (e) {
          const deltaY = startY - e.clientY;
          const maxH = Math.max(140, Math.min(460, sidebarH - 180));
          const nextH = Math.round(Math.max(95, Math.min(maxH, startH + deltaY)));
          state.panelSizes.detailsH = nextH;
          els.detailsPane.style.flex = "0 0 " + nextH + "px";
          els.detailsPane.style.height = nextH + "px";
        };
        const onUp = function () {
          els.resizerWlDetails.classList.remove("dragging");
          document.body.classList.remove("resizing-row");
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          savePanelSizes();
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });
      els.resizerWlDetails.addEventListener("dblclick", function () {
        state.panelSizes.detailsH = 0;
        savePanelSizes();
        applyPanelSizes();
      });
    }

    // 3. Indicator Sub-Pane Height Resizers (RSI, MACD, Stoch, ATR)
    const subResizers = document.querySelectorAll(".subpane-resizer[data-subpane]");
    for (let i = 0; i < subResizers.length; i += 1) {
      subResizers[i].addEventListener("pointerdown", function (ev) {
        if (ev.button !== 0) return;
        ev.preventDefault();
        const handle = ev.currentTarget;
        const key = handle.dataset.subpane;
        const pane = handle.parentElement;
        if (!pane) return;
        const startY = ev.clientY;
        const startH = pane.getBoundingClientRect().height || 116;
        handle.classList.add("dragging");
        document.body.classList.add("resizing-row");

        const onMove = function (e) {
          const nextH = Math.round(Math.max(68, Math.min(320, startH + (startY - e.clientY))));
          state.panelSizes.subH[key] = nextH;
          pane.style.height = nextH + "px";
          resizeAllCharts();
        };
        const onUp = function () {
          handle.classList.remove("dragging");
          document.body.classList.remove("resizing-row");
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          savePanelSizes();
          resizeAllCharts();
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });
      subResizers[i].addEventListener("dblclick", function (ev) {
        const key = ev.currentTarget.dataset.subpane;
        state.panelSizes.subH[key] = 116;
        savePanelSizes();
        applyPanelSizes();
      });
    }

    // 4. Multi-Chart Column & Row Grips (delegated on #multi-chart-grid)
    if (els.multiChartGrid) {
      els.multiChartGrid.addEventListener("pointerdown", function (ev) {
        if (ev.button !== 0 || window.innerWidth <= 960 || state.layoutCount <= 1) return;
        const colGrip = ev.target.closest(".mc-col-grip");
        const rowGrip = ev.target.closest(".mc-row-grip");
        if (!colGrip && !rowGrip) return;
        ev.preventDefault();
        const gridRect = els.multiChartGrid.getBoundingClientRect();

        if (colGrip) {
          const dividerIdx = Number(colGrip.dataset.mcColGrip) - 1; // 0 = between col0 & col1; 1 = between col1 & col2
          const weights = (state.panelSizes.mcCols[state.layoutCount] || [50, 50]).slice();
          if (dividerIdx < 0 || dividerIdx + 1 >= weights.length) return;
          const startX = ev.clientX;
          const isRtl = els.root.dir === "rtl";
          const pairSum = weights[dividerIdx] + weights[dividerIdx + 1];
          const origA = weights[dividerIdx];
          colGrip.classList.add("dragging");
          document.body.classList.add("resizing-col");

          const onMove = function (e) {
            const dx = isRtl ? (startX - e.clientX) : (e.clientX - startX);
            const totalW = Math.max(100, gridRect.width);
            const sumAll = weights.reduce(function (a, b) { return a + b; }, 0) || 100;
            const deltaUnit = (dx / totalW) * sumAll;
            const nextA = Math.max(15, Math.min(pairSum - 15, origA + deltaUnit));
            weights[dividerIdx] = nextA;
            weights[dividerIdx + 1] = pairSum - nextA;
            state.panelSizes.mcCols[state.layoutCount] = weights.slice();
            applyMultiChartGridTracks();
            resizeAllCharts();
          };
          const onUp = function () {
            colGrip.classList.remove("dragging");
            document.body.classList.remove("resizing-col");
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            savePanelSizes();
            resizeAllCharts();
          };
          window.addEventListener("pointermove", onMove);
          window.addEventListener("pointerup", onUp);
        } else if (rowGrip && state.layoutCount === 4) {
          const startY = ev.clientY;
          const origTop = state.panelSizes.mcRows[0] || 50;
          rowGrip.classList.add("dragging");
          document.body.classList.add("resizing-row");

          const onMove = function (e) {
            const dy = e.clientY - startY;
            const totalH = Math.max(100, gridRect.height);
            const nextTop = Math.max(20, Math.min(80, origTop + (dy / totalH) * 100));
            state.panelSizes.mcRows = [nextTop, 100 - nextTop];
            applyMultiChartGridTracks();
            resizeAllCharts();
          };
          const onUp = function () {
            rowGrip.classList.remove("dragging");
            document.body.classList.remove("resizing-row");
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            savePanelSizes();
            resizeAllCharts();
          };
          window.addEventListener("pointermove", onMove);
          window.addEventListener("pointerup", onUp);
        }
      });

      els.multiChartGrid.addEventListener("dblclick", function (ev) {
        if (ev.target.closest(".mc-col-grip")) {
          state.panelSizes.mcCols[state.layoutCount] = state.layoutCount === 3 ? [34, 33, 33] : [50, 50];
          savePanelSizes();
          applyMultiChartGridTracks();
          resizeAllCharts();
        } else if (ev.target.closest(".mc-row-grip")) {
          state.panelSizes.mcRows = [50, 50];
          savePanelSizes();
          applyMultiChartGridTracks();
          resizeAllCharts();
        }
      });
    }

    window.addEventListener("resize", applyPanelSizes);
  }

  function clearPatternOverlays() {
    if (!state.chart) return;
    for (let i = 0; i < state.overlaySeries.length; i += 1) {
      try { state.chart.removeSeries(state.overlaySeries[i]); } catch (_) {}
    }
    state.overlaySeries = [];
    if (state.candleSeries) {
      for (let i = 0; i < state.priceLines.length; i += 1) {
        try { state.candleSeries.removePriceLine(state.priceLines[i]); } catch (_) {}
      }
      state.priceLines = [];
    }
    if (state.drawingManager && typeof state.drawingManager.setAutoTouchpoints === "function") {
      state.drawingManager.setAutoTouchpoints([]);
    }
  }

  function maLineStyleToNum(st) {
    if (st === "dotted") return 1;
    if (st === "dashed") return 2;
    if (st === "large_dashed") return 3;
    return 0;
  }

  function applyMcPaneIndicators(pane) {
    if (!pane || !pane.chart) return;
    if (Array.isArray(pane.maSeries)) {
      for (let i = 0; i < pane.maSeries.length; i += 1) {
        try { pane.chart.removeSeries(pane.maSeries[i]); } catch (_) {}
      }
    }
    pane.maSeries = [];
    const candles = pane.candles;
    const TI = window.TechnicalIndicators;
    if (!TI || !Array.isArray(candles) || !candles.length) return;
    const ind = state.indicators;
    const cfg = state.indCfg;

    const addPaneLine = function (data, color, lineWidth, lineStyle, extraOpts) {
      if (!data || !data.length) return;
      const opts = Object.assign({
        color: color,
        lineWidth: lineWidth || 1,
        lineStyle: lineStyle || 0,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      }, extraOpts || {});
      const sr = window.ZGChart.addSeries(pane.chart, "line", opts);
      sr.setData(data);
      pane.maSeries.push(sr);
    };

    const addPaneMa = function (maCfg, fallbackColor, fallbackType) {
      const mc = maCfg || {};
      const mType = mc.maType || fallbackType || "EMA";
      const d = typeof TI.calcMA === "function"
        ? TI.calcMA(candles, Object.assign({}, mc, { maType: mType }))
        : (mType === "SMA" ? TI.calcSMA(candles, mc.period) : TI.calcEMA(candles, mc.period));
      const lw = Math.max(1, Math.min(5, Number(mc.lineWidth) || 1));
      const isCircles = mc.lineStyle === "circles";
      addPaneLine(d, mc.color || fallbackColor, lw, maLineStyleToNum(mc.lineStyle), {
        priceLineVisible: Boolean(mc.priceLine),
        lastValueVisible: Boolean(mc.lastValue),
        lineVisible: !isCircles,
        pointMarkersVisible: isCircles,
        pointMarkersRadius: isCircles ? Math.max(2, Math.round(lw * 1.6)) : undefined,
      });
    };

    if (ind.ema20) addPaneMa(cfg.ema20, "#f59e0b", "EMA");
    if (ind.ema50) addPaneMa(cfg.ema50, "#2962ff", "EMA");
    if (ind.ema200) addPaneMa(cfg.ema200, "#ab47bc", "EMA");
    if (ind.sma20) addPaneMa(cfg.sma20, "#06b6d4", "SMA");
    if (ind.bb) {
      const bb = TI.calcBollinger(candles, cfg.bb.period, cfg.bb.mult);
      const bbCol = cfg.bb.color || "#64748b";
      addPaneLine(bb.upper, bbCol, 1, 2);
      addPaneLine(bb.middle, "#94a3b8", 1, 0);
      addPaneLine(bb.lower, bbCol, 1, 2);
    }
    if (ind.vwap) {
      addPaneLine(TI.calcRollingVWAP(candles, cfg.vwap.period), cfg.vwap.color || "#ec4899", 1, 0);
    }
  }

  function refreshMcPaneIndicators() {
    if (state.layoutCount <= 1) return;
    for (let i = 1; i < state.layoutCount; i += 1) {
      const pane = state.mcPanes[i];
      if (!pane || !pane.chart || !pane.el || pane.el.classList.contains("hidden") || !Array.isArray(pane.candles) || !pane.candles.length) continue;
      applyMcPaneIndicators(pane);
      if (pane.drawingManager && typeof pane.drawingManager.setStrategyOverlay === "function") {
        if (state.indicators.sd_nawaf && window.TechnicalIndicators && typeof window.TechnicalIndicators.calcSupplyDemandNawaf === "function") {
          const sc = state.indCfg.sd_nawaf || {};
          const sd = window.TechnicalIndicators.calcSupplyDemandNawaf(pane.candles, sc);
          pane.drawingManager.setStrategyOverlay({
            showMa: sc.showMa !== false,
            ema: sd.ema,
            maStyle: sc.maStyle || "line",
            maWidth: sc.maWidth || 1,
            maColor: sc.maColor || "#089981",
            showBase: sc.showBase !== false,
            basePoints: sd.basePoints,
            baseStyle: sc.baseStyle || "circles",
            baseSize: sc.baseSize || 2.5,
            baseColor: sc.baseColor || "#ff0000",
          });
        } else {
          pane.drawingManager.setStrategyOverlay(null);
        }
      }
    }
  }

  function clearIndicatorOverlays() {
    if (!state.chart) return;
    if (state.volumeSeries) {
      try { state.chart.removeSeries(state.volumeSeries); } catch (_) {}
      state.volumeSeries = null;
    }
    for (let i = 0; i < state.indicatorSeries.length; i += 1) {
      try { state.chart.removeSeries(state.indicatorSeries[i]); } catch (_) {}
    }
    state.indicatorSeries = [];
  }

  function renderIndicators(candles) {
    clearIndicatorOverlays();
    const ind = state.indicators;
    const cfg = state.indCfg;
    const TI = window.TechnicalIndicators;
    if (!TI || !state.chart || !candles.length) {
      els.rsiPane.classList.add("hidden");
      els.macdPane.classList.add("hidden");
      if (els.stochPane) els.stochPane.classList.add("hidden");
      if (els.atrPane) els.atrPane.classList.add("hidden");
      if (state.drawingManager) {
        state.drawingManager.setIchimokuCloud([]);
        state.drawingManager.setVolumeProfileConfig(false, 28);
        if (typeof state.drawingManager.setStrategyOverlay === "function") state.drawingManager.setStrategyOverlay(null);
      }
      els.chartIndLegend.textContent = "";
      return;
    }

    const legendParts = [];
    if (ind.volume) {
      const cs = state.chartSettings;
      const customVol = cs.useCustomVolColors ? { upColor: cs.volUpColor, downColor: cs.volDownColor } : null;
      const volData = TI.calcVolumeHistogram(candles, state.theme === "dark", customVol);
      if (volData.length) {
        state.volumeSeries = window.ZGChart.addSeries(state.chart, "histogram", {
          priceFormat: { type: "volume" },
          priceScaleId: "vol",
          priceLineVisible: false,
          lastValueVisible: false,
        });
        const vh = clampInt(cs.volHeight, 8, 35, 18);
        state.chart.priceScale("vol").applyOptions({ scaleMargins: { top: (100 - vh) / 100, bottom: 0 }, visible: false });
        state.volumeSeries.setData(volData);
      }
    }

    refreshMcPaneIndicators();

    const addOverlayLine = function (data, color, lineWidth, lineStyle, extraOpts) {
      if (!data.length) return;
      const opts = Object.assign({
        color: color,
        lineWidth: lineWidth || 1,
        lineStyle: lineStyle || 0,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      }, extraOpts || {});
      const s = window.ZGChart.addSeries(state.chart, "line", opts);
      s.setData(data);
      state.indicatorSeries.push(s);
    };

    const addMovingAverage = function (maCfg, fallbackColor, fallbackType) {
      const mc = maCfg || {};
      const mType = mc.maType || fallbackType || "EMA";
      const d = typeof TI.calcMA === "function"
        ? TI.calcMA(candles, Object.assign({}, mc, { maType: mType }))
        : (mType === "SMA" ? TI.calcSMA(candles, mc.period) : TI.calcEMA(candles, mc.period));
      const lw = Math.max(1, Math.min(5, Number(mc.lineWidth) || 1));
      const isCircles = mc.lineStyle === "circles";
      addOverlayLine(d, mc.color || fallbackColor, lw, maLineStyleToNum(mc.lineStyle), {
        priceLineVisible: Boolean(mc.priceLine),
        lastValueVisible: Boolean(mc.lastValue),
        lineVisible: !isCircles,
        pointMarkersVisible: isCircles,
        pointMarkersRadius: isCircles ? Math.max(2, Math.round(lw * 1.6)) : undefined,
      });
      if (d.length) legendParts.push(mType + (mc.period || 20) + " " + fmtNum(d[d.length - 1].value));
    };

    if (ind.ema20) addMovingAverage(cfg.ema20, "#f59e0b", "EMA");
    if (ind.ema50) addMovingAverage(cfg.ema50, "#2962ff", "EMA");
    if (ind.ema200) addMovingAverage(cfg.ema200, "#ab47bc", "EMA");
    if (ind.sma20) addMovingAverage(cfg.sma20, "#06b6d4", "SMA");
    if (ind.bb) {
      const bb = TI.calcBollinger(candles, cfg.bb.period, cfg.bb.mult);
      const bbCol = cfg.bb.color || "#64748b";
      addOverlayLine(bb.upper, bbCol, 1.1, 2);
      addOverlayLine(bb.middle, "#94a3b8", 1.1, 0);
      addOverlayLine(bb.lower, bbCol, 1.1, 2);
      if (bb.upper.length) legendParts.push("BB(" + cfg.bb.period + "," + cfg.bb.mult + ")");
    }
    if (ind.vwap) {
      const d = TI.calcRollingVWAP(candles, cfg.vwap.period);
      addOverlayLine(d, cfg.vwap.color || "#ec4899", 1.4);
      if (d.length) legendParts.push("VWAP(" + cfg.vwap.period + ") " + fmtNum(d[d.length - 1].value));
    }
    if (ind.ichimoku && typeof TI.calcIchimoku === "function") {
      const ichi = TI.calcIchimoku(candles, cfg.ichimoku.conv, cfg.ichimoku.base, cfg.ichimoku.spanB);
      addOverlayLine(ichi.tenkan, "#2962ff", 1.25);
      addOverlayLine(ichi.kijun, "#ef5350", 1.25);
      addOverlayLine(ichi.spanA, "rgba(38, 166, 154, 0.72)", 1.0);
      addOverlayLine(ichi.spanB, "rgba(239, 83, 80, 0.72)", 1.0);
      if (state.drawingManager) state.drawingManager.setIchimokuCloud(ichi.cloud);
      if (ichi.tenkan.length) legendParts.push("Ichimoku(" + cfg.ichimoku.conv + "," + cfg.ichimoku.base + "," + cfg.ichimoku.spanB + ")");
    } else if (state.drawingManager) {
      state.drawingManager.setIchimokuCloud([]);
    }
    if (ind.supertrend && typeof TI.calcSuperTrend === "function") {
      const st = TI.calcSuperTrend(candles, cfg.supertrend.period, cfg.supertrend.mult);
      addOverlayLine(st.up, "#26a69a", 1.9);
      addOverlayLine(st.down, "#ef5350", 1.9);
      if (st.all.length) {
        const lastSt = st.all[st.all.length - 1];
        legendParts.push("ST(" + cfg.supertrend.period + "," + cfg.supertrend.mult + ") " + fmtNum(lastSt.value));
      }
    }
    if (state.drawingManager) {
      state.drawingManager.setVolumeProfileConfig(Boolean(ind.vpvr), cfg.vpvr.rows);
      if (ind.vpvr) legendParts.push("VPVR(" + cfg.vpvr.rows + ")");
      if (typeof state.drawingManager.setStrategyOverlay === "function") {
        if (ind.sd_nawaf && typeof TI.calcSupplyDemandNawaf === "function") {
          const sc = cfg.sd_nawaf || {};
          const sd = TI.calcSupplyDemandNawaf(candles, sc);
          state.drawingManager.setStrategyOverlay({
            showMa: sc.showMa !== false,
            ema: sd.ema,
            maStyle: sc.maStyle || "line",
            maWidth: sc.maWidth || 1,
            maColor: sc.maColor || "#089981",
            showBase: sc.showBase !== false,
            basePoints: sd.basePoints,
            baseStyle: sc.baseStyle || "circles",
            baseSize: sc.baseSize || 2.5,
            baseColor: sc.baseColor || "#ff0000",
          });
          legendParts.push((state.lang !== "en" ? "العرض والطلب | Nawaf" : "S&D | Nawaf") + (sc.showMa !== false ? " (EMA" + (sc.maPeriod || 20) + ")" : ""));
        } else {
          state.drawingManager.setStrategyOverlay(null);
        }
      }
    }

    renderSubChartsForActiveSource();
    updateIndicatorLabels();
    renderMainLegendPills(candles);

    window.requestAnimationFrame(function () {
      const src = getSubChartSource();
      if (state.chart) {
        const cw = els.chartBox.clientWidth;
        const ch = els.chartBox.clientHeight;
        if (cw > 100 && ch > 100) state.chart.resize(cw, ch);
      }
      if (src.chart) {
        const range = src.chart.timeScale().getVisibleLogicalRange();
        syncSubChartsRange(src.chart, range);
      }
      if (state.drawingManager) state.drawingManager.resize();
    });
  }

  function closeIndicatorPopover() {
    const pop = document.getElementById("ind-quick-popover");
    if (pop) pop.classList.add("hidden");
    state.indPopoverKey = "";
    const openPills = document.querySelectorAll(".ind-legend-pill.is-open");
    for (let i = 0; i < openPills.length; i += 1) openPills[i].classList.remove("is-open");
    syncMobileSheetBackdrop();
  }

  function openIndicatorPopover(indKey, anchorEl, titleText) {
    const pop = document.getElementById("ind-quick-popover");
    const ttl = document.getElementById("ind-qp-title");
    const body = document.getElementById("ind-qp-body");
    if (!pop || !body || !state.indCfg[indKey]) return;
    if (state.indPopoverKey === indKey && !pop.classList.contains("hidden")) {
      closeIndicatorPopover();
      return;
    }
    closeIndicatorPopover();
    state.indPopoverKey = indKey;
    if (ttl) ttl.textContent = titleText || indKey.toUpperCase();
    renderIndCfgPanel(indKey, body);
    pop.classList.remove("hidden");
    const pill = anchorEl && anchorEl.closest ? anchorEl.closest(".ind-legend-pill") : null;
    if (pill) pill.classList.add("is-open");
    if (isMobileSheetViewport()) {
      pop.style.left = "";
      pop.style.top = "";
    } else if (anchorEl && anchorEl.getBoundingClientRect) {
      const rect = anchorEl.getBoundingClientRect();
      const pw = pop.offsetWidth || 315;
      const ph = pop.offsetHeight || 280;
      let left = Math.min(window.innerWidth - pw - 10, Math.max(10, rect.left));
      let top = rect.bottom + 6;
      if (top + ph > window.innerHeight - 10) {
        top = Math.max(10, rect.top - ph - 6);
      }
      pop.style.left = Math.round(left) + "px";
      pop.style.top = Math.round(top) + "px";
    }
    syncMobileSheetBackdrop();
  }

  function buildIndLegendPill(indKey, labelText, valText, dotColor, allowHide) {
    const isAr = state.lang !== "en";
    const isHidden = Boolean(state.hiddenIndicators[indKey]);
    const pill = document.createElement("span");
    pill.className = "ind-legend-pill" + (isHidden ? " is-hidden-ind" : "") + (state.indPopoverKey === indKey ? " is-open" : "");
    pill.dataset.indPill = indKey;

    if (dotColor) {
      const dot = document.createElement("span");
      dot.className = "ind-pill-dot";
      dot.style.background = dotColor;
      pill.appendChild(dot);
    }
    const txt = document.createElement("span");
    txt.className = "ind-pill-text";
    txt.textContent = labelText;
    pill.appendChild(txt);

    if (valText) {
      const vEl = document.createElement("span");
      vEl.className = "ind-pill-val";
      vEl.textContent = valText;
      pill.appendChild(vEl);
    }

    const acts = document.createElement("span");
    acts.className = "ind-pill-actions";

    const mkBtn = function (title, cls, svgSpecs, onClick) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ind-pill-act" + (cls ? " " + cls : "");
      b.title = title;
      b.setAttribute("aria-label", title);
      const svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      for (let i = 0; i < svgSpecs.length; i += 1) {
        const spec = svgSpecs[i];
        const node = document.createElementNS(SVG_NS, spec[0]);
        const attrs = spec[1];
        const ks = Object.keys(attrs);
        for (let j = 0; j < ks.length; j += 1) node.setAttribute(ks[j], attrs[ks[j]]);
        svg.appendChild(node);
      }
      b.appendChild(svg);
      b.addEventListener("click", function (ev) {
        ev.stopPropagation();
        onClick(b);
      });
      return b;
    };

    if (allowHide) {
      const eyeSvg = isHidden
        ? [
            ["path", { d: "M17.94 17.94A10.94 10.94 0 0 1 12 20C7 20 2.73 16.89 1 12c.73-2.06 1.98-3.88 3.6-5.28M9.9 4.24A10.94 10.94 0 0 1 12 4c5 0 9.27 3.11 11 8a11.8 11.8 0 0 1-2.16 3.19" }],
            ["path", { d: "M1 1l22 22" }],
          ]
        : [
            ["path", { d: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" }],
            ["circle", { cx: "12", cy: "12", r: "3" }],
          ];
      acts.appendChild(mkBtn(isHidden ? (isAr ? "إظهار" : "Show") : (isAr ? "إخفاء" : "Hide"), "", eyeSvg, function () {
        state.hiddenIndicators[indKey] = !state.hiddenIndicators[indKey];
        renderSubChartsForActiveSource();
      }));
    }

    if (state.indCfg[indKey]) {
      const gearSvg = [
        ["circle", { cx: "12", cy: "12", r: "3" }],
        ["path", { d: "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1z" }],
      ];
      acts.appendChild(mkBtn(isAr ? "الإعدادات وتغيير الشكل" : "Settings & Style", "", gearSvg, function (btn) {
        openIndicatorPopover(indKey, btn, labelText);
      }));
    }

    const closeSvg = [["path", { d: "M18 6L6 18M6 6l12 12" }]];
    acts.appendChild(mkBtn(isAr ? "إزالة المؤشر" : "Remove", "danger", closeSvg, function () {
      state.indicators[indKey] = false;
      delete state.hiddenIndicators[indKey];
      if (state.indPopoverKey === indKey) closeIndicatorPopover();
      saveIndicators();
      syncIndicatorCheckboxes();
      if (indKey === "sd_nawaf") {
        applyMainSeriesOptions();
        refreshMultiCharts(false);
      }
      renderIndicators(state.currentCandles);
    }));

    pill.appendChild(acts);
    return pill;
  }

  function renderMainLegendPills(candles) {
    if (!els.chartIndLegend) return;
    clearNode(els.chartIndLegend);
    const ind = state.indicators;
    const cfg = state.indCfg;
    const TI = window.TechnicalIndicators;
    if (!TI || !Array.isArray(candles) || !candles.length) return;

    const addPill = function (key, label, val, col) {
      els.chartIndLegend.appendChild(buildIndLegendPill(key, label, val, col, false));
    };

    if (ind.sd_nawaf) {
      const sc = cfg.sd_nawaf || {};
      const lbl = (state.lang !== "en" ? "العرض والطلب | Nawaf" : "S&D | Nawaf") + (sc.showMa !== false ? " (" + (sc.maType || "EMA") + " " + (sc.maPeriod || 20) + ")" : "");
      addPill("sd_nawaf", lbl, "", sc.maColor || "#089981");
    }
    ["ema20", "ema50", "ema200", "sma20"].forEach(function (k) {
      if (!ind[k]) return;
      const c = cfg[k] || {};
      const mType = c.maType || (k === "sma20" ? "SMA" : "EMA");
      const d = typeof TI.calcMA === "function" ? TI.calcMA(candles, Object.assign({}, c, { maType: mType })) : [];
      addPill(k, mType + " " + (c.period || 20), d.length ? fmtNum(d[d.length - 1].value) : "", c.color);
    });
    if (ind.bb) addPill("bb", "BB(" + cfg.bb.period + "," + cfg.bb.mult + ")", "", cfg.bb.color || "#64748b");
    if (ind.vwap) addPill("vwap", "VWAP(" + cfg.vwap.period + ")", "", cfg.vwap.color || "#ec4899");
    if (ind.ichimoku) addPill("ichimoku", "Ichimoku(" + cfg.ichimoku.conv + "," + cfg.ichimoku.base + "," + cfg.ichimoku.spanB + ")", "", "#2962ff");
    if (ind.supertrend) addPill("supertrend", "SuperTrend(" + cfg.supertrend.period + "," + cfg.supertrend.mult + ")", "", "#26a69a");
    if (ind.vpvr) addPill("vpvr", "VPVR(" + cfg.vpvr.rows + ")", "", "#3b82f6");
  }

  function renderSubChartsForActiveSource() {
    const ind = state.indicators;
    const cfg = state.indCfg;
    const TI = window.TechnicalIndicators;
    const src = getSubChartSource();
    const candles = src.candles;

    const setTagPill = function (tagEl, key, label, val, col) {
      if (!tagEl) return;
      clearNode(tagEl);
      tagEl.appendChild(buildIndLegendPill(key, label, val, col, true));
    };

    els.rsiPane.classList.toggle("hidden", !ind.rsi);
    if (ind.rsi && TI && candles.length) {
      els.rsiPane.style.height = getEffectiveSubPaneHeight("rsi") + "px";
      ensureRsiChart();
      const rc = cfg.rsi || {};
      const hidden = Boolean(state.hiddenIndicators.rsi);
      state.rsiSeries.applyOptions({
        color: rc.color || "#ab47bc",
        lineWidth: Math.max(1, Math.min(5, Number(rc.lineWidth) || 1.5)),
        lineStyle: maLineStyleToNum(rc.lineStyle),
        visible: !hidden,
      });
      if (Array.isArray(state.rsiPriceLines)) {
        for (let i = 0; i < state.rsiPriceLines.length; i += 1) {
          try { state.rsiSeries.removePriceLine(state.rsiPriceLines[i]); } catch (_) {}
        }
      }
      state.rsiPriceLines = hidden ? [] : [
        state.rsiSeries.createPriceLine({ price: Number(rc.ob) || 70, color: rc.obColor || "#ef5350", lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: "" }),
        state.rsiSeries.createPriceLine({ price: Number(rc.os) || 30, color: rc.osColor || "#26a69a", lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: "" }),
      ];
      const rsiRaw = TI.calcRSI(candles, rc.period);
      state.rsiSeries.setData(padSubSeriesToCandles(candles, rsiRaw));
      const lastRsi = rsiRaw.length ? rsiRaw[rsiRaw.length - 1].value.toFixed(1) : "";
      setTagPill(els.rsiPaneTag, "rsi", "RSI (" + (rc.period || 14) + ")", lastRsi, rc.color || "#ab47bc");
      const rw = els.rsiBox.clientWidth;
      const rh = els.rsiBox.clientHeight;
      if (rw > 60 && rh > 34) state.rsiChart.resize(rw, rh);
    }

    els.macdPane.classList.toggle("hidden", !ind.macd);
    if (ind.macd && TI && candles.length) {
      els.macdPane.style.height = getEffectiveSubPaneHeight("macd") + "px";
      ensureMacdChart();
      const mc = cfg.macd || {};
      const hidden = Boolean(state.hiddenIndicators.macd);
      const upCol = mc.histUpColor || "rgba(38, 166, 154, 0.72)";
      const dnCol = mc.histDownColor || "rgba(239, 83, 80, 0.72)";
      const m = TI.calcMACD(candles, mc.fast, mc.slow, mc.signal);
      const coloredHist = m.hist.map(function (pt) {
        return { time: pt.time, value: pt.value, color: pt.value >= 0 ? upCol : dnCol };
      });
      state.macdSeries[0].applyOptions({ visible: !hidden });
      state.macdSeries[1].applyOptions({
        color: mc.macdColor || "#2962ff",
        lineWidth: Math.max(1, Math.min(5, Number(mc.macdWidth) || 1.5)),
        lineStyle: maLineStyleToNum(mc.macdStyle),
        visible: !hidden,
      });
      state.macdSeries[2].applyOptions({
        color: mc.signalColor || "#f59e0b",
        lineWidth: Math.max(1, Math.min(5, Number(mc.signalWidth) || 1.5)),
        lineStyle: maLineStyleToNum(mc.signalStyle),
        visible: !hidden,
      });
      state.macdSeries[0].setData(padSubSeriesToCandles(candles, coloredHist));
      state.macdSeries[1].setData(padSubSeriesToCandles(candles, m.macd));
      state.macdSeries[2].setData(padSubSeriesToCandles(candles, m.signal));
      const lastM = m.macd.length ? fmtNum(m.macd[m.macd.length - 1].value) : "";
      setTagPill(els.macdPaneTag, "macd", "MACD (" + mc.fast + ", " + mc.slow + ", " + mc.signal + ")", lastM, mc.macdColor || "#2962ff");
      const mw = els.macdBox.clientWidth;
      const mh = els.macdBox.clientHeight;
      if (mw > 60 && mh > 34) state.macdChart.resize(mw, mh);
    }

    if (els.stochPane) {
      els.stochPane.classList.toggle("hidden", !ind.stoch);
      if (ind.stoch && TI && typeof TI.calcStochastic === "function" && candles.length) {
        els.stochPane.style.height = getEffectiveSubPaneHeight("stoch") + "px";
        ensureStochChart();
        const sc = cfg.stoch || {};
        const hidden = Boolean(state.hiddenIndicators.stoch);
        const lw = Math.max(1, Math.min(5, Number(sc.lineWidth) || 1.5));
        const ls = maLineStyleToNum(sc.lineStyle);
        state.stochSeries[0].applyOptions({ color: sc.kColor || "#2962ff", lineWidth: lw, lineStyle: ls, visible: !hidden });
        state.stochSeries[1].applyOptions({ color: sc.dColor || "#f59e0b", lineWidth: lw, lineStyle: ls, visible: !hidden });
        if (Array.isArray(state.stochPriceLines)) {
          for (let i = 0; i < state.stochPriceLines.length; i += 1) {
            try { state.stochSeries[0].removePriceLine(state.stochPriceLines[i]); } catch (_) {}
          }
        }
        state.stochPriceLines = hidden ? [] : [
          state.stochSeries[0].createPriceLine({ price: Number(sc.ob) || 80, color: "#ef5350", lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: "" }),
          state.stochSeries[0].createPriceLine({ price: Number(sc.os) || 20, color: "#26a69a", lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: "" }),
        ];
        const stc = TI.calcStochastic(candles, sc.k, sc.smoothK, sc.d);
        state.stochSeries[0].setData(padSubSeriesToCandles(candles, stc.k));
        state.stochSeries[1].setData(padSubSeriesToCandles(candles, stc.d));
        const lastK = stc.k.length ? stc.k[stc.k.length - 1].value.toFixed(1) : "";
        setTagPill(els.stochPaneTag, "stoch", "Stoch (" + sc.k + ", " + sc.smoothK + ", " + sc.d + ")", lastK, sc.kColor || "#2962ff");
        const sw = els.stochBox.clientWidth;
        const sh = els.stochBox.clientHeight;
        if (sw > 60 && sh > 34) state.stochChart.resize(sw, sh);
      }
    }

    if (els.atrPane) {
      els.atrPane.classList.toggle("hidden", !ind.atr);
      if (ind.atr && TI && typeof TI.calcATR === "function" && candles.length) {
        els.atrPane.style.height = getEffectiveSubPaneHeight("atr") + "px";
        ensureAtrChart();
        const ac = cfg.atr || {};
        const hidden = Boolean(state.hiddenIndicators.atr);
        state.atrSeries.applyOptions({
          color: ac.color || "#f59e0b",
          lineWidth: Math.max(1, Math.min(5, Number(ac.lineWidth) || 1.5)),
          lineStyle: maLineStyleToNum(ac.lineStyle),
          visible: !hidden,
        });
        const atrRaw = TI.calcATR(candles, ac.period);
        state.atrSeries.setData(padSubSeriesToCandles(candles, atrRaw));
        const lastAtr = atrRaw.length ? fmtNum(atrRaw[atrRaw.length - 1].value) : "";
        setTagPill(els.atrPaneTag, "atr", "ATR (" + (ac.period || 14) + ")", lastAtr, ac.color || "#f59e0b");
        const aw = els.atrBox.clientWidth;
        const ah = els.atrBox.clientHeight;
        if (aw > 60 && ah > 34) state.atrChart.resize(aw, ah);
      }
    }

    if (src.chart) {
      const range = src.chart.timeScale().getVisibleLogicalRange();
      syncSubChartsRange(src.chart, range);
    }

    // Mirror indicator toggles, styles, and visibility onto every visible split pane's own sub-charts
    if (state.layoutCount > 1) {
      for (let i = 1; i < state.layoutCount; i += 1) {
        renderMcPaneSubCharts(state.mcPanes[i]);
      }
    }
  }

  function lineStyle(kind) {
    const dark = state.theme === "dark";
    if (kind === "resistance") return { color: dark ? "#ef5350" : "#c92a2a", lineWidth: 2, lineStyle: 0 };
    if (kind === "support") return { color: dark ? "#26a69a" : "#0f7b55", lineWidth: 2, lineStyle: 0 };
    if (kind === "neckline") return { color: dark ? "#f59e0b" : "#b45309", lineWidth: 2, lineStyle: 2 };
    if (kind === "pole") return { color: dark ? "#4c8bf5" : "#1d4ed8", lineWidth: 2, lineStyle: 0 };
    return { color: dark ? "#60a5fa" : "#2563eb", lineWidth: 2, lineStyle: 0 };
  }

  function resolvePatternDate(dtStr, candles, validDates, tf) {
    const s = String(dtStr || "").slice(0, 10);
    if (!s || !Array.isArray(candles) || !candles.length) return null;
    if (validDates && validDates.has(s)) return s;
    const isMonthly = tf === "1mo" || tf === "1M";
    if (isMonthly) {
      const ym = s.slice(0, 7);
      for (let i = 0; i < candles.length; i += 1) {
        const ct = String(candles[i].time || "");
        if (ct.slice(0, 7) === ym) return ct;
      }
    }
    const targetMs = Date.parse(s + "T00:00:00Z");
    if (!Number.isFinite(targetMs)) return null;
    const maxDiffDays = (tf === "1wk" || tf === "1w") ? 6 : (isMonthly ? 20 : 4);
    const maxDiffMs = maxDiffDays * 86400000;
    let bestTime = null;
    let bestDiff = Infinity;
    for (let i = 0; i < candles.length; i += 1) {
      const ct = String(candles[i].time || "");
      const cm = Date.parse(ct.slice(0, 10) + "T00:00:00Z");
      if (!Number.isFinite(cm)) continue;
      const diff = Math.abs(cm - targetMs);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestTime = ct;
      }
      if (cm > targetMs + maxDiffMs) break;
    }
    return bestDiff <= maxDiffMs ? bestTime : null;
  }

  function aggregateMonthlyCandles(monthly, monthsPerBar) {
    if (!Array.isArray(monthly) || !monthly.length || monthsPerBar <= 1) return monthly || [];
    const out = [];
    let curKey = "";
    let curBar = null;
    for (let i = 0; i < monthly.length; i += 1) {
      const c = monthly[i];
      const dt = String(c.time || "");
      const m = /^(\d{4})-(\d{2})/.exec(dt);
      if (!m) continue;
      const yr = Number(m[1]);
      const mo = Number(m[2]);
      const bucket = Math.floor((mo - 1) / monthsPerBar);
      const bKey = yr + "_" + bucket;
      if (bKey !== curKey) {
        if (curBar) out.push(curBar);
        curKey = bKey;
        curBar = { time: dt, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume || 0 };
      } else if (curBar) {
        curBar.time = dt;
        if (c.high > curBar.high) curBar.high = c.high;
        if (c.low < curBar.low) curBar.low = c.low;
        curBar.close = c.close;
        curBar.volume += c.volume || 0;
      }
    }
    if (curBar) out.push(curBar);
    return out;
  }

  function fetchCandles(chartKey) {
    if (typeof chartKey !== "string" || !SAFE_CHART_KEY.test(chartKey)) {
      return Promise.reject(new Error("Invalid chart key"));
    }
    if (state.chartCache.has(chartKey)) return Promise.resolve(state.chartCache.get(chartKey));

    // Transparently aggregate 3M / 6M / 12M macro timeframes from full 1mo history
    const macroMatch = /^(.+)_(3M|6M|12M)$/.exec(chartKey);
    if (macroMatch) {
      const baseKey = macroMatch[1] + "_1mo";
      const monthsPerBar = MACRO_TF_MONTHS[macroMatch[2]] || 3;
      return fetchCandles(baseKey).then(function (monthly) {
        const agg = window.ZGFormat
          ? window.ZGFormat.aggregateMonthlyCandles(monthly, monthsPerBar)
          : aggregateMonthlyCandles(monthly, monthsPerBar);
        state.chartCache.set(chartKey, agg);
        return agg;
      });
    }

    const isSaudiChartKey = /^\d{4,6}_/.test(chartKey);
    const isMonthlyChartKey = /_1mo$/.test(chartKey);
    const parseRaw = function (raw) {
      let parsed = window.ZGFormat ? window.ZGFormat.parseCompactCandles(raw) : null;
      if (parsed) {
        return (isSaudiChartKey && typeof window.ZGFormat.repairSaudiCorporateActionJumps === "function")
          ? window.ZGFormat.repairSaudiCorporateActionJumps(parsed, isMonthlyChartKey)
          : parsed;
      }
      const arr = Array.isArray(raw) ? raw : [];
      const out = new Array(arr.length);
      let len = 0;
      for (let i = 0; i < arr.length; i += 1) {
        const r = arr[i];
        if (!Array.isArray(r) || r.length < 5) continue;
        const o = Number(r[1]), h = Number(r[2]), l = Number(r[3]), c = Number(r[4]);
        const v = r.length >= 6 ? Number(r[5]) : 0;
        const vol = Number.isFinite(v) ? v : 0;
        if (!(o > 0) || !(h > 0) || !(l > 0) || !(c > 0) || h < l) continue;
        if (Math.abs(h - l) <= 1e-6 && !(vol > 0)) continue;
        out[len] = { time: String(r[0]), open: o, high: h, low: l, close: c, volume: vol };
        len += 1;
      }
      out.length = len;
      return out;
    };

    if (window.ZGCache) {
      const url = getDataUrl("charts/" + encodeURIComponent(chartKey) + ".json");
      return window.ZGCache.fetchJsonSWR(url, "chart2:" + chartKey, {
        ttlMs: window.ZGCache.DEFAULT_CHART_TTL_MS,
        transform: parseRaw,
        onUpdate: function (fresh) {
          state.chartCache.set(chartKey, fresh);
        },
      }).then(function (out) {
        state.chartCache.set(chartKey, out);
        return out;
      });
    }

    if (state.inflight.has(chartKey)) return state.inflight.get(chartKey);

    const req = fetch(getDataUrl("charts/" + encodeURIComponent(chartKey) + ".json"))
      .then(function (resp) {
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        return resp.json();
      })
      .then(function (raw) {
        const out = parseRaw(raw);
        state.chartCache.set(chartKey, out);
        state.inflight.delete(chartKey);
        return out;
      })
      .catch(function (err) {
        state.inflight.delete(chartKey);
        throw err;
      });
    state.inflight.set(chartKey, req);
    return req;
  }

  function prefetchSymbolTimeframes(symbol, activeTf) {
    if (!symbol) return;
    const targets = ["1d", "1wk", "1mo"];
    const run = function () {
      for (let i = 0; i < targets.length; i += 1) {
        const tf = targets[i];
        if (tf === activeTf) continue;
        const key = symbol + "_" + tf;
        if (!state.chartCache.has(key) && (!window.ZGCache || !window.ZGCache.isInflight("chart:" + key))) {
          fetchCandles(key).catch(function () {});
        }
      }
    };
    if (window.ZGCache) window.ZGCache.scheduleIdle(run);
    else setTimeout(run, 250);
  }

  function prefetchNeighbors(index) {
    const run = function () {
      for (let offset = 1; offset <= 2; offset += 1) {
        const next = state.filtered[index + offset];
        if (next && !state.chartCache.has(next.ck) && !state.inflight.has(next.ck)) {
          fetchCandles(next.ck).catch(function () {});
        }
      }
    };
    if (window.ZGCache) window.ZGCache.scheduleIdle(run);
    else run();
  }

  function updateShareUrl(item) {
    if (!item || !window.history || typeof window.history.replaceState !== "function") return;
    const params = new URLSearchParams();
    params.set("s", item.s);
    params.set("tf", item.tf);
    if (item.p && !item.isFreeAsset) params.set("p", item.p);
    if (state.workspaceMode === "financials") params.set("view", "financials");
    params.set("lang", state.lang);
    try {
      window.history.replaceState(null, "", "?" + params.toString());
    } catch (_) {}
  }

  function syncTopTfButtons(tf, isCrypto) {
    document.body.classList.toggle("crypto-mode", Boolean(isCrypto));
    const primaryTfs = isCrypto
      ? new Set(["5m", "15m", "1h", "4h", "1d", "1wk", "1mo"])
      : new Set(["1d", "1wk", "1mo"]);
    const tfBtns = document.querySelectorAll("button[data-tf]");
    for (let i = 0; i < tfBtns.length; i += 1) {
      const btn = tfBtns[i];
      btn.classList.toggle("active", btn.dataset.tf === tf);
    }
    const cryptoEls = document.querySelectorAll(".crypto-only");
    for (let i = 0; i < cryptoEls.length; i += 1) {
      cryptoEls[i].classList.toggle("hidden", !isCrypto);
    }
    const checks = document.querySelectorAll("[data-tf-check]");
    for (let i = 0; i < checks.length; i += 1) {
      checks[i].textContent = checks[i].dataset.tfCheck === tf ? "✓" : "";
    }
    if (els.tfActiveExtra) {
      const isExtra = !primaryTfs.has(tf);
      els.tfActiveExtra.textContent = isExtra ? tfLabel(tf) : "";
      els.tfActiveExtra.classList.toggle("hidden", !isExtra);
    }
    if (els.tfDdBtn) {
      els.tfDdBtn.classList.toggle("active", !primaryTfs.has(tf));
    }
  }

  function fmtCompactMetric(val, t) {
    if (val === null || val === undefined || !Number.isFinite(Number(val))) return "—";
    const n = Number(val);
    const abs = Math.abs(n);
    const sign = n < 0 ? "-" : "";
    if (abs >= 1e12) return sign + (abs / 1e12).toFixed(2) + " " + (t.finUnitT || "T");
    if (abs >= 1e9) return sign + (abs / 1e9).toFixed(2) + " " + (t.finUnitB || "B");
    if (abs >= 1e6) return sign + (abs / 1e6).toFixed(2) + " " + (t.finUnitM || "M");
    if (abs >= 1e3) return sign + (abs / 1e3).toFixed(1) + " " + (t.finUnitK || "K");
    return sign + abs.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }

  function fmtFinMoney(val, cur, t, isCompact) {
    if (val === null || val === undefined || !Number.isFinite(Number(val))) return "—";
    const n = Number(val);
    const numStr = isCompact ? fmtCompactMetric(n, t) : n.toFixed(2);
    const c = String(cur || "").toUpperCase();
    if (c === "SAR") return numStr + " " + (t.finCurSar || "SAR");
    if (c === "USD") return (n < 0 ? "-$" : "$") + (isCompact ? fmtCompactMetric(Math.abs(n), t) : Math.abs(n).toFixed(2));
    return c ? (numStr + " " + c) : numStr;
  }

  function renderDetailFinancials(item) {
    if (!els.dtFinBox) return;
    const t = tr();
    const symRec = state.symbolByCode.get(item.s);
    const fin = item.f || (symRec && symRec.f) || null;
    const hasCore = fin && (
      fin.eps !== undefined || fin.fs !== undefined || fin.rev !== undefined || fin.mc !== undefined
    );
    if (!hasCore) {
      els.dtFinBox.classList.add("hidden");
      return;
    }

    const cur = fin.cur || (item.m === "saudi" ? "SAR" : (item.m === "us" ? "USD" : ""));
    els.dtFinBox.classList.remove("hidden");

    // 1. EPS (TTM)
    if (els.dtFinEps) {
      if (fin.eps !== undefined && Number.isFinite(Number(fin.eps))) {
        const epsVal = Number(fin.eps);
        els.dtFinEps.textContent = fmtFinMoney(epsVal, cur, t, false);
        els.dtFinEps.className = "fin-val " + (epsVal > 0 ? "c-up" : epsVal < 0 ? "c-down" : "");
        els.dtFinEps.title = String(epsVal);
      } else {
        els.dtFinEps.textContent = "—";
        els.dtFinEps.className = "fin-val";
        els.dtFinEps.title = "";
      }
    }

    // 2. Float Shares (الأسهم المعوّمة)
    if (els.dtFinFloat) {
      if (fin.fs !== undefined && Number(fin.fs) > 0) {
        const fsVal = Number(fin.fs);
        els.dtFinFloat.textContent = fmtCompactMetric(fsVal, t);
        let tip = fsVal.toLocaleString("en-US");
        if (fin.ts && Number(fin.ts) > 0) {
          tip += " (" + ((fsVal / Number(fin.ts)) * 100).toFixed(1) + "%)";
        }
        els.dtFinFloat.title = tip;
      } else {
        els.dtFinFloat.textContent = "—";
        els.dtFinFloat.title = "";
      }
    }

    // 3. Revenue (TTM)
    if (els.dtFinRev) {
      if (fin.rev !== undefined && Number.isFinite(Number(fin.rev))) {
        const revVal = Number(fin.rev);
        els.dtFinRev.textContent = fmtFinMoney(revVal, cur, t, true);
        els.dtFinRev.title = revVal.toLocaleString("en-US") + (cur ? " " + cur : "");
      } else {
        els.dtFinRev.textContent = "—";
        els.dtFinRev.title = "";
      }
    }

    // 4. Market Cap (رأس مال الشركة)
    if (els.dtFinMcap) {
      if (fin.mc !== undefined && Number(fin.mc) > 0) {
        const mcVal = Number(fin.mc);
        els.dtFinMcap.textContent = fmtFinMoney(mcVal, cur, t, true);
        els.dtFinMcap.title = mcVal.toLocaleString("en-US") + (cur ? " " + cur : "");
      } else {
        els.dtFinMcap.textContent = "—";
        els.dtFinMcap.title = "";
      }
    }

    // Compact extra stats strip (P/E, Dividend Yield, Total Shares)
    if (els.dtFinExtra) {
      clearNode(els.dtFinExtra);
      const extras = [];
      if (fin.pe !== undefined && Number(fin.pe) > 0) {
        extras.push([t.finPe || "P/E", Number(fin.pe).toFixed(2)]);
      }
      if (fin.dy !== undefined && Number(fin.dy) > 0) {
        extras.push([t.finDiv || "Div", Number(fin.dy).toFixed(2) + "%"]);
      }
      if (fin.ts !== undefined && Number(fin.ts) > 0) {
        extras.push([t.finTotalShares || "Shares", fmtCompactMetric(Number(fin.ts), t)]);
      }
      if (extras.length) {
        for (let i = 0; i < extras.length; i += 1) {
          const sp = document.createElement("span");
          sp.appendChild(document.createTextNode(extras[i][0] + ": "));
          const st = document.createElement("strong");
          st.textContent = extras[i][1];
          sp.appendChild(st);
          els.dtFinExtra.appendChild(sp);
        }
        els.dtFinExtra.classList.remove("hidden");
      } else {
        els.dtFinExtra.classList.add("hidden");
      }
    }
  }

  function quoteLabel(q) {
    const en = state.lang === "en";
    const names = { tradingview: "TradingView", yahoo: "Yahoo Finance", binance: "Binance",
      consolidated: en ? "US chart" : "الشارت الأمريكي", history: en ? "Saved close" : "إغلاق محفوظ" };
    const source = names[q.source] || (en ? "Chart" : "الشارت");
    return (en ? "Daily change" : "التغيّر اليومي") + " · " + q.day + " · " + source;
  }

  function showDailyQuote(item) {
    const q = quoteBook.get(item.s);
    els.dtPrice.textContent = fmtNum(q ? q.lp : item.lp);
    const cp = q ? q.cp : item.cp;
    els.dtChange.textContent = fmtPct(cp);
    els.dtChange.className = "dt-change num " + (cp > 0 ? "c-up" : cp < 0 ? "c-down" : "c-neutral");
    els.quoteSession.hidden = false;
    els.quoteSession.textContent = q ? quoteLabel(q) :
      (state.lang === "en" ? "Saved price · session unverified" : "سعر محفوظ · تاريخ الجلسة غير مؤكد");
  }

  let quoteFrame = 0;
  function syncQuotes() {
    if (quoteFrame) return;
    quoteFrame = requestAnimationFrame(function () {
      quoteFrame = 0;
      const selected = state.selectedItem;
      const oldPrice = selected && selected.lp;
      state.allSymbolItems.forEach(quoteBook.apply);
      state.patternItems.forEach(quoteBook.apply);
      state.filtered.forEach(quoteBook.apply);
      if (selected) {
        quoteBook.apply(selected);
        showDailyQuote(selected);
        if (oldPrice !== selected.lp && state.finController) state.finController.onQuoteChanged();
      }
      updateMarketBreadth(state.filtered);
      // Keep the user's scroll position and focus when updating live prices.
      let group = null, sum = 0, count = 0;
      function finishGroup() {
        if (!group || !count) return;
        const avg = sum / count;
        group.textContent = fmtPct(avg);
        group.className = "wl-sector-chg num " + (avg > 0.005 ? "c-up" : avg < -0.005 ? "c-down" : "c-neutral");
      }
      for (const row of els.tbody.rows) {
        if (row.dataset.sectorKey) {
          finishGroup();
          group = row.querySelector(".wl-sector-chg");
          sum = count = 0;
          continue;
        }
        const item = state.filtered[Number(row.dataset.idx)];
        if (!item || row.cells.length !== 4) continue;
        if (Number.isFinite(item.cp)) { sum += item.cp; count++; }
        const q = quoteBook.get(item.s);
        if (!q) continue;
        row.cells[2].textContent = fmtNum(q.lp);
        row.cells[2].title = quoteLabel(q);
        row.cells[3].textContent = fmtPct(q.cp);
        row.cells[3].className = "num " + (q.cp > 0 ? "c-up" : q.cp < 0 ? "c-down" : "c-neutral");
      }
      finishGroup();
      if (els.quickSearchBackdrop && !els.quickSearchBackdrop.classList.contains("hidden")) renderQuickSearchResults();
      if (els.screenerBackdrop && !els.screenerBackdrop.classList.contains("hidden")) {
        if (state.screener.view === "fundamental") state.fundScreenerCtrl?.onQuotesChanged();
        else renderScreenerContent();
      }
    });
  }

  let fetchingQuotes = false;
  async function refreshQuotes() {
    if (document.hidden || fetchingQuotes) return;
    fetchingQuotes = true;
    const base = String(window.ZEROGREED_CONFIG?.liveUsApiUrl || "https://zerogreed-alerts.zerogreed.workers.dev").replace(/\/+$/, "");
    try {
      await Promise.all(["saudi", "us"].map(async function (market) {
        const ctrl = new AbortController();
        const timer = setTimeout(function () { ctrl.abort(); }, 15000);
        try {
          const response = await fetch(base + "/api/quotes?market=" + market, { signal: ctrl.signal });
          if (!response.ok) return;
          const data = await response.json();
          if (!data.ok || !Array.isArray(data.items) || data.market !== market) return;
          let changed = false;
          for (const q of data.items) {
            if (state.symbolByCode.get(q.s)?.m === market && quoteBook.accept(q, "batch")) changed = true;
          }
          if (changed) {
            syncQuotes();
            const item = state.selectedItem;
            const latest = state.currentCandles?.at(-1);
            if (item && item.m === market && getActiveMainTf() === "1d" && !state.replay.active &&
                state.workspaceMode === "chart" && latest && quoteBook.get(item.s)?.day > latest.time) {
              renderChart(item);
            }
          }
        } catch (_) {
          // Keep the last dated quote during a network outage.
        } finally { clearTimeout(timer); }
      }));
    } finally { fetchingQuotes = false; }
  }

  function updateDetails(item) {
    const t = tr();
    const isFree = Boolean(item.isFreeAsset);
    const symRec = state.symbolByCode.get(item.s);
    const arName = (symRec && symRec.n) || item.n;
    const enName = (symRec && symRec.ne) || item.ne || item.n;
    const displayName = state.lang === "en" && enName ? enName : arName;
    const tfName = tfLabel(item.tf);
    const mkt = mktLabel(item.m, item.ml);

    updateFavStar(els.dtFavBtn, item.s);
    els.dtSymbol.textContent = item.s;
    els.dtName.textContent = displayName;
    els.dtName.title = displayName;
    els.dtName.dir = "auto";

    showDailyQuote(item);
    renderDetailFinancials(item);

    if (isFree) {
      els.dtStatus.textContent = t.noPattern;
      els.dtStatus.className = "status-tag status-forming";
      els.dtMeta.textContent = mkt + " · " + tfName;
      els.dtLevelsGrid.classList.add("hidden");
      els.dtSummary.textContent = t.freeChartNote;
      els.chartHeadline.textContent = item.s + " · " + displayName + " · " + tfName;
    } else {
      const pName = patLabel(item.p);
      els.dtStatus.textContent = item.st === "breakout" ? t.breakout : t.forming;
      els.dtStatus.className = "status-tag " + (item.st === "breakout" ? "status-breakout" : "status-forming");
      els.dtMeta.textContent = mkt + " · " + tfName + " · " + pName;
      els.dtLevelsGrid.classList.remove("hidden");
      els.dtBreakout.textContent = fmtNum(item.bk);
      els.dtTarget.textContent = fmtNum(item.tg);
      els.dtStop.textContent = fmtNum(item.sl);
      els.dtDates.textContent = item.sd.slice(2) + " ← " + item.ed.slice(2);
      els.dtSummary.textContent = state.lang === "en"
        ? (pName + " (" + (item.st === "breakout" ? "Breakout" : "Forming") + ") · Level " + fmtNum(item.bk) + " · Target " + fmtNum(item.tg))
        : (item.sm || "");
      els.chartHeadline.textContent = item.s + " · " + displayName + " · " + tfName + " · " + pName;
    }
  }

  // =========================================================================
  // Bar Replay Engine (100% Client-Side, Free Market Replay)
  // =========================================================================
  function stopReplayTimer() {
    if (state.replay.timer) {
      clearInterval(state.replay.timer);
      state.replay.timer = null;
    }
    state.replay.playing = false;
    if (els.replayPlayBtn) {
      clearNode(els.replayPlayBtn);
      els.replayPlayBtn.appendChild(makeMiniSvg(["M6 4l14 8-14 8V4z"]));
    }
  }

  function updateReplayProgressUI() {
    const rp = state.replay;
    if (!els.replayProgress || !rp.fullCandles.length) return;
    const cur = rp.fullCandles[rp.idx];
    const dt = cur ? String(cur.time).slice(0, 10) : "";
    els.replayProgress.textContent = (rp.idx + 1) + " / " + rp.fullCandles.length + (dt ? (" · " + dt) : "");
  }

  function clearReplayPaperLine() {
    const pp = state.replay.paper;
    if (pp && pp.entryLine && state.candleSeries) {
      try { state.candleSeries.removePriceLine(pp.entryLine); } catch (_) {}
      pp.entryLine = null;
    }
  }

  function resetReplayPaper() {
    clearReplayPaperLine();
    const cap = state.chartSettings.riskCapital || 100000;
    state.replay.paper = {
      initialBalance: cap,
      balance: cap,
      pos: null,
      entryLine: null,
      trades: 0,
      wins: 0,
      lastClosed: null,
    };
    updateReplayPaperUI();
  }

  function updateReplayPaperUI() {
    const rp = state.replay;
    const pp = rp.paper;
    if (!pp || !els.rpStatus) return;
    const curBar = rp.fullCandles[rp.idx];
    const price = curBar ? curBar.close : 0;
    let openPnl = 0;
    let openPct = 0;
    if (pp.pos && price > 0) {
      const diff = pp.pos.dir === "long" ? (price - pp.pos.entry) : (pp.pos.entry - price);
      openPnl = diff * pp.pos.qty;
      openPct = pp.pos.entry > 0 ? (diff / pp.pos.entry) * 100 : 0;
    }
    const equity = pp.balance + openPnl;
    const totalPct = pp.initialBalance > 0 ? ((equity - pp.initialBalance) / pp.initialBalance) * 100 : 0;
    const signEq = totalPct >= 0 ? "+" : "";
    const wr = pp.trades > 0 ? (" · WR " + Math.round((pp.wins / pp.trades) * 100) + "%") : "";
    if (pp.pos) {
      const signP = openPct >= 0 ? "+" : "";
      const tag = pp.pos.dir === "long" ? "LONG" : "SHORT";
      els.rpStatus.textContent = tag + " " + signP + openPct.toFixed(2) + "% · " + Math.round(equity).toLocaleString("en-US");
      els.rpStatus.classList.toggle("c-up", openPnl >= 0);
      els.rpStatus.classList.toggle("c-down", openPnl < 0);
    } else {
      els.rpStatus.textContent = Math.round(equity).toLocaleString("en-US") + " (" + signEq + totalPct.toFixed(1) + "%)" + wr;
      els.rpStatus.classList.toggle("c-up", totalPct > 0.01);
      els.rpStatus.classList.toggle("c-down", totalPct < -0.01);
    }
    if (els.rpBuyBtn) els.rpBuyBtn.classList.toggle("hidden", Boolean(pp.pos));
    if (els.rpSellBtn) els.rpSellBtn.classList.toggle("hidden", Boolean(pp.pos));
    if (els.rpCloseBtn) els.rpCloseBtn.classList.toggle("hidden", !pp.pos);
    if (els.rpLogBtn) els.rpLogBtn.classList.toggle("hidden", !pp.lastClosed);
  }

  function openReplayPaperPos(dir) {
    const rp = state.replay;
    const pp = rp.paper;
    if (!rp.active || rp.picking || pp.pos || !rp.fullCandles.length) return;
    const curBar = rp.fullCandles[rp.idx];
    if (!curBar || !curBar.close || curBar.close <= 0) return;
    const qty = pp.balance / curBar.close;
    pp.pos = { dir: dir, entry: curBar.close, qty: qty, time: curBar.time };
    clearReplayPaperLine();
    if (state.candleSeries) {
      try {
        pp.entryLine = state.candleSeries.createPriceLine({
          price: curBar.close,
          color: dir === "long" ? "#1fb89a" : "#f05454",
          lineWidth: 2,
          lineStyle: 2,
          axisLabelVisible: true,
          title: (dir === "long" ? "BUY " : "SHORT ") + fmtNum(curBar.close),
        });
      } catch (_) {}
    }
    updateReplayPaperUI();
  }

  function closeReplayPaperPos() {
    const rp = state.replay;
    const pp = rp.paper;
    if (!pp.pos || !rp.fullCandles.length) return;
    const curBar = rp.fullCandles[rp.idx];
    if (!curBar || !curBar.close) return;
    const diff = pp.pos.dir === "long" ? (curBar.close - pp.pos.entry) : (pp.pos.entry - curBar.close);
    const pnl = diff * pp.pos.qty;
    pp.balance += pnl;
    pp.trades += 1;
    if (pnl > 0) pp.wins += 1;
    pp.lastClosed = {
      symbol: state.selectedItem ? state.selectedItem.s : "",
      dir: pp.pos.dir,
      entry: pp.pos.entry,
      exit: curBar.close,
      qty: Number(pp.pos.qty.toFixed(2)),
      pnl: Number(pnl.toFixed(2)),
      status: pnl > 0 ? "win" : pnl < 0 ? "loss" : "be",
    };
    pp.pos = null;
    clearReplayPaperLine();
    updateReplayPaperUI();
  }

  function logReplayLastTrade() {
    const lc = state.replay.paper && state.replay.paper.lastClosed;
    if (!lc) return;
    if (typeof openJournalModal === "function") {
      openJournalModal({
        symbol: lc.symbol,
        dir: lc.dir,
        status: lc.status,
        entry: lc.entry,
        target: lc.exit,
        stop: "",
        qty: lc.qty,
        pnl: lc.pnl,
        note: "Bar Replay Paper Trade",
      });
    }
  }

  function startReplayMode() {
    if (!state.chart || !state.currentCandles || state.currentCandles.length < 15) return;
    stopAllLiveFeeds();
    if (els.liveBadge) els.liveBadge.classList.add("hidden");
    stopReplayTimer();
    resetReplayPaper();

    state.replay.active = true;
    state.replay.picking = true;
    state.replay.fullCandles = state.currentCandles.slice();
    state.replay.idx = state.replay.fullCandles.length - 1;

    clearPatternOverlays();
    if (state.drawingManager) state.drawingManager.setAutoZones([]);
    if (els.replayBtn) els.replayBtn.classList.add("active-soft");
    if (els.replayBar) els.replayBar.classList.remove("hidden");
    if (els.replayPickStrip) els.replayPickStrip.classList.remove("hidden");
    if (els.replayPlayStrip) els.replayPlayStrip.classList.add("hidden");
    if (els.chartBox) els.chartBox.classList.add("replay-picking");
  }

  function applyReplayCutoff(cutIdx) {
    const rp = state.replay;
    if (!rp.active || !rp.fullCandles.length || !state.candleSeries) return;
    stopReplayTimer();
    resetReplayPaper();
    const clamped = Math.max(10, Math.min(rp.fullCandles.length - 2, Math.round(cutIdx)));
    rp.picking = false;
    rp.idx = clamped;

    if (els.chartBox) els.chartBox.classList.remove("replay-picking");
    if (els.replayPickStrip) els.replayPickStrip.classList.add("hidden");
    if (els.replayPlayStrip) els.replayPlayStrip.classList.remove("hidden");

    const sliced = rp.fullCandles.slice(0, rp.idx + 1);
    state.candleSeries.setData(formatMainSeriesData(sliced));
    renderIndicators(sliced);
    if (state.drawingManager) state.drawingManager.requestRender();

    const lastBar = sliced[sliced.length - 1];
    if (lastBar) {
      els.chartOhlc.textContent =
        "O " + fmtNum(lastBar.open) + "   H " + fmtNum(lastBar.high) + "   L " + fmtNum(lastBar.low) + "   C " + fmtNum(lastBar.close);
    }
    const ro = state.chartSettings.rightOffset;
    state.chart.timeScale().setVisibleLogicalRange({
      from: Math.max(-2, sliced.length - Math.min(sliced.length, 95)),
      to: sliced.length - 1 + ro,
    });
    updateReplayProgressUI();
    updateReplayPaperUI();
  }

  function stepReplay(delta) {
    const rp = state.replay;
    if (!rp.active || rp.picking || !rp.fullCandles.length || !state.candleSeries) return;
    const nextIdx = Math.max(10, Math.min(rp.fullCandles.length - 1, rp.idx + delta));
    if (nextIdx === rp.idx) {
      if (nextIdx >= rp.fullCandles.length - 1) stopReplayTimer();
      return;
    }
    rp.idx = nextIdx;
    const sliced = rp.fullCandles.slice(0, rp.idx + 1);
    if (delta === 1 && state.activeSeriesType !== "heikin_ashi") {
      state.candleSeries.update(formatMainSeriesBar(sliced[sliced.length - 1]));
    } else {
      state.candleSeries.setData(formatMainSeriesData(sliced));
    }
    renderIndicators(sliced);
    if (state.drawingManager) state.drawingManager.requestRender();
    const lastBar = sliced[sliced.length - 1];
    if (lastBar) {
      els.chartOhlc.textContent =
        "O " + fmtNum(lastBar.open) + "   H " + fmtNum(lastBar.high) + "   L " + fmtNum(lastBar.low) + "   C " + fmtNum(lastBar.close);
    }
    updateReplayProgressUI();
    updateReplayPaperUI();
    if (rp.idx >= rp.fullCandles.length - 1) stopReplayTimer();
  }

  function toggleReplayPlay() {
    const rp = state.replay;
    if (!rp.active || rp.picking) return;
    if (rp.playing) {
      stopReplayTimer();
      return;
    }
    if (rp.idx >= rp.fullCandles.length - 1) {
      applyReplayCutoff(Math.max(10, rp.fullCandles.length - 40));
    }
    rp.playing = true;
    if (els.replayPlayBtn) {
      clearNode(els.replayPlayBtn);
      els.replayPlayBtn.appendChild(buildSvgIcon({ rects: [[6, 4, 4, 16, 1], [14, 4, 4, 16, 1]] }));
    }
    rp.timer = setInterval(function () {
      stepReplay(1);
    }, rp.speedMs);
  }

  function exitReplayMode(skipRerender) {
    if (!state.replay.active) return;
    stopReplayTimer();
    clearReplayPaperLine();
    state.replay.active = false;
    state.replay.picking = false;
    state.replay.fullCandles = [];
    if (els.replayBtn) els.replayBtn.classList.remove("active-soft");
    if (els.replayBar) els.replayBar.classList.add("hidden");
    if (els.chartBox) els.chartBox.classList.remove("replay-picking");
    if (!skipRerender && state.selectedItem) {
      renderChart(state.selectedItem);
    }
  }

  // =========================================================================
  // Market Screener & Interactive Heatmap Modal
  // =========================================================================
  function getScreenerFilteredItems() {
    const scr = state.screener;
    const q = scr.search.trim().toLowerCase();
    const mtfSyms = new Set();
    for (let i = 0; i < state.patternItems.length; i += 1) {
      if (state.patternItems[i].mtf) mtfSyms.add(state.patternItems[i].s);
    }
    const items = [];
    for (let i = 0; i < state.allSymbolItems.length; i += 1) {
      const it = state.allSymbolItems[i];
      if (scr.market !== "all" && it.m !== scr.market) continue;
      if (q && (!it._q || it._q.indexOf(q) === -1)) continue;
      const met = scr.metrics.get(it.s) || null;
      if (scr.filter === "gainers" && !(it.cp >= 1)) continue;
      if (scr.filter === "losers" && !(it.cp <= -1)) continue;
      if (scr.filter === "patterns" && !(it.pc > 0)) continue;
      if (scr.filter === "mtf" && !mtfSyms.has(it.s)) continue;
      if (scr.filter === "rsi_low" && !(met && met.rsi !== null && met.rsi < 35)) continue;
      if (scr.filter === "rsi_high" && !(met && met.rsi !== null && met.rsi > 70)) continue;
      if (scr.filter === "above_ema200" && !(met && met.aboveEma200 === true)) continue;
      if (scr.filter === "vol_spike" && !(met && met.volRatio !== null && met.volRatio >= 1.5)) continue;
      items.push({ item: it, met: met, isMtf: mtfSyms.has(it.s) });
    }
    items.sort(function (a, b) {
      if (scr.filter === "losers") return (a.item.cp || 0) - (b.item.cp || 0);
      if (scr.filter === "rsi_low") return ((a.met && a.met.rsi) || 99) - ((b.met && b.met.rsi) || 99);
      if (scr.filter === "vol_spike") return ((b.met && b.met.volRatio) || 0) - ((a.met && a.met.volRatio) || 0);
      return (b.item.cp || 0) - (a.item.cp || 0);
    });
    return items;
  }

  function jumpFromScreener(symObj) {
    if (!symObj) return;
    closeScreenerModal();
    state.wlTab = symObj.m === "saudi" ? "saudi" : symObj.m === "us" ? "us" : "global_crypto";
    syncWlTabs();
    const freeItem = buildFreeAssetItem(symObj, state.chartTf);
    state.selectedId = freeItem.id;
    applyFilters();
    selectItem(freeItem);
  }

  function ensureFundamentalScreener() {
    if (state.fundScreenerCtrl) return state.fundScreenerCtrl;
    if (!window.ZGFundamentalScreener || !els.scrFundWrap) return null;
    const selectStockByCode = function (sym, mkt, openFin) {
      const code = String(sym || "").trim().toUpperCase();
      if (!code) return;
      closeScreenerModal();
      const found = state.allSymbolItems.find(function (it) { return it.s === code; });
      if (found) {
        state.wlTab = found.m === "saudi" ? "saudi" : found.m === "us" ? "us" : "global_crypto";
        syncWlTabs();
        applyFilters();
        const idx = state.filtered.findIndex(function (it) { return it.s === code; });
        if (idx >= 0) selectItem(state.filtered[idx], idx);
        else {
          const tf = found.tfs && found.tfs.indexOf("1d") !== -1 ? "1d" : ((found.tfs && found.tfs[0]) || "1d");
          selectItem(Object.assign({ id: "free_" + found.s + "_" + tf, tf: tf, isFreeAsset: true }, found), -1);
        }
      } else {
        selectItem({ id: "free_" + code + "_1d", s: code, n: code, m: mkt || (/^\d{4,6}$/.test(code) ? "saudi" : "us"), tf: "1d", isFreeAsset: true }, -1);
      }
      setWorkspaceMode(openFin ? "financials" : "chart");
    };
    state.fundScreenerCtrl = window.ZGFundamentalScreener.create({
      container: els.scrFundWrap,
      getLang: function () { return state.lang; },
      getSymbols: function () { return state.allSymbolItems || []; },
      onOpenFinancials: function (sym, mkt) { selectStockByCode(sym, mkt, true); },
      onOpenChart: function (sym, mkt) { selectStockByCode(sym, mkt, false); },
    });
    return state.fundScreenerCtrl;
  }

  function renderScreenerContent() {
    if (!els.scrHeatmapGrid || !els.scrTableBody) return;
    const t = tr();
    const scr = state.screener;
    const isFund = scr.view === "fundamental";

    if (els.scrTechToolbar) els.scrTechToolbar.classList.toggle("hidden", isFund);
    if (els.scrScanNote) els.scrScanNote.classList.toggle("hidden", isFund);
    if (els.scrHeatmapWrap) els.scrHeatmapWrap.classList.toggle("hidden", scr.view !== "heatmap");
    if (els.scrTableWrap) els.scrTableWrap.classList.toggle("hidden", scr.view !== "table");
    if (els.scrFundWrap) els.scrFundWrap.classList.toggle("hidden", !isFund);

    const viewBtns = document.querySelectorAll("button[data-scr-view]");
    for (let i = 0; i < viewBtns.length; i += 1) {
      viewBtns[i].classList.toggle("active", viewBtns[i].dataset.scrView === scr.view);
    }

    if (isFund) {
      const fCtrl = ensureFundamentalScreener();
      const targetMkt = (scr.market === "us" || (state.selectedItem && state.selectedItem.m === "us")) ? "us" : "saudi";
      if (fCtrl) fCtrl.open(targetMkt);
      return;
    }

    const rows = getScreenerFilteredItems();

    if (scr.view === "heatmap") {
      clearNode(els.scrHeatmapGrid);
      if (!rows.length) {
        const empty = document.createElement("div");
        empty.className = "scr-empty";
        empty.textContent = t.scrEmpty || "No matching symbols.";
        els.scrHeatmapGrid.appendChild(empty);
        return;
      }
      const frag = document.createDocumentFragment();
      const maxTiles = Math.min(rows.length, 160);
      for (let i = 0; i < maxTiles; i += 1) {
        const r = rows[i];
        const it = r.item;
        const cp = Number(it.cp) || 0;
        const tile = document.createElement("button");
        tile.type = "button";
        let heatCls = "hm-flat";
        if (cp >= 3) heatCls = "hm-up-3";
        else if (cp >= 1.2) heatCls = "hm-up-2";
        else if (cp > 0.05) heatCls = "hm-up-1";
        else if (cp <= -3) heatCls = "hm-dn-3";
        else if (cp <= -1.2) heatCls = "hm-dn-2";
        else if (cp < -0.05) heatCls = "hm-dn-1";
        tile.className = "hm-tile " + heatCls + (r.isMtf ? " hm-mtf" : "");
        tile.title = it.s + " — " + (state.lang === "en" && it.ne ? it.ne : it.n);

        const symEl = document.createElement("strong");
        symEl.className = "hm-sym";
        symEl.textContent = it.s + (r.isMtf ? " ★" : "");
        const nameEl = document.createElement("span");
        nameEl.className = "hm-name";
        nameEl.textContent = state.lang === "en" && it.ne ? it.ne : it.n;
        const chgEl = document.createElement("span");
        chgEl.className = "hm-chg num";
        chgEl.textContent = (cp >= 0 ? "+" : "") + cp.toFixed(2) + "%";
        tile.appendChild(symEl);
        tile.appendChild(nameEl);
        tile.appendChild(chgEl);

        if (r.met && r.met.rsi !== null) {
          const rsiEl = document.createElement("span");
          rsiEl.className = "hm-sub num";
          rsiEl.textContent = "RSI " + Math.round(r.met.rsi);
          tile.appendChild(rsiEl);
        }
        tile.addEventListener("click", function () { jumpFromScreener(it); });
        frag.appendChild(tile);
      }
      els.scrHeatmapGrid.appendChild(frag);
    } else {
      clearNode(els.scrTableBody);
      if (!rows.length) {
        const trEl = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = 7;
        td.className = "empty-cell";
        td.textContent = t.scrEmpty || "No matching symbols.";
        trEl.appendChild(td);
        els.scrTableBody.appendChild(trEl);
        return;
      }
      const frag = document.createDocumentFragment();
      const maxRows = Math.min(rows.length, 200);
      for (let i = 0; i < maxRows; i += 1) {
        const r = rows[i];
        const it = r.item;
        const met = r.met;
        const cp = Number(it.cp) || 0;
        const trEl = document.createElement("tr");
        trEl.className = "scr-row";
        trEl.addEventListener("click", function () { jumpFromScreener(it); });

        const tdSym = document.createElement("td");
        const sStrong = document.createElement("strong");
        sStrong.textContent = it.s + (r.isMtf ? " ★" : "");
        const sSub = document.createElement("small");
        sSub.className = "scr-row-sub";
        sSub.textContent = state.lang === "en" && it.ne ? it.ne : it.n;
        tdSym.appendChild(sStrong);
        tdSym.appendChild(sSub);

        const tdPrice = document.createElement("td");
        tdPrice.className = "num";
        tdPrice.textContent = fmtNum(it.lp);

        const tdChg = document.createElement("td");
        tdChg.className = "num " + (cp > 0 ? "c-up" : cp < 0 ? "c-down" : "");
        tdChg.textContent = (cp >= 0 ? "+" : "") + cp.toFixed(2) + "%";

        const tdRsi = document.createElement("td");
        tdRsi.className = "num";
        if (met && met.rsi !== null) {
          tdRsi.textContent = met.rsi.toFixed(1);
          if (met.rsi < 35) tdRsi.classList.add("c-up");
          else if (met.rsi > 70) tdRsi.classList.add("c-down");
        } else {
          tdRsi.textContent = "—";
        }

        const tdEma = document.createElement("td");
        tdEma.className = "num";
        if (met && met.ema200 !== null) {
          tdEma.textContent = met.aboveEma200 ? "▲ +" + met.emaDistPct.toFixed(1) + "%" : "▼ " + met.emaDistPct.toFixed(1) + "%";
          tdEma.classList.add(met.aboveEma200 ? "c-up" : "c-down");
        } else {
          tdEma.textContent = "—";
        }

        const tdVol = document.createElement("td");
        tdVol.className = "num";
        if (met && met.volRatio !== null) {
          tdVol.textContent = met.volRatio.toFixed(2) + "x";
          if (met.volRatio >= 1.5) tdVol.classList.add("c-up");
        } else {
          tdVol.textContent = "—";
        }

        const tdPat = document.createElement("td");
        tdPat.className = "num";
        tdPat.textContent = it.pc > 0 ? String(it.pc) : "—";

        trEl.appendChild(tdSym);
        trEl.appendChild(tdPrice);
        trEl.appendChild(tdChg);
        trEl.appendChild(tdRsi);
        trEl.appendChild(tdEma);
        trEl.appendChild(tdVol);
        trEl.appendChild(tdPat);
        frag.appendChild(trEl);
      }
      els.scrTableBody.appendChild(frag);
    }
  }

  async function runScreenerTechnicalScan() {
    const scr = state.screener;
    if (scr.scanning || !window.TechnicalIndicators) return;
    scr.scanning = true;
    const t = tr();
    if (els.scrScanBtn) {
      els.scrScanBtn.disabled = true;
      els.scrScanBtn.textContent = t.scrScanning || "Scanning...";
    }
    const targets = state.allSymbolItems.filter(function (it) {
      return scr.market === "all" || it.m === scr.market;
    }).slice(0, 90);
    let done = 0;
    const concurrency = 6;
    let cursor = 0;

    async function worker() {
      while (cursor < targets.length) {
        const idx = cursor;
        cursor += 1;
        const sym = targets[idx].s;
        if (!scr.metrics.has(sym)) {
          try {
            const bars = await fetchCandles(sym + "_1d");
            if (bars && bars.length >= 25) {
              const rsiArr = window.TechnicalIndicators.calcRSI(bars, 14);
              const lastRsi = rsiArr.length ? rsiArr[rsiArr.length - 1].value : null;
              const emaArr = bars.length >= 200 ? window.TechnicalIndicators.calcEMA(bars, 200) : [];
              const lastEma = emaArr.length ? emaArr[emaArr.length - 1].value : null;
              const lastClose = bars[bars.length - 1].close;
              const emaDistPct = lastEma ? ((lastClose - lastEma) / lastEma) * 100 : 0;
              // 20-day average volume spike
              let avgVol = 0;
              const vStart = Math.max(0, bars.length - 21);
              const vEnd = bars.length - 1;
              for (let k = vStart; k < vEnd; k += 1) avgVol += (bars[k].volume || 0);
              const cnt = Math.max(1, vEnd - vStart);
              avgVol /= cnt;
              const curVol = bars[bars.length - 1].volume || 0;
              const volRatio = avgVol > 0 ? (curVol / avgVol) : null;
              scr.metrics.set(sym, {
                rsi: lastRsi,
                ema200: lastEma,
                aboveEma200: lastEma !== null ? lastClose > lastEma : null,
                emaDistPct: emaDistPct,
                volRatio: volRatio,
              });
            }
          } catch (_) {}
        }
        done += 1;
        if (els.scrScanNote && (done % 6 === 0 || done === targets.length)) {
          els.scrScanNote.textContent = (t.scrScanning || "Scanning...") + " " + done + " / " + targets.length;
        }
      }
    }

    const workers = [];
    for (let w = 0; w < concurrency; w += 1) workers.push(worker());
    await Promise.all(workers);

    scr.scanning = false;
    if (els.scrScanBtn) {
      els.scrScanBtn.disabled = false;
      els.scrScanBtn.textContent = t.scrScanBtn || "Scan Indicators";
    }
    if (els.scrScanNote) {
      els.scrScanNote.textContent = "✓ " + done + " / " + targets.length;
    }
    renderScreenerContent();
  }

  function openScreenerModal(initialView) {
    if (!els.screenerBackdrop) return;
    closeAllDropdowns(null);
    if (initialView) state.screener.view = initialView;
    if (els.scrMarket) els.scrMarket.value = state.screener.market;
    renderScreenerContent();
    els.screenerBackdrop.classList.remove("hidden");
    if (state.ownerAnalytics) {
      state.ownerAnalytics.trackNavigation({
        viewMode: "screener",
        symbol: state.selectedItem ? state.selectedItem.s : "",
        market: state.selectedItem ? state.selectedItem.m : "",
        timeframe: state.chartTf || "1d",
        tab: state.screener.view || "",
      });
    }
  }

  function closeScreenerModal() {
    if (els.screenerBackdrop) els.screenerBackdrop.classList.add("hidden");
    if (state.ownerAnalytics) {
      state.ownerAnalytics.trackNavigation({
        viewMode: state.workspaceMode || "chart",
        symbol: state.selectedItem ? state.selectedItem.s : "",
        market: state.selectedItem ? state.selectedItem.m : "",
        timeframe: state.chartTf || "1d",
        tab: state.wlTab || "",
      });
    }
  }

  // =========================================================================
  // Dedicated Full-Page Financials Workspace Mode
  // =========================================================================
  function ensureFinancialsController() {
    if (state.finController) return state.finController;
    if (!window.ZGFinancialsUI || !els.finStage) return null;
    state.finController = window.ZGFinancialsUI.create({
      container: els.finStage,
      getLang: function () { return state.lang; },
      getTheme: function () { return state.theme; },
      getDict: function () { return tr(); },
      getSymbols: function () { return state.allSymbolItems || []; },
      getSelectedItem: function () { return state.selectedItem; },
      onSelectSymbol: function (sym, mkt) {
        const code = String(sym || "").trim().toUpperCase();
        if (!code) return;
        const found = state.allSymbolItems.find(function (it) { return it.s === code; });
        if (found) {
          state.wlTab = found.m === "saudi" ? "saudi" : found.m === "us" ? "us" : "global_crypto";
          syncWlTabs();
          applyFilters();
          const idx = state.filtered.findIndex(function (it) { return it.s === code; });
          if (idx >= 0) {
            selectItem(state.filtered[idx], idx);
            return;
          }
          const tf = found.tfs && found.tfs.indexOf("1d") !== -1 ? "1d" : ((found.tfs && found.tfs[0]) || "1d");
          selectItem(Object.assign({ id: "free_" + found.s + "_" + tf, tf: tf, isFreeAsset: true }, found), -1);
          return;
        }
        selectItem({ id: "free_" + code + "_1d", s: code, n: code, m: mkt || (/^\d{4,6}$/.test(code) ? "saudi" : "us"), tf: "1d", isFreeAsset: true }, -1);
      },
      onBackToChart: function () { setWorkspaceMode("chart"); },
      onOpenQuickSearch: function () { openQuickSearch(""); },
      onOpenScreener: function () { openScreenerModal("fundamental"); },
    });
    return state.finController;
  }

  function setWorkspaceMode(mode) {
    const next = mode === "financials" ? "financials" : "chart";
    state.workspaceMode = next;
    const isFin = next === "financials";
    document.body.classList.toggle("mode-financials", isFin);
    if (els.finStage) els.finStage.classList.toggle("hidden", !isFin);
    if (els.modeChartBtn) {
      els.modeChartBtn.classList.toggle("active", !isFin);
      els.modeChartBtn.setAttribute("aria-selected", !isFin ? "true" : "false");
    }
    if (els.modeFinancialsBtn) {
      els.modeFinancialsBtn.classList.toggle("active", isFin);
      els.modeFinancialsBtn.setAttribute("aria-selected", isFin ? "true" : "false");
    }
    closeAllDropdowns(null);

    if (isFin) {
      if (state.chartFullscreen) setChartFullscreen(false, false);
      const ctrl = ensureFinancialsController();
      if (ctrl) ctrl.open(state.selectedItem);
    } else {
      if (state.finController) state.finController.close();
      if (state._chartDirty && state.selectedItem) {
        state._chartDirty = false;
        renderChart(state.selectedItem);
      } else if (state.chart && els.chartBox) {
        const cw = els.chartBox.clientWidth;
        const ch = els.chartBox.clientHeight;
        if (cw > 100 && ch > 100) state.chart.resize(cw, ch);
        if (state.drawingManager) state.drawingManager.resize();
        resizeMcPanes();
      }
    }
    if (state.selectedItem) updateShareUrl(state.selectedItem);
    if (state.ownerAnalytics) {
      state.ownerAnalytics.trackNavigation({
        viewMode: next,
        symbol: state.selectedItem ? state.selectedItem.s : "",
        market: state.selectedItem ? state.selectedItem.m : "",
        timeframe: state.chartTf || "1d",
        tab: state.wlTab || "",
      });
    }
  }

  // =========================================================================
  // Seasonality & Historical Performance Analytics Modal
  // =========================================================================
  function openSeasonalityModal() {
    if (!els.seasonBackdrop) return;
    closeAllDropdowns(null);
    const t = tr();
    const sym = state.selectedItem ? state.selectedItem.s : "";
    const symName = state.selectedItem ? (state.lang === "en" && state.selectedItem.ne ? state.selectedItem.ne : state.selectedItem.n) : "";
    if (els.seasonTitle) {
      els.seasonTitle.textContent = (t.seasonTitle || "Seasonality") + (sym ? (" — " + sym + " (" + symName + ")") : "");
    }
    clearNode(els.seasonKpis);
    clearNode(els.seasonMonthsGrid);
    clearNode(els.seasonYearsGrid);

    const bars = state.currentCandles || [];
    const data = window.TechnicalIndicators && window.TechnicalIndicators.calcSeasonality
      ? window.TechnicalIndicators.calcSeasonality(bars)
      : null;

    if (!data || !data.years.length) {
      const msg = document.createElement("div");
      msg.className = "scr-empty";
      msg.textContent = t.seasonNoData || "Insufficient history.";
      els.seasonMonthsGrid.appendChild(msg);
      els.seasonBackdrop.classList.remove("hidden");
      return;
    }

    // 4 KPI Cards
    const addKpi = function (label, valText, subText, cls) {
      const card = document.createElement("div");
      card.className = "jkpi-card";
      const sp = document.createElement("span");
      sp.textContent = label;
      const st = document.createElement("strong");
      st.className = "num " + (cls || "");
      st.textContent = valText;
      card.appendChild(sp);
      card.appendChild(st);
      if (subText) {
        const sm = document.createElement("small");
        sm.className = "season-kpi-sub num";
        sm.textContent = subText;
        card.appendChild(sm);
      }
      els.seasonKpis.appendChild(card);
    };

    addKpi(t.seasonAth || "ATH", fmtNum(data.ath), data.athTime + " (" + data.fromAthPct.toFixed(1) + "%)", data.fromAthPct >= -5 ? "c-up" : "");
    addKpi(t.seasonAtl || "ATL", fmtNum(data.atl), data.atlTime, "");
    addKpi(t.season52w || "52W Position", Math.round(data.pos52) + "%", fmtNum(data.lo52) + " — " + fmtNum(data.hi52), data.pos52 >= 70 ? "c-up" : data.pos52 <= 30 ? "c-down" : "");
    addKpi(t.seasonYears || "Years", String(data.totalYears), bars.length.toLocaleString("en-US") + " " + (t.barsUnit || "bars"), "");

    // 12-Month Seasonality Grid
    const mNames = t.monthsShort || ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    for (let m = 0; m < 12; m += 1) {
      const st = data.months[m];
      const cell = document.createElement("div");
      const up = st.avg >= 0;
      const tone = st.count === 0 ? "sm-flat" : (st.avg >= 2 ? "sm-up-2" : st.avg > 0 ? "sm-up-1" : st.avg <= -2 ? "sm-dn-2" : "sm-dn-1");
      cell.className = "season-month-card " + tone;
      const mTitle = document.createElement("span");
      mTitle.className = "sm-name";
      mTitle.textContent = mNames[m] || String(m + 1);
      const mAvg = document.createElement("strong");
      mAvg.className = "sm-avg num " + (up ? "c-up" : "c-down");
      mAvg.textContent = st.count ? ((up ? "+" : "") + st.avg.toFixed(2) + "%") : "—";
      const mWr = document.createElement("span");
      mWr.className = "sm-wr num";
      mWr.textContent = st.count ? ((t.seasonWinRate || "Up") + " " + Math.round(st.winRate) + "% (" + st.wins + "/" + st.count + ")") : "—";
      cell.appendChild(mTitle);
      cell.appendChild(mAvg);
      cell.appendChild(mWr);
      els.seasonMonthsGrid.appendChild(cell);
    }

    // Annual Returns Chips
    const recentYears = data.years.slice(-16).reverse();
    for (let i = 0; i < recentYears.length; i += 1) {
      const y = recentYears[i];
      const chip = document.createElement("div");
      chip.className = "season-year-chip " + (y.ret >= 0 ? "up" : "dn");
      const yLbl = document.createElement("span");
      yLbl.className = "num";
      yLbl.textContent = String(y.year);
      const yVal = document.createElement("strong");
      yVal.className = "num " + (y.ret >= 0 ? "c-up" : "c-down");
      yVal.textContent = (y.ret >= 0 ? "+" : "") + y.ret.toFixed(1) + "%";
      chip.appendChild(yLbl);
      chip.appendChild(yVal);
      els.seasonYearsGrid.appendChild(chip);
    }

    els.seasonBackdrop.classList.remove("hidden");
  }

  function closeSeasonalityModal() {
    if (els.seasonBackdrop) els.seasonBackdrop.classList.add("hidden");
  }

  // =========================================================================
  // Compare / Overlay Symbol Engine (Percentage Scale Relative Strength)
  // =========================================================================
  function clearCompareOverlays() {
    if (!state.chart) return;
    for (let i = 0; i < state.compareSeries.length; i += 1) {
      try { state.chart.removeSeries(state.compareSeries[i]); } catch (_) {}
    }
    state.compareSeries = [];
  }

  async function renderCompareOverlays(baseCandles, activeTf) {
    clearCompareOverlays();
    if (!state.chart || !state.compareSymbols.length || !baseCandles || !baseCandles.length) return;
    const validTimes = new Set();
    for (let i = 0; i < baseCandles.length; i += 1) validTimes.add(String(baseCandles[i].time));

    const tfUse = (activeTf === "1wk" || activeTf === "1mo" || activeTf === "3M" || activeTf === "6M" || activeTf === "12M") ? activeTf : "1d";
    const macroCmpSpan = MACRO_TF_MONTHS[tfUse] || 0;
    const legendExtras = [];
    for (let i = 0; i < state.compareSymbols.length; i += 1) {
      const sym = state.compareSymbols[i];
      if (state.selectedItem && sym === state.selectedItem.s) continue;
      let bars = [];
      const cmpFeed = getLiveFeedFor(sym);
      if (cmpFeed) {
        try {
          const isSaudiCmp = cmpFeed === state.saudiLiveFeed;
          const fetchCmpTf = macroCmpSpan && !isSaudiCmp ? "1mo" : tfUse;
          const resCmp = await cmpFeed.fetchKlines(sym, fetchCmpTf);
          bars = resCmp && Array.isArray(resCmp.candles) ? resCmp.candles : [];
          if (macroCmpSpan && (fetchCmpTf === "1mo" || !resCmp.fullHistory) && bars.length) {
            bars = window.ZGFormat
              ? window.ZGFormat.aggregateMonthlyCandles(bars, macroCmpSpan)
              : aggregateMonthlyCandles(bars, macroCmpSpan);
          }
        } catch (_) {}
      }
      if (!bars.length) {
        try {
          bars = await fetchCandles(sym + "_" + tfUse);
        } catch (_) {
          try { bars = await fetchCandles(sym + "_1d"); } catch (_e) { continue; }
        }
      }
      if (!bars.length || !state.chart) continue;
      const aligned = [];
      for (let j = 0; j < bars.length; j += 1) {
        const tm = String(bars[j].time);
        if (validTimes.has(tm)) aligned.push({ time: bars[j].time, value: bars[j].close });
      }
      if (aligned.length < 2) continue;
      const col = COMPARE_COLORS[i % COMPARE_COLORS.length];
      const ls = window.ZGChart.addSeries(state.chart, "line", {
        color: col,
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: true,
        title: sym,
      });
      ls.setData(aligned);
      state.compareSeries.push(ls);
      legendExtras.push("vs " + sym);
    }
    if (legendExtras.length && els.chartIndLegend) {
      const prev = els.chartIndLegend.textContent || "";
      els.chartIndLegend.textContent = (prev ? (prev + "  ·  ") : "") + legendExtras.join("  ·  ");
    }
  }

  function renderCompareDropdown() {
    if (!els.compareActiveList || !els.compareResultsList) return;
    if (els.compareDdBtn) els.compareDdBtn.classList.toggle("active-soft", state.compareSymbols.length > 0);
    if (els.compareClearBtn) els.compareClearBtn.classList.toggle("hidden", state.compareSymbols.length === 0);

    clearNode(els.compareActiveList);
    for (let i = 0; i < state.compareSymbols.length; i += 1) {
      const sym = state.compareSymbols[i];
      const chip = document.createElement("span");
      chip.className = "cmp-chip";
      const dot = document.createElement("span");
      dot.className = "cmp-dot";
      dot.style.background = COMPARE_COLORS[i % COMPARE_COLORS.length];
      chip.appendChild(dot);
      const txt = document.createElement("span");
      txt.textContent = sym;
      chip.appendChild(txt);
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "cmp-chip-rm";
      rm.textContent = "×";
      rm.addEventListener("click", function () { removeCompareSymbol(sym); });
      chip.appendChild(rm);
      els.compareActiveList.appendChild(chip);
    }

    const q = els.compareSearchInput ? els.compareSearchInput.value.trim().toLowerCase() : "";
    clearNode(els.compareResultsList);
    if (!q) return;
    let shown = 0;
    for (let i = 0; i < state.allSymbolItems.length && shown < 10; i += 1) {
      const it = state.allSymbolItems[i];
      if (it._q.indexOf(q) === -1) continue;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dd-item" + (state.compareSymbols.indexOf(it.s) !== -1 ? " active-soft" : "");
      const nm = document.createElement("span");
      nm.textContent = it.s + " · " + (state.lang === "en" && it.ne ? it.ne : it.n).slice(0, 22);
      btn.appendChild(nm);
      btn.addEventListener("click", function () {
        addCompareSymbol(it.s);
        if (els.compareSearchInput) els.compareSearchInput.value = "";
        renderCompareDropdown();
      });
      els.compareResultsList.appendChild(btn);
      shown += 1;
    }
  }

  function addCompareSymbol(symRaw) {
    const sym = String(symRaw || "").trim().toUpperCase();
    if (!SAFE_SYM.test(sym) || state.compareSymbols.indexOf(sym) !== -1) return;
    if (state.compareSymbols.length >= 3) return;
    if (state.compareSymbols.length === 0 && state.chartSettings.priceMode !== "percent") {
      state.prevPriceModeBeforeCompare = state.chartSettings.priceMode;
      state.chartSettings.priceMode = "percent";
      applyChartSettings(false);
    }
    state.compareSymbols.push(sym);
    renderCompareDropdown();
    if (state.selectedItem) renderCompareOverlays(getDisplayedCandles(), state.selectedItem.tf);
  }

  function removeCompareSymbol(sym) {
    state.compareSymbols = state.compareSymbols.filter(function (s) { return s !== sym; });
    if (state.compareSymbols.length === 0 && state.prevPriceModeBeforeCompare) {
      state.chartSettings.priceMode = state.prevPriceModeBeforeCompare;
      state.prevPriceModeBeforeCompare = null;
      applyChartSettings(false);
    }
    renderCompareDropdown();
    if (state.selectedItem) {
      renderIndicators(getDisplayedCandles());
      renderCompareOverlays(getDisplayedCandles(), state.selectedItem.tf);
    }
  }

  function clearCompareSymbols() {
    if (!state.compareSymbols.length) return;
    state.compareSymbols = [];
    if (state.prevPriceModeBeforeCompare) {
      state.chartSettings.priceMode = state.prevPriceModeBeforeCompare;
      state.prevPriceModeBeforeCompare = null;
      applyChartSettings(false);
    }
    clearCompareOverlays();
    renderCompareDropdown();
    renderIndicators(getDisplayedCandles());
  }

  // =========================================================================
  // Quick Symbol Search Command Palette (/ or start typing anywhere)
  // =========================================================================
  function jumpToSymbol(symCode) {
    const symObj = state.allSymbolItems.find(function (x) { return x.s === symCode; });
    if (!symObj) return;
    const targetTab = symObj.m === "saudi" ? "saudi" : (symObj.m === "us" ? "us" : "global_crypto");
    state.wlTab = targetTab;
    state.filters.search = "";
    if (els.filterSearch) els.filterSearch.value = "";
    syncWlTabs();
    const keepIntra = CRYPTO_INTRADAY_TFS.has(state.chartTf) && Boolean(getLiveFeedFor(symObj.s, symObj.m));
    const tfUse = keepIntra ? "1d" : ((MACRO_TF_MONTHS[state.chartTf] || symObj.tfs.indexOf(state.chartTf) !== -1) ? state.chartTf : symObj.tfs[0]);
    state.selectedId = "free_" + symObj.s + "_" + tfUse;
    applyFilters();
  }

  function normalizeQuickDigits(str) {
    return String(str || "").replace(/[٠-٩۰-۹]/g, function (ch) {
      const code = ch.charCodeAt(0);
      return String(code >= 0x06F0 ? code - 0x06F0 : code - 0x0660);
    });
  }

  function renderQuickSearchResults() {
    if (!els.qsList || !els.qsInput) return;
    const q = normalizeQuickDigits(els.qsInput.value).trim().toLowerCase();
    let out = [];
    if (!q) {
      out = state.allSymbolItems.slice(0, 25);
    } else {
      const scored = [];
      for (let i = 0; i < state.allSymbolItems.length; i += 1) {
        const it = state.allSymbolItems[i];
        if (it._q.indexOf(q) === -1) continue;
        const symL = it.s.toLowerCase();
        let rank = 3;
        if (symL === q) rank = 0;
        else if (symL.indexOf(q) === 0) rank = 1;
        else if (symL.indexOf(q) !== -1) rank = 2;
        scored.push({ it: it, rank: rank });
      }
      scored.sort(function (a, b) { return a.rank - b.rank; });
      out = scored.slice(0, 25).map(function (x) { return x.it; });
    }
    state.qsResults = out;
    state.qsActiveIdx = Math.max(0, Math.min(state.qsActiveIdx, Math.max(0, out.length - 1)));
    clearNode(els.qsList);

    if (!out.length) {
      const empty = document.createElement("div");
      empty.className = "empty-cell";
      empty.textContent = tr().noMatches || "No matches";
      els.qsList.appendChild(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    for (let i = 0; i < out.length; i += 1) {
      const it = out[i];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "qs-item" + (i === state.qsActiveIdx ? " active" : "");
      btn.dataset.qsSym = it.s;

      const main = document.createElement("span");
      main.className = "qs-item-main";
      const symEl = document.createElement("span");
      symEl.className = "qs-sym";
      symEl.textContent = it.s;
      const nmEl = document.createElement("span");
      nmEl.className = "qs-name";
      nmEl.textContent = state.lang === "en" && it.ne ? it.ne : it.n;
      main.appendChild(symEl);
      main.appendChild(nmEl);
      btn.appendChild(main);

      const end = document.createElement("span");
      end.className = "qs-item-end num";
      const mTag = document.createElement("span");
      mTag.className = "pill-count";
      mTag.textContent = mktLabel(it.m, it.ml);
      const prEl = document.createElement("span");
      prEl.textContent = fmtNum(it.lp);
      const chgEl = document.createElement("span");
      chgEl.className = it.cp > 0 ? "c-up" : (it.cp < 0 ? "c-down" : "c-neutral");
      chgEl.textContent = fmtPct(it.cp);
      end.appendChild(mTag);
      end.appendChild(prEl);
      end.appendChild(chgEl);
      btn.appendChild(end);

      frag.appendChild(btn);
    }
    els.qsList.appendChild(frag);
  }

  function openQuickSearch(initialText) {
    if (!els.quickSearchBackdrop || !els.qsInput) return;
    closeAllDropdowns(null);
    state.qsActiveIdx = 0;
    const val = typeof initialText === "string" ? normalizeQuickDigits(initialText) : "";
    els.qsInput.value = val;
    els.quickSearchBackdrop.classList.remove("hidden");
    renderQuickSearchResults();
    els.qsInput.focus();
    try { els.qsInput.setSelectionRange(val.length, val.length); } catch (_) {}
  }

  function closeQuickSearch() {
    if (els.quickSearchBackdrop) els.quickSearchBackdrop.classList.add("hidden");
  }

  // =========================================================================
  // Trade Journal (Local + Cloud Firestore Sync + Performance KPIs)
  // =========================================================================
  function sanitizeJournal(raw) {
    const arr = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.entries) ? raw.entries : []);
    const out = [];
    const validSt = new Set(["open", "win", "loss", "be"]);
    for (let i = 0; i < arr.length && out.length < MAX_JOURNAL_ENTRIES; i += 1) {
      const e = arr[i];
      if (!e || typeof e !== "object") continue;
      const id = String(e.id || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 24);
      const sym = String(e.symbol || "").trim().toUpperCase();
      const entry = Number(e.entry);
      if (!id || !SAFE_SYM.test(sym) || !Number.isFinite(entry) || entry <= 0) continue;
      const target = Number(e.target);
      const stop = Number(e.stop);
      const qty = Number(e.qty);
      const pnl = Number(e.pnl);
      out.push({
        id: id,
        symbol: sym,
        dir: e.dir === "short" ? "short" : "long",
        status: validSt.has(e.status) ? e.status : "open",
        entry: Number(entry.toFixed(4)),
        target: Number.isFinite(target) && target > 0 ? Number(target.toFixed(4)) : 0,
        stop: Number.isFinite(stop) && stop > 0 ? Number(stop.toFixed(4)) : 0,
        qty: Number.isFinite(qty) && qty >= 0 ? Number(qty.toFixed(4)) : 0,
        pnl: Number.isFinite(pnl) ? Number(pnl.toFixed(2)) : 0,
        note: String(e.note || "").trim().slice(0, 120),
        date: /^\d{4}-\d{2}-\d{2}$/.test(String(e.date || "").slice(0, 10))
          ? String(e.date).slice(0, 10)
          : new Date().toISOString().slice(0, 10),
      });
    }
    return out;
  }

  function loadJournal() {
    try {
      const raw = window.localStorage.getItem(JOURNAL_KEY);
      if (raw) state.journalEntries = sanitizeJournal(JSON.parse(raw));
    } catch (_) {}
  }

  function saveJournal(skipCloud) {
    const payload = { entries: state.journalEntries };
    try {
      window.localStorage.setItem(JOURNAL_KEY, JSON.stringify(payload));
    } catch (_) {}
    if (!skipCloud && state.authUI) {
      state.authUI.onJournalChanged(payload);
    }
  }

  function renderJournalModal() {
    if (!els.journalList) return;
    const t = tr();
    const list = state.journalEntries;

    let wins = 0;
    let losses = 0;
    let rrSum = 0;
    let rrCnt = 0;
    let netPl = 0;
    for (let i = 0; i < list.length; i += 1) {
      const e = list[i];
      if (e.status === "win") wins += 1;
      else if (e.status === "loss") losses += 1;
      if (e.status !== "open") netPl += Number(e.pnl) || 0;
      if (e.target > 0 && e.stop > 0) {
        const risk = Math.abs(e.entry - e.stop);
        if (risk > 1e-6) {
          rrSum += Math.abs(e.target - e.entry) / risk;
          rrCnt += 1;
        }
      }
    }

    if (els.jKpiTotal) els.jKpiTotal.textContent = String(list.length);
    if (els.jKpiWinrate) {
      const closed = wins + losses;
      els.jKpiWinrate.textContent = closed > 0 ? (Math.round((wins / closed) * 100) + "%") : "—";
    }
    if (els.jKpiAvgrr) els.jKpiAvgrr.textContent = rrCnt > 0 ? (rrSum / rrCnt).toFixed(2) : "—";
    if (els.jKpiNetpl) {
      els.jKpiNetpl.textContent = (netPl > 0 ? "+" : "") + Math.round(netPl).toLocaleString("en-US");
      els.jKpiNetpl.className = "num " + (netPl > 0 ? "c-up" : (netPl < 0 ? "c-down" : ""));
    }

    clearNode(els.journalList);
    if (!list.length) {
      const empty = document.createElement("p");
      empty.className = "empty-cell";
      empty.textContent = t.journalEmpty || "No trades yet.";
      els.journalList.appendChild(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    for (let i = 0; i < list.length; i += 1) {
      const e = list[i];
      const row = document.createElement("div");
      row.className = "j-row";

      const main = document.createElement("div");
      main.className = "j-row-main";
      const title = document.createElement("div");
      title.className = "j-row-title";

      const symBtn = document.createElement("button");
      symBtn.type = "button";
      symBtn.className = "link-btn";
      symBtn.textContent = e.symbol;
      symBtn.addEventListener("click", function () {
        closeJournalModal();
        jumpToSymbol(e.symbol);
      });
      title.appendChild(symBtn);

      const dirTag = document.createElement("span");
      dirTag.className = "status-tag " + (e.dir === "long" ? "status-breakout" : "status-forming");
      dirTag.textContent = e.dir === "long" ? (t.journalDirLong || "Long") : (t.journalDirShort || "Short");
      title.appendChild(dirTag);

      const pnlSpan = document.createElement("span");
      pnlSpan.className = "num " + (e.pnl > 0 ? "c-up" : (e.pnl < 0 ? "c-down" : "c-neutral"));
      pnlSpan.textContent = e.pnl !== 0 ? ((e.pnl > 0 ? "+" : "") + Math.round(e.pnl).toLocaleString("en-US")) : "";
      title.appendChild(pnlSpan);
      main.appendChild(title);

      const meta = document.createElement("div");
      meta.className = "j-row-meta num";
      const bits = [e.date, (t.journalEntryLbl || "Entry") + " " + fmtNum(e.entry)];
      if (e.target > 0) bits.push((t.journalTargetLbl || "TP") + " " + fmtNum(e.target));
      if (e.stop > 0) bits.push((t.journalStopLbl || "SL") + " " + fmtNum(e.stop));
      if (e.qty > 0) bits.push((t.journalQtyLbl || "Qty") + " " + e.qty);
      if (e.note) bits.push(e.note);
      meta.textContent = bits.join(" · ");
      main.appendChild(meta);
      row.appendChild(main);

      const actions = document.createElement("div");
      actions.className = "j-row-actions";

      const stSel = document.createElement("select");
      stSel.className = "mini-select";
      const opts = [
        ["open", t.journalStatusOpen || "Open"],
        ["win", t.journalStatusWin || "Win"],
        ["loss", t.journalStatusLoss || "Loss"],
        ["be", t.journalStatusBe || "BE"],
      ];
      for (let k = 0; k < opts.length; k += 1) {
        const o = document.createElement("option");
        o.value = opts[k][0];
        o.textContent = opts[k][1];
        stSel.appendChild(o);
      }
      stSel.value = e.status;
      stSel.addEventListener("change", function () {
        e.status = stSel.value;
        if (e.qty > 0) {
          if (e.status === "win" && e.target > 0 && e.pnl <= 0) {
            e.pnl = Number((Math.abs(e.target - e.entry) * e.qty).toFixed(2));
          } else if (e.status === "loss" && e.stop > 0 && e.pnl >= 0) {
            e.pnl = Number((-Math.abs(e.entry - e.stop) * e.qty).toFixed(2));
          } else if (e.status === "be") {
            e.pnl = 0;
          }
        }
        saveJournal();
        renderJournalModal();
      });
      actions.appendChild(stSel);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "mini-btn danger";
      delBtn.textContent = t.deleteBtn || "Delete";
      delBtn.addEventListener("click", function () {
        state.journalEntries = state.journalEntries.filter(function (x) { return x.id !== e.id; });
        saveJournal();
        renderJournalModal();
      });
      actions.appendChild(delBtn);

      row.appendChild(actions);
      frag.appendChild(row);
    }
    els.journalList.appendChild(frag);
  }

  function openJournalModal(prefill) {
    if (!els.journalModalBackdrop) return;
    closeAllDropdowns(null);
    const p = prefill || {};
    if (els.jfSymbol) els.jfSymbol.value = p.symbol || (state.selectedItem ? state.selectedItem.s : "");
    if (els.jfDir) els.jfDir.value = p.dir === "short" ? "short" : "long";
    if (els.jfStatus) els.jfStatus.value = p.status || "open";
    if (els.jfEntry) els.jfEntry.value = p.entry ? String(p.entry) : (state.selectedItem && state.selectedItem.lp ? String(state.selectedItem.lp) : "");
    if (els.jfTarget) els.jfTarget.value = p.target ? String(p.target) : "";
    if (els.jfStop) els.jfStop.value = p.stop ? String(p.stop) : "";
    if (els.jfQty) els.jfQty.value = p.qty ? String(p.qty) : "";
    if (els.jfPnl) els.jfPnl.value = p.pnl !== undefined ? String(p.pnl) : "";
    if (els.jfNote) els.jfNote.value = p.note || "";
    renderJournalModal();
    els.journalModalBackdrop.classList.remove("hidden");
  }

  function closeJournalModal() {
    if (els.journalModalBackdrop) els.journalModalBackdrop.classList.add("hidden");
  }

  function prefillJournalFromPosition() {
    const activeDm = getActiveDrawingManager();
    const sel = activeDm ? activeDm.getSelected() : null;
    if (!sel || (sel.type !== "long_pos" && sel.type !== "short_pos") || !Array.isArray(sel.points) || sel.points.length < 3) {
      openJournalModal(null);
      return;
    }
    const sizing = computePositionSizing(sel);
    if (!sizing) {
      openJournalModal(null);
      return;
    }
    openJournalModal({
      symbol: getActivePaneSymbol(),
      dir: sizing.isShort ? "short" : "long",
      status: "open",
      entry: Number(sizing.entry.toFixed(3)),
      target: Number(sizing.target.toFixed(3)),
      stop: Number(sizing.stop.toFixed(3)),
      qty: sizing.qty,
      pnl: 0,
      note: "",
    });
  }

  function exportJournalCsv() {
    if (!state.journalEntries.length) return;
    const cell = (window.ZGFormat && window.ZGFormat.csvCell) || function (v, isNum) {
      if (v === null || v === undefined || v === "") return "";
      if (isNum && typeof v === "number" && Number.isFinite(v)) return String(v);
      let s = String(v);
      if (/^[\t\r\n ]*[=+\-@]/.test(s) || /^[\t\r]/.test(s)) s = "'" + s;
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const rows = [["Date", "Symbol", "Direction", "Status", "Entry", "Target", "Stop", "Qty", "PnL", "Note"]];
    for (let i = 0; i < state.journalEntries.length; i += 1) {
      const e = state.journalEntries[i];
      rows.push([
        cell(e.date, false),
        cell(e.symbol, false),
        cell(e.dir, false),
        cell(e.status, false),
        cell(e.entry, true),
        cell(e.target, true),
        cell(e.stop, true),
        cell(e.qty, true),
        cell(e.pnl, true),
        cell(e.note || "", false),
      ]);
    }
    const csv = "\uFEFF" + rows.map(function (r) { return r.join(","); }).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "zerogreed_trade_journal.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function getDataUrl(relPath) {
    const cfg = window.ZEROGREED_CONFIG;
    const base = cfg && typeof cfg.dataBaseUrl === "string" && cfg.dataBaseUrl.trim()
      ? cfg.dataBaseUrl.trim().replace(/\/+$/, "")
      : "https://zerogreed-alerts.zerogreed.workers.dev/data";
    return base + "/" + String(relPath || "").replace(/^\/+/, "");
  }

  function stopAllLiveFeeds() {
    if (state.liveFeed) state.liveFeed.stop();
    if (state.usLiveFeed) state.usLiveFeed.stop();
    if (state.saudiLiveFeed) state.saudiLiveFeed.stop();
  }

  function getLiveFeedFor(symbol, market) {
    const sym = String(symbol || "").trim().toUpperCase();
    if (!sym) return null;
    if (state.liveFeed && (!market || market === "crypto") && state.liveFeed.supports(sym)) {
      return state.liveFeed;
    }
    let mkt = market || "";
    if (!mkt) {
      const found = state.allSymbolItems.find(function (it) { return it.s === sym; });
      if (found) mkt = found.m;
    }
    if ((mkt === "us" || mkt === "global") && state.usLiveFeed && state.usLiveFeed.supports(sym, mkt)) {
      return state.usLiveFeed;
    }
    if ((mkt === "saudi" || (!mkt && /^\d{4,6}$/.test(sym))) && state.saudiLiveFeed && state.saudiLiveFeed.supports(sym, "saudi")) {
      return state.saudiLiveFeed;
    }
    return null;
  }

  async function renderChart(item) {
    if (!item) return;
    exitReplayMode(true);
    const renderToken = (state.renderSeq += 1);
    stopAllLiveFeeds();
    if (els.liveBadge) els.liveBadge.classList.add("hidden");

    const activeLiveFeed = getLiveFeedFor(item.s, item.m);
    const isLiveAsset = Boolean(activeLiveFeed);
    if (!isLiveAsset && CRYPTO_INTRADAY_TFS.has(state.chartTf)) {
      state.chartTf = item.tf || "1d";
    }
    const activeTf = isLiveAsset && item.isFreeAsset ? state.chartTf : item.tf;
    const macroSpanMain = MACRO_TF_MONTHS[activeTf] || 0;
    const useLiveForTf = isLiveAsset;
    const isSaudiLiveMain = activeLiveFeed === state.saudiLiveFeed;
    const liveFetchTf = macroSpanMain && !isSaudiLiveMain ? "1mo" : activeTf;
    syncTopTfButtons(activeTf, isLiveAsset);
    updateDetails(Object.assign({}, item, { tf: activeTf }));
    updateShareUrl(Object.assign({}, item, { tf: activeTf }));
    ensureChart();
    if (!state.chart || !state.candleSeries) return;

    clearPatternOverlays();

    let candles = [];
    let isIntraday = false;
    let usingBinance = false;
    let initialMarketOpen = false;
    let quoteSource = "history";

    if (useLiveForTf) {
      try {
        const res = await activeLiveFeed.fetchKlines(item.s, liveFetchTf);
        quoteSource = res.source || (activeLiveFeed === state.liveFeed ? "binance" : "chart");
        candles = res.candles;
        isIntraday = !macroSpanMain && res.isIntraday;
        usingBinance = !macroSpanMain || activeLiveFeed !== state.liveFeed;
        initialMarketOpen = res.marketOpen !== false;
        // Prepend static history ONLY when the live feed didn't already return full history (e.g. Yahoo/Alpaca fallback)
        if (!isIntraday && !res.fullHistory && candles.length && (liveFetchTf === "1d" || liveFetchTf === "1wk" || liveFetchTf === "1mo")) {
          try {
            const histKey = item.s + "_" + liveFetchTf;
            const hist = await fetchCandles(histKey);
            if (hist.length) {
              const firstLive = String(candles[0].time);
              const earlier = [];
              for (let i = 0; i < hist.length; i += 1) {
                if (String(hist[i].time) < firstLive) earlier.push(hist[i]);
              }
              if (earlier.length) {
                const pf = Number(res.preFactor) || 1;
                if (pf > 0 && Math.abs(Math.log(pf)) > 0.02) {
                  const seam = candles[0].open / earlier[earlier.length - 1].close;
                  if (seam > 0 && Math.abs(Math.log(seam / pf)) < Math.abs(Math.log(seam)) * 0.6) {
                    for (let k = 0; k < earlier.length; k += 1) {
                      const b = earlier[k];
                      earlier[k] = {
                        time: b.time,
                        open: Number((b.open * pf).toFixed(4)),
                        high: Number((b.high * pf).toFixed(4)),
                        low: Number((b.low * pf).toFixed(4)),
                        close: Number((b.close * pf).toFixed(4)),
                        volume: b.volume > 0 ? Math.round(b.volume / pf) : 0,
                      };
                    }
                  }
                }
                candles = earlier.concat(candles);
                if (/^\d{4,6}$/.test(String(item && item.s || "")) && window.ZGFormat && typeof window.ZGFormat.repairSaudiCorporateActionJumps === "function") {
                  candles = window.ZGFormat.repairSaudiCorporateActionJumps(candles, liveFetchTf === "1mo");
                }
              }
            }
          } catch (_) {}
        }
        if (macroSpanMain && (liveFetchTf === "1mo" || !res.fullHistory) && candles.length) {
          candles = window.ZGFormat
            ? window.ZGFormat.aggregateMonthlyCandles(candles, macroSpanMain)
            : aggregateMonthlyCandles(candles, macroSpanMain);
        }
      } catch (_) {
        // Fallback to static JSON if live feed is unreachable
      }
    }

    if (!candles.length) {
      try {
        // Do not label daily candles as intraday if the requested feed is unavailable.
        if (CRYPTO_INTRADAY_TFS.has(activeTf)) throw new Error("Intraday unavailable");
        const fallbackKey = item.s + "_" + activeTf;
        candles = await fetchCandles(fallbackKey);
      } catch (_) {
        if (renderToken !== state.renderSeq || state.selectedId !== item.id) return;
        state.currentCandles = [];
        state.candleSeries.setData([]);
        if (state.volumeSeries) state.volumeSeries.setData([]);
        clearIndicatorOverlays();
        updateHistorySpan([]);
        els.chartOhlc.textContent = state.lang === "en" ? "Timeframe unavailable. Try again." : "تعذّر تحميل هذا الفاصل. أعد المحاولة.";
        return;
      }
    }

    if (renderToken !== state.renderSeq || state.selectedId !== item.id) return;
    clearPatternOverlays();
    if (activeTf === "1d" && candles.length) {
      const before = candles;
      candles = quoteBook.reconcile(item.s, candles, !usingBinance);
      if (candles === before) {
        const quote = window.ZGQuotes.dailyQuote(item.s, candles, quoteSource);
        if (quoteBook.accept(quote, usingBinance ? "chart" : "history")) syncQuotes();
      }
    }
    state.currentCandles = candles;
    const curOpts = chartThemeOptions();
    state.chart.applyOptions({
      timeScale: {
        timeVisible: isIntraday,
        secondsVisible: false,
        rightOffset: state.chartSettings.rightOffset,
        barSpacing: state.chartSettings.barSpacing,
        minBarSpacing: 0.03,
      },
    });
    syncMainWatermark();
    if (!isIntraday) prefetchSymbolTimeframes(item.s, activeTf);

    if (!candles.length) {
      state.candleSeries.setData([]);
      renderIndicators([]);
      updateHistorySpan([]);
      if (state.drawingManager) state.drawingManager.setContext(item.s + "_" + activeTf, []);
      return;
    }

    updateHistorySpan(candles);
    syncRangeButtons("");

    const validDates = new Set();
    for (let i = 0; i < candles.length; i += 1) validDates.add(candles[i].time);
    const firstDate = candles[0].time;
    const lastDate = candles[candles.length - 1].time;
    const lastBar = candles[candles.length - 1];

    const csLegend = state.chartSettings;
    let ohlcText = "O " + fmtNum(lastBar.open) + "   H " + fmtNum(lastBar.high) + "   L " + fmtNum(lastBar.low) + "   C " + fmtNum(lastBar.close);
    if (csLegend.showBarChange !== false && candles.length >= 2) {
      const prevClose = candles[candles.length - 2].close;
      if (prevClose > 0) {
        const diff = lastBar.close - prevClose;
        const pct = (diff / prevClose) * 100;
        const sg = diff >= 0 ? "+" : "";
        ohlcText += "   " + sg + fmtNum(diff) + " (" + sg + pct.toFixed(2) + "%)";
      }
    }
    if (csLegend.showVolLegend !== false && lastBar.volume > 0) {
      const lv = lastBar.volume;
      const vStr = lv >= 1e9 ? (lv / 1e9).toFixed(2) + "B" : lv >= 1e6 ? (lv / 1e6).toFixed(2) + "M" : lv >= 1e3 ? (lv / 1e3).toFixed(1) + "K" : String(Math.round(lv));
      ohlcText += "   Vol " + vStr;
    }
    els.chartOhlc.textContent = ohlcText;

    showDailyQuote(item);

    // Always auto-fit the price axis cleanly when loading a new symbol/timeframe so the chart never disappears off-screen
    try { state.chart.priceScale("right").applyOptions({ autoScale: true }); } catch (_) {}

    state.candleSeries.setData(formatMainSeriesData(candles));

    const allowPatternDraw = state.showAutoLines && state.wlTab === "patterns" && !item.isFreeAsset && !isIntraday;
    const autoZones = (allowPatternDraw && Array.isArray(item.zn) && item.zn.length)
      ? item.zn.map(function (z) {
          if (!z || typeof z !== "object") return z;
          const sd = resolvePatternDate(z.sd, candles, validDates, activeTf) || z.sd;
          const ed = resolvePatternDate(z.ed, candles, validDates, activeTf) || z.ed;
          return Object.assign({}, z, { sd: sd, ed: ed });
        })
      : [];
    const autoTouchpoints = [];

    if (allowPatternDraw) {
      const lines = (!autoZones.length && Array.isArray(item.ln)) ? item.ln : [];
      for (let i = 0; i < lines.length; i += 1) {
        const pair = lines[i];
        if (!Array.isArray(pair) || pair.length < 2) continue;
        const kind = String(pair[0]);
        const pts = Array.isArray(pair[1]) ? pair[1] : [];
        const seriesPts = [];
        for (let j = 0; j < pts.length; j += 1) {
          const pt = pts[j];
          if (!Array.isArray(pt) || pt.length < 2) continue;
          const dt = resolvePatternDate(pt[0], candles, validDates, activeTf);
          const v = Number(pt[1]);
          if (!dt || !Number.isFinite(v)) continue;
          if (seriesPts.length && seriesPts[seriesPts.length - 1].time === dt) continue;
          seriesPts.push({ time: dt, value: v });
        }
        if (seriesPts.length < 2) continue;
        const st = lineStyle(kind);
        const ls = window.ZGChart.addSeries(state.chart, "line", {
          color: st.color,
          lineWidth: st.lineWidth,
          lineStyle: st.lineStyle,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        });
        ls.setData(seriesPts);
        state.overlaySeries.push(ls);
      }

      if (!autoZones.length && Array.isArray(item.tp) && item.tp.length) {
        for (let i = 0; i < item.tp.length; i += 1) {
          const tp = item.tp[i];
          if (!Array.isArray(tp) || tp.length < 3) continue;
          const dt = resolvePatternDate(tp[0], candles, validDates, activeTf);
          const v = Number(tp[1]);
          if (dt && Number.isFinite(v)) autoTouchpoints.push([dt, v, String(tp[2])]);
        }
      }

      const dark = state.theme === "dark";
      if (typeof item.tg === "number" && Number.isFinite(item.tg)) {
        state.priceLines.push(
          state.candleSeries.createPriceLine({
            price: item.tg,
            color: dark ? "#26a69a" : "#0f7b55",
            lineWidth: 1,
            lineStyle: 3,
            axisLabelVisible: true,
            title: "",
          })
        );
      }
      if (typeof item.sl === "number" && Number.isFinite(item.sl)) {
        state.priceLines.push(
          state.candleSeries.createPriceLine({
            price: item.sl,
            color: dark ? "#ef5350" : "#c92a2a",
            lineWidth: 1,
            lineStyle: 3,
            axisLabelVisible: true,
            title: "",
          })
        );
      }
    }

    renderIndicators(candles);
    renderCompareOverlays(candles, activeTf);
    if (!item.isFreeAsset && item.sd && candles.length > 10) {
      const ro = state.chartSettings.rightOffset;
      const defaultSpan = activeTf === "1mo" ? 160 : (activeTf === "1wk" ? 160 : 140);
      let startIdx = Math.max(0, candles.length - Math.min(candles.length, defaultSpan));
      for (let i = 0; i < candles.length; i += 1) {
        if (String(candles[i].time) >= String(item.sd)) {
          startIdx = Math.min(startIdx, Math.max(0, i - 14));
          break;
        }
      }
      state.chart.timeScale().setVisibleLogicalRange({
        from: Math.max(-2, startIdx),
        to: candles.length - 1 + ro,
      });
      fitChartPriceScale(state.chart, true);
    } else {
      applyPreferredScale(state.chart, candles.length, false);
    }
    const range = state.chart.timeScale().getVisibleLogicalRange();
    syncSubChartsRange(state.chart, range);

    const activeKey = item.s + "_" + activeTf;
    state.activeChartKey = activeKey;
    if (state.drawingManager) {
      state.drawingManager.setContext(activeKey, candles);
      state.drawingManager.setAutoZones(autoZones);
      if (typeof state.drawingManager.setAutoTouchpoints === "function") {
        state.drawingManager.setAutoTouchpoints(autoTouchpoints);
      }
      syncChartPriceAlerts();
    }
    if (state.authUI) {
      state.authUI.onChartKeyLoaded(activeKey);
    }
    if (state.ownerAnalytics && item && item.s) {
      state.ownerAnalytics.trackNavigation({
        viewMode: state.workspaceMode || "chart",
        symbol: item.s,
        market: item.m || "",
        timeframe: activeTf || "1d",
        tab: state.wlTab || "",
      });
    }
    refreshMultiCharts(false);

    if (isLiveAsset && usingBinance) {
      const liveItemId = item.id;
      const dark = state.theme === "dark";
      const upVolCol = dark ? "rgba(38, 166, 154, 0.34)" : "rgba(15, 123, 85, 0.28)";
      const dnVolCol = dark ? "rgba(239, 83, 80, 0.34)" : "rgba(201, 42, 42, 0.28)";
      if (els.liveBadge && initialMarketOpen) els.liveBadge.classList.remove("hidden");
      let lastIndRefreshMs = 0;

      activeLiveFeed.subscribe(item.s, activeTf, {
        onStatus: function (st) {
          if (state.selectedId !== liveItemId || !els.liveBadge) return;
          els.liveBadge.classList.toggle("hidden", st !== "live");
        },
        onBar: function (bar) {
          if (state.selectedId !== liveItemId || !state.candleSeries || !bar) return;
          const arr = state.currentCandles;
          if (!arr || !arr.length) return;
          const prevLast = arr[arr.length - 1];
          // Strict monotonic time guard — never feed out-of-order bars into LightweightCharts
          if (typeof prevLast.time === "number" && typeof bar.time === "number") {
            if (bar.time < prevLast.time) return;
          } else if (String(bar.time) < String(prevLast.time)) {
            return;
          }

          let isNewBar = false;
          if (prevLast.time === bar.time) {
            arr[arr.length - 1] = bar;
          } else {
            arr.push(bar);
            isNewBar = true;
          }

          if (state.activeSeriesType === "heikin_ashi" || state.indicators.sd_nawaf) {
            const formatted = formatMainSeriesData(arr);
            if (formatted.length) {
              try { state.candleSeries.update(formatted[formatted.length - 1]); } catch (_) {
                state.candleSeries.setData(formatted);
              }
            }
          } else {
            try { state.candleSeries.update(formatMainSeriesBar(bar)); } catch (_) {
              state.candleSeries.setData(formatMainSeriesData(arr));
            }
          }

          if (state.volumeSeries && state.indicators.volume) {
            try {
              state.volumeSeries.update({
                time: bar.time,
                value: bar.volume,
                color: bar.close >= bar.open ? upVolCol : dnVolCol,
              });
            } catch (_) {}
          }

          if (activeTf === "1d" && quoteBook.accept(window.ZGQuotes.dailyQuote(item.s, arr, quoteSource), "chart")) {
            syncQuotes();
          }
          const csL = state.chartSettings;
          let liveOhlc = "O " + fmtNum(bar.open) + "   H " + fmtNum(bar.high) + "   L " + fmtNum(bar.low) + "   C " + fmtNum(bar.close);
          if (arr.length >= 2) {
            const prev = arr[arr.length - 2].close;
            if (prev > 0) {
              const diff = bar.close - prev;
              const pct = (diff / prev) * 100;
              if (csL.showBarChange !== false) {
                const sg = diff >= 0 ? "+" : "";
                liveOhlc += "   " + sg + fmtNum(diff) + " (" + sg + pct.toFixed(2) + "%)";
              }
            }
          }
          if (csL.showVolLegend !== false && bar.volume > 0) {
            const lv = bar.volume;
            const vStr = lv >= 1e9 ? (lv / 1e9).toFixed(2) + "B" : lv >= 1e6 ? (lv / 1e6).toFixed(2) + "M" : lv >= 1e3 ? (lv / 1e3).toFixed(1) + "K" : String(Math.round(lv));
            liveOhlc += "   Vol " + vStr;
          }
          els.chartOhlc.textContent = liveOhlc;

          const nowMs = Date.now();
          if (isNewBar || nowMs - lastIndRefreshMs > 5000) {
            lastIndRefreshMs = nowMs;
            if (isNewBar) updateHistorySpan(arr);
            renderIndicators(arr);
          }
          if (state.drawingManager) state.drawingManager.requestRender();
        },
      }, candles[candles.length - 1]);
    }
  }

  function exportChartPNG() {
    if (!state.chart || !state.selectedItem) return;
    const mainShot = state.chart.takeScreenshot();
    if (!mainShot || !mainShot.width || !mainShot.height) return;

    const rsiShot = state.indicators.rsi && state.rsiChart ? state.rsiChart.takeScreenshot() : null;
    const macdShot = state.indicators.macd && state.macdChart ? state.macdChart.takeScreenshot() : null;
    const stochShot = state.indicators.stoch && state.stochChart ? state.stochChart.takeScreenshot() : null;
    const atrShot = state.indicators.atr && state.atrChart ? state.atrChart.takeScreenshot() : null;

    const dark = state.theme === "dark";
    const bgCol = state.chartSettings.useCustomBg ? state.chartSettings.bgColor : (dark ? "#0b1019" : "#ffffff");
    const headBg = dark ? "#131722" : "#f7f8fa";
    const borderCol = dark ? "#222b3e" : "#dbe2ec";
    const textStrong = dark ? "#eef0f4" : "#0d1015";
    const textMuted = dark ? "#868c9a" : "#606975";
    const fontBase = '"IBM Plex Sans Arabic", "Inter", Tahoma, "Segoe UI", Arial, sans-serif';

    const gridEl = els.multiChartGrid;
    const mainBoxRect = els.chartBox ? els.chartBox.getBoundingClientRect() : null;
    const scale = (mainBoxRect && mainBoxRect.width > 0)
      ? Math.max(1, Math.min(3, mainShot.width / mainBoxRect.width))
      : (window.devicePixelRatio || 1);

    const visiblePanes = [];
    for (let i = 1; i <= 3; i += 1) {
      const p = state.mcPanes[i];
      if (p && p.el && !p.el.classList.contains("hidden") && p.chart && p.bodyEl) {
        try {
          const shot = p.chart.takeScreenshot();
          if (shot && shot.width > 0 && shot.height > 0) {
            visiblePanes.push({ pane: p, shot: shot });
          }
        } catch (_) {}
      }
    }

    const isSplit = state.layoutCount > 1 && visiblePanes.length > 0 && gridEl && mainBoxRect;
    const gridRect = isSplit ? gridEl.getBoundingClientRect() : null;
    const headerH = Math.round(36 * scale);

    const gridW = isSplit ? Math.round(gridRect.width * scale) : mainShot.width;
    const gridH = isSplit ? Math.round(gridRect.height * scale) : mainShot.height;
    const subShots = [
      rsiShot ? { shot: rsiShot, box: els.rsiBox, tag: els.rsiPaneTag ? els.rsiPaneTag.textContent : "RSI" } : null,
      macdShot ? { shot: macdShot, box: els.macdBox, tag: els.macdPaneTag ? els.macdPaneTag.textContent : "MACD" } : null,
      stochShot ? { shot: stochShot, box: els.stochBox, tag: els.stochPaneTag ? els.stochPaneTag.textContent : "Stoch" } : null,
      atrShot ? { shot: atrShot, box: els.atrBox, tag: els.atrPaneTag ? els.atrPaneTag.textContent : "ATR" } : null,
    ].filter(Boolean);

    let subTotalH = 0;
    if (!isSplit) {
      for (let i = 0; i < subShots.length; i += 1) subTotalH += subShots[i].shot.height;
    }

    const totalW = Math.max(gridW, mainShot.width);
    const totalH = headerH + gridH + subTotalH;

    const out = document.createElement("canvas");
    out.width = totalW;
    out.height = totalH;
    const ctx = out.getContext("2d");

    ctx.fillStyle = bgCol;
    ctx.fillRect(0, 0, totalW, totalH);

    // Top banner bar
    ctx.fillStyle = headBg;
    ctx.fillRect(0, 0, totalW, headerH);
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = Math.max(1, scale);
    ctx.beginPath();
    ctx.moveTo(0, headerH - 0.5);
    ctx.lineTo(totalW, headerH - 0.5);
    ctx.stroke();

    ctx.fillStyle = textStrong;
    ctx.font = "700 " + Math.round(13.5 * scale) + "px " + fontBase;
    ctx.textBaseline = "middle";
    ctx.direction = "ltr";
    ctx.textAlign = "left";
    const headlineTxt = (els.chartHeadline && els.chartHeadline.textContent) || state.selectedItem.s;
    ctx.fillText(headlineTxt, Math.round(14 * scale), headerH / 2);

    ctx.fillStyle = textMuted;
    ctx.font = "600 " + Math.round(12 * scale) + "px " + fontBase;
    ctx.textAlign = "right";
    ctx.fillText(tr().brand, totalW - Math.round(14 * scale), headerH / 2);

    // Helper to paint drawing/strategy canvas overlay cleanly on top of a chart pane
    const drawOverlayCanvas = function (dm, dx, dy, dw, dh) {
      if (!dm) return;
      const dc = dm.getCanvas();
      if (!dc || !dc.width || !dc.height) return;
      ctx.drawImage(dc, dx, dy, dw, dh);
    };

    const drawNestedSubShot = function (shot, boxEl, tagTxt) {
      if (!shot || !boxEl || !gridRect) return;
      const sr = boxEl.getBoundingClientRect();
      if (!(sr.width > 10 && sr.height > 10)) return;
      const sx = Math.round((sr.left - gridRect.left) * scale);
      const sy = headerH + Math.round((sr.top - gridRect.top) * scale);
      const sw = Math.round(sr.width * scale);
      const sh = Math.round(sr.height * scale);
      ctx.drawImage(shot, sx, sy, sw, sh);
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = Math.max(1, scale);
      ctx.beginPath();
      ctx.moveTo(sx, sy + 0.5);
      ctx.lineTo(sx + sw, sy + 0.5);
      ctx.stroke();
      if (tagTxt) {
        ctx.font = "600 " + Math.round(10 * scale) + "px " + fontBase;
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillStyle = textMuted;
        ctx.fillText(tagTxt, sx + Math.round(8 * scale), sy + Math.round(4 * scale));
      }
    };

    if (!isSplit) {
      ctx.drawImage(mainShot, 0, headerH);
      drawOverlayCanvas(state.drawingManager, 0, headerH, mainShot.width, mainShot.height);
    } else {
      // 1) Main chart pane (pane 0) + its own nested sub-charts at exact on-screen coordinates
      const mainPaneRect = els.mainChartPane ? els.mainChartPane.getBoundingClientRect() : mainBoxRect;
      const mx = Math.round((mainBoxRect.left - gridRect.left) * scale);
      const my = headerH + Math.round((mainBoxRect.top - gridRect.top) * scale);
      const mw = Math.round(mainBoxRect.width * scale);
      const mh = Math.round(mainBoxRect.height * scale);
      ctx.drawImage(mainShot, mx, my, mw, mh);
      drawOverlayCanvas(state.drawingManager, mx, my, mw, mh);

      for (let i = 0; i < subShots.length; i += 1) {
        drawNestedSubShot(subShots[i].shot, subShots[i].box, subShots[i].tag);
      }

      // Draw crisp pane border + timeframe/OHLC label on main pane
      const mpx = Math.round((mainPaneRect.left - gridRect.left) * scale);
      const mpy = headerH + Math.round((mainPaneRect.top - gridRect.top) * scale);
      const mpw = Math.round(mainPaneRect.width * scale);
      const mph = Math.round(mainPaneRect.height * scale);
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = Math.max(1, scale);
      ctx.strokeRect(mpx + 0.5, mpy + 0.5, mpw - 1, mph - 1);

      const mainTfTxt = tfLabel(state.selectedItem.tf || state.chartTf || "1d");
      const padX = Math.round(10 * scale);
      const padY = Math.round(14 * scale);
      ctx.font = "700 " + Math.round(11.5 * scale) + "px " + fontBase;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = dark ? "#60a5fa" : "#2563eb";
      ctx.fillText(mainTfTxt, mpx + padX, mpy + padY);
      if (els.chartOhlc && els.chartOhlc.textContent) {
        const tfW = ctx.measureText(mainTfTxt).width;
        ctx.font = "500 " + Math.round(10.5 * scale) + "px " + fontBase;
        ctx.fillStyle = textMuted;
        ctx.fillText(els.chartOhlc.textContent, mpx + padX + tfW + Math.round(10 * scale), mpy + padY);
      }

      // 2) Secondary split panes (1..3) + each pane's own sub-charts at exact on-screen coordinates
      for (let i = 0; i < visiblePanes.length; i += 1) {
        const p = visiblePanes[i].pane;
        const shot = visiblePanes[i].shot;
        const pRect = p.el.getBoundingClientRect();
        const bRect = p.bodyEl.getBoundingClientRect();
        const px = Math.round((pRect.left - gridRect.left) * scale);
        const py = headerH + Math.round((pRect.top - gridRect.top) * scale);
        const pw = Math.round(pRect.width * scale);
        const ph = Math.round(pRect.height * scale);
        const bx = Math.round((bRect.left - gridRect.left) * scale);
        const by = headerH + Math.round((bRect.top - gridRect.top) * scale);
        const bw = Math.round(bRect.width * scale);
        const bh = Math.round(bRect.height * scale);

        // Secondary pane header bar
        const paneHeadH = Math.max(0, by - py);
        if (paneHeadH > 0) {
          ctx.fillStyle = headBg;
          ctx.fillRect(px, py, pw, paneHeadH);
          ctx.strokeStyle = borderCol;
          ctx.lineWidth = Math.max(1, scale);
          ctx.beginPath();
          ctx.moveTo(px, by - 0.5);
          ctx.lineTo(px + pw, by - 0.5);
          ctx.stroke();

          const tfTxt = (p.symEl && p.symEl.textContent) || tfLabel(p.tf);
          const symDiff = p.symbol && state.selectedItem && p.symbol !== state.selectedItem.s ? (" · " + p.symbol) : "";
          ctx.font = "700 " + Math.round(11.5 * scale) + "px " + fontBase;
          ctx.textBaseline = "middle";
          ctx.textAlign = "left";
          ctx.fillStyle = dark ? "#60a5fa" : "#2563eb";
          ctx.fillText(tfTxt + symDiff, px + padX, py + paneHeadH / 2);

          if (p.priceEl && p.priceEl.textContent) {
            const isUp = p.priceEl.classList.contains("c-up");
            const isDn = p.priceEl.classList.contains("c-down");
            ctx.font = "600 " + Math.round(11 * scale) + "px " + fontBase;
            ctx.textAlign = "right";
            ctx.fillStyle = isUp ? (dark ? "#22d3aa" : "#0f7b55") : (isDn ? (dark ? "#f05454" : "#c92a2a") : textMuted);
            ctx.fillText(p.priceEl.textContent, px + pw - padX, py + paneHeadH / 2);
          }
        }

        // Secondary pane chart + its drawings/strategy overlay
        ctx.drawImage(shot, bx, by, bw, bh);
        drawOverlayCanvas(p.drawingManager, bx, by, bw, bh);

        // Secondary pane's own nested RSI/MACD/Stoch/ATR sub-charts
        if (p.subCharts) {
          for (let k = 0; k < SUB_PANE_KINDS.length; k += 1) {
            const kind = SUB_PANE_KINDS[k];
            const sc = p.subCharts[kind];
            if (!sc || !sc.chart || !sc.wrap || sc.wrap.classList.contains("hidden") || !state.indicators[kind]) continue;
            try {
              const pSubShot = sc.chart.takeScreenshot();
              drawNestedSubShot(pSubShot, sc.box, sc.tag ? sc.tag.textContent : kind.toUpperCase());
            } catch (_) {}
          }
        }

        // Crisp pane border
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = Math.max(1, scale);
        ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
      }
    }

    // 3) Full-width sub-indicator panes (single-chart mode only; split panes already drew their own nested sub-charts)
    if (!isSplit) {
      let y = headerH + gridH;
      for (let i = 0; i < subShots.length; i += 1) {
        const sh = subShots[i].shot;
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = Math.max(1, scale);
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(totalW, y + 0.5);
        ctx.stroke();
        ctx.drawImage(sh, 0, y, totalW, sh.height);
        if (subShots[i].tag) {
          ctx.font = "600 " + Math.round(10.5 * scale) + "px " + fontBase;
          ctx.textAlign = "left";
          ctx.textBaseline = "top";
          ctx.fillStyle = textMuted;
          ctx.fillText(subShots[i].tag, Math.round(10 * scale), y + Math.round(6 * scale));
        }
        y += sh.height;
      }
    }

    const suffix = isSplit ? ("split" + (visiblePanes.length + 1)) : state.selectedItem.tf;
    const filename = state.selectedItem.s + "_" + suffix + "_chart.png";
    out.toBlob(function (blob) {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }, "image/png");
  }

  function updateWatchlistTitle() {
    if (!els.watchlistTitle) return;
    const t = tr();
    const customWl = getActiveCustomWatchlist();
    if (customWl) {
      els.watchlistTitle.textContent = customWl.name;
      if (els.customWlBar) els.customWlBar.classList.remove("hidden");
      if (els.customWlBarName) els.customWlBarName.textContent = customWl.name + " (" + customWl.symbols.length + ")";
      return;
    }
    if (els.customWlBar) els.customWlBar.classList.add("hidden");
    const map = {
      saudi: t.titleSaudiList,
      us: t.titleUsList,
      global_crypto: t.titleGlobalList,
      favs: t.titleFavsList,
      patterns: t.titlePatternsList,
    };
    els.watchlistTitle.textContent = map[state.wlTab] || t.watchlistTitle;
  }

  function updateMarketBreadth(items) {
    if (!els.marketBreadthBar) return;
    const seen = new Set();
    let adv = 0;
    let dec = 0;
    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      if (!it || seen.has(it.s) || typeof it.cp !== "number") continue;
      seen.add(it.s);
      if (it.cp > 0) adv += 1;
      else if (it.cp < 0) dec += 1;
    }
    const total = adv + dec;
    if (total < 2) {
      els.marketBreadthBar.classList.add("hidden");
      return;
    }
    const t = tr();
    const pct = Math.round((adv / total) * 100);
    els.marketBreadthBar.classList.remove("hidden");
    if (els.breadthAdv) els.breadthAdv.textContent = (t.breadthAdv || "Adv") + " " + adv;
    if (els.breadthPct) els.breadthPct.textContent = pct + "%";
    if (els.breadthDec) els.breadthDec.textContent = (t.breadthDec || "Dec") + " " + dec;
    if (els.breadthFill) els.breadthFill.style.width = pct + "%";
  }

  const SECTOR_PRIORITY = [
    "البنوك",
    "الطاقة",
    "الاتصالات",
    "المواد الأساسية",
    "التأمين",
    "الرعاية الصحية",
    "التقنية والبرمجيات",
    "المرافق العامة",
    "إنتاج الأغذية",
    "إدارة وتطوير العقارات",
    "الصناديق العقارية المتداولة",
    "الخدمات المالية",
    "تجزئة وتوزيع السلع",
    "السلع الرأسمالية",
    "النقل",
    "الخدمات الاستهلاكية",
    "الأدوية والتقنية الحيوية",
    "الإعلام والترفيه",
    "الخدمات التجارية والمهنية",
    "السلع طويلة الأجل",
    "مؤشرات وصناديق متداولة",
    "مؤشرات",
    "سلع",
    "كريبتو",
    "أخرى",
  ];

  function sectorRank(secKey) {
    const idx = SECTOR_PRIORITY.indexOf(secKey);
    return idx === -1 ? 999 : idx;
  }

  function getItemSectorKey(it) {
    if (it && it.sec) return it.sec;
    const symRef = it ? state.symbolByCode.get(it.s) : null;
    if (symRef && symRef.sec) return symRef.sec;
    if (it && (it.m === "global" || it.m === "crypto")) return it.ml || "أخرى";
    return "أخرى";
  }

  function getItemSectorLabel(it, secKey) {
    if (state.lang === "en") {
      if (it && it.sece) return it.sece;
      const symRef = it ? state.symbolByCode.get(it.s) : null;
      if (symRef && symRef.sece) return symRef.sece;
      if (secKey === "أخرى") return tr().sectorOther || "Other";
    }
    return secKey || tr().sectorOther || "أخرى";
  }

  function shouldGroupWatchlistBySector() {
    if (!state.groupBySector) return false;
    if (state.wlTab === "patterns") return false;
    return true;
  }

  function syncSectorGroupBtn() {
    const btn = document.getElementById("wl-group-sector-btn");
    if (!btn) return;
    const isPattern = state.wlTab === "patterns";
    btn.classList.toggle("hidden", isPattern);
    btn.classList.toggle("active-soft", Boolean(state.groupBySector));
    btn.setAttribute("aria-pressed", String(Boolean(state.groupBySector)));
  }

  function getActiveSourceList() {
    if (state.wlTab === "patterns") {
      return state.patternItems;
    }
    const customWl = getActiveCustomWatchlist();
    const customSet = customWl ? new Set(customWl.symbols) : null;
    const tfPref = (state.chartTf === "1wk" || state.chartTf === "1mo" || MACRO_TF_MONTHS[state.chartTf]) ? state.chartTf : "1d";
    const list = [];
    for (let i = 0; i < state.allSymbolItems.length; i += 1) {
      const symObj = state.allSymbolItems[i];
      if (customSet) {
        if (!customSet.has(symObj.s)) continue;
      } else {
        if (state.wlTab === "saudi" && symObj.m !== "saudi") continue;
        if (state.wlTab === "us" && symObj.m !== "us") continue;
        if (state.wlTab === "global_crypto" && symObj.m !== "global" && symObj.m !== "crypto") continue;
        if (state.wlTab === "favs" && !state.favorites.has(symObj.s)) continue;
      }
      const tf = (MACRO_TF_MONTHS[tfPref] && symObj.tfs.indexOf("1mo") !== -1)
        ? tfPref
        : (symObj.tfs.indexOf(tfPref) !== -1 ? tfPref : symObj.tfs[0]);
      if (!tf) continue;
      const id = "free_" + symObj.s + "_" + tf;
      const entry = {
        id: id,
        isFreeAsset: true,
        s: symObj.s,
        n: symObj.n,
        ne: symObj.ne || symObj.n,
        m: symObj.m,
        ml: symObj.ml,
        sec: symObj.sec || "",
        sece: symObj.sece || "",
        tf: tf,
        p: "",
        d: "neutral",
        st: "forming",
        sc: symObj.pc || 0,
        lp: symObj.lp,
        cp: symObj.cp,
        ck: symObj.s + "_" + tf,
        _q: symObj._q,
      };
      state.byId.set(id, entry);
      list.push(entry);
    }
    return list;
  }

  function applyFilters() {
    const t = tr();
    const f = state.filters;
    const q = f.search.trim().toLowerCase();
    const source = getActiveSourceList();
    const isPatternMode = state.wlTab === "patterns";

    updateWatchlistTitle();
    syncSectorGroupBtn();
    els.colSecondHead.textContent = isPatternMode ? t.colPattern : (t.colName || t.colMarket);
    updateActivePatternBar();

    const out = [];
    for (let i = 0; i < source.length; i += 1) {
      const it = source[i];
      if (isPatternMode) {
        if (f.market !== "all" && it.m !== f.market) continue;
        if (f.pattern !== "all" && it.p !== f.pattern) continue;
        if (f.patTf !== "all" && it.tf !== f.patTf) continue;
        if (f.status !== "all" && it.st !== f.status) continue;
        if (f.direction !== "all" && it.d !== f.direction) continue;
        if (f.mtfOnly && !it.mtf) continue;
      }
      if (q && it._q.indexOf(q) === -1) continue;
      out.push(it);
    }

    const key = state.sortKey;
    const dir = state.sortDir === "asc" ? 1 : -1;
    if (isPatternMode || key !== "sc") {
      out.sort(function (a, b) {
        const va = a[key];
        const vb = b[key];
        if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
        return String(va || "").localeCompare(String(vb || ""), state.lang) * dir;
      });
    }

    // When grouped by sector, order state.filtered in visual sector order so keyboard ↑↓ matches the table
    let finalList = out;
    if (shouldGroupWatchlistBySector() && out.length > 0) {
      const buckets = new Map();
      for (let i = 0; i < out.length; i += 1) {
        const it = out[i];
        const secKey = getItemSectorKey(it);
        let arr = buckets.get(secKey);
        if (!arr) {
          arr = [];
          buckets.set(secKey, arr);
        }
        arr.push(it);
      }
      const orderedKeys = Array.from(buckets.keys()).sort(function (a, b) {
        const ra = sectorRank(a);
        const rb = sectorRank(b);
        if (ra !== rb) return ra - rb;
        return a.localeCompare(b, state.lang);
      });
      finalList = [];
      for (let i = 0; i < orderedKeys.length; i += 1) {
        const arr = buckets.get(orderedKeys[i]);
        for (let j = 0; j < arr.length; j += 1) finalList.push(arr[j]);
      }
    }

    state.filtered = finalList;
    const uniqueSymbols = new Set(finalList.map(item => item.s)).size;
    els.watchlistCount.classList.toggle("pattern-total", isPatternMode);
    els.watchlistCount.textContent = isPatternMode
      ? (state.lang === "ar" ? finalList.length + " نمط · " + uniqueSymbols + " سهم"
        : finalList.length + " patterns · " + uniqueSymbols + " symbols")
      : uniqueSymbols + " " + t.stockUnit;
    updateMarketBreadth(finalList);
    renderWatchlist();

    if (finalList.length > 0) {
      const existing = finalList.find(function (x) { return x.id === state.selectedId; });
      if (existing) selectItem(existing, finalList.indexOf(existing));
      else {
        const sameSym = state.selectedItem ? finalList.find(function (x) { return x.s === state.selectedItem.s; }) : null;
        if (sameSym) selectItem(sameSym, finalList.indexOf(sameSym));
        else selectItem(finalList[0], 0);
      }
    } else if (!getActiveCustomWatchlist()) {
      state.selectedId = null;
      state.selectedItem = null;
      els.dtSymbol.textContent = "—";
      els.dtName.textContent = state.wlTab === "favs" ? t.noFavs : t.noMatches;
      els.dtPrice.textContent = "—";
      els.quoteSession.hidden = true;
      els.dtChange.textContent = "—";
      els.dtMeta.textContent = "—";
      els.dtSummary.textContent = "";
      els.chartHeadline.textContent = t.noMatches;
      els.chartOhlc.textContent = "";
      els.chartIndLegend.textContent = "";
      clearPatternOverlays();
      clearIndicatorOverlays();
      if (state.candleSeries) state.candleSeries.setData([]);
      if (state.drawingManager) {
        state.drawingManager.setContext("", []);
        state.drawingManager.setAutoZones([]);
        state.drawingManager.setPriceAlerts([]);
      }
    }
  }

  function buildWatchlistStockRow(it, idx, isPatternMode, customWl, t) {
    const row = document.createElement("tr");
    row.dataset.id = it.id;
    row.dataset.idx = String(idx);
    if (it.id === state.selectedId) row.className = "selected";

    const tdSym = document.createElement("td");
    const symWrap = document.createElement("div");
    symWrap.className = "sym-row";

    const star = document.createElement("button");
    star.type = "button";
    star.className = "star-btn";
    star.dataset.favSym = it.s;
    updateFavStar(star, it.s);
    symWrap.appendChild(star);

    const sMain = document.createElement("span");
    sMain.className = "sym-main";
    sMain.textContent = it.s;
    symWrap.appendChild(sMain);

    if (customWl) {
      const rmBtn = document.createElement("button");
      rmBtn.type = "button";
      rmBtn.className = "wl-rm-btn";
      rmBtn.dataset.rmWlSym = it.s;
      rmBtn.title = t.deleteBtn || "Remove";
      rmBtn.textContent = "×";
      symWrap.appendChild(rmBtn);
    }
    tdSym.appendChild(symWrap);

    const sSub = document.createElement("span");
    sSub.className = "sym-sub";
    sSub.textContent = mktLabel(it.m, it.ml) + " · " + tfLabel(it.tf);
    tdSym.appendChild(sSub);
    row.appendChild(tdSym);

    const tdSecond = document.createElement("td");
    const pMain = document.createElement("span");
    if (isPatternMode) {
      pMain.className = "pat-cell-main " + (it.d === "bullish" ? "c-up" : it.d === "bearish" ? "c-down" : "c-neutral");
      pMain.textContent = patLabel(it.p);
      if (it.mtf) {
        const mtfBadge = document.createElement("span");
        mtfBadge.className = "mtf-tag";
        mtfBadge.textContent = "★ MTF";
        pMain.appendChild(mtfBadge);
      }
      const pSub = document.createElement("span");
      pSub.className = "pat-cell-sub";
      pSub.textContent = it.st === "breakout" ? t.breakoutShort : t.forming;
      tdSecond.appendChild(pMain);
      tdSecond.appendChild(pSub);
    } else {
      pMain.className = "pat-cell-main";
      pMain.textContent = state.lang === "en" && it.ne ? it.ne : it.n;
      pMain.title = pMain.textContent;
      const pSub = document.createElement("span");
      pSub.className = "pat-cell-sub";
      pSub.textContent = it.sc > 0 ? (it.sc + " " + t.tabPatterns) : mktLabel(it.m, it.ml);
      tdSecond.appendChild(pMain);
      tdSecond.appendChild(pSub);
    }
    row.appendChild(tdSecond);

    const tdPrice = document.createElement("td");
    tdPrice.className = "num";
    tdPrice.textContent = fmtNum(it.lp);
    if (quoteBook.get(it.s)) tdPrice.title = quoteLabel(quoteBook.get(it.s));
    row.appendChild(tdPrice);

    const tdChg = document.createElement("td");
    tdChg.className = "num " + (it.cp > 0 ? "c-up" : it.cp < 0 ? "c-down" : "c-neutral");
    tdChg.textContent = fmtPct(it.cp);
    row.appendChild(tdChg);
    return row;
  }

  function renderWatchlist() {
    const t = tr();
    const customWl = getActiveCustomWatchlist();
    clearNode(els.tbody);
    if (!state.filtered.length) {
      const trEl = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 4;
      td.className = "empty-cell";
      td.textContent = customWl ? t.wlEmptyCustom : (state.wlTab === "favs" ? t.noFavs : t.noMatches);
      trEl.appendChild(td);
      els.tbody.appendChild(trEl);
      return;
    }

    const isPatternMode = state.wlTab === "patterns";
    const groupSectors = shouldGroupWatchlistBySector();
    const hasSearch = Boolean(state.filters.search && state.filters.search.trim());
    const frag = document.createDocumentFragment();

    if (!groupSectors) {
      for (let i = 0; i < state.filtered.length; i += 1) {
        frag.appendChild(buildWatchlistStockRow(state.filtered[i], i, isPatternMode, customWl, t));
      }
      els.tbody.appendChild(frag);
      return;
    }

    // Group rows by sector (state.filtered is already ordered by sector)
    let idx = 0;
    while (idx < state.filtered.length) {
      const firstIt = state.filtered[idx];
      const secKey = getItemSectorKey(firstIt);
      const secLabel = getItemSectorLabel(firstIt, secKey);
      const startIdx = idx;
      let sumCp = 0;
      let cntCp = 0;
      while (idx < state.filtered.length && getItemSectorKey(state.filtered[idx]) === secKey) {
        const cVal = Number(state.filtered[idx].cp);
        if (Number.isFinite(cVal)) {
          sumCp += cVal;
          cntCp += 1;
        }
        idx += 1;
      }
      const groupCount = idx - startIdx;
      const avgCp = cntCp > 0 ? (sumCp / cntCp) : null;
      const isCollapsed = !hasSearch && state.collapsedSectors.has(secKey);

      const hRow = document.createElement("tr");
      hRow.className = "wl-sector-row" + (isCollapsed ? " collapsed" : "");
      hRow.dataset.sectorKey = secKey;
      const hTd = document.createElement("td");
      hTd.colSpan = 4;

      const inner = document.createElement("div");
      inner.className = "wl-sector-inner";

      const startBox = document.createElement("div");
      startBox.className = "wl-sector-start";
      const chev = document.createElement("span");
      chev.className = "wl-sector-chev";
      chev.setAttribute("aria-hidden", "true");
      chev.textContent = "▾";
      const title = document.createElement("span");
      title.className = "wl-sector-title";
      title.textContent = secLabel;
      const cnt = document.createElement("span");
      cnt.className = "wl-sector-cnt";
      cnt.textContent = String(groupCount);
      startBox.appendChild(chev);
      startBox.appendChild(title);
      startBox.appendChild(cnt);
      inner.appendChild(startBox);

      if (avgCp !== null) {
        const chg = document.createElement("span");
        chg.className = "wl-sector-chg num " + (avgCp > 0.005 ? "c-up" : avgCp < -0.005 ? "c-down" : "c-neutral");
        chg.textContent = fmtPct(avgCp);
        inner.appendChild(chg);
      }

      hTd.appendChild(inner);
      hRow.appendChild(hTd);
      frag.appendChild(hRow);

      if (!isCollapsed) {
        for (let k = startIdx; k < idx; k += 1) {
          frag.appendChild(buildWatchlistStockRow(state.filtered[k], k, isPatternMode, customWl, t));
        }
      }
    }
    els.tbody.appendChild(frag);
  }

  function selectItem(item, idx) {
    if (!item) return;
    const prevRow = els.tbody.querySelector("tr.selected");
    if (prevRow) prevRow.classList.remove("selected");

    state.selectedId = item.id;
    state.selectedItem = item;
    const nextRow = els.tbody.querySelector('tr[data-id="' + CSS.escape(item.id) + '"]');
    if (nextRow) {
      nextRow.classList.add("selected");
      nextRow.scrollIntoView({ block: "nearest" });
    }
    if (state.workspaceMode === "financials") {
      state._chartDirty = true;
      updateDetails(Object.assign({}, item, { tf: state.chartTf || item.tf }));
      updateShareUrl(Object.assign({}, item, { tf: state.chartTf || item.tf }));
      const ctrl = ensureFinancialsController();
      if (ctrl) ctrl.onSymbolChanged(item);
      if (state.ownerAnalytics && item && item.s) {
        state.ownerAnalytics.trackNavigation({
          viewMode: "financials",
          symbol: item.s,
          market: item.m || "",
          timeframe: state.chartTf || item.tf || "1d",
          tab: state.wlTab || "",
        });
      }
      return;
    }
    state._chartDirty = false;
    renderChart(item);
    if (typeof idx === "number" && idx >= 0) prefetchNeighbors(idx);
  }

  function syncWlTabs() {
    if (state.wlTab !== state.prevWlTab) {
      state.showAutoLines = state.wlTab === "patterns";
      state.prevWlTab = state.wlTab;
      syncScaleAndStyleUI();
    }
    const tabs = document.querySelectorAll("button[data-wl-tab]");
    for (let i = 0; i < tabs.length; i += 1) {
      tabs[i].classList.toggle("active", tabs[i].dataset.wlTab === state.wlTab);
    }
    const checks = document.querySelectorAll("[data-wl-check]");
    for (let i = 0; i < checks.length; i += 1) {
      checks[i].textContent = checks[i].dataset.wlCheck === state.wlTab ? "✓" : "";
    }
  }

  function applyUrlSelection() {
    const params = new URLSearchParams(window.location.search);
    const sym = (params.get("s") || "").trim().toUpperCase();
    const tf = (params.get("tf") || "").trim();
    const pat = (params.get("p") || "").trim();
    if (!sym || !SAFE_SYM.test(sym)) return false;

    if (pat) {
      const match = state.patternItems.find(function (it) {
        return it.s === sym && (!tf || it.tf === tf) && it.p === pat;
      });
      if (match) {
        state.wlTab = "patterns";
        state.filters.pattern = pat;
        state.selectedId = match.id;
        syncWlTabs();
        applyFilters();
        return true;
      }
    }

    const symObj = state.allSymbolItems.find(function (it) { return it.s === sym; });
    if (symObj) {
      state.wlTab = symObj.m === "saudi" ? "saudi" : symObj.m === "us" ? "us" : "global_crypto";
      const allowCryptoIntra = (symObj.m === "crypto" || symObj.m === "us" || symObj.m === "saudi") && CRYPTO_INTRADAY_TFS.has(tf);
      if (tf === "1d" || tf === "1wk" || tf === "1mo" || Object.prototype.hasOwnProperty.call(MACRO_TF_MONTHS, tf) || allowCryptoIntra) {
        state.chartTf = tf;
      }
      const targetTf = allowCryptoIntra
        ? tf
        : (Object.prototype.hasOwnProperty.call(MACRO_TF_MONTHS, state.chartTf) && symObj.tfs.indexOf("1mo") !== -1)
          ? state.chartTf
          : (symObj.tfs.indexOf(state.chartTf) !== -1 ? state.chartTf : symObj.tfs[0]);
      if (targetTf) state.selectedId = "free_" + symObj.s + "_" + (allowCryptoIntra ? "1d" : targetTf);
      syncWlTabs();
      applyFilters();
      return true;
    }
    return false;
  }

  function bindEvents() {
    els.themeToggle.addEventListener("click", function () {
      applyTheme(state.theme === "dark" ? "light" : "dark");
    });

    els.langToggle.addEventListener("click", function () {
      applyLang(state.lang === "ar" ? "en" : "ar", true);
    });

    els.toggleLog.addEventListener("click", function () {
      state.chartSettings.priceMode = state.chartSettings.priceMode === "log" ? "normal" : "log";
      applyChartSettings(false);
    });

    if (els.bottomPctBtn) {
      els.bottomPctBtn.addEventListener("click", function () {
        state.chartSettings.priceMode = state.chartSettings.priceMode === "percent" ? "normal" : "percent";
        applyChartSettings(false);
      });
    }
    if (els.bottomAutoBtn) {
      els.bottomAutoBtn.addEventListener("click", function () {
        state.chartSettings.autoScale = !state.chartSettings.autoScale;
        applyChartSettings(false);
      });
    }

    const rangeBtns = document.querySelectorAll("button[data-range]");
    for (let i = 0; i < rangeBtns.length; i += 1) {
      rangeBtns[i].addEventListener("click", function (ev) {
        applyHistoryRange(ev.currentTarget.dataset.range);
      });
    }

    // Unified Dropdown Triggers
    if (els.tfDdBtn) {
      els.tfDdBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        toggleDropdown(els.tfDdMenu, els.tfDdBtn);
      });
    }
    if (els.styleDdBtn) {
      els.styleDdBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        toggleDropdown(els.styleDdMenu, els.styleDdBtn);
      });
    }
    if (els.styleDdMenu) {
      els.styleDdMenu.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-chart-style]");
        if (!btn) return;
        state.chartSettings.chartType = btn.dataset.chartStyle;
        applyChartSettings(false);
        closeAllDropdowns(null);
      });
    }
    if (els.toolsDdBtn) {
      els.toolsDdBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        syncScaleAndStyleUI();
        toggleDropdown(els.toolsDdMenu, els.toolsDdBtn);
      });
    }
    if (els.ddLogScale) {
      els.ddLogScale.addEventListener("click", function () {
        state.chartSettings.priceMode = state.chartSettings.priceMode === "log" ? "normal" : "log";
        applyChartSettings(false);
      });
    }
    if (els.ddAutoScale) {
      els.ddAutoScale.addEventListener("click", function () {
        state.chartSettings.autoScale = !state.chartSettings.autoScale;
        applyChartSettings(false);
      });
    }
    if (els.ddResetView) {
      els.ddResetView.addEventListener("click", function () {
        closeAllDropdowns(null);
        resetChartView();
      });
    }
    if (els.sidebarToggleBtn) {
      els.sidebarToggleBtn.addEventListener("click", function () {
        state.panelSizes.sidebarCollapsed = !state.panelSizes.sidebarCollapsed;
        savePanelSizes();
        applyPanelSizes();
      });
    }
    if (els.fullscreenBtn) {
      els.fullscreenBtn.addEventListener("click", function () {
        setChartFullscreen(!state.chartFullscreen, false);
      });
    }
    if (els.ddFullscreenBtn) {
      els.ddFullscreenBtn.addEventListener("click", function () {
        setChartFullscreen(!state.chartFullscreen, false);
      });
    }
    if (els.ddResetPanelSizes) {
      els.ddResetPanelSizes.addEventListener("click", function () {
        closeAllDropdowns(null);
        resetPanelSizes();
      });
    }
    if (els.fsExitBtn) {
      els.fsExitBtn.addEventListener("click", function () {
        setChartFullscreen(false, false);
      });
    }
    document.addEventListener("fullscreenchange", function () {
      if (!document.fullscreenElement && state.chartFullscreen) {
        setChartFullscreen(false, true);
      }
    });
    if (els.ddFavDrawBar) {
      els.ddFavDrawBar.addEventListener("click", function () {
        state.chartSettings.showFavBar = !state.chartSettings.showFavBar;
        saveChartSettings(false);
        syncScaleAndStyleUI();
        renderFavDrawBar();
      });
    }
    if (els.ddJournalBtn) {
      els.ddJournalBtn.addEventListener("click", function () {
        closeAllDropdowns(null);
        openJournalModal(null);
      });
    }
    if (els.ddShortcutsBtn) {
      els.ddShortcutsBtn.addEventListener("click", function () {
        closeAllDropdowns(null);
        openShortcutsModal();
      });
    }
    if (els.shortcutsCloseBtn) els.shortcutsCloseBtn.addEventListener("click", closeShortcutsModal);
    if (els.shortcutsBackdrop) {
      els.shortcutsBackdrop.addEventListener("click", function (ev) {
        if (ev.target === els.shortcutsBackdrop) closeShortcutsModal();
      });
    }
    if (els.objTreeClose) {
      els.objTreeClose.addEventListener("click", function () {
        if (els.objTreePopover) els.objTreePopover.classList.add("hidden");
      });
    }

    // Per-Drawing Settings Studio Controls (live apply across all 4 tabs)
    makeModalDraggable(document.getElementById("draw-settings-modal-pro"), document.getElementById("ds-drag-head"));
    if (els.dsCloseBtn) els.dsCloseBtn.addEventListener("click", closeDrawingSettingsModal);
    if (els.dsDoneBtn) els.dsDoneBtn.addEventListener("click", closeDrawingSettingsModal);
    if (els.dsBackdrop) {
      els.dsBackdrop.addEventListener("click", function (ev) {
        if (ev.target === els.dsBackdrop) closeDrawingSettingsModal();
      });
    }
    if (els.dsDeleteBtn) {
      els.dsDeleteBtn.addEventListener("click", function () {
        const editDm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        if (editDm && state.editingDrawingId) {
          editDm.deleteById(state.editingDrawingId);
        }
        closeDrawingSettingsModal();
      });
    }
    const dsCloneBtn = document.getElementById("ds-clone-btn");
    if (dsCloneBtn) {
      dsCloneBtn.addEventListener("click", function () {
        const editDm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        if (!editDm || !state.editingDrawingId) return;
        if (editDm.duplicateById(state.editingDrawingId)) {
          const cloned = editDm.getSelected();
          if (cloned) openDrawingSettingsModal(cloned, state.editingDrawingPaneIdx);
        }
      });
    }
    const dsResetToolBtn = document.getElementById("ds-reset-tool-btn");
    if (dsResetToolBtn) {
      dsResetToolBtn.addEventListener("click", function () {
        const editDm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        const cur = getEditingDrawing();
        if (!editDm || !cur || typeof editDm.resetToolDefault !== "function") return;
        const resetItem = editDm.resetToolDefault(cur.type, cur.id);
        if (cur.type === "demand_zone") {
          state.chartSettings.drawDemandColor = "#0F6B1E";
          saveChartSettings(false);
          syncChartSettingsModalUI();
        } else if (cur.type === "supply_zone") {
          state.chartSettings.drawSupplyColor = "#B91C1C";
          saveChartSettings(false);
          syncChartSettingsModalUI();
        }
        for (let i = 0; i < state.layoutCount; i += 1) {
          const dm = getDrawingManagerByIdx(i);
          if (dm && typeof dm._reloadToolDefaults === "function") dm._reloadToolDefaults();
        }
        if (resetItem) openDrawingSettingsModal(resetItem, state.editingDrawingPaneIdx);
      });
    }
    const dsTabBtns = document.querySelectorAll("button[data-ds-tab]");
    for (let i = 0; i < dsTabBtns.length; i += 1) {
      dsTabBtns[i].addEventListener("click", function (ev) {
        setDrawingSettingsTab(ev.currentTarget.dataset.dsTab);
      });
    }
    const dsById = function (id) { return document.getElementById(id); };
    const bindDs = function (node, evName, buildPatch) {
      if (!node) return;
      node.addEventListener(evName, function () {
        const editDm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        if (!editDm || !state.editingDrawingId) return;
        const patch = buildPatch();
        if (patch) editDm.updateDrawingById(state.editingDrawingId, patch, true);
      });
    };
    const bindDsColorPill = function (pillId, fieldKey, fallbackHex, showAlpha, onExtra) {
      const pill = dsById(pillId);
      if (!pill) return;
      pill.addEventListener("click", function () {
        const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        const d = getEditingDrawing();
        if (!dm || !d || !window.ZGColorPicker) return;
        const curVal = d[fieldKey] || fallbackHex;
        window.ZGColorPicker.open(pill, {
          color: curVal,
          showAlpha: Boolean(showAlpha),
          onChange: function (res) {
            const val = showAlpha ? res.css : res.hex;
            window.ZGColorPicker.updatePill(pill, val);
            const patch = {};
            patch[fieldKey] = val;
            if (typeof onExtra === "function") onExtra(res, patch);
            dm.updateDrawingById(d.id, patch, true);
          },
        });
      });
    };

    // Templates & Save as Tool Default
    if (els.dsTplSelect) {
      els.dsTplSelect.addEventListener("change", function () {
        syncDsTplDeleteBtn();
        if (els.dsTplSelect.value && state.editingDrawingId) {
          applyDrawingTemplateById(els.dsTplSelect.value, state.editingDrawingId);
        }
      });
    }
    if (els.dsTplSaveBtn) {
      els.dsTplSaveBtn.addEventListener("click", function () {
        const cur = getEditingDrawing();
        const nm = els.dsTplName ? els.dsTplName.value : "";
        if (cur && nm.trim()) {
          saveCustomDrawTemplateFromDrawing(nm, cur);
          if (els.dsTplName) els.dsTplName.value = "";
        }
      });
    }
    if (els.dsTplDelBtn) {
      els.dsTplDelBtn.addEventListener("click", function () {
        if (els.dsTplSelect && els.dsTplSelect.value) {
          deleteCustomDrawTemplate(els.dsTplSelect.value);
        }
      });
    }
    const dsSetToolDefBtn = dsById("ds-set-tool-default-btn");
    if (dsSetToolDefBtn) {
      dsSetToolDefBtn.addEventListener("click", function () {
        const cur = getEditingDrawing();
        if (!cur) return;
        const all = getAllDrawingManagers();
        for (let i = 0; i < all.length; i += 1) {
          if (typeof all[i].dm.setToolDefault === "function") all[i].dm.setToolDefault(cur.type, cur);
        }
        const origTxt = dsSetToolDefBtn.textContent;
        dsSetToolDefBtn.textContent = "✓";
        dsSetToolDefBtn.classList.add("active");
        setTimeout(function () {
          dsSetToolDefBtn.textContent = origTxt;
          dsSetToolDefBtn.classList.remove("active");
        }, 1000);
      });
    }

    // Tab 1: Style, Stroke, End Caps, Rounding, Fill, Extend, Midline & Tool Extras
    bindDs(dsById("ds-stroke-enabled"), "change", function () { return { strokeEnabled: dsById("ds-stroke-enabled").checked }; });
    bindDs(els.dsColor, "input", function () { return { color: els.dsColor.value }; });
    if (els.dsColorPill) {
      els.dsColorPill.addEventListener("click", function () {
        const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        const d = getEditingDrawing();
        if (!dm || !d || !window.ZGColorPicker) return;
        const curA = typeof d.opacity === "number" ? d.opacity : 1;
        window.ZGColorPicker.open(els.dsColorPill, {
          color: d.color || "#2962ff",
          alpha: curA,
          showAlpha: true,
          onChange: function (res) {
            window.ZGColorPicker.updatePill(els.dsColorPill, res.hex, res.alpha);
            const pct = Math.round(res.alpha * 100);
            if (els.dsOpacity) els.dsOpacity.value = String(Math.max(10, pct));
            if (els.dsOpacityVal) els.dsOpacityVal.textContent = pct + "%";
            const se = dsById("ds-stroke-enabled");
            if (se) se.checked = true;
            dm.updateDrawingById(d.id, { strokeEnabled: true, color: res.hex, opacity: Math.max(0.05, res.alpha) }, true);
          },
        });
      });
    }
    if (els.dsFillColorPill) {
      els.dsFillColorPill.addEventListener("click", function () {
        const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        const d = getEditingDrawing();
        if (!dm || !d || !window.ZGColorPicker) return;
        const curA = typeof d.fillOpacity === "number" ? d.fillOpacity : 0.24;
        window.ZGColorPicker.open(els.dsFillColorPill, {
          color: d.fillColor || d.color || "#2962ff",
          alpha: curA,
          showAlpha: true,
          onChange: function (res) {
            const clampedA = Math.max(0, Math.min(0.85, res.alpha));
            window.ZGColorPicker.updatePill(els.dsFillColorPill, res.hex, clampedA);
            const pct = Math.round(clampedA * 100);
            if (els.dsFillOpacity) els.dsFillOpacity.value = String(pct);
            if (els.dsFillOpacityVal) els.dsFillOpacityVal.textContent = pct + "%";
            if (els.dsFillEnabled) els.dsFillEnabled.checked = true;
            dm.updateDrawingById(d.id, { fillEnabled: true, fillColor: res.hex, fillOpacity: clampedA }, true);
          },
        });
      });
    }
    const dsWidthPills = dsById("ds-width-pills");
    if (dsWidthPills) {
      dsWidthPills.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-ds-width]");
        if (!btn) return;
        const w = Number(btn.dataset.dsWidth) || 2;
        if (els.dsWidth) els.dsWidth.value = String(w);
        syncSegGroup("ds-width-pills", "data-ds-width", w);
        const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        if (dm && state.editingDrawingId) dm.updateDrawingById(state.editingDrawingId, { width: w }, true);
      });
    }
    const dsLineStylePills = dsById("ds-linestyle-pills");
    if (dsLineStylePills) {
      dsLineStylePills.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-ds-style]");
        if (!btn) return;
        const st = btn.dataset.dsStyle || "solid";
        if (els.dsLineStyle) els.dsLineStyle.value = st;
        syncSegGroup("ds-linestyle-pills", "data-ds-style", st);
        const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        if (dm && state.editingDrawingId) dm.updateDrawingById(state.editingDrawingId, { lineStyle: st }, true);
      });
    }
    bindDs(els.dsWidth, "change", function () { return { width: Number(els.dsWidth.value) }; });
    bindDs(els.dsLineStyle, "change", function () { return { lineStyle: els.dsLineStyle.value }; });
    bindDs(els.dsOpacity, "input", function () {
      const pct = Number(els.dsOpacity.value) || 100;
      if (els.dsOpacityVal) els.dsOpacityVal.textContent = pct + "%";
      return { opacity: pct / 100 };
    });
    bindDs(dsById("ds-left-end"), "change", function () { return { leftEnd: dsById("ds-left-end").value }; });
    bindDs(dsById("ds-right-end"), "change", function () { return { rightEnd: dsById("ds-right-end").value }; });
    bindDs(dsById("ds-border-radius"), "input", function () {
      const rv = clampInt(dsById("ds-border-radius").value, 0, 14, 0);
      const rVal = dsById("ds-border-radius-val");
      if (rVal) rVal.textContent = rv + "px";
      return { borderRadius: rv };
    });
    bindDs(els.dsFillEnabled, "change", function () { return { fillEnabled: els.dsFillEnabled.checked }; });
    bindDs(els.dsFillColor, "input", function () {
      if (els.dsFillEnabled) els.dsFillEnabled.checked = true;
      return { fillEnabled: true, fillColor: els.dsFillColor.value };
    });
    bindDs(els.dsFillOpacity, "input", function () {
      const pct = Number(els.dsFillOpacity.value) || 0;
      if (els.dsFillOpacityVal) els.dsFillOpacityVal.textContent = pct + "%";
      if (els.dsFillEnabled && pct > 0) els.dsFillEnabled.checked = true;
      return { fillEnabled: pct > 0, fillOpacity: pct / 100 };
    });
    bindDs(dsById("ds-fill-gradient"), "change", function () { return { fillGradient: dsById("ds-fill-gradient").checked }; });
    bindDs(els.dsExtendRight, "change", function () { return { extendRight: els.dsExtendRight.checked }; });
    bindDs(els.dsExtendLeft, "change", function () { return { extendLeft: els.dsExtendLeft.checked }; });
    bindDs(els.dsShowMidline, "change", function () { return { showMidline: els.dsShowMidline.checked }; });
    bindDsColorPill("ds-midline-color-pill", "midlineColor", "#2962ff", false, function (_res, patch) {
      if (els.dsShowMidline) els.dsShowMidline.checked = true;
      patch.showMidline = true;
    });
    bindDs(dsById("ds-midline-style"), "change", function () { return { midlineStyle: dsById("ds-midline-style").value }; });

    // Tool-specific Style controls (Trendline stats, Positions, FRVP, AVWAP, Fibonacci)
    bindDs(dsById("ds-show-price-diff"), "change", function () { return { showPriceDiff: dsById("ds-show-price-diff").checked }; });
    bindDs(dsById("ds-show-bars"), "change", function () { return { showBarsCount: dsById("ds-show-bars").checked }; });
    bindDs(dsById("ds-show-angle"), "change", function () { return { showAngle: dsById("ds-show-angle").checked }; });
    bindDs(dsById("ds-show-mid-dot"), "change", function () { return { showMidDot: dsById("ds-show-mid-dot").checked }; });
    bindDsColorPill("ds-profit-color-pill", "profitColor", "#089981", false);
    bindDsColorPill("ds-stop-color-pill", "stopColor", "#f23645", false);
    bindDsColorPill("ds-entry-color-pill", "entryColor", "#94a3b8", false);
    bindDs(dsById("ds-frvp-rows"), "input", function () {
      const rr = clampInt(dsById("ds-frvp-rows").value, 12, 60, 28);
      const rVal = dsById("ds-frvp-rows-val");
      if (rVal) rVal.textContent = String(rr);
      return { frvpRows: rr };
    });
    bindDsColorPill("ds-frvp-poc-pill", "frvpPocColor", "#f59e0b", false);
    bindDsColorPill("ds-frvp-va-pill", "frvpVaColor", "#2962ff", false);
    bindDs(dsById("ds-avwap-band2"), "change", function () { return { avwapBand2: dsById("ds-avwap-band2").checked }; });
    bindDsColorPill("ds-avwap-band-pill", "avwapBandColor", "#2962ff", false);
    bindDs(els.dsFibReverse, "change", function () { return { reverseFib: els.dsFibReverse.checked }; });
    bindDs(dsById("ds-fib-show-pct"), "change", function () { return { fibShowPercent: dsById("ds-fib-show-pct").checked }; });
    bindDs(dsById("ds-fib-show-prices"), "change", function () { return { fibShowPrices: dsById("ds-fib-show-prices").checked }; });
    bindDs(dsById("ds-fib-single-color"), "change", function () { return { fibSingleColor: dsById("ds-fib-single-color").checked }; });
    const addCustomFibLevel = function () {
      const inp = dsById("ds-fib-add-input");
      const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
      const cur = getEditingDrawing();
      if (!inp || !dm || !cur) return;
      const val = Number(inp.value);
      if (!Number.isFinite(val) || val < -5 || val > 10) return;
      const rounded = Number(val.toFixed(4));
      const base = Array.isArray(cur.fibLevels) && cur.fibLevels.length
        ? cur.fibLevels.slice()
        : (cur.type === "fib_ext" ? [0, 0.618, 1, 1.272, 1.618, 2.618] : [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.272, 1.618]);
      if (base.indexOf(rounded) === -1) {
        base.push(rounded);
        base.sort(function (a, b) { return a - b; });
        dm.updateDrawingById(cur.id, { fibLevels: base }, false);
        const updated = getEditingDrawing();
        if (updated) renderDsFibLevels(updated);
      }
      inp.value = "";
    };
    const dsFibAddBtn = dsById("ds-fib-add-btn");
    if (dsFibAddBtn) dsFibAddBtn.addEventListener("click", addCustomFibLevel);
    const dsFibAddInput = dsById("ds-fib-add-input");
    if (dsFibAddInput) {
      dsFibAddInput.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter") { ev.preventDefault(); addCustomFibLevel(); }
      });
    }

    // Tab 2: Text, Typography & Placement
    bindDs(els.dsShowLabel, "change", function () { return { showLabel: els.dsShowLabel.checked }; });
    bindDs(dsById("ds-show-price"), "change", function () { return { showPrice: dsById("ds-show-price").checked }; });
    bindDs(els.dsLabelText, "input", function () { return { labelText: els.dsLabelText.value }; });
    bindDs(dsById("ds-text-color-auto"), "change", function () {
      const auto = dsById("ds-text-color-auto").checked;
      return { textColor: auto ? "" : (state.theme === "dark" ? "#f2f4f8" : "#131722") };
    });
    bindDsColorPill("ds-text-color-pill", "textColor", "#f2f4f8", false, function () {
      const chk = dsById("ds-text-color-auto");
      if (chk) chk.checked = false;
    });
    bindDs(els.dsFontSize, "change", function () { return { fontSize: Number(els.dsFontSize.value) }; });
    const dsFontBold = dsById("ds-font-bold");
    if (dsFontBold) {
      dsFontBold.addEventListener("click", function () {
        const next = dsFontBold.getAttribute("aria-pressed") !== "true";
        dsFontBold.setAttribute("aria-pressed", String(next));
        dsFontBold.classList.toggle("active", next);
        const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        if (dm && state.editingDrawingId) dm.updateDrawingById(state.editingDrawingId, { fontBold: next }, true);
      });
    }
    const dsFontItalic = dsById("ds-font-italic");
    if (dsFontItalic) {
      dsFontItalic.addEventListener("click", function () {
        const next = dsFontItalic.getAttribute("aria-pressed") !== "true";
        dsFontItalic.setAttribute("aria-pressed", String(next));
        dsFontItalic.classList.toggle("active", next);
        const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        if (dm && state.editingDrawingId) dm.updateDrawingById(state.editingDrawingId, { fontItalic: next }, true);
      });
    }
    const dsLblStylePills = dsById("ds-label-style-pills");
    if (dsLblStylePills) {
      dsLblStylePills.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-ds-lstyle]");
        if (!btn) return;
        const val = btn.dataset.dsLstyle || "pill";
        syncSegGroup("ds-label-style-pills", "data-ds-lstyle", val);
        const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        if (dm && state.editingDrawingId) dm.updateDrawingById(state.editingDrawingId, { labelStyle: val }, true);
      });
    }
    bindDsColorPill("ds-label-bg-pill", "labelBgColor", "rgba(18, 21, 28, 0.9)", true);
    const dsLblPosPills = dsById("ds-label-pos-pills");
    if (dsLblPosPills) {
      dsLblPosPills.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-ds-lpos]");
        if (!btn) return;
        const val = btn.dataset.dsLpos || "right";
        if (els.dsLabelPos) els.dsLabelPos.value = val;
        syncSegGroup("ds-label-pos-pills", "data-ds-lpos", val);
        const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        if (dm && state.editingDrawingId) dm.updateDrawingById(state.editingDrawingId, { labelPos: val }, true);
      });
    }
    bindDs(els.dsLabelPos, "change", function () { return { labelPos: els.dsLabelPos.value }; });
    const dsLblValignPills = dsById("ds-label-valign-pills");
    if (dsLblValignPills) {
      dsLblValignPills.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-ds-valign]");
        if (!btn) return;
        const val = btn.dataset.dsValign || "middle";
        syncSegGroup("ds-label-valign-pills", "data-ds-valign", val);
        const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        if (dm && state.editingDrawingId) dm.updateDrawingById(state.editingDrawingId, { labelVAlign: val }, true);
      });
    }

    // Tab 3: Coordinates & Position Risk
    const applyDsRR = function (rawVal, skipUndo) {
      const rr = Number(rawVal);
      if (!Number.isFinite(rr) || rr < 0.1 || rr > 50) return;
      const cleanRr = Number(rr.toFixed(2));
      state.chartSettings.defaultRR = cleanRr;
      saveChartSettings(false);
      const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
      if (dm && state.editingDrawingId) {
        dm.updateDrawingById(state.editingDrawingId, { rrRatio: cleanRr }, Boolean(skipUndo));
        const updated = getEditingDrawing();
        if (updated) renderDsCoordsList(updated);
      }
    };
    if (els.dsRrPills) {
      els.dsRrPills.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-ds-rr]");
        if (!btn) return;
        applyDsRR(btn.dataset.dsRr, false);
      });
    }
    if (els.dsRrInput) {
      els.dsRrInput.addEventListener("input", function () {
        applyDsRR(els.dsRrInput.value, true);
      });
    }
    if (els.dsRiskModePills) {
      els.dsRiskModePills.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-ds-risk-mode]");
        if (!btn) return;
        const mode = btn.dataset.dsRiskMode === "pct" ? "pct" : "amount";
        state.chartSettings.riskMode = mode;
        saveChartSettings(false);
        const mBtns = els.dsRiskModePills.querySelectorAll("button[data-ds-risk-mode]");
        for (let k = 0; k < mBtns.length; k += 1) {
          mBtns[k].classList.toggle("active", mBtns[k].dataset.dsRiskMode === mode);
        }
        if (els.dsRiskAmtRow) els.dsRiskAmtRow.classList.toggle("hidden", mode !== "amount");
        if (els.dsRiskCapRow) els.dsRiskCapRow.classList.toggle("hidden", mode !== "pct");
        if (els.dsRiskPctRow) els.dsRiskPctRow.classList.toggle("hidden", mode !== "pct");
        const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        if (dm && state.editingDrawingId) {
          dm.updateDrawingById(state.editingDrawingId, { riskMode: mode }, true);
          const updated = getEditingDrawing();
          if (updated) renderDsPositionSummary(updated);
        }
      });
    }
    if (els.dsRiskAmount) {
      els.dsRiskAmount.addEventListener("input", function () {
        const ra = Number(els.dsRiskAmount.value);
        if (!Number.isFinite(ra) || ra < 1 || ra > 100000000) return;
        state.chartSettings.riskAmount = Number(ra.toFixed(2));
        saveChartSettings(false);
        const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        if (dm && state.editingDrawingId) {
          dm.updateDrawingById(state.editingDrawingId, { riskAmount: state.chartSettings.riskAmount }, true);
          const updated = getEditingDrawing();
          if (updated) renderDsPositionSummary(updated);
        }
      });
    }
    bindDs(els.dsRiskCap, "input", function () {
      const cap = Number(els.dsRiskCap.value);
      if (Number.isFinite(cap) && cap >= 100 && cap <= 100000000) {
        state.chartSettings.riskCapital = Math.round(cap);
        saveChartSettings(false);
      }
      setTimeout(function () { const d = getEditingDrawing(); if (d) renderDsPositionSummary(d); }, 0);
      return { capital: cap };
    });
    bindDs(els.dsRiskPct, "input", function () {
      const rp = Number(els.dsRiskPct.value);
      if (Number.isFinite(rp) && rp >= 0.1 && rp <= 50) {
        state.chartSettings.riskPct = Number(rp.toFixed(2));
        saveChartSettings(false);
      }
      setTimeout(function () { const d = getEditingDrawing(); if (d) renderDsPositionSummary(d); }, 0);
      return { riskPct: rp };
    });

    // Tab 4: Visibility, Locking & Layer Order (Z-Order)
    if (els.dsSyncScope) {
      els.dsSyncScope.addEventListener("change", function () {
        const val = els.dsSyncScope.value;
        const customWrap = dsById("ds-custom-tfs-wrap");
        if (customWrap) customWrap.classList.toggle("hidden", val !== "custom");
        const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        if (!dm || !state.editingDrawingId) return;
        if (val === "custom" && customWrap) {
          const tfs = [];
          const boxes = customWrap.querySelectorAll("input[type='checkbox']:checked");
          for (let i = 0; i < boxes.length; i += 1) tfs.push(boxes[i].value);
          dm.updateDrawingById(state.editingDrawingId, { syncScope: "custom", visibleTfs: tfs }, true);
        } else {
          dm.updateDrawingById(state.editingDrawingId, { syncScope: val }, true);
        }
      });
    }
    const dsCustomTfsWrap = dsById("ds-custom-tfs-wrap");
    if (dsCustomTfsWrap) {
      dsCustomTfsWrap.addEventListener("change", function () {
        const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        if (!dm || !state.editingDrawingId) return;
        const tfs = [];
        const boxes = dsCustomTfsWrap.querySelectorAll("input[type='checkbox']:checked");
        for (let i = 0; i < boxes.length; i += 1) tfs.push(boxes[i].value);
        dm.updateDrawingById(state.editingDrawingId, { syncScope: "custom", visibleTfs: tfs }, true);
      });
    }
    bindDs(els.dsLockOne, "change", function () { return { locked: els.dsLockOne.checked }; });
    bindDs(els.dsHideOne, "change", function () { return { hidden: els.dsHideOne.checked }; });
    const bindLayerBtn = function (id, dir) {
      const btn = dsById(id);
      if (!btn) return;
      btn.addEventListener("click", function () {
        const dm = getDrawingManagerByIdx(state.editingDrawingPaneIdx);
        if (dm && state.editingDrawingId && typeof dm.reorderDrawingById === "function") {
          dm.reorderDrawingById(state.editingDrawingId, dir);
          renderObjectTree();
        }
      });
    };
    bindLayerBtn("ds-layer-front", "front");
    bindLayerBtn("ds-layer-up", "up");
    bindLayerBtn("ds-layer-down", "down");
    bindLayerBtn("ds-layer-back", "back");
    if (els.journalOpenBtn) {
      els.journalOpenBtn.addEventListener("click", function () {
        closeAllDropdowns(null);
        openJournalModal(null);
      });
    }
    const alertsOpenBtnEl = document.getElementById("alerts-open-btn");
    if (alertsOpenBtnEl) {
      alertsOpenBtnEl.addEventListener("click", function () {
        closeAllDropdowns(null);
      });
    }
    if (els.drawLogTrade) {
      els.drawLogTrade.addEventListener("click", function () {
        prefillJournalFromPosition();
      });
    }
    if (els.journalModalClose) els.journalModalClose.addEventListener("click", closeJournalModal);
    if (els.journalModalBackdrop) {
      els.journalModalBackdrop.addEventListener("click", function (ev) {
        if (ev.target === els.journalModalBackdrop) closeJournalModal();
      });
    }
    if (els.journalExportCsv) els.journalExportCsv.addEventListener("click", exportJournalCsv);
    if (els.journalForm) {
      els.journalForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        const sym = String(els.jfSymbol.value || "").trim().toUpperCase();
        const entry = Number(els.jfEntry.value);
        if (!SAFE_SYM.test(sym) || !Number.isFinite(entry) || entry <= 0) return;
        const dir = els.jfDir.value === "short" ? "short" : "long";
        const status = els.jfStatus.value || "open";
        const target = Number(els.jfTarget.value) || 0;
        const stop = Number(els.jfStop.value) || 0;
        const qty = Number(els.jfQty.value) || 0;
        let pnl = Number(els.jfPnl.value);
        if (!Number.isFinite(pnl)) pnl = 0;
        if (pnl === 0 && qty > 0) {
          if (status === "win" && target > 0) pnl = Math.abs(target - entry) * qty;
          else if (status === "loss" && stop > 0) pnl = -Math.abs(entry - stop) * qty;
        }
        const rec = {
          id: "j_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
          symbol: sym,
          dir: dir,
          status: status,
          entry: Number(entry.toFixed(4)),
          target: target > 0 ? Number(target.toFixed(4)) : 0,
          stop: stop > 0 ? Number(stop.toFixed(4)) : 0,
          qty: qty > 0 ? Number(qty.toFixed(4)) : 0,
          pnl: Number(pnl.toFixed(2)),
          note: String(els.jfNote.value || "").trim().slice(0, 120),
          date: new Date().toISOString().slice(0, 10),
        };
        state.journalEntries.unshift(rec);
        if (state.journalEntries.length > MAX_JOURNAL_ENTRIES) {
          state.journalEntries.length = MAX_JOURNAL_ENTRIES;
        }
        saveJournal();
        els.jfNote.value = "";
        els.jfPnl.value = "";
        renderJournalModal();
      });
    }

    // Compare Dropdown
    if (els.compareDdBtn) {
      els.compareDdBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        renderCompareDropdown();
        toggleDropdown(els.compareDdMenu, els.compareDdBtn);
        if (els.compareSearchInput && !els.compareDdMenu.classList.contains("hidden")) {
          els.compareSearchInput.focus();
        }
      });
    }
    if (els.compareClearBtn) {
      els.compareClearBtn.addEventListener("click", clearCompareSymbols);
    }
    if (els.compareSearchInput) {
      els.compareSearchInput.addEventListener("input", renderCompareDropdown);
    }
    if (els.comparePresets) {
      els.comparePresets.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-cmp-sym]");
        if (!btn) return;
        addCompareSymbol(btn.dataset.cmpSym);
      });
    }

    // Bar Replay Controls
    if (els.replayBtn) {
      els.replayBtn.addEventListener("click", function () {
        closeIndicatorPopover();
        closeAllDropdowns(null);
        if (state.replay.active) exitReplayMode(false);
        else startReplayMode();
      });
    }
    if (els.replayCancelPick) els.replayCancelPick.addEventListener("click", function () { exitReplayMode(false); });
    if (els.replayExitBtn) els.replayExitBtn.addEventListener("click", function () { exitReplayMode(false); });
    if (els.replayCutBtn) els.replayCutBtn.addEventListener("click", startReplayMode);
    if (els.replayPrevBtn) els.replayPrevBtn.addEventListener("click", function () { stopReplayTimer(); stepReplay(-1); });
    if (els.replayNextBtn) els.replayNextBtn.addEventListener("click", function () { stopReplayTimer(); stepReplay(1); });
    if (els.replayPlayBtn) els.replayPlayBtn.addEventListener("click", toggleReplayPlay);
    if (els.replaySpeed) {
      els.replaySpeed.addEventListener("change", function () {
        state.replay.speedMs = Math.max(100, Number(els.replaySpeed.value) || 650);
        if (state.replay.playing) {
          stopReplayTimer();
          toggleReplayPlay();
        }
      });
    }
    if (els.replayPickStrip) {
      els.replayPickStrip.addEventListener("click", function (ev) {
        const b = ev.target.closest("button[data-replay-back]");
        if (!b || !state.replay.fullCandles.length) return;
        const back = Math.max(5, Number(b.dataset.replayBack) || 30);
        applyReplayCutoff(Math.max(10, state.replay.fullCandles.length - 1 - back));
      });
    }

    // Floating Favorite Drawing Bar
    if (els.favDrawBar) {
      els.favDrawBar.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-fav-draw-tool]");
        if (!btn || !state.drawingManager) return;
        broadcastDrawTool(btn.dataset.favDrawTool);
      });
    }

    // Quick Symbol Search Modal
    if (els.quickSearchBtn) {
      els.quickSearchBtn.addEventListener("click", function () { openQuickSearch(""); });
    }
    if (els.qsCloseBtn) els.qsCloseBtn.addEventListener("click", closeQuickSearch);
    if (els.quickSearchBackdrop) {
      els.quickSearchBackdrop.addEventListener("click", function (ev) {
        if (ev.target === els.quickSearchBackdrop) closeQuickSearch();
      });
    }
    if (els.qsInput) {
      els.qsInput.addEventListener("input", function () {
        state.qsActiveIdx = 0;
        renderQuickSearchResults();
      });
      els.qsInput.addEventListener("keydown", function (ev) {
        if (ev.key === "ArrowDown") {
          ev.preventDefault();
          if (state.qsResults.length) {
            state.qsActiveIdx = Math.min(state.qsResults.length - 1, state.qsActiveIdx + 1);
            renderQuickSearchResults();
          }
        } else if (ev.key === "ArrowUp") {
          ev.preventDefault();
          if (state.qsResults.length) {
            state.qsActiveIdx = Math.max(0, state.qsActiveIdx - 1);
            renderQuickSearchResults();
          }
        } else if (ev.key === "Enter") {
          ev.preventDefault();
          const pick = state.qsResults[state.qsActiveIdx];
          if (pick) {
            closeQuickSearch();
            jumpToSymbol(pick.s);
          }
        } else if (ev.key === "Escape") {
          ev.preventDefault();
          closeQuickSearch();
        }
      });
    }
    if (els.qsList) {
      els.qsList.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-qs-sym]");
        if (!btn) return;
        closeQuickSearch();
        jumpToSymbol(btn.dataset.qsSym);
      });
    }

    // Indicator Templates
    if (els.indTplSaveBtn) {
      els.indTplSaveBtn.addEventListener("click", function () {
        const name = String(els.indTplName && els.indTplName.value || "").trim().slice(0, 24);
        if (!name || state.indTemplates.length >= MAX_IND_TEMPLATES) return;
        state.indTemplates.push({
          id: "tpl_" + Date.now().toString(36),
          name: name,
          active: Object.assign({}, state.indicators),
          cfg: sanitizeIndCfg(state.indCfg),
        });
        if (els.indTplName) els.indTplName.value = "";
        saveIndicators();
        renderIndTemplatesList();
      });
    }
    if (els.patternsDdBtn) {
      els.patternsDdBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        renderPatternsQuickMenu();
        toggleDropdown(els.patternsDdMenu, els.patternsDdBtn);
      });
    }
    if (els.patternsDdAll) {
      els.patternsDdAll.addEventListener("click", function () {
        state.filters.pattern = "all";
        state.filters.market = "all";
        state.filters.patTf = "all";
        state.filters.status = "all";
        state.filters.direction = "all";
        state.filters.mtfOnly = false;
        state.wlTab = "patterns";
        syncWlTabs();
        closeAllDropdowns(null);
        applyFilters();
      });
    }
    if (els.patternsDdMtf) {
      els.patternsDdMtf.addEventListener("click", function () {
        state.filters.pattern = "all";
        state.filters.market = "all";
        state.filters.patTf = "all";
        state.filters.status = "all";
        state.filters.direction = "all";
        state.filters.mtfOnly = true;
        state.wlTab = "patterns";
        syncWlTabs();
        closeAllDropdowns(null);
        applyFilters();
      });
    }
    if (els.patternsDdList) {
      els.patternsDdList.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-quick-pattern]");
        if (!btn) return;
        state.filters.pattern = btn.dataset.quickPattern;
        state.filters.market = "all";
        state.filters.patTf = "all";
        state.filters.status = "all";
        state.filters.direction = "all";
        state.filters.mtfOnly = false;
        state.wlTab = "patterns";
        syncWlTabs();
        closeAllDropdowns(null);
        applyFilters();
      });
    }
    if (els.layoutDdBtn) {
      els.layoutDdBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        syncLayoutUI();
        toggleDropdown(els.layoutDdMenu, els.layoutDdBtn);
      });
    }
    if (els.layoutDdMenu) {
      els.layoutDdMenu.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-layout]");
        if (!btn) return;
        setMultiChartLayout(Number(btn.dataset.layout));
        closeAllDropdowns(null);
      });
    }
    if (els.layoutSyncSym) {
      els.layoutSyncSym.addEventListener("change", function () {
        state.layoutSyncSymbol = Boolean(els.layoutSyncSym.checked);
        refreshMultiCharts(false);
      });
    }
    if (els.layoutSyncCrosshair) {
      els.layoutSyncCrosshair.addEventListener("change", function () {
        state.layoutSyncCrosshair = Boolean(els.layoutSyncCrosshair.checked);
        try { window.localStorage.setItem(LAYOUT_SYNC_XHAIR_KEY, state.layoutSyncCrosshair ? "1" : "0"); } catch (_) {}
      });
    }
    if (els.marketDdBtn) {
      els.marketDdBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        renderCustomWatchlistsMenu();
        toggleDropdown(els.marketDdMenu, els.marketDdBtn);
      });
    }
    if (els.customWlMenuList) {
      els.customWlMenuList.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-custom-wl-tab]");
        if (!btn) return;
        state.wlTab = btn.dataset.customWlTab;
        closeAllDropdowns(null);
        syncWlTabs();
        applyFilters();
      });
    }
    if (els.wlNewBtn) {
      els.wlNewBtn.addEventListener("click", function () {
        closeAllDropdowns(null);
        openWlModal("create");
      });
    }
    if (els.wlMenuCreateBtn) {
      els.wlMenuCreateBtn.addEventListener("click", function () {
        closeAllDropdowns(null);
        openWlModal("create");
      });
    }
    if (els.customWlAddCur) {
      els.customWlAddCur.addEventListener("click", function () {
        const wl = getActiveCustomWatchlist();
        if (wl && state.selectedItem) toggleSymbolInWatchlist(wl.id, state.selectedItem.s, true);
      });
    }
    if (els.customWlRename) {
      els.customWlRename.addEventListener("click", function () {
        if (getActiveCustomWatchlist()) openWlModal("rename");
      });
    }
    if (els.customWlDelete) {
      els.customWlDelete.addEventListener("click", function () {
        const wl = getActiveCustomWatchlist();
        if (!wl) return;
        state.customWatchlists = state.customWatchlists.filter(function (w) { return w.id !== wl.id; });
        saveCustomWatchlists();
        renderCustomWatchlistsMenu();
        state.wlTab = "saudi";
        syncWlTabs();
        applyFilters();
      });
    }
    if (els.dtWlAddBtn) {
      els.dtWlAddBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        renderDtWatchlistPicker();
        toggleDropdown(els.dtWlAddMenu, els.dtWlAddBtn);
      });
    }
    if (els.wlModalClose) els.wlModalClose.addEventListener("click", closeWlModal);
    if (els.wlModalCancel) els.wlModalCancel.addEventListener("click", closeWlModal);
    if (els.wlModalBackdrop) {
      els.wlModalBackdrop.addEventListener("click", function (ev) {
        if (ev.target === els.wlModalBackdrop) closeWlModal();
      });
    }
    if (els.wlModalForm) {
      els.wlModalForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        const name = String(els.wlModalInput.value || "").trim().slice(0, 32);
        if (!name) return;
        if (state.wlModalMode === "rename") {
          const activeWl = getActiveCustomWatchlist();
          if (activeWl) {
            activeWl.name = name;
            saveCustomWatchlists();
            renderCustomWatchlistsMenu();
            updateWatchlistTitle();
          }
        } else if (state.customWatchlists.length < MAX_CUSTOM_WLS) {
          const newId = "wl_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
          const initSyms = state.selectedItem && SAFE_SYM.test(state.selectedItem.s) ? [state.selectedItem.s] : [];
          state.customWatchlists.push({ id: newId, name: name, symbols: initSyms });
          saveCustomWatchlists();
          renderCustomWatchlistsMenu();
          state.wlTab = "custom:" + newId;
          syncWlTabs();
          applyFilters();
        }
        closeWlModal();
      });
    }
    if (els.btnClearInds) {
      els.btnClearInds.addEventListener("click", function () {
        const keys = Object.keys(state.indicators);
        for (let i = 0; i < keys.length; i += 1) state.indicators[keys[i]] = false;
        saveIndicators();
        syncIndicatorCheckboxes();
        refreshMainSeriesForStrategy();
        renderIndicators(getDisplayedCandles());
      });
    }
    if (els.btnResetIndCfg) {
      els.btnResetIndCfg.addEventListener("click", function () {
        state.indCfg = cloneDefaultIndCfg();
        const panels = els.indicatorsMenu.querySelectorAll(".ind-cfg-panel");
        for (let i = 0; i < panels.length; i += 1) {
          if (!panels[i].classList.contains("hidden")) {
            renderIndCfgPanel(panels[i].dataset.indPanel, panels[i]);
          }
        }
        saveIndicators();
        updateIndicatorLabels();
        refreshMainSeriesForStrategy();
        renderIndicators(getDisplayedCandles());
      });
    }
    if (els.indicatorsMenu) {
      els.indicatorsMenu.addEventListener("click", function (ev) {
        const presetBtn = ev.target.closest("button[data-ind-preset]");
        if (presetBtn) {
          applyIndPreset(presetBtn.dataset.indPreset);
          return;
        }
        const btn = ev.target.closest("button[data-ind-cfg]");
        if (!btn) return;
        ev.stopPropagation();
        const key = btn.dataset.indCfg;
        const panel = els.indicatorsMenu.querySelector('[data-ind-panel="' + key + '"]');
        if (!panel) return;
        const opening = panel.classList.contains("hidden");
        panel.classList.toggle("hidden", !opening);
        btn.classList.toggle("active", opening);
        if (opening) renderIndCfgPanel(key, panel);
      });
    }

    if (els.btnChartSettings) {
      els.btnChartSettings.addEventListener("click", function () {
        closeAllDropdowns(null);
        openChartSettingsModal();
      });
    }
    if (els.quickSettingsBtn) {
      els.quickSettingsBtn.addEventListener("click", function () {
        if (els.csBackdrop && !els.csBackdrop.classList.contains("hidden")) {
          closeChartSettingsModal();
          return;
        }
        closeAllDropdowns(null);
        openChartSettingsModal();
      });
    }
    makeModalDraggable(document.getElementById("settings-modal-pro"), document.getElementById("cs-drag-head"));
    if (els.csBackdrop) {
      els.csBackdrop.addEventListener("click", function (ev) {
        const cpBtn = ev.target.closest("button[data-cs-color]");
        if (!cpBtn || !window.ZGColorPicker) return;
        const key = cpBtn.dataset.csColor;
        if (!key) return;
        const showAlpha = cpBtn.dataset.csNoAlpha !== "1";
        window.ZGColorPicker.open(cpBtn, {
          color: state.chartSettings[key],
          showAlpha: showAlpha,
          onChange: function (res) {
            const val = showAlpha ? res.css : res.hex;
            state.chartSettings[key] = val;
            if (key === "bgColor" || key === "bgColor2") state.chartSettings.useCustomBg = true;
            if (key === "gridColor") state.chartSettings.useCustomGrid = true;
            if (key === "lastPriceLineColor") state.chartSettings.useCustomLastPriceColor = true;
            if (key === "volUpColor" || key === "volDownColor") state.chartSettings.useCustomVolColors = true;
            if (key === "axisTextColor" || key === "axisBorderColor") state.chartSettings.useCustomAxis = true;
            window.ZGColorPicker.updatePill(cpBtn, val);
            applyChartSettings(false);
          },
        });
      });
    }
    if (els.csCloseBtn) els.csCloseBtn.addEventListener("click", closeChartSettingsModal);
    if (els.csDoneBtn) els.csDoneBtn.addEventListener("click", closeChartSettingsModal);
    if (els.csBackdrop) {
      els.csBackdrop.addEventListener("click", function (ev) {
        if (ev.target === els.csBackdrop) closeChartSettingsModal();
      });
    }
    if (els.csResetBtn) {
      els.csResetBtn.addEventListener("click", function () {
        state.chartSettings = Object.assign({}, DEFAULT_CHART_SETTINGS, { favTools: DEFAULT_FAV_TOOLS.slice() });
        applyChartSettings(false);
        window.requestAnimationFrame(function () { window.dispatchEvent(new Event("resize")); });
      });
    }

    const csTabBtns = document.querySelectorAll("button[data-cs-tab]");
    for (let i = 0; i < csTabBtns.length; i += 1) {
      csTabBtns[i].addEventListener("click", function (ev) {
        setChartSettingsTab(ev.currentTarget.dataset.csTab);
      });
    }

    if (els.csThemePresets) {
      els.csThemePresets.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-cs-preset]");
        if (!btn) return;
        applyChartThemePreset(btn.dataset.csPreset);
      });
    }

    if (els.csUiScale) {
      els.csUiScale.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-ui-scale]");
        if (!btn) return;
        const val = Number(btn.dataset.uiScale);
        if (VALID_UI_SCALES.indexOf(val) !== -1) {
          state.chartSettings.uiScale = val;
          applyChartSettings(false);
        }
      });
    }

    if (els.csResetLayoutBtn) {
      els.csResetLayoutBtn.addEventListener("click", function () {
        if (typeof resetPanelSizes === "function") resetPanelSizes();
      });
    }
    const csClearCacheBtn = document.getElementById("cs-clear-cache-btn");
    if (csClearCacheBtn) {
      csClearCacheBtn.addEventListener("click", function () {
        const t = tr();
        csClearCacheBtn.disabled = true;
        csClearCacheBtn.textContent = t.csCacheCleared || "Clearing...";
        state.chartCache.clear();
        const done = function () { window.location.reload(); };
        if (window.ZGCache && typeof window.ZGCache.clearAll === "function") {
          window.ZGCache.clearAll().then(done, done);
        } else {
          done();
        }
      });
    }

    const csById = function (id) { return document.getElementById(id); };
    const bindCsControl = function (node, evName, getter) {
      if (!node) return;
      node.addEventListener(evName, function () {
        getter();
        applyChartSettings(false);
      });
    };
    const bindCsPills = function (containerId, attrName, onPick) {
      const box = csById(containerId);
      if (!box) return;
      box.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[" + attrName + "]");
        if (!btn) return;
        const raw = btn.getAttribute(attrName);
        if (raw === null) return;
        onPick(raw);
        applyChartSettings(false);
      });
    };

    // Tab 1: Candles, Line/Area, Price Lines & Volume
    bindCsPills("cs-chart-type-pills", "data-cs-chart-type", function (v) { state.chartSettings.chartType = v; });
    bindCsControl(els.csChartType, "change", function () { state.chartSettings.chartType = els.csChartType.value; });
    bindCsControl(els.csUpColor, "input", function () { state.chartSettings.upColor = els.csUpColor.value; });
    bindCsControl(els.csDownColor, "input", function () { state.chartSettings.downColor = els.csDownColor.value; });
    bindCsControl(els.csBorderVis, "change", function () { state.chartSettings.borderVisible = els.csBorderVis.checked; });
    bindCsControl(els.csBorderUp, "input", function () { state.chartSettings.borderUpColor = els.csBorderUp.value; });
    bindCsControl(els.csBorderDown, "input", function () { state.chartSettings.borderDownColor = els.csBorderDown.value; });
    bindCsControl(els.csWickVis, "change", function () { state.chartSettings.wickVisible = els.csWickVis.checked; });
    bindCsControl(els.csWickUp, "input", function () { state.chartSettings.wickUpColor = els.csWickUp.value; });
    bindCsControl(els.csWickDown, "input", function () { state.chartSettings.wickDownColor = els.csWickDown.value; });
    bindCsPills("cs-line-width-pills", "data-cs-lw", function (v) { state.chartSettings.lineWidth = clampInt(v, 1, 4, 2); });
    bindCsControl(csById("cs-area-opacity"), "input", function () {
      state.chartSettings.areaOpacity = clampInt(csById("cs-area-opacity").value, 0, 80, 28);
    });
    bindCsControl(els.csLastPrice, "change", function () { state.chartSettings.lastPriceLine = els.csLastPrice.checked; });
    bindCsControl(csById("cs-last-price-label"), "change", function () {
      state.chartSettings.lastPriceLabel = csById("cs-last-price-label").checked;
    });
    bindCsPills("cs-lp-style-pills", "data-cs-lp-style", function (v) { state.chartSettings.lastPriceLineStyle = v; });
    bindCsControl(csById("cs-custom-lp-color"), "change", function () {
      state.chartSettings.useCustomLastPriceColor = csById("cs-custom-lp-color").checked;
    });
    bindCsControl(csById("cs-hl-lines"), "change", function () {
      state.chartSettings.highLowLines = csById("cs-hl-lines").checked;
    });
    bindCsControl(csById("cs-vol-custom"), "change", function () {
      state.chartSettings.useCustomVolColors = csById("cs-vol-custom").checked;
    });
    bindCsControl(csById("cs-vol-height"), "input", function () {
      state.chartSettings.volHeight = clampInt(csById("cs-vol-height").value, 8, 40, 18);
    });

    // Tab 2: Status Line & Legend
    bindCsControl(csById("cs-show-headline"), "change", function () { state.chartSettings.showHeadline = csById("cs-show-headline").checked; });
    bindCsControl(csById("cs-show-ohlc"), "change", function () { state.chartSettings.showOhlc = csById("cs-show-ohlc").checked; });
    bindCsControl(csById("cs-show-bar-change"), "change", function () { state.chartSettings.showBarChange = csById("cs-show-bar-change").checked; });
    bindCsControl(csById("cs-show-vol-legend"), "change", function () { state.chartSettings.showVolLegend = csById("cs-show-vol-legend").checked; });
    bindCsControl(csById("cs-show-ind-legend"), "change", function () { state.chartSettings.showIndLegend = csById("cs-show-ind-legend").checked; });
    bindCsControl(csById("cs-legend-backdrop"), "change", function () { state.chartSettings.legendBackdrop = csById("cs-legend-backdrop").checked; });
    bindCsControl(csById("cs-legend-size"), "input", function () {
      state.chartSettings.legendFontSize = clampInt(csById("cs-legend-size").value, 10, 16, 12);
    });

    // Tab 3: Scales & Axes
    bindCsPills("cs-price-mode-pills", "data-cs-price-mode", function (v) { state.chartSettings.priceMode = v; });
    bindCsControl(els.csPriceMode, "change", function () { state.chartSettings.priceMode = els.csPriceMode.value; });
    bindCsPills("cs-scale-pos-pills", "data-cs-scale-pos", function (v) { state.chartSettings.scalePos = v; });
    bindCsPills("cs-precision-pills", "data-cs-prec", function (v) { state.chartSettings.pricePrecision = v; });
    bindCsControl(els.csAutoScale, "change", function () { state.chartSettings.autoScale = els.csAutoScale.checked; });
    bindCsControl(els.csInvertScale, "change", function () { state.chartSettings.invertScale = els.csInvertScale.checked; });
    bindCsControl(csById("cs-price-border"), "change", function () { state.chartSettings.priceAxisBorder = csById("cs-price-border").checked; });
    bindCsControl(csById("cs-time-border"), "change", function () { state.chartSettings.timeAxisBorder = csById("cs-time-border").checked; });
    bindCsControl(csById("cs-wheel-zoom"), "change", function () { state.chartSettings.wheelZoom = csById("cs-wheel-zoom").checked; });
    bindCsControl(els.csRightOffset, "input", function () {
      state.chartSettings.rightOffset = clampInt(els.csRightOffset.value, 0, 80, 8);
      if (state.chart && state.currentCandles.length > 0) {
        state.chart.timeScale().scrollToPosition(state.chartSettings.rightOffset, false);
      }
    });
    bindCsControl(els.csMarginTop, "input", function () { state.chartSettings.marginTop = clampInt(els.csMarginTop.value, 0, 45, 8); });
    bindCsControl(els.csMarginBottom, "input", function () { state.chartSettings.marginBottom = clampInt(els.csMarginBottom.value, 0, 45, 8); });
    bindCsControl(els.csBarSpacing, "input", function () { state.chartSettings.barSpacing = clampInt(els.csBarSpacing.value, 2, 28, 8); });
    bindCsControl(els.csFontSize, "input", function () { state.chartSettings.chartFontSize = clampInt(els.csFontSize.value, 9, 18, 12); });

    // Tab 4: Canvas, Grid, Crosshair, Watermark & UI Styling
    const csThemePills = csById("cs-theme-pills");
    if (csThemePills) {
      csThemePills.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-cs-theme]");
        if (!btn) return;
        const targetTheme = btn.dataset.csTheme === "light" ? "light" : "dark";
        if (state.theme !== targetTheme) applyTheme(targetTheme);
        else syncChartSettingsModalUI();
      });
    }
    const csAccentSwatches = csById("cs-accent-swatches");
    if (csAccentSwatches) {
      csAccentSwatches.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-accent-hex]");
        if (!btn) return;
        const hex = btn.dataset.accentHex;
        if (HEX_COLOR_RE.test(hex)) {
          state.chartSettings.accentColor = hex;
          applyChartSettings(false);
        }
      });
    }
    bindCsPills("cs-bg-type-pills", "data-cs-bg-type", function (v) {
      state.chartSettings.bgType = v;
      if (v === "gradient") state.chartSettings.useCustomBg = true;
    });
    bindCsControl(els.csCustomBg, "change", function () { state.chartSettings.useCustomBg = els.csCustomBg.checked; });
    bindCsControl(els.csBgColor, "input", function () { state.chartSettings.bgColor = els.csBgColor.value; state.chartSettings.useCustomBg = true; });
    bindCsControl(els.csVertGrid, "change", function () { state.chartSettings.vertGrid = els.csVertGrid.checked; });
    bindCsControl(els.csHorzGrid, "change", function () { state.chartSettings.horzGrid = els.csHorzGrid.checked; });
    bindCsPills("cs-grid-style-pills", "data-cs-grid-style", function (v) { state.chartSettings.gridStyle = v; });
    bindCsControl(els.csCustomGrid, "change", function () { state.chartSettings.useCustomGrid = els.csCustomGrid.checked; });
    bindCsControl(els.csGridColor, "input", function () { state.chartSettings.gridColor = els.csGridColor.value; state.chartSettings.useCustomGrid = true; });
    bindCsPills("cs-xhair-mode-pills", "data-cs-xhair-mode", function (v) {
      state.chartSettings.crosshairMode = v;
      state.chartSettings.crosshairMagnet = v === "magnet";
    });
    bindCsControl(els.csCrosshairMagnet, "change", function () {
      state.chartSettings.crosshairMagnet = els.csCrosshairMagnet.checked;
      state.chartSettings.crosshairMode = els.csCrosshairMagnet.checked ? "magnet" : "normal";
    });
    bindCsPills("cs-xhair-style-pills", "data-cs-xhair-style", function (v) { state.chartSettings.crosshairStyle = v; });
    bindCsControl(csById("cs-custom-axis"), "change", function () { state.chartSettings.useCustomAxis = csById("cs-custom-axis").checked; });
    bindCsControl(els.csWatermark, "change", function () { state.chartSettings.watermark = els.csWatermark.checked; });
    bindCsControl(csById("cs-watermark-size"), "input", function () {
      state.chartSettings.watermarkSize = clampInt(csById("cs-watermark-size").value, 24, 88, 48);
    });
    bindCsPills("cs-radius-pills", "data-cs-radius", function (v) { state.chartSettings.panelRadius = v; });
    bindCsPills("cs-density-pills", "data-cs-density", function (v) { state.chartSettings.uiDensity = v; });

    // Tab 5: Global Drawings Studio
    bindCsPills("cs-draw-width-pills", "data-cs-dw", function (v) { state.chartSettings.drawWidth = clampInt(v, 1, 5, 2); });
    bindCsPills("cs-draw-style-pills", "data-cs-ds", function (v) { state.chartSettings.drawLineStyle = v; });
    bindCsControl(csById("cs-stay-draw"), "change", function () { state.chartSettings.drawStayMode = csById("cs-stay-draw").checked; });
    bindCsPills("cs-magnet-pills", "data-cs-magnet", function (v) { state.chartSettings.drawMagnetMode = v; });
    bindCsControl(csById("cs-magnet-radius"), "input", function () {
      state.chartSettings.drawMagnetRadius = clampInt(csById("cs-magnet-radius").value, 6, 42, 18);
    });
    bindCsControl(csById("cs-handle-size"), "input", function () {
      state.chartSettings.drawHandleSize = clampInt(csById("cs-handle-size").value, 3, 8, 5);
    });
    bindCsPills("cs-draw-scope-pills", "data-cs-draw-scope", function (v) { state.chartSettings.drawSyncScope = v; });
    bindCsControl(csById("cs-draw-ext-right"), "change", function () { state.chartSettings.drawExtendRight = csById("cs-draw-ext-right").checked; });
    bindCsControl(csById("cs-draw-midline"), "change", function () { state.chartSettings.drawShowMidline = csById("cs-draw-midline").checked; });
    bindCsControl(csById("cs-draw-auto-props"), "change", function () {
      state.chartSettings.drawAutoProps = csById("cs-draw-auto-props").checked;
      syncDrawingUI();
    });
    bindCsControl(csById("cs-draw-show-labels"), "change", function () { state.chartSettings.drawShowLabels = csById("cs-draw-show-labels").checked; });
    bindCsPills("cs-draw-lbl-style-pills", "data-cs-lbl-style", function (v) { state.chartSettings.drawLabelStyle = v; });
    bindCsPills("cs-draw-lbl-pos-pills", "data-cs-lbl-pos", function (v) { state.chartSettings.drawLabelPos = v; });
    bindCsControl(csById("cs-draw-font-size"), "input", function () {
      state.chartSettings.drawFontSize = clampInt(csById("cs-draw-font-size").value, 9, 22, 12);
    });
    bindCsPills("cs-fib-mode-pills", "data-cs-fib-mode", function (v) { state.chartSettings.drawFibMode = v; });
    const csApplyDrawAllBtn = csById("cs-apply-draw-all-btn");
    if (csApplyDrawAllBtn) {
      csApplyDrawAllBtn.addEventListener("click", function () {
        broadcastGlobalDrawConfig();
        const all = getAllDrawingManagers();
        for (let i = 0; i < all.length; i += 1) {
          if (typeof all[i].dm.applyDefaultsToAll === "function") all[i].dm.applyDefaultsToAll();
        }
        const origTxt = csApplyDrawAllBtn.textContent;
        csApplyDrawAllBtn.textContent = "✓";
        setTimeout(function () { csApplyDrawAllBtn.textContent = origTxt; }, 1000);
      });
    }

    // Tab 6: Workspace Panels, Risk Calculator & JSON Backup
    const triggerWorkspaceResize = function () {
      window.requestAnimationFrame(function () { window.dispatchEvent(new Event("resize")); });
    };
    bindCsControl(csById("cs-show-watchlist"), "change", function () {
      state.chartSettings.showWatchlist = csById("cs-show-watchlist").checked;
      triggerWorkspaceResize();
    });
    bindCsControl(csById("cs-show-details"), "change", function () {
      state.chartSettings.showDetails = csById("cs-show-details").checked;
      triggerWorkspaceResize();
    });
    bindCsControl(csById("cs-show-financials"), "change", function () {
      state.chartSettings.showFinancials = csById("cs-show-financials").checked;
    });
    bindCsControl(csById("cs-show-breadth"), "change", function () {
      state.chartSettings.showBreadth = csById("cs-show-breadth").checked;
    });
    bindCsControl(csById("cs-show-draw-bar"), "change", function () {
      state.chartSettings.showDrawBar = csById("cs-show-draw-bar").checked;
      triggerWorkspaceResize();
    });
    bindCsControl(els.csShowFavBar, "change", function () { state.chartSettings.showFavBar = els.csShowFavBar.checked; });
    bindCsControl(csById("cs-show-bottom-bar"), "change", function () {
      state.chartSettings.showBottomBar = csById("cs-show-bottom-bar").checked;
      triggerWorkspaceResize();
    });
    bindCsControl(els.csRiskCapital, "change", function () {
      const cap = Number(els.csRiskCapital.value);
      if (Number.isFinite(cap) && cap >= 100 && cap <= 100000000) {
        state.chartSettings.riskCapital = Math.round(cap);
        if (els.drawRiskCapital) els.drawRiskCapital.value = String(state.chartSettings.riskCapital);
      }
    });
    bindCsControl(els.csRiskPct, "change", function () {
      const rp = Number(els.csRiskPct.value);
      if (Number.isFinite(rp) && rp >= 0.1 && rp <= 50) {
        state.chartSettings.riskPct = Number(rp.toFixed(2));
        if (els.drawRiskPct) els.drawRiskPct.value = String(state.chartSettings.riskPct);
      }
    });

    const csExportBtn = csById("cs-export-settings-btn");
    if (csExportBtn) {
      csExportBtn.addEventListener("click", function () {
        try {
          const payload = JSON.stringify({
            app: "ZeroGreed",
            version: 2,
            theme: state.theme,
            chartSettings: state.chartSettings,
          }, null, 2);
          const blob = new Blob([payload], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = "zerogreed-settings.json";
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        } catch (_) {}
      });
    }
    const csImportBtn = csById("cs-import-settings-btn");
    const csImportFile = csById("cs-import-settings-file");
    if (csImportBtn && csImportFile) {
      csImportBtn.addEventListener("click", function () {
        csImportFile.value = "";
        csImportFile.click();
      });
      csImportFile.addEventListener("change", function () {
        const file = csImportFile.files && csImportFile.files[0];
        if (!file || file.size > 2 * 1024 * 1024) return;
        const reader = new FileReader();
        reader.onload = function () {
          try {
            const parsed = JSON.parse(String(reader.result || "{}"));
            const rawCs = (parsed && parsed.chartSettings && typeof parsed.chartSettings === "object")
              ? parsed.chartSettings
              : parsed;
            if (!rawCs || typeof rawCs !== "object") return;
            state.chartSettings = sanitizeChartSettings(rawCs);
            if (parsed && (parsed.theme === "dark" || parsed.theme === "light") && parsed.theme !== state.theme) {
              applyTheme(parsed.theme);
            } else {
              applyChartSettings(false);
            }
            triggerWorkspaceResize();
          } catch (_) {}
        };
        reader.readAsText(file);
      });
    }

    // Bar Replay Paper Trading Controls
    if (els.rpBuyBtn) els.rpBuyBtn.addEventListener("click", function () { openReplayPaperPos("long"); });
    if (els.rpSellBtn) els.rpSellBtn.addEventListener("click", function () { openReplayPaperPos("short"); });
    if (els.rpCloseBtn) els.rpCloseBtn.addEventListener("click", closeReplayPaperPos);
    if (els.rpLogBtn) els.rpLogBtn.addEventListener("click", logReplayLastTrade);

    // Market Screener & Interactive Heatmap Modal
    if (els.screenerOpenBtn) {
      els.screenerOpenBtn.addEventListener("click", function () {
        closeAllDropdowns(null);
        openScreenerModal();
      });
    }
    if (els.fundScreenerOpenBtn) {
      els.fundScreenerOpenBtn.addEventListener("click", function () {
        closeAllDropdowns(null);
        openScreenerModal("fundamental");
      });
    }
    if (els.screenerCloseBtn) els.screenerCloseBtn.addEventListener("click", closeScreenerModal);
    if (els.screenerBackdrop) {
      els.screenerBackdrop.addEventListener("click", function (ev) {
        if (ev.target === els.screenerBackdrop) closeScreenerModal();
      });
    }
    const scrViewBtns = document.querySelectorAll("button[data-scr-view]");
    for (let i = 0; i < scrViewBtns.length; i += 1) {
      scrViewBtns[i].addEventListener("click", function (ev) {
        state.screener.view = ev.currentTarget.dataset.scrView || "heatmap";
        renderScreenerContent();
      });
    }
    if (els.scrMarket) {
      els.scrMarket.addEventListener("change", function () {
        state.screener.market = els.scrMarket.value;
        renderScreenerContent();
      });
    }
    if (els.scrSearch) {
      els.scrSearch.addEventListener("input", function () {
        state.screener.search = els.scrSearch.value || "";
        renderScreenerContent();
      });
    }
    if (els.scrFilterChips) {
      els.scrFilterChips.addEventListener("click", function (ev) {
        const chip = ev.target.closest("button[data-scr-filter]");
        if (!chip) return;
        const flt = chip.dataset.scrFilter || "all";
        state.screener.filter = flt;
        const allChips = els.scrFilterChips.querySelectorAll("button[data-scr-filter]");
        for (let k = 0; k < allChips.length; k += 1) {
          allChips[k].classList.toggle("active", allChips[k] === chip);
        }
        if ((flt === "rsi_low" || flt === "rsi_high" || flt === "above_ema200" || flt === "vol_spike") && state.screener.metrics.size === 0) {
          runScreenerTechnicalScan();
        } else {
          renderScreenerContent();
        }
      });
    }
    if (els.scrScanBtn) {
      els.scrScanBtn.addEventListener("click", function () {
        state.screener.view = "table";
        runScreenerTechnicalScan();
      });
    }

    // Workspace Mode Switcher & Full Financials Entry Points
    if (els.modeChartBtn) {
      els.modeChartBtn.addEventListener("click", function () { setWorkspaceMode("chart"); });
    }
    if (els.modeFinancialsBtn) {
      els.modeFinancialsBtn.addEventListener("click", function () { setWorkspaceMode("financials"); });
    }
    if (els.finOpenBtn) {
      els.finOpenBtn.addEventListener("click", function () { setWorkspaceMode("financials"); });
    }
    if (els.dtFinOpenBtn) {
      els.dtFinOpenBtn.addEventListener("click", function () { setWorkspaceMode("financials"); });
    }

    // Seasonality & Historical Performance Modal
    if (els.seasonOpenBtn) {
      els.seasonOpenBtn.addEventListener("click", function () {
        closeAllDropdowns(null);
        openSeasonalityModal();
      });
    }
    if (els.seasonCloseBtn) els.seasonCloseBtn.addEventListener("click", closeSeasonalityModal);
    if (els.seasonBackdrop) {
      els.seasonBackdrop.addEventListener("click", function (ev) {
        if (ev.target === els.seasonBackdrop) closeSeasonalityModal();
      });
    }

    els.toggleAutoLines.addEventListener("click", function () {
      state.showAutoLines = !state.showAutoLines;
      syncScaleAndStyleUI();
      if (state.selectedItem) renderChart(state.selectedItem);
      if (state.layoutCount > 1) refreshMultiCharts(false);
    });

    els.btnExportPng.addEventListener("click", function () {
      closeAllDropdowns(null);
      exportChartPNG();
    });

    els.btnShareLink.addEventListener("click", function () {
      const url = window.location.href;
      closeAllDropdowns(null);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).catch(function () {});
      }
    });

    // Topbar timeframe pills + dropdown items (supports intraday 1m/5m/15m/1h/4h for crypto + 1d/1wk/1mo for all)
    const tfBtns = document.querySelectorAll("button[data-tf]");
    for (let i = 0; i < tfBtns.length; i += 1) {
      tfBtns[i].addEventListener("click", function (ev) {
        const val = ev.currentTarget.dataset.tf;
        const isLiveSym = Boolean(state.selectedItem && getLiveFeedFor(state.selectedItem.s, state.selectedItem.m));
        closeAllDropdowns(null);
        state.chartTf = val;
        if (isLiveSym && state.selectedItem) {
          const updated = Object.assign({}, state.selectedItem, { tf: val, isFreeAsset: true });
          state.selectedItem = updated;
          renderChart(updated);
          return;
        }
        if (state.wlTab === "patterns") {
          state.filters.patTf = val;
        }
        syncTopTfButtons(val, false);
        applyFilters();
      });
    }

    // Indicators dropdown
    els.indicatorsBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      toggleDropdown(els.indicatorsMenu, els.indicatorsBtn);
    });

    if (els.mobileSheetBackdrop) {
      els.mobileSheetBackdrop.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        closeAllDropdowns(null);
        closeIndicatorPopover();
        closeChartContextMenu();
      });
    }
    window.addEventListener("zg:sheet-sync", syncMobileSheetBackdrop);
    window.addEventListener("resize", syncMobileSheetBackdrop);

    document.addEventListener("click", function (ev) {
      if (!ev.target.closest(".popover-anchor") && !ev.target.closest("#draw-flyout") && !ev.target.closest("#obj-tree-popover") && !ev.target.closest("#draw-toolbar") && !ev.target.closest("#zg-color-popover")) {
        closeAllDropdowns(null);
      }
      if (els.chartCtxMenu && !els.chartCtxMenu.classList.contains("hidden") && !ev.target.closest("#chart-ctx-menu")) {
        closeChartContextMenu();
      }
    });

    els.indicatorsMenu.addEventListener("change", function (ev) {
      const box = ev.target.closest("input[data-ind]");
      if (!box) return;
      state.indicators[box.dataset.ind] = Boolean(box.checked);
      saveIndicators();
      syncIndicatorCheckboxes();
      if (box.dataset.ind === "sd_nawaf") refreshMainSeriesForStrategy();
      renderIndicators(getDisplayedCandles());
    });

    // Pattern Scanner Modal (on-demand!)
    els.patternsOpenBtn.addEventListener("click", function () {
      closeAllDropdowns(null);
      openPatternsModal();
    });
    els.activePatChange.addEventListener("click", openPatternsModal);
    els.patternsModalClose.addEventListener("click", closePatternsModal);
    els.patternsModalBackdrop.addEventListener("click", function (ev) {
      if (ev.target === els.patternsModalBackdrop) closePatternsModal();
    });

    if (els.pmMtfOnly) {
      els.pmMtfOnly.addEventListener("click", function () {
        state.filters.mtfOnly = !state.filters.mtfOnly;
        els.pmMtfOnly.classList.toggle("active-soft", state.filters.mtfOnly);
      });
    }

    els.pmShowAll.addEventListener("click", function () {
      state.filters.pattern = "all";
      state.filters.market = els.pmMarket ? els.pmMarket.value : "all";
      state.filters.patTf = els.pmTf.value;
      state.filters.status = els.pmStatus.value;
      state.filters.direction = els.pmDirection.value;
      state.wlTab = "patterns";
      syncWlTabs();
      closePatternsModal();
      applyFilters();
    });

    els.pmGrid.addEventListener("click", function (ev) {
      const card = ev.target.closest("button[data-pick-pattern]");
      if (!card) return;
      state.filters.pattern = card.dataset.pickPattern;
      state.filters.market = els.pmMarket ? els.pmMarket.value : "all";
      state.filters.patTf = els.pmTf.value;
      state.filters.status = els.pmStatus.value;
      state.filters.direction = els.pmDirection.value;
      state.wlTab = "patterns";
      syncWlTabs();
      closePatternsModal();
      applyFilters();
    });

    els.activePatClear.addEventListener("click", function () {
      state.filters.pattern = "all";
      state.filters.market = "all";
      state.filters.patTf = "all";
      state.filters.status = "all";
      state.filters.direction = "all";
      state.filters.mtfOnly = false;
      applyFilters();
    });

    // Drawings Backup Export/Import
    els.btnExportDrawings.addEventListener("click", function () {
      if (!state.drawingManager) return;
      const txt = state.drawingManager.exportAllJSON();
      const blob = new Blob([txt], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "chart_drawings_backup.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });

    els.btnImportDrawings.addEventListener("click", function () {
      els.importDrawingsFile.click();
    });

    els.importDrawingsFile.addEventListener("change", function () {
      const file = els.importDrawingsFile.files && els.importDrawingsFile.files[0];
      if (!file || file.size > 2 * 1024 * 1024 || !state.drawingManager) return;
      const reader = new FileReader();
      reader.onload = function () {
        state.drawingManager.importAllJSON(String(reader.result || ""));
        syncMultiChartDrawings(0);
        els.importDrawingsFile.value = "";
      };
      reader.readAsText(file);
    });

    // Watchlist tabs + Market dropdown items
    const wlTabs = document.querySelectorAll("button[data-wl-tab]");
    for (let i = 0; i < wlTabs.length; i += 1) {
      wlTabs[i].addEventListener("click", function (ev) {
        state.wlTab = ev.currentTarget.dataset.wlTab;
        closeAllDropdowns(null);
        syncWlTabs();
        applyFilters();
      });
    }

    // Market pills inside Watchlist
    const mktBtns = document.querySelectorAll("button[data-market]");
    for (let i = 0; i < mktBtns.length; i += 1) {
      mktBtns[i].addEventListener("click", function (ev) {
        const val = ev.currentTarget.dataset.market;
        state.filters.market = val;
        for (let j = 0; j < mktBtns.length; j += 1) {
          mktBtns[j].classList.toggle("active", mktBtns[j].dataset.market === val);
        }
        applyFilters();
      });
    }

    els.dtFavBtn.addEventListener("click", function () {
      if (state.selectedItem) toggleFavorite(state.selectedItem.s);
    });

    // Grouped Drawing Toolbar + Flyout Dropdowns
    els.drawToolbar.addEventListener("click", function (ev) {
      const caret = ev.target.closest("button[data-flyout-group]");
      if (caret) {
        ev.stopPropagation();
        openDrawFlyout(caret.dataset.flyoutGroup, caret.parentElement || caret);
        return;
      }
      const btn = ev.target.closest("button");
      const activeDm = getActiveDrawingManager();
      if (!btn || !activeDm) return;
      if (btn.dataset.drawGroup && btn.dataset.drawTool) {
        const gid = btn.dataset.drawGroup;
        const tid = btn.dataset.drawTool;
        const grp = DRAW_GROUPS.find(function (g) { return g.id === gid; });
        if (grp && grp.tools.length > 1 && activeDm.activeTool === tid) {
          ev.stopPropagation();
          openDrawFlyout(gid, btn.parentElement || btn);
          return;
        }
        closeAllDropdowns(null);
        broadcastDrawTool(tid);
        return;
      }
      const action = btn.dataset.drawAction;
      if (action === "magnet") broadcastDrawMagnet(!activeDm.magnet);
      else if (action === "lock") broadcastDrawLocked(!activeDm.locked);
      else if (action === "hide") broadcastDrawHidden(!activeDm.hidden);
      else if (action === "objects") { ev.stopPropagation(); openObjectTree(btn); }
      else if (action === "undo") activeDm.undo();
      else if (action === "clear") activeDm.clearAll();
    });

    els.drawToolbar.addEventListener("contextmenu", function (ev) {
      const btn = ev.target.closest("button[data-draw-group]");
      if (!btn) return;
      const gid = btn.dataset.drawGroup;
      const grp = DRAW_GROUPS.find(function (g) { return g.id === gid; });
      if (grp && grp.tools.length > 1) {
        ev.preventDefault();
        openDrawFlyout(gid, btn.parentElement || btn);
      }
    });

    if (els.drawFlyout) {
      els.drawFlyout.addEventListener("click", function (ev) {
        const star = ev.target.closest("button[data-fav-tool-toggle]");
        if (star) {
          ev.stopPropagation();
          const tid = star.dataset.favToolToggle;
          toggleFavDrawingTool(tid);
          const on = (state.chartSettings.favTools || []).indexOf(tid) !== -1;
          star.classList.toggle("starred", on);
          star.textContent = on ? "★" : "☆";
          return;
        }
        const item = ev.target.closest("button[data-flyout-tool]");
        if (!item || !state.drawingManager) return;
        const tid = item.dataset.flyoutTool;
        const gid = item.dataset.flyoutGroupId;
        if (gid) state.groupActiveTool[gid] = tid;
        broadcastDrawTool(tid);
        closeAllDropdowns(null);
      });
    }

    if (els.drawColorPill) {
      els.drawColorPill.addEventListener("click", function () {
        if (!state.drawingManager || !window.ZGColorPicker) return;
        const active = getActiveDrawingManager();
        const ds = active ? active.getStateSnapshot() : null;
        const sel = ds && ds.selected;
        const activeType = sel ? sel.type : (ds ? ds.tool : "trendline");
        const fallbackCol = activeType === "demand_zone" ? "#0f6b1e" : (activeType === "supply_zone" ? "#b91c1c" : (ds ? ds.color : "#2962ff"));
        const curColor = (sel && sel.color) || fallbackCol;
        const curAlpha = (sel && typeof sel.opacity === "number") ? sel.opacity : (ds && typeof ds.opacity === "number" ? ds.opacity : 1);
        window.ZGColorPicker.open(els.drawColorPill, {
          color: curColor,
          alpha: curAlpha,
          showAlpha: true,
          onChange: function (res) {
            window.ZGColorPicker.updatePill(els.drawColorPill, res.hex, res.alpha);
            broadcastDrawStyle({ color: res.hex, opacity: res.alpha });
          },
        });
      });
    }
    const drawFillPillBtn = document.getElementById("draw-fill-pill");
    if (drawFillPillBtn) {
      drawFillPillBtn.addEventListener("click", function () {
        if (!state.drawingManager || !window.ZGColorPicker) return;
        const active = getActiveDrawingManager();
        const ds = active ? active.getStateSnapshot() : null;
        const sel = ds && ds.selected;
        const curFill = (sel && (sel.fillColor || sel.color)) || (ds ? ds.color : "#2962ff");
        const curFillA = (sel && typeof sel.fillOpacity === "number") ? sel.fillOpacity : 0.18;
        window.ZGColorPicker.open(drawFillPillBtn, {
          color: curFill,
          alpha: curFillA,
          showAlpha: true,
          onChange: function (res) {
            const clampedA = Math.max(0, Math.min(0.85, res.alpha));
            window.ZGColorPicker.updatePill(drawFillPillBtn, res.hex, clampedA);
            broadcastDrawStyle({ fillEnabled: clampedA > 0, fillColor: res.hex, fillOpacity: clampedA });
          },
        });
      });
    }
    if (els.drawWidthPills) {
      els.drawWidthPills.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-dp-width]");
        if (!btn || !state.drawingManager) return;
        broadcastDrawStyle({ width: Number(btn.dataset.dpWidth) || 1 });
      });
    }
    if (els.drawStylePills) {
      els.drawStylePills.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-dp-style]");
        if (!btn || !state.drawingManager) return;
        broadcastDrawStyle({ lineStyle: btn.dataset.dpStyle });
      });
    }
    els.drawColors.addEventListener("click", function (ev) {
      const btn = ev.target.closest("button[data-color-hex]");
      if (!btn || !state.drawingManager) return;
      broadcastDrawStyle({ color: btn.dataset.colorHex });
    });
    if (els.drawCustomColor) {
      els.drawCustomColor.addEventListener("input", function () {
        if (state.drawingManager) broadcastDrawStyle({ color: els.drawCustomColor.value });
      });
    }
    els.drawWidth.addEventListener("change", function () {
      if (state.drawingManager) broadcastDrawStyle({ width: Number(els.drawWidth.value) });
    });
    els.drawLineStyle.addEventListener("change", function () {
      if (state.drawingManager) broadcastDrawStyle({ lineStyle: els.drawLineStyle.value });
    });
    if (els.drawTplSelect) {
      els.drawTplSelect.addEventListener("change", function () {
        if (!els.drawTplSelect.value) return;
        applyDrawingTemplateById(els.drawTplSelect.value, null);
      });
    }
    if (els.drawSyncTf) {
      els.drawSyncTf.addEventListener("click", function () {
        const dm = getActiveDrawingManager();
        const sel = dm ? dm.getSelected() : null;
        if (sel) {
          const nextScope = sel.syncScope === "tf" ? "all" : "tf";
          dm.updateDrawingById(sel.id, { syncScope: nextScope }, false);
        }
      });
    }
    if (els.drawFillOpacity) {
      els.drawFillOpacity.addEventListener("input", function () {
        const pct = Math.max(0, Math.min(85, Number(els.drawFillOpacity.value) || 0));
        if (els.drawFillOpacityVal) els.drawFillOpacityVal.textContent = pct + "%";
        const fo = Number((pct / 100).toFixed(2));
        const active = getActiveDrawingManager();
        if (!active) return;
        const all = getAllDrawingManagers();
        for (let i = 0; i < all.length; i += 1) {
          all[i].dm.setDefaultStyle({ fillOpacity: fo });
        }
        const sel = active.getSelected();
        if (sel) {
          active.updateDrawingById(sel.id, { fillEnabled: pct > 0, fillOpacity: fo }, true);
        }
      });
    }
    if (els.drawLabelPosWrap) {
      els.drawLabelPosWrap.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-label-pos]");
        if (!btn || !state.drawingManager) return;
        const pos = btn.dataset.labelPos;
        if (pos === "left" || pos === "center" || pos === "right") {
          broadcastDrawStyle({ labelPos: pos });
        }
      });
    }
    if (els.drawExtRight) {
      els.drawExtRight.addEventListener("click", function () {
        const dm = getActiveDrawingManager();
        const sel = dm ? dm.getSelected() : null;
        if (sel) {
          const isZone = sel.type === "demand_zone" || sel.type === "supply_zone";
          const curExt = isZone ? (sel.extendRight !== false) : Boolean(sel.extendRight);
          dm.updateDrawingById(sel.id, { extendRight: !curExt }, false);
        }
      });
    }
    if (els.drawExtLeft) {
      els.drawExtLeft.addEventListener("click", function () {
        const dm = getActiveDrawingManager();
        const sel = dm ? dm.getSelected() : null;
        if (sel) dm.updateDrawingById(sel.id, { extendLeft: !sel.extendLeft }, false);
      });
    }
    if (els.drawLockOne) {
      els.drawLockOne.addEventListener("click", function () {
        const dm = getActiveDrawingManager();
        const sel = dm ? dm.getSelected() : null;
        if (sel) dm.updateDrawingById(sel.id, { locked: !sel.locked }, false);
      });
    }
    if (els.drawCloneSel) {
      els.drawCloneSel.addEventListener("click", function () {
        const dm = getActiveDrawingManager();
        const sel = dm ? dm.getSelected() : null;
        if (sel) dm.duplicateById(sel.id);
      });
    }
    if (els.drawSettingsOpen) {
      els.drawSettingsOpen.addEventListener("click", function () {
        const dm = getActiveDrawingManager();
        const sel = dm ? dm.getSelected() : null;
        if (sel) openDrawingSettingsModal(sel, state.activeDrawPaneIdx);
      });
    }
    els.drawDeleteSel.addEventListener("click", function () {
      const dm = getActiveDrawingManager();
      if (dm) dm.deleteSelected();
    });
    els.drawDone.addEventListener("click", function () {
      const dm = getActiveDrawingManager();
      if (dm) dm.finishDraft(false);
    });
    const applyFloatingRR = function (rawVal) {
      const rr = Number(rawVal);
      if (!Number.isFinite(rr) || rr < 0.1 || rr > 50) return;
      const cleanRr = Number(rr.toFixed(2));
      state.chartSettings.defaultRR = cleanRr;
      saveChartSettings(false);
      broadcastDrawRiskConfig(buildRiskConfigPayload({ rrRatio: cleanRr, applyRR: true }));
      const active = getActiveDrawingManager();
      if (active) syncDrawingUI(active.getStateSnapshot());
    };
    if (els.drawRrPills) {
      els.drawRrPills.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-rr]");
        if (!btn) return;
        applyFloatingRR(btn.dataset.rr);
      });
    }
    if (els.drawRrInput) {
      els.drawRrInput.addEventListener("input", function () {
        applyFloatingRR(els.drawRrInput.value);
      });
    }
    if (els.drawRiskModePills) {
      els.drawRiskModePills.addEventListener("click", function (ev) {
        const btn = ev.target.closest("button[data-risk-mode]");
        if (!btn) return;
        const mode = btn.dataset.riskMode === "pct" ? "pct" : "amount";
        state.chartSettings.riskMode = mode;
        saveChartSettings(false);
        broadcastDrawRiskConfig(buildRiskConfigPayload({ riskMode: mode }));
        const active = getActiveDrawingManager();
        if (active) syncDrawingUI(active.getStateSnapshot());
      });
    }
    if (els.drawRiskAmount) {
      els.drawRiskAmount.addEventListener("input", function () {
        const ra = Number(els.drawRiskAmount.value);
        if (!Number.isFinite(ra) || ra < 1 || ra > 100000000) return;
        state.chartSettings.riskAmount = Number(ra.toFixed(2));
        saveChartSettings(false);
        broadcastDrawRiskConfig(buildRiskConfigPayload({ riskAmount: state.chartSettings.riskAmount }));
        const active = getActiveDrawingManager();
        if (active) syncDrawingUI(active.getStateSnapshot());
      });
    }
    if (els.drawRiskCapital) {
      els.drawRiskCapital.addEventListener("input", function () {
        const cap = Number(els.drawRiskCapital.value);
        if (!Number.isFinite(cap) || cap < 100 || cap > 100000000) return;
        state.chartSettings.riskCapital = Math.round(cap);
        saveChartSettings(false);
        broadcastDrawRiskConfig(buildRiskConfigPayload({ capital: state.chartSettings.riskCapital }));
        const active = getActiveDrawingManager();
        if (active) syncDrawingUI(active.getStateSnapshot());
      });
    }
    if (els.drawRiskPct) {
      els.drawRiskPct.addEventListener("input", function () {
        const rp = Number(els.drawRiskPct.value);
        if (!Number.isFinite(rp) || rp < 0.1 || rp > 50) return;
        state.chartSettings.riskPct = Number(rp.toFixed(2));
        saveChartSettings(false);
        broadcastDrawRiskConfig(buildRiskConfigPayload({ riskPct: state.chartSettings.riskPct }));
        const active = getActiveDrawingManager();
        if (active) syncDrawingUI(active.getStateSnapshot());
      });
    }

    els.textModalOk.addEventListener("click", function () { closeTextModal(true); });
    els.textModalCancel.addEventListener("click", function () { closeTextModal(false); });
    els.textModalInput.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") { ev.preventDefault(); closeTextModal(true); }
      else if (ev.key === "Escape") { ev.preventDefault(); closeTextModal(false); }
    });

    // Watchlist clicks + sector collapse/expand + hover prefetch
    const wlGroupSectorBtn = document.getElementById("wl-group-sector-btn");
    if (wlGroupSectorBtn) {
      wlGroupSectorBtn.addEventListener("click", function () {
        state.groupBySector = !state.groupBySector;
        try { window.localStorage.setItem("zg_wl_group_sector", state.groupBySector ? "1" : "0"); } catch (_) {}
        syncSectorGroupBtn();
        applyFilters();
      });
    }

    els.tbody.addEventListener("click", function (ev) {
      const secRow = ev.target.closest("tr[data-sector-key]");
      if (secRow) {
        const key = secRow.dataset.sectorKey;
        if (key) {
          if (state.collapsedSectors.has(key)) state.collapsedSectors.delete(key);
          else state.collapsedSectors.add(key);
          renderWatchlist();
        }
        return;
      }
      const rmBtn = ev.target.closest("button[data-rm-wl-sym]");
      if (rmBtn) {
        ev.stopPropagation();
        const wl = getActiveCustomWatchlist();
        if (wl) toggleSymbolInWatchlist(wl.id, rmBtn.dataset.rmWlSym, false);
        return;
      }
      const starBtn = ev.target.closest("button[data-fav-sym]");
      if (starBtn) {
        ev.stopPropagation();
        toggleFavorite(starBtn.dataset.favSym);
        return;
      }
      const trEl = ev.target.closest("tr[data-id]");
      if (!trEl) return;
      const it = state.byId.get(trEl.dataset.id);
      if (it) selectItem(it, Number(trEl.dataset.idx));
    });

    els.tbody.addEventListener("mouseover", function (ev) {
      const trEl = ev.target.closest("tr[data-id]");
      if (!trEl) return;
      const it = state.byId.get(trEl.dataset.id);
      if (it && !state.chartCache.has(it.ck) && !state.inflight.has(it.ck)) {
        fetchCandles(it.ck).catch(function () {});
      }
    });

    els.filterSearch.addEventListener("input", function () {
      clearTimeout(state.searchTimer);
      state.searchTimer = setTimeout(function () {
        state.filters.search = els.filterSearch.value;
        applyFilters();
      }, 60);
    });

    const ths = document.querySelectorAll("th.sortable");
    for (let i = 0; i < ths.length; i += 1) {
      ths[i].addEventListener("click", function (ev) {
        const key = ev.currentTarget.dataset.sort;
        if (!key) return;
        if (state.sortKey === key) state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
        else {
          state.sortKey = key;
          state.sortDir = key === "s" || key === "p" ? "asc" : "desc";
        }
        applyFilters();
      });
    }

    document.addEventListener("keydown", function (ev) {
      if (ev.target && (ev.target.tagName === "INPUT" || ev.target.tagName === "SELECT" || ev.target.tagName === "TEXTAREA")) {
        return;
      }
      if (ev.key === "Escape") {
        if (state.chartFullscreen) {
          setChartFullscreen(false, false);
          return;
        }
        closePatternsModal();
        closeChartSettingsModal();
        closeDrawingSettingsModal();
        closeShortcutsModal();
        closeScreenerModal();
        closeSeasonalityModal();
        closeWlModal();
        closeQuickSearch();
        closeJournalModal();
        closeChartContextMenu();
        closeAllDropdowns(null);
        if (state.replay.active) exitReplayMode(false);
        if (state.drawingManager) broadcastDrawTool("cursor");
        return;
      }
      if (ev.altKey && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey && (ev.code === "KeyF" || ev.key.toLowerCase() === "f")) {
        ev.preventDefault();
        setWorkspaceMode(state.workspaceMode === "financials" ? "chart" : "financials");
        return;
      }
      if (ev.shiftKey && !ev.ctrlKey && !ev.metaKey && !ev.altKey && (ev.code === "KeyF" || ev.key.toLowerCase() === "f")) {
        ev.preventDefault();
        setChartFullscreen(!state.chartFullscreen, false);
        return;
      }
      if (ev.shiftKey && !ev.ctrlKey && !ev.metaKey && !ev.altKey && (ev.code === "KeyL" || ev.key.toLowerCase() === "l")) {
        ev.preventDefault();
        state.chartSettings.priceMode = state.chartSettings.priceMode === "log" ? "normal" : "log";
        applyChartSettings(false);
        return;
      }
      if ((ev.ctrlKey || ev.metaKey) && (ev.code === "KeyK" || ev.key.toLowerCase() === "k")) {
        ev.preventDefault();
        openQuickSearch("");
        return;
      }
      const anyModalOpen =
        !els.patternsModalBackdrop.classList.contains("hidden") ||
        (els.csBackdrop && !els.csBackdrop.classList.contains("hidden")) ||
        (els.dsBackdrop && !els.dsBackdrop.classList.contains("hidden")) ||
        (els.shortcutsBackdrop && !els.shortcutsBackdrop.classList.contains("hidden")) ||
        (els.screenerBackdrop && !els.screenerBackdrop.classList.contains("hidden")) ||
        (els.seasonBackdrop && !els.seasonBackdrop.classList.contains("hidden")) ||
        (els.wlModalBackdrop && !els.wlModalBackdrop.classList.contains("hidden")) ||
        (els.quickSearchBackdrop && !els.quickSearchBackdrop.classList.contains("hidden")) ||
        (els.journalModalBackdrop && !els.journalModalBackdrop.classList.contains("hidden")) ||
        (document.getElementById("auth-modal-backdrop") && !document.getElementById("auth-modal-backdrop").classList.contains("hidden")) ||
        (document.getElementById("alerts-modal-backdrop") && !document.getElementById("alerts-modal-backdrop").classList.contains("hidden")) ||
        (document.getElementById("owner-stats-modal-backdrop") && !document.getElementById("owner-stats-modal-backdrop").classList.contains("hidden")) ||
        (document.getElementById("landing-view") && !document.getElementById("landing-view").classList.contains("hidden"));
      if (anyModalOpen) return;

      // Drawing & Tool Keyboard Shortcuts (uses ev.code so Arabic & English keyboards BOTH work!)
      const activeDm = getActiveDrawingManager();
      if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && activeDm) {
        if (ev.code === "KeyF") {
          ev.preventDefault();
          closeAllDropdowns(null);
          broadcastDrawTool("demand_zone");
          return;
        }
        if (ev.code === "KeyD") {
          ev.preventDefault();
          closeAllDropdowns(null);
          broadcastDrawTool("supply_zone");
          return;
        }
      }
      if (ev.altKey && !ev.ctrlKey && !ev.metaKey && ev.code === "KeyR") {
        ev.preventDefault();
        closeAllDropdowns(null);
        resetChartView();
        return;
      }
      if (ev.altKey && !ev.ctrlKey && !ev.metaKey && activeDm) {
        const altTools = {
          KeyT: "trendline",
          KeyH: "hline",
          KeyV: "vline",
          KeyJ: "hray",
          KeyC: "channel",
          KeyI: "fib",
          KeyE: "fib_ext",
          KeyL: "long_pos",
          KeyS: "short_pos",
          KeyQ: "price_range",
          KeyK: "frvp",
          KeyA: "avwap",
          KeyM: "measure",
          KeyN: "text",
          KeyB: "brush",
          KeyP: "polyline",
        };
        if (altTools[ev.code]) {
          ev.preventDefault();
          closeAllDropdowns(null);
          broadcastDrawTool(altTools[ev.code]);
          return;
        }
        if (ev.code === "KeyG") {
          ev.preventDefault();
          broadcastDrawMagnet(!activeDm.magnet);
          return;
        }
        if (ev.code === "KeyO") {
          ev.preventDefault();
          const objBtn = els.drawToolbar ? els.drawToolbar.querySelector('button[data-draw-action="objects"]') : null;
          openObjectTree(objBtn);
          return;
        }
        if (ev.code === "KeyD" && activeDm.selectedId) {
          ev.preventDefault();
          activeDm.duplicateById(activeDm.selectedId);
          return;
        }
      }

      if (ev.key === "?" || (ev.shiftKey && ev.code === "Slash")) {
        ev.preventDefault();
        openShortcutsModal();
        return;
      }

      if (ev.key === "/") {
        ev.preventDefault();
        openQuickSearch("");
        return;
      }
      if (!ev.ctrlKey && !ev.metaKey && !ev.altKey && ev.key.length === 1 && /[A-Za-z0-9\u0600-\u06FF\u0660-\u0669\u06F0-\u06F9]/.test(ev.key)) {
        ev.preventDefault();
        openQuickSearch(ev.key);
        return;
      }

      if (activeDm) {
        if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") {
          ev.preventDefault();
          activeDm.undo();
          return;
        }
        if (ev.key === "Enter" && activeDm.draft && activeDm.draft.type === "polyline") {
          ev.preventDefault();
          activeDm.finishDraft(false);
          return;
        }
        if ((ev.key === "Delete" || ev.key === "Backspace") && activeDm.selectedId) {
          ev.preventDefault();
          activeDm.deleteSelected();
          return;
        }
      }
      if (!state.filtered.length || (ev.key !== "ArrowDown" && ev.key !== "ArrowUp")) return;
      ev.preventDefault();
      const idx = state.filtered.findIndex(function (x) { return x.id === state.selectedId; });
      const next = ev.key === "ArrowDown" ? Math.min(state.filtered.length - 1, Math.max(0, idx + 1)) : Math.max(0, idx - 1);
      selectItem(state.filtered[next], next);
    });
  }

  async function init() {
    loadFavorites();
    loadCustomWatchlists();
    loadJournal();
    loadIndicators();
    loadChartSettings();
    loadPanelSizes();
    buildDrawingToolbar();
    syncIndicatorCheckboxes();
    updateIndicatorLabels();
    renderIndTemplatesList();
    renderCustomWatchlistsMenu();
    renderFavDrawBar();
    populateDrawTemplateSelects();
    syncChartSettingsModalUI();
    syncLayoutUI();
    applyPanelSizes();
    applyTheme(readSavedTheme());
    applyLang(readInitialLang(), false);
    bindEvents();
    const indQpClose = document.getElementById("ind-qp-close");
    if (indQpClose) indQpClose.addEventListener("click", closeIndicatorPopover);
    document.addEventListener("pointerdown", function (ev) {
      const pop = document.getElementById("ind-quick-popover");
      if (!pop || pop.classList.contains("hidden")) return;
      if (pop.contains(ev.target)) return;
      if (ev.target && ev.target.closest && (ev.target.closest(".ind-legend-pill") || ev.target.closest("#zg-color-popover"))) return;
      closeIndicatorPopover();
    });
    bindPanelResizers();
    bindDrawPropsDrag();
    bindFavBarDrag();

    if (window.ZeroGreedOwnerAnalytics && typeof window.ZeroGreedOwnerAnalytics.init === "function") {
      state.ownerAnalytics = window.ZeroGreedOwnerAnalytics.init({
        getLang: function () { return state.lang; },
        getContext: function () {
          const isScrOpen = Boolean(els.screenerBackdrop && !els.screenerBackdrop.classList.contains("hidden"));
          const isLanding = Boolean(document.getElementById("landing-view") && !document.getElementById("landing-view").classList.contains("hidden"));
          return {
            viewMode: isLanding ? "landing" : (isScrOpen ? "screener" : (state.workspaceMode || "chart")),
            symbol: state.selectedItem ? state.selectedItem.s : "",
            market: state.selectedItem ? state.selectedItem.m : "",
            timeframe: state.chartTf || "1d",
            tab: state.wlTab || "",
          };
        },
        getSymbolName: function (sym) {
          const code = String(sym || "").trim().toUpperCase();
          if (!code || !Array.isArray(state.allSymbolItems)) return "";
          const found = state.allSymbolItems.find(function (it) { return it.s === code; });
          if (!found) return "";
          return (state.lang === "en" && found.ne) ? found.ne : (found.n || "");
        },
        onOpenSymbol: function (sym, mkt) {
          const code = String(sym || "").trim().toUpperCase();
          if (!code || !SAFE_SYM.test(code)) return;
          if (state.workspaceMode !== "chart") setWorkspaceMode("chart");
          const found = Array.isArray(state.allSymbolItems)
            ? state.allSymbolItems.find(function (it) { return it.s === code; })
            : null;
          if (found) {
            state.wlTab = found.m === "saudi" ? "saudi" : found.m === "us" ? "us" : "global_crypto";
            syncWlTabs();
            applyFilters();
            const idx = state.filtered.findIndex(function (it) { return it.s === code; });
            if (idx >= 0) {
              selectItem(state.filtered[idx], idx);
              return;
            }
            const tf = found.tfs && found.tfs.indexOf("1d") !== -1 ? "1d" : ((found.tfs && found.tfs[0]) || "1d");
            selectItem(Object.assign({ id: "free_" + found.s + "_" + tf, tf: tf, isFreeAsset: true }, found), -1);
            return;
          }
          selectItem({ id: "free_" + code + "_1d", s: code, n: code, m: mkt || (/^\d{4,6}$/.test(code) ? "saudi" : "us"), tf: "1d", isFreeAsset: true }, -1);
        },
      });
    }

    if (typeof window.initZeroGreedAuthUI === "function") {
      state.authUI = window.initZeroGreedAuthUI({
        getLang: function () { return state.lang; },
        getTheme: function () { return state.theme; },
        onAuthStateChanged: function (user, cloud) {
          if (state.ownerAnalytics) state.ownerAnalytics.onAuthChanged(user, cloud);
        },
        onSignedOut: function () {
          try {
            const fixedKeys = [FAVS_KEY, CUSTOM_WL_KEY, JOURNAL_KEY, CHART_SETTINGS_KEY, IND_KEY, "zg_draw_tool_defaults_v1"];
            for (let i = 0; i < fixedKeys.length; i += 1) {
              window.localStorage.removeItem(fixedKeys[i]);
            }
            const toRemove = [];
            for (let i = 0; i < window.localStorage.length; i += 1) {
              const k = window.localStorage.key(i);
              if (k && k.indexOf("tv_drawings_v1_") === 0) toRemove.push(k);
            }
            for (let i = 0; i < toRemove.length; i += 1) {
              window.localStorage.removeItem(toRemove[i]);
            }
          } catch (_) {}
          state.favorites.clear();
          state.customWatchlists = [];
          state.journalEntries = [];
          state.priceAlerts = [];
          try {
            syncChartPriceAlerts();
            syncMultiChartDrawings(-1);
            renderCustomWatchlistsMenu();
            if (state.selectedItem) updateFavStar(els.dtFavBtn, state.selectedItem.s);
            if (state.wlTab === "favs" || getActiveCustomWatchlist()) {
              state.wlTab = "saudi";
              syncWlTabs();
              applyFilters();
            } else {
              renderWatchlist();
            }
            if (els.journalModalBackdrop && !els.journalModalBackdrop.classList.contains("hidden")) {
              renderJournalModal();
            }
          } catch (_) {}
        },
        toggleLang: function () { applyLang(state.lang === "ar" ? "en" : "ar", true); },
        toggleTheme: function () { applyTheme(state.theme === "dark" ? "light" : "dark"); },
        getSelectedItem: function () { return state.selectedItem; },
        getActiveChartKey: function () { return state.activeChartKey; },
        getCurrentLocalDrawings: function () {
          return state.drawingManager ? state.drawingManager.drawings : [];
        },
        getLocalDrawingsForKey: function (key) {
          return state.drawingManager ? state.drawingManager.getDrawingsForKey(key) : [];
        },
        applyCloudDrawings: function (chartKey, items) {
          if (state.drawingManager) state.drawingManager.applyCloudDrawings(chartKey, items);
          syncMultiChartDrawings(0);
        },
        applyCloudChartSettings: function (cloudSettings) {
          if (!cloudSettings || typeof cloudSettings !== "object") return;
          if (cloudSettings.theme === "light" || cloudSettings.theme === "dark") {
            applyTheme(cloudSettings.theme);
          }
          state.chartSettings = sanitizeChartSettings(cloudSettings);
          populateDrawTemplateSelects();
          applyChartSettings(true);
        },
        applyCloudIndicators: function (cloudInds) {
          if (!cloudInds || typeof cloudInds !== "object") return;
          applyIndicatorPayload(cloudInds);
          saveIndicators(true);
          syncIndicatorCheckboxes();
          updateIndicatorLabels();
          renderIndicators(state.currentCandles);
        },
        applyCloudWatchlists: function (cloudWl) {
          const parsed = sanitizeCustomWatchlists(cloudWl);
          if (!parsed.length) return;
          const byId = new Map();
          for (let i = 0; i < parsed.length; i += 1) byId.set(parsed[i].id, parsed[i]);
          for (let i = 0; i < state.customWatchlists.length; i += 1) {
            if (!byId.has(state.customWatchlists[i].id) && byId.size < MAX_CUSTOM_WLS) {
              byId.set(state.customWatchlists[i].id, state.customWatchlists[i]);
            }
          }
          state.customWatchlists = Array.from(byId.values());
          saveCustomWatchlists(true);
          renderCustomWatchlistsMenu();
          if (getActiveCustomWatchlist()) applyFilters();
        },
        applyCloudJournal: function (cloudJ) {
          const parsed = sanitizeJournal(cloudJ);
          if (!parsed.length) return;
          const byId = new Map();
          for (let i = 0; i < parsed.length; i += 1) byId.set(parsed[i].id, parsed[i]);
          for (let i = 0; i < state.journalEntries.length; i += 1) {
            if (!byId.has(state.journalEntries[i].id) && byId.size < MAX_JOURNAL_ENTRIES) {
              byId.set(state.journalEntries[i].id, state.journalEntries[i]);
            }
          }
          state.journalEntries = Array.from(byId.values());
          saveJournal(true);
          if (els.journalModalBackdrop && !els.journalModalBackdrop.classList.contains("hidden")) {
            renderJournalModal();
          }
        },
        onAlertsUpdated: function (alerts) {
          state.priceAlerts = Array.isArray(alerts) ? alerts : [];
          syncChartPriceAlerts();
        },
        mergeCloudFavorites: function (cloudFavs) {
          let changed = false;
          const prevSize = state.favorites.size;
          for (let i = 0; i < cloudFavs.length; i += 1) {
            const sym = String(cloudFavs[i] || "").trim();
            if (SAFE_SYM.test(sym) && !state.favorites.has(sym)) {
              state.favorites.add(sym);
            }
          }
          if (state.favorites.size !== prevSize) {
            saveFavorites();
            if (state.selectedItem) updateFavStar(els.dtFavBtn, state.selectedItem.s);
            if (state.wlTab === "favs") applyFilters();
            else renderWatchlist();
          }
          if (state.favorites.size > cloudFavs.length) changed = true;
          return { changed: changed, list: Array.from(state.favorites) };
        },
        onWorkspaceVisible: function () {
          if (state.chart) {
            const cw = els.chartBox.clientWidth;
            const ch = els.chartBox.clientHeight;
            if (cw > 100 && ch > 100) {
              state.chart.resize(cw, ch);
              state.chart.timeScale().fitContent();
            }
            if (state.drawingManager) state.drawingManager.resize();
          }
          if (state.rsiChart && !els.rsiPane.classList.contains("hidden")) {
            const rw = els.rsiBox.clientWidth;
            const rh = els.rsiBox.clientHeight;
            if (rw > 100 && rh > 40) state.rsiChart.resize(rw, rh);
          }
          if (state.macdChart && !els.macdPane.classList.contains("hidden")) {
            const mw = els.macdBox.clientWidth;
            const mh = els.macdBox.clientHeight;
            if (mw > 100 && mh > 40) state.macdChart.resize(mw, mh);
          }
          if (state.stochChart && els.stochPane && !els.stochPane.classList.contains("hidden")) {
            const sw = els.stochBox.clientWidth;
            const sh = els.stochBox.clientHeight;
            if (sw > 100 && sh > 40) state.stochChart.resize(sw, sh);
          }
          if (state.atrChart && els.atrPane && !els.atrPane.classList.contains("hidden")) {
            const aw = els.atrBox.clientWidth;
            const ah = els.atrBox.clientHeight;
            if (aw > 100 && ah > 40) state.atrChart.resize(aw, ah);
          }
          resizeMcPanes();
        },
      });
    }

    if (typeof navigator !== "undefined" && "serviceWorker" in navigator && window.location.protocol !== "file:") {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    }

    function hydrateMarketData(pData, sData, isBgRefresh) {
      const pItems = Array.isArray(pData && pData.items) ? pData.items : [];
      const sItems = Array.isArray(sData && sData.items) ? sData.items : [];
      const nextAt = String((pData && pData.at) || "—");
      if (isBgRefresh && nextAt === state.metaInfo.at && sItems.length === state.allSymbolItems.length && pItems.length === state.patternItems.length) {
        return;
      }

      state.symbolByCode.clear();
      for (let i = 0; i < sItems.length; i += 1) {
        const it = sItems[i];
        quoteBook.accept(it, "export");
        quoteBook.apply(it);
        it._q = (it.s + " " + it.n + " " + (it.ne || "") + " " + it.ml + " " + (it.sec || "") + " " + (it.sece || "")).toLowerCase();
        state.symbolByCode.set(it.s, it);
      }
      for (let i = 0; i < pItems.length; i += 1) {
        const it = pItems[i];
        quoteBook.apply(it);
        const symRef = state.symbolByCode.get(it.s);
        if (symRef) {
          if (symRef.n) it.n = symRef.n;
          if (symRef.ne) it.ne = symRef.ne;
          if (symRef.f) it.f = symRef.f;
          if (symRef.sec) it.sec = symRef.sec;
          if (symRef.sece) it.sece = symRef.sece;
        }
        const arP = (window.APP_I18N && window.APP_I18N.ar.patterns[it.p]) || "";
        const enP = (window.APP_I18N && window.APP_I18N.en.patterns[it.p]) || "";
        it._q = (it.s + " " + it.n + " " + (it.ne || "") + " " + (it.sec || "") + " " + arP + " " + enP).toLowerCase();
        state.byId.set(it.id, it);
      }

      state.patternItems = pItems;
      state.allSymbolItems = sItems;
      state.catalog = Array.isArray(pData && pData.catalog) ? pData.catalog : [];
      state.catalogCounts = {};
      for (let i = 0; i < state.catalog.length; i += 1) {
        state.catalogCounts[state.catalog[i].k] = state.catalog[i].c;
      }
      state.metaInfo = { scanned: Number(pData && pData.scanned) || sItems.length, at: nextAt };
      state.mtfCount = Number(pData && pData.counts && pData.counts.mtf) || pItems.filter(function (x) { return Boolean(x.mtf); }).length;
      els.patternsBadge.textContent = String(pItems.length);
      if (els.patternsMtfCnt) els.patternsMtfCnt.textContent = String(state.mtfCount);

      updateMetaBanner();
      renderPatternsModalGrid();
      renderPatternsQuickMenu();

      if (isBgRefresh) {
        applyFilters();
        if (state.selectedItem) {
          updateDetails(Object.assign({}, state.selectedItem, { tf: state.chartTf || state.selectedItem.tf }));
        }
        return;
      }

      let initialViewParam = "";
      try {
        initialViewParam = String(new URLSearchParams(window.location.search).get("view") || "").trim().toLowerCase();
      } catch (_) {}
      if (!applyUrlSelection()) {
        applyFilters();
      }
      if (initialViewParam === "financials") {
        setWorkspaceMode("financials");
      }
      try {
        const savedLayout = Number(window.localStorage.getItem(LAYOUT_KEY));
        if (savedLayout === 2 || savedLayout === 3 || savedLayout === 4) {
          setMultiChartLayout(savedLayout);
        }
      } catch (_) {}
    }

    try {
      let latestP = null;
      let latestS = null;
      const patternsUrl = getDataUrl("patterns.json");
      const symbolsUrl = getDataUrl("symbols.json");
      const loadPatterns = window.ZGCache
        ? window.ZGCache.fetchJsonSWR(patternsUrl, "meta:patterns", {
            ttlMs: window.ZGCache.DEFAULT_META_TTL_MS,
            noCache: true,
            onUpdate: function (freshP) {
              latestP = freshP;
              if (latestS) hydrateMarketData(latestP, latestS, true);
            },
          })
        : fetch(patternsUrl, { cache: "no-cache" }).then(function (r) {
            if (!r.ok) throw new Error("patterns HTTP " + r.status);
            return r.json();
          });

      const loadSymbols = window.ZGCache
        ? window.ZGCache.fetchJsonSWR(symbolsUrl, "meta:symbols:v2", {
            ttlMs: window.ZGCache.DEFAULT_META_TTL_MS,
            noCache: true,
            onUpdate: function (freshS) {
              latestS = freshS;
              if (latestP) hydrateMarketData(latestP, latestS, true);
            },
          }).catch(function () { return { items: [] }; })
        : fetch(symbolsUrl, { cache: "no-cache" })
            .then(function (r) { return r.ok ? r.json() : { items: [] }; })
            .catch(function () { return { items: [] }; });

      const results = await Promise.all([loadPatterns, loadSymbols]);
      latestP = results[0];
      latestS = results[1];
      hydrateMarketData(latestP, latestS, false);
      refreshQuotes();
      setInterval(refreshQuotes, 60000);
      document.addEventListener("visibilitychange", refreshQuotes);
    } catch (_) {
      els.metaSummary.textContent = "—";
      clearNode(els.tbody);
      const trEl = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 4;
      td.className = "empty-cell";
      td.textContent = tr().noMatches;
      trEl.appendChild(td);
      els.tbody.appendChild(trEl);
    }
  }

  init();
})();
