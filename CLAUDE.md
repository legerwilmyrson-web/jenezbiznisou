# CLAUDE.md — JENEZBIZNISSOU
> Dokiman referans pou Claude Code. Li sa anvan ou touche nenpòt kòd.

---

## 🎯 KONTÈKS PWOJÈ

**Non:** JENEZBIZNISSOU  
**Domèn:** jenezbiznisou.online  
**Kreye pa:** REDPRINT SOLUTION (Wilmyr Leger, Ayiti)  
**Objektif:** Platfòm tools gratis pou entrepreneurs — trafik SEO → monetizasyon AdSense + funnel pou Kolonih.com

### Kisa sit la ye
Yon koleksyon de 42 tools gratis pou entrepreneurs (Ayiti, dyaspora, Afrik, entènasyonal). Chak tool = yon paj HTML endepandan optimizé pou SEO. Modèl: iLovePDF / Small SEO Tools — men pou bizniss.

### Objektif Prensipal
1. Rale trafik SEO masif (Google)
2. Monetize via Google AdSense
3. Dirije vizitè yo sou **Kolonih.com** (digital marketplace Ayiti)
4. Bati lis email/WhatsApp (lead generation)

---

## 🛠️ STACK TEKNIK

```
Frontend:  HTML5 + CSS3 + JavaScript vanilla (PAS React, PAS Next.js, PAS framework)
Hosting:   Cloudflare Pages (gratis, bandwidth ilimite)
Repo:      GitHub
Deploy:    Push GitHub → Cloudflare Pages deploy otomatik
Domèn:     jenezbiznisou.online (Cloudflare DNS)
Analytics: Google Analytics 4 (gratis)
AdSense:   Google AdSense (apre lancement)
```

### ❌ ENTÈDI
- Pa itilize okenn framework (React, Vue, Angular, Next.js)
- Pa itilize npm/node pou production
- Pa itilize backend server (tout logic = client-side JavaScript). Sèl eksepsyon: `generateur-linktree` (gade "Paj lyen bio")
- Pa itilize localStorage pou done sensitif

---

## 📁 ESTRIKTI DOSYE

```
jenezbiznissou/
├── index.html              ← Homepage (grid tout tools)
├── CLAUDE.md               ← Dokiman sa
├── assets/
│   ├── css/
│   │   ├── global.css      ← Styles global, variables, reset
│   │   └── components.css  ← Cards, buttons, forms, results
│   ├── js/
│   │   └── global.js       ← Functions partagé (copyResult, trackEvent...)
│   └── images/
│       └── logo.svg
├── tools/
│   ├── finance/
│   │   ├── calculateur-benefice.html
│   │   ├── calculateur-prix-vente.html
│   │   ├── calculateur-marge.html
│   │   ├── calculateur-seuil-rentabilite.html
│   │   ├── calculateur-salaire-net.html
│   │   ├── calculateur-tva.html
│   │   ├── convertisseur-devises.html
│   │   └── tracker-depenses.html
│   ├── documents/
│   │   ├── generateur-facture.html
│   │   ├── generateur-devis.html
│   │   ├── generateur-recu.html
│   │   ├── generateur-bon-commande.html
│   │   └── generateur-business-plan.html
│   ├── startup/
│   │   ├── generateur-nom-business.html
│   │   ├── generateur-idee-business.html
│   │   ├── generateur-slogan.html
│   │   └── generateur-bio-instagram.html
│   └── digital/
│       ├── generateur-email-alias.html
│       ├── generateur-mot-de-passe.html
│       └── generateur-qr-code.html
└── sitemap.xml
```

---

## 🎨 DESIGN SYSTEM

Tèm klè depi desanm 2026. Tout koulè yo se varyab nan `assets/css/global.css`: itilize varyab yo, pa ekri koulè nan paj yo.

