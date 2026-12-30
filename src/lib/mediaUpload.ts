export const CHUNK_SIZE_BYTES = 64 * 1024; // 64 KB chunks breeze through proxy buffers/limits reliably
export const MAX_VIDEO_UPLOAD_BYTES = 150 * 1024 * 1024; // 150 MB
export const MAX_POSTER_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB
const CHUNK_TIMEOUT_MS = 30_000;
const MAX_CHUNK_RETRIES = 4;

export interface UploadProgressInfo {
  loadedBytes: number;
  totalBytes: number;
  percent: number;
  bytesPerSecond: number;
  etaSeconds: number | null;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatSpeed(bytesPerSecond: number): string {
  if (!Number.isFinite(bytesPerSecond) || bytesPerSecond <= 0) return '';
  if (bytesPerSecond < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytesPerSecond / 1024))} KB/s`;
  }
  return `${(bytesPerSecond / (1024 * 1024)).toFixed(1)} MB/s`;
}

export function formatEta(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds <= 0) return '';
  if (seconds < 60) return `${Math.ceil(seconds)}s left`;
  const mins = Math.floor(seconds / 60);
  const secs = Math.ceil(seconds % 60);
  return `${mins}m ${secs}s left`;
}

export function deriveTitleFromFilename(filename: string): string {
  const withoutExt = filename.replace(/\.[^.]+$/, '');
  const cleaned = withoutExt.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1, 80);
}

export function calculateChunkCount(totalBytes: number, chunkSize = CHUNK_SIZE_BYTES): number {
  if (!Number.isFinite(totalBytes) || totalBytes <= 0) return 0;
  return Math.ceil(totalBytes / Math.max(1, chunkSize));
}

export function computeUploadProgress(
  loadedMap: Map<number, number>,
  totalBytes: number,
  elapsedMs: number
): UploadProgressInfo {
  let loadedBytes = 0;
  for (const val of loadedMap.values()) {
    loadedBytes += val;
  }
  const clampedLoaded = Math.min(loadedBytes, totalBytes);
  const percent = totalBytes > 0 ? Math.min(100, Math.round((clampedLoaded / totalBytes) * 100)) : 0;
  const elapsedSec = Math.max(0.25, elapsedMs / 1000);
  const bytesPerSecond = clampedLoaded / elapsedSec;
  const remaining = Math.max(0, totalBytes - clampedLoaded);
  const etaSeconds = bytesPerSecond > 1024 ? remaining / bytesPerSecond : null;

  return {
    loadedBytes: clampedLoaded,
    totalBytes,
    percent,
    bytesPerSecond,
    etaSeconds,
  };
}

export interface ChunkedUploadController {
  promise: Promise<string>;
  abort: () => void;
}

class NonRetryableUploadError extends Error {}

export function startChunkedUpload(options: {
  file: File;
  kind: 'video' | 'poster';
  token: string;
  onProgress?: (progress: UploadProgressInfo) => void;
  onSessionExpired?: () => void;
}): ChunkedUploadController {
  const { file, kind, token, onProgress, onSessionExpired } = options;
  const abortController = new AbortController();
  const activeXhrs = new Set<XMLHttpRequest>();
  let uploadId = '';
  let aborted = false;

  const abort = () => {
    aborted = true;
    abortController.abort();
    for (const xhr of activeXhrs) {
      xhr.abort();
    }
    activeXhrs.clear();
    if (uploadId) {
      fetch('/api/cms/upload-abort', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ uploadId }),
      }).catch(() => {});
    }
  };

  const run = async (): Promise<string> => {
    const maxBytes = kind === 'video' ? MAX_VIDEO_UPLOAD_BYTES : MAX_POSTER_UPLOAD_BYTES;
    if (file.size <= 0) {
      throw new Error('Selected file is empty.');
    }
    if (file.size > maxBytes) {
      throw new Error(`File exceeds the ${formatFileSize(maxBytes)} limit.`);
    }

    const startedAt = performance.now();
    const contentType = file.type || (kind === 'video' ? 'video/mp4' : 'image/jpeg');

    // Step 1: Initialize upload session
    const initRes = await fetch('/api/cms/upload-init', {
      method: 'POST',
      signal: abortController.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        filename: file.name,
        totalSize: file.size,
        contentType,
        kind,
      }),
    });

    if (initRes.status === 401) {
      onSessionExpired?.();
      throw new Error('Session expired. Please unlock again.');
    }

    const initData = (await initRes.json().catch(() => ({}))) as {
      ok?: boolean;
      uploadId?: string;
      chunkSize?: number;
      error?: string;
    };

    if (!initRes.ok || !initData.ok || !initData.uploadId) {
      throw new Error(initData.error || 'Could not start upload.');
    }

    uploadId = initData.uploadId;
    const chunkSize = initData.chunkSize || CHUNK_SIZE_BYTES;
    const totalChunks = calculateChunkCount(file.size, chunkSize);
    const loadedPerChunk = new Map<number, number>();

    const sendChunkOnce = (index: number): Promise<void> =>
      new Promise((resolve, reject) => {
        if (aborted) {
          reject(new DOMException('Upload cancelled.', 'AbortError'));
          return;
        }

        const start = index * chunkSize;
        const end = Math.min(file.size, start + chunkSize);
        const blob = file.slice(start, end);

        const xhr = new XMLHttpRequest();
        activeXhrs.add(xhr);
        xhr.timeout = CHUNK_TIMEOUT_MS;
        xhr.open(
          'POST',
          `/api/cms/upload-chunk?uploadId=${encodeURIComponent(uploadId)}&index=${index}`
        );
        xhr.setRequestHeader('Content-Type', 'application/octet-stream');
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);

        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            loadedPerChunk.set(index, Math.min(blob.size, ev.loaded));
            onProgress?.(
              computeUploadProgress(loadedPerChunk, file.size, performance.now() - startedAt)
            );
          }
        };

        xhr.onload = () => {
          activeXhrs.delete(xhr);
          if (xhr.status === 401) {
            onSessionExpired?.();
            reject(new NonRetryableUploadError('Session expired. Please unlock again.'));
            return;
          }
          if (xhr.status >= 400 && xhr.status < 500 && xhr.status !== 408 && xhr.status !== 429) {
            let msg = `Chunk rejected (${xhr.status}).`;
            try {
              const parsed = JSON.parse(xhr.responseText) as { error?: string };
              if (parsed.error) msg = parsed.error;
            } catch {
              // ignore non-JSON proxy response
            }
            reject(new NonRetryableUploadError(msg));
            return;
          }
          if (xhr.status < 200 || xhr.status >= 300) {
            reject(new Error(`Server returned ${xhr.status} for chunk ${index + 1}.`));
            return;
          }
          loadedPerChunk.set(index, blob.size);
          onProgress?.(
            computeUploadProgress(loadedPerChunk, file.size, performance.now() - startedAt)
          );
          resolve();
        };

        xhr.onerror = () => {
          activeXhrs.delete(xhr);
          reject(new Error('Network interruption while uploading chunk.'));
        };

        xhr.ontimeout = () => {
          activeXhrs.delete(xhr);
          reject(new Error('Chunk upload timed out.'));
        };

        xhr.onabort = () => {
          activeXhrs.delete(xhr);
          reject(new DOMException('Upload cancelled.', 'AbortError'));
        };

        xhr.send(blob);
      });

    const sendChunkViaFetch = async (index: number): Promise<void> => {
      if (aborted) {
        throw new DOMException('Upload cancelled.', 'AbortError');
      }
      const start = index * chunkSize;
      const end = Math.min(file.size, start + chunkSize);
      const blob = file.slice(start, end);
      const url = `/api/cms/upload-chunk?uploadId=${encodeURIComponent(uploadId)}&index=${index}`;

      const res = await fetch(url, {
        method: 'POST',
        signal: abortController.signal,
        headers: {
          'Content-Type': 'application/octet-stream',
          Authorization: `Bearer ${token}`,
        },
        body: blob,
      });

      if (res.status === 401) {
        onSessionExpired?.();
        throw new NonRetryableUploadError('Session expired. Please unlock again.');
      }
      if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new NonRetryableUploadError(data.error || `Chunk rejected (${res.status}).`);
      }
      if (!res.ok) {
        throw new Error(`Server returned ${res.status} for chunk ${index + 1}.`);
      }

      loadedPerChunk.set(index, blob.size);
      onProgress?.(
        computeUploadProgress(loadedPerChunk, file.size, performance.now() - startedAt)
      );
    };

    const sendChunkWithRetry = async (index: number): Promise<void> => {
      let lastErr: unknown;
      for (let attempt = 0; attempt <= MAX_CHUNK_RETRIES; attempt += 1) {
        try {
          if (attempt >= 2) {
            await sendChunkViaFetch(index);
          } else {
            await sendChunkOnce(index);
          }
          return;
        } catch (err) {
          lastErr = err;
          if (
            aborted ||
            err instanceof NonRetryableUploadError ||
            (err instanceof DOMException && err.name === 'AbortError')
          ) {
            throw err;
          }
          loadedPerChunk.set(index, 0);
          if (attempt < MAX_CHUNK_RETRIES) {
            await new Promise((r) => window.setTimeout(r, 350 * (attempt + 1)));
          }
        }
      }
      throw lastErr instanceof Error ? lastErr : new Error('Upload failed after retries.');
    };

    // Upload chunk 0 first to fail fast on bad file signatures before sending the rest
    await sendChunkWithRetry(0);

    // Upload remaining chunks with up to 3 parallel 64 KB workers (192 KB max in flight)
    if (totalChunks > 1) {
      let nextIndex = 1;
      const concurrency = Math.min(3, totalChunks - 1);
      const workers = Array.from({ length: concurrency }, async () => {
        while (true) {
          if (aborted) break;
          const idx = nextIndex;
          nextIndex += 1;
          if (idx >= totalChunks) break;
          await sendChunkWithRetry(idx);
        }
      });
      await Promise.all(workers);
    }

    // Step 3: Finalize file assembly on server
    const completeRes = await fetch('/api/cms/upload-complete', {
      method: 'POST',
      signal: abortController.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ uploadId, totalChunks }),
    });

    if (completeRes.status === 401) {
      onSessionExpired?.();
      throw new Error('Session expired. Please unlock again.');
    }

    const completeData = (await completeRes.json().catch(() => ({}))) as {
      ok?: boolean;
      url?: string;
      error?: string;
    };

    if (!completeRes.ok || !completeData.ok || !completeData.url) {
      throw new Error(completeData.error || 'Could not finalize upload.');
    }

    return completeData.url;
  };

  return {
    promise: run(),
    abort,
  };
}

/**
 * Extracts a lightweight JPEG thumbnail from a local video file in the browser
 * so video cards show a real preview immediately without downloading the whole video.
 */
export function extractVideoPosterBlob(file: File): Promise<File | null> {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let settled = false;
    const finish = (result: File | null) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute('src');
      video.load();
      resolve(result);
    };

    const timeout = window.setTimeout(() => finish(null), 4000);

    video.onloadeddata = () => {
      try {
        const targetTime =
          Number.isFinite(video.duration) && video.duration > 0.5 ? 0.25 : 0;
        video.currentTime = targetTime;
      } catch {
        window.clearTimeout(timeout);
        finish(null);
      }
    };

    video.onseeked = () => {
      window.clearTimeout(timeout);
      try {
        const w = video.videoWidth || 540;
        const h = video.videoHeight || 960;
        const scale = Math.min(1, 720 / Math.max(w, h));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              finish(null);
              return;
            }
            finish(new File([blob], 'poster.jpg', { type: 'image/jpeg' }));
          },
          'image/jpeg',
          0.82
        );
      } catch {
        finish(null);
      }
    };

    video.onerror = () => {
      window.clearTimeout(timeout);
      finish(null);
    };

    video.src = objectUrl;
  });
}
