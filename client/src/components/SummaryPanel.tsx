import type { GameMetadata, PlayerSummary } from '../types/chess';
import {
  CLASSIFICATION_META,
  SUMMARY_CLASSIFICATION_ORDER,
} from '../utils/classificationMeta';
import { ClassificationBadge } from './ClassificationBadge';

interface SummaryPanelProps {
  game: GameMetadata;
  whiteSummary: PlayerSummary;
  blackSummary: PlayerSummary;
}

export function SummaryPanel({
  game,
  whiteSummary,
  blackSummary,
}: SummaryPanelProps) {
  return (
    <div className="bg-[#0d0e12]/88 backdrop-blur-md border border-white/10 rounded-2xl p-4 space-y-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
      {/* Players & Accuracy Header */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-[#08090c] border border-white/[0.08] p-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#f4f4f5] border border-white/30 shrink-0" />
            <span className="text-sm font-semibold text-white truncate">
              {whiteSummary.name}
            </span>
            {whiteSummary.elo && (
              <span className="text-xs font-mono text-[#8e8e96]">({whiteSummary.elo})</span>
            )}
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-[11px] uppercase tracking-wider text-[#8e8e96]">
              Accuracy
            </span>
            <span className="text-xl font-bold font-mono tabular-nums text-white">
              {whiteSummary.accuracy.toFixed(1)}%
            </span>
          </div>
        </div>

        <div className="rounded-xl bg-[#08090c] border border-white/[0.08] p-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#16171d] border border-white/40 shrink-0" />
            <span className="text-sm font-semibold text-white truncate">
              {blackSummary.name}
            </span>
            {blackSummary.elo && (
              <span className="text-xs font-mono text-[#8e8e96]">({blackSummary.elo})</span>
            )}
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-[11px] uppercase tracking-wider text-[#8e8e96]">
              Accuracy
            </span>
            <span className="text-xl font-bold font-mono tabular-nums text-white">
              {blackSummary.accuracy.toFixed(1)}%
            </span>
          </div>
        </div>
      </div>

      {/* Classification breakdown */}
      <div className="space-y-1">
        {SUMMARY_CLASSIFICATION_ORDER.map((cls) => {
          const meta = CLASSIFICATION_META[cls];
          const wCount = whiteSummary.counts[cls];
          const bCount = blackSummary.counts[cls];
          return (
            <div
              key={cls}
              className="grid grid-cols-[1fr_auto_1fr] items-center text-xs py-1 px-2 rounded-lg hover:bg-white/[0.04]"
            >
              <span className="font-mono font-semibold tabular-nums text-left text-[#e4e4e7]">
                {wCount}
              </span>
              <span className="inline-flex items-center gap-2 font-medium" style={{ color: meta.color }}>
                <ClassificationBadge classification={cls} className="w-4 h-4" />
                <span>{meta.label}</span>
              </span>
              <span className="font-mono font-semibold tabular-nums text-right text-[#e4e4e7]">
                {bCount}
              </span>
            </div>
          );
        })}
      </div>

      {/* Metadata footer */}
      {(game.opening || game.event || game.result !== '*') && (
        <div className="pt-2.5 border-t border-white/[0.08] text-xs text-[#94949c] flex flex-wrap items-center justify-between gap-2">
          <span className="truncate">
            {game.eco ? `${game.eco} · ` : ''}
            {game.opening || game.event || 'Chess Game'}
          </span>
          <span className="font-mono text-[#e4e4e7] shrink-0">Result: {game.result}</span>
        </div>
      )}
    </div>
  );
}
