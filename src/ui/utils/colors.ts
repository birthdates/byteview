import type { ParsedNode } from '../../core/index.js';

export const COLOR_GROUP_STYLES: Record<
  ParsedNode['colorGroup'],
  { bg: string; border: string; text: string; badge: string }
> = {
  header: {
    bg: 'rgba(56, 189, 248, 0.14)',
    border: 'rgba(56, 189, 248, 0.45)',
    text: '#7dd3fc',
    badge: '#0ea5e9',
  },
  magic: {
    bg: 'rgba(16, 185, 129, 0.16)',
    border: 'rgba(16, 185, 129, 0.5)',
    text: '#6ee7b7',
    badge: '#10b981',
  },
  number: {
    bg: 'rgba(245, 158, 11, 0.13)',
    border: 'rgba(245, 158, 11, 0.4)',
    text: '#fcd34d',
    badge: '#f59e0b',
  },
  string: {
    bg: 'rgba(52, 211, 153, 0.13)',
    border: 'rgba(52, 211, 153, 0.4)',
    text: '#6ee7b7',
    badge: '#34d399',
  },
  bytes: {
    bg: 'rgba(148, 163, 184, 0.12)',
    border: 'rgba(148, 163, 184, 0.3)',
    text: '#cbd5e1',
    badge: '#64748b',
  },
  struct: {
    bg: 'rgba(167, 139, 250, 0.12)',
    border: 'rgba(167, 139, 250, 0.38)',
    text: '#c4b5fd',
    badge: '#8b5cf6',
  },
  ok: {
    bg: 'rgba(16, 185, 129, 0.16)',
    border: 'rgba(16, 185, 129, 0.45)',
    text: '#6ee7b7',
    badge: '#10b981',
  },
  error: {
    bg: 'rgba(244, 63, 94, 0.18)',
    border: 'rgba(244, 63, 94, 0.55)',
    text: '#fda4af',
    badge: '#f43f5e',
  },
};

export function entropyColor(entropy: number): string {
  if (entropy < 0.2) return '#1e293b';
  if (entropy < 2.5) return '#0284c7';
  if (entropy < 4.5) return '#0ea5e9';
  if (entropy < 5.8) return '#10b981';
  if (entropy < 7.0) return '#f59e0b';
  return '#f43f5e';
}
