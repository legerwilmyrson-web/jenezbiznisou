/* ============================================
   JENEZBIZNISSOU — pdf-pages.js
   Zouti ki travay sou yon sèl PDF: ouvri l, montre paj yo, bay rezilta a.
   Tout bagay fèt nan navigatè a: okenn fichye pa voye.
   Bezwen vendor/pdf.min.js (afichaj). pdf-lib ak JSZip selon zouti a.
   ============================================ */
'use strict';

const PDF_CDN = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/';

/** Louvri yon PDF pou afichaj. isEvalSupported:false obligatwa (CVE-2024-4367). */
function ouvrirPdfJs(octets) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/assets/js/vendor/pdf.worker.min.js';
  return pdfjsLib.getDocument({
    data: octets.slice(0), isEvalSupported: false,
    cMapUrl: PDF_CDN + 'cmaps/', cMapPacked: true, standardFontDataUrl: PDF_CDN + 'standard_fonts/'
  }).promise;
}

/** Desine yon paj nan yon nouvo canvas. echelle: 1 = 72 dpi */
async function rendrePage(pdf, numero, echelle, tour = 0) {
  const page = await pdf.getPage(numero);
  let vue = page.getViewport({ scale: echelle, rotation: (page.rotate + tour) % 360 });
  const MAX = 16e6; // iPhone pa kreye canvas pi gwo pase sa
  if (vue.width * vue.height > MAX) {
    vue = page.getViewport({ scale: echelle * Math.sqrt(MAX / (vue.width * vue.height)), rotation: (page.rotate + tour) % 360 });
  }
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.floor(vue.width));
  c.height = Math.max(1, Math.floor(vue.height));
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: x, viewport: vue }).promise;
  page.cleanup();
  return c;
}

/** "1-3, 5" => [1,2,3,5]. Bay null si tèks la pa bon. */
function lirePlage(texte, total) {
  const pages = new Set();
  for (const bout of texte.split(/[,;]/).map(b => b.trim()).filter(Boolean)) {
    const m = bout.match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
    if (!m) return null;
    const a = Number(m[1]), b = Number(m[2] || m[1]);
    if (a < 1 || b < a || b > total) return null;
    for (let i = a; i <= b; i++) pages.add(i);
  }
  return [...pages].sort((x, y) => x - y);
}

function ecrirePlage(pages) {
  const bouts = [];
  for (const p of pages) {
    const d = bouts[bouts.length - 1];
    if (d && d[1] === p - 1) d[1] = p; else bouts.push([p, p]);
  }
  return bouts.map(([a, b]) => a === b ? a : a + '-' + b).join(', ');
}

/**
 * Paj la jan moun nan wè l (apre wotasyon ak koupe).
 * point(x, y): x depi agoch, y depi anba => kote sa ye nan PDF la.
 */
function vuePage(page) {
  const { x, y, width: w, height: h } = page.getCropBox();
  const angle = ((page.getRotation().angle % 360) + 360) % 360;
  const couche = angle === 90 || angle === 270;
  return {
    angle, largeur: couche ? h : w, hauteur: couche ? w : h,
    point(vx, vy) {
      if (angle === 90) return { x: x + w - vy, y: y + vx };
      if (angle === 180) return { x: x + w - vx, y: y + h - vy };
      if (angle === 270) return { x: x + vy, y: y + h - vx };
      return { x: x + vx, y: y + vy };
    }
  };
}

const enPdf = async doc => new Blob([await doc.save({ updateFieldAppearances: false })], { type: 'application/pdf' });

/** Erè ki gen yon mesaj pou moun nan */
class ErreurPdf extends Error {}

/**
 * @param {Object}   o
 * @param {string}   o.toolName
 * @param {string}   [o.grille]   'choisir' (klike pou chwazi) | 'organiser' (vire, deplase, retire) | absan
 * @param {boolean}  [o.toutChoisi]  tout paj chwazi lè PDF la louvri
 * @param {Function} [o.surOuverture] async (ctx)
 * @param {Function} [o.surFermeture] ()
 * @param {Function} o.creer      async (ctx, avancer) => { fichiers: [{ blob, nom }], info, zip? }
 */
