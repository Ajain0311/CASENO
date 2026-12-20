self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never serve stale HTML shells or JS chunks from HTTP/SW caches after a deploy.
  if (request.mode === 'navigate' || url.pathname === '/' || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(request.url, { cache: 'no-store', credentials: 'same-origin' }).catch(() => fetch(request)),
    );
    return;
  }

  if (url.pathname.startsWith('/assets/') && url.pathname.endsWith('.js')) {
    event.respondWith(
      fetch(request, { cache: 'no-cache' }).then((response) => {
        const contentType = response.headers.get('content-type') ?? '';
        if (contentType.includes('text/html')) {
          return new Response('Stale asset chunk', {
            status: 404,
            statusText: 'Chunk Not Found',
            headers: { 'content-type': 'text/plain' },
          });
        }
        return response;
      }),
    );
  }
});
