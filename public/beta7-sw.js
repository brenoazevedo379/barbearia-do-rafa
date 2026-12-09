// Service Worker isolado da BETA 7: recebe notificacoes sem cachear o site.
self.addEventListener('push', (event) => {
  let payload = {}
  try { payload = event.data?.json() || {} } catch { payload = {} }
  const title = payload.title || 'BETA 7 BARBER'
  event.waitUntil(self.registration.showNotification(title, {
    body: payload.body || 'Novo aviso de agendamento.',
    icon: '/beta7-icon-192.png', badge: '/beta7-icon-192.png',
    tag: payload.tag || 'beta7-reserva', renotify: true,
    data: { url: typeof payload.url === 'string' && payload.url.startsWith('/') ? payload.url : '/' },
  }))
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const path = event.notification.data?.url || '/'
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async clients => {
    for (const client of clients) {
      if (new URL(client.url).origin === self.location.origin) {
        await client.focus()
        if (client.navigate) await client.navigate(path)
        return
      }
    }
    return self.clients.openWindow(path)
  }))
})
