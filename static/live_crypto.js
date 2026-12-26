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

  window.LiveCryptoFeed = LiveCryptoFeed;
})();
