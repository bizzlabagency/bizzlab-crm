import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  FolderKanban,
  Kanban,
  LayoutDashboard,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';

import { BrandMark } from '@/features/landing/components/BrandMark';

gsap.registerPlugin(ScrollTrigger);

interface HeroSectionProps {
  ready: boolean;
  reducedMotion: boolean;
  onExploreClick: () => void;
}

const PIPELINE_BARS = [
  { label: 'Kualifikasi', count: 7, pct: 76, color: 'bg-info' },
  { label: 'Proposal', count: 5, pct: 58, color: 'bg-primary' },
  { label: 'Negosiasi', count: 4, pct: 46, color: 'bg-warning' },
  { label: 'Won', count: 2, pct: 28, color: 'bg-success' },
] as const;

const MONTHLY_REVENUE = [
  { month: 'Okt', heightPct: 44, label: 'Rp78 jt' },
  { month: 'Nov', heightPct: 58, label: 'Rp96 jt' },
  { month: 'Des', heightPct: 52, label: 'Rp88 jt' },
  { month: 'Jan', heightPct: 72, label: 'Rp118 jt' },
  { month: 'Feb', heightPct: 84, label: 'Rp134 jt' },
  { month: 'Mar', heightPct: 96, label: 'Rp152 jt' },
] as const;

function formatCompactRp(value: number): string {
  return `Rp${Math.round(value).toLocaleString('id-ID')} jt`;
}

