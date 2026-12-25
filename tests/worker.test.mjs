// Tests unitaires du Worker Cloudflare (aucun accès réseau).
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import {
  CONTENT_SECURITY_POLICY,
  SECURITY_HEADERS,
} from '../src/security-headers.js';

function makeEnv(handler) {
  const calls = [];
  return {
    calls,
    env: {
      ASSETS: {
        async fetch(request) {
          calls.push(request);
          return handler ? handler(request) : new Response('<!DOCTYPE html><html><body>ok</body></html>', {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate' },
          });
        },
      },
    },
  };
}

function assertSecurityHeaders(response) {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    assert.equal(response.headers.get(name), value, `en-tête ${name}`);
  }
  assert.equal(response.headers.get('Content-Security-Policy'), CONTENT_SECURITY_POLICY);
  assert.match(CONTENT_SECURITY_POLICY, /frame-ancestors 'none'/);
  assert.doesNotMatch(CONTENT_SECURITY_POLICY, /unsafe-inline|unsafe-eval|(^|[\s;])file:/);
  assert.equal(response.headers.get('Strict-Transport-Security'), 'max-age=31536000');
  assert.doesNotMatch(response.headers.get('Strict-Transport-Security'), /includeSubDomains|preload/);
}

test('redirige HTTP vers HTTPS en 308 sur workers.dev', async () => {
  const { env, calls } = makeEnv();
  const request = new Request('http://ambiance-caf-resto-1.dzweb.workers.dev/menu?x=1');
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 308);
  assert.equal(response.headers.get('Location'), 'https://ambiance-caf-resto-1.dzweb.workers.dev/menu?x=1');
  assert.equal(calls.length, 0);
  assertSecurityHeaders(response);
});

test('redirige aussi une requête HTTP avec un autre nom d’hôte de production', async () => {
  const { env, calls } = makeEnv();
  const response = await worker.fetch(new Request('http://example.test/a?b=2'), env);
  assert.equal(response.status, 308);
  assert.equal(response.headers.get('Location'), 'https://example.test/a?b=2');
  assert.equal(calls.length, 0);
});

test('laisse le HTTP local pour le développement', async () => {
  const { env, calls } = makeEnv();
  const response = await worker.fetch(new Request('http://localhost:8787/'), env);
  assert.equal(response.status, 200);
  assert.equal(calls.length, 1);
  assertSecurityHeaders(response);
  assert.equal(response.headers.get('Content-Type'), 'text/html; charset=utf-8');
});

test('sert les assets en HTTPS et ajoute les en-têtes sans altérer le corps', async () => {
  const { env, calls } = makeEnv();
  const original = new Request('https://ambiance-caf-resto-1.dzweb.workers.dev/', { method: 'GET' });
  const response = await worker.fetch(original, env);
  assert.equal(calls.length, 1);
  assert.equal(calls[0], original);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Type'), 'text/html; charset=utf-8');
  assert.equal(response.headers.get('Cache-Control'), 'public, max-age=0, must-revalidate');
  assertSecurityHeaders(response);
  assert.match(await response.text(), /<!DOCTYPE html>/);
});

test('applique les en-têtes aux 404, 405 et redirections du serveur d’assets', async () => {
  for (const [status, handler] of [
    [404, () => new Response(null, { status: 404 })],
    [405, () => new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })],
    [307, () => new Response(null, { status: 307, headers: { Location: '/' } })],
  ]) {
    const { env, calls } = makeEnv(handler);
    const request = new Request('https://ambiance-caf-resto-1.dzweb.workers.dev/index.html');
    const response = await worker.fetch(request, env);
    assert.equal(calls.length, 1);
    assert.equal(response.status, status);
    assertSecurityHeaders(response);
    if (status === 307) assert.equal(response.headers.get('Location'), '/');
    if (status === 405) assert.equal(response.headers.get('Allow'), 'GET, HEAD');
  }
});

test('préserve le statut et le corps d’une réponse 404', async () => {
  const { env } = makeEnv(() => new Response('not found', { status: 404, headers: { 'Content-Type': 'text/plain' } }));
  const response = await worker.fetch(new Request('https://ambiance-caf-resto-1.dzweb.workers.dev/inexistant'), env);
  assert.equal(response.status, 404);
  assert.equal(await response.text(), 'not found');
  assertSecurityHeaders(response);
});

test('retourne 503 avec en-têtes de sécurité si le binding ASSETS manque', async () => {
  const response = await worker.fetch(new Request('https://ambiance-caf-resto-1.dzweb.workers.dev/'), {});
  assert.equal(response.status, 503);
  assertSecurityHeaders(response);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
});

test('ne fait aucun appel réseau direct : dépend uniquement de env.ASSETS', async () => {
  const originalFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error('fetch global interdit'); };
  try {
    const { env } = makeEnv();
    await worker.fetch(new Request('https://ambiance-caf-resto-1.dzweb.workers.dev/'), env);
    await worker.fetch(new Request('http://ambiance-caf-resto-1.dzweb.workers.dev/'), env);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
