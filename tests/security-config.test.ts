import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_CONFIG,
  isAllowedBayarUrl,
  isAllowedGoogleRedirectUrl,
  isAllowedGoogleSheetUrl,
  isAllowedWhatsAppUrl,
  parseAndSanitizeConfigCsv,
} from '../src/lib/config.ts';

describe('Cybersecurity Controls: SSRF, CTA Allowlisting & CSV Sanitization', () => {
  it('blocks SSRF / non-Google Sheet URLs strictly', () => {
    assert.equal(
      isAllowedGoogleSheetUrl(
        'https://docs.google.com/spreadsheets/d/e/2PACX-example/pub?output=csv',
      ),
      true,
    );
    assert.equal(isAllowedGoogleSheetUrl('http://docs.google.com/spreadsheets/d/123/pub'), false);
    assert.equal(isAllowedGoogleSheetUrl('https://169.254.169.254/latest/meta-data/'), false);
    assert.equal(isAllowedGoogleSheetUrl('https://localhost:8787/spreadsheets/hack'), false);
    assert.equal(isAllowedGoogleSheetUrl('https://evil.com/spreadsheets/test.csv'), false);
    assert.equal(isAllowedGoogleSheetUrl('https://docs.google.com/document/d/123'), false);
  });

  it('allows only Google hosts on CSV redirect hops', () => {
    assert.equal(
      isAllowedGoogleRedirectUrl('https://doc-0g-12-sheets.googleusercontent.com/pub/abc'),
      true,
    );
    assert.equal(isAllowedGoogleRedirectUrl('https://evil-googleusercontent.com/pub/abc'), false);
    assert.equal(isAllowedGoogleRedirectUrl('http://googleusercontent.com/pub/abc'), false);
  });

  it('prevents CTA hijacking & javascript: injection from tampered Google Sheet', () => {
    const poisonedCsv = [
      'key,value,penerangan',
      'nisab_emas_rm,35000.50,Valid update',
      'cta_bayar_url,https://phishing-zakat.evil.com/steal,Hijack attempt',
      'cta_whatsapp_url,javascript:alert(1),XSS attempt',
      'whatsapp_phone,invalid-phone-123,Invalid phone',
      'uruf_emas_gram,-9999,Out of bounds negative',
      'banner_teks,"Kempen\r\nZakat\u0000Bersih",Control chars test',
    ].join('\n');

    const cfg = parseAndSanitizeConfigCsv(poisonedCsv);

    assert.equal(cfg.nisab_emas_rm, 35000.5);
    assert.equal(cfg.cta_bayar_url, DEFAULT_CONFIG.cta_bayar_url);
    assert.equal(cfg.cta_whatsapp_url, DEFAULT_CONFIG.cta_whatsapp_url);
    assert.equal(cfg.whatsapp_phone, DEFAULT_CONFIG.whatsapp_phone);
    assert.equal(cfg.uruf_emas_gram, DEFAULT_CONFIG.uruf_emas_gram);
    assert.ok(!cfg.banner_teks.includes('\r'));
    assert.ok(!cfg.banner_teks.includes('\n'));
    assert.ok(!cfg.banner_teks.includes('\u0000'));
  });

  it('strictly validates official Bayar & WhatsApp allowlists', () => {
    assert.equal(
      isAllowedBayarUrl('https://jom.zakatkedah.com.my?QRH=RVNBMDAwMDkyfDExMDA='),
      true,
    );
    assert.equal(isAllowedBayarUrl('https://jom.zakatkedah.com.my.evil.com'), false);
    assert.equal(isAllowedWhatsAppUrl('https://sraikulim.wasap.my'), true);
    assert.equal(isAllowedWhatsAppUrl('https://wa.me/60166665073'), true);
    assert.equal(isAllowedWhatsAppUrl('https://wa.me.attacker.io'), false);
  });
});
