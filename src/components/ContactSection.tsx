import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  getInstagramUrl,
  getTikTokUrl,
  getWhatsAppUrl,
  getXUrl,
  isPlaceholderContactValue,
  type SiteConfig,
} from '../cms/siteConfig';
import { sanitizeMediaUrl } from '../lib/urlSafety';
import { ActionPillButton } from './ActionPillButton';
import { Eyebrow } from './BrandPrimitives';

interface ContactSectionProps {
  siteConfig: SiteConfig;
}

export function ContactSection({ siteConfig }: ContactSectionProps) {
  const [copied, setCopied] = useState(false);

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
      label: 'TikTok',
      value: siteConfig.tiktokHandle,
      url: sanitizeMediaUrl(getTikTokUrl(siteConfig.tiktokHandle)),
    },
    {
      label: 'Instagram',
      value: siteConfig.instagramHandle,
      url: sanitizeMediaUrl(getInstagramUrl(siteConfig.instagramHandle)),
    },
    {
      label: 'X',
      value: siteConfig.xHandle,
      url: sanitizeMediaUrl(getXUrl(siteConfig.xHandle)),
    },
  ];
  const hasAnySocial = socials.some((item) => !isPlaceholderContactValue(item.value));

  return (
    <section id="contact" className="scroll-mt-24 py-20 sm:py-28">
      <div className="max-w-[1240px] mx-auto px-5">
        <div
          className="relative rounded-[36px] border border-[#FF5A1F]/28 px-6 py-14 sm:px-12 sm:py-20 text-center overflow-hidden shadow-[0_32px_100px_-24px_rgba(255,90,31,0.34)]"
          style={{
            background:
              'radial-gradient(85% 75% at 50% 0%, rgba(255,90,31,0.30) 0%, rgba(109,26,8,0.22) 38%, rgba(23,18,16,0.98) 80%, rgba(11,9,8,1) 100%)',
          }}
        >
          <div className="relative z-10 max-w-[680px] mx-auto">
            <Eyebrow centered>Contact</Eyebrow>
            <h2
              className="mt-4 font-bold text-[#F6EFE9] tracking-[-0.035em] leading-[1.05]"
              style={{ fontSize: 'clamp(32px, 4.6vw, 59px)' }}
            >
              Get in{' '}
              <span className="font-accent-serif text-[#A69D95] font-normal tracking-normal">
                touch
              </span>
            </h2>
            <p className="mt-5 text-base sm:text-[18px] leading-[1.55] text-[#A69D95]">
              Reach us directly using the email address below.
            </p>

            {/* Email primary contact & copy pill */}
            <div className="mt-9 flex justify-center">
              <div className="inline-flex flex-wrap items-center justify-center gap-3 pl-5 pr-1.5 py-1.5 rounded-full bg-[#110D0B]/92 border border-[#FF5A1F]/35 shadow-[0_14px_40px_-16px_rgba(255,90,31,0.45)]">
                <a
                  href={`mailto:${siteConfig.email}`}
                  className="text-sm sm:text-base text-[#F6EFE9] font-semibold hover:text-[#FF8F45] transition-colors select-all"
                >
                  {siteConfig.email}
                </a>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  aria-label="Copy agency email address"
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full bg-[#211914] border border-[rgba(255,232,214,0.16)] text-xs font-semibold text-[#F6EFE9] hover:border-[#FF8F45] transition-colors cursor-pointer"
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
            </div>

            {/* Social media & optional WhatsApp */}
            <div className="mt-8 flex flex-col items-center gap-3">
              {!hasAnySocial && (
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#A69D95]">
                  Social media · Coming soon
                </p>
              )}
              <div className="flex flex-wrap items-center justify-center gap-3">
                {hasWhatsApp && (
                  <ActionPillButton
                    href={
                      sanitizeMediaUrl(getWhatsAppUrl(siteConfig.whatsappNumber)) ||
                      '#contact'
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="primary"
                  >
                    WhatsApp
                  </ActionPillButton>
                )}
                {socials.map((item) => {
                  const ready = !isPlaceholderContactValue(item.value) && Boolean(item.url);
                  if (ready) {
                    return (
                      <ActionPillButton
                        key={item.label}
                        href={item.url || '#contact'}
                        target="_blank"
                        rel="noopener noreferrer"
                        variant="secondary"
                        showArrow={false}
                      >
                        {item.label}
                      </ActionPillButton>
                    );
                  }
                  return (
                    <span
                      key={item.label}
                      aria-disabled="true"
                      title={`${item.label} coming soon`}
                      className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-full bg-[#171210]/70 border border-[rgba(255,232,214,0.12)] text-sm font-medium text-[#A69D95]/80 select-none"
                    >
                      <span>{item.label}</span>
                      {hasAnySocial && (
                        <span className="text-[11px] uppercase tracking-[0.08em] text-[#FF8F45]/80">
                          Coming soon
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
