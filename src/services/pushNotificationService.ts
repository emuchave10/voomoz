import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { getMessaging, getToken, isSupported, Messaging, onMessage } from 'firebase/messaging';
import fcmConfig from '../../firebase-messaging-config.json';
import {
  BroadcastNotificationRecord,
  detectDeviceLabel,
  HTTP_URL_PATTERN,
  NotificationType,
  savePushSubscriberToken,
} from './firestoreService';

const FCM_APP_NAME = 'fcm-notifications';

let fcmAppInstance: FirebaseApp | null = null;
let fcmMessagingInstance: Messaging | null = null;
let swRegistrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;

function getFcmApp(): FirebaseApp {
  if (fcmAppInstance) return fcmAppInstance;
  const existing = getApps().find((a) => a.name === FCM_APP_NAME);
  if (existing) {
    fcmAppInstance = existing;
    return existing;
  }
  fcmAppInstance = initializeApp(
    {
      apiKey: fcmConfig.apiKey,
      authDomain: fcmConfig.authDomain,
      projectId: fcmConfig.projectId,
      storageBucket: fcmConfig.storageBucket,
      messagingSenderId: fcmConfig.messagingSenderId,
      appId: fcmConfig.appId,
      measurementId: fcmConfig.measurementId,
    },
    FCM_APP_NAME
  );
  return fcmAppInstance;
}

export async function registerMessagingServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  if (!swRegistrationPromise) {
    swRegistrationPromise = navigator.serviceWorker
      .register('/firebase-messaging-sw.js', { scope: '/' })
      .then(async (reg) => {
        try {
          await navigator.serviceWorker.ready;
        } catch {
          // ignore readiness wait errors
        }
        return reg;
      })
      .catch((err) => {
        console.warn('Messaging service worker registration skipped:', err);
        return null;
      });
  }
  return swRegistrationPromise;
}

/** Requests Notification permission (if needed), acquires FCM token via VAPID key, and saves token in Firestore */
export async function subscribeDeviceToFcmPush(
  sessionId: string,
  requestPermissionIfDefault = false
): Promise<{ permission: NotificationPermission | 'unsupported'; token: string | null }> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { permission: 'unsupported', token: null };
  }

  let permission: NotificationPermission = window.Notification.permission;
  if (permission === 'default' && requestPermissionIfDefault) {
    try {
      permission = await window.Notification.requestPermission();
    } catch {
      return { permission: window.Notification.permission, token: null };
    }
  }

  if (permission !== 'granted') {
    return { permission, token: null };
  }

  const swReg = await registerMessagingServiceWorker();

  try {
    const supported = await isSupported();
    if (!supported) {
      return { permission, token: null };
    }

    const messaging = fcmMessagingInstance ?? getMessaging(getFcmApp());
    fcmMessagingInstance = messaging;

    const token = await getToken(messaging, {
      vapidKey: fcmConfig.vapidKey,
      serviceWorkerRegistration: swReg ?? undefined,
    });

    if (token) {
      await savePushSubscriberToken({
        token,
        sessionId,
        device: detectDeviceLabel(),
      });
      return { permission, token };
    }
  } catch (err) {
    console.warn('FCM token registration skipped:', err);
  }

  return { permission, token: null };
}

/** Subscribes to foreground FCM pushes while the user has the app open */
export function subscribeForegroundFcmMessages(
  onIncoming: (notification: BroadcastNotificationRecord) => void
): () => void {
  let cancelled = false;
  let unsub: (() => void) | null = null;

  void (async () => {
    try {
      const supported = await isSupported();
      if (!supported || cancelled) return;
      const messaging = fcmMessagingInstance ?? getMessaging(getFcmApp());
      fcmMessagingInstance = messaging;

      unsub = onMessage(messaging, (payload) => {
        const title =
          payload.notification?.title || payload.data?.title || 'Aviso do VooMoz';
        const body =
          payload.notification?.body ||
          payload.data?.body ||
          'Há um novo aviso no VooMoz.';
        const rawUrl = payload.data?.registerUrl || payload.data?.actionUrl || '';
        const actionUrl = HTTP_URL_PATTERN.test(rawUrl) ? rawUrl : '';
        const rawType = payload.data?.type;
        const type: NotificationType =
          rawType === 'withdraw' ||
          rawType === 'bonus' ||
          rawType === 'alert' ||
          rawType === 'promo'
            ? rawType
            : 'promo';

        onIncoming({
          notificationId: payload.messageId || `fcm_${Date.now()}`,
          title,
          body,
          type,
          actionLabel: 'Registo',
          actionUrl,
          active: true,
          createdBy: 'fcm',
          createdAtMs: Date.now(),
        });
      });
    } catch (err) {
      console.warn('Foreground FCM listener skipped:', err);
    }
  })();

  return () => {
    cancelled = true;
    if (unsub) unsub();
  };
}

/** Dispatches a native OS/browser notification via Service Worker */
export async function dispatchSystemNotification(params: {
  title: string;
  body: string;
  type: NotificationType;
  registerUrl?: string;
  tag?: string;
}): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (window.Notification.permission !== 'granted') return;

  const safeUrl =
    params.registerUrl && HTTP_URL_PATTERN.test(params.registerUrl) ? params.registerUrl : '';

  try {
    const swReg = await registerMessagingServiceWorker();
    if (swReg) {
      if (swReg.active) {
        swReg.active.postMessage({
          type: 'SHOW_ACTIONABLE_NOTIFICATION',
          payload: {
            title: params.title,
            body: params.body,
            type: params.type,
            registerUrl: safeUrl,
            tag: params.tag || `voomoz_${Date.now()}`,
          },
        });
        return;
      }
      await swReg.showNotification(params.title, {
        body: params.body,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: params.tag || `voomoz_${Date.now()}`,
        data: { registerUrl: safeUrl, type: params.type },
        actions: [
          { action: 'partner', title: 'Casa parceira' },
        ],
      } as NotificationOptions);
      return;
    }
  } catch {
    // Fallback below if ServiceWorker showNotification is unavailable in iframe
  }

  try {
    new window.Notification(params.title, {
      body: params.body,
      icon: '/icon-192.png',
      tag: params.tag,
    });
  } catch {
    // Ignore browser notification restrictions
  }
}

/* ==================== EVENT NOTIFICATION BUILDERS ==================== */

export function buildRegistrationConfirmedNotification(
  phone: string
): BroadcastNotificationRecord {
  return {
    notificationId: `evt_reg_done_${Date.now()}`,
    title: 'Contacto guardado',
    body: `Guardámos o número ${phone} para o contacto que autorizaste.`,
    type: 'promo',
    actionLabel: '',
    actionUrl: '',
    active: true,
    createdBy: 'system',
    createdAtMs: Date.now(),
  };
}
