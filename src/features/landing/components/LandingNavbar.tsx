import { ArrowRight, Menu, X } from 'lucide-react';
import { type RefObject, useEffect, useState } from 'react';
import { Link } from 'react-router';

import { BrandMark } from '@/features/landing/components/BrandMark';

interface LandingNavbarProps {
  logoSlotRef: RefObject<HTMLDivElement | null>;
  hideLogoMark: boolean;
  onNavigateSection: (selector: string) => void;
}

const NAV_ITEMS = [
  { label: 'Fitur', href: '#fitur' },
  { label: 'Cara Kerja', href: '#cara-kerja' },
  { label: 'Keamanan', href: '#keamanan' },
  { label: 'Harga', href: '#harga' },
  { label: 'FAQ', href: '#faq' },
] as const;

export function LandingNavbar({
  logoSlotRef,
  hideLogoMark,
  onNavigateSection,
}: LandingNavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleNavClick = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    event.preventDefault();
    setMobileOpen(false);
    onNavigateSection(href);
  };

  return (
    <header
      className={`sticky top-0 z-40 transition-[background-color,border-color,box-shadow] duration-250 ${
        scrolled
          ? 'border-b border-border/90 bg-surface/90 shadow-[0_2px_12px_rgba(20,26,42,0.04)] backdrop-blur-md'
          : 'border-b border-transparent bg-canvas/80 backdrop-blur-sm'
      }`}
    >
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-primary"
      >
        Langsung ke konten utama
      </a>

      <div className="mx-auto flex h-[72px] max-w-[1200px] items-center justify-between gap-4 px-5 sm:px-6 lg:px-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onNavigateSection('#top');
          }}
          className="inline-flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
          aria-label="BizzLab CRM — Kembali ke atas"
        >
          <div
            ref={logoSlotRef}
            className="flex h-8 w-8 items-center justify-center transition-opacity duration-150"
            style={{ opacity: hideLogoMark ? 0 : 1 }}
          >
            <BrandMark size={30} />
          </div>
          <span className="landing-display text-[17px] font-bold tracking-tight text-text">
            BizzLab <span className="text-primary">CRM</span>
          </span>
        </a>

        <nav aria-label="Navigasi landing page" className="hidden items-center gap-8 md:flex">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => handleNavClick(e, item.href)}
              className="landing-nav-link text-sm font-medium text-body transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            to="/login"
            className="rounded-[10px] px-3.5 py-2 text-sm font-medium text-body transition-colors hover:bg-surface-alt hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Masuk
          </Link>
          <Link
            to="/register"
            className="group inline-flex items-center gap-1.5 rounded-[10px] bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary shadow-[0_1px_2px_rgba(65,50,205,0.28),0_4px_12px_rgba(65,50,205,0.18)] transition-[transform,background-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-[0_4px_14px_rgba(65,50,205,0.28)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span>Coba gratis</span>
            <ArrowRight
              size={15}
              aria-hidden="true"
              className="transition-transform duration-200 group-hover:translate-x-0.5"
            />
          </Link>
        </div>

        <button
          type="button"
          aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
          aria-expanded={mobileOpen}
          aria-controls="landing-mobile-menu"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-border bg-surface text-text transition-colors hover:bg-surface-alt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:hidden"
        >
          {mobileOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
      </div>

      {mobileOpen && (
        <div
          id="landing-mobile-menu"
          className="border-t border-border bg-surface px-5 pt-3 pb-5 shadow-lg md:hidden"
        >
          <nav aria-label="Menu mobile" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleNavClick(e, item.href)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-body transition-colors hover:bg-surface-alt hover:text-text"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2.5 border-t border-border pt-4">
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              className="inline-flex h-11 items-center justify-center rounded-[10px] border border-border bg-surface text-sm font-semibold text-text transition-colors hover:bg-surface-alt"
            >
              Masuk
            </Link>
            <Link
              to="/register"
              onClick={() => setMobileOpen(false)}
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-[10px] bg-primary text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
            >
              <span>Coba gratis</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
