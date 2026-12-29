import type { ZakatConfig } from './config';

export const ZAKAT_RATE = 0.025;
export const NISAB_EMAS_GRAM = 85;
export const NISAB_PERAK_GRAM = 595;

export interface ZakatResult {
  id: string;
  nama: string;
  layak: boolean;
  jumlahZakat: number;
  anggaranBulanan?: number;
  asasKiraan: number;
  notaStatus: string;
  butiran: string[];
}

function clampNonNegative(val: number): number {
  if (!Number.isFinite(val) || val < 0) return 0;
  return val;
}

function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function formatRM(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `RM ${safe.toLocaleString('ms-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** 1. Zakat Pendapatan (Kaedah A: Tanpa Tolakan, Kaedah B: Dengan Tolakan Had Kifayah LZNK) */
export interface PendapatanInput {
  kaedah: 'tanpa-tolakan' | 'dengan-tolakan';
  gajiTahunan: number;
  elaunBonusTahunan: number;
  pendapatanLainTahunan: number;
  bilIsteri: number;
  bilAnak: number;
  carumanKwspTahunan: number;
  simpananTabungHajiTahunan: number;
  tolakanLain: number;
}

export function calculatePendapatan(
  input: PendapatanInput,
  config: ZakatConfig,
): ZakatResult {
  const kasar =
    clampNonNegative(input.gajiTahunan) +
    clampNonNegative(input.elaunBonusTahunan) +
    clampNonNegative(input.pendapatanLainTahunan);

  let jumlahTolakan = 0;
  const butiran: string[] = [`Pendapatan kasar setahun: ${formatRM(kasar)}`];

  if (input.kaedah === 'dengan-tolakan') {
    const diri = config.had_kifayah_diri;
    const isteri = Math.min(4, Math.floor(clampNonNegative(input.bilIsteri))) * config.had_kifayah_isteri;
    const anak = Math.floor(clampNonNegative(input.bilAnak)) * config.had_kifayah_anak;
    const kwsp = clampNonNegative(input.carumanKwspTahunan);
    const th = clampNonNegative(input.simpananTabungHajiTahunan);
    const lain = clampNonNegative(input.tolakanLain);

    jumlahTolakan = diri + isteri + anak + kwsp + th + lain;
    butiran.push(`Jumlah tolakan Had Kifayah LZNK: ${formatRM(jumlahTolakan)}`);
  } else {
    butiran.push('Kaedah: Tanpa Tolakan (2.5% atas pendapatan kasar)');
  }

  const bersih = Math.max(0, kasar - jumlahTolakan);
  const layak = bersih >= config.nisab_emas_rm;
  const zakatTahunan = layak ? round2(bersih * ZAKAT_RATE) : 0;
  const bulanan = layak ? round2(zakatTahunan / 12) : 0;

  butiran.push(`Pendapatan layak dizakat: ${formatRM(bersih)}`);
  butiran.push(`Nisab semasa LZNK: ${formatRM(config.nisab_emas_rm)}`);

  return {
    id: 'pendapatan',
    nama: 'Zakat Pendapatan',
    layak,
    jumlahZakat: zakatTahunan,
    anggaranBulanan: bulanan,
    asasKiraan: round2(bersih),
    notaStatus: layak
      ? `Wajib Zakat — melepasi nisab (${formatRM(config.nisab_emas_rm)}). Anggaran bulanan: ${formatRM(bulanan)}/bulan.`
      : `Belum Wajib Zakat — pendapatan bersih di bawah kadar nisab (${formatRM(config.nisab_emas_rm)}).`,
    butiran,
  };
}

/** 2. Zakat Wang Simpanan (Baki terendah setahun LZNK) */
export interface SimpananInput {
  bakiTerendahBank: number;
  bakiSimpananLain: number;
  faedahKonvensional: number;
}

export function calculateSimpanan(
  input: SimpananInput,
  config: ZakatConfig,
): ZakatResult {
  const jumlah =
    clampNonNegative(input.bakiTerendahBank) +
    clampNonNegative(input.bakiSimpananLain);
  const faedah = clampNonNegative(input.faedahKonvensional);
  const bersih = Math.max(0, jumlah - faedah);
  const layak = bersih >= config.nisab_emas_rm;
  const zakat = layak ? round2(bersih * ZAKAT_RATE) : 0;

  const butiran = [
    `Jumlah baki terendah setahun: ${formatRM(jumlah)}`,
    ...(faedah > 0 ? [`Tolak faedah konvensional (tidak patuh syariah): ${formatRM(faedah)}`] : []),
    `Baki bersih layak taksir: ${formatRM(bersih)}`,
    `Nisab semasa LZNK: ${formatRM(config.nisab_emas_rm)}`,
  ];

  return {
    id: 'simpanan',
    nama: 'Zakat Wang Simpanan',
    layak,
    jumlahZakat: zakat,
    asasKiraan: round2(bersih),
    notaStatus: layak
      ? `Wajib Zakat — baki terendah setahun mencapai/melebihi nisab (${formatRM(config.nisab_emas_rm)}).`
      : `Belum Wajib Zakat — baki terendah di bawah paras nisab (${formatRM(config.nisab_emas_rm)}).`,
    butiran,
  };
}

/** 3. Zakat Emas & Perak (Simpanan 85g, Perhiasan Uruf Kedah 200g, Perak 595g) */
export interface EmasPerakInput {
  beratEmasSimpananGram: number;
  beratEmasPerhiasanGram: number;
  beratPerakGram: number;
  hargaEmasGramOverride?: number;
  hargaPerakGramOverride?: number;
}

export function calculateEmasPerak(
  input: EmasPerakInput,
  config: ZakatConfig,
): ZakatResult {
  const hargaEmas =
    input.hargaEmasGramOverride && input.hargaEmasGramOverride > 0
      ? input.hargaEmasGramOverride
      : config.harga_emas_gram;
  const hargaPerak =
    input.hargaPerakGramOverride && input.hargaPerakGramOverride > 0
      ? input.hargaPerakGramOverride
      : config.harga_perak_gram;

  const simpananGram = clampNonNegative(input.beratEmasSimpananGram);
  const perhiasanGram = clampNonNegative(input.beratEmasPerhiasanGram);
  const perakGram = clampNonNegative(input.beratPerakGram);

  const nilaiSimpananLayak = simpananGram >= NISAB_EMAS_GRAM ? simpananGram * hargaEmas : 0;
  const lebihanPerhiasanGram = Math.max(0, perhiasanGram - config.uruf_emas_gram);
  const nilaiPerhiasanLayak = lebihanPerhiasanGram > 0 ? lebihanPerhiasanGram * hargaEmas : 0;
  const nilaiPerakLayak = perakGram >= NISAB_PERAK_GRAM ? perakGram * hargaPerak : 0;

  const asas = nilaiSimpananLayak + nilaiPerhiasanLayak + nilaiPerakLayak;
  const layak = asas > 0;
  const zakat = layak ? round2(asas * ZAKAT_RATE) : 0;

  const butiran: string[] = [];
  if (simpananGram > 0) {
    butiran.push(
      simpananGram >= NISAB_EMAS_GRAM
        ? `Emas Simpanan (${simpananGram}g ≥ 85g): ${formatRM(round2(nilaiSimpananLayak * ZAKAT_RATE))}`
        : `Emas Simpanan (${simpananGram}g < nisab 85g): RM 0.00`,
    );
  }
  if (perhiasanGram > 0) {
    butiran.push(
      lebihanPerhiasanGram > 0
        ? `Emas Perhiasan (${perhiasanGram}g; lebihan ${round2(lebihanPerhiasanGram)}g melebihi uruf Kedah ${config.uruf_emas_gram}g): ${formatRM(round2(nilaiPerhiasanLayak * ZAKAT_RATE))}`
        : `Emas Perhiasan (${perhiasanGram}g ≤ uruf Kedah ${config.uruf_emas_gram}g): RM 0.00`,
    );
  }
  if (perakGram > 0) {
    butiran.push(
      perakGram >= NISAB_PERAK_GRAM
        ? `Perak (${perakGram}g ≥ 595g): ${formatRM(round2(nilaiPerakLayak * ZAKAT_RATE))}`
        : `Perak (${perakGram}g < nisab 595g): RM 0.00`,
    );
  }
  if (butiran.length === 0) {
    butiran.push(`Harga rujukan: Emas ${formatRM(hargaEmas)}/g • Perak ${formatRM(hargaPerak)}/g • Uruf Kedah ${config.uruf_emas_gram}g`);
  }

  return {
    id: 'emas',
    nama: 'Zakat Emas & Perak',
    layak,
    jumlahZakat: zakat,
    asasKiraan: round2(asas),
    notaStatus: layak
      ? 'Wajib Zakat — pegangan emas/perak mencapai nisab atau melebihi uruf Kedah.'
      : `Belum Wajib Zakat — di bawah nisab (85g emas simpanan / ${config.uruf_emas_gram}g uruf emas perhiasan Kedah / 595g perak).`,
    butiran,
  };
}

/** 4. Zakat Perniagaan (Modal Kerja atau Untung Rugi) */
export interface PerniagaanInput {
  kaedah: 'modal-kerja' | 'untung-rugi';
  asetAtauHasil: number;
  liabilitiAtauBelanja: number;
  pelarasanBersih: number;
  peratusPemilikanMuslim: number;
}

export function calculatePerniagaan(
  input: PerniagaanInput,
  config: ZakatConfig,
): ZakatResult {
  const positif = clampNonNegative(input.asetAtauHasil);
  const negatif = clampNonNegative(input.liabilitiAtauBelanja);
  const pelarasan = Number.isFinite(input.pelarasanBersih) ? input.pelarasanBersih : 0;
  const peratus = Math.min(100, Math.max(0, clampNonNegative(input.peratusPemilikanMuslim)));

  const bersihSebelumMilikan = Math.max(0, positif - negatif + pelarasan);
  const asas = bersihSebelumMilikan * (peratus / 100);
  const layak = asas >= config.nisab_emas_rm;
  const zakat = layak ? round2(asas * ZAKAT_RATE) : 0;

  const labelKaedah =
    input.kaedah === 'modal-kerja'
      ? 'Kaedah Modal Kerja (Aset Semasa - Liabiliti Semasa)'
      : 'Kaedah Untung Rugi (Hasil Jualan - Kos Belanja)';

  return {
    id: 'perniagaan',
    nama: 'Zakat Perniagaan',
    layak,
    jumlahZakat: zakat,
    asasKiraan: round2(asas),
    notaStatus: layak
      ? `Wajib Zakat — modal/untung bersih milikan Muslim mencapai nisab (${formatRM(config.nisab_emas_rm)}).`
      : `Belum Wajib Zakat — nilai bersih di bawah paras nisab (${formatRM(config.nisab_emas_rm)}).`,
    butiran: [
      labelKaedah,
      `Nilai bersih (bahagian Muslim ${peratus}%): ${formatRM(round2(asas))}`,
      `Nisab semasa LZNK: ${formatRM(config.nisab_emas_rm)}`,
    ],
  };
}

/** 5. Zakat KWSP (Pengeluaran Akaun 1/2/Penuh atau Akaun 3 Fleksibel) */
export interface KwspInput {
  jenis: 'pengeluaran' | 'akaun-3';
  jumlahRm: number;
  cukupNisabAtauGabung: boolean;
}

export function calculateKwsp(
  input: KwspInput,
  config: ZakatConfig,
): ZakatResult {
  const jumlah = clampNonNegative(input.jumlahRm);

  if (input.jenis === 'pengeluaran') {
    const layak = jumlah > 0 && (jumlah >= config.nisab_emas_rm || input.cukupNisabAtauGabung);
    const zakat = layak ? round2(jumlah * ZAKAT_RATE) : 0;
    return {
      id: 'kwsp',
      nama: 'Zakat KWSP',
      layak,
      jumlahZakat: zakat,
      asasKiraan: round2(jumlah),
      notaStatus: layak
        ? 'Wajib Zakat — pengeluaran KWSP wajib dizakatkan 2.5% sejurus dikeluarkan tanpa menunggu haul setahun.'
        : `Belum Wajib Zakat — jumlah di bawah nisab (${formatRM(config.nisab_emas_rm)}) tanpa gabungan harta lain.`,
      butiran: [
        'Kategori: Pengeluaran KWSP (Akaun 1 / 2 / Bersara)',
        `Jumlah dikeluarkan: ${formatRM(jumlah)}`,
        'Kadar zakat: 2.5% serta-merta (tanpa tunggu haul)',
      ],
    };
  }

  const layak = jumlah >= config.nisab_emas_rm;
  const zakat = layak ? round2(jumlah * ZAKAT_RATE) : 0;
  return {
    id: 'kwsp',
    nama: 'Zakat KWSP (Akaun 3)',
    layak,
    jumlahZakat: zakat,
    asasKiraan: round2(jumlah),
    notaStatus: layak
      ? `Wajib Zakat — baki terendah Akaun 3 Fleksibel cukup haul & mencapai nisab (${formatRM(config.nisab_emas_rm)}).`
      : `Belum Wajib Zakat — baki Akaun 3 di bawah nisab (${formatRM(config.nisab_emas_rm)}).`,
    butiran: [
      'Kategori: KWSP Akaun 3 Fleksibel (mengikut syarat wang simpanan)',
      `Baki terendah setahun: ${formatRM(jumlah)}`,
      `Nisab semasa LZNK: ${formatRM(config.nisab_emas_rm)}`,
    ],
  };
}

/** 6. Zakat Saham & Pelaburan (Simpanan / Dividen vs Trading) */
export interface SahamInput {
  kaedah: 'simpanan' | 'trading';
  nilaiPeganganRm: number;
  dividenPatuhSyariahRm: number;
  kosBrokerageRm: number;
}

export function calculateSaham(
  input: SahamInput,
  config: ZakatConfig,
): ZakatResult {
  const pegangan = clampNonNegative(input.nilaiPeganganRm);
  const dividen = clampNonNegative(input.dividenPatuhSyariahRm);
  const kos = clampNonNegative(input.kosBrokerageRm);

  const bersih = Math.max(0, pegangan + dividen - kos);
  const layak = bersih >= config.nisab_emas_rm;
  const zakat = layak ? round2(bersih * ZAKAT_RATE) : 0;

  return {
    id: 'saham',
    nama: 'Zakat Saham & Pelaburan',
    layak,
    jumlahZakat: zakat,
    asasKiraan: round2(bersih),
    notaStatus: layak
      ? `Wajib Zakat — jumlah pelaburan patuh syariah mencapai nisab (${formatRM(config.nisab_emas_rm)}).`
      : `Belum Wajib Zakat — jumlah pelaburan di bawah nisab (${formatRM(config.nisab_emas_rm)}).`,
    butiran: [
      input.kaedah === 'simpanan'
        ? 'Kaedah: Pegangan Jangka Panjang (nilai terendah setahun + dividen)'
        : 'Kaedah: Jual Beli / Trading (nilai pasaran pada tarikh haul + dividen)',
      `Nilai bersih layak taksir: ${formatRM(bersih)}`,
      `Nisab semasa LZNK: ${formatRM(config.nisab_emas_rm)}`,
    ],
  };
}

/** 7. Zakat Padi / Pertanian (Nisab Kedah 1,306 kg; 5% / 7.5% / 10%) */
export interface PadiInput {
  beratBersihKg: number;
  hargaPerTanRm: number;
  kadarPengairan: 0.05 | 0.075 | 0.1;
}

export function calculatePadi(
  input: PadiInput,
  config: ZakatConfig,
): ZakatResult {
  const beratKg = clampNonNegative(input.beratBersihKg);
  const hargaPerTan = clampNonNegative(input.hargaPerTanRm);
  const kadar = [0.05, 0.075, 0.1].includes(input.kadarPengairan)
    ? input.kadarPengairan
    : 0.05;

  const nilaiHasilRm = (beratKg / 1000) * hargaPerTan;
  const layak = beratKg >= config.nisab_padi_kg;
  const beratZakatKg = layak ? round2(beratKg * kadar) : 0;
  const zakatRm = layak ? round2(nilaiHasilRm * kadar) : 0;

  const labelPengairan =
    kadar === 0.1
      ? '10% (Air hujan / pengairan semulajadi)'
      : kadar === 0.075
        ? '7.5% (Gabungan semulajadi & berbayar)'
        : '5% (Pengairan jentera / skema MADA berbayar)';

  return {
    id: 'padi',
    nama: 'Zakat Padi',
    layak,
    jumlahZakat: zakatRm,
    asasKiraan: round2(nilaiHasilRm),
    notaStatus: layak
      ? `Wajib Zakat — berat hasil mencapai nisab padi Kedah (${config.nisab_padi_kg.toLocaleString('ms-MY')} kg). Wajib: ${beratZakatKg.toLocaleString('ms-MY')} kg atau ${formatRM(zakatRm)}.`
      : `Belum Wajib Zakat — berat bersih hasil di bawah nisab padi Kedah (${config.nisab_padi_kg.toLocaleString('ms-MY')} kg).`,
    butiran: [
      `Berat bersih tuaian: ${beratKg.toLocaleString('ms-MY')} kg (Nisab: ${config.nisab_padi_kg.toLocaleString('ms-MY')} kg)`,
      `Kadar pengairan: ${labelPengairan}`,
      `Nilai hasil (@ ${formatRM(hargaPerTan)}/tan): ${formatRM(round2(nilaiHasilRm))}`,
    ],
  };
}

/** 8. Zakat Ternakan (Kambing/Biri-biri & Lembu/Kerbau) */
export interface TernakanInput {
  jenis: 'kambing' | 'lembu';
  bilanganEkor: number;
  anggaranHargaSeekorRm: number;
}

export function calculateTernakan(input: TernakanInput): ZakatResult {
  const bil = Math.floor(clampNonNegative(input.bilanganEkor));
  const hargaSeekor = clampNonNegative(input.anggaranHargaSeekorRm);

  if (input.jenis === 'kambing') {
    let ekorWajib = 0;
    if (bil >= 40 && bil <= 120) ekorWajib = 1;
    else if (bil >= 121 && bil <= 200) ekorWajib = 2;
    else if (bil >= 201 && bil <= 399) ekorWajib = 3;
    else if (bil >= 400) ekorWajib = Math.floor(bil / 100);

    const layak = ekorWajib > 0;
    const anggaranRm = layak ? round2(ekorWajib * hargaSeekor) : 0;

    return {
      id: 'ternakan',
      nama: 'Zakat Ternakan (Kambing / Biri-biri)',
      layak,
      jumlahZakat: anggaranRm,
      asasKiraan: bil,
      notaStatus: layak
        ? `Wajib Zakat: ${ekorWajib} ekor kambing (2 tahun) atau biri-biri (1 tahun) — anggaran nilai tunai ${formatRM(anggaranRm)}.`
        : 'Belum Wajib Zakat — nisab minimum kambing/biri-biri ialah 40 ekor (cukup haul & dipelihara secara lepas/ragut).',
      butiran: [
        `Bilangan ternakan: ${bil} ekor (Nisab minimum: 40 ekor)`,
        `Kadar wajib: ${ekorWajib} ekor`,
        `Anggaran harga seekor: ${formatRM(hargaSeekor)}`,
      ],
    };
  }

  // Lembu / Kerbau (Fiqh table: 30 = 1 Tabi', 40 = 1 Musinnah)
  let tabi = 0;
  let musinnah = 0;

  if (bil >= 30 && bil <= 39) {
    tabi = 1;
  } else if (bil >= 40 && bil <= 59) {
    musinnah = 1;
  } else if (bil >= 60 && bil <= 69) {
    tabi = 2;
  } else if (bil >= 70 && bil <= 79) {
    tabi = 1;
    musinnah = 1;
  } else if (bil >= 80 && bil <= 89) {
    musinnah = 2;
  } else if (bil >= 90 && bil <= 99) {
    tabi = 3;
  } else if (bil >= 100 && bil <= 109) {
    tabi = 2;
    musinnah = 1;
  } else if (bil >= 110 && bil <= 119) {
    tabi = 1;
    musinnah = 2;
  } else if (bil >= 120) {
    // Maximize coverage using multiples of 40 (Musinnah) and 30 (Tabi') minimizing remainder
    let bestRemainder = bil;
    for (let m = Math.floor(bil / 40); m >= 0; m--) {
      const remAfterM = bil - m * 40;
      const t = Math.floor(remAfterM / 30);
      const rem = remAfterM - t * 30;
      if (rem < bestRemainder) {
        bestRemainder = rem;
        musinnah = m;
        tabi = t;
      }
      if (bestRemainder === 0) break;
    }
  }

  const totalEkor = tabi + musinnah;
  const layak = totalEkor > 0;
  const anggaranRm = layak ? round2(totalEkor * hargaSeekor) : 0;

  const parts: string[] = [];
  if (tabi > 0) parts.push(`${tabi} ekor Tabi' (1 tahun)`);
  if (musinnah > 0) parts.push(`${musinnah} ekor Musinnah (2 tahun)`);
  const teksHaiwan = parts.length > 0 ? parts.join(' + ') : '0 ekor';

  return {
    id: 'ternakan',
    nama: 'Zakat Ternakan (Lembu / Kerbau)',
    layak,
    jumlahZakat: anggaranRm,
    asasKiraan: bil,
    notaStatus: layak
      ? `Wajib Zakat: ${teksHaiwan} — anggaran nilai tunai ${formatRM(anggaranRm)}.`
      : 'Belum Wajib Zakat — nisab minimum lembu/kerbau ialah 30 ekor (cukup haul).',
    butiran: [
      `Bilangan ternakan: ${bil} ekor (Nisab minimum: 30 ekor)`,
      `Kadar wajib: ${teksHaiwan}`,
      `Anggaran harga purata seekor: ${formatRM(hargaSeekor)}`,
    ],
  };
}

