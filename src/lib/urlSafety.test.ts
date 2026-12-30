import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractGoogleDriveFileId,
  getGoogleDrivePreviewUrl,
  isPrivateOrReservedIp,
  isSafeMediaUrl,
  sanitizeMediaUrl,
} from './urlSafety';

test('isSafeMediaUrl allows relative paths and http/https URLs', () => {
  assert.equal(isSafeMediaUrl(''), true);
  assert.equal(isSafeMediaUrl('/uploads/ugc-demo.mp4'), true);
  assert.equal(isSafeMediaUrl('https://cdn.example.com/ad.mp4'), true);
  assert.equal(isSafeMediaUrl('http://localhost:3000/uploads/ad.mp4'), true);
});

test('isSafeMediaUrl rejects javascript, data, and protocol-relative URLs', () => {
  assert.equal(isSafeMediaUrl('javascript:alert(1)'), false);
  assert.equal(isSafeMediaUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeMediaUrl('//evil.example.com/payload.mp4'), false);
  assert.equal(sanitizeMediaUrl('javascript:alert(1)'), '');
});

test('extractGoogleDriveFileId and getGoogleDrivePreviewUrl handle Drive share links', () => {
  const url =
    'https://drive.google.com/file/d/1wGTWhDluiQlZRCwJVRkrVkUrUdJ1LX_h/view?usp=drivesdk';
  assert.equal(
    extractGoogleDriveFileId(url),
    '1wGTWhDluiQlZRCwJVRkrVkUrUdJ1LX_h'
  );
  assert.equal(
    getGoogleDrivePreviewUrl(url),
    'https://drive.google.com/file/d/1wGTWhDluiQlZRCwJVRkrVkUrUdJ1LX_h/preview'
  );
  assert.equal(
    extractGoogleDriveFileId('https://drive.google.com/open?id=1wGTWhDluiQlZRCwJVRkrVkUrUdJ1LX_h'),
    '1wGTWhDluiQlZRCwJVRkrVkUrUdJ1LX_h'
  );
  assert.equal(extractGoogleDriveFileId('https://example.com/file/d/123456789012/view'), null);
});

test('isPrivateOrReservedIp blocks loopback, metadata, and private IP ranges', () => {
  assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
  assert.equal(isPrivateOrReservedIp('10.0.0.5'), true);
  assert.equal(isPrivateOrReservedIp('192.168.1.10'), true);
  assert.equal(isPrivateOrReservedIp('172.16.0.1'), true);
  assert.equal(isPrivateOrReservedIp('::1'), true);
  assert.equal(isPrivateOrReservedIp('::ffff:127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('142.250.185.46'), false);
});
