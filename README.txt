SITE AMBIANCE CAFE RESTO - ARCHIVE DE DEMONSTRATION (P6)
=========================================================

STATUT : DEMONSTRATION
Ce site est une demonstration : le restaurant "Ambiance Cafe Resto" est fictif.
- les prix affiches (1 200 DA, 1 600 DA, 1 800 DA) sont des exemples ;
- le telephone (+213000000000) et l'adresse ("Ton adresse ici") sont des placeholders ;
- les horaires ("Tous les jours, 12h a 00h") et la livraison ("Disponible dans toute la ville")
  sont des informations de demonstration.
Ces indications figurent aussi dans un bandeau "Demonstration" en haut de la page
(egalement traduit en arabe).
Ne pas publier ce site en l'etat comme site officiel d'un restaurant reel.

ARCHIVE DE LIVRAISON
- Ce dossier correspond a l'archive "ambiance-site-fr-ar.zip" (version de demonstration P6,
  francais / arabe).
- L'archive "ambiance-site-demo-final.zip" (version P5, francais uniquement) et l'ancienne
  archive "ambiance-site.zip" (etat pre-P1) sont conservees intactes : ne pas les utiliser
  pour cette version.

LANGUES (FRANCAIS / ARABE)
- Le site s'ouvre toujours en francais (langue par defaut, dir="ltr").
- Le selecteur "FR | AR" se trouve dans la partie superieure du site :
  * sur ordinateur (ecran de plus de 860 px) : dans l'en-tete, a droite des liens
    "Menu" et "Commander" (a gauche des liens en arabe, par symetrie) ;
  * sur mobile et tablette (ecran de 860 px ou moins, avec JavaScript) : dans le panneau
    qui s'ouvre avec le bouton "Menu", sous les deux liens.
- Un clic sur "AR" traduit instantanement toute la page en arabe, sans rechargement,
  et passe la page en lecture de droite a gauche (lang="ar", dir="rtl").
- Un clic sur "FR" retablit le francais (lang="fr", dir="ltr").
- Le choix n'est pas memorise : chaque nouveau chargement de la page repart en francais.
- Sans JavaScript, le selecteur est masque et la page reste en francais.
- Les noms propres (Ambiance, Ambiance Cafe Resto, Ambiance Classic, Double Plasma,
  Noir Truffe) restent en caracteres latins ; le reste des textes est traduit.
- Les metadonnees (description, Open Graph, Twitter Card, JSON-LD) restent en francais ;
  seul le titre de l'onglet du navigateur est traduit dynamiquement en arabe.

