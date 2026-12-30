import { ArrowLeft } from 'lucide-react';
import type { SiteConfig } from '../cms/siteConfig';
import {
  WORK_CATEGORIES,
  type WorkCategory,
  type WorkFormat,
  type WorkItem,
} from '../cms/workCollection';
import { Eyebrow } from './BrandPrimitives';
import { ContactSection } from './ContactSection';
import { WorkMediaPoster } from './WorkMediaPoster';

interface OurWorksPageProps {
  siteConfig: SiteConfig;
  items: WorkItem[];
  activeCategory: 'All' | WorkCategory;
  onCategoryChange: (cat: 'All' | WorkCategory) => void;
  onSelectWork: (item: WorkItem, triggerEl: HTMLElement | null) => void;
  showPlaceholderNote: boolean;
  lightboxOpen: boolean;
  onNavigateHome: () => void;
}

function getCardAspectClass(format: WorkFormat): string {
  switch (format) {
    case '9:16':
      return 'aspect-[9/16]';
    case '4:5':
      return 'aspect-[4/5]';
    case '1:1':
      return 'aspect-square';
    case '16:9':
      return 'aspect-video';
  }
}

export function OurWorksPage({
  siteConfig,
  items,
  activeCategory,
  onCategoryChange,
  onSelectWork,
  showPlaceholderNote,
  lightboxOpen,
  onNavigateHome,
}: OurWorksPageProps) {
  return (
    <div data-testid="our-works-page">
      {/* Page Hero */}
      <section className="relative pt-10 sm:pt-16 pb-12 sm:pb-16">
        <div className="max-w-[1240px] mx-auto px-5">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHome();
            }}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#A69D95] hover:text-[#F6EFE9] transition-colors py-2 mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to home</span>
          </a>

          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8">
            <div>
              <Eyebrow>Our works</Eyebrow>
              <h1
                className="mt-4 font-extrabold text-[#F6EFE9] tracking-[-0.04em] leading-[1.02] max-w-[16ch]"
                style={{ fontSize: 'clamp(38px, 6vw, 76px)' }}
              >
                All ad{' '}
                <span className="font-accent-serif text-[#FF8F45] font-normal tracking-normal">
                  work
                </span>
              </h1>
              <p className="mt-5 max-w-[56ch] text-base sm:text-[18px] leading-[1.55] text-[#A69D95]">
                Browse every AI UGC video, commercial, motion spot and static ad
                in one place, and reach out when you are ready to launch.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Full Works Gallery */}
      <section
        id="our-works-grid"
        className="scroll-mt-24 pb-20 sm:pb-24"
      >
        <div className="max-w-[1240px] mx-auto px-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-8 border-b border-[rgba(255,232,214,0.10)]">
            <div
              role="tablist"
              aria-label="Filter our works by category"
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
                    onClick={() => onCategoryChange(category)}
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

            <p className="text-sm text-[#A69D95] tabular-nums">
              {items.length} {items.length === 1 ? 'item' : 'items'}
            </p>
          </div>

          {items.length === 0 ? (
            <div className="mt-10 rounded-[26px] border border-[rgba(255,232,214,0.10)] bg-[#171210] p-12 text-center">
              <p className="text-[#F6EFE9] font-semibold text-lg">
                No items in {activeCategory} yet.
              </p>
              <p className="mt-2 text-sm text-[#A69D95]">
                Switch back to All to browse the rest of our work.
              </p>
            </div>
          ) : (
            <div
              data-testid="our-works-gallery-grid"
              className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-start"
            >
              {items.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={(e) => onSelectWork(item, e.currentTarget)}
                  aria-label={`Open ${item.title} (${item.format} ${item.category})`}
                  data-testid={`our-works-card-${item.id}`}
                  className={`group relative w-full ${getCardAspectClass(
                    item.format
                  )} rounded-[26px] overflow-hidden border border-[rgba(255,232,214,0.12)] bg-[#171210] text-left transition-transform duration-200 ease-out hover:-translate-y-1.5 hover:border-[rgba(255,143,69,0.4)] cursor-pointer`}
                >
                  <WorkMediaPoster
                    item={item}
                    playOnHover
                    pausePlayback={lightboxOpen}
                    priority={idx < 8}
                    showPlayIcon={item.category !== 'Static' || Boolean(item.videoUrl)}
                  />
                  <div className="absolute inset-x-0 bottom-0 z-10 p-5">
                    <h2 className="text-[18px] sm:text-[20px] font-bold text-[#F6EFE9] leading-snug line-clamp-2">
                      {item.title}
                    </h2>
                    <p className="mt-1 text-xs sm:text-[13px] text-[#A69D95]">
                      {item.format} - {item.category}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {showPlaceholderNote && (
            <p className="mt-6 text-xs sm:text-sm text-[#A69D95]">
              Sample slots. Each card becomes one of your videos or ads.
            </p>
          )}
        </div>
      </section>

      {/* Contact Section */}
      <ContactSection siteConfig={siteConfig} />
    </div>
  );
}
