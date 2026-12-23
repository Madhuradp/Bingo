// Keeps the app itself on the device. Games always need the internet, so live play is never cached.
// The build fills in the two placeholders below (see vite.config.ts).
const CACHE = 'chits-__VERSION__';
const FILES = ['__FILES__'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((n) => n.startsWith('chits-') && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/socket.io') || url.pathname === '/info') return;
  if (e.request.mode === 'navigate') {
    e.respondWith(page(e.request));
  } else if (/^\/(assets|icons|rooms|portraits|album)\//.test(url.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      // A sleeping server answers with a page of its host's. Never keep that in place of a picture.
      if (res.ok && !(res.headers.get('Content-Type') || '').includes('html')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    })));
  }
});

/** The newest page if the game answers quickly. If it is asleep or there is no internet, the saved one opens straight away. */
async function page(request) {
  const saved = await caches.match('/');
  if (!saved) return fetch(request);
  const live = fetch(request).then((res) => { if (!res.ok || !res.headers.get('X-Chits')) throw new Error('not the game'); return res; });
  const patience = new Promise((_, stop) => setTimeout(() => stop(new Error('slow')), 2500));
  return Promise.race([live, patience]).catch(() => { live.catch(() => {}); return saved; });
}
