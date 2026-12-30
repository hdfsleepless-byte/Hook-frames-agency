import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { AppRoute } from '../lib/routing';
import { EmberSphereLogo } from './BrandPrimitives';

interface FooterProps {
  agencyName: string;
  onNavigate: (route: AppRoute, hash?: string) => void;
  onOpenContact: () => void;
  onOpenPrivacy: () => void;
}

export function Footer({
  agencyName,
  onNavigate,
  onOpenContact,
  onOpenPrivacy,
}: FooterProps) {
  return (
    <footer className="border-t border-[rgba(255,232,214,0.10)] pt-10 pb-6 sm:pt-12 sm:pb-7">
      <div className="max-w-[1240px] mx-auto px-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('home');
          }}
          className="flex items-center gap-2.5 hover:opacity-90 transition-opacity"
        >
          <EmberSphereLogo size="sm" />
          <span className="font-bold text-[#F6EFE9] text-sm sm:text-base">
            {agencyName}
          </span>
        </a>

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#A69D95]">
          <a
            href="/collections"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('collections');
            }}
            className="hover:text-[#F6EFE9] transition-colors py-1"
          >
            Collections
          </a>
          <a
            href="/#services"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('home', '#services');
            }}
            className="hover:text-[#F6EFE9] transition-colors py-1"
          >
            Services
          </a>
          <a
            href="/#process"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('home', '#process');
            }}
            className="hover:text-[#F6EFE9] transition-colors py-1"
          >
            Process
          </a>
          <a
            href="/#faq"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('home', '#faq');
            }}
            className="hover:text-[#F6EFE9] transition-colors py-1"
          >
            FAQ
          </a>
          <a
            href="/#contact"
            onClick={(e) => {
              e.preventDefault();
              onOpenContact();
            }}
            className="hover:text-[#F6EFE9] transition-colors py-1"
          >
            Contact
          </a>
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="hover:text-[#F6EFE9] transition-colors py-1 cursor-pointer"
          >
            Privacy
          </button>
        </nav>

        <p className="text-xs sm:text-sm text-[#A69D95]">
          &copy; 2026 {agencyName}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

interface PrivacyModalProps {
  open: boolean;
  agencyName: string;
  email: string;
  onClose: () => void;
}

export function PrivacyModal({ open, agencyName, email, onClose }: PrivacyModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B0908]/85 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-[28px] bg-[#171210] border border-[rgba(255,232,214,0.16)] p-7 sm:p-8 relative">
        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          aria-label="Close privacy policy"
          className="absolute top-5 right-5 w-11 h-11 rounded-full border border-[rgba(255,232,214,0.20)] text-[#F6EFE9] flex items-center justify-center hover:border-[#FF8F45] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
        <h2 id="privacy-modal-title" className="text-[22px] font-bold text-[#F6EFE9]">
          Privacy
        </h2>
        <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#A69D95]">
          <p>
            {agencyName} does not collect form submissions on this website.
            Reach out directly by email if you have a question or project inquiry.
          </p>
          <p>
            We do not run invasive tracking cookies or sell contact details to
            third parties. To get in touch, email{' '}
            <span className="text-[#F6EFE9]">{email}</span>.
          </p>
        </div>
      </div>
    </div>
  );
}
