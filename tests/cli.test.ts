import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { runCli } from '../src/cli/index.js';
import {
  generatePatchedTelemetrySample,
  generatePngSample,
  generateTelemetrySample,
} from '../src/core/index.js';

describe('ByteView CLI', () => {
  let dir = '';
  let pngPath = '';
  let pktA = '';
  let pktB = '';

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'byteview-cli-'));
    pngPath = join(dir, 'sample.png');
    pktA = join(dir, 'a.bvpk');
    pktB = join(dir, 'b.bvpk');
    writeFileSync(pngPath, generatePngSample());
    writeFileSync(pktA, generateTelemetrySample());
    writeFileSync(pktB, generatePatchedTelemetrySample());
  });

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('runs inspect, entropy, strings, search, and diff commands', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      expect(runCli(['inspect', pngPath, '--schema', 'png'])).toBe(0);
      expect(runCli(['inspect', pngPath, '--schema', 'png', '--c-header'])).toBe(0);
      expect(runCli(['entropy', pngPath, '--buckets', '16'])).toBe(0);
      expect(runCli(['strings', pngPath, '--min', '4'])).toBe(0);
      expect(runCli(['search', pngPath, '89 50 4E 47', '--mode', 'hex'])).toBe(0);
      expect(runCli(['diff', pktA, pktB])).toBe(0);
      expect(runCli(['diff', pktA, pktB, '--json'])).toBe(0);
      expect(runCli(['unknown-cmd'])).toBe(1);
    } finally {
      logSpy.mockRestore();
    }
  });
});
