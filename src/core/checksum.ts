const CRC32_TABLE = new Uint32Array(256);

for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

/**
 * Standard IEEE 802.3 CRC-32 checksum (used by PNG, ZIP, gzip, Ethernet).
 */
export function crc32(data: Uint8Array, start = 0, length = data.length - start): number {
  let crc = 0xffffffff;
  const end = Math.min(data.length, start + length);
  for (let i = start; i < end; i++) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Adler-32 checksum (used by zlib streams).
 */
export function adler32(data: Uint8Array, start = 0, length = data.length - start): number {
  const MOD = 65521;
  let a = 1;
  let b = 0;
  const end = Math.min(data.length, start + length);
  for (let i = start; i < end; i++) {
    a = (a + data[i]) % MOD;
    b = (b + a) % MOD;
  }
  return ((b << 16) | a) >>> 0;
}

/**
 * Fast non-cryptographic 32-bit FNV-1a hash.
 */
export function fnv1a32(data: Uint8Array, start = 0, length = data.length - start): number {
  let hash = 0x811c9dc5;
  const end = Math.min(data.length, start + length);
  for (let i = start; i < end; i++) {
    hash ^= data[i];
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export interface FileChecksums {
  crc32: string;
  adler32: string;
  fnv1a32: string;
  sumBytes: number;
}

export function computeChecksums(data: Uint8Array): FileChecksums {
  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    sum += data[i];
  }
  return {
    crc32: crc32(data).toString(16).toUpperCase().padStart(8, '0'),
    adler32: adler32(data).toString(16).toUpperCase().padStart(8, '0'),
    fnv1a32: fnv1a32(data).toString(16).toUpperCase().padStart(8, '0'),
    sumBytes: sum,
  };
}
