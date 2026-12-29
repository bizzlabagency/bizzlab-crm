import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { BarChart3, Check, FolderKanban, Kanban, Wallet } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import {
  BiDashboardMockup,
  FinanceMockup,
  PipelineMockup,
  ProjectsMockup,
} from '@/features/landing/components/mockups/FeatureMockups';

gsap.registerPlugin(ScrollTrigger);

interface FeaturesStickySectionProps {
  reducedMotion: boolean;
}

const FEATURES = [
  {
    id: 'pipeline',
    number: '01',
    shortLabel: 'Pipeline',
    title: 'Prospek & Pipeline yang mengikuti proses jualan Anda',
    description:
      'Atur tahap pipeline dan kategori bisnis sesuai jenis layanan tim. Catat setiap panggilan, rapat, dan jadwal follow-up agar tidak ada peluang potensial yang mendingin.',
    points: [
      'Tahap pipeline fleksibel yang bisa diurutkan dan dinamai ulang',
      'Antrean follow-up harian dan catatan interaksi klien dalam satu lini masa',
      'Konversi prospek Won menjadi proyek secara langsung tanpa input ulang',
    ],
    icon: Kanban,
  },
  {
    id: 'projects',
    number: '02',
    shortLabel: 'Proyek',
    title: 'Manajemen Proyek yang menjaga konteks tetap utuh',
    description:
      'Setiap deal yang dimenangkan berlanjut mulus menjadi proyek aktif. Pantau status pengerjaan, penanggung jawab, hingga jenis kontrak Reguler maupun Pro Bono secara jelas.',
    points: [
      'Status proyek dapat disesuaikan dengan alur kerja agency atau konsultan',
      'Dukungan penuh untuk proyek Reguler dan proyek Pro Bono secara terpisah',
      'Riwayat aktivitas dan interaksi proyek tersimpan rapi untuk seluruh tim',
    ],
    icon: FolderKanban,
  },
  {
    id: 'finance',
    number: '03',
    shortLabel: 'Keuangan',
    title: 'Keuangan & Pembayaran bertahap tanpa hitung manual',
    description:
      'Catat uang muka dan termin cicilan per proyek. BizzLab CRM otomatis menghitung total dibayar, sisa tagihan, dan status pelunasan sekaligus menjaga akurasi nominal.',
    points: [
      'Pencatatan termin bertahap lengkap dengan metode dan tanggal bayar',
      'Status bayar otomatis (belum bayar, sebagian, lunas) dan proteksi kelebihan bayar',
      'Cetak ringkasan tagihan, kwitansi pembayaran, serta ekspor data CSV',
    ],
    icon: Wallet,
  },
  {
    id: 'bi',
    number: '04',
    shortLabel: 'BI Dashboard',
    title: 'BI Dashboard untuk membaca kesehatan bisnis seketika',
    description:
      'Lihat ringkasan prospek aktif, performa proyek, rasio kemenangan, hingga tren pembayaran bulanan dalam satu layar yang dapat difilter berdasarkan periode.',
    points: [
      'Ringkasan KPI real-time: prospek aktif, proyek berjalan, dibayar, dan sisa tagihan',
      'Analisis win rate, tingkat konversi ke proyek, dan collection rate',
      'Filter periode fleksibel (30 hari, 90 hari, 12 bulan, atau seluruh waktu)',
    ],
    icon: BarChart3,
  },
] as const;

function renderFeatureMockup(
  index: number,
  active: boolean,
  activationId: number,
  reducedMotion: boolean,
) {
  switch (index) {
    case 0:
      return (
        <PipelineMockup
          active={active}
          activationId={activationId}
          reducedMotion={reducedMotion}
        />
      );
    case 1:
      return (
        <ProjectsMockup
          active={active}
          activationId={activationId}
          reducedMotion={reducedMotion}
        />
      );
    case 2:
      return (
        <FinanceMockup
          active={active}
          activationId={activationId}
          reducedMotion={reducedMotion}
        />
      );
    default:
      return (
        <BiDashboardMockup
          active={active}
          activationId={activationId}
          reducedMotion={reducedMotion}
        />
      );
  }
}