- **Fon:** `--bg-base` #FAFAFA, bwat blan, tèks `--encre` #111214
- **Lavi koulè** anba tit yo: jòn sab, vèt pal, ble dlo
- **Tuiles ikòn:** `--tuile-orange` (finance), `--tuile-bleue` (documents), `--jaune` (startup), `--tuile-verte` (digital)
- **Bouton prensipal:** nwa, tèks blan. **Lyen ak fokis:** `--accent` #1F4FF0
- **Lò mak la** `--or` #F5A623: fon sèlman. Pou tèks: `--or-texte` #9A5B00 (kontras)
- **Logo:** J an 3D (bwat ki louvri) ak yon kib oranj = « le commencement de votre business ». `assets/images/logo.svg` (meni, fon klè sèlman), `favicon.svg`, `/favicon.ico`. Ikòn app la (`icon-192/512.png`, `apple-touch-icon.png`): J blan, kib oranj, fon ble fonse; si w chanje l, monte `?v=` nan manifest la
- **Rezilta:** bwat `--jaune`
- **Font:** Plus Jakarta Sans, gwo tit pwa 500

### Paj lyen bio (sèl tool ki gen depo)
- `worker/bio.js` = Cloudflare Worker pou `/b/<nom>` (paj piblik) ak `/api/bio`. Rès sit la rete fichye estatik.
- Depo KV `jenezbiznisou-bio` (binding `BIO`): kle `page:<nom>`. Siyalman yo se kle `signalement:<nom>`.
- Pou retire yon move paj: Cloudflare → Storage → KV → `jenezbiznisou-bio` → efase kle `page:<nom>`.
- Limit gratis: 1 000 anrejistreman pa jou, 1 GB. Kle sekrè moun yo pa sere an klè (SHA-256 sèlman).
- `bio.html` rete pou ansyen lyen long yo (`?d=`). Pa efase l.

### Zouti PDF
- `assets/js/pdf-tools.js`: plizyè fichye antre, yon PDF soti (fusionner, image en PDF).
- `assets/js/pdf-pages.js` + `assets/css/pdf.css`: yon sèl PDF (compresser, diviser, organiser, signer, filigrane, numeroter, PDF en image).
- `assets/js/vendor/`: pdf.js 3.11.174. Toujou kite `isEvalSupported: false` (sekirite).
- Okenn fichye moun pa janm voye sou sèvè.

### Kòd ba
- `tools/digital/generateur-code-barres.html` + `assets/js/code-barres.js`: nimewo entèn yo se UPC-A ki kòmanse ak 4 (prefiks GS1 040-049 = pou yon sèl konpayi). Lòt EAN/UPC sèlman si moun nan gen nimewo a: pa janm envante youn, se GS1 ki bay yo. Kòd ak lèt = Code 128. Desen magazen (ba kwen yo long, chif separe) nan `dessinCommerce()`. PNG/SVG = kòd la sèl, PDF = etikèt yo.
- Mezi yo an mm. Woulo tèmik: lajè ba yo = miltip 0,125 mm (203 dpi). Minimòm EAN: 0,264 mm.

### Fòm app (telefon ak tablèt, anba 1024 px)
- `assets/css/app.css` (chaje ak `media`, òdinatè pa wè l) + `assets/js/app.js`: ba anba, fèy, zouti resan, enstalasyon. Chak nouvo paj dwe gen blòk « Fòm app » ki nan `<head>` la ak `viewport-fit=cover`.
- `manifest.webmanifest` + `sw.js`: enstalab, zouti ki deja louvri mache san entènèt. Si w chanje lojik `sw.js`, monte `CACHE` (`jenez-v4`...).

### Kanè kredi kliyan
- `tools/finance/carnet-credit-client.html` + `assets/js/carnet-credit.js`: kliyan, kredi, peman, rapèl WhatsApp. Kle localStorage `jb-carnet-credit`, montan yo an santim.
- Eksepsyon ke pwopriyetè a dakò (desanm 2026): non ak dèt kliyan yo nan localStorage. Yo pa janm ale sou sèvè ni nan Analytics.
- Si w chanje fòma done yo, `lireCarnet()` dwe toujou li ansyen kanè ak ansyen kopi yo.

### Guide (`/guide` ak PDF la)
- Tèks la nan `scripts/guide_donnees.py`. Apre chanjman: `python scripts/guide.py`, epi `node scripts/version.js`. Li fè `guide.html` ak `assets/guide-jenezbiznisou.pdf`: pa modifye 2 fichye sa yo alamen.
- Nouvo zouti = nouvo antre nan guide la. Script la kanpe si yon zouti akèy la manke, oswa si yon non bouton ant « » pa sou paj zouti a.

