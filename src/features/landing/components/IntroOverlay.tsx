import gsap from 'gsap';
import { ArrowRight } from 'lucide-react';
import { type RefObject, useCallback, useEffect, useRef } from 'react';

import { BrandMark } from '@/features/landing/components/BrandMark';
import { markIntroSeen } from '@/features/landing/motion/intro-session';

interface IntroOverlayProps {
  navbarLogoRef: RefObject<HTMLDivElement | null>;
  onComplete: () => void;
}

export function IntroOverlay({ navbarLogoRef, onComplete }: IntroOverlayProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const logoWrapRef = useRef<HTMLDivElement>(null);
  const wordmarkRef = useRef<HTMLDivElement>(null);
  const skipBtnRef = useRef<HTMLButtonElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const finishedRef = useRef(false);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    tlRef.current?.kill();
    markIntroSeen();
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finish]);

  useEffect(() => {
    const overlay = overlayRef.current;
    const logoWrap = logoWrapRef.current;
    const wordmark = wordmarkRef.current;
    const skipBtn = skipBtnRef.current;
    if (!overlay || !logoWrap || !wordmark) {
      finish();
      return;
    }

    const isMobile = window.innerWidth < 768;
    const revealDuration = isMobile ? 0.3 : 0.36;
    const holdDuration = isMobile ? 0.18 : 0.24;
    const morphDuration = isMobile ? 0.5 : 0.62;

    const tl = gsap.timeline({
      onComplete: finish,
    });
    tlRef.current = tl;

    tl.fromTo(
      logoWrap,
      { opacity: 0, scale: 0.86, y: 10 },
      { opacity: 1, scale: 1, y: 0, duration: revealDuration, ease: 'power3.out' },
    )
      .fromTo(
        wordmark,
        { opacity: 0, y: 8 },
        { opacity: 1, y: 0, duration: revealDuration * 0.85, ease: 'power3.out' },
        '<0.08',
      )
      .to({}, { duration: holdDuration })
      .add(() => {
        const target = navbarLogoRef.current;
        if (!target || !logoWrap) return;

        const fromRect = logoWrap.getBoundingClientRect();
        const toRect = target.getBoundingClientRect();
        const dx = toRect.left + toRect.width / 2 - (fromRect.left + fromRect.width / 2);
        const dy = toRect.top + toRect.height / 2 - (fromRect.top + fromRect.height / 2);
        const targetScale = toRect.width / Math.max(fromRect.width, 1);

        gsap.to(wordmark, {
          opacity: 0,
          y: -6,
          duration: 0.2,
          ease: 'power2.in',
        });

        if (skipBtn) {
          gsap.to(skipBtn, { opacity: 0, duration: 0.18, ease: 'power2.in' });
        }

        gsap.to(logoWrap, {
          x: dx,
          y: dy,
          scale: targetScale,
          duration: morphDuration,
          ease: 'expo.inOut',
        });

        gsap.to(overlay, {
          backgroundColor: 'rgba(247, 248, 251, 0)',
          duration: morphDuration * 0.72,
          delay: morphDuration * 0.22,
          ease: 'power2.out',
        });
      })
      .to({}, { duration: morphDuration + 0.04 });

    return () => {
      tl.kill();
    };
  }, [finish, navbarLogoRef]);

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-label="Intro BizzLab CRM"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-canvas"
    >
      <button
        ref={skipBtnRef}
        type="button"
        onClick={finish}
        className="fixed top-5 right-5 inline-flex items-center gap-1.5 rounded-full border border-border bg-surface/90 px-3.5 py-1.5 text-xs font-medium text-muted backdrop-blur-sm transition-colors hover:border-border-strong hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:top-6 sm:right-8"
      >
        <span>Lewati</span>
        <ArrowRight size={13} aria-hidden="true" />
      </button>

      <div className="flex flex-col items-center gap-3.5">
        <div
          ref={logoWrapRef}
          className="will-change-transform"
          style={{ opacity: 0 }}
        >
          <BrandMark size={76} />
        </div>
        <div
          ref={wordmarkRef}
          className="flex flex-col items-center gap-1 text-center"
          style={{ opacity: 0 }}
        >
          <span className="landing-display text-xl font-bold tracking-tight text-text">
            BizzLab CRM
          </span>
          <span className="text-xs font-medium tracking-wide text-muted">
            Prospek · Proyek · Pembayaran
          </span>
        </div>
      </div>
    </div>
  );
}
