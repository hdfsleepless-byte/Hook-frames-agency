import type { SiteConfig } from './siteConfig.ts';
import type { WorkItem } from './workCollection.ts';

export interface PricingPlan {
  name: string;
  price: string;
  subtitle: string;
  adTypes: string[];
  ctaLabel: string;
}

export interface CmsState {
  siteConfig: SiteConfig;
  pricingPlan: PricingPlan;
  workItems: WorkItem[];
}

export const DEFAULT_PRICING_PLAN: PricingPlan = {
  name: '[custome]',
  price: '[PRICE]',
  subtitle: 'Built around your product, offer and ad channels.',
  adTypes: [
    'AI UGC videos (testimonials, unboxing, demos)',
    'Short-form video ads (TikTok, Reels, Shorts, Meta)',
    'AI commercials & studio product films',
    'Motion graphics & kinetic typography',
    'Static image ads (1:1, 4:5, 9:16)',
    'Dropshipping test ad packs (multiple hooks & angles)',
  ],
  ctaLabel: 'Contact us',
};
