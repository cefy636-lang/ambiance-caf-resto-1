POLICES AUTO-HEBERGEES - AMBIANCE CAFE RESTO
============================================

Le site n'appelle plus Google Fonts : les polices sont stockees dans ce dossier
et chargees par le fichier index.html (regles @font-face dans la balise <style>).

CONTENU
- unbounded-latin.woff2 / unbounded-latin-ext.woff2 :
  police Unbounded (variable, graisses 200 a 900), utilisee pour les titres,
  le logo, les boutons et les libelles. Source : Google Fonts, version v12.
- sora-latin.woff2 / sora-latin-ext.woff2 :
  police Sora (variable, graisses 100 a 800), utilisee pour le texte courant.
  Source : Google Fonts, version v17.
- noto-kufi-arabic-arabic.woff2 :
  police Noto Kufi Arabic (variable, graisses 100 a 900), utilisee pour les
  titres et libelles arabes (sous-ensemble arabe uniquement). Source :
  Google Fonts, version v27.
- noto-sans-arabic-arabic.woff2 :
  police Noto Sans Arabic (variable, graisses 100 a 900), utilisee pour le
  texte courant arabe (sous-ensemble arabe uniquement). Source :
  Google Fonts, version v33.
- OFL-Unbounded.txt / OFL-Sora.txt / OFL-NotoKufiArabic.txt / OFL-NotoSansArabic.txt :
  licences SIL Open Font License 1.1 fournies par les auteurs. Ces licences
  autorisent l'hebergement et la redistribution des polices, y compris dans
  un site web.

SOUS-ENSEMBLES (unicode-range)
Chaque police latine est fournie en deux sous-ensembles : "latin" (caracteres
francais et europeens de base) et "latin-ext" (Europe centrale et orientale).
Pour le contenu francais actuel du site, le navigateur ne telecharge que les
fichiers "latin". Les fichiers "latin-ext" sont conserves pour d'eventuels
ajouts de texte (noms de plats, langues supplementaires).

Les deux polices arabes ne contiennent que le sous-ensemble arabe (fichier
"-arabic.woff2") et sont declarees avec un unicode-range arabe : en francais,
elles ne sont jamais telechargees ; en arabe, elles ne servent qu'aux
caracteres arabes, les noms propres latins (Ambiance, noms des burgers)
restant affiches avec Unbounded et Sora.

NE PAS SUPPRIMER CE DOSSIER : sans lui, le navigateur utiliserait les polices
de remplacement (Arial Black / Segoe UI) et les titres seraient differents.
