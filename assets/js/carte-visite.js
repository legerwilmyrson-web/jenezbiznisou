/* ============================================
   JENEZBIZNISSOU — carte-visite.js
   Yon sèl desen (canvas) pou apèsi, PNG ak PDF: sa ou wè se sa ou enprime.
   Tout mezi yo an milimèt.
   ============================================ */
'use strict';

const CARTE_FORMATS = { us: [88.9, 50.8], eu: [85, 55] };
const CARTE_BLEED = 3;

const CARTE_MODELES = {
  classic:    { bg: '#ffffff', accent: '#1a1d2e', freeBg: true },
  minimalist: { bg: '#ffffff', accent: '#1a1d2e', freeBg: true, layout: 'center' },
  elegant:    { bg: '#ffffff', accent: '#f5a623', freeBg: true, layout: 'reverse', left: 4,
                deco: (p, W, H, a) => p.rect(-3, -3, 7, H + 6, a) },
  bold:       { bg: '#1a1d2e', accent: '#f5a623', upper: true,
                detailBar: true },
  split:      { bg: '#ffffff', accent: '#1a1d2e', freeBg: true, detailsAt: 0.35,
                deco: (p, W, H) => p.rect(-3, -3, W * 0.35 + 3, H + 6, 'rgba(0,0,0,0.05)') },
  gradient:   { bg: '#0f1117', accent: '#f5a623', nameAccent: true,
                deco: (p, W, H, a) => {
                  p.gradient(-3, -3, W + 6, H + 6, [[0, '#0f1117'], [0.7, '#1c1200'], [1, '#3d2800']], true);
                  p.gradient(-3, H - 0.8, W + 6, 3.8, [[0, a + '00'], [0.5, a], [1, a + '00']]);
                } },
  corporate:  { bg: '#ffffff', accent: '#f5a623', top: 2, footAccent: true,
                deco: (p, W, H, a) => p.rect(-3, -3, W + 6, 5.2, a) },
  diagonal:   { bg: '#ffffff', accent: '#f5a623', textMax: 0.5,
                deco: (p, W, H) => p.poly([[W * 0.64, -3], [W + 3, -3], [W + 3, H + 3], [W * 0.55, H + 3]], '#1a1d2e') },
  neon:       { bg: '#080e14', accent: '#22d3ee', nameAccent: true, footAccent: true,
                deco: (p, W, H, a) => p.rect(-3, -3, 4, H + 6, a) },
  executive:  { bg: '#fdf9f3', accent: '#c9a84c', footRight: true, footAccent: true, ruleAccent: true }
};

function carteLisible(hex) { // koulè tèks sou yon fon
  const [r, g, b] = [1, 3, 5].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.32 ? '#1a1d2e' : '#ffffff';
}

/** Zouti desen an milimèt: u = piksèl pa mm, bleed = fon pèdi alantou kat la */
function cartePinceau(ctx, u, bleed, font) {
  const X = v => (v + bleed) * u;
  const p = {
    rect(x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(X(x), X(y), w * u, h * u); },
    poly(points, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      points.forEach(([x, y]) => ctx.lineTo(X(x), X(y)));
      ctx.fill();
    },
    gradient(x, y, w, h, stops, diagonal) {
      const g = ctx.createLinearGradient(X(x), X(y), X(x + w), diagonal ? X(y + h) : X(y));
      stops.forEach(([o, c]) => g.addColorStop(o, c));
      ctx.fillStyle = g;
      ctx.fillRect(X(x), X(y), w * u, h * u);
    },
    /** Tèks ki retresi pou l pa janm depase maxW */
    text(str, x, y, size, { weight = 400, color, align = 'left', maxW, alpha = 1 }) {
      if (!str) return;
      const set = s => { ctx.font = `${weight} ${s * u}px ${font}`; };
      set(size);
      const w = ctx.measureText(str).width / u;
      if (w > maxW) set(size * maxW / w);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(str, X(x), X(y));
      ctx.globalAlpha = 1;
    },
    image(img, x, y, side) {
      const s = Math.min(side / img.naturalWidth, side / img.naturalHeight);
      const w = img.naturalWidth * s, h = img.naturalHeight * s;
      ctx.drawImage(img, X(x + (side - w) / 2), X(y + (side - h) / 2), w * u, h * u);
    },
    qr(matrix, x, y, side) { qrDraw(ctx, matrix, X(x), X(y), side * u); }
  };
  return p;
}

