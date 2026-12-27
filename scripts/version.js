/* Mete ?v=<anprent> sou chak CSS ak JS nan paj yo. Kouri l anvan chak push:  node scripts/version.js */
const fs = require('fs'), path = require('path'), { createHash } = require('crypto');
const racine = path.join(__dirname, '..');
const anprent = {};
const v = f => anprent[f] || (anprent[f] = createHash('sha256').update(fs.readFileSync(path.join(racine, f), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8));
const paj = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? paj(path.join(d, e.name)) : e.name.endsWith('.html') ? [path.join(d, e.name)] : []);
let chanje = 0;
for (const f of [...paj(path.join(racine, 'tools')), ...['index.html', 'bio.html', 'politique-confidentialite.html', 'guide.html'].map(n => path.join(racine, n))]) {
  const avan = fs.readFileSync(f, 'utf8');
  const apre = avan.replace(/((?:href|src)="(?:\.\.\/|\/)*)(assets\/(?:css|js)\/[\w./-]+\.(?:css|js))(?:\?v=\w+)?"/g, (_, a, fichye) => `${a}${fichye}?v=${v(fichye)}"`);
  if (apre !== avan) { fs.writeFileSync(f, apre); chanje++; }
}
console.log(`${chanje} paj mete ajou`);
