import type { AppRoute } from '../lib/routing';
import { ActionPillButton } from './ActionPillButton';
import { EmberSphereLogo } from './BrandPrimitives';

interface NavbarProps {
  agencyName: string;
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute, hash?: string) => void;
  onOpenBrief: () => void;
  onOpenSocialContact: () => void;
}

const GLASS_PILL_BASE =
  'inline-flex items-center justify-center rounded-full px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 backdrop-blur-md border transition-all duration-200 cursor-pointer shadow-[inset_0_1px_0_rgba(255,232,214,0.14)]';

const GLASS_PILL_IDLE =
  'bg-[#F6EFE9]/[0.06] border-[rgba(255,232,214,0.18)] text-[#F6EFE9] hover:bg-[#F6EFE9]/[0.12] hover:border-[#FF8F45]/55 hover:-translate-y-0.5';

const GLASS_PILL_ACTIVE =
  'bg-[#FF5A1F]/20 border-[#FF8F45]/60 text-[#F6EFE9] shadow-[0_0_20px_-6px_rgba(255,90,31,0.55),inset_0_1px_0_rgba(255,232,214,0.2)]';

export function UpperGlassActions({
  currentRoute,
  onNavigate,
  onOpenSocialContact,
}: Pick<
  NavbarProps,
  'currentRoute' | 'onNavigate' | 'onOpenSocialContact'
>) {
  return (
    <div
      className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2"
      role="group"
      aria-label="Quick section actions"
    >
      <a
        href="/collections"
        onClick={(e) => {
          e.preventDefault();
          onNavigate('collections');
        }}
        aria-current={currentRoute === 'collections' ? 'page' : undefined}
        className={`${GLASS_PILL_BASE} ${
          currentRoute === 'collections' ? GLASS_PILL_ACTIVE : GLASS_PILL_IDLE
        }`}
      >
        Collections
      </a>
      <button
        type="button"
        onClick={onOpenSocialContact}
        className={`${GLASS_PILL_BASE} ${GLASS_PILL_IDLE}`}
      >
        Contact
      </button>
    </div>
  );
}

export function Navbar({
  agencyName,
  currentRoute,
  onNavigate,
  onOpenBrief,
  onOpenSocialContact,
}: NavbarProps) {
  return (
    <header className="sticky top-3 z-40 px-3 sm:px-5 pt-3 pointer-events-none">
      <div className="max-w-[1240px] mx-auto flex flex-col items-center gap-2">
        <nav
          aria-label="Primary navigation"
          className="pointer-events-auto w-full flex items-center justify-between gap-2 sm:gap-4 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-full bg-[#171210]/80 backdrop-blur-xl border border-[rgba(255,232,214,0.12)] shadow-[0_16px_44px_-12px_rgba(0,0,0,0.65)]"
        >
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('home');
            }}
            className="inline-flex items-center gap-2 sm:gap-2.5 pl-1 pr-1 sm:pr-2 py-1 rounded-full text-[#F6EFE9] font-bold text-[13px] sm:text-[15px] tracking-tight whitespace-nowrap min-w-0 hover:opacity-90 transition-opacity"
          >
            <EmberSphereLogo size="sm" />
            <span className="truncate">{agencyName}</span>
          </a>

          {/* Upper glass-style section buttons (desktop/tablet inline) */}
          <div className="hidden md:flex items-center gap-4 lg:gap-6">
            <UpperGlassActions
              currentRoute={currentRoute}
              onNavigate={onNavigate}
              onOpenSocialContact={onOpenSocialContact}
            />

            <div className="hidden xl:flex items-center gap-5 text-sm font-medium text-[#A69D95] pl-2 border-l border-[rgba(255,232,214,0.10)]">
              <a
                href="/#services"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('home', '#services');
                }}
                className="hover:text-[#F6EFE9] transition-colors whitespace-nowrap shrink-0 py-1.5"
              >
                Services
              </a>
              <a
                href="/#process"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('home', '#process');
                }}
                className="hover:text-[#F6EFE9] transition-colors whitespace-nowrap shrink-0 py-1.5"
              >
                Process
              </a>
              <a
                href="/#faq"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('home', '#faq');
                }}
                className="hover:text-[#F6EFE9] transition-colors whitespace-nowrap shrink-0 py-1.5"
              >
                FAQ
              </a>
            </div>
          </div>

          <ActionPillButton
            href="/#contact"
            onClick={(e) => {
              e.preventDefault();
              onOpenBrief();
            }}
            variant="primary"
            compact
            className="shrink-0"
          >
            Get in touch
          </ActionPillButton>
        </nav>

        {/* Mobile upper glass buttons directly below the pill bar */}
        <div className="md:hidden pointer-events-auto">
          <UpperGlassActions
            currentRoute={currentRoute}
            onNavigate={onNavigate}
            onOpenSocialContact={onOpenSocialContact}
          />
        </div>
      </div>
    </header>
  );
}
