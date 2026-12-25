// Tests du script de build : liste blanche, confinement des chemins, symlinks.
// Aucun test n'écrit dans le vrai projet : tout se passe dans un dossier temporaire.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  buildSite,
  OPEN_NOFOLLOW_SUPPORTED,
  validateRelativePath,
} from '../scripts/build.mjs';

const DEFAULT_PUBLIC = ['index.html', 'assets/app.js'];
const DEFAULT_CLOUDFLARE = ['_headers'];
const DEFAULT_HEADERS_SOURCE = 'cloudflare/_headers';

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex').toUpperCase();
}

function makeFixture(t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'ambiance-build-test-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const root = path.join(base, 'root');
  const outside = path.join(base, 'outside');
  fs.mkdirSync(path.join(root, 'assets'), { recursive: true });
  fs.mkdirSync(path.join(root, 'cloudflare'), { recursive: true });
  fs.mkdirSync(outside, { recursive: true });
  fs.writeFileSync(
    path.join(root, 'index.html'),
    '<!DOCTYPE html><html lang="fr"><body>fixture</body></html>\n',
  );
  fs.writeFileSync(path.join(root, 'assets', 'app.js'), 'console.log("fixture");\n');
  fs.writeFileSync(path.join(root, 'cloudflare', '_headers'), '/*\n  X-Fixture: 1\n');
  fs.writeFileSync(path.join(outside, 'secret.txt'), 'SECRET-OUTSIDE\n');
  return { base, root, outside };
}

function runBuild(root, overrides = {}) {
  return buildSite({
    root,
    publicFiles: overrides.publicFiles ?? DEFAULT_PUBLIC,
    cloudflareOnlyFiles: overrides.cloudflareOnlyFiles ?? DEFAULT_CLOUDFLARE,
    cloudflareHeadersSource:
      overrides.cloudflareHeadersSource ?? DEFAULT_HEADERS_SOURCE,
  });
}

// Empreinte récursive d'une arborescence (sans suivre les liens symboliques).
function snapshot(dir) {
  let rootStat;
  try {
    rootStat = fs.lstatSync(dir);
  } catch (error) {
    if (error && error.code === 'ENOENT') return ['<absent>'];
    throw error;
  }
  if (rootStat.isSymbolicLink()) return [`L . -> ${fs.readlinkSync(dir)}`];
  if (!rootStat.isDirectory()) return [`F . ${sha256(fs.readFileSync(dir))}`];
  const result = [];
  const walk = (abs, rel) => {
    for (const name of fs.readdirSync(abs).sort()) {
      const full = path.join(abs, name);
      const entry = rel ? `${rel}/${name}` : name;
      const stat = fs.lstatSync(full);
      if (stat.isSymbolicLink()) {
        result.push(`L ${entry} -> ${fs.readlinkSync(full)}`);
      } else if (stat.isDirectory()) {
        result.push(`D ${entry}`);
        walk(full, entry);
      } else {
        result.push(`F ${entry} ${sha256(fs.readFileSync(full))}`);
      }
    }
  };
  walk(dir, '');
  return result;
}

// Crée un lien symbolique/junction ; si l'OS refuse (Windows sans privilège
// pour les liens de fichier), le test est explicitement marqué SKIP et n'est
// jamais compté comme réussi.
function makeLinkOrSkip(t, target, linkPath, kind) {
  const type = process.platform === 'win32' && kind === 'dir' ? 'junction' : kind;
  try {
    fs.symlinkSync(target, linkPath, type);
    return true;
  } catch (error) {
    if (['EPERM', 'EACCES', 'ENOTSUP', 'EINVAL', 'UNKNOWN'].includes(error.code)) {
      t.skip(
        `Lien ${type} refusé par l'OS (${error.code}) : test non exécuté, non compté comme réussi`,
      );
      return false;
    }
    throw error;
  }
}

test('O_NOFOLLOW : disponibilité signalée explicitement (jamais supposée)', () => {
  const expected =
    typeof fs.constants.O_NOFOLLOW === 'number' && fs.constants.O_NOFOLLOW !== 0;
  assert.equal(OPEN_NOFOLLOW_SUPPORTED, expected);
});

