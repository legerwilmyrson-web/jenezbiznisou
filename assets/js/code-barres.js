/* Kòd ba ak etikèt. Tout mezi yo an milimèt; menm desen an sèvi pou apèsi, SVG, PNG ak PDF. */
const PT = 25.4 / 72;
const LETTER = [215.9, 279.4], A4 = [210, 297];

/* Fèy yo: maj = (paj - etikèt - espas) / 2. Woulo: yon etikèt pa paj. */
const FORMATS = {
  'letter-30': { page: LETTER, l: 66.675, h: 25.4, col: 3, lig: 10, ex: 3.175 },
  'a4-21':     { page: A4, l: 63.5, h: 38.1, col: 3, lig: 7, ex: 2.5 },
  'a4-65':     { page: A4, l: 38.1, h: 21.2, col: 5, lig: 13, ex: 2.5 },
  'r-50-30':   { l: 50, h: 30, rouleau: true },
  'r-58-40':   { l: 58, h: 40, rouleau: true },
  'r-40-30':   { l: 40, h: 30, rouleau: true }
};
Object.values(FORMATS).forEach(f => {
  if (f.rouleau) Object.assign(f, { page: [f.l, f.h], col: 1, lig: 1, ex: 0 });
  f.gauche = (f.page[0] - f.col * f.l - (f.col - 1) * f.ex) / 2;
  f.haut = (f.page[1] - f.lig * f.h) / 2;
  f.parPage = f.col * f.lig;
});

/** Dènye chif EAN / UPC: 3 ak 1 altène apati dwat */
function chiffreControle(corps) {
  const s = [...corps].reverse().reduce((t, c, i) => t + c * (i % 2 ? 1 : 3), 0);
  return (10 - s % 10) % 10;
}

/** Nimewo entèn: UPC-A ki kòmanse ak 4, prefiks rezève pou itilizasyon nan yon sèl konpayi (se pa yon nimewo GS1) */
const interne = n => { const corps = '4' + String(n).padStart(10, '0'); return corps + chiffreControle(corps); };
const estInterne = code => /^4\d{11}$/.test(code);

/** Desen magazen: ki ba ki desann, ak kote chak chif ale (an modil, apati premye ba a) */
function dessinCommerce(a) {
  const c = [...a.texte], bloc = (chiffres, depart) => chiffres.map((t, i) => ({ t, m: depart + 7 * i + 3.5 }));
  if (a.type === 'EAN-8') return { longs: [[0, 3], [31, 36], [64, 67]], chiffres: [...bloc(c.slice(0, 4), 3), ...bloc(c.slice(4), 36)] };
  if (a.type === 'EAN-13') return { longs: [[0, 3], [45, 50], [92, 95]], chiffres: [{ t: c[0], m: -6 }, ...bloc(c.slice(1, 7), 3), ...bloc(c.slice(7), 50)] };
  // UPC-A: premye ak dènye chif yo deyò, pi piti; ba pa yo desann tou
  return { longs: [[0, 10], [45, 50], [85, 95]], chiffres: [{ t: c[0], m: -5.5, petit: true }, ...bloc(c.slice(1, 6), 10), ...bloc(c.slice(6, 11), 50), { t: c[11], m: 100.5, petit: true }] };
}