### Vitès (moun ki gen move koneksyon)
- **Anvan chak push:** `node scripts/version.js`. Li mete `?v=` sou CSS ak JS yo; san sa, moun ka wè ansyen vèsyon an.
- Anyen pa chaje soti sou lòt sit, sof Google Analytics (2,5 segonn apre paj la fin parèt). Font nan `assets/fonts/`, modil yo nan `assets/js/vendor/`. Si w mete yon modil ajou, chanje non fichye a.
- Gwo modil yo (`PDFLib`, `JSZip`, `pdfjsLib`): `<body data-modules="PDFLib">` + `await chargerModule('PDFLib')` anvan w sèvi ak yo. Pa mete yo an `<script src>`.
- Lyen entèn yo san `.html` (`.html` lakòz yon detou sou chak klik). `_headers` = konbyen tan fichye yo rete nan telefòn nan.
- `sw.js`: `/assets/` soti nan kachèt touswit; paj yo pran rezo a, oswa kopi a apre 1,5 segonn.

### Bot (Cloudflare → Security → règ pa nou)
- 2 règ: bloke bot k ap chèche fay (`.php`, `/wp-admin`, `/.env`, `/.git`) ; verifikasyon pou Python, curl, wget, scrapy ak vizitè san User-Agent. Google ak lòt bot Cloudflare rekonèt yo pase.
- Pou teste sit la ak `curl`, mete yon User-Agent navigatè (`-A "Mozilla/5.0 ..."`), sinon li bay 403.

### Seksyon IA
- `tools/ia/generateur-skill-ia.html`: kreye yon SKILL.md (estanda agentskills.io) epi telechaje l an ZIP (`nom/SKILL.md`). `?modele=devis` louvri yon modèl.
- Bouyon an nan localStorage (`brouillon-skill`). Pa voye tèks moun nan nan Analytics.

### Prensip Design
- Mobile-first TOUJOU
- Rapid ak senplis
- Valè parèt imedyatman (rezilta vizib san scroll)
- Pa gen animasyon konplèks ki ralanti chajman

---

## 📄 TEMPLATE CHAK PAJI TOOL

Chak tool HTML dwe genyen **egzakteman** striktire sa:

