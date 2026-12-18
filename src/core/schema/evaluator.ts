import { crc32 } from '../checksum.js';
import {
  BinaryBoundsError,
  BinaryReader,
  formatHex,
  toHexString,
  type Endianness,
} from '../reader.js';
import { parseSchema } from './parser.js';
import type {
  DissectResult,
  Expr,
  ParsedNode,
  PrimitiveType,
  SchemaProgram,
  Statement,
} from './types.js';

type ScopeValue = number | string | bigint | boolean | Record<string, unknown>;
type Scope = Map<string, ScopeValue>;

function readPrimitive(reader: BinaryReader, type: PrimitiveType, endian: Endianness): number | bigint {
  switch (type) {
    case 'u8': return reader.readU8();
    case 'i8': return reader.readI8();
    case 'u16': return reader.readU16(endian);
    case 'i16': return reader.readI16(endian);
    case 'u32': return reader.readU32(endian);
    case 'i32': return reader.readI32(endian);
    case 'u64': return reader.readU64(endian);
    case 'i64': return reader.readI64(endian);
    case 'f32': return reader.readF32(endian);
    case 'f64': return reader.readF64(endian);
  }
}

function isPrimitive(typeName: string): typeName is PrimitiveType {
  return (
    typeName === 'u8' || typeName === 'i8' ||
    typeName === 'u16' || typeName === 'i16' ||
    typeName === 'u32' || typeName === 'i32' ||
    typeName === 'u64' || typeName === 'i64' ||
    typeName === 'f32' || typeName === 'f64'
  );
}

function toNumber(value: ScopeValue): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'string') return Number(value);
  return 0;
}

function evalExpr(expr: Expr, scope: Scope, reader: BinaryReader): ScopeValue {
  switch (expr.kind) {
    case 'number':
      return expr.value;
    case 'string':
      return expr.value;
    case 'ident': {
      if (scope.has(expr.name)) return scope.get(expr.name)!;
      throw new Error(`Unknown identifier '${expr.name}'`);
    }
    case 'member': {
      const obj = evalExpr(expr.object, scope, reader);
      if (obj && typeof obj === 'object' && expr.property in obj) {
        return (obj as Record<string, ScopeValue>)[expr.property];
      }
      throw new Error(`Property '${expr.property}' not found`);
    }
    case 'unary': {
      const v = evalExpr(expr.operand, scope, reader);
      if (expr.op === '-') return -toNumber(v);
      if (expr.op === '!') return !v;
      if (expr.op === '~') return ~toNumber(v);
      return 0;
    }
    case 'binary': {
      const l = evalExpr(expr.left, scope, reader);
      const r = evalExpr(expr.right, scope, reader);
      switch (expr.op) {
        case '+': return typeof l === 'string' || typeof r === 'string' ? `${l}${r}` : toNumber(l) + toNumber(r);
        case '-': return toNumber(l) - toNumber(r);
        case '*': return toNumber(l) * toNumber(r);
        case '/': {
          const denom = toNumber(r);
          return denom === 0 ? 0 : Math.floor(toNumber(l) / denom);
        }
        case '%': {
          const denom = toNumber(r);
          return denom === 0 ? 0 : toNumber(l) % denom;
        }
        case '&': return (toNumber(l) & toNumber(r)) >>> 0;
        case '|': return (toNumber(l) | toNumber(r)) >>> 0;
        case '^': return (toNumber(l) ^ toNumber(r)) >>> 0;
        case '<<': return (toNumber(l) << toNumber(r)) >>> 0;
        case '>>': return toNumber(l) >>> toNumber(r);
        case '==': return l === r || (typeof l !== 'string' && typeof r !== 'string' && toNumber(l) === toNumber(r));
        case '!=': return !(l === r || (typeof l !== 'string' && typeof r !== 'string' && toNumber(l) === toNumber(r)));
        case '<': return toNumber(l) < toNumber(r);
        case '<=': return toNumber(l) <= toNumber(r);
        case '>': return toNumber(l) > toNumber(r);
        case '>=': return toNumber(l) >= toNumber(r);
        case '&&': return Boolean(l) && Boolean(r);
        case '||': return Boolean(l) || Boolean(r);
        default: return 0;
      }
    }
    case 'call': {
      const args = expr.args.map((a) => evalExpr(a, scope, reader));
      switch (expr.name) {
        case 'remaining': return reader.remaining;
        case 'offset': return reader.offset;
        case 'size': return reader.length;
        case 'min': return Math.min(...args.map(toNumber));
        case 'max': return Math.max(...args.map(toNumber));
        case 'crc32': {
          const start = toNumber(args[0] ?? 0);
          const length = toNumber(args[1] ?? reader.length - start);
          return crc32(reader.data, start, length);
        }
        default:
          throw new Error(`Unknown function '${expr.name}()'`);
      }
    }
    case 'array':
      return 0;
  }
}

