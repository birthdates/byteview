import { AlertCircle, CheckCircle2, RotateCcw } from 'lucide-react';
import { BUILTIN_SCHEMAS, type DissectResult } from '../../core/index.js';

interface SchemaEditorProps {
  source: string;
  activeSchemaId: string;
  dissect: DissectResult;
  onChangeSource: (next: string) => void;
  onLoadTemplate: (schemaId: string) => void;
}

export function SchemaEditor({
  source,
  activeSchemaId,
  dissect,
  onChangeSource,
  onLoadTemplate,
}: SchemaEditorProps) {
  const hasErrors = dissect.errors.length > 0;

  return (
    <div className="editor-wrap">
      <div
        className="panel-header"
        style={{ height: 42, background: 'var(--bg-panel)', justifyContent: 'space-between' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ color: 'var(--text-primary)' }}>.bdef Schema Studio</span>
          <select
            className="search-mode"
            value={activeSchemaId}
            onChange={(e) => onLoadTemplate(e.target.value)}
          >
            {BUILTIN_SCHEMAS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <button
          className="btn"
          style={{ padding: '4px 9px', fontSize: 11 }}
          onClick={() => onLoadTemplate(activeSchemaId)}
        >
          <RotateCcw size={12} /> Reset Template
        </button>
      </div>

      <textarea
        className="schema-textarea"
        spellCheck={false}
        value={source}
        onChange={(e) => onChangeSource(e.target.value)}
        placeholder="// Write your .bdef binary structure schema here..."
      />

      <div
        className="diag-bar"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          color: hasErrors ? 'var(--rose)' : 'var(--green)',
        }}
      >
        {hasErrors ? (
          <>
            <AlertCircle size={14} />
            <span>{dissect.errors[0]}</span>
          </>
        ) : (
          <>
            <CheckCircle2 size={14} />
            <span>
              Compiled cleanly — parsed {dissect.bytesCovered} / {dissect.totalBytes} bytes (
              {dissect.assertions.filter((a) => a.passed).length}/{dissect.assertions.length} assertions passed)
            </span>
          </>
        )}
      </div>
    </div>
  );
}
