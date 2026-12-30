import test from 'node:test';
import assert from 'node:assert/strict';
import { WORK_COLLECTION, type WorkItem } from '../cms/workCollection';
import {
  filterWorkItems,
  getAdjacentWorkItem,
  getFormatAspectRatio,
  getHeroFeaturedItems,
  getSortedWorkItems,
  hasRealVideos,
} from './workHelpers';

test('WORK_COLLECTION seeds items with required schema including Dropshipping', () => {
  assert.equal(WORK_COLLECTION.length, 52);
  for (const item of WORK_COLLECTION) {
    assert.ok(item.id);
    assert.ok(item.title);
    assert.ok(
      ['UGC', 'Dropshipping', 'Video ads', 'AI commercials', 'Motion', 'Static'].includes(
        item.category
      )
    );
    assert.ok(['9:16', '4:5', '1:1', '16:9'].includes(item.format));
    assert.ok(item.videoUrl || item.posterUrl);
    assert.ok(item.thumbUrl);
  }
});

test('getSortedWorkItems orders items ascending by sortOrder', () => {
  const reversed = [...WORK_COLLECTION].reverse();
  const sorted = getSortedWorkItems(reversed);
  assert.equal(sorted[0].sortOrder, -52);
  assert.equal(sorted[0].id, 'skincare-ugc');
  assert.equal(sorted[sorted.length - 1].sortOrder, 0);
});

test('filterWorkItems filters accurately by category', () => {
  const all = filterWorkItems(WORK_COLLECTION, 'All');
  assert.equal(all.length, 52);
  assert.equal(all[0].id, 'skincare-ugc');
  // First 6 cards in "All" should mix videos and static ads instead of static-only
  const topCategories = new Set(all.slice(0, 6).map((item) => item.category));
  assert.ok(topCategories.has('UGC'));
  assert.ok(topCategories.has('Dropshipping'));
  assert.ok(topCategories.has('Motion'));
  assert.ok(topCategories.has('Static'));

  const ugc = filterWorkItems(WORK_COLLECTION, 'UGC');
  assert.equal(ugc.length, 8);
  assert.equal(ugc[0].id, 'skincare-ugc');
  assert.ok(ugc.every((item) => item.category === 'UGC'));

  const motion = filterWorkItems(WORK_COLLECTION, 'Motion');
  assert.equal(motion.length, 2);
  assert.equal(motion[0].id, 'luxury-watch-motion');

  const dropshipping = filterWorkItems(WORK_COLLECTION, 'Dropshipping');
  assert.equal(dropshipping.length, 2);
  assert.equal(dropshipping[0].id, 'dog-ball-dropshipping');

  const staticAds = filterWorkItems(WORK_COLLECTION, 'Static');
  assert.equal(staticAds.length, 40);
  assert.equal(staticAds[0].id, 'olive-jacket-studio-crouch');
});

test('getHeroFeaturedItems returns 9 playable videos for the 360-degree carousel', () => {
  const hero = getHeroFeaturedItems(WORK_COLLECTION);
  assert.equal(hero.length, 9);
  assert.ok(hero.every((item) => item.videoUrl.length > 0 && Boolean(item.previewVideoUrl)));
  assert.equal(hero[0].id, 'skincare-ugc');
});

test('hasRealVideos returns false for empty placeholders and true when a videoUrl exists', () => {
  const placeholdersOnly: WorkItem[] = WORK_COLLECTION.map((item) => ({
    ...item,
    videoUrl: '',
  }));
  assert.equal(hasRealVideos(placeholdersOnly), false);
  assert.equal(hasRealVideos(WORK_COLLECTION), true);
});

test('getAdjacentWorkItem wraps seamlessly within filtered set', () => {
  const ugc = filterWorkItems(WORK_COLLECTION, 'UGC');
  const first = ugc[0];
  const last = ugc[ugc.length - 1];

  assert.equal(getAdjacentWorkItem(ugc, first.id, 'prev')?.id, last.id);
  assert.equal(getAdjacentWorkItem(ugc, last.id, 'next')?.id, first.id);
});

test('getFormatAspectRatio computes exact aspect ratios', () => {
  assert.equal(getFormatAspectRatio('1:1'), 1);
  assert.equal(getFormatAspectRatio('4:5'), 0.8);
  assert.ok(Math.abs(getFormatAspectRatio('9:16') - 9 / 16) < 0.0001);
  assert.ok(Math.abs(getFormatAspectRatio('16:9') - 16 / 9) < 0.0001);
});
