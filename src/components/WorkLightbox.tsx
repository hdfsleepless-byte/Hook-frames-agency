import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { WorkItem } from '../cms/workCollection';
import { getFormatCssAspect } from '../lib/workHelpers';
import { getGoogleDrivePreviewUrl, sanitizeMediaUrl } from '../lib/urlSafety';

interface WorkLightboxProps {
  item: WorkItem | null;
  totalCount: number;
  currentIndex: number;
  onClose: () => void;
  onNavigate: (direction: 'prev' | 'next') => void;
}

export function WorkLightbox({
  item,
  totalCount,
  currentIndex,
  onClose,
  onNavigate,
}: WorkLightboxProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoLoadError, setVideoLoadError] = useState(false);

  useEffect(() => {
    if (!item) return;

    closeButtonRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onNavigate('prev');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onNavigate('next');
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [item, onClose, onNavigate]);

  useEffect(() => {
    setVideoLoadError(false);
    const video = videoRef.current;
    if (!video || !item?.videoUrl) return;
    video.currentTime = 0;
    video.play().catch(() => {
      // Browser may require explicit click on controls for sound
    });
  }, [item]);

  if (!item || typeof document === 'undefined') return null;

  const safeVideoUrl = sanitizeMediaUrl(item.videoUrl);
  const safePosterUrl = sanitizeMediaUrl(item.posterUrl);
  const drivePreviewUrl = getGoogleDrivePreviewUrl(safeVideoUrl);
  const hasVideo = safeVideoUrl.length > 0;
  const aspectCss = getFormatCssAspect(item.format);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lightbox-title"
      data-testid="work-lightbox"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-8 bg-[#0B0908]/90 backdrop-blur-xl"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Top close button */}
      <button
        ref={closeButtonRef}
        type="button"
        onClick={onClose}
        aria-label="Close lightbox"
        className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20 w-11 h-11 rounded-full bg-[#171210] border border-[rgba(255,232,214,0.20)] text-[#F6EFE9] flex items-center justify-center hover:border-[#FF8F45] transition-colors cursor-pointer"
      >
        <X className="w-5 h-5" />
      </button>

      <div className="relative w-full max-w-[1040px] flex flex-col items-center">
        <div className="relative w-full flex items-center justify-center gap-3 sm:gap-6">
          {totalCount > 1 && (
            <button
              type="button"
              onClick={() => onNavigate('prev')}
              aria-label="Previous work item"
              className="hidden sm:flex w-11 h-11 rounded-full bg-[#171210] border border-[rgba(255,232,214,0.20)] text-[#F6EFE9] items-center justify-center shrink-0 hover:border-[#FF8F45] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          {/* Media container respecting real aspect ratio and viewport bounds */}
          <div
            className="relative max-w-full rounded-[22px] sm:rounded-[26px] overflow-hidden border border-[rgba(255,232,214,0.16)] bg-[#171210] shadow-[0_32px_90px_-16px_rgba(255,90,31,0.32)] flex items-center justify-center"
            style={{
              aspectRatio: aspectCss,
              width:
                item.format === '16:9'
                  ? 'min(92vw, calc(70vh * 16 / 9), 900px)'
                  : item.format === '1:1'
                    ? 'min(92vw, 70vh, 600px)'
                    : item.format === '4:5'
                      ? 'min(92vw, calc(70vh * 4 / 5), 540px)'
                      : 'min(92vw, calc(70vh * 9 / 16), 440px)',
            }}
          >
            {drivePreviewUrl ? (
              <iframe
                key={`${item.id}-${drivePreviewUrl}`}
                src={drivePreviewUrl}
                title={item.title}
                allow="autoplay; fullscreen"
                allowFullScreen
                className="w-full h-full border-0 bg-black"
              />
            ) : hasVideo && !videoLoadError ? (
              <video
                ref={videoRef}
                key={`${item.id}-${safeVideoUrl}`}
                src={safeVideoUrl}
                poster={safePosterUrl || undefined}
                controls
                autoPlay
                playsInline
                onError={() => setVideoLoadError(true)}
                className="w-full h-full object-contain bg-black"
              />
            ) : !hasVideo && safePosterUrl && item.category === 'Static' ? (
              <img
                key={`${item.id}-${safePosterUrl}`}
                src={safePosterUrl}
                alt={item.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain bg-[#0B0908]"
              />
            ) : (
              <div className="relative w-full h-full flex flex-col items-center justify-center p-6 text-center">
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(100% 85% at 50% 22%, rgba(255,90,31,0.58) 0%, rgba(109,26,8,0.45) 45%, rgba(17,13,11,0.98) 100%)',
                  }}
                />
                {safePosterUrl && (
                  <img
                    src={safePosterUrl}
                    alt={`${item.title} poster`}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )}
                <div aria-hidden="true" className="absolute inset-0 film-grain-overlay" />
                <div className="relative z-10 max-w-xs bg-[#0B0908]/75 backdrop-blur-md border border-[rgba(255,232,214,0.16)] rounded-2xl p-5">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#FF8F45]">
                    {item.format} · {item.category}
                  </p>
                  <p className="mt-2 text-sm text-[#F6EFE9] font-medium">
                    {videoLoadError
                      ? 'Could not play this video file'
                      : hasVideo
                        ? 'Video unavailable'
                        : item.category === 'Static'
                          ? 'Static image ad'
                          : 'No video uploaded to this slot yet'}
                  </p>
                  <p className="mt-1.5 text-xs text-[#A69D95] leading-relaxed">
                    {videoLoadError
                      ? 'Make sure the file is an MP4 (H.264) or WebM video, or re-upload it in the editor.'
                      : item.category === 'Static'
                        ? 'Static ad creative preview.'
                        : 'Open the editor to upload an MP4/WebM video to this card.'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {totalCount > 1 && (
            <button
              type="button"
              onClick={() => onNavigate('next')}
              aria-label="Next work item"
              className="hidden sm:flex w-11 h-11 rounded-full bg-[#171210] border border-[rgba(255,232,214,0.20)] text-[#F6EFE9] items-center justify-center shrink-0 hover:border-[#FF8F45] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Metadata bar under video */}
        <div className="mt-5 text-center px-4">
          <h3 id="lightbox-title" className="text-lg sm:text-[22px] font-bold text-[#F6EFE9]">
            {item.title}
          </h3>
          <p className="mt-1 text-sm text-[#A69D95]">
            {item.category} · {item.format}
            {item.note ? ` · ${item.note}` : ''}
            {totalCount > 1 ? ` · ${currentIndex + 1} of ${totalCount}` : ''}
          </p>
          {totalCount > 1 && (
            <div className="mt-4 flex sm:hidden items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('prev')}
                aria-label="Previous work item"
                className="w-11 h-11 rounded-full bg-[#171210] border border-[rgba(255,232,214,0.20)] text-[#F6EFE9] flex items-center justify-center hover:border-[#FF8F45] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('next')}
                aria-label="Next work item"
                className="w-11 h-11 rounded-full bg-[#171210] border border-[rgba(255,232,214,0.20)] text-[#F6EFE9] flex items-center justify-center hover:border-[#FF8F45] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
