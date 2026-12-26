/* ZeroGreed Charts Service Worker — PWA + Standard Web Push */
"use strict";

self.addEventListener("install", function () {
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(self.clients.claim());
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

  // Only allow safe relative or same-origin URLs inside notification click data.
  let safeUrl = "./";
  try {
    const resolved = new URL(payload.url, self.location.origin + self.registration.scope.replace(self.location.origin, ""));
    if (resolved.origin === self.location.origin) {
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
  const targetUrl =
    (event.notification && event.notification.data && event.notification.data.url) ||
    self.registration.scope ||
    "./";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (clientList) {
      for (let i = 0; i < clientList.length; i += 1) {
        const client = clientList[i];
        if ("focus" in client && client.url.indexOf(self.location.origin) === 0) {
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
