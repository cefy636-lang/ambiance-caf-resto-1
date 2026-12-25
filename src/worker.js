/**
 * Ambiance Café Resto — Worker Cloudflare (P7 sécurisé).
 *
 * Rôle unique : forcer HTTPS, servir les assets statiques et appliquer les
 * en-têtes HTTP de sécurité, y compris aux réponses 404/405/redirections.
 * Aucune authentification, aucune API, aucun secret, aucune donnée stockée.
 *
 * Le runtime Workers attend uniquement des handlers en export : les constantes
 * partagées vivent dans src/security-headers.js.
 */
import { SECURITY_HEADERS } from './security-headers.js';

const LOCAL_DEV_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function isLocalDevHost(hostname) {
  return LOCAL_DEV_HOSTS.has(hostname) || hostname.endsWith('.localhost');
}

function applySecurityHeaders(headers) {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
  return headers;
}

function withSecurityHeaders(response) {
  const headers = applySecurityHeaders(new Headers(response.headers));
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Redirection permanente HTTP -> HTTPS en production.
    // Les hôtes de développement local sont laissés en HTTP pour wrangler dev.
    if (url.protocol === 'http:' && !isLocalDevHost(url.hostname)) {
      const target = new URL(url);
      target.protocol = 'https:';
      target.username = '';
      target.password = '';
      const headers = applySecurityHeaders(new Headers({ Location: target.toString() }));
      return new Response(null, { status: 308, headers });
    }

    if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== 'function') {
      return withSecurityHeaders(new Response('Service indisponible', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
      }));
    }

    const response = await env.ASSETS.fetch(request);
    return withSecurityHeaders(response);
  },
};
