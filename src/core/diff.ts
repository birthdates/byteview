export type DiffKind = 'equal' | 'modified' | 'added' | 'removed';

export interface DiffRegion {
  kind: DiffKind;
  offset: number;
  length: number;
}

export interface BinaryDiffResult {
  leftSize: number;
  rightSize: number;
  equalBytes: number;
  modifiedBytes: number;
  addedBytes: number;
  removedBytes: number;
  similarity: number; // 0..1
  regions: DiffRegion[];
  changedOffsets: number[];
}

/**
 * Computes an offset-aligned binary diff between two byte buffers, coalescing
 * contiguous byte states into regions for fast UI rendering and CLI reporting.
 */
export function diffBinary(left: Uint8Array, right: Uint8Array): BinaryDiffResult {
  const maxLen = Math.max(left.length, right.length);
  const regions: DiffRegion[] = [];
  const changedOffsets: number[] = [];

  let equalBytes = 0;
  let modifiedBytes = 0;
  let addedBytes = 0;
  let removedBytes = 0;

  let currentKind: DiffKind | null = null;
  let regionStart = 0;

  const flush = (end: number) => {
    if (currentKind !== null && end > regionStart) {
      regions.push({ kind: currentKind, offset: regionStart, length: end - regionStart });
    }
  };

  for (let i = 0; i < maxLen; i++) {
    let kind: DiffKind;
    if (i >= left.length) {
      kind = 'added';
      addedBytes++;
      changedOffsets.push(i);
    } else if (i >= right.length) {
      kind = 'removed';
      removedBytes++;
      changedOffsets.push(i);
    } else if (left[i] === right[i]) {
      kind = 'equal';
      equalBytes++;
    } else {
      kind = 'modified';
      modifiedBytes++;
      changedOffsets.push(i);
    }

    if (kind !== currentKind) {
      flush(i);
      currentKind = kind;
      regionStart = i;
    }
  }

  flush(maxLen);

  const similarity = maxLen === 0 ? 1 : equalBytes / maxLen;

  return {
    leftSize: left.length,
    rightSize: right.length,
    equalBytes,
    modifiedBytes,
    addedBytes,
    removedBytes,
    similarity: Number(similarity.toFixed(4)),
    regions,
    changedOffsets,
  };
}
