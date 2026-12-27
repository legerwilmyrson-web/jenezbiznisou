"""Fè paj /guide ak PDF la apati scripts/guide_donnees.py:  python scripts/guide.py
Bezwen Chrome oswa Edge, ak pymupdf (pip install pymupdf). Apre sa: node scripts/version.js"""
import html, io, os, re, subprocess, sys, tempfile, unicodedata
from pathlib import Path
import pymupdf
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from guide_donnees import AVANT, BESOINS, PROBLEMES, SECTIONS

R = Path(__file__).resolve().parent.parent
SITE, PDF = 'https://jenezbiznisou.online', 'assets/guide-jenezbiznisou.pdf'
MOIS = 'décembre 2026'
e = html.escape
OUTILS = [t for s in SECTIONS for t in s[3]]
NOM = {t[0]: t[1] for t in OUTILS}
NUM = {t[0]: i for i, t in enumerate(OUTILS, 1)}
# menm mo rechèch ak paj akèy la
MOTS = dict(re.findall(r"'([a-z-]+)': '([^']*)'", (R / 'index.html').read_text(encoding='utf-8')))
ancre = lambda chemin: chemin.split('/')[1]
gras = lambda t: re.sub(r'« (.+?) »', '«\u00a0\\1\u00a0»', e(t, quote=False))


def verifier():
    """Chak mo ant « » nan etap yo dwe egziste sou paj zouti a, epi tout zouti akèy la dwe nan guide la."""
    index = (R / 'index.html').read_text(encoding='utf-8')
    manke = set(re.findall(r'<a href="tools/([^"]+)" class="tool-card', index)) ^ set(NOM)
    fay = [f'guide ak akèy pa menm: {manke}'] if manke else []
    for chemin, _, _, etapes, conseil in OUTILS:
        paj = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', (R / f'tools/{chemin}.html').read_text(encoding='utf-8'))))
        fay += [f'{chemin}: « {q} » pa sou paj la' for q in re.findall('« (.*?) »', ' '.join(etapes) + conseil) if q not in paj]
    if fay:
        sys.exit('\n'.join(fay))


def image(chemin, base):
    f = R / f'assets/images/guide/{ancre(chemin)}.webp'
    if not f.exists():
        return ''
    l, h = Image.open(f).size
    return f'<img src="{base}assets/images/guide/{f.name}" width="{l}" height="{h}" loading="lazy" alt="Exemple : {e(NOM[chemin].lower())}">'


def fiche(t, papier):
    chemin, nom, usage, etapes, conseil = t
    lien = (SITE if papier else '') + '/tools/' + chemin
    texte = lien.replace('https://', '') if papier else "Ouvrir l'outil"
    img = image(chemin, R.as_uri() + '/' if papier else '/')
    mots = '' if papier else f' data-mots="{e(MOTS.get(ancre(chemin), ""))}"'
    return f'''<article class="fiche{' avec-image' if img else ''}" id="{ancre(chemin)}"{mots}>
          <h3><span class="no">{NUM[chemin]}</span>{e(nom)}</h3>
          <p>{gras(usage)}</p>
          <ol>{''.join(f'<li>{gras(x)}</li>' for x in etapes)}</ol>
          {img}
          <p class="conseil"><strong>À savoir.</strong> {gras(conseil)}</p>
          <p class="ouvrir"><a href="{lien}">{texte}</a></p>
        </article>'''


def besoins(papier):
    return ''.join(f'<tr><th scope="row">{e(b)}</th><td>' + ', '.join(f'<a href="#{ancre(c)}">{e(NOM[c])}</a>' for c in cs) + '</td></tr>' for b, cs in BESOINS)


def liste(paires):
    return ''.join(f'<div><h3>{e(a)}</h3><p>{gras(b)}</p></div>' for a, b in paires)


