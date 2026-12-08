import type { MoveClassification } from '../types/chess';

export interface ClassificationMeta {
  label: string;
  symbol: string;
  color: string;
  textColor: string;
  bgColor: string;
  borderColor: string;
}

export const CLASSIFICATION_META: Record<MoveClassification, ClassificationMeta> = {
  brilliant: {
    label: 'Brilliant',
    symbol: '!!',
    color: '#1baca6',
    textColor: '#26c2a3',
    bgColor: 'rgba(27, 172, 166, 0.15)',
    borderColor: 'rgba(27, 172, 166, 0.35)',
  },
  great: {
    label: 'Great',
    symbol: '!',
    color: '#749bbf',
    textColor: '#7fb1df',
    bgColor: 'rgba(116, 155, 191, 0.15)',
    borderColor: 'rgba(116, 155, 191, 0.35)',
  },
  best: {
    label: 'Best',
    symbol: '★',
    color: '#81b64c',
    textColor: '#81b64c',
    bgColor: 'rgba(129, 182, 76, 0.15)',
    borderColor: 'rgba(129, 182, 76, 0.35)',
  },
  good: {
    label: 'Good',
    symbol: '✓',
    color: '#738c5b',
    textColor: '#96b37a',
    bgColor: 'rgba(115, 140, 91, 0.15)',
    borderColor: 'rgba(115, 140, 91, 0.35)',
  },
  inaccuracy: {
    label: 'Inaccuracy',
    symbol: '?!',
    color: '#f0c15c',
    textColor: '#f0c15c',
    bgColor: 'rgba(240, 193, 92, 0.15)',
    borderColor: 'rgba(240, 193, 92, 0.35)',
  },
  mistake: {
    label: 'Mistake',
    symbol: '?',
    color: '#ffa459',
    textColor: '#ffa459',
    bgColor: 'rgba(255, 164, 89, 0.15)',
    borderColor: 'rgba(255, 164, 89, 0.35)',
  },
  miss: {
    label: 'Miss',
    symbol: '✕',
    color: '#ff7769',
    textColor: '#ff7769',
    bgColor: 'rgba(255, 119, 105, 0.15)',
    borderColor: 'rgba(255, 119, 105, 0.35)',
  },
  blunder: {
    label: 'Blunder',
    symbol: '??',
    color: '#fa412d',
    textColor: '#ff5d4b',
    bgColor: 'rgba(250, 65, 45, 0.18)',
    borderColor: 'rgba(250, 65, 45, 0.40)',
  },
};

export const SUMMARY_CLASSIFICATION_ORDER: MoveClassification[] = [
  'brilliant',
  'great',
  'best',
  'good',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];
