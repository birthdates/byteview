import type { ByteStats, DissectResult, EntropyWindow, ParsedNode } from '../core/index.js';

const SPARK_CHARS = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];

export function renderSparkline(profile: EntropyWindow[]): string {
  return profile
    .map((w) => {
      const idx = Math.max(0, Math.min(7, Math.floor((w.entropy / 8) * 7.99)));
      return SPARK_CHARS[idx];
    })
    .join('');
}

export function formatHexdump(data: Uint8Array, startOffset = 0, maxBytes = 256): string {
  const limit = Math.min(data.length, startOffset + maxBytes);
  const lines: string[] = [];

  for (let offset = startOffset; offset < limit; offset += 16) {
    const addr = offset.toString(16).toUpperCase().padStart(8, '0');
    const hexParts: string[] = [];
    let ascii = '';

    for (let i = 0; i < 16; i++) {
      if (offset + i < limit) {
        const b = data[offset + i];
        hexParts.push(b.toString(16).toUpperCase().padStart(2, '0'));
        ascii += b >= 32 && b <= 126 ? String.fromCharCode(b) : '.';
      } else {
        hexParts.push('  ');
        ascii += ' ';
      }
      if (i === 7) hexParts.push('');
    }

    lines.push(`${addr}  ${hexParts.join(' ')}  |${ascii}|`);
  }

  if (limit < data.length) {
    lines.push(`... (${data.length - limit} more bytes truncated)`);
  }
  return lines.join('\n');
}

export function formatDissectTree(result: DissectResult, maxDepth = 4): string {
  const lines: string[] = [];
  lines.push(`Schema:   ${result.schemaTitle} (${result.endian.toUpperCase()})`);
  const pct = result.totalBytes > 0 ? ((result.bytesCovered / result.totalBytes) * 100).toFixed(1) : '0.0';
  lines.push(`Coverage: ${result.bytesCovered} / ${result.totalBytes} bytes (${pct}%)`);
  lines.push('');

  const walk = (node: ParsedNode, depth: number, prefix: string) => {
    if (depth > maxDepth) return;
    const addr = `0x${node.offset.toString(16).toUpperCase().padStart(4, '0')}`;
    const size = `${node.length}B`.padStart(4, ' ');
    lines.push(`${prefix}${addr} [${size}] ${node.name} : ${node.typeLabel} = ${node.displayValue}`);
    if (node.children) {
      for (const child of node.children) {
        walk(child, depth + 1, prefix + '  ');
      }
    }
  };

  for (const child of result.root.children ?? []) {
    walk(child, 0, '  ');
  }

  if (result.warnings.length > 0) {
    lines.push('', 'Warnings:');
    for (const w of result.warnings) lines.push(`  ⚠ ${w}`);
  }
  if (result.errors.length > 0) {
    lines.push('', 'Errors:');
    for (const e of result.errors) lines.push(`  ✗ ${e}`);
  }

  return lines.join('\n');
}

export function formatStatsSummary(stats: ByteStats): string {
  const pct = (n: number) =>
    stats.size > 0 ? `${((n / stats.size) * 100).toFixed(1)}%` : '0.0%';
  return [
    `Size:       ${stats.size} bytes`,
    `Entropy:    ${stats.entropy.toFixed(4)} bits/byte`,
    `Assessment: ${stats.assessment}`,
    `Unique:     ${stats.uniqueBytes} / 256 byte values`,
    `Printable:  ${stats.printableBytes} (${pct(stats.printableBytes)})`,
    `Null (00):  ${stats.nullBytes} (${pct(stats.nullBytes)})`,
    `High (>7F): ${stats.highBytes} (${pct(stats.highBytes)})`,
    `Chi-Square: ${stats.chiSquare}`,
  ].join('\n');
}
