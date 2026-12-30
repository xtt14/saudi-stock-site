/* ZeroGreed Shared Formatters & Candle Data Helpers */
(function () {
  "use strict";

  function fmtNum(v) {
    if (typeof v !== "number" || !Number.isFinite(v)) return "—";
    if (Math.abs(v) >= 1000) return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return Math.abs(v) >= 10 ? v.toFixed(2) : v.toFixed(3);
  }

  function fmtPct(v) {
    if (typeof v !== "number" || !Number.isFinite(v)) return "—";
    return (v > 0 ? "+" : "") + v.toFixed(2) + "%";
  }

  function fmtCompactMetric(val, t) {
    if (val === null || val === undefined || !Number.isFinite(Number(val))) return "—";
    const n = Number(val);
    const abs = Math.abs(n);
    const sign = n < 0 ? "-" : "";
    const labels = t || {};
    if (abs >= 1e12) return sign + (abs / 1e12).toFixed(2) + " " + (labels.finUnitT || "T");
    if (abs >= 1e9) return sign + (abs / 1e9).toFixed(2) + " " + (labels.finUnitB || "B");
    if (abs >= 1e6) return sign + (abs / 1e6).toFixed(2) + " " + (labels.finUnitM || "M");
    if (abs >= 1e3) return sign + (abs / 1e3).toFixed(1) + " " + (labels.finUnitK || "K");
    return sign + abs.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }

  function fmtFinMoney(val, cur, t, isCompact) {
    if (val === null || val === undefined || !Number.isFinite(Number(val))) return "—";
    const n = Number(val);
    const labels = t || {};
    const numStr = isCompact ? fmtCompactMetric(n, labels) : n.toFixed(2);
    const c = String(cur || "").toUpperCase();
    if (c === "SAR") return numStr + " " + (labels.finCurSar || "SAR");
    if (c === "USD") return (n < 0 ? "-$" : "$") + (isCompact ? fmtCompactMetric(Math.abs(n), labels) : Math.abs(n).toFixed(2));
    return c ? (numStr + " " + c) : numStr;
  }

  function parseCompactCandles(raw) {
    const arr = Array.isArray(raw) ? raw : [];
    const out = new Array(arr.length);
    let len = 0;
    for (let i = 0; i < arr.length; i += 1) {
      const r = arr[i];
      if (!Array.isArray(r) || r.length < 5) continue;
      const o = Number(r[1]);
      const h = Number(r[2]);
      const l = Number(r[3]);
      const c = Number(r[4]);
      const v = r.length >= 6 ? Number(r[5]) : 0;
      const vol = Number.isFinite(v) ? v : 0;
      if (!(o > 0) || !(h > 0) || !(l > 0) || !(c > 0) || h < l) continue;
      if (Math.abs(h - l) <= 1e-6 && !(vol > 0)) continue;
      out[len] = { time: String(r[0]), open: o, high: h, low: l, close: c, volume: vol };
      len += 1;
    }
    out.length = len;
    return out;
  }

  function repairSaudiCorporateActionJumps(candles, isMonthly) {
    if (!Array.isArray(candles) || candles.length < 6) return candles;
    const hi = isMonthly ? 2.1 : 1.55;
    const lo = isMonthly ? 0.45 : 0.6;
    let out = null;
    const ensureCopy = function () {
      if (!out) out = candles.map(function (b) { return Object.assign({}, b); });
      return out;
    };
    // Layer 0: Repair isolated single-bar unadjusted spikes (e.g. Yahoo 8010.SR 2026-09-06)
    for (let i = 1; i < candles.length - 1; i += 1) {
      const arr = out || candles;
      const prevC = arr[i - 1].close;
      const curO = arr[i].open;
      const curC = arr[i].close;
      const nextO = arr[i + 1].open;
      if (!(prevC > 0) || !(curO > 0) || !(curC > 0) || !(nextO > 0)) continue;
      const j1 = curO / prevC;
      const j2 = nextO / curC;
      const span = nextO / prevC;
      if ((j1 >= 1.18 || j1 <= 0.85) && (j2 >= 1.18 || j2 <= 0.85) && Math.sign(Math.log(j1)) !== Math.sign(Math.log(j2)) && Math.abs(Math.log(span)) < 0.14) {
        const fac = 1 / j1;
        const b = ensureCopy()[i];
        b.open = Number((b.open * fac).toFixed(4));
        b.high = Number((b.high * fac).toFixed(4));
        b.low = Number((b.low * fac).toFixed(4));
        b.close = Number((b.close * fac).toFixed(4));
        if (b.volume > 0) b.volume = Math.round(b.volume / fac);
      }
    }
    for (let i = 4; i < candles.length; i += 1) {
      const arr = out || candles;
      const prevC = arr[i - 1].close;
      const curO = arr[i].open;
      if (!(prevC > 0) || !(curO > 0)) continue;
      const jump = curO / prevC;
      if (jump >= hi || jump <= lo) {
        const cp = ensureCopy();
        for (let j = 0; j < i; j += 1) {
          const b = cp[j];
          b.open = Number((b.open * jump).toFixed(4));
          b.high = Number((b.high * jump).toFixed(4));
          b.low = Number((b.low * jump).toFixed(4));
          b.close = Number((b.close * jump).toFixed(4));
          if (b.volume > 0) b.volume = Math.round(b.volume / jump);
        }
      }
    }
    return out || candles;
  }

  function aggregateMonthlyCandles(monthly, monthsPerBar) {
    if (!Array.isArray(monthly) || !monthly.length) return [];
    const span = Math.max(1, Number(monthsPerBar) || 1);
    const out = [];
    let curKey = "";
    let curBar = null;
    for (let i = 0; i < monthly.length; i += 1) {
      const c = monthly[i];
      const dt = String(c.time || "");
      const yr = parseInt(dt.slice(0, 4), 10);
      const mo = parseInt(dt.slice(5, 7), 10);
      if (!Number.isFinite(yr) || !Number.isFinite(mo)) continue;
      const bucketIdx = Math.floor((mo - 1) / span);
      const key = yr + "_" + bucketIdx;
      if (key !== curKey) {
        if (curBar) out.push(curBar);
        curKey = key;
        const startMo = String(bucketIdx * span + 1).padStart(2, "0");
        curBar = {
          time: yr + "-" + startMo + "-01",
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
          volume: c.volume || 0,
        };
      } else {
        if (c.high > curBar.high) curBar.high = c.high;
        if (c.low < curBar.low) curBar.low = c.low;
        curBar.close = c.close;
        curBar.volume += c.volume || 0;
      }
    }
    if (curBar) out.push(curBar);
    return out;
  }

  function csvCell(val, isNumeric) {
    if (val === null || val === undefined || val === "") return "";
    if (isNumeric && typeof val === "number" && Number.isFinite(val)) {
      return String(val);
    }
    let s = String(val);
    if (isNumeric && /^-?\d+(?:\.\d+)?$/.test(s.trim())) {
      return s.trim();
    }
    if (/^[\t\r\n ]*[=+\-@]/.test(s) || /^[\t\r]/.test(s)) {
      s = "'" + s;
    }
    return '"' + s.replace(/"/g, '""') + '"';
  }

  window.ZGFormat = {
    fmtNum: fmtNum,
    fmtPct: fmtPct,
    fmtCompactMetric: fmtCompactMetric,
    fmtFinMoney: fmtFinMoney,
    parseCompactCandles: parseCompactCandles,
    repairSaudiCorporateActionJumps: repairSaudiCorporateActionJumps,
    aggregateMonthlyCandles: aggregateMonthlyCandles,
    csvCell: csvCell,
  };
})();
