# Keselamatan Siber (Cybersecurity Controls) — Muzakki.my

Dokumen ini menyenaraikan kawalan keselamatan yang dibina secara lalai (*security-by-design*) bagi melindungi pembayar zakat dan pentadbir `muzakki.my`:

## 1. Perlindungan Anti-Phishing & Anti-Hijack CTA
- Walaupun kadar zakat dan tetapan laman boleh dikemas kini melalui Google Sheet, **Cloudflare Worker (`src/worker.ts`)** dan klien (`src/lib/config.ts`) melaksanakan **senarai putih domain ketat (*strict host allowlist*)**:
  - `cta_bayar_url` hanya membenarkan `https://jom.zakatkedah.com.my` atau `https://zakatkedah.com.my`.
  - `cta_whatsapp_url` hanya membenarkan `https://sraikulim.wasap.my`, `https://wa.me`, atau `https://api.whatsapp.com`.
  - Sebarang pautan pihak ketiga, `javascript:`, atau pautan tidak sah akan ditolak dan dikembalikan secara automatik kepada pautan rasmi lalai.

## 2. Perlindungan SSRF & Had Memori pada `/api/config`
- Worker mengesahkan bahawa `GOOGLE_SHEET_CSV_URL` mesti menggunakan protokol `https:` pada hos `docs.google.com` atau `spreadsheets.google.com` dengan laluan `/spreadsheets/`.
- Pengalihan (*redirects*) dikawal secara manual (maksimum 3 lompatan) dan setiap destinasi disahkan terhad kepada hos Google (`docs.google.com` / `*.googleusercontent.com`).
- Muat turun CSV dihadkan kepada **masa tamat 5 saat** dan **saiz maksimum 64 KB** secara penstriman (*bounded streaming*) bagi mengelak serangan DoS / kehabisan memori.

## 3. Pengepala Keselamatan HTTP Ketat (`public/_headers`)
- **Content-Security-Policy (CSP)** ketat tanpa `unsafe-eval` dan tanpa skrip sebaris (`script-src 'self' https://static.cloudflareinsights.com`).
- **HSTS** (`max-age=31536000; includeSubDomains; preload`), `X-Frame-Options: DENY` (anti-clickjacking), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, dan `Cross-Origin-Opener-Policy: same-origin`.
- Semua pautan luar menggunakan `rel="noopener noreferrer"`.

## 4. Pencegahan XSS & Privasi Data Pengguna
- Semua paparan data dinamik dari `/api/config` dan kalkulator menggunakan `textContent` dan `document.createElement` sahaja (tiada penggunaan `innerHTML` terhadap input pengguna atau data luaran).
- **100% Pengiraan Client-Side**: Gaji, simpanan, emas, dan data kewangan pembayar zakat tidak pernah dihantar ke mana-mana pelayan atau pangkalan data.

## 5. Pengurusan Rahsia & Kod Sumber
- Tiada kunci API, token, atau rahsia disimpan dalam repositori Git (`.env` dan `.dev.vars` diabaikan melalui `.gitignore`).
- Google Sheet di Google Drive kekal peribadi secara lalai sehingga pentadbir sendiri mengaktifkan *Publish to web (CSV)* untuk bacaan awam sahaja (*read-only*).
