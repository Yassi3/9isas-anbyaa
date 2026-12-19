# 9isas l'Anbyaa — قصص الأنبياء

Site w application Android dyal 9isas l'anbyaa b **darija, l3arabiya w français**:
10 9isas b rosom anime, vidéos l lmochtarikin b key mtrbet b Gmail,
ichtirak **30 DH / chhar**, PWA, w law7at admin b misba7 w 3 loghat.

*Site et application Android des histoires des prophètes en **darija, arabe et français** :
10 histoires illustrées en style anime, vidéos pour abonnés avec clé liée au Gmail,
abonnement **30 DH / mois**, PWA, et panneau d'administration trilingue.*

- 🌐 Site : https://9isas-anbyaa.brahim-tobika16.workers.dev/
- 🔐 Admin : https://9isas-anbyaa.brahim-tobika16.workers.dev/admin.html

## ⚠️ Repo PRIVATE — mohim bzaf / très important

Had lrepo khasso yb9a **PRIVATE** f GitHub, hit `config.js` fih:

- l'anon/publishable key dyal Supabase (key 3omomi b design w ma7mi b Row Level Security, walakin ma kayn lach ytncher),
- w numero WhatsApp dyal l'ichtirak.

`config.example.js` howa l'exemple bla valeurs 7a9i9iya.
**Ma t7otch abadan** secret/service key dyal Supabase, mot de passe admin,
wla keystore dyal Android (`.keystore`) f GitHub — homa deja f `.gitignore`.

*Ce dépôt doit rester **PRIVÉ** sur GitHub : `config.js` contient la clé
anon/publique Supabase (publique par conception, protégée par RLS) et le
numéro WhatsApp. Ne commitez jamais la clé secrète Supabase, le mot de
passe admin ni le keystore Android.*

## 📱 Application Android (APK)

L'application kayna f dossier `app/` (Capacitor). Hiya ghir **site l3amm**
(bla law7at admin). Bach t3awd tsawb APK:

```bash
cd app
npm install
./sync-www.sh        # kaycopi site l app/www (bla admin)
npx cap sync android
cd android
./gradlew assembleRelease
# APK: app/build/outputs/apk/release/app-release.apk
```

Signature release katsta3mel keystore **kharaj lrepo** (`keystore.properties`
ma kaytcommitach). Khalli keystore w mot de passe dyalo f blasa amina:
ila dayya3tihom, ma ghadi t9derch t7addet l'application b nafs signature.

*L'application Android (dossier `app/`, Capacitor) contient uniquement le
site public, sans le panneau d'administration. Gardez le keystore de
signature hors du dépôt, en lieu sûr.*

## 🛠️ Développement / tatwir

Site statique bla build: fta7 `index.html` b serveur local, b7al:

```bash
python3 -m http.server 8000
# http://localhost:8000
```

Backend: Supabase (Postgres + Auth + RLS), schema f `supabase/schema.sql`.
Hébergement: Cloudflare Workers (static assets).

---

> ## ✅ NOSKHA WA7DA — HADI HIYA LI TNCHER
> Kayna **noskha wa7da** dyal site: `9isas-anbyaa-FINAL.zip`
> (cache `qisas-v18-admin-tarjama`). Fiha kolchi: mascot, rosom anime,
> khazna + rrabt lkey b Gmail, admin b lmisba7 **w b 3 loghat**
> (darija/3arabiya/français, hta law7a), tarjama khdama, w islahat l'audit.
> **Ay zip 9dim akhor (v14, v15, v16, preview-merged...) OBSOLETE —
> ma tncherouch.** L'backup `backup-v15-2026-12-19.zip` kayn ghir
> l l'aman, machi l nncher. SQL dyal Gmail deja tkhaddem f
> Supabase — **ma kayn hta SQL jdid** l had lversion.

Site kamel b **darija, l3arabiya w français**: 10 dyal 9isas l'anbyaa b rosom anime, vidéos msdoudin b key (khazna), ichtirak **30 DH / chhar**, PWA (kaytsabbeb b7al application), w law7at admin.

- Site: https://9isas-anbyaa.brahim-tobika16.workers.dev/
- Admin: https://9isas-anbyaa.brahim-tobika16.workers.dev/admin.html
- Contact: WhatsApp + brahim.tobika16@gmail.com
- Toro9 lkhlas: virement bancaire, CashPlus, Wafacash, PayPal (bla ma3loumat bancaire f site — lkhlas kaytfaham m3a lmochtarik f WhatsApp)

## ⚠️ Version jdida (key mtrbet b Gmail): khotwat nncher b tartib

Had lversion zadt **rrabt b Gmail**: kol key kaytfa33el ghir marra wa7da,
w kaytrbet b lawel Gmail dkhel bih lmochtarik. Naft lGmail + naft lkey
y9der yrja3 htal tsali moddat l'ichtirak, w Gmail akhor b nafs lkey
marfoud — haka lkey ma kaytcharekch bin nass.

**Tartib mohim bzaf — SQL lawel, men be3d zip:**

1. **Supabase lawel**: dkhol l Supabase > **SQL Editor** > **New query**,
   lsa9 lcode dyal `supabase/migration-email-binding.sql` kamel, w klik
   **Run**. Khass yban lik **Success**. (Lkeys l9dam ghadi yb9aw khaddamin:
   ghadi ytrbtou b lawel Gmail ydkhel bihom men be3d.)
