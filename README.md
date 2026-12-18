# ByteView

**Interactive binary format inspector, declarative struct/bitfield dissector (`.bdef`), entropy analyzer, binary diff workbench, and CLI toolkit.**

![CI](https://github.com/birthdates/byteview/actions/workflows/ci.yml/badge.svg)
![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6.svg)
![Tests](https://img.shields.io/badge/Tests-Vitest%20(35%20passed)-10b981.svg)

Inspect firmware dumps, packet frames, images, executables, and custom binary protocols—both inside a **high-craft dark-mode web workbench** and from your **terminal CI pipeline**—with **zero external runtime dependencies** in the core engine.

---

## Visual Previews

### 1. Hex & Struct Dissector Workbench
Color-coded hex + ASCII viewer synchronized with a collapsible parsed structure tree, live IEEE CRC-32 assertion verification, inline byte editing (double-click any byte), interactive 8-bit toggle matrix, and multi-type Data Inspector.

![ByteView Hex and Struct Dissector Overview](docs/images/overview.png)

### 2. Entropy Heatmap, Curve & Byte Distribution Histogram
Identify compressed, encrypted, or sparse padding regions at a glance. Click any block in the heatmap strip or any extracted string chip to jump straight to its exact offset.

![ByteView Entropy and Byte Histogram](docs/images/entropy.png)

### 3. Side-by-Side Binary Diff
Compare baseline vs. patched binaries with byte-level modification highlights, similarity score, and clickable changed-region chips.

![ByteView Binary Diff View](docs/images/binary-diff.png)

### 4. Live `.bdef` Schema Studio
Author and edit custom declarative binary schemas with instant re-dissection, line/column syntax diagnostics, and live assertion feedback.

![ByteView Schema Studio](docs/images/schema-studio.png)

---

## CLI Preview

Run ByteView directly against any file from the command line (`inspect`, `entropy`, `strings`, `search`, `diff`, `--json`, `--c-header`):

```text
$ byteview inspect sample.png --schema png --hex 64
=== ByteView Report: sample.png ===
Signature:  PNG Image (high)
Checksums:  CRC32=9E746F48  Adler32=B4C13BE4  FNV1a=C7AEDE1A
Size:       171 bytes
Entropy:    6.1243 bits/byte
Assessment: Compiled code or mixed binary payload
Unique:     100 / 256 byte values
Printable:  94 (55.0%)
Null (00):  23 (13.5%)
High (>7F): 38 (22.2%)
Chi-Square: 1079.06

--- Structure Dissection ---
Schema:   PNG Image Format (BE)
Coverage: 171 / 171 bytes (100.0%)

  0x0000 [  8B] signature : magic[8] = 89 50 4E 47 0D 0A 1A 0A ✓
  0x0008 [163B] chunks : [4] = 4 blocks
    0x0008 [ 25B] chunks[0] : block = 25 bytes
      0x0008 [ 25B] chunk : PNGChunk = 25 bytes
        0x0008 [  4B] length : u32 = 13 (0x0000000D)
        0x000C [  4B] type : ascii[4] = "IHDR"
        0x0010 [  4B] width : u32 = 16 (0x00000010)
        0x0014 [  4B] height : u32 = 16 (0x00000010)
        0x0018 [  1B] bit_depth : u8 = 8 (0x08)
        0x0019 [  1B] color_type : u8 = 0x06
        0x001A [  1B] compression : u8 = 0 (0x00)
        0x001B [  1B] filter : u8 = 0 (0x00)
        0x001C [  1B] interlace : u8 = 0 (0x00)
        0x001D [  4B] chunk_crc : u32 = 0x1FF3FF61
        0x0021 [  0B] check ✓ : assert = CRC-32 chunk checksum (OK)
...
--- Hex Preview ---
00000000  89 50 4E 47 0D 0A 1A 0A  00 00 00 0D 49 48 44 52  |.PNG........IHDR|
00000010  00 00 00 10 00 00 00 10  08 06 00 00 00 1F F3 FF  |................|
00000020  61 00 00 00 26 74 45 58  74 53 6F 66 74 77 61 72  |a...&tEXtSoftwar|
00000030  65 00 42 79 74 65 56 69  65 77 20 42 69 6E 61 72  |e.ByteView Binar|
```

---

## Key Features

- **Declarative `.bdef` Schema DSL**: Custom lexer, recursive-descent parser, and safe evaluator supporting:
  - `@title`, `@endian le | be`, `@entry`
  - Primitives: `u8`, `i8`, `u16`, `i16`, `u32`, `i32`, `u64`, `i64`, `f32`, `f64` (plus per-field overrides like `u32be`, `u16le`)
  - Strings & slices: `ascii[n]`, `utf8[n]`, `bytes[n]`, `cstr`, `remaining()`
  - `enum`, nested `struct`, `if`/`else`, `repeat (count)`, `while (cond)`
  - `magic [...]` verification & `assert crc32(start, len) == field, "message"`
- **Built-in Format Dissectors & Samples**: Telemetry Frame (`.bvpk`), **PNG**, **ELF64**, **WAV**, **BMP**, and **ZIP** (more examples in [`examples/`](examples/)).
- **100% Local Processing**: Drag and drop any binary file into the browser; zero bytes ever leave your machine.
- **Interactive Binary Patching**: Double-click any hex byte to edit in place, or click individual bits in the **Bitfield Editor** to flip flags and watch checksums and assertions recalculate live.
- **Pattern Search**: Hex wildcard search (`42 56 ?? 4B`), case-insensitive ASCII search, and `uint32le` / `uint32be` search.
- **Exporters**: Export dissection results as a **JSON report**, a packed **C11 struct header (`.h`)**, or download your **patched binary**.
- **Command Palette (`⌘K` / `Ctrl+K`)**: Quickly switch views, load samples, export, or type any hex offset (e.g. `0x20`) to jump instantly.

---

## Quick Start

```bash
git clone https://github.com/birthdates/byteview.git
cd byteview
npm install

# Start the interactive web workbench
npm run dev

# Build both the web UI (dist/) and CLI (dist-cli/)
npm run build

# Run the CLI
node dist-cli/cli/index.js help
```

### Common CLI Commands

```bash
byteview inspect <file> [--schema <id|path>] [--json] [--c-header] [--hex <bytes>]
byteview entropy <file> [--buckets <n>] [--json]
byteview strings <file> [--min <n>] [--utf16] [--json]
byteview search  <file> <pattern> [--mode hex|ascii|uint32le|uint32be] [--json]
byteview diff    <fileA> <fileB> [--json]
```

---

## Testing & Verification

```bash
npm run typecheck      # Strict TypeScript check across core, CLI, UI, and tests
npm test               # Run all 10 Vitest test suites (35 tests)
npm run test:coverage  # Generate v8 coverage report
npm run build          # Production build for both web UI and Node.js CLI
```

Continuous integration runs automatically on every push and pull request across **Node.js 20 and 22** via [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

---

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) — Module layout, zero-DOM core design, and safety invariants
- [CHANGELOG.md](CHANGELOG.md) — Release history
- [`examples/`](examples/) — Standalone `.bdef` schema files (`png.bdef`, `elf64.bdef`, `custom_packet.bdef`)

---

## License

This project is licensed under the **GNU General Public License v3.0 (GPL-3.0)** — see the [LICENSE](LICENSE) file for the full license text.