/** Bay { type, valeur, texte } oswa { erreur } */
function analyserCode(brut) {
  const code = brut.trim();
  if (/^\d[.,]?\d*E\+\d+$/i.test(code)) return { erreur: 'Excel a raccourci ce numéro. Mettez la colonne en format Texte, puis copiez à nouveau.' };
  // Yon ISBN ekri ak tirè; yon kòd entèn ak tirè rete jan li ye
  const chiffres = code.replace(/^97[89]-[\d-]+$/.test(code) ? /-/g : /\s/g, '');
  if (/^\d+$/.test(chiffres)) {
    const n = chiffres.length, juste = chiffreControle(chiffres.slice(0, -1));
    const valide = juste === +chiffres.slice(-1);
    if (n === 13 || n === 12) {
      if (!valide) return { erreur: `Vérifiez le numéro : le dernier chiffre devrait être ${juste}.` };
      return n === 13 ? { type: 'EAN-13', valeur: chiffres, texte: chiffres } : { type: 'UPC-A', valeur: '0' + chiffres, texte: chiffres };
    }
    if (n === 8 && valide) return { type: 'EAN-8', valeur: chiffres, texte: chiffres };
  }
  if (!/^[\x20-\x7E]+$/.test(code)) return { erreur: 'Utilisez des lettres sans accent, des chiffres et des tirets.' };
  if (code.length > 24) return { erreur: 'Code trop long : 24 caractères au maximum.' };
  return { type: 'Code 128', valeur: code, texte: code };
}

/** Yon seri 0 ak 1: 1 = ba nwa */
function modules(a) {
  const o = {};
  JsBarcode(o, a.valeur, { format: { 'EAN-13': 'EAN13', 'UPC-A': 'EAN13', 'EAN-8': 'EAN8' }[a.type] || 'CODE128', flat: true });
  return o.encodings.flat(3).map(e => e.data).join('');
}

const mesureur = document.createElement('canvas').getContext('2d');
function largeur(texte, pt, gras) {
  mesureur.font = `${gras ? 'bold ' : ''}100px Arial, Helvetica, sans-serif`;
  return mesureur.measureText(texte).width / 100 * pt * PT;
}
function couper(texte, max, pt, gras) {
  if (largeur(texte, pt, gras) <= max) return texte;
  let t = texte;
  while (t && largeur(t + '…', pt, gras) > max) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}
function enLignes(texte, max, pt, gras, nb) {
  const mots = texte.split(/\s+/), lignes = [''];
  for (let i = 0; i < mots.length; i++) {
    const essai = (lignes[lignes.length - 1] + ' ' + mots[i]).trim();
    if (largeur(essai, pt, gras) <= max || !lignes[lignes.length - 1]) lignes[lignes.length - 1] = essai;
    else if (lignes.length < nb) lignes.push(mots[i]);
    else { lignes[lignes.length - 1] += ' ' + mots.slice(i).join(' '); break; }
  }
  return lignes.map(l => couper(l, max, pt, gras));
}

/** Font PDF la pa gen emoji ni alfabè azyatik: retire yo nan apèsi a tou, pou papye a pa bay sipriz */
const imprimable = t => [...t.normalize('NFC')].filter(c => c <= '\u00ff' || '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ'.includes(c)).join('').replace(/\s+/g, ' ').trim();

/** Espas blan obligatwa, 2 bò yo ansanm, an modil */
const silenceDe = a => a.type === 'EAN-8' ? 14 : a.type === 'Code 128' ? 20 : 22;

/** Kòd ba a sèl, nan gwosè nòmal (yon ba = 0,33 mm), pou mete sou yon anbalaj */
function composerSeul(code) {
  const a = window.JsBarcode ? analyserCode(code) : {};
  const l = a.valeur ? (modules(a).length + silenceDe(a)) * 0.33 + 1 : 40;
  const f = { l: +l.toFixed(2), h: 28 };
  return { e: composer({ nom: '', prix: '', code }, f, ''), f };
}

