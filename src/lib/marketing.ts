export interface D1PreparedLike {
  bind(...params: unknown[]): D1PreparedLike;
  all<T = unknown>(): Promise<{ results?: T[] }>;
  first<T = unknown>(): Promise<T | null>;
  run(): Promise<unknown>;
}

export interface D1Like {
  prepare(sql: string): D1PreparedLike;
}

export interface TrackingPublicConfig {
  google_ads_id: string | null;
  google_ads_conv_primary: string | null;
  google_ads_conv_secondary: string | null;
  ga4_measurement_id: string | null;
  meta_pixel_id: string | null;
  tiktok_pixel_id: string | null;
}

export const EMPTY_TRACKING_CONFIG: TrackingPublicConfig = {
  google_ads_id: null,
  google_ads_conv_primary: null,
  google_ads_conv_secondary: null,
  ga4_measurement_id: null,
  meta_pixel_id: null,
  tiktok_pixel_id: null,
};

export interface AttributionEnvelope {
  campaign_code: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  gclid: string | null;
  referrer_host: string | null;
}

export type MuzakkiFunnelEvent =
  | 'page_view'
  | 'calc_engaged'
  | 'zakat_wajib'
  | 'click_jomzakat'
  | 'click_whatsapp';

const GOOGLE_ADS_ID_RE = /^AW-[0-9]{6,14}$/;
const GOOGLE_ADS_CONV_RE = /^[A-Za-z0-9_-]{8,32}$/;
const GA4_ID_RE = /^G-[A-Z0-9]{6,14}$/;
const META_PIXEL_RE = /^[0-9]{12,18}$/;
const TIKTOK_PIXEL_RE = /^[A-Z0-9]{14,26}$/;

const CAMPAIGN_CODE_RE = /^[a-z0-9]{3,12}$/;
const UTM_TOKEN_RE = /^[A-Za-z0-9_.-]{1,64}$/;
const GCLID_RE = /^[A-Za-z0-9_-]{4,120}$/;
const HOSTNAME_RE = /^[a-z0-9.-]{3,120}$/;

export function roundZakatIntentSen(rawSen: number): number {
  if (!Number.isFinite(rawSen) || rawSen <= 0) return 0;
  const capped = Math.min(rawSen, 500_000_000);
  return Math.round(capped / 1000) * 1000;
}

function validateOptionalPattern(
  raw: unknown,
  pattern: RegExp,
): { ok: true; value: string | null } | { ok: false } {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  if (typeof raw !== 'string') return { ok: false };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  return pattern.test(trimmed) ? { ok: true, value: trimmed } : { ok: false };
}

export function validateTrackingPublicConfig(
  raw: Record<string, unknown>,
): { ok: true; data: TrackingPublicConfig } | { ok: false } {
  const gads = validateOptionalPattern(raw.google_ads_id, GOOGLE_ADS_ID_RE);
  const conv1 = validateOptionalPattern(raw.google_ads_conv_primary, GOOGLE_ADS_CONV_RE);
  const conv2 = validateOptionalPattern(raw.google_ads_conv_secondary, GOOGLE_ADS_CONV_RE);
  const ga4 = validateOptionalPattern(raw.ga4_measurement_id, GA4_ID_RE);
  const meta = validateOptionalPattern(raw.meta_pixel_id, META_PIXEL_RE);
  const tiktok = validateOptionalPattern(raw.tiktok_pixel_id, TIKTOK_PIXEL_RE);
  if (!gads.ok || !conv1.ok || !conv2.ok || !ga4.ok || !meta.ok || !tiktok.ok) {
    return { ok: false };
  }
  return {
    ok: true,
    data: {
      google_ads_id: gads.value,
      google_ads_conv_primary: conv1.value,
      google_ads_conv_secondary: conv2.value,
      ga4_measurement_id: ga4.value,
      meta_pixel_id: meta.value,
      tiktok_pixel_id: tiktok.value,
    },
  };
}

function cleanToken(raw: unknown, re: RegExp, lower = false): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = lower ? raw.trim().toLowerCase() : raw.trim();
  return trimmed && re.test(trimmed) ? trimmed : null;
}

function extractSafeHostname(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.includes('://')) {
    try {
      const host = new URL(trimmed).hostname.toLowerCase();
      return HOSTNAME_RE.test(host) ? host : null;
    } catch {
      return null;
    }
  }
  const host = trimmed.toLowerCase().split('/')[0].split('?')[0];
  return HOSTNAME_RE.test(host) ? host : null;
}

export function sanitizeAttribution(raw: unknown): AttributionEnvelope {
  if (!raw || typeof raw !== 'object') {
    return {
      campaign_code: null,
      utm_source: null,
      utm_medium: null,
      utm_campaign: null,
      utm_content: null,
      utm_term: null,
      gclid: null,
      referrer_host: null,
    };
  }
  const obj = raw as Record<string, unknown>;
  return {
    campaign_code: cleanToken(obj.campaign_code, CAMPAIGN_CODE_RE, true),
    utm_source: cleanToken(obj.utm_source, UTM_TOKEN_RE, true),
    utm_medium: cleanToken(obj.utm_medium, UTM_TOKEN_RE, true),
    utm_campaign: cleanToken(obj.utm_campaign, UTM_TOKEN_RE, true),
    utm_content: cleanToken(obj.utm_content, UTM_TOKEN_RE, true),
    utm_term: cleanToken(obj.utm_term, UTM_TOKEN_RE, true),
    gclid: cleanToken(obj.gclid, GCLID_RE, false),
    referrer_host: extractSafeHostname(obj.referrer_host),
  };
}

