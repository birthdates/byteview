import { useState } from 'react';
import { Copy, Download, X, Check } from 'lucide-react';
import {
  exportToCHeader,
  exportToJsonReport,
  type DissectResult,
} from '../../core/index.js';

interface ExportModalProps {
  filename: string;
  data: Uint8Array;
  dissect: DissectResult;
  onClose: () => void;
}

export function ExportModal({ filename, data, dissect, onClose }: ExportModalProps) {
  const [tab, setTab] = useState<'json' | 'c'>('json');
  const [copied, setCopied] = useState(false);

  const preview = tab === 'json' ? exportToJsonReport(dissect) : exportToCHeader(dissect);

  const handleCopy = () => {
    navigator.clipboard?.writeText(preview);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const downloadBlob = (content: BlobPart, outName: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = outName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const baseName = filename.replace(/\.[^.]+$/, '');

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>Export Dissection & Binary</span>
          <button onClick={onClose} style={{ color: 'var(--text-muted)' }}>
            <X size={16} />
          </button>
        </div>

        <div className="subtabs">
          <button
            className={`subtab ${tab === 'json' ? 'active' : ''}`}
            onClick={() => setTab('json')}
          >
            JSON Report
          </button>
          <button
            className={`subtab ${tab === 'c' ? 'active' : ''}`}
            onClick={() => setTab('c')}
          >
            C11 Struct Header (.h)
          </button>
        </div>

        <div className="modal-body">
          <pre className="code-preview">{preview}</pre>

          <div style={{ display: 'flex', gap: 8, marginTop: 14, justifyContent: 'flex-end' }}>
            <button
              className="btn"
              onClick={() =>
                downloadBlob(data.slice().buffer as ArrayBuffer, `${baseName}.patched.bin`, 'application/octet-stream')
              }
            >
              <Download size={13} /> Patched Binary
            </button>
            <button className="btn" onClick={handleCopy}>
              {copied ? <Check size={13} color="var(--green)" /> : <Copy size={13} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              className="btn btn-primary"
              onClick={() =>
                downloadBlob(
                  preview,
                  tab === 'json' ? `${baseName}.report.json` : `${baseName}.h`,
                  tab === 'json' ? 'application/json' : 'text/plain',
                )
              }
            >
              <Download size={13} /> Download {tab === 'json' ? '.json' : '.h'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
