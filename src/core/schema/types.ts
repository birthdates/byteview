import type { Endianness } from '../reader.js';

export type PrimitiveType =
  | 'u8'
  | 'i8'
  | 'u16'
  | 'i16'
  | 'u32'
  | 'i32'
  | 'u64'
  | 'i64'
  | 'f32'
  | 'f64';

export type SpecialType = 'bytes' | 'ascii' | 'utf8' | 'cstr';

export interface SourceLocation {
  line: number;
  column: number;
}

export class SchemaSyntaxError extends Error {
  readonly line: number;
  readonly column: number;

  constructor(message: string, loc: SourceLocation) {
    super(`${message} (line ${loc.line}, col ${loc.column})`);
    this.name = 'SchemaSyntaxError';
    this.line = loc.line;
    this.column = loc.column;
  }
}

export type Expr =
  | { kind: 'number'; value: number }
  | { kind: 'string'; value: string }
  | { kind: 'ident'; name: string }
  | { kind: 'member'; object: Expr; property: string }
  | { kind: 'unary'; op: '-' | '!' | '~'; operand: Expr }
  | { kind: 'binary'; op: string; left: Expr; right: Expr }
  | { kind: 'call'; name: string; args: Expr[] }
  | { kind: 'array'; items: Expr[] };

export interface FieldOptions {
  format?: 'hex' | 'dec' | 'bin' | 'ascii';
  color?: string;
  label?: string;
}

export type Statement =
  | {
      kind: 'field';
      name: string;
      typeName: string;
      endianOverride?: Endianness;
      lengthExpr?: Expr;
      options: FieldOptions;
      loc: SourceLocation;
    }
  | {
      kind: 'let';
      name: string;
      expr: Expr;
      loc: SourceLocation;
    }
  | {
      kind: 'magic';
      bytes: number[];
      name: string;
      loc: SourceLocation;
    }
  | {
      kind: 'if';
      condition: Expr;
      thenBody: Statement[];
      elseBody: Statement[];
      loc: SourceLocation;
    }
  | {
      kind: 'repeat';
      countExpr: Expr;
      name: string;
      body: Statement[];
      loc: SourceLocation;
    }
  | {
      kind: 'while';
      condition: Expr;
      name: string;
      body: Statement[];
      maxIterations: number;
      loc: SourceLocation;
    }
  | {
      kind: 'seek';
      expr: Expr;
      loc: SourceLocation;
    }
  | {
      kind: 'assert';
      expr: Expr;
      message?: string;
      loc: SourceLocation;
    };

export interface EnumDef {
  name: string;
  baseType: PrimitiveType;
  entries: Map<number, string>;
  loc: SourceLocation;
}

export interface StructDef {
  name: string;
  body: Statement[];
  loc: SourceLocation;
}

export interface SchemaProgram {
  title: string;
  endian: Endianness;
  enums: Map<string, EnumDef>;
  structs: Map<string, StructDef>;
  entryStruct: string | null;
  topLevel: Statement[];
}

export type NodeKind =
  | 'root'
  | 'struct'
  | 'array'
  | 'number'
  | 'enum'
  | 'string'
  | 'bytes'
  | 'magic'
  | 'computed'
  | 'assertion';

export interface ParsedNode {
  id: string;
  name: string;
  kind: NodeKind;
  typeLabel: string;
  offset: number;
  length: number;
  rawValue?: number | bigint | string;
  displayValue: string;
  enumLabel?: string;
  colorGroup: 'header' | 'number' | 'string' | 'bytes' | 'struct' | 'magic' | 'error' | 'ok';
  children?: ParsedNode[];
  error?: string;
}

export interface DissectResult {
  schemaTitle: string;
  endian: Endianness;
  root: ParsedNode;
  nodes: ParsedNode[]; // flat leaf list for fast hex offset overlay
  bytesCovered: number;
  totalBytes: number;
  errors: string[];
  warnings: string[];
  assertions: { message: string; passed: boolean; offset: number }[];
}
