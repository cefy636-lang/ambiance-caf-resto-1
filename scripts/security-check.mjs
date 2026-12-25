// Contrôles statiques de sécurité et de non-régression du site P7 sécurisé.
// Usage : node scripts/security-check.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  PUBLIC_FILES,
  ESSENTIAL_FILES,
  P7_BASELINE_UNCHANGED,
} from './site-manifest.mjs';
import { CONTENT_SECURITY_POLICY, SECURITY_HEADERS } from '../src/security-headers.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const problems = [];
const checks = {};
const fail = (message) => problems.push(message);
const read = (relative) => fs.readFileSync(path.join(ROOT, ...relative.split('/')), 'utf8');
const sha256 = (relative) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, ...relative.split('/')))).digest('hex').toUpperCase();

const html = read('index.html');
const css = read('assets/styles.css');
const initJs = read('assets/js/init.js');
const appJs = read('assets/js/app.js');
const workerJs = read('src/worker.js');
const headersFile = read('cloudflare/_headers');
const wranglerText = read('wrangler.jsonc');
const workflow = read('.github/workflows/deploy.yml');

// ---------- 1. CSP stricte (meta + en-têtes Cloudflare) ----------
const expectedMetaCsp = CONTENT_SECURITY_POLICY.replace("; frame-ancestors 'none'", '');
const metaCsp = (html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/) || [])[1] || '';
checks.metaCspExact = metaCsp === expectedMetaCsp;
if (!checks.metaCspExact) fail(`CSP meta inattendue: ${metaCsp}`);
checks.metaCspMatchesCspMetaCount = (html.match(/http-equiv="Content-Security-Policy"/g) || []).length === 1;
if (!checks.metaCspMatchesCspMetaCount) fail('La CSP meta doit être unique');
for (const [label, value] of [['meta', metaCsp], ['http Cloudflare', CONTENT_SECURITY_POLICY], ['_headers', headersFile]]) {
  if (/unsafe-inline/i.test(value)) fail(`CSP ${label}: unsafe-inline interdit`);
  if (/unsafe-eval/i.test(value)) fail(`CSP ${label}: unsafe-eval interdit`);
  if (/(^|[\s;])file:/i.test(value)) fail(`CSP ${label}: file: interdit`);
  if (/https?:\/\//i.test(value)) fail(`CSP ${label}: source externe interdite`);
}
if (/frame-ancestors/.test(metaCsp)) fail('frame-ancestors ne doit pas être dans la balise meta');
if (!/frame-ancestors 'none'/.test(CONTENT_SECURITY_POLICY)) fail("frame-ancestors 'none' manquant dans la CSP HTTP");
if (!/frame-ancestors 'none'/.test(headersFile)) fail("frame-ancestors 'none' manquant dans _headers");
checks.securityHeaders = Object.keys(SECURITY_HEADERS);

// ---------- 2. Structure HTML : aucun script inline exécutable, aucun style inline ----------
const scriptTags = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const jsonLd = scriptTags.filter((m) => /type="application\/ld\+json"/.test(m[1]));
const externalScripts = scriptTags.filter((m) => /\bsrc="([^"]+)"/.test(m[1]));
const inlineExecutable = scriptTags.filter((m) => !jsonLd.includes(m) && !externalScripts.includes(m));
checks.jsonLdBlocks = jsonLd.length;
checks.externalScripts = externalScripts.map((m) => (m[1].match(/\bsrc="([^"]+)"/) || [])[1]);
checks.inlineExecutableScripts = inlineExecutable.length;
if (jsonLd.length !== 1) fail('JSON-LD statique manquant ou dupliqué');
if (inlineExecutable.length !== 0) fail(`Script(s) inline exécutable(s) détecté(s): ${inlineExecutable.length}`);
if (JSON.stringify(checks.externalScripts) !== JSON.stringify(['assets/js/init.js', 'assets/js/app.js'])) fail(`Scripts externes inattendus: ${JSON.stringify(checks.externalScripts)}`);
if (html.indexOf('<script src="assets/js/init.js"></script>') > html.indexOf('<body>')) fail('init.js doit être chargé dans <head> avant le corps');
if (html.indexOf('<script src="assets/js/app.js"></script>') < html.indexOf('</footer>')) fail('app.js doit être chargé après le contenu');
if (jsonLd.length === 1) {
  try {
    const parsed = JSON.parse(jsonLd[0][2]);
    checks.jsonLd = { context: parsed['@context'], type: parsed['@type'] };
    if (parsed['@context'] !== 'https://schema.org' || parsed['@type'] !== 'Restaurant') fail('JSON-LD inattendu');
  } catch (error) {
    fail(`JSON-LD invalide: ${error.message}`);
  }
}
for (const [name, regex] of [
  ['balise <style>', /<style\b/i],
  ['attribut style=', /\sstyle\s*=\s*["']/i],
  ['gestionnaire inline on*=', /\son[a-z]+\s*=\s*["']/i],
  ['formulaire', /<(form|input|textarea|select|option)\b/i],
  ['iframe/object/embed/base', /<(iframe|object|embed|base)\b/i],
  ['meta refresh', /<meta[^>]+http-equiv=["']?refresh/i],
  ['javascript:', /javascript:/i],
  ['data:text/html', /data:text\/html/i],
  ['srcdoc', /\bsrcdoc\s*=/i],
  ['target=_blank', /\starget\s*=\s*["']_blank["']/i],
]) {
  if (regex.test(html)) fail(`HTML: motif interdit (${name})`);
}
checks.noInlineStyleOrHandler = !(/<style\b/i.test(html) || /\sstyle\s*=\s*["']/i.test(html) || /\son[a-z]+\s*=\s*["']/i.test(html));

// ---------- 3. Références locales et aucune ressource externe ----------
const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const attrRefs = [...html.matchAll(/\s(href|src|poster|action|data-src)="([^"]+)"/g)].map((m) => ({ attr: m[1], value: m[2] }));
const linkRefs = [...html.matchAll(/<link[^>]+\shref="([^"]+)"/g)].map((m) => ({ attr: 'link', value: m[1] }));
const refs = [...attrRefs, ...linkRefs];
const externalRefs = [];
const missingRefs = [];
for (const ref of refs) {
  const value = ref.value;
  if (value.startsWith('#')) {
    if (!ids.has(value.slice(1))) missingRefs.push(value);
    continue;
  }
  if (/^tel:/i.test(value)) continue;
  if (/^data:/i.test(value)) continue;
  if (/^(https?:)?\/\//i.test(value)) { externalRefs.push(value); continue; }
  const decoded = decodeURIComponent(value.split('#')[0].split('?')[0]);
  if (!PUBLIC_FILES.includes(decoded)) missingRefs.push(decoded);
}
checks.refs = { total: refs.length, external: externalRefs, missing: missingRefs };
if (externalRefs.length) fail(`Référence(s) externe(s) interdite(s): ${externalRefs.join(', ')}`);
if (missingRefs.length) fail(`Référence(s) locale(s) manquante(s): ${missingRefs.join(', ')}`);
const externalHttp = [...html.matchAll(/https?:\/\/[^\s"'<>]+/g)].map((m) => m[0]);
checks.httpUrlsInHtml = [...new Set(externalHttp)];
if (JSON.stringify(checks.httpUrlsInHtml) !== JSON.stringify(['https://schema.org'])) fail(`URL(s) externe(s) inattendue(s) dans index.html: ${checks.httpUrlsInHtml.join(', ')}`);

// ---------- 4. CSS ----------
const cssUrls = [...css.matchAll(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/g)].map((m) => m[2]);
checks.css = { urls: cssUrls.length, fontFaces: (css.match(/@font-face\s*\{/g) || []).length };
if (/@import\b/i.test(css)) fail('CSS: @import interdit');
if (/expression\s*\(/i.test(css)) fail('CSS: expression() interdit');
if (/https?:\/\//i.test(css)) fail('CSS: URL externe interdite');
for (const url of cssUrls) {
  if (!url.startsWith('fonts/')) fail(`CSS: url() inattendue (${url})`);
  const target = 'assets/' + url.split('#')[0].split('?')[0];
  if (!PUBLIC_FILES.includes(target)) fail(`CSS: police introuvable (${url})`);
}
if (cssUrls.length !== 6) fail(`CSS: nombre de polices inattendu (${cssUrls.length})`);
if (checks.css.fontFaces !== 6) fail(`CSS: nombre de @font-face inattendu (${checks.css.fontFaces})`);
const cssOpen = (css.match(/\{/g) || []).length;
const cssClose = (css.match(/\}/g) || []).length;
if (cssOpen !== cssClose) fail('CSS: accolades déséquilibrées');

// ---------- 5. JavaScript client : aucun sink dangereux, aucune entrée réseau/stockage ----------
const clientJs = `${initJs}\n${appJs}`;
const forbiddenJs = [
  [/\binnerHTML\b/i, 'innerHTML'],
  [/\bouterHTML\b/i, 'outerHTML'],
  [/\binsertAdjacentHTML\b/i, 'insertAdjacentHTML'],
  [/\bdocument\.write\b/i, 'document.write'],
  [/\beval\s*\(/i, 'eval()'],
  [/\bnew\s+Function\s*\(/, 'new Function'],
  [/(^|[^\w.])Function\s*\(/, 'Function()'],
  [/\bsetTimeout\s*\(\s*['"`]/i, 'setTimeout(string)'],
  [/\bsetInterval\b/i, 'setInterval'],
  [/\bexecScript\b/i, 'execScript'],
  [/\bcreateContextualFragment\b/i, 'createContextualFragment'],
  [/\bsrcdoc\b/i, 'srcdoc'],
  [/\bjavascript:/i, 'javascript:'],
  [/\bimport\s*\(/i, 'import() dynamique'],
  [/\bfetch\s*\(/i, 'fetch()'],
  [/\bXMLHttpRequest\b/i, 'XMLHttpRequest'],
  [/\bWebSocket\b/i, 'WebSocket'],
  [/\bEventSource\b/i, 'EventSource'],
  [/\bsendBeacon\b/i, 'sendBeacon'],
  [/\blocalStorage\b/i, 'localStorage'],
  [/\bsessionStorage\b/i, 'sessionStorage'],
  [/\bindexedDB\b/i, 'indexedDB'],
  [/\bdocument\.cookie\b/i, 'document.cookie'],
  [/\bpostMessage\b/i, 'postMessage'],
  [/\bwindow\.open\b/i, 'window.open'],
  [/\blocation\s*[.=]/i, 'location'],
  [/\bhistory\.(push|replace)State\b/i, 'history API'],
  [/\bServiceWorker\b/i, 'ServiceWorker'],
  [/\beval\b/i, 'eval'],
  [/\bdebugger\b/i, 'debugger'],
];
checks.jsForbiddenHits = forbiddenJs.filter(([re]) => re.test(clientJs)).map(([, name]) => name);
if (checks.jsForbiddenHits.length) fail(`JS: sink/API interdite(s): ${checks.jsForbiddenHits.join(', ')}`);
if (!/document\.documentElement\.classList\.add\('js'\)/.test(initJs)) fail('init.js: initialisation .js manquante');
checks.jsBytes = Buffer.byteLength(initJs) + Buffer.byteLength(appJs);

// ---------- 6. Secrets : aucun motif sensible dans les fichiers livrés/configuration ----------
const secretScanFiles = [
  'index.html', 'README.txt', 'assets/styles.css', 'assets/js/init.js', 'assets/js/app.js',
  'src/worker.js', 'src/security-headers.js', 'wrangler.jsonc', 'cloudflare/_headers', '.github/workflows/deploy.yml',
];
const secretPatterns = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /AIza[0-9A-Za-z_-]{30,}/,
  /gh[pousr]_[A-Za-z0-9]{20,}/,
  /github_pat_[A-Za-z0-9_]{20,}/,
  /xox[baprs]-[A-Za-z0-9-]{10,}/,
  /(?:AKIA|ASIA)[A-Z0-9]{16}/,
  /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/,
  /(?:CF_API_TOKEN|CLOUDFLARE_API_TOKEN)\s*[:=]\s*["'][^"'$]{8,}/,
  /https?:\/\/[^/\s:@]+:[^/\s@]+@/,
  /sk-[A-Za-z0-9]{20,}/,
];
const secretHits = [];
for (const relative of secretScanFiles) {
  const text = read(relative);
  for (const regex of secretPatterns) if (regex.test(text)) secretHits.push(relative);
}
checks.secretHits = [...new Set(secretHits)];
if (secretHits.length) fail(`Motif de secret détecté dans: ${checks.secretHits.join(', ')}`);

// ---------- 7. Configuration Wrangler ----------
let wrangler;
try { wrangler = JSON.parse(wranglerText); } catch (error) { fail(`wrangler.jsonc invalide: ${error.message}`); }
if (wrangler) {
  checks.wrangler = {
    name: wrangler.name, compatibility_date: wrangler.compatibility_date, workers_dev: wrangler.workers_dev,
    preview_urls: wrangler.preview_urls, main: wrangler.main,
    assets: wrangler.assets && { directory: wrangler.assets.directory, binding: wrangler.assets.binding, run_worker_first: wrangler.assets.run_worker_first },
    redact_query_string: wrangler.observability && wrangler.observability.redact_query_string,
  };
  if (wrangler.name !== 'ambiance-caf-resto-1') fail('wrangler: nom du Worker modifié');
  if (wrangler.compatibility_date !== '2026-12-17') fail('wrangler: compatibility_date modifiée');
  if (wrangler.workers_dev !== true) fail('wrangler: workers_dev doit rester true');
  if (wrangler.preview_urls !== false) fail('wrangler: preview_urls doit être false');
  if (wrangler.main !== 'src/worker.js') fail('wrangler: main doit être src/worker.js');
  if (!wrangler.assets || wrangler.assets.directory !== './dist' || wrangler.assets.binding !== 'ASSETS' || wrangler.assets.run_worker_first !== true) fail('wrangler: configuration assets inattendue');
  if (!wrangler.observability || wrangler.observability.enabled !== true) fail('wrangler: observabilité désactivée');
  if (!wrangler.observability || wrangler.observability.redact_query_string !== true) fail('wrangler: redact_query_string doit être true');
  if (wrangler.observability && (!wrangler.observability.logs || wrangler.observability.logs.enabled !== true || wrangler.observability.logs.invocation_logs !== true)) fail('wrangler: logs d’invocation attendus');
  for (const key of ['routes', 'vars', 'env', 'secrets', 'kv_namespaces', 'd1_databases', 'durable_objects', 'queues', 'r2_buckets']) {
    if (key in wrangler) fail(`wrangler: clé interdite ${key}`);
  }
  if (/token|secret|password|apikey|api_key/i.test(wranglerText)) fail('wrangler: mot-clé sensible dans la configuration');
}

// ---------- 8. Workflow GitHub Actions ----------
const usesLines = workflow.split(/\r?\n/).filter((line) => /^\s*-?\s*uses:/.test(line));
const unpinned = usesLines.filter((line) => !/@[0-9a-f]{40}\b/.test(line));
checks.workflowUses = usesLines.map((line) => line.trim());
if (unpinned.length) fail(`Workflow: action non épinglée à un SHA complet: ${unpinned.join(' | ')}`);
if (/pull_request_target/.test(workflow)) fail('Workflow: pull_request_target interdit');
if (!/^\s*permissions:/m.test(workflow)) fail('Workflow: permissions absentes');
if (!/workflow_dispatch:/.test(workflow) || !/pull_request:/.test(workflow) || !/push:/.test(workflow)) fail('Workflow: déclencheurs attendus manquants');
if (!/name:\s*production/.test(workflow)) fail('Workflow: environnement production manquant');
if (!/secrets\.CF_API_TOKEN/.test(workflow)) fail('Workflow: secret CF_API_TOKEN référencé attendu');
if (/CF_API_TOKEN\s*:\s*["'][^"'$]/.test(workflow)) fail('Workflow: valeur littérale de token interdite');
if (usesLines.some((line) => /wrangler-action/.test(line))) fail('Workflow: wrangler-action tierce inattendue');
if (!/npx --yes "?wrangler@\$\{WRANGLER_VERSION\}"? deploy --config wrangler\.jsonc/.test(workflow) && !/wrangler@4\.\d+\.\d+/.test(workflow)) fail('Workflow: déploiement Wrangler épinglé manquant');

// ---------- 9. Intégrité P7 : ressources d'origine inchangées + dist identique à la source ----------
checks.p7Unchanged = Object.entries(P7_BASELINE_UNCHANGED).map(([relative, expected]) => ({ relative, ok: sha256(relative) === expected }));
const changedBaseline = checks.p7Unchanged.filter((entry) => !entry.ok).map((entry) => entry.relative);
if (changedBaseline.length) fail(`Ressource(s) P7 d'origine modifiée(s): ${changedBaseline.join(', ')}`);
for (const relative of ESSENTIAL_FILES) {
  if (!PUBLIC_FILES.includes(relative)) fail(`Essentiel absent de la liste blanche: ${relative}`);
}
const distIndex = path.join(ROOT, 'dist', 'index.html');
if (fs.existsSync(distIndex)) {
  const distHtml = fs.readFileSync(distIndex, 'utf8');
  if (sha256('index.html') !== crypto.createHash('sha256').update(fs.readFileSync(distIndex)).digest('hex').toUpperCase()) fail('dist/index.html diffère de la source');
  for (const required of ['assets/styles.css', 'assets/js/init.js', 'assets/js/app.js']) {
    if (!distHtml.includes(required)) fail(`dist/index.html ne référence pas ${required}`);
  }
} else {
  fail('dist/index.html absent : exécutez node scripts/build.mjs avant ce contrôle');
}

// ---------- 10. Surface publique : aucun fichier admin/login/api ----------
checks.publicFiles = PUBLIC_FILES.length;
const suspiciousFiles = PUBLIC_FILES.filter((relative) => /(^|\/)(admin|login|api|auth)(\/|\.|$)/i.test(relative));
if (suspiciousFiles.length) fail(`Fichier(s) admin/auth/api dans la liste publique: ${suspiciousFiles.join(', ')}`);
if (/from=['"]https?:/.test(html) || /formaction=/i.test(html)) fail('Formulaire externe détecté');

checks.essentialFiles = ESSENTIAL_FILES.length;
const ok = problems.length === 0;
const summary = { ok, problems, checks };
fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'build', 'security-check.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ ok, problems, checks: { metaCspExact: checks.metaCspExact, inlineExecutableScripts: checks.inlineExecutableScripts, externalScripts: checks.externalScripts, jsForbiddenHits: checks.jsForbiddenHits, secretHits: checks.secretHits, p7Unchanged: checks.p7Unchanged.length, wrangler: checks.wrangler, publicFiles: checks.publicFiles } }, null, 2));
if (!ok) process.exit(1);
