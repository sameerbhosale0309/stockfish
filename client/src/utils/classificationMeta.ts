import type { MoveClassification } from '../types/chess';

export interface ClassificationMeta {
  label: string;
  symbol: string;
  color: string;
  badgeTextColor: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

export const CLASSIFICATION_META: Record<MoveClassification, ClassificationMeta> = {
  brilliant: {
    label: 'Brilliant',
    symbol: '!!',
    color: '#1baca6',
    badgeTextColor: '#ffffff',
    bgClass: 'bg-[#1baca6]/15',
    textClass: 'text-[#26c2a3]',
    borderClass: 'border-[#1baca6]/35',
  },
  great: {
    label: 'Great',
    symbol: '!',
    color: '#749bbf',
    badgeTextColor: '#ffffff',
    bgClass: 'bg-[#749bbf]/15',
    textClass: 'text-[#7fb1df]',
    borderClass: 'border-[#749bbf]/35',
  },
  best: {
    label: 'Best',
    symbol: '★',
    color: '#81b64c',
    badgeTextColor: '#ffffff',
    bgClass: 'bg-[#81b64c]/15',
    textClass: 'text-[#81b64c]',
    borderClass: 'border-[#81b64c]/35',
  },
  good: {
    label: 'Good',
    symbol: '✓',
    color: '#738c5b',
    badgeTextColor: '#ffffff',
    bgClass: 'bg-[#738c5b]/15',
    textClass: 'text-[#96b37a]',
    borderClass: 'border-[#738c5b]/35',
  },
  inaccuracy: {
    label: 'Inaccuracy',
    symbol: '?!',
    color: '#f0c15c',
    badgeTextColor: '#ffffff',
    bgClass: 'bg-[#f0c15c]/15',
    textClass: 'text-[#f0c15c]',
    borderClass: 'border-[#f0c15c]/35',
  },
  mistake: {
    label: 'Mistake',
    symbol: '?',
    color: '#ffa459',
    badgeTextColor: '#ffffff',
    bgClass: 'bg-[#ffa459]/15',
    textClass: 'text-[#ffa459]',
    borderClass: 'border-[#ffa459]/35',
  },
  miss: {
    label: 'Miss',
    symbol: '✕',
    color: '#ff7769',
    badgeTextColor: '#ffffff',
    bgClass: 'bg-[#ff7769]/15',
    textClass: 'text-[#ff7769]',
    borderClass: 'border-[#ff7769]/35',
  },
  blunder: {
    label: 'Blunder',
    symbol: '??',
    color: '#fa412d',
    badgeTextColor: '#ffffff',
    bgClass: 'bg-[#fa412d]/18',
    textClass: 'text-[#ff5d4b]',
    borderClass: 'border-[#fa412d]/40',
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
