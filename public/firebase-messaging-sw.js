/* TRACEGRID Service Worker for Firebase Cloud Messaging Web Push */
self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { notification: { title: 'TRACEGRID Alert', body: event.data.text() } };
  }

  const notification = payload.notification || {};
  const data = payload.data || {};
  const title = notification.title || 'TRACEGRID Recovery Update';
  const options = {
    body: notification.body || 'Open TRACEGRID to view details.',
    data: {
      linkPath: data.linkPath || '/notifications',
    },
    tag: data.reportId ? `tracegrid-${data.reportId}` : 'tracegrid-alert',
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.linkPath || '/notifications';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
