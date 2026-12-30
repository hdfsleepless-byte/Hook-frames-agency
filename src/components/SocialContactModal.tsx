import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Instagram,
  Mail,
  MessageCircle,
  X as XIcon,
} from 'lucide-react';
import {
  getInstagramUrl,
  getTikTokUrl,
  getWhatsAppUrl,
  getXUrl,
  isPlaceholderContactValue,
  type SiteConfig,
} from '../cms/siteConfig';
import { sanitizeMediaUrl } from '../lib/urlSafety';

interface SocialContactModalProps {
  open: boolean;
  siteConfig: SiteConfig;
  onClose: () => void;
}

export function SocialContactModal({
  open,
  siteConfig,
  onClose,
}: SocialContactModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(siteConfig.email);
    } catch {
      const temp = document.createElement('input');
      temp.value = siteConfig.email;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const hasWhatsApp = !isPlaceholderContactValue(siteConfig.whatsappNumber);
  const socials = [
    {
      name: 'TikTok',
      value: siteConfig.tiktokHandle,
      href: sanitizeMediaUrl(getTikTokUrl(siteConfig.tiktokHandle)),
      badge: 'TT',
    },
    {
      name: 'Instagram',
      value: siteConfig.instagramHandle,
      href: sanitizeMediaUrl(getInstagramUrl(siteConfig.instagramHandle)),
      icon: Instagram,
    },
    {
      name: 'X',
      value: siteConfig.xHandle,
      href: sanitizeMediaUrl(getXUrl(siteConfig.xHandle)),
      badge: 'X',
    },
  ];
  const hasAnySocial = socials.some((item) => !isPlaceholderContactValue(item.value));

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="social-chooser-title"
      data-testid="social-contact-modal"
      className="fixed inset-0 z-[100] overflow-y-auto overscroll-contain bg-[#0B0908]/90 backdrop-blur-lg p-4 flex items-center justify-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="my-auto w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-[28px] bg-[#171210] border border-[rgba(255,232,214,0.18)] p-5 sm:p-7 relative shadow-[0_32px_90px_-20px_rgba(255,90,31,0.38)]">
        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          aria-label="Close contact options"
          className="absolute top-4 right-4 w-10 h-10 rounded-full border border-[rgba(255,232,214,0.22)] bg-[#171210]/90 text-[#F6EFE9] flex items-center justify-center hover:border-[#FF8F45] transition-colors cursor-pointer"
        >
          <XIcon className="w-4 h-4" />
        </button>

        <div className="pr-12">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#FF8F45]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FF5A1F]" aria-hidden="true" />
            <span>Contact us</span>
          </div>
          <h2
            id="social-chooser-title"
            className="mt-2 text-2xl sm:text-[26px] font-bold text-[#F6EFE9] tracking-tight"
          >
            Reach us{' '}
            <span className="font-accent-serif text-[#FF8F45] font-normal">
              directly
            </span>
          </h2>
          <p className="mt-1.5 text-sm text-[#A69D95] leading-relaxed">
            Email us anytime using the address below.
          </p>
        </div>

        {/* Direct email card */}
        <div className="mt-5 rounded-[20px] bg-[#110D0B] border border-[#FF5A1F]/35 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <a
            href={`mailto:${siteConfig.email}`}
            className="flex items-center gap-3 min-w-0 group"
          >
            <span className="w-10 h-10 rounded-full bg-[#FF5A1F]/16 border border-[#FF8F45]/35 flex items-center justify-center text-[#FF8F45] shrink-0">
              <Mail className="w-4 h-4" />
            </span>
            <span className="text-sm font-semibold text-[#F6EFE9] group-hover:text-[#FF8F45] transition-colors break-all">
              {siteConfig.email}
            </span>
          </a>
          <button
            type="button"
            onClick={handleCopyEmail}
            aria-label="Copy agency email address"
            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 rounded-full bg-[#211914] border border-[rgba(255,232,214,0.16)] text-xs font-semibold text-[#F6EFE9] hover:border-[#FF8F45] transition-colors shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#FF8F45]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#A69D95]" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        {/* Optional live WhatsApp */}
        {hasWhatsApp && (
          <a
            href={sanitizeMediaUrl(getWhatsAppUrl(siteConfig.whatsappNumber)) || '#contact'}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex items-center justify-between gap-3 rounded-[18px] p-3.5 bg-[#211914] border border-[rgba(255,232,214,0.14)] hover:border-[#FF8F45]/70 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-full bg-[#F6EFE9]/[0.06] border border-[rgba(255,232,214,0.16)] flex items-center justify-center shrink-0">
                <MessageCircle className="w-4 h-4 text-[#FF8F45]" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#F6EFE9]">WhatsApp</p>
                <p className="text-xs text-[#A69D95] truncate">{siteConfig.whatsappNumber}</p>
              </div>
            </div>
          </a>
        )}

        {/* Social media status */}
        <div className="mt-5">
          {!hasAnySocial && (
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A69D95] mb-2.5">
              Social media · Coming soon
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {socials.map((item) => {
              const Icon = item.icon;
              const ready = !isPlaceholderContactValue(item.value) && Boolean(item.href);
              if (ready) {
                return (
                  <a
                    key={item.name}
                    href={item.href || '#contact'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full bg-[#211914] border border-[rgba(255,232,214,0.16)] text-xs font-semibold text-[#F6EFE9] hover:border-[#FF8F45] transition-colors"
                  >
                    {Icon ? (
                      <Icon className="w-3.5 h-3.5 text-[#FF8F45]" />
                    ) : item.badge && item.badge !== item.name ? (
                      <span className="text-[11px] font-bold">{item.badge}</span>
                    ) : null}
                    <span>{item.name}</span>
                  </a>
                );
              }
              return (
                <span
                  key={item.name}
                  aria-disabled="true"
                  className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full bg-[#110D0B]/70 border border-[rgba(255,232,214,0.12)] text-xs font-medium text-[#A69D95]/85 select-none"
                >
                  {Icon ? (
                    <Icon className="w-3.5 h-3.5 text-[#A69D95]/70" />
                  ) : item.badge && item.badge !== item.name ? (
                    <span className="text-[11px] font-bold text-[#A69D95]/70">
                      {item.badge}
                    </span>
                  ) : null}
                  <span>{item.name}</span>
                  {hasAnySocial && (
                    <span className="text-[10px] uppercase tracking-[0.08em] text-[#FF8F45]/80">
                      Soon
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
