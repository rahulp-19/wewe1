const functions = require("firebase-functions");
const admin = require("firebase-admin");

admin.initializeApp();

const VIBRATION_PATTERN = [700, 250, 700, 250, 700, 250, 1400];

exports.onMissYouEvent = functions.database
  .ref("/miss-you/events/{eventId}")
  .onCreate(async (snapshot, context) => {
    const eventData = snapshot.val();

    if (!eventData?.sender || !eventData?.receiver) {
      console.error("Invalid event payload", eventData);
      return null;
    }

    const sender = eventData.sender;
    const receiver = eventData.receiver;

    if (sender === receiver) {
      console.log("Ignoring self-targeted event.");
      return null;
    }

    const tokenSnapshot = await admin
      .database()
      .ref(`/miss-you/tokens/${receiver}/token`)
      .once("value");

    const receiverToken = tokenSnapshot.val();
    if (!receiverToken) {
      console.warn(`No token found for ${receiver}. Event ${context.params.eventId} skipped.`);
      return null;
    }

    const title = "💗 Someone misses you";
    const body = `${sender} misses you 💖`;

    const message = {
      token: receiverToken,
      notification: {
        title,
        body
      },
      android: {
        priority: "high",
        notification: {
          channelId: "miss_you_channel",
          priority: "max",
          defaultSound: true,
          defaultVibrateTimings: false,
          vibrateTimingsMillis: VIBRATION_PATTERN.map((ms) => `${ms / 1000}s`)
        }
      },
      webpush: {
        headers: {
          Urgency: "high",
          TTL: "60"
        },
        notification: {
          title,
          body,
          icon: "/icons/icon-192.png",
          badge: "/icons/badge-72.png",
          vibrate: VIBRATION_PATTERN,
          requireInteraction: true,
          tag: "miss-you-notification",
          renotify: true
        },
        fcmOptions: {
          link: "/"
        }
      },
      data: {
        sender,
        receiver,
        eventId: context.params.eventId
      }
    };

    try {
      const messageId = await admin.messaging().send(message);
      console.log("FCM message sent", messageId);
      return null;
    } catch (error) {
      console.error("Error sending FCM message", error);
      return null;
    }
  });
