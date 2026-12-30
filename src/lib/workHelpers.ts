import type { WorkCategory, WorkFormat, WorkItem } from '../cms/workCollection';

export function getSortedWorkItems(items: WorkItem[]): WorkItem[] {
  return [...items].sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * Interleaves items across categories (UGC, Dropshipping, Motion, Static, etc.)
 * so the "All" showcase opens with a balanced variety of videos and static ads.
 */
export function mixWorkItems(items: WorkItem[]): WorkItem[] {
  const sorted = getSortedWorkItems(items);
  const videoItems = sorted.filter((item) => item.videoUrl.trim().length > 0);
  const staticItems = sorted.filter((item) => item.videoUrl.trim().length === 0);

  if (videoItems.length === 0 || staticItems.length === 0) {
    return sorted;
  }

  // Group video items by category so UGC, Dropshipping, and Motion alternate smoothly
  const videoBuckets = new Map<WorkCategory, WorkItem[]>();
  const videoCatOrder: WorkCategory[] = [
    'UGC',
    'Dropshipping',
    'Motion',
    'Video ads',
    'AI commercials',
    'Static',
  ];
  for (const item of videoItems) {
    const bucket = videoBuckets.get(item.category) ?? [];
    bucket.push(item);
    videoBuckets.set(item.category, bucket);
  }

  const orderedVideos: WorkItem[] = [];
  let added = true;
  while (added) {
    added = false;
    for (const cat of videoCatOrder) {
      const bucket = videoBuckets.get(cat);
      if (bucket && bucket.length > 0) {
        orderedVideos.push(bucket.shift()!);
        added = true;
      }
    }
  }

  // Alternate: 2 videos (different categories), 1 static, repeat until videos run out, then remaining statics
  const mixed: WorkItem[] = [];
  let vIdx = 0;
  let sIdx = 0;
  while (vIdx < orderedVideos.length && sIdx < staticItems.length) {
    mixed.push(orderedVideos[vIdx++]);
    if (sIdx < staticItems.length) {
      mixed.push(staticItems[sIdx++]);
    }
    if (vIdx < orderedVideos.length) {
      mixed.push(orderedVideos[vIdx++]);
    }
    if (sIdx < staticItems.length && vIdx < orderedVideos.length) {
      mixed.push(staticItems[sIdx++]);
    }
  }
  while (vIdx < orderedVideos.length) {
    mixed.push(orderedVideos[vIdx++]);
  }
  while (sIdx < staticItems.length) {
    mixed.push(staticItems[sIdx++]);
  }
  return mixed;
}

export function filterWorkItems(
  items: WorkItem[],
  category: 'All' | WorkCategory
): WorkItem[] {
  const sorted = getSortedWorkItems(items);
  if (category === 'All') {
    return mixWorkItems(sorted);
  }
  return sorted.filter((item) => item.category === category);
}

/**
 * Selects playable video items (preferring featured items first) for the 360° hero showcase.
 * Places the primary featured item at the initial center slot when enough items exist.
 */
export function getHeroFeaturedItems(items: WorkItem[]): WorkItem[] {
  const sorted = getSortedWorkItems(items);
  const realVideos = sorted.filter((item) => item.videoUrl.trim().length > 0);
  const featuredVideos = realVideos.filter((item) => item.featured);
  const otherVideos = realVideos.filter((item) => !item.featured);
  const videoPool = [...featuredVideos, ...otherVideos];

  // Fallback to all items only when no real videos exist
  const pool = videoPool.length >= 3 ? videoPool : sorted;
  return pool.slice(0, 9);
}

export function hasRealVideos(items: WorkItem[]): boolean {
  return items.some((item) => item.videoUrl.trim().length > 0);
}

export function getAdjacentWorkItem(
  items: WorkItem[],
  currentId: string,
  direction: 'prev' | 'next'
): WorkItem | null {
  if (items.length === 0) return null;
  const currentIndex = items.findIndex((item) => item.id === currentId);
  if (currentIndex === -1) return items[0];

  const offset = direction === 'next' ? 1 : -1;
  const nextIndex = (currentIndex + offset + items.length) % items.length;
  return items[nextIndex];
}

export function getFormatAspectRatio(format: WorkFormat): number {
  switch (format) {
    case '9:16':
      return 9 / 16;
    case '4:5':
      return 4 / 5;
    case '1:1':
      return 1;
    case '16:9':
      return 16 / 9;
  }
}

export function getFormatCssAspect(format: WorkFormat): string {
  switch (format) {
    case '9:16':
      return '9 / 16';
    case '4:5':
      return '4 / 5';
    case '1:1':
      return '1 / 1';
    case '16:9':
      return '16 / 9';
  }
}
