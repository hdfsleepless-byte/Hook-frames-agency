export const NEED_OPTIONS = [
  'UGC videos',
  'Video ads',
  'AI commercials',
  'Motion graphics',
  'Static ads',
  'Dropshipping ad pack',
] as const;

export type NeedOption = (typeof NEED_OPTIONS)[number];

export interface ContactBriefPayload {
  name: string;
  contact: string;
  needs: NeedOption[];
  productUrl: string;
  message: string;
}

export interface ContactValidationResult {
  valid: boolean;
  errors: Partial<Record<'name' | 'contact' | 'needs' | 'productUrl' | 'message', string>>;
}

export function isValidProductUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true; // optional field
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(candidate);
    return parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

export function normalizeProductUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function validateContactBrief(payload: ContactBriefPayload): ContactValidationResult {
  const errors: ContactValidationResult['errors'] = {};

  if (payload.name.trim().length < 2) {
    errors.name = 'Please enter your name.';
  }

  const contactTrimmed = payload.contact.trim();
  if (contactTrimmed.length < 4) {
    errors.contact = 'Enter an email address or WhatsApp number.';
  } else if (contactTrimmed.includes('@') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactTrimmed)) {
    errors.contact = 'Please enter a valid email address.';
  } else if (!contactTrimmed.includes('@') && contactTrimmed.replace(/[^\d]/g, '').length < 6) {
    errors.contact = 'Enter a valid email or WhatsApp number.';
  }

  if (payload.needs.length === 0) {
    errors.needs = 'Pick at least one format you need.';
  }

  if (!isValidProductUrl(payload.productUrl)) {
    errors.productUrl = 'Enter a valid product link (e.g. yourstore.com/product).';
  }

  if (payload.message.trim().length < 8) {
    errors.message = 'Add a short note about your product or goal.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
