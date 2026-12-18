export {
  BinaryBoundsError,
  BinaryReader,
  formatHex,
  inspectOffset,
  toHexString,
  type DecodedOffsetValues,
  type Endianness,
} from './reader.js';

export {
  adler32,
  computeChecksums,
  crc32,
  fnv1a32,
  type FileChecksums,
} from './checksum.js';

export {
  detectSignatures,
  KNOWN_SIGNATURES,
  type FileSignature,
  type SignatureMatch,
} from './signatures.js';

export {
  analyzeBytes,
  calculateEntropy,
  classifyEntropy,
  computeEntropyProfile,
  extractStrings,
  type ByteStats,
  type EntropyWindow,
  type ExtractedString,
} from './analysis.js';

export {
  parseHexPattern,
  searchBinary,
  type SearchMatch,
  type SearchMode,
  type SearchResult,
} from './search.js';

export {
  diffBinary,
  type BinaryDiffResult,
  type DiffKind,
  type DiffRegion,
} from './diff.js';

export {
  SchemaSyntaxError,
  type DissectResult,
  type ParsedNode,
  type SchemaProgram,
} from './schema/types.js';
export { tokenize, type Token } from './schema/lexer.js';
export { parseSchema } from './schema/parser.js';
export { dissectBinary } from './schema/evaluator.js';
export { exportToCHeader, exportToJsonReport } from './schema/exporters.js';

export {
  BUILTIN_SCHEMAS,
  getSchemaById,
  type BuiltinSchema,
} from './formats/index.js';

export {
  generateBmpSample,
  generateBuiltinSamples,
  generateElf64Sample,
  generatePatchedTelemetrySample,
  generatePngSample,
  generateTelemetrySample,
  generateWavSample,
  type SampleBinary,
} from './samples/generators.js';
