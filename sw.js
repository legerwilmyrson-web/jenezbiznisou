/* Zouti moun nan deja louvri yo mache san entènèt. Rezo a toujou pase anvan: yon nouvo vèsyon sit la parèt touswit. */
const CACHE = 'jenez-v1';
const BASE = ['/', '/assets/css/global.css', '/assets/css/app.css', '/assets/js/global.js', '/assets/js/app.js', '/assets/images/logo.svg', '/assets/images/icon-192.png'];
const FIXES = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const HORS_LIGNE = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Hors ligne</title><style>body{display:grid;place-content:center;min-height:90vh;margin:0;padding:24px;text-align:center;font-family:system-ui,sans-serif;color:#111214;background:#FAFAFA}a{display:inline-block;margin-top:16px;padding:14px 22px;border-radius:10px;background:#111214;color:#fff;text-decoration:none}</style></head><body><h1>Pas de connexion</h1><p>Les outils que vous avez déjà ouverts fonctionnent sans internet.<br>Celui-ci doit être ouvert une première fois en ligne.</p><p><a href="/">Voir l'accueil</a></p></body></html>`;

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('jenez-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));

/** /tools/x.html?modele=y ak /tools/x se menm paj la */
const cle = url => url.origin + url.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '');

const exclu = url => /^\/(api|b)\//.test(url.pathname) || /^\/bio(\.html)?$/.test(url.pathname) || url.pathname === '/sw.js';

/** Fichye premye paj la, ki te chaje anvan service worker sa a */
self.addEventListener('message', e => {
  if (!Array.isArray(e.data)) return;
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(e.data.map(async u => {
    const url = new URL(u), ici = url.origin === location.origin;
    if (ici ? exclu(url) : !FIXES.includes(url.hostname)) return;
    const k = ici ? cle(url) : u;
    if (await c.match(k)) return;
    const r = await fetch(ici ? k : u, ici ? {} : { mode: 'cors', credentials: 'omit' });
    if (r.ok && !r.redirected) await c.put(k, r);
  }).map(p => p.catch(() => {})))));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;

  if (FIXES.includes(url.hostname)) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const deja = await c.match(req.url);
      if (deja) return deja;
      const r = await fetch(req.url, { mode: 'cors', credentials: 'omit' });
      if (r.ok) e.waitUntil(c.put(req.url, r.clone()));
      return r;
    }).catch(() => fetch(req)));
    return;
  }

  if (url.origin !== location.origin || exclu(url) || req.headers.has('range')) return;

  e.respondWith((async () => {
    const c = await caches.open(CACHE), k = cle(url);
    const reseau = fetch(req).then(r => {
      if (r.ok && r.type === 'basic' && !r.redirected) e.waitUntil(c.put(k, r.clone()));
      return r;
    });
    reseau.catch(() => {});
    const deja = await c.match(k);
    try {
      if (!deja) return await reseau;
      // Koneksyon twò dousman: apre 4 segonn, sèvi kopi ki nan telefon nan
      e.waitUntil(reseau.catch(() => {}));
      const r = await Promise.race([reseau, new Promise(ok => setTimeout(() => ok(deja), 4000))]);
      return r.status >= 500 ? deja : r;
    } catch (err) {
      if (deja) return deja;
      if (req.mode === 'navigate') return new Response(HORS_LIGNE, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      return Response.error();
    }
  })());
});
