/* Carnet de crédit client. Tout done yo nan localStorage telefòn nan: anyen pa ale sou sèvè, ni nan Analytics.
   Montan yo an santim. Bezwen global.js, montant-lettres.js (lireMontant) ak qr-tools.js (qrPhone). */
'use strict';

const CARNET_CLE = 'jb-carnet-credit';
const DEVISES = ['HTG', 'USD', 'EUR', 'CAD', 'XOF', 'XAF'];

const jourISO = (d = new Date()) => new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** Sa kliyan an dwe (negatif = li gen yon avans) */
const soldeDe = client => client.ops.reduce((s, o) => s + (o.type === 'credit' ? o.montant : -o.montant), 0);

/** Pi ansyen dat ki te dwe peye deja. Peman yo efase pi vye kredi yo an premye. */
function echeanceDe(client) {
  let paye = client.ops.reduce((s, o) => s + (o.type === 'paiement' ? o.montant : 0), 0);
  const credits = client.ops.filter(o => o.type === 'credit').sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  let proche = '';
  for (const c of credits) {
    const reste = c.montant - Math.min(paye, c.montant);
    paye -= c.montant - reste;
    if (reste && c.echeance && (!proche || c.echeance < proche)) proche = c.echeance;
  }
  return proche;
}

/** Verifye yon kopi anvan nou sèvi ak li. Bay null si se pa yon kanè. */
function lireCarnet(texte) {
  let b;
  try { b = JSON.parse(texte); } catch (e) { return null; }
  if (!b || b.type !== 'carnet-credit' || !Array.isArray(b.clients)) return null;
  const mot = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
  const jour = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(new Date(v)) ? v : '';
  let id = 0;
  return {
    type: 'carnet-credit', v: 1,
    boutique: mot(b.boutique, 60),
    devise: DEVISES.includes(b.devise) ? b.devise : 'HTG',
    langue: b.langue === 'ht' ? 'ht' : 'fr',
    copie: jour(b.copie), change: !!b.change,
    clients: b.clients.filter(c => c && mot(c.nom, 60).trim() && Array.isArray(c.ops)).map(c => ({
      id: ++id, nom: mot(c.nom, 60).trim(), tel: mot(c.tel, 20).replace(/\D/g, ''),
      ops: c.ops.filter(o => o && ['credit', 'paiement'].includes(o.type) && Number.isSafeInteger(o.montant) && o.montant > 0 && jour(o.date))
        .map(o => ({ id: ++id, type: o.type, montant: o.montant, date: o.date, note: mot(o.note, 80), echeance: o.type === 'credit' ? jour(o.echeance) : '' }))
    }))
  };
}

