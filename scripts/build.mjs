// Construit dist/ à partir d'une liste blanche explicite.
// Sortie unique utilisée par GitHub Pages (sans _headers) et Cloudflare (avec _headers).
//
// Sécurité : toute la liste blanche est validée en mémoire avant de toucher au
// système de fichiers ; les sources sont vérifiées (lstat + realpath, aucun
// symlink de fichier ni de dossier intermédiaire) puis lues en mémoire avant
// de remplacer dist/ et build/.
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
const DIST_NAME = 'dist';
const BUILD_NAME = 'build';
const MANIFEST_NAME = 'manifest.json';
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

// Correspondance explicite et fermée des fichiers réservés à Cloudflare.
// Tout autre nom dans CLOUDFLARE_ONLY_FILES est refusé tant qu'il n'est pas
// volontairement ajouté ici avec sa source validée.
const CLOUDFLARE_DESTINATIONS = Object.freeze({ _headers: true });

// O_NOFOLLOW n'est pas fourni sur toutes les plateformes (notamment Windows).
// Son absence n'est JAMAIS traitée comme une garantie : le drapeau est appliqué
// uniquement s'il existe, et la protection repose alors sur lstat + realpath
// avant et après ouverture (voir loadSource et les risques TOCTOU documentés).
export const OPEN_NOFOLLOW_SUPPORTED =
  typeof fs.constants.O_NOFOLLOW === 'number' && fs.constants.O_NOFOLLOW !== 0;
const OPEN_FLAGS =
  fs.constants.O_RDONLY | (OPEN_NOFOLLOW_SUPPORTED ? fs.constants.O_NOFOLLOW : 0);

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex').toUpperCase();
}

function samePath(a, b) {
  return path.relative(path.resolve(a), path.resolve(b)) === '';
}

export function assertInside(base, target, label) {
  const resolvedBase = path.resolve(base);
  const resolvedTarget = path.resolve(target);
  const relative = path.relative(resolvedBase, resolvedTarget);
  if (
    !relative ||
    relative === '..' ||
    relative.startsWith('..' + path.sep) ||
    path.isAbsolute(relative)
  ) {
    throw new Error(`${label} refusé : chemin hors de ${resolvedBase} (${resolvedTarget})`);
  }
}

function lstatOrNull(target) {
  try {
    return fs.lstatSync(target);
  } catch (error) {
    if (error && error.code === 'ENOENT') return null;
    throw error;
  }
}

// Valide un chemin relatif de la liste blanche sans aucun accès au disque.
// Retourne ses segments POSIX.
export function validateRelativePath(value, label) {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`${label} refusé : chemin vide ou non textuel (${JSON.stringify(value)})`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`${label} refusé : caractère de contrôle interdit dans ${JSON.stringify(value)}`);
  }
  if (value.includes('\\')) {
    throw new Error(`${label} refusé : barre oblique inversée interdite (${JSON.stringify(value)})`);
  }
  if (value.startsWith('/') || value.includes(':')) {
    throw new Error(`${label} refusé : chemin absolu, lecteur ou flux interdit (${JSON.stringify(value)})`);
  }
  const segments = value.split('/');
  for (const segment of segments) {
    if (segment === '' || segment === '.' || segment === '..') {
      throw new Error(`${label} refusé : segment interdit dans ${JSON.stringify(value)}`);
    }
  }
  return segments;
}

