(function () {
  "use strict";

  // Public Firebase Web App config & public Web Push VAPID key (safe client-side;
  // all data access is enforced by Cloud Firestore Security Rules & Firebase Auth,
  // and private VAPID / Telegram keys stay strictly in private GitHub Secrets).
  window.ZEROGREED_CONFIG = {
    firebase: {
      apiKey: "AIzaSyBNCfTSo-_DO4-ZOxfOgdsrEtwJPqVloOg",
      authDomain: "zerogreed-charts.firebaseapp.com",
      projectId: "zerogreed-charts",
      storageBucket: "zerogreed-charts.firebasestorage.app",
      messagingSenderId: "611621028182",
      appId: "1:611621028182:web:cfbbd4612158c3246d56f7",
    },
    webPushPublicKey: "BFsEgCUTaxiA_uV6hvOMozcNn_7YzcFByb1QoRpg-Z2qBSct7Oau33-Y6ZXmCalb_1T7ifzeRCdZ_A1ycxL08ZA",
    telegramBotUsername: "oFinancial_bot",
    liveUsApiUrl: "https://zerogreed-alerts.zerogreed.workers.dev",
    dataBaseUrl: "https://zerogreed-alerts.zerogreed.workers.dev/data",
  };
})();
