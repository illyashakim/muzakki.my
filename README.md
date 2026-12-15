# Muzakki.my — Portal Pemasaran & Kalkulator Zakat Kedah (LZNK)

Laman web pemasaran rasmi dan kalkulator kesemua **10 jenis zakat Negeri Kedah (LZNK)** bagi saluran Wakil Amil **Sekolah Rendah Islam Al-Islah (SRAI) Kulim** (`Kod Ejen: ESA000092`).

Dibina dengan **kos operasi RM0/bulan** menggunakan ekosistem percuma **Astro + Tailwind CSS + Cloudflare Workers (Static Assets) + Google Sheets (CSV)** dengan kawalan keselamatan siber gred produksi.

---

## Pautan Rasmi & Sumber Projek

| Sumber | Pautan |
| --- | --- |
| **Laman Web Rasmi (Live)** | https://muzakki.my • https://www.muzakki.my |
| **Endpoint Konfigurasi Edge** | https://muzakki.my/api/config |
| **Repositori GitHub** | https://github.com/illyashakim/muzakki.my |
| **Folder Google Drive (`MUZAKKI.MY`)** | https://drive.google.com/drive/folders/1yuu9C20OxVP2HZwpZXzktb3dDcyvYRp5 |
| **Google Sheet Kadar Zakat** | https://docs.google.com/spreadsheets/d/141Q243VqI1ZYHG_or72HUsmMP5ETWseHWHFMwrIk4pA/edit |
| **CTA1 — Portal Rasmi JomZakat Kedah** | `https://jom.zakatkedah.com.my?QRH=RVNBMDAwMDkyfDExMDA=` |
| **CTA2 — WhatsApp Amil SRAI Kulim** | `https://sraikulim.wasap.my` & `+60 16-666 5073` (`wa.me/60166665073`) |

---

## Ciri-Ciri Utama

### 1. Laman Pemasaran Berfokus Penukaran (*Conversion-Focused*)
- **8 Seksyen Terstruktur**: Bar Pengumuman Dinamik (Google Sheet), Hero dengan Kad Rujukan Kadar LZNK Semasa, Kalkulator 10 Jenis Zakat, Kelebihan Bayar Melalui SRAI Kulim (Rebat Cukai LHDN 100% + Sokong Dana Pendidikan), Cara Bayar 3 Langkah, Profil Institusi SRAI Kulim (`ESA000092`), Soalan Lazim (FAQ), dan Footer.
- **Bar CTA Terapung Mudah Alih (*Sticky Mobile Bar*)**: Butang **Bayar Zakat** dan **WhatsApp Amil** sentiasa mudah dicapai di skrin telefon pintar.
- **SEO & Pratonton WhatsApp/Facebook**: Dilengkapi metadata `Open Graph`, imej pratonton 1200×630 (`public/og-image.jpg`, 85 KB), `favicon.svg`, `robots.txt`, `sitemap.xml`, dan data berstruktur `JSON-LD` (`Organization` & `FAQPage`).

### 2. Enjin 10 Kalkulator Zakat Rasmi Negeri Kedah (LZNK)
Kesemua pengiraan dijalankan **100% di peranti pengguna (*client-side*)** — segera, privasi terjaga, dan menyokong **Ringkasan Zakat Gabungan (*Multi-Zakat Cart*)** + **pra-isi mesej WhatsApp Amil automatik**:

