# Changelog

All notable changes to **ByteView** are documented in this file.

## [1.0.0] - 2026-12-18

### Added
- **Core Binary Engine (`src/core`)**: Bounds-checked `BinaryReader`, LE/BE primitive decoder, IEEE CRC-32, Adler-32, FNV-1a, magic-byte detector (15 signatures), Shannon entropy profiler, 256-bin histogram, chi-square score, ASCII/UTF-16LE string extractor, hex wildcard search (`??`), and offset-aligned binary diff engine.
- **Declarative `.bdef` Schema DSL**: Full lexer, recursive-descent parser, safe expression evaluator, nested structs, enums, conditionals (`if`/`else`), loops (`repeat`/`while`), `magic` assertions, `assert crc32(...)`, and built-in schemas for Telemetry Frame (`.bvpk`), PNG, ELF64, WAV, BMP, and ZIP.
- **Interactive Web Workbench (`src/ui`)**: 3-column dark-mode IDE with synchronized Hex + ASCII editor, live inline byte patching, interactive 8-bit toggle matrix, collapsible Struct Dissector Tree, Entropy Heatmap & Curve, Byte Histogram, Side-by-side Binary Diff, live `.bdef` Schema Studio, Command Palette (`⌘K`), and local drag-and-drop file loading.
- **Exporters & CLI (`src/cli`)**: Export dissection reports as JSON, packed C11 headers (`.h`), or patched binaries; full CLI with `inspect`, `entropy`, `strings`, `search`, and `diff` subcommands.
- **Quality & CI**: Vitest test suite covering all core modules and CLI, TypeScript strict mode, and GitHub Actions workflow testing on Node 20 and 22.
