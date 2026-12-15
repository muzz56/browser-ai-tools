/*
 * Hearthbench cross-origin isolation service worker.
 *
 * GitHub Pages can't set response headers, but multi-threaded WebAssembly needs
 * SharedArrayBuffer, which needs a cross-origin isolated page. This worker re-serves
 * same-origin responses with COOP/COEP headers. It never caches, never touches
 * cross-origin requests (model downloads go straight to the network) and sends nothing anywhere.
 * On hosts that set the headers themselves (see vercel.json) it is never registered.
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => {
  if (e.data === 'claim') self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') return;
  if (new URL(req.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(req).then((res) => {
      if (res.status === 0 || res.type === 'opaque') return res;
      const headers = new Headers(res.headers);
      headers.set('Cross-Origin-Opener-Policy', 'same-origin');
      headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
      headers.set('Cross-Origin-Resource-Policy', 'same-origin');
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
    }),
  );
});