1. **Zakat Pendapatan** — Pilihan *Tanpa Tolakan (2.5% kasar)* atau *Dengan Tolakan Had Kifayah LZNK* (Diri RM10,000, Isteri RM4,000, Anak RM2,000, KWSP, Tabung Haji, tolakan lain) + anggaran bayaran bulanan (`÷ 12`).
2. **Zakat Wang Simpanan** — 2.5% atas baki terendah setahun (dengan pilihan tolak faedah konvensional).
3. **Zakat Emas & Perak** — Emas Simpanan (nisab 85g), Emas Perhiasan Dipakai (**Uruf Kedah 200g**, zakat 2.5% atas lebihan), dan Perak (nisab 595g).
4. **Zakat Perniagaan** — *Kaedah Modal Kerja* (`(Aset Semasa - Liabiliti Semasa) × % Pemilikan Muslim × 2.5%`) dan *Kaedah Untung Rugi*.
5. **Zakat KWSP** — *Pengeluaran KWSP* (2.5% serta-merta tanpa tunggu haul) & *Akaun 3 Fleksibel* (syarat simpanan).
6. **Zakat Saham & Pelaburan** — *Simpanan / Dividen* (nilai terendah setahun) & *Jual Beli / Trading* (nilai pasaran pada tarikh haul).
7. **Zakat Padi Kedah** — Semakan nisab **1,306 kg** berat bersih dengan kadar pengairan **5% / 7.5% / 10%**.
8. **Zakat Ternakan** — Jadual fiqh *Kambing/Biri-biri* (`≥ 40` ekor) & *Lembu/Kerbau* (`≥ 30` ekor — *Tabi'* & *Musinnah*) beserta anggaran nilai tunai RM.
9. **Zakat Fitrah Kedah** — Pilihan kadar beras Kedah (RM9 / RM15 / RM23) × bilangan tanggungan.
10. **Fidyah Puasa Kedah** — Pilihan kadar harian Kedah (RM2 / RM4) dengan suis gandaan tahun tertunggak.

---

## Teknologi Asas (*Tech Stack* — 100% Percuma)

| Lapisan | Teknologi | Peranan |
| --- | --- | --- |
| **Frontend** | Astro 7 (`output: 'static'`) | Menjana HTML statik tulen yang pantas & mesra SEO |
| **Penggayaan** | Tailwind CSS v3 CLI (`build:css`) | CSS diminifikasikan (`public/styles.css`) tanpa perlu `'unsafe-inline'` dalam CSP |
| **Enjin Kalkulator** | TypeScript (Client-Side) | 10 formula zakat LZNK + troli gabungan berjalan terus di pelayar |
| **Mini CMS Kadar** | Google Sheets (*Publish to Web → CSV*) | Kemaskini kadar Nisab, emas, Fitrah, Fidyah & banner tanpa ubah kod |
| **Hosting & Edge API** | Cloudflare Workers (Static Assets) | Hos fail statik tanpa had + endpoint `/api/config` (*edge cache* 30 minit) |
| **Ujian Automatik** | Node.js Test Runner (`node:test`) | 16 ujian unit meliputi 10 kalkulator & kawalan keselamatan |

---

## Struktur Projek

```text
muzakki/
├── public/
│   ├── _headers                 # Pengepala keselamatan HTTP Cloudflare (CSP, HSTS, X-Frame-Options)
│   ├── favicon.svg              # Ikon SVG tersuai Muzakki.my
│   ├── og-image.jpg             # Imej pratonton kongsi WhatsApp/Facebook (1200x630, 85KB)
│   ├── robots.txt               # Arahan perangkak enjin carian
│   └── sitemap.xml              # Peta laman SEO
├── src/
│   ├── components/
│   │   ├── Header.astro               # Bar pengumuman dinamik & navigasi utama
│   │   ├── Hero.astro                 # Seksyen Hero, CTA1/CTA2 & kad kadar semasa LZNK
│   │   ├── ZakatCalculator.astro      # UI 10 kalkulator zakat & troli ringkasan gabungan
│   │   ├── BenefitsAndSteps.astro     # Kelebihan SRAI Kulim & 3 langkah bayaran
│   │   ├── TrustProfileAndFaq.astro   # Profil Wakil Amil SRAI Kulim & FAQ
│   │   └── FooterAndStickyBar.astro   # Footer rasmi & bar CTA terapung mudah alih
│   ├── layouts/
│   │   └── Layout.astro               # Templat HTML, meta SEO, Open Graph & JSON-LD
│   ├── lib/
│   │   ├── config.ts                  # Kadar sandaran LZNK, pengurai CSV & senarai putih URL
│   │   └── zakat-calculator.ts        # Enjin kiraan tulen bagi 10 jenis zakat Kedah
│   ├── pages/
│   │   ├── index.astro                # Halaman utama
│   │   └── 404.astro                  # Halaman ralat 404
│   ├── scripts/
│   │   └── calculator-app.ts          # Interaktiviti kalkulator & penghidratan `/api/config`
│   ├── styles/
│   │   └── global.css                 # Sumber Tailwind CSS & corak geometri Islamik
│   └── worker.ts                      # Cloudflare Worker `/api/config` (anti-SSRF + edge cache)
├── tests/
│   ├── zakat-calculator.test.ts       # Ujian unit kesemua 10 kalkulator zakat LZNK
│   └── security-config.test.ts        # Ujian anti-SSRF, anti-hijack CTA & sanitasi CSV
├── google-sheet-template.csv          # Templat sandaran CSV untuk Google Sheets
├── wrangler.jsonc                     # Konfigurasi Cloudflare Workers, observability & domain
├── SECURITY.md                        # Dokumentasi terperinci kawalan keselamatan siber
└── README.md                          # Dokumentasi ini
```

---

## Ringkasan Keselamatan Siber

Rujuk [SECURITY.md](./SECURITY.md) untuk senarai penuh. Kawalan utama termasuk:
- **CSP Ketat Gred A+**: `script-src 'self'` dan `style-src 'self'` tanpa `'unsafe-inline'` dan tanpa `'unsafe-eval'`, bersama `HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `COOP`, dan `CORP`.
- **Anti-Hijack CTA**: Domain pautan bayaran dan WhatsApp dikunci ketat dalam kod (`jom.zakatkedah.com.my`, `zakatkedah.com.my`, `sraikulim.wasap.my`, `wa.me`) walaupun Google Sheet disunting.
- **Anti-SSRF & Had Memori Worker**: `/api/config` hanya menerima URL `https://docs.google.com/spreadsheets/...`, mengesahkan setiap *redirect* kepada hos Google, masa tamat 5 saat, dan had muat turun 64 KB.
- **Privasi Sifar-Pelayan**: Data gaji, simpanan, dan aset pengguna tidak pernah dihantar ke mana-mana pelayan.

---

## Pembangunan Tempatan & Ujian

Prasyarat: **Node.js v22+** dan **npm**.

```bash
# 1. Pasang pakej
npm install

# 2. Jalankan pelayan pembangunan tempatan (http://localhost:4321)
npm run dev

# 3. Jalankan 16 ujian unit (formula zakat + keselamatan siber)
npm test

# 4. Semakan TypeScript (Astro + Cloudflare Worker)
npm run check

# 5. Bina & uji Cloudflare Worker + Static Assets secara tempatan
npm run preview
```

---

## Panduan Sambungan Google Sheet (Kemaskini Kadar Tanpa Kod)

Google Sheet sedia guna telah disimpan di folder Google Drive **`MUZAKKI.MY`**:
- **[Muzakki.my - Konfigurasi Kadar Zakat](https://docs.google.com/spreadsheets/d/141Q243VqI1ZYHG_or72HUsmMP5ETWseHWHFMwrIk4pA/edit)**

### Status Sambungan: Aktif ✓ (Cloudflare Worker Secret)
Pautan CSV Google Sheet yang telah diterbitkan telah disambungkan secara langsung kepada `https://muzakki.my/api/config` sebagai **Cloudflare Worker Secret (`GOOGLE_SHEET_CSV_URL`)** yang disulitkan (tidak didedahkan dalam kod sumber GitHub).

Untuk menukar atau mengemas kini pautan CSV pada masa hadapan:
1. Buka Google Sheet di atas → **File → Share → Publish to web** → format **Comma-separated values (.csv)**.
2. Simpan pautan CSV sebagai rahsia disulitkan di Cloudflare:
   ```bash
   npx wrangler secret put GOOGLE_SHEET_CSV_URL
   ```
   *(Atau melalui **Cloudflare Dashboard → Workers & Pages → `muzakki-my` → Settings → Variables and Secrets**).*

Sebarang suntingan kadar Nisab, harga emas/perak, kadar Fitrah/Fidyah, atau teks banner di Google Sheet akan berkuat kuasa secara automatik di `https://muzakki.my` dalam masa **≤ 30 minit** (*edge cache* `s-maxage=1800`).

### Skema Kunci Google Sheet (`key | value | penerangan`)

| Kunci (`key`) | Nilai Lalai | Fungsi |
| --- | --- | --- |
| `nisab_emas_rm` | `32871.27` | Kadar Nisab Taqdiri Kedah semasa (RM) |
| `harga_emas_gram` | `386.72` | Harga rujukan emas per gram (RM) |
| `harga_perak_gram` | `4.50` | Harga rujukan perak per gram (RM) |
| `uruf_emas_gram` | `200` | Had uruf emas perhiasan Negeri Kedah (gram) |
| `nisab_padi_kg` | `1306` | Nisab hasil padi Kedah (kg) |
| `had_kifayah_diri` / `_isteri` / `_anak` | `10000` / `4000` / `2000` | Kadar tolakan Had Kifayah LZNK setahun (RM) |
| `fitrah_tempatan` / `_import` / `_basmathi` | `9.00` / `15.00` / `23.00` | Kadar Zakat Fitrah Kedah mengikut jenis beras (RM) |
| `fidyah_asas_rm` / `fidyah_tinggi_rm` | `2.00` / `4.00` | Kadar Fidyah Kedah sehari (RM) |
| `banner_aktif` / `banner_teks` | `true` / *(teks promosi)* | Kawalan bar pengumuman atas laman |
| `tarikh_kemaskini` | `Disember 2026` | Label tarikh rujukan kadar pada kalkulator |
| `cta_bayar_url` / `cta_whatsapp_url` / `whatsapp_phone` | *(pautan rasmi)* | Pautan CTA (ditapis ketat oleh senarai putih domain) |

> **Sandaran Automatik**: Jika `GOOGLE_SHEET_CSV_URL` kosong atau Google Sheets mengalami gangguan, laman web kekal beroperasi 100% menggunakan nilai lalai dalam `src/lib/config.ts`.

---

## Deployment ke Cloudflare (`muzakki.my`)

Domain `muzakki.my` dan `www.muzakki.my` telah dikonfigurasikan dalam `wrangler.jsonc`.

### Pilihan 1: Deploy Terus Dari Terminal (Wrangler CLI)
```bash
npx wrangler login --device
npm run deploy
```

### Pilihan 2: Auto-Deploy Melalui GitHub (Cloudflare Workers Builds)
1. Buka **Cloudflare Dashboard → Workers & Pages → `muzakki-my` → Settings → Build**.
2. Sambungkan repositori GitHub **`illyashakim/muzakki.my`** (cabang `main`).
3. Tetapkan:
   - **Build command**: `npm run build`
   - **Deploy command**: `npx wrangler deploy`
4. Aktifkan **Cloudflare Web Analytics** (percuma, tanpa *cookie*) di Dashboard Cloudflare untuk memantau jumlah pelawat.

---

## Pengemaskinian Aset Visual Rasmi SRAI Kulim
Folder Google Drive **`MUZAKKI.MY / Aset Visual (Logo & Sijil)`** telah disediakan untuk menyimpan aset rasmi. Untuk memaparkan logo rasmi SRAI Kulim, sijil lantikan amil, atau foto aktiviti sekolah di laman web, letakkan imej yang telah dioptimumkan di `public/images/` dan rujuknya di `src/components/Header.astro` atau `src/components/TrustProfileAndFaq.astro`.
