import { describe, expect, it } from 'vitest';
import { adler32, computeChecksums, crc32, fnv1a32 } from '../src/core/checksum.js';

describe('Checksums', () => {
  const sample = new TextEncoder().encode('123456789');

  it('computes IEEE CRC-32 matching the standard test vector', () => {
    expect(crc32(sample)).toBe(0xcbf43926);
  });

  it('computes Adler-32 matching Wikipedia test vector', () => {
    expect(adler32(new TextEncoder().encode('Wikipedia'))).toBe(0x11e60398);
  });

  it('computes deterministic FNV-1a 32-bit hash', () => {
    expect(fnv1a32(sample)).toBe(fnv1a32(sample));
    expect(fnv1a32(sample)).not.toBe(fnv1a32(new Uint8Array([1, 2, 3])));
  });

  it('supports slice ranges and computeChecksums bundle', () => {
    expect(crc32(new Uint8Array([0x00, ...sample, 0xff]), 1, 9)).toBe(0xcbf43926);
    const all = computeChecksums(sample);
    expect(all.crc32).toBe('CBF43926');
    expect(all.adler32).toHaveLength(8);
    expect(all.fnv1a32).toHaveLength(8);
    expect(all.sumBytes).toBeGreaterThan(0);
  });
});
