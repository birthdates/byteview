import { useMemo } from 'react';
import {
  analyzeBytes,
  computeEntropyProfile,
  extractStrings,
} from '../../core/index.js';
import { entropyColor } from '../utils/colors.js';

interface EntropyPanelProps {
  data: Uint8Array;
  onJumpToOffset: (offset: number) => void;
}

export function EntropyPanel({ data, onJumpToOffset }: EntropyPanelProps) {
  const stats = useMemo(() => analyzeBytes(data), [data]);
  const profile = useMemo(() => computeEntropyProfile(data, 64), [data]);
  const strings = useMemo(() => extractStrings(data, 4), [data]);
  const maxHist = Math.max(1, ...stats.histogram);

  const pct = (n: number) =>
    stats.size > 0 ? `${((n / stats.size) * 100).toFixed(1)}%` : '0.0%';

  return (
    <div className="viz-scroll">
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Shannon Entropy</div>
          <div className="stat-value" style={{ color: entropyColor(stats.entropy) }}>
            {stats.entropy.toFixed(3)}
          </div>
          <div className="stat-sub">of 8.000 bits/byte</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Unique Bytes</div>
          <div className="stat-value">{stats.uniqueBytes}</div>
          <div className="stat-sub">of 256 possible values</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Printable ASCII</div>
          <div className="stat-value" style={{ color: 'var(--green)' }}>
            {pct(stats.printableBytes)}
          </div>
          <div className="stat-sub">{stats.printableBytes} bytes</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Chi-Square Score</div>
          <div className="stat-value" style={{ color: 'var(--violet)' }}>
            {stats.chiSquare.toFixed(0)}
          </div>
          <div className="stat-sub">{stats.assessment}</div>
        </div>
      </div>

      {/* Interactive Entropy Heatmap Strip */}
      <div className="card">
        <div className="card-title">
          <span>Entropy Heatmap Strip</span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 400 }}>
            Click any block to jump to its offset in Hex View
          </span>
        </div>
        <div className="heatmap-strip">
          {profile.map((w) => (
            <div
              key={w.offset}
              className="heatmap-cell"
              style={{ background: entropyColor(w.entropy) }}
              title={`0x${w.offset.toString(16).toUpperCase().padStart(4, '0')} (${w.length}B) — Entropy: ${w.entropy.toFixed(2)} (${w.classification})`}
              onClick={() => onJumpToOffset(w.offset)}
            />
          ))}
        </div>
      </div>

      {/* Entropy Curve SVG */}
      <div className="card">
        <div className="card-title">
          <span>Entropy Curve (Windowed)</span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
            0.0 → 8.0 bits/byte
          </span>
        </div>
        <svg viewBox="0 0 640 150" style={{ width: '100%', height: 150, display: 'block' }}>
          {[2, 4, 6, 8].map((level) => {
            const y = 135 - (level / 8) * 120;
            return (
              <g key={level}>
                <line x1={30} y1={y} x2={630} y2={y} stroke="#1e2838" strokeDasharray="3 3" />
                <text x={8} y={y + 4} fill="#5d6f89" fontSize={10} fontFamily="JetBrains Mono">
                  {level}.0
                </text>
              </g>
            );
          })}

          {profile.length > 1 && (
            <>
              <polygon
                fill="rgba(56, 189, 248, 0.14)"
                points={[
                  `30,135`,
                  ...profile.map((w, i) => {
                    const x = 30 + (i / (profile.length - 1)) * 600;
                    const y = 135 - (w.entropy / 8) * 120;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  }),
                  `630,135`,
                ].join(' ')}
              />
              <polyline
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2"
                points={profile
                  .map((w, i) => {
                    const x = 30 + (i / (profile.length - 1)) * 600;
                    const y = 135 - (w.entropy / 8) * 120;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
              />
            </>
          )}
        </svg>
      </div>

      {/* 256-Byte Frequency Histogram */}
      <div className="card">
        <div className="card-title">
          <span>Byte Frequency Histogram (0x00 – 0xFF)</span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
            max bin = {maxHist}
          </span>
        </div>
        <svg viewBox="0 0 512 110" style={{ width: '100%', height: 110, display: 'block' }}>
          {stats.histogram.map((count, byte) => {
            const h = (count / maxHist) * 92;
            const color =
              byte === 0
                ? '#64748b'
                : byte >= 32 && byte <= 126
                  ? '#10b981'
                  : byte > 127
                    ? '#a78bfa'
                    : '#0ea5e9';
            return (
              <rect
                key={byte}
                x={byte * 2}
                y={96 - h}
                width={1.6}
                height={Math.max(h, count > 0 ? 1.5 : 0)}
                fill={color}
                opacity={0.9}
              >
                <title>{`0x${byte.toString(16).toUpperCase().padStart(2, '0')}: ${count} occurrence(s)`}</title>
              </rect>
            );
          })}
          <text x={0} y={108} fill="#5d6f89" fontSize={9} fontFamily="JetBrains Mono">0x00</text>
          <text x={244} y={108} fill="#5d6f89" fontSize={9} fontFamily="JetBrains Mono">0x80</text>
          <text x={486} y={108} fill="#5d6f89" fontSize={9} fontFamily="JetBrains Mono">0xFF</text>
        </svg>
      </div>

      {/* Extracted Strings Preview */}
      <div className="card">
        <div className="card-title">
          <span>Extracted Printable Strings ({strings.length})</span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>min length 4</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {strings.length === 0 ? (
            <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>No printable ASCII strings found.</span>
          ) : (
            strings.slice(0, 24).map((s) => (
              <button
                key={`${s.offset}-${s.value}`}
                onClick={() => onJumpToOffset(s.offset)}
                className="btn"
                style={{ fontFamily: 'var(--font-mono)', fontSize: 11, padding: '4px 8px' }}
              >
                <span style={{ color: 'var(--text-muted)' }}>
                  0x{s.offset.toString(16).toUpperCase().padStart(4, '0')}
                </span>
                <span style={{ color: 'var(--green)' }}>{s.value}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
