import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, BarChart3, FolderKanban, UserPlus } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';

gsap.registerPlugin(ScrollTrigger);

interface HowItWorksSectionProps {
  reducedMotion: boolean;
}

const STEPS = [
  {
    number: '01',
    title: 'Buat workspace dan undang tim',
    description:
      'Siapkan workspace untuk agency atau unit bisnis Anda, sesuaikan tahap pipeline serta status proyek, lalu undang anggota tim sesuai perannya.',
    icon: UserPlus,
  },
  {
    number: '02',
    title: 'Kelola prospek dan konversi ke proyek',
    description:
      'Catat prospek beserta jadwal follow-up dan riwayat diskusi. Begitu klien sepakat dan masuk tahap Won, ubah langsung menjadi proyek aktif.',
    icon: FolderKanban,
  },
  {
    number: '03',
    title: 'Catat termin dan pantau laporan bisnis',
    description:
      'Rekam setiap pembayaran klien secara bertahap, cetak ringkasan tagihan atau kwitansi, dan pantau performa bisnis secara real-time di BI Dashboard.',
    icon: BarChart3,
  },
] as const;

export function HowItWorksSection({ reducedMotion }: HowItWorksSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (reducedMotion || !sectionRef.current) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 86%',
          once: true,
        },
      });

      tl.from('[data-how-head]', {
        y: 16,
        opacity: 0,
        duration: 0.48,
        ease: 'power3.out',
      })
        .from(
          '[data-how-connector]',
          {
            scaleX: 0,
            transformOrigin: 'left center',
            duration: 0.55,
            ease: 'power2.out',
          },
          '-=0.2',
        )
        .from(
          '[data-how-step]',
          {
            y: 16,
            opacity: 0,
            duration: 0.45,
            stagger: 0.09,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          },
          '-=0.4',
        );
    }, sectionRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <section
      ref={sectionRef}
      id="cara-kerja"
      aria-labelledby="how-heading"
      className="border-y border-border/80 bg-surface py-20 sm:py-28 lg:py-32"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
        <div
          data-how-head
          className="flex flex-col justify-between gap-6 md:flex-row md:items-end"
        >
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.08em] text-primary uppercase">
              Cara Kerja
            </p>
            <h2
              id="how-heading"
              className="landing-display mt-3 text-[clamp(1.75rem,3vw,2.65rem)] leading-[1.15] font-bold tracking-[-0.025em] text-text"
            >
              Mulai rapi dalam tiga langkah singkat.
            </h2>
          </div>

          <Link
            to="/register"
            className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition-colors hover:text-primary-hover"
          >
            <span>Buat workspace sekarang</span>
            <ArrowRight
              size={15}
              aria-hidden="true"
              className="transition-transform duration-200 group-hover:translate-x-0.5"
            />
          </Link>
        </div>

        <div className="relative mt-14">
          {/* Garis penghubung horizontal desktop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-16 left-16 z-0 hidden h-px -translate-y-1/2 bg-border lg:block"
          >
            <div
              data-how-connector
              className="h-full w-full bg-gradient-to-r from-primary/70 via-primary to-primary/40"
            />
          </div>

          <ol className="relative z-10 grid gap-6 lg:grid-cols-3 lg:gap-8">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.number}
                  data-how-step
                  className="relative flex flex-col rounded-2xl border border-border bg-canvas p-6 sm:p-7"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-primary/25 bg-surface font-mono text-sm font-bold text-primary shadow-[0_2px_10px_rgba(65,50,205,0.10)]">
                      {step.number}
                    </span>
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-surface text-muted">
                      <Icon size={18} aria-hidden="true" />
                    </span>
                  </div>

                  <h3 className="landing-display mt-6 text-lg font-semibold text-text">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-[1.65] text-body">
                    {step.description}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
