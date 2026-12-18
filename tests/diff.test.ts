import { describe, expect, it } from 'vitest';
import { diffBinary } from '../src/core/diff.js';

describe('Binary Diff Engine', () => {
  it('reports 100% similarity for identical buffers', () => {
    const a = new Uint8Array([1, 2, 3, 4]);
    const res = diffBinary(a, a.slice());
    expect(res.similarity).toBe(1);
    expect(res.modifiedBytes).toBe(0);
    expect(res.addedBytes).toBe(0);
    expect(res.removedBytes).toBe(0);
  });

  it('detects modified and added regions accurately', () => {
    const left = new Uint8Array([10, 20, 30, 40]);
    const right = new Uint8Array([10, 99, 30, 40, 50, 60]);
    const res = diffBinary(left, right);

    expect(res.equalBytes).toBe(3);
    expect(res.modifiedBytes).toBe(1);
    expect(res.addedBytes).toBe(2);
    expect(res.removedBytes).toBe(0);
    expect(res.regions).toEqual([
      { kind: 'equal', offset: 0, length: 1 },
      { kind: 'modified', offset: 1, length: 1 },
      { kind: 'equal', offset: 2, length: 2 },
      { kind: 'added', offset: 4, length: 2 },
    ]);
  });

  it('detects removed trailing bytes', () => {
    const left = new Uint8Array([1, 2, 3, 4, 5]);
    const right = new Uint8Array([1, 2, 3]);
    const res = diffBinary(left, right);
    expect(res.removedBytes).toBe(2);
  });
});
