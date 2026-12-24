const DEFAULT_LEGACY_HOSTS = ['chunghy-portfolio.pages.dev', 'chunghy.pages.dev', 'daichunghy.pages.dev', 'daichunghy-portfolio.pages.dev'];
const DEFAULT_PRIMARY_SITE_URL = 'https://daichunghy.github.io/portfolio/';
const CONTENT_SIGNAL_HEADER = 'search=yes, ai-input=yes, ai-train=yes';

const normalizeSiteUrl = (value) => {
  const raw = (value || '').trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    parsed.hash = '';
    parsed.search = '';
    if (!parsed.pathname || parsed.pathname === '/') {
      parsed.pathname = '/';
    } else {
      parsed.pathname = `${parsed.pathname.replace(/\/+$/, '')}/`;
    }
    return parsed;
  } catch {
    return null;
  }
};

const getLegacyHosts = (value) => {
  const rawHosts = (value || '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  if (rawHosts.length) return new Set(rawHosts);
  return new Set(DEFAULT_LEGACY_HOSTS);
};

const shouldRedirectHost = (host, primaryHost, legacyHosts) => {
  const lowerHost = host.toLowerCase();
  if (lowerHost === primaryHost) return false;
  if (legacyHosts.has(lowerHost)) return true;
  if (lowerHost.endsWith('.pages.dev') && lowerHost !== primaryHost) return true;
  return false;
};

const prefersMarkdown = (request) => {
  const accept = (request.headers.get('accept') || '').toLowerCase();
  return accept.includes('text/markdown');
};

const markdownPathForRequest = (pathname) => {
  if (pathname === '/portfolio' || pathname === '/portfolio/') {
    return '/portfolio/index.md';
  }
  if (pathname.startsWith('/portfolio/') && pathname.endsWith('.html')) {
    return pathname.replace(/\.html$/i, '.md');
  }
  return null;
};

const appendVaryAccept = (headers) => {
  const existing = headers.get('Vary');
  if (!existing) {
    headers.set('Vary', 'Accept');
    return;
  }
  const values = existing.split(',').map((v) => v.trim().toLowerCase());
  if (!values.includes('accept')) {
    headers.set('Vary', `${existing}, Accept`);
  }
};

export async function onRequest(context) {
  const primary = normalizeSiteUrl(context.env?.SITE_URL || DEFAULT_PRIMARY_SITE_URL);
  const requestUrl = new URL(context.request.url);

  if (primary) {
    const legacyHosts = getLegacyHosts(context.env?.LEGACY_PAGES_HOSTS);
    if (shouldRedirectHost(requestUrl.hostname, primary.hostname, legacyHosts)) {
      // Assign path components without interpreting a leading // as an authority.
      const redirectUrl = new URL(primary.href);
      redirectUrl.pathname = requestUrl.pathname;
      redirectUrl.search = requestUrl.search;
      return Response.redirect(redirectUrl.href, 301);
    }
  }

  // Cloudflare Pages Markdown content negotiation (Accept: text/markdown).
  // Serves the pre-generated static .md mirror with Vary: Accept and Content-Signal.
  if (
    (context.request.method === 'GET' || context.request.method === 'HEAD') &&
    prefersMarkdown(context.request) &&
    context.env?.ASSETS?.fetch
  ) {
    const mdPath = markdownPathForRequest(requestUrl.pathname);
    if (mdPath) {
      const mdUrl = new URL(mdPath, requestUrl.origin);
      const assetResponse = await context.env.ASSETS.fetch(new Request(mdUrl.href, { method: context.request.method }));
      if (assetResponse.ok) {
        const headers = new Headers(assetResponse.headers);
        headers.set('Content-Type', 'text/markdown; charset=utf-8');
        headers.set('Content-Signal', CONTENT_SIGNAL_HEADER);
        appendVaryAccept(headers);
        return new Response(assetResponse.body, { status: assetResponse.status, headers });
      }
    }
  }

  const response = await context.next();
  if (response instanceof Response && markdownPathForRequest(requestUrl.pathname)) {
    const headers = new Headers(response.headers);
    headers.set('Content-Signal', CONTENT_SIGNAL_HEADER);
    appendVaryAccept(headers);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }
  return response;
}
