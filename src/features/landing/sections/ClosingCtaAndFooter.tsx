import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';

import { BrandMark } from '@/features/landing/components/BrandMark';

gsap.registerPlugin(ScrollTrigger);

interface ClosingCtaAndFooterProps {
  reducedMotion: boolean;
  onNavigateSection: (selector: string) => void;
}

export function ClosingCtaAndFooter({
  reducedMotion,
  onNavigateSection,
}: ClosingCtaAndFooterProps) {
  const ctaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reducedMotion || !ctaRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from(ctaRef.current, {
        y: 22,
        scale: 0.985,
        opacity: 0,
        duration: 0.65,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: ctaRef.current,
          start: 'top 85%',
          once: true,
        },
      });
    }, ctaRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  const handleAnchor = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    event.preventDefault();
    onNavigateSection(href);
  };

  return (
    <>
      {/* CTA Penutup — Kontras Deep Midnight Indigo */}
      <section aria-labelledby="closing-cta-heading" className="py-20 sm:py-24">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
          <div
            ref={ctaRef}
            className="relative overflow-hidden rounded-[28px] border border-midnight-border bg-midnight px-6 py-14 text-center shadow-[0_24px_64px_-16px_rgba(15,20,38,0.45)] sm:px-12 sm:py-20"
          >
            {/* Ambient glow aksen logo */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-28 left-1/2 h-72 w-[520px] -translate-x-1/2 rounded-full opacity-35 blur-3xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(65,50,205,0.9) 0%, rgba(65,50,205,0) 70%)',
              }}
            />

            {/* Watermark monogram resmi */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -bottom-10 opacity-[0.06]"
            >
              <BrandMark variant="white" size={220} />
            </div>

            <div className="relative mx-auto max-w-2xl">
              <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-midnight-border bg-midnight-surface/80 px-3.5 py-1.5 text-xs font-medium text-midnight-muted">
                <BrandMark variant="white" size={16} />
                <span>BizzLab CRM</span>
              </div>

              <h2
                id="closing-cta-heading"
                className="landing-display mt-6 text-[clamp(1.75rem,3.4vw,2.75rem)] leading-[1.14] font-bold tracking-[-0.025em] text-on-primary"
              >
                Siap menyatukan prospek, proyek, dan pembayaran tim Anda?
              </h2>

              <p className="mx-auto mt-4 max-w-xl text-base leading-[1.65] text-midnight-muted">
                Buat workspace pertama Anda dan rasakan alur kerja agency serta konsultan
                yang lebih tenang, terstruktur, dan mudah dipantau.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
                <Link
                  to="/register"
                  className="group inline-flex h-12 items-center gap-2 rounded-[10px] bg-surface px-6 text-sm font-semibold text-midnight shadow-[0_4px_18px_rgba(0,0,0,0.22)] transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-surface sm:text-[15px]"
                >
                  <span>Coba gratis</span>
                  <ArrowRight
                    size={16}
                    aria-hidden="true"
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  />
                </Link>

                <Link
                  to="/login"
                  className="inline-flex h-12 items-center rounded-[10px] border border-midnight-border bg-midnight-surface/75 px-5 text-sm font-semibold text-on-primary transition-colors hover:border-midnight-muted/50 hover:bg-midnight-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-surface sm:text-[15px]"
                >
                  Masuk ke akun
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-surface pt-14 pb-10">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
            {/* Identitas Brand */}
            <div className="lg:col-span-5">
              <a
                href="#top"
                onClick={(e) => handleAnchor(e, '#top')}
                className="inline-flex items-center gap-2.5"
              >
                <BrandMark size={28} />
                <span className="landing-display text-base font-bold tracking-tight text-text">
                  BizzLab <span className="text-primary">CRM</span>
                </span>
              </a>
              <p className="mt-3.5 max-w-sm text-sm leading-[1.65] text-body">
                Platform CRM dan operasional untuk membantu agency serta konsultan memantau
                prospek, menjalankan proyek, dan melacak pembayaran klien dari satu
                dashboard.
              </p>
              <p className="mt-4 text-xs text-muted">
                Kontak resmi: [PERLU KONFIRMASI]
              </p>
            </div>

            {/* Navigasi Produk */}
            <div className="lg:col-span-2">
              <p className="text-xs font-semibold tracking-wider text-text uppercase">
                Produk
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-body">
                <li>
                  <a
                    href="#masalah"
                    onClick={(e) => handleAnchor(e, '#masalah')}
                    className="transition-colors hover:text-primary"
                  >
                    Tantangan
                  </a>
                </li>
                <li>
                  <a
                    href="#fitur"
                    onClick={(e) => handleAnchor(e, '#fitur')}
                    className="transition-colors hover:text-primary"
                  >
                    Fitur Utama
                  </a>
                </li>
                <li>
                  <a
                    href="#cara-kerja"
                    onClick={(e) => handleAnchor(e, '#cara-kerja')}
                    className="transition-colors hover:text-primary"
                  >
                    Cara Kerja
                  </a>
                </li>
                <li>
                  <a
                    href="#keamanan"
                    onClick={(e) => handleAnchor(e, '#keamanan')}
                    className="transition-colors hover:text-primary"
                  >
                    Keamanan
                  </a>
                </li>
                <li>
                  <a
                    href="#faq"
                    onClick={(e) => handleAnchor(e, '#faq')}
                    className="transition-colors hover:text-primary"
                  >
                    FAQ
                  </a>
                </li>
              </ul>
            </div>

            {/* Akun */}
            <div className="lg:col-span-2">
              <p className="text-xs font-semibold tracking-wider text-text uppercase">
                Akun
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-body">
                <li>
                  <Link to="/register" className="transition-colors hover:text-primary">
                    Coba gratis
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="transition-colors hover:text-primary">
                    Masuk
                  </Link>
                </li>
              </ul>
            </div>

            {/* Legal & Informasi */}
            <div className="lg:col-span-3">
              <p className="text-xs font-semibold tracking-wider text-text uppercase">
                Informasi &amp; Legal
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-muted">
                <li>Kebijakan Privasi [PERLU KONFIRMASI]</li>
                <li>Syarat &amp; Ketentuan [PERLU KONFIRMASI]</li>
                <li>Media Sosial &amp; Alamat [PERLU KONFIRMASI]</li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-xs text-muted">
            <p>© 2026 BizzLab CRM. [PERLU KONFIRMASI — entitas hukum resmi]</p>
            <p>Prospek, proyek, dan pembayaran dalam satu tempat.</p>
          </div>
        </div>
      </footer>
    </>
  );
}
