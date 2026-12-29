# Design Document: SRAI Marketing & Sales Hub (`hub.danasrai.com`) + Cross-Site Digital Marketing Architecture

**Tarikh:** 29 Disember 2026  
**Status:** Sedia untuk Semakan & Kelulusan *(Lulus Builder Check)*  
**Skop Sistem & Topologi Repositori:** Merentasi 3 projek bersaudara (*sibling repositories*) dalam ekosistem akaun Cloudflare SRAI Kulim:
1. **`srai-hub`** (`..\srai-hub` — projek baharu di `https://hub.danasrai.com`, Portal Pengurusan Team Marketing, Team Lead & Bendahari)
2. **`danasrai`** (`..\danasrai` — projek sedia ada di `https://infaq.danasrai.com` / `https://danasrai.com`, pemilik tunggal migrasi D1 `danasrai-db`)
3. **`muzakki`** (`..\muzakki` — projek sedia ada di `https://muzakki.my`, Portal Pemasaran & Kalkulator 10 Zakat LZNK Wakil Amil `ESA000092`)

---

## 1. Intent & Why

Kedua-dua laman web rasmi **Sekolah Rendah Islam Al-Islah (SRAI) Kulim** (`danasrai.com` dan `muzakki.my`) berkongsi objektif makro yang sama: menjana dana pembangunan & pendidikan sekolah serta menjalankan kempen pemasaran digital (khususnya **Google Ads** yang bakal dilancarkan dan kempen **WhatsApp manual / projek khas seperti MyCircle Ramadan**).

Audit terhadap kod semasa menunjukkan jurang operasi yang ketara bagi Team Marketing:
- **`danasrai.com`** mempunyai jadual transaksi Cloudflare D1 (`donations`) dan tag asas Google Ads (`AW-17929551951`), tetapi **tidak menyimpan atribusi kempen (`utm_*`, `gclid`, kod pautan)** pada rekod derma, tidak menjejak langkah pertengahan *funnel*, dan masih memerlukan kemas kini `base_cutoff_iso` secara manual di Google Sheet setiap bulan.
- **`muzakki.my`** mempunyai **sifar penjejakan pemasaran** (tiada Google Ads/GA4, tiada penjejakan penggunaan kalkulator, dan tiada rekod klik keluar ke JomZakat atau WhatsApp Amil).
- Tag iklan kini *hardcoded* dalam fail susun atur kod sumber, menyukarkan Team Marketing mengurus ID/Conversion Label tanpa mengubah kod dan *redeploy*.
- Semasa kempen bermusim seperti **MyCircle** (dan projek-projek baharu pada masa hadapan), separuh kutipan masuk secara automatik melalui Billplz manakala separuh lagi masuk secara manual (pindahan Bank Islam, DuitNow QR, atau resit Zakat LZNK) yang selama ini dikemas kini oleh Team Lead dalam *spreadsheet* berasingan.

**Tujuan projek ini:** Membina pusat kawalan pemasaran & jualan ringan (**SRAI Marketing & Sales Hub**) bersama infrastruktur penjejakan *first-party funnel*, pengurusan berbilang projek/leaderboard, dan pengurusan tag iklan backend bagi kedua-dua laman web pada **kos operasi kekal RM0/bulan**, tanpa menjejaskan kelajuan statik, keselamatan CSP gred A+, atau persepsi keikhlasan sukarelawan sekolah.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
1. **Kos operasi kekal RM0/bulan** di atas ekosistem Cloudflare Workers Free, Static Assets, Shared Cloudflare D1 (`danasrai-db`), dan Cloudflare Zero Trust Access Free (sehingga 50 pengguna).
2. **Paparan Sales & Sales Funnel Berpusat (Diasingkan Ketat Mengikut Tabung):**
   - **Tabung Pembinaan (`danasrai.com`):** Pelawat → Pilih Lot/Amaun → Isi Borang → Bil Billplz Dijana → Bayaran `paid` (Billplz Auto) + Salin Bank/QR (*Manual Intent*) + Kutipan Manual Disahkan.
   - **Tabung Zakat LZNK (`muzakki.my`):** Pelawat → Kira Zakat (mengikut jenis zakat & status wajib nisab, sifar PII gaji) → Klik Bayar JomZakat (`ESA000092`) / Klik WhatsApp Amil + Rekod Kutipan Zakat Manual/Penyata.
   - **Kiraan Prestasi Zakat 100% + Opsyen Paparan Wakalah:** Semua rekod kutipan Zakat dan kedudukan *performance* kempen/leaderboard dikira berdasarkan **100% amaun penuh resit Zakat pembayar**, disertai pilihan paparan anggaran **Agihan Wakalah SRAI (`wakalah_rate_pct` boleh laras)** sebagai rujukan pengurusan.
