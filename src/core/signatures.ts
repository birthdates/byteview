export interface FileSignature {
  id: string;
  name: string;
  category: 'image' | 'audio' | 'archive' | 'executable' | 'database' | 'document' | 'network' | 'data';
  mimeType: string;
  extensions: string[];
  offset: number;
  pattern: (number | null)[];
  schemaId?: string;
  description: string;
}

export interface SignatureMatch {
  signature: FileSignature;
  confidence: 'high' | 'medium';
  matchedBytes: number;
}

export const KNOWN_SIGNATURES: FileSignature[] = [
  {
    id: 'png',
    name: 'PNG Image',
    category: 'image',
    mimeType: 'image/png',
    extensions: ['png'],
    offset: 0,
    pattern: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    schemaId: 'png',
    description: 'Portable Network Graphics lossless raster image',
  },
  {
    id: 'bmp',
    name: 'BMP Bitmap',
    category: 'image',
    mimeType: 'image/bmp',
    extensions: ['bmp', 'dib'],
    offset: 0,
    pattern: [0x42, 0x4d],
    schemaId: 'bmp',
    description: 'Windows Device Independent Bitmap image',
  },
  {
    id: 'gif89a',
    name: 'GIF Image (89a)',
    category: 'image',
    mimeType: 'image/gif',
    extensions: ['gif'],
    offset: 0,
    pattern: [0x47, 0x49, 0x46, 0x38, 0x39, 0x61],
    schemaId: 'gif',
    description: 'Graphics Interchange Format v89a',
  },
  {
    id: 'gif87a',
    name: 'GIF Image (87a)',
    category: 'image',
    mimeType: 'image/gif',
    extensions: ['gif'],
    offset: 0,
    pattern: [0x47, 0x49, 0x46, 0x38, 0x37, 0x61],
    schemaId: 'gif',
    description: 'Graphics Interchange Format v87a',
  },
  {
    id: 'jpeg',
    name: 'JPEG Image',
    category: 'image',
    mimeType: 'image/jpeg',
    extensions: ['jpg', 'jpeg'],
    offset: 0,
    pattern: [0xff, 0xd8, 0xff],
    description: 'JPEG/JFIF/Exif compressed raster image',
  },
  {
    id: 'wav',
    name: 'WAVE Audio',
    category: 'audio',
    mimeType: 'audio/wav',
    extensions: ['wav'],
    offset: 0,
    pattern: [0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x41, 0x56, 0x45],
    schemaId: 'wav',
    description: 'RIFF Waveform Audio Format container',
  },
  {
    id: 'zip',
    name: 'ZIP Archive',
    category: 'archive',
    mimeType: 'application/zip',
    extensions: ['zip', 'jar', 'docx', 'xlsx', 'apk'],
    offset: 0,
    pattern: [0x50, 0x4b, 0x03, 0x04],
    schemaId: 'zip',
    description: 'PKZIP Local File Header archive',
  },
  {
    id: 'gzip',
    name: 'GZIP Archive',
    category: 'archive',
    mimeType: 'application/gzip',
    extensions: ['gz', 'tgz'],
    offset: 0,
    pattern: [0x1f, 0x8b, 0x08],
    description: 'DEFLATE compressed GZIP stream',
  },
  {
    id: 'elf',
    name: 'ELF Binary',
    category: 'executable',
    mimeType: 'application/x-elf',
    extensions: ['elf', 'so', 'o'],
    offset: 0,
    pattern: [0x7f, 0x45, 0x4c, 0x46],
    schemaId: 'elf64',
    description: 'Executable and Linkable Format (Linux/Unix)',
  },
  {
    id: 'wasm',
    name: 'WebAssembly Module',
    category: 'executable',
    mimeType: 'application/wasm',
    extensions: ['wasm'],
    offset: 0,
    pattern: [0x00, 0x61, 0x73, 0x6d],
    description: 'Binary WebAssembly module',
  },
  {
    id: 'pe',
    name: 'PE / DOS Executable',
    category: 'executable',
    mimeType: 'application/vnd.microsoft.portable-executable',
    extensions: ['exe', 'dll', 'sys'],
    offset: 0,
    pattern: [0x4d, 0x5a],
    description: 'MZ header for Windows PE/COFF or MS-DOS executable',
  },
  {
    id: 'pdf',
    name: 'PDF Document',
    category: 'document',
    mimeType: 'application/pdf',
    extensions: ['pdf'],
    offset: 0,
    pattern: [0x25, 0x50, 0x44, 0x46, 0x2d],
    description: 'Portable Document Format',
  },
  {
    id: 'sqlite',
    name: 'SQLite 3 Database',
    category: 'database',
    mimeType: 'application/x-sqlite3',
    extensions: ['db', 'sqlite', 'sqlite3'],
    offset: 0,
    pattern: [
      0x53, 0x51, 0x4c, 0x69, 0x74, 0x65, 0x20, 0x66,
      0x6f, 0x72, 0x6d, 0x61, 0x74, 0x20, 0x33, 0x00,
    ],
    description: 'SQLite version 3 relational database file',
  },
  {
    id: 'pcap',
    name: 'PCAP Capture',
    category: 'network',
    mimeType: 'application/vnd.tcpdump.pcap',
    extensions: ['pcap'],
    offset: 0,
    pattern: [0xd4, 0xc3, 0xb2, 0xa1],
    description: 'libpcap little-endian network packet capture',
  },
  {
    id: 'bvpk',
    name: 'ByteView Telemetry Packet',
    category: 'network',
    mimeType: 'application/octet-stream',
    extensions: ['bvpk', 'bin'],
    offset: 0,
    pattern: [0x42, 0x56, 0x50, 0x4b],
    schemaId: 'packet',
    description: 'Custom binary telemetry frame with CRC32 trailer',
  },
];

/**
 * Matches known magic-byte signatures against a binary buffer, ordered by specificity.
 */
export function detectSignatures(data: Uint8Array): SignatureMatch[] {
  const matches: SignatureMatch[] = [];

  for (const sig of KNOWN_SIGNATURES) {
    if (sig.offset + sig.pattern.length > data.length) continue;

    let ok = true;
    let concreteBytes = 0;

    for (let i = 0; i < sig.pattern.length; i++) {
      const expected = sig.pattern[i];
      if (expected === null) continue;
      concreteBytes++;
      if (data[sig.offset + i] !== expected) {
        ok = false;
        break;
      }
    }

    if (ok) {
      matches.push({
        signature: sig,
        confidence: concreteBytes >= 4 ? 'high' : 'medium',
        matchedBytes: concreteBytes,
      });
    }
  }

  return matches.sort((a, b) => b.matchedBytes - a.matchedBytes);
}
