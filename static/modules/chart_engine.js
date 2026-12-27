/* ZeroGreed Chart Engine Adapter — Lightweight Charts v5.4.0 Unified Layer */
(function () {
  "use strict";

  function addSeries(chart, kind, options) {
    if (!chart) return null;
    const LWC = window.LightweightCharts;
    const opts = options || {};
    if (typeof chart.addSeries === "function" && LWC) {
      const ctorMap = {
        candlestick: LWC.CandlestickSeries,
        bar: LWC.BarSeries,
        line: LWC.LineSeries,
        area: LWC.AreaSeries,
        histogram: LWC.HistogramSeries,
        baseline: LWC.BaselineSeries,
      };
      const def = ctorMap[kind];
      if (def) return chart.addSeries(def, opts);
    }
    // Graceful legacy v4 fallback
    if (kind === "candlestick" && typeof chart.addCandlestickSeries === "function") return chart.addCandlestickSeries(opts);
    if (kind === "bar" && typeof chart.addBarSeries === "function") return chart.addBarSeries(opts);
    if (kind === "line" && typeof chart.addLineSeries === "function") return chart.addLineSeries(opts);
    if (kind === "area" && typeof chart.addAreaSeries === "function") return chart.addAreaSeries(opts);
    if (kind === "histogram" && typeof chart.addHistogramSeries === "function") return chart.addHistogramSeries(opts);
    return null;
  }

  function hexToRgba(hex, alpha) {
    const raw = String(hex || "").trim();
    const rgbm = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(raw);
    if (rgbm) {
      return "rgba(" + Math.round(Number(rgbm[1])) + "," + Math.round(Number(rgbm[2])) + "," + Math.round(Number(rgbm[3])) + "," + alpha + ")";
    }
    const clean = raw.replace("#", "");
    if (/^[0-9a-fA-F]{6}$/.test(clean)) {
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      return "rgba(" + r + "," + g + "," + b + "," + alpha + ")";
    }
    return "rgba(38,166,154," + alpha + ")";
  }

  function primarySeriesSpec(cs, areaAlpha) {
    const topA = typeof areaAlpha === "number" ? areaAlpha : 0.28;
    if (cs.chartType === "hollow") {
      return {
        kind: "candlestick",
        options: {
          upColor: "transparent",
          downColor: cs.downColor,
          borderVisible: true,
          borderUpColor: cs.upColor,
          borderDownColor: cs.downColor,
          wickVisible: cs.wickVisible,
          wickUpColor: cs.wickUpColor,
          wickDownColor: cs.wickDownColor,
          priceLineVisible: cs.lastPriceLine,
        },
      };
    }
    if (cs.chartType === "bars") {
      return {
        kind: "bar",
        options: {
          upColor: cs.upColor,
          downColor: cs.downColor,
          thinBars: false,
          priceLineVisible: cs.lastPriceLine,
        },
      };
    }
    if (cs.chartType === "line") {
      return {
        kind: "line",
        options: {
          color: cs.upColor,
          lineWidth: 2,
          priceLineVisible: cs.lastPriceLine,
        },
      };
    }
    if (cs.chartType === "area") {
      return {
        kind: "area",
        options: {
          lineColor: cs.upColor,
          topColor: hexToRgba(cs.upColor, topA),
          bottomColor: hexToRgba(cs.upColor, 0.02),
          lineWidth: 2,
          priceLineVisible: cs.lastPriceLine,
        },
      };
    }
    return {
      kind: "candlestick",
      options: {
        upColor: cs.upColor,
        downColor: cs.downColor,
        borderVisible: cs.borderVisible,
        borderUpColor: cs.borderUpColor,
        borderDownColor: cs.borderDownColor,
        wickVisible: cs.wickVisible,
        wickUpColor: cs.wickUpColor,
        wickDownColor: cs.wickDownColor,
        priceLineVisible: cs.lastPriceLine,
      },
    };
  }

  function buildPrimarySeries(chart, cs, areaAlpha) {
    const spec = primarySeriesSpec(cs, areaAlpha);
    return addSeries(chart, spec.kind, spec.options);
  }

  function applyPrimarySeriesOptions(series, cs, areaAlpha) {
    if (!series) return;
    const spec = primarySeriesSpec(cs, areaAlpha);
    series.applyOptions(spec.options);
  }

  /**
   * Synchronize chart background text watermark using Lightweight Charts v5
   * createTextWatermark plugin API (replaces deprecated v4 chart.watermark option).
   */
  function syncWatermark(chart, existingHandle, opts) {
    if (!chart) return existingHandle || null;
    const LWC = window.LightweightCharts;
    const visible = Boolean(opts && opts.visible && opts.text);
    const wmPayload = {
      visible: visible,
      horzAlign: "center",
      vertAlign: "center",
      lines: visible
        ? [{
            text: String(opts.text),
            color: opts.color || "rgba(209, 218, 236, 0.06)",
            fontSize: opts.fontSize || 44,
            fontFamily: opts.fontFamily || '"IBM Plex Sans Arabic", "Inter", sans-serif',
          }]
        : [],
    };
    if (existingHandle && typeof existingHandle.applyOptions === "function") {
      try { existingHandle.applyOptions(wmPayload); } catch (_) {}
      return existingHandle;
    }
    if (!visible) return existingHandle || null;
    if (LWC && typeof LWC.createTextWatermark === "function" && typeof chart.panes === "function") {
      try {
        const panes = chart.panes();
        if (panes && panes.length) {
          return LWC.createTextWatermark(panes[0], wmPayload);
        }
      } catch (_) {}
    }
    return existingHandle || null;
  }

  window.ZGChart = {
    addSeries: addSeries,
    buildPrimarySeries: buildPrimarySeries,
    applyPrimarySeriesOptions: applyPrimarySeriesOptions,
    syncWatermark: syncWatermark,
    hexToRgba: hexToRgba,
  };
})();
