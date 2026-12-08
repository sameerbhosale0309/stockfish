import { Eye, EyeOff, RotateCcw } from 'lucide-react';
import type { EngineEvaluation, MoveReview } from '../types/chess';
import { CLASSIFICATION_META } from '../utils/classificationMeta';
import { ClassificationBadge } from './ClassificationBadge';
import { formatEvalLabel } from './EvalBar';

interface MoveFeedbackCardProps {
  currentMove: MoveReview | null;
  startingEval: EngineEvaluation;
  showBestMoveArrow: boolean;
  onToggleBestMoveArrow: () => void;
  isExploring: boolean;
  isEvaluatingExplore: boolean;
  exploreDepthCount: number;
  pendingExploreSan?: string;
  onUndoExplore: () => void;
  onResetExploration: () => void;
}

export function MoveFeedbackCard({
  currentMove,
  startingEval,
  showBestMoveArrow,
  onToggleBestMoveArrow,
  isExploring,
  isEvaluatingExplore,
  exploreDepthCount,
  pendingExploreSan,
  onUndoExplore,
  onResetExploration,
}: MoveFeedbackCardProps) {
  if (!isExploring && !currentMove) {
    return (
      <div className="bg-[#0d0e12]/88 backdrop-blur-md border border-white/10 rounded-2xl p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-white">Starting Position</span>
          <span className="font-mono text-xs px-2.5 py-0.5 rounded-md bg-[#08090c] border border-white/10 text-[#e4e4e7]">
            Eval {formatEvalLabel(startingEval)}
          </span>
        </div>
        <p className="text-xs text-[#94949c] mt-1.5">
          Step through moves with arrow keys or drag any piece to test variations with the latest Stockfish 19
        </p>
      </div>
    );
  }

  // While Stockfish is evaluating a freshly dropped custom move
  if (isExploring && (isEvaluatingExplore || !currentMove)) {
    return (
      <div className="bg-[#0d0e12]/88 backdrop-blur-md border border-white/15 rounded-2xl p-4 space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white/10 text-[11px] font-medium text-[#e4e4e7]">
              Custom Variation · +{exploreDepthCount}
            </span>
            {pendingExploreSan && (
              <span className="font-mono text-sm font-semibold text-white">
                {pendingExploreSan}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onUndoExplore}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/15 bg-[#08090c] text-[#d4d4d8] text-xs hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Undo
            </button>
            <button
              type="button"
              onClick={onResetExploration}
              className="px-3 py-1 rounded-lg bg-white text-[#08090c] text-xs font-semibold hover:bg-[#e4e4e7] transition-colors cursor-pointer"
            >
              Return to Game
            </button>
          </div>
        </div>
        <p className="text-xs text-[#a1a1aa]">
          Latest Stockfish 19 is evaluating your move…
        </p>
      </div>
    );
  }

  if (!currentMove) return null;

  const meta = CLASSIFICATION_META[currentMove.classification];
  const moveLabel = `${currentMove.moveNumber}${currentMove.color === 'w' ? '.' : '...'} ${currentMove.san}`;
  const playedEqualsBest =
    currentMove.bestMoveSan === currentMove.san ||
    currentMove.classification === 'best' ||
    currentMove.classification === 'great' ||
    currentMove.classification === 'brilliant';

  return (
    <div className="bg-[#0d0e12]/88 backdrop-blur-md border border-white/10 rounded-2xl p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
      {isExploring && (
        <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-white/[0.08]">
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white/10 text-[11px] font-medium text-[#e4e4e7]">
            Custom Variation · +{exploreDepthCount} {exploreDepthCount === 1 ? 'move' : 'moves'}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onUndoExplore}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/15 bg-[#08090c] text-[#d4d4d8] text-xs hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Undo
            </button>
            <button
              type="button"
              onClick={onResetExploration}
              className="px-3 py-1 rounded-lg bg-white text-[#08090c] text-xs font-semibold hover:bg-[#e4e4e7] transition-colors cursor-pointer"
            >
              Return to Game
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
          >
            <ClassificationBadge classification={currentMove.classification} className="w-4 h-4" />
            <span>{meta.label}</span>
          </span>
          <span className="font-mono text-base font-semibold text-white">{moveLabel}</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-xs px-2 py-1 rounded-md bg-[#08090c] border border-white/10 text-[#d4d4d8]">
            {formatEvalLabel(currentMove.evalBefore)} → {formatEvalLabel(currentMove.evalAfter)}
          </span>
          {!playedEqualsBest && (
            <button
              type="button"
              onClick={onToggleBestMoveArrow}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                showBestMoveArrow
                  ? 'bg-[#10B981]/15 text-[#34d399] border-[#10B981]/40'
                  : 'bg-[#08090c] text-[#94949c] border-white/10 hover:text-white'
              }`}
            >
              {showBestMoveArrow ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              Best: <span className="font-mono font-semibold">{currentMove.bestMoveSan}</span>
            </button>
          )}
        </div>
      </div>

      <p className="text-sm text-[#d4d4d8] leading-relaxed mt-2.5">
        {currentMove.explanation}
      </p>
    </div>
  );
}
