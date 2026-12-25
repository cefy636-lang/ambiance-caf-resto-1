// Vérification post-déploiement (production) :
// - parité SHA-256 entre dist/ local, GitHub Pages et Cloudflare Worker ;
// - redirections HTTP -> HTTPS et HSTS ;
// - en-têtes de sécurité Cloudflare (et limites GitHub Pages) ;
// - Version URL P6 désactivée ;
// - surface exposée et méthodes non autorisées.
// Usage : node scripts/verify-deploy.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PUBLIC_FILES } from './site-manifest.mjs';
import { CONTENT_SECURITY_POLICY, SECURITY_HEADERS } from '../src/security-headers.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const trimSlash = (value) => value.replace(/\/+$/, '');
const withSlash = (value) => trimSlash(value) + '/';
const withoutProtocol = (value) => value.replace(/^https:/i, 'http:');

const PAGES_URL = withSlash(process.env.PAGES_URL || 'https://cefy636-lang.github.io/ambiance-caf-resto-1/');
const CLOUDFLARE_URL = withSlash(process.env.CLOUDFLARE_URL || 'https://ambiance-caf-resto-1.dzweb.workers.dev/');
const PAGES_HTTP_URL = withSlash(process.env.PAGES_HTTP_URL || withoutProtocol(PAGES_URL));
const CLOUDFLARE_HTTP_URL = withSlash(process.env.CLOUDFLARE_HTTP_URL || withoutProtocol(CLOUDFLARE_URL));
const OLD_PREVIEW_URL = withSlash(process.env.OLD_PREVIEW_URL || 'https://7631222a-ambiance-caf-resto-1.dzweb.workers.dev/');
const TIMEOUT_MS = Number(process.env.VERIFY_TIMEOUT_MS || 300000);
const INTERVAL_MS = Number(process.env.VERIFY_INTERVAL_MS || 10000);