2. **Men be3d Cloudflare**: ncher zip jdid b tari9a lte7t.
   Ila ncherti zip 9bel SQL, lkeys ma ghadi ykhdmouch.

> **B ssara7a**: lGmail li kaykteb lmochtarik howa ghir **ta3rif**
> (identification), machi t7a99o9 mn lmilkiya: site ma kayssift hta code
> l lGmail bach y2akked belli howa dyalo b lfi3l. Lfa2ida hiya belli lkey
> kaytrbet b Gmail wa7ed w ma kaytcharekch, w nta kat3ref kol mochtarik
> b Gmail dyalo f law7a. Ila mochtarik baddel Gmail dyalo, dkhol l law7a >
> Mochtarikin > **7ayyed rrabt Gmail** 3la lkey dyalo, w ghadi ytrbet
> b Gmail jdid lawel marra ydkhel bih.

## Kifach tncher version jdida (Cloudflare)

1. Télécharger zip f téléphone.
2. Cloudflare > **Workers & Pages** > **9isas-anbyaa** > **Settings** > hbat l taht > **Delete** w akked.
3. **Create** > **Upload assets**, smi lprojet **9isas-anbyaa** b dabt.
4. Uploadi zip w wrak **Deploy**. Lien ghadi yb9a howa nafsso.
5. Fta7 site w dir refresh. Ila ban lik design l9dim, sedd onglet w 3awd fta7o (cache).

Keys, vidéos w compte admin kaynin f Supabase, ma ghadi ytbadlou b walou mli katbaddel milfat site.

## Law7at admin

- Dkhol l `/admin.html`, wrak 3la **silsila dyal lmisbah** bach ych3el w tban lik carte dyal dkhol.
- Law7a b **3 loghat**: boutons Darija / العربية / Français lfou9 (f saf7at dkhol w f law7a). L3arabiya katwli RTL, w logha li khtarti katb9a m7fouda w hiya nafs logha dyal site.
- Dkhol b email w mot de passe dyal admin (dyal Supabase Auth). Ma tsift mot de passe l hta wahed.
- **Vidéos**: zid vidéo b titre, 9issa, w lien (YouTube Unlisted / Vimeo / MP4), khalliha manchoura, w Save.
- **Mochtarikin**: onglet lawel f law7a. Kayban lik kol mochtarik b **Gmail dyalo** (mli yfa33el lkey), smiyto, l7ala (khaddam / mazal ma tfa33elch / sala / m7abbas), wa9tach kayssali w ch7al ba9i, akher dkhol, w ch7al mn marra dkhel. T9der t9elleb b Gmail wla smiya, t7bes (revoke) wla trja3 tkhaddem ay key, **t7ayyed rrabt Gmail** ila lmochtarik baddel Gmail dyalo, wla tmsa7 lkey b neha2i. Lfou9 kaynin statistiques: mochtarikin mfa33lin, keys khaddamin, vidéos manchourin, w keys ghadi yssaliw f 7 iyam.
- **Sawb key**: sawb key l kol mochtarik b modda (30/90/365 youm wla modda okhra), smiya ikhtiyariya. Key kayban **ghir marra wa7da** — copih w sifto l mochtarik f WhatsApp. Lawel marra ydkhel bih b Gmail dyalo, lkey ghadi ytrbet b dak lGmail w ma ghadi ykhdem m3a hta Gmail akhor.

## Vidéos

1. Télécharger vidéo f téléphone, fta7 YouTube, **+ > Upload a video**.
2. F **Visibility** khtar **Unlisted** (machi Public, machi Private).
3. Copi lien dyal vidéo w zido f law7at admin, section Vidéos.

**Vidéo gratuite**: bach twalli vidéo Adam hiya lgratuite f site, 7ot lien YouTube dyalha f `FREE_VIDEO_URL` f `config.js`, men be3d 3awd ncher zip.

## Backend (Supabase) — deja m9ad

- Projet Supabase `9isas-anbyaa`, schema f `supabase/schema.sql` (tables: `app_admins`, `access_keys` b `bound_email`/`activated_at`, `videos` + RPC `validate_access_key(p_key, p_email)`). L'migration mn version 9dima: `supabase/migration-email-binding.sql`.
- Keys kaytsajlo ghir b hash (SHA-256), ma kaybanouch f base de données.
- Public sign-ups msdoudin. Ghir email li f `app_admins` howa admin.
- **Ma tsta3melch secret/service key f site**, w ila tsift lik ghalatan f ay blasa, msa7ha mn Supabase > Settings > API Keys. Site kaykhdem ghir b anon/publishable key li f `config.js`.

## Milfat

- `index.html` / `app.js` / `i18n.js` — site l3amm b 3 loghat
- `admin.html` / `admin.js` / `admin-i18n.js` / `lamp.js` — law7at admin b misbah w 3 loghat
- `styles.css`, `logo.svg/png`, `mascot.webp/png`, `images/story-01..10.webp/jpg`, `sounds/`
- `manifest.webmanifest`, `sw.js`, icons — PWA (ma kaycachech admin wla Supabase)
- `config.js` — Supabase URL, anon key, WhatsApp, `FREE_VIDEO_URL`
- `_headers` — sécurité (CSP)