/**
 * Desine yon bò kat la
 * @param {Object} d  { model, format, font, bg, accent, logo, name, job, company, phone, email, site, address, slogan, qr, qrLabel }
 * @returns {HTMLCanvasElement}
 */
function carteDessiner(d, side, u, bleed = 0) {
  const [W, H] = CARTE_FORMATS[d.format];
  const t = CARTE_MODELES[d.model];
  const canvas = document.createElement('canvas');
  canvas.width = Math.round((W + 2 * bleed) * u);
  canvas.height = Math.round((H + 2 * bleed) * u);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  const p = cartePinceau(ctx, u, bleed, d.font);

  const bg = t.freeBg && d.bg ? d.bg : t.bg;
  const fg = carteLisible(bg);
  let accent = d.accent || t.accent;
  if (!d.accent && t.freeBg && t.accent === '#1a1d2e') accent = fg; // aksan net swiv fon an
  p.rect(-3, -3, W + 6, H + 6, bg);
  if (t.deco) t.deco(p, W, H, accent);

  const PAD = 6.3, left = PAD + (t.left || 0), top = PAD + (t.top || 0), right = W - PAD, bottom = H - PAD;
  const initials = (d.company || d.name || '').split(/\s+/).filter(Boolean).map(w => Array.from(w)[0]).join('').slice(0, 2).toUpperCase();
  const boxed = (x, y, s) => {
    if (d.logo) p.image(d.logo, x, y, s);
    else if (initials) {
      p.rect(x, y, s, s, accent + '26');
      p.text(initials, x + s / 2, y + s * 0.66, s * 0.42, { weight: 700, color: t.textMax ? accent : (t.freeBg ? fg : accent), align: 'center', maxW: s * 0.8 });
    }
  };

  if (side === 'verso') {
    // Yon sèl gwo zòn: non konpayi, slogan, epi QR
    if (d.model === 'diagonal' || d.model === 'split') p.rect(-3, -3, W + 6, H + 6, bg);
    const q = 25;
    if (d.qr) {
      const x = W - PAD - q, y = (H - q) / 2 - 1.5, mw = x - left - 4;
      p.qr(d.qr, x, y, q);
      p.text(d.qrLabel, x + q / 2, y + q + 3.4, 2.1, { color: fg, align: 'center', maxW: q + 6, alpha: 0.85 });
      if (d.logo) p.image(d.logo, left, H / 2 - 14, 11);
      p.text(d.company || d.name, left, H / 2 + (d.slogan ? 1 : 2.5), 5.2, { weight: 700, color: t.nameAccent ? accent : fg, maxW: mw });
      p.text(d.slogan, left, H / 2 + 6, 2.8, { color: fg, maxW: mw, alpha: 0.85 });
    } else {
      if (d.logo) p.image(d.logo, W / 2 - 7, H / 2 - 17, 14);
      p.text(d.company || d.name, W / 2, H / 2 + 3, 6, { weight: 700, color: t.nameAccent ? accent : fg, align: 'center', maxW: W - 2 * left });
      p.text(d.slogan, W / 2, H / 2 + 9, 3, { color: fg, align: 'center', maxW: W - 2 * left, alpha: 0.85 });
    }
    return canvas;
  }

  const details = [d.phone && 'Tél : ' + d.phone, d.email, d.site, d.address].filter(Boolean);
  const name = t.upper ? d.name.toUpperCase() : d.name;
  const job = d.job.toUpperCase();
  const nameColor = t.nameAccent ? accent : fg;
  const jobColor = t.freeBg ? fg : accent;

  if (t.layout === 'center') {
    const mw = W - 2 * PAD, h = (d.logo ? 11 : 0) + 4.6 + (job ? 4 : 0) + details.length * 3.7 + (d.company ? 5.5 : 0) + 2;
    let y = (H - h) / 2;
    const c = { align: 'center', maxW: mw };
    if (d.logo) { p.image(d.logo, W / 2 - 4.75, y, 9.5); y += 11; }
    p.text(name, W / 2, y += 4.6, 5, { ...c, weight: 700, color: nameColor });
    if (job) p.text(job, W / 2, y += 4, 2.4, { ...c, weight: 600, color: jobColor, alpha: 0.8 });
    y += 2;
    details.forEach(line => p.text(line, W / 2, y += 3.7, 2.55, { ...c, color: fg }));
    if (d.company) p.text(d.company, W / 2, y += 5.5, 3.1, { ...c, weight: 700, color: fg });
    return canvas;
  }

  const L = 11.5, reverse = t.layout === 'reverse';
  const hasBox = d.logo || initials;
  const textMax = t.textMax ? W * t.textMax - left : right - left - (hasBox ? L + 3 : 0);
  const nameX = reverse ? right : left, align = reverse ? 'right' : 'left';
  boxed(reverse ? left : right - L, top, L);
  p.text(name, nameX, top + 4.2, 4.9, { weight: 700, color: nameColor, align, maxW: textMax });
  p.text(job, nameX, top + 8.4, 2.4, { weight: 600, color: jobColor, align, maxW: textMax, alpha: t.freeBg ? 0.8 : 1 });

  const ruleY = bottom - 4.8;
  if (d.company) {
    if (!t.textMax) {
      if (t.ruleAccent || t.footAccent) p.rect(left, ruleY, right - left, 0.3, accent);
      else p.rect(left, ruleY, right - left, 0.2, fg + '26');
    }
    p.text(d.company, t.footRight ? right : left, bottom, 3.1, {
      weight: 700, color: t.footAccent && fg === '#ffffff' ? accent : fg,
      align: t.footRight ? 'right' : 'left', maxW: t.textMax ? W * t.textMax - left : right - left
    });
  }
  const dx = t.detailsAt ? W * t.detailsAt + 3 : left + (t.detailBar ? 2.2 : 0);
  const last = d.company ? ruleY - 2.6 : bottom;
  const first = last - (details.length - 1) * 3.7;
  if (t.detailBar && details.length) p.rect(left, first - 2.4, 0.5, last - first + 3, accent);
  details.forEach((line, i) => p.text(line, dx, first + i * 3.7, 2.55, {
    color: fg, maxW: t.textMax ? W * t.textMax - dx : right - dx
  }));
  return canvas;
}

