/* ============================================
   JENEZBIZNISSOU — worker/bio.js
   Paj lyen bio: /b/<nom> (paj piblik) ak /api/bio (kreye, modifye, efase)
   Depo KV "BIO": "page:<nom>" = paj la, "signalement:<nom>" = dènye siyalman an
   Rès sit la se fichye estatik: li pa pase isit la.
   ============================================ */

const MAX_CORPS = 120_000;   // bytes, foto a ladan l
const MAX_PHOTO = 60_000;    // bytes apre dekodaj
const NOM = /^(?=.{3,30}$)[a-z0-9]+(-[a-z0-9]+)*$/;
const CLE = /^[0-9a-f]{48}$/;

// Non sit la oswa sèvis lajan: pou pèsòn pa fè yon fo paj "moncash" sou domèn nan
const RESERVES = /^(admin|api|contact|support|aide|jenez.*|redprint.*|kolonih.*|.*(moncash|natcash|unibank|sogebank|capital-?bank|paypal|zelle|cash-?app|western-?union|moneygram|whatsapp|facebook|instagram|tiktok|google).*)$/;

const RESEAUX = [
  ['whatsapp', /(^|\.)(wa\.me|whatsapp\.com)$/], ['facebook', /(^|\.)(facebook\.com|fb\.com|fb\.me)$/],
  ['instagram', /(^|\.)instagram\.com$/], ['tiktok', /(^|\.)tiktok\.com$/],
  ['youtube', /(^|\.)(youtube\.com|youtu\.be)$/], ['telegram', /(^|\.)(t\.me|telegram\.me)$/],
  ['linkedin', /(^|\.)linkedin\.com$/], ['x', /(^|\.)(x\.com|twitter\.com)$/]
];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const morceaux = url.pathname.split('/').filter(Boolean);
    try {
      if (morceaux[0] === 'b') return await pagePublique(request, env, url, morceaux);
      if (morceaux[0] === 'api') return await api(request, env, url, morceaux);
    } catch (e) {
      if (e instanceof Refus) return json({ erreur: e.message }, e.statut);
      console.error('bio', e && e.message);
      return morceaux[0] === 'api'
        ? json({ erreur: 'Enregistrement impossible pour le moment. Réessayez plus tard.' }, 503)
        : html(message('Page indisponible', 'Réessayez dans quelques minutes.'), 503);
    }
    return env.ASSETS.fetch(request);
  }
};

class Refus extends Error {
  constructor(message, statut = 400) { super(message); this.statut = statut; }
}

/* ─── API ─────────────────────────────────── */

async function api(request, env, url, [, ressource, nom, reste]) {
  if (ressource !== 'bio' || reste) throw new Refus('Adresse inconnue.', 404);
  // Sèl paj sit la ka rele API a nan yon navigatè
  const origine = request.headers.get('Origin');
  if (origine && origine !== url.origin) throw new Refus('Origine refusée.', 403);

  if (request.method === 'POST' && !nom) {
    await limiter(request, env.LIMITE_ECRITURE);
    const corps = await lireCorps(request);
    const choisi = String(corps.nom || '');
    if (!NOM.test(choisi)) throw new Refus('Adresse invalide : 3 à 30 lettres minuscules, chiffres ou tirets.');
    if (RESERVES.test(choisi) || RESERVES.test(choisi.replace(/-/g, ''))) throw new Refus('Cette adresse est réservée. Choisissez-en une autre.', 409);
    const page = valider(corps);
    page.photo = corps.photo ? validerPhoto(corps.photo) : null;
    if (await env.BIO.get('page:' + choisi) !== null) throw new Refus('Cette adresse est déjà prise. Choisissez-en une autre.', 409);
    const cle = [...crypto.getRandomValues(new Uint8Array(24))].map(o => o.toString(16).padStart(2, '0')).join('');
    page.cle = await empreinte(cle);
    page.cree = page.modifie = new Date().toISOString();
    await env.BIO.put('page:' + choisi, JSON.stringify(page));
    return json({ nom: choisi, cle }, 201);
  }

  if (!nom || !NOM.test(nom)) throw new Refus('Adresse inconnue.', 404);
  if (!['GET', 'PUT', 'DELETE'].includes(request.method)) throw new Refus('Méthode refusée.', 405);
  await limiter(request, request.method === 'GET' ? env.LIMITE_LECTURE : env.LIMITE_ECRITURE);
  const ancienne = await autoriser(request, env, nom);

  if (request.method === 'GET') {
    const { nomProfil, bio, liens, photo } = ancienne;
    return json({ nomProfil, bio, liens, photo });
  }
  if (request.method === 'DELETE') {
    await env.BIO.delete('page:' + nom);
    return json({ efface: true });
  }
  const corps = await lireCorps(request);
  const page = valider(corps);
  // photo absan = kenbe ansyen an; null = retire l
  page.photo = corps.photo === undefined ? ancienne.photo : corps.photo ? validerPhoto(corps.photo) : null;
  page.cle = ancienne.cle;
  page.cree = ancienne.cree;
  page.modifie = new Date().toISOString();
  await env.BIO.put('page:' + nom, JSON.stringify(page));
  return json({ nom });
}