3. **Pengurusan Projek Dinamik & Live Leaderboard Berasingan Bagi Setiap Projek:**
   - Menyokong entiti **Projek (`projects`)** yang boleh ditambah dari semasa ke semasa (dimulakan dengan projek berasingan untuk **Infaq**, **Zakat**, dan **MyCircle**, serta terbuka untuk projek masa depan seperti *Kempen Akhir Tahun*, *Wakaf Peralatan*, dsb.).
   - Setiap projek mempunyai **Live Leaderboard tersendiri yang berasingan** (dalam Hub dan melalui pautan baca-sahaja `/share/leaderboard?t=...` tanpa PII) supaya dana Infaq dan Zakat tidak pernah bercampur, sambil membolehkan projek yang mempunyai kedua-dua saluran memaparkan tab/lajur Infaq dan Zakat secara berasingan.
4. **Penjana Pautan Kempen Neutral (Anti-Persepsi Ejen/MLM):**
   - Team Marketing / Team Lead hanya menaip nama dalaman kempen atau kumpulan di bawah mana-mana Projek (cth. *"Kumpulan Guru Tahap 1"*, *"Circle Cikgu Ali"*, *"Google Ads Wakaf"*), dan sistem menjana **kod pendek neutral automatik** (cth. `?s=k42a`) bersama kod QR poster.
   - Tiada nama individu atau istilah seperti `agent`, `ref`, `ejen`, atau `komisen` dipaparkan pada URL penyumbang; URL dibersihkan serta-merta di pelayar menggunakan `history.replaceState`.
5. **Modul Kutipan Manual & Copy-Paste Spreadsheet Team Lead (Cara A):**
   - Menyokong **Borang Pantas 1 Resit** dan **Templat Standard Bulk Copy-Paste (Excel/Google Sheets TSV & CSV)** dengan semakan unik `reference_no` serta amaran duplikasi hari-sama bagi resit tunai/tanpa rujukan.
   - Kutipan manual `danasrai` yang direkodkan terus menambah jumlah terkumpul & bar kemajuan laman web secara *live* tanpa perlu menyunting `base_cutoff_iso` di Google Sheet.
6. **Backend-Managed Ad Tags & Kawalan Banner Segera (≤ 15 Saat):**
   - Urus ID Google Ads (`AW-...`), *Conversion Labels*, GA4 (`G-...`), serta sokongan masa hadapan Meta Pixel & TikTok Pixel terus dari Hub tanpa *redeploy* kod, bersama kawalan teks banner, *urgency*, dan kadar zakat kedua-dua laman.
7. **Kawalan Akses 2 Peranan (Pilihan A — Perlindungan PII Penderma):**
   - **`marketing` (Team Marketing & Team Lead):** Akses penuh Tab 1–4 (Sales & Funnel, Projek/Kempen/Leaderboard/QR, Kutipan Manual & Paste Spreadsheet, Ads Tag & Banner) **tanpa** mendedahkan PII penderma Billplz (nama penuh, telefon, emel, nama niat arwah).
   - **`admin` (Bendahari & Superadmin):** Akses penuh Tab 1–4 + **Tab 5 (Semakan Transaksi & Resit Penderma + Urus Pengguna Hub)** untuk carian telefon/bil, *re-sync* status Billplz, pautan hantar semula resit WhatsApp, pelarasan baki pembukaan, dan muat turun CSV penuh.

### Non-Goals
- Sistem pendaftaran akaun sendiri (*self-service login*) untuk puluhan ahli sukarelawan biasa — kita mengekalkan **Cara A** (hanya 3–10 AJK/Team Lead/Bendahari pusat yang log masuk ke Hub).
- Sistem komisen atau insentif kewangan perujuk (semua kempen adalah 100% sukarela).
- *Server-side Conversion API* (Meta CAPI / TikTok Events API) pada Fasa 1 — ditangguhkan sehingga SRAI melancarkan iklan berbayar Meta/TikTok.
- Mengubah formula pengiraan fiqh 10 jenis zakat Kedah dalam `muzakki.my` atau aliran pengesahan tandatangan `x_signature` Billplz dalam `danasrai.com`.

