(function () {
  "use strict";

  function calcSMA(candles, period) {
    const out = [];
    if (!candles || candles.length < period) return out;
    let sum = 0;
    for (let i = 0; i < candles.length; i += 1) {
      sum += candles[i].close;
      if (i >= period) sum -= candles[i - period].close;
      if (i >= period - 1) {
        out.push({ time: candles[i].time, value: sum / period });
      }
    }
    return out;
  }

  function calcEMA(candles, period) {
    const out = [];
    if (!candles || candles.length < period) return out;
    let sum = 0;
    for (let i = 0; i < period; i += 1) sum += candles[i].close;
    let ema = sum / period;
    const k = 2 / (period + 1);
    out.push({ time: candles[period - 1].time, value: ema });
    for (let i = period; i < candles.length; i += 1) {
      ema = candles[i].close * k + ema * (1 - k);
      out.push({ time: candles[i].time, value: ema });
    }
    return out;
  }

  function calcBollinger(candles, period, mult) {
    const upper = [];
    const middle = [];
    const lower = [];
    if (!candles || candles.length < period) return { upper: upper, middle: middle, lower: lower };
    for (let i = period - 1; i < candles.length; i += 1) {
      let sum = 0;
      for (let j = i - period + 1; j <= i; j += 1) sum += candles[j].close;
      const mean = sum / period;
      let sq = 0;
      for (let j = i - period + 1; j <= i; j += 1) {
        const d = candles[j].close - mean;
        sq += d * d;
      }
      const std = Math.sqrt(sq / period);
      const t = candles[i].time;
      middle.push({ time: t, value: mean });
      upper.push({ time: t, value: mean + mult * std });
      lower.push({ time: t, value: mean - mult * std });
    }
    return { upper: upper, middle: middle, lower: lower };
  }

  function calcRollingVWAP(candles, period) {
    const out = [];
    if (!candles || candles.length < 2) return out;
    for (let i = 0; i < candles.length; i += 1) {
      const start = Math.max(0, i - period + 1);
      let pv = 0;
      let volSum = 0;
      for (let j = start; j <= i; j += 1) {
        const v = Number(candles[j].volume) || 0;
        if (v <= 0) continue;
        const tp = (candles[j].high + candles[j].low + candles[j].close) / 3;
        pv += tp * v;
        volSum += v;
      }
      if (volSum > 0) {
        out.push({ time: candles[i].time, value: pv / volSum });
      }
    }
    return out;
  }

  function calcRSI(candles, period) {
    const out = [];
    if (!candles || candles.length <= period) return out;
    let avgGain = 0;
    let avgLoss = 0;
    for (let i = 1; i <= period; i += 1) {
      const diff = candles[i].close - candles[i - 1].close;
      if (diff >= 0) avgGain += diff;
      else avgLoss -= diff;
    }
    avgGain /= period;
    avgLoss /= period;

    const firstRsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    out.push({ time: candles[period].time, value: Number(firstRsi.toFixed(2)) });

    for (let i = period + 1; i < candles.length; i += 1) {
      const diff = candles[i].close - candles[i - 1].close;
      const gain = diff > 0 ? diff : 0;
      const loss = diff < 0 ? -diff : 0;
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
      const rsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
      out.push({ time: candles[i].time, value: Number(rsi.toFixed(2)) });
    }
    return out;
  }

  function calcMACD(candles, fastP, slowP, signalP) {
    const macd = [];
    const signal = [];
    const hist = [];
    if (!candles || candles.length < slowP + signalP) {
      return { macd: macd, signal: signal, hist: hist };
    }
    const fast = calcEMA(candles, fastP);
    const slow = calcEMA(candles, slowP);
    const fastMap = new Map();
    for (let i = 0; i < fast.length; i += 1) fastMap.set(fast[i].time, fast[i].value);

    const rawMacd = [];
    for (let i = 0; i < slow.length; i += 1) {
      const fVal = fastMap.get(slow[i].time);
      if (typeof fVal !== "number") continue;
      rawMacd.push({ time: slow[i].time, value: fVal - slow[i].value });
    }
    if (rawMacd.length < signalP) return { macd: macd, signal: signal, hist: hist };

    let sum = 0;
    for (let i = 0; i < signalP; i += 1) sum += rawMacd[i].value;
    let sig = sum / signalP;
    const k = 2 / (signalP + 1);

    for (let i = signalP - 1; i < rawMacd.length; i += 1) {
      if (i >= signalP) {
        sig = rawMacd[i].value * k + sig * (1 - k);
      }
      const mVal = rawMacd[i].value;
      const hVal = mVal - sig;
      const t = rawMacd[i].time;
      macd.push({ time: t, value: mVal });
      signal.push({ time: t, value: sig });
      hist.push({
        time: t,
        value: hVal,
        color: hVal >= 0 ? "rgba(38, 166, 154, 0.72)" : "rgba(239, 83, 80, 0.72)",
      });
    }
    return { macd: macd, signal: signal, hist: hist };
  }

  function calcVolumeHistogram(candles, dark) {
    const out = [];
    if (!candles) return out;
    const upCol = dark ? "rgba(38, 166, 154, 0.34)" : "rgba(15, 123, 85, 0.28)";
    const dnCol = dark ? "rgba(239, 83, 80, 0.34)" : "rgba(201, 42, 42, 0.28)";
    for (let i = 0; i < candles.length; i += 1) {
      const v = Number(candles[i].volume) || 0;
      if (v <= 0) continue;
      out.push({
        time: candles[i].time,
        value: v,
        color: candles[i].close >= candles[i].open ? upCol : dnCol,
      });
    }
    return out;
  }

  window.TechnicalIndicators = {
    calcSMA: calcSMA,
    calcEMA: calcEMA,
    calcBollinger: calcBollinger,
    calcRollingVWAP: calcRollingVWAP,
    calcRSI: calcRSI,
    calcMACD: calcMACD,
    calcVolumeHistogram: calcVolumeHistogram,
  };
})();
