// Service worker per le notifiche Web Push
self.addEventListener('push', (event) => {
  let data = { title: 'Figghiozzi Casa', body: '' };
  try { data = event.data.json(); } catch (e) { /* ignore */ }
  event.waitUntil(self.registration.showNotification(data.title || 'Figghiozzi Casa', {
    body: data.body || '',
    icon: '/icon.svg',
    badge: '/icon.svg',
    data: data.data || {},
    vibrate: [80, 40, 80]
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ('focus' in c) return c.focus(); }
    return clients.openWindow('/');
  }));
});
