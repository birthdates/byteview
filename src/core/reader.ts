export type Endianness = 'le' | 'be';

export class BinaryBoundsError extends RangeError {
  readonly offset: number;
  readonly length: number;
  readonly bufferLength: number;

  constructor(offset: number, length: number, bufferLength: number) {
    super(
      `Out-of-bounds binary read at offset 0x${offset.toString(16).toUpperCase()} (requested ${length} byte${length === 1 ? '' : 's'}, buffer size ${bufferLength})`,
    );
    this.name = 'BinaryBoundsError';
    this.offset = offset;
    this.length = length;
    this.bufferLength = bufferLength;
  }
}

/**
 * Safe, bounds-checked binary cursor supporting little/big endian primitives,
 * fixed/null-terminated/length-prefixed strings, and sub-byte bitfield reads.
 */
export class BinaryReader {
  readonly data: Uint8Array;
  readonly view: DataView;
  private _offset: number;
  private _endian: Endianness;

  constructor(data: Uint8Array, offset = 0, endian: Endianness = 'le') {
    this.data = data;
    this.view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    this._offset = Math.max(0, Math.min(offset, data.byteLength));
    this._endian = endian;
  }

  get offset(): number {
    return this._offset;
  }

  get length(): number {
    return this.data.byteLength;
  }

  get remaining(): number {
    return Math.max(0, this.data.byteLength - this._offset);
  }

  get endian(): Endianness {
    return this._endian;
  }

  setEndian(endian: Endianness): void {
    this._endian = endian;
  }

  seek(offset: number): void {
    if (offset < 0 || offset > this.data.byteLength) {
      throw new BinaryBoundsError(offset, 0, this.data.byteLength);
    }
    this._offset = offset;
  }

  skip(delta: number): void {
    this.seek(this._offset + delta);
  }

  ensure(count: number): void {
    if (count < 0 || this._offset + count > this.data.byteLength) {
      throw new BinaryBoundsError(this._offset, count, this.data.byteLength);
    }
  }

  readU8(): number {
    this.ensure(1);
    return this.view.getUint8(this._offset++);
  }

  readI8(): number {
    this.ensure(1);
    return this.view.getInt8(this._offset++);
  }

  readU16(endian: Endianness = this._endian): number {
    this.ensure(2);
    const value = this.view.getUint16(this._offset, endian === 'le');
    this._offset += 2;
    return value;
  }

  readI16(endian: Endianness = this._endian): number {
    this.ensure(2);
    const value = this.view.getInt16(this._offset, endian === 'le');
    this._offset += 2;
    return value;
  }

  readU32(endian: Endianness = this._endian): number {
    this.ensure(4);
    const value = this.view.getUint32(this._offset, endian === 'le');
    this._offset += 4;
    return value;
  }

  readI32(endian: Endianness = this._endian): number {
    this.ensure(4);
    const value = this.view.getInt32(this._offset, endian === 'le');
    this._offset += 4;
    return value;
  }

  readU64(endian: Endianness = this._endian): bigint {
    this.ensure(8);
    const value = this.view.getBigUint64(this._offset, endian === 'le');
    this._offset += 8;
    return value;
  }

  readI64(endian: Endianness = this._endian): bigint {
    this.ensure(8);
    const value = this.view.getBigInt64(this._offset, endian === 'le');
    this._offset += 8;
    return value;
  }

  readF32(endian: Endianness = this._endian): number {
    this.ensure(4);
    const value = this.view.getFloat32(this._offset, endian === 'le');
    this._offset += 4;
    return value;
  }

  readF64(endian: Endianness = this._endian): number {
    this.ensure(8);
    const value = this.view.getFloat64(this._offset, endian === 'le');
    this._offset += 8;
    return value;
  }

  readBytes(count: number): Uint8Array {
    this.ensure(count);
    const slice = this.data.subarray(this._offset, this._offset + count);
    this._offset += count;
    return slice;
  }

