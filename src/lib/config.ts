export interface ZakatConfig {
  nisab_emas_rm: number;
  harga_emas_gram: number;
  harga_perak_gram: number;
  uruf_emas_gram: number;
  nisab_padi_kg: number;
  had_kifayah_diri: number;
  had_kifayah_isteri: number;
  had_kifayah_anak: number;
  fitrah_tempatan: number;
  fitrah_import: number;
  fitrah_basmathi: number;
  fidyah_asas_rm: number;
  fidyah_tinggi_rm: number;
  banner_aktif: boolean;
  banner_teks: string;
  tarikh_kemaskini: string;
  cta_bayar_url: string;
  cta_whatsapp_url: string;
  whatsapp_phone: string;
}

export const DEFAULT_CONFIG: ZakatConfig = {
  nisab_emas_rm: 32871.27,
  harga_emas_gram: 386.72,
  harga_perak_gram: 4.5,
  uruf_emas_gram: 200,
  nisab_padi_kg: 1306,
  had_kifayah_diri: 10000,
  had_kifayah_isteri: 4000,
  had_kifayah_anak: 2000,
  fitrah_tempatan: 9.0,
  fitrah_import: 15.0,
  fitrah_basmathi: 23.0,
  fidyah_asas_rm: 2.0,
  fidyah_tinggi_rm: 4.0,
  banner_aktif: true,
  banner_teks:
    'Tunaikan Zakat Anda Melalui Wakil Amil Sah LZNK (SRAI Kulim) — Layak Rebat Cukai LHDN 100%!',
  tarikh_kemaskini: 'Disember 2026',
  cta_bayar_url: 'https://jom.zakatkedah.com.my?QRH=RVNBMDAwMDkyfDExMDA=',
  cta_whatsapp_url: 'https://sraikulim.wasap.my',
  whatsapp_phone: '60166665073',
};

const ALLOWED_BAYAR_HOSTS = new Set([
  'jom.zakatkedah.com.my',
  'zakatkedah.com.my',
  'www.zakatkedah.com.my',
]);

const ALLOWED_WHATSAPP_HOSTS = new Set([
  'sraikulim.wasap.my',
  'wa.me',
  'api.whatsapp.com',
]);

const ALLOWED_SHEET_HOSTS = new Set([
  'docs.google.com',
  'spreadsheets.google.com',
]);

export function isAllowedGoogleSheetUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return false;
    if (!ALLOWED_SHEET_HOSTS.has(parsed.hostname.toLowerCase())) return false;
    if (!parsed.pathname.startsWith('/spreadsheets/')) return false;
    return true;
  } catch {
    return false;
  }
}

export function isAllowedGoogleRedirectUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_SHEET_HOSTS.has(host)) return true;
    if (host === 'googleusercontent.com' || host.endsWith('.googleusercontent.com')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function isAllowedBayarUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return (
      parsed.protocol === 'https:' &&
      ALLOWED_BAYAR_HOSTS.has(parsed.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

export function isAllowedWhatsAppUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return (
      parsed.protocol === 'https:' &&
      ALLOWED_WHATSAPP_HOSTS.has(parsed.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

export function isValidMalaysiaPhone(raw: string): boolean {
  const cleaned = raw.trim().replace(/[^\d]/g, '');
  return /^60[0-9]{8,11}$/.test(cleaned);
}

function sanitizeText(raw: string, maxLength: number): string {
  // Strip ASCII control characters to prevent header/log injection or malformed UI text
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
  return cleaned.slice(0, maxLength);
}

function parseBoundedNumber(
  raw: string | undefined,
  min: number,
  max: number,
  fallback: number,
): number {
  if (raw === undefined) return fallback;
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return fallback;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < min || num > max) return fallback;
  return num;
}

/**
 * RFC-4180 minimal CSV parser (handles quoted commas and escaped quotes).
 */
export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, ''); // strip UTF-8 BOM if present

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

export function parseZakatConfigFromMap(record: Record<string, string>): ZakatConfig {
  const get = (k: string): string | undefined => record[k];
  const rawBayar = get('cta_bayar_url');
  const rawWhatsapp = get('cta_whatsapp_url');
  const rawPhone = get('whatsapp_phone');
  const rawBannerActive = get('banner_aktif');
  const rawBannerText = get('banner_teks');
  const rawDate = get('tarikh_kemaskini');

  return {
    nisab_emas_rm: parseBoundedNumber(
      get('nisab_emas_rm'),
      1000,
      500000,
      DEFAULT_CONFIG.nisab_emas_rm,
    ),
    harga_emas_gram: parseBoundedNumber(
      get('harga_emas_gram'),
      50,
      5000,
      DEFAULT_CONFIG.harga_emas_gram,
    ),
    harga_perak_gram: parseBoundedNumber(
      get('harga_perak_gram'),
      0.5,
      500,
      DEFAULT_CONFIG.harga_perak_gram,
    ),
    uruf_emas_gram: parseBoundedNumber(
      get('uruf_emas_gram'),
      50,
      1000,
      DEFAULT_CONFIG.uruf_emas_gram,
    ),
    nisab_padi_kg: parseBoundedNumber(
      get('nisab_padi_kg'),
      500,
      5000,
      DEFAULT_CONFIG.nisab_padi_kg,
    ),
    had_kifayah_diri: parseBoundedNumber(
      get('had_kifayah_diri'),
      0,
      100000,
      DEFAULT_CONFIG.had_kifayah_diri,
    ),
    had_kifayah_isteri: parseBoundedNumber(
      get('had_kifayah_isteri'),
      0,
      50000,
      DEFAULT_CONFIG.had_kifayah_isteri,
    ),
    had_kifayah_anak: parseBoundedNumber(
      get('had_kifayah_anak'),
      0,
      50000,
      DEFAULT_CONFIG.had_kifayah_anak,
    ),
    fitrah_tempatan: parseBoundedNumber(
      get('fitrah_tempatan'),
      1,
      200,
      DEFAULT_CONFIG.fitrah_tempatan,
    ),
    fitrah_import: parseBoundedNumber(
      get('fitrah_import'),
      1,
      200,
      DEFAULT_CONFIG.fitrah_import,
    ),
    fitrah_basmathi: parseBoundedNumber(
      get('fitrah_basmathi'),
      1,
      200,
      DEFAULT_CONFIG.fitrah_basmathi,
    ),
    fidyah_asas_rm: parseBoundedNumber(
      get('fidyah_asas_rm'),
      0.5,
      100,
      DEFAULT_CONFIG.fidyah_asas_rm,
    ),
    fidyah_tinggi_rm: parseBoundedNumber(
      get('fidyah_tinggi_rm'),
      0.5,
      100,
      DEFAULT_CONFIG.fidyah_tinggi_rm,
    ),
    banner_aktif:
      rawBannerActive !== undefined
        ? rawBannerActive.toLowerCase() === 'true'
        : DEFAULT_CONFIG.banner_aktif,
    banner_teks:
      rawBannerText && sanitizeText(rawBannerText, 240).length > 0
        ? sanitizeText(rawBannerText, 240)
        : DEFAULT_CONFIG.banner_teks,
    tarikh_kemaskini:
      rawDate && sanitizeText(rawDate, 40).length > 0
        ? sanitizeText(rawDate, 40)
        : DEFAULT_CONFIG.tarikh_kemaskini,
    cta_bayar_url:
      rawBayar && isAllowedBayarUrl(rawBayar)
        ? rawBayar
        : DEFAULT_CONFIG.cta_bayar_url,
    cta_whatsapp_url:
      rawWhatsapp && isAllowedWhatsAppUrl(rawWhatsapp)
        ? rawWhatsapp
        : DEFAULT_CONFIG.cta_whatsapp_url,
    whatsapp_phone:
      rawPhone && isValidMalaysiaPhone(rawPhone)
        ? rawPhone.replace(/[^\d]/g, '')
        : DEFAULT_CONFIG.whatsapp_phone,
  };
}

export function parseAndSanitizeConfigCsv(csvText: string): ZakatConfig {
  const rows = parseCsvRows(csvText);
  const record: Record<string, string> = {};

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length < 2) continue;
    const key = row[0].trim().toLowerCase();
    if (!key || key === 'key') continue;
    record[key] = row[1].trim();
  }

  return parseZakatConfigFromMap(record);
}
