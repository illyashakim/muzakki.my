import test from 'node:test';
import assert from 'node:assert/strict';
import { roundZakatIntentSen } from '../src/lib/marketing.ts';
import { parseZakatConfigFromMap, DEFAULT_CONFIG } from '../src/lib/config.ts';
import { buildWhatsAppSummaryUrl } from '../src/lib/zakat-calculator.ts';
import worker from '../src/worker.ts';
import { buildCleanBrowserUrl } from '../src/scripts/srai-tracker.ts';

function createMuzakkiMockD1() {
  const funnelRows: { sql: string; args: unknown[] }[] = [];
  const db = {
    funnelRows,
    prepare(sql: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...params: unknown[]) {
          args = params;
          return stmt;
        },
        async all() {
          if (sql.includes('FROM site_configs')) {
            return {
              results: [
                { config_key: 'nisab_emas_rm', config_value: '33100.50' },
                { config_key: 'banner_aktif', config_value: 'true' },
                { config_key: 'banner_teks', config_value: 'Zakat Ramadan D1' },
                { config_key: 'cta_bayar_url', config_value: 'https://evil-phish.example/pay' },
              ],
            };
          }
          return { results: [] };
        },
        async first() {
          if (sql.includes('FROM tracking_configs')) {
            return {
              google_ads_id: 'AW-17929551951',
              google_ads_conv_primary: 'JomZakat_Conv',
              google_ads_conv_secondary: 'WaAmil_Conv',
              ga4_measurement_id: 'G-MUZAKKI01',
              meta_pixel_id: null,
              tiktok_pixel_id: null,
              google_ads_enabled: 1,
              ga4_enabled: 1,
              meta_enabled: 0,
              tiktok_enabled: 0,
            };
          }
          if (sql.includes('FROM campaigns')) {
            const [code] = args as [string];
            if (code === 's27k') {
              return {
                utm_source: 'whatsapp_mycircle',
                utm_medium: 'referral',
                utm_campaign: 'mycircle_zakat',
                utm_content: null,
              };
            }
            return null;
          }
          return null;
        },
        async run() {
          if (sql.includes('INSERT INTO funnel_daily_stats')) {
            funnelRows.push({ sql, args });
          }
          return { success: true, meta: { changes: 1 } };
        },
      };
      return stmt;
    },
  };
  return db;
}

const noopCtx = {
  waitUntil() {},
  passThroughOnException() {},
  props: {},
} as unknown as Parameters<typeof worker.fetch>[2];

test('roundZakatIntentSen rounds zakat_wajib intent to nearest RM10 (1000 sen) for privacy', () => {
  assert.equal(roundZakatIntentSen(124650), 125000);
  assert.equal(roundZakatIntentSen(124200), 124000);
  assert.equal(roundZakatIntentSen(-500), 0);
  assert.equal(roundZakatIntentSen(NaN), 0);
});

test('buildWhatsAppSummaryUrl appends neutral (Borang Web #CODE) only for valid neutral short codes', () => {
  const items = [
    {
      id: 'pendapatan',
      nama: 'Zakat Pendapatan',
      jumlahZakat: 1200,
      ringkasan: 'Kaedah Tolakan',
    },
  ];
  const withCode = buildWhatsAppSummaryUrl('60166665073', items, 's27k');
  assert.equal(decodeURIComponent(withCode).includes('(Borang Web #S27K)'), true);

  const withoutCode = buildWhatsAppSummaryUrl('60166665073', items);
  assert.equal(decodeURIComponent(withoutCode).includes('Borang Web'), false);

  const invalidCode = buildWhatsAppSummaryUrl('60166665073', items, 'ejen ali');
  assert.equal(decodeURIComponent(invalidCode).includes('Borang Web'), false);
});

test('parseZakatConfigFromMap enforces CTA domain allowlist against poisoned D1 values', () => {
  const cfg = parseZakatConfigFromMap({
    nisab_emas_rm: '34000',
    cta_bayar_url: 'https://attacker.example/steal',
  });
  assert.equal(cfg.nisab_emas_rm, 34000);
  assert.equal(cfg.cta_bayar_url, DEFAULT_CONFIG.cta_bayar_url);
});

test('Worker GET /api/config reads D1 config + tracking with CTA guard, and POST /api/track enforces zero-PII & RM10 rounding', async () => {
  const mockDb = createMuzakkiMockD1();
  const env = {
    DB: mockDb,
    ASSETS: { fetch: async () => new Response('ok') },
  } as unknown as Parameters<typeof worker.fetch>[1];

  const cfgRes = await worker.fetch(new Request('https://muzakki.my/api/config'), env, noopCtx);
  assert.equal(cfgRes.status, 200);
  const cfgBody = (await cfgRes.json()) as {
    source: string;
    config: { nisab_emas_rm: number; banner_teks: string; cta_bayar_url: string };
    tracking: { google_ads_id: string; google_ads_conv_primary: string };
  };
  assert.equal(cfgBody.source, 'd1');
  assert.equal(cfgBody.config.nisab_emas_rm, 33100.5);
  assert.equal(cfgBody.config.banner_teks, 'Zakat Ramadan D1');
  assert.equal(cfgBody.config.cta_bayar_url, DEFAULT_CONFIG.cta_bayar_url);
  assert.equal(cfgBody.tracking.google_ads_id, 'AW-17929551951');
  assert.equal(cfgBody.tracking.google_ads_conv_primary, 'JomZakat_Conv');

  const trackOk = await worker.fetch(
    new Request('https://muzakki.my/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://muzakki.my' },
      body: JSON.stringify({
        event_name: 'zakat_wajib',
        meta_key: 'pendapatan',
        value_sen: 124650,
        attribution: { campaign_code: 's27k' },
      }),
    }),
    env,
    noopCtx,
  );
  assert.equal(trackOk.status, 204);
  assert.equal(mockDb.funnelRows.length, 1);
  // Rounded to 125000 sen (RM1,250) and enriched with whatsapp_mycircle!
  assert.equal(mockDb.funnelRows[0].args.includes(125000), true);
  assert.equal(mockDb.funnelRows[0].args.includes('whatsapp_mycircle'), true);

  // Reject payload containing unexpected PII keys (salary/donor_name)
  const piiAttempt = await worker.fetch(
    new Request('https://muzakki.my/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://muzakki.my' },
      body: JSON.stringify({
        event_name: 'calc_engaged',
        meta_key: 'pendapatan',
        gaji_tahunan: 120000,
      }),
    }),
    env,
    noopCtx,
  );
  assert.equal(piiAttempt.status, 400);

  // URL cleaner strips ?s=
  const cleaned = buildCleanBrowserUrl('https://muzakki.my/?s=s27k&gclid=abc12345') as {
    cleanHref: string;
    captured: { campaign_code?: string | null } | null;
    removedAny?: boolean;
  };
  assert.equal(cleaned.cleanHref, 'https://muzakki.my/');
  assert.equal(cleaned.captured?.campaign_code, 's27k');
  assert.equal(cleaned.removedAny, true);

  const untouched = buildCleanBrowserUrl('https://muzakki.my/') as { removedAny?: boolean };
  assert.equal(untouched.removedAny, false);

  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const headersPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', '_headers');
  const headersText = fs.readFileSync(headersPath, 'utf8');
  assert.equal(headersText.includes('https://analytics.google.com'), true);
  assert.equal(headersText.includes('https://stats.g.doubleclick.net'), true);
});
