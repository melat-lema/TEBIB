
import { lazy, Suspense, useEffect, useState } from 'react';
import BackgroundBlobs from './BackgroundBlobs';
import HeroContent from './HeroContent';
import ScrollIndicator from './ScrollIndicator';

const HeroCanvas = lazy(() => import('./HeroCanvas'));

export default function Hero() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Fallback: never keep the hero hidden indefinitely
    const timer = window.setTimeout(() => {
      setReady(true);
    }, 2200);

    return () => window.clearTimeout(timer);
  }, []);

  const handle3DReady = () => {
    setReady(true);
  };

  return (
    <section
      data-ready={ready ? 'true' : 'false'}
      className="hero-stage relative flex min-h-screen items-center justify-center overflow-hidden bg-white"
    >
      <BackgroundBlobs />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-14 pt-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-[1fr_1.15fr] lg:gap-8">
          <div className="order-2 lg:order-1">
            <HeroContent />
          </div>

          <div className="hero-right order-1 h-[440px] w-full lg:order-2 lg:h-[640px]">
            <Suspense fallback={null}>
              <HeroCanvas onReady={handle3DReady} />
            </Suspense>
          </div>
        </div>
      </div>

      <ScrollIndicator />
    </section>
  );
}
