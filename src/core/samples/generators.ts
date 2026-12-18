import { crc32 } from '../checksum.js';

export interface SampleBinary {
  id: string;
  name: string;
  filename: string;
  schemaId: string;
  description: string;
  data: Uint8Array;
}

class ByteBuilder {
  private bytes: number[] = [];

  get length(): number {
    return this.bytes.length;
  }

  u8(v: number): this {
    this.bytes.push(v & 0xff);
    return this;
  }

  u16le(v: number): this {
    this.bytes.push(v & 0xff, (v >>> 8) & 0xff);
    return this;
  }

  u16be(v: number): this {
    this.bytes.push((v >>> 8) & 0xff, v & 0xff);
    return this;
  }

  u32le(v: number): this {
    this.bytes.push(
      v & 0xff,
      (v >>> 8) & 0xff,
      (v >>> 16) & 0xff,
      (v >>> 24) & 0xff,
    );
    return this;
  }

  u32be(v: number): this {
    this.bytes.push(
      (v >>> 24) & 0xff,
      (v >>> 16) & 0xff,
      (v >>> 8) & 0xff,
      v & 0xff,
    );
    return this;
  }

  i32le(v: number): this {
    return this.u32le(v >>> 0);
  }

  u64le(v: bigint): this {
    const buf = new ArrayBuffer(8);
    new DataView(buf).setBigUint64(0, v, true);
    this.raw(new Uint8Array(buf));
    return this;
  }

  f32be(v: number): this {
    const buf = new ArrayBuffer(4);
    new DataView(buf).setFloat32(0, v, false);
    this.raw(new Uint8Array(buf));
    return this;
  }

  ascii(str: string): this {
    for (let i = 0; i < str.length; i++) {
      this.bytes.push(str.charCodeAt(i) & 0xff);
    }
    return this;
  }

  cstr(str: string): this {
    return this.ascii(str).u8(0);
  }

  raw(arr: ArrayLike<number>): this {
    for (let i = 0; i < arr.length; i++) {
      this.bytes.push(arr[i] & 0xff);
    }
    return this;
  }

  zeros(count: number): this {
    for (let i = 0; i < count; i++) this.bytes.push(0);
    return this;
  }

  toUint8Array(): Uint8Array {
    return new Uint8Array(this.bytes);
  }
}

export function generateTelemetrySample(): Uint8Array {
  const b = new ByteBuilder();
  b.ascii('BVPK') // magic
    .u8(2) // version
    .u8(2) // SENSOR_READING
    .u16be(0b0000_0001_0000_1011) // flags
    .u32be(1766084400) // timestamp
    .u32be(0x004f8a21) // device_id
    .u16be(4); // entry_count

  const sensors = [
    { id: 0x01, status: 0b00000011, val: 23.75 },
    { id: 0x02, status: 0b00000011, val: 48.2 },
    { id: 0x03, status: 0b00000111, val: 1013.25 },
    { id: 0x04, status: 0b00000001, val: 3.31 },
  ];

  for (const s of sensors) {
    b.u8(s.id).u8(s.status).f32be(s.val);
  }

  b.cstr('north-tower-edge-node-07');

  const payload = b.toUint8Array();
  const checksum = crc32(payload);
  b.u32be(checksum);

  return b.toUint8Array();
}

export function generatePatchedTelemetrySample(): Uint8Array {
  const data = generateTelemetrySample().slice();
  // Patch version (0x04), flags (0x06..0x07), and first float value
  data[4] = 3;
  data[5] = 0x04; // ALERT
  data[7] = 0x8f;
  const view = new DataView(data.buffer);
  view.setFloat32(20, 89.5, false);
  // Intentionally leave CRC updated properly so user can inspect diff
  const checksum = crc32(data, 0, data.length - 4);
  view.setUint32(data.length - 4, checksum, false);
  return data;
}

function appendPngChunk(b: ByteBuilder, type: string, data: Uint8Array): void {
  b.u32be(data.length);
  const start = b.length;
  b.ascii(type).raw(data);
  const crc = crc32(b.toUint8Array(), start, 4 + data.length);
  b.u32be(crc);
}

