import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { WorkItem } from '../cms/workCollection';
import { ActionPillButton } from './ActionPillButton';
import { WorkMediaPoster } from './WorkMediaPoster';

interface HeroSectionProps {
  featuredItems: WorkItem[];
  onSelectWork: (item: WorkItem, triggerEl: HTMLElement | null) => void;
  onQuoteClick: () => void;
  onSeeWorkClick: () => void;
  lightboxOpen: boolean;
}

function getCircularOffset(index: number, activeFloat: number, total: number): number {
  if (total === 0) return 0;
  let diff = (index - activeFloat) % total;
  if (diff > total / 2) diff -= total;
  if (diff < -total / 2) diff += total;
  return diff;
}

export function HeroSection({
  featuredItems,
  onSelectWork,
  onQuoteClick,
  onSeeWorkClick,
  lightboxOpen,
}: HeroSectionProps) {
  const total = featuredItems.length;
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragOffsetCards, setDragOffsetCards] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    didDrag: false,
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mobileMq = window.matchMedia('(max-width: 767px)');
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setIsMobile(mobileMq.matches);
    setPrefersReducedMotion(motionMq.matches);
    const onMobile = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    const onMotion = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mobileMq.addEventListener('change', onMobile);
    motionMq.addEventListener('change', onMotion);
    return () => {
      mobileMq.removeEventListener('change', onMobile);
      motionMq.removeEventListener('change', onMotion);
    };
  }, []);

  // Ensure activeIndex stays in bounds when CMS updates
  useEffect(() => {
    if (total > 0 && activeIndex >= total) {
      setActiveIndex(0);
    }
  }, [activeIndex, total]);

  const stepCarousel = useCallback(
    (delta: number) => {
      if (total <= 1) return;
      setActiveIndex((prev) => (prev + delta + total) % total);
    },
    [total]
  );

  // Subtle idle auto-rotation paused during drag, hover, lightbox, or reduced-motion
  useEffect(() => {
    if (total <= 1 || isDragging || isHovered || lightboxOpen || prefersReducedMotion) {
      return;
    }
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setActiveIndex((prev) => (prev + 1) % total);
      }
    }, 5200);
    return () => window.clearInterval(timer);
  }, [isDragging, isHovered, lightboxOpen, prefersReducedMotion, total]);

  const pxPerCard = isMobile ? 165 : 230;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (total <= 1) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointerRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      didDrag: false,
    };
    setIsDragging(true);
    setDragOffsetCards(0);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pointerRef.current;
    if (!p.active || p.pointerId !== e.pointerId) return;
    const dx = e.clientX - p.startX;
    if (!p.didDrag && Math.abs(dx) > 6) {
      p.didDrag = true;
      stageRef.current?.setPointerCapture?.(e.pointerId);
    }
    if (p.didDrag) {
      setDragOffsetCards(dx / pxPerCard);
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pointerRef.current;
    if (!p.active || p.pointerId !== e.pointerId) return;
    const finalDx = e.clientX - p.startX;
    const deltaFloat = -finalDx / pxPerCard;
    const snappedDelta = Math.round(deltaFloat);

    p.active = false;
    setIsDragging(false);
    setDragOffsetCards(0);

    if (p.didDrag) {
      if (snappedDelta !== 0) {
        stepCarousel(snappedDelta);
      } else if (Math.abs(finalDx) > 36) {
        stepCarousel(finalDx < 0 ? 1 : -1);
      }
      window.setTimeout(() => {
        pointerRef.current.didDrag = false;
      }, 0);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepCarousel(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepCarousel(-1);
    }
  };

  // Continuous floating focus position while dragging around the 360° ring
  const focusFloat = activeIndex - dragOffsetCards;

  // Dynamic 360° ring geometry tuned for desktop (1440px) and mobile
  const ringGeometry = useMemo(
    () =>
      isMobile
        ? { radiusX: 195, angleStepDeg: 28, depthZ: 140, cardW: 196, stageH: 430 }
        : { radiusX: 350, angleStepDeg: 26, depthZ: 210, cardW: 248, stageH: 556 },
    [isMobile]
  );

  const activeItem = featuredItems[activeIndex] ?? null;

  return (
    <section
      id="top"
      className="relative pt-8 sm:pt-11 pb-12 sm:pb-16 overflow-x-clip"
    >
      <div className="max-w-[1240px] mx-auto px-5 text-center relative z-10">
        {/* Eyebrow chip */}
        <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#171210]/85 border border-[rgba(255,232,214,0.14)] mb-5">
          <span
            aria-hidden="true"
            className="w-2 h-2 rounded-full bg-[#FF5A1F] shadow-[0_0_10px_2px_rgba(255,90,31,0.85)]"
          />
          <span className="text-xs sm:text-[13px] font-medium text-[#F6EFE9] tracking-wide">
            AI ad studio for brands and dropshippers
          </span>
        </div>

        {/* H1 */}
        <h1
          className="mx-auto font-extrabold text-[#F6EFE9] tracking-[-0.045em] leading-[1.0] max-w-[14ch]"
          style={{ fontSize: 'clamp(42px, 7.2vw, 96px)' }}
        >
          AI-made ads that{' '}
          <span className="font-accent-serif text-[#FF8F45] font-normal tracking-normal inline-block">
            stop the scroll
          </span>
        </h1>

        {/* Supporting copy */}
        <p className="mt-4 mx-auto max-w-[58ch] text-base sm:text-[18px] leading-[1.55] text-[#A69D95]">
          UGC videos, AI commercials, motion graphics and static ads that look like
          a full production team made them. No studio, no actors, no long waits.
        </p>

        {/* Hero CTAs */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3.5">
          <ActionPillButton
            href="/#contact"
            onClick={(e) => {
              e.preventDefault();
              onQuoteClick();
            }}
            variant="primary"
          >
            Get a quote
          </ActionPillButton>
          <ActionPillButton
            href="/collections"
            onClick={(e) => {
              e.preventDefault();
              onSeeWorkClick();
            }}
            variant="secondary"
            showArrow={false}
          >
            See the work
          </ActionPillButton>
        </div>
      </div>

      {/* 360-degree Interactive 3D Video Carousel */}
      {total > 0 && (
        <div
          className="relative mt-6 sm:mt-8 max-w-[1440px] mx-auto px-2 sm:px-6"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {/* Soft side fade masks */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-28 lg:w-44 z-40 bg-gradient-to-r from-[#0B0908] via-[#0B0908]/65 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-28 lg:w-44 z-40 bg-gradient-to-l from-[#0B0908] via-[#0B0908]/65 to-transparent"
          />

          {/* Side carousel controls */}
          {total > 1 && (
            <>
              <button
                type="button"
                onClick={() => stepCarousel(-1)}
                aria-label="Rotate hero carousel left"
                data-testid="hero-carousel-prev"
                className="hidden sm:flex absolute left-4 lg:left-8 top-1/2 -translate-y-1/2 z-50 w-12 h-12 rounded-full bg-[#171210]/90 border border-[rgba(255,232,214,0.22)] text-[#F6EFE9] items-center justify-center hover:border-[#FF8F45] hover:scale-105 transition-all duration-200 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => stepCarousel(1)}
                aria-label="Rotate hero carousel right"
                data-testid="hero-carousel-next"
                className="hidden sm:flex absolute right-4 lg:right-8 top-1/2 -translate-y-1/2 z-50 w-12 h-12 rounded-full bg-[#171210]/90 border border-[rgba(255,232,214,0.22)] text-[#F6EFE9] items-center justify-center hover:border-[#FF8F45] hover:scale-105 transition-all duration-200 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          {/* 3D Carousel Stage */}
          <div
            ref={stageRef}
            tabIndex={0}
            role="region"
            aria-roledescription="carousel"
            aria-label="360-degree featured video reel. Drag, swipe, click side videos, or use left and right arrow keys to rotate."
            onKeyDown={handleKeyDown}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            data-testid="hero-reel-row"
            className={`relative w-full overflow-hidden touch-pan-y select-none focus-visible:outline-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            style={{
              height: `${ringGeometry.stageH}px`,
              perspective: '1300px',
            }}
          >
            <div className="relative w-full h-full flex items-center justify-center [transform-style:preserve-3d]">
              {featuredItems.map((item, idx) => {
                const offset = getCircularOffset(idx, focusFloat, total);
                const absOffset = Math.abs(offset);
                const isCenter = idx === activeIndex && Math.abs(dragOffsetCards) < 0.25;

                // Continuous 360° circular placement with smooth middle enlargement
                const clampedAngleDeg = Math.max(-78, Math.min(78, offset * ringGeometry.angleStepDeg));
                const rad = (offset * ringGeometry.angleStepDeg * Math.PI) / 180;
                const translateX = Math.sin(rad) * (ringGeometry.radiusX * 1.48);
                const translateZ = (Math.cos(rad) - 1) * ringGeometry.depthZ;

                // Enlarge the middle card dramatically; scale down smoothly toward the back
                const scale =
                  absOffset <= 1
                    ? 1.15 - absOffset * 0.27
                    : Math.max(0.56, 0.88 - (absOffset - 1) * 0.16);

                // Hide far-back cards cleanly so DOM stays smooth while orbiting 360°
                const opacity =
                  absOffset <= 2.35
                    ? 1 - absOffset * 0.24
                    : Math.max(0, 0.44 - (absOffset - 2.35) * 0.55);

                const zIndex = Math.round(40 - absOffset * 10);
                const isInteractiveVisible = absOffset <= 3.1;

                // Eager-load images for center & immediate neighbors so cards appear instantly
                const isNearCenter = absOffset <= 2.2;

                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={
                      isCenter
                        ? `Watch featured ad: ${item.title} (${item.category})`
                        : `Rotate to ${item.title} (${item.category})`
                    }
                    aria-current={isCenter ? 'true' : undefined}
                    data-testid={isCenter ? 'hero-active-card' : `hero-card-${item.id}`}
                    data-active={isCenter ? 'true' : 'false'}
                    onClick={(e) => {
                      if (pointerRef.current.didDrag) {
                        e.preventDefault();
                        return;
                      }
                      if (isCenter) {
                        onSelectWork(item, e.currentTarget);
                      } else {
                        stepCarousel(Math.round(offset));
                      }
                    }}
                    className={`group absolute aspect-[9/16] rounded-[26px] overflow-hidden bg-[#171210] text-left will-change-transform ${
                      isDragging || prefersReducedMotion
                        ? ''
                        : 'transition-[transform,opacity,box-shadow,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]'
                    } ${
                      isCenter
                        ? 'border border-[#FF8F45]/55 shadow-[0_30px_90px_-14px_rgba(255,90,31,0.58),0_0_0_1px_rgba(255,143,69,0.30)] cursor-pointer'
                        : 'border border-[rgba(255,232,214,0.14)] shadow-[0_18px_40px_-18px_rgba(0,0,0,0.75)] cursor-pointer hover:border-[rgba(255,143,69,0.42)]'
                    } ${isInteractiveVisible ? '' : 'pointer-events-none'}`}
                    style={{
                      width: `${ringGeometry.cardW}px`,
                      zIndex,
                      opacity,
                      transform: `translate3d(${translateX.toFixed(1)}px, 0px, ${translateZ.toFixed(1)}px) rotateY(${(-clampedAngleDeg * 0.72).toFixed(1)}deg) scale(${scale.toFixed(3)})`,
                    }}
                  >
                    <WorkMediaPoster
                      item={item}
                      autoPlayLoop={isCenter}
                      pausePlayback={lightboxOpen || !isCenter}
                      priority={isNearCenter}
                      showPlayIcon={!isCenter || Boolean(item.videoUrl)}
                    />
                    <div className="absolute inset-x-0 bottom-0 z-10 p-4">
                      <p className="text-sm font-semibold text-[#F6EFE9] leading-snug line-clamp-2">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#A69D95]">
                        {item.format} · {item.category}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quiet carousel indicator & mobile controls */}
          {total > 1 && (
            <div className="mt-3 flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => stepCarousel(-1)}
                aria-label="Previous featured video"
                className="sm:hidden w-10 h-10 rounded-full border border-[rgba(255,232,214,0.18)] bg-[#171210] text-[#F6EFE9] flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex flex-col items-center gap-1.5">
                <p className="text-xs text-[#A69D95] tabular-nums tracking-wide">
                  <span className="text-[#F6EFE9] font-semibold">
                    {String(activeIndex + 1).padStart(2, '0')}
                  </span>{' '}
                  / {String(total).padStart(2, '0')}
                  {activeItem ? (
                    <span className="hidden sm:inline"> · {activeItem.category}</span>
                  ) : null}
                </p>
                <div className="flex items-center gap-1.5" role="tablist" aria-label="Choose featured video">
                  {featuredItems.map((item, idx) => {
                    const active = idx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        aria-label={`Show ${item.title}`}
                        onClick={() => setActiveIndex(idx)}
                        className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                          active
                            ? 'w-6 bg-[#FF8F45]'
                            : 'w-1.5 bg-[#F6EFE9]/25 hover:bg-[#F6EFE9]/50'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => stepCarousel(1)}
                aria-label="Next featured video"
                className="sm:hidden w-10 h-10 rounded-full border border-[rgba(255,232,214,0.18)] bg-[#171210] text-[#F6EFE9] flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