### Anti-Goals (Kegagalan Kritikal yang Mesti Dielakkan)
- **Persepsi MLM / Ejen Komisen:** URL atau mesej WhatsApp yang menampakkan nama individu perujuk atau label `ref=` / `agent=`.
- **Percampuran Dana Zakat & Wakaf/Infaq:** Menjumlahkan kutipan Zakat LZNK (`ESA000092`) dan Dana Pembinaan (`02057010044120`) ke dalam satu angka gabungan atau memasukkan kutipan Zakat ke dalam *progress bar* pembinaan `danasrai.com`.
- **Lubang XSS Melalui Pengurus Tag:** Membenarkan input *raw HTML/JavaScript* bebas dalam tetapan Ads Tag (wajib validasi *regex* ketat pada ID/Label sahaja).
- **Pembaziran Kuota Cloudflare Workers atau Panggilan HTTP Google Setiap 15 Saat:** Menghalakan HTML statik melalui Worker `fetch`, atau memanggil CSV Google Sheet pada setiap *cache miss* 15 saat.
- **Pengiraan Berganda (*Double-Counting*) Kutipan Manual:** Menerima semula baris *spreadsheet* dengan `reference_no` yang sudah wujud atau mengira semula transaksi sebelum `base_cutoff_iso`.
- **Kebocoran PII:** Menyimpan nilai gaji/aset sebenar pengguna kalkulator `muzakki.my` ke pelayan, atau mendedahkan PII penderma kepada peranan `marketing` dan halaman `/share/leaderboard`.

---

## 3. Constraints & Architecture Decisions

