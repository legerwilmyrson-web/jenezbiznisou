/* ============================================
   JENEZBIZNISSOU — qr-tools.js
   Kontni ak desen QR (Générateur QR Code, Carte de visite)
   Bezwen library qrcode-generator chaje anvan.
   ============================================ */
'use strict';

/** Nimewo entènasyonal san "+": 8 chif = nimewo Ayiti (509) */
function qrPhone(value) {
  const digits = String(value).replace(/\D/g, '').replace(/^00/, '');
  return digits.length === 8 ? '509' + digits : digits;
}

function qrUrl(value) {
  const v = value.trim();
  return /^[a-z][a-z0-9+.-]*:/i.test(v) && !/^[\w.-]+:\d/.test(v) ? v : 'https://' + v;
}

function qrWifi(ssid, password, security) {
  const esc = s => s.replace(/([\\;,:"])/g, '\\$1');
  return `WIFI:T:${security};S:${esc(ssid)};${security === 'nopass' ? '' : `P:${esc(password)};`};`;
}

/** vCard 3.0 — telefòn nan pwopoze anrejistre kontak la */
function qrVcard({ name = '', job = '', company = '', phone = '', email = '', site = '', address = '' }) {
  const esc = s => s.trim().replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const parts = name.trim().split(/\s+/);
  const last = parts.length > 1 ? parts.pop() : '';
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${esc(last)};${esc(parts.join(' '))};;;`, `FN:${esc(name)}`];
  if (company.trim()) lines.push('ORG:' + esc(company));
  if (job.trim()) lines.push('TITLE:' + esc(job));
  if (qrPhone(phone)) lines.push('TEL;TYPE=CELL:+' + qrPhone(phone));
  if (email.trim()) lines.push('EMAIL:' + esc(email));
  if (site.trim()) lines.push('URL:' + qrUrl(site));
  if (address.trim()) lines.push(`ADR:;;${esc(address)};;;;`);
  lines.push('END:VCARD');
  return lines.join('\r\n');
}

/** @returns {{size:number, dark:(r:number,c:number)=>boolean}} — throw si tèks la twò long */
function qrMatrix(text, level = 'M') {
  qrcode.stringToBytes = s => Array.from(new TextEncoder().encode(s)); // aksan yo kòrèk
  const qr = qrcode(0, level);
  qr.addData(text, 'Byte');
  qr.make();
  return { size: qr.getModuleCount(), dark: (r, c) => qr.isDark(r, c) };
}

/** Desine QR la nan yon kare, ak bò blan obligatwa a (4 modil) */
function qrDraw(ctx, matrix, x, y, side, color = '#000000', background = '#ffffff') {
  const total = matrix.size + 8, m = side / total;
  ctx.fillStyle = background;
  ctx.fillRect(x, y, side, side);
  ctx.fillStyle = color;
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (!matrix.dark(r, c)) continue;
      // Awondi bò yo pou pa gen liy blan ant modil yo
      const x0 = Math.round(x + (c + 4) * m), x1 = Math.round(x + (c + 5) * m);
      const y0 = Math.round(y + (r + 4) * m), y1 = Math.round(y + (r + 5) * m);
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
  }
}

function qrSvg(matrix, color = '#000000', background = '#ffffff') {
  const total = matrix.size + 8;
  let d = '';
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) if (matrix.dark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges">`
    + `<rect width="${total}" height="${total}" fill="${background}"/><path fill="${color}" d="${d}"/></svg>`;
}
