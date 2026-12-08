import type { EngineEvaluation } from '../types/chess';

interface EvalBarProps {
  evaluation: EngineEvaluation;
  orientation: 'white' | 'black';
}

export function formatEvalLabel(evaluation: Pick<EngineEvaluation, 'cp' | 'mate'>): string {
  if (evaluation.mate !== null) {
    if (evaluation.mate === 0) {
      return evaluation.cp >= 0 ? '1-0' : '0-1';
    }
    return `M${Math.abs(evaluation.mate)}`;
  }
  const pawns = evaluation.cp / 100;
  const formatted = Math.abs(pawns) >= 10 ? pawns.toFixed(0) : pawns.toFixed(1);
  return pawns > 0 ? `+${formatted}` : formatted;
}

export function EvalBar({ evaluation, orientation }: EvalBarProps) {
  // Map evaluation to White's visual percentage [4%, 96%] for smooth readability
  let whitePct = 50;
  if (evaluation.mate !== null) {
    if (evaluation.mate > 0 || (evaluation.mate === 0 && evaluation.cp > 0)) {
      whitePct = 100;
    } else {
      whitePct = 0;
    }
  } else {
    // Sigmoid-like clamping centered around +-8 pawns
    const pawns = Math.max(-8, Math.min(8, evaluation.cp / 100));
    whitePct = 50 + (pawns / 8) * 46;
  }

  const label = formatEvalLabel(evaluation);
  const whiteWinning =
    evaluation.mate !== null
      ? evaluation.mate > 0 || (evaluation.mate === 0 && evaluation.cp > 0)
      : evaluation.cp >= 0;

  // When flipped to Black at bottom, invert fill direction
  const topIsBlack = orientation === 'white';
  const blackPct = 100 - whitePct;

  return (
    <div
      className="relative w-7 sm:w-8 self-stretch rounded-xl overflow-hidden border border-white/15 bg-[#121318] flex flex-col select-none shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
      title={`Evaluation: ${label}`}
    >
      {topIsBlack ? (
        <>
          <div
            className="w-full bg-[#13141a] transition-all duration-300 ease-out"
            style={{ height: `${blackPct}%` }}
          />
          <div
            className="w-full bg-[#f4f4f5] transition-all duration-300 ease-out"
            style={{ height: `${whitePct}%` }}
          />
        </>
      ) : (
        <>
          <div
            className="w-full bg-[#f4f4f5] transition-all duration-300 ease-out"
            style={{ height: `${whitePct}%` }}
          />
          <div
            className="w-full bg-[#13141a] transition-all duration-300 ease-out"
            style={{ height: `${blackPct}%` }}
          />
        </>
      )}

      <span
        className={`absolute left-0 right-0 text-center font-mono text-[10px] font-semibold leading-none px-0.5 ${
          whiteWinning
            ? topIsBlack
              ? 'bottom-1.5 text-[#09090b]'
              : 'top-1.5 text-[#09090b]'
            : topIsBlack
              ? 'top-1.5 text-[#f4f4f5]'
              : 'bottom-1.5 text-[#f4f4f5]'
        }`}
      >
        {label}
      </span>
    </div>
  );
}
