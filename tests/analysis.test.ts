import { describe, expect, it } from 'vitest';
import {
  analyzeBytes,
  calculateEntropy,
  classifyEntropy,
  computeEntropyProfile,
  extractStrings,
} from '../src/core/analysis.js';

describe('Binary Analysis & Entropy', () => {
  it('returns 0 entropy for constant buffers', () => {
    const zeros = new Uint8Array(256);
    expect(calculateEntropy(zeros)).toBe(0);
    expect(classifyEntropy(0)).toBe('zero');
  });

  it('returns 8.0 entropy for uniformly distributed 256-byte sequence', () => {
    const full = new Uint8Array(256);
    for (let i = 0; i < 256; i++) full[i] = i;
    expect(calculateEntropy(full)).toBeCloseTo(8.0, 5);
    expect(classifyEntropy(8.0)).toBe('compressed');
  });

  it('computes entropy profile buckets and byte stats', () => {
    const buf = new Uint8Array(128);
    for (let i = 64; i < 128; i++) buf[i] = i;
    const profile = computeEntropyProfile(buf, 8);
    expect(profile.length).toBe(8);
    expect(profile[0].entropy).toBe(0);
    expect(profile[profile.length - 1].entropy).toBeGreaterThan(3);

    const stats = analyzeBytes(buf);
    expect(stats.size).toBe(128);
    expect(stats.nullBytes).toBe(64);
    expect(stats.histogram[0]).toBe(64);
    expect(stats.uniqueBytes).toBe(65);
  });

  it('extracts ASCII and UTF-16LE strings with exact offsets', () => {
    const ascii = Array.from(new TextEncoder().encode('HelloWorld'));
    const utf16 = ['T', 'e', 's', 't'].flatMap((c) => [c.charCodeAt(0), 0]);
    const buf = new Uint8Array([0, 0, ...ascii, 0, 0, ...utf16, 0, 0]);
    const found = extractStrings(buf, 4, true);

    expect(found.some((s) => s.value === 'HelloWorld' && s.offset === 2 && s.encoding === 'ascii')).toBe(true);
    expect(found.some((s) => s.value === 'Test' && s.encoding === 'utf16le')).toBe(true);
  });
});
