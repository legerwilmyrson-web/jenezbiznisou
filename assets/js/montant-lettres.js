/* ============================================
   JENEZBIZNISSOU — montant-lettres.js
   Montan an lèt (fransè) — itilize pa "Montant en lettres" ak "Facture Proforma"
   ============================================ */
'use strict';

const DEVISES_LETTRES = {
  HTG: { un: 'gourde', plusieurs: 'gourdes', cent: 'centime', feminin: true },
  USD: { un: 'dollar américain', plusieurs: 'dollars américains', cent: 'cent' },
  EUR: { un: 'euro', plusieurs: 'euros', cent: 'centime' },
  CAD: { un: 'dollar canadien', plusieurs: 'dollars canadiens', cent: 'cent' }
};
const MONTANT_MAX_CENTIMES = 99999999999999; // 999 999 999 999,99

/** Nonb antye (0 a 999 999 999 999) an lèt, maskilen */
function nombreEnLettres(n) {
  const U = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze',
    'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
  const D = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];

  // accord: "quatre-vingts" ak "cents" pran s, sof devan "mille"
  const sous100 = (x, accord) => {
    if (x < 20) return U[x];
    const d = Math.floor(x / 10), u = x % 10;
    if (d === 7) return u === 1 ? 'soixante et onze' : 'soixante-' + U[10 + u];
    if (d === 8) return u ? 'quatre-vingt-' + U[u] : 'quatre-vingt' + (accord ? 's' : '');
    if (d === 9) return 'quatre-vingt-' + U[10 + u];
    return D[d] + (u === 0 ? '' : u === 1 ? ' et un' : '-' + U[u]);
  };
  const sous1000 = (x, accord) => {
    const c = Math.floor(x / 100), r = x % 100;
    const mots = [];
    if (c === 1) mots.push('cent');
    if (c > 1) mots.push(U[c] + ' cent' + (r === 0 && accord ? 's' : ''));
    if (r) mots.push(sous100(r, accord));
    return mots.join(' ');
  };

  if (n === 0) return U[0];
  const milliards = Math.floor(n / 1e9), millions = Math.floor(n / 1e6) % 1000;
  const milliers = Math.floor(n / 1000) % 1000, reste = n % 1000;
  const mots = [];
  if (milliards) mots.push(sous1000(milliards, true) + ' milliard' + (milliards > 1 ? 's' : ''));
  if (millions) mots.push(sous1000(millions, true) + ' million' + (millions > 1 ? 's' : ''));
  if (milliers) mots.push(milliers === 1 ? 'mille' : sous1000(milliers, false) + ' mille');
  if (reste) mots.push(sous1000(reste, true));
  return mots.join(' ');
}

/** Montan an santim (antye) ak deviz li, an lèt */
function montantEnLettres(centimes, devise) {
  const d = DEVISES_LETTRES[devise];
  const entier = Math.floor(centimes / 100), cts = centimes % 100;
  let mots = nombreEnLettres(entier);
  if (d.feminin && entier % 1000) mots = mots.replace(/un$/, 'une'); // vingt et une gourdes
  const nom = entier >= 2 ? d.plusieurs : d.un;
  const rond = entier >= 1e6 && entier % 1e6 === 0; // un million DE gourdes / D'euros
  let texte = mots + (rond ? (/^e/.test(nom) ? " d'" : ' de ') : ' ') + nom;
  if (cts) texte += ' et ' + nombreEnLettres(cts) + ' ' + d.cent + (cts > 1 ? 's' : '');
  return texte;
}

/**
 * Li yon montan moun nan tape: "1 500,50", "1,500.50", "1.500", "1500"
 * @returns {number|null} santim, oswa null si li pa valid
 */
function lireMontant(saisie) {
  let s = String(saisie).replace(/[\s\u00a0\u202f]/g, '');
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const seps = s.match(/[.,]/g) || [];
  if (seps.length) {
    const dernier = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
    const apres = s.length - dernier - 1;
    const melange = new Set(seps).size > 1;
    // Yon sèl kalite separatè ak 3 chif apre l (oswa ki repete) = milye
    const decimal = melange || (seps.length === 1 && apres !== 3);
    if (decimal) {
      if (apres > 2) return null;
      s = s.slice(0, dernier).replace(/[.,]/g, '') + '.' + s.slice(dernier + 1);
    } else s = s.replace(/[.,]/g, '');
  }
  const [e, c = ''] = s.split('.');
  const total = Number(e) * 100 + Number(c.padEnd(2, '0'));
  return total <= MONTANT_MAX_CENTIMES ? total : null;
}

/** Montan pou dokiman: "12 500 HTG", "12 500,50 USD" */
function formatMontant(n, devise) {
  const v = Math.round(n * 100) / 100;
  return v.toLocaleString('fr-FR', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })
    + (devise ? ' ' + devise : '');
}

/** Fraz "Arrêté... à la somme de" pou yon dokiman; vid si montan an 0 oswa twò gwo */
function phraseMontant(debut, n, devise) {
  const centimes = Math.round(n * 100);
  if (!(centimes > 0) || centimes > MONTANT_MAX_CENTIMES) return '';
  return `${debut} ${montantEnLettres(centimes, devise)}.`;
}
