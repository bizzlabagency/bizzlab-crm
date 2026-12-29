import { useCallback, useEffect, useRef, useState } from 'react';

import { IntroOverlay } from '@/features/landing/components/IntroOverlay';
import { LandingNavbar } from '@/features/landing/components/LandingNavbar';
import { shouldPlayIntro } from '@/features/landing/motion/intro-session';
import { usePrefersReducedMotion } from '@/features/landing/motion/usePrefersReducedMotion';
import { useSmoothScroll } from '@/features/landing/motion/useSmoothScroll';
import { ClosingCtaAndFooter } from '@/features/landing/sections/ClosingCtaAndFooter';
import { FaqSection } from '@/features/landing/sections/FaqSection';
import { FeaturesStickySection } from '@/features/landing/sections/FeaturesStickySection';
import { HeroSection } from '@/features/landing/sections/HeroSection';
import { HowItWorksSection } from '@/features/landing/sections/HowItWorksSection';
import { PricingSection } from '@/features/landing/sections/PricingSection';
import { ProblemSection } from '@/features/landing/sections/ProblemSection';
import { SecurityWorkspaceSection } from '@/features/landing/sections/SecurityWorkspaceSection';
import { SolutionSection } from '@/features/landing/sections/SolutionSection';
import { applyDocumentTheme } from '@/lib/theme';
import '@/features/landing/styles/landing.css';

export function LandingPage() {
  const reducedMotion = usePrefersReducedMotion();
  const [showIntro, setShowIntro] = useState(() => shouldPlayIntro(reducedMotion));
  const navbarLogoRef = useRef<HTMLDivElement>(null);

  const { scrollToSection } = useSmoothScroll(reducedMotion || showIntro);

  // Jaga agar halaman publik landing page selalu tampil dalam palet editorial resminya.
  useEffect(() => {
    applyDocumentTheme('default', false);
  }, []);

  const handleIntroComplete = useCallback(() => {
    setShowIntro(false);
  }, []);

  return (
    <div id="top" className="landing-root min-h-dvh">
      {showIntro && (
        <IntroOverlay
          navbarLogoRef={navbarLogoRef}
          onComplete={handleIntroComplete}
        />
      )}

      <LandingNavbar
        logoSlotRef={navbarLogoRef}
        hideLogoMark={showIntro}
        onNavigateSection={scrollToSection}
      />

      <main id="konten-utama">
        <HeroSection
          ready={!showIntro}
          reducedMotion={reducedMotion}
          onExploreClick={() => scrollToSection('#cara-kerja')}
        />
        <ProblemSection reducedMotion={reducedMotion} />
        <SolutionSection reducedMotion={reducedMotion} />
        <FeaturesStickySection reducedMotion={reducedMotion} />
        <HowItWorksSection reducedMotion={reducedMotion} />
        <SecurityWorkspaceSection reducedMotion={reducedMotion} />
        <PricingSection />
        <FaqSection reducedMotion={reducedMotion} />
        <ClosingCtaAndFooter
          reducedMotion={reducedMotion}
          onNavigateSection={scrollToSection}
        />
      </main>
    </div>
  );
}