1. **Topologi 3 Repositori & Pemilikan Migrasi Tunggal `[Architect Call]`:**
   - `srai-hub` dibina sebagai projek bersaudara kendiri di `..\srai-hub` (sebelah `..\muzakki` dan `..\danasrai`) supaya kitaran *deploy* portal dalaman tidak mengganggu *build* laman awam.
   - Ketiga-tiga Worker mengikat (*bind*) pangkalan data Cloudflare D1 yang sama: `danasrai-db` (`database_id: da84c75e-ea83-4344-869c-dea6346708a8`).
   - Direktori **`..\danasrai\migrations\` kekal sebagai pemilik tunggal (*single source of truth*) semua fail migrasi D1** (`0001_init.sql`, `0002_marketing_hub.sql`, dsb.) bagi mengelakkan percanggahan versi skema.
2. **Peralihan Penuh Konfigurasi ke D1 (*One-Time Seed*, Sifar Panggilan Google Sheet pada Laluan Panas) `[Architect Call]`:**
   - Semasa migrasi `0002_marketing_hub.sql` / skrip *seed* permulaan, kesemua nilai konfigurasi semasa `danasrai` dan `muzakki` disalin terus ke dalam jadual D1 `site_configs`.
   - Pada masa larian (*runtime*), `/api/stats` (`danasrai`) dan `/api/config` (`muzakki`) membaca terus daripada D1 (`< 2ms`, *edge cache* `s-maxage=15, stale-while-revalidate=30`) dan kembali terus kepada `DEFAULT_CONFIG` dalam memori bagi mana-mana kunci yang tidak ditetapkan — **menghentikan muat turun HTTP Google Sheet pada laluan permintaan** supaya TTL 15 saat sentiasa pantas dan tidak terkena had kadar Google.
3. **Pengekalan Kuota Cloudflare Workers Static Assets:**
   - `danasrai`, `muzakki`, dan `srai-hub` semuanya menggunakan Astro (`output: 'static'`) + Tailwind CSS v3 CLI + `"run_worker_first": ["/api/*"]` dalam `wrangler.jsonc`.
4. **Keselamatan CSP Ketat & Cloudflare Zero Trust Access:**
   - Tiada `'unsafe-inline'` atau `'unsafe-eval'` dalam CSP. Pemuat tag iklan dan penjejak *funnel* dilaksanakan sebagai skrip pihak pertama yang dikompilasi (`/scripts/srai-tracker.js`).
   - `srai-hub` menetapkan `"workers_dev": false` dan mengesahkan JWT `Cf-Access-Jwt-Assertion` di dalam Worker menggunakan JWKS `CF_ACCESS_TEAM_DOMAIN` + `CF_ACCESS_AUD` (*fail-closed*).

---

## 4. Approaches Considered & Selection

| Pendekatan | Ringkasan | Trade-off Utama | Keputusan |
| :--- | :--- | :--- | :--- |
| **Pendekatan 1: SRAI Marketing & Sales Hub (`srai-hub`) + Shared D1 + First-Party Tracker *(Dipilih)*** | Portal berpusat ringan atas Cloudflare Workers + Shared D1 (`danasrai-db`), dilindungi Cloudflare Zero Trust Access, dengan sistem berbilang projek/leaderboard, penjejak *funnel* pihak pertama (`/api/track`), & pemuat tag iklan dipacu D1. | Perlu membina aplikasi `srai-hub` dan migrasi D1 `0002_marketing_hub.sql`. Memberi ketepatan jualan 100%, kalis *adblocker*, sifar kos bulanan, leaderboard berasingan bagi setiap projek baharu, kawalan banner/tag ≤ 15s, dan aliran *copy-paste spreadsheet* khusus untuk Team Lead. | **Dipilih** |
| **Pendekatan 2: GTM + GA4 + Google Looker Studio Sahaja** | Pasang GTM di kedua-dua laman, tolak peristiwa ke GA4, bina laporan dalam Looker Studio, dan kekalkan Google Sheets. | Sifar kod UI portal, tetapi GA4 kehilangan ~20–35% jualan FPX, laporan lewat 24 jam, tiada penjana kod pendek neutral anti-MLM, dan tiada pengurusan leaderboard projek dinamik. | Ditolak |
| **Pendekatan 3: Hybrid D1 → Sync Google Sheets + Looker Studio** | Simpan UTM & *funnel* dalam D1, tolak ringkasan ke Master Google Sheet, dan papar melalui Looker Studio. | Jualan tepat ikut D1, tetapi tiada kawalan tag iklan/banner segera, tiada UI *anti-duplicate paste spreadsheet* yang mengemas kini *progress bar* terus, dan prestasi Sheet merosot apabila data membesar. | Ditolak |

---

## 5. System Architecture & Detailed Design

### 5.1 Skema Pangkalan Data D1 (`danasrai/migrations/0002_marketing_hub.sql`)

#### 1. Jadual `projects` (Projek / Kempen Induk & Leaderboard Berasingan)
Membolehkan Team Marketing mencipta projek baharu bila-bila masa (dimulakan dengan 3 projek praisi: **Kempen Infaq Pembinaan**, **Kempen Zakat LZNK**, dan **MyCircle Ramadan**):
- `id INTEGER PRIMARY KEY AUTOINCREMENT`
- `slug TEXT NOT NULL UNIQUE` — cth. `infaq-pembinaan`, `zakat-lznk`, `mycircle-ramadan`.
- `name TEXT NOT NULL` — cth. `"Infaq & Wakaf Pembinaan"`, `"Zakat Wakil Amil LZNK"`, `"Projek MyCircle Ramadan"`.
- `fund_scope TEXT NOT NULL CHECK (fund_scope IN ('infaq', 'zakat', 'both_separated'))` — menentukan tabung yang dijejak oleh projek ini:
  - `'infaq'`: Leaderboard & sasaran (`target_infaq_sen`) hanya mengira kutipan `danasrai.com` (Billplz `paid` + Manual Infaq).
  - `'zakat'`: Leaderboard & sasaran (`target_zakat_sen`) mengira **100% amaun penuh Zakat** `muzakki.my` (berserta rujukan anggaran Wakalah dalam Hub).
  - `'both_separated'` (seperti *MyCircle* jika satu kumpulan berkongsi kedua-dua pautan Infaq & Zakat): Mempunyai **dua sasaran & dua tab/lajur leaderboard berasingan** (`Leaderboard Infaq MyCircle` dan `Leaderboard Zakat MyCircle`) di bawah projek yang sama — **tidak pernah menjumlahkan kedua-duanya menjadi satu angka RM bercampur**.
- `target_infaq_sen INTEGER NOT NULL DEFAULT 0`
- `target_zakat_sen INTEGER NOT NULL DEFAULT 0`
- `start_date TEXT`, `end_date TEXT`
- `leaderboard_enabled INTEGER NOT NULL DEFAULT 1`
- `share_token_hash TEXT UNIQUE` — *hash* SHA-256 bagi pautan *Read-Only Live Leaderboard* khusus projek tersebut (`/share/leaderboard?t=<token>`).
- `is_active INTEGER NOT NULL DEFAULT 1`, `sort_order INTEGER NOT NULL DEFAULT 0`, `created_at TEXT NOT NULL`, `created_by TEXT`.

#### 2. Jadual `campaigns` (Pautan Kongsi Neutral / Kumpulan / Iklan di Bawah Projek)
Setiap kumpulan sukarelawan (circle), poster WhatsApp, atau set iklan Google Ads didaftarkan sebagai satu item `campaigns` di bawah `project_id`:
- `code TEXT PRIMARY KEY` — kod pendek neutral 4–12 aksara (`^[a-z0-9]{3,12}$`, cth. `s27k`, `r14m`, `g08a`).
- `project_id INTEGER NOT NULL REFERENCES projects(id)`
- `name TEXT NOT NULL` — nama paparan dalaman & pada Leaderboard Projek (cth. `"Kumpulan Guru Tahap 1"`, `"Circle Cikgu Ali"`, `"Google Ads Carian Zakat"`).
- `site_target TEXT NOT NULL DEFAULT 'both' CHECK (site_target IN ('danasrai', 'muzakki', 'both'))`
- `utm_source TEXT NOT NULL`, `utm_medium TEXT NOT NULL`, `utm_campaign TEXT NOT NULL`, `utm_content TEXT`
- `target_infaq_sen INTEGER NOT NULL DEFAULT 0` — sasaran individu kumpulan (tabung Infaq).
- `target_zakat_sen INTEGER NOT NULL DEFAULT 0` — sasaran individu kumpulan (tabung Zakat 100% kasar).
- `show_on_leaderboard INTEGER NOT NULL DEFAULT 1`
- `is_active INTEGER NOT NULL DEFAULT 1`, `created_at TEXT NOT NULL`, `created_by TEXT`
- Indeks: `idx_campaigns_project ON campaigns (project_id, is_active)`.

#### 3. Tambahan Kolum Atribusi pada Jadual `donations` Sedia Ada (`danasrai`)
- `campaign_code TEXT` (merujuk `campaigns.code` jika hadir)
- `utm_source TEXT`, `utm_medium TEXT`, `utm_campaign TEXT`, `utm_content TEXT`, `utm_term TEXT`
- `gclid TEXT`
- `referrer_host TEXT`
- Indeks: `idx_donations_campaign_status ON donations (campaign_code, status, paid_at)`.

#### 4. Jadual `manual_collections` (Kutipan Manual Bank Islam, QR, Tunai & Zakat 100% Kasar)
- `id INTEGER PRIMARY KEY AUTOINCREMENT`
- `site_key TEXT NOT NULL CHECK (site_key IN ('danasrai', 'muzakki'))`
- `amount_sen INTEGER NOT NULL CHECK (amount_sen > 0 AND amount_sen <= 500000000)` — **bagi `muzakki`, wajib menyimpan 100% amaun penuh resit Zakat pembayar**.
- `channel TEXT NOT NULL CHECK (channel IN ('bank_islam', 'duitnow_qr', 'cash', 'cheque', 'lznk_jomzakat', 'lznk_amil', 'lznk_statement'))`
- `reference_no TEXT NOT NULL` — huruf besar & dirapikan; kekangan **`UNIQUE (site_key, reference_no)`**.
- `is_auto_ref INTEGER NOT NULL DEFAULT 0` — `1` jika nombor baucar dijana automatik bagi bayaran tunai / tangkapan skrin tanpa nombor rujukan bank.
- `campaign_code TEXT` — pautan opsyenal ke `campaigns.code` (secara tidak langsung mengikat rekod kepada `project_id` kempen tersebut; jika tiada kempen khusus, boleh diikat kepada `project_id` terus).
- `project_id INTEGER REFERENCES projects(id)` — diisi automatik daripada `campaigns.project_id` jika `campaign_code` dipilih, atau dipilih terus (cth. Penyata Bulanan Umum Zakat / Infaq).
- `display_name TEXT NOT NULL DEFAULT 'Hamba Allah'`
- `show_in_feed INTEGER NOT NULL DEFAULT 1`
- `received_at TEXT NOT NULL` (UTC ISO-8601)
- `notes TEXT`, `batch_id TEXT`, `recorded_by TEXT NOT NULL`, `created_at TEXT NOT NULL`
- Indeks: `idx_manual_site_received ON manual_collections (site_key, received_at DESC)`, `idx_manual_campaign ON manual_collections (campaign_code)`, `idx_manual_project ON manual_collections (project_id, site_key)`.

#### 5. Jadual `funnel_daily_stats` (Agregat Funnel Harian Pantas)
- `stat_date TEXT NOT NULL` (`YYYY-MM-DD` zon masa `Asia/Kuala_Lumpur`)
- `site_key TEXT NOT NULL CHECK (site_key IN ('danasrai', 'muzakki'))`
- `event_name TEXT NOT NULL`
- `campaign_code TEXT NOT NULL DEFAULT '_direct'`
- `utm_source TEXT NOT NULL DEFAULT '_direct'`
- `meta_key TEXT NOT NULL DEFAULT '_all'`
- `event_count INTEGER NOT NULL DEFAULT 0`
- `value_sum_sen INTEGER NOT NULL DEFAULT 0`
- `PRIMARY KEY (stat_date, site_key, event_name, campaign_code, utm_source, meta_key)`.

#### 6. Jadual `site_configs`, `tracking_configs` & `hub_users`
- `site_configs (site_key TEXT, config_key TEXT, config_value TEXT, updated_at TEXT, updated_by TEXT, PRIMARY KEY (site_key, config_key))`:
  - Menyimpan kesemua kunci konfigurasi `danasrai` & `muzakki`, ditambah kunci baharu `'muzakki' -> 'wakalah_rate_pct'` (nilai lalai cth. `'50'`, boleh diubah oleh Admin/Marketing dalam Hub untuk pengiraan opsyen anggaran agihan Wakalah).
- `tracking_configs (site_key TEXT PRIMARY KEY, google_ads_id TEXT, google_ads_conv_primary TEXT, google_ads_conv_secondary TEXT, ga4_measurement_id TEXT, meta_pixel_id TEXT, tiktok_pixel_id TEXT, google_ads_enabled INTEGER NOT NULL DEFAULT 0, ga4_enabled INTEGER NOT NULL DEFAULT 0, meta_enabled INTEGER NOT NULL DEFAULT 0, tiktok_enabled INTEGER NOT NULL DEFAULT 0, updated_at TEXT, updated_by TEXT)`.
- `hub_users (email TEXT PRIMARY KEY, role TEXT NOT NULL CHECK (role IN ('admin', 'marketing')), display_name TEXT, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL)`.

---

### 5.2 Kiraan Zakat 100% Kasar + Opsyen Paparan Agihan Wakalah

1. **Prinsip Utama Prestasi (`100% Gross Zakat`):**
   - Semua KPI utama Zakat pada Tab 1 (Sales & Funnel), jadual prestasi kempen, dan semua Leaderboard Projek Zakat memaparkan dan menyusun kedudukan mengikut **100% amaun penuh Zakat yang ditunaikan oleh pembayar** (`SUM(amount_sen)` bagi `site_key = 'muzakki'`).
2. **Paparan Opsyenal Anggaran Wakalah SRAI:**
   - Pada kad ringkasan Zakat dalam Hub (tidak dipaparkan pada halaman awam penyumbang), terdapat suis togol **"Papar Anggaran Wakalah SRAI (`X%`)"**:
     ```text
     Jumlah Kutipan Zakat (100% Resit LZNK) : RM 120,000.00  [Asas Kiraan Prestasi]
     ↳ Anggaran Agihan Wakalah SRAI (50%)   : RM  60,000.00  [Rujukan Dalaman]
     ```
   - Peratusan `wakalah_rate_pct` disimpan dalam `site_configs` (`0` hingga `100`, menyokong perpuluhan seperti `37.5` atau `50`) supaya mudah diselaraskan mengikut ketetapan semasa LZNK bagi kategori ejen `ESA000092`.

---

### 5.3 Mekanisme Kod Pendek Neutral (Anti-Persepsi Ejen / MLM)

1. **Auto-Generate Kod Pendek Neutral:**
   - Apabila pengguna Hub menambah pautan kumpulan/kempen di bawah sesuatu Projek (walaupun nama kumpulan belum muktamad atau ditukar kemudian), sistem menjana kod pendek 4 aksara neutral secara automatik (`<1 huruf bebas><2 digit><1 huruf>`, cth. `k27a`, `m19p`, `s04r`, menggunakan abjad tanpa aksara mengelirukan `0/o/1/l/i`).
   - Nama kumpulan dalam Hub boleh diubah suai pada bila-bila masa tanpa mengubah kod pendek `?s=k27a` yang telah diedarkan di WhatsApp!
2. **Pautan Bersih & Pembersihan Bar Alamat Pelayar (`history.replaceState`):**
   - Pautan yang diedarkan: `https://infaq.danasrai.com/?s=k27a` atau `https://muzakki.my/?s=k27a`.
   - Sebaik sahaja pelayar memuatkan halaman, `/scripts/srai-tracker.js` menyimpan `{ s: 'k27a', utm_*, gclid }` dalam `sessionStorage` dan serta-merta membersihkan bar URL kepada `https://infaq.danasrai.com/` atau `https://muzakki.my/` (kecuali parameter resit `billplz[...]` pada `/terima-kasih`).