// Valide toute la liste blanche en mémoire (chemins, doublons, conflits
// fichier/dossier, entrées Cloudflare) avant le moindre accès au disque.
export function prepareManifest({
  publicFiles,
  cloudflareOnlyFiles,
  cloudflareHeadersSource,
}) {
  if (!Array.isArray(publicFiles)) {
    throw new Error('PUBLIC_FILES refusé : un tableau est attendu');
  }
  if (!Array.isArray(cloudflareOnlyFiles)) {
    throw new Error('CLOUDFLARE_ONLY_FILES refusé : un tableau est attendu');
  }

  const headersSegments = validateRelativePath(
    cloudflareHeadersSource,
    'CLOUDFLARE_HEADERS_SOURCE',
  );
  const destinations = new Map();
  const entries = [];

  const register = (destination, source, sourceSegments, scope) => {
    const key = destination.toLowerCase();
    if (destinations.has(key)) {
      throw new Error(
        `Destination en double refusée : ${JSON.stringify(destination)} (déjà déclarée comme ${JSON.stringify(destinations.get(key))})`,
      );
    }
    destinations.set(key, destination);
    entries.push({ destination, source, sourceSegments, scope });
  };

  for (const relative of publicFiles) {
    const segments = validateRelativePath(relative, 'PUBLIC_FILES');
    register(relative, relative, segments, 'public');
  }

  for (const relative of cloudflareOnlyFiles) {
    validateRelativePath(relative, 'CLOUDFLARE_ONLY_FILES');
    if (!Object.prototype.hasOwnProperty.call(CLOUDFLARE_DESTINATIONS, relative)) {
      throw new Error(
        `CLOUDFLARE_ONLY_FILES refusé : destination non prise en charge (${JSON.stringify(relative)})`,
      );
    }
    register(relative, cloudflareHeadersSource, headersSegments, 'cloudflare');
  }

  const names = [...destinations.values()];
  for (let i = 0; i < names.length; i += 1) {
    for (let j = i + 1; j < names.length; j += 1) {
      const a = names[i].toLowerCase();
      const b = names[j].toLowerCase();
      if (a.startsWith(b + '/') || b.startsWith(a + '/')) {
        throw new Error(
          `Conflit fichier/dossier refusé : ${JSON.stringify(names[i])} et ${JSON.stringify(names[j])}`,
        );
      }
    }
  }

  return entries.map((entry) => Object.freeze({ ...entry }));
}

// Refuse un dossier de sortie préexistant s'il est un symlink/junction ou
// n'importe quoi d'autre qu'un dossier réel à l'emplacement attendu.
function preflightOutputDir(rootReal, target, label) {
  assertInside(rootReal, target, label);
  const stat = lstatOrNull(target);
  if (!stat) return { exists: false };
  if (stat.isSymbolicLink()) {
    throw new Error(`${label} refusé : lien symbolique ou junction (${target})`);
  }
  if (!stat.isDirectory()) {
    throw new Error(`${label} refusé : existe mais n'est pas un dossier (${target})`);
  }
  const real = fs.realpathSync(target);
  assertInside(rootReal, real, label);
  if (!samePath(real, target)) {
    throw new Error(`${label} refusé : chemin réel inattendu (${real} au lieu de ${target})`);
  }
  return { exists: true };
}

