import { useState } from 'react';
import { Command, X } from 'lucide-react';

export interface PaletteAction {
  id: string;
  label: string;
  hint?: string;
  run: () => void;
}

interface CommandPaletteProps {
  actions: PaletteAction[];
  onClose: () => void;
  onJumpOffset: (offset: number) => void;
}

export function CommandPalette({ actions, onClose, onJumpOffset }: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  const trimmed = query.trim();
  const hexJumpMatch = trimmed.match(/^(?:0x)?([0-9a-fA-F]+)$/);

  const filtered = actions.filter((a) =>
    a.label.toLowerCase().includes(trimmed.toLowerCase()),
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: 'min(480px, 92vw)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header" style={{ padding: '10px 14px', gap: 8 }}>
          <Command size={15} color="var(--accent)" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Run command or enter hex offset (e.g. 0x20)..."
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontSize: 13,
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter') {
                if (hexJumpMatch) {
                  onJumpOffset(parseInt(hexJumpMatch[1], 16));
                  onClose();
                } else if (filtered[0]) {
                  filtered[0].run();
                  onClose();
                }
              }
            }}
          />
          <button onClick={onClose} style={{ color: 'var(--text-muted)' }}>
            <X size={15} />
          </button>
        </div>

        <div style={{ maxHeight: 320, overflow: 'auto', padding: 6 }}>
          {hexJumpMatch && (
            <button
              className="tree-row"
              style={{ width: '100%', padding: '8px 10px', borderRadius: 5 }}
              onClick={() => {
                onJumpOffset(parseInt(hexJumpMatch[1], 16));
                onClose();
              }}
            >
              <span style={{ color: 'var(--accent)', fontWeight: 600 }}>
                Jump to offset 0x{parseInt(hexJumpMatch[1], 16).toString(16).toUpperCase()}
              </span>
              <span className="tree-val">Enter</span>
            </button>
          )}

          {filtered.map((action) => (
            <button
              key={action.id}
              className="tree-row"
              style={{ width: '100%', padding: '8px 10px', borderRadius: 5 }}
              onClick={() => {
                action.run();
                onClose();
              }}
            >
              <span style={{ color: 'var(--text-primary)' }}>{action.label}</span>
              {action.hint && <span className="tree-val">{action.hint}</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
