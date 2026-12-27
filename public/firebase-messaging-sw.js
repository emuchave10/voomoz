/* Firebase Cloud Messaging & Actionable Notification Service Worker */
/* Handles background FCM pushes and local SW notifications */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

function isSafeHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\/.+/.test(url.trim());
}

function buildNotificationOptions(payload) {
  const title = (payload && payload.title) || 'VooMoz';
  const body =
    (payload && payload.body) ||
    'Há um novo aviso no VooMoz.';
  const registerUrl = payload && isSafeHttpUrl(payload.registerUrl) ? payload.registerUrl.trim() : '';

  return {
    title,
    options: {
      body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: (payload && payload.tag) || 'voomoz-mz-notif',
      renotify: true,
      requireInteraction: false,
      data: {
        registerUrl,
        type: (payload && payload.type) || 'promo',
      },
      actions: [
        { action: 'partner', title: 'Casa parceira' },
      ],
    },
  };
}

// Background Web Push (FCM payload)
self.addEventListener('push', (event) => {
  let raw = {};
  if (event.data) {
    try {
      raw = event.data.json();
    } catch {
      raw = { notification: { title: 'VooMoz', body: event.data.text() } };
    }
  }

  const notif = raw.notification || {};
  const data = raw.data || {};
  const built = buildNotificationOptions({
    title: notif.title || data.title || 'VooMoz',
    body:
      notif.body ||
      data.body ||
      'Há um novo aviso no VooMoz.',
    registerUrl: data.registerUrl || data.actionUrl || data.url || '',
    tag: data.tag || data.notificationId || 'fcm-push',
    type: data.type || 'promo',
  });

  event.waitUntil(self.registration.showNotification(built.title, built.options));
});

// Local/Event/Daily Promo notifications dispatched from the active web app
self.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || msg.type !== 'SHOW_ACTIONABLE_NOTIFICATION') return;

  const built = buildNotificationOptions(msg.payload);
  event.waitUntil(self.registration.showNotification(built.title, built.options));
});

// Handle clicks on notification body
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  // Abre sempre o site (com os avisos da demo), nunca o link da casa parceira diretamente.
  event.waitUntil(
    (async () => {
      const targetUrl = new URL('/?notifAction=partner', self.location.origin).href;

      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin)) {
          try {
            client.postMessage({
              type: 'NOTIFICATION_ACTION',
            });
            await client.focus();
            return;
          } catch {
            // fall through to openWindow
          }
        }
      }

      await self.clients.openWindow(targetUrl);
    })()
  );
});