test('build nominal : liste blanche exacte, anciens dist/ et build/ remplacés', (t) => {
  const { root } = makeFixture(t);
  fs.writeFileSync(path.join(root, '.env'), 'DO_NOT_COPY=1\n');
  fs.writeFileSync(path.join(root, 'notes.txt'), 'hors liste');
  fs.mkdirSync(path.join(root, 'assets-originaux'), { recursive: true });
  fs.writeFileSync(path.join(root, 'assets-originaux', 'archive.zip'), 'zip');
  fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(root, 'dist', 'ancien.txt'), 'ancien dist');
  fs.mkdirSync(path.join(root, 'build'), { recursive: true });
  fs.writeFileSync(path.join(root, 'build', 'ancien.txt'), 'ancien build');

  const summary = runBuild(root);

  const headersContent = fs.readFileSync(path.join(root, 'cloudflare', '_headers'));
  const indexContent = fs.readFileSync(path.join(root, 'index.html'));
  const appContent = fs.readFileSync(path.join(root, 'assets', 'app.js'));
  assert.deepEqual(snapshot(path.join(root, 'dist')), [
    `F _headers ${sha256(headersContent)}`,
    'D assets',
    `F assets/app.js ${sha256(appContent)}`,
    `F index.html ${sha256(indexContent)}`,
  ]);

  const manifestText = fs.readFileSync(
    path.join(root, 'build', 'manifest.json'),
    'utf8',
  );
  assert.deepEqual(snapshot(path.join(root, 'build')), [
    `F manifest.json ${sha256(Buffer.from(manifestText, 'utf8'))}`,
  ]);
  const manifest = JSON.parse(manifestText);
  assert.equal(manifest.source, 'Ambiance Café Resto P7 sécurisé');
  assert.deepEqual(manifest.publicFiles, [
    { path: 'index.html', bytes: indexContent.length, sha256: sha256(indexContent) },
    { path: 'assets/app.js', bytes: appContent.length, sha256: sha256(appContent) },
  ]);
  assert.deepEqual(manifest.cloudflareOnlyFiles, [
    { path: '_headers', bytes: headersContent.length, sha256: sha256(headersContent) },
  ]);
  assert.equal(summary.dist, 'dist');
  assert.equal(summary.publicFiles, 2);
  assert.deepEqual(summary.cloudflareOnlyFiles, ['_headers']);
  assert.equal(summary.totalBytes, indexContent.length + appContent.length);
  assert.equal(summary.manifest, 'build/manifest.json');

  // Fichiers hors liste blanche absents de dist/.
  for (const forbidden of ['.env', 'notes.txt', 'assets-originaux', 'ancien.txt']) {
    assert.equal(fs.existsSync(path.join(root, 'dist', forbidden)), false);
  }
});

test('Path Traversal refusé avant tout accès disque (PUBLIC, Cloudflare, source)', (t) => {
  const { base, root, outside } = makeFixture(t);
  const ghostRoot = path.join(base, 'racine-inexistante');
  const beforeOutside = snapshot(outside);

  const ghostCases = [
    { publicFiles: ['../outside/secret.txt'] },
    { publicFiles: ['assets/../../outside/secret.txt'] },
    { cloudflareOnlyFiles: ['../outside/secret.txt'] },
    { cloudflareHeadersSource: '../outside/secret.txt' },
  ];
  for (const overrides of ghostCases) {
    assert.throws(
      () => runBuild(ghostRoot, overrides),
      /refus/i,
      `aurait dû refuser ${JSON.stringify(overrides)}`,
    );
    assert.equal(fs.existsSync(ghostRoot), false);
  }
  assert.deepEqual(snapshot(outside), beforeOutside);

  // Avec une racine réelle et des sorties préexistantes : rien n'est modifié.
  fs.mkdirSync(path.join(root, 'dist'));
  fs.writeFileSync(path.join(root, 'dist', 'keep.txt'), 'keep-dist');
  fs.mkdirSync(path.join(root, 'build'));
  fs.writeFileSync(path.join(root, 'build', 'keep.txt'), 'keep-build');
  const beforeRoot = snapshot(root);
  assert.throws(() => runBuild(root, { publicFiles: ['../outside/secret.txt'] }), /refus/i);
  assert.deepEqual(snapshot(root), beforeRoot);
  assert.deepEqual(snapshot(outside), beforeOutside);
});

test('chemins absolus refusés (POSIX, Windows, UNC)', (t) => {
  const { base, outside } = makeFixture(t);
  const ghostRoot = path.join(base, 'racine-inexistante');
  const beforeOutside = snapshot(outside);
  const absoluteCases = [
    '/etc/passwd',
    'C:\\Windows\\win.ini',
    'C:/Windows/win.ini',
    'c:relative.txt',
    '//server/share/fichier.txt',
    '\\\\server\\share\\fichier.txt',
  ];
  for (const value of absoluteCases) {
    assert.throws(() => validateRelativePath(value, 'test'), /refus/i, value);
    assert.throws(
      () => runBuild(ghostRoot, { publicFiles: [value] }),
      /refus/i,
      value,
    );
  }
  assert.equal(fs.existsSync(ghostRoot), false);
  assert.deepEqual(snapshot(outside), beforeOutside);
});

