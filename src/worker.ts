import {
  DEFAULT_CONFIG,
  isAllowedGoogleRedirectUrl,
  isAllowedGoogleSheetUrl,
  parseAndSanitizeConfigCsv,
  parseZakatConfigFromMap,
  type ZakatConfig,
} from './lib/config.ts';
import {
  EMPTY_TRACKING_CONFIG,
  loadD1SiteConfigMap,
  loadD1TrackingConfig,
  recordFunnelEventD1,
  resolveCampaignAttribution,
  roundZakatIntentSen,
  sanitizeAttribution,
  type MuzakkiFunnelEvent,
  type TrackingPublicConfig,
} from './lib/marketing.ts';

const MAX_CSV_BYTES = 64 * 1024;
const MAX_TRACK_BYTES = 2 * 1024;
const FETCH_TIMEOUT_MS = 5000;
const MAX_REDIRECTS = 3;
const EDGE_CACHE_TTL_SECONDS = 1800;
const D1_CACHE_TTL_SECONDS = 15;
const BROWSER_CACHE_TTL_SECONDS = 300;

const ALLOWED_EVENTS = new Set<MuzakkiFunnelEvent>([
  'page_view',
  'calc_engaged',
  'zakat_wajib',
  'click_jomzakat',
  'click_whatsapp',
]);

const ALLOWED_META_KEYS = new Set<string>([
  'home',
  'pendapatan',
  'simpanan',
  'emas',
  'perniagaan',
  'kwsp',
  'saham',
  'padi',
  'ternakan',
  'fitrah',
  'fidyah',
]);

const ALLOWED_PAYLOAD_KEYS = new Set<string>([
  'event_name',
  'meta_key',
  'value_sen',
  'attribution',
]);

const API_SECURITY_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

async function readBoundedText(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) return '';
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
        throw new Error('Upstream payload exceeded safety limit');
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
      headers: { Accept: 'text/csv, text/plain;q=0.9' },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (response.body) await response.body.cancel();
      if (!location) throw new Error('Redirect response missing Location header');
      const nextUrl = new URL(location, currentUrl).toString();
      if (!isAllowedGoogleRedirectUrl(nextUrl)) {
        throw new Error('Blocked redirect to disallowed host');
      }
      currentUrl = nextUrl;
      continue;
    }

    if (!response.ok) {
      if (response.body) await response.body.cancel();
      throw new Error(`Upstream Google Sheet returned HTTP ${response.status}`);
    }

    return await readBoundedText(response, MAX_CSV_BYTES);
  }

  throw new Error('Exceeded maximum allowed redirects fetching Google Sheet');
}

function getDefaultCache(): Cache | null {
  try {
    const c = (globalThis as unknown as { caches?: { default?: Cache } }).caches;
    return c?.default ?? null;
  } catch {
    return null;
  }
}

function jsonResponse(
  payload: { source: 'd1' | 'sheet' | 'fallback'; config: ZakatConfig; tracking: TrackingPublicConfig },
  cacheSeconds: number,
): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      ...API_SECURITY_HEADERS,
      'Cache-Control': `public, max-age=${Math.min(cacheSeconds, BROWSER_CACHE_TTL_SECONDS)}, s-maxage=${cacheSeconds}, stale-while-revalidate=30`,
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
      headers: { ...API_SECURITY_HEADERS, Allow: 'GET, HEAD' },
    });
  }

  const cache = getDefaultCache();
  const cacheKey = new Request('https://muzakki.my/api/config', { method: 'GET' });
  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      return request.method === 'HEAD'
        ? new Response(null, { status: cached.status, headers: cached.headers })
        : cached;
    }
  }

  // Primary: Shared D1 site_configs + tracking_configs (<2ms, 15s edge TTL)
  const [d1Map, tracking] = await Promise.all([
    loadD1SiteConfigMap(env.DB, 'muzakki'),
    loadD1TrackingConfig(env.DB, 'muzakki'),
  ]);

  if (d1Map) {
    const config = parseZakatConfigFromMap(d1Map);
    const response = jsonResponse({ source: 'd1', config, tracking }, D1_CACHE_TTL_SECONDS);
    if (cache) ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return request.method === 'HEAD'
      ? new Response(null, { status: response.status, headers: response.headers })
      : response;
  }

  // Fallback: Google Sheet CSV or DEFAULT_CONFIG
  const sheetUrl = (env.GOOGLE_SHEET_CSV_URL ?? '').trim();
  if (!sheetUrl) {
    return jsonResponse({ source: 'fallback', config: DEFAULT_CONFIG, tracking }, 300);
  }

  try {
    const csvText = await fetchGoogleSheetCsvSafely(sheetUrl);
    const config = parseAndSanitizeConfigCsv(csvText);
    const response = jsonResponse({ source: 'sheet', config, tracking }, EDGE_CACHE_TTL_SECONDS);
    if (cache) ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return request.method === 'HEAD'
      ? new Response(null, { status: response.status, headers: response.headers })
      : response;
  } catch (err) {
    console.error(
      JSON.stringify({
        event: 'config_sheet_fetch_failed',
        message: err instanceof Error ? err.message : 'Unknown error',
      }),
    );
    const fallbackRes = jsonResponse(
      { source: 'fallback', config: DEFAULT_CONFIG, tracking: { ...EMPTY_TRACKING_CONFIG } },
      120,
    );
    return request.method === 'HEAD'
      ? new Response(null, { status: fallbackRes.status, headers: fallbackRes.headers })
      : fallbackRes;
  }
}

