import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, Image as ImageIcon, Play, X } from 'lucide-react';
import {
  COLLECTIONS,
  COLLECTION_FILTERS,
  isCollectionVideo,
  type CollectionCategory,
  type CollectionItem,
  type CollectionTone,
} from '../data/collections';
import { getGoogleDrivePreviewUrl, sanitizeMediaUrl } from '../lib/urlSafety';
import { Eyebrow } from './BrandPrimitives';

interface CollectionsPageProps {
  onNavigateHome: () => void;
}

const TONE_GRADIENTS: Record<CollectionTone, string> = {
  ember:
    'radial-gradient(110% 80% at 50% 18%, rgba(255, 90, 31, 0.42) 0%, rgba(109, 26, 8, 0.45) 48%, rgba(23, 18, 16, 0.98) 100%)',
  flare:
    'radial-gradient(105% 85% at 72% 20%, rgba(255, 143, 69, 0.36) 0%, rgba(122, 34, 12, 0.42) 52%, rgba(23, 18, 16, 0.98) 100%)',
  crimson:
    'radial-gradient(115% 82% at 32% 22%, rgba(190, 52, 24, 0.42) 0%, rgba(74, 18, 12, 0.48) 54%, rgba(23, 18, 16, 0.98) 100%)',
  amber:
    'radial-gradient(108% 82% at 52% 24%, rgba(217, 119, 44, 0.36) 0%, rgba(92, 42, 16, 0.42) 52%, rgba(23, 18, 16, 0.98) 100%)',
  obsidian:
    'radial-gradient(100% 78% at 50% 16%, rgba(255, 143, 69, 0.22) 0%, rgba(44, 34, 30, 0.65) 50%, rgba(20, 16, 14, 0.99) 100%)',
};

function getAspectClass(format: CollectionItem['format'], isVideo: boolean): string {
  const resolved = format ?? (isVideo ? '9:16' : '4:5');
  switch (resolved) {
    case '1:1':
      return 'aspect-square';
    case '16:9':
      return 'aspect-video';
    case '4:5':
      return 'aspect-[4/5]';
    case '9:16':
    default:
      return 'aspect-[9/16]';
  }
}

