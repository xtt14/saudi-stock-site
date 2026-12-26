(function () {
  "use strict";

  // Public Firebase Web App config (safe to expose client-side; all data access
  // is strictly enforced by Cloud Firestore Security Rules and Firebase Auth).
  window.ZEROGREED_CONFIG = {
    firebase: {
      apiKey: "AIzaSyBNCfTSo-_DO4-ZOxfOgdsrEtwJPqVloOg",
      authDomain: "zerogreed-charts.firebaseapp.com",
      projectId: "zerogreed-charts",
      storageBucket: "zerogreed-charts.firebasestorage.app",
      messagingSenderId: "611621028182",
      appId: "1:611621028182:web:cfbbd4612158c3246d56f7",
    },
    // Public VAPID key (Base64URL) for standard W3C Web Push notifications (private key stays ONLY in GitHub Secrets).
    webPushPublicKey: "",
    // Optional public Telegram bot username (without @) for 1-click deep-link setup.
    telegramBotUsername: "",
  };
})();
