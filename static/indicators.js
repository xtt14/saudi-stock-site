(function () {
  "use strict";

  function getSourceValue(c, source) {
    if (!c) return NaN;
    switch (source) {
      case "open": return c.open;
      case "high": return c.high;
      case "low": return c.low;
      case "hl2": return (c.high + c.low) * 0.5;
      case "hlc3": return (c.high + c.low + c.close) / 3;
      case "ohlc4": return (c.open + c.high + c.low + c.close) * 0.25;
      default: return c.close;
    }
  }

  function calcSMA(candles, period, source) {
    const out = [];
    const p = Math.max(2, Math.round(Number(period) || 20));
    if (!candles || candles.length < p) return out;
    let sum = 0;
    for (let i = 0; i < candles.length; i += 1) {
      sum += getSourceValue(candles[i], source);
      if (i >= p) sum -= getSourceValue(candles[i - p], source);
      if (i >= p - 1) {
        out.push({ time: candles[i].time, value: sum / p });
      }
    }
    return out;
  }

  function calcEMA(candles, period, source) {
    const out = [];
    const p = Math.max(2, Math.round(Number(period) || 20));
    if (!candles || candles.length < p) return out;
    const k = 2 / (p + 1);
    let ema = 0;
    for (let i = 0; i < p; i += 1) ema += getSourceValue(candles[i], source);
    ema /= p;
    out.push({ time: candles[p - 1].time, value: ema });
    for (let i = p; i < candles.length; i += 1) {
      ema = getSourceValue(candles[i], source) * k + ema * (1 - k);
      out.push({ time: candles[i].time, value: ema });
    }
    return out;
  }

  function calcWMA(candles, period, source) {
    const out = [];
    const p = Math.max(2, Math.round(Number(period) || 20));
    if (!candles || candles.length < p) return out;
    const denom = (p * (p + 1)) / 2;
    for (let i = p - 1; i < candles.length; i += 1) {
      let weighted = 0;
      for (let j = 0; j < p; j += 1) {
        weighted += getSourceValue(candles[i - p + 1 + j], source) * (j + 1);
      }
      out.push({ time: candles[i].time, value: weighted / denom });
    }
    return out;
  }

  function calcSMMA(candles, period, source) {
    const out = [];
    const p = Math.max(2, Math.round(Number(period) || 20));
    if (!candles || candles.length < p) return out;
    let sum = 0;
    for (let i = 0; i < p; i += 1) sum += getSourceValue(candles[i], source);
    let smma = sum / p;
    out.push({ time: candles[p - 1].time, value: smma });
    for (let i = p; i < candles.length; i += 1) {
      smma = (smma * (p - 1) + getSourceValue(candles[i], source)) / p;
      out.push({ time: candles[i].time, value: smma });
    }
    return out;
  }

  function calcMA(candles, opts) {
    const cfg = opts || {};
    const type = String(cfg.maType || cfg.type || "EMA").toUpperCase();
    const period = Math.max(2, Math.round(Number(cfg.period) || 20));
    const source = cfg.source || "close";
    const offset = Math.max(-100, Math.min(100, Math.round(Number(cfg.offset) || 0)));
    let pts;
    if (type === "SMA") pts = calcSMA(candles, period, source);
    else if (type === "WMA") pts = calcWMA(candles, period, source);
    else if (type === "SMMA" || type === "RMA") pts = calcSMMA(candles, period, source);
    else pts = calcEMA(candles, period, source);

    const smoothType = String(cfg.smoothType || "none").toUpperCase();
    const smoothPeriod = Math.max(2, Math.round(Number(cfg.smoothPeriod) || 5));
    if (pts.length >= smoothPeriod && (smoothType === "SMA" || smoothType === "EMA" || smoothType === "WMA" || smoothType === "SMMA")) {
      const pseudo = pts.map(function (pt) { return { time: pt.time, close: pt.value }; });
      if (smoothType === "SMA") pts = calcSMA(pseudo, smoothPeriod, "close");
      else if (smoothType === "WMA") pts = calcWMA(pseudo, smoothPeriod, "close");
      else if (smoothType === "SMMA") pts = calcSMMA(pseudo, smoothPeriod, "close");
      else pts = calcEMA(pseudo, smoothPeriod, "close");
    }

    if (!offset || !pts.length || !candles || !candles.length) return pts;
    const idxByTime = new Map();
    for (let i = 0; i < candles.length; i += 1) idxByTime.set(candles[i].time, i);
    const shifted = [];
    for (let i = 0; i < pts.length; i += 1) {
      const origIdx = idxByTime.get(pts[i].time);
      if (origIdx === undefined) continue;
      const targetIdx = origIdx + offset;
      if (targetIdx >= 0 && targetIdx < candles.length) {
        shifted.push({ time: candles[targetIdx].time, value: pts[i].value });
      }
    }
    return shifted;
  }

  function calcBollinger(candles, period, mult) {
    const upper = [];
    const middle = [];
    const lower = [];
    const p = Math.max(2, Math.round(Number(period) || 20));
    const m = Math.max(0.5, Number(mult) || 2);
    if (!candles || candles.length < p) return { upper, middle, lower };

    for (let i = p - 1; i < candles.length; i += 1) {
      let sum = 0;
      for (let j = i - p + 1; j <= i; j += 1) sum += candles[j].close;
      const mean = sum / p;
      let varSum = 0;
      for (let j = i - p + 1; j <= i; j += 1) {
        const d = candles[j].close - mean;
        varSum += d * d;
      }
      const std = Math.sqrt(varSum / p);
      const t = candles[i].time;
      middle.push({ time: t, value: mean });
      upper.push({ time: t, value: mean + m * std });
      lower.push({ time: t, value: mean - m * std });
    }
    return { upper, middle, lower };
  }

  function calcRollingVWAP(candles, windowSize) {
    const out = [];
    const w = Math.max(2, Math.round(Number(windowSize) || 20));
    if (!candles || candles.length < 2) return out;
    for (let i = 0; i < candles.length; i += 1) {
      const start = Math.max(0, i - w + 1);
      let pv = 0;
      let vol = 0;
      for (let j = start; j <= i; j += 1) {
        const c = candles[j];
        const tp = (c.high + c.low + c.close) / 3;
        const v = c.volume > 0 ? c.volume : 1;
        pv += tp * v;
        vol += v;
      }
      if (vol > 0) {
        out.push({ time: candles[i].time, value: pv / vol });
      }
    }
    return out;
  }

  function calcRSI(candles, period) {
    const out = [];
    const p = Math.max(2, Math.round(Number(period) || 14));
    if (!candles || candles.length <= p) return out;

    let gainSum = 0;
    let lossSum = 0;
    for (let i = 1; i <= p; i += 1) {
      const diff = candles[i].close - candles[i - 1].close;
      if (diff >= 0) gainSum += diff;
      else lossSum -= diff;
    }

    let avgGain = gainSum / p;
    let avgLoss = lossSum / p;
    const firstRsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    out.push({ time: candles[p].time, value: firstRsi });

    for (let i = p + 1; i < candles.length; i += 1) {
      const diff = candles[i].close - candles[i - 1].close;
      const gain = diff > 0 ? diff : 0;
      const loss = diff < 0 ? -diff : 0;
      avgGain = (avgGain * (p - 1) + gain) / p;
      avgLoss = (avgLoss * (p - 1) + loss) / p;
      const rsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
      out.push({ time: candles[i].time, value: rsi });
    }
    return out;
  }

  function calcMACD(candles, fastP, slowP, signalP) {
    const fp = Math.max(2, Math.round(Number(fastP) || 12));
    const sp = Math.max(fp + 1, Math.round(Number(slowP) || 26));
    const sigP = Math.max(2, Math.round(Number(signalP) || 9));
    const macd = [];
    const signal = [];
    const hist = [];
    if (!candles || candles.length < sp + sigP) return { macd, signal, hist };

    const fastEma = calcEMA(candles, fp);
    const slowEma = calcEMA(candles, sp);
    const fastByTime = new Map();
    for (let i = 0; i < fastEma.length; i += 1) fastByTime.set(fastEma[i].time, fastEma[i].value);

    const macdRaw = [];
    for (let i = 0; i < slowEma.length; i += 1) {
      const t = slowEma[i].time;
      const f = fastByTime.get(t);
      if (f !== undefined) {
        macdRaw.push({ time: t, value: f - slowEma[i].value });
      }
    }
    if (macdRaw.length < sigP) return { macd, signal, hist };

    const k = 2 / (sigP + 1);
    let sig = 0;
    for (let i = 0; i < sigP; i += 1) sig += macdRaw[i].value;
    sig /= sigP;

    for (let i = sigP - 1; i < macdRaw.length; i += 1) {
      const mVal = macdRaw[i].value;
      if (i > sigP - 1) sig = mVal * k + sig * (1 - k);
      const hVal = mVal - sig;
      const t = macdRaw[i].time;
      macd.push({ time: t, value: mVal });
      signal.push({ time: t, value: sig });
      hist.push({
        time: t,
        value: hVal,
        color: hVal >= 0 ? "rgba(38, 166, 154, 0.7)" : "rgba(239, 83, 80, 0.7)",
      });
    }
    return { macd, signal, hist };
  }

  function calcIchimoku(candles, convP, baseP, spanBP) {
    const tenkan = [];
    const kijun = [];
    const spanA = [];
    const spanB = [];
    const cloud = []; // [{ idx, a, b }] for crisp canvas Kumo fill
    const cp = Math.max(2, Math.round(Number(convP) || 9));
    const bp = Math.max(cp + 1, Math.round(Number(baseP) || 26));
    const sbp = Math.max(bp + 1, Math.round(Number(spanBP) || 52));
    if (!candles || candles.length < bp) {
      return { tenkan, kijun, spanA, spanB, cloud };
    }

    function donchianMid(endIdx, len) {
      if (endIdx < len - 1) return null;
      let hi = -Infinity;
      let lo = Infinity;
      for (let j = endIdx - len + 1; j <= endIdx; j += 1) {
        if (candles[j].high > hi) hi = candles[j].high;
        if (candles[j].low < lo) lo = candles[j].low;
      }
      return (hi + lo) * 0.5;
    }

    const n = candles.length;
    const rawTenkan = new Array(n);
    const rawKijun = new Array(n);
    const rawSpanA = new Array(n);
    const rawSpanB = new Array(n);

    for (let i = 0; i < n; i += 1) {
      const tk = donchianMid(i, cp);
      const kj = donchianMid(i, bp);
      const sb = donchianMid(i, sbp);
      rawTenkan[i] = tk;
      rawKijun[i] = kj;
      rawSpanA[i] = tk !== null && kj !== null ? (tk + kj) * 0.5 : null;
      rawSpanB[i] = sb;

      if (tk !== null) tenkan.push({ time: candles[i].time, value: tk });
      if (kj !== null) kijun.push({ time: candles[i].time, value: kj });

      // Displaced forward by baseP bars (so candle i sees cloud computed at i - baseP)
      const srcIdx = i - bp;
      if (srcIdx >= 0) {
        const aVal = rawSpanA[srcIdx];
        const bVal = rawSpanB[srcIdx];
        if (aVal !== null) spanA.push({ time: candles[i].time, value: aVal });
        if (bVal !== null) spanB.push({ time: candles[i].time, value: bVal });
        if (aVal !== null && bVal !== null) {
          cloud.push({ idx: i, a: aVal, b: bVal });
        }
      }
    }
    return { tenkan, kijun, spanA, spanB, cloud };
  }

  function calcATR(candles, period) {
    const out = [];
    const p = Math.max(2, Math.round(Number(period) || 14));
    if (!candles || candles.length <= p) return out;

    const trs = new Array(candles.length);
    trs[0] = candles[0].high - candles[0].low;
    for (let i = 1; i < candles.length; i += 1) {
      const c = candles[i];
      const prevC = candles[i - 1].close;
      trs[i] = Math.max(c.high - c.low, Math.abs(c.high - prevC), Math.abs(c.low - prevC));
    }

    let atr = 0;
    for (let i = 1; i <= p; i += 1) atr += trs[i];
    atr /= p;
    out.push({ time: candles[p].time, value: atr });

    for (let i = p + 1; i < candles.length; i += 1) {
      atr = (atr * (p - 1) + trs[i]) / p;
      out.push({ time: candles[i].time, value: atr });
    }
    return out;
  }

  function calcSuperTrend(candles, period, mult) {
    const up = [];
    const down = [];
    const all = [];
    const p = Math.max(2, Math.round(Number(period) || 10));
    const m = Math.max(0.5, Number(mult) || 3);
    if (!candles || candles.length <= p + 1) return { up, down, all };

    const atrArr = calcATR(candles, p);
    const atrByTime = new Map();
    for (let i = 0; i < atrArr.length; i += 1) atrByTime.set(atrArr[i].time, atrArr[i].value);

    let prevFinalUpper = 0;
    let prevFinalLower = 0;
    let prevTrend = 1;
    let started = false;

    for (let i = p; i < candles.length; i += 1) {
      const c = candles[i];
      const atr = atrByTime.get(c.time);
      if (atr === undefined) continue;
      const hl2 = (c.high + c.low) * 0.5;
      const basicUpper = hl2 + m * atr;
      const basicLower = hl2 - m * atr;

      let finalUpper = basicUpper;
      let finalLower = basicLower;
      let trend = 1;

      if (!started) {
        trend = c.close >= hl2 ? 1 : -1;
        started = true;
      } else {
        const prevClose = candles[i - 1].close;
        finalUpper = (basicUpper < prevFinalUpper || prevClose > prevFinalUpper) ? basicUpper : prevFinalUpper;
        finalLower = (basicLower > prevFinalLower || prevClose < prevFinalLower) ? basicLower : prevFinalLower;

        if (prevTrend === 1) {
          trend = c.close < finalLower ? -1 : 1;
        } else {
          trend = c.close > finalUpper ? 1 : -1;
        }
      }

      prevFinalUpper = finalUpper;
      prevFinalLower = finalLower;
      prevTrend = trend;

      const val = trend === 1 ? finalLower : finalUpper;
      all.push({ time: c.time, value: val, trend: trend });
      if (trend === 1) {
        up.push({ time: c.time, value: val });
        down.push({ time: c.time }); // whitespace breaks line cleanly
      } else {
        down.push({ time: c.time, value: val });
        up.push({ time: c.time });
      }
    }
    return { up, down, all };
  }

  function calcStochastic(candles, kPeriod, smoothK, dPeriod) {
    const kOut = [];
    const dOut = [];
    const kp = Math.max(2, Math.round(Number(kPeriod) || 14));
    const sk = Math.max(1, Math.round(Number(smoothK) || 3));
    const dp = Math.max(1, Math.round(Number(dPeriod) || 3));
    if (!candles || candles.length < kp + sk + dp) return { k: kOut, d: dOut };

    const rawK = [];
    for (let i = kp - 1; i < candles.length; i += 1) {
      let hi = -Infinity;
      let lo = Infinity;
      for (let j = i - kp + 1; j <= i; j += 1) {
        if (candles[j].high > hi) hi = candles[j].high;
        if (candles[j].low < lo) lo = candles[j].low;
      }
      const span = hi - lo;
      const val = span > 1e-9 ? ((candles[i].close - lo) / span) * 100 : 50;
      rawK.push({ time: candles[i].time, value: Math.max(0, Math.min(100, val)) });
    }

    const smoothedK = [];
    let sumK = 0;
    for (let i = 0; i < rawK.length; i += 1) {
      sumK += rawK[i].value;
      if (i >= sk) sumK -= rawK[i - sk].value;
      if (i >= sk - 1) {
        const kv = sumK / sk;
        smoothedK.push({ time: rawK[i].time, value: kv });
        kOut.push({ time: rawK[i].time, value: kv });
      }
    }

    let sumD = 0;
    for (let i = 0; i < smoothedK.length; i += 1) {
      sumD += smoothedK[i].value;
      if (i >= dp) sumD -= smoothedK[i - dp].value;
      if (i >= dp - 1) {
        dOut.push({ time: smoothedK[i].time, value: sumD / dp });
      }
    }
    return { k: kOut, d: dOut };
  }

  function calcVolumeProfile(candles, fromIdx, toIdx, rows) {
    if (!candles || !candles.length) return null;
    const nRows = Math.max(10, Math.min(60, Math.round(Number(rows) || 28)));
    const start = Math.max(0, Math.min(candles.length - 1, Math.floor(Number.isFinite(fromIdx) ? fromIdx : 0)));
    const end = Math.max(start, Math.min(candles.length - 1, Math.ceil(Number.isFinite(toIdx) ? toIdx : candles.length - 1)));
    if (end - start < 2) return null;

    let minLow = Infinity;
    let maxHigh = -Infinity;
    for (let i = start; i <= end; i += 1) {
      if (candles[i].low < minLow) minLow = candles[i].low;
      if (candles[i].high > maxHigh) maxHigh = candles[i].high;
    }
    const range = maxHigh - minLow;
    if (!Number.isFinite(range) || range <= 1e-9) return null;

    const step = range / nRows;
    const bins = new Array(nRows);
    for (let b = 0; b < nRows; b += 1) {
      bins[b] = {
        low: minLow + b * step,
        high: minLow + (b + 1) * step,
        upVol: 0,
        dnVol: 0,
        total: 0,
      };
    }

    for (let i = start; i <= end; i += 1) {
      const c = candles[i];
      const vol = c.volume > 0 ? c.volume : 1;
      const isUp = c.close >= c.open;
      const b0 = Math.max(0, Math.min(nRows - 1, Math.floor((c.low - minLow) / step)));
      const b1 = Math.max(b0, Math.min(nRows - 1, Math.floor((c.high - minLow) / step)));
      const share = vol / (b1 - b0 + 1);
      for (let b = b0; b <= b1; b += 1) {
        if (isUp) bins[b].upVol += share;
        else bins[b].dnVol += share;
        bins[b].total += share;
      }
    }

    let maxVol = 0;
    let pocIdx = 0;
    let totalVol = 0;
    for (let b = 0; b < nRows; b += 1) {
      totalVol += bins[b].total;
      if (bins[b].total > maxVol) {
        maxVol = bins[b].total;
        pocIdx = b;
      }
    }
    if (maxVol <= 0) return null;

    // Institutional 70% Value Area expansion around POC
    const targetVaVol = totalVol * 0.7;
    let vaVol = bins[pocIdx].total;
    let vaLowIdx = pocIdx;
    let vaHighIdx = pocIdx;
    while (vaVol < targetVaVol && (vaLowIdx > 0 || vaHighIdx < nRows - 1)) {
      const upNext = vaHighIdx + 1 < nRows ? bins[vaHighIdx + 1].total : -1;
      const dnNext = vaLowIdx - 1 >= 0 ? bins[vaLowIdx - 1].total : -1;
      if (upNext >= dnNext && upNext >= 0) {
        vaHighIdx += 1;
        vaVol += bins[vaHighIdx].total;
      } else if (dnNext >= 0) {
        vaLowIdx -= 1;
        vaVol += bins[vaLowIdx].total;
      } else {
        break;
      }
    }

    return {
      bins: bins,
      maxVol: maxVol,
      totalVol: totalVol,
      pocIdx: pocIdx,
      pocPrice: (bins[pocIdx].low + bins[pocIdx].high) * 0.5,
      vaLowIdx: vaLowIdx,
      vaHighIdx: vaHighIdx,
      vahPrice: bins[vaHighIdx].high,
      valPrice: bins[vaLowIdx].low,
    };
  }

  function calcHeikinAshi(candles) {
    if (!candles || !candles.length) return [];
    const out = new Array(candles.length);
    let prevHaOpen = (candles[0].open + candles[0].close) * 0.5;
    let prevHaClose = (candles[0].open + candles[0].high + candles[0].low + candles[0].close) * 0.25;
    for (let i = 0; i < candles.length; i += 1) {
      const c = candles[i];
      const haClose = (c.open + c.high + c.low + c.close) * 0.25;
      const haOpen = i === 0 ? prevHaOpen : (prevHaOpen + prevHaClose) * 0.5;
      const haHigh = Math.max(c.high, haOpen, haClose);
      const haLow = Math.min(c.low, haOpen, haClose);
      out[i] = {
        time: c.time,
        open: haOpen,
        high: haHigh,
        low: haLow,
        close: haClose,
        volume: c.volume || 0,
      };
      prevHaOpen = haOpen;
      prevHaClose = haClose;
    }
    return out;
  }

  function calcAnchoredVWAP(candles, startIdx) {
    const out = [];
    if (!candles || !candles.length) return out;
    const s = Math.max(0, Math.min(candles.length - 1, Math.round(Number(startIdx) || 0)));
    let cumPV = 0;
    let cumV = 0;
    let cumPV2 = 0;
    for (let i = s; i < candles.length; i += 1) {
      const c = candles[i];
      const tp = (c.high + c.low + c.close) / 3;
      const v = c.volume > 0 ? c.volume : 1;
      cumPV += tp * v;
      cumV += v;
      cumPV2 += tp * tp * v;
      const vwap = cumPV / cumV;
      const variance = Math.max(0, cumPV2 / cumV - vwap * vwap);
      const std = Math.sqrt(variance);
      out.push({
        idx: i,
        time: c.time,
        value: vwap,
        upper: vwap + std,
        lower: vwap - std,
      });
    }
    return out;
  }

  function calcSeasonality(candles) {
    if (!candles || candles.length < 2) return null;
    // Group candles by YYYY-MM using the closing price of each month
    const monthBuckets = new Map();
    const yearBuckets = new Map();
    let ath = -Infinity;
    let atl = Infinity;
    let athTime = "";
    let atlTime = "";

    for (let i = 0; i < candles.length; i += 1) {
      const c = candles[i];
      if (c.high > ath) { ath = c.high; athTime = String(c.time).slice(0, 10); }
      if (c.low < atl) { atl = c.low; atlTime = String(c.time).slice(0, 10); }
      const tStr = String(c.time || "");
      if (!/^\d{4}-\d{2}/.test(tStr)) continue;
      const ym = tStr.slice(0, 7);
      const yr = tStr.slice(0, 4);
      const mb = monthBuckets.get(ym);
      if (!mb) {
        monthBuckets.set(ym, { ym: ym, yr: Number(yr), mo: Number(tStr.slice(5, 7)) - 1, open: c.open, close: c.close });
      } else {
        mb.close = c.close;
      }
      const yb = yearBuckets.get(yr);
      if (!yb) {
        yearBuckets.set(yr, { year: Number(yr), open: c.open, close: c.close });
      } else {
        yb.close = c.close;
      }
    }

    const sortedMonths = Array.from(monthBuckets.values()).sort(function (a, b) {
      return a.ym < b.ym ? -1 : a.ym > b.ym ? 1 : 0;
    });

    const monthlyStats = new Array(12);
    for (let m = 0; m < 12; m += 1) {
      monthlyStats[m] = { month: m, returns: [], count: 0, wins: 0, winRate: 0, avg: 0, best: null, worst: null };
    }

    for (let i = 0; i < sortedMonths.length; i += 1) {
      const cur = sortedMonths[i];
      const base = i > 0 ? sortedMonths[i - 1].close : cur.open;
      if (!base || base <= 0) continue;
      const ret = ((cur.close - base) / base) * 100;
      const st = monthlyStats[cur.mo];
      if (!st) continue;
      st.returns.push(ret);
      st.count += 1;
      if (ret > 0) st.wins += 1;
      if (st.best === null || ret > st.best) st.best = ret;
      if (st.worst === null || ret < st.worst) st.worst = ret;
    }

    for (let m = 0; m < 12; m += 1) {
      const st = monthlyStats[m];
      if (st.count > 0) {
        let sum = 0;
        for (let k = 0; k < st.returns.length; k += 1) sum += st.returns[k];
        st.avg = sum / st.count;
        st.winRate = (st.wins / st.count) * 100;
      }
    }

    const sortedYears = Array.from(yearBuckets.values()).sort(function (a, b) { return a.year - b.year; });
    const yearlyReturns = [];
    for (let i = 0; i < sortedYears.length; i += 1) {
      const cur = sortedYears[i];
      const base = i > 0 ? sortedYears[i - 1].close : cur.open;
      if (!base || base <= 0) continue;
      yearlyReturns.push({
        year: cur.year,
        ret: ((cur.close - base) / base) * 100,
        close: cur.close,
      });
    }

    // 52-week (~252 trading bars or last 365 calendar days) range
    const last = candles[candles.length - 1];
    const lastMs = /^\d{4}-\d{2}-\d{2}/.test(String(last.time)) ? Date.parse(String(last.time).slice(0, 10)) : NaN;
    let hi52 = -Infinity;
    let lo52 = Infinity;
    for (let i = candles.length - 1; i >= 0; i -= 1) {
      const c = candles[i];
      if (Number.isFinite(lastMs) && /^\d{4}-\d{2}-\d{2}/.test(String(c.time))) {
        const ms = Date.parse(String(c.time).slice(0, 10));
        if (lastMs - ms > 366 * 86400000) break;
      } else if (candles.length - i > 252) {
        break;
      }
      if (c.high > hi52) hi52 = c.high;
      if (c.low < lo52) lo52 = c.low;
    }
    const pos52 = hi52 > lo52 ? ((last.close - lo52) / (hi52 - lo52)) * 100 : 50;
    const fromAthPct = ath > 0 ? ((last.close - ath) / ath) * 100 : 0;

    return {
      months: monthlyStats,
      years: yearlyReturns,
      lastClose: last.close,
      ath: ath,
      athTime: athTime,
      atl: atl,
      atlTime: atlTime,
      fromAthPct: fromAthPct,
      hi52: hi52,
      lo52: lo52,
      pos52: Math.max(0, Math.min(100, pos52)),
      totalYears: sortedYears.length,
    };
  }

  function calcVolumeHistogram(candles, dark, customCols) {
    const upCol = (customCols && customCols.upColor) || (dark ? "rgba(8, 153, 129, 0.34)" : "rgba(8, 153, 129, 0.28)");
    const dnCol = (customCols && customCols.downColor) || (dark ? "rgba(242, 54, 69, 0.34)" : "rgba(220, 38, 38, 0.28)");
    const out = [];
    for (let i = 0; i < candles.length; i += 1) {
      const c = candles[i];
      out.push({
        time: c.time,
        value: c.volume || 0,
        color: c.close >= c.open ? upCol : dnCol,
      });
    }
    return out;
  }

  /**
   * "العرض والطلب | Nawaf" — exact Pine Script v5 strategy calculation:
   * - EMA 20 (maStyle: "line" | "circles" | "area", color #089981)
   * - Bullish Engulfing: prev.close < prev.open && close > open && close >= prev.open && open <= prev.close -> #11b916
   * - Bearish Engulfing: prev.close > prev.open && close < open && close <= prev.open && open >= prev.close -> #ff0000
   * - Inside Bar: high < prev.high && low > prev.low -> #8B4513
   * - Base Candle: |close - open| <= (high - low) * 0.5 -> midpoint (open + close) / 2 in #ff0000
   * - Bullish & Bearish Engulfing bar coloring (independently toggleable)
   */
  function calcSupplyDemandNawaf(candles, opts) {
    const cfg = opts || {};
    const maPeriod = Math.max(2, Math.round(Number(cfg.maPeriod) || 20));
    const showMa = cfg.showMa !== false;
    const showBase = cfg.showBase !== false;
    const showBull = cfg.showBull !== false;
    const showBear = cfg.showBear !== false;
    const bullCol = cfg.bullColor || "#11b916";
    const bearCol = cfg.bearColor || "#ff0000";
    const ema = showMa
      ? calcMA(candles, {
          maType: cfg.maType || "EMA",
          period: maPeriod,
          source: cfg.maSource || "close",
          offset: cfg.maOffset || 0,
          smoothType: cfg.maSmoothType || "none",
          smoothPeriod: cfg.maSmoothPeriod || 5,
        })
      : [];
    const barColors = new Map();
    const basePoints = [];
    let bullCount = 0;
    let bearCount = 0;

    if (!Array.isArray(candles) || !candles.length) {
      return { ema: ema, barColors: barColors, basePoints: basePoints, counts: { bull: 0, bear: 0, base: 0 } };
    }

    for (let i = 0; i < candles.length; i += 1) {
      const c = candles[i];
      if (showBase) {
        const body = Math.abs(c.close - c.open);
        const range = c.high - c.low;
        if (range > 0 && body <= range * 0.5) {
          basePoints.push({ idx: i, time: c.time, value: (c.open + c.close) * 0.5 });
        }
      }
      if (i > 0 && (showBull || showBear)) {
        const p = candles[i - 1];
        let col = null;
        if (showBull && p.close < p.open && c.close > c.open && c.close >= p.open && c.open <= p.close) {
          col = bullCol;
          bullCount += 1;
        }
        if (showBear && p.close > p.open && c.close < c.open && c.close <= p.open && c.open >= p.close) {
          col = bearCol;
          bearCount += 1;
        }
        if (col) barColors.set(c.time, col);
      }
    }

    return {
      ema: ema,
      barColors: barColors,
      basePoints: basePoints,
      counts: { bull: bullCount, bear: bearCount, base: basePoints.length },
    };
  }

  window.TechnicalIndicators = {
    calcSMA: calcSMA,
    calcEMA: calcEMA,
    calcWMA: calcWMA,
    calcSMMA: calcSMMA,
    calcMA: calcMA,
    calcBollinger: calcBollinger,
    calcRollingVWAP: calcRollingVWAP,
    calcRSI: calcRSI,
    calcMACD: calcMACD,
    calcIchimoku: calcIchimoku,
    calcATR: calcATR,
    calcSuperTrend: calcSuperTrend,
    calcStochastic: calcStochastic,
    calcVolumeProfile: calcVolumeProfile,
    calcHeikinAshi: calcHeikinAshi,
    calcAnchoredVWAP: calcAnchoredVWAP,
    calcSeasonality: calcSeasonality,
    calcVolumeHistogram: calcVolumeHistogram,
    calcSupplyDemandNawaf: calcSupplyDemandNawaf,
  };
})();
