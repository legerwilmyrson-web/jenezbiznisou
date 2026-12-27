/* ============================================
   JENEZBIZNISSOU — pdf-tools.js
   Lis fichye + kreyasyon PDF (Image en PDF, Fusionner PDF)
   Tout bagay fèt nan navigatè a: okenn fichye pa voye.
   ============================================ */
'use strict';

function pdfFormatSize(bytes) {
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' Ko';
  return (bytes / 1024 / 1024).toFixed(1).replace('.', ',') + ' Mo';
}

/**
 * @param {Object}   o
 * @param {Function} o.accepts    (file) => boolean
 * @param {Function} o.inspect    async (file) => ({ info, thumb?, data? }) — throw Error(mesaj) si fichye a pa bon
 * @param {Function} o.build      async (items, onProgress) => PDFDocument
 * @param {number}   o.min        kantite fichye minimòm
 * @param {number}   o.max        kantite fichye maksimòm
 * @param {string}   o.typeError  mesaj si pa gen okenn bon fichye
 * @param {string}   o.outputName
 * @param {string}   o.toolName
 */
function initPdfTool(o) {
  const $ = id => document.getElementById(id);
  let items = [], busy = false, output = null;

  function clearOutput() {
    if (output) URL.revokeObjectURL(output.url);
    output = null;
    $('pdf-result').classList.add('hidden');
  }

  function button(label, aria, onClick, disabled) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'row-btn';
    b.textContent = label;
    b.setAttribute('aria-label', aria);
    b.disabled = disabled || busy;
    b.addEventListener('click', onClick);
    return b;
  }

  function move(i, delta) {
    [items[i], items[i + delta]] = [items[i + delta], items[i]];
    clearOutput();
    render();
  }

  function render() {
    const list = $('file-list');
    list.textContent = '';
    items.forEach((item, i) => {
      const row = document.createElement('li');
      row.className = 'file-row';
      const thumb = document.createElement(item.thumb ? 'img' : 'span');
      thumb.className = 'file-thumb';
      if (item.thumb) { thumb.src = item.thumb; thumb.alt = ''; } else thumb.textContent = i + 1;

      const body = document.createElement('div');
      const name = document.createElement('div');
      name.className = 'file-name';
      name.textContent = item.file.name;
      const info = document.createElement('div');
      info.className = 'file-info' + (item.error ? ' error-text' : '');
      info.textContent = item.error || `${item.info} · ${pdfFormatSize(item.file.size)}`;
      body.append(name, info);

      const actions = document.createElement('div');
      actions.className = 'file-actions';
      actions.append(
        button('↑', 'Monter ' + item.file.name, () => move(i, -1), i === 0),
        button('↓', 'Descendre ' + item.file.name, () => move(i, 1), i === items.length - 1),
        button('×', 'Retirer ' + item.file.name, () => {
          if (item.thumb) URL.revokeObjectURL(item.thumb);
          items.splice(i, 1);
          clearOutput();
          render();
        })
      );
      row.append(thumb, body, actions);
      list.append(row);
    });
    $('work-area').classList.toggle('hidden', !items.length);
    const ok = items.filter(i => !i.error).length;
    $('btn-build').disabled = busy || ok < o.min;
    $('btn-reset').disabled = busy;
    if (!busy) $('status').textContent = items.length && ok < o.min ? `Ajoutez au moins ${o.min} fichiers valides.` : '';
  }

  async function add(fileList) {
    if (busy) return;
    fileList = [...fileList]; // kopi: lis la vide pandan modil la ap chaje
    if (!window.PDFLib) { busy = true; render(); $('work-area').classList.remove('hidden'); $('status').textContent = 'Préparation de l\'outil…'; }
    const pare = await chargerModule('PDFLib');
    busy = false;
    if (!pare) {
      render();
      showToast('Le module PDF n\'a pas pu charger. Vérifiez votre connexion, puis réessayez.', 'error', 5000);
      return;
    }
    const files = [...fileList].filter(o.accepts);
    if (!files.length) { render(); return showToast(o.typeError, 'error'); }
    const room = o.max - items.length;
    if (files.length > room) showToast(`Maximum ${o.max} fichiers à la fois.`, 'error');
    busy = true;
    clearOutput();
    for (const file of files.slice(0, room)) {
      $('work-area').classList.remove('hidden');
      $('status').textContent = 'Lecture des fichiers…';
      try { items.push({ file, ...await o.inspect(file) }); }
      catch (e) { items.push({ file, error: e.message }); }
    }
    busy = false;
    render();
  }

  $('btn-build').addEventListener('click', async () => {
    busy = true;
    clearOutput();
    render();
    try {
      const ready = items.filter(i => !i.error);
      const doc = await o.build(ready, n => { $('status').textContent = `Création du PDF… ${n} / ${ready.length}`; });
      const pages = doc.getPageCount();
      const blob = new Blob([await doc.save()], { type: 'application/pdf' });
      output = { blob, url: URL.createObjectURL(blob) };
      $('pdf-info').textContent = `${pages} page${pages > 1 ? 's' : ''} · ${pdfFormatSize(blob.size)}`;
      const shareable = navigator.canShare && navigator.canShare({ files: [asFile()] });
      $('btn-share').classList.toggle('hidden', !shareable);
      $('pdf-result').classList.remove('hidden');
      $('pdf-result').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      trackEvent('tool_used', { tool_name: o.toolName });
    } catch (e) {
      showToast('Le PDF n\'a pas pu être créé. Essayez avec moins de fichiers.', 'error', 5000);
    }
    busy = false;
    render();
  });

  const asFile = () => new File([output.blob], o.outputName, { type: 'application/pdf' });

  $('btn-download').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = output.url;
    a.download = o.outputName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  });
  $('btn-share').addEventListener('click', async () => {
    try { await navigator.share({ files: [asFile()] }); }
    catch (e) { if (e.name !== 'AbortError') showToast('Partage impossible. Utilisez le téléchargement.', 'error'); }
  });
  $('btn-reset').addEventListener('click', () => {
    items.forEach(i => i.thumb && URL.revokeObjectURL(i.thumb));
    items = [];
    clearOutput();
    render();
  });
  $('file-input').addEventListener('change', e => { add([...e.target.files]); e.target.value = ''; });
  ['dragover', 'dragleave', 'drop'].forEach(type => $('drop-zone').addEventListener(type, e => {
    e.preventDefault();
    $('drop-zone').classList.toggle('dragover', type === 'dragover');
    if (type === 'drop') add([...e.dataTransfer.files]);
  }));
  document.querySelectorAll('[data-pdf-option]').forEach(el => el.addEventListener('change', clearOutput));
}
