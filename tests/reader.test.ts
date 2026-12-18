import { describe, expect, it } from 'vitest';
import {
  BinaryBoundsError,
  BinaryReader,
  formatHex,
  inspectOffset,
  toHexString,
} from '../src/core/reader.js';

describe('BinaryReader', () => {
  it('reads unsigned and signed primitives in little-endian and big-endian', () => {
    const buf = new Uint8Array([
      0x01, 0x02, 0x03, 0x04, // u32le = 0x04030201, u32be = 0x01020304
      0xfe, // i8 = -2
      0xff, 0xff, // i16 = -1
    ]);

    const r = new BinaryReader(buf, 0, 'le');
    expect(r.readU32()).toBe(0x04030201);
    expect(r.readI8()).toBe(-2);
    expect(r.readI16()).toBe(-1);
    expect(r.remaining).toBe(0);

    r.seek(0);
    expect(r.readU32('be')).toBe(0x01020304);
  });

  it('reads float32, float64, uint64, and int64', () => {
    const raw = new ArrayBuffer(28);
    const dv = new DataView(raw);
    dv.setFloat32(0, 3.5, true);
    dv.setFloat64(4, 123.456, false);
    dv.setBigUint64(12, 0x0102030405060708n, false);
    dv.setBigInt64(20, -42n, true);

    const r = new BinaryReader(new Uint8Array(raw));
    expect(r.readF32('le')).toBeCloseTo(3.5, 5);
    expect(r.readF64('be')).toBeCloseTo(123.456, 6);
    expect(r.readU64('be')).toBe(0x0102030405060708n);
    expect(r.readI64('le')).toBe(-42n);
  });

  it('reads ASCII, UTF-8, and null-terminated C strings', () => {
    const data = new TextEncoder().encode('Hello\0World');
    const r = new BinaryReader(data);
    expect(r.readCString()).toBe('Hello');
    expect(r.readAscii(5)).toBe('World');
  });

  it('throws BinaryBoundsError on out-of-bounds reads', () => {
    const r = new BinaryReader(new Uint8Array([0xaa, 0xbb]));
    expect(() => r.readU32()).toThrow(BinaryBoundsError);
    expect(() => r.seek(99)).toThrow(BinaryBoundsError);
  });

  it('inspects offsets and formats hex strings', () => {
    const data = new Uint8Array([0x41, 0x00, 0x00, 0x00, 0x7f, 0x00, 0x00, 0x01]);
    const info = inspectOffset(data, 0, 'le');
    expect(info.hex).toBe('41');
    expect(info.ascii).toBe("'A'");
    expect(info.binary).toBe('01000001');
    expect(info.u32).toBe(0x41);

    const ipInfo = inspectOffset(data, 4, 'be');
    expect(ipInfo.ipv4).toBe('127.0.0.1');
    expect(formatHex(0xab, 4)).toBe('0x00AB');
    expect(toHexString(new Uint8Array([0xde, 0xad, 0xbe, 0xef]))).toBe('DE AD BE EF');
  });
});
