import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AlertCircle, Clock, FileSpreadsheet, MessageSquareOff, Receipt } from 'lucide-react';
import { useEffect, useRef } from 'react';

gsap.registerPlugin(ScrollTrigger);

interface ProblemSectionProps {
  reducedMotion: boolean;
}

export function ProblemSection({ reducedMotion }: ProblemSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (reducedMotion || !sectionRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from('[data-problem-head]', {
        y: 18,
        opacity: 0,
        duration: 0.6,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 82%',
          once: true,
        },
      });

      gsap.from('[data-problem-card]', {
        y: 24,
        opacity: 0,
        duration: 0.6,
        stagger: 0.12,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '[data-problem-grid]',
          start: 'top 82%',
          once: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <section
      ref={sectionRef}
      id="masalah"
      aria-labelledby="problem-heading"
      className="py-20 sm:py-28 lg:py-32"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
        <div data-problem-head className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.08em] text-primary uppercase">
            Tantangan Operasional
          </p>
          <h2
            id="problem-heading"
            className="landing-display mt-3 text-[clamp(1.75rem,3vw,2.65rem)] leading-[1.15] font-bold tracking-[-0.025em] text-text"
          >
            Saat klien bertambah, spreadsheet dan chat mulai keteteran.
          </h2>
          <p className="mt-4 text-base leading-[1.65] text-body">
            Tanpa sistem yang menyatukan alur penjualan hingga penagihan, tim habis waktu
            mencari informasi dasar yang seharusnya terlihat dalam sekali pandang.
          </p>
        </div>

        <div
          data-problem-grid
          className="mt-12 grid gap-6 md:grid-cols-3"
        >
          {/* Masalah 1 */}
          <article
            data-problem-card
            className="landing-card-shadow landing-card-shadow-hover flex flex-col rounded-2xl border border-border bg-surface p-6"
          >
            <div
              aria-hidden="true"
              className="rounded-xl border border-border/90 bg-canvas p-3.5"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <FileSpreadsheet size={13} className="text-body" />
                  Leads_Final_v4.xlsx
                </span>
                <span className="rounded bg-danger-soft px-1.5 py-0.5 text-[10px] font-semibold text-danger">
                  Terpisah
                </span>
              </div>
              <div className="mt-2.5 space-y-1.5">
                <div className="flex items-center justify-between rounded-lg border border-border bg-surface px-2.5 py-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-body">
                    <MessageSquareOff size={12} className="text-muted" />
                    Chat klien di grup terpisah
                  </span>
                  <span className="text-[10px] text-muted">3 hari lalu</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-warning-border bg-warning-soft/70 px-2.5 py-2 text-[11px]">
                  <span className="font-medium text-warning">
                    Siapa yang terakhir follow-up?
                  </span>
                  <Clock size={12} className="text-warning" />
                </div>
              </div>
            </div>

            <h3 className="landing-display mt-6 text-lg font-semibold text-text">
              Data klien tercecer
            </h3>
            <p className="mt-2 text-sm leading-[1.65] text-body">
              Kontak prospek di spreadsheet, catatan rapat di dokumen terpisah, dan jadwal
              follow-up di kepala masing-masing PIC membuat peluang mudah terlewat.
            </p>
          </article>

          {/* Masalah 2 */}
          <article
            data-problem-card
            className="landing-card-shadow landing-card-shadow-hover flex flex-col rounded-2xl border border-border bg-surface p-6"
          >
            <div
              aria-hidden="true"
              className="rounded-xl border border-border/90 bg-canvas p-3.5"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-muted">
                <span>Proyek Aktif</span>
                <span className="rounded bg-warning-soft px-1.5 py-0.5 text-[10px] font-semibold text-warning">
                  Belum diperbarui
                </span>
              </div>
              <div className="mt-2.5 space-y-1.5">
                <div className="flex items-center justify-between rounded-lg border border-border bg-surface px-2.5 py-2 text-[11px]">
                  <span className="font-medium text-text">Rebranding Klien A</span>
                  <span className="rounded-full bg-surface-alt px-2 py-0.5 text-[10px] text-muted">
                    Status?
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-border bg-surface px-2.5 py-2 text-[11px]">
                  <span className="font-medium text-text">Audit Strategi Q2</span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-danger">
                    <AlertCircle size={11} />
                    Tersendat
                  </span>
                </div>
              </div>
            </div>

            <h3 className="landing-display mt-6 text-lg font-semibold text-text">
              Status proyek tidak jelas
            </h3>
            <p className="mt-2 text-sm leading-[1.65] text-body">
              Saat deal dimenangkan, konteks penjualan sering hilang di tengah jalan. Sulit
              memastikan proyek mana yang sedang berjalan, butuh review, atau tertahan.
            </p>
          </article>

          {/* Masalah 3 */}
          <article
            data-problem-card
            className="landing-card-shadow landing-card-shadow-hover flex flex-col rounded-2xl border border-border bg-surface p-6"
          >
            <div
              aria-hidden="true"
              className="rounded-xl border border-border/90 bg-canvas p-3.5"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Receipt size={13} className="text-body" />
                  Catatan Pembayaran
                </span>
                <span className="rounded bg-danger-soft px-1.5 py-0.5 text-[10px] font-semibold text-danger">
                  Terlewat
                </span>
              </div>
              <div className="mt-2.5 space-y-1.5">
                <div className="flex items-center justify-between rounded-lg border border-border bg-surface px-2.5 py-2 text-[11px]">
                  <span className="text-body">Termin 2 · Proyek Web</span>
                  <span className="font-semibold text-danger tabular-nums">
                    Belum ditagih
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-danger-border bg-danger-soft/65 px-2.5 py-2 text-[11px]">
                  <span className="font-medium text-danger">Sisa piutang belum direkap</span>
                  <span className="font-semibold text-danger tabular-nums">Rp45 jt</span>
                </div>
              </div>
            </div>

            <h3 className="landing-display mt-6 text-lg font-semibold text-text">
              Tagihan dan termin terlewat
            </h3>
            <p className="mt-2 text-sm leading-[1.65] text-body">
              Pembayaran bertahap yang dicatat manual membuat tim sering lupa menagih termin
              berikutnya dan kesulitan melihat total sisa piutang secara akurat.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
