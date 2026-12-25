// Construit dist/ à partir d'une liste blanche explicite.
// Sortie unique utilisée par GitHub Pages (sans _headers) et Cloudflare (avec _headers).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  PUBLIC_FILES,
  CLOUDFLARE_ONLY_FILES,
  CLOUDFLARE_HEADERS_SOURCE,
} from './site-manifest.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const BUILD_DIR = path.join(ROOT, 'build');

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex').toUpperCase();
}

function assertInsideRoot(target) {
  const relative = path.relative(ROOT, target);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`Chemin de sortie refusé : ${target}`);
  }
}

function copyFile(relativeSource, relativeDestination) {
  const source = path.join(ROOT, ...relativeSource.split('/'));
  const destination = path.join(DIST, ...relativeDestination.split('/'));
  const stat = fs.statSync(source);
  if (!stat.isFile()) throw new Error(`Fichier source introuvable : ${relativeSource}`);
  assertInsideRoot(destination);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
  return { path: relativeDestination, bytes: stat.size, sha256: sha256(fs.readFileSync(destination)) };
}

if (fs.existsSync(DIST)) {
  assertInsideRoot(DIST);
  fs.rmSync(DIST, { recursive: true, force: true });
}
fs.mkdirSync(DIST, { recursive: true });

const publicFiles = PUBLIC_FILES.map((relative) => copyFile(relative, relative));
const cloudflareOnly = CLOUDFLARE_ONLY_FILES.map((relative) => {
  const source = relative === '_headers' ? CLOUDFLARE_HEADERS_SOURCE : relative;
  return copyFile(source, relative);
});

if (fs.existsSync(BUILD_DIR)) {
  assertInsideRoot(BUILD_DIR);
  fs.rmSync(BUILD_DIR, { recursive: true, force: true });
}
fs.mkdirSync(BUILD_DIR, { recursive: true });

const manifest = {
  source: 'Ambiance Café Resto P7 sécurisé',
  publicFiles,
  cloudflareOnlyFiles: cloudflareOnly,
};
fs.writeFileSync(path.join(BUILD_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

console.log(JSON.stringify({
  dist: path.relative(ROOT, DIST),
  publicFiles: publicFiles.length,
  cloudflareOnlyFiles: cloudflareOnly.map((entry) => entry.path),
  totalBytes: publicFiles.reduce((sum, entry) => sum + entry.bytes, 0),
  manifest: 'build/manifest.json',
}));
