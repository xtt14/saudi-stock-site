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

  class LiveSaudiFeed {
    constructor() {
      this.timer = null;
      this.abortCtrl = null;
      this.activeToken = 0;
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

    async fetchKlines(symbol, tf) {
      const sym = String(symbol || "").trim();
      if (!SAUDI_SYM_RE.test(sym)) throw new Error("Unsupported Saudi symbol");
      const interval = (hasOwn.call(US_INTRADAY_SEC, tf) || tf === "1d" || tf === "1wk" || tf === "1mo" || tf === "3M" || tf === "6M" || tf === "12M") ? tf : "1d";
      const url = getUsApiBase() + "/api/saudi/bars?symbol=" + encodeURIComponent(sym) + "&tf=" + encodeURIComponent(interval) + "&v=9";
      const resp = await fetch(url, { cache: "no-store" });
      if (!resp.ok) throw new Error("Saudi Live HTTP " + resp.status);
      const data = await resp.json();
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
        interval: interval,
      };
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
