import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CmsState } from './src/cms/cmsTypes.ts';
import {
  getDefaultCmsState,
  mergeCmsState,
  validateAndSanitizeCmsState,
} from './src/lib/cmsValidation.ts';
import {
  normalizeProductUrl,
  validateContactBrief,
  type ContactBriefPayload,
} from './src/lib/contactValidation.ts';
import {
  extractGoogleDriveFileId,
  isPrivateOrReservedIp,
} from './src/lib/urlSafety.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const CMS_STATE_PATH = path.resolve(DATA_DIR, 'cms-state.json');
const CMS_AUTH_PATH = path.resolve(DATA_DIR, 'cms-auth.json');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

interface StoredAuthRecord {
  salt: string;
  hash: string;
  tokenSecret?: string;
}

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function readAuthRecord(): StoredAuthRecord | null {
  try {
    if (!fs.existsSync(CMS_AUTH_PATH)) return null;
    const raw = JSON.parse(fs.readFileSync(CMS_AUTH_PATH, 'utf8')) as Partial<StoredAuthRecord>;
    if (typeof raw.salt === 'string' && typeof raw.hash === 'string' && raw.salt && raw.hash) {
      return {
        salt: raw.salt,
        hash: raw.hash,
        tokenSecret: typeof raw.tokenSecret === 'string' ? raw.tokenSecret : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function getOrCreateTokenSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret) return envSecret;

  const existing = readAuthRecord();
  if (existing?.tokenSecret) {
    return existing.tokenSecret;
  }

  const generated = crypto.randomBytes(32).toString('hex');
  if (existing) {
    try {
      fs.writeFileSync(
        CMS_AUTH_PATH,
        JSON.stringify({ ...existing, tokenSecret: generated }, null, 2),
        'utf8'
      );
    } catch {
      // Fall back to in-memory secret if disk write fails
    }
  }
  return generated;
}

const TOKEN_SECRET = getOrCreateTokenSecret();
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 5 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 15) {
    return false;
  }
  entry.count += 1;
  return true;
}

function isAuthConfigured(): boolean {
  if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length >= 4) {
    return true;
  }
  return readAuthRecord() !== null;
}

function verifyPasscode(candidate: string): boolean {
  const trimmed = candidate.trim();
  if (!trimmed) return false;

  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode && envPasscode.length >= 4) {
    const a = crypto.createHash('sha256').update(trimmed).digest();
    const b = crypto.createHash('sha256').update(envPasscode).digest();
    return crypto.timingSafeEqual(a, b);
  }

  const record = readAuthRecord();
  if (!record) return false;
  try {
    const derived = crypto.scryptSync(trimmed, record.salt, 64);
    const stored = Buffer.from(record.hash, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

function createOwnerToken(): string {
  const payload = {
    role: 'owner',
    iat: Date.now(),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

function verifyOwnerToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encodedPayload, sig] = parts;
  if (!encodedPayload || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as { role?: string; exp?: number };
    return payload.role === 'owner' && typeof payload.exp === 'number' && payload.exp > Date.now();
  } catch {
    return false;
  }
}

function requireOwnerAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : '';
  if (!token || !verifyOwnerToken(token)) {
    res.status(401).json({ ok: false, error: 'Owner authentication required.' });
    return;
  }
  next();
}

function readCmsState(): CmsState {
  try {
    if (!fs.existsSync(CMS_STATE_PATH)) {
      return getDefaultCmsState();
    }
    const parsed = JSON.parse(fs.readFileSync(CMS_STATE_PATH, 'utf8')) as Partial<CmsState>;
    return mergeCmsState(parsed);
  } catch {
    return getDefaultCmsState();
  }
}

function writeCmsState(state: CmsState) {
  const tempPath = `${CMS_STATE_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tempPath, CMS_STATE_PATH);
}

function detectVideoExtension(buf: Buffer, contentType: string): '.mp4' | '.webm' | '.mov' | null {
  if (buf.length < 12) return null;
  // ISO Base Media File Format (MP4 / MOV): "ftyp" at offset 4 or standard leading atom ("wide", "free", "mdat", "moov")
  const boxType = buf.subarray(4, 8).toString('ascii');
  if (
    boxType === 'ftyp' ||
    buf.subarray(0, 64).includes('ftyp') ||
    ((boxType === 'wide' || boxType === 'free' || boxType === 'mdat' || boxType === 'moov') &&
      (contentType.includes('mp4') || contentType.includes('quicktime') || !contentType))
  ) {
    return contentType.includes('quicktime') ? '.mov' : '.mp4';
  }
  // WebM / Matroska EBML header: 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return '.webm';
  }
  return null;
}

function detectImageExtension(buf: Buffer): '.jpg' | '.png' | '.webp' | null {
  if (buf.length < 12) return null;
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return '.jpg';
  }
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return '.png';
  }
  // WebP ("RIFF" .... "WEBP")
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return '.webp';
  }
  return null;
}

async function forwardEmailViaResend(payload: ContactBriefPayload): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const toEmail = process.env.CONTACT_TO_EMAIL;
  if (!apiKey || !toEmail) {
    return false;
  }

  const fromEmail = process.env.CONTACT_FROM_EMAIL || 'onboarding@resend.dev';
  const textBody = [
    `New project brief from ${payload.name}`,
    `Contact: ${payload.contact}`,
    `Needs: ${payload.needs.join(', ')}`,
    `Product link: ${payload.productUrl || 'Not provided'}`,
    '',
    'Message:',
    payload.message,
  ].join('\n');

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [toEmail],
      subject: `New Ad Brief from ${payload.name}`,
      text: textBody,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Email provider error (${response.status}): ${errText}`);
  }

  return true;
}