function loadSource(rootReal, entry) {
  const { source, sourceSegments } = entry;
  const sourceAbs = path.join(rootReal, ...sourceSegments);
  assertInside(rootReal, sourceAbs, `Source ${source}`);

  // Aucun dossier intermédiaire ne doit être un symlink/junction.
  let current = rootReal;
  for (let index = 0; index < sourceSegments.length - 1; index += 1) {
    current = path.join(current, sourceSegments[index]);
    const dirStat = lstatOrNull(current);
    if (!dirStat) {
      throw new Error(`Dossier source introuvable : ${source} (${current})`);
    }
    if (dirStat.isSymbolicLink()) {
      throw new Error(`Dossier source symbolique refusé : ${current}`);
    }
    if (!dirStat.isDirectory()) {
      throw new Error(`Dossier source invalide : ${current}`);
    }
  }

  const before = lstatOrNull(sourceAbs);
  if (!before) throw new Error(`Fichier source introuvable : ${source}`);
  if (before.isSymbolicLink()) {
    throw new Error(`Lien symbolique source refusé : ${source}`);
  }
  if (!before.isFile()) throw new Error(`Fichier source invalide : ${source}`);

  const expectedReal = fs.realpathSync(sourceAbs);
  assertInside(rootReal, expectedReal, `Source réelle ${source}`);
  if (!samePath(expectedReal, sourceAbs)) {
    throw new Error(`Source refusée : chemin réel inattendu pour ${source} (${expectedReal})`);
  }

  // O_NOFOLLOW protège le dernier composant là où il existe. Sur Windows il
  // est absent : on refait alors realpath APRÈS ouverture et on vérifie que le
  // chemin réel est resté celui validé et qu'il est toujours dans le projet.
  const fd = fs.openSync(sourceAbs, OPEN_FLAGS);
  try {
    const opened = fs.fstatSync(fd);
    if (!opened.isFile()) {
      throw new Error(`Fichier source invalide après ouverture : ${source}`);
    }
    const realAfterOpen = fs.realpathSync(sourceAbs);
    assertInside(rootReal, realAfterOpen, `Source réelle ${source}`);
    if (!samePath(realAfterOpen, expectedReal)) {
      throw new Error(`Source modifiée pendant l'ouverture, refusée : ${source}`);
    }
    const buffer = fs.readFileSync(fd);
    return { ...entry, buffer, bytes: buffer.length, sha256: sha256(buffer) };
  } finally {
    fs.closeSync(fd);
  }
}

function resetOutputDir(rootReal, target, label) {
  // Deuxième vérification juste avant le remplacement (défense en profondeur).
  preflightOutputDir(rootReal, target, label);
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(target, { recursive: true });
  const created = fs.lstatSync(target);
  if (created.isSymbolicLink() || !created.isDirectory()) {
    throw new Error(`${label} créé invalide : ${target}`);
  }
  const real = fs.realpathSync(target);
  assertInside(rootReal, real, label);
  if (!samePath(real, target)) {
    throw new Error(`${label} créé hors de l'emplacement attendu : ${target}`);
  }
  return real;
}

function ensureParentInside(baseReal, destinationAbs, label) {
  assertInside(baseReal, destinationAbs, label);
  const parent = path.dirname(destinationAbs);
  const relativeParent = path.relative(baseReal, parent);
  let current = baseReal;
  if (relativeParent) {
    for (const segment of relativeParent.split(path.sep)) {
      current = path.join(current, segment);
      let stat = lstatOrNull(current);
      if (!stat) {
        fs.mkdirSync(current);
        stat = fs.lstatSync(current);
      }
      if (stat.isSymbolicLink() || !stat.isDirectory()) {
        throw new Error(`${label} : dossier parent invalide (${current})`);
      }
    }
  }
  const realParent = fs.realpathSync(parent);
  if (!samePath(realParent, parent)) {
    throw new Error(`${label} : chemin réel du parent inattendu (${realParent})`);
  }
  if (!samePath(parent, baseReal)) {
    assertInside(baseReal, realParent, label);
  }
  return parent;
}

function writeBufferedFile(baseReal, destinationAbs, buffer, label) {
  ensureParentInside(baseReal, destinationAbs, label);
  assertInside(baseReal, destinationAbs, label);
  // 'wx' refuse toute écriture sur un fichier/lien déjà présent.
  fs.writeFileSync(destinationAbs, buffer, { flag: 'wx' });
}

function listFilesStrict(dir, base = dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const stat = fs.lstatSync(full);
    if (stat.isSymbolicLink()) {
      throw new Error(`Lien symbolique inattendu dans la sortie : ${full}`);
    }
    if (stat.isDirectory()) {
      listFilesStrict(full, base, acc);
    } else if (stat.isFile()) {
      acc.push(path.relative(base, full).split(path.sep).join('/'));
    } else {
      throw new Error(`Entrée de sortie invalide : ${full}`);
    }
  }
  return acc.sort();
}

