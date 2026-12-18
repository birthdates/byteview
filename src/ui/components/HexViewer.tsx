import { useEffect, useMemo, useRef, useState } from 'react';
import type { ParsedNode, SearchMatch } from '../../core/index.js';
import { COLOR_GROUP_STYLES } from '../utils/colors.js';

interface HexViewerProps {
  data: Uint8Array;
  selectedOffset: number;
  highlightRange: { start: number; length: number } | null;
  leaves: ParsedNode[];
  searchMatches: SearchMatch[];
  onSelectOffset: (offset: number) => void;
  onPatchByte: (offset: number, value: number) => void;
}

const BYTES_PER_ROW = 16;

export function HexViewer({
  data,
  selectedOffset,
  highlightRange,
  leaves,
  searchMatches,
  onSelectOffset,
  onPatchByte,
}: HexViewerProps) {
  const [editingOffset, setEditingOffset] = useState<number | null>(null);
  const [editValue, setEditValue] = useState('');
  const rowRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  // Build fast offset -> leaf style lookup map
  const offsetStyleMap = useMemo(() => {
    const map = new Map<number, ParsedNode>();
    for (const leaf of leaves) {
      const limit = Math.min(data.length, leaf.offset + Math.min(leaf.length, 4096));
      for (let i = leaf.offset; i < limit; i++) {
        map.set(i, leaf);
      }
    }
    return map;
  }, [leaves, data.length]);

  // Build fast offset -> search hit set
  const searchHitSet = useMemo(() => {
    const set = new Set<number>();
    for (const m of searchMatches) {
      for (let i = m.offset; i < m.offset + m.length; i++) {
        set.add(i);
      }
    }
    return set;
  }, [searchMatches]);

  // Scroll selected row into view when jumped from tree/search/strings
  useEffect(() => {
    const rowIdx = Math.floor(selectedOffset / BYTES_PER_ROW);
    const el = rowRefs.current.get(rowIdx);
    if (el) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedOffset]);

  const rowCount = Math.ceil(data.length / BYTES_PER_ROW);
  const visibleRows = Math.min(rowCount, 512);

  const commitEdit = (offset: number) => {
    const parsed = parseInt(editValue.trim(), 16);
    if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 255) {
      onPatchByte(offset, parsed);
    }
    setEditingOffset(null);
  };

  return (
    <div className="hex-container">
      <div className="hex-header">
        <span>OFFSET</span>
        <span>00 01 02 03 04 05 06 07 &nbsp;08 09 0A 0B 0C 0D 0E 0F</span>
        <span>ASCII</span>
      </div>

      {Array.from({ length: visibleRows }, (_, rowIdx) => {
        const baseOffset = rowIdx * BYTES_PER_ROW;
        return (
          <div
            key={rowIdx}
            className="hex-row"
            ref={(el) => {
              if (el) rowRefs.current.set(rowIdx, el);
              else rowRefs.current.delete(rowIdx);
            }}
          >
            <span className="hex-offset">
              {baseOffset.toString(16).toUpperCase().padStart(8, '0')}
            </span>

            <div className="hex-bytes">
              {Array.from({ length: BYTES_PER_ROW }, (_, col) => {
                const off = baseOffset + col;
                if (off >= data.length) {
                  return (
                    <span
                      key={col}
                      className={`hex-byte ${col === 7 ? 'gap' : ''}`}
                      style={{ visibility: 'hidden' }}
                    >
                      00
                    </span>
                  );
                }

                const byte = data[off];
                const isSelected = off === selectedOffset;
                const isInRange =
                  highlightRange !== null &&
                  off >= highlightRange.start &&
                  off < highlightRange.start + highlightRange.length;
                const isSearchHit = searchHitSet.has(off);
                const leaf = offsetStyleMap.get(off);
                const style = leaf ? COLOR_GROUP_STYLES[leaf.colorGroup] : null;

                if (editingOffset === off) {
                  return (
                    <input
                      key={col}
                      autoFocus
                      maxLength={2}
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value.replace(/[^0-9a-fA-F]/g, ''))}
                      onBlur={() => commitEdit(off)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitEdit(off);
                        if (e.key === 'Escape') setEditingOffset(null);
                      }}
                      style={{
                        width: 22,
                        height: 20,
                        textAlign: 'center',
                        background: '#0ea5e9',
                        color: '#06121e',
                        border: 'none',
                        borderRadius: 3,
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 700,
                        fontSize: 12,
                        marginRight: col === 7 ? 7 : 0,
                        outline: 'none',
                      }}
                    />
                  );
                }

                return (
                  <span
                    key={col}
                    title={
                      leaf
                        ? `0x${off.toString(16).toUpperCase()} — ${leaf.name} (${leaf.typeLabel}): ${leaf.displayValue} (double-click to edit)`
                        : `0x${off.toString(16).toUpperCase()} = ${byte} (double-click to edit)`
                    }
                    className={[
                      'hex-byte',
                      col === 7 ? 'gap' : '',
                      byte === 0 ? 'zero' : '',
                      isInRange ? 'in-range' : '',
                      isSearchHit ? 'search-hit' : '',
                      isSelected ? 'selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    style={
                      !isSelected && !isSearchHit && style
                        ? { background: style.bg, color: byte === 0 ? undefined : style.text }
                        : undefined
                    }
                    onClick={() => onSelectOffset(off)}
                    onDoubleClick={() => {
                      onSelectOffset(off);
                      setEditingOffset(off);
                      setEditValue(byte.toString(16).toUpperCase().padStart(2, '0'));
                    }}
                  >
                    {byte.toString(16).toUpperCase().padStart(2, '0')}
                  </span>
                );
              })}
            </div>

            <div className="hex-ascii">
              {Array.from({ length: BYTES_PER_ROW }, (_, col) => {
                const off = baseOffset + col;
                if (off >= data.length) return null;
                const byte = data[off];
                const isPrintable = byte >= 32 && byte <= 126;
                const isSelected = off === selectedOffset;
                return (
                  <span
                    key={col}
                    className={[
                      'ascii-char',
                      !isPrintable ? 'nonprint' : '',
                      isSelected ? 'selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => onSelectOffset(off)}
                  >
                    {isPrintable ? String.fromCharCode(byte) : '.'}
                  </span>
                );
              })}
            </div>
          </div>
        );
      })}

      {rowCount > visibleRows && (
        <div style={{ padding: '12px 8px', color: 'var(--text-muted)', fontSize: 11.5 }}>
          Showing first {visibleRows * BYTES_PER_ROW} of {data.length} bytes for interactive view. Use Search or CLI for full-file inspection.
        </div>
      )}
    </div>
  );
}
