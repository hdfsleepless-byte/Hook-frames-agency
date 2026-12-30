import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidProductUrl,
  normalizeProductUrl,
  validateContactBrief,
} from './contactValidation';

test('validateContactBrief accepts valid email or WhatsApp contact', () => {
  const withEmail = validateContactBrief({
    name: 'Samir Patel',
    contact: 'samir@brand.com',
    needs: ['UGC videos', 'Dropshipping ad pack'],
    productUrl: 'mybrand.com/serum',
    message: 'Need 3 hooks for our new vitamin C serum.',
  });
  assert.equal(withEmail.valid, true);
  assert.deepEqual(withEmail.errors, {});

  const withPhone = validateContactBrief({
    name: 'Elena',
    contact: '+44 7700 900077',
    needs: ['Video ads'],
    productUrl: '',
    message: 'Looking for TikTok creatives for Q2 launch.',
  });
  assert.equal(withPhone.valid, true);
});

test('validateContactBrief catches missing or invalid fields', () => {
  const result = validateContactBrief({
    name: 'A',
    contact: 'bad@email',
    needs: [],
    productUrl: 'not a url',
    message: 'hi',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.name);
  assert.ok(result.errors.contact);
  assert.ok(result.errors.needs);
  assert.ok(result.errors.productUrl);
  assert.ok(result.errors.message);
});

test('product URL validation and normalization handle schemeless domains', () => {
  assert.equal(isValidProductUrl(''), true);
  assert.equal(isValidProductUrl('https://shop.example.com/item'), true);
  assert.equal(isValidProductUrl('shop.example.com/item'), true);
  assert.equal(isValidProductUrl('invalid-domain'), false);
  assert.equal(normalizeProductUrl('shop.example.com/item'), 'https://shop.example.com/item');
});
