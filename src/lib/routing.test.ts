import test from 'node:test';
import assert from 'node:assert/strict';
import { getRoutePath, parseRoute } from './routing';

test('parseRoute resolves home, our-works, and collections paths cleanly', () => {
  assert.equal(parseRoute('/'), 'home');
  assert.equal(parseRoute(''), 'home');
  assert.equal(parseRoute('/our-works'), 'our-works');
  assert.equal(parseRoute('/our-works/'), 'our-works');
  assert.equal(parseRoute('/collections'), 'collections');
  assert.equal(parseRoute('/collections/'), 'collections');
  assert.equal(parseRoute('/unknown'), 'home');
});

test('getRoutePath returns canonical URL paths', () => {
  assert.equal(getRoutePath('home'), '/');
  assert.equal(getRoutePath('our-works'), '/our-works');
  assert.equal(getRoutePath('collections'), '/collections');
});