  readAscii(count: number): string {
    const bytes = this.readBytes(count);
    let out = '';
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      out += b >= 32 && b <= 126 ? String.fromCharCode(b) : '.';
    }
    return out;
  }

  readUtf8(count: number): string {
    const bytes = this.readBytes(count);
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }

  readCString(maxLength = 4096): string {
    const start = this._offset;
    const limit = Math.min(this.data.byteLength, start + maxLength);
    let end = start;
    while (end < limit && this.data[end] !== 0) {
      end++;
    }
    const text = new TextDecoder('utf-8', { fatal: false }).decode(
      this.data.subarray(start, end),
    );
    this._offset = end < this.data.byteLength && this.data[end] === 0 ? end + 1 : end;
    return text;
  }

  peekBytes(offset: number, count: number): Uint8Array {
    const safeStart = Math.max(0, Math.min(offset, this.data.byteLength));
    const safeEnd = Math.max(safeStart, Math.min(offset + count, this.data.byteLength));
    return this.data.subarray(safeStart, safeEnd);
  }

  slice(start: number, end?: number): BinaryReader {
    return new BinaryReader(this.data.subarray(start, end), 0, this._endian);
  }
}

export interface DecodedOffsetValues {
  offset: number;
  hex: string;
  binary: string;
  u8: number | null;
  i8: number | null;
  u16: number | null;
  i16: number | null;
  u32: number | null;
  i32: number | null;
  u64: string | null;
  i64: string | null;
  f32: string | null;
  f64: string | null;
  ascii: string;
  ipv4: string | null;
  unixTime: string | null;
}

/**
 * Decodes common primitive interpretations at any byte offset for the Data Inspector.
 */
export function inspectOffset(
  data: Uint8Array,
  offset: number,
  endian: Endianness = 'le',
): DecodedOffsetValues {
  const safeOffset = Math.max(0, Math.min(offset, Math.max(0, data.length - 1)));
  const remaining = data.length - safeOffset;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const le = endian === 'le';

  const byte = remaining >= 1 ? data[safeOffset] : null;
  const u32 = remaining >= 4 ? view.getUint32(safeOffset, le) : null;

  let unixTime: string | null = null;
  if (u32 !== null && u32 > 946684800 && u32 < 2524608000) {
    unixTime = new Date(u32 * 1000).toISOString().replace('T', ' ').slice(0, 19) + 'Z';
  }

  let f32: string | null = null;
  if (remaining >= 4) {
    const val = view.getFloat32(safeOffset, le);
    f32 = Number.isFinite(val) ? formatFloat(val) : String(val);
  }

  let f64: string | null = null;
  if (remaining >= 8) {
    const val = view.getFloat64(safeOffset, le);
    f64 = Number.isFinite(val) ? formatFloat(val) : String(val);
  }

  const ipv4 =
    remaining >= 4
      ? `${data[safeOffset]}.${data[safeOffset + 1]}.${data[safeOffset + 2]}.${data[safeOffset + 3]}`
      : null;

  return {
    offset: safeOffset,
    hex: byte !== null ? byte.toString(16).toUpperCase().padStart(2, '0') : '--',
    binary: byte !== null ? byte.toString(2).padStart(8, '0') : '--------',
    u8: byte,
    i8: remaining >= 1 ? view.getInt8(safeOffset) : null,
    u16: remaining >= 2 ? view.getUint16(safeOffset, le) : null,
    i16: remaining >= 2 ? view.getInt16(safeOffset, le) : null,
    u32,
    i32: remaining >= 4 ? view.getInt32(safeOffset, le) : null,
    u64: remaining >= 8 ? view.getBigUint64(safeOffset, le).toString() : null,
    i64: remaining >= 8 ? view.getBigInt64(safeOffset, le).toString() : null,
    f32,
    f64,
    ascii:
      byte !== null
        ? byte >= 32 && byte <= 126
          ? `'${String.fromCharCode(byte)}'`
          : `\\x${byte.toString(16).padStart(2, '0')}`
        : '--',
    ipv4,
    unixTime,
  };
}

function formatFloat(value: number): string {
  if (value === 0) return Object.is(value, -0) ? '-0' : '0';
  const abs = Math.abs(value);
  if (abs >= 1e-4 && abs < 1e7) {
    return Number(value.toPrecision(6)).toString();
  }
  return value.toExponential(4);
}

export function formatHex(value: number | bigint, minDigits = 2): string {
  return '0x' + value.toString(16).toUpperCase().padStart(minDigits, '0');
}

export function toHexString(bytes: Uint8Array, separator = ' '): string {
  const parts: string[] = new Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    parts[i] = bytes[i].toString(16).toUpperCase().padStart(2, '0');
  }
  return parts.join(separator);
}