/** Mete yon etikèt sou papye: { barres: chemen SVG an mm, textes: [{t, x, y, pt, gras}], x: lajè yon ba } oswa { erreur } */
function composer(p, f, boutique) {
  if (!window.JsBarcode) return { erreur: 'Le module de code-barres n\'a pas pu charger. Vérifiez la connexion et rechargez la page.' };
  p = { ...p, nom: imprimable(p.nom), prix: imprimable(p.prix) };
  boutique = imprimable(boutique);
  const a = analyserCode(p.code);
  if (a.erreur) return a;
  const bits = modules(a), silence = silenceDe(a);
  const total = bits.length + silence, dispo = f.l - 1;
  let x = Math.min(a.type === 'Code 128' ? 0.38 : 0.36, dispo / total);
  // Enprimant tèmik 203 dpi: yon pwen = 0,125 mm; ba yo dwe tonbe sou pwen antye
  if (f.rouleau) x = Math.floor(x / 0.125 + 1e-6) * 0.125;
  if (x < (f.rouleau ? 0.25 : 0.264) - 1e-6) return { erreur: 'Code trop long pour cette étiquette. Raccourcissez-le ou prenez une étiquette plus large.' };

  const petit = f.h < 25, grand = f.h >= 35, max = f.l - 4, textes = [];
  const haut = [], bas = [];
  if (boutique && !petit) haut.push({ t: couper(boutique, max, 6.5), pt: 6.5 });
  if (p.nom) enLignes(p.nom, max, petit ? 7 : grand ? 10 : 8.5, true, grand ? 2 : 1).forEach(t => haut.push({ t, pt: petit ? 7 : grand ? 10 : 8.5, gras: true }));
  const commerce = a.type === 'Code 128' ? null : dessinCommerce(a);
  // Chif yo: 5,3 modil lajè, konsa yo rete anba pwòp ba yo
  const corps = 9.5 * x, sousBarres = commerce ? corps * 0.72 + x : 0;
  if (!commerce) bas.push({ t: a.texte, pt: petit ? 6.5 : 7.5 });
  if (p.prix) bas.push({ t: couper(p.prix, max, petit ? 9 : grand ? 15 : 11, true), pt: petit ? 9 : grand ? 15 : 11, gras: true });
  const hl = t => t.pt * PT * 1.18, somme = l => l.reduce((s, t) => s + hl(t), 0);
  const marge = petit ? 1.2 : 1.8, reste = f.h - 2 * marge - somme(haut) - somme(bas) - sousBarres - 1;
  const hb = Math.min(reste, 20);
  let y = marge + (reste - hb) / 2;
  const poser = t => { textes.push({ ...t, x: f.l / 2, y: y + t.pt * PT * 0.92 }); y += hl(t); };
  haut.forEach(poser);
  y += 0.5;
  let gauche = (f.l - bits.length * x) / 2;
  if (f.rouleau) gauche = Math.round(gauche / 0.125) * 0.125;
  const n = v => +v.toFixed(4);
  const barres = [...bits.matchAll(/1+/g)].map(m => {
    const long = commerce && commerce.longs.some(([d, f]) => m.index >= d && m.index < f);
    return `M${n(gauche + m.index * x)} ${n(y)}h${n(m[0].length * x)}v${n(hb + (long ? 5 * x : 0))}h${n(-m[0].length * x)}z`;
  }).join('');
  y += hb;
  if (commerce) {
    y += sousBarres;
    commerce.chiffres.forEach(c => textes.push({ t: c.t, x: gauche + c.m * x, y, pt: corps * (c.petit ? 0.8 : 1) / PT }));
  }
  y += 0.5;
  bas.forEach(poser);
  return { barres, textes, type: a.type, x };
}

