import type { AttributionEnvelope, MuzakkiFunnelEvent, TrackingPublicConfig } from '../lib/marketing.ts';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: ((...args: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; version?: string };
    _fbq?: unknown;
  }
}

const ATTR_STORAGE_KEY = 'srai_attr_v1';
const STRIP_PARAMS = [
  's',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'gclid',
  'fbclid',
  'ttclid',
];

const CAMPAIGN_CODE_RE = /^[a-z0-9]{3,12}$/;
const UTM_TOKEN_RE = /^[A-Za-z0-9_.-]{1,64}$/;
const GCLID_RE = /^[A-Za-z0-9_-]{4,120}$/;
const GOOGLE_ADS_ID_RE = /^AW-[0-9]{6,14}$/;
const GOOGLE_ADS_CONV_RE = /^[A-Za-z0-9_-]{8,32}$/;
const GA4_ID_RE = /^G-[A-Z0-9]{6,14}$/;
const META_PIXEL_RE = /^[0-9]{12,18}$/;
const TIKTOK_PIXEL_RE = /^[A-Z0-9]{14,26}$/;

let currentTracking: TrackingPublicConfig | null = null;
let initializedVendors = false;

function cleanToken(val: string | null, re: RegExp, lower = false): string | null {
  if (!val) return null;
  const t = lower ? val.trim().toLowerCase() : val.trim();
  return t && re.test(t) ? t : null;
}

export function buildCleanBrowserUrl(rawHref: string): {
  cleanHref: string;
  captured: Partial<AttributionEnvelope> | null;
  removedAny: boolean;
} {
  const url = new URL(rawHref);
  const sp = url.searchParams;

  const sCode = cleanToken(sp.get('s'), CAMPAIGN_CODE_RE, true);
  const utmSource = cleanToken(sp.get('utm_source'), UTM_TOKEN_RE, true);
  const utmMedium = cleanToken(sp.get('utm_medium'), UTM_TOKEN_RE, true);
  const utmCampaign = cleanToken(sp.get('utm_campaign'), UTM_TOKEN_RE, true);
  const utmContent = cleanToken(sp.get('utm_content'), UTM_TOKEN_RE, true);
  const utmTerm = cleanToken(sp.get('utm_term'), UTM_TOKEN_RE, true);
  const gclid = cleanToken(sp.get('gclid'), GCLID_RE, false);

  const hasAny = Boolean(
    sCode || utmSource || utmMedium || utmCampaign || utmContent || utmTerm || gclid,
  );

  let removedAny = false;
  for (const key of STRIP_PARAMS) {
    if (sp.has(key)) {
      sp.delete(key);
      removedAny = true;
    }
  }

  return {
    cleanHref: removedAny ? url.toString() : rawHref,
    captured: hasAny
      ? {
          campaign_code: sCode,
          utm_source: utmSource,
          utm_medium: utmMedium,
          utm_campaign: utmCampaign,
          utm_content: utmContent,
          utm_term: utmTerm,
          gclid,
        }
      : null,
    removedAny,
  };
}