```html
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  
  <!-- SEO OBLIGATWA -->
  <title>[Non Tool] | jenezbiznisou.online</title>
  <meta name="description" content="[Description 150-160 karaktè, rich keyword]">
  <meta name="keywords" content="[keywords relevan]">
  <link rel="canonical" href="https://jenezbiznisou.online/tools/[kategori]/[non-tool]">
  
  <!-- Open Graph -->
  <meta property="og:title" content="[Non Tool] — JenezBiznissou">
  <meta property="og:description" content="[Menm deskripsyon]">
  <meta property="og:url" content="https://jenezbiznisou.online/tools/[kategori]/[non-tool]">
  
  <link rel="stylesheet" href="../../assets/css/global.css">
  <link rel="stylesheet" href="../../assets/css/components.css">
</head>
<body>

  <!-- HEADER -->
  <header>
    <nav>
      <a href="/" class="logo">JenezBiznissou</a>
      <span class="tagline">Tools Gratis pou Entrepreneurs</span>
    </nav>
  </header>

  <!-- BREADCRUMB (pou SEO) -->
  <nav class="breadcrumb">
    <a href="/">Akèy</a> › <a href="/tools/[kategori]/">[Kategori]</a> › [Non Tool]
  </nav>

  <!-- HERO TOOL -->
  <main>
    <section class="tool-hero">
      <h1>[Non Tool Konplè]</h1>
      <p class="tool-description">[1-2 fraz ki eksplike valè tool la]</p>
    </section>

    <!-- TOOL INTERFACE -->
    <section class="tool-container">
      <!-- Inputs -->
      <div class="tool-inputs">
        <!-- Fòmilè tool isit -->
      </div>
      
      <!-- Bouton Kalkile -->
      <button class="btn-primary" onclick="calculate()">
        [Aksyon] →
      </button>
      
      <!-- Rezilta -->
      <div class="tool-result" id="result" style="display:none;">
        <!-- Rezilta parèt isit -->
      </div>
    </section>

    <!-- CTA KOLONIH — OBLIGATWA sou chak paj -->
    <section class="cta-kolonih">
      <p>🛒 Prèt pou vann pwodui dijital ou? <a href="https://kolonih.com" target="_blank" rel="noopener"><strong>Lanse sou Kolonih.com →</strong></a></p>
    </section>

    <!-- WHATSAPP OPT-IN -->
    <section class="cta-whatsapp">
      <p>📱 Resevwa 1 tip business gratis chak semèn → 
        <a href="https://wa.me/[NUMERO]?text=Mwen+vle+tips+business+gratis" target="_blank">
          Rejwenn sou WhatsApp
        </a>
      </p>
    </section>

    <!-- CONTENU SEO (obligatwa anba chak tool) -->
    <section class="seo-content">
      <h2>Kijan [Non Tool] sa travay?</h2>
      <p>[Eksplikasyon 100-150 mo, keyword rich, lang: Fransè]</p>
      
      <h2>Poukisa itilize [Non Tool] sa?</h2>
      <p>[Avantaj, 100 mo]</p>
    </section>

    <!-- TOOLS REKÒMANDE -->
    <section class="related-tools">
      <h3>Tools ou ka itilize tou:</h3>
      <!-- 3 tools ki asosye -->
    </section>
  </main>

  <!-- FOOTER -->
  <footer>
    <p>© 2025 JenezBiznissou — Kreye pa <a href="https://redprintsolution.com">REDPRINT SOLUTION</a></p>
    <p>
      <a href="https://kolonih.com">Kolonih.com</a> |
      <a href="/outils/">Tout Tools</a>
    </p>
  </footer>

  <script src="../../assets/js/global.js"></script>
  <script>
    // Logic tool la isit — vanilla JS sèlman
    function calculate() {
      // ...
    }
  </script>

</body>
</html>
```

---

## 🔢 20 TOOLS — ESPESIFIKASYON KONPLÈT

### 💰 FINANCE

#### 1. Calculateur Bénéfice
- **Input:** Prix vente, Coût de revient, Quantité
- **Output:** Bénéfice brut, Bénéfice net, % marge
- **URL:** `/tools/finance/calculateur-benefice.html`
- **Keyword SEO:** "calculateur benefice gratuit", "calculer profit business"

#### 2. Calculateur Prix de Vente
- **Input:** Coût achat, % marge souhaitée
- **Output:** Prix vente recommandé, bénéfice estimé
- **URL:** `/tools/finance/calculateur-prix-vente.html`

#### 3. Calculateur Marge
- **Input:** Prix vente, Coût
- **Output:** Marge brute (HTG + %), Marge nette
- **URL:** `/tools/finance/calculateur-marge.html`

#### 4. Calculateur Seuil de Rentabilité
- **Input:** Charges fixes, Charges variables/unité, Prix vente/unité
- **Output:** Seuil rentabilité (unités + HTG), Graphique simple
- **URL:** `/tools/finance/calculateur-seuil-rentabilite.html`

#### 5. Calculateur Salaire Net
- **Input:** Salaire brut, % cotisations (ONA, OFATMA default Ayiti)
- **Output:** Salaire net, détail déductions
- **URL:** `/tools/finance/calculateur-salaire-net.html`
- **NB:** Mete valè default pou Ayiti (ONA 6%, OFATMA 3%)

#### 6. Calculateur TVA/Taxes
- **Input:** Montant HT, Taux TCA (10% an Ayiti)
- **NB:** Depi 1ye oktòb 2026, yon biznis ki vann mwens pase 10 milyon HTG pa ane gen franchiz TCA (atik 193 Kòd fiskal la). Fakti, devis ak proforma kòmanse san TCA.
- **Output:** TVA, Montant TTC
- **URL:** `/tools/finance/calculateur-tva.html`

#### 7. Convertisseur Devises
- **Input:** Montant, Devise source, Devise cible
- **Devises:** HTG, USD, EUR, CAD (dyaspora)
- **Output:** Montant converti
- **NB:** Taux manuèl (pa API) — update chak semèn, montre dat dènye update
- **URL:** `/tools/finance/convertisseur-devises.html`

