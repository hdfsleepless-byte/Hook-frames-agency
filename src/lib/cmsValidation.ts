import { DEFAULT_PRICING_PLAN, type CmsState, type PricingPlan } from '../cms/cmsTypes.ts';
import { SITE_CONFIG, type SiteConfig } from '../cms/siteConfig.ts';
import {
  WORK_COLLECTION,
  type PosterTone,
  type WorkCategory,
  type WorkFormat,
  type WorkItem,
} from '../cms/workCollection.ts';
import { isSafeMediaUrl, sanitizeMediaUrl } from './urlSafety.ts';

const VALID_CATEGORIES = new Set<WorkCategory>([
  'UGC',
  'Dropshipping',
  'Video ads',
  'AI commercials',
  'Motion',
  'Static',
]);

const VALID_FORMATS = new Set<WorkFormat>(['9:16', '4:5', '1:1', '16:9']);

const VALID_TONES = new Set<PosterTone>([
  'ember',
  'flare',
  'crimson',
  'amber',
  'obsidian',
]);

export function getDefaultCmsState(): CmsState {
  return {
    siteConfig: { ...SITE_CONFIG },
    pricingPlan: {
      ...DEFAULT_PRICING_PLAN,
      adTypes: [...DEFAULT_PRICING_PLAN.adTypes],
    },
    workItems: WORK_COLLECTION.map((item) => ({ ...item })),
  };
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function slugifyWorkId(title: string, existingIds: Set<string>): string {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'work-item';
  let candidate = base;
  let counter = 2;
  while (existingIds.has(candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

export function validateAndSanitizeCmsState(
  input: unknown
): { ok: true; state: CmsState } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Invalid CMS payload.' };
  }

  const raw = input as Partial<CmsState>;
  const defaults = getDefaultCmsState();

  // 1. Validate siteConfig
  const rawSite = (raw.siteConfig ?? {}) as Partial<SiteConfig>;
  const agencyName = clampString(rawSite.agencyName ?? defaults.siteConfig.agencyName, 120);
  if (!agencyName) {
    return { ok: false, error: 'Agency name cannot be empty.' };
  }

  const siteConfig: SiteConfig = {
    agencyName,
    email: clampString(rawSite.email ?? defaults.siteConfig.email, 160) || defaults.siteConfig.email,
    whatsappNumber: clampString(rawSite.whatsappNumber ?? defaults.siteConfig.whatsappNumber, 40),
    telegramUsername: clampString(rawSite.telegramUsername ?? defaults.siteConfig.telegramUsername, 80),
    instagramHandle: clampString(rawSite.instagramHandle ?? defaults.siteConfig.instagramHandle, 80),
    tiktokHandle: clampString(rawSite.tiktokHandle ?? defaults.siteConfig.tiktokHandle, 80),
    xHandle: clampString(rawSite.xHandle ?? defaults.siteConfig.xHandle, 80),
    showPricing:
      typeof rawSite.showPricing === 'boolean'
        ? rawSite.showPricing
        : defaults.siteConfig.showPricing,
    formEndpoint: '/api/contact',
  };

  // 2. Validate pricingPlan
  const rawPlan = (raw.pricingPlan ?? {}) as Partial<PricingPlan>;
  const planName = clampString(rawPlan.name ?? defaults.pricingPlan.name, 80);
  if (!planName) {
    return { ok: false, error: 'Plan name cannot be empty.' };
  }
  const planPrice = clampString(rawPlan.price ?? defaults.pricingPlan.price, 80);
  if (!planPrice) {
    return { ok: false, error: 'Plan price cannot be empty.' };
  }
  const planCtaLabel = clampString(rawPlan.ctaLabel ?? defaults.pricingPlan.ctaLabel, 60) || 'Contact us';
  const rawAdTypes = Array.isArray(rawPlan.adTypes)
    ? rawPlan.adTypes
        .map((entry) => clampString(entry, 160))
        .filter((entry) => entry.length > 0)
        .slice(0, 16)
    : defaults.pricingPlan.adTypes;

  if (rawAdTypes.length === 0) {
    return { ok: false, error: 'List at least one ad type under your plan.' };
  }

  const pricingPlan: PricingPlan = {
    name: planName,
    price: planPrice,
    subtitle: clampString(rawPlan.subtitle ?? defaults.pricingPlan.subtitle, 240),
    adTypes: rawAdTypes,
    ctaLabel: planCtaLabel,
  };

  // 3. Validate workItems
  if (!Array.isArray(raw.workItems)) {
    return { ok: false, error: 'Work items must be an array.' };
  }
  if (raw.workItems.length > 100) {
    return { ok: false, error: 'Maximum of 100 work items supported.' };
  }

  const seenIds = new Set<string>();
  const workItems: WorkItem[] = [];

  for (let i = 0; i < raw.workItems.length; i += 1) {
    const item = raw.workItems[i] as Partial<WorkItem> | undefined;
    if (!item || typeof item !== 'object') {
      return { ok: false, error: `Invalid work item at position ${i + 1}.` };
    }

    const title = clampString(item.title, 120);
    if (!title) {
      return { ok: false, error: `Work item #${i + 1} needs a title.` };
    }

    const category = item.category as WorkCategory;
    if (!VALID_CATEGORIES.has(category)) {
      return { ok: false, error: `Invalid category for "${title}".` };
    }

    const format = item.format as WorkFormat;
    if (!VALID_FORMATS.has(format)) {
      return { ok: false, error: `Invalid format for "${title}".` };
    }

    const rawVideo = typeof item.videoUrl === 'string' ? item.videoUrl.trim() : '';
    if (rawVideo && !isSafeMediaUrl(rawVideo)) {
      return { ok: false, error: `Unsafe video URL for "${title}".` };
    }

    const rawPoster = typeof item.posterUrl === 'string' ? item.posterUrl.trim() : '';
    if (rawPoster && !isSafeMediaUrl(rawPoster)) {
      return { ok: false, error: `Unsafe poster URL for "${title}".` };
    }

    const rawThumb = typeof item.thumbUrl === 'string' ? item.thumbUrl.trim() : '';
    if (rawThumb && !isSafeMediaUrl(rawThumb)) {
      return { ok: false, error: `Unsafe thumbnail URL for "${title}".` };
    }

    const rawPreviewVideo =
      typeof item.previewVideoUrl === 'string' ? item.previewVideoUrl.trim() : '';
    if (rawPreviewVideo && !isSafeMediaUrl(rawPreviewVideo)) {
      return { ok: false, error: `Unsafe preview video URL for "${title}".` };
    }

    const rawId = clampString(item.id, 64).replace(/[^a-zA-Z0-9_-]/g, '');
    const id = rawId && !seenIds.has(rawId) ? rawId : slugifyWorkId(title, seenIds);
    seenIds.add(id);

    const sortOrder =
      typeof item.sortOrder === 'number' && Number.isFinite(item.sortOrder)
        ? Math.round(item.sortOrder)
        : i + 1;

    const posterTone = VALID_TONES.has(item.posterTone as PosterTone)
      ? (item.posterTone as PosterTone)
      : 'ember';

    workItems.push({
      id,
      title,
      category,
      format,
      videoUrl: sanitizeMediaUrl(rawVideo),
      posterUrl: sanitizeMediaUrl(rawPoster),
      thumbUrl: rawThumb ? sanitizeMediaUrl(rawThumb) : undefined,
      previewVideoUrl: rawPreviewVideo ? sanitizeMediaUrl(rawPreviewVideo) : undefined,
      featured: Boolean(item.featured),
      sortOrder,
      note: clampString(item.note, 180) || undefined,
      posterTone,
    });
  }

  return {
    ok: true,
    state: {
      siteConfig,
      pricingPlan,
      workItems,
    },
  };
}

export function mergeCmsState(partial: Partial<CmsState> | null | undefined): CmsState {
  const defaults = getDefaultCmsState();
  if (!partial || typeof partial !== 'object') {
    return defaults;
  }

  const candidate: Partial<CmsState> = {
    siteConfig: { ...defaults.siteConfig, ...(partial.siteConfig ?? {}) },
    pricingPlan: { ...defaults.pricingPlan, ...(partial.pricingPlan ?? {}) },
    workItems: Array.isArray(partial.workItems) ? partial.workItems : defaults.workItems,
  };

  const validated = validateAndSanitizeCmsState(candidate);
  return validated.ok ? validated.state : defaults;
}
