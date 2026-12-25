SITE AMBIANCE CAFE RESTO - DEMONSTRATION P7 (FR / AR)
=====================================================

STATUT : DEMONSTRATION
Ce site est une demonstration : le restaurant "Ambiance Cafe Resto" est fictif.
- les prix affiches (1 200 DA, 1 600 DA, 1 800 DA) sont des exemples ;
- le telephone (+213000000000) et l'adresse ("Ton adresse ici") sont des placeholders ;
- les horaires ("Tous les jours, 12h a 00h") et la livraison ("Disponible dans toute la ville")
  sont des informations de demonstration.
Ces indications figurent aussi dans un bandeau "Demonstration" en haut de la page
(egalement traduit en arabe).
Ne pas publier ce site en l'etat comme site officiel d'un restaurant reel.

VERSION P7
- Vitrine francaise / arabe avec introduction animee, menu mobile, section photo de la salle
  du restaurant avant le pied de page, video du burger avec repli, polices auto-hebergees.
- Le site fonctionne sans JavaScript (la page reste en francais et les liens restent visibles).
- Les informations commerciales restent des exemples de demonstration.

CONTENU DU SITE
- index.html : structure HTML, metadonnees (description, Open Graph, Twitter Card, JSON-LD
  "Restaurant" statique) et politique de securite (CSP) en balise meta.
- assets/styles.css : feuille de style unique extraite de l'ancien index.html.
- assets/js/init.js : initialisation precoce (classe .js sur <html> avant le rendu).
- assets/js/app.js : scripts du site (tilt et poussiere, traduction FR/AR, menu mobile,
  piece 3D et introduction, lecture de la video) dans leur ordre d'origine.
- favicon.ico, assets/favicon-32.png, assets/apple-touch-icon.png : icones.
- assets/ : logo, video du burger (MP4 et WebM), image d'affiche et photo de la salle.
- assets/fonts/ : polices Unbounded, Sora, Noto Kufi Arabic et Noto Sans Arabic, avec leurs
  licences SIL Open Font License 1.1 (OFL-*.txt) et leur provenance (README.txt).
- README.txt : la presente notice, publique sur le site.
- Les copies d'origine des medias (assets-originaux/) restent hors livraison et ne doivent
  jamais etre deployees.

LANGUES (FRANCAIS / ARABE)
- Le site s'ouvre toujours en francais (langue par defaut, dir="ltr").
- Le selecteur "FR | AR" se trouve dans l'en-tete sur ordinateur et dans le panneau du menu
  mobile (bouton "Menu") sur mobile et tablette.
- Un clic sur "AR" traduit la page en arabe sans rechargement et passe en lecture de droite
  a gauche (lang="ar", dir="rtl"). Un clic sur "FR" retablit le francais.
- Le choix n'est pas memorise : chaque chargement repart en francais.
- Sans JavaScript, le selecteur de langue est masque et la page reste en francais.

PREVISUALISATION LOCALE
- Le mode recommande est HTTP. L'ouverture directe par double-clic (file://) n'est pas
  garantie par tous les navigateurs avec la CSP stricte (sans file:) : Chrome et Edge 159
  l'acceptent encore, mais ce n'est pas un mode supporte.
- Depuis la racine du depot :
    node scripts/build.mjs
    node scripts/stage-pages.mjs
    node scripts/serve.mjs
  puis ouvrir http://127.0.0.1:8787/ dans Chrome ou Edge.
- scripts/serve.mjs sert pages-dist/ (ou dist/ a defaut) avec les en-tetes de securite,
  sans exposer _headers ni les fichiers de developpement.
- Pour tester le Worker Cloudflare en local (sans compte Cloudflare), lancer apres le build :
    npx wrangler@4.177.0 dev --config wrangler.jsonc
  puis verifier avec : node scripts/verify-local.mjs http://127.0.0.1:8787/
  (le Worker local repond en HTTP ; la redirection 308 HTTP -> HTTPS ne s'applique
  qu'aux hotes de production, elle est couverte par les tests unitaires).

SECURITE
- CSP stricte : default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:;
  font-src 'self'; media-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none';
  object-src 'none'. Aucun 'unsafe-inline', aucun 'unsafe-eval', aucun file:, aucune ressource
  externe. La balise meta s'applique sur GitHub Pages et Cloudflare.
- Cloudflare : l'en-tete HTTP Content-Security-Policy ajoute frame-ancestors 'none'. Le Worker
  (src/worker.js) force HTTP -> HTTPS (redirection permanente 308), applique HSTS
  (max-age=31536000, sans includeSubDomains ni preload pour workers.dev), X-Content-Type-Options:
  nosniff, X-Frame-Options: DENY, Referrer-Policy, Permissions-Policy et
  Cross-Origin-Opener-Policy. Le fichier cloudflare/_headers est copie dans dist/_headers
  pour Cloudflare et n'est jamais publie sur GitHub Pages.
- GitHub Pages : HSTS et redirection HTTP -> HTTPS sont fournis par GitHub. GitHub Pages ne
  permet pas de definir d'en-tetes HTTP personnalises (pas de CSP HTTP, frame-ancestors,
  X-Frame-Options, nosniff ni Permissions-Policy) ; la CSP meta reste active.