function etiquetteSvg(e, f) {
  const textes = e.textes.map(t => `<text x="${t.x.toFixed(2)}" y="${t.y.toFixed(2)}" font-size="${(t.pt * PT).toFixed(3)}"${t.gras ? ' font-weight="700"' : ''}>${escapeHtml(t.t)}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f.l}mm" height="${f.h}mm" viewBox="0 0 ${f.l} ${f.h}"><rect width="100%" height="100%" fill="#fff"/><path d="${e.barres}" fill="#000" shape-rendering="crispEdges"/><g font-family="Arial, Helvetica, sans-serif" text-anchor="middle" fill="#000">${textes}</g></svg>`;
}

/** etiquettes: [{ e, nombre }] */
async function etiquettesPdf(etiquettes, f, { debut = 1, dx = 0, dy = 0, coupe = false } = {}) {
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const doc = await PDFDocument.create();
  const normal = await doc.embedFont(StandardFonts.Helvetica), gras = await doc.embedFont(StandardFonts.HelveticaBold);
  const permis = new Set(normal.getCharacterSet()), noir = rgb(0, 0, 0), mm = 1 / PT;
  const propre = t => [...t.normalize('NFC')].map(c => permis.has(c.codePointAt(0)) ? c : /\s/.test(c) ? ' ' : '').join('');
  let i = f.rouleau ? 0 : debut - 1, page = null;
  for (const { e, nombre } of etiquettes) {
    const textes = e.textes.map(t => {
      const police = t.gras ? gras : normal, texte = propre(t.t);
      return { ...t, texte, police, demi: police.widthOfTextAtSize(texte, t.pt) / 2 };
    });
    for (let k = 0; k < nombre; k++, i++) {
      const place = i % f.parPage;
      if (!page || place === 0) page = doc.addPage([f.page[0] * mm, f.page[1] * mm]);
      const ox = f.gauche + (place % f.col) * (f.l + f.ex) + dx, oy = f.haut + Math.floor(place / f.col) * f.h + dy;
      const Y = v => (f.page[1] - oy - v) * mm;
      if (coupe && !f.rouleau) page.drawRectangle({ x: ox * mm, y: Y(f.h), width: f.l * mm, height: f.h * mm, borderWidth: 0.4, borderColor: rgb(.7, .7, .7) });
      page.drawSvgPath(e.barres, { x: ox * mm, y: Y(0), scale: mm, color: noir, borderWidth: 0 });
      textes.forEach(t => page.drawText(t.texte, { x: (ox + t.x) * mm - t.demi, y: Y(t.y), size: t.pt, font: t.police, color: noir }));
    }
  }
  return doc.save();
}

/* ── Paj la ── */
document.addEventListener('DOMContentLoaded', () => {
  const $ = id => document.getElementById(id);
  const CLE = 'etiquettes', MAX_PRODUITS = 200, MAX_ETIQUETTES = 3000;
  /** "1 000" ak "1,000" vle di mil */
  const quantite = v => Math.min(1000, Math.max(1, parseInt(String(v).replace(/\s/g, '').replace(/[,.](?=\d{3}(\D|$))/g, ''), 10) || 1));
  /** Selil CSV: gimè yo, ak ="0360..." */
  const cellule = c => { c = c.trim(); if (/^".*"$/.test(c)) c = c.slice(1, -1).replace(/""/g, '"'); return (/^="(.*)"$/.exec(c) || [0, c])[1].trim(); };
  const vide = () => ({ nom: '', prix: '', code: '', nombre: 1 });
  let produits = [vide()], suivant = 100001, vu = 0;

  function garder() {
    try { localStorage.setItem(CLE, JSON.stringify({ produits, suivant, format: $('format').value, boutique: $('boutique').value, monnaie: $('monnaie').value, seul: $('seul').checked })); } catch (e) { /* navigasyon prive */ }
  }

  function prixAffiche(brut) {
    const t = brut.trim(), m = $('monnaie').value;
    if (!t) return '';
    const serre = t.replace(/\s/g, '');
    const net = (/^0[,.]/.test(serre) ? serre : serre.replace(/[,.](?=\d{3}(\D|$))/g, '')).replace(',', '.');
    if (!/^\d+(\.\d{1,2})?$/.test(net)) return t;
    const [e, d] = net.split('.');
    const nombre = e.replace(/\B(?=(\d{3})+$)/g, ' ') + (d ? ',' + d.padEnd(2, '0') : '');
    return m === '$' ? '$' + nombre : (nombre + ' ' + m).trim();
  }

  const rempli = p => p.nom.trim() || p.code.trim() || p.prix.trim();
  const composerProduit = p => composer($('seul').checked ? { nom: '', prix: '', code: p.code } : { nom: p.nom.trim(), prix: prixAffiche(p.prix), code: p.code }, FORMATS[$('format').value], $('seul').checked ? '' : $('boutique').value.trim());

  function numeroter(p) {
    if (p.code.trim() || !rempli(p)) return false;
    while (produits.some(q => [interne(suivant), String(suivant)].includes(q.code.trim()))) suivant++;
    p.code = interne(suivant++);
    return true;
  }

  function erreurDe(p) {
    if (!rempli(p) || !p.code.trim()) return '';
    const e = composerProduit(p);
    if (e.erreur) return e.erreur;
    if (produits.some(q => q !== p && q.code.trim() === p.code.trim() && q.nom.trim() !== p.nom.trim())) return 'Ce code est déjà utilisé pour un autre produit.';
    return '';
  }

  function apercu() {
    const f = FORMATS[$('format').value];
    const p = produits[vu] && rempli(produits[vu]) ? produits[vu] : produits.find(rempli);
    const exemple = { nom: 'Nom du produit', prix: '500', code: interne(100001) };
    const e = composerProduit(p ? { ...p, code: p.code.trim() || interne(suivant) } : exemple);
    $('apercu').innerHTML = e.erreur ? '' : etiquetteSvg(e, f);
    $('apercu').classList.toggle('exemple', !p);
    $('apercu-type').textContent = e.erreur || (p ? `${estInterne(p.code.trim() || interne(suivant)) ? 'Numéro interne (UPC-A)' : e.type}, ${String(f.l).replace('.', ',')} × ${String(f.h).replace('.', ',')} mm` : 'Exemple');
    const nb = produits.filter(rempli).reduce((s, p) => s + p.nombre, 0);
    const pages = nb ? Math.ceil((nb + (f.rouleau ? 0 : debut() - 1)) / f.parPage) : 0;
    $('total').textContent = nb ? `${nb} étiquette${nb > 1 ? 's' : ''}${f.rouleau ? '' : `, ${pages} page${pages > 1 ? 's' : ''}`}` : '';
    $('reglages-feuille').classList.toggle('hidden', !!f.rouleau);
    document.querySelectorAll('.produit').forEach((li, i) => {
      const err = erreurDe(produits[i]);
      li.querySelector('.produit-erreur').textContent = err;
      li.querySelector('[data-c=code]').classList.toggle('error', !!err);
    });
  }

  const debut = () => Math.min(FORMATS[$('format').value].parPage, Math.max(1, parseInt($('debut').value, 10) || 1));

  function dessiner(focus) {
    $('produits').replaceChildren(...produits.map((p, i) => {
      const li = document.createElement('li');
      li.className = 'produit';
      li.innerHTML = `<label class="p-nom">Produit<input class="form-input" data-c="nom" type="text" maxlength="80" placeholder="Ex : Savon au vétiver"></label>
        <label>Prix<input class="form-input" data-c="prix" type="text" inputmode="decimal" maxlength="16" placeholder="Ex : 250"></label>
        <label>Code<input class="form-input" data-c="code" type="text" maxlength="30" autocapitalize="none" autocomplete="off" placeholder="Automatique"></label>
        <label>Étiquettes<input class="form-input" data-c="nombre" type="number" min="1" max="1000" inputmode="numeric"></label>
        <button type="button" class="p-retirer" aria-label="Retirer le produit ${i + 1}">×</button><p class="produit-erreur" role="alert"></p>`;
      li.querySelectorAll('[data-c]').forEach(input => {
        const c = input.dataset.c;
        input.value = p[c];
        input.addEventListener('focus', () => { if (vu !== i) { vu = i; apercu(); } if (c === 'code') setTimeout(() => input.select()); });
        input.addEventListener('input', () => { p[c] = c === 'nombre' ? quantite(input.value) : input.value; garder(); apercu(); });
        input.addEventListener('change', () => {
          if (c === 'nombre') input.value = p.nombre;
          if (numeroter(p)) li.querySelector('[data-c=code]').value = p.code;
          garder(); apercu();
        });
      });
      li.querySelector('.p-retirer').addEventListener('click', () => {
        produits.splice(i, 1);
        if (!produits.length) produits = [vide()];
        vu = 0; garder(); dessiner();
      });
      return li;
    }));
    apercu();
    if (focus !== undefined) $('produits').children[focus].querySelector('input').focus();
  }

  $('ajouter').addEventListener('click', () => {
    if (produits.length >= MAX_PRODUITS) return showToast(`${MAX_PRODUITS} produits au maximum par liste.`, 'error');
    produits.push(vide()); vu = produits.length - 1; garder(); dessiner(vu);
  });

  $('importer').addEventListener('click', () => {
    clearErrors($('collage'));
    const lignes = $('liste').value.split(/\r?\n/).filter(l => l.trim()).map(l => l.split(l.includes('\t') ? '\t' : ';').map(cellule));
    if (lignes.length && /^(nom|produit|article)s?$/i.test(lignes[0][0])) lignes.shift();
    if (!lignes.length) return showInputError($('liste'), 'Collez au moins une ligne.');
    const garde = produits.filter(rempli);
    let zeros = 0;
    if (garde.length + lignes.length > MAX_PRODUITS) return showInputError($('liste'), `${MAX_PRODUITS} produits au maximum par liste.`);
    produits = [...garde, ...lignes.map(([nom = '', prix = '', code = '', nombre = '']) => {
      // Excel retire premye 0 yon UPC
      if (/^\d{11}$/.test(code) && chiffreControle(code.slice(0, -1)) === +code.slice(-1)) { code = '0' + code; zeros++; }
      return { nom: nom.slice(0, 80), prix: prix.slice(0, 16), code: code.slice(0, 30), nombre: quantite(nombre) };
    })];
    produits.forEach(numeroter);
    $('liste').value = ''; $('collage').open = false; vu = garde.length;
    garder(); dessiner();
    showToast(`${lignes.length} produit${lignes.length > 1 ? 's ajoutés' : ' ajouté'}.${zeros ? ` Zéro remis au début de ${zeros} code${zeros > 1 ? 's' : ''} UPC.` : ''}`, 'success', zeros ? 6000 : 3000);
  });

  $('vider').addEventListener('click', () => {
    if (produits.some(rempli) && !confirm('Effacer tous les produits de cette liste ?')) return;
    produits = [vide()]; vu = 0; garder(); dessiner();
  });

  ['format', 'boutique', 'monnaie', 'debut', 'seul'].forEach(id => $(id).addEventListener('input', () => { garder(); apercu(); }));

  $('debut').addEventListener('change', () => { $('debut').value = debut(); });

  /** Tout pwodui yo pare, oswa null ak yon mesaj */
  function prets() {
    if (!window.JsBarcode) { showToast('Le module de code-barres n\'a pas pu charger. Rechargez la page.', 'error'); return null; }
    const liste = produits.filter(rempli);
    if (!liste.length) { showToast('Ajoutez au moins un produit.', 'error'); $('produits').querySelector('input').focus(); return null; }
    if (liste.map(numeroter).some(Boolean)) { garder(); dessiner(); }
    const mauvais = produits.findIndex(p => erreurDe(p));
    if (mauvais >= 0) {
      showToast('Corrigez le code signalé en rouge.', 'error');
      $('produits').children[mauvais].querySelector('[data-c=code]').focus();
      return null;
    }
    return liste;
  }

  function telecharger(blob, nom) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nom;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  $('btn-pdf').addEventListener('click', async () => {
    const liste = prets();
    if (!liste) return;
    $('btn-pdf').disabled = true;
    const pare = await chargerModule('PDFLib');
    $('btn-pdf').disabled = false;
    if (!pare) return showToast('Le module PDF n\'a pas pu charger. Vérifiez la connexion, puis réessayez.', 'error');
    if (liste.reduce((s, p) => s + p.nombre, 0) > MAX_ETIQUETTES) return showToast(`${MAX_ETIQUETTES} étiquettes au maximum par PDF. Faites-le en plusieurs fois.`, 'error', 5000);
    const mm = id => Math.min(10, Math.max(-10, parseFloat($(id).value.replace(',', '.')) || 0));
    $('btn-pdf').disabled = true;
    try {
      const octets = await etiquettesPdf(liste.map(p => ({ e: composerProduit(p), nombre: p.nombre })), FORMATS[$('format').value], { debut: debut(), dx: mm('dx'), dy: mm('dy'), coupe: $('coupe').checked });
      telecharger(new Blob([octets], { type: 'application/pdf' }), 'etiquettes.pdf');
      showToast('PDF prêt. Imprimez-le à 100 %, sans ajuster à la page.', 'success', 6000);
      trackEvent('tool_used', { tool_name: 'code_barres', format: $('format').value });
    } catch (e) { showToast('Le PDF n\'a pas pu être créé.', 'error'); }
    $('btn-pdf').disabled = false;
  });

  const choisi = () => { if (!prets()) return null; const p = rempli(produits[vu] || vide()) ? produits[vu] : produits.find(rempli); const { e, f } = composerSeul(p.code); return { p, f, svg: etiquetteSvg(e, f) }; };
  const nomFichier = p => 'code-barres-' + p.code.trim().replace(/[^\w-]+/g, '-');

  $('btn-svg').addEventListener('click', () => { const c = choisi(); if (c) { telecharger(new Blob([c.svg], { type: 'image/svg+xml' }), nomFichier(c.p) + '.svg'); trackEvent('tool_used', { tool_name: 'code_barres', format: 'svg' }); } });

  $('btn-png').addEventListener('click', () => {
    const c = choisi();
    if (!c) return;
    // 600 dpi: ase pou yon enprimè
    const f = c.f, img = new Image(), url = URL.createObjectURL(new Blob([c.svg], { type: 'image/svg+xml' }));
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(f.l * 600 / 25.4); canvas.height = Math.round(f.h * 600 / 25.4);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob(b => telecharger(b, nomFichier(c.p) + '.png'), 'image/png');
      trackEvent('tool_used', { tool_name: 'code_barres', format: 'png' });
    };
    img.src = url;
  });

  $('btn-csv').addEventListener('click', () => {
    const liste = prets();
    if (!liste) return;
    // Yon fòmil Excel pa dwe egzekite; ="..." kenbe tout chif nimewo yo
    const cel = t => '"' + (/^[=+\-@\t]/.test(t) ? "'" : '') + t.replace(/"/g, '""') + '"';
    const lignes = liste.map(p => [cel(p.nom.trim()), cel(p.prix.trim()), /^\d+$/.test(p.code.trim()) ? `"=""${p.code.trim()}"""` : cel(p.code.trim()), p.nombre].join(';'));
    telecharger(new Blob(['\ufeffNom;Prix;Code;Quantité\r\n' + lignes.join('\r\n')], { type: 'text/csv;charset=utf-8' }), 'produits-codes-barres.csv');
  });

  try {
    const d = JSON.parse(localStorage.getItem(CLE));
    if (d && Array.isArray(d.produits)) {
      produits = d.produits.slice(0, MAX_PRODUITS).map(p => ({ nom: String(p.nom || ''), prix: String(p.prix || ''), code: String(p.code || ''), nombre: quantite(p.nombre) }));
      if (!produits.length) produits = [vide()];
      suivant = Math.max(100001, parseInt(d.suivant, 10) || 0);
      if (FORMATS[d.format]) $('format').value = d.format;
      $('boutique').value = String(d.boutique || '');
      $('seul').checked = !!d.seul;
      if ([...$('monnaie').options].some(o => o.value === d.monnaie)) $('monnaie').value = d.monnaie;
    }
  } catch (e) { /* done kase */ }
  dessiner();
});