#### 8. Tracker Dépenses
- **Input:** Catégorie, Montant, Description (ajoute plizyè)
- **Output:** Total, pie chart senp, liste
- **Storage:** localStorage (sesyon sèlman)
- **URL:** `/tools/finance/tracker-depenses.html`

---

### 📄 DOCUMENTS

#### 9. Générateur Facture PDF
- **Input:** Info biznis, Info kliyan, Lignes produits/services, Taux taxes
- **Output:** Facture formatted, bouton "Imprimer / Sove PDF" (window.print())
- **NB:** Itilize CSS @media print pou paj pwòp — pa bezwen library PDF
- **URL:** `/tools/documents/generateur-facture.html`

#### 10. Générateur Devis
- **Menm logik ak Facture** men titre = "DEVIS", pa gen "Payé"
- **URL:** `/tools/documents/generateur-devis.html`

#### 11. Générateur Reçu
- **Input:** Vendè, Achetè, Montant, Description, Date
- **Output:** Reçu printable
- **URL:** `/tools/documents/generateur-recu.html`

#### 12. Générateur Bon de Commande
- **Input:** Fournisseur, Achetè, Produits, Quantités, Prix
- **Output:** Bon de commande printable
- **URL:** `/tools/documents/generateur-bon-commande.html`

#### 13. Générateur Business Plan Simple
- **Input:** Formulaire guidé (Nom biznis, Produit/Service, Cible, Concurrents, Revenus prévus, Dépenses)
- **Output:** Business plan formaté, printable, downloadable kòm .txt
- **URL:** `/tools/documents/generateur-business-plan.html`

---

### 🚀 STARTUP / VIRAL

#### 14. Générateur Nom Business
- **Input:** Secteur aktivite, Mots-clés, Style (moderne/classique/créatif)
- **Output:** 10 suggestions non biznis + disponibilité konsèy
- **NB:** Logik JavaScript pur — listes kombinatwa (pa AI API)
- **URL:** `/tools/startup/generateur-nom-business.html`

#### 15. Générateur Idée Business
- **Input:** Budget disponible, Compétences, Secteur préféré
- **Output:** 5 idées (deskripsyon, bidjè, sa pou achte, sa pou verifye). Pa mete revni: pa gen sous serye.
- **NB:** 60 idées nan `assets/js/idees-business.js`
- **URL:** `/tools/startup/generateur-idee-business.html`

#### 16. Générateur Slogan
- **Input:** Non biznis, Secteur, Valeurs (3 mo kle)
- **Output:** 8 slogans diferan (tonalite diferan: professionnel, fun, impactant...)
- **URL:** `/tools/startup/generateur-slogan.html`

#### 17. Générateur Bio Instagram
- **Input:** Non biznis, Secteur, Spécialité, CTA souhaité
- **Output:** 3 versions bio (150 karaktè max chak) + emojis
- **Bouton:** "Kopye" pou chak version
- **URL:** `/tools/startup/generateur-bio-instagram.html`

---

### ⚙️ DIGITAL

#### 18. Générateur Email Alias ⭐ (Tool Viral)
- **Input:** Email konplè, Objectif (business, marketing, commandes, ads...)
- **Output:**
  - Alias avec + : `jean+business@gmail.com`, `jean+commandes@gmail.com`
  - Alias avec point : `j.ean@gmail.com`, `je.an@gmail.com`
  - 10 kombinezyon total avec eksplakasyon chak
- **Bouton:** "Kopye" pou chak alias
- **URL:** `/tools/digital/generateur-email-alias.html`

#### 19. Générateur Mot de Passe Sécurisé
- **Input:** Longueur, Majuscules/Chiffres/Symboles (checkboxes)
- **Output:** Mot de passe + Score sécurité (Faible/Moyen/Fort/Très Fort)
- **Bouton:** "Kopye", "Générer Nouveau"
- **NB:** Crypto.getRandomValues() — PAS Math.random()
- **URL:** `/tools/digital/generateur-mot-de-passe.html`

