// Never cache a sign-in callback, an authenticated page or an inbox response.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('push', event => {
  // Keep message content and sender-provided links out of system notifications.
  event.waitUntil(self.registration.showNotification('New update', {
    body: 'Open the app to review.', icon: '/icons/Icon-192.png', tag: 'cloudgate-inbox',
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const inbox = new URL('/?inbox=1', self.location.origin).href;
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // Flutter can append a #/ route. Avoid interrupting sign-in callbacks.
    const page = client => client.url.replace(/#\/.*$/, '');
    const existing = windows.find(client => page(client) === inbox)
      || windows.find(client => page(client) === self.location.origin + '/');
    // Reload the signed-in route so an already open inbox fetches the new message.
    if (existing?.navigate) {
      const navigated = await existing.navigate(inbox).catch(() => null);
      if (navigated) return navigated.focus();
    }
    return self.clients.openWindow(inbox);
  })());
});
