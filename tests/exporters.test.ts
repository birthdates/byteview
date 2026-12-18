import { describe, expect, it } from 'vitest';
import {
  dissectBinary,
  exportToCHeader,
  exportToJsonReport,
  generateElf64Sample,
  getSchemaById,
} from '../src/core/index.js';

describe('Schema Exporters', () => {
  it('exports a valid packed C11 struct header', () => {
    const res = dissectBinary(generateElf64Sample(), getSchemaById('elf64')!.source);
    const header = exportToCHeader(res);
    expect(header).toContain('#ifndef BYTEVIEW_ELF64HEADER_H');
    expect(header).toContain('typedef struct __attribute__((packed))');
    expect(header).toContain('uint64_t e_entry;');
    expect(header).toContain('#endif');
  });

  it('exports structured JSON dissection report', () => {
    const res = dissectBinary(generateElf64Sample(), getSchemaById('elf64')!.source);
    const json = exportToJsonReport(res);
    const parsed = JSON.parse(json) as { coveragePercent: number; tree: { name: string } };
    expect(parsed.coveragePercent).toBe(100);
    expect(parsed.tree.name).toBe('ELF64Header');
  });
});
