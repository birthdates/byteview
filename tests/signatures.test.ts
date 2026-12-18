import { describe, expect, it } from 'vitest';
import { detectSignatures } from '../src/core/signatures.js';
import {
  generateBmpSample,
  generateElf64Sample,
  generatePngSample,
  generateTelemetrySample,
  generateWavSample,
} from '../src/core/samples/generators.js';

describe('Magic Signature Detection', () => {
  it('identifies all built-in binary sample formats', () => {
    expect(detectSignatures(generatePngSample())[0]?.signature.id).toBe('png');
    expect(detectSignatures(generateElf64Sample())[0]?.signature.id).toBe('elf');
    expect(detectSignatures(generateWavSample())[0]?.signature.id).toBe('wav');
    expect(detectSignatures(generateBmpSample())[0]?.signature.id).toBe('bmp');
    expect(detectSignatures(generateTelemetrySample())[0]?.signature.id).toBe('bvpk');
  });

  it('returns empty array for unknown data', () => {
    expect(detectSignatures(new Uint8Array([0x13, 0x37, 0xaa, 0xbb]))).toEqual([]);
  });
});
