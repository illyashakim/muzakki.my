import type { TrackingPublicConfig } from '../lib/marketing';
import {
  getActiveCampaignCode,
  initTrackingFromApi,
  trackZakatEvent,
} from './srai-tracker';
import {
  DEFAULT_CONFIG,
  isAllowedBayarUrl,
  isAllowedWhatsAppUrl,
  isValidMalaysiaPhone,
  type ZakatConfig,
} from '../lib/config';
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
  formatRM,
  type SummaryItem,
  type ZakatResult,
} from '../lib/zakat-calculator';

type CalcTab =
  | 'pendapatan'
  | 'simpanan'
  | 'emas'
  | 'perniagaan'
  | 'kwsp'
  | 'saham'
  | 'padi'
  | 'ternakan'
  | 'fitrah'
  | 'fidyah';

let activeConfig: ZakatConfig = { ...DEFAULT_CONFIG };
let activeTab: CalcTab = 'pendapatan';
let pendapatanMode: 'dengan-tolakan' | 'tanpa-tolakan' = 'dengan-tolakan';
let niagaMode: 'modal-kerja' | 'untung-rugi' = 'modal-kerja';
let kwspMode: 'pengeluaran' | 'akaun-3' = 'pengeluaran';
let sahamMode: 'simpanan' | 'trading' = 'simpanan';
let ternakMode: 'kambing' | 'lembu' = 'kambing';

let latestResult: ZakatResult | null = null;
const summaryCart: SummaryItem[] = [];

