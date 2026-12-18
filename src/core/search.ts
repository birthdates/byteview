export type SearchMode = 'hex' | 'ascii' | 'uint32le' | 'uint32be';

export interface SearchMatch {
  offset: number;
  length: number;
}

export interface SearchResult {
  query: string;
  mode: SearchMode;
  matches: SearchMatch[];
  error?: string;
}

/**
 * Parses a hex byte pattern supporting spaces, 0x prefixes, and wildcard bytes ("??" or "?").
 */
export function parseHexPattern(pattern: string): (number | null)[] {
  const cleaned = pattern.trim().replace(/0x/gi, '');
  if (!cleaned) return [];

  const tokens = cleaned.includes(' ') || cleaned.includes(',')
    ? cleaned.split(/[\s,]+/).filter(Boolean)
    : cleaned.match(/.{1,2}/g) ?? [];

  const result: (number | null)[] = [];
  for (const token of tokens) {
    if (token === '??' || token === '?') {
      result.push(null);
      continue;
    }
    if (!/^[0-9a-fA-F]{1,2}$/.test(token)) {
      throw new Error(`Invalid hex token "${token}". Use pairs like "89 50 ?? 47".`);
    }
    result.push(parseInt(token, 16));
  }
  return result;
}

/**
 * Searches a binary buffer using hex wildcard patterns, ASCII text, or 32-bit integers.
 */
export function searchBinary(
  data: Uint8Array,
  query: string,
  mode: SearchMode = 'hex',
  options?: { caseInsensitive?: boolean; maxMatches?: number },
): SearchResult {
  const trimmed = query.trim();
  const maxMatches = options?.maxMatches ?? 1000;

  if (!trimmed) {
    return { query, mode, matches: [] };
  }

  let pattern: (number | null)[] = [];

  try {
    if (mode === 'hex') {
      pattern = parseHexPattern(trimmed);
    } else if (mode === 'ascii') {
      const text = options?.caseInsensitive ? trimmed.toLowerCase() : trimmed;
      pattern = Array.from(text).map((ch) => ch.charCodeAt(0) & 0xff);
    } else {
      const num = trimmed.startsWith('0x') || trimmed.startsWith('0X')
        ? parseInt(trimmed, 16)
        : Number(trimmed);
      if (!Number.isInteger(num) || num < 0 || num > 0xffffffff) {
        return {
          query,
          mode,
          matches: [],
          error: 'Enter an unsigned 32-bit integer (0 to 4294967295 or 0xFFFFFFFF).',
        };
      }
      const buf = new ArrayBuffer(4);
      new DataView(buf).setUint32(0, num, mode === 'uint32le');
      pattern = Array.from(new Uint8Array(buf));
    }
  } catch (err) {
    return {
      query,
      mode,
      matches: [],
      error: err instanceof Error ? err.message : 'Invalid search pattern',
    };
  }

  if (pattern.length === 0 || pattern.length > data.length) {
    return { query, mode, matches: [] };
  }

  const matches: SearchMatch[] = [];
  const foldCase = mode === 'ascii' && Boolean(options?.caseInsensitive);
  const limit = data.length - pattern.length;

  for (let i = 0; i <= limit; i++) {
    let hit = true;
    for (let j = 0; j < pattern.length; j++) {
      const expected = pattern[j];
      if (expected === null) continue;
      let actual = data[i + j];
      if (foldCase && actual >= 65 && actual <= 90) {
        actual += 32;
      }
      if (actual !== expected) {
        hit = false;
        break;
      }
    }
    if (hit) {
      matches.push({ offset: i, length: pattern.length });
      if (matches.length >= maxMatches) break;
    }
  }

  return { query, mode, matches };
}