function initPdfPages(o) {
  const $ = id => document.getElementById(id);
  let ctx = null, occupe = false, sortie = null, zipUrl = null, oeil = null;

  function effacerResultat() {
    if (zipUrl) URL.revokeObjectURL(zipUrl);
    zipUrl = sortie = null;
    $('pdf-result').classList.add('hidden');
  }

  function etat(texte = '') { $('status').textContent = texte; }

  function verrou(v) {
    occupe = v;
    $('btn-build').disabled = v || !ctx || (o.grille === 'choisir' && !ctx.choix.size) || (o.grille === 'organiser' && !ctx.ordre.length);
    $('btn-reset').disabled = v;
  }

  async function ouvrir(fichiers) {
    if (occupe) return;
    const fichier = [...fichiers].find(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
    if (!fichier) return showToast('Choisissez un fichier PDF.', 'error');
    const noms = o.pdfLib === false ? ['pdfjsLib'] : ['pdfjsLib', 'PDFLib'];
    if (noms.some(n => !window[n])) {
      verrou(true);
      $('work-area').classList.remove('hidden');
      $('outil').classList.add('hidden');
      etat('Préparation de l\'outil…');
      const pare = (await Promise.all(noms.map(chargerModule))).every(Boolean);
      verrou(false);
      if (!pare) {
        fermer();
        return showToast('Le module PDF n\'a pas pu charger. Vérifiez votre connexion, puis réessayez.', 'error', 5000);
      }
    }
    fermer();
    $('work-area').classList.remove('hidden');
    $('outil').classList.add('hidden');
    etat('Ouverture du PDF…');
    verrou(true);
    try {
      const octets = await fichier.arrayBuffer();
      const pdf = await ouvrirPdfJs(octets);
      ctx = { fichier, octets, pdf, total: pdf.numPages, nom: fichier.name.replace(/\.pdf$/i, '').slice(0, 80) || 'document', choix: new Set(), ordre: [] };
      ctx.charger = async () => {
        try { return await PDFLib.PDFDocument.load(ctx.octets); }
        catch (e) { throw new ErreurPdf(/encrypt/i.test(e.message) ? 'Ce PDF est protégé contre les modifications. Demandez une version libre à son auteur.' : 'Ce PDF est abîmé. Enregistrez-le de nouveau, puis réessayez.'); }
      };
      ctx.effacerResultat = effacerResultat;
      if (o.pdfLib !== false) await ctx.charger(); // pito n di l kounye a pase nan fen travay la
      for (let i = 1; i <= ctx.total; i++) {
        if (o.toutChoisi) ctx.choix.add(i);
        ctx.ordre.push({ n: i, tour: 0 });
      }
      $('fichier-nom').textContent = fichier.name;
      $('fichier-info').textContent = `${ctx.total} page${ctx.total > 1 ? 's' : ''} · ${pdfTaille(fichier.size)}`;
      $('outil').classList.remove('hidden');
      if (o.grille) dessinerGrille();
      if (o.surOuverture) await o.surOuverture(ctx);
      etat();
      $('work-area').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      const message = e instanceof ErreurPdf ? e.message
        : e.name === 'PasswordException' ? 'Ce PDF est protégé par un mot de passe.' : 'Ce fichier ne s\'ouvre pas. Vérifiez que c\'est bien un PDF.';
      fermer();
      showToast(message, 'error', 6000);
    }
    verrou(false);
  }

  function fermer() {
    effacerResultat();
    if (oeil) oeil.disconnect();
    if (ctx) {
      ctx.pdf.destroy();
      ctx = null;
      if (o.surFermeture) o.surFermeture();
    }
    if (o.grille) $('pages').textContent = '';
    $('work-area').classList.add('hidden');
    etat();
  }

  /* ─── Ti foto paj yo: youn apre lòt, sèlman lè yo parèt sou ekran an ─── */

  function dessinerGrille() {
    const actuel = ctx;
    let file = Promise.resolve();
    if (oeil) oeil.disconnect();
    oeil = new IntersectionObserver(entrees => entrees.forEach(en => {
      if (!en.isIntersecting) return;
      oeil.unobserve(en.target);
      const cadre = en.target;
      file = file.then(async () => {
        if (ctx !== actuel) return;
        const p = await actuel.pdf.getPage(Number(cadre.dataset.n));
        const v = p.getViewport({ scale: 1 });
        const c = await rendrePage(actuel.pdf, Number(cadre.dataset.n), 260 / Math.max(v.width, v.height));
        cadre.replaceChildren(c);
      }).catch(() => { cadre.textContent = 'Aperçu impossible'; });
    }), { rootMargin: '300px' });

    $('pages').replaceChildren(...ctx.ordre.map(p => {
      const li = document.createElement('li');
      li.className = 'page-case';
      const cadre = document.createElement('div');
      cadre.className = 'page-image';
      cadre.dataset.n = p.n;
      p.li = li;
      p.cadre = cadre;
      if (o.grille === 'choisir') {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'page-choix';
        const num = document.createElement('span');
        num.textContent = 'Page ' + p.n;
        b.append(cadre, num);
        b.addEventListener('click', () => {
          if (occupe) return;
          ctx.choix.has(p.n) ? ctx.choix.delete(p.n) : ctx.choix.add(p.n);
          majChoix();
        });
        p.bouton = b;
        li.append(b);
      } else {
        const num = document.createElement('span');
        num.className = 'page-num';
        const actions = document.createElement('div');
        actions.className = 'page-actions';
        const bouton = (texte, aria, faire) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'row-btn';
          b.textContent = texte;
          b.setAttribute('aria-label', aria + ' la page ' + p.n);
          b.addEventListener('click', () => { if (!occupe) { faire(); effacerResultat(); majOrdre(); b.focus(); } });
          actions.append(b);
          return b;
        };
        const deplacer = d => { const i = ctx.ordre.indexOf(p); ctx.ordre.splice(i, 1); ctx.ordre.splice(i + d, 0, p); };
        p.avant = bouton('←', 'Avancer', () => deplacer(-1));
        p.apres = bouton('→', 'Reculer', () => deplacer(1));
        bouton('↻', 'Tourner', () => { p.tour = (p.tour + 90) % 360; });
        bouton('×', 'Retirer', () => { ctx.retirees.push(p); ctx.ordre.splice(ctx.ordre.indexOf(p), 1); });
        li.append(cadre, num, actions);
      }
      return li;
    }));
    ctx.retirees = [];
    ctx.ordre.forEach(p => oeil.observe(p.cadre));
    if (o.grille === 'choisir') majChoix(); else majOrdre();
  }

  function majChoix(depuisChamp) {
    effacerResultat();
    ctx.ordre.forEach(p => p.bouton.setAttribute('aria-pressed', ctx.choix.has(p.n)));
    const n = ctx.choix.size;
    if (!depuisChamp) { $('plage').value = ecrirePlage([...ctx.choix].sort((a, b) => a - b)); $('plage').classList.remove('error'); }
    $('choix-info').textContent = n ? `${n} page${n > 1 ? 's' : ''} choisie${n > 1 ? 's' : ''}` : 'Aucune page choisie';
    verrou(occupe);
  }

  function majOrdre() {
    // Pa retire eleman yo si lòd la pa chanje: sa kenbe fokis la
    ctx.ordre.forEach((p, i) => {
      if ($('pages').children[i] !== p.li) $('pages').insertBefore(p.li, $('pages').children[i] || null);
      p.avant.disabled = i === 0;
      p.apres.disabled = i === ctx.ordre.length - 1;
      p.li.querySelector('.page-num').textContent = `${i + 1}` + (p.n !== i + 1 ? ` (page ${p.n})` : '');
      p.cadre.style.setProperty('--tour', p.tour + 'deg');
    });
    ctx.retirees.forEach(p => p.li.remove());
    $('btn-annuler').disabled = !ctx.retirees.length;
    verrou(occupe);
  }

  if (o.grille === 'choisir') {
    $('plage').addEventListener('input', () => {
      const pages = lirePlage($('plage').value, ctx.total);
      $('plage').classList.toggle('error', !pages);
      ctx.choix = new Set(pages || []);
      majChoix(true);
      if (!pages) $('choix-info').textContent = `Écrivez par exemple 1-3, 5. Ce PDF a ${ctx.total} page${ctx.total > 1 ? 's' : ''}.`;
    });
    $('btn-tout').addEventListener('click', () => { ctx.ordre.forEach(p => ctx.choix.add(p.n)); majChoix(); });
    $('btn-rien').addEventListener('click', () => { ctx.choix.clear(); majChoix(); });
  }
  if (o.grille === 'organiser') {
    $('btn-tourner').addEventListener('click', () => { ctx.ordre.forEach(p => { p.tour = (p.tour + 90) % 360; }); effacerResultat(); majOrdre(); });
    $('btn-annuler').addEventListener('click', () => {
      const p = ctx.retirees.pop();
      const i = ctx.ordre.findIndex(q => q.n > p.n);
      ctx.ordre.splice(i < 0 ? ctx.ordre.length : i, 0, p);
      effacerResultat();
      majOrdre();
    });
  }

  /* ─── Rezilta ─── */

  $('btn-build').addEventListener('click', async () => {
    if (occupe || !ctx) return;
    effacerResultat();
    verrou(true);
    etat('Préparation…');
    try {
      const r = await o.creer(ctx, (n, total) => etat(`Page ${n} / ${total}`));
      let blob = r.fichiers[0].blob, nom = r.fichiers[0].nom;
      if (r.fichiers.length > 1) {
        const zip = new JSZip();
        r.fichiers.forEach(f => zip.file(f.nom, f.blob));
        blob = await zip.generateAsync({ type: 'blob' });
        nom = r.zip;
      }
      sortie = { blob, nom, fichiers: r.fichiers };
      zipUrl = URL.createObjectURL(blob);
      $('pdf-info').textContent = `${r.info} · ${pdfTaille(blob.size)}`;
      const partage = aPartager();
      $('btn-share').classList.toggle('hidden', !(navigator.canShare && navigator.canShare({ files: partage })));
      $('pdf-result').classList.remove('hidden');
      $('pdf-result').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      trackEvent('tool_used', { tool_name: o.toolName });
    } catch (e) {
      if (!(e instanceof ErreurPdf)) console.error(e);
      showToast(e instanceof ErreurPdf ? e.message : 'Le travail n\'a pas pu finir. Essayez avec un PDF plus petit.', 'error', 6000);
    }
    etat();
    verrou(false);
  });

  // Plizyè imaj ale youn pa youn sou WhatsApp; yon zip pa itil sou telefòn
  function aPartager() {
    const l = sortie.fichiers.length <= 10 ? sortie.fichiers : [sortie];
    return l.map(f => new File([f.blob], f.nom, { type: f.blob.type }));
  }

  $('btn-download').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = zipUrl;
    a.download = sortie.nom;
    document.body.appendChild(a);
    a.click();
    a.remove();
  });
  $('btn-share').addEventListener('click', async () => {
    try { await navigator.share({ files: aPartager() }); }
    catch (e) { if (e.name !== 'AbortError') showToast('Partage impossible. Utilisez le téléchargement.', 'error'); }
  });
  $('btn-reset').addEventListener('click', fermer);
  $('file-input').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; ouvrir(f); });
  ['dragover', 'dragleave', 'drop'].forEach(type => $('drop-zone').addEventListener(type, e => {
    e.preventDefault();
    $('drop-zone').classList.toggle('dragover', type === 'dragover');
    if (type === 'drop') ouvrir(e.dataTransfer.files);
  }));
  document.querySelectorAll('[data-pdf-option]').forEach(el => el.addEventListener('input', effacerResultat));
}

