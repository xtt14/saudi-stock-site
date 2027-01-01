(function () {
  "use strict";

  const GUEST_SESSION_KEY = "zg_entered_guest";
  const PATTERN_KEYS = [
    "falling_wedge",
    "rising_wedge",
    "head_and_shoulders",
    "inverse_head_and_shoulders",
    "double_bottom",
    "double_top",
    "ascending_triangle",
    "descending_triangle",
    "symmetrical_triangle",
    "cup_and_handle",
    "bull_flag",
    "bear_flag",
    "demand_zone",
    "supply_zone",
  ];

  function clearNode(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function initAuthUI(bridge) {
    const cloud = typeof window.ZeroGreedCloud === "function" ? new window.ZeroGreedCloud() : null;
    if (!cloud) return null;

    const uiState = {
      landingMode: "signin",
      modalMode: "signin",
      alertType: "price",
      activeAlertTab: "list",
      deferredInstallPrompt: null,
      afterAuthOpenAlerts: false,
      inLanding: false,
    };

    const el = {
      landingView: document.getElementById("landing-view"),
      appLayout: document.getElementById("app-layout"),
      landingLangToggle: document.getElementById("landing-lang-toggle"),
      landingThemeToggle: document.getElementById("landing-theme-toggle"),
      landingIconSun: document.getElementById("landing-icon-sun"),
      landingIconMoon: document.getElementById("landing-icon-moon"),
      btnGuestContinue: document.getElementById("btn-guest-continue"),
      brandHomeBtn: document.getElementById("brand-home-btn"),

      landingForm: document.getElementById("landing-auth-form"),
      landingNameWrap: document.getElementById("landing-name-wrap"),
      landingName: document.getElementById("landing-auth-name"),
      landingEmail: document.getElementById("landing-auth-email"),
      landingPass: document.getElementById("landing-auth-pass"),
      landingMsg: document.getElementById("landing-auth-msg"),
      landingSubmit: document.getElementById("landing-auth-submit"),
      landingForgot: document.getElementById("landing-forgot-btn"),

      authModalBackdrop: document.getElementById("auth-modal-backdrop"),
      authModalClose: document.getElementById("auth-modal-close"),
      modalForm: document.getElementById("modal-auth-form"),
      modalNameWrap: document.getElementById("modal-name-wrap"),
      modalName: document.getElementById("modal-auth-name"),
      modalEmail: document.getElementById("modal-auth-email"),
      modalPass: document.getElementById("modal-auth-pass"),
      modalMsg: document.getElementById("modal-auth-msg"),
      modalSubmit: document.getElementById("modal-auth-submit"),
      modalForgot: document.getElementById("modal-forgot-btn"),

      accountBtn: document.getElementById("account-btn"),
      accountBtnLabel: document.getElementById("account-btn-label"),
      accountMenu: document.getElementById("account-menu"),
      accUserName: document.getElementById("acc-user-name"),
      accUserEmail: document.getElementById("acc-user-email"),
      accAlertsBtn: document.getElementById("acc-alerts-btn"),
      accInstallBtn: document.getElementById("acc-install-btn"),
      accHomeBtn: document.getElementById("acc-home-btn"),
      accSignoutBtn: document.getElementById("acc-signout-btn"),

      alertsOpenBtn: document.getElementById("alerts-open-btn"),
      alertsBadge: document.getElementById("alerts-badge"),
      dtAlertBtn: document.getElementById("dt-alert-btn"),
      alertsBackdrop: document.getElementById("alerts-modal-backdrop"),
      alertsClose: document.getElementById("alerts-modal-close"),
      alertsGuestGate: document.getElementById("alerts-guest-gate"),
      alertsGuestSignin: document.getElementById("alerts-guest-signin"),
      alertsSignedWrap: document.getElementById("alerts-signed-wrap"),
      alertsPanelList: document.getElementById("alerts-panel-list"),
      alertsPanelNew: document.getElementById("alerts-panel-new"),
      alertsPanelDelivery: document.getElementById("alerts-panel-delivery"),
      alertsList: document.getElementById("alerts-list"),

      alertCreateForm: document.getElementById("alert-create-form"),
      afSymbol: document.getElementById("af-symbol"),
      afMarket: document.getElementById("af-market"),
      afPriceFields: document.getElementById("af-price-fields"),
      afPatternFields: document.getElementById("af-pattern-fields"),
      afCondition: document.getElementById("af-condition"),
      afTarget: document.getElementById("af-target"),
      afPattern: document.getElementById("af-pattern"),
      afTf: document.getElementById("af-tf"),
      afStatus: document.getElementById("af-status"),
      afNote: document.getElementById("af-note"),
      afMsg: document.getElementById("af-msg"),

      deliveryTgInput: document.getElementById("delivery-tg-input"),
      deliveryTgBadge: document.getElementById("delivery-tg-badge"),
      deliveryTgDesc: document.getElementById("delivery-tg-desc"),
      deliveryTgAutoLink: document.getElementById("delivery-tg-autolink"),
      deliveryTgDeepLink: document.getElementById("delivery-tg-deeplink"),
      deliveryTgUnlink: document.getElementById("delivery-tg-unlink"),
      deliveryTgSave: document.getElementById("delivery-tg-save"),
      deliveryTgMsg: document.getElementById("delivery-tg-msg"),
      deliveryPushBadge: document.getElementById("delivery-push-badge"),
      deliveryPushEnable: document.getElementById("delivery-push-enable"),
      deliveryPushDisable: document.getElementById("delivery-push-disable"),
      deliveryPushMsg: document.getElementById("delivery-push-msg"),
    };

    function tr() {
      const lang = bridge.getLang();
      const dict = window.APP_I18N || {};
      return dict[lang] || dict.ar || {};
    }

    function showMsg(node, text, kind) {
      if (!node) return;
      if (!text) {
        node.textContent = "";
        node.className = "form-msg hidden";
        return;
      }
      node.textContent = text;
      node.className = "form-msg " + (kind === "ok" ? "msg-ok" : kind === "error" ? "msg-error" : "");
    }

    function mapAuthError(err) {
      const t = tr();
      const code = String((err && err.code) || "");
      if (code === "app/not-configured") return t.authPendingConfig;
      if (code === "auth/weak-password") return t.authErrWeakPass;
      if (code === "auth/email-already-in-use") return t.authErrEmailInUse;
      if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found" || code === "auth/invalid-email") {
        return t.authErrBadCreds;
      }
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return t.authErrPopupClosed;
      if (code === "auth/unauthorized-domain") return t.authErrDomain;
      return t.authErrGeneric;
    }

    function enterWorkspace() {
      uiState.inLanding = false;
      el.landingView.classList.add("hidden");
      el.appLayout.classList.remove("hidden");
      window.requestAnimationFrame(function () {
        bridge.onWorkspaceVisible();
      });
    }

    let previewRequested = false;
    async function showPreview() {
      const card = document.getElementById("guest-preview");
      if (!card || previewRequested) return;
      previewRequested = true;
      try {
        const base = window.ZEROGREED_CONFIG.liveUsApiUrl;
        const response = await fetch(base + "/api/saudi/bars?symbol=1120&tf=1d");
        if (!response.ok) return;
        const bars = (await response.json()).bars.slice(-30);
        if (bars.length !== 30 || !bars.every(b => b.slice(1,5).every(Number.isFinite))) return;
        const high = Math.max(...bars.map(b => b[2]));
        const low = Math.min(...bars.map(b => b[3]));
        const y = n => 82 - (n-low) * 76 / (high-low || 1);
        const chart = document.getElementById("preview-bars");
        bars.forEach((b, i) => {
          const x = 6 + i * 338 / 29;
          const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
          path.setAttribute("d", "M" + x + " " + y(b[2]) + "V" + y(b[3]) +
            " M" + (x-3) + " " + Math.min(y(b[1]), y(b[4])) + "h6v" +
            Math.max(1, Math.abs(y(b[4]) - y(b[1]))) + "h-6Z");
          path.style.fill = path.style.stroke = b[4] >= b[1] ? "var(--up)" : "var(--down)";
          chart.appendChild(path);
        });
        document.getElementById("preview-day").textContent = bars[29][0];
        document.getElementById("preview-quote").textContent = bars[29][4].toFixed(2);
        card.classList.remove("hidden");
      } catch (_) { previewRequested = false; }
    }

    function showLanding() {
      showPreview();
      uiState.inLanding = true;
      el.accountMenu.classList.add("hidden");
      el.landingView.classList.remove("hidden");
      el.appLayout.classList.add("hidden");
    }

    function shouldStartOnLanding() {
      const params = new URLSearchParams(window.location.search);
      if (params.get("s")) return false;
      try {
        if (window.sessionStorage.getItem(GUEST_SESSION_KEY) === "1") return false;
      } catch (_) {}
      return !cloud.isSignedIn();
    }

    function syncThemeAndLangIcons() {
      const t = tr();
      const dark = bridge.getTheme() === "dark";
      if (el.landingLangToggle) el.landingLangToggle.textContent = t.langBtn || "EN";
      if (el.landingIconSun) el.landingIconSun.classList.toggle("hidden", !dark);
      if (el.landingIconMoon) el.landingIconMoon.classList.toggle("hidden", dark);
      if (el.brandHomeBtn) el.brandHomeBtn.title = t.homeTooltip || "";
      if (el.dtAlertBtn) el.dtAlertBtn.title = t.addAlertForSym || "";
      if (el.landingName) el.landingName.placeholder = t.authNamePlaceholder || "";
      if (el.modalName) el.modalName.placeholder = t.authNamePlaceholder || "";
      if (el.landingPass) el.landingPass.placeholder = t.authPassPlaceholder || "";
      if (el.modalPass) el.modalPass.placeholder = t.authPassPlaceholder || "";
      if (el.afNote) el.afNote.placeholder = t.alertNotePlaceholder || "";
      if (el.deliveryTgInput) el.deliveryTgInput.placeholder = t.tgPlaceholder || "";
      syncAuthScopeUI("landing");
      syncAuthScopeUI("modal");
      populatePatternSelect();
      syncAlertTypeUI();
      renderAccountState();
      renderAlertsList();
      renderDeliveryState();
    }

    function syncAuthScopeUI(scope) {
      const t = tr();
      const isLanding = scope === "landing";
      const mode = isLanding ? uiState.landingMode : uiState.modalMode;
      const isSignup = mode === "signup";
      const nameWrap = isLanding ? el.landingNameWrap : el.modalNameWrap;
      const submitBtn = isLanding ? el.landingSubmit : el.modalSubmit;
      const forgotBtn = isLanding ? el.landingForgot : el.modalForgot;
      const passInput = isLanding ? el.landingPass : el.modalPass;

      const tabs = document.querySelectorAll('button[data-auth-scope="' + scope + '"]');
      for (let i = 0; i < tabs.length; i += 1) {
        tabs[i].classList.toggle("active", tabs[i].dataset.authMode === mode);
      }
      if (nameWrap) nameWrap.classList.toggle("hidden", !isSignup);
      if (submitBtn) submitBtn.textContent = isSignup ? t.authSubmitSignup : t.authSubmitSignin;
      if (forgotBtn) forgotBtn.classList.toggle("hidden", isSignup);
      if (passInput) passInput.autocomplete = isSignup ? "new-password" : "current-password";
    }

    function openAuthModal(defaultMode) {
      uiState.modalMode = defaultMode === "signup" ? "signup" : "signin";
      showMsg(el.modalMsg, "", "");
      syncAuthScopeUI("modal");
      el.authModalBackdrop.classList.remove("hidden");
      if (el.modalEmail) el.modalEmail.focus();
    }

    function closeAuthModal() {
      el.authModalBackdrop.classList.add("hidden");
      uiState.afterAuthOpenAlerts = false;
    }

    function populatePatternSelect() {
      if (!el.afPattern) return;
      const t = tr();
      const prev = el.afPattern.value || "all";
      clearNode(el.afPattern);
      const optAll = document.createElement("option");
      optAll.value = "all";
      optAll.textContent = t.allPatterns || "All";
      el.afPattern.appendChild(optAll);

      for (let i = 0; i < PATTERN_KEYS.length; i += 1) {
        const k = PATTERN_KEYS[i];
        const opt = document.createElement("option");
        opt.value = k;
        opt.textContent = (t.patterns && t.patterns[k]) || k;
        el.afPattern.appendChild(opt);
      }
      el.afPattern.value = prev;
    }

    function syncAlertTypeUI() {
      const t = tr();
      const isPrice = uiState.alertType === "price";
      const btns = document.querySelectorAll("button[data-alert-type]");
      for (let i = 0; i < btns.length; i += 1) {
        btns[i].classList.toggle("active", btns[i].dataset.alertType === uiState.alertType);
      }
      el.afPriceFields.classList.toggle("hidden", !isPrice);
      el.afPatternFields.classList.toggle("hidden", isPrice);
      el.afSymbol.placeholder = isPrice ? t.alertSymPlaceholder : t.alertSymOptPlaceholder;
    }

    function setAlertTab(tab) {
      uiState.activeAlertTab = tab;
      const tabs = document.querySelectorAll("button[data-alert-tab]");
      for (let i = 0; i < tabs.length; i += 1) {
        tabs[i].classList.toggle("active", tabs[i].dataset.alertTab === tab);
      }
      el.alertsPanelList.classList.toggle("hidden", tab !== "list");
      el.alertsPanelNew.classList.toggle("hidden", tab !== "new");
      el.alertsPanelDelivery.classList.toggle("hidden", tab !== "delivery");
    }

    function openAlertsModal(prefillItem, prefillPrice) {
      el.accountMenu.classList.add("hidden");
      showMsg(el.afMsg, "", "");
      showMsg(el.deliveryTgMsg, "", "");
      showMsg(el.deliveryPushMsg, "", "");

      const signed = cloud.isSignedIn();
      el.alertsGuestGate.classList.toggle("hidden", signed);
      el.alertsSignedWrap.classList.toggle("hidden", !signed);

      if (signed) {
        if (prefillItem && prefillItem.s) {
          uiState.alertType = "price";
          syncAlertTypeUI();
          el.afSymbol.value = prefillItem.s;
          el.afMarket.value = prefillItem.m || "saudi";
          const targetVal = typeof prefillPrice === "number" && Number.isFinite(prefillPrice) && prefillPrice > 0
            ? (Math.abs(prefillPrice) >= 10 ? prefillPrice.toFixed(2) : prefillPrice.toFixed(3))
            : (typeof prefillItem.lp === "number" && Number.isFinite(prefillItem.lp) ? String(prefillItem.lp) : "");
          el.afTarget.value = targetVal;
          if (typeof prefillPrice === "number" && typeof prefillItem.lp === "number" && Number.isFinite(prefillItem.lp)) {
            el.afCondition.value = prefillPrice >= prefillItem.lp ? "above" : "below";
          }
          setAlertTab("new");
        } else {
          setAlertTab("list");
        }
        renderAlertsList();
        renderDeliveryState();
        cloud.refreshAlerts(false);
      }
      el.alertsBackdrop.classList.remove("hidden");
    }

    function closeAlertsModal() {
      el.alertsBackdrop.classList.add("hidden");
    }

    function renderAccountState() {
      const t = tr();
      const user = cloud.user;
      if (user) {
        const label = (user.displayName || (user.email ? user.email.split("@")[0] : "") || t.signInBtn).slice(0, 14);
        el.accountBtnLabel.textContent = label;
        el.accountBtn.classList.add("active-soft");
        el.accUserName.textContent = user.displayName || label;
        el.accUserEmail.textContent = user.email || "";
      } else {
        el.accountBtnLabel.textContent = t.signInBtn;
        el.accountBtn.classList.remove("active-soft");
      }
    }

    function renderAlertsList() {
      if (!el.alertsList) return;
      const t = tr();
      const list = cloud.alerts || [];
      const activeCount = list.filter(function (a) { return a.active; }).length;

      el.alertsBadge.textContent = String(activeCount);
      el.alertsBadge.classList.toggle("hidden", !cloud.isSignedIn() || activeCount === 0);

      clearNode(el.alertsList);
      if (!list.length) {
        const empty = document.createElement("p");
        empty.className = "empty-cell";
        empty.textContent = t.alertsEmpty;
        el.alertsList.appendChild(empty);
        return;
      }

      const frag = document.createDocumentFragment();
      for (let i = 0; i < list.length; i += 1) {
        const a = list[i];
        const row = document.createElement("div");
        row.className = "alert-row";

        const main = document.createElement("div");
        main.className = "alert-row-main";

        const title = document.createElement("div");
        title.className = "alert-row-title";
        if (a.type === "price") {
          const op = a.condition === "below" ? "≤" : "≥";
          title.textContent = a.symbol + " " + op + " " + a.targetPrice;
        } else {
          const pName = a.pattern === "all" ? t.allPatterns : ((t.patterns && t.patterns[a.pattern]) || a.pattern);
          const scopeStr = a.symbol ? a.symbol : ((t.markets && t.markets[a.market]) || t.all);
          title.textContent = pName + " · " + scopeStr;
        }
        main.appendChild(title);

        const meta = document.createElement("div");
        meta.className = "alert-row-meta";
        const parts = [];
        if (a.type === "price") {
          parts.push((t.markets && t.markets[a.market]) || a.market);
        } else {
          if (a.timeframe && a.timeframe !== "all") {
            parts.push(a.timeframe === "1mo" ? t.monthly : (a.timeframe === "1wk" ? t.weekly : t.daily));
          }
          if (a.statusFilter && a.statusFilter !== "all") parts.push(a.statusFilter === "breakout" ? t.breakoutShort : t.forming);
        }
        if (a.note) parts.push(a.note);
        meta.textContent = parts.join(" · ");
        main.appendChild(meta);
        row.appendChild(main);

        const actions = document.createElement("div");
        actions.className = "alert-row-actions";

        const tag = document.createElement("span");
        if (a.triggered && !a.active) {
          tag.className = "status-tag status-breakout";
          tag.textContent = t.alertTriggeredTag;
        } else if (a.active) {
          tag.className = "status-tag status-breakout";
          tag.textContent = t.alertActiveTag;
        } else {
          tag.className = "status-tag status-forming";
          tag.textContent = t.alertPausedTag;
        }
        actions.appendChild(tag);

        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = "mini-btn";
        toggleBtn.textContent = a.active ? t.alertPauseBtn : t.alertResumeBtn;
        toggleBtn.addEventListener("click", function () {
          cloud.toggleAlert(a.id, !a.active).catch(function () {});
        });
        actions.appendChild(toggleBtn);

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "mini-btn danger";
        delBtn.textContent = t.deleteBtn;
        delBtn.addEventListener("click", function () {
          cloud.deleteAlert(a.id).catch(function () {});
        });
        actions.appendChild(delBtn);

        row.appendChild(actions);
        frag.appendChild(row);
      }
      el.alertsList.appendChild(frag);
    }

    function renderDeliveryState() {
      const t = tr();
      const prof = cloud.profile;
      const botUser = String(cloud.telegramBotUsername || "").replace(/[^A-Za-z0-9_]/g, "");
      const hasChat = Boolean(prof && typeof prof.telegramChatId === "string" && prof.telegramChatId.trim());
      const hasPending = Boolean(!hasChat && prof && typeof prof.telegramLinkCode === "string" && prof.telegramLinkCode.trim());

      if (el.deliveryTgBadge) {
        if (hasChat) {
          el.deliveryTgBadge.textContent = t.tgStatusLinked;
          el.deliveryTgBadge.className = "status-tag status-breakout";
        } else if (hasPending) {
          el.deliveryTgBadge.textContent = t.tgStatusPending;
          el.deliveryTgBadge.className = "status-tag status-forming";
        } else {
          el.deliveryTgBadge.textContent = t.tgStatusOff;
          el.deliveryTgBadge.className = "status-tag status-forming";
        }
      }
      if (el.deliveryTgDesc) {
        el.deliveryTgDesc.textContent = hasChat ? t.tgLinkedNote : (hasPending ? t.tgPendingNote : t.tgDesc);
      }
      if (el.deliveryTgAutoLink) {
        const baseLbl = hasChat ? t.tgRelinkBtn : t.tgAutoLinkBtn;
        el.deliveryTgAutoLink.textContent = botUser ? (baseLbl + " (@" + botUser + ")") : baseLbl;
      }
      if (el.deliveryTgDeepLink) {
        if (hasPending && botUser) {
          el.deliveryTgDeepLink.href = "https://t.me/" + botUser + "?start=" + encodeURIComponent(prof.telegramLinkCode.trim());
          el.deliveryTgDeepLink.classList.remove("hidden");
        } else {
          el.deliveryTgDeepLink.classList.add("hidden");
        }
      }
      if (el.deliveryTgUnlink) {
        el.deliveryTgUnlink.classList.toggle("hidden", !hasChat);
      }
      if (el.deliveryTgInput && prof && typeof prof.telegramChatId === "string") {
        el.deliveryTgInput.value = prof.telegramChatId;
      }
      const pushOn = Boolean(prof && prof.pushEnabled);
      if (el.deliveryPushBadge) {
        el.deliveryPushBadge.textContent = pushOn ? t.pushStatusOn : t.pushStatusOff;
        el.deliveryPushBadge.className = "status-tag " + (pushOn ? "status-breakout" : "status-forming");
      }
      if (el.deliveryPushEnable) el.deliveryPushEnable.classList.toggle("hidden", pushOn);
      if (el.deliveryPushDisable) el.deliveryPushDisable.classList.toggle("hidden", !pushOn);
    }

    async function handleEmailAuthSubmit(scope, ev) {
      ev.preventDefault();
      const isLanding = scope === "landing";
      const mode = isLanding ? uiState.landingMode : uiState.modalMode;
      const email = (isLanding ? el.landingEmail : el.modalEmail).value.trim();
      const pass = (isLanding ? el.landingPass : el.modalPass).value;
      const name = (isLanding ? el.landingName : el.modalName).value.trim();
      const msgNode = isLanding ? el.landingMsg : el.modalMsg;
      const submitBtn = isLanding ? el.landingSubmit : el.modalSubmit;

      showMsg(msgNode, "", "");
      if (!email || !pass) {
        showMsg(msgNode, tr().authErrBadCreds, "error");
        return;
      }
      submitBtn.disabled = true;
      try {
        if (mode === "signup") {
          await cloud.signUpEmail(email, pass, name);
        } else {
          await cloud.signInEmail(email, pass);
        }
      } catch (err) {
        showMsg(msgNode, mapAuthError(err), "error");
      } finally {
        submitBtn.disabled = false;
      }
    }

    async function handleGoogleAuth(scope) {
      const msgNode = scope === "landing" ? el.landingMsg : el.modalMsg;
      showMsg(msgNode, "", "");
      try {
        await cloud.signInGoogle();
      } catch (err) {
        showMsg(msgNode, mapAuthError(err), "error");
      }
    }

    async function handleForgotPassword(scope) {
      const t = tr();
      const email = (scope === "landing" ? el.landingEmail : el.modalEmail).value.trim();
      const msgNode = scope === "landing" ? el.landingMsg : el.modalMsg;
      if (!email) {
        showMsg(msgNode, t.authNeedEmail, "error");
        return;
      }
      try {
        await cloud.sendPasswordReset(email);
        showMsg(msgNode, t.authResetSent, "ok");
      } catch (err) {
        showMsg(msgNode, mapAuthError(err), "error");
      }
    }

    // Bind Landing & Auth Events
    el.landingLangToggle.addEventListener("click", function () {
      bridge.toggleLang();
    });
    el.landingThemeToggle.addEventListener("click", function () {
      bridge.toggleTheme();
    });

    el.btnGuestContinue.addEventListener("click", function () {
      try { window.sessionStorage.setItem(GUEST_SESSION_KEY, "1"); } catch (_) {}
      enterWorkspace();
    });

    el.brandHomeBtn.addEventListener("click", showLanding);
    el.accHomeBtn.addEventListener("click", showLanding);

    const authTabs = document.querySelectorAll("button[data-auth-mode]");
    for (let i = 0; i < authTabs.length; i += 1) {
      authTabs[i].addEventListener("click", function (ev) {
        const scope = ev.currentTarget.dataset.authScope;
        const mode = ev.currentTarget.dataset.authMode;
        if (scope === "landing") {
          uiState.landingMode = mode;
          showMsg(el.landingMsg, "", "");
        } else {
          uiState.modalMode = mode;
          showMsg(el.modalMsg, "", "");
        }
        syncAuthScopeUI(scope);
      });
    }

    const googleBtns = document.querySelectorAll("button[data-google-auth]");
    for (let i = 0; i < googleBtns.length; i += 1) {
      googleBtns[i].addEventListener("click", function (ev) {
        handleGoogleAuth(ev.currentTarget.dataset.googleAuth);
      });
    }

    el.landingForm.addEventListener("submit", function (ev) { handleEmailAuthSubmit("landing", ev); });
    el.modalForm.addEventListener("submit", function (ev) { handleEmailAuthSubmit("modal", ev); });
    el.landingForgot.addEventListener("click", function () { handleForgotPassword("landing"); });
    el.modalForgot.addEventListener("click", function () { handleForgotPassword("modal"); });

    el.authModalClose.addEventListener("click", closeAuthModal);
    el.authModalBackdrop.addEventListener("click", function (ev) {
      if (ev.target === el.authModalBackdrop) closeAuthModal();
    });

    function syncAccountSheet() {
      try { window.dispatchEvent(new Event("zg:sheet-sync")); } catch (_) {}
    }

    // Account button & popover
    el.accountBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (!cloud.isSignedIn()) {
        openAuthModal("signin");
        return;
      }
      el.accountMenu.classList.toggle("hidden");
      syncAccountSheet();
    });

    document.addEventListener("click", function (ev) {
      if (!el.accountMenu.classList.contains("hidden") && !ev.target.closest("#account-menu") && !ev.target.closest("#account-btn")) {
        el.accountMenu.classList.add("hidden");
        syncAccountSheet();
      }
    });

    el.accAlertsBtn.addEventListener("click", function () { openAlertsModal(null); });
    el.accSignoutBtn.addEventListener("click", async function () {
      el.accountMenu.classList.add("hidden");
      syncAccountSheet();
      try {
        await cloud.signOut();
      } catch (_) {}
      if (typeof bridge.onSignedOut === "function") {
        try { bridge.onSignedOut(); } catch (_) {}
      }
    });

    // PWA Install Prompt
    window.addEventListener("beforeinstallprompt", function (ev) {
      ev.preventDefault();
      uiState.deferredInstallPrompt = ev;
      if (el.accInstallBtn) el.accInstallBtn.classList.remove("hidden");
    });

    el.accInstallBtn.addEventListener("click", async function () {
      el.accountMenu.classList.add("hidden");
      syncAccountSheet();
      const promptEv = uiState.deferredInstallPrompt;
      if (!promptEv) return;
      uiState.deferredInstallPrompt = null;
      el.accInstallBtn.classList.add("hidden");
      try { await promptEv.prompt(); } catch (_) {}
    });

    // Alerts Modal Events
    el.alertsOpenBtn.addEventListener("click", function () { openAlertsModal(null); });
    el.dtAlertBtn.addEventListener("click", function () { openAlertsModal(bridge.getSelectedItem()); });
    el.alertsClose.addEventListener("click", closeAlertsModal);
    el.alertsBackdrop.addEventListener("click", function (ev) {
      if (ev.target === el.alertsBackdrop) closeAlertsModal();
    });

    el.alertsGuestSignin.addEventListener("click", function () {
      closeAlertsModal();
      uiState.afterAuthOpenAlerts = true;
      openAuthModal("signup");
    });

    const alertTabs = document.querySelectorAll("button[data-alert-tab]");
    for (let i = 0; i < alertTabs.length; i += 1) {
      alertTabs[i].addEventListener("click", function (ev) {
        setAlertTab(ev.currentTarget.dataset.alertTab);
      });
    }

    const typeBtns = document.querySelectorAll("button[data-alert-type]");
    for (let i = 0; i < typeBtns.length; i += 1) {
      typeBtns[i].addEventListener("click", function (ev) {
        uiState.alertType = ev.currentTarget.dataset.alertType;
        syncAlertTypeUI();
      });
    }

    el.alertCreateForm.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      const t = tr();
      showMsg(el.afMsg, "", "");
      try {
        await cloud.createAlert({
          type: uiState.alertType,
          symbol: el.afSymbol.value,
          market: el.afMarket.value,
          condition: el.afCondition.value,
          targetPrice: el.afTarget.value,
          pattern: el.afPattern.value,
          timeframe: el.afTf.value,
          statusFilter: el.afStatus.value,
          note: el.afNote.value,
        });
        el.afNote.value = "";
        showMsg(el.afMsg, t.alertSavedOk, "ok");
        setTimeout(function () { setAlertTab("list"); }, 450);
      } catch (err) {
        const code = String((err && err.code) || "");
        showMsg(el.afMsg, code === "app/alert-limit" ? t.alertLimit : t.alertInvalid, "error");
      }
    });

    // Delivery settings: Telegram 1-Click Auto-Link + Manual + Web Push
    if (el.deliveryTgAutoLink) {
      el.deliveryTgAutoLink.addEventListener("click", async function () {
        const t = tr();
        showMsg(el.deliveryTgMsg, "", "");
        el.deliveryTgAutoLink.disabled = true;
        try {
          const res = await cloud.startTelegramAutoLink();
          if (res && res.url) {
            window.open(res.url, "_blank", "noopener,noreferrer");
          }
          showMsg(el.deliveryTgMsg, t.tgPendingNote, "ok");
        } catch (_) {
          showMsg(el.deliveryTgMsg, t.authErrGeneric, "error");
        } finally {
          el.deliveryTgAutoLink.disabled = false;
        }
      });
    }

    if (el.deliveryTgUnlink) {
      el.deliveryTgUnlink.addEventListener("click", async function () {
        const t = tr();
        showMsg(el.deliveryTgMsg, "", "");
        try {
          await cloud.unlinkTelegram();
          showMsg(el.deliveryTgMsg, t.tgUnlinkedOk, "ok");
        } catch (_) {
          showMsg(el.deliveryTgMsg, t.authErrGeneric, "error");
        }
      });
    }

    if (el.deliveryTgSave && el.deliveryTgInput) {
      el.deliveryTgSave.addEventListener("click", async function () {
        const t = tr();
        showMsg(el.deliveryTgMsg, "", "");
        try {
          await cloud.saveTelegramChatId(el.deliveryTgInput.value);
          showMsg(el.deliveryTgMsg, t.tgSavedOk, "ok");
        } catch (_) {
          showMsg(el.deliveryTgMsg, t.tgInvalid, "error");
        }
      });
    }

    el.deliveryPushEnable.addEventListener("click", async function () {
      const t = tr();
      showMsg(el.deliveryPushMsg, "", "");
      try {
        await cloud.enableWebPush();
        showMsg(el.deliveryPushMsg, t.pushEnabledOk, "ok");
      } catch (err) {
        const code = String((err && err.code) || "");
        if (code === "app/push-unsupported") showMsg(el.deliveryPushMsg, t.pushUnsupported, "error");
        else if (code === "app/push-denied") showMsg(el.deliveryPushMsg, t.pushDenied, "error");
        else if (code === "app/push-not-configured") showMsg(el.deliveryPushMsg, t.pushNotReady, "error");
        else showMsg(el.deliveryPushMsg, t.authErrGeneric, "error");
      }
    });

    el.deliveryPushDisable.addEventListener("click", async function () {
      const t = tr();
      showMsg(el.deliveryPushMsg, "", "");
      try {
        await cloud.disableWebPush();
        showMsg(el.deliveryPushMsg, t.pushDisabledOk, "ok");
      } catch (_) {
        showMsg(el.deliveryPushMsg, t.authErrGeneric, "error");
      }
    });

    // Escape closes auth & alerts modals
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        closeAuthModal();
        closeAlertsModal();
        el.accountMenu.classList.add("hidden");
      }
    });

    // Cloud Listeners
    window.addEventListener("pagehide", function () {
      cloud.flushPendingSaves();
    });

    function sharedKeyFromChartKey(chartKey) {
      const raw = String(chartKey || "");
      const idx = raw.lastIndexOf("_");
      if (idx <= 0 || idx >= raw.length - 1) return "";
      const sym = raw.slice(0, idx);
      return (sym && sym.length <= 28) ? (sym + "_ALL") : "";
    }

    function syncCloudKeyPair(curKey) {
      if (!curKey || !cloud.isSignedIn()) return;
      const keys = [curKey];
      const sharedKey = sharedKeyFromChartKey(curKey);
      if (sharedKey && sharedKey !== curKey) keys.unshift(sharedKey);
      for (let i = 0; i < keys.length; i += 1) {
        (function (k) {
          cloud.loadChartDrawings(k).then(function (items) {
            if (items && items.length) {
              bridge.applyCloudDrawings(k, items);
            } else if (typeof bridge.getLocalDrawingsForKey === "function") {
              const localItems = bridge.getLocalDrawingsForKey(k);
              if (localItems && localItems.length) {
                cloud.scheduleSaveDrawings(k, localItems);
              }
            }
          });
        })(keys[i]);
      }
    }

    cloud.on("auth", function (user) {
      renderAccountState();
      if (typeof bridge.onAuthStateChanged === "function") {
        bridge.onAuthStateChanged(user || null, cloud);
      }
      if (user) {
        const openAlertsNext = uiState.afterAuthOpenAlerts;
        closeAuthModal();
        if (uiState.inLanding) enterWorkspace();
        if (openAlertsNext) openAlertsModal(null);
        const curKey = bridge.getActiveChartKey();
        if (curKey) syncCloudKeyPair(curKey);
      }
    });

    cloud.on("profile", function (profile) {
      renderDeliveryState();
      if (!profile) return;
      if (Array.isArray(profile.favorites)) {
        const merged = bridge.mergeCloudFavorites(profile.favorites);
        if (merged.changed) {
          cloud.saveFavorites(merged.list).catch(function () {});
        }
      }
      if (typeof profile.chartSettings === "string" && profile.chartSettings.trim() && typeof bridge.applyCloudChartSettings === "function") {
        try {
          bridge.applyCloudChartSettings(JSON.parse(profile.chartSettings));
        } catch (_) {}
      }
      if (typeof profile.indicators === "string" && profile.indicators.trim() && typeof bridge.applyCloudIndicators === "function") {
        try {
          bridge.applyCloudIndicators(JSON.parse(profile.indicators));
        } catch (_) {}
      }
      if (typeof profile.watchlists === "string" && profile.watchlists.trim() && typeof bridge.applyCloudWatchlists === "function") {
        try {
          bridge.applyCloudWatchlists(JSON.parse(profile.watchlists));
        } catch (_) {}
      }
      if (typeof profile.journal === "string" && profile.journal.trim() && typeof bridge.applyCloudJournal === "function") {
        try {
          bridge.applyCloudJournal(JSON.parse(profile.journal));
        } catch (_) {}
      }
    });

    cloud.on("alerts", function (list) {
      renderAlertsList();
      if (typeof bridge.onAlertsUpdated === "function") {
        bridge.onAlertsUpdated(list || cloud.alerts || []);
      }
    });

    // Initial state
    syncThemeAndLangIcons();
    if (shouldStartOnLanding()) {
      showLanding();
    } else {
      enterWorkspace();
    }

    cloud.init();

    return {
      cloud: cloud,
      syncThemeAndLangIcons: syncThemeAndLangIcons,
      openAlertsForPrice: function (item, price) {
        openAlertsModal(item, price);
      },
      onFavoritesChanged: function (favArray) {
        if (cloud.isSignedIn()) {
          cloud.saveFavorites(favArray).catch(function () {});
        }
      },
      onChartSettingsChanged: function (settingsObj) {
        if (cloud.isSignedIn()) {
          cloud.scheduleSaveChartSettings(settingsObj);
        }
      },
      onIndicatorsChanged: function (indObj) {
        if (cloud.isSignedIn()) {
          cloud.scheduleSaveIndicators(indObj);
        }
      },
      onWatchlistsChanged: function (wlObj) {
        if (cloud.isSignedIn()) {
          cloud.scheduleSaveWatchlists(wlObj);
        }
      },
      onJournalChanged: function (journalObj) {
        if (cloud.isSignedIn()) {
          cloud.scheduleSaveJournal(journalObj);
        }
      },
      getAlerts: function () {
        return cloud.alerts || [];
      },
      updateAlertPrice: function (alertId, nextPrice, nextCondition) {
        return cloud.updateAlertPrice(alertId, nextPrice, nextCondition);
      },
      deleteAlert: function (alertId) {
        return cloud.deleteAlert(alertId);
      },
      onDrawingsChanged: function (chartKey, items) {
        if (cloud.isSignedIn()) {
          cloud.scheduleSaveDrawings(chartKey, items);
        }
      },
      onChartKeyLoaded: function (chartKey) {
        if (cloud.isSignedIn() && chartKey) {
          syncCloudKeyPair(chartKey);
        }
      },
    };
  }

  window.initZeroGreedAuthUI = initAuthUI;
})();
