import gsap from 'gsap';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FileText,
  FolderKanban,
  Printer,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface MockupProps {
  active: boolean;
  activationId: number;
  reducedMotion: boolean;
}

/* -------------------------------------------------------------------------- */
/* 1. MOCKUP PROSPEK & PIPELINE                                               */
/* -------------------------------------------------------------------------- */
export function PipelineMockup({
  active,
  activationId,
  reducedMotion,
}: MockupProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [completedId, setCompletedId] = useState(-1);

  useEffect(() => {
    if (!active || reducedMotion) return;
    const timer = window.setTimeout(() => {
      setCompletedId(activationId);
    }, 520);
    return () => window.clearTimeout(timer);
  }, [active, activationId, reducedMotion]);

  const movedToWon = reducedMotion || completedId === activationId;

  useEffect(() => {
    if (!active || reducedMotion || !rootRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-pipe-card]', {
        y: 10,
        opacity: 0,
        duration: 0.45,
        stagger: 0.06,
        ease: 'power3.out',
      });
    }, rootRef);
    return () => ctx.revert();
  }, [active, reducedMotion]);

  return (
    <div ref={rootRef} className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-canvas/80 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-info" aria-hidden="true" />
          <span className="text-xs font-semibold text-text">Pipeline Prospek</span>
          <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-medium text-muted">
            Tahap dapat disesuaikan
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-md border border-warning-border bg-warning-soft px-2 py-0.5 text-[10px] font-semibold text-warning">
          <CalendarClock size={11} aria-hidden="true" />
          Follow-up 14.00 WIB
        </span>
      </div>

      <div className="grid flex-1 gap-3 bg-canvas/45 p-4 sm:grid-cols-3 sm:p-5">
        {/* Kolom Proposal */}
        <div className="flex flex-col rounded-xl border border-border bg-surface/80 p-3">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="text-body">Proposal</span>
            <span className="rounded-full bg-surface-alt px-1.5 py-0.5 text-[10px] text-muted tabular-nums">
              2
            </span>
          </div>
          <div className="mt-2.5 space-y-2">
            <div
              data-pipe-card
              className="rounded-lg border border-border bg-surface p-2.5 shadow-[0_1px_2px_rgba(20,26,42,0.03)]"
            >
              <span className="rounded bg-info-soft px-1.5 py-0.5 text-[9px] font-semibold text-info">
                Branding
              </span>
              <p className="mt-1.5 text-xs font-semibold text-text">
                PT Pelita Karya
              </p>
              <p className="mt-1 text-[11px] font-medium text-muted tabular-nums">
                Rp65.000.000
              </p>
            </div>
            <div
              data-pipe-card
              className="rounded-lg border border-border bg-surface p-2.5 shadow-[0_1px_2px_rgba(20,26,42,0.03)]"
            >
              <span className="rounded bg-primary-soft px-1.5 py-0.5 text-[9px] font-semibold text-primary">
                Web &amp; App
              </span>
              <p className="mt-1.5 text-xs font-semibold text-text">
                Klinik Sehat Prima
              </p>
              <p className="mt-1 text-[11px] font-medium text-muted tabular-nums">
                Rp90.000.000
              </p>
            </div>
          </div>
        </div>

        {/* Kolom Negosiasi */}
        <div className="flex flex-col rounded-xl border border-border bg-surface/80 p-3">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="text-body">Negosiasi</span>
            <span className="rounded-full bg-surface-alt px-1.5 py-0.5 text-[10px] text-muted tabular-nums">
              {movedToWon ? '1' : '2'}
            </span>
          </div>
          <div className="mt-2.5 space-y-2">
            <div
              data-pipe-card
              className="rounded-lg border border-border bg-surface p-2.5 shadow-[0_1px_2px_rgba(20,26,42,0.03)]"
            >
              <span className="rounded bg-warning-soft px-1.5 py-0.5 text-[9px] font-semibold text-warning">
                Konsultasi
              </span>
              <p className="mt-1.5 text-xs font-semibold text-text">
                CV Artha Logistik
              </p>
              <p className="mt-1 text-[11px] font-medium text-muted tabular-nums">
                Rp85.000.000
              </p>
            </div>

            {!movedToWon && (
              <div className="rounded-lg border border-primary/40 bg-primary-soft/45 p-2.5 shadow-sm transition-all duration-300">
                <span className="rounded bg-primary-soft px-1.5 py-0.5 text-[9px] font-semibold text-primary">
                  Rebranding
                </span>
                <p className="mt-1.5 text-xs font-semibold text-text">
                  PT Sinar Mandiri
                </p>
                <p className="mt-1 text-[11px] font-semibold text-primary tabular-nums">
                  Rp120.000.000
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Kolom Won */}
        <div className="flex flex-col rounded-xl border border-success-border/90 bg-success-soft/40 p-3">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="text-success">Won</span>
            <span className="rounded-full bg-success-soft px-1.5 py-0.5 text-[10px] text-success tabular-nums">
              {movedToWon ? '2' : '1'}
            </span>
          </div>
          <div className="mt-2.5 space-y-2">
            <div
              className={`rounded-lg border bg-surface p-2.5 shadow-sm transition-all duration-500 ${
                movedToWon
                  ? 'translate-y-0 border-success-border opacity-100'
                  : 'pointer-events-none -translate-y-2 border-transparent opacity-0'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="rounded bg-success-soft px-1.5 py-0.5 text-[9px] font-semibold text-success">
                  Baru Won
                </span>
                <Sparkles size={11} className="text-success" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-xs font-semibold text-text">
                PT Sinar Mandiri
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-text tabular-nums">
                Rp120.000.000
              </p>
              <div className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-md bg-primary px-2 py-1 text-[10px] font-semibold text-on-primary">
                <span>Konversi ke Proyek</span>
                <ArrowRight size={10} aria-hidden="true" />
              </div>
            </div>

            <div
              data-pipe-card
              className="rounded-lg border border-border bg-surface/90 p-2.5"
            >
              <p className="text-xs font-semibold text-text">PT Delta Niaga</p>
              <p className="mt-0.5 text-[11px] text-muted tabular-nums">Rp85.000.000</p>
              <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-success">
                <CheckCircle2 size={10} aria-hidden="true" />
                Sudah jadi proyek
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. MOCKUP MANAJEMEN PROYEK                                                 */
/* -------------------------------------------------------------------------- */
export function ProjectsMockup({
  active,
  activationId,
  reducedMotion,
}: MockupProps) {
  const [completedId, setCompletedId] = useState(-1);

  useEffect(() => {
    if (!active || reducedMotion) return;
    const timer = window.setTimeout(() => setCompletedId(activationId), 520);
    return () => window.clearTimeout(timer);
  }, [active, activationId, reducedMotion]);

  const promoted = reducedMotion || completedId === activationId;

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-canvas/80 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <FolderKanban size={14} className="text-primary" aria-hidden="true" />
          <span className="text-xs font-semibold text-text">Daftar &amp; Status Proyek</span>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] font-medium text-muted">
          <span className="rounded-md border border-border bg-surface px-2 py-0.5 text-text">
            Reguler
          </span>
          <span className="rounded-md border border-border bg-surface px-2 py-0.5">
            Pro Bono
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3.5 bg-canvas/45 p-4 sm:p-5">
        <div className="space-y-2.5">
          {/* Proyek Utama dengan transisi status */}
          <div className="rounded-xl border border-primary/25 bg-surface p-3.5 shadow-[0_4px_14px_rgba(65,50,205,0.06)]">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-muted">PRJ-041</span>
                  <span className="rounded bg-primary-soft px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                    Reguler
                  </span>
                </div>
                <p className="mt-1 text-sm font-semibold text-text">
                  Rebranding PT Sinar Mandiri
                </p>
                <p className="text-[11px] text-muted">
                  PIC: Rina Kartika · Kategori: Branding
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors duration-400 ${
                  promoted
                    ? 'bg-primary-soft text-primary'
                    : 'bg-info-soft text-info'
                }`}
              >
                {promoted ? 'Review Klien' : 'In Progress'}
              </span>
            </div>

            <div className="mt-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted">Tahap pengerjaan</span>
                <span className="font-semibold text-text tabular-nums">
                  {promoted ? '85%' : '62%'}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-alt">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out"
                  style={{ width: promoted ? '85%' : '62%' }}
                />
              </div>
            </div>
          </div>

          {/* Proyek Pro Bono */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface p-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] text-muted">PRJ-042</span>
                <span className="rounded bg-success-soft px-1.5 py-0.5 text-[10px] font-semibold text-success">
                  Pro Bono
                </span>
              </div>
              <p className="mt-0.5 text-xs font-semibold text-text">
                Pendampingan Digital Yayasan Harapan
              </p>
            </div>
            <div className="text-right">
              <span className="rounded-full bg-surface-alt px-2 py-0.5 text-[10px] font-semibold text-body">
                Planning
              </span>
              <p className="mt-1 text-[11px] text-muted tabular-nums">Nilai: Rp0</p>
            </div>
          </div>

          {/* Proyek Lain */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface p-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] text-muted">PRJ-039</span>
                <span className="rounded bg-primary-soft px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                  Reguler
                </span>
              </div>
              <p className="mt-0.5 text-xs font-semibold text-text">
                Website Korporat PT Delta Niaga
              </p>
            </div>
            <div className="text-right">
              <span className="rounded-full bg-info-soft px-2 py-0.5 text-[10px] font-semibold text-info">
                In Progress
              </span>
              <p className="mt-1 text-[11px] font-medium text-text tabular-nums">
                Rp85.000.000
              </p>
            </div>
          </div>
        </div>

        {/* Mini Timeline Aktivitas */}
        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-surface px-3 py-2 text-[11px] text-body">
          <FileText size={13} className="shrink-0 text-primary" aria-hidden="true" />
          <span className="truncate">
            <strong className="font-semibold text-text">Rina</strong> memindahkan proyek
            ke tahap <strong className="font-semibold text-text">Review Klien</strong> ·
            Baru saja
          </span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. MOCKUP KEUANGAN & PEMBAYARAN                                            */
/* -------------------------------------------------------------------------- */
export function FinanceMockup({
  active,
  activationId,
  reducedMotion,
}: MockupProps) {
  const [completedId, setCompletedId] = useState(-1);

  useEffect(() => {
    if (!active || reducedMotion) return;
    const timer = window.setTimeout(() => setCompletedId(activationId), 520);
    return () => window.clearTimeout(timer);
  }, [active, activationId, reducedMotion]);

  const recorded = reducedMotion || completedId === activationId;

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-canvas/80 px-4 py-3 sm:px-5">
        <div>
          <span className="text-xs font-semibold text-text">
            Pembayaran · Rebranding PT Sinar Mandiri
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] font-semibold">
          <span className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 text-body">
            <Printer size={11} aria-hidden="true" />
            Cetak Kwitansi
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-4 bg-canvas/45 p-4 sm:p-5">
        {/* Ringkasan Angka Kontrak */}
        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <p className="text-[10px] font-medium text-muted">Nilai Kontrak</p>
              <p className="mt-1 text-sm font-bold text-text tabular-nums">Rp120 jt</p>
            </div>
            <div>
              <p className="text-[10px] font-medium text-muted">Total Dibayar</p>
              <p className="mt-1 text-sm font-bold text-success tabular-nums transition-all duration-500">
                {recorded ? 'Rp96 jt' : 'Rp60 jt'}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-medium text-muted">Sisa Tagihan</p>
              <p className="mt-1 text-sm font-bold text-warning tabular-nums transition-all duration-500">
                {recorded ? 'Rp24 jt' : 'Rp60 jt'}
              </p>
            </div>
          </div>

          <div className="mt-3.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-body">Status: Sebagian dibayar</span>
              <span className="font-semibold text-success tabular-nums">
                {recorded ? '80% terkumpul' : '50% terkumpul'}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-alt">
              <div
                className="h-full rounded-full bg-success transition-[width] duration-700 ease-out"
                style={{ width: recorded ? '80%' : '50%' }}
              />
            </div>
          </div>
        </div>

        {/* Riwayat Termin */}
        <div className="rounded-xl border border-border bg-surface">
          <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5 text-[11px] font-semibold text-muted">
            <span>Catatan Termin</span>
            <span>Nominal</span>
          </div>

          <div className="divide-y divide-border text-xs">
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
              <div>
                <p className="font-semibold text-text">Termin 1 · Uang Muka</p>
                <p className="text-[10px] text-muted">12 Feb 2026 · Transfer Bank</p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-text tabular-nums">Rp60.000.000</p>
                <span className="text-[10px] font-medium text-success">Tercatat</span>
              </div>
            </div>

            <div
              className={`flex items-center justify-between gap-2 px-3.5 py-2.5 transition-all duration-500 ${
                recorded
                  ? 'translate-y-0 bg-success-soft/45 opacity-100'
                  : 'translate-y-2 opacity-30'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="font-semibold text-text">Termin 2 · Milestone Desain</p>
                  {recorded && (
                    <span className="shrink-0 whitespace-nowrap rounded bg-success-soft px-1.5 py-0.5 text-[9px] font-semibold text-success">
                      Baru dicatat
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-muted">28 Mar 2026 · Transfer Bank</p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-success tabular-nums">Rp36.000.000</p>
                <span className="text-[10px] font-medium text-success">Kwitansi siap</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-muted">
              <div>
                <p className="font-medium">Termin 3 · Pelunasan Akhir</p>
                <p className="text-[10px]">Menunggu serah terima</p>
              </div>
              <p className="font-medium tabular-nums">Rp24.000.000</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. MOCKUP BI DASHBOARD                                                     */
/* -------------------------------------------------------------------------- */
const PERIOD_DATA = {
  '30d': {
    label: '30 Hari',
    winRate: '45%',
    collection: '82%',
    conversion: '94%',
    bars: [42, 68, 54, 88, 76, 94],
    months: ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'],
  },
  '90d': {
    label: '90 Hari',
    winRate: '41%',
    collection: '76%',
    conversion: '89%',
    bars: [50, 58, 72, 66, 84, 90],
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun'],
  },
  '12m': {
    label: '12 Bulan',
    winRate: '42%',
    collection: '78%',
    conversion: '92%',
    bars: [46, 62, 55, 74, 82, 96],
    months: ['Okt', 'Nov', 'Des', 'Jan', 'Feb', 'Mar'],
  },
} as const;

type PeriodKey = keyof typeof PERIOD_DATA;

export function BiDashboardMockup({
  active,
  activationId,
  reducedMotion,
}: MockupProps) {
  const [period, setPeriod] = useState<PeriodKey>('12m');
  const [completedId, setCompletedId] = useState(-1);
  const current = PERIOD_DATA[period];

  useEffect(() => {
    if (!active || reducedMotion) return;
    const id = window.requestAnimationFrame(() => setCompletedId(activationId));
    return () => window.cancelAnimationFrame(id);
  }, [active, activationId, reducedMotion]);

  const grown = reducedMotion || completedId === activationId;

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-canvas/80 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <TrendingUp size={14} className="text-primary" aria-hidden="true" />
          <span className="text-xs font-semibold text-text">Ringkasan BI &amp; Performa</span>
        </div>
        <div
          role="group"
          aria-label="Pilih periode contoh BI Dashboard"
          className="inline-flex rounded-lg border border-border bg-surface p-0.5 text-[10px] font-semibold"
        >
          {(Object.keys(PERIOD_DATA) as PeriodKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriod(key)}
              className={`rounded-md px-2 py-1 transition-colors ${
                period === key
                  ? 'bg-primary text-on-primary'
                  : 'text-muted hover:text-text'
              }`}
            >
              {PERIOD_DATA[key].label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3.5 bg-canvas/45 p-4 sm:p-5">
        {/* 3 Metrik Rasio */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-border bg-surface p-3">
            <p className="text-[10px] font-medium text-muted">Win Rate</p>
            <p className="landing-display mt-1 text-lg font-bold text-text tabular-nums sm:text-xl">
              {current.winRate}
            </p>
            <p className="mt-0.5 text-[10px] text-success">Prospek tertutup</p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-3">
            <p className="text-[10px] font-medium text-muted">Collection Rate</p>
            <p className="landing-display mt-1 text-lg font-bold text-primary tabular-nums sm:text-xl">
              {current.collection}
            </p>
            <p className="mt-0.5 text-[10px] text-muted">Dari total kontrak</p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-3">
            <p className="text-[10px] font-medium text-muted">Won → Proyek</p>
            <p className="landing-display mt-1 text-lg font-bold text-text tabular-nums sm:text-xl">
              {current.conversion}
            </p>
            <p className="mt-0.5 text-[10px] text-muted">Terkonversi rapi</p>
          </div>
        </div>

        {/* Grafik Tren + Ring Pembayaran */}
        <div className="grid gap-3 sm:grid-cols-[1.35fr_1fr]">
          <div className="rounded-xl border border-border bg-surface p-3.5">
            <p className="text-[11px] font-semibold text-text">Tren Arus Kas Masuk</p>
            <div
              className="mt-3 grid h-[108px] grid-cols-6 items-end gap-2"
              aria-hidden="true"
            >
              {current.bars.map((pct, i) => (
                <div
                  key={current.months[i]}
                  className="flex h-full flex-col items-center justify-end gap-1.5"
                >
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className={`w-full rounded-t-md transition-transform duration-600 ease-out ${
                        i === current.bars.length - 1 ? 'bg-primary' : 'bg-primary/25'
                      }`}
                      style={{
                        height: `${pct}%`,
                        transformOrigin: 'bottom center',
                        transform: grown ? 'scaleY(1)' : 'scaleY(0.08)',
                        transitionDelay: reducedMotion ? '0ms' : `${i * 45}ms`,
                      }}
                    />
                  </div>
                  <span className="text-[9px] font-medium text-muted">
                    {current.months[i]}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Ring Status Pembayaran (SVG murni) */}
          <div className="flex flex-col justify-between rounded-xl border border-border bg-surface p-3.5">
            <p className="text-[11px] font-semibold text-text">Status Tagihan</p>
            <div className="my-2 flex items-center justify-center">
              <svg
                viewBox="0 0 88 88"
                className="h-20 w-20 -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="44"
                  cy="44"
                  r="34"
                  fill="none"
                  stroke="#f1f3f9"
                  strokeWidth="10"
                />
                <circle
                  cx="44"
                  cy="44"
                  r="34"
                  fill="none"
                  stroke="#067647"
                  strokeWidth="10"
                  strokeDasharray="213.6"
                  strokeDashoffset={grown ? '77' : '213.6'}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 0.85s cubic-bezier(0.22, 1, 0.36, 1)' }}
                />
                <circle
                  cx="44"
                  cy="44"
                  r="34"
                  fill="none"
                  stroke="#4132cd"
                  strokeWidth="10"
                  strokeDasharray="51 213.6"
                  strokeDashoffset={grown ? '-138' : '0'}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 0.85s cubic-bezier(0.22, 1, 0.36, 1)' }}
                />
              </svg>
            </div>
            <div className="flex items-center justify-between text-[10px] text-muted">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-success" />
                Lunas 64%
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-primary" />
                Parsial 24%
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
