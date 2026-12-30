import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateChunkCount,
  computeUploadProgress,
  deriveTitleFromFilename,
  formatEta,
  formatFileSize,
  formatSpeed,
} from './mediaUpload';

test('formatFileSize and formatSpeed format bytes, KB, and MB cleanly', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2 KB');
  assert.equal(formatFileSize(15 * 1024 * 1024), '15.0 MB');
  assert.equal(formatSpeed(512 * 1024), '512 KB/s');
  assert.equal(formatSpeed(2.5 * 1024 * 1024), '2.5 MB/s');
});

test('deriveTitleFromFilename cleans underscores, hyphens, and extension', () => {
  assert.equal(deriveTitleFromFilename('skincare_ugc-hook_v2.mp4'), 'Skincare ugc hook v2');
  assert.equal(deriveTitleFromFilename('   .mp4'), '');
});

test('calculateChunkCount computes exact chunks for 64 KB slices', () => {
  const chunk = 64 * 1024;
  assert.equal(calculateChunkCount(0, chunk), 0);
  assert.equal(calculateChunkCount(chunk, chunk), 1);
  assert.equal(calculateChunkCount(chunk + 1, chunk), 2);
  assert.equal(calculateChunkCount(1024 * 1024, chunk), 16);
});

test('computeUploadProgress calculates percent, throughput, and ETA accurately', () => {
  const loaded = new Map<number, number>([
    [0, 512 * 1024],
    [1, 512 * 1024],
  ]);
  const progress = computeUploadProgress(loaded, 2 * 1024 * 1024, 1000);
  assert.equal(progress.percent, 50);
  assert.equal(progress.loadedBytes, 1024 * 1024);
  assert.ok(progress.bytesPerSecond > 1000);
  assert.equal(formatEta(progress.etaSeconds), '1s left');
});
