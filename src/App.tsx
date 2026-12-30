import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CmsState } from './cms/cmsTypes';
import type { WorkCategory, WorkItem } from './cms/workCollection';
import { getDefaultCmsState, mergeCmsState } from './lib/cmsValidation';
import { getRoutePath, parseRoute, type AppRoute } from './lib/routing';
import {
  filterWorkItems,
  getAdjacentWorkItem,
  getHeroFeaturedItems,
  getSortedWorkItems,
  hasRealVideos,
} from './lib/workHelpers';
import { ContactSection } from './components/ContactSection';
import { CollectionsPage } from './components/CollectionsPage';
import { FaqSection } from './components/FaqSection';
import { Footer, PrivacyModal } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { Navbar } from './components/Navbar';
import { ProcessSection } from './components/ProcessSection';
import { ServicesSection } from './components/ServicesSection';
import { StatementSection } from './components/StatementSection';
import { TickerSection } from './components/TickerSection';
import { SocialContactModal } from './components/SocialContactModal';
import { WorkLightbox } from './components/WorkLightbox';
import { WorkSection } from './components/WorkSection';

const OurWorksPage = lazy(() =>
  import('./components/OurWorksPage').then((m) => ({ default: m.OurWorksPage }))
);

export default function App() {
  const [cmsState, setCmsState] = useState<CmsState>(() => getDefaultCmsState());
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? parseRoute(window.location.pathname) : 'home'
  );
  const [activeCategory, setActiveCategory] = useState<'All' | WorkCategory>('All');
  const [lightboxItem, setLightboxItem] = useState<WorkItem | null>(null);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [socialModalOpen, setSocialModalOpen] = useState(false);

  const lastTriggerRef = useRef<HTMLElement | null>(null);

  const { siteConfig, workItems } = cmsState;

  useEffect(() => {
    let cancelled = false;
    fetch('/api/cms')
      .then((res) => {
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          return null;
        }
        return res.json() as Promise<{ ok?: boolean; state?: Partial<CmsState> }>;
      })
      .then((data) => {
        if (!cancelled && data?.ok && data.state) {
          setCmsState(mergeCmsState(data.state));
        }
      })
      .catch(() => {
        // Keep seeded defaults if offline or statically hosted
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.title =
      route === 'collections'
        ? `Our Collections | ${siteConfig.agencyName}`
        : route === 'our-works'
          ? `All Ad Work & Contact | ${siteConfig.agencyName}`
          : `${siteConfig.agencyName} | AI UGC, Video Ads and AI Commercials`;
  }, [route, siteConfig.agencyName]);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(parseRoute(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute, hash?: string) => {
    const targetPath = getRoutePath(nextRoute) + (hash ?? '');
    if (window.location.pathname + window.location.hash !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute(nextRoute);

    const scrollToHash = (attemptsLeft: number) => {
      if (!hash) {
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }
      const el = document.querySelector(hash);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      if (attemptsLeft > 0) {
        window.requestAnimationFrame(() => scrollToHash(attemptsLeft - 1));
      }
    };

    window.requestAnimationFrame(() => scrollToHash(6));
  }, []);

  const allSorted = useMemo(() => getSortedWorkItems(workItems), [workItems]);
  const heroFeatured = useMemo(() => getHeroFeaturedItems(allSorted), [allSorted]);
  const filteredWork = useMemo(
    () => filterWorkItems(allSorted, activeCategory),
    [allSorted, activeCategory]
  );
  const showPlaceholderNote = useMemo(() => !hasRealVideos(allSorted), [allSorted]);

  const handleOpenLightbox = useCallback(
    (item: WorkItem, triggerEl: HTMLElement | null) => {
      lastTriggerRef.current = triggerEl;
      setLightboxItem(item);
    },
    []
  );

  const handleCloseLightbox = useCallback(() => {
    setLightboxItem(null);
    window.requestAnimationFrame(() => {
      lastTriggerRef.current?.focus();
    });
  }, []);

  const handleNavigateLightbox = useCallback(
    (direction: 'prev' | 'next') => {
      if (!lightboxItem) return;
      const pool = filteredWork.some((w) => w.id === lightboxItem.id)
        ? filteredWork
        : allSorted;
      const next = getAdjacentWorkItem(pool, lightboxItem.id, direction);
      if (next) setLightboxItem(next);
    },
    [allSorted, filteredWork, lightboxItem]
  );

  const goToContact = useCallback(() => {
    if (route === 'collections') {
      navigate('home', '#contact');
      return;
    }
    window.requestAnimationFrame(() => {
      document.querySelector('#contact')?.scrollIntoView({ behavior: 'smooth' });
    });
  }, [navigate, route]);

  const activePool =
    lightboxItem && filteredWork.some((w) => w.id === lightboxItem.id)
      ? filteredWork
      : allSorted;
  const activeLightboxIndex = lightboxItem
    ? activePool.findIndex((w) => w.id === lightboxItem.id)
    : -1;

  return (
    <div className="min-h-screen bg-[#0B0908] text-[#F6EFE9] relative overflow-x-clip">
      {/* Seamless top radial glow starting behind the navigation with zero hard edges */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[980px] overflow-hidden z-0"
      >
        <div
          className="absolute -top-44 left-1/2 -translate-x-1/2 w-[1120px] h-[680px]"
          style={{
            background:
              'radial-gradient(ellipse 65% 60% at 50% 24%, rgba(255, 90, 31, 0.34) 0%, rgba(255, 143, 69, 0.14) 38%, rgba(11, 9, 8, 0) 76%)',
          }}
        />
        <div
          className="absolute -top-24 -left-44 w-[680px] h-[620px]"
          style={{
            background:
              'radial-gradient(circle at 38% 36%, rgba(109, 26, 8, 0.42) 0%, rgba(11, 9, 8, 0) 72%)',
          }}
        />
        <div
          className="absolute -top-20 -right-44 w-[680px] h-[620px]"
          style={{
            background:
              'radial-gradient(circle at 62% 34%, rgba(255, 143, 69, 0.16) 0%, rgba(11, 9, 8, 0) 72%)',
          }}
        />
      </div>

      <Navbar
        agencyName={siteConfig.agencyName}
        currentRoute={route}
        onNavigate={navigate}
        onOpenBrief={goToContact}
        onOpenSocialContact={() => setSocialModalOpen(true)}
      />

      <main className="relative z-10">
        {route === 'collections' ? (
          <CollectionsPage onNavigateHome={() => navigate('home')} />
        ) : route === 'our-works' ? (
          <Suspense fallback={<div className="min-h-[60vh]" />}>
            <OurWorksPage
              siteConfig={siteConfig}
              items={filteredWork}
              activeCategory={activeCategory}
              onCategoryChange={setActiveCategory}
              onSelectWork={handleOpenLightbox}
              showPlaceholderNote={showPlaceholderNote}
              lightboxOpen={lightboxItem !== null}
              onNavigateHome={() => navigate('home')}
            />
          </Suspense>
        ) : (
          <>
            <HeroSection
              featuredItems={heroFeatured}
              onSelectWork={handleOpenLightbox}
              onQuoteClick={goToContact}
              onSeeWorkClick={() => navigate('collections')}
              lightboxOpen={lightboxItem !== null}
            />

            <TickerSection />

            <WorkSection
              items={filteredWork}
              activeCategory={activeCategory}
              onCategoryChange={setActiveCategory}
              onSelectWork={handleOpenLightbox}
              onViewOurWorks={() => navigate('our-works')}
              showPlaceholderNote={showPlaceholderNote}
              lightboxOpen={lightboxItem !== null}
            />

            <ServicesSection />

            <StatementSection />

            <ProcessSection />

            <FaqSection />

            <ContactSection siteConfig={siteConfig} />
          </>
        )}
      </main>

      <Footer
        agencyName={siteConfig.agencyName}
        onNavigate={navigate}
        onOpenContact={goToContact}
        onOpenPrivacy={() => setPrivacyOpen(true)}
      />

      <WorkLightbox
        item={lightboxItem}
        totalCount={activePool.length}
        currentIndex={activeLightboxIndex}
        onClose={handleCloseLightbox}
        onNavigate={handleNavigateLightbox}
      />

      <SocialContactModal
        open={socialModalOpen}
        siteConfig={siteConfig}
        onClose={() => setSocialModalOpen(false)}
      />

      <PrivacyModal
        open={privacyOpen}
        agencyName={siteConfig.agencyName}
        email={siteConfig.email}
        onClose={() => setPrivacyOpen(false)}
      />
    </div>
  );
}