export function generatePngSample(): Uint8Array {
  const b = new ByteBuilder();
  b.raw([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdr = new ByteBuilder()
    .u32be(16) // width
    .u32be(16) // height
    .u8(8) // bit depth
    .u8(6) // RGBA
    .u8(0) // compression
    .u8(0) // filter
    .u8(0) // interlace
    .toUint8Array();
  appendPngChunk(b, 'IHDR', ihdr);

  const text = new ByteBuilder()
    .ascii('Software\0ByteView Binary Workbench 1.0')
    .toUint8Array();
  appendPngChunk(b, 'tEXt', text);

  // Deterministic pseudo-compressed IDAT bytes to showcase high-entropy region
  const idat = new Uint8Array(64);
  let seed = 0x12345678;
  for (let i = 0; i < idat.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    idat[i] = (seed >>> 24) & 0xff;
  }
  idat[0] = 0x78;
  idat[1] = 0x9c;
  appendPngChunk(b, 'IDAT', idat);

  appendPngChunk(b, 'IEND', new Uint8Array(0));
  return b.toUint8Array();
}

export function generateElf64Sample(): Uint8Array {
  const b = new ByteBuilder();
  b.raw([0x7f, 0x45, 0x4c, 0x46]) // EI_MAG
    .u8(2) // ELF64
    .u8(1) // Little endian
    .u8(1) // EV_CURRENT
    .u8(0) // System V ABI
    .zeros(8) // EI_PAD
    .u16le(3) // ET_DYN (PIE executable)
    .u16le(0x3e) // EM_X86_64
    .u32le(1) // e_version
    .u64le(0x00401040n) // e_entry
    .u64le(64n) // e_phoff
    .u64le(0x00000100n) // e_shoff
    .u32le(0) // e_flags
    .u16le(64) // e_ehsize
    .u16le(56) // e_phentsize
    .u16le(2) // e_phnum
    .u16le(64) // e_shentsize
    .u16le(5) // e_shnum
    .u16le(4); // e_shstrndx

  // Append stub .rodata string + NOP sled for entropy & strings view
  b.ascii('.text\0.rodata\0.shstrtab\0ByteView ELF64 demo binary\0');
  b.raw(new Uint8Array(32).fill(0x90));
  return b.toUint8Array();
}

export function generateWavSample(): Uint8Array {
  const sampleCount = 64;
  const pcm = new Uint8Array(sampleCount * 2);
  const pcmView = new DataView(pcm.buffer);
  for (let i = 0; i < sampleCount; i++) {
    const sample = Math.round(Math.sin((i / sampleCount) * Math.PI * 8) * 16000);
    pcmView.setInt16(i * 2, sample, true);
  }

  const totalSize = 36 + pcm.length;
  const b = new ByteBuilder();
  b.ascii('RIFF')
    .u32le(totalSize)
    .ascii('WAVE')
    .ascii('fmt ')
    .u32le(16) // fmt chunk size
    .u16le(1) // PCM
    .u16le(1) // mono
    .u32le(44100) // sample rate
    .u32le(88200) // byte rate
    .u16le(2) // block align
    .u16le(16) // bits per sample
    .ascii('data')
    .u32le(pcm.length)
    .raw(pcm);
  return b.toUint8Array();
}

export function generateBmpSample(): Uint8Array {
  const pixelBytes = new Uint8Array(64);
  for (let i = 0; i < pixelBytes.length; i += 4) {
    pixelBytes[i] = (i * 4) & 0xff; // B
    pixelBytes[i + 1] = (128 + i * 2) & 0xff; // G
    pixelBytes[i + 2] = 0x3b; // R
    pixelBytes[i + 3] = 0xff; // A
  }

  const b = new ByteBuilder();
  b.ascii('BM')
    .u32le(54 + pixelBytes.length)
    .u16le(0)
    .u16le(0)
    .u32le(54) // pixel offset
    .u32le(40) // BITMAPINFOHEADER size
    .i32le(4) // width
    .i32le(4) // height
    .u16le(1) // planes
    .u16le(32) // bpp
    .u32le(0) // BI_RGB
    .u32le(pixelBytes.length)
    .i32le(2835)
    .i32le(2835)
    .u32le(0)
    .u32le(0)
    .raw(pixelBytes);
  return b.toUint8Array();
}

export function generateBuiltinSamples(): SampleBinary[] {
  return [
    {
      id: 'telemetry',
      name: 'telemetry.bvpk',
      filename: 'telemetry.bvpk',
      schemaId: 'packet',
      description: 'IoT telemetry frame with IEEE CRC-32 trailer, 4 float32 sensors, and null-terminated tag.',
      data: generateTelemetrySample(),
    },
    {
      id: 'png',
      name: 'sample.png',
      filename: 'sample.png',
      schemaId: 'png',
      description: 'Valid PNG container with IHDR, tEXt metadata, high-entropy IDAT, and IEND CRC verification.',
      data: generatePngSample(),
    },
    {
      id: 'elf64',
      name: 'hello.elf',
      filename: 'hello.elf',
      schemaId: 'elf64',
      description: 'x86-64 ELF64 header with section strings and executable NOP sled.',
      data: generateElf64Sample(),
    },
    {
      id: 'wav',
      name: 'sine440.wav',
      filename: 'sine440.wav',
      schemaId: 'wav',
      description: '44.1 kHz 16-bit mono RIFF WAVE audio sample with PCM sine wave payload.',
      data: generateWavSample(),
    },
    {
      id: 'bmp',
      name: 'sprite.bmp',
      filename: 'sprite.bmp',
      schemaId: 'bmp',
      description: '4x4 32-bit RGBA Windows Bitmap with BITMAPINFOHEADER.',
      data: generateBmpSample(),
    },
  ];
}
