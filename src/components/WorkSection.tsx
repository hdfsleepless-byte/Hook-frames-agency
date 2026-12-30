import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  WORK_CATEGORIES,
  type WorkCategory,
  type WorkFormat,
  type WorkItem,
} from '../cms/workCollection';
import { Eyebrow } from './BrandPrimitives';
import { WorkMediaPoster } from './WorkMediaPoster';

interface WorkSectionProps {
  items: WorkItem[];
  activeCategory: 'All' | WorkCategory;
  onCategoryChange: (cat: 'All' | WorkCategory) => void;
  onSelectWork: (item: WorkItem, triggerEl: HTMLElement | null) => void;
  onViewOurWorks: () => void;
  showPlaceholderNote: boolean;
  lightboxOpen: boolean;
}

function getFormatWidthClass(format: WorkFormat): string {
  switch (format) {
    case '9:16':
      return 'aspect-[9/16]';
    case '4:5':
      return 'aspect-[4/5]';
    case '1:1':
      return 'aspect-square';
    case '16:9':
      return 'aspect-video max-w-[86vw] sm:max-w-none';
  }
}

export function WorkSection({
  items,
  activeCategory,
  onCategoryChange,
  onSelectWork,
  onViewOurWorks,
  showPlaceholderNote,
  lightboxOpen,
}: WorkSectionProps) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef({
    isDown: false,
    startX: 0,
    startScrollLeft: 0,
    didDrag: false,
  });
  const [isDragging, setIsDragging] = useState(false);

  const scrollRail = (direction: 'prev' | 'next') => {
    const rail = railRef.current;
    if (!rail) return;
    const step = Math.max(300, Math.round(rail.clientWidth * 0.72));
    rail.scrollBy({
      left: direction === 'next' ? step : -step,
      behavior: 'smooth',
    });
  };

  const handleRailKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      scrollRail('next');
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      scrollRail('prev');
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const rail = railRef.current;
    if (!rail) return;

    dragStateRef.current = {
      isDown: true,
      startX: e.clientX,
      startScrollLeft: rail.scrollLeft,
      didDrag: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    const rail = railRef.current;
    if (!state.isDown || !rail) return;

    const deltaX = e.clientX - state.startX;
    if (!state.didDrag && Math.abs(deltaX) > 6) {
      state.didDrag = true;
      setIsDragging(true);
    }

    if (state.didDrag) {
      e.preventDefault();
      rail.scrollLeft = state.startScrollLeft - deltaX;
    }
  };

  const endDrag = () => {
    if (!dragStateRef.current.isDown) return;
    dragStateRef.current.isDown = false;
    setIsDragging(false);
    // Clear didDrag after click phase completes
    window.setTimeout(() => {
      dragStateRef.current.didDrag = false;
    }, 0);
  };

  const railGutter = 'max(20px, calc((100vw - 1240px) / 2 + 20px))';

  return (
    <section id="work" className="scroll-mt-24 py-20 sm:py-28 overflow-x-clip">
      <div className="max-w-[1240px] mx-auto px-5">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8">
          <div>
            <Eyebrow>Selected work</Eyebrow>
            <h2
              className="mt-4 font-bold text-[#F6EFE9] tracking-[-0.035em] leading-[1.05]"
              style={{ fontSize: 'clamp(32px, 4.6vw, 59px)' }}
            >
              Fresh off{' '}
              <span className="font-accent-serif text-[#A69D95] font-normal tracking-normal">
                the render
              </span>
            </h2>
          </div>

          {/* Filter pills + rail scroll controls */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="Filter work by category"
              className="flex flex-wrap items-center gap-2"
            >
              {WORK_CATEGORIES.map((category) => {
                const isActive = activeCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      onCategoryChange(category);
                      if (railRef.current) {
                        railRef.current.scrollTo({ left: 0, behavior: 'auto' });
                      }
                    }}
                    className={`min-h-[44px] px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-[#F6EFE9] text-[#160B05] shadow-[0_6px_20px_-6px_rgba(246,239,233,0.3)]'
                        : 'bg-[#171210] text-[#A69D95] border border-[rgba(255,232,214,0.12)] hover:text-[#F6EFE9] hover:border-[rgba(255,232,214,0.25)]'
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => scrollRail('prev')}
                aria-label="Scroll work rail left"
                className="w-11 h-11 rounded-full border border-[rgba(255,232,214,0.20)] bg-[#171210] text-[#F6EFE9] flex items-center justify-center hover:border-[#FF8F45] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => scrollRail('next')}
                aria-label="Scroll work rail right"
                className="w-11 h-11 rounded-full border border-[rgba(255,232,214,0.20)] bg-[#171210] text-[#F6EFE9] flex items-center justify-center hover:border-[#FF8F45] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Full-bleed horizontal scroll-snap rail aligned to page grid on the left */}
      <div className="mt-10 sm:mt-12 relative">
        {items.length === 0 ? (
          <div className="max-w-[1240px] mx-auto px-5">
            <div className="rounded-[26px] border border-[rgba(255,232,214,0.10)] bg-[#171210] p-12 text-center">
              <p className="text-[#F6EFE9] font-semibold text-lg">
                No items in {activeCategory} yet.
              </p>
              <p className="mt-2 text-sm text-[#A69D95]">
                Switch back to All or add a new item in the Work collection.
              </p>
            </div>
          </div>
        ) : (
          <div
            ref={railRef}
            tabIndex={0}
            onKeyDown={handleRailKeyDown}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={endDrag}
            onMouseLeave={endDrag}
            aria-label="Portfolio work gallery rail. Drag, swipe, or use left and right arrow keys to scroll."
            data-testid="work-rail"
            className={`flex gap-4 overflow-x-auto no-scrollbar py-2 pr-6 focus-visible:outline-none select-none ${
              isDragging
                ? 'cursor-grabbing snap-none'
                : 'cursor-grab snap-x snap-proximity'
            }`}
            style={{
              paddingLeft: railGutter,
              scrollPaddingLeft: railGutter,
            }}
          >
            {items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={(e) => {
                  if (dragStateRef.current.didDrag) {
                    e.preventDefault();
                    return;
                  }
                  onSelectWork(item, e.currentTarget);
                }}
                aria-label={`Open ${item.title} (${item.format} ${item.category})`}
                data-testid={`work-card-${item.id}`}
                className={`group relative shrink-0 snap-start h-[340px] md:h-[460px] ${getFormatWidthClass(
                  item.format
                )} rounded-[26px] overflow-hidden border border-[rgba(255,232,214,0.12)] bg-[#171210] text-left transition-transform duration-200 ease-out hover:-translate-y-1.5 hover:border-[rgba(255,143,69,0.4)] cursor-pointer`}
              >
                <WorkMediaPoster
                  item={item}
                  playOnHover
                  pausePlayback={lightboxOpen}
                  priority={idx < 6}
                  showPlayIcon={item.category !== 'Static' || Boolean(item.videoUrl)}
                />
                <div className="absolute inset-x-0 bottom-0 z-10 p-5">
                  <h3 className="text-[18px] sm:text-[20px] font-bold text-[#F6EFE9] leading-snug line-clamp-2">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs sm:text-[13px] text-[#A69D95]">
                    {item.format} - {item.category}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="max-w-[1240px] mx-auto px-5 mt-5 flex flex-wrap items-center justify-between gap-3">
        {showPlaceholderNote ? (
          <p className="text-xs sm:text-sm text-[#A69D95]">
            Sample slots. Each card becomes one of your videos or ads.
          </p>
        ) : (
          <span />
        )}
        <a
          href="/our-works"
          onClick={(e) => {
            e.preventDefault();
            onViewOurWorks();
          }}
          className="text-sm font-semibold text-[#FF8F45] hover:text-[#F6EFE9] transition-colors py-1"
        >
          View all works &amp; contact &rarr;
        </a>
      </div>
    </section>
  );
}
