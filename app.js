const USERS = ["Rahul", "Nikki"];
const VAPID_PUBLIC_KEY = "BLqQy8fp_4-reLnSH1DSwRg4o0Wlt4GBNaqfah488kTfIxBNb4RD4RJZ_8hWCb15QCfm5XaC5zKfgG-jbUgHbfQ";

const db = firebase.database();
const messaging = firebase.messaging();

const statusText = document.getElementById("statusText");
const enableNotificationsBtn = document.getElementById("enableNotificationsBtn");
const missYouBtn = document.getElementById("missYouBtn");
const installBtn = document.getElementById("installBtn");
const userButtons = document.querySelectorAll(".user-btn");

let deferredInstallPrompt = null;
let swRegistration = null;

function getCurrentUser() {
  const saved = localStorage.getItem("miss-you-user");
  if (USERS.includes(saved)) return saved;
  localStorage.setItem("miss-you-user", USERS[0]);
  return USERS[0];
}

function getReceiver(sender) {
  return USERS.find((user) => user !== sender);
}

function setStatus(message, isError = false) {
  statusText.textContent = message;
  statusText.style.color = isError ? "#ffd6d6" : "#fff4fa";
}

function renderSelectedUser() {
  const current = getCurrentUser();
  userButtons.forEach((button) => {
    const isActive = button.dataset.user === current;
    button.classList.toggle("active", isActive);
  });
  setStatus(`You are ${current}. Notifications go to ${getReceiver(current)}.`);
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    throw new Error("Service Worker is not supported in this browser.");
  }

  swRegistration = await navigator.serviceWorker.register("/service-worker.js");
  await navigator.serviceWorker.ready;
  return swRegistration;
}

async function requestAndSaveToken() {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Notification permission denied.");
  }

  const registration = swRegistration || (await registerServiceWorker());

  // getToken binds this web app instance to FCM so Cloud Functions can push to it.
  const token = await messaging.getToken({
    vapidKey: VAPID_PUBLIC_KEY,
    serviceWorkerRegistration: registration
  });

  if (!token) {
    throw new Error("Failed to fetch FCM token.");
  }

  const currentUser = getCurrentUser();
  await db.ref(`miss-you/tokens/${currentUser}`).set({
    token,
    updatedAt: firebase.database.ServerValue.TIMESTAMP
  });

  return token;
}

async function sendMissYouEvent() {
  const sender = getCurrentUser();
  const receiver = getReceiver(sender);

  const payload = {
    sender,
    receiver,
    createdAt: firebase.database.ServerValue.TIMESTAMP
  };

  await db.ref("miss-you/events").push(payload);
  setStatus(`Sent 💗 to ${receiver}. They should get a call-like notification.`);
}

function setupRealtimeTokenSync() {
  // Foreground message handler to keep UX consistent while app is open.
  messaging.onMessage((payload) => {
    const { title, body } = payload.notification || {
      title: "💗 Someone misses you",
      body: "Someone misses you 💖"
    };

    navigator.vibrate?.([600, 300, 600, 300, 600, 300, 1000]);

    new Notification(title, {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-72.png",
      vibrate: [600, 300, 600, 300, 600, 300, 1000],
      requireInteraction: true,
      tag: "miss-you-live"
    });
  });
}

async function initializeApp() {
  renderSelectedUser();

  userButtons.forEach((button) => {
    button.addEventListener("click", async () => {
      localStorage.setItem("miss-you-user", button.dataset.user);
      renderSelectedUser();
      try {
        // Refresh token mapping whenever user identity changes on this device.
        if (Notification.permission === "granted") {
          await requestAndSaveToken();
        }
      } catch (error) {
        setStatus(error.message, true);
      }
    });
  });

  enableNotificationsBtn.addEventListener("click", async () => {
    try {
      setStatus("Enabling notifications…");
      await registerServiceWorker();
      await requestAndSaveToken();
      setStatus("Notifications enabled successfully ✅");
    } catch (error) {
      setStatus(error.message, true);
      console.error(error);
    }
  });

  missYouBtn.addEventListener("click", async () => {
    try {
      await sendMissYouEvent();
    } catch (error) {
      setStatus(`Failed to send: ${error.message}`, true);
      console.error(error);
    }
  });

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    installBtn.classList.remove("hidden");
  });

  installBtn.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installBtn.classList.add("hidden");
  });

  if (Notification.permission === "granted") {
    try {
      await registerServiceWorker();
      await requestAndSaveToken();
      setStatus("Ready. Notifications are active.");
    } catch (error) {
      setStatus(error.message, true);
    }
  }

  setupRealtimeTokenSync();
}

initializeApp();
