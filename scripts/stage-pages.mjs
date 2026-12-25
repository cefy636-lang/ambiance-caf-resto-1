// Prépare le livrable GitHub Pages : copie de dist/ sans _headers.
// Usage : node scripts/stage-pages.mjs [distDir] [outDir]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PUBLIC_FILES, CLOUDFLARE_ONLY_FILES } from './site-manifest.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.resolve(ROOT, process.argv[2] || 'dist');
const OUT = path.resolve(ROOT, process.argv[3] || 'pages-dist');

function assertInsideRoot(target) {
  const relative = path.relative(ROOT, target);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`Chemin refusé : ${target}`);
  }
}

function walk(dir, base = dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, base, acc);
    else acc.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return acc.sort();
}

assertInsideRoot(DIST);
assertInsideRoot(OUT);
if (!fs.existsSync(DIST)) throw new Error('dist/ introuvable : exécutez d’abord node scripts/build.mjs');
if (!fs.statSync(DIST).isDirectory()) throw new Error('dist/ doit être un dossier');

if (fs.existsSync(OUT)) fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

for (const relative of PUBLIC_FILES) {
  const source = path.join(DIST, ...relative.split('/'));
  if (!fs.existsSync(source)) throw new Error(`Fichier manquant dans dist/ : ${relative}`);
  const destination = path.join(OUT, ...relative.split('/'));
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
}

const copied = walk(OUT);
const expected = [...PUBLIC_FILES].sort();
if (JSON.stringify(copied) !== JSON.stringify(expected)) {
  throw new Error(`Contenu pages-dist inattendu : ${JSON.stringify(copied)}`);
}
for (const privateFile of CLOUDFLARE_ONLY_FILES) {
  if (fs.existsSync(path.join(OUT, privateFile))) throw new Error(`Fichier réservé à Cloudflare présent dans pages-dist : ${privateFile}`);
}

console.log(JSON.stringify({ pagesDist: path.relative(ROOT, OUT), files: copied.length, cloudflareOnlyExcluded: CLOUDFLARE_ONLY_FILES }));