3. **Rujukan Borang Neutral di WhatsApp:**
   - Mesej pra-isi WhatsApp hanya menyertakan teks neutral `(Borang Web #K27A)` pada baris terakhir jika sesi mempunyai kod kempen aktif — sifar istilah `Ref`, `Ejen`, atau nama individu.

---

### 5.4 Templat Standard Spreadsheet & Pengendalian Resit Tanpa Rujukan `[Architect Call]`

Memandangkan Team Lead belum mempunyai format kolum *spreadsheet* legasi yang mengikat, Tab 3 Hub menyediakan **Templat Rasmi yang Mudah** serta menyokong **Copy-Paste Terus (`Ctrl+C` → `Ctrl+V` format TSV dari Google Sheets / Excel) dan Muat Naik CSV**:

1. **Susunan Kolum Templat Standard (8 Kolum, 4 Wajib + 4 Opsyenal):**
   `tarikh` *(Wajib: YYYY-MM-DD atau DD/MM/YYYY)* | `tabung` *(Wajib: `infaq` atau `zakat`)* | `saluran` *(Wajib: `bank_islam`, `qr`, `tunai`, `jomzakat`, `amil`, `penyata`)* | `amaun_rm` *(Wajib: cth. `200` atau `1,500.00`)* | `no_rujukan` *(Sangat disyorkan; tulis `AUTO` atau biar kosong jika tunai/tiada pada resit)* | `kod_kempen` *(Opsyenal: cth. `k27a`)* | `nama_paparan` *(Opsyenal: lalai `Hamba Allah`)* | `catatan` *(Opsyenal)*.
   - Butang **"Muat Turun Contoh CSV / Salin Header Google Sheet"** disediakan terus di atas kotak *paste*.
