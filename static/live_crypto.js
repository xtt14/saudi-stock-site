(function () {
  "use strict";

  const PAIR_MAP = {
    BTC: "BTCUSDT",
    ETH: "ETHUSDT",
    SOL: "SOLUSDT",
    BNB: "BNBUSDT",
    XRP: "XRPUSDT",
    DOGE: "DOGEUSDT",
    ADA: "ADAUSDT",
    AVAX: "AVAXUSDT",
    LINK: "LINKUSDT",
  };

  const VALID_INTERVALS = {
    "1m": { limit: 1000, intraday: true },
    "5m": { limit: 1000, intraday: true },
    "15m": { limit: 1000, intraday: true },
    "1h": { limit: 1000, intraday: true },
    "4h": { limit: 1000, intraday: true },
    "1d": { limit: 1000, intraday: false },
    "1w": { limit: 1000, intraday: false },
    "1M": { limit: 1000, intraday: false },
  };

  const hasOwn = Object.prototype.hasOwnProperty;

  const REST_BASE = "https://data-api.binance.vision/api/v3/klines";
  const WS_BASE = "wss://data-stream.binance.vision/ws/";

  function mapTimeframe(tf) {
    if (tf === "1wk") return "1w";
    if (tf === "1mo" || tf === "1M") return "1M";
    if (hasOwn.call(VALID_INTERVALS, tf)) return tf;
    return "1d";
  }

  function toChartTime(openTimeMs, isIntraday) {
    if (isIntraday) {
      return Math.floor(openTimeMs / 1000);
    }
    const d = new Date(openTimeMs);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    return yyyy + "-" + mm + "-" + dd;
  }

  class LiveCryptoFeed {
    constructor() {
      this.ws = null;
      this.activeToken = 0;
    }

    supports(symbol) {
      return hasOwn.call(PAIR_MAP, String(symbol || "").toUpperCase());
    }

    isIntraday(tf) {
      const m = mapTimeframe(tf);
      return Boolean(hasOwn.call(VALID_INTERVALS, m) && VALID_INTERVALS[m].intraday);
    }

    stop() {
      this.activeToken += 1;
      if (this.ws) {
        try {
          this.ws.onopen = null;
          this.ws.onmessage = null;
          this.ws.onerror = null;
          this.ws.onclose = null;
          this.ws.close();
        } catch (_) {}
        this.ws = null;
      }
    }

    async fetchKlines(symbol, tf) {
      const sym = String(symbol || "").toUpperCase();
      const pair = hasOwn.call(PAIR_MAP, sym) ? PAIR_MAP[sym] : "";
      if (!pair) throw new Error("Unsupported crypto symbol");
      const interval = mapTimeframe(tf);
      const cfg = VALID_INTERVALS[interval];
      const url =
        REST_BASE +
        "?symbol=" + encodeURIComponent(pair) +
        "&interval=" + encodeURIComponent(interval) +
        "&limit=" + String(cfg.limit);

      const resp = await fetch(url, { cache: "no-store" });
      if (!resp.ok) throw new Error("Binance HTTP " + resp.status);
      const rows = await resp.json();
      if (!Array.isArray(rows) || !rows.length) throw new Error("Empty klines");

      const candles = [];
      for (let i = 0; i < rows.length; i += 1) {
        const r = rows[i];
        if (!Array.isArray(r) || r.length < 6) continue;
        const t = toChartTime(Number(r[0]), cfg.intraday);
        const o = Number(r[1]);
        const h = Number(r[2]);
        const l = Number(r[3]);
        const c = Number(r[4]);
        const v = Number(r[5]);
        if (!Number.isFinite(o) || !Number.isFinite(h) || !Number.isFinite(l) || !Number.isFinite(c)) continue;
        if (candles.length && candles[candles.length - 1].time === t) {
          candles[candles.length - 1] = { time: t, open: o, high: h, low: l, close: c, volume: v };
        } else {
          candles.push({ time: t, open: o, high: h, low: l, close: c, volume: v });
        }
      }
      return { candles: candles, isIntraday: cfg.intraday, pair: pair, interval: interval };
    }

    subscribe(symbol, tf, callbacks) {
      this.stop();
      const sym = String(symbol || "").toUpperCase();
      const pair = hasOwn.call(PAIR_MAP, sym) ? PAIR_MAP[sym] : "";
      if (!pair) return;
      const interval = mapTimeframe(tf);
      const cfg = VALID_INTERVALS[interval];
      const token = this.activeToken;
      const stream = pair.toLowerCase() + "@kline_" + interval;

      let ws;
      try {
        ws = new WebSocket(WS_BASE + stream);
      } catch (_) {
        if (callbacks && callbacks.onStatus) callbacks.onStatus("offline");
        return;
      }

      this.ws = ws;
      const self = this;
      ws.onopen = function () {
        if (token !== self.activeToken) return;
        if (callbacks && callbacks.onStatus) callbacks.onStatus("live");
      };
      ws.onmessage = function (ev) {
        if (token !== self.activeToken) return;
        try {
          const msg = JSON.parse(ev.data);
          const k = msg && msg.k;
          if (!k) return;
          const bar = {
            time: toChartTime(Number(k.t), cfg.intraday),
            open: Number(k.o),
            high: Number(k.h),
            low: Number(k.l),
            close: Number(k.c),
            volume: Number(k.v),
            closed: Boolean(k.x),
          };
          if (!Number.isFinite(bar.close)) return;
          if (callbacks && callbacks.onBar) callbacks.onBar(bar);
        } catch (_) {}
      };
      ws.onerror = function () {
        if (token !== self.activeToken) return;
        if (callbacks && callbacks.onStatus) callbacks.onStatus("offline");
      };
      ws.onclose = function () {
        if (token !== self.activeToken) return;
        if (callbacks && callbacks.onStatus) callbacks.onStatus("offline");
      };
    }
  }

  const US_SYM_RE = /^[A-Z][A-Z0-9.-]{0,9}$/;
  const GLOBAL_SYMS = { KSA: 1, SPX: 1, NDX: 1, DJI: 1, GOLD: 1, SILVER: 1, OIL: 1, BRENT: 1 };
  const US_INTRADAY_SEC = {
    "1m": 60,
    "5m": 300,
    "15m": 900,
    "1h": 3600,
    "4h": 14400,
  };

  function getUsApiBase() {
    const cfg = window.ZEROGREED_CONFIG;
    return String((cfg && cfg.liveUsApiUrl) || "https://zerogreed-alerts.zerogreed.workers.dev").replace(/\/+$/, "");
  }

  function isIdenticalOhlcv(a, b) {
    if (!a || !b) return false;
    return (
      Math.abs(a.open - b.open) <= 1e-6 &&
      Math.abs(a.high - b.high) <= 1e-6 &&
      Math.abs(a.low - b.low) <= 1e-6 &&
      Math.abs(a.close - b.close) <= 1e-6 &&
      Number(a.volume || 0) === Number(b.volume || 0)
    );
  }

  class LiveUsFeed {
    constructor() {
      this.timer = null;
      this.abortCtrl = null;
      this.activeToken = 0;
    }

    supports(symbol, market) {
      const sym = String(symbol || "").trim().toUpperCase();
      if (hasOwn.call(GLOBAL_SYMS, sym)) return !market || market === "global" || market === "us";
      if (market && market !== "us") return false;
      return US_SYM_RE.test(sym) && !hasOwn.call(PAIR_MAP, sym);
    }

    isIntraday(tf) {
      return hasOwn.call(US_INTRADAY_SEC, tf);
    }

    stop() {
      this.activeToken += 1;
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      if (this.abortCtrl) {
        try { this.abortCtrl.abort(); } catch (_) {}
        this.abortCtrl = null;
      }
    }

    async fetchKlines(symbol, tf) {
      const sym = String(symbol || "").trim().toUpperCase();
      if (!hasOwn.call(GLOBAL_SYMS, sym) && !US_SYM_RE.test(sym)) throw new Error("Unsupported US symbol");
      const interval = hasOwn.call(US_INTRADAY_SEC, tf) || tf === "1d" || tf === "1wk" || tf === "1mo" ? tf : "1d";
      const url = getUsApiBase() + "/api/us/bars?symbol=" + encodeURIComponent(sym) + "&tf=" + encodeURIComponent(interval) + "&v=5";
      const resp = await fetch(url, { cache: "no-store" });
      if (!resp.ok) throw new Error("US Live HTTP " + resp.status);
      const data = await resp.json();
      if (!data || !data.ok || !Array.isArray(data.bars) || !data.bars.length) {
        throw new Error("Empty US bars");
      }
      const isGlobal = hasOwn.call(GLOBAL_SYMS, sym);
      const candles = [];
      for (let i = 0; i < data.bars.length; i += 1) {
        const r = data.bars[i];
        if (!Array.isArray(r) || r.length < 5) continue;
        const bar = {
          time: r[0],
          open: Number(r[1]),
          high: Number(r[2]),
          low: Number(r[3]),
          close: Number(r[4]),
          volume: Number(r[5]) || 0,
        };
        if (!(bar.open > 0) || !(bar.high > 0) || !(bar.low > 0) || !(bar.close > 0) || bar.high < bar.low) continue;
        if (!isGlobal && Math.abs(bar.high - bar.low) <= 1e-6 && !(bar.volume > 0) && !(data.marketOpen && data.intraday && i === data.bars.length - 1)) continue;
        candles.push(bar);
      }
      if (!candles.length) throw new Error("No valid US bars");
      return {
        candles: candles,
        source: data.source || "consolidated",
        fullHistory: false,
        isIntraday: Boolean(data.intraday),
        marketOpen: Boolean(data.marketOpen),
        preFactor: Number(data.preFactor) || 1,
        latest: data.latest || null,
        interval: interval,
      };
    }

    subscribe(symbol, tf, callbacks, initialLastBar) {
      this.stop();
      const sym = String(symbol || "").trim().toUpperCase();
      if (!hasOwn.call(GLOBAL_SYMS, sym) && !US_SYM_RE.test(sym)) return;

      // Isolated per-subscription bar state (never overwritten by split-pane fetchKlines calls)
      let lastBar = initialLastBar ? Object.assign({}, initialLastBar) : null;
      const token = this.activeToken;
      const bucketSec = hasOwn.call(US_INTRADAY_SEC, tf) ? US_INTRADAY_SEC[tf] : 0;
      const isIntra = bucketSec > 0;
      const self = this;

      const scheduleNext = function (ms) {
        if (token !== self.activeToken) return;
        self.timer = setTimeout(pollOnce, ms);
      };

      const pollOnce = async function () {
        if (token !== self.activeToken) return;
        if (document.visibilityState === "hidden") {
          scheduleNext(15000);
          return;
        }
        try {
          if (self.abortCtrl) {
            try { self.abortCtrl.abort(); } catch (_) {}
          }
          self.abortCtrl = typeof AbortController === "function" ? new AbortController() : null;

          // For 4h RTH session bars, poll authentic aggregated bars so session boundaries (09:30 / 13:30 ET) never drift
          if (tf === "4h") {
            const url4h = getUsApiBase() + "/api/us/bars?symbol=" + encodeURIComponent(sym) + "&tf=4h&v=5";
            const resp4h = await fetch(url4h, { cache: "no-store", signal: self.abortCtrl ? self.abortCtrl.signal : undefined });
            if (token !== self.activeToken) return;
            if (!resp4h.ok) {
              if (callbacks && callbacks.onStatus) callbacks.onStatus("offline");
              scheduleNext(30000);
              return;
            }
            const d4h = await resp4h.json();
            if (token !== self.activeToken) return;
            if (callbacks && callbacks.onStatus) callbacks.onStatus(d4h && d4h.marketOpen ? "live" : "offline");
            if (d4h && d4h.ok && d4h.marketOpen && Array.isArray(d4h.bars) && d4h.bars.length) {
              for (let i = Math.max(0, d4h.bars.length - 3); i < d4h.bars.length; i += 1) {
                const r = d4h.bars[i];
                const nb = { time: r[0], open: Number(r[1]), high: Number(r[2]), low: Number(r[3]), close: Number(r[4]), volume: Number(r[5]) || 0 };
                if (!(nb.close > 0) || (lastBar && nb.time < lastBar.time)) continue;
                lastBar = nb;
                if (callbacks && callbacks.onBar) callbacks.onBar(nb);
              }
            }
            scheduleNext(d4h && d4h.marketOpen ? 30000 : 90000);
            return;
          }

          const url = getUsApiBase() + "/api/us/quote?symbol=" + encodeURIComponent(sym) + "&v=3";
          const resp = await fetch(url, {
            cache: "no-store",
            signal: self.abortCtrl ? self.abortCtrl.signal : undefined,
          });
          if (token !== self.activeToken) return;
          if (!resp.ok) {
            if (callbacks && callbacks.onStatus) callbacks.onStatus("offline");
            scheduleNext(20000);
            return;
          }
          const q = await resp.json();
          if (token !== self.activeToken) return;
          const price = Number(q && q.price);
          if (!q || !q.ok || !Number.isFinite(price) || price <= 0) {
            if (callbacks && callbacks.onStatus) callbacks.onStatus("offline");
            scheduleNext(20000);
            return;
          }

          if (callbacks && callbacks.onStatus) {
            callbacks.onStatus(q.marketOpen ? "live" : "offline");
          }

          // Never mutate or fabricate bars when the market is closed (weekends, holidays, off-hours)
          if (!q.marketOpen) {
            scheduleNext(60000);
            return;
          }

          let nextBar = null;
          if (isIntra) {
            // Require a genuine minuteBar timestamp from the exchange feed; never fabricate clock-time bars
            if (q.minuteBar && Number.isFinite(q.minuteBar.time)) {
              const bucketTime = Math.floor(q.minuteBar.time / bucketSec) * bucketSec;
              if (lastBar && typeof lastBar.time === "number" && bucketTime === lastBar.time) {
                nextBar = {
                  time: lastBar.time,
                  open: lastBar.open,
                  high: Math.max(lastBar.high, q.minuteBar.high || price, price),
                  low: Math.min(lastBar.low, q.minuteBar.low || price, price),
                  close: price,
                  volume: lastBar.volume || (q.minuteBar.volume || 0),
                };
              } else if (!lastBar || (typeof lastBar.time === "number" && bucketTime > lastBar.time)) {
                const mb = q.minuteBar;
                nextBar = {
                  time: bucketTime,
                  open: (bucketSec === 60 && Number.isFinite(mb.open)) ? mb.open : price,
                  high: (bucketSec === 60 && Number.isFinite(mb.high)) ? Math.max(mb.high, price) : price,
                  low: (bucketSec === 60 && Number.isFinite(mb.low)) ? Math.min(mb.low, price) : price,
                  close: price,
                  volume: Number.isFinite(mb.volume) ? mb.volume : 0,
                };
              }
            }
          } else if (tf === "1d" && q.dailyBar && q.dailyBar.time) {
            const db = q.dailyBar;
            const dbTime = String(db.time);
            const lastTime = lastBar ? String(lastBar.time) : "";
            if (!lastBar || dbTime === lastTime) {
              const baseO = lastBar ? lastBar.open : (Number.isFinite(db.open) ? db.open : price);
              nextBar = {
                time: dbTime,
                open: Number.isFinite(db.open) && db.open > 0 ? db.open : baseO,
                high: Math.max(lastBar ? lastBar.high : price, Number.isFinite(db.high) ? db.high : price, price),
                low: Math.min(lastBar ? lastBar.low : price, Number.isFinite(db.low) && db.low > 0 ? db.low : price, price),
                close: price,
                volume: Math.max(lastBar ? (lastBar.volume || 0) : 0, Number.isFinite(db.volume) ? db.volume : 0),
              };
            } else if (dbTime > lastTime) {
              const cand = {
                time: dbTime,
                open: Number.isFinite(db.open) && db.open > 0 ? db.open : price,
                high: Number.isFinite(db.high) && db.high > 0 ? Math.max(db.high, price) : price,
                low: Number.isFinite(db.low) && db.low > 0 ? Math.min(db.low, price) : price,
                close: price,
                volume: Number.isFinite(db.volume) ? db.volume : 0,
              };
              // Guard against holiday clones where upstream repeats previous session's identical OHLCV
              if (!isIdenticalOhlcv(cand, lastBar) && (hasOwn.call(GLOBAL_SYMS, sym) || cand.volume > 0)) {
                nextBar = cand;
              }
            }
          } else if (lastBar) {
            const db = q.dailyBar;
            const dayH = (db && Number.isFinite(db.high) && db.high > 0) ? db.high : price;
            const dayL = (db && Number.isFinite(db.low) && db.low > 0) ? db.low : price;
            nextBar = {
              time: lastBar.time,
              open: lastBar.open,
              high: Math.max(lastBar.high, dayH, price),
              low: Math.min(lastBar.low, dayL, price),
              close: price,
              volume: lastBar.volume || 0,
            };
          }

          if (nextBar) {
            lastBar = nextBar;
            if (callbacks && callbacks.onBar) callbacks.onBar(nextBar);
          }

          scheduleNext(q.marketOpen ? 6000 : 45000);
        } catch (_) {
          if (token !== self.activeToken) return;
          if (callbacks && callbacks.onStatus) callbacks.onStatus("offline");
          scheduleNext(20000);
        }
      };

      scheduleNext(4500);
    }
  }

  const SAUDI_SYM_RE = /^\d{4,6}$/;
  const SAUDI_HIGHER_TFS = { "1wk": true, "1mo": true, "3M": true, "6M": true, "12M": true };

  function roundSaudiPrice(v) {
    return Number(Number(v).toFixed(4));
  }

  function sanitizeSaudiDailyCandles(rawCandles) {
    if (!Array.isArray(rawCandles) || rawCandles.length < 6) {
      return Array.isArray(rawCandles) ? rawCandles.map(function (c) { return Object.assign({}, c); }) : [];
    }
    const bars = rawCandles.map(function (c) { return Object.assign({}, c); });
    const n = bars.length;

    // Pass 1: Repair 1..3-day unadjusted split/capital-action teleports
    // (e.g., TradingView TADAWUL:6040 on 2020-03-23 and 2022-01-12 where single daily bars
    // dropped ~5.12x and teleported right back the next session).
    for (let runLen = 1; runLen <= 3; runLen += 1) {
      let i = 1;
      while (i < n - runLen) {
        const prevC = bars[i - 1].close;
        const curO = bars[i].open;
        const endC = bars[i + runLen - 1].close;
        const nextO = bars[i + runLen].open;
        if (prevC > 0 && curO > 0 && endC > 0 && nextO > 0) {
          const j1 = curO / prevC;
          const j2 = nextO / endC;
          const span = nextO / prevC;
          const lj1 = Math.log(j1);
          const lj2 = Math.log(j2);
          if (
            (j1 >= 1.18 || j1 <= 0.85) &&
            (j2 >= 1.18 || j2 <= 0.85) &&
            lj1 * lj2 < 0 &&
            Math.abs(Math.log(span)) < (0.14 + 0.05 * (runLen - 1))
          ) {
            const fac = Math.sqrt((1 / j1) * j2);
            for (let k = i; k < i + runLen; k += 1) {
              const b = bars[k];
              b.open = roundSaudiPrice(b.open * fac);
              b.high = roundSaudiPrice(b.high * fac);
              b.low = roundSaudiPrice(b.low * fac);
              b.close = roundSaudiPrice(b.close * fac);
              if (b.volume > 0) b.volume = Math.round(b.volume / fac);
            }
            i += runLen;
            continue;
          }
        }
        i += 1;
      }
    }

    // Pass 2 & 3 (skip first 5 IPO sessions where open-limit bands can apply)
    for (let i = 5; i < n - 1; i += 1) {
      const b = bars[i];
      const prevC = bars[i - 1].close;
      const nextO = bars[i + 1].open;
      if (!(prevC > 0) || !(nextO > 0) || !(b.open > 0) || !(b.close > 0)) continue;

      // Pass 2a: Single-field unadjusted Open on ex-split day (e.g., 4280 2010-02-13, 4300 2009-07-08)
      const openJump = b.open / prevC;
      const closeSpan = b.close / prevC;
      const nextSpan = nextO / b.close;
      if (
        (openJump >= 1.25 || openJump <= 0.78) &&
        Math.abs(Math.log(closeSpan)) < 0.22 &&
        Math.abs(Math.log(nextSpan)) < 0.16
      ) {
        const oldO = b.open;
        b.open = prevC;
        const bodyMin = Math.min(b.open, b.close);
        const bodyMax = Math.max(b.open, b.close);
        if (oldO < prevC && (Math.abs(b.low - oldO) / oldO < 0.03 || b.low < bodyMin * 0.75)) {
          b.low = bodyMin;
        }
        if (oldO > prevC && (Math.abs(b.high - oldO) / oldO < 0.03 || b.high > bodyMax * 1.30)) {
          b.high = bodyMax;
        }
      }

      // Pass 2b: Single-field unadjusted Close on ex-split day (e.g., 6050 2011-09-17)
      const cVsO = b.close / b.open;
      const nextVsC = nextO / b.close;
      const openVsPrev = b.open / prevC;
      const nextVsOpen = nextO / b.open;
      if (
        (cVsO >= 1.25 || cVsO <= 0.78) &&
        (nextVsC >= 1.25 || nextVsC <= 0.78) &&
        Math.log(cVsO) * Math.log(nextVsC) < 0 &&
        Math.abs(Math.log(openVsPrev)) < 0.16 &&
        Math.abs(Math.log(nextVsOpen)) < 0.28
      ) {
        const oldC = b.close;
        b.close = roundSaudiPrice((b.open + nextO) * 0.5);
        const bodyMin2 = Math.min(b.open, b.close);
        const bodyMax2 = Math.max(b.open, b.close);
        if (oldC < b.open && (Math.abs(b.low - oldC) / oldC < 0.03 || b.low < bodyMin2 * 0.75)) {
          b.low = bodyMin2;
        }
        if (oldC > b.open && (Math.abs(b.high - oldC) / oldC < 0.03 || b.high > bodyMax2 * 1.30)) {
          b.high = bodyMax2;
        }
      }

      // Pass 3: Isolated corrupted daily Low/High wick (impossible under Tadawul ±10% daily limit)
      const ocMin = Math.min(b.open, b.close);
      const ocMax = Math.max(b.open, b.close);
      if (b.low < ocMin * 0.72 && b.low < prevC * 0.72 && b.low < nextO * 0.72) {
        b.low = ocMin;
      }
      if (b.high > ocMax * 1.35 && b.high > prevC * 1.35 && b.high > nextO * 1.35) {
        b.high = ocMax;
      }
      b.high = Math.max(b.high, b.open, b.close);
      b.low = Math.min(b.low, b.open, b.close);
    }
    return bars;
  }

  function sanitizeSaudiCoarseCandles(rawCandles) {
    if (!Array.isArray(rawCandles) || rawCandles.length < 7) {
      return Array.isArray(rawCandles) ? rawCandles.map(function (c) { return Object.assign({}, c); }) : [];
    }
    const bars = rawCandles.map(function (c) { return Object.assign({}, c); });
    const n = bars.length;
    const medianOf = function (arr) {
      if (!arr.length) return 0;
      const s = arr.slice().sort(function (a, b) { return a - b; });
      return s[Math.floor(s.length / 2)];
    };
    for (let i = 1; i < n - 1; i += 1) {
      const b = bars[i];
      const prevWin = [];
      const nextWin = [];
      for (let j = Math.max(0, i - 3); j < i; j += 1) prevWin.push(bars[j].close);
      for (let j = i + 1; j <= Math.min(n - 1, i + 3); j += 1) nextWin.push(bars[j].close);
      const prevMed = medianOf(prevWin);
      const nextMed = medianOf(nextWin);
      if (!(prevMed > 0) || !(nextMed > 0)) continue;
      const ctxRatio = prevMed / nextMed;
      if (ctxRatio < 0.55 || ctxRatio > 1.85) continue;
      const anchor = (prevMed + nextMed) * 0.5;
      const ocMin = Math.min(b.open, b.close);
      const ocMax = Math.max(b.open, b.close);
      if (b.low < ocMin * 0.55 && b.low < anchor * 0.55) {
        b.low = ocMin;
      }
      if (b.high > ocMax * 1.75 && b.high > anchor * 1.75) {
        b.high = ocMax;
      }
      b.high = Math.max(b.high, b.open, b.close);
      b.low = Math.min(b.low, b.open, b.close);
    }
    return bars;
  }

  function getSaudiBucketKey(dateStr, tf) {
    const s = String(dateStr || "").slice(0, 10);
    if (tf === "1mo") return s.slice(0, 7) + "-01";
    if (tf === "12M") return s.slice(0, 4) + "-01-01";
    if (tf === "6M") {
      const m6 = Number(s.slice(5, 7)) || 1;
      return s.slice(0, 4) + (m6 <= 6 ? "-01-01" : "-07-01");
    }
    if (tf === "3M") {
      const m3 = Number(s.slice(5, 7)) || 1;
      const qm = Math.floor((m3 - 1) / 3) * 3 + 1;
      return s.slice(0, 4) + "-" + String(qm).padStart(2, "0") + "-01";
    }
    if (tf === "1wk") {
      const dt = new Date(s + "T00:00:00Z");
      if (!Number.isFinite(dt.getTime())) return s;
      // Tadawul switched from Sat-Wed to Sun-Thu on 2013-06-30
      const dow = dt.getUTCDay();
      const offset = s < "2013-06-29" ? ((dow + 1) % 7) : dow;
      dt.setUTCDate(dt.getUTCDate() - offset);
      return dt.toISOString().slice(0, 10);
    }
    return s;
  }

  function resampleSaudiDaily(dailyCandles, tf) {
    if (!Array.isArray(dailyCandles) || !dailyCandles.length) return [];
    const out = [];
    for (let i = 0; i < dailyCandles.length; i += 1) {
      const c = dailyCandles[i];
      const key = getSaudiBucketKey(c.time, tf);
      if (out.length && out[out.length - 1].time === key) {
        const prev = out[out.length - 1];
        if (c.high > prev.high) prev.high = c.high;
        if (c.low < prev.low) prev.low = c.low;
        prev.close = c.close;
        prev.volume += c.volume || 0;
      } else {
        out.push({
          time: key,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
          volume: c.volume || 0,
        });
      }
    }
    return out;
  }

  function parseSaudiBarsResponse(data) {
    if (!data || !data.ok || !Array.isArray(data.bars) || !data.bars.length) {
      throw new Error("Empty Saudi bars");
    }
    const candles = [];
    for (let i = 0; i < data.bars.length; i += 1) {
      const r = data.bars[i];
      if (!Array.isArray(r) || r.length < 5) continue;
      const bar = {
        time: r[0],
        open: Number(r[1]),
        high: Number(r[2]),
        low: Number(r[3]),
        close: Number(r[4]),
        volume: Number(r[5]) || 0,
      };
      if (!(bar.open > 0) || !(bar.high > 0) || !(bar.low > 0) || !(bar.close > 0) || bar.high < bar.low) continue;
      if (Math.abs(bar.high - bar.low) <= 1e-6 && !(bar.volume > 0) && !(data.intradayOpen && data.intraday && i === data.bars.length - 1)) continue;
      candles.push(bar);
    }
    if (!candles.length) throw new Error("No valid Saudi bars");
    return {
      candles: candles,
      source: data.source || "yahoo",
      fullHistory: Boolean(data.fullHistory),
      isIntraday: Boolean(data.intraday),
      marketOpen: Boolean(data.intraday ? data.intradayOpen : data.marketOpen),
      intradayOpen: Boolean(data.intradayOpen),
      preFactor: Number(data.preFactor) || 1,
      latest: data.latest || null,
    };
  }

  class LiveSaudiFeed {
    constructor() {
      this.timer = null;
      this.abortCtrl = null;
      this.activeToken = 0;
      this._dailyCache = new Map();
      this._dailyInflight = new Map();
    }

    supports(symbol, market) {
      if (market && market !== "saudi") return false;
      return SAUDI_SYM_RE.test(String(symbol || "").trim());
    }

    isIntraday(tf) {
      return hasOwn.call(US_INTRADAY_SEC, tf);
    }

    stop() {
      this.activeToken += 1;
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      if (this.abortCtrl) {
        try { this.abortCtrl.abort(); } catch (_) {}
        this.abortCtrl = null;
      }
    }

    async _fetchRawTf(sym, interval) {
      const url = getUsApiBase() + "/api/saudi/bars?symbol=" + encodeURIComponent(sym) + "&tf=" + encodeURIComponent(interval) + "&v=9";
      const resp = await fetch(url, { cache: "no-store" });
      if (!resp.ok) throw new Error("Saudi Live HTTP " + resp.status);
      const data = await resp.json();
      return parseSaudiBarsResponse(data);
    }

    async _fetchCleanDaily(sym) {
      const now = Date.now();
      const cached = this._dailyCache.get(sym);
      if (cached && now - cached.ts < cached.ttl) {
        return cached.res;
      }
      if (this._dailyInflight.has(sym)) {
        return this._dailyInflight.get(sym);
      }
      const self = this;
      const promise = this._fetchRawTf(sym, "1d").then(function (parsed) {
        parsed.candles = sanitizeSaudiDailyCandles(parsed.candles);
        const ttl = parsed.marketOpen ? 20000 : 300000;
        self._dailyCache.set(sym, { ts: Date.now(), ttl: ttl, res: parsed });
        if (self._dailyCache.size > 40) {
          const oldest = self._dailyCache.keys().next().value;
          if (oldest) self._dailyCache.delete(oldest);
        }
        return parsed;
      }).finally(function () {
        self._dailyInflight.delete(sym);
      });
      this._dailyInflight.set(sym, promise);
      return promise;
    }

    async fetchKlines(symbol, tf) {
      const sym = String(symbol || "").trim();
      if (!SAUDI_SYM_RE.test(sym)) throw new Error("Unsupported Saudi symbol");
      const interval = (hasOwn.call(US_INTRADAY_SEC, tf) || tf === "1d" || hasOwn.call(SAUDI_HIGHER_TFS, tf)) ? tf : "1d";

      if (hasOwn.call(US_INTRADAY_SEC, interval)) {
        const intra = await this._fetchRawTf(sym, interval);
        return Object.assign({}, intra, { interval: interval });
      }

      if (interval === "1d") {
        const daily = await this._fetchCleanDaily(sym);
        return Object.assign({}, daily, {
          candles: daily.candles.map(function (c) { return Object.assign({}, c); }),
          interval: "1d",
        });
      }

      // Higher Saudi timeframes (1wk / 1mo / 3M / 6M / 12M):
      // Resample directly from sanitized Daily bars (20 yrs back to ~2006) so corrupted
      // split-day wicks (e.g., 6040 2020-03 & 2022-01) never contaminate Weekly/Monthly charts.
      const daily = await this._fetchCleanDaily(sym);
      let resampled = resampleSaudiDaily(daily.candles, interval);

      // For pre-2006 legacy stocks where daily hits the 5,000-bar cap, seamlessly prepend
      // sanitized pre-2006 bars from the coarse feed so zero historical years are lost.
      if (daily.candles.length >= 4850 && resampled.length >= 3) {
        try {
          const rawCoarse = await this._fetchRawTf(sym, interval);
          const cleanTail = sanitizeSaudiCoarseCandles(rawCoarse.candles);
          const seamKey = resampled[1].time;
          const earlier = [];
          for (let i = 0; i < cleanTail.length; i += 1) {
            const b = cleanTail[i];
            const bKey = getSaudiBucketKey(b.time, interval);
            if (!(bKey < seamKey)) continue;
            if (earlier.length && earlier[earlier.length - 1].time === bKey) {
              const prev = earlier[earlier.length - 1];
              if (b.high > prev.high) prev.high = b.high;
              if (b.low < prev.low) prev.low = b.low;
              prev.close = b.close;
              prev.volume += b.volume || 0;
            } else if (!earlier.length || bKey > earlier[earlier.length - 1].time) {
              earlier.push({
                time: bKey,
                open: b.open,
                high: b.high,
                low: b.low,
                close: b.close,
                volume: b.volume || 0,
              });
            }
          }
          if (earlier.length) {
            const lastEarly = earlier[earlier.length - 1];
            const firstNew = resampled[1];
            const seamRatio = lastEarly.close > 0 ? (firstNew.open / lastEarly.close) : 0;
            if (seamRatio > 0.5 && seamRatio < 2.0) {
              resampled = earlier.concat(resampled.slice(1));
            }
          }
        } catch (_) {}
      }

      return Object.assign({}, daily, {
        candles: resampled,
        fullHistory: true,
        isIntraday: false,
        interval: interval,
      });
    }

    subscribe(symbol, tf, callbacks, initialLastBar) {
      this.stop();
      const sym = String(symbol || "").trim();
      if (!SAUDI_SYM_RE.test(sym)) return;

      // Isolated per-subscription bar state (never corrupted by split-pane fetches)
      let lastBar = initialLastBar ? Object.assign({}, initialLastBar) : null;
      const token = this.activeToken;
      const bucketSec = hasOwn.call(US_INTRADAY_SEC, tf) ? US_INTRADAY_SEC[tf] : 0;
      const isIntra = bucketSec > 0;
      const self = this;

      const scheduleNext = function (ms) {
        if (token !== self.activeToken) return;
        self.timer = setTimeout(pollOnce, ms);
      };

      const pollOnce = async function () {
        if (token !== self.activeToken) return;
        if (document.visibilityState === "hidden") {
          scheduleNext(20000);
          return;
        }
        try {
          if (self.abortCtrl) {
            try { self.abortCtrl.abort(); } catch (_) {}
          }
          self.abortCtrl = typeof AbortController === "function" ? new AbortController() : null;

          // Saudi Intraday (1m/5m/15m/1h/4h): poll genuine TradingView bars during active continuous session (10:00-15:05 Riyadh).
          // Zero fabricated clock-time bars, zero misaligned 4h buckets, zero post-close phantom bars.
          if (isIntra) {
            const bUrl = getUsApiBase() + "/api/saudi/bars?symbol=" + encodeURIComponent(sym) + "&tf=" + encodeURIComponent(tf) + "&v=9";
            const bResp = await fetch(bUrl, {
              cache: "no-store",
              signal: self.abortCtrl ? self.abortCtrl.signal : undefined,
            });
            if (token !== self.activeToken) return;
            if (!bResp.ok) {
              if (callbacks && callbacks.onStatus) callbacks.onStatus("offline");
              scheduleNext(30000);
              return;
            }
            const bData = await bResp.json();
            if (token !== self.activeToken) return;
            const liveIntra = Boolean(bData && bData.intradayOpen);
            if (callbacks && callbacks.onStatus) callbacks.onStatus(liveIntra ? "live" : "offline");
            if (bData && bData.ok && Array.isArray(bData.bars) && bData.bars.length) {
              const tailStart = Math.max(0, bData.bars.length - 3);
              for (let i = tailStart; i < bData.bars.length; i += 1) {
                const r = bData.bars[i];
                const nb = {
                  time: r[0],
                  open: Number(r[1]),
                  high: Number(r[2]),
                  low: Number(r[3]),
                  close: Number(r[4]),
                  volume: Number(r[5]) || 0,
                };
                if (!(nb.close > 0) || nb.high < nb.low) continue;
                if (lastBar && typeof lastBar.time === "number" && nb.time < lastBar.time) continue;
                if (lastBar && nb.time === lastBar.time && isIdenticalOhlcv(nb, lastBar)) continue;
                lastBar = nb;
                if (callbacks && callbacks.onBar) callbacks.onBar(nb);
              }
            }
            scheduleNext(liveIntra ? (bucketSec <= 300 ? 18000 : 30000) : 90000);
            return;
          }

          const url = getUsApiBase() + "/api/saudi/quote?symbol=" + encodeURIComponent(sym) + "&v=4";
          const resp = await fetch(url, {
            cache: "no-store",
            signal: self.abortCtrl ? self.abortCtrl.signal : undefined,
          });
          if (token !== self.activeToken) return;
          if (!resp.ok) {
            if (callbacks && callbacks.onStatus) callbacks.onStatus("offline");
            scheduleNext(30000);
            return;
          }
          const q = await resp.json();
          if (token !== self.activeToken) return;
          const price = Number(q && q.price);
          if (!q || !q.ok || !Number.isFinite(price) || price <= 0) {
            if (callbacks && callbacks.onStatus) callbacks.onStatus("offline");
            scheduleNext(30000);
            return;
          }

          if (callbacks && callbacks.onStatus) {
            callbacks.onStatus(q.marketOpen ? "live" : "offline");
          }

          // Never mutate or fabricate daily/weekly/monthly candles when TASI is closed (Fri/Sat/off-hours)
          if (!q.marketOpen) {
            scheduleNext(90000);
            return;
          }

          let nextBar = null;
          if (tf === "1d" && q.dailyBar && q.dailyBar.time) {
            const db = q.dailyBar;
            const dbTime = String(db.time);
            const lastTime = lastBar ? String(lastBar.time) : "";
            if (!lastBar || dbTime === lastTime) {
              const cand = {
                time: dbTime,
                open: Number.isFinite(db.open) && db.open > 0 ? db.open : (lastBar ? lastBar.open : price),
                high: Math.max(lastBar ? lastBar.high : price, Number.isFinite(db.high) ? db.high : price, price),
                low: Math.min(lastBar ? lastBar.low : price, Number.isFinite(db.low) && db.low > 0 ? db.low : price, price),
                close: price,
                volume: Math.max(lastBar ? (lastBar.volume || 0) : 0, Number.isFinite(db.volume) ? db.volume : 0),
              };
              if (!lastBar || !isIdenticalOhlcv(cand, lastBar)) nextBar = cand;
            } else if (dbTime > lastTime) {
              const cand = {
                time: dbTime,
                open: Number.isFinite(db.open) && db.open > 0 ? db.open : price,
                high: Number.isFinite(db.high) && db.high > 0 ? Math.max(db.high, price) : price,
                low: Number.isFinite(db.low) && db.low > 0 ? Math.min(db.low, price) : price,
                close: price,
                volume: Number.isFinite(db.volume) ? db.volume : 0,
              };
              // Holiday guard: never clone yesterday's identical OHLCV or 0-volume candle onto a non-trading day
              if (cand.volume > 0 && !isIdenticalOhlcv(cand, lastBar)) {
                nextBar = cand;
              }
            }
          } else if (lastBar) {
            const db = q.dailyBar;
            const dayH = (db && Number.isFinite(db.high) && db.high > 0) ? db.high : price;
            const dayL = (db && Number.isFinite(db.low) && db.low > 0) ? db.low : price;
            const cand = {
              time: lastBar.time,
              open: lastBar.open,
              high: Math.max(lastBar.high, dayH, price),
              low: Math.min(lastBar.low, dayL, price),
              close: price,
              volume: lastBar.volume || 0,
            };
            if (!isIdenticalOhlcv(cand, lastBar)) nextBar = cand;
          }

          if (nextBar) {
            lastBar = nextBar;
            if (callbacks && callbacks.onBar) callbacks.onBar(nextBar);
          }

          scheduleNext(q.marketOpen ? 15000 : 90000);
        } catch (_) {
          if (token !== self.activeToken) return;
          if (callbacks && callbacks.onStatus) callbacks.onStatus("offline");
          scheduleNext(30000);
        }
      };

      scheduleNext(isIntra ? 15000 : 8000);
    }
  }

  window.LiveCryptoFeed = LiveCryptoFeed;
  window.LiveUsFeed = LiveUsFeed;
  window.LiveSaudiFeed = LiveSaudiFeed;
})();
