import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  BarChart3,
  Check,
  FolderKanban,
  Kanban,
  Wallet,
} from 'lucide-react';
import { useEffect, useRef } from 'react';

gsap.registerPlugin(ScrollTrigger);

interface SolutionSectionProps {
  reducedMotion: boolean;
}

const FLOW_NODES = [
  {
    step: '01',
    title: 'Prospek & Pipeline',
    desc: 'Catat peluang, jadwalkan follow-up, dan pantau pergerakan hingga Won.',
    icon: Kanban,
    accent: 'bg-info-soft text-info border-info-border',
  },
  {
    step: '02',
    title: 'Proyek Aktif',
    desc: 'Konversi prospek Won menjadi proyek tanpa input ulang data klien.',
    icon: FolderKanban,
    accent: 'bg-primary-soft text-primary border-primary/20',
  },
  {
    step: '03',
    title: 'Pembayaran & Termin',
    desc: 'Rekam cicilan per proyek dengan hitung otomatis total dibayar dan sisa.',
    icon: Wallet,
    accent: 'bg-success-soft text-success border-success-border',
  },
  {
    step: '04',
    title: 'BI Dashboard',
    desc: 'Seluruh angka pipeline, proyek, dan arus kas terangkum real-time.',
    icon: BarChart3,
    accent: 'bg-warning-soft text-warning border-warning-border',
  },
] as const;

const PILLARS = [
  'Satu sumber kebenaran dari kontak pertama hingga pelunasan akhir.',
  'Status proyek dan nilai kontrak selalu sinkron dengan catatan pembayaran.',
  'Tim tidak perlu berpindah antar spreadsheet, chat, dan alat pelacakan terpisah.',
] as const;

export function SolutionSection({ reducedMotion }: SolutionSectionProps) {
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

      tl.from('[data-solution-head]', {
        y: 16,
        opacity: 0,
        duration: 0.48,
        ease: 'power3.out',
      })
        .from(
          '[data-flow-line]',
          {
            scaleX: 0,
            transformOrigin: 'left center',
            duration: 0.55,
            ease: 'power2.inOut',
          },
          '-=0.2',
        )
        .from(
          '[data-flow-node]',
          {
            y: 16,
            scale: 0.97,
            opacity: 0,
            duration: 0.45,
            stagger: 0.07,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          },
          '-=0.4',
        )
        .from(
          '[data-solution-pillar]',
          {
            y: 12,
            opacity: 0,
            duration: 0.42,
            stagger: 0.06,
            ease: 'power3.out',
          },
          '-=0.2',
        );
    }, sectionRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <section
      ref={sectionRef}
      id="solusi"
      aria-labelledby="solution-heading"
      className="border-y border-border/80 bg-surface py-20 sm:py-28 lg:py-32"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
        <div data-solution-head className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-[0.08em] text-primary uppercase">
            Solusi BizzLab CRM
          </p>
          <h2
            id="solution-heading"
            className="landing-display mt-3 text-[clamp(1.75rem,3vw,2.65rem)] leading-[1.15] font-bold tracking-[-0.025em] text-text"
          >
            Satu alur kerja terhubung—dari prospek pertama hingga pelunasan.
          </h2>
          <p className="mt-4 text-base leading-[1.65] text-body">
            BizzLab CRM menyatukan penjualan, eksekusi proyek, pencatatan pembayaran, dan
            ringkasan bisnis sehingga setiap tahap saling meneruskan data secara alami.
          </p>
        </div>

        {/* Diagram Alur Terpadu */}
        <div className="relative mt-14">
          {/* Garis penghubung horizontal (Desktop) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-12 left-12 z-0 hidden h-px -translate-y-1/2 bg-border lg:block"
          >
            <div
              data-flow-line
              className="h-full w-full bg-gradient-to-r from-info via-primary to-success opacity-65"
            />
          </div>

          <div className="relative z-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FLOW_NODES.map((node, index) => {
              const Icon = node.icon;
              const nextNode = FLOW_NODES[index + 1];
              return (
                <div
                  key={node.step}
                  data-flow-node
                  className="landing-card-shadow relative flex flex-col rounded-2xl border border-border bg-canvas p-6"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border ${node.accent}`}
                    >
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-muted tabular-nums">
                      {node.step}
                    </span>
                  </div>

                  <h3 className="landing-display mt-5 text-base font-semibold text-text">
                    {node.title}
                  </h3>
                  <p className="mt-2 text-sm leading-[1.6] text-body">{node.desc}</p>

                  {nextNode && (
                    <span
                      aria-hidden="true"
                      className="mt-4 inline-flex items-center gap-1 text-[11px] font-semibold text-primary lg:hidden"
                    >
                      <span>Berlanjut ke tahap {nextNode.step}</span>
                      <ArrowRight size={12} />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Ringkasan Pilar Nilai */}
        <div className="mt-10 grid gap-4 rounded-2xl border border-border bg-canvas p-6 md:grid-cols-3 md:p-7">
          {PILLARS.map((text) => (
            <div
              key={text}
              data-solution-pillar
              className="flex items-start gap-3"
            >
              <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                <Check size={12} strokeWidth={2.5} aria-hidden="true" />
              </span>
              <p className="text-sm leading-[1.6] font-medium text-text">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