async function assertPublicHttpsUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Only https:// video URLs can be imported.');
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.local')) {
    throw new Error('Invalid or private host.');
  }
  if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname) || hostname.includes(':')) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error('Private or reserved IP addresses are not allowed.');
    }
    return parsed;
  }
  const records = await dns.lookup(hostname, { all: true });
  if (!records.length || records.some((r) => isPrivateOrReservedIp(r.address))) {
    throw new Error('Target domain resolves to a restricted address.');
  }
  return parsed;
}

async function fetchPublicHttpsWithRedirects(
  initialUrl: string,
  maxRedirects = 5
): Promise<{ response: globalThis.Response; finalUrl: string }> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const validated = await assertPublicHttpsUrl(currentUrl);
    const res = await fetch(validated.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': 'Mozilla/5.0',
      },
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) {
        throw new Error('Redirect missing destination.');
      }
      currentUrl = new URL(loc, validated).toString();
      continue;
    }
    return { response: res, finalUrl: validated.toString() };
  }
  throw new Error('Too many redirects while fetching video URL.');
}

async function startServer() {
  const app = express();

  // Serve uploaded media safely inside data/uploads (supports HTTP Range scrubbing & 7d caching)
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      fallthrough: false,
      maxAge: '7d',
      acceptRanges: true,
      dotfiles: 'ignore',
    })
  );
  app.use('/uploads', (_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    res.status(404).json({ ok: false, error: 'File not found.' });
  });

  // Fast-cache bundled public media assets (works in both dev & production)
  const publicDir = path.resolve(__dirname, 'public');
  app.use(
    '/thumbs',
    express.static(path.join(publicDir, 'thumbs'), {
      maxAge: '30d',
      immutable: true,
    })
  );
  app.use(
    '/videos',
    express.static(path.join(publicDir, 'videos'), {
      maxAge: '30d',
      acceptRanges: true,
    })
  );
  app.use(
    '/assets/aistudio',
    express.static(path.join(publicDir, 'assets', 'aistudio'), {
      maxAge: '30d',
      immutable: true,
    })
  );

  // Clean up any orphaned temp upload folders from previous runs
  try {
    for (const entry of fs.readdirSync(UPLOADS_DIR, { withFileTypes: true })) {
      if (entry.isDirectory() && entry.name.startsWith('.tmp-')) {
        fs.rmSync(path.resolve(UPLOADS_DIR, entry.name), { recursive: true, force: true });
      }
    }
  } catch {
    // Ignore cleanup errors on startup
  }

  // Chunked upload session store (64 KB chunks breeze through proxy body/buffer limits)
  const CHUNK_SIZE_BYTES = 64 * 1024;
  const MAX_VIDEO_BYTES = 150 * 1024 * 1024;
  const MAX_POSTER_BYTES = 8 * 1024 * 1024;
  const MAX_CHUNKS = 4000;
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  interface UploadSession {
    id: string;
    kind: 'video' | 'poster';
    contentType: string;
    totalSize: number;
    maxBytes: number;
    sessionDir: string;
    ext: string | null;
    chunks: Map<number, number>;
    receivedBytes: number;
    createdAt: number;
  }

  const uploadSessions = new Map<string, UploadSession>();

  const cleanupSession = async (uploadId: string) => {
    const session = uploadSessions.get(uploadId);
    uploadSessions.delete(uploadId);
    const dir =
      session?.sessionDir || path.resolve(UPLOADS_DIR, `.tmp-${uploadId}`);
    if (dir.startsWith(UPLOADS_DIR + path.sep)) {
      await fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  };

  const cleanupStaleSessions = () => {
    const cutoff = Date.now() - 60 * 60 * 1000;
    for (const [id, s] of uploadSessions.entries()) {
      if (s.createdAt < cutoff) {
        void cleanupSession(id);
      }
    }
  };

  // Chunk binary upload route (runs before express.json)
  app.post(
    '/api/cms/upload-chunk',
    requireOwnerAuth,
    express.raw({
      type: () => true,
      limit: '4mb',
    }),
    async (req, res) => {
      const uploadId = typeof req.query.uploadId === 'string' ? req.query.uploadId : '';
      const rawIndex = typeof req.query.index === 'string' ? req.query.index : '';
      const index = Number(rawIndex);

      if (!UUID_RE.test(uploadId) || !Number.isInteger(index) || index < 0 || index >= MAX_CHUNKS) {
        res.status(400).json({ ok: false, error: 'Invalid upload chunk parameters.' });
        return;
      }

      const session = uploadSessions.get(uploadId);
      if (!session) {
        res.status(404).json({ ok: false, error: 'Upload session not found or expired.' });
        return;
      }

      const buf = req.body;
      if (!Buffer.isBuffer(buf) || buf.length === 0) {
        res.status(400).json({ ok: false, error: 'Empty chunk payload.' });
        return;
      }

      // Fail fast on invalid magic bytes as soon as chunk 0 arrives
      if (index === 0) {
        const ext =
          session.kind === 'video'
            ? detectVideoExtension(buf, session.contentType)
            : detectImageExtension(buf);
        if (!ext) {
          await cleanupSession(uploadId);
          res.status(400).json({
            ok: false,
            error:
              session.kind === 'video'
                ? 'Unsupported video signature. Upload a valid MP4, WebM, or MOV file.'
                : 'Unsupported image signature. Upload JPG, PNG, or WebP.',
          });
          return;
        }
        session.ext = ext;
      }

      const previousSize = session.chunks.get(index) || 0;
      const projectedBytes = session.receivedBytes - previousSize + buf.length;
      if (projectedBytes > session.maxBytes) {
        await cleanupSession(uploadId);
        res.status(413).json({ ok: false, error: 'Uploaded file exceeds maximum allowed size.' });
        return;
      }

      const chunkFilename = String(index).padStart(6, '0');
      const chunkPath = path.resolve(session.sessionDir, chunkFilename);
      if (!chunkPath.startsWith(session.sessionDir + path.sep)) {
        res.status(400).json({ ok: false, error: 'Invalid chunk path.' });
        return;
      }

      await fs.promises.writeFile(chunkPath, buf);
      session.chunks.set(index, buf.length);
      session.receivedBytes = projectedBytes;

      res.status(200).json({ ok: true, index });
    }
  );

  // Direct async binary upload routes (for small files or single-request callers)
  app.post(
    '/api/cms/upload-video',
    requireOwnerAuth,
    express.raw({
      type: ['video/mp4', 'video/webm', 'video/quicktime', 'application/octet-stream'],
      limit: '150mb',
    }),
    async (req, res) => {
      const buf = req.body;
      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      if (!Buffer.isBuffer(buf) || buf.length === 0) {
        res.status(400).json({ ok: false, error: 'No video file received. Upload MP4, WebM, or MOV.' });
        return;
      }

      const ext = detectVideoExtension(buf, contentType);
      if (!ext) {
        res.status(400).json({ ok: false, error: 'Unsupported video signature. Please upload a valid MP4, WebM, or MOV file.' });
        return;
      }

      const filename = `vid-${crypto.randomUUID()}${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, filename);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ ok: false, error: 'Invalid upload path.' });
        return;
      }

      await fs.promises.writeFile(targetPath, buf);
      res.status(200).json({ ok: true, url: `/uploads/${filename}` });
    }
  );

  app.post(
    '/api/cms/upload-poster',
    requireOwnerAuth,
    express.raw({
      type: ['image/jpeg', 'image/png', 'image/webp'],
      limit: '8mb',
    }),
    async (req, res) => {
      const buf = req.body;
      if (!Buffer.isBuffer(buf) || buf.length === 0) {
        res.status(400).json({ ok: false, error: 'No image file received. Upload JPG, PNG, or WebP.' });
        return;
      }

      const ext = detectImageExtension(buf);
      if (!ext) {
        res.status(400).json({ ok: false, error: 'Unsupported image signature. Please upload JPG, PNG, or WebP.' });
        return;
      }

      const filename = `img-${crypto.randomUUID()}${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, filename);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ ok: false, error: 'Invalid upload path.' });
        return;
      }

      await fs.promises.writeFile(targetPath, buf);
      res.status(200).json({ ok: true, url: `/uploads/${filename}` });
    }
  );

  // JSON parser for remaining API routes
  app.use(express.json({ limit: '512kb' }));

  app.post('/api/cms/upload-init', requireOwnerAuth, async (req, res) => {
    cleanupStaleSessions();
    const kind = req.body?.kind === 'poster' ? 'poster' : 'video';
    const totalSize = Number(req.body?.totalSize);
    const contentType = String(req.body?.contentType || '').toLowerCase();
    const maxBytes = kind === 'video' ? MAX_VIDEO_BYTES : MAX_POSTER_BYTES;

    if (!Number.isFinite(totalSize) || totalSize <= 0) {
      res.status(400).json({ ok: false, error: 'Invalid file size.' });
      return;
    }
    if (totalSize > maxBytes) {
      res.status(413).json({
        ok: false,
        error: `File exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB limit.`,
      });
      return;
    }

    const uploadId = crypto.randomUUID();
    const sessionDir = path.resolve(UPLOADS_DIR, `.tmp-${uploadId}`);
    if (!sessionDir.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ ok: false, error: 'Invalid upload directory.' });
      return;
    }

    await fs.promises.mkdir(sessionDir, { recursive: true });
    uploadSessions.set(uploadId, {
      id: uploadId,
      kind,
      contentType,
      totalSize,
      maxBytes,
      sessionDir,
      ext: null,
      chunks: new Map(),
      receivedBytes: 0,
      createdAt: Date.now(),
    });

    res.status(200).json({ ok: true, uploadId, chunkSize: CHUNK_SIZE_BYTES });
  });

  app.post('/api/cms/upload-complete', requireOwnerAuth, async (req, res) => {
    const uploadId = typeof req.body?.uploadId === 'string' ? req.body.uploadId : '';
    const totalChunks = Number(req.body?.totalChunks);

    if (!UUID_RE.test(uploadId) || !Number.isInteger(totalChunks) || totalChunks < 1 || totalChunks > MAX_CHUNKS) {
      res.status(400).json({ ok: false, error: 'Invalid completion request.' });
      return;
    }

    const session = uploadSessions.get(uploadId);
    if (!session || !session.ext) {
      res.status(404).json({ ok: false, error: 'Upload session missing or incomplete.' });
      return;
    }

    for (let i = 0; i < totalChunks; i += 1) {
      if (!session.chunks.has(i)) {
        res.status(400).json({ ok: false, error: `Missing chunk ${i + 1} of ${totalChunks}.` });
        return;
      }
    }

    const prefix = session.kind === 'video' ? 'vid' : 'img';
    const filename = `${prefix}-${crypto.randomUUID()}${session.ext}`;
    const finalPath = path.resolve(UPLOADS_DIR, filename);
    if (!finalPath.startsWith(UPLOADS_DIR + path.sep)) {
      await cleanupSession(uploadId);
      res.status(400).json({ ok: false, error: 'Invalid destination path.' });
      return;
    }

    try {
      await new Promise<void>((resolve, reject) => {
        const out = fs.createWriteStream(finalPath);
        out.on('error', reject);
        out.on('finish', resolve);

        (async () => {
          try {
            for (let i = 0; i < totalChunks; i += 1) {
              const chunkPath = path.resolve(session.sessionDir, String(i).padStart(6, '0'));
              const data = await fs.promises.readFile(chunkPath);
              if (!out.write(data)) {
                await new Promise<void>((resDrain) => out.once('drain', resDrain));
              }
            }
            out.end();
          } catch (err) {
            out.destroy(err instanceof Error ? err : new Error('Failed assembling chunks.'));
          }
        })();
      });
    } catch {
      await fs.promises.rm(finalPath, { force: true }).catch(() => {});
      await cleanupSession(uploadId);
      res.status(500).json({ ok: false, error: 'Failed saving uploaded file.' });
      return;
    }

    await cleanupSession(uploadId);
    res.status(200).json({ ok: true, url: `/uploads/${filename}` });
  });

  app.post('/api/cms/upload-abort', requireOwnerAuth, async (req, res) => {
    const uploadId = typeof req.body?.uploadId === 'string' ? req.body.uploadId : '';
    if (UUID_RE.test(uploadId)) {
      await cleanupSession(uploadId);
    }
    res.status(200).json({ ok: true });
  });

  app.post('/api/cms/import-url', requireOwnerAuth, async (req, res) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ ok: false, error: 'Please paste a video URL first.' });
      return;
    }

    const driveId = extractGoogleDriveFileId(rawUrl);
    const targetUrl = driveId
      ? `https://drive.usercontent.google.com/download?id=${encodeURIComponent(driveId)}&export=download&confirm=t`
      : rawUrl;

    try {
      let { response } = await fetchPublicHttpsWithRedirects(targetUrl);

      // Handle Google Drive HTML responses (private sign-in vs virus-scan confirm form)
      const firstCt = String(response.headers.get('content-type') || '').toLowerCase();
      if (driveId && (firstCt.includes('text/html') || response.status === 401 || response.status === 403)) {
        const html = await response.text().catch(() => '');
        if (
          html.includes('Sign-in') ||
          html.includes('Sign in') ||
          html.includes('accounts.google.com') ||
          html.includes('Request access') ||
          response.status === 401 ||
          response.status === 403
        ) {
          res.status(403).json({
            ok: false,
            error:
              "This Google Drive file is private. In Google Drive, open Share -> General access -> change 'Restricted' to 'Anyone with the link', then try again.",
          });
          return;
        }

        const uuidMatch = html.match(/name="uuid"\s+value="([^"]+)"/);
        const confirmMatch = html.match(/name="confirm"\s+value="([^"]+)"/);
        if (uuidMatch || confirmMatch) {
          const params = new URLSearchParams({
            id: driveId,
            export: 'download',
            confirm: confirmMatch?.[1] || 't',
          });
          if (uuidMatch?.[1]) params.set('uuid', uuidMatch[1]);
          const retried = await fetchPublicHttpsWithRedirects(
            `https://drive.usercontent.google.com/download?${params.toString()}`
          );
          response = retried.response;
        } else {
          res.status(400).json({
            ok: false,
            error:
              "Could not download video from this Google Drive link. Check that it is a video file shared with 'Anyone with the link'.",
          });
          return;
        }
      }

      if (!response.ok || !response.body) {
        res.status(400).json({
          ok: false,
          error: `Could not fetch video URL (HTTP ${response.status}).`,
        });
        return;
      }

      const contentLengthHeader = Number(response.headers.get('content-length') || '0');
      if (Number.isFinite(contentLengthHeader) && contentLengthHeader > MAX_VIDEO_BYTES) {
        res.status(413).json({
          ok: false,
          error: `Remote video exceeds the ${Math.round(MAX_VIDEO_BYTES / (1024 * 1024))} MB limit.`,
        });
        return;
      }

      const contentType = String(response.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) {
        res.status(400).json({
          ok: false,
          error: driveId
            ? "This Google Drive file is private or requires permission. Set General access to 'Anyone with the link'."
            : 'That link points to a web page instead of a direct MP4/WebM/MOV video file.',
        });
        return;
      }

      const tempName = `.import-${crypto.randomUUID()}`;
      const tempPath = path.resolve(UPLOADS_DIR, tempName);
      if (!tempPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ ok: false, error: 'Invalid import path.' });
        return;
      }

      const reader = response.body.getReader();
      const out = fs.createWriteStream(tempPath);
      let headChunk: Buffer | null = null;
      let totalWritten = 0;

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value || value.length === 0) continue;

          const chunk = Buffer.from(value);
          totalWritten += chunk.length;
          if (totalWritten > MAX_VIDEO_BYTES) {
            throw new Error('Remote video exceeds the 150 MB limit.');
          }
          if (!headChunk) {
            headChunk = chunk.subarray(0, 64);
          } else if (headChunk.length < 64) {
            headChunk = Buffer.concat([headChunk, chunk]).subarray(0, 64);
          }

          if (!out.write(chunk)) {
            await new Promise<void>((resolve) => out.once('drain', resolve));
          }
        }
        await new Promise<void>((resolve, reject) => {
          out.on('error', reject);
          out.on('finish', resolve);
          out.end();
        });
      } catch (streamErr) {
        out.destroy();
        await fs.promises.rm(tempPath, { force: true }).catch(() => {});
        throw streamErr;
      }

      const ext = headChunk ? detectVideoExtension(headChunk, contentType) : null;
      if (!ext) {
        await fs.promises.rm(tempPath, { force: true }).catch(() => {});
        res.status(400).json({
          ok: false,
          error:
            'The URL did not return a valid MP4, WebM, or MOV video file. If using Google Drive, set sharing to "Anyone with the link".',
        });
        return;
      }

      const finalName = `vid-${crypto.randomUUID()}${ext}`;
      const finalPath = path.resolve(UPLOADS_DIR, finalName);
      await fs.promises.rename(tempPath, finalPath);
      res.status(200).json({ ok: true, url: `/uploads/${finalName}` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed importing video URL.';
      res.status(400).json({ ok: false, error: msg });
    }
  });

  app.get('/api/admin/status', (_req, res) => {
    res.status(200).json({ ok: true, configured: isAuthConfigured() });
  });

  app.post('/api/admin/setup', (req, res) => {
    if (isAuthConfigured()) {
      res.status(409).json({
        ok: false,
        error: 'Owner passcode is already configured. Please enter it to unlock.',
      });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 4 || passcode.length > 64) {
      res.status(400).json({
        ok: false,
        error: 'Passcode must be between 4 and 64 characters.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
    fs.writeFileSync(
      CMS_AUTH_PATH,
      JSON.stringify({ salt, hash, tokenSecret: TOKEN_SECRET }, null, 2),
      'utf8'
    );

    const token = createOwnerToken();
    res.status(200).json({ ok: true, token });
  });

  app.post('/api/admin/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({
        ok: false,
        error: 'Too many passcode attempts. Wait a few minutes and try again.',
      });
      return;
    }

    if (!isAuthConfigured()) {
      res.status(400).json({
        ok: false,
        error: 'No passcode set yet. Create your owner passcode first.',
      });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!verifyPasscode(passcode)) {
      res.status(401).json({ ok: false, error: 'Incorrect passcode.' });
      return;
    }

    const token = createOwnerToken();
    res.status(200).json({ ok: true, token });
  });

  app.get('/api/cms', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const state = readCmsState();
    res.status(200).json({ ok: true, state });
  });

  app.post('/api/cms', requireOwnerAuth, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = validateAndSanitizeCmsState(req.body);
    if (!result.ok) {
      res.status(400).json({ ok: false, error: result.error });
      return;
    }

    writeCmsState(result.state);
    res.status(200).json({ ok: true, state: result.state });
  });

  app.post('/api/contact', async (req, res) => {
    const raw = (req.body ?? {}) as Partial<ContactBriefPayload>;
    const payload: ContactBriefPayload = {
      name: typeof raw.name === 'string' ? raw.name.trim() : '',
      contact: typeof raw.contact === 'string' ? raw.contact.trim() : '',
      needs: Array.isArray(raw.needs) ? raw.needs : [],
      productUrl: typeof raw.productUrl === 'string' ? raw.productUrl.trim() : '',
      message: typeof raw.message === 'string' ? raw.message.trim() : '',
    };

    const validation = validateContactBrief(payload);
    if (!validation.valid) {
      const firstError = Object.values(validation.errors)[0] || 'Please check your brief fields.';
      res.status(400).json({ ok: false, error: firstError, errors: validation.errors });
      return;
    }

    const normalized: ContactBriefPayload = {
      ...payload,
      productUrl: normalizeProductUrl(payload.productUrl),
    };

    try {
      const emailed = await forwardEmailViaResend(normalized);
      if (!emailed) {
        console.info('[contact-brief]', {
          name: normalized.name,
          contact: normalized.contact,
          needs: normalized.needs,
          productUrl: normalized.productUrl,
        });
      }
      res.status(200).json({ ok: true, emailed });
    } catch (error) {
      console.error('Failed to process contact brief:', error);
      res.status(502).json({
        ok: false,
        error: 'Could not deliver brief by email right now. Please email us directly instead.',
      });
    }
  });

  // Catch unmatched /api routes cleanly
  app.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, error: 'API route not found.' });
  });

  // Format payload errors cleanly (e.g. file too large)
  app.use((err: { status?: number; message?: string }, _req: Request, res: Response, _next: NextFunction) => {
    const status = err?.status || 500;
    res.status(status).json({
      ok: false,
      error: status === 413 ? 'File is too large.' : err?.message || 'Server error.',
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '30d',
        acceptRanges: true,
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