async function limiter(request, limite) {
  const { success } = await limite.limit({ key: request.headers.get('CF-Connecting-IP') || 'inconnu' });
  if (!success) throw new Refus('Trop de demandes. Attendez une minute.', 429);
}

async function autoriser(request, env, nom) {
  const cle = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  const page = CLE.test(cle) ? await env.BIO.get('page:' + nom, 'json') : null;
  // Menm repons si paj la pa egziste oswa si kle a pa bon
  if (!page || page.cle !== await empreinte(cle)) throw new Refus('Lien de modification invalide, ou page supprimée.', 403);
  return page;
}

async function empreinte(texte) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texte));
  return [...new Uint8Array(h)].map(o => o.toString(16).padStart(2, '0')).join('');
}

async function lireCorps(request) {
  if (!/^application\/json/i.test(request.headers.get('Content-Type') || '')) throw new Refus('Format refusé.', 415);
  if (!(Number(request.headers.get('Content-Length')) <= MAX_CORPS)) throw new Refus('Page trop lourde.', 413);
  const texte = await request.text();
  if (texte.length > MAX_CORPS) throw new Refus('Page trop lourde.', 413);
  let corps;
  try { corps = JSON.parse(texte); } catch { corps = null; }
  if (!corps || typeof corps !== 'object' || Array.isArray(corps)) throw new Refus('Format refusé.');
  return corps;
}

const ligne = v => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, ' ').trim() : '';

function valider(corps) {
  const nomProfil = ligne(corps.nomProfil), bio = ligne(corps.bio);
  if (!nomProfil) throw new Refus('Entrez un nom de profil.');
  if (nomProfil.length > 60) throw new Refus('Nom trop long : 60 caractères au plus.');
  if (bio.length > 160) throw new Refus('Bio trop longue : 160 caractères au plus.');
  if (!Array.isArray(corps.liens) || !corps.liens.length) throw new Refus('Ajoutez au moins un lien.');
  if (corps.liens.length > 15) throw new Refus('15 liens au plus.');
  const liens = corps.liens.map(l => {
    const label = ligne(l && l.label), adresse = ligne(l && l.url);
    if (!label || label.length > 60) throw new Refus('Chaque lien a besoin d\'un nom de 60 caractères au plus.');
    let u = null;
    try { u = new URL(adresse); } catch { /* adrès ki pa bon */ }
    if (!u || adresse.length > 500 || !['http:', 'https:', 'mailto:', 'tel:'].includes(u.protocol) || u.username || u.password) {
      throw new Refus('Lien invalide : ' + label);
    }
    return { label, url: u.href };
  });
  return { nomProfil, bio, liens };
}

/** Foto a rive an JPEG base64 (navigatè a koupe l epi redui l deja) */
function validerPhoto(photo) {
  if (typeof photo !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(photo)) throw new Refus('Photo invalide.');
  let o;
  try { o = atob(photo); } catch { throw new Refus('Photo invalide.'); }
  if (o.length > MAX_PHOTO) throw new Refus('Photo trop lourde.', 413);
  if (!o.startsWith('\xff\xd8\xff')) throw new Refus('Photo invalide.');
  return photo;
}

/* ─── Paj piblik ──────────────────────────── */