async function handleTrackRequest(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method Not Allowed' }), {
      status: 405,
      headers: { ...API_SECURITY_HEADERS, Allow: 'POST', 'Cache-Control': 'no-store' },
    });
  }

  const reqOrigin = request.headers.get('Origin');
  const expectedOrigin = new URL(request.url).origin;
  if (reqOrigin && reqOrigin !== expectedOrigin) {
    return new Response(JSON.stringify({ error: 'Forbidden origin' }), {
      status: 403,
      headers: { ...API_SECURITY_HEADERS, 'Cache-Control': 'no-store' },
    });
  }

  let rawBody = '';
  try {
    rawBody = await readBoundedText(new Response(request.body), MAX_TRACK_BYTES);
  } catch {
    return new Response(JSON.stringify({ error: 'Payload too large' }), {
      status: 413,
      headers: { ...API_SECURITY_HEADERS, 'Cache-Control': 'no-store' },
    });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), {
      status: 400,
      headers: { ...API_SECURITY_HEADERS, 'Cache-Control': 'no-store' },
    });
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return new Response(JSON.stringify({ error: 'Invalid payload' }), {
      status: 400,
      headers: { ...API_SECURITY_HEADERS, 'Cache-Control': 'no-store' },
    });
  }

  const body = parsed as Record<string, unknown>;
  for (const key of Object.keys(body)) {
    if (!ALLOWED_PAYLOAD_KEYS.has(key)) {
      return new Response(JSON.stringify({ error: 'Unexpected field rejected for privacy' }), {
        status: 400,
        headers: { ...API_SECURITY_HEADERS, 'Cache-Control': 'no-store' },
      });
    }
  }

  const eventName = typeof body.event_name === 'string' ? body.event_name.trim() : '';
  if (!ALLOWED_EVENTS.has(eventName as MuzakkiFunnelEvent)) {
    return new Response(JSON.stringify({ error: 'Disallowed event_name' }), {
      status: 400,
      headers: { ...API_SECURITY_HEADERS, 'Cache-Control': 'no-store' },
    });
  }

  const rawMeta = typeof body.meta_key === 'string' ? body.meta_key.trim() : 'home';
  if (!ALLOWED_META_KEYS.has(rawMeta)) {
    return new Response(JSON.stringify({ error: 'Disallowed meta_key' }), {
      status: 400,
      headers: { ...API_SECURITY_HEADERS, 'Cache-Control': 'no-store' },
    });
  }

  const valueSen =
    eventName === 'zakat_wajib' && typeof body.value_sen === 'number'
      ? roundZakatIntentSen(body.value_sen)
      : 0;

  if (env.DB) {
    try {
      const attr = await resolveCampaignAttribution(env.DB, sanitizeAttribution(body.attribution));
      await recordFunnelEventD1(env.DB, 'muzakki', eventName, rawMeta, valueSen, attr);
    } catch {
      // Fail-safe: never disrupt calculator UX
    }
  }

  return new Response(null, {
    status: 204,
    headers: { ...API_SECURITY_HEADERS, 'Cache-Control': 'no-store' },
  });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/config') {
      return handleConfigRequest(request, env, ctx);
    }

    if (url.pathname === '/api/track') {
      return handleTrackRequest(request, env);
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