export function HeroSection({
  ready,
  reducedMotion,
  onExploreClick,
}: HeroSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const mockupWrapRef = useRef<HTMLDivElement>(null);
  const prospectsValRef = useRef<HTMLSpanElement>(null);
  const projectsValRef = useRef<HTMLSpanElement>(null);
  const paidValRef = useRef<HTMLSpanElement>(null);
  const outstandingValRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!ready) return;
    const section = sectionRef.current;
    if (!section) return;

    if (reducedMotion) {
      if (prospectsValRef.current) prospectsValRef.current.textContent = '18';
      if (projectsValRef.current) projectsValRef.current.textContent = '9';
      if (paidValRef.current) paidValRef.current.textContent = 'Rp612 jt';
      if (outstandingValRef.current) outstandingValRef.current.textContent = 'Rp172 jt';
      return;
    }

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      gsap.from('[data-hero-stagger]', {
        y: 20,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      gsap.from(mockupWrapRef.current, {
        y: 28,
        scale: 0.985,
        opacity: 0,
        duration: 0.82,
        delay: 0.22,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      gsap.from('[data-hero-bar]', {
        scaleX: 0,
        transformOrigin: 'left center',
        duration: 0.85,
        delay: 0.45,
        stagger: 0.07,
        ease: 'power3.out',
      });

      gsap.from('[data-hero-col]', {
        scaleY: 0,
        transformOrigin: 'bottom center',
        duration: 0.8,
        delay: 0.5,
        stagger: 0.06,
        ease: 'power3.out',
      });

      // Animasi angka KPI menghitung naik tanpa layout shift (tabular-nums)
      const counters = { prospects: 0, projects: 0, paid: 0, outstanding: 0 };
      gsap.to(counters, {
        prospects: 18,
        projects: 9,
        paid: 612,
        outstanding: 172,
        duration: 1.15,
        delay: 0.35,
        ease: 'power2.out',
        onUpdate: () => {
          if (prospectsValRef.current) {
            prospectsValRef.current.textContent = String(Math.round(counters.prospects));
          }
          if (projectsValRef.current) {
            projectsValRef.current.textContent = String(Math.round(counters.projects));
          }
          if (paidValRef.current) {
            paidValRef.current.textContent = formatCompactRp(counters.paid);
          }
          if (outstandingValRef.current) {
            outstandingValRef.current.textContent = formatCompactRp(counters.outstanding);
          }
        },
      });

      // Parallax halus khusus desktop (gpu transform only)
      mm.add('(min-width: 1024px)', () => {
        if (!mockupWrapRef.current) return;
        gsap.to(mockupWrapRef.current, {
          y: -22,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.8,
          },
        });
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [ready, reducedMotion]);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="hero-heading"
      className="landing-hero-grid relative border-b border-border/70 pt-14 pb-20 sm:pt-20 sm:pb-28 lg:pt-24 lg:pb-32"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <div
            data-hero-stagger
            className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-surface/90 px-3.5 py-1.5 text-xs font-semibold text-primary shadow-[0_1px_3px_rgba(65,50,205,0.08)]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
            <span>CRM &amp; Operasional untuk Agency dan Konsultan</span>
          </div>

          <h1
            id="hero-heading"
            data-hero-stagger
            className="landing-display mt-6 text-[clamp(2.2rem,4.5vw,3.75rem)] leading-[1.08] font-bold tracking-[-0.03em] text-text"
          >
            Prospek, proyek, dan pembayaran dalam satu tempat.
          </h1>

          <p
            data-hero-stagger
            className="mx-auto mt-5 max-w-2xl text-base leading-[1.65] text-body sm:text-lg"
          >
            Pantau pipeline klien, jalankan proyek tanpa lepas konteks, dan lacak setiap
            termin pembayaran dari satu dashboard yang rapi—dibangun khusus untuk ritme
            kerja agency dan tim konsultan.
          </p>

          <div
            data-hero-stagger
            className="mt-8 flex flex-wrap items-center justify-center gap-3.5"
          >
            <Link
              to="/register"
              className="group inline-flex h-12 items-center gap-2 rounded-[10px] bg-primary px-6 text-sm font-semibold text-on-primary shadow-[0_2px_4px_rgba(65,50,205,0.28),0_10px_24px_rgba(65,50,205,0.20)] transition-[transform,background-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-[0_6px_20px_rgba(65,50,205,0.28)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-[15px]"
            >
              <span>Coba gratis</span>
              <ArrowRight
                size={16}
                aria-hidden="true"
                className="transition-transform duration-200 group-hover:translate-x-0.5"
              />
            </Link>

            <button
              type="button"
              onClick={onExploreClick}
              className="inline-flex h-12 items-center gap-2 rounded-[10px] border border-border-strong bg-surface px-5 text-sm font-semibold text-text shadow-[0_1px_2px_rgba(20,26,42,0.04)] transition-[transform,border-color,background-color] duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:bg-surface-alt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-[15px]"
            >
              <span>Lihat cara kerja</span>
            </button>
          </div>
        </div>

        {/* Mockup Dashboard HTML/CSS/SVG */}
        <div
          ref={mockupWrapRef}
          className="mx-auto mt-14 max-w-[1160px] will-change-transform sm:mt-16"
        >
          <div
            aria-label="Pratinjau tampilan dashboard BizzLab CRM dengan data contoh"
            className="landing-mockup-shadow overflow-hidden rounded-[22px] border border-border bg-surface"
          >
            {/* Window Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-canvas/85 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
                  <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
                  <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
                </div>
                <div className="h-4 w-px bg-border" aria-hidden="true" />
                <div className="flex items-center gap-2">
                  <BrandMark size={18} />
                  <span className="text-xs font-semibold text-text">
                    Studio Karsa Digital
                  </span>
                  <span className="hidden rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary sm:inline-block">
                    Workspace Contoh
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px] font-medium text-muted">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-text">
                  <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
                  12 bulan terakhir
                </span>
              </div>
            </div>

            {/* App Body */}
            <div className="grid lg:grid-cols-[204px_1fr]">
              {/* Mini Sidebar (Desktop) */}
              <aside
                aria-hidden="true"
                className="hidden border-r border-border bg-surface p-3.5 lg:block"
              >
                <p className="px-2.5 text-[11px] font-semibold tracking-wider text-muted uppercase">
                  Menu Utama
                </p>
                <ul className="mt-2.5 space-y-1 text-xs font-medium">
                  <li className="flex items-center gap-2.5 rounded-lg bg-primary-soft px-2.5 py-2 text-primary">
                    <LayoutDashboard size={15} />
                    <span>Dashboard</span>
                  </li>
                  <li className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-muted">
                    <Users size={15} />
                    <span>Prospek</span>
                  </li>
                  <li className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-muted">
                    <Kanban size={15} />
                    <span>Pipeline</span>
                  </li>
                  <li className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-muted">
                    <FolderKanban size={15} />
                    <span>Proyek</span>
                  </li>
                  <li className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-muted">
                    <Wallet size={15} />
                    <span>Pembayaran</span>
                  </li>
                  <li className="flex items-center justify-between rounded-lg px-2.5 py-2 text-muted">
                    <span className="flex items-center gap-2.5">
                      <Bell size={15} />
                      <span>Notifikasi</span>
                    </span>
                    <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-on-primary tabular-nums">
                      3
                    </span>
                  </li>
                </ul>
              </aside>

              {/* Dashboard Content */}
              <div className="bg-canvas/55 p-4 sm:p-6">
                {/* Perlu Perhatian Strip */}
                <div className="rounded-xl border border-border bg-surface p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wide text-muted uppercase">
                      Perlu Perhatian Hari Ini
                    </span>
                    <span className="text-[11px] text-muted">Data ilustrasi</span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-warning-border bg-warning-soft px-2.5 py-1.5 text-xs font-medium text-warning">
                      <Clock size={13} aria-hidden="true" />
                      <span>2 follow-up hari ini</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-success-border bg-success-soft px-2.5 py-1.5 text-xs font-medium text-success">
                      <Sparkles size={13} aria-hidden="true" />
                      <span>1 prospek Won siap dikonversi</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-info-border bg-info-soft px-2.5 py-1.5 text-xs font-medium text-info tabular-nums">
                      <Wallet size={13} className="shrink-0" aria-hidden="true" />
                      <span>
                        3 proyek menunggu pelunasan ·{' '}
                        <span className="whitespace-nowrap">Rp172 jt</span>
                      </span>
                    </span>
                  </div>
                </div>

                {/* 4 KPI Cards */}
                <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <div className="rounded-xl border border-border bg-surface p-3.5 sm:p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-muted">Prospek aktif</span>
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-info-soft text-info">
                        <Users size={14} aria-hidden="true" />
                      </span>
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span
                        ref={prospectsValRef}
                        className="landing-display text-xl font-bold text-text tabular-nums sm:text-2xl"
                      >
                        18
                      </span>
                      <span className="rounded-full bg-success-soft px-1.5 py-0.5 text-[10px] font-semibold text-success tabular-nums">
                        Win 42%
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted tabular-nums">
                      Potensi Rp485 jt
                    </p>
                  </div>

                  <div className="rounded-xl border border-border bg-surface p-3.5 sm:p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-muted">Proyek berjalan</span>
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary-soft text-primary">
                        <FolderKanban size={14} aria-hidden="true" />
                      </span>
                    </div>
                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span
                        ref={projectsValRef}
                        className="landing-display text-xl font-bold text-text tabular-nums sm:text-2xl"
                      >
                        9
                      </span>
                      <span className="text-xs text-muted tabular-nums">/ 14 total</span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted">7 Reguler · 2 Pro Bono</p>
                  </div>

                  <div className="rounded-xl border border-border bg-surface p-3.5 sm:p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-muted">Total dibayar</span>
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-success-soft text-success">
                        <CheckCircle2 size={14} aria-hidden="true" />
                      </span>
                    </div>
                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span
                        ref={paidValRef}
                        className="landing-display text-xl font-bold text-text tabular-nums sm:text-2xl"
                      >
                        Rp612 jt
                      </span>
                      <span className="rounded-full bg-success-soft px-1.5 py-0.5 text-[10px] font-semibold text-success tabular-nums">
                        78%
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-alt">
                      <div
                        data-hero-bar
                        className="h-full rounded-full bg-success"
                        style={{ width: '78%' }}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-surface p-3.5 sm:p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-muted">Sisa tagihan</span>
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-warning-soft text-warning">
                        <Wallet size={14} aria-hidden="true" />
                      </span>
                    </div>
                    <div className="mt-2">
                      <span
                        ref={outstandingValRef}
                        className="landing-display text-xl font-bold text-text tabular-nums sm:text-2xl"
                      >
                        Rp172 jt
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted">
                      3 proyek menunggu lunas
                    </p>
                  </div>
                </div>

                {/* Bottom Analytics Panels */}
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {/* Pipeline Breakdown */}
                  <div className="rounded-xl border border-border bg-surface p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-text">
                        Sebaran Pipeline Prospek
                      </p>
                      <span className="text-[11px] font-medium text-muted tabular-nums">
                        18 aktif
                      </span>
                    </div>
                    <div className="mt-3.5 space-y-2.5">
                      {PIPELINE_BARS.map((row) => (
                        <div key={row.label} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-medium text-body">{row.label}</span>
                            <span className="font-semibold text-text tabular-nums">
                              {row.count} deal
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-surface-alt">
                            <div
                              data-hero-bar
                              className={`h-full rounded-full ${row.color}`}
                              style={{ width: `${row.pct}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Monthly Revenue Chart */}
                  <div className="rounded-xl border border-border bg-surface p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-text">
                        Tren Pembayaran Masuk
                      </p>
                      <span className="text-[11px] font-semibold text-primary tabular-nums">
                        6 bulan terakhir
                      </span>
                    </div>
                    <div
                      className="mt-4 grid h-[120px] grid-cols-6 items-end gap-2.5 pt-2"
                      aria-hidden="true"
                    >
                      {MONTHLY_REVENUE.map((item, idx) => (
                        <div
                          key={item.month}
                          className="group flex h-full flex-col items-center justify-end gap-1.5"
                        >
                          <div className="relative flex w-full flex-1 items-end">
                            <div
                              data-hero-col
                              className={`w-full rounded-t-md transition-colors duration-200 ${
                                idx === MONTHLY_REVENUE.length - 1
                                  ? 'bg-primary'
                                  : 'bg-primary/20 group-hover:bg-primary/45'
                              }`}
                              style={{ height: `${item.heightPct}%` }}
                              title={`${item.month}: ${item.label}`}
                            />
                          </div>
                          <span className="text-[10px] font-medium text-muted">
                            {item.month}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