2. **Perlindungan Anti-Duplikasi Dua Lapis:**
   - **Lapis 1 (Mempunyai `no_rujukan` Bank/LZNK):** Disemak terus terhadap `UNIQUE (site_key, reference_no)`. Jika baris yang sama ter-*paste* semula pada minggu berikutnya, Hub menandakan baris tersebut sebagai **"Sudah Direkod (Dilangkau Automatik)"** dalam jadual pratonton sebelum pengguna menekan *Sahkan Import*.
   - **Lapis 2 (Tunai / Tangkapan Skrin Tanpa `no_rujukan`):**
     - Pada Borang Pantas 1 Resit: butang 1-klik **"Jana No. Baucar (`VCH-YYYYMMDD-XXXX`)"**.
     - Pada *Bulk Paste Spreadsheet*: jika `no_rujukan` kosong/`AUTO`, sistem menjana `reference_no` deterministik berasaskan cap jari baris (`AUTO-<tarikh>-<tabung>-<amaun_sen>-<kod_kempen>-<urutan_dlm_fail>`) **DAN** memberi amaran kuning pada pratonton jika sudah wujud rekod dengan `(tarikh, tabung, amaun_sen, kod_kempen)` yang sama dalam pangkalan data, memerlukan pengesahan eksplisit pengguna sebelum disimpan.