function pdfTaille(octets) {
  if (octets < 1024 * 1024) return Math.max(1, Math.round(octets / 1024)) + ' Ko';
  return (octets / 1024 / 1024).toFixed(1).replace('.', ',') + ' Mo';
}

/**
 * Filigran ak nimewo: menm fonksyon an sèvi pou apèsi a ak pou vrè PDF la.
 * marquer(page, index, total, police) desine sou yon paj.
 */
function initPdfMarque({ toolName, suffixe, pageApercu, verifier, marquer }) {
  let apercu = null, minuterie, tour = 0;

  async function police(doc) { return doc.embedFont(PDFLib.StandardFonts.HelveticaBold); }

  async function actualiser(ctx) {
    const moi = ++tour;
    try {
      const index = pageApercu ? pageApercu(ctx.total) : 0;
      const doc = await PDFLib.PDFDocument.create();
      const [p] = await doc.copyPages(apercu, [index]);
      doc.addPage(p);
      marquer(p, index, ctx.total, await police(doc));
      const pdf = await ouvrirPdfJs((await doc.save()).buffer);
      const v = (await pdf.getPage(1)).getViewport({ scale: 1 });
      const c = await rendrePage(pdf, 1, 900 / Math.max(v.width, v.height));
      pdf.destroy();
      if (moi === tour) document.getElementById('apercu').replaceChildren(c);
    } catch (e) {
      if (moi === tour) showToast(e instanceof ErreurPdf ? e.message : 'Aperçu impossible.', 'error', 5000);
    }
  }

  let courant = null;
  document.querySelectorAll('[data-pdf-option]').forEach(el => el.addEventListener('input', () => {
    clearTimeout(minuterie);
    if (courant) minuterie = setTimeout(() => courant && actualiser(courant), 250);
  }));

  initPdfPages({
    toolName,
    async surOuverture(ctx) { courant = ctx; apercu = await ctx.charger(); await actualiser(ctx); },
    surFermeture() { courant = apercu = null; tour++; document.getElementById('apercu').textContent = ''; },
    async creer(ctx) {
      if (verifier) verifier();
      const doc = await ctx.charger();
      const f = await police(doc);
      doc.getPages().forEach((p, i) => marquer(p, i, ctx.total, f));
      return { fichiers: [{ blob: await enPdf(doc), nom: ctx.nom + suffixe + '.pdf' }], info: `${ctx.total} page${ctx.total > 1 ? 's' : ''}` };
    }
  });
}

/** Helvetica nan PDF la konnen lèt latin sèlman (aksan yo bon, emoji non) */
function verifierTexte(texte, police) {
  try { police.encodeText(texte); }
  catch { throw new ErreurPdf('Retirez les emojis et les caractères spéciaux du texte.'); }
}