export function CollectionsPage({ onNavigateHome }: CollectionsPageProps) {
  const [activeFilter, setActiveFilter] = useState<'All' | CollectionCategory>('All');
  const [activeItem, setActiveItem] = useState<CollectionItem | null>(null);
  const [videoError, setVideoError] = useState(false);

  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const filteredItems = useMemo(() => {
    if (activeFilter === 'All') return COLLECTIONS;
    return COLLECTIONS.filter((item) => item.category === activeFilter);
  }, [activeFilter]);

  const activeIndex = activeItem
    ? filteredItems.findIndex((item) => item.id === activeItem.id)
    : -1;

  const closeLightbox = () => {
    setActiveItem(null);
    window.requestAnimationFrame(() => {
      lastTriggerRef.current?.focus();
    });
  };

  const stepLightbox = (direction: 'prev' | 'next') => {
    if (!activeItem || filteredItems.length <= 1) return;
    const idx = filteredItems.findIndex((item) => item.id === activeItem.id);
    if (idx === -1) return;
    const nextIdx =
      direction === 'next'
        ? (idx + 1) % filteredItems.length
        : (idx - 1 + filteredItems.length) % filteredItems.length;
    setActiveItem(filteredItems[nextIdx]);
  };

  const handlersRef = useRef({ closeLightbox, stepLightbox });
  handlersRef.current = { closeLightbox, stepLightbox };

  useEffect(() => {
    setVideoError(false);
  }, [activeItem?.id]);

  const isLightboxOpen = activeItem !== null;

  useEffect(() => {
    if (!isLightboxOpen) return;
    closeBtnRef.current?.focus();

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handlersRef.current.closeLightbox();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handlersRef.current.stepLightbox('next');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlersRef.current.stepLightbox('prev');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isLightboxOpen]);

  const safeVideoUrl = activeItem ? sanitizeMediaUrl(activeItem.videoUrl ?? '') : '';
  const safeImageUrl = activeItem
    ? sanitizeMediaUrl(activeItem.imageUrl || activeItem.thumbnail || '')
    : '';
  const safeThumbUrl = activeItem ? sanitizeMediaUrl(activeItem.thumbnail) : '';
  const drivePreviewUrl = getGoogleDrivePreviewUrl(safeVideoUrl);
  const modalIsVideo = activeItem ? isCollectionVideo(activeItem) : false;

  return (
    <div data-testid="collections-page">
      {/* Page Hero */}
      <section className="relative pt-10 sm:pt-16 pb-10 sm:pb-12">
        <div className="max-w-[1240px] mx-auto px-5">
          <div className="mb-5">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigateHome();
              }}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#A69D95] hover:text-[#F6EFE9] transition-colors py-2"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to home</span>
            </a>
          </div>

          <Eyebrow>Collections</Eyebrow>
          <h1
            className="mt-4 font-extrabold text-[#F6EFE9] tracking-[-0.04em] leading-[1.02]"
            style={{ fontSize: 'clamp(38px, 6vw, 76px)' }}
          >
            Our{' '}
            <span className="font-accent-serif text-[#FF8F45] font-normal tracking-normal">
              Collections
            </span>
          </h1>
          <p className="mt-4 max-w-[56ch] text-base sm:text-[18px] leading-[1.55] text-[#A69D95]">
            Explore our UGC videos, AI commercials, motion graphics, video ads,
            and static ad creatives in one gallery.
          </p>
        </div>
      </section>

      {/* Filter Bar & Responsive Grid */}
      <section className="pb-24 sm:pb-28">
        <div className="max-w-[1240px] mx-auto px-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-8 border-b border-[rgba(255,232,214,0.10)]">
            <div
              role="tablist"
              aria-label="Filter collections by category"
              className="flex flex-wrap items-center gap-2"
            >
              {COLLECTION_FILTERS.map((filter) => {
                const isActive = activeFilter === filter;
                return (
                  <button
                    key={filter}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveFilter(filter)}
                    className={`rounded-full px-4 py-2 text-xs sm:text-sm font-medium border transition-all duration-200 cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#F6EFE9] text-[#0B0908] border-[#F6EFE9]'
                        : 'bg-transparent text-[#A69D95] border-[rgba(255,232,214,0.14)] hover:text-[#F6EFE9] hover:border-[rgba(255,232,214,0.3)]'
                    }`}
                  >
                    {filter}
                  </button>
                );
              })}
            </div>

            <p className="text-sm text-[#A69D95] tabular-nums">
              {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'}
            </p>
          </div>

          {/* Grid: 2 columns mobile, 3 tablet/desktop, 4 wide desktop */}
          {filteredItems.length === 0 ? (
            <div className="mt-8 sm:mt-10 rounded-[24px] border border-[rgba(255,232,214,0.10)] bg-[#171210] p-12 text-center">
              <p className="text-[#F6EFE9] font-semibold text-lg">
                No items in {activeFilter} yet.
              </p>
              <p className="mt-2 text-sm text-[#A69D95]">
                Switch back to All to browse the rest of our collections.
              </p>
            </div>
          ) : (
            <div
              data-testid="collections-grid"
              className="mt-8 sm:mt-10 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6 items-start"
            >
              {filteredItems.map((item, idx) => {
                const isVideo = isCollectionVideo(item);
                const thumb = sanitizeMediaUrl(item.thumbnail);
                const gradient = TONE_GRADIENTS[item.tone ?? 'ember'];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={(e) => {
                      lastTriggerRef.current = e.currentTarget;
                      setActiveItem(item);
                    }}
                    aria-label={
                      isVideo
                        ? `Play ${item.title} (${item.category})`
                        : `View ${item.title} (${item.category})`
                    }
                    className="group flex flex-col w-full rounded-[22px] sm:rounded-[24px] overflow-hidden bg-[#171210] border border-[rgba(255,232,214,0.10)] text-left transition-all duration-300 hover:border-[#FF8F45]/50 hover:-translate-y-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8F45]"
                  >
                    <div className="relative w-full overflow-hidden bg-[#110D0B] aspect-[4/5]">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={`${item.title} — ${item.category}`}
                          loading={idx < 8 ? 'eager' : 'lazy'}
                          fetchPriority={idx < 4 ? 'high' : 'auto'}
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div
                          aria-hidden="true"
                          className="absolute inset-0"
                          style={{ background: gradient }}
                        />
                      )}

                      {/* Subtle dark scrim for text contrast */}
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#0B0908]/80 via-[#0B0908]/10 to-transparent"
                      />

                      {/* Top category label */}
                      <span className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-full bg-[#0B0908]/65 border border-[rgba(255,232,214,0.14)] text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.08em] text-[#F6EFE9]">
                        {item.category}
                      </span>

                      {/* Center affordance icon */}
                      {isVideo ? (
                        <span
                          aria-hidden="true"
                          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#0B0908]/65 border border-[rgba(255,232,214,0.22)] text-[#F6EFE9] flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:border-[#FF8F45]/70"
                        >
                          <Play className="w-4 h-4 sm:w-5 sm:h-5 ml-0.5 fill-current" />
                        </span>
                      ) : !thumb ? (
                        <span
                          aria-hidden="true"
                          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#0B0908]/55 border border-[rgba(255,232,214,0.18)] text-[#F6EFE9]/85 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:border-[#FF8F45]/60"
                        >
                          <ImageIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                        </span>
                      ) : null}

                      {/* Bottom card metadata */}
                      <div className="absolute inset-x-0 bottom-0 z-10 p-3.5 sm:p-4">
                        <h3 className="text-sm sm:text-[15px] font-semibold text-[#F6EFE9] leading-snug line-clamp-2">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-[11px] sm:text-xs text-[#A69D95]">
                          {item.format ?? (isVideo ? '9:16' : '4:5')} ·{' '}
                          {isVideo ? 'Video' : 'Image'}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Fullscreen Video / Enlarged Image Modal (portaled above sticky header) */}
      {activeItem &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="collection-modal-title"
            data-testid="collection-lightbox"
            className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 sm:p-6 bg-[#0B0908]/95 backdrop-blur-xl"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeLightbox();
            }}
          >
          <button
            ref={closeBtnRef}
            type="button"
            onClick={closeLightbox}
            aria-label="Close fullscreen preview"
            className="absolute top-4 right-4 sm:top-6 sm:right-6 z-30 w-11 h-11 rounded-full bg-[#171210] border border-[rgba(255,232,214,0.24)] text-[#F6EFE9] flex items-center justify-center hover:border-[#FF8F45] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="relative w-full max-w-[1160px] flex items-center justify-center gap-3 sm:gap-5">
            {filteredItems.length > 1 && (
              <button
                type="button"
                onClick={() => stepLightbox('prev')}
                aria-label="Previous item"
                className="hidden sm:flex w-11 h-11 rounded-full bg-[#171210] border border-[rgba(255,232,214,0.20)] text-[#F6EFE9] items-center justify-center shrink-0 hover:border-[#FF8F45] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <div className="relative flex items-center justify-center w-full max-h-[82vh]">
              {modalIsVideo ? (
                drivePreviewUrl ? (
                  <div className="w-full max-w-[980px] aspect-video max-h-[82vh] rounded-[22px] overflow-hidden border border-[rgba(255,232,214,0.16)] bg-black shadow-[0_32px_90px_-16px_rgba(255,90,31,0.32)]">
                    <iframe
                      key={`${activeItem.id}-${drivePreviewUrl}`}
                      src={drivePreviewUrl}
                      title={activeItem.title}
                      allow="autoplay; fullscreen"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  </div>
                ) : safeVideoUrl && !videoError ? (
                  <video
                    key={`${activeItem.id}-${safeVideoUrl}`}
                    src={safeVideoUrl}
                    poster={safeThumbUrl || undefined}
                    controls
                    autoPlay
                    playsInline
                    onError={() => setVideoError(true)}
                    className="max-w-full max-h-[82vh] w-auto rounded-[22px] bg-black border border-[rgba(255,232,214,0.16)] shadow-[0_32px_90px_-16px_rgba(255,90,31,0.32)]"
                  />
                ) : (
                  <div
                    className={`relative w-full max-w-[420px] max-h-[76vh] rounded-[24px] overflow-hidden border border-[rgba(255,232,214,0.16)] flex items-center justify-center p-8 text-center ${getAspectClass(
                      activeItem.format,
                      true
                    )}`}
                    style={{
                      background: TONE_GRADIENTS[activeItem.tone ?? 'ember'],
                    }}
                  >
                    <div className="relative z-10 max-w-xs rounded-2xl bg-[#0B0908]/75 border border-[rgba(255,232,214,0.16)] p-6">
                      <Play className="w-7 h-7 text-[#FF8F45] mx-auto mb-3" />
                      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF8F45]">
                        {activeItem.category}
                      </p>
                      <p className="mt-2 text-base font-semibold text-[#F6EFE9]">
                        {videoError ? 'Video failed to load' : 'Video slot ready'}
                      </p>
                      <p className="mt-2 text-xs text-[#A69D95] leading-relaxed">
                        {videoError
                          ? 'Check that this video link points to a valid playable video.'
                          : 'This video preview is coming soon.'}
                      </p>
                    </div>
                  </div>
                )
              ) : safeImageUrl ? (
                <img
                  key={`${activeItem.id}-${safeImageUrl}`}
                  src={safeImageUrl}
                  alt={activeItem.title}
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-[82vh] w-auto object-contain rounded-[22px] border border-[rgba(255,232,214,0.16)] shadow-[0_32px_90px_-16px_rgba(255,90,31,0.32)] bg-[#0B0908]"
                />
              ) : (
                <div
                  className="relative w-full max-w-[440px] max-h-[76vh] aspect-[4/5] rounded-[24px] overflow-hidden border border-[rgba(255,232,214,0.16)] flex items-center justify-center p-8 text-center"
                  style={{
                    background: TONE_GRADIENTS[activeItem.tone ?? 'flare'],
                  }}
                >
                  <div className="relative z-10 max-w-xs rounded-2xl bg-[#0B0908]/75 border border-[rgba(255,232,214,0.16)] p-6">
                    <ImageIcon className="w-7 h-7 text-[#FF8F45] mx-auto mb-3" />
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF8F45]">
                      {activeItem.category}
                    </p>
                    <p className="mt-2 text-base font-semibold text-[#F6EFE9]">
                      Image slot ready
                    </p>
                    <p className="mt-2 text-xs text-[#A69D95] leading-relaxed">
                      This image preview is coming soon.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {filteredItems.length > 1 && (
              <button
                type="button"
                onClick={() => stepLightbox('next')}
                aria-label="Next item"
                className="hidden sm:flex w-11 h-11 rounded-full bg-[#171210] border border-[rgba(255,232,214,0.20)] text-[#F6EFE9] items-center justify-center shrink-0 hover:border-[#FF8F45] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          <div className="mt-5 text-center px-4">
            <h2
              id="collection-modal-title"
              className="text-lg sm:text-[22px] font-bold text-[#F6EFE9]"
            >
              {activeItem.title}
            </h2>
            <p className="mt-1 text-sm text-[#A69D95]">
              {activeItem.category}
              {activeItem.format ? ` · ${activeItem.format}` : ''}
              {filteredItems.length > 1 && activeIndex >= 0
                ? ` · ${activeIndex + 1} of ${filteredItems.length}`
                : ''}
            </p>
            {filteredItems.length > 1 && (
              <div className="mt-4 flex sm:hidden items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => stepLightbox('prev')}
                  aria-label="Previous item"
                  className="w-11 h-11 rounded-full bg-[#171210] border border-[rgba(255,232,214,0.20)] text-[#F6EFE9] flex items-center justify-center hover:border-[#FF8F45] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => stepLightbox('next')}
                  aria-label="Next item"
                  className="w-11 h-11 rounded-full bg-[#171210] border border-[rgba(255,232,214,0.20)] text-[#F6EFE9] flex items-center justify-center hover:border-[#FF8F45] transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        </div>,
          document.body
        )}
    </div>
  );
}
