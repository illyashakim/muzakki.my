import {
  DEFAULT_CONFIG,
  isAllowedGoogleRedirectUrl,
  isAllowedGoogleSheetUrl,
  parseAndSanitizeConfigCsv,
  type ZakatConfig,
} from './lib/config';

const MAX_CSV_BYTES = 64 * 1024; // 64 KB hard ceiling to prevent memory exhaustion
const FETCH_TIMEOUT_MS = 5000;
const MAX_REDIRECTS = 3;
const EDGE_CACHE_TTL_SECONDS = 1800; // 30 minutes
const BROWSER_CACHE_TTL_SECONDS = 300; // 5 minutes

const API_SECURITY_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

async function readBoundedText(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) {
    return '';
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        throw new Error('Upstream CSV payload exceeded 64KB safety limit');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder('utf-8').decode(merged);
}

async function fetchGoogleSheetCsvSafely(initialUrl: string): Promise<string> {
  if (!isAllowedGoogleSheetUrl(initialUrl)) {
    throw new Error('Rejected disallowed Google Sheet URL');
  }

  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const response = await fetch(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        Accept: 'text/csv, text/plain;q=0.9',
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      // Consume/cancel body before following redirect
      if (response.body) {
        await response.body.cancel();
      }
      if (!location) {
        throw new Error('Redirect response missing Location header');
      }
      const nextUrl = new URL(location, currentUrl).toString();
      if (!isAllowedGoogleRedirectUrl(nextUrl)) {
        throw new Error('Blocked redirect to disallowed host');
      }
      currentUrl = nextUrl;
      continue;
    }

    if (!response.ok) {
      if (response.body) {
        await response.body.cancel();
      }
      throw new Error(`Upstream Google Sheet returned HTTP ${response.status}`);
    }

    return await readBoundedText(response, MAX_CSV_BYTES);
  }

  throw new Error('Exceeded maximum allowed redirects fetching Google Sheet');
}

function jsonResponse(
  payload: { source: 'sheet' | 'fallback'; config: ZakatConfig },
  cacheSeconds: number,
): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      ...API_SECURITY_HEADERS,
      'Cache-Control': `public, max-age=${Math.min(cacheSeconds, BROWSER_CACHE_TTL_SECONDS)}, s-maxage=${cacheSeconds}`,
    },
  });
}

async function handleConfigRequest(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(JSON.stringify({ error: 'Method Not Allowed' }), {
      status: 405,
      headers: {
        ...API_SECURITY_HEADERS,
        Allow: 'GET, HEAD',
      },
    });
  }

  const sheetUrl = (env.GOOGLE_SHEET_CSV_URL ?? '').trim();
  if (!sheetUrl) {
    return jsonResponse({ source: 'fallback', config: DEFAULT_CONFIG }, 300);
  }

  const cache = caches.default;
  const cacheKey = new Request('https://muzakki.my/api/config', { method: 'GET' });

  const cached = await cache.match(cacheKey);
  if (cached) {
    if (request.method === 'HEAD') {
      return new Response(null, { status: cached.status, headers: cached.headers });
    }
    return cached;
  }

  try {
    const csvText = await fetchGoogleSheetCsvSafely(sheetUrl);
    const config = parseAndSanitizeConfigCsv(csvText);
    const response = jsonResponse({ source: 'sheet', config }, EDGE_CACHE_TTL_SECONDS);

    ctx.waitUntil(cache.put(cacheKey, response.clone()));

    if (request.method === 'HEAD') {
      return new Response(null, { status: response.status, headers: response.headers });
    }
    return response;
  } catch (err) {
    console.error(
      JSON.stringify({
        event: 'config_sheet_fetch_failed',
        message: err instanceof Error ? err.message : 'Unknown error',
      }),
    );
    const fallbackRes = jsonResponse({ source: 'fallback', config: DEFAULT_CONFIG }, 120);
    if (request.method === 'HEAD') {
      return new Response(null, { status: fallbackRes.status, headers: fallbackRes.headers });
    }
    return fallbackRes;
  }
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/config') {
      return handleConfigRequest(request, env, ctx);
    }

    if (url.pathname.startsWith('/api/')) {
      return new Response(JSON.stringify({ error: 'Not Found' }), {
        status: 404,
        headers: API_SECURITY_HEADERS,
      });
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
