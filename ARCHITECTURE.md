# ByteView Architecture

ByteView is designed as a **layered, zero-runtime-dependency core engine** shared by both the interactive React/Vite web workbench and the Node.js CLI toolkit.

```text
src/
├── core/                  # Pure TypeScript binary engine (zero DOM / zero Node fs deps)
│   ├── reader.ts          # Bounds-checked BinaryReader + offset primitive decoder
│   ├── checksum.ts        # IEEE CRC-32, Adler-32, FNV-1a 32-bit
│   ├── signatures.ts      # Magic-byte signature database & auto-detector
│   ├── analysis.ts        # Shannon entropy, histogram, chi-square, ASCII/UTF-16LE strings
│   ├── search.ts          # Hex wildcard ("??"), ASCII, and uint32 LE/BE search
│   ├── diff.ts            # Offset-aligned binary diff engine with coalesced regions
│   ├── schema/            # Declarative .bdef binary schema DSL toolchain
│   │   ├── types.ts       # AST, error types, and DissectResult tree model
│   │   ├── lexer.ts       # Line/column-aware tokenizer
│   │   ├── parser.ts      # Recursive-descent parser (structs, enums, if/repeat/while, asserts)
│   │   ├── evaluator.ts   # Safe expression evaluator & binary dissector runtime
│   │   └── exporters.ts   # Packed C11 header (.h) & JSON report exporters
│   ├── formats/           # Built-in .bdef schemas (Telemetry, PNG, ELF64, WAV, BMP, ZIP)
│   └── samples/           # Deterministic binary sample generators
├── cli/                   # Node.js CLI (`byteview`) built with NodeNext ESM
│   ├── index.ts           # Subcommand router (inspect, entropy, strings, search, diff)
│   └── formatters.ts      # Hexdump, entropy sparkline, tree & stats formatters
└── ui/                    # Interactive dark-mode React 19 workbench
    ├── App.tsx            # Shell, drag-and-drop file loader, keyboard shortcuts
    └── components/        # HexViewer, StructTree, DataInspector, EntropyPanel, DiffView, SchemaEditor
```

## Key Engineering Decisions

1. **Zero-DOM Core Engine**: Every parser, dissector, checksum, entropy calculator, diff engine, and exporter runs identically in browsers (Web UI) and Node.js (CLI & Vitest).
2. **Custom `.bdef` Schema DSL**: Rather than hardcoding format parsers in TypeScript, built-in formats are authored in ByteView's own declarative `.bdef` grammar. Users can edit schemas live in the **Schema Studio** and immediately re-dissect bytes and re-verify CRC-32 assertions.
3. **Deterministic Binary Samples**: Sample generators synthesize valid PNG, ELF64, WAV, BMP, and Telemetry binaries programmatically—meaning no giant opaque binary blobs are needed in git, and unit tests verify real IEEE CRC-32 assertions end-to-end.
4. **Safe Execution**: `BinaryReader` strictly validates every offset against buffer bounds (`BinaryBoundsError`), `while` loops include iteration and zero-consumption guards, and dynamic lengths clamp safely at EOF with diagnostic warnings.
