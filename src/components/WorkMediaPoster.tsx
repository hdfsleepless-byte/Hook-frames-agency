import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import type { PosterTone, WorkItem } from '../cms/workCollection';
import { sanitizeMediaUrl } from '../lib/urlSafety';

const POSTER_TONE_STYLES: Record<PosterTone, string> = {
  ember:
    'radial-gradient(110% 85% at 24% 18%, rgba(255,90,31,0.72) 0%, rgba(109,26,8,0.52) 44%, rgba(23,18,16,0.98) 100%)',
  flare:
    'radial-gradient(100% 80% at 72% 20%, rgba(255,143,69,0.62) 0%, rgba(255,90,31,0.34) 40%, rgba(17,13,11,0.98) 100%)',
  crimson:
    'radial-gradient(105% 90% at 50% 15%, rgba(190,46,16,0.72) 0%, rgba(109,26,8,0.65) 42%, rgba(11,9,8,0.98) 100%)',
  amber:
    'radial-gradient(95% 85% at 32% 76%, rgba(255,143,69,0.52) 0%, rgba(109,26,8,0.55) 48%, rgba(23,18,16,0.98) 100%)',
  obsidian:
    'radial-gradient(120% 90% at 65% 28%, rgba(255,90,31,0.36) 0%, rgba(33,25,20,0.95) 55%, rgba(11,9,8,1) 100%)',
};

interface WorkMediaPosterProps {
  item: WorkItem;
  /** Hero cards auto-play muted loops when videoUrl is present */
  autoPlayLoop?: boolean;
  /** Rail cards play on hover on fine-pointer desktop devices */
  playOnHover?: boolean;
  /** Pause playback immediately when Lightbox is open */
  pausePlayback?: boolean;
  /** Show centered play indicator */
  showPlayIcon?: boolean;
  /** Priority loading for above-the-fold hero images */
  priority?: boolean;
  className?: string;
}

export function WorkMediaPoster({
  item,
  autoPlayLoop = false,
  playOnHover = false,
  pausePlayback = false,
  showPlayIcon = true,
  priority = false,
  className = '',
}: WorkMediaPosterProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [isVisible, setIsVisible] = useState(priority);
  const [isHovered, setIsHovered] = useState(false);
  const [isFinePointer, setIsFinePointer] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(false);

  // Prefer lightweight preview assets in cards/hero; full originals remain in WorkLightbox
  const safeVideoUrl = sanitizeMediaUrl(item.previewVideoUrl || item.videoUrl);
  const safePosterUrl = sanitizeMediaUrl(item.thumbUrl || item.posterUrl);
  const hasVideo = safeVideoUrl.length > 0;
  const hasPoster = safePosterUrl.length > 0 && !imgFailed;
  const tone = item.posterTone ?? 'ember';

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    setIsFinePointer(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setIsFinePointer(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibility = () => setIsTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    if (!hasVideo || !containerRef.current || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.15 }
    );
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [hasVideo]);

  useEffect(() => {
    setImgFailed(false);
  }, [safePosterUrl]);

  const shouldMountVideo =
    hasVideo &&
    (autoPlayLoop || (playOnHover && isFinePointer && isHovered));

  const shouldPlayVideo =
    shouldMountVideo &&
    !pausePlayback &&
    !isTabHidden &&
    isVisible &&
    (autoPlayLoop || (playOnHover && isFinePointer && isHovered));

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !shouldMountVideo) return;

    if (shouldPlayVideo) {
      video.play().catch(() => {
        // Autoplay blocked by browser policy; poster stays visible
      });
    } else {
      video.pause();
    }
  }, [shouldMountVideo, shouldPlayVideo]);

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`relative w-full h-full overflow-hidden bg-[#171210] select-none ${className}`}
    >
      {/* Curated dark-ember gradient poster base (always present as instant fallback) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        style={{ background: POSTER_TONE_STYLES[tone] }}
      />

      {/* Lightweight WebP thumbnail (eager + high fetchPriority for visible cards) */}
      {hasPoster && (
        <img
          src={safePosterUrl}
          alt={`${item.title} — ${item.category} (${item.format})`}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      )}

      {/* Lightweight muted loop clip mounted only when actively playing or hovered */}
      {shouldMountVideo && (
        <video
          key={`${item.id}-${safeVideoUrl}`}
          ref={videoRef}
          src={safeVideoUrl}
          poster={hasPoster ? safePosterUrl : undefined}
          muted
          loop
          playsInline
          autoPlay={shouldPlayVideo}
          preload={autoPlayLoop ? 'auto' : 'metadata'}
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}

      {/* Top category tag (lightweight dark surface without expensive per-card backdrop blur) */}
      <div className="absolute top-3.5 left-3.5 z-10">
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.14em] text-[#F6EFE9] bg-[#0B0908]/78 border border-[rgba(255,232,214,0.14)]">
          {item.category}
        </span>
      </div>

      {/* Centered play icon (only for videos) */}
      {showPlayIcon && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 z-10 flex items-center justify-center pointer-events-none transition-opacity duration-200 ${
            shouldPlayVideo ? 'opacity-0 group-hover:opacity-100' : 'opacity-100'
          }`}
        >
          <span className="w-12 h-12 rounded-full bg-[#0B0908]/70 border border-[rgba(255,232,214,0.24)] flex items-center justify-center text-[#F6EFE9] shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-transform duration-200 group-hover:scale-110 group-hover:border-[#FF8F45]/75">
            <Play className="w-4 h-4 fill-[#F6EFE9] ml-0.5" />
          </span>
        </div>
      )}

      {/* Bottom readability scrim */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#0B0908]/95 via-[#0B0908]/45 to-transparent pointer-events-none"
      />
    </div>
  );
}
