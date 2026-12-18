#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import {
  analyzeBytes,
  computeChecksums,
  computeEntropyProfile,
  detectSignatures,
  diffBinary,
  dissectBinary,
  exportToCHeader,
  exportToJsonReport,
  extractStrings,
  getSchemaById,
  searchBinary,
  type SearchMode,
} from '../core/index.js';
import {
  formatDissectTree,
  formatHexdump,
  formatStatsSummary,
  renderSparkline,
} from './formatters.js';

function printUsage(): void {
  console.log(`ByteView v1.0.0 — Binary Format Inspector & Dissector CLI

Usage:
  byteview inspect <file> [--schema <id|path>] [--json] [--c-header] [--hex <bytes>]
  byteview entropy <file> [--buckets <n>] [--json]
  byteview strings <file> [--min <n>] [--utf16] [--json]
  byteview search  <file> <pattern> [--mode hex|ascii|uint32le|uint32be] [--json]
  byteview diff    <fileA> <fileB> [--json]
  byteview help

Examples:
  byteview inspect sample.png --schema png
  byteview inspect packet.bin --schema ./examples/custom_packet.bdef --c-header
  byteview entropy firmware.bin --buckets 48
  byteview strings hello.elf --min 5
  byteview search sample.png "89 50 4E 47" --mode hex
  byteview diff v1.bin v2.bin
`);
}

function loadFile(filePath: string): Uint8Array {
  const buf = readFileSync(filePath);
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

function getFlag(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1 || idx + 1 >= args.length) return undefined;
  return args[idx + 1];
}

function hasFlag(args: string[], flag: string): boolean {
  return args.includes(flag);
}

function resolveSchema(schemaArg: string | undefined, data: Uint8Array): string | undefined {
  if (schemaArg) {
    const builtin = getSchemaById(schemaArg);
    if (builtin) return builtin.source;
    return readFileSync(schemaArg, 'utf8');
  }
  const matches = detectSignatures(data);
  if (matches.length > 0 && matches[0].signature.schemaId) {
    return getSchemaById(matches[0].signature.schemaId)?.source;
  }
  return undefined;
}