export function buildSite(options = {}) {
  const root = path.resolve(options.root ?? ROOT);
  const publicFiles = options.publicFiles ?? PUBLIC_FILES;
  const cloudflareOnlyFiles = options.cloudflareOnlyFiles ?? CLOUDFLARE_ONLY_FILES;
  const cloudflareHeadersSource =
    options.cloudflareHeadersSource ?? CLOUDFLARE_HEADERS_SOURCE;

  // 1. Validation complète de la liste blanche, sans aucun accès disque.
  const entries = prepareManifest({
    publicFiles,
    cloudflareOnlyFiles,
    cloudflareHeadersSource,
  });

  // 2. Racine réelle du projet.
  const rootStat = fs.statSync(root);
  if (!rootStat.isDirectory()) {
    throw new Error(`Racine de projet invalide : ${root}`);
  }
  const realRoot = fs.realpathSync(root);
  const distDir = path.join(realRoot, DIST_NAME);
  const buildDir = path.join(realRoot, BUILD_NAME);

  // 3. Vérifier dist/ ET build/ avant de supprimer l'un ou l'autre : si l'un
  //    est invalide (symlink/junction/fichier), aucun des deux n'est modifié.
  preflightOutputDir(realRoot, distDir, 'dist/');
  preflightOutputDir(realRoot, buildDir, 'build/');

  // 4. Valider et charger toutes les sources en mémoire (toujours rien modifié).
  const loaded = entries.map((entry) => loadSource(realRoot, entry));

  // 5. Remplacer dist/ puis écrire les fichiers depuis la mémoire.
  const realDist = resetOutputDir(realRoot, distDir, 'dist/');
  const publicEntries = [];
  const cloudflareEntries = [];
  for (const entry of loaded) {
    const destinationAbs = path.join(realDist, ...entry.destination.split('/'));
    assertInside(realDist, destinationAbs, `Destination ${entry.destination}`);
    writeBufferedFile(
      realDist,
      destinationAbs,
      entry.buffer,
      `Destination ${entry.destination}`,
    );
    const record = {
      path: entry.destination,
      bytes: entry.bytes,
      sha256: entry.sha256,
    };
    if (entry.scope === 'public') publicEntries.push(record);
    else cloudflareEntries.push(record);
  }

  // 6. Contrôle final : dist/ contient exactement les destinations attendues.
  const actual = listFilesStrict(realDist);
  const expected = entries.map((entry) => entry.destination).sort();
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `Contenu de dist/ inattendu.\n  attendu: ${JSON.stringify(expected)}\n  obtenu:  ${JSON.stringify(actual)}`,
    );
  }

  // 7. Remplacer build/ et écrire le manifeste (même schéma qu'avant).
  const realBuild = resetOutputDir(realRoot, buildDir, 'build/');
  const manifest = {
    source: 'Ambiance Café Resto P7 sécurisé',
    publicFiles: publicEntries,
    cloudflareOnlyFiles: cloudflareEntries,
  };
  writeBufferedFile(
    realBuild,
    path.join(realBuild, MANIFEST_NAME),
    Buffer.from(JSON.stringify(manifest, null, 2) + '\n', 'utf8'),
    `build/${MANIFEST_NAME}`,
  );

  return {
    dist: path.relative(realRoot, realDist).split(path.sep).join('/'),
    publicFiles: publicEntries.length,
    cloudflareOnlyFiles: cloudflareEntries.map((entry) => entry.path),
    totalBytes: publicEntries.reduce((sum, entry) => sum + entry.bytes, 0),
    manifest: `${BUILD_NAME}/${MANIFEST_NAME}`,
  };
}

const CURRENT_FILE = fileURLToPath(import.meta.url);

function isDirectInvocation() {
  if (!process.argv[1]) return false;
  try {
    return samePath(
      fs.realpathSync(path.resolve(process.argv[1])),
      fs.realpathSync(CURRENT_FILE),
    );
  } catch {
    return samePath(path.resolve(process.argv[1]), CURRENT_FILE);
  }
}

if (isDirectInvocation()) {
  try {
    console.log(JSON.stringify(buildSite()));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