document.addEventListener('DOMContentLoaded', () => {
  const $ = id => document.getElementById(id);
  const vide = () => ({ type: 'carnet-credit', v: 1, boutique: '', devise: 'HTG', langue: 'fr', copie: '', change: false, clients: [] });
  let carnet = vide(), ouvert = null, suivi = false, alerte = false;

  const argent = c => formatNumber(c / 100, c % 100 ? 2 : 0) + ' ' + carnet.devise;
  const plat = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const nouvo = () => carnet.clients.reduce((m, c) => c.ops.reduce((n, o) => Math.max(n, o.id), Math.max(m, c.id)), 0) + 1;
  const element = (tag, classe, texte) => {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texte !== undefined) el.textContent = texte;
    return el;
  };

  function garder(change = true) {
    if (change) carnet.change = true;
    try {
      localStorage.setItem(CARNET_CLE, JSON.stringify(carnet));
      return true;
    } catch (e) {
      if (!alerte) showToast('Votre navigateur refuse de garder le carnet. Sauvez une copie avant de fermer la page.', 'error', 8000);
      alerte = true;
      return false;
    }
  }

  function charger() {
    let texte = null;
    try { texte = localStorage.getItem(CARNET_CLE); } catch (e) { /* memwa a fèmen */ }
    carnet = (texte && lireCarnet(texte)) || vide();
  }

  /* ── Lis kliyan yo ── */

  function etat(client) {
    const solde = soldeDe(client), date = solde > 0 ? echeanceDe(client) : '';
    return { client, solde, date, retard: !!date && date < jourISO() };
  }

  function dessiner() {
    const tous = carnet.clients.map(etat), doivent = tous.filter(e => e.solde > 0), retards = doivent.filter(e => e.retard);
    $('carnet').classList.toggle('hidden', !tous.length);
    $('total').textContent = argent(doivent.reduce((s, e) => s + e.solde, 0));
    $('total-info').textContent = !doivent.length ? 'Personne ne vous doit d\'argent.'
      : `${doivent.length} client${doivent.length > 1 ? 's vous doivent' : ' vous doit'} de l'argent`
        + (retards.length ? ` · ${retards.length} en retard (${argent(retards.reduce((s, e) => s + e.solde, 0))})` : '');

    const cherche = plat($('cherche').value);
    const vus = tous.filter(e => !cherche || plat(e.client.nom).includes(cherche) || (/^\d+$/.test(cherche.replace(/\s/g, '')) && e.client.tel.includes(cherche.replace(/\s/g, ''))))
      .sort((a, b) => b.retard - a.retard || b.solde - a.solde || a.client.nom.localeCompare(b.client.nom));
    $('clients').replaceChildren(...vus.map(e => {
      const li = element('li'), b = element('button', 'client');
      b.type = 'button';
      const nom = element('span', 'client-nom', e.client.nom);
      const info = e.solde <= 0 ? (e.solde ? 'Avance' : 'Tout est payé')
        : e.retard ? `En retard depuis le ${dateFr(e.date)}` : e.date ? `À payer le ${dateFr(e.date)}` : 'Sans date de paiement';
      nom.append(element('small', e.retard ? 'retard' : '', info));
      b.append(nom, element('strong', e.solde > 0 ? '' : 'solde-ok', argent(Math.abs(e.solde))));
      b.addEventListener('click', () => ouvrir(e.client.id));
      li.append(b);
      return li;
    }));
    $('aucun').classList.toggle('hidden', !!vus.length || !tous.length);
    $('noms').replaceChildren(...carnet.clients.map(c => { const o = element('option'); o.value = c.nom; return o; }));
    $('zone-recherche').classList.toggle('hidden', tous.length < 6);

    const vieux = !carnet.copie || (new Date(jourISO()) - new Date(carnet.copie)) / 864e5 >= 7;
    $('rappel-copie').classList.toggle('hidden', !(tous.length && carnet.change && vieux));
    $('copie-info').textContent = carnet.copie ? `Dernière copie : ${dateFr(carnet.copie)}.` : 'Aucune copie pour le moment.';
  }

  /* ── Antre yon kredi oswa yon peman ── */

  const type = () => document.querySelector('input[name=type]:checked').value;

  function champs() {
    const credit = type() === 'credit';
    $('groupe-echeance').classList.toggle('hidden', !credit);
    $('btn-ajouter').textContent = credit ? 'Noter le crédit' : 'Noter le paiement';
  }
  document.querySelectorAll('input[name=type]').forEach(r => r.addEventListener('change', champs));

  const trouver = nom => carnet.clients.find(c => plat(c.nom) === plat(nom));

  $('in-client').addEventListener('input', () => {
    const c = trouver($('in-client').value);
    if (c && c.tel) $('in-tel').value = c.tel;
    $('client-info').textContent = c ? `Client connu. Solde actuel : ${argent(soldeDe(c))}` : '';
  });

  $('form-credit').addEventListener('submit', e => {
    e.preventDefault();
    const nom = $('in-client').value.replace(/\s+/g, ' ').trim(), montant = lireMontant($('in-montant').value);
    clearErrors($('form-credit'));
    let bon = true;
    if (!nom) { showInputError($('in-client'), 'Entrez le nom du client'); bon = false; }
    if (!montant) { showInputError($('in-montant'), $('in-montant').value.trim() ? 'Montant non valide. Exemple : 1 500' : 'Entrez un montant'); bon = false; }
    const tel = $('in-tel').value.trim() ? qrPhone($('in-tel').value) : '';
    if ($('in-tel').value.trim() && !/^\d{9,15}$/.test(tel)) { showInputError($('in-tel'), 'Numéro non valide. Exemple : 3712 3456'); bon = false; }
    const credit = type() === 'credit', date = $('in-date').value || jourISO(), echeance = credit ? $('in-echeance').value : '';
    if (echeance && echeance < date) { showInputError($('in-echeance'), 'Cette date est avant celle du crédit'); bon = false; }
    let client = trouver(nom);
    if (bon && !credit && !client) { showInputError($('in-client'), 'Ce client n\'est pas dans le carnet'); bon = false; }
    if (!bon) return $('form-credit').querySelector('.error')?.focus();

    if (!client) { client = { id: nouvo(), nom, tel: '', ops: [] }; carnet.clients.push(client); }
    if (tel) client.tel = tel;
    client.ops.push({ id: nouvo(), type: type(), montant, date, note: $('in-note').value.trim(), echeance });
    const sove = garder();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); // mande navigatè a pa efase kanè a
    ['in-client', 'in-tel', 'in-montant', 'in-note', 'in-echeance'].forEach(id => { $(id).value = ''; });
    $('client-info').textContent = '';
    $('in-date').value = jourISO();
    dessiner();
    if (sove) showToast((credit ? 'Crédit noté.' : 'Paiement noté.') + ` Nouveau solde : ${argent(soldeDe(client))}`, 'success', 4000);
    if (!suivi) trackEvent('tool_used', { tool_name: 'carnet_credit' });
    suivi = true;
  });

  /* ── Fich yon kliyan ── */

  const actuel = () => carnet.clients.find(c => c.id === ouvert);

  function message(client) {
    const { solde, date, retard } = etat(client), b = carnet.boutique.trim();
    if (carnet.langue === 'ht') {
      return `Bonjou ${client.nom}, se yon ti rapèl${b ? ' nan men ' + b : ''} : ou rete ${argent(solde)} pou peye`
        + (date ? (retard ? ` (li te pou ${dateFr(date)})` : ` anvan ${dateFr(date)}`) : '') + '. Mèsi !';
    }
    return `Bonjour ${client.nom}, petit rappel${b ? ' de ' + b : ''} : il vous reste ${argent(solde)} à payer`
      + (date ? (retard ? ` (prévu le ${dateFr(date)})` : ` avant le ${dateFr(date)}`) : '') + '. Merci !';
  }

  function fiche() {
    const c = actuel();
    if (!c) return $('fiche').close();
    const e = etat(c);
    $('fiche-nom').textContent = c.nom;
    $('fiche-solde').textContent = argent(Math.abs(e.solde));
    $('fiche-info').textContent = e.solde > 0 ? (e.date ? (e.retard ? `En retard depuis le ${dateFr(e.date)}` : `À payer le ${dateFr(e.date)}`) : 'Reste à payer') : e.solde ? 'Avance du client' : 'Tout est payé';
    $('fiche-info').classList.toggle('retard', e.retard);
    $('zone-rappel').classList.toggle('hidden', e.solde <= 0);
    $('in-langue').value = carnet.langue;
    $('in-boutique').value = carnet.boutique;
    $('in-message').value = e.solde > 0 ? message(c) : '';
    $('ed-nom').value = c.nom;
    $('ed-tel').value = c.tel;
    const ops = [...c.ops].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    $('historique').replaceChildren(...ops.map(o => {
      const li = element('li', 'op'), credit = o.type === 'credit';
      const quoi = element('span', 'op-quoi', o.note || (credit ? 'Crédit' : 'Paiement'));
      quoi.append(element('small', '', `${credit ? 'Crédit' : 'Paiement'} du ${dateFr(o.date)}${o.echeance ? ` · à payer le ${dateFr(o.echeance)}` : ''}`));
      const x = element('button', '', '×');
      x.type = 'button';
      x.setAttribute('aria-label', `Supprimer : ${credit ? 'crédit' : 'paiement'} de ${argent(o.montant)}`);
      x.addEventListener('click', () => {
        if (!confirm(`Supprimer ce ${credit ? 'crédit' : 'paiement'} de ${argent(o.montant)} ?`)) return;
        c.ops = c.ops.filter(p => p !== o);
        garder(); dessiner(); fiche();
      });
      li.append(quoi, element('span', 'op-montant ' + (credit ? '' : 'solde-ok'), (credit ? '+ ' : '− ') + argent(o.montant)), x);
      return li;
    }));
  }

  function ouvrir(id) {
    ouvert = id;
    fiche();
    $('modifier').open = false;
    if (!$('fiche').open) $('fiche').showModal();
    $('fiche').scrollTop = 0;
  }

  $('fiche-fermer').addEventListener('click', () => $('fiche').close());
  $('fiche').addEventListener('click', e => { if (e.target === $('fiche')) $('fiche').close(); });

  function noter(quoi) {
    const c = actuel();
    $('fiche').close();
    document.querySelector(`input[name=type][value=${quoi}]`).checked = true;
    champs();
    $('in-client').value = c.nom;
    $('in-client').dispatchEvent(new Event('input'));
    $('form-credit').scrollIntoView({ block: 'start' });
    $('in-montant').focus();
  }
  $('btn-paiement').addEventListener('click', () => noter('paiement'));
  $('btn-credit').addEventListener('click', () => noter('credit'));

  $('in-langue').addEventListener('change', () => { carnet.langue = $('in-langue').value; garder(false); $('in-message').value = message(actuel()); });
  $('in-boutique').addEventListener('input', () => { carnet.boutique = $('in-boutique').value.slice(0, 60); garder(false); $('in-message').value = message(actuel()); });

  $('btn-whatsapp').addEventListener('click', () => {
    const c = actuel();
    window.open(`https://wa.me/${c.tel}?text=${encodeURIComponent($('in-message').value)}`, '_blank', 'noopener');
  });

  $('btn-releve').addEventListener('click', e => {
    const c = actuel(), s = soldeDe(c);
    const lignes = [...c.ops].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
      .map(o => `${dateFr(o.date)} · ${o.type === 'credit' ? 'Crédit' : 'Paiement'}${o.note ? ' (' + o.note + ')' : ''} : ${o.type === 'credit' ? '+' : '−'} ${argent(o.montant)}`);
    copyToClipboard([`Relevé de ${c.nom}${carnet.boutique ? ' chez ' + carnet.boutique : ''}, ${dateFr(jourISO())}`, ...lignes, `${s < 0 ? 'Avance' : 'Reste à payer'} : ${argent(Math.abs(s))}`].join('\n'), e.currentTarget);
  });

  $('form-client').addEventListener('submit', e => {
    e.preventDefault();
    clearErrors($('form-client'));
    const c = actuel(), nom = $('ed-nom').value.replace(/\s+/g, ' ').trim(), tel = $('ed-tel').value.trim() ? qrPhone($('ed-tel').value) : '';
    if (!nom) return showInputError($('ed-nom'), 'Entrez le nom du client');
    if (carnet.clients.some(x => x !== c && plat(x.nom) === plat(nom))) return showInputError($('ed-nom'), 'Un autre client porte déjà ce nom');
    if (tel && !/^\d{9,15}$/.test(tel)) return showInputError($('ed-tel'), 'Numéro non valide. Exemple : 3712 3456');
    c.nom = nom; c.tel = tel;
    garder(); dessiner(); fiche();
    $('modifier').open = false;
    showToast('Client modifié.', 'success');
  });

  $('btn-supprimer').addEventListener('click', () => {
    const c = actuel();
    if (!confirm(`Supprimer ${c.nom} et tout son historique ?`)) return;
    carnet.clients = carnet.clients.filter(x => x !== c);
    garder(); dessiner();
    $('fiche').close();
  });

  /* ── Kopi sekirite ── */

  function telecharger(texte, nom, mime) {
    const url = URL.createObjectURL(new Blob([texte], { type: mime })), a = document.createElement('a');
    a.href = url; a.download = nom;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  const copie = () => JSON.stringify({ ...carnet, copie: jourISO(), change: false });
  const nomCopie = () => `carnet-credit-${jourISO()}.txt`; // .txt: telefòn yo kite nou pataje l
  function copieFaite() { carnet.copie = jourISO(); carnet.change = false; garder(false); dessiner(); }

  document.querySelectorAll('.btn-copie').forEach(b => b.addEventListener('click', () => {
    telecharger(copie(), nomCopie(), 'text/plain');
    copieFaite();
    showToast('Copie téléchargée. Gardez-la aussi hors de ce téléphone.', 'success', 5000);
  }));

  const fichierTest = new File(['a'], 'a.txt', { type: 'text/plain' });
  $('btn-partager').classList.toggle('hidden', !(navigator.canShare && navigator.canShare({ files: [fichierTest] })));
  $('btn-partager').addEventListener('click', async () => {
    try {
      await navigator.share({ files: [new File([copie()], nomCopie(), { type: 'text/plain' })] });
      copieFaite();
    } catch (e) { if (e.name !== 'AbortError') showToast('Partage impossible. Utilisez « Sauver une copie ».', 'error'); }
  });

  $('in-fichier').addEventListener('change', async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const lu = f.size < 4e6 ? lireCarnet(await f.text()) : null;
    if (!lu) return showToast('Ce fichier n\'est pas une copie du carnet.', 'error', 5000);
    const n = lu.clients.length;
    if (carnet.clients.length && !confirm(`Remplacer le carnet actuel (${carnet.clients.length} client${carnet.clients.length > 1 ? 's' : ''}) par cette copie (${n} client${n > 1 ? 's' : ''}) ?`)) return;
    carnet = lu;
    $('in-devise').value = carnet.devise;
    const sove = garder(false);
    dessiner();
    if (sove) showToast('Carnet restauré.', 'success');
  });

  $('btn-csv').addEventListener('click', () => {
    // Apostwòf devan = + - @ pou Excel pa trete tèks la kòm fòmil
    const cell = v => `"${String(v).replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;
    const nombre = c => (c / 100).toFixed(2).replace('.', ',');
    const lignes = [['Client', 'Téléphone', 'Date', 'Type', 'Note', 'À payer le', 'Crédit', 'Paiement', 'Devise'],
      ...carnet.clients.flatMap(c => [...c.ops].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
        .map(o => [c.nom, c.tel, dateFr(o.date), o.type === 'credit' ? 'Crédit' : 'Paiement', o.note, o.echeance ? dateFr(o.echeance) : '', o.type === 'credit' ? nombre(o.montant) : '', o.type === 'paiement' ? nombre(o.montant) : '', carnet.devise]))];
    telecharger('\ufeff' + lignes.map(l => l.map(cell).join(';')).join('\r\n'), `credits-clients-${jourISO()}.csv`, 'text/csv;charset=utf-8');
  });

  $('btn-vider').addEventListener('click', () => {
    if (!confirm('Effacer tout le carnet de ce téléphone ? Sans copie, vous ne pourrez pas le retrouver.')) return;
    carnet = vide();
    try { localStorage.removeItem(CARNET_CLE); } catch (e) { /* anyen pa sere */ }
    $('in-devise').value = carnet.devise;
    dessiner();
  });

  $('in-devise').addEventListener('change', () => { carnet.devise = $('in-devise').value; garder(false); dessiner(); });
  $('cherche').addEventListener('input', dessiner);

  // De onglè louvri: toulede montre menm kanè a
  window.addEventListener('storage', e => {
    if (e.key !== CARNET_CLE && e.key !== null) return;
    charger();
    $('in-devise').value = carnet.devise;
    dessiner();
    if ($('fiche').open) fiche();
  });

  charger();
  $('in-devise').value = carnet.devise;
  $('in-date').value = jourISO();
  champs();
  dessiner();
});
