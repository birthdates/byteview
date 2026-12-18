import {
  computeChecksums,
  inspectOffset,
  type Endianness,
  type SignatureMatch,
} from '../../core/index.js';

interface DataInspectorProps {
  data: Uint8Array;
  offset: number;
  endian: Endianness;
  signature: SignatureMatch | null;
  onChangeEndian: (endian: Endianness) => void;
  onFlipBit: (offset: number, bitIndex: number) => void;
}

export function DataInspector({
  data,
  offset,
  endian,
  signature,
  onChangeEndian,
  onFlipBit,
}: DataInspectorProps) {
  const values = inspectOffset(data, offset, endian);
  const checksums = computeChecksums(data);
  const currentByte = data[offset] ?? 0;

  return (
    <div className="panel-body">
      {/* Offset Header + Endianness Toggle */}
      <div className="inspector-section">
        <div className="inspector-title">
          <span>Cursor @ 0x{values.offset.toString(16).toUpperCase().padStart(4, '0')}</span>
          <div
            style={{
              display: 'inline-flex',
              border: '1px solid var(--border-strong)',
              borderRadius: 4,
              overflow: 'hidden',
            }}
          >
            {(['le', 'be'] as Endianness[]).map((mode) => (
              <button
                key={mode}
                onClick={() => onChangeEndian(mode)}
                style={{
                  padding: '2px 7px',
                  fontSize: 10,
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 600,
                  background: endian === mode ? 'var(--accent)' : 'var(--bg-root)',
                  color: endian === mode ? '#06121e' : 'var(--text-muted)',
                }}
              >
                {mode.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="inspector-row">
          <span className="inspector-label">Hex / Dec</span>
          <span className="inspector-value" style={{ color: 'var(--accent)' }}>
            0x{values.hex} ({values.u8 ?? '--'})
          </span>
        </div>
        <div className="inspector-row">
          <span className="inspector-label">ASCII</span>
          <span className="inspector-value" style={{ color: 'var(--green)' }}>
            {values.ascii}
          </span>
        </div>
      </div>

      {/* Interactive 8-bit Matrix */}
      <div className="inspector-section">
        <div className="inspector-title">
          <span>Bitfield Editor</span>
          <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
            0b{values.binary}
          </span>
        </div>
        <div className="bit-matrix">
          {[7, 6, 5, 4, 3, 2, 1, 0].map((bit) => {
            const isSet = ((currentByte >>> bit) & 1) === 1;
            return (
              <button
                key={bit}
                className={`bit-btn ${isSet ? 'on' : ''}`}
                title={`Click to flip bit ${bit} (mask 0x${(1 << bit).toString(16).toUpperCase().padStart(2, '0')})`}
                onClick={() => onFlipBit(offset, bit)}
              >
                <span>{isSet ? '1' : '0'}</span>
                <span className="bit-idx">{bit}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Primitive Decodings */}
      <div className="inspector-section">
        <div className="inspector-title">
          <span>Primitives ({endian.toUpperCase()})</span>
        </div>
        {[
          ['int8', values.i8],
          ['uint16', values.u16],
          ['int16', values.i16],
          ['uint32', values.u32],
          ['int32', values.i32],
          ['float32', values.f32],
          ['float64', values.f64],
          ['uint64', values.u64],
          ['IPv4', values.ipv4],
          ['Unix UTC', values.unixTime],
        ].map(([label, val]) => (
          <div className="inspector-row" key={label as string}>
            <span className="inspector-label">{label}</span>
            <span
              className="inspector-value"
              style={{
                maxWidth: 165,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
              title={val !== null ? String(val) : 'EOF'}
            >
              {val !== null ? String(val) : '—'}
            </span>
          </div>
        ))}
      </div>

      {/* Format Signature */}
      <div className="inspector-section">
        <div className="inspector-title">
          <span>Magic Signature</span>
        </div>
        {signature ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <div style={{ fontWeight: 600, color: 'var(--green)' }}>
              {signature.signature.name}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
              {signature.signature.mimeType} · {signature.confidence} confidence
            </div>
          </div>
        ) : (
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
            No known magic signature matched.
          </div>
        )}
      </div>

      {/* Checksums */}
      <div className="inspector-section">
        <div className="inspector-title">
          <span>File Checksums</span>
        </div>
        <div className="inspector-row">
          <span className="inspector-label">CRC-32</span>
          <span className="inspector-value">{checksums.crc32}</span>
        </div>
        <div className="inspector-row">
          <span className="inspector-label">Adler-32</span>
          <span className="inspector-value">{checksums.adler32}</span>
        </div>
        <div className="inspector-row">
          <span className="inspector-label">FNV-1a</span>
          <span className="inspector-value">{checksums.fnv1a32}</span>
        </div>
      </div>
    </div>
  );
}
