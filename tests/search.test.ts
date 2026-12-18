import { describe, expect, it } from 'vitest';
import { parseHexPattern, searchBinary } from '../src/core/search.js';

describe('Binary Search', () => {
  const data = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x00, 0x48, 0x65, 0x6c, 0x6c, 0x6f, 0x89, 0x99, 0x4e, 0x47,
  ]);

  it('parses hex patterns with wildcard bytes', () => {
    expect(parseHexPattern('89 50 ?? 47')).toEqual([0x89, 0x50, null, 0x47]);
    expect(parseHexPattern('0xDE, 0xAD')).toEqual([0xde, 0xad]);
    expect(() => parseHexPattern('ZZ')).toThrow();
  });

  it('finds hex wildcard matches', () => {
    const res = searchBinary(data, '89 ?? 4E 47', 'hex');
    expect(res.matches).toEqual([
      { offset: 0, length: 4 },
      { offset: 10, length: 4 },
    ]);
  });

  it('finds ASCII matches case-insensitively', () => {
    const res = searchBinary(data, 'hello', 'ascii', { caseInsensitive: true });
    expect(res.matches).toEqual([{ offset: 5, length: 5 }]);
  });

  it('finds uint32 big-endian and little-endian matches', () => {
    const be = searchBinary(data, '0x89504E47', 'uint32be');
    expect(be.matches).toEqual([{ offset: 0, length: 4 }]);

    const le = searchBinary(data, '0x474E5089', 'uint32le');
    expect(le.matches).toEqual([{ offset: 0, length: 4 }]);
  });
});
