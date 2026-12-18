import { describe, expect, it } from 'vitest';
import {
  dissectBinary,
  generateBmpSample,
  generateElf64Sample,
  generatePatchedTelemetrySample,
  generatePngSample,
  generateTelemetrySample,
  generateWavSample,
  getSchemaById,
} from '../src/core/index.js';

describe('Built-in Format Dissectors', () => {
  it('dissects telemetry sample with 100% coverage and passing CRC-32 assertion', () => {
    const data = generateTelemetrySample();
    const res = dissectBinary(data, getSchemaById('packet')!.source);
    expect(res.errors).toEqual([]);
    expect(res.bytesCovered).toBe(data.length);
    expect(res.assertions.length).toBe(1);
    expect(res.assertions[0].passed).toBe(true);
  });

  it('dissects patched telemetry sample with valid recalculated CRC-32', () => {
    const data = generatePatchedTelemetrySample();
    const res = dissectBinary(data, getSchemaById('packet')!.source);
    expect(res.errors).toEqual([]);
    expect(res.assertions[0].passed).toBe(true);
  });

  it('dissects PNG sample with passing CRC-32 on every chunk', () => {
    const data = generatePngSample();
    const res = dissectBinary(data, getSchemaById('png')!.source);
    expect(res.errors).toEqual([]);
    expect(res.bytesCovered).toBe(data.length);
    expect(res.assertions.length).toBe(4);
    expect(res.assertions.every((a) => a.passed)).toBe(true);
  });

  it('dissects ELF64 sample accurately', () => {
    const data = generateElf64Sample();
    const res = dissectBinary(data, getSchemaById('elf64')!.source);
    expect(res.errors).toEqual([]);
    expect(res.bytesCovered).toBe(data.length);
    const machine = res.root.children?.find((c) => c.name === 'e_machine');
    expect(machine?.enumLabel).toBe('x86_64');
  });

  it('dissects WAV sample accurately', () => {
    const data = generateWavSample();
    const res = dissectBinary(data, getSchemaById('wav')!.source);
    expect(res.errors).toEqual([]);
    expect(res.bytesCovered).toBe(data.length);
  });

  it('dissects BMP sample accurately', () => {
    const data = generateBmpSample();
    const res = dissectBinary(data, getSchemaById('bmp')!.source);
    expect(res.errors).toEqual([]);
    expect(res.bytesCovered).toBe(data.length);
  });
});