test('formats de chemins invalides refusés (\\, //, ., .., NUL, flux, types)', (t) => {
  const badValues = [
    '',
    'assets\\app.js',
    'assets//app.js',
    './index.html',
    'assets/../index.html',
    'index.html/',
    'a\u0000b',
    'assets/fichier.txt:flux',
    null,
    undefined,
    42,
    {},
  ];
  for (const value of badValues) {
    assert.throws(
      () => validateRelativePath(value, 'test'),
      /refus/i,
      `valeur ${JSON.stringify(value)}`,
    );
  }
  const { base } = makeFixture(t);
  assert.throws(
    () => runBuild(path.join(base, 'absent'), { cloudflareHeadersSource: 'C:\\secret' }),
    /refus/i,
  );
});

test('doublons (exacts, casse différente, entre listes) et conflits fichier/dossier', (t) => {
  const { base } = makeFixture(t);
  const ghostRoot = path.join(base, 'racine-inexistante');
  const cases = [
    { publicFiles: ['index.html', 'index.html'] },
    { publicFiles: ['index.html', 'INDEX.HTML'] },
    { publicFiles: ['index.html', '_headers'] },
    { publicFiles: ['assets', 'assets/app.js'] },
    { cloudflareOnlyFiles: ['_headers', '_headers'] },
  ];
  for (const overrides of cases) {
    assert.throws(
      () => runBuild(ghostRoot, overrides),
      /double|conflit/i,
      JSON.stringify(overrides),
    );
  }
  assert.equal(fs.existsSync(ghostRoot), false);
});

test('CLOUDFLARE_ONLY_FILES : seule la destination _headers est prise en charge', () => {
  for (const entries of [['_headers', 'robots.txt'], ['_headers', 'assets/secret.txt']]) {
    assert.throws(
      () => buildSite({
        root: path.join(os.tmpdir(), 'ambiance-build-racine-inexistante'),
        publicFiles: DEFAULT_PUBLIC,
        cloudflareOnlyFiles: entries,
        cloudflareHeadersSource: DEFAULT_HEADERS_SOURCE,
      }),
      /non prise en charge|refus/i,
    );
  }
});

test('symlink de fichier source refusé sans toucher dist/, build/ ni la cible', (t) => {
  const { root, outside } = makeFixture(t);
  fs.rmSync(path.join(root, 'index.html'));
  if (
    !makeLinkOrSkip(
      t,
      path.join(outside, 'secret.txt'),
      path.join(root, 'index.html'),
      'file',
    )
  ) {
    return;
  }
  fs.mkdirSync(path.join(root, 'dist'));
  fs.writeFileSync(path.join(root, 'dist', 'keep.txt'), 'keep-dist');
  fs.mkdirSync(path.join(root, 'build'));
  fs.writeFileSync(path.join(root, 'build', 'keep.txt'), 'keep-build');
  const beforeRoot = snapshot(root);
  const beforeOutside = snapshot(outside);

  assert.throws(() => runBuild(root), /symbolique|refus/i);
  assert.deepEqual(snapshot(root), beforeRoot);
  assert.deepEqual(snapshot(outside), beforeOutside);
});

test('symlink/junction de dossier intermédiaire (assets) refusé', (t) => {
  const { root, outside } = makeFixture(t);
  const outsideAssets = path.join(outside, 'assets-dir');
  fs.mkdirSync(outsideAssets);
  fs.writeFileSync(path.join(outsideAssets, 'app.js'), 'contenu externe');
  fs.rmSync(path.join(root, 'assets'), { recursive: true, force: true });
  if (!makeLinkOrSkip(t, outsideAssets, path.join(root, 'assets'), 'dir')) return;

  fs.mkdirSync(path.join(root, 'dist'));
  fs.writeFileSync(path.join(root, 'dist', 'keep.txt'), 'keep-dist');
  const beforeRoot = snapshot(root);
  const beforeOutside = snapshot(outside);

  assert.throws(() => runBuild(root), /symbolique|refus/i);
  assert.deepEqual(snapshot(root), beforeRoot);
  assert.deepEqual(snapshot(outside), beforeOutside);
});