/** 9. Zakat Fitrah (Kadar rasmi Kedah) */
export interface FitrahInput {
  kadarSeorang: number;
  bilanganTanggungan: number;
}

export function calculateFitrah(input: FitrahInput): ZakatResult {
  const kadar = clampNonNegative(input.kadarSeorang);
  const bil = Math.floor(clampNonNegative(input.bilanganTanggungan));
  const jumlah = round2(kadar * bil);
  const layak = bil > 0 && kadar > 0;

  return {
    id: 'fitrah',
    nama: 'Zakat Fitrah',
    layak,
    jumlahZakat: jumlah,
    asasKiraan: bil,
    notaStatus: layak
      ? `Jumlah Zakat Fitrah untuk ${bil} orang pada kadar ${formatRM(kadar)}/seorang.`
      : 'Sila masukkan bilangan tanggungan (termasuk diri sendiri).',
    butiran: [
      `Kadar dipilih: ${formatRM(kadar)} / seorang`,
      `Bilangan tanggungan: ${bil} orang`,
    ],
  };
}

/** 10. Fidyah Puasa (Kadar Kedah dengan pilihan gandaan tahun tertunggak) */
export interface FidyahInput {
  bilanganHari: number;
  kadarSehari: number;
  gandaanTahunAktif: boolean;
  bilanganTahunTertunggak: number;
}