async function pagePublique(request, env, url, [, nom, action, reste]) {
  const introuvable = () => html(message('Cette page n\'existe pas', 'Le lien est incomplet, ou la page a été supprimée.'), 404);
  if (!nom || !NOM.test(nom) || reste) return introuvable();
  const page = await env.BIO.get('page:' + nom, 'json');
  if (!page) return introuvable();

  if (action === 'photo.jpg' && page.photo) {
    return new Response(Uint8Array.from(atob(page.photo), c => c.charCodeAt(0)), {
      headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' }
    });
  }
  if (action === 'signaler' && request.method === 'POST') {
    const origine = request.headers.get('Origin');
    if (origine && origine !== url.origin) return html(message('Demande refusée', 'Ouvrez la page et réessayez.'), 403);
    const { success } = await env.LIMITE_ECRITURE.limit({ key: request.headers.get('CF-Connecting-IP') || 'inconnu' });
    if (!success) return html(message('Trop de demandes', 'Attendez une minute, puis réessayez.'), 429);
    // Yon sèl kle pa paj: yon moun pa ka ranpli depo a ak siyalman
    await env.BIO.put('signalement:' + nom, new Date().toISOString());
    return html(message('Merci', 'Nous allons examiner cette page.'));
  }
  if (action) return introuvable();
  if (request.method !== 'GET' && request.method !== 'HEAD') return html(message('Demande refusée', ''), 405);
  return html(profil(nom, page, url.origin));
}

const ech = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function reseau(adresse) {
  const u = new URL(adresse);
  const trouve = /^https?:$/.test(u.protocol) && RESEAUX.find(([, hote]) => hote.test(u.hostname));
  return trouve ? trouve[0] : null;
}

function profil(nom, page, origine) {
  const base = `${origine}/b/${nom}`;
  const version = Date.parse(page.modifie);
  const photo = page.photo
    ? `<img class="avatar" src="/b/${nom}/photo.jpg?v=${version}" width="96" height="96" alt="">`
    : `<div class="avatar" aria-hidden="true">${ech([...page.nomProfil][0].toUpperCase())}</div>`;
  const liens = page.liens.map(l => {
    const r = reseau(l.url);
    return `<a class="lien" href="${ech(l.url)}" target="_blank" rel="noopener nofollow ugc">${r ? `<img src="/assets/images/reseaux/${r}.svg" width="24" height="24" alt="">` : ''}<span>${ech(l.label)}</span></a>`;
  }).join('\n');
  return gabarit(ech(page.nomProfil), `
<meta name="description" content="${ech(page.bio || page.nomProfil)}">
<meta property="og:type" content="profile">
<meta property="og:title" content="${ech(page.nomProfil)}">
<meta property="og:description" content="${ech(page.bio)}">
<meta property="og:url" content="${base}">${page.photo ? `
<meta property="og:image" content="${base}/photo.jpg?v=${version}">` : ''}`, `
${photo}
<h1>${ech(page.nomProfil)}</h1>
${page.bio ? `<p class="bio">${ech(page.bio)}</p>` : ''}
<nav class="liens" aria-label="Liens">
${liens}
</nav>
<footer>
<a href="/tools/digital/generateur-linktree">Créer ma page de liens</a>
<details><summary>Signaler cette page</summary>
<form method="post" action="/b/${nom}/signaler"><p>Arnaque, faux compte ou contenu interdit ?</p><button>Envoyer le signalement</button></form>
</details>
</footer>`);
}

const message = (titre, texte) => gabarit(ech(titre), '', `<h1>${ech(titre)}</h1><p class="bio">${ech(texte)}</p><a class="lien" href="/"><span>Aller à l'accueil</span></a>`);

function gabarit(titre, tete, corps) {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titre}</title>${tete}
<meta name="robots" content="noindex">
<link rel="stylesheet" href="/assets/css/bio.css">
</head>
<body>
<main>${corps}</main>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700&display=swap">
</body>
</html>`;
}

function html(corps, statut = 200) {
  return new Response(corps, {
    status: statut,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
    }
  });
}

function json(donnees, statut = 200) {
  return new Response(JSON.stringify(donnees), {
    status: statut,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
  });
}