/**
 * PDF: 'a4' / 'letter' = fèy plen ak mak koupe, 'print' = yon kat ak fon pèdi 3 mm pou enprimè
 */
async function cartePdf(d, kind, sides) {
  const MM = 72 / 25.4;
  const [W, H] = CARTE_FORMATS[d.format];
  const doc = await PDFLib.PDFDocument.create();
  const bleed = kind === 'print' ? CARTE_BLEED : 0;
  const images = [];
  for (const side of sides) {
    const canvas = carteDessiner(d, side, 600 / 25.4, bleed);
    const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.95));
    canvas.width = canvas.height = 0;
    images.push(await doc.embedJpg(await blob.arrayBuffer()));
  }
  if (kind === 'print') {
    images.forEach(img => {
      const w = (W + 2 * bleed) * MM, h = (H + 2 * bleed) * MM;
      const page = doc.addPage([w, h]);
      page.drawImage(img, { x: 0, y: 0, width: w, height: h });
      page.setBleedBox(0, 0, w, h);
      page.setTrimBox(bleed * MM, bleed * MM, W * MM, H * MM);
    });
    return { doc, count: 1 };
  }
  const [PW, PH] = kind === 'a4' ? [210, 297] : [215.9, 279.4];
  const cols = 2, rows = Math.min(5, Math.floor((PH - 16) / H));
  const x0 = (PW - cols * W) / 2, y0 = (PH - rows * H) / 2;
  images.forEach(img => {
    const page = doc.addPage([PW * MM, PH * MM]);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) page.drawImage(img, { x: (x0 + c * W) * MM, y: (y0 + r * H) * MM, width: W * MM, height: H * MM });
    }
    // Mak pou koupe, andeyò kat yo
    const mark = (x1, y1, x2, y2) => page.drawLine({ start: { x: x1 * MM, y: y1 * MM }, end: { x: x2 * MM, y: y2 * MM }, thickness: 0.4, color: PDFLib.rgb(0.5, 0.5, 0.5) });
    for (let c = 0; c <= cols; c++) {
      mark(x0 + c * W, y0 - 5, x0 + c * W, y0 - 1.5);
      mark(x0 + c * W, y0 + rows * H + 1.5, x0 + c * W, y0 + rows * H + 5);
    }
    for (let r = 0; r <= rows; r++) {
      mark(x0 - 5, y0 + r * H, x0 - 1.5, y0 + r * H);
      mark(x0 + cols * W + 1.5, y0 + r * H, x0 + cols * W + 5, y0 + r * H);
    }
  });
  return { doc, count: rows * cols };
}
