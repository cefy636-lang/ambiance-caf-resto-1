// Serveur local de prévisualisation (HTTP local uniquement, sans secret).
// Sert pages-dist/ (ou dist/) avec les en-têtes de sécurité Cloudflare.
// Usage : node scripts/serve.mjs [port] [dossier]
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { SECURITY_HEADERS } from '../src/security-headers.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.argv[2] || process.env.PORT || 8787);
const DIR = path.resolve(ROOT, process.argv[3] || (fs.existsSync(path.join(ROOT, 'pages-dist')) ? 'pages-dist' : 'dist'));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
};

function send(response, status, body = null, extraHeaders = {}) {
  const headers = new Headers({ ...SECURITY_HEADERS, ...extraHeaders });
  if (body !== null) headers.set('Content-Length', String(Buffer.byteLength(body)));
  response.writeHead(status, Object.fromEntries(headers.entries()));
  response.end(body);
}

if (!fs.existsSync(DIR) || !fs.statSync(DIR).isDirectory()) {
  console.error('Dossier introuvable. Exécutez node scripts/build.mjs && node scripts/stage-pages.mjs.');
  process.exit(1);
}

const server = http.createServer((request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    send(response, 405, null, { Allow: 'GET, HEAD' });
    return;
  }
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
  catch { send(response, 400, 'Bad Request', { 'Content-Type': 'text/plain; charset=utf-8' }); return; }
  let relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const file = path.resolve(DIR, relative);
  const base = path.relative(DIR, file);
  if (base.startsWith('..') || path.isAbsolute(base) || path.basename(file) === '_headers') {
    send(response, 404, 'Not Found', { 'Content-Type': 'text/plain; charset=utf-8' });
    return;
  }
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    send(response, 404, 'Not Found', { 'Content-Type': 'text/plain; charset=utf-8' });
    return;
  }
  const body = fs.readFileSync(file);
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  send(response, 200, request.method === 'HEAD' ? null : body, {
    'Content-Type': type,
    'Cache-Control': 'no-cache',
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Prévisualisation locale : http://127.0.0.1:${PORT}/ (dossier ${path.relative(ROOT, DIR)})`);
});