---

### 5.5 Peristiwa Funnel (`/api/track`) & Pemuat Tag Iklan Backend

1. **Peristiwa Funnel Pihak Pertama (`POST /api/track`):**
   - Deduplikasi sekali per sesi pelayar (`sessionStorage`) bagi setiap langkah supaya angka peratusan *conversion* tidak herot:
     - **`danasrai.com`:** `page_view` → `select_amount` (`lot_200` / `preset` / `custom`) → `begin_checkout` → `bill_created` (*server-side*) → `paid` (jadual `donations`) | `manual_intent` (`bank_copy` / `qr_open`).
     - **`muzakki.my`:** `page_view` → `calc_engaged` (ikut jenis zakat, *debounced* 1.5s) → `zakat_wajib` (ikut jenis zakat + anggaran zakat dibundar RM10, sifar gaji/PII) → `click_jomzakat` | `click_whatsapp`.
2. **Backend-Managed Ad Tags (Sifar Risiko XSS):**
   - Objek `tracking` disertakan dalam respons `/api/stats` (`danasrai`) dan `/api/config` (`muzakki`).
   - Hanya ID/Label yang melepasi validasi *regex* ketat (`AW-[0-9]{6,14}`, `G-[A-Z0-9]{6,14}`, label `^[A-Za-z0-9_-]{8,32}$`, Meta `^[0-9]{12,18}$`, TikTok `^[A-Z0-9]{14,26}$`) boleh disimpan dalam `tracking_configs`.
   - `/scripts/srai-tracker.js` memuatkan skrip rasmi vendor yang diaktifkan sahaja dan menembak peristiwa *conversion* Google Ads / GA4 / Pixel pada langkah yang sepadan (serta menggantikan tag statik dalam `danasrai/src/layouts/Layout.astro` supaya tiada cetusan berganda).