- Aucun secret, aucune API Key, aucun token, aucun mot de passe dans le site, le depot ou les
  fichiers deployes. Le site n'utilise aucun formulaire, cookie, stockage navigateur, appel
  reseau, script tiers ni dependance externe.
- Aucune administration ni authentification n'est presente ou prevue dans cette phase.
  Ne jamais ajouter de page admin, de login ou de secret dans ce depot public ni sur GitHub
  Pages : une future administration devra etre portee par un Worker dedie protege par
  Cloudflare Access (MFA) ou par une authentification serveur complete.
- Secrets futurs : uniquement via Cloudflare Worker Secrets (wrangler secret put NOM) ou le
  secret d'environnement GitHub "production" nomme CF_API_TOKEN, configures par le proprietaire.
  Ne jamais committer .env, .dev.vars, .wrangler/ ni un jeton.

ARCHITECTURE DE DEPLOIEMENT
- Depot public : https://github.com/cefy636-lang/ambiance-caf-resto-1 (branche main).
- GitHub Pages : https://cefy636-lang.github.io/ambiance-caf-resto-1/
- Cloudflare Worker existant : ambiance-caf-resto-1
  https://ambiance-caf-resto-1.dzweb.workers.dev/ (nom, URL et compatibility_date conserves).
- Le processus de build produit un dossier dist/ unique a partir d'une liste blanche explicite
  (scripts/site-manifest.mjs). Sont exclus : assets-originaux/, archives ZIP, rapports,
  sauvegardes, .env, .dev.vars, .wrangler/, node_modules/, dist/, build/.
- GitHub Actions (.github/workflows/deploy.yml) construit et teste dist/, publie GitHub Pages
  a partir de pages-dist/ (copie de dist/ sans _headers), deploie le Worker avec Wrangler,
  puis verifie les SHA-256, les en-tetes, HTTPS, la surface exposee et la desactivation des
  Version URLs. Le token Cloudflare est fourni par le secret d'environnement GitHub
  "production" nomme CF_API_TOKEN ; il n'est jamais ecrit dans un fichier.
- La publication GitHub Pages par workflow necessite que la source Pages du depot soit
  configuree sur "GitHub Actions" par le proprietaire (reglage externe, non modifie par le code).
- preview_urls = false dans wrangler.jsonc : les Version URLs publiques doivent etre desactivees
  au deploiement. Observabilite conservee avec redact_query_string = true.
- Tests et verification : node scripts/verify-dist.mjs, node scripts/security-check.mjs,
  node --test tests/*.test.mjs, node scripts/verify-local.mjs (Worker local), puis
  node scripts/verify-deploy.mjs apres deploiement.
- Le Worker (src/worker.js) importe ses en-tetes depuis src/security-headers.js (module
  partage avec les scripts de verification) ; il n'exporte que son handler par defaut.

A COMPLETER / RECOMMANDATIONS (non appliquees sans validation)
- Choisir l'origine canonique (par exemple le Worker sur un domaine personnalise) avant
  d'ajouter <link rel="canonical">, og:url, og:image, twitter:image et les champs url/image
  du JSON-LD. Aucune URL canonique n'est imposee pour l'instant.
- Ajouter robots.txt et sitemap.xml lorsque l'origine canonique sera validee. Un robots.txt
  ou une URL non listee ne protege jamais une administration.
- L'ancien depot public redondant cefy636-lang/ambiance-caf-resto- (version P6) n'est pas
  supprime ni archive par ce changement : une decision explicite du proprietaire est requise.
- Proteger la branche main (pull request, verifications, interdiction de force-push) et
  limiter les droits de l'environnement GitHub "production" a la branche main.

NOTES
- Les informations commerciales affichees dans la page sont des EXEMPLES de demonstration
  (bandeau "Demonstration" en haut de la page) : telephone, adresse, prix, horaires et
  livraison. Elles n'ont pas ete recopiees dans les metadonnees ni dans le JSON-LD.
- En arabe, ces memes informations sont traduites telles quelles (prix en dinars algeriens,
  telephone et adresse inchanges en tant que valeurs) : ce sont toujours des exemples.
- L'intro avec le logo dure environ 3 secondes ; un clic ou la touche Echap la passe.
  Avec prefers-reduced-motion, l'intro et les animations sont desactivees.
- Pour modifier le site : editer index.html, assets/styles.css et assets/js/*.js, puis
  relancer le build et les tests avant toute publication.
