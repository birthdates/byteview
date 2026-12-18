import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Binary,
  Code2,
  Command,
  Download,
  GitCompare,
  Layers,
  Search,
  Type,
  Upload,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  analyzeBytes,
  detectSignatures,
  dissectBinary,
  generateBuiltinSamples,
  generatePatchedTelemetrySample,
  getSchemaById,
  searchBinary,
  type Endianness,
  type ParsedNode,
  type SearchMode,
} from '../core/index.js';
import { HexViewer } from './components/HexViewer';
import { StructTree } from './components/StructTree';
import { DataInspector } from './components/DataInspector';
import { EntropyPanel } from './components/EntropyPanel';
import { StringsPanel } from './components/StringsPanel';
import { DiffView } from './components/DiffView';
import { SchemaEditor } from './components/SchemaEditor';
import { ExportModal } from './components/ExportModal';
import { CommandPalette, type PaletteAction } from './components/CommandPalette';

type MainView = 'hex' | 'entropy' | 'diff' | 'schema';
type LeftTab = 'struct' | 'strings';

export default function App() {
  const builtinSamples = useMemo(() => generateBuiltinSamples(), []);
  const params = useMemo(() => new URLSearchParams(window.location.search), []);

  const initialSample = useMemo(() => {
    const requested = params.get('sample');
    return builtinSamples.find((s) => s.id === requested) ?? builtinSamples[0];
  }, [builtinSamples, params]);

  const initialView = (params.get('view') as MainView) || 'hex';

  const [sampleId, setSampleId] = useState<string>(initialSample.id);
  const [filename, setFilename] = useState<string>(initialSample.filename);
  const [data, setData] = useState<Uint8Array>(() => initialSample.data.slice());
  const [baselineData, setBaselineData] = useState<Uint8Array>(() =>
    initialSample.id === 'telemetry'
      ? generatePatchedTelemetrySample()
      : initialSample.data.slice(),
  );
  const [baselineName, setBaselineName] = useState<string>(
    initialSample.id === 'telemetry' ? 'telemetry.v3-alert.bvpk' : `${initialSample.filename} (original)`,
  );

  const [activeSchemaId, setActiveSchemaId] = useState<string>(initialSample.schemaId);
  const [schemaSource, setSchemaSource] = useState<string>(
    () => getSchemaById(initialSample.schemaId)?.source ?? '',
  );

  const [mainView, setMainView] = useState<MainView>(
    ['hex', 'entropy', 'diff', 'schema'].includes(initialView) ? initialView : 'hex',
  );
  const [leftTab, setLeftTab] = useState<LeftTab>('struct');
  const [selectedOffset, setSelectedOffset] = useState<number>(0);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [highlightRange, setHighlightRange] = useState<{ start: number; length: number } | null>(null);
  const [endian, setEndian] = useState<Endianness>('be');

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchMode, setSearchMode] = useState<SearchMode>('hex');
  const [activeMatchIdx, setActiveMatchIdx] = useState<number>(0);

  const [showExport, setShowExport] = useState<boolean>(false);
  const [showPalette, setShowPalette] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [modifiedCount, setModifiedCount] = useState<number>(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const signatures = useMemo(() => detectSignatures(data), [data]);
  const stats = useMemo(() => analyzeBytes(data), [data]);
  const dissect = useMemo(
    () => dissectBinary(data, schemaSource),
    [data, schemaSource],
  );
  const searchResult = useMemo(
    () => searchBinary(data, searchQuery, searchMode, { caseInsensitive: true }),
    [data, searchQuery, searchMode],
  );

  useEffect(() => {
    setEndian(dissect.endian);
  }, [dissect.endian]);

  const loadSample = useCallback(
    (id: string) => {
      const sample = builtinSamples.find((s) => s.id === id);
      if (!sample) return;
      setSampleId(sample.id);
      setFilename(sample.filename);
      setData(sample.data.slice());
      if (sample.id === 'telemetry') {
        setBaselineData(generatePatchedTelemetrySample());
        setBaselineName('telemetry.v3-alert.bvpk');
      } else {
        setBaselineData(sample.data.slice());
        setBaselineName(`${sample.filename} (original)`);
      }
      setActiveSchemaId(sample.schemaId);
      setSchemaSource(getSchemaById(sample.schemaId)?.source ?? '');
      setSelectedOffset(0);
      setSelectedNodeId(null);
      setHighlightRange(null);
      setModifiedCount(0);
    },
    [builtinSamples],
  );

  const loadLocalFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (!(reader.result instanceof ArrayBuffer)) return;
      const bytes = new Uint8Array(reader.result);
      setSampleId('local');
      setFilename(file.name);
      setData(bytes);
      setBaselineData(bytes.slice());
      setBaselineName(`${file.name} (original)`);
      setSelectedOffset(0);
      setSelectedNodeId(null);
      setHighlightRange(null);
      setModifiedCount(0);

      const detected = detectSignatures(bytes);
      if (detected[0]?.signature.schemaId) {
        const sId = detected[0].signature.schemaId;
        setActiveSchemaId(sId);
        setSchemaSource(getSchemaById(sId)?.source ?? '');
      }
    };
    reader.readAsArrayBuffer(file);
  }, []);

  const handlePatchByte = useCallback((offset: number, value: number) => {
    setData((prev) => {
      if (offset < 0 || offset >= prev.length) return prev;
      const next = prev.slice();
      next[offset] = value & 0xff;
      return next;
    });
    setModifiedCount((c) => c + 1);
  }, []);

  const handleFlipBit = useCallback((offset: number, bitIndex: number) => {
    setData((prev) => {
      if (offset < 0 || offset >= prev.length) return prev;
      const next = prev.slice();
      next[offset] = prev[offset] ^ (1 << bitIndex);
      return next;
    });
    setModifiedCount((c) => c + 1);
  }, []);

  const handleSelectNode = useCallback((node: ParsedNode) => {
    setSelectedNodeId(node.id);
    setSelectedOffset(node.offset);
    setHighlightRange(node.length > 0 ? { start: node.offset, length: node.length } : null);
    setMainView((v) => (v === 'entropy' || v === 'diff' ? 'hex' : v));
  }, []);

  const jumpToOffset = useCallback(
    (offset: number) => {
      const clamped = Math.max(0, Math.min(offset, Math.max(0, data.length - 1)));
      setSelectedOffset(clamped);
      setHighlightRange({ start: clamped, length: 1 });
      setMainView('hex');
    },
    [data.length],
  );

  const jumpSearchMatch = useCallback(
    (delta: number) => {
      const total = searchResult.matches.length;
      if (total === 0) return;
      const nextIdx = (activeMatchIdx + delta + total) % total;
      setActiveMatchIdx(nextIdx);
      const match = searchResult.matches[nextIdx];
      setSelectedOffset(match.offset);
      setHighlightRange({ start: match.offset, length: match.length });
    },
    [searchResult.matches, activeMatchIdx],
  );

  useEffect(() => {
    setActiveMatchIdx(0);
    if (searchResult.matches.length > 0 && searchQuery.trim()) {
      const first = searchResult.matches[0];
      setSelectedOffset(first.offset);
      setHighlightRange({ start: first.offset, length: first.length });
    }
  }, [searchResult.matches.length, searchQuery]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowPalette((prev) => !prev);
      } else if (e.key === 'Escape') {
        setShowPalette(false);
        setShowExport(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const paletteActions: PaletteAction[] = useMemo(
    () => [
      { id: 'view-hex', label: 'Switch to Hex & Struct View', hint: 'View', run: () => setMainView('hex') },
      { id: 'view-entropy', label: 'Switch to Entropy & Histogram', hint: 'Analyze', run: () => setMainView('entropy') },
      { id: 'view-diff', label: 'Switch to Binary Diff', hint: 'Compare', run: () => setMainView('diff') },
      { id: 'view-schema', label: 'Open .bdef Schema Studio', hint: 'Editor', run: () => setMainView('schema') },
      { id: 'export', label: 'Export JSON Report / C Header / Binary', hint: 'Export', run: () => setShowExport(true) },
      ...builtinSamples.map((s) => ({
        id: `sample-${s.id}`,
        label: `Load sample: ${s.name}`,
        hint: s.schemaId.toUpperCase(),
        run: () => loadSample(s.id),
      })),
    ],
    [builtinSamples, loadSample],
  );

  const coveragePct =
    dissect.totalBytes > 0 ? Math.round((dissect.bytesCovered / dissect.totalBytes) * 100) : 0;

  return (
    <div
      className="app-shell"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) loadLocalFile(file);
      }}
    >
      {isDragging && (
        <div className="drop-overlay">
          <Upload size={32} />
          <span>Drop any binary file to inspect locally in ByteView</span>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <Binary size={16} />
          </div>
          <span>ByteView</span>
          <span className="brand-tag">v1.0</span>
        </div>

        <nav className="topbar-center">
          {[
            { id: 'hex' as MainView, label: 'Hex & Struct', icon: Layers },
            { id: 'entropy' as MainView, label: 'Entropy', icon: Activity },
            { id: 'diff' as MainView, label: 'Binary Diff', icon: GitCompare },
            { id: 'schema' as MainView, label: 'Schema Studio', icon: Code2 },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`tab-btn ${mainView === id ? 'active' : ''}`}
              onClick={() => setMainView(id)}
            >
              <Icon size={13} />
              {label}
            </button>
          ))}
        </nav>

        <div className="topbar-actions">
          <select
            className="sample-select"
            value={sampleId}
            onChange={(e) => loadSample(e.target.value)}
            title="Switch built-in binary sample"
          >
            {builtinSamples.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
            {sampleId === 'local' && <option value="local">{filename}</option>}
          </select>

          <input
            ref={fileInputRef}
            type="file"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) loadLocalFile(file);
            }}
          />

          <button className="btn" onClick={() => fileInputRef.current?.click()}>
            <Upload size={13} /> Open
          </button>

          <button
            className="btn btn-icon"
            onClick={() => setShowPalette(true)}
            title="Command Palette (⌘K)"
          >
            <Command size={13} />
            <span className="kbd">⌘K</span>
          </button>

          <button className="btn btn-primary" onClick={() => setShowExport(true)}>
            <Download size={13} /> Export
          </button>
        </div>
      </header>

      {/* Main 3-column IDE Workspace */}
      <main className="workspace">
        {/* Left Panel: Structure Tree / Strings */}
        <aside className="panel panel-left">
          <div className="subtabs">
            <button
              className={`subtab ${leftTab === 'struct' ? 'active' : ''}`}
              onClick={() => setLeftTab('struct')}
            >
              <Layers size={12} /> Structure
            </button>
            <button
              className={`subtab ${leftTab === 'strings' ? 'active' : ''}`}
              onClick={() => setLeftTab('strings')}
            >
              <Type size={12} /> Strings
            </button>
          </div>

          {leftTab === 'struct' ? (
            <StructTree
              result={dissect}
              selectedNodeId={selectedNodeId}
              onSelectNode={handleSelectNode}
            />
          ) : (
            <StringsPanel data={data} onJumpToOffset={jumpToOffset} />
          )}
        </aside>

        {/* Center Workbench */}
        <section className="center-pane">
          {mainView === 'hex' && (
            <>
              <div className="search-strip">
                <div className="search-input-wrap">
                  <Search size={13} color="var(--text-muted)" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      searchMode === 'hex'
                        ? 'Search hex pattern (e.g. 42 56 ?? 4B)...'
                        : searchMode === 'ascii'
                          ? 'Search ASCII text...'
                          : 'Search uint32 (decimal or 0x...)...'
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') jumpSearchMatch(e.shiftKey ? -1 : 1);
                    }}
                  />
                </div>
                <select
                  className="search-mode"
                  value={searchMode}
                  onChange={(e) => setSearchMode(e.target.value as SearchMode)}
                >
                  <option value="hex">HEX</option>
                  <option value="ascii">ASCII</option>
                  <option value="uint32le">U32 LE</option>
                  <option value="uint32be">U32 BE</option>
                </select>
                {searchQuery.trim() && (
                  <>
                    <span
                      className="match-badge"
                      style={{ color: searchResult.error ? 'var(--rose)' : undefined }}
                    >
                      {searchResult.error
                        ? 'Invalid'
                        : searchResult.matches.length === 0
                          ? '0 matches'
                          : `${activeMatchIdx + 1}/${searchResult.matches.length}`}
                    </span>
                    <button
                      className="btn btn-icon"
                      onClick={() => jumpSearchMatch(-1)}
                      disabled={searchResult.matches.length === 0}
                    >
                      <ChevronLeft size={13} />
                    </button>
                    <button
                      className="btn btn-icon"
                      onClick={() => jumpSearchMatch(1)}
                      disabled={searchResult.matches.length === 0}
                    >
                      <ChevronRight size={13} />
                    </button>
                  </>
                )}
              </div>

              <HexViewer
                data={data}
                selectedOffset={selectedOffset}
                highlightRange={highlightRange}
                leaves={dissect.nodes}
                searchMatches={searchResult.matches}
                onSelectOffset={(off) => {
                  setSelectedOffset(off);
                  setHighlightRange({ start: off, length: 1 });
                }}
                onPatchByte={handlePatchByte}
              />
            </>
          )}

          {mainView === 'entropy' && (
            <EntropyPanel data={data} onJumpToOffset={jumpToOffset} />
          )}

          {mainView === 'diff' && (
            <DiffView
              leftName={filename}
              leftData={data}
              rightName={baselineName}
              rightData={baselineData}
              onSelectOffset={jumpToOffset}
            />
          )}

          {mainView === 'schema' && (
            <SchemaEditor
              source={schemaSource}
              activeSchemaId={activeSchemaId}
              dissect={dissect}
              onChangeSource={setSchemaSource}
              onLoadTemplate={(id) => {
                setActiveSchemaId(id);
                setSchemaSource(getSchemaById(id)?.source ?? '');
              }}
            />
          )}
        </section>

        {/* Right Panel: Data Inspector & Bitfield Editor */}
        <aside className="panel panel-right">
          <div className="panel-header">
            <span>Data Inspector</span>
            {modifiedCount > 0 && (
              <span style={{ color: 'var(--amber)', fontSize: 10 }}>
                {modifiedCount} PATCH{modifiedCount === 1 ? '' : 'ES'}
              </span>
            )}
          </div>
          <DataInspector
            data={data}
            offset={selectedOffset}
            endian={endian}
            signature={signatures[0] ?? null}
            onChangeEndian={setEndian}
            onFlipBit={handleFlipBit}
          />
        </aside>
      </main>

      {/* Bottom Status Bar */}
      <footer className="statusbar">
        <div className="status-group">
          <span>
            <span className="status-dot" />
            {filename}
          </span>
          <span>{data.length} bytes</span>
          <span>{signatures[0]?.signature.name ?? 'Raw Binary'}</span>
        </div>
        <div className="status-group">
          <span>Offset: 0x{selectedOffset.toString(16).toUpperCase().padStart(4, '0')}</span>
          <span>Entropy: {stats.entropy.toFixed(2)} b/B</span>
          <span>Coverage: {coveragePct}%</span>
          <span>GPL-3.0</span>
        </div>
      </footer>

      {showExport && (
        <ExportModal
          filename={filename}
          data={data}
          dissect={dissect}
          onClose={() => setShowExport(false)}
        />
      )}

      {showPalette && (
        <CommandPalette
          actions={paletteActions}
          onClose={() => setShowPalette(false)}
          onJumpOffset={jumpToOffset}
        />
      )}
    </div>
  );
}
