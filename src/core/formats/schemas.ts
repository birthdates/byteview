export interface BuiltinSchema {
  id: string;
  name: string;
  shortName: string;
  description: string;
  extensions: string[];
  source: string;
}

export const PNG_SCHEMA = `@title "PNG Image Format";
@endian be;

struct PNGChunk {
  u32 length(format = dec);
  let crcStart = offset();
  ascii[4] type;
  if (type == "IHDR") {
    u32 width(format = dec);
    u32 height(format = dec);
    u8 bit_depth(format = dec);
    u8 color_type(format = hex);
    u8 compression(format = dec);
    u8 filter(format = dec);
    u8 interlace(format = dec);
  } else {
    bytes[length] data;
  }
  let crcLen = length + 4;
  u32 chunk_crc(format = hex);
  assert crc32(crcStart, crcLen) == chunk_crc, "CRC-32 chunk checksum";
}

struct PNGFile {
  magic [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A] signature;
  while (remaining() >= 12) chunks {
    PNGChunk chunk;
  }
}
`;

export const WAV_SCHEMA = `@title "RIFF WAVE Audio";
@endian le;

enum AudioFormat : u16 {
  PCM = 1,
  IEEE_FLOAT = 3,
  ALAW = 6,
  MULAW = 7,
}

struct WaveChunk {
  ascii[4] id;
  u32 size(format = dec);
  if (id == "fmt ") {
    AudioFormat audio_format;
    u16 channels(format = dec);
    u32 sample_rate(format = dec);
    u32 byte_rate(format = dec);
    u16 block_align(format = dec);
    u16 bits_per_sample(format = dec);
  } else {
    bytes[size] payload;
  }
}

struct WaveFile {
  ascii[4] riff_id;
  u32 file_size(format = dec);
  ascii[4] wave_id;
  while (remaining() >= 8) chunks {
    WaveChunk chunk;
  }
}
`;

export const BMP_SCHEMA = `@title "BMP Bitmap Header";
@endian le;

enum Compression : u32 {
  BI_RGB = 0,
  BI_RLE8 = 1,
  BI_RLE4 = 2,
  BI_BITFIELDS = 3,
}

struct BMPFile {
  magic [0x42, 0x4D] signature;
  u32 file_size(format = dec);
  u16 reserved1(format = hex);
  u16 reserved2(format = hex);
  u32 pixel_offset(format = hex);

  // BITMAPINFOHEADER
  u32 header_size(format = dec);
  i32 width(format = dec);
  i32 height(format = dec);
  u16 color_planes(format = dec);
  u16 bits_per_pixel(format = dec);
  Compression compression;
  u32 image_size(format = dec);
  i32 x_pixels_per_m(format = dec);
  i32 y_pixels_per_m(format = dec);
  u32 colors_used(format = dec);
  u32 important_colors(format = dec);
  if (remaining() > 0) {
    bytes[remaining()] pixel_data;
  }
}
`;

export const ELF64_SCHEMA = `@title "ELF64 Executable Header";
@endian le;

enum ElfClass : u8 {
  ELF32 = 1,
  ELF64 = 2,
}

enum ElfEndian : u8 {
  LITTLE = 1,
  BIG = 2,
}

enum ElfType : u16 {
  ET_NONE = 0,
  ET_REL = 1,
  ET_EXEC = 2,
  ET_DYN = 3,
  ET_CORE = 4,
}

enum ElfMachine : u16 {
  x86 = 0x03,
  ARM = 0x28,
  x86_64 = 0x3E,
  AArch64 = 0xB7,
  RISCV = 0xF3,
}

struct ELF64Header {
  magic [0x7F, 0x45, 0x4C, 0x46] ei_mag;
  ElfClass ei_class;
  ElfEndian ei_data;
  u8 ei_version(format = dec);
  u8 ei_osabi(format = hex);
  bytes[8] ei_pad;

  ElfType e_type;
  ElfMachine e_machine;
  u32 e_version(format = dec);
  u64 e_entry(format = hex);
  u64 e_phoff(format = hex);
  u64 e_shoff(format = hex);
  u32 e_flags(format = hex);
  u16 e_ehsize(format = dec);
  u16 e_phentsize(format = dec);
  u16 e_phnum(format = dec);
  u16 e_shentsize(format = dec);
  u16 e_shnum(format = dec);
  u16 e_shstrndx(format = dec);

  if (remaining() > 0) {
    bytes[remaining()] body;
  }
}
`;