export function runCli(argv: string[]): number {
  const [cmd, ...rest] = argv;
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
    printUsage();
    return 0;
  }

  const jsonOutput = hasFlag(rest, '--json');

  try {
    switch (cmd) {
      case 'inspect': {
        const file = rest[0];
        if (!file) throw new Error('Missing <file> argument.');
        const data = loadFile(file);
        const sigs = detectSignatures(data);
        const stats = analyzeBytes(data);
        const checksums = computeChecksums(data);
        const schemaSource = resolveSchema(getFlag(rest, '--schema'), data);
        const dissect = schemaSource ? dissectBinary(data, schemaSource) : null;

        if (hasFlag(rest, '--c-header')) {
          if (!dissect) throw new Error('No schema matched or provided. Pass --schema <id|path>.');
          console.log(exportToCHeader(dissect));
          return 0;
        }

        if (jsonOutput) {
          if (dissect) {
            console.log(exportToJsonReport(dissect));
          } else {
            console.log(JSON.stringify({ file, signatures: sigs, stats, checksums }, null, 2));
          }
          return 0;
        }

        console.log(`=== ByteView Report: ${file} ===`);
        console.log(`Signature:  ${sigs.length > 0 ? `${sigs[0].signature.name} (${sigs[0].confidence})` : 'Unknown binary'}`);
        console.log(`Checksums:  CRC32=${checksums.crc32}  Adler32=${checksums.adler32}  FNV1a=${checksums.fnv1a32}`);
        console.log(formatStatsSummary(stats));

        if (dissect) {
          console.log('\n--- Structure Dissection ---');
          console.log(formatDissectTree(dissect));
        }

        const hexArg = getFlag(rest, '--hex');
        const hexCount = hexArg ? Math.max(16, parseInt(hexArg, 10) || 128) : 128;
        console.log('\n--- Hex Preview ---');
        console.log(formatHexdump(data, 0, hexCount));
        return 0;
      }

      case 'entropy': {
        const file = rest[0];
        if (!file) throw new Error('Missing <file> argument.');
        const data = loadFile(file);
        const buckets = Math.max(4, parseInt(getFlag(rest, '--buckets') ?? '48', 10) || 48);
        const stats = analyzeBytes(data);
        const profile = computeEntropyProfile(data, buckets);

        if (jsonOutput) {
          console.log(JSON.stringify({ file, entropy: stats.entropy, assessment: stats.assessment, profile }, null, 2));
          return 0;
        }

        console.log(`File:       ${file} (${data.length} bytes)`);
        console.log(`Entropy:    ${stats.entropy.toFixed(4)} / 8.0000 bits/byte`);
        console.log(`Assessment: ${stats.assessment}`);
        console.log(`Profile:    ${renderSparkline(profile)}`);
        return 0;
      }

      case 'strings': {
        const file = rest[0];
        if (!file) throw new Error('Missing <file> argument.');
        const data = loadFile(file);
        const minLen = Math.max(2, parseInt(getFlag(rest, '--min') ?? '4', 10) || 4);
        const includeUtf16 = hasFlag(rest, '--utf16');
        const strings = extractStrings(data, minLen, includeUtf16);

        if (jsonOutput) {
          console.log(JSON.stringify({ file, count: strings.length, strings }, null, 2));
          return 0;
        }

        console.log(`Found ${strings.length} string(s) (min length ${minLen}):`);
        for (const s of strings) {
          const addr = `0x${s.offset.toString(16).toUpperCase().padStart(6, '0')}`;
          console.log(`  ${addr}  [${s.encoding}]  ${s.value}`);
        }
        return 0;
      }

      case 'search': {
        const file = rest[0];
        const pattern = rest[1];
        if (!file || !pattern) throw new Error('Usage: byteview search <file> <pattern>');
        const data = loadFile(file);
        const mode = (getFlag(rest, '--mode') ?? 'hex') as SearchMode;
        const result = searchBinary(data, pattern, mode);
        if (result.error) throw new Error(result.error);

        if (jsonOutput) {
          console.log(JSON.stringify(result, null, 2));
          return 0;
        }

        console.log(`Matches for "${pattern}" (${mode}): ${result.matches.length}`);
        for (const m of result.matches.slice(0, 50)) {
          console.log(`  0x${m.offset.toString(16).toUpperCase().padStart(8, '0')} (${m.length} bytes)`);
        }
        return 0;
      }

      case 'diff': {
        const fileA = rest[0];
        const fileB = rest[1];
        if (!fileA || !fileB) throw new Error('Usage: byteview diff <fileA> <fileB>');
        const left = loadFile(fileA);
        const right = loadFile(fileB);
        const diff = diffBinary(left, right);

        if (jsonOutput) {
          console.log(JSON.stringify(diff, null, 2));
          return 0;
        }

        console.log(`Left:       ${fileA} (${diff.leftSize} bytes)`);
        console.log(`Right:      ${fileB} (${diff.rightSize} bytes)`);
        console.log(`Similarity: ${(diff.similarity * 100).toFixed(2)}%`);
        console.log(`Equal:      ${diff.equalBytes} B | Modified: ${diff.modifiedBytes} B | Added: ${diff.addedBytes} B | Removed: ${diff.removedBytes} B`);
        console.log('\nChanged Regions:');
        for (const r of diff.regions.filter((reg) => reg.kind !== 'equal').slice(0, 32)) {
          const addr = `0x${r.offset.toString(16).toUpperCase().padStart(6, '0')}`;
          console.log(`  ${addr}  ${r.kind.toUpperCase().padEnd(8, ' ')}  ${r.length} byte(s)`);
        }
        return 0;
      }

      default:
        console.error(`Unknown command: ${cmd}\n`);
        printUsage();
        return 1;
    }
  } catch (err) {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  }
}

// Run when invoked directly via node
if (import.meta.url === `file://${process.argv[1]}`) {
  const code = runCli(process.argv.slice(2));
  process.exit(code);
}
