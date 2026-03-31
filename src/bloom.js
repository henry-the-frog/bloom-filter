// bloom.js — Bloom filter: probabilistic set membership

// Simple hash functions using FNV-1a variants with different seeds
function fnv1a(str, seed = 0) {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hashN(str, n, size) {
  // Double hashing: h(i) = h1 + i*h2
  const h1 = fnv1a(str, 0);
  const h2 = fnv1a(str, 1337);
  const indices = [];
  for (let i = 0; i < n; i++) {
    indices.push(((h1 + i * h2) >>> 0) % size);
  }
  return indices;
}

export class BloomFilter {
  constructor({ size, hashCount } = {}) {
    this._size = size || 1024;
    this._hashCount = hashCount || 7;
    this._bits = new Uint8Array(Math.ceil(this._size / 8));
    this._count = 0;
  }

  add(item) {
    const str = String(item);
    const indices = hashN(str, this._hashCount, this._size);
    for (const idx of indices) {
      this._bits[idx >> 3] |= 1 << (idx & 7);
    }
    this._count++;
    return this;
  }

  test(item) {
    const str = String(item);
    const indices = hashN(str, this._hashCount, this._size);
    for (const idx of indices) {
      if (!(this._bits[idx >> 3] & (1 << (idx & 7)))) return false;
    }
    return true; // Probably in set
  }

  get count() { return this._count; }
  get size() { return this._size; }

  // Estimated false positive rate
  falsePositiveRate() {
    const m = this._size;
    const k = this._hashCount;
    const n = this._count;
    return Math.pow(1 - Math.exp(-k * n / m), k);
  }

  // Merge two bloom filters (same params required)
  merge(other) {
    if (this._size !== other._size || this._hashCount !== other._hashCount) {
      throw new Error('Cannot merge filters with different parameters');
    }
    const merged = new BloomFilter({ size: this._size, hashCount: this._hashCount });
    for (let i = 0; i < this._bits.length; i++) {
      merged._bits[i] = this._bits[i] | other._bits[i];
    }
    merged._count = this._count + other._count;
    return merged;
  }

  clear() {
    this._bits.fill(0);
    this._count = 0;
  }

  // Calculate optimal parameters
  static optimal(expectedItems, falsePositiveRate = 0.01) {
    const m = Math.ceil(-expectedItems * Math.log(falsePositiveRate) / (Math.LN2 ** 2));
    const k = Math.round(m / expectedItems * Math.LN2);
    return { size: m, hashCount: Math.max(1, k) };
  }
}
