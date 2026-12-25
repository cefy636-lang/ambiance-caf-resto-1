// Vérifie que dist/ contient exactement les fichiers autorisés, copies fidèlement
// les sources, et que _headers correspond aux en-têtes du Worker.
// Usage : node scripts/verify-dist.mjs [distDir]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  PUBLIC_FILES,
  CLOUDFLARE_ONLY_FILES,
  CLOUDFLARE_HEADERS_SOURCE,
} from './site-manifest.mjs';
import { SECURITY_HEADERS } from '../src/security-headers.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.resolve(ROOT, process.argv[2] || 'dist');
const problems = [];

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex').toUpperCase();
}

function walk(dir, base = dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, base, acc);
    else acc.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return acc.sort();
}

function parseHeadersFile(text) {
  const headers = {};
  let inBlock = false;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (!/^\s/.test(rawLine)) {
      inBlock = line === '/*';
      continue;
    }
    if (!inBlock) continue;
    const index = line.indexOf(':');
    if (index === -1) continue;
    headers[line.slice(0, index).trim().toLowerCase()] = line.slice(index + 1).trim();
  }
  return headers;
}

if (!fs.existsSync(DIST) || !fs.statSync(DIST).isDirectory()) {
  console.error('dist/ introuvable');
  process.exit(1);
}

const actual = walk(DIST);
const expected = [...PUBLIC_FILES, ...CLOUDFLARE_ONLY_FILES].sort();
if (JSON.stringify(actual) !== JSON.stringify(expected)) {
  problems.push(`Liste dist/ inattendue.\n  attendu: ${JSON.stringify(expected)}\n  obtenu:  ${JSON.stringify(actual)}`);
}

for (const relative of PUBLIC_FILES) {
  const distFile = path.join(DIST, ...relative.split('/'));
  const sourceFile = path.join(ROOT, ...relative.split('/'));
  if (!fs.existsSync(distFile)) { problems.push(`Absent de dist/: ${relative}`); continue; }
  if (!fs.existsSync(sourceFile)) { problems.push(`Absent de la source: ${relative}`); continue; }
  if (sha256(fs.readFileSync(distFile)) !== sha256(fs.readFileSync(sourceFile))) {
    problems.push(`Copie non fidèle: ${relative}`);
  }
}

const headersPath = path.join(DIST, '_headers');
if (!fs.existsSync(headersPath)) {
  problems.push('_headers absent de dist/');
} else {
  const headersText = fs.readFileSync(headersPath, 'utf8');
  if (headersText !== fs.readFileSync(path.join(ROOT, CLOUDFLARE_HEADERS_SOURCE), 'utf8')) {
    problems.push('_headers de dist/ différent de cloudflare/_headers');
  }
  const parsed = parseHeadersFile(headersText);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    const actualValue = parsed[name.toLowerCase()];
    if (actualValue !== value) problems.push(`_headers: ${name} diffère du Worker (${JSON.stringify(actualValue)} au lieu de ${JSON.stringify(value)})`);
  }
  for (const required of ['content-security-policy', 'strict-transport-security', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy', 'cross-origin-opener-policy']) {
    if (!parsed[required]) problems.push(`_headers: en-tête manquant ${required}`);
  }
  if (/unsafe-inline|unsafe-eval|(^|[\s;])file:/i.test(parsed['content-security-policy'] || '')) {
    problems.push('_headers: CSP contient une directive interdite');
  }
  if (!/frame-ancestors 'none'/.test(parsed['content-security-policy'] || '')) {
    problems.push("_headers: frame-ancestors 'none' manquant");
  }
}

// Défense en profondeur : aucun artefact interdit, même si la liste blanche change.
const forbiddenMatchers = [
  /(^|\/)\.env(\.|$)/,
  /(^|\/)\.dev\.vars(\.|$)/,
  /(^|\/)\.git(\/|$)/,
  /(^|\/)\.wrangler(\/|$)/,
  /(^|\/)assets-originaux(\/|$)/,
  /\.zip$/i,
  /\.map$/i,
  /(^|\/)wrangler\.(toml|jsonc?)$/i,
  /(^|\/)node_modules(\/|$)/,
];
for (const relative of actual) {
  if (forbiddenMatchers.some((re) => re.test(relative))) problems.push(`Fichier interdit dans dist/: ${relative}`);
}

if (problems.length) {
  console.error(JSON.stringify({ ok: false, dist: path.relative(ROOT, DIST), fileCount: actual.length, problems }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, dist: path.relative(ROOT, DIST), fileCount: actual.length, publicFiles: PUBLIC_FILES.length, cloudflareOnly: CLOUDFLARE_ONLY_FILES }));
