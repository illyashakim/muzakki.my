# SRAI Marketing & Sales Hub (`hub.danasrai.com`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the RM0/month centralized **SRAI Marketing & Sales Hub** (`hub.danasrai.com` in `..\srai-hub`) and upgrade both `..\danasrai` (`infaq.danasrai.com`) and `..\muzakki` (`muzakki.my`) with D1-backed first-party funnel tracking, anti-MLM neutral short-code attribution (`?s=xxxx`), multi-project separate live leaderboards, Team Lead spreadsheet copy-paste manual collection imports, and backend-managed ad tags.

**Architecture:** Three standalone Astro 7 (`output: 'static'`) + Cloudflare Workers (`run_worker_first: ["/api/*"]`) sibling repositories (`..\danasrai`, `..\muzakki`, `..\srai-hub`) share the single Cloudflare D1 database `danasrai-db` (`da84c75e-ea83-4344-869c-dea6346708a8`), with `..\danasrai\migrations\` as canonical migration owner. `danasrai` and `muzakki` serve configuration and regex-validated ad-tag IDs directly from D1 (`s-maxage=15`) and record privacy-safe daily funnel aggregates via `POST /api/track`. `srai-hub` sits behind Cloudflare Zero Trust Access (with defense-in-depth `Cf-Access-Jwt-Assertion` RS256 JWKS verification in the Worker and 2-role `marketing` vs `admin` authorization), while exposing tokenized read-only per-project leaderboards at `/share/leaderboard?t=<token>`.

**Tech Stack:** Node.js v22+ (`node --experimental-strip-types --test`), Astro 7 (`output: 'static'`), Tailwind CSS v3 CLI, TypeScript 5.8, Cloudflare Workers + Static Assets + Cloudflare D1 (`wrangler` v4), Cloudflare Zero Trust Access (Web Crypto RS256 JWKS), Billplz API v3.

**Spec:** `c:\Users\illyashakim\OneDrive - Straits Orthopaedics (MFG) Sdn Bhd\Documents\1_Personal\#Project\muzakki\docs\superpowers\specs\2026-12-29-srai-marketing-hub-design.md`

## Global Constraints

