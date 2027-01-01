/* ZeroGreed Charts Service Worker — Smart Edge Cache (SWR) + PWA + Standard Web Push */
"use strict";

const STATIC_CACHE = "zerogreed-static-v8";
const DATA_CACHE = "zerogreed-data-v2";
const MAX_DATA_ENTRIES = 200;

self.addEventListener("install", function () {
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (k) {
            return k.indexOf("zerogreed-") === 0 && k !== STATIC_CACHE && k !== DATA_CACHE;
          })
          .map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

function trimCache(cacheName, maxItems) {
  caches.open(cacheName).then(function (cache) {
    cache.keys().then(function (keys) {
      if (keys.length <= maxItems) return;
      const excess = keys.length - maxItems;
      for (let i = 0; i < excess; i += 1) {
        cache.delete(keys[i]);
      }
    });
  }).catch(function () {});
}

self.addEventListener("fetch", function (event) {
  const req = event.request;
  if (!req || req.method !== "GET") return;

  let url;
  try {
    url = new URL(req.url);
  } catch (_) {
    return;
  }

  // Only intercept same-origin requests; never cache Firebase/Auth/Binance external APIs
  if (url.origin !== self.location.origin) return;

  const path = url.pathname;

  // 1) Versioned Static Bundles, Vendor libs & Icons -> Cache-First (instant load)
  if (path.indexOf("/static/") !== -1) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(function (cache) {
        return cache.match(req).then(function (cached) {
          if (cached) return cached;
          return fetch(req).then(function (netResp) {
            if (netResp && netResp.ok && netResp.type === "basic") {
              cache.put(req, netResp.clone()).catch(function () {});
            }
            return netResp;
          });
        });
      })
    );
    return;
  }

  // 2) Market Data JSON (charts/*.json, symbols.json, patterns.json) -> Stale-While-Revalidate
  if (path.indexOf("/data/") !== -1 && path.endsWith(".json")) {
    event.respondWith(
      caches.open(DATA_CACHE).then(function (cache) {
        return cache.match(req).then(function (cached) {
          const netPromise = fetch(req).then(function (netResp) {
            if (netResp && netResp.ok && netResp.type === "basic") {
              cache.put(req, netResp.clone()).catch(function () {});
              if (path.indexOf("/data/charts/") !== -1) trimCache(DATA_CACHE, MAX_DATA_ENTRIES);
            }
            return netResp;
          }).catch(function () {
            return cached;
          });
          return cached || netPromise;
        });
      })
    );
    return;
  }

  // 3) Navigation HTML -> Network-First with normalized scope cache key (prevents query-string cache bloat)
  if (req.mode === "navigate" || path.endsWith("/") || path.endsWith("/index.html")) {
    const navKey = new Request(self.registration.scope || "./");
    event.respondWith(
      fetch(req).then(function (netResp) {
        if (netResp && netResp.ok && netResp.type === "basic") {
          const copy = netResp.clone();
          caches.open(STATIC_CACHE).then(function (cache) { cache.put(navKey, copy).catch(function () {}); });
        }
        return netResp;
      }).catch(function () {
        return caches.open(STATIC_CACHE).then(function (cache) {
          return cache.match(navKey).then(function (cached) { return cached || caches.match(req); });
        });
      })
    );
  }
});

self.addEventListener("push", function (event) {
  let payload = {
    title: "بلا جشع — تنبيه فني",
    body: "تحقق من الشارت الآن.",
    url: "./",
    tag: "zerogreed-alert",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === "object") {
        if (typeof parsed.title === "string" && parsed.title.trim()) payload.title = parsed.title.slice(0, 120);
        if (typeof parsed.body === "string" && parsed.body.trim()) payload.body = parsed.body.slice(0, 300);
        if (typeof parsed.url === "string" && parsed.url.trim()) payload.url = parsed.url;
        if (typeof parsed.tag === "string" && parsed.tag.trim()) payload.tag = parsed.tag.slice(0, 64);
      }
    } catch (_) {
      try {
        const text = event.data.text();
        if (text) payload.body = String(text).slice(0, 300);
      } catch (_) {}
    }
  }

  // Only allow URLs strictly inside this Service Worker's registration scope (protects shared github.io origin).
  const scopeUrl = self.registration.scope || (self.location.origin + "/");
  let safeUrl = scopeUrl;
  try {
    const resolved = new URL(payload.url, scopeUrl);
    if (resolved.origin === self.location.origin && resolved.href.startsWith(scopeUrl)) {
      safeUrl = resolved.href;
    }
  } catch (_) {}

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "static/icon-192.png",
      badge: "static/icon-192.png",
      tag: payload.tag,
      renotify: true,
      data: { url: safeUrl },
    })
  );
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  const scopeUrl = self.registration.scope || (self.location.origin + "/");
  const rawUrl = (event.notification && event.notification.data && event.notification.data.url) || scopeUrl;
  let targetUrl = scopeUrl;
  try {
    const resolved = new URL(rawUrl, scopeUrl);
    if (resolved.origin === self.location.origin && resolved.href.startsWith(scopeUrl)) {
      targetUrl = resolved.href;
    }
  } catch (_) {}

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (clientList) {
      for (let i = 0; i < clientList.length; i += 1) {
        const client = clientList[i];
        if ("focus" in client && typeof client.url === "string" && client.url.startsWith(scopeUrl)) {
          if ("navigate" in client) {
            return client.navigate(targetUrl).then(function () { return client.focus(); });
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return null;
    })
  );
});
