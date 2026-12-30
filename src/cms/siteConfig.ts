/**
 * AGENCY SITE CONFIGURATION
 * Edit these values in one place to rebrand the entire site.
 */

export interface SiteConfig {
  /** Agency name shown in nav, footer, copyright, and page title */
  agencyName: string;
  /** Contact email displayed in the Final CTA pill and used for brief fallback */
  email: string;
  /** WhatsApp phone number with country code, no "+" sign (e.g. "15551234567") */
  whatsappNumber: string;
  /** Telegram handle without "@" */
  telegramUsername: string;
  /** Instagram handle without "@" */
  instagramHandle: string;
  /** TikTok handle without "@" */
  tiktokHandle: string;
  /** X (Twitter) handle without "@" */
  xHandle: string;
  /** Set to true to reveal the Pricing section on the Home page as well */
  showPricing: boolean;
  /** Form submission endpoint (default posts to the built-in Express /api/contact route) */
  formEndpoint: string;
}

export const SITE_CONFIG: SiteConfig = {
  agencyName: 'Hook Frames Agency',
  email: 'eliyasmuseai@gmail.com',
  whatsappNumber: '[PHONE_NUMBER]',
  telegramUsername: '[USERNAME]',
  instagramHandle: '[HANDLE]',
  tiktokHandle: '[TIKTOK_HANDLE]',
  xHandle: '[X_HANDLE]',
  showPricing: false,
  formEndpoint: '/api/contact',
};

export function isPlaceholderContactValue(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length === 0 || /^\[.*\]$/.test(trimmed);
}

export function getWhatsAppUrl(phoneNumber: string): string {
  const cleaned = phoneNumber.replace(/[^\d]/g, '');
  const target = cleaned.length > 0 ? cleaned : '[PHONE_NUMBER_WITH_COUNTRY_CODE_NO_PLUS]';
  return `https://wa.me/${target}?text=Hi%2C%20I%20want%20ads%20for%20my%20product`;
}

export function getTelegramUrl(username: string): string {
  const cleaned = username.replace(/^@/, '').trim();
  return `https://t.me/${encodeURIComponent(cleaned || '[USERNAME]')}`;
}

export function getInstagramUrl(handle: string): string {
  const cleaned = handle.replace(/^@/, '').trim();
  return `https://instagram.com/${encodeURIComponent(cleaned || '[HANDLE]')}`;
}

export function getTikTokUrl(handle: string): string {
  const cleaned = handle.replace(/^@/, '').trim();
  return `https://www.tiktok.com/@${encodeURIComponent(cleaned || '[TIKTOK_HANDLE]')}`;
}

export function getXUrl(handle: string): string {
  const cleaned = handle.replace(/^@/, '').trim();
  return `https://x.com/${encodeURIComponent(cleaned || '[X_HANDLE]')}`;
}