---

### 5.6 Struktur Antara Muka & Peranan `srai-hub` (`hub.danasrai.com`)

| Tab / Halaman | Fungsi Utama | Akses `marketing` | Akses `admin` |
| :--- | :--- | :---: | :---: |
| **Tab 1: Sales & Funnel** | Kad KPI berasingan **Infaq Pembinaan** vs **Zakat LZNK** (100% kasar + togol anggaran Wakalah), visual *funnel* kedua-dua web, penapis tarikh & penapis mengikut **Projek**, serta prestasi saluran (Google Ads `gclid` vs WhatsApp/Projek). | ✅ (Sifar PII) | ✅ |
| **Tab 2: Projek, Kempen & Leaderboard** | Cipta/urus **Projek** baharu (*Infaq*, *Zakat*, *MyCircle*, dsb.); cipta pautan kumpulan di bawah projek dengan auto kod pendek neutral (`?s=xxxx`) + muat turun QR + salin teks WhatsApp; lihat **Live Leaderboard mengikut Projek** & salin pautan baca-sahaja `/share/leaderboard?t=...` bagi setiap projek. | ✅ | ✅ |
| **Tab 3: Kutipan Manual & Paste Sheet** | Borang pantas 1 resit + kotak **Copy-Paste TSV/CSV Templat Standard** dengan jadual pratonton anti-duplikasi, ikat ke Projek/Kempen, dan fungsi batal kelompok import sendiri (*undo batch*). | ✅ | ✅ (+ padam rekod & muat turun CSV) |
| **Tab 4: Backend Ads Tag & Kawalan Web** | Urus ID/Label Google Ads, GA4, Meta/TikTok toggle; kemas kini Banner atas & teks *urgency* kedua-dua web; kadar zakat & `% Wakalah` `muzakki.my` (berkuat kuasa ≤ 15 saat). | ✅ *(kecuali baki pembukaan)* | ✅ *(termasuk `base_collected_rm`)* |
| **Tab 5: Resit Penderma & Pengguna Hub** | Carian transaksi Billplz mengikut telefon/nama/ID bil, *re-sync* status Billplz API, pautan hantar semula resit WhatsApp, paparan niat wakaf/arwah, serta urus senarai emel & peranan `hub_users`. | ❌ (`403`) | ✅ |
| **Awam Bertoken: `/share/leaderboard?t=...`** | Halaman *mobile-first* baca-sahaja khusus untuk satu Projek (dikecualikan OTP Cloudflare Access, dilindungi token SHA-256 yang boleh diputar/dimatikan). Jika projek jenis `both_separated`, papar tab berasingan *Infaq* & *Zakat (100%)* tanpa PII penderma. | 🌐 Awam Bertoken | 🌐 Awam Bertoken |

---

## 6. What Is Left to the Builder

1. Pemilihan huruf kod pendek neutral (4–6 aksara `a-z0-9` tanpa aksara mengelirukan dan tanpa perkataan tidak sesuai) dengan cubaan semula automatik jika berlaku pertembungan dalam `campaigns`.
2. Penjanaan kod QR SVG/PNG 100% di sisi klien/pelayan sendiri tanpa API pihak ketiga luaran.
3. Perincian UI komponen jadual, penapis tarikh (*Hari Ini, 7 Hari, 30 Hari, Sepanjang Projek, Custom*), dan susun atur cetak/kongsi mudah alih bagi `/share/leaderboard`.
4. Susunan fasa kerja dalam *Implementation Plan* (migrasi D1 & *seeding* → kemas kini `danasrai` & `muzakki` → pembinaan `srai-hub` → ujian automatik menyeluruh).