def paj_web(pages, poids):
    modele = (R / 'politique-confidentialite.html').read_text(encoding='utf-8')
    titre = "Guide d'utilisation des 42 outils"
    desc = "Mode d'emploi de chaque outil de jenezbiznisou.online : facture, reçu, carnet de crédit, codes-barres, PDF et plus. À lire en ligne ou à télécharger en PDF."
    tete, corps = modele.split('<main>')
    pied = corps.split('</main>')[1]
    tete = re.sub(r'<title>.*?</title>', f'<title>{titre} | jenezbiznisou.online</title>', tete, flags=re.S)
    tete = re.sub(r'(<meta name="description"\s+content=")[^"]*', lambda m: m[1] + e(desc), tete)
    tete = re.sub(r'(og:title" content=")[^"]*', lambda m: m[1] + e(titre), tete)
    tete = re.sub(r'(og:description" content=")[^"]*', lambda m: m[1] + e(desc), tete)
    tete = tete.replace(SITE + '/politique-confidentialite', SITE + '/guide')
    tete = re.sub(r'<style>.*?</style>', lambda m: '<style>' + CSS_WEB + '</style>', tete, count=1, flags=re.S)
    sections = ''.join(f'''
      <section class="partie" id="{sid}">
        <h2>{e(nom)}</h2>
        <p class="partie-sous">{e(sous)}</p>
        <div class="fiches">{''.join(fiche(t, False) for t in ts)}</div>
      </section>''' for sid, nom, sous, ts in SECTIONS)
    main = f'''<main>
    <div class="container guide">
      <nav class="breadcrumb" aria-label="Fil d'Ariane">
        <a href="/">Accueil</a>
        <span aria-hidden="true">›</span>
        <span aria-current="page">Guide</span>
      </nav>
      <section class="tool-hero">
        <h1>Guide d'utilisation</h1>
        <p>Le mode d'emploi des {len(OUTILS)} outils, un par un.</p>
        <a class="btn btn-primary" href="/{PDF}" download id="btn-guide">Télécharger le guide en PDF</a>
        <p class="poids">{pages} pages, {poids}</p>
      </section>

      <div class="form-group chercher">
        <label class="form-label" for="cherche">Chercher un outil</label>
        <input class="form-input" type="search" id="cherche" placeholder="Ex : facture, dette, photo" autocomplete="off">
      </div>
      <nav class="sommaire" aria-label="Sections du guide">{''.join(f'<a href="#{s[0]}">{e(s[1])}</a>' for s in SECTIONS)}<a href="#problemes">Problèmes courants</a></nav>
      <p class="note-vide hidden" id="vide">Aucun outil ne correspond. Essayez un autre mot.</p>

      <section class="partie intro">
        <h2>Avant de commencer</h2>
        <div class="paires">{liste(AVANT)}</div>
      </section>
      <section class="partie intro">
        <h2>Quel outil pour quel besoin ?</h2>
        <table>{besoins(False)}</table>
      </section>{sections}
      <section class="partie intro" id="problemes">
        <h2>Problèmes courants</h2>
        <div class="paires">{liste(PROBLEMES)}</div>
      </section>
    </div>
  </main>'''
    pied = pied.replace('</body>', '''  <script>
    document.addEventListener('DOMContentLoaded', () => {
      const plat = s => s.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase();
      const fiches = [...document.querySelectorAll('.fiche')].map(el => [el, plat(el.textContent + ' ' + el.dataset.mots)]);
      const champ = document.getElementById('cherche');
      champ.addEventListener('input', () => {
        const mots = plat(champ.value).split(/\\s+/).filter(Boolean);
        let vus = 0;
        fiches.forEach(([el, t]) => { const oui = mots.every(m => t.includes(m)); el.classList.toggle('hidden', !oui); vus += oui; });
        document.querySelectorAll('.partie:not(.intro)').forEach(s => s.classList.toggle('hidden', !s.querySelector('.fiche:not(.hidden)')));
        document.querySelectorAll('.intro').forEach(s => s.classList.toggle('hidden', !!mots.length));
        document.getElementById('vide').classList.toggle('hidden', !!vus);
      });
      document.getElementById('btn-guide').addEventListener('click', () => trackEvent('guide_pdf'));
    });
  </script>
</body>''')
    (R / 'guide.html').write_text(tete + main + pied, encoding='utf-8', newline='\n')