function formatNumberDisplay(
  value: number | bigint,
  type: PrimitiveType,
  format?: 'hex' | 'dec' | 'bin' | 'ascii',
): string {
  if (type === 'f32' || type === 'f64') {
    const num = Number(value);
    return Number.isFinite(num) ? Number(num.toPrecision(6)).toString() : String(num);
  }
  const digits = type.includes('8') ? 2 : type.includes('16') ? 4 : type.includes('32') ? 8 : 16;
  if (format === 'hex') return formatHex(value, digits);
  if (format === 'bin') return '0b' + value.toString(2).padStart(digits * 4, '0');
  if (format === 'ascii' && typeof value === 'number') {
    return value >= 32 && value <= 126 ? `'${String.fromCharCode(value)}'` : formatHex(value, 2);
  }
  if (typeof value === 'bigint') return value.toString();
  return `${value} (${formatHex(value >>> 0, digits)})`;
}

/**
 * Compiles and executes a `.bdef` binary schema against raw binary data.
 */
export function dissectBinary(
  data: Uint8Array,
  schemaOrSource: string | SchemaProgram,
  overrideEndian?: Endianness,
): DissectResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const assertions: { message: string; passed: boolean; offset: number }[] = [];
  const flatLeaves: ParsedNode[] = [];
  let nodeCounter = 0;

  let program: SchemaProgram;
  try {
    program = typeof schemaOrSource === 'string'
      ? parseSchema(schemaOrSource)
      : schemaOrSource;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const root: ParsedNode = {
      id: 'root',
      name: 'Schema Error',
      kind: 'root',
      typeLabel: 'error',
      offset: 0,
      length: 0,
      displayValue: msg,
      colorGroup: 'error',
      children: [],
      error: msg,
    };
    return {
      schemaTitle: 'Invalid Schema',
      endian: overrideEndian ?? 'le',
      root,
      nodes: [],
      bytesCovered: 0,
      totalBytes: data.length,
      errors: [msg],
      warnings: [],
      assertions: [],
    };
  }

  const effectiveEndian = overrideEndian ?? program.endian;
  const reader = new BinaryReader(data, 0, effectiveEndian);
  const rootScope: Scope = new Map();
  let maxEnd = 0;

  const nextId = () => `n_${nodeCounter++}`;

  const execStatements = (stmts: Statement[], scope: Scope, target: ParsedNode[]) => {
    for (const stmt of stmts) {
      if (stmt.kind === 'let') {
        const val = evalExpr(stmt.expr, scope, reader);
        scope.set(stmt.name, val);
        continue;
      }

      if (stmt.kind === 'seek') {
        const dest = Math.max(0, Math.min(reader.length, Math.floor(toNumber(evalExpr(stmt.expr, scope, reader)))));
        reader.seek(dest);
        continue;
      }

      if (stmt.kind === 'assert') {
        const passed = Boolean(evalExpr(stmt.expr, scope, reader));
        const message = stmt.message ?? `Assertion at offset ${formatHex(reader.offset, 4)}`;
        assertions.push({ message, passed, offset: reader.offset });
        const node: ParsedNode = {
          id: nextId(),
          name: passed ? 'check ✓' : 'check ✗',
          kind: 'assertion',
          typeLabel: 'assert',
          offset: reader.offset,
          length: 0,
          displayValue: passed ? `${message} (OK)` : `${message} (FAILED)`,
          colorGroup: passed ? 'ok' : 'error',
          error: passed ? undefined : message,
        };
        target.push(node);
        if (!passed) warnings.push(`Assertion failed: ${message}`);
        continue;
      }

      if (stmt.kind === 'magic') {
        const start = reader.offset;
        const actual = reader.readBytes(stmt.bytes.length);
        let ok = true;
        for (let i = 0; i < stmt.bytes.length; i++) {
          if (actual[i] !== stmt.bytes[i]) {
            ok = false;
            break;
          }
        }
        maxEnd = Math.max(maxEnd, reader.offset);
        const node: ParsedNode = {
          id: nextId(),
          name: stmt.name,
          kind: 'magic',
          typeLabel: `magic[${stmt.bytes.length}]`,
          offset: start,
          length: stmt.bytes.length,
          rawValue: toHexString(actual),
          displayValue: ok
            ? `${toHexString(actual)} ✓`
            : `${toHexString(actual)} (expected ${stmt.bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')})`,
          colorGroup: ok ? 'magic' : 'error',
          error: ok ? undefined : 'Magic bytes mismatch',
        };
        target.push(node);
        flatLeaves.push(node);
        if (!ok) warnings.push(`Magic mismatch for '${stmt.name}' at offset ${formatHex(start, 4)}`);
        continue;
      }

      if (stmt.kind === 'if') {
        const cond = Boolean(evalExpr(stmt.condition, scope, reader));
        if (cond) {
          execStatements(stmt.thenBody, scope, target);
        } else if (stmt.elseBody.length > 0) {
          execStatements(stmt.elseBody, scope, target);
        }
        continue;
      }

      if (stmt.kind === 'repeat') {
        const count = Math.max(0, Math.min(2048, Math.floor(toNumber(evalExpr(stmt.countExpr, scope, reader)))));
        const start = reader.offset;
        const children: ParsedNode[] = [];
        for (let idx = 0; idx < count; idx++) {
          if (reader.remaining === 0) break;
          const itemStart = reader.offset;
          const itemChildren: ParsedNode[] = [];
          const itemScope = new Map(scope);
          itemScope.set('_index', idx);
          execStatements(stmt.body, itemScope, itemChildren);
          children.push({
            id: nextId(),
            name: `${stmt.name}[${idx}]`,
            kind: 'struct',
            typeLabel: 'entry',
            offset: itemStart,
            length: reader.offset - itemStart,
            displayValue: `${reader.offset - itemStart} bytes`,
            colorGroup: 'struct',
            children: itemChildren,
          });
        }
        target.push({
          id: nextId(),
          name: stmt.name,
          kind: 'array',
          typeLabel: `[${children.length}]`,
          offset: start,
          length: reader.offset - start,
          displayValue: `${children.length} item${children.length === 1 ? '' : 's'}`,
          colorGroup: 'struct',
          children,
        });
        continue;
      }

      if (stmt.kind === 'while') {
        const start = reader.offset;
        const children: ParsedNode[] = [];
        let iter = 0;
        while (iter < stmt.maxIterations && reader.remaining > 0) {
          const prevOffset = reader.offset;
          const shouldContinue = Boolean(evalExpr(stmt.condition, scope, reader));
          if (!shouldContinue) break;
          const itemChildren: ParsedNode[] = [];
          const itemScope = new Map(scope);
          itemScope.set('_index', iter);
          execStatements(stmt.body, itemScope, itemChildren);
          if (reader.offset === prevOffset) {
            warnings.push(`Stopped while-loop '${stmt.name}' to prevent infinite loop (no bytes consumed).`);
            break;
          }
          children.push({
            id: nextId(),
            name: `${stmt.name}[${iter}]`,
            kind: 'struct',
            typeLabel: 'block',
            offset: prevOffset,
            length: reader.offset - prevOffset,
            displayValue: `${reader.offset - prevOffset} bytes`,
            colorGroup: 'struct',
            children: itemChildren,
          });
          iter++;
        }
        target.push({
          id: nextId(),
          name: stmt.name,
          kind: 'array',
          typeLabel: `[${children.length}]`,
          offset: start,
          length: reader.offset - start,
          displayValue: `${children.length} block${children.length === 1 ? '' : 's'}`,
          colorGroup: 'struct',
          children,
        });
        continue;
      }

      // Field statement
      const start = reader.offset;
      const labelName = stmt.options.label ?? stmt.name;
      const fieldEndian = stmt.endianOverride ?? effectiveEndian;

      // Primitive scalar
      if (isPrimitive(stmt.typeName) && !stmt.lengthExpr) {
        const val = readPrimitive(reader, stmt.typeName, fieldEndian);
        maxEnd = Math.max(maxEnd, reader.offset);
        scope.set(stmt.name, val);
        const node: ParsedNode = {
          id: nextId(),
          name: labelName,
          kind: 'number',
          typeLabel: stmt.endianOverride ? `${stmt.typeName}${stmt.endianOverride}` : stmt.typeName,
          offset: start,
          length: reader.offset - start,
          rawValue: val,
          displayValue: formatNumberDisplay(val, stmt.typeName, stmt.options.format),
          colorGroup: start < 16 ? 'header' : 'number',
        };
        target.push(node);
        flatLeaves.push(node);
        continue;
      }

      // Enum type
      if (program.enums.has(stmt.typeName)) {
        const enumDef = program.enums.get(stmt.typeName)!;
        const raw = Number(readPrimitive(reader, enumDef.baseType, fieldEndian));
        const enumLabel = enumDef.entries.get(raw);
        maxEnd = Math.max(maxEnd, reader.offset);
        scope.set(stmt.name, raw);
        const node: ParsedNode = {
          id: nextId(),
          name: labelName,
          kind: 'enum',
          typeLabel: enumDef.name,
          offset: start,
          length: reader.offset - start,
          rawValue: raw,
          enumLabel,
          displayValue: enumLabel ? `${enumLabel} (${formatHex(raw, 2)})` : `${raw} (${formatHex(raw, 2)})`,
          colorGroup: 'header',
        };
        target.push(node);
        flatLeaves.push(node);
        continue;
      }

      // Fixed/dynamic strings & bytes
      if (stmt.typeName === 'ascii' || stmt.typeName === 'utf8' || stmt.typeName === 'bytes') {
        const requested = stmt.lengthExpr
          ? Math.max(0, Math.floor(toNumber(evalExpr(stmt.lengthExpr, scope, reader))))
          : reader.remaining;
        const len = Math.min(requested, reader.remaining);
        if (len < requested) {
          warnings.push(`Clamped field '${stmt.name}' from ${requested} to ${len} bytes at EOF.`);
        }

        let displayValue: string;
        let rawValue: string;
        if (stmt.typeName === 'ascii') {
          rawValue = reader.readAscii(len);
          displayValue = JSON.stringify(rawValue);
        } else if (stmt.typeName === 'utf8') {
          rawValue = reader.readUtf8(len);
          displayValue = JSON.stringify(rawValue);
        } else {
          const slice = reader.readBytes(len);
          const preview = slice.subarray(0, Math.min(12, slice.length));
          rawValue = toHexString(preview);
          displayValue = len > 12 ? `${rawValue} … (${len} bytes)` : `${rawValue || '(empty)'} (${len}B)`;
        }

        maxEnd = Math.max(maxEnd, reader.offset);
        scope.set(stmt.name, rawValue);
        const node: ParsedNode = {
          id: nextId(),
          name: labelName,
          kind: stmt.typeName === 'bytes' ? 'bytes' : 'string',
          typeLabel: `${stmt.typeName}[${len}]`,
          offset: start,
          length: len,
          rawValue,
          displayValue,
          colorGroup: stmt.typeName === 'bytes' ? 'bytes' : 'string',
        };
        target.push(node);
        flatLeaves.push(node);
        continue;
      }

      // Null-terminated C string
      if (stmt.typeName === 'cstr') {
        const str = reader.readCString();
        maxEnd = Math.max(maxEnd, reader.offset);
        scope.set(stmt.name, str);
        const node: ParsedNode = {
          id: nextId(),
          name: labelName,
          kind: 'string',
          typeLabel: 'cstr',
          offset: start,
          length: reader.offset - start,
          rawValue: str,
          displayValue: JSON.stringify(str),
          colorGroup: 'string',
        };
        target.push(node);
        flatLeaves.push(node);
        continue;
      }

      // Nested struct
      if (program.structs.has(stmt.typeName)) {
        const structDef = program.structs.get(stmt.typeName)!;
        const children: ParsedNode[] = [];
        const nestedScope = new Map(scope);
        execStatements(structDef.body, nestedScope, children);
        const obj: Record<string, ScopeValue> = {};
        for (const [k, v] of nestedScope.entries()) {
          if (!scope.has(k)) obj[k] = v;
        }
        scope.set(stmt.name, obj);
        target.push({
          id: nextId(),
          name: labelName,
          kind: 'struct',
          typeLabel: structDef.name,
          offset: start,
          length: reader.offset - start,
          displayValue: `${reader.offset - start} bytes`,
          colorGroup: 'struct',
          children,
        });
        continue;
      }

      throw new Error(`Unknown field type '${stmt.typeName}' for '${stmt.name}'`);
    }
  };

  const rootChildren: ParsedNode[] = [];
  try {
    if (program.topLevel.length > 0) {
      execStatements(program.topLevel, rootScope, rootChildren);
    } else if (program.entryStruct && program.structs.has(program.entryStruct)) {
      const entry = program.structs.get(program.entryStruct)!;
      execStatements(entry.body, rootScope, rootChildren);
    }
  } catch (err) {
    if (err instanceof BinaryBoundsError) {
      errors.push(err.message);
    } else {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  const root: ParsedNode = {
    id: 'root',
    name: program.entryStruct ?? program.title,
    kind: 'root',
    typeLabel: program.title,
    offset: 0,
    length: maxEnd,
    displayValue: `${maxEnd} / ${data.length} bytes parsed`,
    colorGroup: errors.length > 0 ? 'error' : 'struct',
    children: rootChildren,
  };

  return {
    schemaTitle: program.title,
    endian: effectiveEndian,
    root,
    nodes: flatLeaves,
    bytesCovered: maxEnd,
    totalBytes: data.length,
    errors,
    warnings,
    assertions,
  };
}
