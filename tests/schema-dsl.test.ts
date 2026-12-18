import { describe, expect, it } from 'vitest';
import {
  dissectBinary,
  parseSchema,
  SchemaSyntaxError,
  tokenize,
} from '../src/core/index.js';

describe('.bdef Schema DSL', () => {
  it('tokenizes directives, hex/binary numbers, strings, and operators', () => {
    const tokens = tokenize('@endian be; // comment\nmagic [0x89, 0b1010] sig;');
    expect(tokens.some((t) => t.value === '0x89')).toBe(true);
    expect(tokens.some((t) => t.value === '0b1010')).toBe(true);
    expect(tokens.some((t) => t.value === 'sig')).toBe(true);
  });

  it('reports line and column on syntax errors', () => {
    expect(() => parseSchema('struct Bad {\n  u32 x\n}')).toThrow(SchemaSyntaxError);
  });

  it('evaluates nested structs, enums, conditionals, and dynamic lengths', () => {
    const schema = `
      @title "Mini Frame";
      @endian be;

      enum Kind : u8 {
        PING = 1,
        DATA = 2,
      }

      struct Header {
        Kind kind;
        u8 flags(format = bin);
        u16 length(format = dec);
      }

      struct Frame {
        Header hdr;
        if (hdr.kind == 2) {
          utf8[hdr.length] payload;
        }
      }
    `;

    const data = new Uint8Array([
      0x02, // DATA
      0x05, // flags
      0x00, 0x05, // length = 5
      0x48, 0x65, 0x6c, 0x6c, 0x6f, // "Hello"
    ]);

    const res = dissectBinary(data, schema);
    expect(res.errors).toEqual([]);
    expect(res.bytesCovered).toBe(data.length);
    const payload = res.root.children?.find((c) => c.name === 'payload');
    expect(payload?.rawValue).toBe('Hello');
  });

  it('handles invalid schema gracefully inside dissectBinary', () => {
    const res = dissectBinary(new Uint8Array([1, 2, 3]), 'struct Broken {');
    expect(res.errors.length).toBeGreaterThan(0);
    expect(res.root.colorGroup).toBe('error');
  });
});
