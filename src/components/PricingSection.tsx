import { Check } from 'lucide-react';
import type { PricingPlan } from '../cms/cmsTypes';
import { ActionPillButton } from './ActionPillButton';
import { Eyebrow } from './BrandPrimitives';

interface PricingSectionProps {
  plan: PricingPlan;
  onContactUs: () => void;
}

export function PricingSection({ plan, onContactUs }: PricingSectionProps) {
  return (
    <section
      id="pricing"
      className="scroll-mt-24 py-20 sm:py-28 border-t border-[rgba(255,232,214,0.10)]"
    >
      <div className="max-w-[1240px] mx-auto px-5">
        <div className="text-center max-w-[640px] mx-auto">
          <Eyebrow centered>Price</Eyebrow>
          <h2
            className="mt-4 font-bold text-[#F6EFE9] tracking-[-0.035em] leading-[1.05]"
            style={{ fontSize: 'clamp(32px, 4.6vw, 59px)' }}
          >
            One simple{' '}
            <span className="font-accent-serif text-[#A69D95] font-normal tracking-normal">
              custom plan
            </span>
          </h2>
        </div>

        <div className="mt-12 max-w-[680px] mx-auto">
          <article
            data-testid="pricing-custom-card"
            className="rounded-[28px] p-7 sm:p-10 bg-[#211914] border border-[#FF5A1F]/40 shadow-[0_24px_76px_-24px_rgba(255,90,31,0.42)]"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-4 pb-6 border-b border-[rgba(255,232,214,0.12)]">
              <div>
                <h3 className="text-[26px] sm:text-[32px] font-extrabold text-[#F6EFE9] tracking-tight">
                  {plan.name}
                </h3>
                {plan.subtitle && (
                  <p className="mt-1.5 text-[15px] text-[#A69D95]">
                    {plan.subtitle}
                  </p>
                )}
              </div>
              <p className="text-2xl sm:text-3xl font-extrabold text-[#FF8F45] tracking-tight tabular-nums">
                {plan.price}
              </p>
            </div>

            <div className="mt-6">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#FF8F45]">
                Ads we create
              </p>
              <ul
                data-testid="pricing-ad-types-list"
                className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5"
              >
                {plan.adTypes.map((adType, idx) => (
                  <li
                    key={`${adType}-${idx}`}
                    className="flex items-start gap-2.5 text-[15px] leading-[1.45] text-[#F6EFE9]"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-0.5 w-5 h-5 rounded-full bg-[#FF5A1F]/18 border border-[#FF8F45]/40 text-[#FF8F45] flex items-center justify-center shrink-0"
                    >
                      <Check className="w-3 h-3" strokeWidth={2.5} />
                    </span>
                    <span>{adType}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 pt-6 border-t border-[rgba(255,232,214,0.10)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <p className="text-sm text-[#A69D95]">
                Message us directly on your preferred social platform to get started.
              </p>
              <ActionPillButton
                type="button"
                onClick={onContactUs}
                variant="primary"
                data-testid="pricing-contact-us-btn"
                className="w-full sm:w-auto"
              >
                {plan.ctaLabel || 'Contact us'}
              </ActionPillButton>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