export function calculateFidyah(input: FidyahInput): ZakatResult {
  const hari = Math.floor(clampNonNegative(input.bilanganHari));
  const kadar = clampNonNegative(input.kadarSehari);
  const tahun = input.gandaanTahunAktif
    ? Math.max(1, Math.floor(clampNonNegative(input.bilanganTahunTertunggak)))
    : 1;

  const jumlah = round2(hari * kadar * tahun);
  const layak = hari > 0 && kadar > 0;

  return {
    id: 'fidyah',
    nama: 'Fidyah Puasa',
    layak,
    jumlahZakat: jumlah,
    asasKiraan: hari,
    notaStatus: layak
      ? `Jumlah Fidyah bagi ${hari} hari puasa${input.gandaanTahunAktif && tahun > 1 ? ` (× ${tahun} tahun gandaan)` : ''}.`
      : 'Sila masukkan bilangan hari puasa yang ditinggalkan.',
    butiran: [
      `Bilangan hari: ${hari} hari`,
      `Kadar fidyah Kedah: ${formatRM(kadar)} / hari`,
      input.gandaanTahunAktif
        ? `Gandaan tahun tertunggak: ${tahun} tahun`
        : 'Gandaan tahun: Tidak dikenakan (uzur kekal / hamil-menyusu / tahun semasa)',
    ],
  };
}