def papier(pages):
    """Liv la, pou Chrome mete l an PDF. pages: {ank: nimewo paj}"""
    p = lambda a: pages.get(a, '')
    som = ''.join(f'<div class="som-bloc"><a class="som-titre" href="#{s[0]}"><span>{e(s[1])}</span><b>{p(s[0])}</b></a>'
                  + ''.join(f'<a href="#{ancre(t[0])}"><span>{NUM[t[0]]}. {e(t[1])}</span><b>{p(ancre(t[0]))}</b></a>' for t in s[3]) + '</div>' for s in SECTIONS)
    parties = ''.join(f'''<section class="chapitre" id="{sid}"><header><h2>{e(nom)}</h2><p>{e(sous)}</p></header>{''.join(fiche(t, True) for t in ts)}</section>''' for sid, nom, sous, ts in SECTIONS)
    logo = (R / 'assets/images/logo.svg').as_uri()
    return f'''<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><title>Guide d'utilisation de jenezbiznisou.online</title><style>{CSS_PDF.replace('FONT', (R / 'assets/fonts/plus-jakarta-sans.woff2').as_uri())}</style></head><body>
<section class="couverture"><img src="{logo}" alt=""><div><h1>Guide<br>d'utilisation</h1><p>Le mode d'emploi des {len(OUTILS)} outils gratuits pour votre entreprise</p></div><footer><a href="{SITE}">jenezbiznisou.online</a><span>{MOIS.capitalize()}</span></footer></section>
<section class="page"><h2>Sommaire</h2><div class="sommaire"><div class="som-bloc"><a class="som-titre" href="#avant"><span>Avant de commencer</span><b>{p('avant')}</b></a><a class="som-titre" href="#besoins"><span>Quel outil pour quel besoin ?</span><b>{p('besoins')}</b></a><a class="som-titre" href="#problemes"><span>Problèmes courants</span><b>{p('problemes')}</b></a></div>{som}</div></section>
<section class="page" id="avant"><h2>Avant de commencer</h2><div class="paires">{liste(AVANT)}</div></section>
<section class="page" id="besoins"><h2>Quel outil pour quel besoin ?</h2><table>{besoins(True)}</table></section>
{parties}
<section class="page" id="problemes"><h2>Problèmes courants</h2><div class="paires">{liste(PROBLEMES)}</div><p class="fin">La version à jour de ce guide est sur <a href="{SITE}/guide">jenezbiznisou.online/guide</a>.<br>Créé par REDPRINT SOLUTION, Haïti.</p></section>
</body></html>'''


