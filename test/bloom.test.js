import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BloomFilter } from '../src/index.js';

describe('Basic operations', () => {
  it('should test positive for added items', () => {
    const bf = new BloomFilter({ size: 1024, hashCount: 7 });
    bf.add('hello').add('world');
    assert.equal(bf.test('hello'), true);
    assert.equal(bf.test('world'), true);
  });
  it('should (mostly) test negative for non-added items', () => {
    const bf = new BloomFilter({ size: 10000, hashCount: 7 });
    for (let i = 0; i < 100; i++) bf.add(`item${i}`);
    // Test items that were NOT added — should have very few false positives
    let falsePositives = 0;
    for (let i = 1000; i < 1100; i++) {
      if (bf.test(`item${i}`)) falsePositives++;
    }
    assert.ok(falsePositives < 10, `Too many false positives: ${falsePositives}`);
  });
  it('should track count', () => {
    const bf = new BloomFilter();
    bf.add('a').add('b').add('c');
    assert.equal(bf.count, 3);
  });
});

describe('False positive rate', () => {
  it('should estimate FP rate', () => {
    const bf = new BloomFilter({ size: 1000, hashCount: 7 });
    for (let i = 0; i < 50; i++) bf.add(`item${i}`);
    const rate = bf.falsePositiveRate();
    assert.ok(rate > 0 && rate < 1);
  });
});

describe('Optimal parameters', () => {
  it('should calculate optimal size and hash count', () => {
    const params = BloomFilter.optimal(1000, 0.01);
    assert.ok(params.size > 0);
    assert.ok(params.hashCount > 0);
    // For 1000 items at 1% FP rate, optimal m ≈ 9585, k ≈ 7
    assert.ok(params.size > 9000 && params.size < 10000);
    assert.ok(params.hashCount >= 6 && params.hashCount <= 8);
  });
  it('should work with optimal params', () => {
    const params = BloomFilter.optimal(100, 0.01);
    const bf = new BloomFilter(params);
    for (let i = 0; i < 100; i++) bf.add(`item${i}`);
    // All added items should test positive
    for (let i = 0; i < 100; i++) assert.equal(bf.test(`item${i}`), true);
  });
});

describe('Merge', () => {
  it('should merge two filters', () => {
    const bf1 = new BloomFilter({ size: 1024, hashCount: 7 });
    const bf2 = new BloomFilter({ size: 1024, hashCount: 7 });
    bf1.add('hello');
    bf2.add('world');
    const merged = bf1.merge(bf2);
    assert.equal(merged.test('hello'), true);
    assert.equal(merged.test('world'), true);
  });
  it('should reject incompatible filters', () => {
    const bf1 = new BloomFilter({ size: 1024, hashCount: 7 });
    const bf2 = new BloomFilter({ size: 2048, hashCount: 7 });
    assert.throws(() => bf1.merge(bf2));
  });
});

describe('Clear', () => {
  it('should clear all bits', () => {
    const bf = new BloomFilter();
    bf.add('test');
    bf.clear();
    assert.equal(bf.test('test'), false);
    assert.equal(bf.count, 0);
  });
});
