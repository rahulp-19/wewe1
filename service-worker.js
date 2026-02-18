/* eslint-disable no-undef */
importScripts("/__/firebase/9.23.0/firebase-app-compat.js");
importScripts("/__/firebase/9.23.0/firebase-messaging-compat.js");
importScripts("/__/firebase/init.js");

const messaging = firebase.messaging();

const vibrationPattern = [700, 250, 700, 250, 700, 250, 1400];

// Runs when FCM delivers a notification while app is closed/backgrounded.
messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || "💗 Someone misses you";
  const body = payload.notification?.body || "Someone misses you 💖";

  self.registration.showNotification(title, {
    body,
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-72.png",
    vibrate: vibrationPattern,
    requireInteraction: true,
    tag: "miss-you-background",
    renotify: true,
    data: {
      url: "/"
    }
  });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetUrl = event.notification.data?.url || "/";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(targetUrl) && "focus" in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
      return null;
    })
  );
});
