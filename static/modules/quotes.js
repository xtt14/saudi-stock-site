// A quote is a daily session, independent of the chart's selected timeframe.
(function () {
  "use strict";
  function validDay(day) {
    return typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) &&
      Number.isFinite(Date.parse(day)) && day <= new Date().toISOString().slice(0, 10);
  }

  function dailyQuote(symbol, candles, source) {
    const last = candles[candles.length - 1];
    const previous = candles[candles.length - 2];
    if (!last || !validDay(last.time) || !previous || !(previous.close > 0) ||
        !(last.close > 0) || !(last.low > 0) || last.high < last.close || last.low > last.close) return null;
    return {
      s: symbol, day: last.time, lp: last.close, prev: previous.close,
      cp: Number(((last.close - previous.close) * 100 / previous.close).toFixed(2)),
      source: source || "chart", updated: source === "history" ? 0 : Math.floor(Date.now() / 1000),
      bar: [last.time, last.open, last.high, last.low, last.close, last.volume || 0],
    };
  }

  function createBook() {
    const quotes = new Map();
    function accept(q, kind) {
      if (!q || !q.s || !validDay(q.day) || !Number.isFinite(q.lp) || q.lp <= 0 || !Number.isFinite(q.cp)) return false;
      const old = quotes.get(q.s);
      if (old && old.day > q.day) return false;
      if (old && old.day === q.day) {
        // A cached export must never undo a newer quote or a selected daily bar.
        if (kind === "export" && old.kind !== "export") return false;
        if (kind === "batch" && old.kind === "chart" && !(q.updated > old.updated)) return false;
        if (kind === "history" && old.kind !== "history") return false;
        if ((old.updated || 0) > (q.updated || 0) && kind !== "chart") return false;
      }
      const next = { lp: q.lp, cp: q.cp, day: q.day, bar: q.bar, source: q.source || "history",
        updated: q.updated || 0, kind: kind };
      quotes.set(q.s, next);
      return !old || old.lp !== q.lp || old.cp !== q.cp || old.day !== q.day || old.source !== next.source;
    }

    function apply(item) {
      const q = item && quotes.get(item.s);
      if (!q) return;
      item.lp = q.lp;
      item.cp = q.cp;
      item.day = q.day;
      item.source = q.source;
    }

    function reconcile(symbol, candles, historical) {
      const quote = quotes.get(symbol);
      const last = candles[candles.length - 1];
      if (!quote || !last || !validDay(last.time) || quote.day < last.time ||
          (quote.day === last.time && !historical)) return candles;
      // Append only a verified full OHLCV bar, never a synthetic candle from a last price.
      const b = quote.bar;
      if (!Array.isArray(b) || b.length < 6 || b[0] !== quote.day || b[4] !== quote.lp ||
          !b.slice(1, 6).every(Number.isFinite) || b[3] <= 0 || b[5] < 0 ||
          b[2] < Math.max(b[1], b[4]) || b[3] > Math.min(b[1], b[4])) return candles;
      const result = candles.slice(0, quote.day === last.time ? -1 : candles.length);
      result.push({ time: b[0], open: b[1], high: b[2], low: b[3], close: b[4], volume: b[5] });
      return result;
    }
    return { accept, apply, reconcile, get: function (symbol) { return quotes.get(symbol); } };
  }
  window.ZGQuotes = { createBook, dailyQuote };
})();