export function getActiveAttribution(): Partial<AttributionEnvelope> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem(ATTR_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<AttributionEnvelope>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getActiveCampaignCode(): string | undefined {
  const code = getActiveAttribution().campaign_code;
  return typeof code === 'string' && CAMPAIGN_CODE_RE.test(code) ? code : undefined;
}

function captureUrlAttributionOnLoad(): void {
  if (typeof window === 'undefined') return;
  try {
    const { cleanHref, captured, removedAny } = buildCleanBrowserUrl(window.location.href);
    const existing = getActiveAttribution();
    let referrerHost: string | null = existing.referrer_host ?? null;
    if (!referrerHost && document.referrer) {
      try {
        const refUrl = new URL(document.referrer);
        if (refUrl.hostname && refUrl.hostname !== window.location.hostname) {
          referrerHost = refUrl.hostname.toLowerCase();
        }
      } catch {
        // ignore
      }
    }

    if (captured) {
      const merged: Partial<AttributionEnvelope> = {
        campaign_code: captured.campaign_code ?? existing.campaign_code ?? null,
        utm_source: captured.utm_source ?? existing.utm_source ?? null,
        utm_medium: captured.utm_medium ?? existing.utm_medium ?? null,
        utm_campaign: captured.utm_campaign ?? existing.utm_campaign ?? null,
        utm_content: captured.utm_content ?? existing.utm_content ?? null,
        utm_term: captured.utm_term ?? existing.utm_term ?? null,
        gclid: captured.gclid ?? existing.gclid ?? null,
        referrer_host: referrerHost,
      };
      window.sessionStorage.setItem(ATTR_STORAGE_KEY, JSON.stringify(merged));
    } else if (referrerHost && !existing.referrer_host) {
      window.sessionStorage.setItem(
        ATTR_STORAGE_KEY,
        JSON.stringify({ ...existing, referrer_host: referrerHost }),
      );
    }

    if (removedAny && cleanHref !== window.location.href) {
      window.history.replaceState(null, '', cleanHref);
    }
  } catch {
    // ignore
  }
}

function loadExternalScriptOnce(src: string): void {
  if (typeof document === 'undefined') return;
  if (document.querySelector(`script[src="${src}"]`)) return;
  const s = document.createElement('script');
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

export function initTrackingFromApi(tracking: TrackingPublicConfig | null | undefined): void {
  if (typeof window === 'undefined' || !tracking) return;
  currentTracking = tracking;
  if (initializedVendors) return;
  initializedVendors = true;

  const gadsId =
    tracking.google_ads_id && GOOGLE_ADS_ID_RE.test(tracking.google_ads_id)
      ? tracking.google_ads_id
      : null;
  const ga4Id =
    tracking.ga4_measurement_id && GA4_ID_RE.test(tracking.ga4_measurement_id)
      ? tracking.ga4_measurement_id
      : null;

  const primaryGoogleTag = gadsId ?? ga4Id;
  if (primaryGoogleTag) {
    window.dataLayer = window.dataLayer || [];
    window.gtag =
      window.gtag ||
      function gtag() {
        // eslint-disable-next-line prefer-rest-params
        window.dataLayer!.push(arguments);
      };
    loadExternalScriptOnce(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(primaryGoogleTag)}`);
    window.gtag('js', new Date());
    if (gadsId) window.gtag('config', gadsId, { page_location: window.location.href });
    if (ga4Id) window.gtag('config', ga4Id, { page_location: window.location.href });
  }

  if (tracking.meta_pixel_id && META_PIXEL_RE.test(tracking.meta_pixel_id)) {
    if (!window.fbq) {
      const fbqFn = function (...args: unknown[]) {
        (fbqFn.queue = fbqFn.queue || []).push(args);
      } as NonNullable<Window['fbq']>;
      fbqFn.loaded = true;
      fbqFn.version = '2.0';
      fbqFn.queue = [];
      window.fbq = fbqFn;
      window._fbq = fbqFn;
      loadExternalScriptOnce('https://connect.facebook.net/en_US/fbevents.js');
    }
    window.fbq('init', tracking.meta_pixel_id);
    window.fbq('track', 'PageView');
  }

  if (tracking.tiktok_pixel_id && TIKTOK_PIXEL_RE.test(tracking.tiktok_pixel_id)) {
    const ttqArr = ((window as unknown as { ttq?: unknown[] }).ttq =
      (window as unknown as { ttq?: unknown[] }).ttq || []) as unknown as {
      push: (...args: unknown[]) => void;
      load?: (id: string) => void;
      page?: () => void;
      track?: (ev: string, data?: unknown) => void;
    };
    ttqArr.load = ttqArr.load || ((id: string) => ttqArr.push(['load', id]));
    ttqArr.page = ttqArr.page || (() => ttqArr.push(['page']));
    ttqArr.track = ttqArr.track || ((ev: string, d?: unknown) => ttqArr.push(['track', ev, d]));
    loadExternalScriptOnce(
      `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${encodeURIComponent(tracking.tiktok_pixel_id)}&lib=ttq`,
    );
    ttqArr.load(tracking.tiktok_pixel_id);
    ttqArr.page();
  }
}

export function trackZakatEvent(
  eventName: MuzakkiFunnelEvent,
  metaKey = 'home',
  valueSen = 0,
): void {
  if (typeof window === 'undefined') return;
  const dedupKey = `srai_zk_${eventName}_${metaKey}`;
  try {
    if (window.sessionStorage.getItem(dedupKey) === '1') return;
    window.sessionStorage.setItem(dedupKey, '1');
  } catch {
    // ignore
  }

  const payload: Record<string, unknown> = {
    event_name: eventName,
    meta_key: metaKey,
    attribution: getActiveAttribution(),
  };
  if (eventName === 'zakat_wajib' && valueSen > 0) {
    payload.value_sen = Math.round(valueSen);
  }

  void fetch('/api/track', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify(payload),
  }).catch(() => {});

  if (typeof window.gtag === 'function' && currentTracking) {
    const gadsId = currentTracking.google_ads_id;
    const convPrimary = currentTracking.google_ads_conv_primary;
    const convSecondary = currentTracking.google_ads_conv_secondary;
    if (
      eventName === 'click_jomzakat' &&
      gadsId &&
      convPrimary &&
      GOOGLE_ADS_ID_RE.test(gadsId) &&
      GOOGLE_ADS_CONV_RE.test(convPrimary)
    ) {
      window.gtag('event', 'conversion', { send_to: `${gadsId}/${convPrimary}` });
    } else if (
      eventName === 'click_whatsapp' &&
      gadsId &&
      convSecondary &&
      GOOGLE_ADS_ID_RE.test(gadsId) &&
      GOOGLE_ADS_CONV_RE.test(convSecondary)
    ) {
      window.gtag('event', 'conversion', { send_to: `${gadsId}/${convSecondary}` });
    } else if (eventName === 'calc_engaged') {
      window.gtag('event', 'view_item', { item_category: metaKey });
    }
  }
  if (typeof window.fbq === 'function') {
    if (eventName === 'click_jomzakat' || eventName === 'click_whatsapp') {
      window.fbq('track', 'Lead', { content_category: metaKey });
    }
  }
}

if (typeof window !== 'undefined') {
  captureUrlAttributionOnLoad();
}
