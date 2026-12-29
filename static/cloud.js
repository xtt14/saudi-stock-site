(function () {
  "use strict";

  const SAFE_SYM = /^[A-Za-z0-9._-]{1,20}$/;
  const SAFE_CHART_KEY = /^[A-Za-z0-9._-]{1,32}$/;
  const SAFE_TG_ID = /^-?[0-9]{5,20}$/;
  const SAFE_LINK_CODE = /^zg_[0-9a-f]{20}$/;
  const VALID_MARKETS = new Set(["all", "saudi", "us", "global", "crypto"]);
  const VALID_TFS = new Set(["all", "1d", "1wk", "1mo"]);
  const VALID_STATUS = new Set(["all", "breakout", "forming"]);
  const MAX_ALERTS = 30;
  const MAX_DRAWING_KEYS = 200;

  function urlBase64ToUint8Array(base64String) {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; i += 1) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  async function hashEndpointId(endpoint) {
    const data = new TextEncoder().encode(String(endpoint || ""));
    if (window.crypto && window.crypto.subtle) {
      const digest = await window.crypto.subtle.digest("SHA-256", data);
      const bytes = new Uint8Array(digest);
      let hex = "";
      for (let i = 0; i < 16; i += 1) {
        hex += bytes[i].toString(16).padStart(2, "0");
      }
      return hex;
    }
    let h = 2166136261;
    for (let i = 0; i < data.length; i += 1) {
      h ^= data[i];
      h = Math.imul(h, 16777619);
    }
    return "sub_" + (h >>> 0).toString(16);
  }

  function detectDeviceLabel() {
    const ua = String(navigator.userAgent || "");
    if (/iPhone|iPad|iPod/i.test(ua)) return "iOS Mobile";
    if (/Android/i.test(ua)) return "Android Mobile";
    if (/Windows/i.test(ua)) return "Windows Desktop";
    if (/Mac/i.test(ua)) return "macOS Desktop";
    return "Web Browser";
  }

  function arrayBufferToBase64Url(buf) {
    if (!buf) return "";
    const bytes = new Uint8Array(buf);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 1) {
      bin += String.fromCharCode(bytes[i]);
    }
    return window.btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  class ZeroGreedCloud {
    constructor() {
      this.sdk = window.ZeroGreedFirebase || null;
      this.cfg = (window.ZEROGREED_CONFIG && window.ZEROGREED_CONFIG.firebase) || null;
      this.webPushPublicKey = (window.ZEROGREED_CONFIG && window.ZEROGREED_CONFIG.webPushPublicKey) || "";
      this.telegramBotUsername = (window.ZEROGREED_CONFIG && window.ZEROGREED_CONFIG.telegramBotUsername) || "";

      this.app = null;
      this.auth = null;
      this.db = null;
      this.user = null;
      this.profile = null;
      this.alerts = [];
      this.alertsLoadedAt = 0;
      this.drawingKeysSet = new Set();
      this.drawingKeysKnown = false;
      this.drawingsCache = new Map();
      this.listeners = {
        auth: [],
        profile: [],
        alerts: [],
      };
      this.drawingSyncTimers = new Map();
      this.pendingDrawingPayloads = new Map();
      this.settingsSyncTimer = null;
      this.pendingSettingsPayload = null;
      this.indicatorsSyncTimer = null;
      this.pendingIndicatorsPayload = null;
      this.watchlistsSyncTimer = null;
      this.pendingWatchlistsPayload = null;
      this.journalSyncTimer = null;
      this.pendingJournalPayload = null;
      this.swRegistration = null;
      this.configured = Boolean(
        this.sdk &&
        this.cfg &&
        typeof this.cfg.apiKey === "string" &&
        this.cfg.apiKey.length > 10 &&
        typeof this.cfg.appId === "string" &&
        this.cfg.appId.length > 10 &&
        typeof this.cfg.projectId === "string" &&
        this.cfg.projectId.length > 3
      );
    }

    isConfigured() {
      return this.configured;
    }

    isSignedIn() {
      return Boolean(this.user && this.user.uid);
    }

    async getIdToken(forceRefresh) {
      if (!this.user || typeof this.user.getIdToken !== "function") return "";
      try {
        return (await this.user.getIdToken(Boolean(forceRefresh))) || "";
      } catch (_) {
        return "";
      }
    }

    on(eventName, cb) {
      if (this.listeners[eventName] && typeof cb === "function") {
        this.listeners[eventName].push(cb);
      }
    }

    _emit(eventName, payload) {
      const list = this.listeners[eventName] || [];
      for (let i = 0; i < list.length; i += 1) {
        try { list[i](payload); } catch (_) {}
      }
    }

    async init() {
      this._registerServiceWorker();
      if (!this.configured) {
        this._emit("auth", null);
        return false;
      }

      try {
        this.app = this.sdk.initializeApp(this.cfg);
        this.auth = this.sdk.getAuth(this.app);
        this.db = this.sdk.getFirestore(this.app);

        this.sdk.onAuthStateChanged(this.auth, async (user) => {
          this.user = user || null;
          this._resetCaches();
          if (user) {
            await this._ensureUserProfile(user);
            await this.refreshAlerts(true);
          } else {
            this.profile = null;
            this.alerts = [];
            this._emit("profile", null);
            this._emit("alerts", []);
          }
          this._emit("auth", this.user);
        });
        return true;
      } catch (_) {
        this.configured = false;
        this._emit("auth", null);
        return false;
      }
    }

    async _registerServiceWorker() {
      if (!("serviceWorker" in navigator)) return null;
      if (window.location.protocol !== "https:" && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
        return null;
      }
      try {
        this.swRegistration = await navigator.serviceWorker.register("sw.js");
        return this.swRegistration;
      } catch (_) {
        return null;
      }
    }

    _resetCaches() {
      this.drawingKeysSet.clear();
      this.drawingKeysKnown = false;
      this.drawingsCache.clear();
      this.alertsLoadedAt = 0;
      this.drawingSyncTimers.forEach((t) => clearTimeout(t));
      this.drawingSyncTimers.clear();
      this.pendingDrawingPayloads.clear();
      if (this.settingsSyncTimer) clearTimeout(this.settingsSyncTimer);
      this.settingsSyncTimer = null;
      this.pendingSettingsPayload = null;
      if (this.indicatorsSyncTimer) clearTimeout(this.indicatorsSyncTimer);
      this.indicatorsSyncTimer = null;
      this.pendingIndicatorsPayload = null;
      if (this.watchlistsSyncTimer) clearTimeout(this.watchlistsSyncTimer);
      this.watchlistsSyncTimer = null;
      this.pendingWatchlistsPayload = null;
      if (this.journalSyncTimer) clearTimeout(this.journalSyncTimer);
      this.journalSyncTimer = null;
      this.pendingJournalPayload = null;
    }

    _requireReady() {
      if (!this.configured || !this.auth || !this.db) {
        const err = new Error("AUTH_NOT_CONFIGURED");
        err.code = "app/not-configured";
        throw err;
      }
    }

    _requireUser() {
      this._requireReady();
      if (!this.user || !this.user.uid) {
        const err = new Error("AUTH_REQUIRED");
        err.code = "app/auth-required";
        throw err;
      }
      return this.user;
    }

    async signUpEmail(email, password, displayName) {
      this._requireReady();
      const cred = await this.sdk.createUserWithEmailAndPassword(this.auth, String(email || "").trim(), String(password || ""));
      const cleanName = String(displayName || "").trim().slice(0, 60);
      if (cleanName && cred.user) {
        try {
          await this.sdk.updateProfile(cred.user, { displayName: cleanName });
        } catch (_) {}
      }
      return cred.user;
    }

    async signInEmail(email, password) {
      this._requireReady();
      const cred = await this.sdk.signInWithEmailAndPassword(this.auth, String(email || "").trim(), String(password || ""));
      return cred.user;
    }

    async signInGoogle() {
      this._requireReady();
      const provider = new this.sdk.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const cred = await this.sdk.signInWithPopup(this.auth, provider);
      return cred.user;
    }

    async sendPasswordReset(email) {
      this._requireReady();
      await this.sdk.sendPasswordResetEmail(this.auth, String(email || "").trim());
    }

    async signOut() {
      await this.flushPendingSaves();
      if (!this.auth) return;
      await this.sdk.signOut(this.auth);
    }

    async _ensureUserProfile(user) {
      const ref = this.sdk.doc(this.db, "users", user.uid);
      try {
        const snap = await this.sdk.getDoc(ref);
        if (snap.exists()) {
          this.profile = snap.data();
          const dKeys = Array.isArray(this.profile && this.profile.drawingKeys) ? this.profile.drawingKeys : [];
          this.drawingKeysSet.clear();
          for (let i = 0; i < dKeys.length; i += 1) {
            if (typeof dKeys[i] === "string" && SAFE_CHART_KEY.test(dKeys[i])) {
              this.drawingKeysSet.add(dKeys[i]);
            }
          }
          // Existing docs created before drawingKeys existed also safely default to known empty until first save.
          this.drawingKeysKnown = true;
        } else {
          const fresh = {
            uid: user.uid,
            displayName: String(user.displayName || "").trim().slice(0, 60),
            favorites: [],
            drawingKeys: [],
            telegramChatId: "",
            telegramLinkCode: "",
            pushEnabled: false,
            chartSettings: "",
            indicators: "",
            watchlists: "",
            journal: "",
            createdAt: this.sdk.serverTimestamp(),
            updatedAt: this.sdk.serverTimestamp(),
          };
          await this.sdk.setDoc(ref, fresh);
          this.profile = Object.assign({}, fresh);
          this.drawingKeysSet.clear();
          this.drawingKeysKnown = true;
        }
        this._emit("profile", this.profile);
      } catch (_) {
        this.profile = null;
        this.drawingKeysKnown = false;
      }
    }

    async saveFavorites(favList) {
      if (!this.isSignedIn() || !this.db) return false;
      const clean = [];
      const seen = new Set();
      for (let i = 0; i < favList.length && clean.length < 200; i += 1) {
        const s = String(favList[i] || "").trim();
        if (SAFE_SYM.test(s) && !seen.has(s)) {
          seen.add(s);
          clean.push(s);
        }
      }
      const ref = this.sdk.doc(this.db, "users", this.user.uid);
      await this.sdk.updateDoc(ref, {
        favorites: clean,
        updatedAt: this.sdk.serverTimestamp(),
      });
      if (this.profile) this.profile.favorites = clean;
      return true;
    }

    async saveTelegramChatId(chatIdRaw) {
      const user = this._requireUser();
      const val = String(chatIdRaw || "").trim();
      if (val && !SAFE_TG_ID.test(val)) {
        const err = new Error("INVALID_TELEGRAM_ID");
        err.code = "app/invalid-telegram-id";
        throw err;
      }
      const ref = this.sdk.doc(this.db, "users", user.uid);
      await this.sdk.updateDoc(ref, {
        telegramChatId: val,
        telegramLinkCode: "",
        updatedAt: this.sdk.serverTimestamp(),
      });
      if (this.profile) {
        this.profile.telegramChatId = val;
        this.profile.telegramLinkCode = "";
      }
      this._emit("profile", this.profile);
      return val;
    }

    async startTelegramAutoLink() {
      const user = this._requireUser();
      const bytes = new Uint8Array(10);
      if (window.crypto && window.crypto.getRandomValues) {
        window.crypto.getRandomValues(bytes);
      } else {
        for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
      }
      let hex = "";
      for (let i = 0; i < bytes.length; i += 1) {
        hex += bytes[i].toString(16).padStart(2, "0");
      }
      const code = "zg_" + hex;
      if (!SAFE_LINK_CODE.test(code)) {
        const err = new Error("INVALID_LINK_CODE");
        err.code = "app/invalid-link-code";
        throw err;
      }

      const ref = this.sdk.doc(this.db, "users", user.uid);
      await this.sdk.updateDoc(ref, {
        telegramLinkCode: code,
        updatedAt: this.sdk.serverTimestamp(),
      });
      if (this.profile) this.profile.telegramLinkCode = code;
      this._emit("profile", this.profile);

      const botUser = String(this.telegramBotUsername || "").replace(/[^A-Za-z0-9_]/g, "");
      return {
        code: code,
        url: botUser ? ("https://t.me/" + botUser + "?start=" + code) : "",
      };
    }

    async unlinkTelegram() {
      return this.saveTelegramChatId("");
    }

    async loadChartDrawings(chartKey) {
      const key = String(chartKey || "");
      if (!this.isSignedIn() || !this.db || !SAFE_CHART_KEY.test(key)) return null;

      // 1. In-memory session cache: 0 Firestore reads on repeat visits.
      if (this.drawingsCache.has(key)) {
        return this.drawingsCache.get(key);
      }

      // 2. Profile drawingKeys index: 0 Firestore reads when user has no cloud drawing on this chart!
      if (this.drawingKeysKnown && !this.drawingKeysSet.has(key)) {
        this.drawingsCache.set(key, null);
        return null;
      }

      try {
        const ref = this.sdk.doc(this.db, "users", this.user.uid, "drawings", key);
        const snap = await this.sdk.getDoc(ref);
        if (!snap.exists()) {
          this.drawingsCache.set(key, null);
          return null;
        }
        const data = snap.data();
        if (!data || typeof data.payload !== "string") {
          this.drawingsCache.set(key, null);
          return null;
        }
        const parsed = JSON.parse(data.payload);
        const result = Array.isArray(parsed) ? parsed : null;
        this.drawingsCache.set(key, result);
        return result;
      } catch (_) {
        return null;
      }
    }

    async _syncDrawingKeysIndex(uid) {
      const list = Array.from(this.drawingKeysSet).slice(0, MAX_DRAWING_KEYS);
      try {
        await this.sdk.updateDoc(this.sdk.doc(this.db, "users", uid), {
          drawingKeys: list,
          updatedAt: this.sdk.serverTimestamp(),
        });
        if (this.profile) this.profile.drawingKeys = list;
      } catch (_) {}
    }

    scheduleSaveDrawings(chartKey, drawings) {
      const key = String(chartKey || "");
      if (!this.isSignedIn() || !this.db || !SAFE_CHART_KEY.test(key)) return;
      const items = Array.isArray(drawings) ? drawings.slice(0, 300) : [];
      this.drawingsCache.set(key, items.length ? items : null);

      const prev = this.drawingSyncTimers.get(key);
      if (prev) clearTimeout(prev);
      const uid = this.user.uid;
      this.pendingDrawingPayloads.set(key, { uid: uid, items: items });
      const timer = setTimeout(() => {
        this._commitDrawingSave(key);
      }, 350);
      this.drawingSyncTimers.set(key, timer);
    }

    async _commitDrawingSave(key) {
      const timer = this.drawingSyncTimers.get(key);
      if (timer) {
        clearTimeout(timer);
        this.drawingSyncTimers.delete(key);
      }
      const pending = this.pendingDrawingPayloads.get(key);
      this.pendingDrawingPayloads.delete(key);
      if (!pending || !this.user || this.user.uid !== pending.uid || !this.db) return;

      const uid = pending.uid;
      const items = pending.items;
      const ref = this.sdk.doc(this.db, "users", uid, "drawings", key);
      try {
        if (!items.length) {
          await this.sdk.deleteDoc(ref);
          if (this.drawingKeysSet.delete(key)) {
            await this._syncDrawingKeysIndex(uid);
          }
          return;
        }
        const payload = JSON.stringify(items);
        if (payload.length > 145000) return;
        await this.sdk.setDoc(ref, {
          uid: uid,
          chartKey: key,
          payload: payload,
          count: items.length,
          updatedAt: this.sdk.serverTimestamp(),
        });
        if (!this.drawingKeysSet.has(key) && this.drawingKeysSet.size < MAX_DRAWING_KEYS) {
          this.drawingKeysSet.add(key);
          await this._syncDrawingKeysIndex(uid);
        }
      } catch (_) {}
    }

    scheduleSaveChartSettings(settingsObj) {
      if (!this.isSignedIn() || !this.db || !settingsObj || typeof settingsObj !== "object") return;
      const payload = JSON.stringify(settingsObj);
      if (payload.length > 3900) return;
      if (this.settingsSyncTimer) clearTimeout(this.settingsSyncTimer);
      this.pendingSettingsPayload = { uid: this.user.uid, payload: payload };
      this.settingsSyncTimer = setTimeout(() => {
        this._commitChartSettingsSave();
      }, 450);
    }

    async _commitChartSettingsSave() {
      if (this.settingsSyncTimer) {
        clearTimeout(this.settingsSyncTimer);
        this.settingsSyncTimer = null;
      }
      const pending = this.pendingSettingsPayload;
      this.pendingSettingsPayload = null;
      if (!pending || !this.user || this.user.uid !== pending.uid || !this.db) return;
      try {
        await this.sdk.updateDoc(this.sdk.doc(this.db, "users", pending.uid), {
          chartSettings: pending.payload,
          updatedAt: this.sdk.serverTimestamp(),
        });
        if (this.profile) this.profile.chartSettings = pending.payload;
      } catch (_) {}
    }

    scheduleSaveIndicators(indObj) {
      if (!this.isSignedIn() || !this.db || !indObj || typeof indObj !== "object") return;
      const payload = JSON.stringify(indObj);
      if (payload.length > 3900) return;
      if (this.indicatorsSyncTimer) clearTimeout(this.indicatorsSyncTimer);
      this.pendingIndicatorsPayload = { uid: this.user.uid, payload: payload };
      this.indicatorsSyncTimer = setTimeout(() => {
        this._commitIndicatorsSave();
      }, 450);
    }

    async _commitIndicatorsSave() {
      if (this.indicatorsSyncTimer) {
        clearTimeout(this.indicatorsSyncTimer);
        this.indicatorsSyncTimer = null;
      }
      const pending = this.pendingIndicatorsPayload;
      this.pendingIndicatorsPayload = null;
      if (!pending || !this.user || this.user.uid !== pending.uid || !this.db) return;
      try {
        await this.sdk.updateDoc(this.sdk.doc(this.db, "users", pending.uid), {
          indicators: pending.payload,
          updatedAt: this.sdk.serverTimestamp(),
        });
        if (this.profile) this.profile.indicators = pending.payload;
      } catch (_) {}
    }

    scheduleSaveWatchlists(wlObj) {
      if (!this.isSignedIn() || !this.db || !wlObj || typeof wlObj !== "object") return;
      const payload = JSON.stringify(wlObj);
      if (payload.length > 11500) return;
      if (this.watchlistsSyncTimer) clearTimeout(this.watchlistsSyncTimer);
      this.pendingWatchlistsPayload = { uid: this.user.uid, payload: payload };
      this.watchlistsSyncTimer = setTimeout(() => {
        this._commitWatchlistsSave();
      }, 450);
    }

    async _commitWatchlistsSave() {
      if (this.watchlistsSyncTimer) {
        clearTimeout(this.watchlistsSyncTimer);
        this.watchlistsSyncTimer = null;
      }
      const pending = this.pendingWatchlistsPayload;
      this.pendingWatchlistsPayload = null;
      if (!pending || !this.user || this.user.uid !== pending.uid || !this.db) return;
      try {
        await this.sdk.updateDoc(this.sdk.doc(this.db, "users", pending.uid), {
          watchlists: pending.payload,
          updatedAt: this.sdk.serverTimestamp(),
        });
        if (this.profile) this.profile.watchlists = pending.payload;
      } catch (_) {}
    }

    scheduleSaveJournal(journalObj) {
      if (!this.isSignedIn() || !this.db || !journalObj || typeof journalObj !== "object") return;
      const payload = JSON.stringify(journalObj);
      if (payload.length > 15500) return;
      if (this.journalSyncTimer) clearTimeout(this.journalSyncTimer);
      this.pendingJournalPayload = { uid: this.user.uid, payload: payload };
      this.journalSyncTimer = setTimeout(() => {
        this._commitJournalSave();
      }, 450);
    }

    async _commitJournalSave() {
      if (this.journalSyncTimer) {
        clearTimeout(this.journalSyncTimer);
        this.journalSyncTimer = null;
      }
      const pending = this.pendingJournalPayload;
      this.pendingJournalPayload = null;
      if (!pending || !this.user || this.user.uid !== pending.uid || !this.db) return;
      try {
        await this.sdk.updateDoc(this.sdk.doc(this.db, "users", pending.uid), {
          journal: pending.payload,
          updatedAt: this.sdk.serverTimestamp(),
        });
        if (this.profile) this.profile.journal = pending.payload;
      } catch (_) {}
    }

    async flushPendingSaves() {
      const jobs = [];
      const keys = Array.from(this.pendingDrawingPayloads.keys());
      for (let i = 0; i < keys.length; i += 1) {
        jobs.push(this._commitDrawingSave(keys[i]));
      }
      if (this.pendingSettingsPayload) jobs.push(this._commitChartSettingsSave());
      if (this.pendingIndicatorsPayload) jobs.push(this._commitIndicatorsSave());
      if (this.pendingWatchlistsPayload) jobs.push(this._commitWatchlistsSave());
      if (this.pendingJournalPayload) jobs.push(this._commitJournalSave());
      if (jobs.length) {
        try { await Promise.all(jobs); } catch (_) {}
      }
    }

    async refreshAlerts(force) {
      if (!this.isSignedIn() || !this.db) return [];
      const now = Date.now();
      // Cache alerts for 3 minutes between modal opens to minimize Firestore reads.
      if (!force && this.alertsLoadedAt && now - this.alertsLoadedAt < 180000) {
        return this.alerts;
      }
      try {
        const col = this.sdk.collection(this.db, "users", this.user.uid, "alerts");
        const q = this.sdk.query(col, this.sdk.orderBy("createdAt", "desc"), this.sdk.limit(MAX_ALERTS));
        const snap = await this.sdk.getDocs(q);
        const list = [];
        snap.forEach((docSnap) => {
          list.push(Object.assign({ id: docSnap.id }, docSnap.data()));
        });
        this.alerts = list;
        this.alertsLoadedAt = now;
        this._emit("alerts", list);
        return list;
      } catch (_) {
        return this.alerts;
      }
    }

    async createAlert(input) {
      const user = this._requireUser();
      if (this.alerts.length >= MAX_ALERTS) {
        const err = new Error("ALERT_LIMIT_REACHED");
        err.code = "app/alert-limit";
        throw err;
      }

      const type = input.type === "pattern" ? "pattern" : "price";
      const market = VALID_MARKETS.has(input.market) ? input.market : "all";
      const note = String(input.note || "").trim().slice(0, 120);

      let docData;
      if (type === "price") {
        const sym = String(input.symbol || "").trim().toUpperCase();
        const price = Number(input.targetPrice);
        const condition = input.condition === "below" ? "below" : "above";
        if (!SAFE_SYM.test(sym) || !Number.isFinite(price) || price <= 0 || price > 100000000) {
          const err = new Error("INVALID_PRICE_ALERT");
          err.code = "app/invalid-alert";
          throw err;
        }
        docData = {
          uid: user.uid,
          type: "price",
          symbol: sym,
          market: market === "all" ? "saudi" : market,
          condition: condition,
          targetPrice: Number(price.toFixed(4)),
          pattern: "",
          timeframe: "all",
          statusFilter: "all",
          note: note,
          active: true,
          triggered: false,
          lastNotifiedKey: "",
          createdAt: this.sdk.serverTimestamp(),
          updatedAt: this.sdk.serverTimestamp(),
        };
      } else {
        const sym = String(input.symbol || "").trim().toUpperCase();
        if (sym && !SAFE_SYM.test(sym)) {
          const err = new Error("INVALID_SYMBOL");
          err.code = "app/invalid-alert";
          throw err;
        }
        const pattern = String(input.pattern || "all").trim().slice(0, 40) || "all";
        const timeframe = VALID_TFS.has(input.timeframe) ? input.timeframe : "all";
        const statusFilter = VALID_STATUS.has(input.statusFilter) ? input.statusFilter : "all";
        docData = {
          uid: user.uid,
          type: "pattern",
          symbol: sym,
          market: market,
          condition: "any",
          targetPrice: 0,
          pattern: pattern,
          timeframe: timeframe,
          statusFilter: statusFilter,
          note: note,
          active: true,
          triggered: false,
          lastNotifiedKey: "",
          createdAt: this.sdk.serverTimestamp(),
          updatedAt: this.sdk.serverTimestamp(),
        };
      }

      const col = this.sdk.collection(this.db, "users", user.uid, "alerts");
      const created = await this.sdk.addDoc(col, docData);
      this.alerts = [Object.assign({ id: created.id }, docData)].concat(this.alerts);
      this.alertsLoadedAt = Date.now();
      this._emit("alerts", this.alerts);
      return created.id;
    }

    async toggleAlert(alertId, nextActive) {
      const user = this._requireUser();
      const id = String(alertId);
      const ref = this.sdk.doc(this.db, "users", user.uid, "alerts", id);
      const active = Boolean(nextActive);
      const triggered = active ? false : true;
      await this.sdk.updateDoc(ref, {
        active: active,
        triggered: triggered,
        updatedAt: this.sdk.serverTimestamp(),
      });
      this.alerts = this.alerts.map((a) => (a.id === id ? Object.assign({}, a, { active: active, triggered: triggered }) : a));
      this._emit("alerts", this.alerts);
    }

    async updateAlertPrice(alertId, nextPrice, nextCondition) {
      const user = this._requireUser();
      const id = String(alertId);
      const price = Number(nextPrice);
      if (!Number.isFinite(price) || price <= 0 || price > 100000000) {
        const err = new Error("INVALID_PRICE_ALERT");
        err.code = "app/invalid-alert";
        throw err;
      }
      const existing = this.alerts.find((a) => a.id === id);
      if (existing && existing.type !== "price") {
        const err = new Error("NOT_PRICE_ALERT");
        err.code = "app/invalid-alert";
        throw err;
      }
      const rounded = Number(price.toFixed(4));
      const cond = nextCondition === "below" || nextCondition === "above"
        ? nextCondition
        : (existing && existing.condition === "below" ? "below" : "above");
      const ref = this.sdk.doc(this.db, "users", user.uid, "alerts", id);
      await this.sdk.updateDoc(ref, {
        targetPrice: rounded,
        condition: cond,
        active: true,
        triggered: false,
        updatedAt: this.sdk.serverTimestamp(),
      });
      this.alerts = this.alerts.map((a) => (
        a.id === id
          ? Object.assign({}, a, { targetPrice: rounded, condition: cond, active: true, triggered: false })
          : a
      ));
      this._emit("alerts", this.alerts);
      return rounded;
    }

    async deleteAlert(alertId) {
      const user = this._requireUser();
      const id = String(alertId);
      const ref = this.sdk.doc(this.db, "users", user.uid, "alerts", id);
      await this.sdk.deleteDoc(ref);
      this.alerts = this.alerts.filter((a) => a.id !== id);
      this._emit("alerts", this.alerts);
    }

    async enableWebPush() {
      const user = this._requireUser();
      if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        const err = new Error("PUSH_UNSUPPORTED");
        err.code = "app/push-unsupported";
        throw err;
      }
      if (!this.webPushPublicKey) {
        const err = new Error("PUSH_NOT_CONFIGURED");
        err.code = "app/push-not-configured";
        throw err;
      }

      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        const err = new Error("PUSH_DENIED");
        err.code = "app/push-denied";
        throw err;
      }

      const reg = this.swRegistration || (await navigator.serviceWorker.ready);
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(this.webPushPublicKey),
        });
      }

      const endpoint = String(sub.endpoint || "");
      const p256dh = arrayBufferToBase64Url(sub.getKey ? sub.getKey("p256dh") : null);
      const auth = arrayBufferToBase64Url(sub.getKey ? sub.getKey("auth") : null);
      if (!endpoint.startsWith("https://") || !p256dh || !auth) {
        const err = new Error("PUSH_INVALID_SUB");
        err.code = "app/push-invalid";
        throw err;
      }

      const subId = await hashEndpointId(endpoint);
      const subRef = this.sdk.doc(this.db, "users", user.uid, "push_subscriptions", subId);
      const existing = await this.sdk.getDoc(subRef);
      if (existing.exists()) {
        await this.sdk.updateDoc(subRef, {
          endpoint: endpoint.slice(0, 1000),
          p256dh: p256dh.slice(0, 200),
          auth: auth.slice(0, 100),
          deviceLabel: detectDeviceLabel(),
          updatedAt: this.sdk.serverTimestamp(),
        });
      } else {
        await this.sdk.setDoc(subRef, {
          uid: user.uid,
          endpoint: endpoint.slice(0, 1000),
          p256dh: p256dh.slice(0, 200),
          auth: auth.slice(0, 100),
          deviceLabel: detectDeviceLabel(),
          createdAt: this.sdk.serverTimestamp(),
          updatedAt: this.sdk.serverTimestamp(),
        });
      }

      await this.sdk.updateDoc(this.sdk.doc(this.db, "users", user.uid), {
        pushEnabled: true,
        updatedAt: this.sdk.serverTimestamp(),
      });
      if (this.profile) this.profile.pushEnabled = true;
      this._emit("profile", this.profile);
      return true;
    }

    async disableWebPush() {
      const user = this._requireUser();
      if ("serviceWorker" in navigator) {
        try {
          const reg = this.swRegistration || (await navigator.serviceWorker.ready);
          const sub = reg && reg.pushManager ? await reg.pushManager.getSubscription() : null;
          if (sub) {
            const subId = await hashEndpointId(sub.endpoint);
            await this.sdk.deleteDoc(this.sdk.doc(this.db, "users", user.uid, "push_subscriptions", subId));
            await sub.unsubscribe();
          }
        } catch (_) {}
      }
      await this.sdk.updateDoc(this.sdk.doc(this.db, "users", user.uid), {
        pushEnabled: false,
        updatedAt: this.sdk.serverTimestamp(),
      });
      if (this.profile) this.profile.pushEnabled = false;
      this._emit("profile", this.profile);
      return true;
    }
  }

  window.ZeroGreedCloud = ZeroGreedCloud;
})();
