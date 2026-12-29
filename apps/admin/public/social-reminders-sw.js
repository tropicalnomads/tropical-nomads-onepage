/* The admin push worker does not intercept requests or cache private pages. */
const reminderId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));

self.addEventListener('push', (event) => {
  let message;
  try {
    message = event.data?.json();
  } catch {
    return;
  }
  if (!message || typeof message.id !== 'string' || !reminderId.test(message.id) ||
      (message.minutes !== 60 && message.minutes !== 5)) return;
  const pt = message.language === 'pt';
  const body = message.minutes === 60
    ? (pt ? 'Uma publicação está prevista para daqui a 1 hora.' : 'A post is due in 1 hour.')
    : (pt ? 'Uma publicação está prevista para daqui a 5 minutos.' : 'A post is due in 5 minutes.');
  event.waitUntil(self.registration.showNotification(pt ? 'Lembrete de publicação' : 'Post reminder', {
    body,
    icon: '/icons/icon-192.png',
    tag: `social-reminder-${message.id}`,
    data: { id: message.id },
  }));
});

self.addEventListener('notificationclick', (event) => {
  const id = event.notification.data?.id;
  event.notification.close();
  if (typeof id !== 'string' || !reminderId.test(id)) return;
  const target = new URL(`/social/reminder/${id}`, self.location.origin).href;
  event.waitUntil(self.clients.openWindow(target));
});
