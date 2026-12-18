import type { Endianness } from '../reader.js';
import { tokenize, type Token } from './lexer.js';
import {
  SchemaSyntaxError,
  type EnumDef,
  type Expr,
  type FieldOptions,
  type PrimitiveType,
  type SchemaProgram,
  type Statement,
  type StructDef,
} from './types.js';

const PRIMITIVE_TYPES = new Set<string>([
  'u8', 'i8', 'u16', 'i16', 'u32', 'i32', 'u64', 'i64', 'f32', 'f64',
]);

function parseNumberLiteral(raw: string): number {
  if (raw.startsWith('0x') || raw.startsWith('0X')) return parseInt(raw.slice(2), 16);
  if (raw.startsWith('0b') || raw.startsWith('0B')) return parseInt(raw.slice(2), 2);
  return Number(raw);
}

class Parser {
  private readonly tokens: Token[];
  private pos = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
  }

  private advance(): Token {
    return this.tokens[this.pos++];
  }

  private match(type: Token['type'], value?: string): boolean {
    const tok = this.peek();
    if (tok.type !== type) return false;
    if (value !== undefined && tok.value !== value) return false;
    this.pos++;
    return true;
  }

  private expect(type: Token['type'], value?: string): Token {
    const tok = this.peek();
    if (tok.type !== type || (value !== undefined && tok.value !== value)) {
      const expected = value ? `'${value}'` : type;
      throw new SchemaSyntaxError(
        `Expected ${expected}, got '${tok.value || tok.type}'`,
        tok.loc,
      );
    }
    this.pos++;
    return tok;
  }

  parseProgram(): SchemaProgram {
    const program: SchemaProgram = {
      title: 'Custom Binary Schema',
      endian: 'le',
      enums: new Map(),
      structs: new Map(),
      entryStruct: null,
      topLevel: [],
    };

    let explicitEntry = false;

    while (this.peek().type !== 'eof') {
      if (this.match('punct', '@')) {
        const dir = this.expect('ident').value;
        if (dir === 'endian') {
          const val = this.expect('ident').value;
          if (val !== 'le' && val !== 'be') {
            throw new SchemaSyntaxError(
              `Expected 'le' or 'be' for @endian, got '${val}'`,
              this.peek().loc,
            );
          }
          program.endian = val;
        } else if (dir === 'title') {
          program.title = this.expect('string').value;
        } else if (dir === 'entry') {
          program.entryStruct = this.expect('ident').value;
          explicitEntry = true;
        } else {
          throw new SchemaSyntaxError(`Unknown directive '@${dir}'`, this.peek().loc);
        }
        this.match('punct', ';');
        continue;
      }

      if (this.peek().type === 'ident' && this.peek().value === 'enum') {
        const enumDef = this.parseEnum();
        program.enums.set(enumDef.name, enumDef);
        continue;
      }

      if (this.peek().type === 'ident' && this.peek().value === 'struct') {
        const structDef = this.parseStruct();
        program.structs.set(structDef.name, structDef);
        if (!explicitEntry) program.entryStruct = structDef.name;
        continue;
      }

      program.topLevel.push(this.parseStatement());
    }

    return program;
  }

  private parseEnum(): EnumDef {
    const kw = this.expect('ident', 'enum');
    const name = this.expect('ident').value;
    let baseType: PrimitiveType = 'u8';
    if (this.match('punct', ':')) {
      const base = this.expect('ident').value;
      if (!PRIMITIVE_TYPES.has(base)) {
        throw new SchemaSyntaxError(`Invalid enum base type '${base}'`, this.peek().loc);
      }
      baseType = base as PrimitiveType;
    }

    this.expect('punct', '{');
    const entries = new Map<number, string>();
    while (!this.match('punct', '}')) {
      const entryName = this.expect('ident').value;
      this.expect('op', '=');
      const numTok = this.expect('number');
      entries.set(parseNumberLiteral(numTok.value), entryName);
      this.match('punct', ',');
    }
    this.match('punct', ';');

    return { name, baseType, entries, loc: kw.loc };
  }

  private parseStruct(): StructDef {
    const kw = this.expect('ident', 'struct');
    const name = this.expect('ident').value;
    const body = this.parseBlock();
    this.match('punct', ';');
    return { name, body, loc: kw.loc };
  }

  private parseBlock(): Statement[] {
    this.expect('punct', '{');
    const stmts: Statement[] = [];
    while (!this.match('punct', '}')) {
      if (this.peek().type === 'eof') {
        throw new SchemaSyntaxError('Expected "}" to close block', this.peek().loc);
      }
      stmts.push(this.parseStatement());
    }
    return stmts;
  }

  private parseStatement(): Statement {
    const tok = this.peek();

    if (tok.type === 'ident' && tok.value === 'let') {
      this.advance();
      const name = this.expect('ident').value;
      this.expect('op', '=');
      const expr = this.parseExpr();
      this.expect('punct', ';');
      return { kind: 'let', name, expr, loc: tok.loc };
    }

    if (tok.type === 'ident' && tok.value === 'magic') {
      this.advance();
      this.expect('punct', '[');
      const bytes: number[] = [];
      while (!this.match('punct', ']')) {
        const num = this.expect('number');
        bytes.push(parseNumberLiteral(num.value) & 0xff);
        this.match('punct', ',');
      }
      let name = 'magic';
      if (this.peek().type === 'ident') {
        name = this.advance().value;
      }
      this.expect('punct', ';');
      return { kind: 'magic', bytes, name, loc: tok.loc };
    }

    if (tok.type === 'ident' && tok.value === 'if') {
      this.advance();
      this.expect('punct', '(');
      const condition = this.parseExpr();
      this.expect('punct', ')');
      const thenBody = this.parseBlock();
      let elseBody: Statement[] = [];
      if (this.match('ident', 'else')) {
        if (this.peek().type === 'ident' && this.peek().value === 'if') {
          elseBody = [this.parseStatement()];
        } else {
          elseBody = this.parseBlock();
        }
      }
      return { kind: 'if', condition, thenBody, elseBody, loc: tok.loc };
    }

    if (tok.type === 'ident' && tok.value === 'repeat') {
      this.advance();
      this.expect('punct', '(');
      const countExpr = this.parseExpr();
      this.expect('punct', ')');
      let name = 'items';
      if (this.peek().type === 'ident') {
        name = this.advance().value;
      }
      const body = this.parseBlock();
      return { kind: 'repeat', countExpr, name, body, loc: tok.loc };
    }

    if (tok.type === 'ident' && tok.value === 'while') {
      this.advance();
      this.expect('punct', '(');
      const condition = this.parseExpr();
      this.expect('punct', ')');
      let name = 'chunks';
      if (this.peek().type === 'ident') {
        name = this.advance().value;
      }
      const body = this.parseBlock();
      return { kind: 'while', condition, name, body, maxIterations: 256, loc: tok.loc };
    }

    if (tok.type === 'ident' && tok.value === 'seek') {
      this.advance();
      const expr = this.parseExpr();
      this.expect('punct', ';');
      return { kind: 'seek', expr, loc: tok.loc };
    }

    if (tok.type === 'ident' && tok.value === 'assert') {
      this.advance();
      const expr = this.parseExpr();
      let message: string | undefined;
      if (this.match('punct', ',')) {
        message = this.expect('string').value;
      }
      this.expect('punct', ';');
      return { kind: 'assert', expr, message, loc: tok.loc };
    }

    // Field declaration: <type>[<len>] <name> [format = hex];
    const typeTok = this.expect('ident');
    let typeName = typeTok.value;
    let endianOverride: Endianness | undefined;

    const endianMatch = typeName.match(/^(u8|i8|u16|i16|u32|i32|u64|i64|f32|f64)(le|be)$/);
    if (endianMatch) {
      typeName = endianMatch[1];
      endianOverride = endianMatch[2] as Endianness;
    }

    let lengthExpr: Expr | undefined;
    if (this.match('punct', '[')) {
      lengthExpr = this.parseExpr();
      this.expect('punct', ']');
    }

    const name = this.expect('ident').value;
    const options: FieldOptions = {};

    if (this.match('punct', '(')) {
      while (!this.match('punct', ')')) {
        const key = this.expect('ident').value;
        this.expect('op', '=');
        const val = this.peek().type === 'string'
          ? this.advance().value
          : this.expect('ident').value;
        if (key === 'format' && (val === 'hex' || val === 'dec' || val === 'bin' || val === 'ascii')) {
          options.format = val;
        } else if (key === 'label') {
          options.label = val;
        } else if (key === 'color') {
          options.color = val;
        }
        this.match('punct', ',');
      }
    }

    this.expect('punct', ';');
    return {
      kind: 'field',
      name,
      typeName,
      endianOverride,
      lengthExpr,
      options,
      loc: typeTok.loc,
    };
  }

  private parseExpr(): Expr {
    return this.parseLogicalOr();
  }

  private parseLogicalOr(): Expr {
    let left = this.parseLogicalAnd();
    while (this.match('op', '||')) {
      left = { kind: 'binary', op: '||', left, right: this.parseLogicalAnd() };
    }
    return left;
  }

  private parseLogicalAnd(): Expr {
    let left = this.parseBitOr();
    while (this.match('op', '&&')) {
      left = { kind: 'binary', op: '&&', left, right: this.parseBitOr() };
    }
    return left;
  }

  private parseBitOr(): Expr {
    let left = this.parseBitXor();
    while (this.match('op', '|')) {
      left = { kind: 'binary', op: '|', left, right: this.parseBitXor() };
    }
    return left;
  }

  private parseBitXor(): Expr {
    let left = this.parseBitAnd();
    while (this.match('op', '^')) {
      left = { kind: 'binary', op: '^', left, right: this.parseBitAnd() };
    }
    return left;
  }

  private parseBitAnd(): Expr {
    let left = this.parseEquality();
    while (this.match('op', '&')) {
      left = { kind: 'binary', op: '&', left, right: this.parseEquality() };
    }
    return left;
  }

  private parseEquality(): Expr {
    let left = this.parseComparison();
    while (this.peek().type === 'op' && (this.peek().value === '==' || this.peek().value === '!=')) {
      const op = this.advance().value;
      left = { kind: 'binary', op, left, right: this.parseComparison() };
    }
    return left;
  }

  private parseComparison(): Expr {
    let left = this.parseShift();
    while (
      this.peek().type === 'op' &&
      (this.peek().value === '<' ||
        this.peek().value === '<=' ||
        this.peek().value === '>' ||
        this.peek().value === '>=')
    ) {
      const op = this.advance().value;
      left = { kind: 'binary', op, left, right: this.parseShift() };
    }
    return left;
  }

  private parseShift(): Expr {
    let left = this.parseAdd();
    while (this.peek().type === 'op' && (this.peek().value === '<<' || this.peek().value === '>>')) {
      const op = this.advance().value;
      left = { kind: 'binary', op, left, right: this.parseAdd() };
    }
    return left;
  }

  private parseAdd(): Expr {
    let left = this.parseMul();
    while (this.peek().type === 'op' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.advance().value;
      left = { kind: 'binary', op, left, right: this.parseMul() };
    }
    return left;
  }

  private parseMul(): Expr {
    let left = this.parseUnary();
    while (
      this.peek().type === 'op' &&
      (this.peek().value === '*' || this.peek().value === '/' || this.peek().value === '%')
    ) {
      const op = this.advance().value;
      left = { kind: 'binary', op, left, right: this.parseUnary() };
    }
    return left;
  }

  private parseUnary(): Expr {
    const tok = this.peek();
    if (tok.type === 'op' && (tok.value === '-' || tok.value === '!' || tok.value === '~')) {
      this.advance();
      return { kind: 'unary', op: tok.value as '-' | '!' | '~', operand: this.parseUnary() };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): Expr {
    const tok = this.peek();

    if (tok.type === 'number') {
      this.advance();
      return { kind: 'number', value: parseNumberLiteral(tok.value) };
    }

    if (tok.type === 'string') {
      this.advance();
      return { kind: 'string', value: tok.value };
    }

    if (tok.type === 'punct' && tok.value === '(') {
      this.advance();
      const expr = this.parseExpr();
      this.expect('punct', ')');
      return expr;
    }

    if (tok.type === 'ident') {
      this.advance();
      if (this.match('punct', '(')) {
        const args: Expr[] = [];
        while (!this.match('punct', ')')) {
          args.push(this.parseExpr());
          this.match('punct', ',');
        }
        return { kind: 'call', name: tok.value, args };
      }

      let expr: Expr = { kind: 'ident', name: tok.value };
      while (this.match('punct', '.')) {
        const prop = this.expect('ident').value;
        expr = { kind: 'member', object: expr, property: prop };
      }
      return expr;
    }

    throw new SchemaSyntaxError(
      `Unexpected token '${tok.value || tok.type}' in expression`,
      tok.loc,
    );
  }
}

export function parseSchema(source: string): SchemaProgram {
  const tokens = tokenize(source);
  const parser = new Parser(tokens);
  return parser.parseProgram();
}