export function getMytDateString(now: Date = new Date()): string {
  return new Date(now.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export async function loadD1SiteConfigMap(
  db: D1Like | undefined,
  siteKey: 'danasrai' | 'muzakki',
): Promise<Record<string, string> | null> {
  if (!db) return null;
  try {
    const res = await db
      .prepare('SELECT config_key, config_value FROM site_configs WHERE site_key = ?')
      .bind(siteKey)
      .all<{ config_key: string; config_value: string }>();
    const rows = res?.results ?? [];
    if (rows.length === 0) return null;
    const map: Record<string, string> = {};
    for (const row of rows) {
      map[row.config_key] = row.config_value;
    }
    return map;
  } catch {
    return null;
  }
}

interface TrackingConfigRow {
  google_ads_id: string | null;
  google_ads_conv_primary: string | null;
  google_ads_conv_secondary: string | null;
  ga4_measurement_id: string | null;
  meta_pixel_id: string | null;
  tiktok_pixel_id: string | null;
  google_ads_enabled: number;
  ga4_enabled: number;
  meta_enabled: number;
  tiktok_enabled: number;
}

export async function loadD1TrackingConfig(
  db: D1Like | undefined,
  siteKey: 'danasrai' | 'muzakki',
): Promise<TrackingPublicConfig> {
  if (!db) return { ...EMPTY_TRACKING_CONFIG };
  try {
    const row = await db
      .prepare(
        `SELECT google_ads_id, google_ads_conv_primary, google_ads_conv_secondary,
                ga4_measurement_id, meta_pixel_id, tiktok_pixel_id,
                google_ads_enabled, ga4_enabled, meta_enabled, tiktok_enabled
         FROM tracking_configs WHERE site_key = ?`,
      )
      .bind(siteKey)
      .first<TrackingConfigRow>();
    if (!row) return { ...EMPTY_TRACKING_CONFIG };
    const validated = validateTrackingPublicConfig({
      google_ads_id: row.google_ads_enabled ? row.google_ads_id : null,
      google_ads_conv_primary: row.google_ads_enabled ? row.google_ads_conv_primary : null,
      google_ads_conv_secondary: row.google_ads_enabled ? row.google_ads_conv_secondary : null,
      ga4_measurement_id: row.ga4_enabled ? row.ga4_measurement_id : null,
      meta_pixel_id: row.meta_enabled ? row.meta_pixel_id : null,
      tiktok_pixel_id: row.tiktok_enabled ? row.tiktok_pixel_id : null,
    });
    return validated.ok ? validated.data : { ...EMPTY_TRACKING_CONFIG };
  } catch {
    return { ...EMPTY_TRACKING_CONFIG };
  }
}

export async function resolveCampaignAttribution(
  db: D1Like | undefined,
  attr: AttributionEnvelope,
): Promise<AttributionEnvelope> {
  if (!db || !attr.campaign_code) return attr;
  try {
    const row = await db
      .prepare(
        `SELECT utm_source, utm_medium, utm_campaign, utm_content
         FROM campaigns WHERE code = ? AND is_active = 1`,
      )
      .bind(attr.campaign_code)
      .first<{
        utm_source: string;
        utm_medium: string;
        utm_campaign: string;
        utm_content: string | null;
      }>();
    if (!row) return attr;
    return {
      ...attr,
      utm_source: attr.utm_source ?? cleanToken(row.utm_source, UTM_TOKEN_RE, true),
      utm_medium: attr.utm_medium ?? cleanToken(row.utm_medium, UTM_TOKEN_RE, true),
      utm_campaign: attr.utm_campaign ?? cleanToken(row.utm_campaign, UTM_TOKEN_RE, true),
      utm_content: attr.utm_content ?? cleanToken(row.utm_content, UTM_TOKEN_RE, true),
    };
  } catch {
    return attr;
  }
}

export async function recordFunnelEventD1(
  db: D1Like | undefined,
  siteKey: 'danasrai' | 'muzakki',
  eventName: string,
  metaKey: string,
  valueSen: number,
  attr: AttributionEnvelope,
  now: Date = new Date(),
): Promise<void> {
  if (!db) return;
  const statDate = getMytDateString(now);
  const campaignCode = attr.campaign_code ?? '_direct';
  const utmSource = attr.utm_source ?? (attr.gclid ? 'google_ads' : '_direct');
  const safeMeta = /^[a-z0-9_-]{1,32}$/.test(metaKey) ? metaKey : '_all';
  const safeVal = Number.isFinite(valueSen) && valueSen > 0 ? Math.round(valueSen) : 0;

  await db
    .prepare(
      `INSERT INTO funnel_daily_stats (
         stat_date, site_key, event_name, campaign_code, utm_source, meta_key, event_count, value_sum_sen
       ) VALUES (?, ?, ?, ?, ?, ?, 1, ?)
       ON CONFLICT (stat_date, site_key, event_name, campaign_code, utm_source, meta_key)
       DO UPDATE SET
         event_count = funnel_daily_stats.event_count + 1,
         value_sum_sen = funnel_daily_stats.value_sum_sen + excluded.value_sum_sen`,
    )
    .bind(statDate, siteKey, eventName, campaignCode, utmSource, safeMeta, safeVal)
    .run();
}