function getNum(id: string): number {
  const el = document.getElementById(id) as HTMLInputElement | null;
  if (!el) return 0;
  const parsed = Number(el.value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getChecked(id: string): boolean {
  const el = document.getElementById(id) as HTMLInputElement | null;
  return Boolean(el?.checked);
}

function getSelectValue(id: string): string {
  const el = document.getElementById(id) as HTMLSelectElement | null;
  return el?.value ?? '';
}

function setTextByAttr(attr: string, value: string): void {
  document.querySelectorAll(`[data-config="${attr}"]`).forEach((el) => {
    el.textContent = value;
  });
}

function applyConfigToPage(cfg: ZakatConfig): void {
  activeConfig = cfg;

  const banner = document.getElementById('announcement-bar');
  if (banner) {
    banner.classList.toggle('hidden', !cfg.banner_aktif);
  }

  setTextByAttr('banner_teks', cfg.banner_teks);
  setTextByAttr('tarikh_kemaskini', cfg.tarikh_kemaskini);
  setTextByAttr('nisab_emas_rm_fmt', formatRM(cfg.nisab_emas_rm));
  setTextByAttr('harga_emas_gram_fmt', formatRM(cfg.harga_emas_gram));
  setTextByAttr('uruf_emas_gram', String(cfg.uruf_emas_gram));
  setTextByAttr('nisab_padi_kg', cfg.nisab_padi_kg.toLocaleString('ms-MY'));
  setTextByAttr('had_kifayah_diri_fmt', formatRM(cfg.had_kifayah_diri));
  setTextByAttr('had_kifayah_isteri_fmt', formatRM(cfg.had_kifayah_isteri));
  setTextByAttr('had_kifayah_anak_fmt', formatRM(cfg.had_kifayah_anak));
  setTextByAttr(
    'fitrah_summary',
    `RM${cfg.fitrah_tempatan} / RM${cfg.fitrah_import} / RM${cfg.fitrah_basmathi}`,
  );

  // Update dynamic option labels for Fitrah & Fidyah
  const fitrahSelect = document.getElementById('ft-kadar') as HTMLSelectElement | null;
  if (fitrahSelect && fitrahSelect.options.length >= 3) {
    fitrahSelect.options[0].textContent = `${formatRM(cfg.fitrah_tempatan)} — Beras Tempatan`;
    fitrahSelect.options[1].textContent = `${formatRM(cfg.fitrah_import)} — Beras Import / Seumpamanya`;
    fitrahSelect.options[2].textContent = `${formatRM(cfg.fitrah_basmathi)} — Beras Basmathi / Seumpamanya`;
  }

  const fidyahSelect = document.getElementById('fd-kadar') as HTMLSelectElement | null;
  if (fidyahSelect && fidyahSelect.options.length >= 2) {
    fidyahSelect.options[0].textContent = `${formatRM(cfg.fidyah_asas_rm)} / hari — Beras Super Special Import`;
    fidyahSelect.options[1].textContent = `${formatRM(cfg.fidyah_tinggi_rm)} / hari — Beras Wangi / Perang / Pulut`;
  }

  // Update default gold & silver inputs only if user hasn't typed custom override
  const goldInput = document.getElementById('e-harga-emas') as HTMLInputElement | null;
  if (goldInput && !goldInput.dataset.touched) {
    goldInput.value = String(cfg.harga_emas_gram);
  }
  const silverInput = document.getElementById('e-harga-perak') as HTMLInputElement | null;
  if (silverInput && !silverInput.dataset.touched) {
    silverInput.value = String(cfg.harga_perak_gram);
  }

  // Strictly validate CTA URLs before updating DOM hrefs
  if (isAllowedBayarUrl(cfg.cta_bayar_url)) {
    document.querySelectorAll<HTMLAnchorElement>('a[data-cta="bayar"]').forEach((a) => {
      a.href = cfg.cta_bayar_url;
    });
  }
  if (isAllowedWhatsAppUrl(cfg.cta_whatsapp_url)) {
    document.querySelectorAll<HTMLAnchorElement>('a[data-cta="whatsapp"]').forEach((a) => {
      a.href = cfg.cta_whatsapp_url;
    });
  }

  recalculate();
  renderCart();
}

async function hydrateConfigFromEdge(): Promise<void> {
  try {
    const res = await fetch('/api/config', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return;
    const data = (await res.json()) as {
      config?: Partial<ZakatConfig>;
      tracking?: TrackingPublicConfig;
    };
    initTrackingFromApi(data?.tracking);
    trackZakatEvent('page_view', 'home');
    if (!data || typeof data !== 'object' || !data.config) return;

    const merged: ZakatConfig = {
      ...DEFAULT_CONFIG,
      ...data.config,
      cta_bayar_url:
        typeof data.config.cta_bayar_url === 'string' && isAllowedBayarUrl(data.config.cta_bayar_url)
          ? data.config.cta_bayar_url
          : DEFAULT_CONFIG.cta_bayar_url,
      cta_whatsapp_url:
        typeof data.config.cta_whatsapp_url === 'string' && isAllowedWhatsAppUrl(data.config.cta_whatsapp_url)
          ? data.config.cta_whatsapp_url
          : DEFAULT_CONFIG.cta_whatsapp_url,
      whatsapp_phone:
        typeof data.config.whatsapp_phone === 'string' && isValidMalaysiaPhone(data.config.whatsapp_phone)
          ? data.config.whatsapp_phone
          : DEFAULT_CONFIG.whatsapp_phone,
    };
    applyConfigToPage(merged);
  } catch {
    // Silent fallback to DEFAULT_CONFIG baked into bundle
  }
}

function computeActiveResult(): ZakatResult {
  switch (activeTab) {
    case 'pendapatan':
      return calculatePendapatan(
        {
          kaedah: pendapatanMode,
          gajiTahunan: getNum('p-gaji'),
          elaunBonusTahunan: getNum('p-elaun'),
          pendapatanLainTahunan: getNum('p-lain'),
          bilIsteri: getNum('p-isteri'),
          bilAnak: getNum('p-anak'),
          carumanKwspTahunan: getNum('p-kwsp'),
          simpananTabungHajiTahunan: getNum('p-th'),
          tolakanLain: getNum('p-tolakan-lain'),
        },
        activeConfig,
      );

    case 'simpanan':
      return calculateSimpanan(
        {
          bakiTerendahBank: getNum('s-bank'),
          bakiSimpananLain: getNum('s-lain'),
          faedahKonvensional: getNum('s-faedah'),
        },
        activeConfig,
      );

    case 'emas':
      return calculateEmasPerak(
        {
          beratEmasSimpananGram: getNum('e-simpanan'),
          beratEmasPerhiasanGram: getNum('e-perhiasan'),
          beratPerakGram: getNum('e-perak'),
          hargaEmasGramOverride: getNum('e-harga-emas'),
          hargaPerakGramOverride: getNum('e-harga-perak'),
        },
        activeConfig,
      );

    case 'perniagaan':
      return calculatePerniagaan(
        {
          kaedah: niagaMode,
          asetAtauHasil: getNum('n-positif'),
          liabilitiAtauBelanja: getNum('n-negatif'),
          pelarasanBersih: getNum('n-pelarasan'),
          peratusPemilikanMuslim: getNum('n-peratus'),
        },
        activeConfig,
      );

    case 'kwsp':
      return calculateKwsp(
        {
          jenis: kwspMode,
          jumlahRm: getNum('k-jumlah'),
          cukupNisabAtauGabung: getChecked('k-gabung'),
        },
        activeConfig,
      );

    case 'saham':
      return calculateSaham(
        {
          kaedah: sahamMode,
          nilaiPeganganRm: getNum('sh-nilai'),
          dividenPatuhSyariahRm: getNum('sh-dividen'),
          kosBrokerageRm: getNum('sh-kos'),
        },
        activeConfig,
      );

    case 'padi': {
      const kadarRaw = Number(getSelectValue('pd-kadar'));
      const kadarPengairan: 0.05 | 0.075 | 0.1 =
        kadarRaw === 0.1 ? 0.1 : kadarRaw === 0.075 ? 0.075 : 0.05;
      return calculatePadi(
        {
          beratBersihKg: getNum('pd-berat'),
          hargaPerTanRm: getNum('pd-harga'),
          kadarPengairan,
        },
        activeConfig,
      );
    }

    case 'ternakan':
      return calculateTernakan({
        jenis: ternakMode,
        bilanganEkor: getNum('t-bilangan'),
        anggaranHargaSeekorRm: getNum('t-harga'),
      });

    case 'fitrah': {
      const key = getSelectValue('ft-kadar');
      const kadarSeorang =
        key === 'basmathi'
          ? activeConfig.fitrah_basmathi
          : key === 'import'
            ? activeConfig.fitrah_import
            : activeConfig.fitrah_tempatan;
      return calculateFitrah({
        kadarSeorang,
        bilanganTanggungan: getNum('ft-bilangan'),
      });
    }

    case 'fidyah': {
      const key = getSelectValue('fd-kadar');
      const kadarSehari =
        key === 'tinggi' ? activeConfig.fidyah_tinggi_rm : activeConfig.fidyah_asas_rm;
      return calculateFidyah({
        bilanganHari: getNum('fd-hari'),
        kadarSehari,
        gandaanTahunAktif: getChecked('fd-gandaan-aktif'),
        bilanganTahunTertunggak: getNum('fd-tahun'),
      });
    }
  }
}

function recalculate(): void {
  const result = computeActiveResult();
  latestResult = result;

  const titleEl = document.getElementById('res-title');
  const badgeEl = document.getElementById('res-badge');
  const amountEl = document.getElementById('res-amount');
  const monthlyEl = document.getElementById('res-monthly');
  const statusEl = document.getElementById('res-status');
  const breakdownEl = document.getElementById('res-breakdown');
  const addBtn = document.getElementById('btn-add-summary') as HTMLButtonElement | null;
  const waBtn = document.getElementById('btn-wa-current') as HTMLAnchorElement | null;

  if (titleEl) titleEl.textContent = `Keputusan ${result.nama}`;
  if (amountEl) amountEl.textContent = formatRM(result.jumlahZakat);
  if (statusEl) statusEl.textContent = result.notaStatus;

  if (badgeEl) {
    if (result.layak && result.jumlahZakat > 0) {
      badgeEl.textContent = 'Wajib Zakat';
      badgeEl.className =
        'rounded-full bg-emerald-100 border border-emerald-300 px-3 py-1 text-[11px] font-bold text-emerald-900';
    } else {
      badgeEl.textContent = 'Belum Wajib';
      badgeEl.className =
        'rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-[11px] font-bold text-slate-600';
    }
  }

  if (monthlyEl) {
    if (result.anggaranBulanan && result.anggaranBulanan > 0) {
      monthlyEl.textContent = `Anggaran Potongan Bulanan: ${formatRM(result.anggaranBulanan)} / bulan`;
      monthlyEl.classList.remove('hidden');
    } else {
      monthlyEl.textContent = '';
      monthlyEl.classList.add('hidden');
    }
  }

  if (breakdownEl) {
    breakdownEl.replaceChildren();
    for (const line of result.butiran) {
      const li = document.createElement('li');
      li.className = 'flex items-start gap-2';
      const dot = document.createElement('span');
      dot.className = 'text-emerald-600 font-bold';
      dot.textContent = '•';
      const text = document.createElement('span');
      text.textContent = line;
      li.append(dot, text);
      breakdownEl.append(li);
    }
  }

  if (addBtn) {
    addBtn.disabled = !(result.layak && result.jumlahZakat > 0);
  }

  if (waBtn) {
    if (result.layak && result.jumlahZakat > 0) {
      waBtn.href = buildWhatsAppSummaryUrl(
        activeConfig.whatsapp_phone,
        [
          {
            id: result.id,
            nama: result.nama,
            jumlahZakat: result.jumlahZakat,
            ringkasan: result.butiran[0] ?? '',
          },
        ],
        getActiveCampaignCode(),
      );
    } else {
      const code = getActiveCampaignCode();
      waBtn.href = code
        ? `https://wa.me/${activeConfig.whatsapp_phone.replace(/[^\d]/g, '') || '60166665073'}?text=${encodeURIComponent(`Assalamualaikum Tuan Amil SRAI Kulim (Muzakki.my), saya ingin bertanya mengenai zakat.\n(Borang Web #${code.toUpperCase()})`)}`
        : activeConfig.cta_whatsapp_url;
    }
  }
}

function renderCart(): void {
  const countEl = document.getElementById('cart-count');
  const emptyEl = document.getElementById('cart-empty');
  const listEl = document.getElementById('cart-list');
  const footerEl = document.getElementById('cart-footer');
  const totalEl = document.getElementById('cart-total');
  const waCartBtn = document.getElementById('btn-wa-cart') as HTMLAnchorElement | null;

  if (countEl) countEl.textContent = `${summaryCart.length} item`;

  if (summaryCart.length === 0) {
    emptyEl?.classList.remove('hidden');
    listEl?.classList.add('hidden');
    footerEl?.classList.add('hidden');
    return;
  }

  emptyEl?.classList.add('hidden');
  listEl?.classList.remove('hidden');
  footerEl?.classList.remove('hidden');

  if (listEl) {
    listEl.replaceChildren();
    summaryCart.forEach((item, index) => {
      const li = document.createElement('li');
      li.className = 'py-2.5 flex items-center justify-between gap-2';

      const info = document.createElement('div');
      info.className = 'min-w-0';
      const nameEl = document.createElement('p');
      nameEl.className = 'font-bold text-slate-800 truncate';
      nameEl.textContent = item.nama;
      const subEl = document.createElement('p');
      subEl.className = 'text-[11px] text-slate-500 truncate';
      subEl.textContent = item.ringkasan;
      info.append(nameEl, subEl);

      const right = document.createElement('div');
      right.className = 'flex items-center gap-2 shrink-0';
      const amt = document.createElement('span');
      amt.className = 'font-extrabold text-emerald-900 tabular-nums';
      amt.textContent = formatRM(item.jumlahZakat);

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className =
        'h-6 w-6 rounded-full bg-slate-100 text-slate-500 hover:bg-rose-100 hover:text-rose-700 font-bold flex items-center justify-center cursor-pointer';
      removeBtn.setAttribute('aria-label', `Buang ${item.nama}`);
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', () => {
        summaryCart.splice(index, 1);
        renderCart();
      });

      right.append(amt, removeBtn);
      li.append(info, right);
      listEl.append(li);
    });
  }

  const grandTotal = summaryCart.reduce((acc, item) => acc + item.jumlahZakat, 0);
  if (totalEl) totalEl.textContent = formatRM(grandTotal);
  if (waCartBtn) {
    waCartBtn.href = buildWhatsAppSummaryUrl(
      activeConfig.whatsapp_phone,
      summaryCart,
      getActiveCampaignCode(),
    );
  }
}

function setActiveTab(tabId: CalcTab): void {
  activeTab = tabId;

  document.querySelectorAll<HTMLButtonElement>('[data-calc-tab]').forEach((btn) => {
    const isMatch = btn.dataset.calcTab === tabId;
    btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    const isPopular = btn.querySelector('.calc-tab-badge') !== null;

    if (isPopular) {
      btn.className = isMatch
        ? 'calc-tab flex items-center justify-between gap-2 rounded-2xl px-4 py-3.5 text-left text-sm font-bold border transition-all cursor-pointer bg-emerald-900 text-white border-emerald-900 shadow-md'
        : 'calc-tab flex items-center justify-between gap-2 rounded-2xl px-4 py-3.5 text-left text-sm font-bold border transition-all cursor-pointer bg-white text-slate-700 border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40';
      const badge = btn.querySelector('.calc-tab-badge');
      if (badge) {
        badge.className = isMatch
          ? 'calc-tab-badge rounded-full px-2 py-0.5 text-[10px] font-semibold shrink-0 bg-amber-400/20 text-amber-200'
          : 'calc-tab-badge rounded-full px-2 py-0.5 text-[10px] font-semibold shrink-0 bg-slate-100 text-slate-500';
      }
    } else {
      btn.className = isMatch
        ? 'calc-tab rounded-xl px-3.5 py-2.5 text-center text-xs sm:text-sm font-bold border bg-emerald-900 text-white border-emerald-900 shadow-sm transition-all cursor-pointer'
        : 'calc-tab rounded-xl px-3.5 py-2.5 text-center text-xs sm:text-sm font-semibold border bg-white text-slate-700 border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 transition-all cursor-pointer';
    }
  });

  document.querySelectorAll<HTMLElement>('[data-calc-panel]').forEach((panel) => {
    panel.classList.toggle('hidden', panel.dataset.calcPanel !== tabId);
  });

  recalculate();
}

function updateToggleGroup(selector: string, activeAttr: string, activeVal: string): void {
  document.querySelectorAll<HTMLButtonElement>(selector).forEach((btn) => {
    const isMatch = btn.getAttribute(activeAttr) === activeVal;
    btn.className = isMatch
      ? `${btn.className.split(' ')[0]} rounded-xl py-2.5 px-3 text-xs sm:text-sm font-bold bg-emerald-900 text-white shadow-sm transition-all cursor-pointer`
      : `${btn.className.split(' ')[0]} rounded-xl py-2.5 px-3 text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900 transition-all cursor-pointer`;
  });
}

function bindEvents(): void {
  // Tab switching
  document.querySelectorAll<HTMLButtonElement>('[data-calc-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.calcTab as CalcTab | undefined;
      if (id) setActiveTab(id);
    });
  });

  // Pendapatan mode toggle
  document.querySelectorAll<HTMLButtonElement>('[data-pendapatan-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.pendapatanMode as 'dengan-tolakan' | 'tanpa-tolakan';
      pendapatanMode = mode;
      updateToggleGroup('.pendapatan-mode-btn', 'data-pendapatan-mode', mode);
      document.getElementById('p-tolakan-wrap')?.classList.toggle('hidden', mode === 'tanpa-tolakan');
      recalculate();
    });
  });

  // Perniagaan mode toggle
  document.querySelectorAll<HTMLButtonElement>('[data-niaga-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.niagaMode as 'modal-kerja' | 'untung-rugi';
      niagaMode = mode;
      updateToggleGroup('.niaga-mode-btn', 'data-niaga-mode', mode);
      const posLabel = document.getElementById('n-label-positif');
      const negLabel = document.getElementById('n-label-negatif');
      if (posLabel) {
        posLabel.textContent =
          mode === 'modal-kerja' ? 'Jumlah Aset Semasa (RM)' : 'Jumlah Hasil / Jualan Setahun (RM)';
      }
      if (negLabel) {
        negLabel.textContent =
          mode === 'modal-kerja' ? 'Jumlah Liabiliti Semasa (RM)' : 'Jumlah Kos / Belanja Setahun (RM)';
      }
      recalculate();
    });
  });

  // KWSP mode toggle
  document.querySelectorAll<HTMLButtonElement>('[data-kwsp-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.kwspMode as 'pengeluaran' | 'akaun-3';
      kwspMode = mode;
      updateToggleGroup('.kwsp-mode-btn', 'data-kwsp-mode', mode);
      const label = document.getElementById('k-label');
      if (label) {
        label.textContent =
          mode === 'pengeluaran'
            ? 'Jumlah Wang KWSP Yang Dikeluarkan (RM)'
            : 'Baki Terendah Akaun 3 Fleksibel Setahun (RM)';
      }
      document.getElementById('k-gabung-wrap')?.classList.toggle('hidden', mode === 'akaun-3');
      recalculate();
    });
  });

  // Saham mode toggle
  document.querySelectorAll<HTMLButtonElement>('[data-saham-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.sahamMode as 'simpanan' | 'trading';
      sahamMode = mode;
      updateToggleGroup('.saham-mode-btn', 'data-saham-mode', mode);
      const label = document.getElementById('sh-label-nilai');
      if (label) {
        label.textContent =
          mode === 'simpanan'
            ? 'Nilai Terendah Pegangan Saham Setahun (RM)'
            : 'Nilai Pasaran Saham Pada Tarikh Haul (RM)';
      }
      recalculate();
    });
  });

  // Ternakan mode toggle
  document.querySelectorAll<HTMLButtonElement>('[data-ternak-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.ternakMode as 'kambing' | 'lembu';
      ternakMode = mode;
      updateToggleGroup('.ternak-mode-btn', 'data-ternak-mode', mode);
      const hargaInput = document.getElementById('t-harga') as HTMLInputElement | null;
      if (hargaInput && !hargaInput.dataset.touched) {
        hargaInput.value = mode === 'kambing' ? '900' : '4000';
      }
      recalculate();
    });
  });

  // Fidyah gandaan toggle
  const fdCheck = document.getElementById('fd-gandaan-aktif') as HTMLInputElement | null;
  fdCheck?.addEventListener('change', () => {
    document.getElementById('fd-tahun-wrap')?.classList.toggle('hidden', !fdCheck.checked);
    recalculate();
  });

  // Track manual edits on pre-populated reference price inputs
  ['e-harga-emas', 'e-harga-perak', 't-harga'].forEach((id) => {
    const input = document.getElementById(id) as HTMLInputElement | null;
    input?.addEventListener('input', () => {
      input.dataset.touched = '1';
    });
  });

  // Live calculation on any input/select inside calculator section + debounced funnel events
  let engageTimer: ReturnType<typeof setTimeout> | null = null;
  const scheduleCalcFunnel = () => {
    if (engageTimer) clearTimeout(engageTimer);
    engageTimer = setTimeout(() => {
      trackZakatEvent('calc_engaged', activeTab);
      if (latestResult && latestResult.layak && latestResult.jumlahZakat > 0) {
        trackZakatEvent('zakat_wajib', activeTab, Math.round(latestResult.jumlahZakat * 100));
      }
    }, 1500);
  };

  const calcRoot = document.getElementById('kalkulator');
  calcRoot?.addEventListener('input', () => {
    recalculate();
    scheduleCalcFunnel();
  });
  calcRoot?.addEventListener('change', () => {
    recalculate();
    scheduleCalcFunnel();
  });

  // Outbound CTA conversion tracking (JomZakat & WhatsApp Amil)
  document.querySelectorAll<HTMLAnchorElement>('a[data-cta="bayar"]').forEach((a) => {
    a.addEventListener('click', () => {
      trackZakatEvent('click_jomzakat', activeTab);
    });
  });

  document.querySelectorAll<HTMLAnchorElement>('a[data-cta="whatsapp"], #btn-wa-cart').forEach((a) => {
    a.addEventListener('click', () => {
      const code = getActiveCampaignCode();
      if (code && a.id !== 'btn-wa-current' && a.id !== 'btn-wa-cart') {
        a.href = `https://wa.me/${activeConfig.whatsapp_phone.replace(/[^\d]/g, '') || '60166665073'}?text=${encodeURIComponent(`Assalamualaikum Tuan Amil SRAI Kulim (Muzakki.my), saya ingin bertanya mengenai zakat.\n(Borang Web #${code.toUpperCase()})`)}`;
      }
      trackZakatEvent('click_whatsapp', activeTab);
    });
  });

  // Add to Multi-Zakat Summary Cart
  document.getElementById('btn-add-summary')?.addEventListener('click', () => {
    if (!latestResult || !latestResult.layak || latestResult.jumlahZakat <= 0) return;

    const existingIdx = summaryCart.findIndex((i) => i.id === latestResult!.id);
    const entry: SummaryItem = {
      id: latestResult.id,
      nama: latestResult.nama,
      jumlahZakat: latestResult.jumlahZakat,
      ringkasan: latestResult.butiran[0] ?? '',
    };

    if (existingIdx >= 0) {
      summaryCart[existingIdx] = entry;
    } else {
      summaryCart.push(entry);
    }
    renderCart();
  });

  // Clear Cart
  document.getElementById('btn-clear-cart')?.addEventListener('click', () => {
    summaryCart.length = 0;
    renderCart();
  });

  // Copy summary to clipboard
  document.getElementById('btn-copy-current')?.addEventListener('click', async () => {
    const btn = document.getElementById('btn-copy-current');
    if (!latestResult) return;

    const text = [
      `Anggaran ${latestResult.nama} (Muzakki.my • SRAI Kulim):`,
      `Jumlah Zakat: ${formatRM(latestResult.jumlahZakat)}`,
      ...(latestResult.anggaranBulanan
        ? [`Anggaran Bulanan: ${formatRM(latestResult.anggaranBulanan)}/bulan`]
        : []),
      ...latestResult.butiran,
      `Bayar rasmi LZNK: ${activeConfig.cta_bayar_url}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      if (btn) {
        const orig = btn.textContent;
        btn.textContent = 'Disalin ✓';
        setTimeout(() => {
          btn.textContent = orig;
        }, 2000);
      }
    } catch {
      // Clipboard API unavailable in non-secure context
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    recalculate();
    void hydrateConfigFromEdge();
  });
} else {
  bindEvents();
  recalculate();
  void hydrateConfigFromEdge();
}
