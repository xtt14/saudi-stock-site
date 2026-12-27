/* ZeroGreed Smart Browser Cache — L1 Memory LRU + L2 IndexedDB + Stale-While-Revalidate */
(function () {
  "use strict";

  const DB_NAME = "zerogreed_market_cache_v1";
  const STORE_NAME = "entries";
  const MAX_MEM_ITEMS = 120;
  const MAX_DB_CHARTS = 160;
  const DEFAULT_CHART_TTL_MS = 15 * 60 * 1000; // 15 min SWR revalidation window
  const DEFAULT_META_TTL_MS = 3 * 60 * 1000;   // 3 min SWR window for symbols/patterns

  const mem = new Map();       // key -> { data, ts }
  const inflight = new Map();  // key -> Promise
  let dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      dbPromise = Promise.resolve(null);
      return dbPromise;
    }
    dbPromise = new Promise(function (resolve) {
      try {
        const req = window.indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            const store = db.createObjectStore(STORE_NAME, { keyPath: "k" });
            store.createIndex("ts", "ts", { unique: false });
          }
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
        req.onblocked = function () { resolve(null); };
      } catch (_) {
        resolve(null);
      }
    });
    return dbPromise;
  }

  function memSet(key, entry) {
    if (mem.has(key)) mem.delete(key);
    mem.set(key, entry);
    if (mem.size > MAX_MEM_ITEMS) {
      const oldestKey = mem.keys().next().value;
      if (oldestKey !== undefined) mem.delete(oldestKey);
    }
  }

  function idbGet(key) {
    return openDb().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          const tx = db.transaction(STORE_NAME, "readonly");
          const req = tx.objectStore(STORE_NAME).get(key);
          req.onsuccess = function () { resolve(req.result || null); };
          req.onerror = function () { resolve(null); };
        } catch (_) {
          resolve(null);
        }
      });
    });
  }

  let writeCounter = 0;
  function idbPut(key, data, ts) {
    return openDb().then(function (db) {
      if (!db) return;
      return new Promise(function (resolve) {
        try {
          const tx = db.transaction(STORE_NAME, "readwrite");
          tx.objectStore(STORE_NAME).put({ k: key, d: data, ts: ts });
          tx.oncomplete = function () {
            writeCounter += 1;
            if (writeCounter % 25 === 0) pruneOldCharts(db);
            resolve();
          };
          tx.onerror = function () { resolve(); };
        } catch (_) {
          resolve();
        }
      });
    });
  }

  function pruneOldCharts(db) {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = function () {
        const rows = Array.isArray(req.result) ? req.result : [];
        const charts = rows.filter(function (r) { return r && typeof r.k === "string" && r.k.indexOf("chart:") === 0; });
        if (charts.length <= MAX_DB_CHARTS) return;
        charts.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
        const dropCount = charts.length - MAX_DB_CHARTS;
        for (let i = 0; i < dropCount; i += 1) {
          try { store.delete(charts[i].k); } catch (_) {}
        }
      };
    } catch (_) {}
  }

  function getCached(key) {
    if (mem.has(key)) {
      const hit = mem.get(key);
      memSet(key, hit); // touch LRU
      return Promise.resolve(hit);
    }
    return idbGet(key).then(function (row) {
      if (!row || row.d === undefined) return null;
      const entry = { data: row.d, ts: row.ts || 0 };
      memSet(key, entry);
      return entry;
    });
  }

  function setCached(key, data) {
    const ts = Date.now();
    const entry = { data: data, ts: ts };
    memSet(key, entry);
    idbPut(key, data, ts).catch(function () {});
    return entry;
  }

  function fetchJsonNetwork(url, noCache) {
    return fetch(url, noCache ? { cache: "no-cache" } : undefined).then(function (resp) {
      if (!resp.ok) throw new Error("HTTP " + resp.status);
      return resp.json();
    });
  }

  /**
   * Stale-While-Revalidate JSON loader:
   * - Instant return from L1 Memory or L2 IndexedDB when cached.
   * - Background network refresh when entry is older than ttlMs (or forceRevalidate).
   * - Calls onUpdate(freshData) if background fetch completes with fresh data.
   */
  function fetchJsonSWR(url, key, options) {
    const opts = options || {};
    const ttlMs = typeof opts.ttlMs === "number" ? opts.ttlMs : DEFAULT_CHART_TTL_MS;
    const transform = typeof opts.transform === "function" ? opts.transform : null;
    const onUpdate = typeof opts.onUpdate === "function" ? opts.onUpdate : null;
    const noCache = Boolean(opts.noCache);

    const refreshNetwork = function () {
      if (inflight.has(key)) return inflight.get(key);
      const p = fetchJsonNetwork(url, noCache)
        .then(function (raw) {
          const val = transform ? transform(raw) : raw;
          setCached(key, val);
          inflight.delete(key);
          return val;
        })
        .catch(function (err) {
          inflight.delete(key);
          throw err;
        });
      inflight.set(key, p);
      return p;
    };

    return getCached(key).then(function (hit) {
      if (hit && hit.data !== undefined && hit.data !== null) {
        const age = Date.now() - (hit.ts || 0);
        if (opts.forceRevalidate || age > ttlMs) {
          refreshNetwork()
            .then(function (fresh) {
              if (onUpdate) onUpdate(fresh, hit.data);
            })
            .catch(function () {});
        }
        return hit.data;
      }
      return refreshNetwork();
    });
  }

  function hasMemory(key) {
    return mem.has(key);
  }

  function isInflight(key) {
    return inflight.has(key);
  }

  function scheduleIdle(fn) {
    if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(fn, { timeout: 1800 });
    } else {
      setTimeout(fn, 180);
    }
  }

  function clearAll() {
    mem.clear();
    inflight.clear();
    const tasks = [];
    tasks.push(
      openDb().then(function (db) {
        if (!db) return;
        return new Promise(function (resolve) {
          try {
            const tx = db.transaction(STORE_NAME, "readwrite");
            tx.objectStore(STORE_NAME).clear();
            tx.oncomplete = function () { resolve(); };
            tx.onerror = function () { resolve(); };
          } catch (_) {
            resolve();
          }
        });
      })
    );
    if (typeof window !== "undefined" && "caches" in window) {
      tasks.push(
        window.caches.keys().then(function (names) {
          return Promise.all(
            names
              .filter(function (n) { return n.indexOf("zerogreed-") === 0; })
              .map(function (n) { return window.caches.delete(n); })
          );
        }).catch(function () {})
      );
    }
    return Promise.all(tasks);
  }

  function getStats() {
    return openDb().then(function (db) {
      if (!db) return { memCount: mem.size, dbCount: 0 };
      return new Promise(function (resolve) {
        try {
          const tx = db.transaction(STORE_NAME, "readonly");
          const req = tx.objectStore(STORE_NAME).count();
          req.onsuccess = function () { resolve({ memCount: mem.size, dbCount: Number(req.result) || 0 }); };
          req.onerror = function () { resolve({ memCount: mem.size, dbCount: 0 }); };
        } catch (_) {
          resolve({ memCount: mem.size, dbCount: 0 });
        }
      });
    });
  }

  window.ZGCache = {
    DEFAULT_CHART_TTL_MS: DEFAULT_CHART_TTL_MS,
    DEFAULT_META_TTL_MS: DEFAULT_META_TTL_MS,
    get: getCached,
    set: setCached,
    hasMemory: hasMemory,
    isInflight: isInflight,
    fetchJsonSWR: fetchJsonSWR,
    scheduleIdle: scheduleIdle,
    clearAll: clearAll,
    getStats: getStats,
  };
})();