const problems = [];
const report = {
  checkedAt: new Date().toISOString(),
  pagesUrl: PAGES_URL,
  cloudflareUrl: CLOUDFLARE_URL,
  parity: {},
  headers: {},
  redirects: {},
  oldPreview: {},
  surface: {},
  methods: {},
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const sha256 = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex').toUpperCase();
const expectedMetaCsp = CONTENT_SECURITY_POLICY.replace("; frame-ancestors 'none'", '');

function encodeRelative(relative) {
  return relative.split('/').map(encodeURIComponent).join('/');
}

function publicUrl(base, relative) {
  if (relative === 'index.html') return base;
  return new URL(encodeRelative(relative), base).toString();
}

async function fetchBytes(url, { method = 'GET', redirect = 'follow', timeout = 30000, headers = {} } = {}) {
  const response = await fetch(url, {
    method,
    redirect,
    signal: AbortSignal.timeout(timeout),
    headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache', ...headers },
  });
  const buffer = method === 'HEAD' ? Buffer.alloc(0) : Buffer.from(await response.arrayBuffer());
  return { response, buffer };
}

function expectedHashesFromDist() {
  if (!fs.existsSync(DIST)) throw new Error('dist/ introuvable : exécutez node scripts/build.mjs');
  const hashes = {};
  for (const relative of PUBLIC_FILES) {
    const file = path.join(DIST, ...relative.split('/'));
    if (!fs.existsSync(file)) throw new Error(`Fichier manquant dans dist/: ${relative}`);
    hashes[relative] = sha256(fs.readFileSync(file));
  }
  return hashes;
}

const EXPECTED = expectedHashesFromDist();

async function checkParity(base) {
  const bad = [];
  for (const relative of PUBLIC_FILES) {
    const url = publicUrl(base, relative);
    try {
      const { response, buffer } = await fetchBytes(url);
      const actual = sha256(buffer);
      if (response.status !== 200 || actual !== EXPECTED[relative]) {
        bad.push({ path: relative, url, status: response.status, bytes: buffer.length, actual, expected: EXPECTED[relative] });
      }
    } catch (error) {
      bad.push({ path: relative, url, error: String(error && error.message || error) });
    }
  }
  return { base, checked: PUBLIC_FILES.length, ok: bad.length === 0, bad };
}

function checkHsts(value) {
  const match = /max-age=(\d+)/i.exec(value || '');
  return Boolean(match && Number(match[1]) >= 31536000);
}

function checkSecurityHeaderSet(headers) {
  const missingOrDifferent = {};
  for (const [name, expected] of Object.entries(SECURITY_HEADERS)) {
    const actual = headers.get(name);
    if (actual !== expected) missingOrDifferent[name] = { actual, expected };
  }
  return missingOrDifferent;
}

function checkCspText(csp) {
  return /frame-ancestors 'none'/.test(csp) && !/unsafe-inline|unsafe-eval|(^|[\s;])file:/i.test(csp);
}

async function checkCloudflareHeaders() {
  const result = { ok: true };
  try {
    const { response, buffer } = await fetchBytes(CLOUDFLARE_URL);
    const headers = response.headers;
    const differences = checkSecurityHeaderSet(headers);
    result.root = {
      status: response.status,
      bytes: buffer.length,
      headers: Object.fromEntries(Object.keys(SECURITY_HEADERS).map((name) => [name, headers.get(name)])),
      differences,
    };
    result.ok = response.status === 200 && Object.keys(differences).length === 0 && checkCspText(headers.get('Content-Security-Policy') || '') && checkHsts(headers.get('Strict-Transport-Security') || '');
    if (!result.ok) problems.push(`Cloudflare: en-têtes/statut root non conformes (${JSON.stringify({ status: response.status, differences: Object.keys(differences) })})`);

    const notFound = await fetchBytes(publicUrl(CLOUDFLARE_URL, 'inexistant-verification-securite'));
    const nfDiff = checkSecurityHeaderSet(notFound.response.headers);
    result.notFound = { status: notFound.response.status, differences: Object.keys(nfDiff) };
    if (notFound.response.status !== 404 || Object.keys(nfDiff).length) {
      result.ok = false;
      problems.push('Cloudflare: la réponse 404 ne porte pas tous les en-têtes de sécurité ou n’est pas 404');
    }
  } catch (error) {
    result.ok = false;
    result.error = String(error && error.message || error);
    problems.push(`Cloudflare: vérification des en-têtes impossible (${result.error})`);
  }
  return result;
}

async function checkPagesHeaders() {
  const result = { ok: true };
  try {
    const { response } = await fetchBytes(PAGES_URL);
    const hsts = response.headers.get('strict-transport-security') || '';
    result.root = { status: response.status, hsts, hstsOk: checkHsts(hsts) };
    result.ok = response.status === 200 && checkHsts(hsts);
    if (!result.ok) problems.push('GitHub Pages: statut root ou HSTS non conforme');
    // Limites de la plateforme : documentées, non bloquantes.
    result.platformLimitations = ['Content-Security-Policy HTTP', 'frame-ancestors', 'X-Frame-Options', 'X-Content-Type-Options', 'Permissions-Policy', 'Cross-Origin-Opener-Policy'];
    const metaInBody = response.status === 200 && (await response.clone().text()).includes(`content="${expectedMetaCsp}"`);
    result.metaCsp = metaInBody;
    if (!metaInBody) { result.ok = false; problems.push('GitHub Pages: CSP meta attendue absente'); }
  } catch (error) {
    result.ok = false;
    result.error = String(error && error.message || error);
    problems.push(`GitHub Pages: vérification des en-têtes impossible (${result.error})`);
  }
  return result;
}

async function checkRedirect(label, httpUrl, expectedHttpsUrl, allowedStatuses) {
  const result = { url: httpUrl };
  try {
    const { response } = await fetchBytes(httpUrl, { redirect: 'manual' });
    const location = response.headers.get('location') || '';
    let locationOk = false;
    try {
      const target = new URL(location);
      const expected = new URL(expectedHttpsUrl);
      locationOk = target.protocol === 'https:' && target.host === expected.host && target.pathname === expected.pathname && target.search === expected.search;
    } catch {}
    result.status = response.status;
    result.location = location;
    result.ok = allowedStatuses.includes(response.status) && locationOk;
    if (!result.ok) problems.push(`${label}: redirection HTTPS incorrecte (statut ${response.status}, Location ${location || 'absent'})`);
  } catch (error) {
    result.ok = false;
    result.error = String(error && error.message || error);
    problems.push(`${label}: redirection HTTPS impossible à vérifier (${result.error})`);
  }
  return result;
}

async function checkOldPreview() {
  const result = { url: OLD_PREVIEW_URL, ok: true };
  try {
    const { response, buffer } = await fetchBytes(OLD_PREVIEW_URL, { redirect: 'manual', timeout: 20000 });
    result.status = response.status;
    result.bytes = buffer.length;
    result.location = response.headers.get('location') || null;
    result.ok = !(response.status >= 200 && response.status < 300);
    if (!result.ok) problems.push('Cloudflare: l’ancienne Version URL P6 répond encore 200');
  } catch (error) {
    result.reachable = false;
    result.ok = true;
    result.detail = String(error && error.message || error);
  }
  return result;
}

const SENSITIVE_PATHS = [
  'admin', 'login', 'api/', '.env', '.dev.vars', '.git/config', 'wrangler.toml', 'wrangler.jsonc',
  '_headers', 'assets-originaux/', 'assets-originaux/burger-dore.mp4', 'cloudflare/_headers',
  'scripts/build.mjs', 'src/worker.js', 'package.json', '.github/workflows/deploy.yml',
];

async function checkSurface(label, base) {
  const result = { base, ok: true, checked: 0, failures: [] };
  for (const relative of SENSITIVE_PATHS) {
    const url = new URL(relative, base).toString();
    try {
      const { response } = await fetchBytes(url, { redirect: 'manual' });
      result.checked += 1;
      if (![403, 404].includes(response.status)) {
        result.failures.push({ path: relative, status: response.status });
        result.ok = false;
      }
    } catch (error) {
      result.ok = false;
      result.failures.push({ path: relative, error: String(error && error.message || error) });
    }
  }
  if (!result.ok) problems.push(`${label}: surface sensible accessible (${JSON.stringify(result.failures)})`);
  return result;
}

async function checkMethods(label, base) {
  const result = { base, ok: true, failures: [] };
  for (const method of ['POST', 'PUT', 'OPTIONS']) {
    try {
      const { response } = await fetchBytes(base, { method, redirect: 'manual' });
      if (![403, 405].includes(response.status)) {
        result.failures.push({ method, status: response.status });
        result.ok = false;
      }
    } catch (error) {
      result.ok = false;
      result.failures.push({ method, error: String(error && error.message || error) });
    }
  }
  if (!result.ok) problems.push(`${label}: méthode(s) non autorisée(s) acceptée(s) (${JSON.stringify(result.failures)})`);
  return result;
}

// ---------- 1. Parité SHA-256 (avec attente de propagation) ----------
const deadline = Date.now() + TIMEOUT_MS;
let pagesParity;
let cloudflareParity;
for (let attempt = 1; ; attempt += 1) {
  [pagesParity, cloudflareParity] = await Promise.all([checkParity(PAGES_URL), checkParity(CLOUDFLARE_URL)]);
  console.log(JSON.stringify({ parityAttempt: attempt, pages: { ok: pagesParity.ok, bad: pagesParity.bad.length }, cloudflare: { ok: cloudflareParity.ok, bad: cloudflareParity.bad.length }, remainingMs: Math.max(0, deadline - Date.now()) }));
  if ((pagesParity.ok && cloudflareParity.ok) || Date.now() >= deadline) break;
  await sleep(Math.min(INTERVAL_MS, Math.max(0, deadline - Date.now())));
}
report.parity = { pages: pagesParity, cloudflare: cloudflareParity };
if (!pagesParity.ok) problems.push(`GitHub Pages: ${pagesParity.bad.length} fichier(s) divergent(s) de dist/`);
if (!cloudflareParity.ok) problems.push(`Cloudflare: ${cloudflareParity.bad.length} fichier(s) divergent(s) de dist/`);

// ---------- 2. En-têtes, redirections, Version URL, surface, méthodes ----------
report.headers = { cloudflare: await checkCloudflareHeaders(), pages: await checkPagesHeaders() };

report.redirects = {
  cloudflareRoot: await checkRedirect('Cloudflare root', CLOUDFLARE_HTTP_URL, CLOUDFLARE_URL, [308]),
  cloudflareAsset: await checkRedirect('Cloudflare asset', new URL('assets/logo-ambiance.webp', CLOUDFLARE_HTTP_URL).toString(), new URL('assets/logo-ambiance.webp', CLOUDFLARE_URL).toString(), [308]),
  pagesRoot: await checkRedirect('GitHub Pages root', PAGES_HTTP_URL, PAGES_URL, [301, 308]),
};
report.oldPreview = await checkOldPreview();
report.surface = {
  cloudflare: await checkSurface('Cloudflare', CLOUDFLARE_URL),
  pages: await checkSurface('GitHub Pages', PAGES_URL),
};
report.methods = {
  cloudflare: await checkMethods('Cloudflare', CLOUDFLARE_URL),
  pages: await checkMethods('GitHub Pages', PAGES_URL),
};

report.problems = problems;
report.ok = problems.length === 0;

fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'build', 'verify-deploy.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');

console.log(JSON.stringify({
  ok: report.ok,
  parity: {
    pages: { ok: pagesParity.ok, checked: pagesParity.checked, bad: pagesParity.bad.slice(0, 5) },
    cloudflare: { ok: cloudflareParity.ok, checked: cloudflareParity.checked, bad: cloudflareParity.bad.slice(0, 5) },
  },
  cloudflareHeadersOk: report.headers.cloudflare.ok,
  pagesHeaders: { ok: report.headers.pages.ok, root: report.headers.pages.root, metaCsp: report.headers.pages.metaCsp, platformLimitations: report.headers.pages.platformLimitations },
  redirects: report.redirects,
  oldPreview: report.oldPreview,
  surface: { cloudflare: { ok: report.surface.cloudflare.ok, checked: report.surface.cloudflare.checked }, pages: { ok: report.surface.pages.ok, checked: report.surface.pages.checked } },
  methods: { cloudflare: report.methods.cloudflare.ok, pages: report.methods.pages.ok },
  problems,
}, null, 2));

if (!report.ok) process.exit(1);