- Three sibling repositories under `c:\Users\illyashakim\OneDrive - Straits Orthopaedics (MFG) Sdn Bhd\Documents\1_Personal\#Project\`:
  - `danasrai` (existing — canonical owner of `migrations/0001_init.sql` & `migrations/0002_marketing_hub.sql` for `danasrai-db` `da84c75e-ea83-4344-869c-dea6346708a8`).
  - `muzakki` (existing — binds to `danasrai-db` via `wrangler.jsonc`).
  - `srai-hub` (new standalone git repo — binds to `danasrai-db` with `migrations_dir: "../danasrai/migrations"`, `"workers_dev": false`, custom domain `hub.danasrai.com`).
- Cost ceiling: **RM0/month** across Cloudflare Workers Free, Static Assets (`"run_worker_first": ["/api/*"]` on all 3 Workers so HTML pageviews never consume Worker invocation quota), Cloudflare D1 Free, and Cloudflare Zero Trust Access Free.
- Fund & governance separation: **never** sum Zakat LZNK (`ESA000092`, `site_key = 'muzakki'`) and Infaq/Wakaf Pembinaan (`02057010044120`, `site_key = 'danasrai'`) into a single combined RM figure, and **never** add `muzakki` manual collections into `danasrai.com`'s construction `collected_rm` or Recent Supporters feed.
- Zakat accounting rule: `manual_collections` for `site_key = 'muzakki'` always stores **100% gross Zakat receipt amount** (`amount_sen`), and all Zakat KPIs/leaderboards rank by 100% gross amount; Hub displays an optional internal toggle for estimated SRAI Wakalah return using configurable `wakalah_rate_pct` (seeded at `'50'`).
- Anti-MLM / zero-commission perception: auto-generated campaign short codes use 4-char neutral alphanumeric strings (`^[a-z0-9]{3,12}$`, unambiguous alphabet `abcdefghjkmnpqrstuvwxyz23456789`), share URLs use `?s=<code>` (never `ref=`, `agent=`, `ejen=`, or personal names), `srai-tracker.ts` cleans tracking params from the browser address bar immediately via `window.history.replaceState`, and WhatsApp prefill messages append only `\n(Borang Web #CODE)`.
- Strict CSP in `public/_headers` across all 3 sites: zero `'unsafe-inline'` and zero `'unsafe-eval'`; dynamic DOM text rendered via `textContent` / DOM nodes (never untrusted `innerHTML`); ad-tag settings accept only regex-validated official IDs/labels (never raw HTML/JS snippets).
- Privacy & 2-role access (Option A): `muzakki.my` never sends salary/asset inputs or PII to `/api/track` (only `zakat_wajib` rounds estimated zakat to nearest RM10 = `1000` sen); `marketing` role in `srai-hub` and public `/share/leaderboard` never receive `donor_name`, `donor_email`, `donor_phone`, or `niat_name` from `donations`.
- Shell environment: Windows PowerShell 5.1 (use `;` and check `$LASTEXITCODE`, never bash `&&` in direct PowerShell invocations).

## Review Focus

1. **Cross-fund contamination on `both_separated` projects & `danasrai.com` live progress bar:** Recording `site_key = 'muzakki'` entries in `manual_collections` (even under a `mycircle-ramadan` campaign with `fund_scope = 'both_separated'`) must never add a single sen to `danasrai.com`'s `collected_rm` or `supporters` list, and project leaderboards for `both_separated` must emit separate `infaq_rows` and `zakat_rows` arrays rather than a summed total. *(Pinned in Tasks 2 & 5)*
2. **Double-counting manual collections across `base_cutoff_utc` or re-pasted spreadsheets:** Re-pasting previously imported TSV/CSV rows must automatically skip exact `(site_key, reference_no)` matches, flag unreferenced (`AUTO`/blank) same-day `(received_date, site_key, amount_sen, campaign_code)` collisions with `requires_confirm: true` unless `confirm_duplicates: true` is set, and exclude entries with `received_at < base_cutoff_utc` from `danasrai`'s post-cutoff delta. *(Pinned in Tasks 2 & 6)*
3. **URL cleanup (`history.replaceState`) stripping Billplz `x_signature` query params on `/terima-kasih`:** `srai-tracker.ts` must remove only marketing parameters (`s`, `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `gclid`, `fbclid`, `ttclid`) while preserving `billplz[id]`, `billplz[paid]`, `billplz[paid_at]`, and `billplz[x_signature]` intact for receipt verification, while still stripping `billplz[...]` from the `page_location` sent to `gtag`. *(Pinned in Tasks 2 & 3)*
4. **Cloudflare Access JWT bypass or donor PII leakage to `marketing` role:** Missing, expired, invalid-signature, or wrong-`aud` `Cf-Access-Jwt-Assertion` headers on `/api/admin/*` must fail-closed (`401`), unlisted/inactive emails must return `403`, and `marketing` role requests to `/api/admin/donations*` or `base_collected_rm` edits must return `403` with zero PII fields leaked in `/api/admin/overview` or `/api/public/leaderboard`. *(Pinned in Tasks 4 & 7)*
5. **XSS via malformed ad-tag IDs in `tracking_configs`:** Payloads like `AW-123"><script>alert(1)</script>`, URLs, or quotes in any ad-tag ID/label must be rejected (`400`) on save and re-checked by `validateTrackingPublicConfig` before `srai-tracker.ts` builds external script URLs. *(Pinned in Tasks 1 & 7)*

---

## File Structure Map

### Repo 1: `..\danasrai` (Canonical D1 Migrations + Infaq Portal Upgrades)
- `migrations/0002_marketing_hub.sql`: Alters `donations` with attribution columns; creates `projects`, `campaigns`, `manual_collections`, `funnel_daily_stats`, `site_configs`, `tracking_configs`, `hub_users`; seeds initial projects (`infaq-pembinaan`, `zakat-lznk`, `mycircle-ramadan`), current `danasrai` & `muzakki` `site_configs` (`wakalah_rate_pct = '50'`), and `tracking_configs` (`AW-17929551951`).
- `src/lib/marketing.ts`: Pure regex validators for `TrackingPublicConfig`, `AttributionEnvelope` sanitizer, MYT `YYYY-MM-DD` helper, D1 config/tracking readers, and `funnel_daily_stats` upsert helper.
- `src/lib/config.ts`: Adds `parseCampaignConfigFromMap(map: Record<string, string>): CampaignConfig`.
- `src/lib/donations-repo.ts`: Persists attribution on `createPendingDonation`; extends `getLiveDonationStats` to include `manual_collections` (`site_key = 'danasrai'`, `received_at >= base_cutoff_utc`) in `delta_sen` and `supporters` union.
- `src/worker.ts`: Reads D1 `site_configs` + `tracking_configs` (`s-maxage=15, stale-while-revalidate=30`), enriches `/api/donate` attribution from `campaigns` + logs `bill_created`, adds `POST /api/track`.
- `src/scripts/srai-tracker.ts`: Client-side `?s=`/`utm_*`/`gclid` capture, selective `history.replaceState` cleanup, vendor tag loader (`gtag.js`/Meta/TikTok), `trackSraiEvent`, `appendNeutralFormRef`.
- `src/layouts/Layout.astro`, `src/scripts/campaign-app.ts`, `src/scripts/receipt-app.ts`, `public/_headers`: Wires `srai-tracker.ts`, funnel steps, neutral WhatsApp suffix, and CSP allowlist.
- `tests/marketing-schema.test.ts`, `tests/marketing-worker.test.ts`: Unit & Worker API tests.

### Repo 2: `..\muzakki` (Zakat Portal D1 Binding + Zakat Funnel & Ad-Tag Upgrades)
- `wrangler.jsonc`, `src/env.d.ts`: Binds `DB` (`danasrai-db` `da84c75e-ea83-4344-869c-dea6346708a8`).
- `src/lib/marketing.ts`: Zakat-specific `funnel_daily_stats` validator & D1 helpers (`page_view`, `calc_engaged`, `zakat_wajib` rounded to nearest RM10, `click_jomzakat`, `click_whatsapp`).
- `src/lib/config.ts`, `src/worker.ts`: Adds `parseZakatConfigFromMap`, serves D1 `site_configs` + `tracking` in `GET /api/config` (`s-maxage=15`), adds `POST /api/track`.
- `src/lib/zakat-calculator.ts`: Optional `campaignCode?: string` parameter on `buildWhatsAppSummaryUrl` appending `(Borang Web #CODE)`.
- `src/scripts/srai-tracker.ts`, `src/scripts/calculator-app.ts`, `public/_headers`: Session-deduplicated Zakat funnel events, Google Ads conversions on JomZakat/WhatsApp clicks, CSP allowlist.
- `tests/marketing-zakat.test.ts`: Zakat funnel, zero-PII rounding, WhatsApp ref, and Worker D1 config tests.

### Repo 3: `..\srai-hub` (New Standalone Portal `hub.danasrai.com`)
- `package.json`, `astro.config.mjs`, `tailwind.config.mjs`, `tsconfig.json`, `tsconfig.worker.json`, `wrangler.jsonc`, `.gitignore`, `src/env.d.ts`: Project config (`workers_dev: false`, D1 binding `DB` pointing `migrations_dir` to `../danasrai/migrations`).
- `src/lib/auth.ts`: Cloudflare Access RS256 JWKS verifier + 2-role (`admin` vs `marketing`) resolver with `SUPERADMIN_EMAILS` bootstrap.
- `src/lib/short-code.ts`: Neutral 4-char code generator, validator, and SHA-256 leaderboard share-token helpers.
- `src/lib/projects-repo.ts`: `projects` & `campaigns` CRUD, token rotation, per-project separate `infaq_rows` / `zakat_rows` leaderboard queries (100% gross Zakat ranking).
- `src/lib/manual-collections.ts`: Single-entry validator, auto-voucher `VCH-YYYYMMDD-XXXX`, 8-column TSV/CSV parser, two-layer duplicate checker, batch insert & undo, CSV exporter.
- `src/lib/analytics-repo.ts`: Tab 1 separated Infaq vs Zakat KPIs, Wakalah estimation math, funnel step aggregations, campaign attribution breakdown.
- `src/lib/settings-repo.ts`: Regex-guarded `tracking_configs` & `site_configs` mutations (blocking `marketing` from `base_collected_rm` / `base_cutoff_iso`).
- `src/lib/admin-receipts.ts`: `admin`-only `donations` search, live Billplz v3 re-sync, signed WhatsApp receipt link generator, `hub_users` CRUD.
- `src/lib/qr-svg.ts`: Zero-dependency pure TypeScript QR Code SVG generator.
- `src/worker.ts`: Admin & public leaderboard API router.
- `src/layouts/Layout.astro`, `src/styles/global.css`, `src/pages/index.astro`, `src/pages/share/leaderboard.astro`, `src/pages/404.astro`, `src/scripts/hub-app.ts`, `src/scripts/leaderboard-app.ts`, `public/_headers`, `README.md`, `SECURITY.md`.
- `tests/`: `auth.test.ts`, `projects-leaderboard.test.ts`, `manual-collections.test.ts`, `hub-worker-api.test.ts`, `ui-csp.test.ts`.

---

### Task 1: Canonical D1 Migration (`0002_marketing_hub.sql`) & Shared Marketing Validators in `danasrai`

**Files:**
- Create: `..\danasrai\migrations\0002_marketing_hub.sql`
- Create: `..\danasrai\src\lib\marketing.ts`
- Modify: `..\danasrai\src\lib\config.ts`
- Test: `..\danasrai\tests\marketing-schema.test.ts`

**Interfaces:**
- Consumes: `DEFAULT_CAMPAIGN_CONFIG`, `CampaignConfig`, `toUtcIso` from `..\danasrai\src\lib\config.ts`.
- Produces:
  - `export interface TrackingPublicConfig { google_ads_id: string | null; google_ads_conv_primary: string | null; google_ads_conv_secondary: string | null; ga4_measurement_id: string | null; meta_pixel_id: string | null; tiktok_pixel_id: string | null; }`
  - `export interface AttributionEnvelope { campaign_code: string | null; utm_source: string | null; utm_medium: string | null; utm_campaign: string | null; utm_content: string | null; utm_term: string | null; gclid: string | null; referrer_host: string | null; }`
  - `export type DanasraiFunnelEvent = 'page_view' | 'select_amount' | 'begin_checkout' | 'bill_created' | 'manual_intent';`
  - `export interface TrackEventInput { event_name: string; meta_key?: string; value_sen?: number; attribution?: Partial<AttributionEnvelope>; }`
  - `export function validateTrackingPublicConfig(raw: Record<string, unknown>): { ok: true; data: TrackingPublicConfig } | { ok: false; error: string }`
  - `export function sanitizeAttribution(raw: unknown): AttributionEnvelope`
  - `export function getMytDateString(now?: Date): string`
  - `export function loadD1SiteConfigMap(db: D1Database, siteKey: 'danasrai' | 'muzakki'): Promise<Record<string, string> | null>`
  - `export function loadD1TrackingConfig(db: D1Database, siteKey: 'danasrai' | 'muzakki'): Promise<TrackingPublicConfig>`
  - `export function resolveCampaignAttribution(db: D1Database, attr: AttributionEnvelope): Promise<AttributionEnvelope>`
  - `export function recordFunnelEventD1(db: D1Database, siteKey: 'danasrai' | 'muzakki', eventName: string, metaKey: string, valueSen: number, attr: AttributionEnvelope, now?: Date): Promise<void>`
  - `export function parseCampaignConfigFromMap(map: Record<string, string>): CampaignConfig` in `..\danasrai\src\lib\config.ts`

- [ ] **Step 1: Write the failing unit tests in `..\danasrai\tests\marketing-schema.test.ts`**

```typescript
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateTrackingPublicConfig,
  sanitizeAttribution,
  getMytDateString,
} from '../src/lib/marketing.ts';
import { parseCampaignConfigFromMap, DEFAULT_CAMPAIGN_CONFIG } from '../src/lib/config.ts';

test('validateTrackingPublicConfig accepts official IDs and rejects XSS payloads', () => {
  const valid = validateTrackingPublicConfig({
    google_ads_id: 'AW-17929551951',
    google_ads_conv_primary: 'AbCdEf_123-xyz',
    ga4_measurement_id: 'G-1A2B3C4D5E',
    meta_pixel_id: '123456789012345',
    tiktok_pixel_id: 'C1A2B3C4D5E6F7G8H9',
  });
  assert.equal(valid.ok, true);

  const xss = validateTrackingPublicConfig({
    google_ads_id: 'AW-123"><script>alert(1)</script>',
  });
  assert.equal(xss.ok, false);
});

test('sanitizeAttribution normalizes neutral short code and strips URL paths from referrer_host', () => {
  const attr = sanitizeAttribution({
    campaign_code: ' K27A ',
    utm_source: 'whatsapp_mycircle',
    gclid: 'EAIaIQobChMI_test123',
    referrer_host: 'https://www.google.com.my/search?q=wakaf+srai',
  });
  assert.equal(attr.campaign_code, 'k27a');
  assert.equal(attr.referrer_host, 'www.google.com.my');

  const badCode = sanitizeAttribution({ campaign_code: 'cikgu ali!!' });
  assert.equal(badCode.campaign_code, null);
});

test('getMytDateString converts UTC late-night timestamp to +08:00 YYYY-MM-DD', () => {
  assert.equal(getMytDateString(new Date('2026-12-29T17:30:00.000Z')), '2026-12-30');
});

test('parseCampaignConfigFromMap overrides defaults safely and validates base_cutoff_iso', () => {
  const cfg = parseCampaignConfigFromMap({
    base_collected_rm: '4100000.50',
    base_cutoff_iso: '2026-12-22T00:00:00+08:00',
    banner_active: 'true',
    banner_text: 'Kempen Ramadan SRAI',
  });
  assert.equal(cfg.base_collected_rm, 4100000.5);
  assert.equal(cfg.base_cutoff_utc, '2026-12-21T16:00:00.000Z');
  assert.equal(cfg.banner_active, true);
  assert.equal(cfg.target_rm, DEFAULT_CAMPAIGN_CONFIG.target_rm);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run in `..\danasrai`: `npm test`
Expected: FAIL with `Cannot find module '../src/lib/marketing.ts'`.

- [ ] **Step 3: Create `..\danasrai\migrations\0002_marketing_hub.sql`**

Include all DDL and seed statements from Spec Section 5.1:
- `ALTER TABLE donations ADD COLUMN` for `campaign_code`, `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `gclid`, `referrer_host` + `CREATE INDEX IF NOT EXISTS idx_donations_campaign_status ON donations (campaign_code, status, paid_at)`.
- `CREATE TABLE IF NOT EXISTS projects`, `campaigns`, `manual_collections` (with `UNIQUE (site_key, reference_no)`), `funnel_daily_stats` (composite PK `(stat_date, site_key, event_name, campaign_code, utm_source, meta_key)`), `site_configs`, `tracking_configs`, `hub_users`.
- `INSERT OR IGNORE INTO projects (slug, name, fund_scope, sort_order, created_at)` seeding `('infaq-pembinaan', 'Kempen Infaq & Wakaf Pembinaan', 'infaq', 1, '2026-12-29T00:00:00.000Z')`, `('zakat-lznk', 'Kempen Zakat Wakil Amil LZNK', 'zakat', 2, '2026-12-29T00:00:00.000Z')`, and `('mycircle-ramadan', 'Projek MyCircle Ramadan', 'both_separated', 3, '2026-12-29T00:00:00.000Z')`.
- `INSERT OR IGNORE INTO site_configs` seeding all 10 `danasrai` default keys and all 20 `muzakki` default keys (19 existing keys from `muzakki/src/lib/config.ts` + `'wakalah_rate_pct' = '50'`).
- `INSERT OR IGNORE INTO tracking_configs` seeding `'danasrai'` (`google_ads_id = 'AW-17929551951'`, `google_ads_enabled = 1`) and `'muzakki'` (`google_ads_id = 'AW-17929551951'`, `google_ads_enabled = 0` until marketing toggles ON).

- [ ] **Step 4: Implement `..\danasrai\src\lib\marketing.ts` and `parseCampaignConfigFromMap` in `..\danasrai\src\lib\config.ts`**

Enforce strict regexes from Spec Section 5.5 (`^AW-[0-9]{6,14}$`, `^[A-Za-z0-9_-]{8,32}$`, `^G-[A-Z0-9]{6,14}$`, `^[0-9]{12,18}$`, `^[A-Z0-9]{14,26}$`), `campaign_code` pattern `^[a-z0-9]{3,12}$`, `utm_*` pattern `^[A-Za-z0-9_.-]{1,64}$`, `gclid` pattern `^[A-Za-z0-9_-]{4,120}$`, and `funnel_daily_stats` atomic upsert `ON CONFLICT(...) DO UPDATE SET event_count = event_count + 1, value_sum_sen = value_sum_sen + excluded.value_sum_sen`.

- [ ] **Step 5: Apply local D1 migration and run tests + typecheck in `..\danasrai`**

Run in `..\danasrai`: `npm run db:migrate:local; if ($LASTEXITCODE -eq 0) { npm test }; if ($LASTEXITCODE -eq 0) { npm run check }`
Expected: Migration `0002_marketing_hub.sql` applied locally; all tests and TypeScript checks PASS.

- [ ] **Step 6: Commit in `..\danasrai`**

```powershell
git -C ..\danasrai add migrations/0002_marketing_hub.sql src/lib/marketing.ts src/lib/config.ts tests/marketing-schema.test.ts
git -C ..\danasrai commit -m "feat(db): add 0002_marketing_hub D1 schema and marketing config validators"
```

---

### Task 2: `danasrai` Worker Upgrades (`/api/stats`, `/api/donate`, `/api/track`) & Client Tracker (`srai-tracker.ts`)

**Files:**
- Modify: `..\danasrai\src\lib\validation.ts`
- Modify: `..\danasrai\src\lib\donations-repo.ts`
- Modify: `..\danasrai\src\worker.ts`
- Create: `..\danasrai\src\scripts\srai-tracker.ts`
- Modify: `..\danasrai\src\layouts\Layout.astro`
- Modify: `..\danasrai\src\scripts\campaign-app.ts`
- Modify: `..\danasrai\src\scripts\receipt-app.ts`
- Modify: `..\danasrai\public\_headers`
- Test: `..\danasrai\tests\marketing-worker.test.ts`

**Interfaces:**
- Consumes: Task 1 exports from `..\danasrai\src\lib\marketing.ts` and `parseCampaignConfigFromMap` from `..\danasrai\src\lib\config.ts`.
- Produces:
  - Updated `StatsApiResponse` (`source: 'd1' | 'sheet' | 'fallback'`, `manual_delta_rm: number`, `tracking: TrackingPublicConfig`) and `ReceiptApiResponse` (`tracking: TrackingPublicConfig`).
  - `POST /api/track` accepting `{ event_name: DanasraiFunnelEvent, meta_key?: string, attribution?: Partial<AttributionEnvelope> }` -> `204 No Content`.
  - Pure URL cleaner exported from `src/scripts/srai-tracker.ts`: `export function buildCleanBrowserUrl(rawHref: string): { cleanHref: string; captured: Partial<AttributionEnvelope> | null }` (strips marketing params while keeping `billplz[...]`).

- [ ] **Step 1: Write failing tests in `..\danasrai\tests\marketing-worker.test.ts`**

Cover Review Focus #1, #2, and #3:
1. `getLiveDonationStats` includes `manual_collections` rows where `site_key = 'danasrai'` and `received_at >= base_cutoff_utc`, **excludes** `site_key = 'muzakki'` rows and `received_at < base_cutoff_utc` rows, and merges `show_in_feed = 1` manual rows into `supporters`.
2. `POST /api/donate` with `{ ..., attribution: { campaign_code: 'k27a' } }` enriches `utm_source`/`utm_medium`/`utm_campaign` from `campaigns`, writes attribution columns to `donations`, and increments `bill_created` in `funnel_daily_stats`.
3. `POST /api/track` increments `funnel_daily_stats` for `select_amount` (`meta_key: 'lot_200'`) and rejects unknown `event_name` with `400`.
4. `buildCleanBrowserUrl('https://infaq.danasrai.com/terima-kasih?billplz%5Bid%5D=abc&billplz%5Bx_signature%5D=sig123&s=k27a&gclid=test1')` captures `{ campaign_code: 'k27a', gclid: 'test1' }` and returns `cleanHref` retaining `billplz[id]=abc` and `billplz[x_signature]=sig123` while stripping `s` and `gclid`.

- [ ] **Step 2: Run tests to verify failure**

Run in `..\danasrai`: `npm test`
Expected: FAIL on missing `buildCleanBrowserUrl` / missing `POST /api/track` & `manual_delta_rm`.

- [ ] **Step 3: Update `validation.ts`, `donations-repo.ts`, and `worker.ts` in `..\danasrai`**

- In `validation.ts`: add `attribution: AttributionEnvelope` to `ValidatedDonationInput` via `sanitizeAttribution(input.attribution)`.
- In `donations-repo.ts`: save all 8 attribution columns in `createPendingDonation`; in `getLiveDonationStats`, query `manual_collections` (`WHERE site_key = 'danasrai' AND received_at >= ?`) for `manual_delta_sen` & `manual_count`, add `manual_delta_sen` to `delta_sen`, and `UNION ALL` `donations` (`status = 'paid'`) with `manual_collections` (`site_key = 'danasrai' AND show_in_feed = 1`) `ORDER BY paid_at DESC LIMIT 20`.
- In `worker.ts`: read config primarily from D1 `loadD1SiteConfigMap(env.DB, 'danasrai')` + `loadD1TrackingConfig(env.DB, 'danasrai')` with `Cache-Control: public, max-age=15, s-maxage=15, stale-while-revalidate=30` (falling back to Google Sheet / `DEFAULT_CAMPAIGN_CONFIG` only if D1 returns `null`); handle `POST /api/track` (max 2 KB JSON, same-origin check, allowed events `page_view`, `select_amount`, `begin_checkout`, `manual_intent`).

- [ ] **Step 4: Implement `src/scripts/srai-tracker.ts` and wire `Layout.astro`, `campaign-app.ts`, `receipt-app.ts`, and `public/_headers`**

- `srai-tracker.ts`: captures URL attribution into `sessionStorage['srai_attr_v1']`, calls `window.history.replaceState` with `buildCleanBrowserUrl`, exposes `initTrackingFromApi(tracking: TrackingPublicConfig)` (re-validating IDs before injecting external `<script async src=...>` tags and sanitizing `/terima-kasih` `page_location`), `trackSraiEvent(eventName, metaKey?)` (deduplicated once per session key `srai_ev_${eventName}_${metaKey}`), and `appendNeutralFormRef(message: string): string` (appending `\n(Borang Web #${code.toUpperCase()})`).
- Remove hardcoded `<script async src="https://www.googletagmanager.com/gtag/js...">` and `/scripts/gtag-init.js` from `Layout.astro` so `srai-tracker.ts` initializes `gtag` once from `/api/stats` or `/api/receipt`.
- Wire `campaign-app.ts` to call `initTrackingFromApi(stats.tracking)`, fire `page_view`, `select_amount`, `begin_checkout`, `manual_intent` (on bank copy & QR modal), pass `attribution: getActiveAttribution()` in `POST /api/donate`, and apply `appendNeutralFormRef` on WhatsApp links.
- Update `public/_headers` CSP to allow official Google Ads/GA4, Meta (`https://connect.facebook.net`, `https://www.facebook.com`), and TikTok (`https://analytics.tiktok.com`) script/img/connect origins with zero `'unsafe-inline'`/`'unsafe-eval'`.

- [ ] **Step 5: Build and run full test + typecheck suite in `..\danasrai`**

Run in `..\danasrai`: `npm run build; if ($LASTEXITCODE -eq 0) { npm run check }; if ($LASTEXITCODE -eq 0) { npm test }`
Expected: Build, TypeScript check, and all unit/Worker/CSP tests PASS.

- [ ] **Step 6: Commit in `..\danasrai`**

```powershell
git -C ..\danasrai add src/ public/_headers tests/
git -C ..\danasrai commit -m "feat(marketing): add D1 config/ad-tag loader, manual tally union, and funnel tracking"
```

---

### Task 3: `muzakki` D1 Binding, `/api/config` + `/api/track` Upgrade & Zakat Funnel Tracker

**Files:**
- Modify: `wrangler.jsonc`
- Create: `src/env.d.ts`
- Create: `src/lib/marketing.ts`
- Modify: `src/lib/config.ts`
- Modify: `src/lib/zakat-calculator.ts`
- Modify: `src/worker.ts`
- Create: `src/scripts/srai-tracker.ts`
- Modify: `src/scripts/calculator-app.ts`
- Modify: `public/_headers`
- Test: `tests/marketing-zakat.test.ts`

**Interfaces:**
- Consumes: Shared D1 schema `0002_marketing_hub.sql` (`site_configs`, `tracking_configs`, `campaigns`, `funnel_daily_stats`).
- Produces:
  - `GET /api/config` returning `{ source: 'd1' | 'sheet' | 'fallback', config: ZakatConfig, tracking: TrackingPublicConfig }` (`s-maxage=15` when `source === 'd1'`).
  - `POST /api/track` accepting `MuzakkiFunnelEvent = 'page_view' | 'calc_engaged' | 'zakat_wajib' | 'click_jomzakat' | 'click_whatsapp'` with `meta_key` restricted to the 10 `CalcTab` IDs or `'home'`, and `roundZakatIntentSen(rawSen: number): number` rounding `zakat_wajib` values to nearest `1000` sen (RM10) while forcing `0` on all other events.
  - Updated `buildWhatsAppSummaryUrl(whatsappPhone: string, items: SummaryItem[], campaignCode?: string): string`.

- [ ] **Step 1: Write failing tests in `tests/marketing-zakat.test.ts`**

Test:
1. `roundZakatIntentSen(124650)` (RM1,246.50) rounds to `125000` (RM1,250.00) and rejects negative/NaN values as `0`.
2. `buildWhatsAppSummaryUrl('60166665073', items, 's27k')` appends `%0A(Borang%20Web%20%23S27K)` and omits any suffix when `campaignCode` is empty or invalid (`'ejen ali'`).
3. Worker `GET /api/config` returns `source: 'd1'`, `config`, and regex-validated `tracking` when `env.DB` has seeded `site_configs`, falling back to `DEFAULT_CONFIG` if `env.DB` is undefined.
4. Worker `POST /api/track` records `zakat_wajib` with rounded `value_sum_sen` and rejects payloads containing unexpected PII keys or disallowed `meta_key` values with `400`.

- [ ] **Step 2: Run test to verify failure**

Run: `npm test`
Expected: FAIL with `Cannot find module '../src/lib/marketing.ts'`.

- [ ] **Step 3: Bind D1 in `wrangler.jsonc` and implement `src/lib/marketing.ts`, `src/lib/config.ts`, `src/lib/zakat-calculator.ts`, and `src/worker.ts`**

- Add `d1_databases` binding `DB` (`database_name: "danasrai-db"`, `database_id: "da84c75e-ea83-4344-869c-dea6346708a8"`, `migrations_dir: "../danasrai/migrations"`) to `wrangler.jsonc` and declare `DB?: D1Database` in `src/env.d.ts` (referenced by `tsconfig.worker.json`).
- Add `parseZakatConfigFromMap(map: Record<string, string>): ZakatConfig` in `src/lib/config.ts` (reusing existing `isAllowedBayarUrl`, `isAllowedWhatsAppUrl`, `isValidMalaysiaPhone` anti-hijack guards!).
- Update `buildWhatsAppSummaryUrl` in `src/lib/zakat-calculator.ts` with optional `campaignCode?: string`.
- Update `src/worker.ts` to serve `GET /api/config` from D1 (`s-maxage=15, stale-while-revalidate=30`) and handle `POST /api/track`.

- [ ] **Step 4: Implement `src/scripts/srai-tracker.ts` and wire `src/scripts/calculator-app.ts` + `public/_headers`**

- Capture `?s=`, `utm_*`, `gclid` into `sessionStorage['srai_attr_v1']` and clean browser URL via `history.replaceState`.
- On `/api/config` load, call `initTrackingFromApi(payload.tracking)` and fire `page_view` (`meta_key: 'home'`).
- Debounce calculator input engagement (`1500ms`) to fire `calc_engaged` (once per `activeTab` per session) and, when `latestResult.layak === true && latestResult.jumlahZakat > 0`, fire `zakat_wajib` (once per `activeTab` per session with `Math.round(latestResult.jumlahZakat * 100)`).
- Attach click listeners on `a[data-cta="bayar"]` -> `click_jomzakat` (fires Google Ads primary conversion label if configured) and `a[data-cta="whatsapp"]` + `#btn-wa-cart` -> `click_whatsapp` (fires Google Ads secondary conversion label if configured + passes active `campaign_code` into `buildWhatsAppSummaryUrl` and generic WhatsApp CTA URLs).
- Update `public/_headers` CSP to match `danasrai/public/_headers` (official Google/Meta/TikTok CDNs, zero `'unsafe-inline'`/`'unsafe-eval'`).

- [ ] **Step 5: Build and run full test + typecheck suite in `muzakki`**

Run: `npm run build; if ($LASTEXITCODE -eq 0) { npm run check }; if ($LASTEXITCODE -eq 0) { npm test }`
Expected: Build, Astro/Worker check, and all unit + marketing tests PASS.

- [ ] **Step 6: Commit in `muzakki`**

```powershell
git add wrangler.jsonc src/ public/_headers tests/
git commit -m "feat(marketing): add D1 config/ad-tag loader and privacy-safe zakat funnel tracking"
```

---

### Task 4: `srai-hub` Scaffolding & Cloudflare Zero Trust Access JWT + 2-Role Auth Module

**Files:**
- Create: `..\srai-hub\package.json`
- Create: `..\srai-hub\astro.config.mjs`
- Create: `..\srai-hub\tailwind.config.mjs`
- Create: `..\srai-hub\tsconfig.json`
- Create: `..\srai-hub\tsconfig.worker.json`
- Create: `..\srai-hub\wrangler.jsonc`
- Create: `..\srai-hub\.gitignore`
- Create: `..\srai-hub\src\env.d.ts`
- Create: `..\srai-hub\src\lib\auth.ts`
- Test: `..\srai-hub\tests\auth.test.ts`

**Interfaces:**
- Consumes: Shared D1 `hub_users` table (`0002_marketing_hub.sql`).
- Produces:
  - `export type HubRole = 'admin' | 'marketing';`
  - `export interface AuthenticatedHubUser { email: string; role: HubRole; display_name: string; }`
  - `export interface Env` in `..\srai-hub\src\env.d.ts` (`ASSETS: Fetcher; DB: D1Database; CF_ACCESS_TEAM_DOMAIN?: string; CF_ACCESS_AUD?: string; SUPERADMIN_EMAILS?: string; BILLPLZ_ENV?: string; BILLPLZ_API_KEY?: string; ENVIRONMENT?: string; DEV_BYPASS_EMAIL?: string;`)
  - `export function verifyCfAccessJwt(token: string, teamDomain: string, expectedAud: string, fetchImpl?: typeof fetch, nowSec?: number): Promise<{ ok: true; email: string } | { ok: false; error: string }>`
  - `export function authenticateHubRequest(request: Request, env: Env, fetchImpl?: typeof fetch): Promise<{ ok: true; user: AuthenticatedHubUser } | { ok: false; status: 401 | 403; error: string }>`

- [ ] **Step 1: Scaffold `..\srai-hub` repo and install dependencies**

Create `..\srai-hub`, run `git init`, and create `package.json` (same dependencies as `danasrai`: `astro ^7.3.8`, `@astrojs/check ^0.9.4`, `tailwindcss ^3.4.17`, `typescript ^5.8.0`, `wrangler ^4.172.1`, `@cloudflare/workers-types`), `astro.config.mjs` (`site: 'https://hub.danasrai.com'`, `output: 'static'`), `tailwind.config.mjs`, `tsconfig.json`, `tsconfig.worker.json`, `.gitignore`, `src/env.d.ts`, and `wrangler.jsonc`:
- `name: "srai-hub"`, `main: "src/worker.ts"`, `workers_dev: false`
- `assets: { directory: "./dist", binding: "ASSETS", not_found_handling: "404-page", run_worker_first: ["/api/*"] }`
- `routes: [{ pattern: "hub.danasrai.com", custom_domain: true }]`
- `d1_databases: [{ binding: "DB", database_name: "danasrai-db", database_id: "da84c75e-ea83-4344-869c-dea6346708a8", migrations_dir: "../danasrai/migrations" }]`.

Run in `..\srai-hub`: `npm install`
Expected: `node_modules` installed cleanly with exit code 0.

- [ ] **Step 2: Write failing JWT & 2-role authorization tests in `..\srai-hub\tests\auth.test.ts`**

Use Node Web Crypto (`crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])`) to sign real RS256 test JWTs and verify Review Focus #4:
1. Valid RS256 JWT matching `CF_ACCESS_AUD` + email listed in `SUPERADMIN_EMAILS` resolves `{ role: 'admin' }` even when `hub_users` is empty.
2. Valid RS256 JWT for active `marketing` user in `hub_users` resolves `{ role: 'marketing' }`.
3. Missing JWT, expired `exp`, tampered signature, or wrong `aud` returns `status: 401` (fail-closed, including when `CF_ACCESS_AUD` is unset outside `ENVIRONMENT === 'development'`).
4. Valid JWT for unlisted or `is_active = 0` email returns `status: 403`.

- [ ] **Step 3: Run test to verify failure**

Run in `..\srai-hub`: `npm test`
Expected: FAIL with `Cannot find module '../src/lib/auth.ts'`.

- [ ] **Step 4: Implement `..\srai-hub\src\lib\auth.ts`**

Fetch JWKS from `https://${teamDomain}/cdn-cgi/access/certs` (cached in-memory for 10 minutes by `kid`), verify RS256 signature + `aud` + `exp` + `nbf` via `crypto.subtle.verify`, normalize `payload.email.trim().toLowerCase()`, check comma-separated `env.SUPERADMIN_EMAILS` first (`role: 'admin'`), then query `hub_users WHERE email = ? AND is_active = 1`. Allow `DEV_BYPASS_EMAIL` **only** when `env.ENVIRONMENT === 'development'` and request hostname is `localhost` or `127.0.0.1`.

- [ ] **Step 5: Run tests to verify pass**

Run in `..\srai-hub`: `npm test`
Expected: All `auth.test.ts` cases PASS.

- [ ] **Step 6: Commit in `..\srai-hub`**

```powershell
git -C ..\srai-hub add .
git -C ..\srai-hub commit -m "feat(hub): scaffold srai-hub and implement Cloudflare Access RS256 2-role auth"
```

---

### Task 5: `srai-hub` Dynamic Projects, Neutral Short-Code Campaigns & Per-Project Leaderboards

**Files:**
- Create: `..\srai-hub\src\lib\short-code.ts`
- Create: `..\srai-hub\src\lib\projects-repo.ts`
- Test: `..\srai-hub\tests\projects-leaderboard.test.ts`

**Interfaces:**
- Consumes: D1 tables `projects`, `campaigns`, `donations`, `manual_collections`, `funnel_daily_stats`.
- Produces:
  - `export function generateNeutralShortCode(prefixChar?: string): string` (4-char `^[a-z][2-9]{2}[a-z]$`, unambiguous alphabet, no personal names)
  - `export function isNeutralCampaignCode(code: string): boolean` (rejects reserved/agent terms `ref`, `ejen`, `agent`, `mlm`, `komisen` and invalid chars)
  - `export function generateShareToken(): Promise<{ rawToken: string; tokenHash: string }>`
  - `export function sha256Hex(input: string): Promise<string>`
  - `export interface LeaderboardEntry { campaign_code: string; campaign_name: string; clicks: number; auto_count: number; auto_sen: number; manual_count: number; manual_sen: number; total_sen: number; target_sen: number; progress_pct: number; }`
  - `export interface ProjectLeaderboardResult { project: { id: number; slug: string; name: string; fund_scope: 'infaq' | 'zakat' | 'both_separated'; target_infaq_sen: number; target_zakat_sen: number }; infaq_rows: LeaderboardEntry[] | null; zakat_rows: LeaderboardEntry[] | null; infaq_total_sen: number; zakat_gross_total_sen: number; }`
  - `export function listProjects(db: D1Database): Promise<ProjectSummary[]>`
  - `export function createProject(db: D1Database, input: CreateProjectInput, actorEmail: string): Promise<{ project: ProjectSummary; share_token: string }>`
  - `export function rotateProjectShareToken(db: D1Database, projectId: number): Promise<string>`
  - `export function createCampaign(db: D1Database, input: CreateCampaignInput, actorEmail: string): Promise<CampaignRecord>`
  - `export function getProjectLeaderboard(db: D1Database, projectId: number, dateRange?: { fromDate?: string; toDate?: string }): Promise<ProjectLeaderboardResult | null>`
  - `export function getPublicLeaderboardByToken(db: D1Database, rawToken: string): Promise<ProjectLeaderboardResult | null>`

- [ ] **Step 1: Write failing tests in `..\srai-hub\tests\projects-leaderboard.test.ts`**

Pin Review Focus #1 and user's multi-project + 100% gross Zakat requirements:
1. `generateNeutralShortCode` produces 4-char lowercase codes free of `0/o/1/l/i`, and `isNeutralCampaignCode` rejects `'agent01'`, `'ejen-ali'`, `'ref12'`.
2. Creating a new project (e.g. `Wakaf Kerusi 2027`, `fund_scope: 'infaq'`) auto-generates a share token whose `getPublicLeaderboardByToken` resolves that project's leaderboard; rotating the token immediately invalidates the old token (`null`).
3. On a `both_separated` project (`mycircle-ramadan`) where `k27a` has RM600 Billplz `paid` + RM400 manual `danasrai` + RM5,000 manual `muzakki` (100% gross Zakat):
   - `infaq_rows` shows `total_sen = 100000` (RM1,000) ranked against `target_infaq_sen`.
   - `zakat_rows` shows `total_sen = 500000` (RM5,000 gross Zakat) ranked against `target_zakat_sen`.
   - Neither array sums `100000 + 500000`, and zero donor PII appears anywhere in the result.

- [ ] **Step 2: Run test to verify failure**

Run in `..\srai-hub`: `npm test`
Expected: FAIL with `Cannot find module '../src/lib/short-code.ts'`.

- [ ] **Step 3: Implement `short-code.ts` and `projects-repo.ts`**

- Retry up to 8 times on `campaigns.code` collision when auto-generating neutral short codes.
- In `getProjectLeaderboard`: aggregate clicks from `funnel_daily_stats` (`event_name = 'page_view'`), Infaq auto sales from `donations` (`status = 'paid'`), Infaq manual sales from `manual_collections` (`site_key = 'danasrai'`), and Zakat 100% gross sales from `manual_collections` (`site_key = 'muzakki'`). Return `infaq_rows: null` when `fund_scope === 'zakat'` and `zakat_rows: null` when `fund_scope === 'infaq'`.

- [ ] **Step 4: Run tests to verify pass**

Run in `..\srai-hub`: `npm test`
Expected: All `projects-leaderboard.test.ts` cases PASS.

- [ ] **Step 5: Commit in `..\srai-hub`**

```powershell
git -C ..\srai-hub add src/lib/short-code.ts src/lib/projects-repo.ts tests/projects-leaderboard.test.ts
git -C ..\srai-hub commit -m "feat(hub): add dynamic projects, neutral short-code campaigns, and separated leaderboards"
```

---

### Task 6: `srai-hub` Manual Collections & Team Lead Spreadsheet TSV/CSV Bulk Paste Engine

**Files:**
- Create: `..\srai-hub\src\lib\manual-collections.ts`
- Test: `..\srai-hub\tests\manual-collections.test.ts`

**Interfaces:**
- Consumes: D1 tables `manual_collections`, `campaigns`, `projects`.
- Produces:
  - `export const SPREADSHEET_TEMPLATE_HEADER = 'tarikh,tabung,saluran,amaun_rm,no_rujukan,kod_kempen,nama_paparan,catatan';`
  - `export interface ParsedManualRow { row_number: number; received_at_utc: string; received_date_myt: string; site_key: 'danasrai' | 'muzakki'; channel: ManualChannel; amount_sen: number; reference_no: string; is_auto_ref: boolean; campaign_code: string | null; display_name: string; notes: string | null; }`
  - `export interface BulkPastePreview { valid_rows: ParsedManualRow[]; skipped_duplicates: { row_number: number; reference_no: string }[]; same_day_warnings: { row_number: number; amount_sen: number; campaign_code: string | null }[]; errors: { row_number: number; message: string }[]; requires_confirm: boolean; }`
  - `export function generateAutoVoucherRef(mytDate: string): string` (`VCH-YYYYMMDD-XXXX`)
  - `export function previewSpreadsheetPaste(db: D1Database, rawText: string, defaultProjectId?: number): Promise<BulkPastePreview>`
  - `export function commitManualCollections(db: D1Database, rows: ParsedManualRow[], actorEmail: string, options?: { confirm_duplicates?: boolean; default_project_id?: number; show_in_feed?: boolean }): Promise<{ batch_id: string; inserted_count: number; skipped_count: number }>`
  - `export function undoManualBatch(db: D1Database, batchId: string, actor: AuthenticatedHubUser): Promise<{ deleted_count: number }>`
  - `export function exportManualCollectionsCsv(db: D1Database, filter?: { site_key?: 'danasrai' | 'muzakki'; project_id?: number }): Promise<string>`

- [ ] **Step 1: Write failing tests in `..\srai-hub\tests\manual-collections.test.ts`**

Pin Review Focus #2:
1. Parses tab-separated (`\t`) Google Sheets/Excel copy-paste and comma-separated CSV interchangeably, mapping `infaq -> 'danasrai'`, `zakat -> 'muzakki'`, `qr -> 'duitnow_qr'`, `tunai -> 'cash'`, `jomzakat -> 'lznk_jomzakat'`, `amil -> 'lznk_amil'`, `penyata -> 'lznk_statement'`, and accepting both `2027-03-05` and `05/03/2027` dates.
2. Re-pasting a row with existing `(site_key, reference_no)` (`BIMB-44129`) places it in `skipped_duplicates` and inserts `0` duplicate rows on commit.
3. Pasting a cash/unreferenced row (`no_rujukan` blank or `AUTO`) when another record with the same `(received_date_myt, site_key, amount_sen, campaign_code)` already exists sets `requires_confirm: true` and blocks `commitManualCollections` unless `confirm_duplicates: true` is passed.
4. `undoManualBatch` lets `marketing` delete only batches where `recorded_by === actor.email`, while `admin` can undo any batch.

- [ ] **Step 2: Run test to verify failure**

Run in `..\srai-hub`: `npm test`
Expected: FAIL with `Cannot find module '../src/lib/manual-collections.ts'`.

- [ ] **Step 3: Implement `..\srai-hub\src\lib\manual-collections.ts`**

Auto-detect delimiter (`\t` if header/first data line contains tabs, else RFC-4180 CSV), normalize `reference_no` (`trim().toUpperCase().replace(/\s+/g, '-')`), generate deterministic `AUTO-${date}-${siteKey}-${amountSen}-${campaignCode || 'GEN'}-${idx}` for blank/`AUTO` rows, resolve `project_id` from `campaigns.project_id` when `campaign_code` is provided, and sanitize CSV export cells against spreadsheet formula injection (prefixing leading `=`, `+`, `-`, `@` in text cells with `'`).

- [ ] **Step 4: Run tests to verify pass**

Run in `..\srai-hub`: `npm test`
Expected: All `manual-collections.test.ts` cases PASS.

- [ ] **Step 5: Commit in `..\srai-hub`**

```powershell
git -C ..\srai-hub add src/lib/manual-collections.ts tests/manual-collections.test.ts
git -C ..\srai-hub commit -m "feat(hub): add manual collections and TSV/CSV spreadsheet paste engine with anti-duplication"
```

---

### Task 7: `srai-hub` Worker API — Sales/Funnel Overview, Backend Ads/Site Settings & Admin Donor Receipt Ops

**Files:**
- Create: `..\srai-hub\src\lib\analytics-repo.ts`
- Create: `..\srai-hub\src\lib\settings-repo.ts`
- Create: `..\srai-hub\src\lib\admin-receipts.ts`
- Create: `..\srai-hub\src\worker.ts`
- Test: `..\srai-hub\tests\hub-worker-api.test.ts`

**Interfaces:**
- Consumes: `authenticateHubRequest` (Task 4), `projects-repo.ts` (Task 5), `manual-collections.ts` (Task 6).
- Produces Worker HTTP endpoints in `..\srai-hub\src\worker.ts`:
  - `GET /api/admin/me` -> `{ user: AuthenticatedHubUser }`
  - `GET /api/admin/overview?from=YYYY-MM-DD&to=YYYY-MM-DD&project_id=...` -> separated `infaq` KPIs/funnel, `zakat` KPIs/funnel (`gross_sen`, `wakalah_rate_pct`, `estimated_wakalah_sen`, top zakat types), and `campaigns` performance rows (zero PII).
  - `GET /api/admin/projects`, `POST /api/admin/projects`, `POST /api/admin/projects/:id/rotate-token`, `POST /api/admin/campaigns`, `GET /api/admin/projects/:id/leaderboard`
  - `GET /api/admin/manual-collections`, `POST /api/admin/manual-collections/preview`, `POST /api/admin/manual-collections/commit`, `POST /api/admin/manual-collections/undo`, `GET /api/admin/manual-collections/export.csv` (`admin` only for full export & single-id `DELETE /api/admin/manual-collections/:id`)
  - `GET /api/admin/settings`, `PUT /api/admin/settings/tracking`, `PUT /api/admin/settings/site` (`marketing` blocked `403` if payload contains `base_collected_rm` or `base_cutoff_iso`)
  - `GET /api/admin/donations?q=...`, `POST /api/admin/donations/:billId/resync`, `GET /api/admin/users`, `POST /api/admin/users` (`admin` only; `403` for `marketing`)
  - `GET /api/public/leaderboard?t=<rawToken>` (unauthenticated token route, `Cache-Control: public, max-age=15`)

- [ ] **Step 1: Write failing Worker API integration tests in `..\srai-hub\tests\hub-worker-api.test.ts`**

Pin Review Focus #4 and #5:
1. `GET /api/admin/overview` for `marketing` user returns separated `infaq` and `zakat` (`gross_sen` + `estimated_wakalah_sen` at 50%), funnel counts, and zero donor PII strings.
2. `PUT /api/admin/settings/tracking` rejects invalid ad-tag IDs (`400`) and persists valid Google Ads ID + conversion labels.
3. `marketing` user calling `PUT /api/admin/settings/site` with `base_collected_rm` or calling `GET /api/admin/donations` receives `403 Forbidden`.
4. `admin` user calling `POST /api/admin/donations/:billId/resync` (with mocked Billplz `GET /api/v3/bills/:id` returning `paid: true`) transitions `pending -> paid` idempotently and returns a signed `/terima-kasih` receipt URL for WhatsApp resend.
5. `GET /api/public/leaderboard?t=<validToken>` works without a `Cf-Access-Jwt-Assertion` header and returns zero PII.

- [ ] **Step 2: Run test to verify failure**

Run in `..\srai-hub`: `npm test`
Expected: FAIL with `Cannot find module '../src/worker.ts'`.

- [ ] **Step 3: Implement `analytics-repo.ts`, `settings-repo.ts`, `admin-receipts.ts`, and `worker.ts`**

- Enforce max JSON body `64 KB` (to comfortably fit 500-row spreadsheet pastes) on `/api/admin/manual-collections/*` and `16 KB` on all other POST/PUT routes.
- In `admin-receipts.ts`: sign the `/terima-kasih` receipt link using `BILLPLZ_X_SIGNATURE_KEY` (when configured) or return Billplz's `billplz_url` receipt link + formatted WhatsApp `wa.me` message for 1-click customer support reply.
- Set strict API headers (`Cache-Control: no-store` on all `/api/admin/*`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`).

- [ ] **Step 4: Run tests and Worker TypeScript check**

Run in `..\srai-hub`: `npm test; if ($LASTEXITCODE -eq 0) { npx tsc -p tsconfig.worker.json --noEmit }`
Expected: All unit & Worker API tests and TypeScript checks PASS.

- [ ] **Step 5: Commit in `..\srai-hub`**

```powershell
git -C ..\srai-hub add src/lib/analytics-repo.ts src/lib/settings-repo.ts src/lib/admin-receipts.ts src/worker.ts tests/hub-worker-api.test.ts
git -C ..\srai-hub commit -m "feat(hub): implement Worker API for analytics, settings, leaderboards, and admin receipt ops"
```

---

### Task 8: `srai-hub` Astro Static UI (5 Tabs + Offline QR SVG + Public `/share/leaderboard`) & Cross-Repo Verification

**Files:**
- Create: `..\srai-hub\src\lib\qr-svg.ts`
- Create: `..\srai-hub\src\styles\global.css`
- Create: `..\srai-hub\src\layouts\Layout.astro`
- Create: `..\srai-hub\src\pages\index.astro`
- Create: `..\srai-hub\src\pages\share\leaderboard.astro`
- Create: `..\srai-hub\src\pages\404.astro`
- Create: `..\srai-hub\src\scripts\hub-app.ts`
- Create: `..\srai-hub\src\scripts\leaderboard-app.ts`
- Create: `..\srai-hub\public\_headers`
- Create: `..\srai-hub\public\robots.txt`
- Create: `..\srai-hub\README.md`
- Create: `..\srai-hub\SECURITY.md`
- Test: `..\srai-hub\tests\ui-csp.test.ts`

**Interfaces:**
- Consumes: All `/api/admin/*` and `/api/public/leaderboard` endpoints from Task 7.
- Produces:
  - `export function renderQrSvg(text: string, sizePx?: number): string` in `src/lib/qr-svg.ts` (self-contained ISO/IEC 18004 byte-mode QR encoder producing `<svg>` string / downloadable `data:image/svg+xml` without external libraries or network calls).
  - Static pages `/` (5-tab Hub UI), `/share/leaderboard` (mobile-first read-only project leaderboard with separated Infaq & Zakat tabs when `fund_scope === 'both_separated'`), `/404`, and strict `public/_headers` (`Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests` + `X-Robots-Tag: noindex, nofollow`).

- [ ] **Step 1: Write failing UI & CSP build tests in `..\srai-hub\tests\ui-csp.test.ts`**

Test:
1. `renderQrSvg('https://infaq.danasrai.com/?s=k27a')` returns valid `<svg` markup with dark/light modules and zero `<script` tags.
2. Built HTML files (`dist/index.html`, `dist/share/leaderboard/index.html`, `dist/404.html`) contain **zero** inline executable `<script>` blocks and **zero** `style="` attributes (100% compliant with strict CSP).
3. `public/_headers` contains `frame-ancestors 'none'`, `X-Robots-Tag: noindex, nofollow`, and zero `'unsafe-inline'` or `'unsafe-eval'`.

- [ ] **Step 2: Run test to verify failure**

Run in `..\srai-hub`: `npm test`
Expected: FAIL with `Cannot find module '../src/lib/qr-svg.ts'`.

- [ ] **Step 3: Implement `qr-svg.ts`, Astro pages, `hub-app.ts`, `leaderboard-app.ts`, `public/_headers`, `README.md`, and `SECURITY.md`**

- Build the 5 tabs in `src/pages/index.astro` + `src/scripts/hub-app.ts` matching Spec Section 5.6:
  - **Tab 1 (Sales & Funnel):** Date & Project filter bar, side-by-side **Infaq Pembinaan** vs **Zakat LZNK (100% Resit + Wakalah % toggle)** cards, visual `<progress>` funnel steps, and campaign attribution table.
  - **Tab 2 (Projek, Kempen & Leaderboard):** "+ Projek Baharu" form (`infaq` / `zakat` / `both_separated`), "+ Pautan Kempen/Kumpulan" form (auto-fills neutral 4-char `?s=xxxx` code, generates downloadable QR SVG/PNG via Canvas + 1-click WhatsApp share text), live per-project leaderboard view, and "Salin Link Live Leaderboard Projek" + "Tukar Token" button.
  - **Tab 3 (Kutipan Manual & Paste Sheet):** Quick 1-receipt form (with "Jana No. Baucar `VCH-...`" button) + 8-column TSV/CSV paste box (with "Salin Header Google Sheet / Muat Turun Contoh CSV", preview table highlighting skipped duplicates & yellow same-day warnings, confirm checkbox, and "Batal Kelompok Import Terakhir").
  - **Tab 4 (Backend Ads Tag & Kawalan Web):** Per-site (`danasrai.com` & `muzakki.my`) Google Ads ID, primary/secondary Conversion Labels, GA4 ID, Meta/TikTok toggles, Banner & Urgency editors, Zakat rates + `wakalah_rate_pct` editor, and `admin`-only opening balance section.
  - **Tab 5 (Resit Penderma & Pengguna Hub — `admin` only, hidden when `me.user.role !== 'admin'`):** Search donor by phone/name/bill ID, "Semak Semula Status Billplz" button, 1-click WhatsApp receipt resend link, and `hub_users` email/role manager.
- Document Cloudflare Zero Trust Access setup (protecting `hub.danasrai.com/*` with OTP/Google policy + Bypass policy for `hub.danasrai.com/share/*`, `hub.danasrai.com/api/public/*`, `hub.danasrai.com/_astro/*`, `hub.danasrai.com/styles.css`) and deployment commands in `README.md` and `SECURITY.md`.

- [ ] **Step 4: Run full build, TypeScript check, and unit/CSP tests across ALL THREE repositories**

Run:
```powershell
npm --prefix ..\danasrai run build; if ($LASTEXITCODE -eq 0) { npm --prefix ..\danasrai run check }; if ($LASTEXITCODE -eq 0) { npm --prefix ..\danasrai test }
npm run build; if ($LASTEXITCODE -eq 0) { npm run check }; if ($LASTEXITCODE -eq 0) { npm test }
npm --prefix ..\srai-hub run build; if ($LASTEXITCODE -eq 0) { npm --prefix ..\srai-hub run check }; if ($LASTEXITCODE -eq 0) { npm --prefix ..\srai-hub test }
```
Expected: All 3 builds, all 3 TypeScript/Astro checks, and all test suites across `danasrai`, `muzakki`, and `srai-hub` PASS with exit code 0.

- [ ] **Step 5: Commit in `..\srai-hub`**

```powershell
git -C ..\srai-hub add .
git -C ..\srai-hub commit -m "feat(hub): build 5-tab marketing hub UI, offline QR generator, and public project leaderboard"
```
