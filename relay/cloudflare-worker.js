// Bork CORS relay — a small stateless Cloudflare Worker.
// Deploy as a Module Worker, then paste its URL in Bork Settings → CORS relay URL.
// The browser sends { url, method, headers, body } here only when a direct request
// is blocked by CORS. The worker forwards to whitelisted hosts and streams the
// response back; it keeps no logs and stores no keys.

const ALLOWED_HOSTS = [
  'api.openai.com',
  'api.anthropic.com',
  'generativelanguage.googleapis.com',
  'api.deepseek.com',
  'api.github.com',
  'pipelines.actions.githubusercontent.com',
  'html.duckduckgo.com'
];

const FORWARD_HEADERS = [
  'content-type',
  'accept',
  'authorization',
  'x-api-key',
  'anthropic-version',
  'anthropic-dangerous-direct-browser-access',
  'x-github-api-version'
];

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400'
  };
}

function jsonResponse(status, value) {
  return new Response(JSON.stringify(value), {
    status,
    headers: Object.assign({ 'Content-Type': 'application/json' }, corsHeaders())
  });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }
    if (request.method !== 'POST') {
      return jsonResponse(405, { error: 'Use POST with a JSON body.' });
    }

    let payload;
    try {
      payload = await request.json();
    } catch (e) {
      return jsonResponse(400, { error: 'Invalid JSON body.' });
    }
    if (!payload || typeof payload.url !== 'string') {
      return jsonResponse(400, { error: 'Missing target url.' });
    }

    let target;
    try {
      target = new URL(payload.url);
    } catch (e) {
      return jsonResponse(400, { error: 'Invalid target url.' });
    }

    const extraHosts = String((env && env.ALLOWED_HOSTS) || '')
      .split(',')
      .map(function (h) { return h.trim().toLowerCase(); })
      .filter(Boolean);
    const allowed = new Set(ALLOWED_HOSTS.concat(extraHosts));
    if (target.protocol !== 'https:' || !allowed.has(target.hostname.toLowerCase())) {
      return jsonResponse(403, { error: 'Host is not allowed: ' + target.hostname });
    }

    const method = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].indexOf(String(payload.method || 'GET').toUpperCase()) !== -1
      ? String(payload.method || 'GET').toUpperCase()
      : 'GET';
    const headers = {};
    const incoming = payload.headers && typeof payload.headers === 'object' ? payload.headers : {};
    Object.keys(incoming).forEach(function (key) {
      if (FORWARD_HEADERS.indexOf(key.toLowerCase()) !== -1 && typeof incoming[key] === 'string') {
        headers[key] = incoming[key];
      }
    });

    let upstream;
    try {
      upstream = await fetch(target.toString(), {
        method: method,
        headers: headers,
        body: method === 'GET' || method === 'HEAD' ? undefined : payload.body,
        redirect: 'follow'
      });
    } catch (err) {
      return jsonResponse(502, { error: 'Upstream request failed: ' + (err && err.message ? err.message : 'network error') });
    }

    const responseHeaders = Object.assign({}, corsHeaders());
    const contentType = upstream.headers.get('content-type');
    if (contentType) responseHeaders['Content-Type'] = contentType;
    responseHeaders['Cache-Control'] = 'no-store';
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders
    });
  }
};