export const PACKET_SCHEMA = `@title "ByteView Telemetry Frame";
@endian be;

enum PacketType : u8 {
  HEARTBEAT = 0x01,
  SENSOR_READING = 0x02,
  COMMAND = 0x03,
  ALERT = 0x04,
}

struct SensorEntry {
  u8 sensor_id(format = hex);
  u8 status(format = bin);
  f32 value;
}

struct TelemetryPacket {
  let start = offset();
  magic [0x42, 0x56, 0x50, 0x4B] sync;
  u8 version(format = dec);
  PacketType packet_type;
  u16 flags(format = bin);
  u32 timestamp(format = dec);
  u32 device_id(format = hex);
  u16 entry_count(format = dec);
  repeat (entry_count) readings {
    SensorEntry reading;
  }
  cstr tag;
  let payload_len = offset() - start;
  u32 trailer_crc32(format = hex);
  assert crc32(start, payload_len) == trailer_crc32, "Telemetry frame CRC-32";
}
`;

export const ZIP_SCHEMA = `@title "ZIP Local File Header";
@endian le;

enum CompressionMethod : u16 {
  STORE = 0,
  DEFLATE = 8,
}

struct LocalFileEntry {
  magic [0x50, 0x4B, 0x03, 0x04] signature;
  u16 version_needed(format = dec);
  u16 flags(format = bin);
  CompressionMethod method;
  u16 mod_time(format = hex);
  u16 mod_date(format = hex);
  u32 crc32_field(format = hex);
  u32 compressed_size(format = dec);
  u32 uncompressed_size(format = dec);
  u16 filename_len(format = dec);
  u16 extra_len(format = dec);
  utf8[filename_len] filename;
  if (extra_len > 0) {
    bytes[extra_len] extra;
  }
  if (compressed_size > 0) {
    bytes[compressed_size] data;
  }
}

struct ZipArchive {
  while (remaining() >= 30) entries {
    LocalFileEntry entry;
  }
}
`;

export const BUILTIN_SCHEMAS: BuiltinSchema[] = [
  {
    id: 'packet',
    name: 'Telemetry Frame (.bvpk)',
    shortName: 'Telemetry',
    description: 'Custom binary protocol frame with enum, repeat loop, float32 readings, cstr tag & CRC-32 check.',
    extensions: ['bvpk'],
    source: PACKET_SCHEMA,
  },
  {
    id: 'png',
    name: 'PNG Image (.png)',
    shortName: 'PNG',
    description: 'Dissects PNG signature, IHDR metadata, chunks, and validates every chunk CRC-32.',
    extensions: ['png'],
    source: PNG_SCHEMA,
  },
  {
    id: 'elf64',
    name: 'ELF64 Header (.elf)',
    shortName: 'ELF64',
    description: 'Decodes 64-bit Executable and Linkable Format headers, ISA enum, and entry point.',
    extensions: ['elf', 'so'],
    source: ELF64_SCHEMA,
  },
  {
    id: 'wav',
    name: 'WAVE Audio (.wav)',
    shortName: 'WAV',
    description: 'Parses RIFF container chunks, PCM sample rate, channels, bit depth, and audio data.',
    extensions: ['wav'],
    source: WAV_SCHEMA,
  },
  {
    id: 'bmp',
    name: 'BMP Bitmap (.bmp)',
    shortName: 'BMP',
    description: 'Parses Windows Bitmap file header, BITMAPINFOHEADER dimensions, and pixel buffer.',
    extensions: ['bmp'],
    source: BMP_SCHEMA,
  },
  {
    id: 'zip',
    name: 'ZIP Archive (.zip)',
    shortName: 'ZIP',
    description: 'Parses PKZIP Local File Headers, filenames, compression method, and payloads.',
    extensions: ['zip'],
    source: ZIP_SCHEMA,
  },
];