test('symlink/junction de dossier intermédiaire imbriqué (assets/js) refusé', (t) => {
  const { root, outside } = makeFixture(t);
  const outsideJs = path.join(outside, 'js-dir');
  fs.mkdirSync(outsideJs);
  fs.writeFileSync(path.join(outsideJs, 'app.js'), 'contenu externe');
  if (!makeLinkOrSkip(t, outsideJs, path.join(root, 'assets', 'js'), 'dir')) return;

  const beforeRoot = snapshot(root);
  const beforeOutside = snapshot(outside);

  assert.throws(
    () => runBuild(root, { publicFiles: ['index.html', 'assets/js/app.js'] }),
    /symbolique|refus/i,
  );
  assert.deepEqual(snapshot(root), beforeRoot);
  assert.deepEqual(snapshot(outside), beforeOutside);
});

test('dist/ préexistant en symlink/junction refusé : dist/, build/ et cible intacts', (t) => {
  const { root, outside } = makeFixture(t);
  const target = path.join(outside, 'dist-cible');
  fs.mkdirSync(target);
  fs.writeFileSync(path.join(target, 'sentinel.txt'), 'sentinel-dist');
  if (!makeLinkOrSkip(t, target, path.join(root, 'dist'), 'dir')) return;
  fs.mkdirSync(path.join(root, 'build'));
  fs.writeFileSync(path.join(root, 'build', 'keep.txt'), 'keep-build');
  const beforeRoot = snapshot(root);
  const beforeOutside = snapshot(outside);

  assert.throws(() => runBuild(root), /dist\/ refusé/i);
  assert.deepEqual(snapshot(root), beforeRoot);
  assert.deepEqual(snapshot(outside), beforeOutside);
  assert.equal(fs.lstatSync(path.join(root, 'dist')).isSymbolicLink(), true);
});

test('build/ préexistant en symlink/junction refusé : dist/, build/ et cible intacts', (t) => {
  const { root, outside } = makeFixture(t);
  const target = path.join(outside, 'build-cible');
  fs.mkdirSync(target);
  fs.writeFileSync(path.join(target, 'sentinel.txt'), 'sentinel-build');
  if (!makeLinkOrSkip(t, target, path.join(root, 'build'), 'dir')) return;
  fs.mkdirSync(path.join(root, 'dist'));
  fs.writeFileSync(path.join(root, 'dist', 'keep.txt'), 'keep-dist');
  const beforeRoot = snapshot(root);
  const beforeOutside = snapshot(outside);

  assert.throws(() => runBuild(root), /build\/ refusé/i);
  assert.deepEqual(snapshot(root), beforeRoot);
  assert.deepEqual(snapshot(outside), beforeOutside);
  assert.equal(fs.lstatSync(path.join(root, 'build')).isSymbolicLink(), true);
});

test('dist/ ou build/ existant comme fichier ordinaire refusé sans suppression', (t) => {
  // Cas 1 : dist est un fichier ordinaire.
  const first = makeFixture(t);
  fs.writeFileSync(path.join(first.root, 'dist'), 'fichier-dist');
  fs.mkdirSync(path.join(first.root, 'build'));
  fs.writeFileSync(path.join(first.root, 'build', 'keep.txt'), 'keep-build');
  const beforeFirst = snapshot(first.root);
  assert.throws(() => runBuild(first.root), /dist\/ refusé/i);
  assert.deepEqual(snapshot(first.root), beforeFirst);

  // Cas 2 : build est un fichier ordinaire, dist reste intact.
  const second = makeFixture(t);
  fs.mkdirSync(path.join(second.root, 'dist'));
  fs.writeFileSync(path.join(second.root, 'dist', 'keep.txt'), 'keep-dist');
  fs.writeFileSync(path.join(second.root, 'build'), 'fichier-build');
  const beforeSecond = snapshot(second.root);
  assert.throws(() => runBuild(second.root), /build\/ refusé/i);
  assert.deepEqual(snapshot(second.root), beforeSecond);
});

test('source manquante ou non régulière refusée avant toute modification', (t) => {
  const { root } = makeFixture(t);
  fs.mkdirSync(path.join(root, 'dist'));
  fs.writeFileSync(path.join(root, 'dist', 'keep.txt'), 'keep-dist');
  fs.mkdirSync(path.join(root, 'build'));
  fs.writeFileSync(path.join(root, 'build', 'keep.txt'), 'keep-build');
  const before = snapshot(root);

  assert.throws(
    () => runBuild(root, { publicFiles: ['index.html', 'assets/absent.txt'] }),
    /introuvable/i,
  );
  assert.deepEqual(snapshot(root), before);

  fs.mkdirSync(path.join(root, 'assets', 'dossier'));
  const withDir = snapshot(root);
  assert.throws(
    () => runBuild(root, { publicFiles: ['index.html', 'assets/dossier'] }),
    /invalide|refus/i,
  );
  assert.deepEqual(snapshot(root), withDir);
});
