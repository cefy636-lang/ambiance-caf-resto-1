// Liste blanche explicite des fichiers du site P7 sécurisé.
// Toute addition ou suppression doit être volontaire et revue.

export const PUBLIC_FILES = Object.freeze([
  'index.html',
  'README.txt',
  'favicon.ico',
  'assets/README.txt',
  'assets/apple-touch-icon.png',
  'assets/burger-dore-poster.webp',
  'assets/burger-dore.mp4',
  'assets/burger-dore.webm',
  'assets/dirha_fe_fond_écran_dirhoum_13bebc47_2K.jpg',
  'assets/favicon-32.png',
  'assets/favicon.ico',
  'assets/logo-ambiance.webp',
  'assets/styles.css',
  'assets/js/init.js',
  'assets/js/app.js',
  'assets/fonts/OFL-NotoKufiArabic.txt',
  'assets/fonts/OFL-NotoSansArabic.txt',
  'assets/fonts/OFL-Sora.txt',
  'assets/fonts/OFL-Unbounded.txt',
  'assets/fonts/README.txt',
  'assets/fonts/noto-kufi-arabic-arabic.woff2',
  'assets/fonts/noto-sans-arabic-arabic.woff2',
  'assets/fonts/sora-latin-ext.woff2',
  'assets/fonts/sora-latin.woff2',
  'assets/fonts/unbounded-latin-ext.woff2',
  'assets/fonts/unbounded-latin.woff2',
]);

// Fichier consommé par le serveur d'assets Cloudflare, jamais publié.
export const CLOUDFLARE_ONLY_FILES = Object.freeze(['_headers']);
export const CLOUDFLARE_HEADERS_SOURCE = 'cloudflare/_headers';

// Fichiers dont l'intégrité est vérifiée en priorité après déploiement.
export const ESSENTIAL_FILES = Object.freeze([
  'index.html',
  'assets/styles.css',
  'assets/js/init.js',
  'assets/js/app.js',
  'assets/dirha_fe_fond_écran_dirhoum_13bebc47_2K.jpg',
  'assets/fonts/noto-kufi-arabic-arabic.woff2',
  'assets/fonts/noto-sans-arabic-arabic.woff2',
  'assets/fonts/sora-latin-ext.woff2',
  'assets/fonts/sora-latin.woff2',
  'assets/fonts/unbounded-latin-ext.woff2',
  'assets/fonts/unbounded-latin.woff2',
  'assets/burger-dore.mp4',
  'assets/burger-dore.webm',
  'assets/burger-dore-poster.webp',
  'assets/logo-ambiance.webp',
  'favicon.ico',
  'assets/favicon-32.png',
  'assets/favicon.ico',
  'assets/apple-touch-icon.png',
]);

// Empreintes SHA-256 des ressources P7 d'origine qui doivent rester
// strictement identiques (octet pour octet) après extraction CSS/JS.
export const P7_BASELINE_UNCHANGED = Object.freeze({
  'assets/README.txt': '01BA4719C80B6FE911B091A7C05124B64EEECE964E09C058EF8F9805DACA546B',
  'assets/apple-touch-icon.png': '059883526E677AEAAAECC705F8C59D900E3C35FC2EF2A3DEAE8EA918A52EDB40',
  'assets/burger-dore-poster.webp': '5D9D3E41FC55ED6058E65A9FCFC0B1D222A60ABD641BBC79E0D6196C6017795B',
  'assets/burger-dore.mp4': 'CCD0F692A21DD1614DD968C3909FEEE34B808CE4518052897854E16A811D905B',
  'assets/burger-dore.webm': '5719120802CB8EAFDBEA4A6AA9EDBBCECA65525D9C52429330710F47E8673A1D',
  'assets/dirha_fe_fond_écran_dirhoum_13bebc47_2K.jpg': '353675538FAB0A1289F3E7D55B2FC0A1740BFC8A992469B1ECE3BFA3F33B30CB',
  'assets/favicon-32.png': '4D5ED50A4B35AE9F9F01ABED7A59222C60BD8C5FDE173646812B05221025FD88',
  'assets/favicon.ico': '3CE781F54C7519E1949B6335C8A12928C405948D98085159025ECCF9EE02461C',
  'assets/fonts/OFL-NotoKufiArabic.txt': '07FC70BFEB985CC1A87A8587D0A0C80BAB11C86C9DC3FD95B6F0CB332F983E96',
  'assets/fonts/OFL-NotoSansArabic.txt': '07FC70BFEB985CC1A87A8587D0A0C80BAB11C86C9DC3FD95B6F0CB332F983E96',
  'assets/fonts/OFL-Sora.txt': 'BA0B9729C9428BA79A0459AB8EC575791B51509DBEC213E383D0316D37FEC299',
  'assets/fonts/OFL-Unbounded.txt': '31E5D4E83955E7103C34570DD49B0570EF490800BD65B42923C0DD02445263B3',
  'assets/fonts/README.txt': '86D64EB91DA6EC6F0E36CC0D291385DD5B6485BD9E6DE6710D6CD4D9667B8F57',
  'assets/fonts/noto-kufi-arabic-arabic.woff2': '01290C72F7179C551D8EEF0B5E190615B082A5876E3ABACCA88E341E0E1FAFE9',
  'assets/fonts/noto-sans-arabic-arabic.woff2': 'CE85091F020920B65762B387B194EF59457EA5B25B760F2DCC35240A94BB8669',
  'assets/fonts/sora-latin-ext.woff2': 'C163C536F68BEFD99A83D4F17E8B88030E7F54229688A45C44F70C7149DB7385',
  'assets/fonts/sora-latin.woff2': 'FA26406EEDA9A3C6EC3D9EA8813C3045D6DC755E30C716D5C094E8EF43BE5A7F',
  'assets/fonts/unbounded-latin-ext.woff2': '845E1C9FE2E9A7BFBEDFEB447FBEBA4BC1B5ECD6246277910CCDAAD35A7A532C',
  'assets/fonts/unbounded-latin.woff2': '22F9B928AA3928A896340422B54D690FBB5875C30EAE4C106F029C61F2289FD6',
  'assets/logo-ambiance.webp': '01EFE22D83A834B46902BD0E66D3CFACB84BB8859933BF2B6E3D47D2116BEA97',
  'favicon.ico': '3CE781F54C7519E1949B6335C8A12928C405948D98085159025ECCF9EE02461C',
});
