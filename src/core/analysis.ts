export interface EntropyWindow {
  offset: number;
  length: number;
  entropy: number;
  classification: 'zero' | 'low' | 'text' | 'binary' | 'compressed';
}

export interface ByteStats {
  size: number;
  entropy: number;
  histogram: number[]; // length 256
  nullBytes: number;
  printableBytes: number;
  controlBytes: number;
  highBytes: number;
  uniqueBytes: number;
  chiSquare: number;
  assessment: string;
}

export interface ExtractedString {
  offset: number;
  length: number;
  value: string;
  encoding: 'ascii' | 'utf16le';
}

/**
 * Computes Shannon entropy in bits per byte (range 0.0 to 8.0).
 */
export function calculateEntropy(
  data: Uint8Array,
  start = 0,
  length = data.length - start,
): number {
  const end = Math.min(data.length, start + length);
  const count = end - start;
  if (count <= 0) return 0;

  const freq = new Uint32Array(256);
  for (let i = start; i < end; i++) {
    freq[data[i]]++;
  }

  let entropy = 0;
  for (let i = 0; i < 256; i++) {
    const f = freq[i];
    if (f === 0) continue;
    const p = f / count;
    entropy -= p * Math.log2(p);
  }

  return Math.max(0, Math.min(8, entropy));
}

export function classifyEntropy(entropy: number): EntropyWindow['classification'] {
  if (entropy < 0.15) return 'zero';
  if (entropy < 3.0) return 'low';
  if (entropy < 5.2) return 'text';
  if (entropy < 7.1) return 'binary';
  return 'compressed';
}

/**
 * Computes sliding/chunked entropy profile for heatmaps and sparkline charts.
 */
export function computeEntropyProfile(
  data: Uint8Array,
  targetBuckets = 64,
): EntropyWindow[] {
  if (data.length === 0) return [];
  const buckets = Math.max(1, Math.min(targetBuckets, data.length));
  const windowSize = Math.ceil(data.length / buckets);
  const profile: EntropyWindow[] = [];

  for (let offset = 0; offset < data.length; offset += windowSize) {
    const length = Math.min(windowSize, data.length - offset);
    const entropy = calculateEntropy(data, offset, length);
    profile.push({
      offset,
      length,
      entropy: Number(entropy.toFixed(4)),
      classification: classifyEntropy(entropy),
    });
  }

  return profile;
}

/**
 * Computes byte distribution histogram, Shannon entropy, and chi-square uniformity score.
 */
export function analyzeBytes(data: Uint8Array): ByteStats {
  const histogram = new Array<number>(256).fill(0);
  let nullBytes = 0;
  let printableBytes = 0;
  let controlBytes = 0;
  let highBytes = 0;

  for (let i = 0; i < data.length; i++) {
    const b = data[i];
    histogram[b]++;
    if (b === 0) {
      nullBytes++;
    } else if ((b >= 32 && b <= 126) || b === 9 || b === 10 || b === 13) {
      printableBytes++;
    } else if (b < 32 || b === 127) {
      controlBytes++;
    } else {
      highBytes++;
    }
  }

  let uniqueBytes = 0;
  let chiSquare = 0;
  const expected = data.length / 256;

  for (let i = 0; i < 256; i++) {
    const count = histogram[i];
    if (count > 0) uniqueBytes++;
    if (expected > 0) {
      const diff = count - expected;
      chiSquare += (diff * diff) / expected;
    }
  }

  const entropy = calculateEntropy(data);
  let assessment = 'Empty buffer';
  if (data.length > 0) {
    if (entropy < 1.0) assessment = 'Mostly uniform / sparse padding';
    else if (entropy < 3.5) assessment = 'Highly structured or repetitive binary';
    else if (entropy < 5.3) assessment = 'Structured text, headers, or tables';
    else if (entropy < 7.2) assessment = 'Compiled code or mixed binary payload';
    else assessment = 'Compressed, encrypted, or high-randomness data';
  }

  return {
    size: data.length,
    entropy: Number(entropy.toFixed(4)),
    histogram,
    nullBytes,
    printableBytes,
    controlBytes,
    highBytes,
    uniqueBytes,
    chiSquare: Number(chiSquare.toFixed(2)),
    assessment,
  };
}

/**
 * Extracts printable ASCII (and optional UTF-16LE) strings with exact byte offsets.
 */
export function extractStrings(
  data: Uint8Array,
  minLength = 4,
  includeUtf16 = false,
): ExtractedString[] {
  const results: ExtractedString[] = [];
  const safeMin = Math.max(2, minLength);

  // ASCII scan
  let start = -1;
  for (let i = 0; i <= data.length; i++) {
    const b = i < data.length ? data[i] : 0;
    const isPrintable = b >= 32 && b <= 126;

    if (isPrintable && start === -1) {
      start = i;
    } else if (!isPrintable && start !== -1) {
      const len = i - start;
      if (len >= safeMin) {
        let value = '';
        for (let k = start; k < i; k++) value += String.fromCharCode(data[k]);
        results.push({ offset: start, length: len, value, encoding: 'ascii' });
      }
      start = -1;
    }
  }

  // Optional UTF-16LE scan (printable ASCII char followed by 0x00)
  if (includeUtf16 && data.length >= safeMin * 2) {
    let i = 0;
    while (i + 1 < data.length) {
      let runStart = i;
      let chars = '';
      while (
        i + 1 < data.length &&
        data[i] >= 32 &&
        data[i] <= 126 &&
        data[i + 1] === 0
      ) {
        chars += String.fromCharCode(data[i]);
        i += 2;
      }
      if (chars.length >= safeMin) {
        results.push({
          offset: runStart,
          length: chars.length * 2,
          value: chars,
          encoding: 'utf16le',
        });
      } else {
        i = runStart + 1;
      }
    }
  }

  return results.sort((a, b) => a.offset - b.offset);
}
