import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDefaultCmsState,
  mergeCmsState,
  slugifyWorkId,
  validateAndSanitizeCmsState,
} from './cmsValidation';

test('mergeCmsState returns complete defaults when given empty or null state', () => {
  const state = mergeCmsState(null);
  assert.equal(state.pricingPlan.name, '[custome]');
  assert.equal(state.pricingPlan.ctaLabel, 'Contact us');
  assert.ok(state.pricingPlan.adTypes.length >= 4);
  assert.equal(state.workItems.length, 52);
});

test('validateAndSanitizeCmsState accepts valid updates and enforces /api/contact formEndpoint', () => {
  const base = getDefaultCmsState();
  const res = validateAndSanitizeCmsState({
    ...base,
    siteConfig: {
      ...base.siteConfig,
      agencyName: 'Ember Labs',
      tiktokHandle: '@emberlabs',
      xHandle: 'emberlabs_x',
      formEndpoint: 'https://evil.example/steal',
    },
    pricingPlan: {
      name: '[custome]',
      price: '$1,500',
      subtitle: 'Custom AI ad creative',
      adTypes: ['AI UGC videos', 'Motion graphics'],
      ctaLabel: 'Contact us',
    },
    workItems: [
      {
        id: 'ugc-1',
        title: 'Skincare Hook',
        category: 'UGC',
        format: '9:16',
        videoUrl: '/uploads/ugc-1.mp4',
        posterUrl: '',
        featured: true,
        sortOrder: 1,
      },
    ],
  });

  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.state.siteConfig.agencyName, 'Ember Labs');
    assert.equal(res.state.siteConfig.formEndpoint, '/api/contact');
    assert.equal(res.state.pricingPlan.price, '$1,500');
    assert.equal(res.state.workItems[0].videoUrl, '/uploads/ugc-1.mp4');
  }
});

test('validateAndSanitizeCmsState rejects unsafe javascript: videoUrl and empty plan price', () => {
  const base = getDefaultCmsState();
  const unsafeRes = validateAndSanitizeCmsState({
    ...base,
    workItems: [
      {
        ...base.workItems[0],
        videoUrl: 'javascript:alert(1)',
      },
    ],
  });
  assert.equal(unsafeRes.ok, false);

  const emptyPriceRes = validateAndSanitizeCmsState({
    ...base,
    pricingPlan: {
      ...base.pricingPlan,
      price: '   ',
    },
  });
  assert.equal(emptyPriceRes.ok, false);
});

test('slugifyWorkId generates unique readable IDs', () => {
  const seen = new Set(['new-ugc-ad']);
  assert.equal(slugifyWorkId('New UGC Ad!', seen), 'new-ugc-ad-2');
});
