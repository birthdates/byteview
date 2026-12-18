import { useMemo } from 'react';
import { diffBinary } from '../../core/index.js';

interface DiffViewProps {
  leftName: string;
  leftData: Uint8Array;
  rightName: string;
  rightData: Uint8Array;
  onSelectOffset: (offset: number) => void;
}

export function DiffView({
  leftName,
  leftData,
  rightName,
  rightData,
  onSelectOffset,
}: DiffViewProps) {
  const diff = useMemo(() => diffBinary(leftData, rightData), [leftData, rightData]);
  const maxLen = Math.max(leftData.length, rightData.length);
  const rows = Math.min(Math.ceil(maxLen / 16), 256);

  return (
    <div className="viz-scroll" style={{ gap: 12 }}>
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Similarity</div>
          <div className="stat-value" style={{ color: 'var(--accent)' }}>
            {(diff.similarity * 100).toFixed(1)}%
          </div>
          <div className="stat-sub">{diff.equalBytes} identical bytes</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Modified</div>
          <div className="stat-value" style={{ color: 'var(--rose)' }}>
            {diff.modifiedBytes}
          </div>
          <div className="stat-sub">bytes differ in place</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Added</div>
          <div className="stat-value" style={{ color: 'var(--green)' }}>
            {diff.addedBytes}
          </div>
          <div className="stat-sub">trailing bytes in target</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Diff Regions</div>
          <div className="stat-value" style={{ color: 'var(--amber)' }}>
            {diff.regions.filter((r) => r.kind !== 'equal').length}
          </div>
          <div className="stat-sub">contiguous change blocks</div>
        </div>
      </div>

      {/* Changed Region Chips */}
      <div className="card" style={{ padding: '10px 14px' }}>
        <div className="card-title" style={{ marginBottom: 8 }}>
          <span>Changed Regions</span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 400 }}>
            Click a region to jump to offset
          </span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {diff.regions.filter((r) => r.kind !== 'equal').length === 0 ? (
            <span style={{ color: 'var(--green)', fontSize: 12 }}>
              Buffers are byte-for-byte identical.
            </span>
          ) : (
            diff.regions
              .filter((r) => r.kind !== 'equal')
              .slice(0, 20)
              .map((r) => (
                <button
                  key={`${r.kind}-${r.offset}`}
                  onClick={() => onSelectOffset(r.offset)}
                  className="btn"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 11,
                    padding: '3px 8px',
                    borderColor: r.kind === 'modified' ? 'rgba(244,63,94,0.5)' : 'rgba(16,185,129,0.5)',
                  }}
                >
                  <span>0x{r.offset.toString(16).toUpperCase().padStart(4, '0')}</span>
                  <span style={{ color: r.kind === 'modified' ? 'var(--rose)' : 'var(--green)' }}>
                    {r.kind.toUpperCase()} ({r.length}B)
                  </span>
                </button>
              ))
          )}
        </div>
      </div>

      {/* Side-by-side Diff Grid */}
      <div className="diff-grid">
        {[
          { title: `Baseline — ${leftName} (${leftData.length}B)`, data: leftData, other: rightData },
          { title: `Patched / Target — ${rightName} (${rightData.length}B)`, data: rightData, other: leftData },
        ].map((side) => (
          <div className="diff-pane" key={side.title}>
            <div className="panel-header">
              <span>{side.title}</span>
            </div>
            <div className="diff-bytes">
              {Array.from({ length: rows }, (_, rowIdx) => {
                const base = rowIdx * 16;
                return (
                  <div className="diff-line" key={rowIdx}>
                    <span className="hex-offset" style={{ width: 54 }}>
                      {base.toString(16).toUpperCase().padStart(6, '0')}
                    </span>
                    <div style={{ display: 'flex', gap: 3 }}>
                      {Array.from({ length: 16 }, (_, col) => {
                        const off = base + col;
                        if (off >= maxLen) return null;
                        const a = side.data[off];
                        const b = side.other[off];
                        const isAdded = a !== undefined && b === undefined;
                        const isMod = a !== undefined && b !== undefined && a !== b;
                        return (
                          <span
                            key={col}
                            className={`diff-cell ${isMod ? 'modified' : isAdded ? 'added' : ''}`}
                            style={{
                              cursor: 'pointer',
                              marginRight: col === 7 ? 6 : 0,
                              color: a === undefined ? '#334155' : undefined,
                            }}
                            onClick={() => onSelectOffset(off)}
                          >
                            {a !== undefined ? a.toString(16).toUpperCase().padStart(2, '0') : '--'}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
