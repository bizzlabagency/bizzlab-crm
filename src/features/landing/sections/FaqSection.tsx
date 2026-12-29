import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

gsap.registerPlugin(ScrollTrigger);

interface FaqSectionProps {
  reducedMotion: boolean;
}

const FAQ_ITEMS = [
  {
    question: 'Siapa yang paling cocok menggunakan BizzLab CRM?',
    answer:
      'BizzLab CRM dirancang untuk agency digital, studio kreatif, konsultan bisnis maupun teknologi, dan tim jasa berbasis proyek yang ingin memantau prospek, menjalankan proyek, serta melacak pembayaran klien dalam satu tempat.',
  },
  {
    question: 'Apakah satu akun bisa mengelola lebih dari satu workspace?',
    answer:
      'Ya. Anda dapat membuat atau bergabung ke beberapa workspace dengan satu akun, lalu berpindah ruang kerja kapan saja tanpa harus keluar akun. Data setiap workspace tetap terpisah.',
  },
  {
    question: 'Bagaimana alur mengubah prospek yang sudah deal menjadi proyek?',
    answer:
      'Saat prospek masuk ke tahap Won, Anda bisa langsung mengonversinya menjadi proyek aktif. Informasi utama klien dan kategori bisnis otomatis terbawa sehingga tim tidak perlu mengetik ulang.',
  },
  {
    question: 'Apakah mendukung pembayaran bertahap dan proyek Pro Bono?',
    answer:
      'Ya. Untuk proyek reguler, Anda dapat mencatat pembayaran dalam beberapa termin beserta metode dan tanggalnya—sistem otomatis menghitung total dibayar dan sisa tagihan. Proyek Pro Bono juga didukung secara terpisah tanpa memengaruhi kalkulasi piutang.',
  },
  {
    question: 'Bagaimana pengaturan hak akses anggota tim di dalam workspace?',
    answer:
      'Setiap anggota memiliki peran Owner, Admin, atau Member. Pengelola workspace dapat mengontrol siapa yang berhak mencatat pembayaran, mengubah kategori atau status, serta mengundang anggota baru.',
  },
  {
    question: 'Bagaimana ketentuan harga dan masa uji coba gratis BizzLab CRM?',
    answer:
      '[PERLU KONFIRMASI] Detail paket langganan, durasi uji coba gratis, dan batas kapasitas workspace akan diperbarui sesuai informasi resmi.',
  },
] as const;

export function FaqSection({ reducedMotion }: FaqSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  useEffect(() => {
    if (reducedMotion || !sectionRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from('[data-faq-reveal]', {
        y: 18,
        opacity: 0,
        duration: 0.55,
        stagger: 0.07,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: sectionRef.current,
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
      id="faq"
      aria-labelledby="faq-heading"
      className="border-t border-border/80 bg-surface py-20 sm:py-28 lg:py-32"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Kolom Kiri */}
          <div data-faq-reveal className="lg:sticky lg:top-28 lg:col-span-4 lg:self-start">
            <p className="text-xs font-semibold tracking-[0.08em] text-primary uppercase">
              Pertanyaan Umum
            </p>
            <h2
              id="faq-heading"
              className="landing-display mt-3 text-[clamp(1.75rem,3vw,2.45rem)] leading-[1.15] font-bold tracking-[-0.025em] text-text"
            >
              Hal yang sering ditanyakan sebelum mulai.
            </h2>
            <p className="mt-4 text-sm leading-[1.65] text-body">
              Masih memiliki pertanyaan khusus terkait kebutuhan tim atau alur kerja Anda?
              Hubungi tim kami melalui kanal resmi{' '}
              <span className="font-medium text-muted">[PERLU KONFIRMASI]</span>.
            </p>
          </div>

          {/* Kolom Kanan: Accordion */}
          <div className="space-y-3 lg:col-span-8">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIndex === idx;
              const panelId = `faq-panel-${idx}`;
              const triggerId = `faq-trigger-${idx}`;

              return (
                <div
                  key={item.question}
                  data-faq-reveal
                  className={`rounded-2xl border transition-colors duration-200 ${
                    isOpen
                      ? 'border-primary/30 bg-canvas/70'
                      : 'border-border bg-surface hover:border-border-strong'
                  }`}
                >
                  <h3>
                    <button
                      id={triggerId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenIndex(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-6"
                    >
                      <span className="landing-display text-[15px] font-semibold text-text sm:text-base">
                        {item.question}
                      </span>
                      <ChevronDown
                        size={18}
                        aria-hidden="true"
                        className={`shrink-0 text-muted transition-transform duration-300 ${
                          isOpen ? 'rotate-180 text-primary' : ''
                        }`}
                      />
                    </button>
                  </h3>

                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={triggerId}
                    data-open={isOpen}
                    className="landing-accordion-panel"
                  >
                    <div>
                      <p className="px-5 pb-5 text-sm leading-[1.7] text-body sm:px-6">
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