export function FeaturesStickySection({
  reducedMotion,
}: FeaturesStickySectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const stepRefs = useRef<(HTMLElement | null)[]>([]);
  const [activeState, setActiveState] = useState({ index: 0, seq: 1 });
  const activeIndex = activeState.index;

  const activateIndex = (idx: number) => {
    setActiveState((prev) =>
      prev.index === idx ? prev : { index: idx, seq: prev.seq + 1 },
    );
  };

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      // Sticky ScrollTrigger hanya pada desktop (>= 1024px)
      mm.add('(min-width: 1024px)', () => {
        stepRefs.current.forEach((stepEl, idx) => {
          if (!stepEl) return;
          ScrollTrigger.create({
            trigger: stepEl,
            start: 'top 52%',
            end: 'bottom 52%',
            onEnter: () => activateIndex(idx),
            onEnterBack: () => activateIndex(idx),
          });
        });
      });

      if (!reducedMotion) {
        mm.add('(max-width: 1023px)', () => {
          gsap.utils.toArray<HTMLElement>('[data-mobile-feature]').forEach((card) => {
            gsap.from(card, {
              y: 18,
              opacity: 0,
              duration: 0.55,
              ease: 'power3.out',
              scrollTrigger: {
                trigger: card,
                start: 'top 84%',
                once: true,
              },
            });
          });
        });
      }
    }, sectionRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  const jumpToFeature = (index: number) => {
    activateIndex(index);
    const el = stepRefs.current[index];
    if (el) {
      el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
    }
  };

  return (
    <section
      ref={sectionRef}
      id="fitur"
      aria-labelledby="features-heading"
      className="py-20 sm:py-28 lg:py-36"
    >
      <div className="mx-auto max-w-[1260px] px-5 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.08em] text-primary uppercase">
            Empat Fitur Utama
          </p>
          <h2
            id="features-heading"
            className="landing-display mt-3 text-[clamp(1.75rem,3vw,2.75rem)] leading-[1.14] font-bold tracking-[-0.025em] text-text"
          >
            Dirancang mengikuti alur nyata agency dan konsultan.
          </h2>
          <p className="mt-4 text-base leading-[1.65] text-body">
            Setiap modul saling terhubung sehingga pekerjaan penjualan, eksekusi tim, dan
            penagihan klien berjalan dalam satu irama.
          </p>
        </div>

        {/* DESKTOP: Sticky Scroll Showcase (>= 1024px) */}
        <div className="mt-16 hidden lg:grid lg:grid-cols-12 lg:items-start lg:gap-12">
          {/* Kolom Kiri: Narasi Bergulir */}
          <div className="col-span-5 space-y-6">
            {FEATURES.map((feature, idx) => {
              const Icon = feature.icon;
              const isActive = activeIndex === idx;
              return (
                <article
                  key={feature.id}
                  ref={(node) => {
                    stepRefs.current[idx] = node;
                  }}
                  onClick={() => activateIndex(idx)}
                  className={`flex min-h-[54vh] cursor-pointer flex-col justify-center rounded-2xl border p-7 transition-[background-color,border-color,opacity,box-shadow] duration-300 ${
                    isActive
                      ? 'border-primary/30 bg-surface opacity-100 shadow-[0_8px_28px_rgba(65,50,205,0.07)]'
                      : 'border-transparent bg-transparent opacity-55 hover:opacity-85'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                        isActive
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-alt text-muted'
                      }`}
                    >
                      <Icon size={18} aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-semibold tracking-wider text-primary uppercase">
                      {feature.number} · {feature.shortLabel}
                    </span>
                  </div>

                  <h3 className="landing-display mt-5 text-2xl leading-[1.25] font-bold tracking-[-0.02em] text-text">
                    {feature.title}
                  </h3>
                  <p className="mt-3 text-sm leading-[1.7] text-body">
                    {feature.description}
                  </p>

                  <ul className="mt-5 space-y-2.5">
                    {feature.points.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2.5 text-sm leading-[1.55] text-text"
                      >
                        <span className="mt-1 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                          <Check size={10} strokeWidth={3} aria-hidden="true" />
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>

          {/* Kolom Kanan: Sticky Mockup Stage */}
          <div className="sticky top-24 col-span-7">
            <div className="rounded-[24px] border border-border bg-surface p-3.5 landing-mockup-shadow">
              {/* Bar Indikator Step Interaktif */}
              <div className="mb-3 flex items-center justify-between gap-2 px-1.5">
                <div
                  role="tablist"
                  aria-label="Pilih fitur utama"
                  className="inline-flex flex-wrap gap-1.5"
                >
                  {FEATURES.map((feature, idx) => {
                    const isSelected = activeIndex === idx;
                    return (
                      <button
                        key={feature.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => jumpToFeature(idx)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                          isSelected
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-alt text-body hover:bg-border/60 hover:text-text'
                        }`}
                      >
                        <span className="font-mono text-[10px] opacity-80">
                          {feature.number}
                        </span>
                        <span>{feature.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
                <span className="text-[11px] font-medium text-muted">
                  Tampilan contoh
                </span>
              </div>

              {/* Viewport Mockup dengan Crossfade Halus */}
              <div className="relative h-[430px] overflow-hidden rounded-[16px] border border-border bg-surface">
                {FEATURES.map((feature, idx) => {
                  const isActive = activeIndex === idx;
                  return (
                    <div
                      key={feature.id}
                      aria-hidden={!isActive}
                      className={`absolute inset-0 transition-[opacity,transform] duration-450 ease-out ${
                        isActive
                          ? 'pointer-events-auto translate-y-0 opacity-100'
                          : 'pointer-events-none translate-y-3 opacity-0'
                      }`}
                    >
                      {renderFeatureMockup(idx, isActive, activeState.seq, reducedMotion)}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* MOBILE & TABLET: Stacked Cards Tanpa Pin (< 1024px) */}
        <div className="mt-10 space-y-8 lg:hidden">
          {FEATURES.map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.id}
                data-mobile-feature
                className="landing-card-shadow overflow-hidden rounded-2xl border border-border bg-surface"
              >
                <div className="p-5 sm:p-6">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary-soft text-primary">
                      <Icon size={17} aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-primary uppercase">
                      {feature.number} · {feature.shortLabel}
                    </span>
                  </div>

                  <h3 className="landing-display mt-4 text-xl font-bold tracking-tight text-text">
                    {feature.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-[1.65] text-body">
                    {feature.description}
                  </p>

                  <ul className="mt-4 space-y-2">
                    {feature.points.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2 text-sm text-text"
                      >
                        <span className="mt-1 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                          <Check size={10} strokeWidth={3} aria-hidden="true" />
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-border bg-canvas/50 p-3 sm:p-4">
                  <div className="overflow-hidden rounded-xl border border-border bg-surface">
                    {renderFeatureMockup(idx, true, 1, reducedMotion)}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
