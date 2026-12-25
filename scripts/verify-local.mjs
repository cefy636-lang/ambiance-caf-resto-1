// Vérification HTTP locale du Worker (Wrangler dev) ou du serveur de prévisualisation.
// Contrôle : parité SHA-256 avec dist/, en-têtes de sécurité sur toutes les réponses,
// 404/403 sur la surface sensible, 405 sur les méthodes non autorisées, Range vidéo.
// Usage : node scripts/verify-local.mjs [baseUrl]
//         (par défaut http://127.0.0.1:8787/ — hôtes locaux uniquement)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PUBLIC_FILES } from './site-manifest.mjs';
import { SECURITY_HEADERS } from '../src/security-headers.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const base = new URL(process.argv[2] || 'http://127.0.0.1:8787/');
if (!['127.0.0.1', 'localhost', '::1', '[::1]'].includes(base.hostname)) {
  console.error('verify-local refuse un hôte non local : ' + base.hostname);
  process.exit(1);
}
if (!base.pathname.endsWith('/')) base.pathname += '/';
if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist/ introuvable : exécutez node scripts/build.mjs');
  process.exit(1);
}

const problems = [];
const summary = { base: base.toString(), parity: { checked: 0, ok: 0, bad: [] }, headers: { checked: 0, bad: [] }, notFound: null, sensitive: [], methods: [], range: null, head: null };
const sha256 = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex').toUpperCase();
const encodeRelative = (relative) => relative.split('/').map(encodeURIComponent).join('/');

function headerProblems(response) {
  const bad = [];
  for (const [name, expected] of Object.entries(SECURITY_HEADERS)) {
    const actual = response.headers.get(name);
    if (actual !== expected) bad.push(`${name}: ${JSON.stringify(actual)} != ${JSON.stringify(expected)}`);
  }
  return bad;
}

function checkHeaders(label, response, badList) {
  summary.headers.checked += 1;
  const bad = headerProblems(response);
  if (bad.length) {
    summary.headers.bad.push({ label, status: response.status, bad });
    problems.push(`${label}: en-têtes non conformes (${bad.join(' ; ')})`);
  }
  return bad;
}

async function request(target, options = {}) {
  const response = await fetch(new URL(target, base), {
    redirect: 'manual',
    signal: AbortSignal.timeout(30000),
    ...options,
  });
  return response;
}

// 1. Parité SHA-256 de tous les fichiers publics + en-têtes
for (const relative of PUBLIC_FILES) {
  const expected = sha256(fs.readFileSync(path.join(DIST, ...relative.split('/'))));
  const url = relative === 'index.html' ? '' : encodeRelative(relative);
  const response = await request(url);
  const buffer = Buffer.from(await response.arrayBuffer());
  summary.parity.checked += 1;
  const actual = sha256(buffer);
  checkHeaders(relative, response, summary.headers.bad);
  if (response.status === 200 && actual === expected) summary.parity.ok += 1;
  else {
    summary.parity.bad.push({ path: relative, status: response.status, expected, actual });
    problems.push(`Parité ${relative}: statut ${response.status}, hash ${actual} au lieu de ${expected}`);
  }
  if (relative === 'index.html') summary.indexHeaders = { contentType: response.headers.get('content-type'), csp: response.headers.get('content-security-policy') };
}

// 2. HEAD
{
  const response = await request('', { method: 'HEAD' });
  const bad = checkHeaders('HEAD /', response, summary.headers.bad);
  summary.head = { status: response.status, ok: response.status === 200 && bad.length === 0 };
  if (!summary.head.ok) problems.push(`HEAD /: statut ${response.status}`);
}

// 3. 404 + en-têtes
{
  const response = await request('inexistant-verification-securite');
  const bad = checkHeaders('404', response, summary.headers.bad);
  summary.notFound = { status: response.status, ok: response.status === 404 && bad.length === 0 };
  if (!summary.notFound.ok) problems.push(`404: statut ${response.status} ou en-têtes manquants`);
}

// 4. Surface sensible
const SENSITIVE_PATHS = [
  'admin', 'login', 'api/', 'api/admin', '.env', '.dev.vars', '.git/config', 'wrangler.toml', 'wrangler.jsonc',
  '_headers', 'assets-originaux/', 'assets-originaux/burger-dore.mp4', 'cloudflare/_headers',
  'scripts/build.mjs', 'scripts/verify-deploy.mjs', 'src/worker.js', 'src/security-headers.js', 'package.json',
  '.github/workflows/deploy.yml', 'dist/_headers',
];
for (const relative of SENSITIVE_PATHS) {
  const response = await request(relative);
  const bad = checkHeaders(`surface ${relative}`, response, summary.headers.bad);
  const ok = [403, 404].includes(response.status) && bad.length === 0;
  summary.sensitive.push({ path: relative, status: response.status, ok });
  if (!ok) problems.push(`Surface ${relative}: statut ${response.status} (attendu 404/403)`);
}

// 5. Méthodes non autorisées
for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
  const response = await request('', { method });
  const bad = checkHeaders(`méthode ${method}`, response, summary.headers.bad);
  const ok = [403, 405].includes(response.status) && bad.length === 0;
  summary.methods.push({ method, status: response.status, allow: response.headers.get('allow'), ok });
  if (!ok) problems.push(`Méthode ${method}: statut ${response.status} (attendu 403/405)`);
}

// 6. Requête Range sur la vidéo : le serveur d'assets Cloudflare peut répondre 206 (partiel)
//    ou 200 (contenu complet, comportement observé en production) ; le corps doit rester intact.
{
  const response = await request('assets/burger-dore.mp4', { headers: { Range: 'bytes=0-1023' } });
  const buffer = Buffer.from(await response.arrayBuffer());
  const bad = checkHeaders('Range mp4', response, summary.headers.bad);
  const expectedFull = sha256(fs.readFileSync(path.join(DIST, 'assets', 'burger-dore.mp4')));
  const partialOk = response.status === 206 && buffer.length === 1024 && /^bytes 0-1023\//.test(response.headers.get('content-range') || '');
  const fullOk = response.status === 200 && sha256(buffer) === expectedFull;
  const ok = (partialOk || fullOk) && bad.length === 0 && (response.headers.get('content-type') || '').startsWith('video/mp4');
  summary.range = { status: response.status, bytes: buffer.length, contentRange: response.headers.get('content-range'), mode: partialOk ? 'partial-206' : fullOk ? 'full-200' : 'unexpected', ok };
  if (!ok) problems.push(`Range mp4: statut ${response.status}, ${buffer.length} octets, Content-Range ${response.headers.get('content-range')}`);
}

summary.ok = problems.length === 0;
summary.problems = problems;
console.log(JSON.stringify({
  ok: summary.ok,
  base: summary.base,
  parity: { checked: summary.parity.checked, ok: summary.parity.ok, bad: summary.parity.bad },
  headers: { checked: summary.headers.checked, badCount: summary.headers.bad.length },
  indexHeaders: summary.indexHeaders,
  head: summary.head,
  notFound: summary.notFound,
  sensitive: { checked: summary.sensitive.length, ok: summary.sensitive.filter((entry) => entry.ok).length, notOk: summary.sensitive.filter((entry) => !entry.ok) },
  methods: summary.methods,
  range: summary.range,
  problems,
}, null, 2));
if (!summary.ok) process.exit(1);
