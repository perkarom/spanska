const CACHE = 'hola-v2';
const AUDIO_CACHE = 'hola-audio-v2'; // höj (här och i app.js) om ett befintligt klipp görs om
const FILES = ['./', 'index.html', 'style.css', 'words.js', 'app.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icons/icon-512.png', 'icons/maskable-512.png'];

self.addEventListener('install', (e) => {
  // cache: 'reload' = hämta förbi webbläsarens HTTP-cache så vi aldrig sparar gamla filer
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // Alla appar på samma adress delar cachelagring: rensa bara våra egna (hola-…)
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys
      .filter((k) => k.startsWith('hola-') && k !== CACHE && k !== AUDIO_CACHE)
      .map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Ljudklipp: sparad kopia först (de ändras aldrig under samma namn)
async function audioFirst(req) {
  const c = await caches.open(AUDIO_CACHE);
  const hit = await c.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req, { cache: 'reload' });
  if (res.status === 200) c.put(req, res.clone());
  return res;
}
// Allt annat: nätet först (alltid senaste versionen), cachen som reserv när man är offline
async function netFirst(req) {
  const c = await caches.open(CACHE);
  try {
    const res = await fetch(req, { cache: 'no-cache' });
    if (res.ok) { c.put(req, res.clone()); return res; }
    // Felsvar (t.ex. 404/502 när servern krånglar): visa den sparade versionen om den finns
    return (await c.match(req, { ignoreSearch: true })) || res;
  } catch (e) {
    return (await c.match(req, { ignoreSearch: true })) || Response.error();
  }
}
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return; // versionskollen ska alltid gå till nätet
  e.respondWith(url.pathname.includes('/audio/') ? audioFirst(e.request) : netFirst(e.request));
});