#### 20. Générateur QR Code
- **Input:** URL, Texte, WhatsApp, Email
- **Output:** QR Code image (itilize library qrcode.js via CDN)
- **Bouton:** "Télécharger PNG"
- **Library:** `https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js`
- **URL:** `/tools/digital/generateur-qr-code.html`

---

## 🔗 ESTRATEJI CTA → KOLONIH

### Règ Obligatwa
**CHAK tool** dwe genyen yon CTA Kolonih — adapte ak kontèks tool la:

| Tool | CTA Kolonih |
|------|-------------|
| Tous tools Finance | "Vann ebooks finansyè ou sou Kolonih.com →" |
| Business Plan | "Prèt? Vann aksè biznis plan ou sou Kolonih.com →" |
| Générateur Nom/Slogan | "Lanse boutik dijital ou sou Kolonih.com →" |
| Tous tools Startup | "Mete biznis ou anliy sou Kolonih.com →" |
| Tools Digital | "Vann fòmasyon dijital ou sou Kolonih.com →" |

### Promo Ajantika
Ajantika (ajantika.app, pwodwi REDPRINT SOLUTION): ajan IA ki reponn kliyan sou WhatsApp ak kòmantè Instagram, 7 jou esè gratis. Bwat `cta-kolonih cta-ajantika` sou chak paj, ant Kolonih ak WhatsApp.

### Style CTA
```html
<div class="cta-kolonih">
  <span>🛒</span>
  <p>Prèt pou vann pwodui dijital ou?</p>
  <a href="https://kolonih.com" target="_blank" class="btn-kolonih">
    Lanse sou Kolonih.com →
  </a>
</div>
```

---

## 🌐 SEO — RÈG OBLIGATWA

### Pou Chak Paj
```html
<!-- Title: 50-60 karaktè, keyword an premye -->
<title>Calculateur Bénéfice Gratuit | JenezBiznissou</title>

<!-- Description: 150-160 karaktè -->
<meta name="description" content="Kalkile bénéfice biznis ou an segond. Tool gratuit, san inscription. Marge, profit net, chiffre d'affaires — tout nan yon sèl klik.">

<!-- H1: youn sèlman, keyword ladan -->
<h1>Calculateur Bénéfice Gratuit pour Entrepreneurs</h1>

<!-- Contenu SEO: 200+ mo anba chak tool -->
```

### Lang Kontèks
- Tools: **Fransè** (pi bon pou SEO Google.fr/Google.ht)
- Descriptions paj: **Fransè**
- CTA WhatsApp: **Fransè** (pa gen kreyòl nan paj yo depi desanm 2026)
- Footer: **Fransè**

---

## 📊 ANALYTICS

Ajoute nan `<head>` chak paj:
```html
<!-- Google Analytics 4 -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-8ZE70LH5G8"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-8ZE70LH5G8');
</script>
```

Evènman pou track:
- `tool_used` — chak fwa kalkil fèt
- `cta_kolonih_click` — klik sou lyen Kolonih
- `cta_ajantika_click` — klik sou promo Ajantika
- `whatsapp_click` — klik sou WhatsApp opt-in
- `result_copied` — bouton "kopye" klike

---

## ✅ CHECKLIST AVANT PUSH

Anvan chak push sou GitHub:
- [ ] Tool la fonksyone sou mobile (320px min)
- [ ] Meta title + description prezan
- [ ] H1 prezan ak keyword
- [ ] CTA Kolonih prezan
- [ ] Bouton "Kopye" travay
- [ ] Rezilta klè epi vizib
- [ ] Contenu SEO 200+ mo anba tool
- [ ] Chajman paj < 2 segond
- [ ] Pa gen konsòl errors

---

## 🚀 ORDRE DÉVELOPPEMENT

```
Fase 1 (Semèn 1):  Homepage + 5 tools Finance
Fase 2 (Semèn 2):  5 tools Documents
Fase 3 (Semèn 3):  4 tools Startup + 3 tools Digital
Fase 4 (Semèn 4):  SEO final, sitemap.xml, Google Analytics, AdSense apply
```

---

*Dokiman sa kreye pa REDPRINT SOLUTION — Pou pwojè JENEZBIZNISSOU*  
*Dènye update: desanm 2026*
