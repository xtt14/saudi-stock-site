(function () {
  "use strict";

  const VID_STORAGE_KEY = "zg_vid_v1";
  const SID_STORAGE_KEY = "zg_sid_v1";
  const HEARTBEAT_MS = 35000;
  const OWNER_POLL_OPEN_MS = 15000;
  const OWNER_POLL_BG_MS = 30000;
  const NAV_DEBOUNCE_MS = 700;
  const SVG_NS = "http://www.w3.org/2000/svg";

  const COUNTRY_NAMES_AR = {
    SA: "السعودية",
    AE: "الإمارات",
    KW: "الكويت",
    QA: "قطر",
    BH: "البحرين",
    OM: "عُمان",
    EG: "مصر",
    JO: "الأردن",
    IQ: "العراق",
    YE: "اليمن",
    LB: "لبنان",
    MA: "المغرب",
    DZ: "الجزائر",
    TN: "تونس",
    LY: "ليبيا",
    SD: "السودان",
    PS: "فلسطين",
    SY: "سوريا",
    US: "الولايات المتحدة",
    GB: "بريطانيا",
    DE: "ألمانيا",
    FR: "فرنسا",
    NL: "هولندا",
    CA: "كندا",
    TR: "تركيا",
    IN: "الهند",
    PK: "باكستان",
    MY: "ماليزيا",
    SG: "سنغافورة",
    AU: "أستراليا",
  };

  function countryFlag(code) {
    const cc = String(code || "").trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(cc)) return "🌐";
    try {
      return String.fromCodePoint(127397 + cc.charCodeAt(0), 127397 + cc.charCodeAt(1));
    } catch (_) {
      return "🌐";
    }
  }

  function countryLabel(code, lang) {
    const cc = String(code || "").trim().toUpperCase();
    if (!cc || cc === "??") return lang === "en" ? "Unknown" : "غير محدد";
    if (lang !== "en" && COUNTRY_NAMES_AR[cc]) return COUNTRY_NAMES_AR[cc];
    return cc;
  }

  function randomId(prefix, len) {
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    let out = prefix + "_";
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      const buf = new Uint8Array(len);
      window.crypto.getRandomValues(buf);
      for (let i = 0; i < len; i += 1) out += chars[buf[i] % chars.length];
      return out;
    }
    for (let i = 0; i < len; i += 1) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  function getOrCreateVisitorId() {
    try {
      let vid = localStorage.getItem(VID_STORAGE_KEY) || "";
      if (/^[A-Za-z0-9_-]{8,48}$/.test(vid)) return vid;
      vid = randomId("v", 18);
      localStorage.setItem(VID_STORAGE_KEY, vid);
      return vid;
    } catch (_) {
      return randomId("v", 18);
    }
  }

  function getOrCreateSessionId() {
    try {
      let sid = sessionStorage.getItem(SID_STORAGE_KEY) || "";
      if (/^[A-Za-z0-9_-]{8,48}$/.test(sid)) return sid;
      sid = randomId("s", 16);
      sessionStorage.setItem(SID_STORAGE_KEY, sid);
      return sid;
    } catch (_) {
      return randomId("s", 16);
    }
  }

  function clearNode(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function svgEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      const keys = Object.keys(attrs);
      for (let i = 0; i < keys.length; i += 1) {
        node.setAttribute(keys[i], String(attrs[keys[i]]));
      }
    }
    return node;
  }

  function fmtNum(n) {
    const v = Number(n) || 0;
    return v.toLocaleString("en-US");
  }

  function fmtDuration(sec, isEn) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    if (s < 60) return isEn ? (s + "s") : (s + "ث");
    const m = Math.floor(s / 60);
    const remS = s % 60;
    if (m < 60) {
      return isEn
        ? (m + "m" + (remS > 0 ? (" " + remS + "s") : ""))
        : (m + "د" + (remS > 0 ? (" " + remS + "ث") : ""));
    }
    const h = Math.floor(m / 60);
    const remM = m % 60;
    return isEn ? (h + "h " + remM + "m") : (h + "س " + remM + "د");
  }

  function fmtShortDate(iso, isEn) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
    try {
      return d.toLocaleDateString(isEn ? "en-US" : "ar-SA", {
        timeZone: "Asia/Riyadh",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch (_) {
      return d.toISOString().slice(0, 16).replace("T", " ");
    }
  }

  function fmtClockNow() {
    try {
      return new Date().toLocaleTimeString("en-GB", {
        timeZone: "Asia/Riyadh",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      });
    } catch (_) {
      return new Date().toISOString().slice(11, 19);
    }
  }

  function viewModeLabel(mode, isEn) {
    if (mode === "financials") return isEn ? "Financials" : "التحليل المالي";
    if (mode === "screener") return isEn ? "Screener" : "الماسح";
    if (mode === "landing") return isEn ? "Sign In" : "شاشة الدخول";
    return isEn ? "Chart" : "الشارت";
  }

  function marketLabel(m, isEn) {
    if (m === "saudi") return isEn ? "TASI" : "تاسي";
    if (m === "us") return isEn ? "US" : "أمريكي";
    if (m === "crypto") return isEn ? "Crypto" : "كريبتو";
    if (m === "global") return isEn ? "Global" : "عالمي";
    return "";
  }

  function deviceLabel(d, isEn) {
    if (d === "mobile") return isEn ? "Mobile" : "جوال";
    if (d === "tablet") return isEn ? "Tablet" : "تابلت";
    return isEn ? "Desktop" : "كمبيوتر";
  }

  function referrerLabel(r, isEn) {
    const k = String(r || "direct").toLowerCase();
    if (k === "direct") return isEn ? "Direct" : "دخول مباشر";
    if (k === "x.com") return "X (Twitter)";
    if (k === "telegram") return isEn ? "Telegram" : "تيليجرام";
    if (k === "google") return "Google";
    if (k === "youtube") return "YouTube";
    if (k === "whatsapp") return "WhatsApp";
    return r;
  }

  function createProgressBar(pct, toneClass) {
    const safePct = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
    const track = el("div", "oa-bar-track");
    const svg = svgEl("svg", {
      class: "oa-bar-svg",
      viewBox: "0 0 100 6",
      preserveAspectRatio: "none",
      "aria-hidden": "true",
    });
    svg.appendChild(svgEl("rect", {
      class: "oa-bar-fill" + (toneClass ? (" " + toneClass) : ""),
      x: "0",
      y: "0",
      width: String(safePct),
      height: "6",
      rx: "3",
    }));
    track.appendChild(svg);
    return track;
  }

  function initOwnerAnalytics(opts) {
    const cfg = opts || {};
    const apiBase = String(
      (window.ZEROGREED_CONFIG && window.ZEROGREED_CONFIG.liveUsApiUrl) ||
      "https://zerogreed-alerts.zerogreed.workers.dev"
    ).replace(/\/+$/, "");

    const vid = getOrCreateVisitorId();
    const sid = getOrCreateSessionId();
    const initialReferrer = String(document.referrer || "").slice(0, 200);

    const state = {
      cloud: null,
      user: null,
      isOwner: false,
      ownerCheckSeq: 0,
      modalOpen: false,
      autoRefresh: true,
      range: "7d",
      onlineFilter: "all", // all | members | guests
      topSymScope: "today", // today | range
      loading: false,
      lastError: "",
      lastFetchedAt: "",
      stats: null,
      hbTimer: null,
      navTimer: null,
      ownerPollTimer: null,
      lastPingAt: 0,
      lastNavKey: "",
      sentInit: false,
      leftSent: false,
      currentCtx: {
        viewMode: "chart",
        symbol: "",
        market: "",
        timeframe: "1d",
        tab: "",
      },
    };

    const dom = {
      liveBtn: document.getElementById("owner-live-btn"),
      liveCount: document.getElementById("owner-live-count"),
      accMenuBtn: document.getElementById("acc-owner-stats-btn"),
      backdrop: document.getElementById("owner-stats-modal-backdrop"),
      body: document.getElementById("owner-stats-body"),
      closeBtn: document.getElementById("owner-stats-close-btn"),
      refreshBtn: document.getElementById("owner-stats-refresh-btn"),
      autoBtn: document.getElementById("owner-stats-auto-btn"),
      csvBtn: document.getElementById("owner-stats-csv-btn"),
      range7Btn: document.getElementById("owner-range-7d"),
      range30Btn: document.getElementById("owner-range-30d"),
      updatedLabel: document.getElementById("owner-stats-updated"),
      ownerEmailBadge: document.getElementById("owner-stats-email"),
    };

    function isEn() {
      return typeof cfg.getLang === "function" && cfg.getLang() === "en";
    }

    function readLiveContext() {
      if (typeof cfg.getContext === "function") {
        try {
          const c = cfg.getContext();
          if (c && typeof c === "object") {
            return {
              viewMode: c.viewMode || state.currentCtx.viewMode || "chart",
              symbol: c.symbol || state.currentCtx.symbol || "",
              market: c.market || state.currentCtx.market || "",
              timeframe: c.timeframe || state.currentCtx.timeframe || "1d",
              tab: c.tab || state.currentCtx.tab || "",
            };
          }
        } catch (_) {}
      }
      return state.currentCtx;
    }

    async function getAuthHeader() {
      if (!state.cloud || !state.cloud.isSignedIn()) return {};
      const token = await state.cloud.getIdToken(false);
      return token ? { Authorization: "Bearer " + token } : {};
    }

    async function sendPing(eventType, ctxOverride) {
      if (state.leftSent && eventType !== "init") return;
      const ctx = Object.assign({}, readLiveContext(), ctxOverride || {});
      const payload = {
        sid: sid,
        vid: vid,
        viewMode: ctx.viewMode || "chart",
        symbol: ctx.symbol || "",
        market: ctx.market || "",
        timeframe: ctx.timeframe || "1d",
        tab: ctx.tab || "",
        eventType: eventType || "hb",
        referrer: eventType === "init" ? initialReferrer : "",
        displayName: (state.user && state.user.displayName) ? String(state.user.displayName).slice(0, 50) : "",
      };

      const headers = Object.assign({ "Content-Type": "application/json" }, await getAuthHeader());
      state.lastPingAt = Date.now();
      try {
        await fetch(apiBase + "/api/presence/ping", {
          method: "POST",
          headers: headers,
          body: JSON.stringify(payload),
          keepalive: true,
        });
      } catch (_) {
        // Silent telemetry failure — never disturb the user experience
      }
    }

    function sendLeaveBeacon() {
      if (state.leftSent) return;
      state.leftSent = true;
      const payload = JSON.stringify({ sid: sid, vid: vid, leaving: true });
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon(
            apiBase + "/api/presence/ping",
            new Blob([payload], { type: "text/plain;charset=UTF-8" })
          );
          return;
        }
      } catch (_) {}
      try {
        fetch(apiBase + "/api/presence/ping", {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=UTF-8" },
          body: payload,
          keepalive: true,
        });
      } catch (_) {}
    }

    function scheduleNavigationPing(nextCtx) {
      state.currentCtx = Object.assign({}, state.currentCtx, nextCtx || {});
      const navKey = [
        state.currentCtx.viewMode || "chart",
        state.currentCtx.symbol || "",
        state.currentCtx.timeframe || "1d",
        state.currentCtx.tab || "",
      ].join("|");
      if (navKey === state.lastNavKey && state.sentInit) return;
      state.lastNavKey = navKey;

      if (state.navTimer) clearTimeout(state.navTimer);
      state.navTimer = setTimeout(function () {
        state.navTimer = null;
        if (!state.sentInit) {
          state.sentInit = true;
          sendPing("init");
        } else {
          sendPing("nav");
        }
      }, state.sentInit ? NAV_DEBOUNCE_MS : 250);
    }

    function startHeartbeatLoop() {
      if (state.hbTimer) clearInterval(state.hbTimer);
      state.hbTimer = setInterval(function () {
        if (document.visibilityState === "visible") {
          sendPing("hb");
        }
      }, HEARTBEAT_MS);

      document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "visible") {
          state.leftSent = false;
          if (Date.now() - state.lastPingAt > 20000) {
            sendPing("hb");
          }
          if (state.isOwner && state.autoRefresh) {
            fetchOwnerStats(false);
          }
        }
      });

      window.addEventListener("pagehide", sendLeaveBeacon);
      window.addEventListener("beforeunload", sendLeaveBeacon);
    }

    function setOwnerVisibility(visible) {
      if (dom.liveBtn) dom.liveBtn.classList.toggle("hidden", !visible);
      if (dom.accMenuBtn) dom.accMenuBtn.classList.toggle("hidden", !visible);
      if (!visible) {
        closeModal();
        state.stats = null;
        if (dom.liveCount) dom.liveCount.textContent = "—";
        stopOwnerPolling();
      }
    }

    function stopOwnerPolling() {
      if (state.ownerPollTimer) {
        clearTimeout(state.ownerPollTimer);
        state.ownerPollTimer = null;
      }
    }

    function scheduleNextOwnerPoll() {
      stopOwnerPolling();
      if (!state.isOwner) return;
      if (state.modalOpen && !state.autoRefresh) return;
      const delay = state.modalOpen ? OWNER_POLL_OPEN_MS : OWNER_POLL_BG_MS;
      state.ownerPollTimer = setTimeout(function () {
        if (!state.isOwner) return;
        if (document.visibilityState === "visible") {
          fetchOwnerStats(false).finally(scheduleNextOwnerPoll);
        } else {
          scheduleNextOwnerPoll();
        }
      }, delay);
    }

    async function verifyOwnerAccess() {
      const seq = ++state.ownerCheckSeq;
      if (!state.cloud || !state.cloud.isSignedIn()) {
        state.isOwner = false;
        setOwnerVisibility(false);
        return;
      }
      try {
        const token = await state.cloud.getIdToken(false);
        if (!token || seq !== state.ownerCheckSeq) return;
        const resp = await fetch(apiBase + "/api/owner/check", {
          method: "GET",
          headers: { Authorization: "Bearer " + token },
          cache: "no-store",
        });
        if (seq !== state.ownerCheckSeq) return;
        const data = resp.ok ? await resp.json() : null;
        const ok = Boolean(data && data.ok && data.isOwner === true);
        state.isOwner = ok;
        setOwnerVisibility(ok);
        if (ok) {
          await fetchOwnerStats(false);
          scheduleNextOwnerPoll();
        }
      } catch (_) {
        if (seq === state.ownerCheckSeq) {
          state.isOwner = false;
          setOwnerVisibility(false);
        }
      }
    }

    async function fetchOwnerStats(forceTokenRefresh) {
      if (!state.isOwner || !state.cloud || !state.cloud.isSignedIn()) return;
      if (state.loading && !forceTokenRefresh) return;
      state.loading = true;
      if (dom.refreshBtn) dom.refreshBtn.classList.add("is-spinning");
      try {
        let token = await state.cloud.getIdToken(Boolean(forceTokenRefresh));
        if (!token) return;
        let resp = await fetch(apiBase + "/api/owner/stats?range=" + encodeURIComponent(state.range), {
          method: "GET",
          headers: { Authorization: "Bearer " + token },
          cache: "no-store",
        });
        if (resp.status === 401 && !forceTokenRefresh) {
          token = await state.cloud.getIdToken(true);
          if (token) {
            resp = await fetch(apiBase + "/api/owner/stats?range=" + encodeURIComponent(state.range), {
              method: "GET",
              headers: { Authorization: "Bearer " + token },
              cache: "no-store",
            });
          }
        }
        if (resp.status === 401 || resp.status === 403) {
          state.isOwner = false;
          setOwnerVisibility(false);
          return;
        }
        if (!resp.ok) {
          throw new Error("HTTP " + resp.status);
        }
        const data = await resp.json();
        if (!data || !data.ok) throw new Error("Invalid analytics response");
        state.stats = data;
        state.lastError = "";
        state.lastFetchedAt = fmtClockNow();
        updateLiveBadge();
        if (state.modalOpen) renderDashboard();
      } catch (err) {
        state.lastError = String((err && err.message) || err || "Error");
        if (state.modalOpen) renderDashboard();
      } finally {
        state.loading = false;
        if (dom.refreshBtn) dom.refreshBtn.classList.remove("is-spinning");
      }
    }

    function updateLiveBadge() {
      if (!dom.liveCount) return;
      const online = state.stats && state.stats.live ? state.stats.live.onlineNow : null;
      dom.liveCount.textContent = online !== null && online !== undefined ? fmtNum(online) : "—";
    }

    function symbolTitle(sym) {
      if (!sym) return "";
      if (typeof cfg.getSymbolName === "function") {
        try {
          const name = cfg.getSymbolName(sym);
          if (name && name !== sym) return name;
        } catch (_) {}
      }
      return "";
    }

    function jumpToSymbol(sym, mkt) {
      if (!sym) return;
      closeModal();
      if (typeof cfg.onOpenSymbol === "function") {
        cfg.onOpenSymbol(sym, mkt || "");
      }
    }

    // -----------------------------------------------------------------------
    // SVG Charts (100% CSP-Safe, zero inline CSS styles)
    // -----------------------------------------------------------------------
    function buildHourlyChartSvg(hourlyArr, en) {
      const data = Array.isArray(hourlyArr) ? hourlyArr : [];
      const W = 520;
      const H = 152;
      const padL = 24;
      const padR = 8;
      const padT = 16;
      const padB = 26;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const maxVal = Math.max(1, ...data.map(function (d) { return Number(d.unique) || 0; }));
      let curHour = -1;
      try {
        curHour = Number(new Intl.DateTimeFormat("en-US", {
          timeZone: "Asia/Riyadh", hour: "2-digit", hour12: false,
        }).format(new Date())) % 24;
      } catch (_) {}

      const svg = svgEl("svg", { class: "oa-chart-svg", viewBox: "0 0 " + W + " " + H, role: "img" });
      for (let g = 0; g <= 2; g += 1) {
        const y = padT + (plotH * g) / 2;
        svg.appendChild(svgEl("line", { class: "oa-grid-line", x1: padL, y1: y, x2: W - padR, y2: y }));
        const tickVal = Math.round(maxVal * (1 - g / 2));
        const txt = svgEl("text", { class: "oa-axis-text", x: padL - 4, y: y + 3, "text-anchor": "end" });
        txt.textContent = String(tickVal);
        svg.appendChild(txt);
      }

      const count = Math.max(24, data.length);
      const step = plotW / count;
      const barW = Math.max(6, step - 4);
      for (let i = 0; i < data.length; i += 1) {
        const item = data[i];
        const val = Number(item.unique) || 0;
        const bh = val > 0 ? Math.max(3, (val / maxVal) * plotH) : 2;
        const x = padL + i * step + (step - barW) / 2;
        const y = padT + plotH - bh;
        const isCurrent = Number(item.hour) === curHour;
        const rect = svgEl("rect", {
          class: "oa-svg-bar" + (isCurrent ? " is-current" : "") + (val === 0 ? " is-zero" : ""),
          x: x.toFixed(1),
          y: y.toFixed(1),
          width: barW.toFixed(1),
          height: bh.toFixed(1),
          rx: "2.5",
        });
        const tip = svgEl("title");
        tip.textContent = (item.hour + ":00 — " + fmtNum(val) + (en ? " unique visitors" : " زائر فريد"));
        rect.appendChild(tip);
        svg.appendChild(rect);

        if (i % 3 === 0 || i === 23) {
          const lx = svgEl("text", {
            class: "oa-axis-text" + (isCurrent ? " is-current-lbl" : ""),
            x: (x + barW / 2).toFixed(1),
            y: H - 8,
            "text-anchor": "middle",
          });
          lx.textContent = item.hour;
          svg.appendChild(lx);
        }
      }
      return svg;
    }

    function buildDailyTrendSvg(dailyArr, en) {
      const data = Array.isArray(dailyArr) ? dailyArr : [];
      const W = 520;
      const H = 152;
      const padL = 26;
      const padR = 8;
      const padT = 16;
      const padB = 26;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const maxVal = Math.max(1, ...data.map(function (d) { return Number(d.unique) || 0; }));

      const svg = svgEl("svg", { class: "oa-chart-svg", viewBox: "0 0 " + W + " " + H, role: "img" });
      for (let g = 0; g <= 2; g += 1) {
        const y = padT + (plotH * g) / 2;
        svg.appendChild(svgEl("line", { class: "oa-grid-line", x1: padL, y1: y, x2: W - padR, y2: y }));
        const tickVal = Math.round(maxVal * (1 - g / 2));
        const txt = svgEl("text", { class: "oa-axis-text", x: padL - 4, y: y + 3, "text-anchor": "end" });
        txt.textContent = String(tickVal);
        svg.appendChild(txt);
      }

      const n = Math.max(1, data.length);
      const step = plotW / n;
      const barW = Math.min(28, Math.max(5, step - (n > 12 ? 3 : 10)));
      const labelStep = n > 14 ? 5 : 1;

      for (let i = 0; i < data.length; i += 1) {
        const d = data[i];
        const uniq = Number(d.unique) || 0;
        const newV = Number(d.newVisitors) || 0;
        const retV = Math.max(0, uniq - newV);
        const totalH = uniq > 0 ? Math.max(3, (uniq / maxVal) * plotH) : 2;
        const retH = uniq > 0 ? (retV / uniq) * totalH : 0;
        const newH = Math.max(0, totalH - retH);
        const x = padL + i * step + (step - barW) / 2;
        const baseY = padT + plotH;

        const grp = svgEl("g");
        const tip = svgEl("title");
        tip.textContent = d.day + "\n" +
          (en ? "Unique: " : "إجمالي الفريدين: ") + fmtNum(uniq) +
          " (" + (en ? "New: " : "جدد: ") + fmtNum(newV) +
          " · " + (en ? "Returning: " : "عائدون: ") + fmtNum(retV) + ")" +
          "\n" + (en ? "Peak Online: " : "ذروة التواجد: ") + fmtNum(d.peakOnline) +
          " · " + (en ? "Views: " : "مشاهدات: ") + fmtNum(d.hits);
        grp.appendChild(tip);

        if (uniq === 0) {
          grp.appendChild(svgEl("rect", {
            class: "oa-svg-bar is-zero",
            x: x.toFixed(1),
            y: (baseY - 2).toFixed(1),
            width: barW.toFixed(1),
            height: "2",
            rx: "1",
          }));
        } else {
          if (newH > 0) {
            grp.appendChild(svgEl("rect", {
              class: "oa-svg-bar is-new",
              x: x.toFixed(1),
              y: (baseY - newH).toFixed(1),
              width: barW.toFixed(1),
              height: newH.toFixed(1),
              rx: retH > 0 ? "0" : "2.5",
            }));
          }
          if (retH > 0) {
            grp.appendChild(svgEl("rect", {
              class: "oa-svg-bar is-ret",
              x: x.toFixed(1),
              y: (baseY - totalH).toFixed(1),
              width: barW.toFixed(1),
              height: retH.toFixed(1),
              rx: "2.5",
            }));
          }
        }
        svg.appendChild(grp);

        if (i % labelStep === 0 || i === data.length - 1) {
          const lx = svgEl("text", {
            class: "oa-axis-text",
            x: (x + barW / 2).toFixed(1),
            y: H - 8,
            "text-anchor": "middle",
          });
          lx.textContent = String(d.day || "").slice(5);
          svg.appendChild(lx);
        }
      }
      return svg;
    }

    function buildBreakdownRows(items, getLabel, getVal, totalOverride, toneClass, onClickItem) {
      const wrap = el("div", "oa-list");
      if (!items || !items.length) {
        wrap.appendChild(el("div", "oa-empty", isEn() ? "No data yet" : "لا توجد بيانات بعد"));
        return wrap;
      }
      const total = totalOverride || items.reduce(function (s, it) { return s + (Number(getVal(it)) || 0); }, 0) || 1;
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        const val = Number(getVal(item)) || 0;
        const pct = Math.round((val / total) * 100);
        const row = el("div", "oa-list-row" + (onClickItem ? " is-clickable" : ""));
        if (onClickItem) {
          row.addEventListener("click", function () { onClickItem(item); });
        }
        const top = el("div", "oa-list-top");
        const left = el("div", "oa-list-label");
        const labelVal = getLabel(item, i);
        if (labelVal instanceof Node) left.appendChild(labelVal);
        else left.textContent = String(labelVal);
        const right = el("div", "oa-list-val", fmtNum(val) + " (" + pct + "%)");
        top.appendChild(left);
        top.appendChild(right);
        row.appendChild(top);
        row.appendChild(createProgressBar(pct, toneClass));
        wrap.appendChild(row);
      }
      return wrap;
    }

    function renderDashboard() {
      if (!dom.body) return;
      clearNode(dom.body);
      const en = isEn();

      if (dom.updatedLabel) {
        dom.updatedLabel.textContent = state.lastFetchedAt
          ? ((en ? "Updated " : "آخر تحديث ") + state.lastFetchedAt + (en ? " (AST)" : " (الرياض)"))
          : "";
      }
      if (dom.range7Btn) dom.range7Btn.classList.toggle("active", state.range === "7d");
      if (dom.range30Btn) dom.range30Btn.classList.toggle("active", state.range === "30d");
      if (dom.autoBtn) {
        dom.autoBtn.classList.toggle("active", state.autoRefresh);
        dom.autoBtn.textContent = state.autoRefresh
          ? (en ? "Auto 15s: ON" : "تحديث تلقائي 15ث")
          : (en ? "Auto: PAUSED" : "التحديث متوقف");
      }

      if (!state.stats) {
        const msg = state.lastError
          ? ((en ? "Failed to load analytics: " : "تعذّر تحميل الإحصائيات: ") + state.lastError)
          : (en ? "Loading live platform analytics…" : "جاري تحميل إحصائيات المنصة المباشرة...");
        dom.body.appendChild(el("div", "oa-loading-state", msg));
        return;
      }

      const st = state.stats;
      const live = st.live || {};
      const today = st.today || {};
      const range = st.range || {};
      const allTime = st.allTime || {};
      const fs = st.firestore || {};

      if (dom.ownerEmailBadge && st.ownerEmail) {
        dom.ownerEmailBadge.textContent = st.ownerEmail;
      }

      if (state.lastError) {
        dom.body.appendChild(el("div", "oa-warn-banner", (en ? "Refresh warning: " : "تنبيه تحديث: ") + state.lastError));
      }

      // 1. Top 6 Executive KPI Cards
      const kpiGrid = el("div", "oa-kpi-grid");
      const kpis = [
        {
          cls: "oa-kpi oa-kpi-live",
          label: en ? "Online Right Now" : "المتواجدون الآن",
          value: fmtNum(live.onlineNow),
          sub: (en
            ? (fmtNum(live.onlineSignedIn) + " members · " + fmtNum(live.onlineGuests) + " guests · " + fmtNum(live.activeTabs) + " tabs")
            : (fmtNum(live.onlineSignedIn) + " عضو · " + fmtNum(live.onlineGuests) + " زائر · " + fmtNum(live.activeTabs) + " نافذة")),
          foot: (en ? "Today's peak: " : "ذروة اليوم: ") + fmtNum(live.peakOnlineToday) +
            (live.peakOnlineHour ? (" (" + live.peakOnlineHour + ")") : ""),
        },
        {
          cls: "oa-kpi",
          label: en ? "Today's Unique Visitors" : "زوار اليوم (فريدون)",
          value: fmtNum(today.unique),
          sub: (en
            ? (fmtNum(today.newVisitors) + " new · " + fmtNum(today.returningVisitors) + " returning")
            : (fmtNum(today.newVisitors) + " جديد · " + fmtNum(today.returningVisitors) + " عائد")),
          foot: (en ? "Avg session: " : "متوسط الجلسة: ") + fmtDuration(today.avgDurationSec, en) +
            " · " + fmtNum(today.hits) + (en ? " views" : " مشاهدة"),
        },
        {
          cls: "oa-kpi",
          label: en ? ("Last " + st.rangeDays + " Days Visitors") : ("زوار آخر " + st.rangeDays + " أيام"),
          value: fmtNum(range.unique),
          sub: (en
            ? (fmtNum(range.sessions) + " sessions · " + fmtNum(range.hits) + " views")
            : (fmtNum(range.sessions) + " جلسة · " + fmtNum(range.hits) + " تصفح")),
          foot: (en ? "Avg session: " : "متوسط الجلسة: ") + fmtDuration(range.avgDurationSec, en) +
            " · " + fmtNum(range.signedIn) + (en ? " members" : " عضو"),
        },
        {
          cls: "oa-kpi",
          label: en ? "All-Time Unique Visitors" : "إجمالي الزوار الفريدين",
          value: fmtNum(allTime.totalUniqueVisitors),
          sub: en ? "Since live analytics launch" : "منذ تفعيل نظام الإحصائيات",
          foot: (en ? "New in period: " : "الزوار الجدد بالفترة: ") + fmtNum(range.newVisitors),
        },
        {
          cls: "oa-kpi",
          label: en ? "Registered Members" : "الأعضاء المسجلون",
          value: fs.available ? fmtNum(fs.totalRegisteredUsers) : "—",
          sub: fs.available
            ? (en
              ? ("Telegram: " + fmtNum(fs.telegramLinkedUsers) + " · Push: " + fmtNum(fs.pushEnabledUsers))
              : ("تيليجرام: " + fmtNum(fs.telegramLinkedUsers) + " · إشعارات: " + fmtNum(fs.pushEnabledUsers)))
            : (en ? "Cloud summary unavailable" : "ملخص السحابة غير متاح"),
          foot: fs.available
            ? ((en ? "With favorites: " : "لديهم مفضلة: ") + fmtNum(fs.usersWithFavorites))
            : "",
        },
        {
          cls: "oa-kpi",
          label: en ? "Active Alerts & Charts" : "التنبيهات والرسومات",
          value: fs.available ? fmtNum(fs.totalActiveAlerts) : "—",
          sub: fs.available
            ? (en
              ? ("Price: " + fmtNum(fs.priceAlerts) + " · Pattern: " + fmtNum(fs.patternAlerts))
              : ("سعر: " + fmtNum(fs.priceAlerts) + " · أنماط: " + fmtNum(fs.patternAlerts)))
            : "",
          foot: fs.available
            ? ((en ? "Saved charts: " : "الرسومات المحفوظة: ") + fmtNum(fs.totalSavedCharts) +
              " (" + fmtNum(fs.usersWithDrawings) + (en ? " users)" : " عضو)"))
            : "",
        },
      ];

      for (let i = 0; i < kpis.length; i += 1) {
        const k = kpis[i];
        const card = el("div", k.cls);
        card.appendChild(el("div", "oa-kpi-label", k.label));
        card.appendChild(el("div", "oa-kpi-val", k.value));
        if (k.sub) card.appendChild(el("div", "oa-kpi-sub", k.sub));
        if (k.foot) card.appendChild(el("div", "oa-kpi-foot", k.foot));
        kpiGrid.appendChild(card);
      }
      dom.body.appendChild(kpiGrid);

      // 2. Live Online Users Hero Table
      const liveCard = el("section", "oa-card oa-card-full");
      const liveHead = el("div", "oa-card-head");
      const liveTitleWrap = el("div", "oa-card-title-wrap");
      liveTitleWrap.appendChild(el("span", "oa-live-dot"));
      liveTitleWrap.appendChild(el("h3", "oa-card-title", (en ? "Currently Online on Platform" : "المتواجدون في المنصة الآن") + " (" + fmtNum(live.onlineNow) + ")"));
      liveHead.appendChild(liveTitleWrap);

      const liveControls = el("div", "oa-pill-group");
      const modePills = el("div", "oa-mode-pills");
      modePills.appendChild(el("span", "oa-chip-soft", (en ? "Chart: " : "الشارت: ") + fmtNum(live.onlineChart)));
      modePills.appendChild(el("span", "oa-chip-soft oa-chip-blue", (en ? "Financials: " : "المالي: ") + fmtNum(live.onlineFinancials)));
      modePills.appendChild(el("span", "oa-chip-soft oa-chip-amber", (en ? "Screener: " : "الماسح: ") + fmtNum(live.onlineScreener)));
      liveControls.appendChild(modePills);

      const filters = [
        { id: "all", label: en ? "All" : "الكل" },
        { id: "members", label: en ? "Members" : "الأعضاء" },
        { id: "guests", label: en ? "Guests" : "الزوار" },
      ];
      for (let i = 0; i < filters.length; i += 1) {
        const f = filters[i];
        const b = el("button", "oa-seg-btn" + (state.onlineFilter === f.id ? " active" : ""), f.label);
        b.type = "button";
        b.addEventListener("click", function () {
          state.onlineFilter = f.id;
          renderDashboard();
        });
        liveControls.appendChild(b);
      }
      liveHead.appendChild(liveControls);
      liveCard.appendChild(liveHead);

      const rawOnline = Array.isArray(live.onlineList) ? live.onlineList : [];
      const filteredOnline = rawOnline.filter(function (row) {
        if (state.onlineFilter === "members") return row.isSignedIn;
        if (state.onlineFilter === "guests") return !row.isSignedIn;
        return true;
      });

      if (!filteredOnline.length) {
        liveCard.appendChild(el("div", "oa-empty", en ? "No active sessions matching this filter right now." : "لا يوجد متواجدون حالياً ضمن هذا الفلتر."));
      } else {
        const tblWrap = el("div", "oa-table-wrap");
        const tbl = el("table", "oa-table");
        const thead = document.createElement("thead");
        const htr = document.createElement("tr");
        const cols = en
          ? ["Visitor", "Viewing Now", "Section", "Location", "Device", "Source", "Activity"]
          : ["المتواجد", "يتصفح السهم", "القسم", "الموقع", "الجهاز", "المصدر", "المدة والنشاط"];
        for (let i = 0; i < cols.length; i += 1) htr.appendChild(el("th", "", cols[i]));
        thead.appendChild(htr);
        tbl.appendChild(thead);

        const tbody = document.createElement("tbody");
        for (let i = 0; i < filteredOnline.length; i += 1) {
          const u = filteredOnline[i];
          const tr = document.createElement("tr");

          // Visitor cell
          const tdUser = el("td", "oa-td-user");
          const uMain = el("div", "oa-user-main");
          uMain.appendChild(el("span", "oa-tag " + (u.isSignedIn ? "oa-tag-member" : "oa-tag-guest"),
            u.isSignedIn ? (en ? "Member" : "عضو") : (en ? "Guest" : "زائر")));
          const displayLabel = u.isSignedIn
            ? (u.name || u.email || ("#" + u.vidShort))
            : ((en ? "Visitor #" : "زائر #") + u.vidShort);
          uMain.appendChild(el("span", "oa-user-name", displayLabel));
          tdUser.appendChild(uMain);
          if (u.isSignedIn && u.email && u.email !== displayLabel) {
            const em = el("div", "oa-user-sub", u.email);
            em.setAttribute("dir", "ltr");
            tdUser.appendChild(em);
          }
          tr.appendChild(tdUser);

          // Symbol cell (clickable!)
          const tdSym = el("td");
          if (u.symbol) {
            const btn = el("button", "oa-sym-btn");
            btn.type = "button";
            btn.appendChild(el("strong", "", u.symbol));
            const sName = symbolTitle(u.symbol);
            if (sName) btn.appendChild(el("span", "oa-sym-name", sName));
            const meta = [marketLabel(u.market, en), u.timeframe].filter(Boolean).join(" · ");
            if (meta) btn.appendChild(el("span", "oa-sym-tf", meta));
            btn.addEventListener("click", function () { jumpToSymbol(u.symbol, u.market); });
            tdSym.appendChild(btn);
          } else {
            tdSym.appendChild(el("span", "oa-muted", "—"));
          }
          tr.appendChild(tdSym);

          // Workspace section cell
          const tdMode = el("td");
          const safeMode = (u.viewMode === "financials" || u.viewMode === "screener" || u.viewMode === "landing") ? u.viewMode : "chart";
          tdMode.appendChild(el("span", "oa-mode-badge oa-mode-" + safeMode, viewModeLabel(safeMode, en)));
          tr.appendChild(tdMode);

          // Location cell
          const tdLoc = el("td");
          const locStr = countryFlag(u.country) + " " + countryLabel(u.country, en) + (u.city ? (" — " + u.city) : "");
          tdLoc.textContent = locStr;
          tr.appendChild(tdLoc);

          // Device cell
          const tdDev = el("td");
          tdDev.textContent = deviceLabel(u.device, en) + (u.os ? (" · " + u.os) : "") + (u.browser ? (" / " + u.browser) : "");
          tr.appendChild(tdDev);

          // Source cell
          const tdRef = el("td", "", referrerLabel(u.referrer, en));
          tr.appendChild(tdRef);

          // Activity cell
          const tdAct = el("td", "oa-td-act");
          const idleTxt = u.idleSec <= 25
            ? (en ? "Active now" : "نشط الآن")
            : ((en ? "" : "قبل ") + fmtDuration(u.idleSec, en) + (en ? " ago" : ""));
          tdAct.appendChild(el("div", "oa-act-main", fmtDuration(u.durationSec, en) + " · " + fmtNum(u.pageHits) + (en ? " clicks" : " تنقل")));
          tdAct.appendChild(el("div", "oa-act-sub" + (u.idleSec <= 25 ? " is-live" : ""), idleTxt));
          tr.appendChild(tdAct);

          tbody.appendChild(tr);
        }
        tbl.appendChild(tbody);
        tblWrap.appendChild(tbl);
        liveCard.appendChild(tblWrap);
      }
      dom.body.appendChild(liveCard);

      // 3. Two Charts Row: Hourly Activity Today + Daily Growth Trend
      const chartsRow = el("div", "oa-grid-2");

      const hourCard = el("section", "oa-card");
      const hourHead = el("div", "oa-card-head");
      hourHead.appendChild(el("h3", "oa-card-title", en ? "Hourly Visitors Today (Riyadh)" : "توزيع الزوار بالساعة اليوم (توقيت الرياض)"));
      hourHead.appendChild(el("span", "oa-muted", st.todayKey || ""));
      hourCard.appendChild(hourHead);
      hourCard.appendChild(buildHourlyChartSvg(st.hourlyToday, en));
      chartsRow.appendChild(hourCard);

      const trendCard = el("section", "oa-card");
      const trendHead = el("div", "oa-card-head");
      trendHead.appendChild(el("h3", "oa-card-title", en ? ("Daily Visitors (" + st.rangeDays + "D)") : ("نمو الزوار اليومي (آخر " + st.rangeDays + " أيام)")));
      const legend = el("div", "oa-legend");
      const l1 = el("span", "oa-leg-item");
      l1.appendChild(el("span", "oa-leg-swatch is-new"));
      l1.appendChild(document.createTextNode(en ? "New" : "جدد"));
      const l2 = el("span", "oa-leg-item");
      l2.appendChild(el("span", "oa-leg-swatch is-ret"));
      l2.appendChild(document.createTextNode(en ? "Returning" : "عائدون"));
      legend.appendChild(l1);
      legend.appendChild(l2);
      trendHead.appendChild(legend);
      trendCard.appendChild(trendHead);
      trendCard.appendChild(buildDailyTrendSvg(st.dailyTrend, en));
      chartsRow.appendChild(trendCard);

      dom.body.appendChild(chartsRow);

      // 4. Insights Grid: Top Symbols + Workspace Split + Geo + Tech/Referrers
      const insightsGrid = el("div", "oa-grid-3");

      // 4a. Top Symbols
      const symCard = el("section", "oa-card");
      const symHead = el("div", "oa-card-head");
      symHead.appendChild(el("h3", "oa-card-title", en ? "Most Viewed Stocks" : "أكثر الأسهم مشاهدة"));
      const symToggle = el("div", "oa-pill-group");
      const bToday = el("button", "oa-seg-btn" + (state.topSymScope === "today" ? " active" : ""), en ? "Today" : "اليوم");
      bToday.type = "button";
      bToday.addEventListener("click", function () { state.topSymScope = "today"; renderDashboard(); });
      const bRange = el("button", "oa-seg-btn" + (state.topSymScope === "range" ? " active" : ""), st.rangeDays + (en ? "D" : " يوم"));
      bRange.type = "button";
      bRange.addEventListener("click", function () { state.topSymScope = "range"; renderDashboard(); });
      symToggle.appendChild(bToday);
      symToggle.appendChild(bRange);
      symHead.appendChild(symToggle);
      symCard.appendChild(symHead);

      const symList = state.topSymScope === "today" ? (st.topSymbolsToday || []) : (st.topSymbolsRange || []);
      symCard.appendChild(buildBreakdownRows(
        symList.slice(0, 10),
        function (it, idx) {
          const wrap = el("span", "oa-sym-rank-lbl");
          wrap.appendChild(el("span", "oa-rank-num", String(idx + 1)));
          wrap.appendChild(el("strong", "", it.symbol));
          const nm = symbolTitle(it.symbol);
          if (nm) wrap.appendChild(el("span", "oa-muted", nm));
          const mk = marketLabel(it.market, en);
          if (mk) wrap.appendChild(el("span", "oa-mini-mkt", mk));
          return wrap;
        },
        function (it) { return it.views; },
        null,
        "tone-accent",
        function (it) { jumpToSymbol(it.symbol, it.market); }
      ));
      insightsGrid.appendChild(symCard);

      // 4b. Countries & Cities
      const geoCard = el("section", "oa-card");
      const geoHead = el("div", "oa-card-head");
      geoHead.appendChild(el("h3", "oa-card-title", en ? "Countries & Cities" : "الدول والمدن"));
      geoHead.appendChild(el("span", "oa-muted", st.rangeDays + (en ? "D" : " يوم")));
      geoCard.appendChild(geoHead);
      geoCard.appendChild(buildBreakdownRows(
        (st.countries || []).slice(0, 8),
        function (it) { return countryFlag(it.country) + " " + countryLabel(it.country, en); },
        function (it) { return it.count; },
        null,
        "tone-up"
      ));
      if (Array.isArray(st.cities) && st.cities.length) {
        const citiesWrap = el("div", "oa-cities-wrap");
        citiesWrap.appendChild(el("div", "oa-subhead", en ? "Top Cities (7D)" : "أكثر المدن نشاطاً (7 أيام)"));
        const chips = el("div", "oa-city-chips");
        for (let i = 0; i < Math.min(8, st.cities.length); i += 1) {
          const c = st.cities[i];
          chips.appendChild(el("span", "oa-chip-soft", countryFlag(c.country) + " " + c.city + " (" + fmtNum(c.count) + ")"));
        }
        citiesWrap.appendChild(chips);
        geoCard.appendChild(citiesWrap);
      }
      insightsGrid.appendChild(geoCard);

      // 4c. Workspace Usage + Referrers
      const secCard = el("section", "oa-card");
      const secHead = el("div", "oa-card-head");
      secHead.appendChild(el("h3", "oa-card-title", en ? "Sections & Traffic Sources" : "الأقسام ومصادر الزيارات"));
      secCard.appendChild(secHead);
      const secRows = [
        { label: en ? "Technical Chart" : "الشارت الفني", val: Number(range.chartViews) || 0 },
        { label: en ? "Financial Analysis" : "التحليل المالي", val: Number(range.financialsViews) || 0 },
        { label: en ? "Screener" : "الماسح والفرز", val: Number(range.screenerViews) || 0 },
      ];
      secCard.appendChild(buildBreakdownRows(secRows, function (x) { return x.label; }, function (x) { return x.val; }, null, "tone-accent"));

      secCard.appendChild(el("div", "oa-subhead oa-mt", en ? "Traffic Sources (Referrers)" : "مصادر الزيارات"));
      secCard.appendChild(buildBreakdownRows(
        (st.referrers || []).slice(0, 6),
        function (it) { return referrerLabel(it.referrer, en); },
        function (it) { return it.count; },
        null,
        "tone-amber"
      ));
      insightsGrid.appendChild(secCard);

      dom.body.appendChild(insightsGrid);

      // 5. Devices / OS / Browsers + Recent Registered Members
      const bottomGrid = el("div", "oa-grid-2");

      const techCard = el("section", "oa-card");
      techCard.appendChild(el("h3", "oa-card-title oa-mb", en ? "Devices, OS & Browsers" : "الأجهزة والأنظمة والمتصفحات"));
      const techSplit = el("div", "oa-tech-split");

      const dCol = el("div");
      dCol.appendChild(el("div", "oa-subhead", en ? "Devices" : "الأجهزة"));
      dCol.appendChild(buildBreakdownRows(
        st.devices || [],
        function (it) { return deviceLabel(it.device, en); },
        function (it) { return it.count; },
        null,
        "tone-up"
      ));
      techSplit.appendChild(dCol);

      const oCol = el("div");
      oCol.appendChild(el("div", "oa-subhead", en ? "Operating Systems" : "أنظمة التشغيل"));
      oCol.appendChild(buildBreakdownRows(
        (st.os || []).slice(0, 5),
        function (it) { return it.os; },
        function (it) { return it.count; },
        null,
        "tone-accent"
      ));
      techSplit.appendChild(oCol);

      const bCol = el("div");
      bCol.appendChild(el("div", "oa-subhead", en ? "Browsers" : "المتصفحات"));
      bCol.appendChild(buildBreakdownRows(
        (st.browsers || []).slice(0, 5),
        function (it) { return it.browser; },
        function (it) { return it.count; },
        null,
        "tone-amber"
      ));
      techSplit.appendChild(bCol);

      techCard.appendChild(techSplit);
      bottomGrid.appendChild(techCard);

      // Recent Signups from Firestore
      const regCard = el("section", "oa-card");
      const regHead = el("div", "oa-card-head");
      regHead.appendChild(el("h3", "oa-card-title", en ? "Latest Registered Members" : "أحدث الأعضاء المسجلين"));
      if (fs.available) {
        regHead.appendChild(el("span", "oa-muted", fmtNum(fs.totalRegisteredUsers) + (en ? " total" : " عضو")));
      }
      regCard.appendChild(regHead);

      const signups = (fs && Array.isArray(fs.recentSignups)) ? fs.recentSignups : [];
      if (!signups.length) {
        regCard.appendChild(el("div", "oa-empty", en ? "No registered member records available." : "لا توجد بيانات أعضاء متاحة حالياً."));
      } else {
        const tw = el("div", "oa-table-wrap oa-table-compact");
        const t = el("table", "oa-table");
        const th = document.createElement("thead");
        const hr = document.createElement("tr");
        const hCols = en
          ? ["Member", "Joined", "Favs / Charts", "Alerts Channel"]
          : ["العضو", "تاريخ التسجيل", "مفضلة / رسومات", "قنوات التنبيه"];
        for (let i = 0; i < hCols.length; i += 1) hr.appendChild(el("th", "", hCols[i]));
        th.appendChild(hr);
        t.appendChild(th);

        const tb = document.createElement("tbody");
        for (let i = 0; i < signups.length; i += 1) {
          const s = signups[i];
          const tr = document.createElement("tr");
          tr.appendChild(el("td", "oa-user-name", s.name));
          tr.appendChild(el("td", "oa-muted", fmtShortDate(s.createdAt, en)));
          tr.appendChild(el("td", "", fmtNum(s.favoritesCount) + " ★ · " + fmtNum(s.drawingsCount) + " ✎"));
          const tdCh = el("td");
          if (s.hasTelegram) tdCh.appendChild(el("span", "oa-tag oa-tag-member", "Telegram"));
          if (s.hasPush) tdCh.appendChild(el("span", "oa-tag oa-tag-push", "Push"));
          if (!s.hasTelegram && !s.hasPush) tdCh.appendChild(el("span", "oa-muted", "—"));
          tr.appendChild(tdCh);
          tb.appendChild(tr);
        }
        t.appendChild(tb);
        tw.appendChild(t);
        regCard.appendChild(tw);
      }
      bottomGrid.appendChild(regCard);

      dom.body.appendChild(bottomGrid);
    }

    function exportCsvReport() {
      if (!state.stats) return;
      const cell = (window.ZGFormat && window.ZGFormat.csvCell) || function (v, isNum) {
        if (v === null || v === undefined || v === "") return "";
        if (isNum && typeof v === "number" && Number.isFinite(v)) return String(v);
        let s = String(v);
        if (/^[\t\r\n ]*[=+\-@]/.test(s) || /^[\t\r]/.test(s)) s = "'" + s;
        return '"' + s.replace(/"/g, '""') + '"';
      };
      const st = state.stats;
      const lines = [];
      lines.push([cell("ZeroGreed Owner Analytics Report", false), cell(st.generatedAt || "", false)].join(","));
      lines.push([cell("Online Now", false), cell(st.live ? st.live.onlineNow : 0, true), cell("Peak Today", false), cell(st.live ? st.live.peakOnlineToday : 0, true)].join(","));
      lines.push([cell("Unique Today", false), cell(st.today ? st.today.unique : 0, true), cell("All-Time Unique", false), cell(st.allTime ? st.allTime.totalUniqueVisitors : 0, true)].join(","));
      lines.push("");
      lines.push(cell("Daily Trend", false));
      lines.push("Day,Unique Visitors,New,Returning,Signed In,Views,Peak Online,Chart Views,Financials Views,Screener Views");
      const trend = Array.isArray(st.dailyTrend) ? st.dailyTrend : [];
      for (let i = 0; i < trend.length; i += 1) {
        const d = trend[i];
        lines.push([
          cell(d.day, false),
          cell(d.unique, true),
          cell(d.newVisitors, true),
          cell(d.returningVisitors, true),
          cell(d.signedIn, true),
          cell(d.hits, true),
          cell(d.peakOnline, true),
          cell(d.chartViews, true),
          cell(d.financialsViews, true),
          cell(d.screenerViews, true),
        ].join(","));
      }
      lines.push("");
      lines.push(cell("Top Symbols (Range)", false));
      lines.push("Symbol,Market,Views");
      const syms = Array.isArray(st.topSymbolsRange) ? st.topSymbolsRange : [];
      for (let i = 0; i < syms.length; i += 1) {
        lines.push([cell(syms[i].symbol, false), cell(syms[i].market, false), cell(syms[i].views, true)].join(","));
      }
      const csv = "\uFEFF" + lines.join("\r\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const safeDay = String(st.todayKey || "report").replace(/[^A-Za-z0-9_-]/g, "");
      a.download = "zerogreed-analytics-" + safeDay + ".csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }

    function openModal() {
      if (!state.isOwner || !dom.backdrop) return;
      state.modalOpen = true;
      dom.backdrop.classList.remove("hidden");
      renderDashboard();
      fetchOwnerStats(false).finally(scheduleNextOwnerPoll);
    }

    function closeModal() {
      state.modalOpen = false;
      if (dom.backdrop) dom.backdrop.classList.add("hidden");
      if (state.isOwner) scheduleNextOwnerPoll();
    }

    // Bind UI controls
    if (dom.liveBtn) dom.liveBtn.addEventListener("click", openModal);
    if (dom.accMenuBtn) {
      dom.accMenuBtn.addEventListener("click", function () {
        const accMenu = document.getElementById("account-menu");
        if (accMenu) accMenu.classList.add("hidden");
        openModal();
      });
    }
    if (dom.closeBtn) dom.closeBtn.addEventListener("click", closeModal);
    if (dom.backdrop) {
      dom.backdrop.addEventListener("click", function (ev) {
        if (ev.target === dom.backdrop) closeModal();
      });
    }
    if (dom.refreshBtn) {
      dom.refreshBtn.addEventListener("click", function () { fetchOwnerStats(false); });
    }
    if (dom.autoBtn) {
      dom.autoBtn.addEventListener("click", function () {
        state.autoRefresh = !state.autoRefresh;
        renderDashboard();
        scheduleNextOwnerPoll();
      });
    }
    if (dom.csvBtn) dom.csvBtn.addEventListener("click", exportCsvReport);
    if (dom.range7Btn) {
      dom.range7Btn.addEventListener("click", function () {
        if (state.range === "7d") return;
        state.range = "7d";
        renderDashboard();
        fetchOwnerStats(false);
      });
    }
    if (dom.range30Btn) {
      dom.range30Btn.addEventListener("click", function () {
        if (state.range === "30d") return;
        state.range = "30d";
        renderDashboard();
        fetchOwnerStats(false);
      });
    }
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && state.modalOpen) closeModal();
    });

    // Ensure hidden on boot until server cryptographically confirms owner
    setOwnerVisibility(false);
    startHeartbeatLoop();

    // Send initial presence ping shortly after boot even if no stock navigation fires yet
    setTimeout(function () {
      if (!state.sentInit) {
        state.sentInit = true;
        sendPing("init");
      }
    }, 1200);

    return {
      onAuthChanged: function (user, cloud) {
        state.user = user || null;
        state.cloud = cloud || state.cloud;
        verifyOwnerAccess();
        // Refresh presence row immediately with verified Firebase identity (if signed in)
        if (state.sentInit && user) {
          sendPing("hb");
        }
      },
      trackNavigation: function (nextCtx) {
        scheduleNavigationPing(nextCtx);
      },
      onLanguageChanged: function () {
        if (state.modalOpen) renderDashboard();
      },
      open: openModal,
      close: closeModal,
      isOwner: function () { return state.isOwner; },
    };
  }

  window.ZeroGreedOwnerAnalytics = {
    init: initOwnerAnalytics,
  };
})();
