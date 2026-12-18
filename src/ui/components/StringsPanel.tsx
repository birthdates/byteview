import { useMemo, useState } from 'react';
import { extractStrings } from '../../core/index.js';

interface StringsPanelProps {
  data: Uint8Array;
  onJumpToOffset: (offset: number) => void;
}

export function StringsPanel({ data, onJumpToOffset }: StringsPanelProps) {
  const [minLen, setMinLen] = useState(4);
  const [filter, setFilter] = useState('');

  const strings = useMemo(() => extractStrings(data, minLen, true), [data, minLen]);
  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return strings;
    return strings.filter((s) => s.value.toLowerCase().includes(q));
  }, [strings, filter]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div
        style={{
          padding: 8,
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          gap: 6,
          alignItems: 'center',
        }}
      >
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter strings..."
          style={{
            flex: 1,
            background: 'var(--bg-root)',
            border: '1px solid var(--border-strong)',
            borderRadius: 5,
            padding: '4px 8px',
            fontFamily: 'var(--font-mono)',
            fontSize: 11.5,
            outline: 'none',
          }}
        />
        <select
          value={minLen}
          onChange={(e) => setMinLen(Number(e.target.value))}
          className="search-mode"
          title="Minimum string length"
        >
          <option value={3}>≥3</option>
          <option value={4}>≥4</option>
          <option value={6}>≥6</option>
          <option value={8}>≥8</option>
        </select>
      </div>

      <div className="panel-body">
        {filtered.length === 0 ? (
          <div style={{ padding: 14, color: 'var(--text-muted)', fontSize: 12 }}>
            No matching strings found.
          </div>
        ) : (
          filtered.map((s) => (
            <div
              key={`${s.offset}-${s.encoding}`}
              className="tree-row"
              style={{ paddingLeft: 10, paddingRight: 10 }}
              onClick={() => onJumpToOffset(s.offset)}
            >
              <span style={{ color: 'var(--text-muted)', fontSize: 10.5 }}>
                0x{s.offset.toString(16).toUpperCase().padStart(4, '0')}
              </span>
              <span
                style={{
                  color: s.encoding === 'ascii' ? 'var(--green)' : 'var(--violet)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
                title={s.value}
              >
                {s.value}
              </span>
              <span className="tree-val" style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>
                {s.encoding}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
