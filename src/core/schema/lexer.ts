import { SchemaSyntaxError, type SourceLocation } from './types.js';

export type TokenType =
  | 'ident'
  | 'number'
  | 'string'
  | 'punct'
  | 'op'
  | 'eof';

export interface Token {
  type: TokenType;
  value: string;
  loc: SourceLocation;
}

const TWO_CHAR_OPS = new Set(['==', '!=', '<=', '>=', '&&', '||', '<<', '>>']);
const ONE_CHAR_OPS = new Set(['+', '-', '*', '/', '%', '&', '|', '^', '!', '~', '<', '>', '=']);
const PUNCTUATION = new Set(['{', '}', '(', ')', '[', ']', ';', ',', ':', '.', '@']);

export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let line = 1;
  let column = 1;

  const advance = (count = 1) => {
    for (let k = 0; k < count; k++) {
      if (source[i] === '\n') {
        line++;
        column = 1;
      } else {
        column++;
      }
      i++;
    }
  };

  while (i < source.length) {
    const ch = source[i];

    // Whitespace
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
      advance();
      continue;
    }

    // Line comment // or #
    if ((ch === '/' && source[i + 1] === '/') || ch === '#') {
      while (i < source.length && source[i] !== '\n') advance();
      continue;
    }

    // Block comment /* ... */
    if (ch === '/' && source[i + 1] === '*') {
      const loc = { line, column };
      advance(2);
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) {
        advance();
      }
      if (i >= source.length) {
        throw new SchemaSyntaxError('Unterminated block comment', loc);
      }
      advance(2);
      continue;
    }

    const loc = { line, column };

    // String literal
    if (ch === '"' || ch === "'") {
      const quote = ch;
      advance();
      let str = '';
      while (i < source.length && source[i] !== quote) {
        if (source[i] === '\\' && i + 1 < source.length) {
          advance();
          const esc = source[i];
          if (esc === 'n') str += '\n';
          else if (esc === 'r') str += '\r';
          else if (esc === 't') str += '\t';
          else if (esc === '0') str += '\0';
          else str += esc;
          advance();
        } else {
          str += source[i];
          advance();
        }
      }
      if (i >= source.length) {
        throw new SchemaSyntaxError('Unterminated string literal', loc);
      }
      advance();
      tokens.push({ type: 'string', value: str, loc });
      continue;
    }

    // Number literal (decimal or 0x hex or 0b binary)
    if (ch >= '0' && ch <= '9') {
      let raw = '';
      if (ch === '0' && (source[i + 1] === 'x' || source[i + 1] === 'X')) {
        raw += source[i] + source[i + 1];
        advance(2);
        while (i < source.length && /[0-9a-fA-F_]/.test(source[i])) {
          if (source[i] !== '_') raw += source[i];
          advance();
        }
      } else if (ch === '0' && (source[i + 1] === 'b' || source[i + 1] === 'B')) {
        raw += source[i] + source[i + 1];
        advance(2);
        while (i < source.length && /[01_]/.test(source[i])) {
          if (source[i] !== '_') raw += source[i];
          advance();
        }
      } else {
        while (i < source.length && /[0-9_]/.test(source[i])) {
          if (source[i] !== '_') raw += source[i];
          advance();
        }
      }
      tokens.push({ type: 'number', value: raw, loc });
      continue;
    }

    // Identifier
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < source.length && /[a-zA-Z0-9_]/.test(source[i])) {
        ident += source[i];
        advance();
      }
      tokens.push({ type: 'ident', value: ident, loc });
      continue;
    }

    // Two-character operators
    const two = source.slice(i, i + 2);
    if (TWO_CHAR_OPS.has(two)) {
      tokens.push({ type: 'op', value: two, loc });
      advance(2);
      continue;
    }

    // One-character operators
    if (ONE_CHAR_OPS.has(ch)) {
      tokens.push({ type: 'op', value: ch, loc });
      advance();
      continue;
    }

    // Punctuation
    if (PUNCTUATION.has(ch)) {
      tokens.push({ type: 'punct', value: ch, loc });
      advance();
      continue;
    }

    throw new SchemaSyntaxError(`Unexpected character '${ch}'`, loc);
  }

  tokens.push({ type: 'eof', value: '', loc: { line, column } });
  return tokens;
}
