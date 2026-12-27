/* Fòm "app" sou telefon ak tablèt: ba anba, fèy, dènye zouti yo, enstalasyon. Style yo nan assets/css/app.css. */
(() => {
  const CLE = 'outils-recents', FERMEE = 'app-carte-fermee';
  const lire = (cle, defaut) => { try { return JSON.parse(localStorage.getItem(cle)) ?? defaut; } catch (e) { return defaut; } };
  /** Lis zouti resan yo; yon valè kase konte kòm vid */
  const recents = () => { const l = lire(CLE, []); return Array.isArray(l) ? l.filter(r => r && typeof r.n === 'string' && /^\/tools\/[\w/-]+$/.test(r.u)) : []; };
  const garder = (cle, valeur) => { try { localStorage.setItem(cle, JSON.stringify(valeur)); } catch (e) { /* navigasyon prive */ } };
  const suivre = nom => window.trackEvent && trackEvent(nom);
  const icone = d => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const CATEGORIES = {
    finance: ['Finance', '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'],
    documents: ['Documents', '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/><path d="M9 13h7M9 17h4"/>'],
    pdf: ['PDF', '<path d="M4 4h7v7H4zM13 13h7v7h-7z"/><path d="M15 4h5v5M9 20H4v-5"/>'],
    startup: ['Startup', '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5.9 1.200.9 2.100h5.200c0-.9.3-1.600.9-2.100A6 6 0 0 0 12 3z"/>'],
    digital: ['Digital', '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z"/><path d="M14 14h2v2M20 14v2h-2M14 20h2M18 18v2h2"/>'],
    ia: ['IA', '<path d="M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800z"/><path d="M19 16v4M17 18h4"/>']
  };

  const installee = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) && !/FBAN|FBAV|Instagram/.test(navigator.userAgent);
  let invite = null, montrerCarte = () => {};

  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e; montrerCarte(); });
  window.addEventListener('appinstalled', () => { invite = null; document.querySelector('.app-carte')?.remove(); suivre('app_installed'); });
  const installable = () => !installee && (invite || ios);

  if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
    .then(() => navigator.serviceWorker.ready)
    // Premye vizit: paj sa a te chaje anvan service worker la, donk voye lis fichye l yo ba li
    .then(r => { if (!navigator.serviceWorker.controller) r.active.postMessage([location.href, ...performance.getEntriesByType('resource').map(e => e.name)]); })
    .catch(() => {}));

  // Skrip sa a "defer": paj la deja li, pa bezwen tann lòt modil yo pou montre ba a
  (() => {
    const accueil = !!document.querySelector('main.accueil');
    const barre = document.querySelector('.navbar .container');
    if (!barre) return;

    /* ── Fèy ── */
    const feuille = document.createElement('dialog');
    feuille.className = 'app-feuille';
    feuille.setAttribute('aria-labelledby', 'app-feuille-titre');
    document.body.append(feuille);
    feuille.addEventListener('click', e => { const r = feuille.getBoundingClientRect(), dehors = e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right; if ((e.target === feuille && dehors) || e.target.closest('[data-fermer], a')) feuille.close(); });
    function ouvrir(titre, contenu) {
      feuille.innerHTML = `<div class="app-tete"><h2 id="app-feuille-titre">${titre}</h2><button type="button" class="app-rond" data-fermer aria-label="Fermer">${icone('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>${contenu}`;
      if (!feuille.open) feuille.showModal();
    }

    async function installer() {
      if (invite) {
        if (feuille.open) feuille.close();
        const e = invite; invite = null;
        e.prompt();
        await e.userChoice;
        document.querySelector('.app-carte')?.remove();
        return;
      }
      ouvrir('Installer l\'application', `<ol class="app-etapes"><li>Touchez le bouton <strong>Partager</strong> de votre navigateur.</li><li>Choisissez <strong>Sur l'écran d'accueil</strong>.</li><li>Touchez <strong>Ajouter</strong>.</li></ol>`);
    }

    /* ── Ba anlè ── */
    const partager = document.createElement('button');
    partager.type = 'button'; partager.className = 'app-rond app-partager'; partager.setAttribute('aria-label', 'Partager cette page');
    partager.innerHTML = icone('<circle cx="18" cy="5" r="2.500"/><circle cx="6" cy="12" r="2.500"/><circle cx="18" cy="19" r="2.500"/><path d="M8.300 10.800l7.400-4.400M8.300 13.200l7.400 4.400"/>');
    partager.addEventListener('click', () => {
      const url = document.querySelector('link[rel=canonical]')?.href || location.origin + location.pathname;
      if (navigator.share) navigator.share({ title: document.title.split(' | ')[0], url }).catch(() => {});
      else copyToClipboard(url);
    });
    barre.append(partager);

    const fil = document.querySelector('.breadcrumb [aria-current]');
    if (fil) {
      const nom = fil.textContent.trim(), categorie = location.pathname.match(/^\/tools\/([a-z]+)\//)?.[1];
      const parent = [...document.querySelectorAll('.breadcrumb a')].pop()?.getAttribute('href') || '/';
      const retour = document.createElement('a');
      retour.className = 'app-rond app-retour'; retour.href = parent; retour.setAttribute('aria-label', 'Retour');
      retour.innerHTML = icone('<path d="M15 5l-7 7 7 7"/>');
      retour.addEventListener('click', e => { if (document.referrer.startsWith(location.origin + '/') && history.length > 1) { e.preventDefault(); history.back(); } });
      const titre = document.createElement('span');
      titre.className = 'app-titre'; titre.textContent = nom; titre.setAttribute('aria-hidden', 'true');
      barre.prepend(retour, titre);
      if (categorie) {
        // Lyen kategori a di si se yon zouti PDF (yo nan dosye documents)
        const u = location.pathname.replace(/\.html$/, ''), c = parent.split('#')[1] || categorie;
        garder(CLE, [{ u, n: nom, c }, ...recents().filter(r => r.u !== u)].slice(0, 8));
      }
    }

    /* ── Ba anba ── */
    const nav = document.createElement('nav');
    nav.className = 'app-nav'; nav.setAttribute('aria-label', 'Navigation de l\'application');
    nav.innerHTML = `<a href="/"${accueil ? ' aria-current="page"' : ''}><span>${icone('<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>')}</span>Accueil</a>
      <a href="/#recherche" data-a="recherche"><span>${icone('<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>')}</span>Rechercher</a>
      <button type="button" data-a="categories"><span>${icone('<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500"/>')}</span>Catégories</button>
      <button type="button" data-a="recents"><span>${icone('<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>')}</span>Récents</button>`;
    document.body.append(nav);

    const champ = accueil && document.getElementById('recherche');
    function chercher() { scrollTo(0, 0); champ.focus({ preventScroll: true }); }
    if (champ && location.hash === '#recherche') chercher();

    nav.addEventListener('click', e => {
      const a = e.target.closest('a, button'); if (!a) return;
      if (accueil && a.getAttribute('href') === '/') {
        e.preventDefault();
        if (champ.value) { champ.value = ''; champ.dispatchEvent(new Event('input')); }
        history.replaceState(null, '', '/'); scrollTo(0, 0);
      } else if (a.dataset.a === 'recherche' && champ) { e.preventDefault(); chercher(); }
      else if (a.dataset.a === 'categories') {
        ouvrir('Catégories', `<div class="app-cats">${Object.entries(CATEGORIES).map(([c, [n, d]]) => `<a href="/#${c}"><span class="app-tuile" data-c="${c}">${icone(d)}</span>${n}</a>`).join('')}</div><a class="btn btn-ghost" href="/guide">Guide d\'utilisation</a>${installable() ? '<button type="button" class="btn btn-primary" data-installer>Installer l\'application</button>' : ''}`);
        feuille.querySelector('[data-installer]')?.addEventListener('click', installer);
      } else if (a.dataset.a === 'recents') {
        const liste = recents();
        ouvrir('Outils récents', liste.length
          ? `<div class="app-liste">${liste.map(r => { const c = CATEGORIES[r.c] ? r.c : 'documents'; return `<a href="${r.u}"><span class="app-tuile" data-c="${c}">${icone(CATEGORIES[c][1])}</span>${escapeHtml(r.n)}</a>`; }).join('')}</div>`
          : '<p class="app-vide">Les outils que vous ouvrez apparaîtront ici.</p>');
      }
    });
    // Sou dakèy la, yon lyen kategori dwe retire rechèch la, sinon seksyon an ka kache
    if (champ) feuille.addEventListener('click', e => { if (e.target.closest('.app-cats a') && champ.value) { champ.value = ''; champ.dispatchEvent(new Event('input')); } });

    /* ── Kat enstalasyon sou dakèy la ── */
    montrerCarte = () => {
      if (!accueil || !installable() || lire(FERMEE, false) || document.querySelector('.app-carte')) return;
      const carte = document.createElement('div');
      carte.className = 'app-carte hors-recherche';
      carte.innerHTML = `<img src="/assets/images/icon-192.png" alt="" width="44" height="44"><p><strong>Ajoutez l'app</strong>Ouvrez vos outils depuis votre écran.</p><button type="button" class="btn">Installer</button><button type="button" class="app-rond" aria-label="Masquer">${icone('<path d="M7 7l10 10M17 7L7 17"/>')}</button>`;
      const [oui, non] = carte.querySelectorAll('button');
      oui.addEventListener('click', installer);
      non.addEventListener('click', () => { garder(FERMEE, true); carte.remove(); });
      document.querySelector('.hero .container').append(carte);
    };
    montrerCarte();
  })();
})();