COMMENT L'OUVRIR
1. Clic droit sur le fichier "ambiance-site-fr-ar.zip" > "Extraire tout..." (ne l'ouvre pas depuis le ZIP).
2. Ouvre le dossier extrait "ambiance-site".
3. Double-clique sur "index.html". Il s'ouvre dans le navigateur (Chrome ou Edge, versions testees ;
   Firefox et Safari n'ont pas ete testes). Aucun serveur ni installation n'est necessaire,
   et Internet n'est pas necessaire.

CONTENU DE L'ARCHIVE DE DEMONSTRATION
- index.html : le site (HTML, CSS et JavaScript dans ce seul fichier), avec ses
  metadonnees pour les moteurs de recherche et les partages (description, Open Graph,
  Twitter Card, donnees structurees JSON-LD "Restaurant").
- README.txt : la presente notice.
- favicon.ico : la petite icone de l'onglet du navigateur (a la racine du dossier).
- assets/ : les medias du site, en fichiers separes :
  * logo-ambiance.webp : le logo (en-tete, intro et piece 3D).
  * burger-dore.mp4 : la video du burger (compressee, sans piste audio).
  * burger-dore.webm : la meme video au format WebM (repli pour les navigateurs
    qui ne lisent pas le MP4). Le site ne la charge que si le MP4 n'est pas lisible.
  * burger-dore-poster.webp : l'image affichee avant la lecture de la video.
  * favicon-32.png, apple-touch-icon.png : icones du site (onglet, raccourci mobile).
  * fonts/ : les polices du site, avec leurs licences et le detail de leur provenance
    (README.txt dans le dossier fonts/) :
    - Unbounded et Sora (polices latines, utilisees en francais et pour les noms propres) ;
    - Noto Kufi Arabic et Noto Sans Arabic (polices arabes, utilisees uniquement
      lorsque la page est affichee en arabe).
  IMPORTANT : garde le dossier "assets" et le fichier "favicon.ico" a cote de
  index.html (ne les separe pas et ne les renomme pas), sinon le logo, la video
  ou les polices ne s'afficheront plus.
- assets-originaux/ : copies d'origine de la video (avec audio) et du logo, conservees
  dans le dossier de travail. Le site ne les utilise pas ; elles ne sont pas incluses
  dans l'archive de demonstration "ambiance-site-fr-ar.zip".

NAVIGATION SANS JAVASCRIPT
- Avec JavaScript, le menu mobile s'ouvre avec le bouton "Menu" (Entree ou clic) et se ferme
  avec Echap, un clic exterieur ou le choix d'un lien.
- Sans JavaScript, le bouton mobile est masque et les liens "Menu" et "Commander" restent
  visibles et utilisables dans l'en-tete. Le selecteur de langue, qui a besoin de
  JavaScript, est alors masque (la page reste en francais).

POLICES ET FONCTIONNEMENT HORS LIGNE (A SAVOIR)
- Les polices Unbounded et Sora sont integrees au site (dossier assets/fonts/).
  Elles ne sont pas telechargees depuis Internet.
- Les textes arabes utilisent deux polices arabes integrees au meme dossier
  (Noto Kufi Arabic pour les titres et libelles, Noto Sans Arabic pour le texte courant,
  licence SIL Open Font License 1.1). Elles ne sont chargees que lorsque l'arabe est affiche.
- Le site n'appelle aucune ressource externe : il s'affiche de la meme facon avec
  ou sans Internet, et fonctionne aussi en ouvrant index.html directement (file://).
- Licences : Unbounded, Sora, Noto Kufi Arabic et Noto Sans Arabic sont distribuees sous
  licence SIL Open Font License 1.1 (fichiers de licence inclus dans assets/fonts/).
  Elles peuvent etre utilisees gratuitement sur un site, y compris commercial, et etre
  hebergees avec le site.

SECURITE
- index.html contient une politique de securite (Content-Security-Policy) qui limite
  les ressources chargees au dossier du site et bloque les ressources externes.
- Si le site est un jour mis en ligne sur un hebergement, il est recommande de
  definir aussi cette politique dans les en-tetes HTTP du serveur (voir ci-dessous),
  car certains navigateurs ou hebergeurs peuvent ignorer la balise meta.

A COMPLETER QUAND LE SITE SERA EN LIGNE (adresse du site / domaine)
- Dans index.html : ajouter <link rel="canonical" href="https://VOTRE-DOMAINE/">,
  <meta property="og:url" ...>, <meta property="og:image" ...>,
  <meta name="twitter:image" ...> et, dans le JSON-LD, "url" et "image".
  (Non remplis volontairement : ils exigent l'adresse definitive du site.)
- Ajouter a la racine un fichier robots.txt et un fichier sitemap.xml.
- En-tete HTTP conseille : Content-Security-Policy: default-src 'none';
  script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
  img-src 'self' data:; font-src 'self'; media-src 'self'; connect-src 'self';
  base-uri 'none'; form-action 'none'; object-src 'none'

NOTES
- Les informations commerciales affichees dans la page sont des EXEMPLES de demonstration
  (bandeau "Demonstration" en haut de la page) :
  * le numero de telephone (tel:+213000000000) ;
  * l'adresse ("Ton adresse ici") ;
  * les prix des burgers (1 200 DA, 1 600 DA, 1 800 DA) ;
  * les horaires ("Tous les jours, 12h a 00h") et la livraison ("Disponible dans toute la ville").
  Elles n'ont pas ete recopiees dans les metadonnees ni dans les donnees structurees
  (JSON-LD) tant qu'elles ne sont pas confirmees.
- En arabe, ces memes informations sont traduites telles quelles (prix en dinars algeriens
  "djedj", telephone et adresse inchanges en tant que valeurs) : ce sont toujours des
  exemples de demonstration, aucune information reelle n'a ete ajoutee.
- Une fois les vraies informations connues, il faudra les remplacer dans la page (en francais
  et en arabe), retirer ou adapter le bandeau "Demonstration", puis les ajouter dans le
  JSON-LD (telephone, address, openingHoursSpecification, priceRange...), sans inventer.
- L'intro avec le logo dure environ 3 secondes. Clique dessus pour la passer.
- Pour modifier le site : ouvre index.html avec un editeur de texte (Bloc-notes, VS Code).