export interface SummaryItem {
  id: string;
  nama: string;
  jumlahZakat: number;
  ringkasan: string;
}

export function buildWhatsAppSummaryUrl(
  whatsappPhone: string,
  items: SummaryItem[],
  campaignCode?: string,
): string {
  const safePhone = whatsappPhone.replace(/[^\d]/g, '') || '60166665073';
  const total = round2(items.reduce((acc, item) => acc + clampNonNegative(item.jumlahZakat), 0));

  const lines = [
    'Assalamualaikum Tuan Amil SRAI Kulim (Muzakki.my),',
    '',
    'Saya telah membuat anggaran kiraan zakat melalui kalkulator muzakki.my:',
    ...items.map(
      (item, idx) =>
        `${idx + 1}. ${item.nama}: ${formatRM(item.jumlahZakat)}${item.ringkasan ? ` (${item.ringkasan})` : ''}`,
    ),
    '',
    `Jumlah Keseluruhan: ${formatRM(total)}`,
    '',
    'Mohon panduan / pengesahan untuk saya sempurnakan bayaran zakat ini. Terima kasih.',
  ];

  const trimmedCode = typeof campaignCode === 'string' ? campaignCode.trim().toLowerCase() : '';
  if (/^[a-z0-9]{3,12}$/.test(trimmedCode)) {
    lines.push(`(Borang Web #${trimmedCode.toUpperCase()})`);
  }

  return `https://wa.me/${safePhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}
