import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_CONFIG } from '../src/lib/config.ts';
import {
  buildWhatsAppSummaryUrl,
  calculateEmasPerak,
  calculateFidyah,
  calculateFitrah,
  calculateKwsp,
  calculatePadi,
  calculatePendapatan,
  calculatePerniagaan,
  calculateSaham,
  calculateSimpanan,
  calculateTernakan,
} from '../src/lib/zakat-calculator.ts';

describe('LZNK Kedah Zakat Calculators (All 10 Types)', () => {
  it('1. Zakat Pendapatan - dengan tolakan Had Kifayah LZNK', () => {
    const res = calculatePendapatan(
      {
        kaedah: 'dengan-tolakan',
        gajiTahunan: 72000,
        elaunBonusTahunan: 8000,
        pendapatanLainTahunan: 0,
        bilIsteri: 1,
        bilAnak: 2,
        carumanKwspTahunan: 7920,
        simpananTabungHajiTahunan: 1200,
        tolakanLain: 0,
      },
      DEFAULT_CONFIG,
    );
    assert.equal(res.layak, true);
    assert.equal(res.asasKiraan, 52880);
    assert.equal(res.jumlahZakat, 1322);
    assert.equal(res.anggaranBulanan, 110.17);
  });

  it('1b. Zakat Pendapatan - bawah nisab tidak wajib', () => {
    const res = calculatePendapatan(
      {
        kaedah: 'tanpa-tolakan',
        gajiTahunan: 24000,
        elaunBonusTahunan: 0,
        pendapatanLainTahunan: 0,
        bilIsteri: 0,
        bilAnak: 0,
        carumanKwspTahunan: 0,
        simpananTabungHajiTahunan: 0,
        tolakanLain: 0,
      },
      DEFAULT_CONFIG,
    );
    assert.equal(res.layak, false);
    assert.equal(res.jumlahZakat, 0);
  });

  it('2. Zakat Wang Simpanan - tolak faedah konvensional', () => {
    const res = calculateSimpanan(
      { bakiTerendahBank: 40500, bakiSimpananLain: 0, faedahKonvensional: 500 },
      DEFAULT_CONFIG,
    );
    assert.equal(res.layak, true);
    assert.equal(res.asasKiraan, 40000);
    assert.equal(res.jumlahZakat, 1000);
  });

  it('3. Zakat Emas & Perak - Uruf Emas Perhiasan Kedah 200g', () => {
    const res = calculateEmasPerak(
      {
        beratEmasSimpananGram: 0,
        beratEmasPerhiasanGram: 250,
        beratPerakGram: 0,
        hargaEmasGramOverride: 400,
      },
      DEFAULT_CONFIG,
    );
    assert.equal(res.layak, true);
    assert.equal(res.jumlahZakat, 500);

    const belowUruf = calculateEmasPerak(
      {
        beratEmasSimpananGram: 0,
        beratEmasPerhiasanGram: 180,
        beratPerakGram: 0,
        hargaEmasGramOverride: 400,
      },
      DEFAULT_CONFIG,
    );
    assert.equal(belowUruf.layak, false);
    assert.equal(belowUruf.jumlahZakat, 0);
  });

  it('4. Zakat Perniagaan - Kaedah Modal Kerja dengan pemilikan Muslim 80%', () => {
    const res = calculatePerniagaan(
      {
        kaedah: 'modal-kerja',
        asetAtauHasil: 200000,
        liabilitiAtauBelanja: 100000,
        pelarasanBersih: 0,
        peratusPemilikanMuslim: 80,
      },
      DEFAULT_CONFIG,
    );
    assert.equal(res.layak, true);
    assert.equal(res.jumlahZakat, 2000);
  });

  it('5. Zakat KWSP - Pengeluaran serta-merta & Akaun 3', () => {
    const withdrawal = calculateKwsp(
      { jenis: 'pengeluaran', jumlahRm: 10000, cukupNisabAtauGabung: true },
      DEFAULT_CONFIG,
    );
    assert.equal(withdrawal.layak, true);
    assert.equal(withdrawal.jumlahZakat, 250);

    const acc3Below = calculateKwsp(
      { jenis: 'akaun-3', jumlahRm: 10000, cukupNisabAtauGabung: true },
      DEFAULT_CONFIG,
    );
    assert.equal(acc3Below.layak, false);
  });

  it('6. Zakat Saham - Trading dengan dividen & kos brokerage', () => {
    const res = calculateSaham(
      {
        kaedah: 'trading',
        nilaiPeganganRm: 50000,
        dividenPatuhSyariahRm: 2500,
        kosBrokerageRm: 500,
      },
      DEFAULT_CONFIG,
    );
    assert.equal(res.layak, true);
    assert.equal(res.jumlahZakat, 1300);
  });

  it('7. Zakat Padi Kedah - Nisab 1,306 kg & kadar pengairan 5%', () => {
    const res = calculatePadi(
      { beratBersihKg: 4000, hargaPerTanRm: 1500, kadarPengairan: 0.05 },
      DEFAULT_CONFIG,
    );
    assert.equal(res.layak, true);
    assert.equal(res.jumlahZakat, 300);

    const below = calculatePadi(
      { beratBersihKg: 1200, hargaPerTanRm: 1500, kadarPengairan: 0.1 },
      DEFAULT_CONFIG,
    );
    assert.equal(below.layak, false);
    assert.equal(below.jumlahZakat, 0);
  });

  it('8. Zakat Ternakan - Kambing & Lembu mengikut jadual fiqh', () => {
    const goat = calculateTernakan({
      jenis: 'kambing',
      bilanganEkor: 125,
      anggaranHargaSeekorRm: 900,
    });
    assert.equal(goat.layak, true);
    assert.equal(goat.jumlahZakat, 1800);

    const cow = calculateTernakan({
      jenis: 'lembu',
      bilanganEkor: 75,
      anggaranHargaSeekorRm: 4000,
    });
    assert.equal(cow.layak, true);
    assert.match(cow.notaStatus, /1 ekor Tabi'/);
    assert.match(cow.notaStatus, /1 ekor Musinnah/);
    assert.equal(cow.jumlahZakat, 8000);
  });

  it('9. Zakat Fitrah Kedah', () => {
    const res = calculateFitrah({ kadarSeorang: 15, bilanganTanggungan: 5 });
    assert.equal(res.layak, true);
    assert.equal(res.jumlahZakat, 75);
  });

  it('10. Fidyah Puasa Kedah - dengan dan tanpa gandaan tahun', () => {
    const doubled = calculateFidyah({
      bilanganHari: 7,
      kadarSehari: 2,
      gandaanTahunAktif: true,
      bilanganTahunTertunggak: 3,
    });
    assert.equal(doubled.jumlahZakat, 42);

    const single = calculateFidyah({
      bilanganHari: 7,
      kadarSehari: 2,
      gandaanTahunAktif: false,
      bilanganTahunTertunggak: 5,
    });
    assert.equal(single.jumlahZakat, 14);
  });

  it('WhatsApp Summary URL encodes cleanly with phone 60166665073', () => {
    const url = buildWhatsAppSummaryUrl('60166665073', [
      { id: 'pendapatan', nama: 'Zakat Pendapatan', jumlahZakat: 1200, ringkasan: 'Tahunan' },
    ]);
    assert.ok(url.startsWith('https://wa.me/60166665073?text='));
    const decoded = decodeURIComponent(url);
    assert.match(decoded, /Zakat Pendapatan/);
    assert.match(decoded, /1,200\.00/);
  });
});
