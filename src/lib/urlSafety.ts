/**
 * Sanitizes URLs rendered in href / src attributes to prevent javascript: or data: injection.
 */
export function isSafeMediaUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  // Allow root-relative paths like /uploads/video.mp4 or /videos/ad.mp4 (but not protocol-relative //)
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeMediaUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return isSafeMediaUrl(trimmed) ? trimmed : '';
}

const DRIVE_ID_RE = /^[a-zA-Z0-9_-]{10,120}$/;

/**
 * Extracts a Google Drive file ID from common share/view/open/uc URLs.
 */
export function extractGoogleDriveFileId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (
      host !== 'drive.google.com' &&
      host !== 'drive.usercontent.google.com' &&
      host !== 'docs.google.com'
    ) {
      return null;
    }

    const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (fileMatch && DRIVE_ID_RE.test(fileMatch[1])) {
      return fileMatch[1];
    }

    const queryId = parsed.searchParams.get('id');
    if (queryId && DRIVE_ID_RE.test(queryId)) {
      return queryId;
    }
    return null;
  } catch {
    return null;
  }
}

export function getGoogleDrivePreviewUrl(raw: string): string | null {
  const fileId = extractGoogleDriveFileId(raw);
  if (!fileId) return null;
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`;
}

/**
 * Checks whether an IPv4/IPv6 address string is private, loopback, link-local, or reserved.
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!normalized) return true;

  // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1)
  const v4Mapped = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  const ipv4Candidate = v4Mapped ? v4Mapped[1] : normalized;

  const v4Parts = ipv4Candidate.split('.');
  if (v4Parts.length === 4 && v4Parts.every((p) => /^\d+$/.test(p))) {
    const nums = v4Parts.map(Number);
    if (nums.some((n) => n < 0 || n > 255)) return true;
    const [a, b] = nums;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // Link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  // IPv6 private/loopback/link-local
  if (
    normalized === '::' ||
    normalized === '::1' ||
    normalized.startsWith('fc') ||
    normalized.startsWith('fd') ||
    normalized.startsWith('fe8') ||
    normalized.startsWith('fe9') ||
    normalized.startsWith('fea') ||
    normalized.startsWith('feb')
  ) {
    return true;
  }

  return false;
}
