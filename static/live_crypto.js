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

  const REST_BASE = "https://data-api.binance.vision/api/v3/klines";
  const WS_BASE = "wss://data-stream.binance.vision/ws/";

  function mapTimeframe(tf) {
    if (tf === "1wk") return "1w";
    if (tf === "1mo" || tf === "1M") return "1M";
    if (VALID_INTERVALS[tf]) return tf;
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
      return Boolean(PAIR_MAP[String(symbol || "").toUpperCase()]);
    }

    isIntraday(tf) {
      const m = mapTimeframe(tf);
      return Boolean(VALID_INTERVALS[m] && VALID_INTERVALS[m].intraday);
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
      const pair = PAIR_MAP[String(symbol || "").toUpperCase()];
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
      const pair = PAIR_MAP[String(symbol || "").toUpperCase()];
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

  class LiveUsFeed {
    constructor() {
      this.timer = null;
      this.abortCtrl = null;
      this.activeToken = 0;
      this.lastBar = null;
    }

    supports(symbol, market) {
      if (market && market !== "us") return false;
      const sym = String(symbol || "").trim().toUpperCase();
      return US_SYM_RE.test(sym) && !PAIR_MAP[sym];
    }

    isIntraday(tf) {
      return Boolean(US_INTRADAY_SEC[tf]);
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
      this.lastBar = null;
    }

    async fetchKlines(symbol, tf) {
      const sym = String(symbol || "").trim().toUpperCase();
      if (!US_SYM_RE.test(sym)) throw new Error("Unsupported US symbol");
      const interval = US_INTRADAY_SEC[tf] || tf === "1d" || tf === "1wk" || tf === "1mo" ? tf : "1d";
      const url = getUsApiBase() + "/api/us/bars?symbol=" + encodeURIComponent(sym) + "&tf=" + encodeURIComponent(interval);
      const resp = await fetch(url, { cache: "no-store" });
      if (!resp.ok) throw new Error("US Live HTTP " + resp.status);
      const data = await resp.json();
      if (!data || !data.ok || !Array.isArray(data.bars) || !data.bars.length) {
        throw new Error("Empty US bars");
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
        if (Math.abs(bar.high - bar.low) <= 1e-6 && !(bar.volume > 0) && !(data.marketOpen && data.intraday && i === data.bars.length - 1)) continue;
        candles.push(bar);
      }
      if (!candles.length) throw new Error("No valid US bars");
      this.lastBar = Object.assign({}, candles[candles.length - 1]);
      return {
        candles: candles,
        isIntraday: Boolean(data.intraday),
        marketOpen: Boolean(data.marketOpen),
        latest: data.latest || null,
        interval: interval,
      };
    }

    subscribe(symbol, tf, callbacks) {
      const prevLast = this.lastBar ? Object.assign({}, this.lastBar) : null;
      this.stop();
      const sym = String(symbol || "").trim().toUpperCase();
      if (!US_SYM_RE.test(sym)) return;
      this.lastBar = prevLast;

      const token = this.activeToken;
      const bucketSec = US_INTRADAY_SEC[tf] || 0;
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
          const url = getUsApiBase() + "/api/us/quote?symbol=" + encodeURIComponent(sym);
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

          let nextBar = null;
          if (isIntra) {
            const rawSec = (q.minuteBar && Number.isFinite(q.minuteBar.time))
              ? q.minuteBar.time
              : Math.floor(Date.parse(q.ts || new Date().toISOString()) / 1000);
            const bucketTime = Math.floor(rawSec / bucketSec) * bucketSec;
            if (self.lastBar && typeof self.lastBar.time === "number" && bucketTime <= self.lastBar.time) {
              nextBar = {
                time: self.lastBar.time,
                open: self.lastBar.open,
                high: Math.max(self.lastBar.high, price),
                low: Math.min(self.lastBar.low, price),
                close: price,
                volume: self.lastBar.volume || (q.minuteBar ? q.minuteBar.volume : 0),
              };
            } else if (bucketTime > 0) {
              const mb = q.minuteBar;
              nextBar = {
                time: bucketTime,
                open: (mb && bucketSec === 60 && Number.isFinite(mb.open)) ? mb.open : price,
                high: (mb && bucketSec === 60 && Number.isFinite(mb.high)) ? Math.max(mb.high, price) : price,
                low: (mb && bucketSec === 60 && Number.isFinite(mb.low)) ? Math.min(mb.low, price) : price,
                close: price,
                volume: (mb && Number.isFinite(mb.volume)) ? mb.volume : 0,
              };
            }
          } else if (tf === "1d" && q.dailyBar && q.dailyBar.time) {
            const db = q.dailyBar;
            if (!self.lastBar || String(db.time) >= String(self.lastBar.time)) {
              nextBar = {
                time: db.time,
                open: Number.isFinite(db.open) ? db.open : price,
                high: Number.isFinite(db.high) ? Math.max(db.high, price) : price,
                low: Number.isFinite(db.low) ? Math.min(db.low, price) : price,
                close: price,
                volume: Number.isFinite(db.volume) ? db.volume : 0,
              };
            }
          } else if (self.lastBar) {
            nextBar = {
              time: self.lastBar.time,
              open: self.lastBar.open,
              high: Math.max(self.lastBar.high, price),
              low: Math.min(self.lastBar.low, price),
              close: price,
              volume: self.lastBar.volume || 0,
            };
          }

          if (nextBar) {
            self.lastBar = nextBar;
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
      this.lastBar = null;
    }

    supports(symbol, market) {
      if (market && market !== "saudi") return false;
      return SAUDI_SYM_RE.test(String(symbol || "").trim());
    }

    isIntraday(tf) {
      return Boolean(US_INTRADAY_SEC[tf]);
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
      this.lastBar = null;
    }

    async fetchKlines(symbol, tf) {
      const sym = String(symbol || "").trim();
      if (!SAUDI_SYM_RE.test(sym)) throw new Error("Unsupported Saudi symbol");
      const interval = (US_INTRADAY_SEC[tf] || tf === "1d" || tf === "1wk" || tf === "1mo" || tf === "3M" || tf === "6M" || tf === "12M") ? tf : "1d";
      const url = getUsApiBase() + "/api/saudi/bars?symbol=" + encodeURIComponent(sym) + "&tf=" + encodeURIComponent(interval) + "&v=8";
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
        if (Math.abs(bar.high - bar.low) <= 1e-6 && !(bar.volume > 0) && !(data.marketOpen && data.intraday && i === data.bars.length - 1)) continue;
        candles.push(bar);
      }
      if (!candles.length) throw new Error("No valid Saudi bars");
      this.lastBar = Object.assign({}, candles[candles.length - 1]);
      return {
        candles: candles,
        source: data.source || "yahoo",
        fullHistory: Boolean(data.fullHistory),
        isIntraday: Boolean(data.intraday),
        marketOpen: Boolean(data.marketOpen),
        preFactor: Number(data.preFactor) || 1,
        latest: data.latest || null,
        interval: interval,
      };
    }

    subscribe(symbol, tf, callbacks) {
      const prevLast = this.lastBar ? Object.assign({}, this.lastBar) : null;
      this.stop();
      const sym = String(symbol || "").trim();
      if (!SAUDI_SYM_RE.test(sym)) return;
      this.lastBar = prevLast;

      const token = this.activeToken;
      const bucketSec = US_INTRADAY_SEC[tf] || 0;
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
          const url = getUsApiBase() + "/api/saudi/quote?symbol=" + encodeURIComponent(sym) + "&v=3";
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

          let nextBar = null;
          if (isIntra) {
            const rawSec = (q.minuteBar && Number.isFinite(q.minuteBar.time))
              ? q.minuteBar.time
              : Math.floor(Date.parse(q.ts || new Date().toISOString()) / 1000);
            const bucketTime = Math.floor(rawSec / bucketSec) * bucketSec;
            if (self.lastBar && typeof self.lastBar.time === "number" && bucketTime <= self.lastBar.time) {
              nextBar = {
                time: self.lastBar.time,
                open: self.lastBar.open,
                high: Math.max(self.lastBar.high, price),
                low: Math.min(self.lastBar.low, price),
                close: price,
                volume: self.lastBar.volume || (q.minuteBar ? q.minuteBar.volume : 0),
              };
            } else if (bucketTime > 0) {
              const mb = q.minuteBar;
              nextBar = {
                time: bucketTime,
                open: (mb && bucketSec === 60 && Number.isFinite(mb.open)) ? mb.open : price,
                high: (mb && bucketSec === 60 && Number.isFinite(mb.high)) ? Math.max(mb.high, price) : price,
                low: (mb && bucketSec === 60 && Number.isFinite(mb.low)) ? Math.min(mb.low, price) : price,
                close: price,
                volume: (mb && Number.isFinite(mb.volume)) ? mb.volume : 0,
              };
            }
          } else if (tf === "1d" && q.dailyBar && q.dailyBar.time) {
            const db = q.dailyBar;
            if (!self.lastBar || String(db.time) >= String(self.lastBar.time)) {
              nextBar = {
                time: db.time,
                open: Number.isFinite(db.open) ? db.open : price,
                high: Number.isFinite(db.high) ? Math.max(db.high, price) : price,
                low: Number.isFinite(db.low) ? Math.min(db.low, price) : price,
                close: price,
                volume: Number.isFinite(db.volume) ? db.volume : 0,
              };
            }
          } else if (self.lastBar) {
            nextBar = {
              time: self.lastBar.time,
              open: self.lastBar.open,
              high: Math.max(self.lastBar.high, price),
              low: Math.min(self.lastBar.low, price),
              close: price,
              volume: self.lastBar.volume || 0,
            };
          }

          if (nextBar) {
            self.lastBar = nextBar;
            if (callbacks && callbacks.onBar) callbacks.onBar(nextBar);
          }

          scheduleNext(q.marketOpen ? 15000 : 90000);
        } catch (_) {
          if (token !== self.activeToken) return;
          if (callbacks && callbacks.onStatus) callbacks.onStatus("offline");
          scheduleNext(30000);
        }
      };

      scheduleNext(6000);
    }
  }

  window.LiveCryptoFeed = LiveCryptoFeed;
  window.LiveUsFeed = LiveUsFeed;
  window.LiveSaudiFeed = LiveSaudiFeed;
})();