def imprimer(contenu, sortie):
    navigateur = next(c for c in (r'C:\Program Files\Google\Chrome\Application\chrome.exe', r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe') if os.path.exists(c))
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d:
        f = Path(d) / 'guide.html'
        f.write_text(contenu, encoding='utf-8')
        subprocess.run([navigateur, '--headless=new', '--disable-gpu', '--allow-file-access-from-files', f'--user-data-dir={d}/profil', '--no-pdf-header-footer', '--generate-pdf-document-outline', f'--print-to-pdf={sortie}', f.as_uri()], check=True, capture_output=True, timeout=90)


def pages_de(pdf):
    """Kote chak ank tonbe: nou swiv lyen somè yo"""
    trouve = {}
    with pymupdf.open(pdf) as doc:
        noms = doc.resolve_names()
        for nom, d in noms.items():
            trouve[nom] = d['page'] + 1
        return trouve, len(doc)


def principal():
    verifier()
    tmp = Path(tempfile.gettempdir()) / 'guide-brut.pdf'
    imprimer(papier({}), tmp)
    pages, _ = pages_de(tmp)
    imprimer(papier(pages), tmp)
    encore, n = pages_de(tmp)
    assert pages and pages == encore, 'somè a deplase paj yo'
    with pymupdf.open(tmp) as doc:
        doc.set_metadata({'title': "Guide d'utilisation de jenezbiznisou.online", 'author': 'REDPRINT SOLUTION', 'subject': "Mode d'emploi des outils"})
        doc.save(R / PDF, garbage=4, deflate=True)
    octets = (R / PDF).stat().st_size
    paj_web(n, f'{octets / 1024:.0f} Ko' if octets < 1e6 else f'{octets / 1048576:.1f} Mo'.replace('.', ','))
    print(f'{len(OUTILS)} zouti, {n} paj, {octets // 1024} Ko')


CSS_WEB = '''
    .guide .tool-hero .btn { margin-top: 20px; }
    .guide .poids { margin-top: 8px; font-size: var(--text-sm); }
    .chercher { max-width: 560px; margin: 0 auto 16px; }
    .sommaire { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-bottom: 40px; }
    .sommaire a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; border: 1px solid var(--border); border-radius: 999px; background: var(--bg-card); color: var(--text-primary); font-size: var(--text-sm); font-weight: 600; text-decoration: none; }
    .sommaire a:hover { border-color: var(--border-hover); }
    .partie { margin-bottom: 56px; scroll-margin-top: 84px; }
    .partie h2 { font-size: var(--text-3xl); font-weight: 500; margin: 0 0 6px; }
    .intro h2 { margin-bottom: 20px; }
    .partie-sous { color: var(--text-secondary); margin: 0 0 20px; }
    .fiches { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); gap: 16px; align-items: start; }
    .fiche { min-width: 0; padding: 24px; border: 1px solid var(--border); border-radius: var(--radius-lg); background: var(--bg-card); scroll-margin-top: 84px; }
    .fiche:target { border-color: var(--accent); }
    .fiche h3 { display: flex; align-items: center; gap: 10px; margin: 0 0 8px; font-size: var(--text-xl); }
    .fiche .no { flex: none; display: grid; place-items: center; min-width: 32px; height: 32px; padding: 0 6px; border-radius: 9px; background: var(--jaune); font-size: var(--text-sm); }
    .fiche p { margin: 0; color: var(--text-secondary); }
    .fiche ol { margin: 14px 0; padding-left: 22px; list-style: decimal; }
    .fiche li { margin-bottom: 6px; padding-left: 4px; }
    .fiche img { display: block; width: 100%; max-width: 380px; height: auto; margin: 0 0 14px; border: 1px solid var(--border); border-radius: var(--radius-md); }
    .fiche .conseil { padding: 12px 14px; border-radius: var(--radius-md); background: var(--tuile); font-size: var(--text-sm); color: var(--text-primary); }
    .fiche .ouvrir a { display: inline-flex; align-items: center; min-height: 44px; margin-top: 8px; font-weight: 600; }
    .paires { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 24px 32px; }
    .paires h3 { margin: 0 0 6px; font-size: var(--text-lg); }
    .paires p { margin: 0; color: var(--text-secondary); }
    .guide table { width: 100%; border-collapse: collapse; }
    .guide th, .guide td { padding: 12px 0; border-top: 1px solid var(--border); text-align: left; vertical-align: top; }
    .guide th { width: 45%; padding-right: 16px; font-weight: 600; }
    .guide td a { display: inline-block; padding: 2px 0; }
    .note-vide { text-align: center; margin-bottom: 40px; }
  '''

CSS_PDF = '''
@font-face { font-family: J; src: url(FONT); font-weight: 200 800; }
@page { size: A4; margin: 18mm 17mm 20mm; @bottom-left { content: "Guide d'utilisation"; font: 8pt J; color: #6B6D76; } @bottom-right { content: counter(page); font: 8pt J; color: #6B6D76; } }
@page couv { margin: 0; @bottom-left { content: none; } @bottom-right { content: none; } }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font: 9.7pt/1.42 J, sans-serif; color: #111214; }
a { color: #1F4FF0; text-decoration: none; }
h1, h2, h3, p, ol { margin: 0; }
h2 { font-size: 24pt; font-weight: 500; letter-spacing: -.02em; line-height: 1.2; margin-bottom: 8mm; }
.couverture { page: couv; height: 297mm; padding: 24mm 22mm; display: flex; flex-direction: column; justify-content: space-between; background: radial-gradient(circle at 0 0, #FCE9C4, transparent 60%), radial-gradient(circle at 100% 15%, #CDEBF5, transparent 60%), radial-gradient(circle at 50% 100%, #DFF2DD, transparent 55%), #FAFAFA; }
.couverture img { width: 66mm; }
.couverture h1 { font-size: 58pt; font-weight: 500; line-height: 1.02; letter-spacing: -.035em; }
.couverture p { margin-top: 9mm; font-size: 16pt; line-height: 1.4; max-width: 115mm; color: #52535C; }
.couverture footer { display: flex; justify-content: space-between; font-weight: 600; }
.page, .chapitre { break-before: page; }
#besoins, #ia { break-before: auto; break-inside: avoid; margin-top: 12mm; }
.sommaire { columns: 2; column-gap: 12mm; font-size: 9.5pt; }
.som-bloc { break-inside: avoid; margin-bottom: 5mm; }
.sommaire a { display: flex; justify-content: space-between; gap: 4mm; padding: .7mm 0; color: #111214; }
.sommaire b { font-weight: 400; color: #6B6D76; }
.sommaire .som-titre { font-weight: 700; border-bottom: .3mm solid #ddd; margin-bottom: 1mm; padding-bottom: 1mm; }
.paires { display: grid; grid-template-columns: 1fr 1fr; gap: 8mm 10mm; }
.paires h3 { font-size: 11.5pt; margin-bottom: 1.5mm; }
.paires p { color: #3d3e45; }
.fin { margin-top: 14mm; color: #52535C; }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 2.5mm 0; border-top: .25mm solid #ddd; text-align: left; vertical-align: top; }
th { width: 46%; font-weight: 600; }
.chapitre header { margin-bottom: 6mm; padding: 6mm 7mm; border-radius: 5mm; background: #FFF3A3; }
.chapitre header h2 { margin: 0; }
.fiche { position: relative; break-inside: avoid; padding-top: .6mm; margin-bottom: 4mm; padding-bottom: 4mm; border-bottom: .25mm solid #ddd; }
.fiche:last-child { border: 0; }
.fiche h3 { display: flex; align-items: center; gap: 3mm; font-size: 14pt; margin-bottom: 1.5mm; }
.no { min-width: 8mm; height: 8mm; line-height: 8mm; text-align: center; border-radius: 2.2mm; background: #FFF3A3; font-size: 9.5pt; }
.fiche ol { margin: 2.5mm 0; padding-left: 5.5mm; }
.fiche li { margin-bottom: .8mm; }
.fiche.avec-image { min-height: 62mm; padding-right: 68mm; }
.fiche img { position: absolute; right: .4mm; top: 1mm; width: 62mm; height: auto; max-height: 64mm; object-fit: contain; object-position: top; border: .25mm solid #ddd; border-radius: 2mm; }
.conseil { padding: 2.5mm 3.5mm; border-radius: 2.5mm; background: #F1F2FA; font-size: 9pt; }
.ouvrir { margin-top: 1.5mm; font-size: 8.5pt; }
'''

if __name__ == '__main__':
    principal()
