/* Zouti moun nan deja louvri yo mache san entènèt.
   Paj: rezo a anvan, men apre 1,5 segonn kopi ki nan telefòn nan parèt.
   /assets/: kopi a touswit, epi mizajou an dèyè. ?v= la (scripts/version.js) fè yon nouvo vèsyon parèt touswit. */
const CACHE = 'jenez-v3';
const BASE = ['/', '/assets/images/logo.svg', '/assets/images/icon-192.png?v=2'];
const HORS_LIGNE = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Hors ligne</title><style>body{display:grid;place-content:center;min-height:90vh;margin:0;padding:24px;text-align:center;font-family:system-ui,sans-serif;color:#111214;background:#FAFAFA}a{display:inline-block;margin-top:16px;padding:14px 22px;border-radius:10px;background:#111214;color:#fff;text-decoration:none}</style></head><body><h1>Pas de connexion</h1><p>Les outils que vous avez déjà ouverts fonctionnent sans internet.<br>Celui-ci doit être ouvert une première fois en ligne.</p><p><a href="/">Voir l'accueil</a></p></body></html>`;

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('jenez-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));

/** /tools/x.html?modele=y ak /tools/x se menm paj la */
const cle = url => url.pathname.startsWith('/assets/') ? url.href : url.origin + url.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '');

/** Sere yon fichye epi retire ansyen vèsyon l yo */
async function sere(c, k, r) {
  await c.put(k, r);
  if (!k.includes('/assets/')) return;
  const chemen = new URL(k).pathname;
  for (const q of await c.keys()) if (q.url !== k && new URL(q.url).pathname === chemen) await c.delete(q);
}

const exclu = url => /^\/(api|b)\//.test(url.pathname) || /^\/bio(\.html)?$/.test(url.pathname) || url.pathname === '/sw.js';

/** Fichye premye paj la, ki te chaje anvan service worker sa a */
self.addEventListener('message', e => {
  if (!Array.isArray(e.data)) return;
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(e.data.map(async u => {
    const url = new URL(u);
    if (url.origin !== location.origin || exclu(url) || url.pathname.startsWith('/cdn-cgi/')) return;
    const k = cle(url);
    if (await c.match(k)) return;
    const r = await fetch(k);
    if (r.ok && !r.redirected) await sere(c, k, r);
  }).map(p => p.catch(() => {})))));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;

  if (url.origin !== location.origin || exclu(url) || url.pathname.startsWith('/cdn-cgi/') || req.headers.has('range')) return;

  e.respondWith((async () => {
    const c = await caches.open(CACHE), k = cle(url);
    const reseau = fetch(req).then(r => {
      if (r.ok && r.type === 'basic' && !r.redirected) e.waitUntil(sere(c, k, r.clone()));
      return r;
    });
    reseau.catch(() => {});
    const deja = await c.match(k);
    if (deja) e.waitUntil(reseau.catch(() => {}));
    if (deja && k.includes('/assets/')) return deja;
    try {
      if (!deja) return await reseau;
      const r = await Promise.race([reseau, new Promise(ok => setTimeout(() => ok(deja), 1500))]);
      return r.status >= 500 ? deja : r;
    } catch (err) {
      const sekou = deja || await c.match(k, { ignoreSearch: true });
      if (sekou) return sekou;
      if (req.mode === 'navigate') return new Response(HORS_LIGNE, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      return Response.error();
    }
  })());
});
