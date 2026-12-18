import { useState } from 'react';
import { ChevronDown, ChevronRight, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { DissectResult, ParsedNode } from '../../core/index.js';
import { COLOR_GROUP_STYLES } from '../utils/colors.js';

interface StructTreeProps {
  result: DissectResult;
  selectedNodeId: string | null;
  onSelectNode: (node: ParsedNode) => void;
}

function TreeNode({
  node,
  depth,
  selectedNodeId,
  onSelectNode,
}: {
  node: ParsedNode;
  depth: number;
  selectedNodeId: string | null;
  onSelectNode: (node: ParsedNode) => void;
}) {
  const hasChildren = Boolean(node.children && node.children.length > 0);
  const [expanded, setExpanded] = useState(depth < 2);
  const isSelected = node.id === selectedNodeId;
  const colors = COLOR_GROUP_STYLES[node.colorGroup];

  return (
    <div>
      <div
        className={`tree-row ${isSelected ? 'selected' : ''}`}
        style={{ paddingLeft: 10 + depth * 14 }}
        onClick={() => {
          onSelectNode(node);
          if (hasChildren && isSelected) setExpanded((e) => !e);
        }}
      >
        <span
          style={{ width: 14, display: 'inline-flex', alignItems: 'center', color: 'var(--text-muted)' }}
          onClick={(e) => {
            if (!hasChildren) return;
            e.stopPropagation();
            setExpanded((prev) => !prev);
          }}
        >
          {hasChildren ? (expanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />) : null}
        </span>

        {node.kind === 'assertion' ? (
          node.error ? (
            <AlertTriangle size={12} color="var(--rose)" />
          ) : (
            <CheckCircle2 size={12} color="var(--green)" />
          )
        ) : (
          <span className="tree-dot" style={{ background: colors.badge }} />
        )}

        <span className="tree-name">{node.name}</span>
        <span className="tree-type">{node.typeLabel}</span>
        <span
          className="tree-val"
          title={node.displayValue}
          style={node.error ? { color: 'var(--rose)' } : undefined}
        >
          {node.displayValue}
        </span>
      </div>

      {hasChildren && expanded && (
        <div>
          {node.children!.map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedNodeId={selectedNodeId}
              onSelectNode={onSelectNode}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function StructTree({ result, selectedNodeId, onSelectNode }: StructTreeProps) {
  const coveragePct =
    result.totalBytes > 0
      ? Math.min(100, Math.round((result.bytesCovered / result.totalBytes) * 100))
      : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="coverage-bar">
        <div className="coverage-meta">
          <span>{result.schemaTitle}</span>
          <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
            {coveragePct}% ({result.bytesCovered}/{result.totalBytes}B)
          </span>
        </div>
        <div className="coverage-track">
          <div className="coverage-fill" style={{ width: `${coveragePct}%` }} />
        </div>
      </div>

      <div className="panel-body" style={{ paddingTop: 4, paddingBottom: 12 }}>
        {(result.root.children ?? []).map((child) => (
          <TreeNode
            key={child.id}
            node={child}
            depth={0}
            selectedNodeId={selectedNodeId}
            onSelectNode={onSelectNode}
          />
        ))}

        {result.errors.length > 0 && (
          <div
            style={{
              margin: 10,
              padding: '8px 10px',
              borderRadius: 6,
              background: 'rgba(244, 63, 94, 0.12)',
              border: '1px solid rgba(244, 63, 94, 0.35)',
              color: '#fda4af',
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
            }}
          >
            {result.errors[0]}
          </div>
        )}
      </div>
    </div>
  );
}
