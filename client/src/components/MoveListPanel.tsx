import { useEffect, useRef } from 'react';
import type { MoveReview } from '../types/chess';
import { CLASSIFICATION_META } from '../utils/classificationMeta';

interface MoveListPanelProps {
  moves: MoveReview[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
}

interface MoveRow {
  moveNumber: number;
  white?: MoveReview;
  black?: MoveReview;
}

export function MoveListPanel({ moves, currentPly, onSelectPly }: MoveListPanelProps) {
  const listContainerRef = useRef<HTMLDivElement | null>(null);
  const activeMoveRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const container = listContainerRef.current;
    const activeEl = activeMoveRef.current;
    if (!container) return;

    if (currentPly === 0) {
      container.scrollTop = 0;
      return;
    }

    if (!activeEl) return;

    // Scroll only within the move list container so the browser window never jumps
    const elTop = activeEl.offsetTop;
    const elBottom = elTop + activeEl.offsetHeight;
    const viewTop = container.scrollTop;
    const viewBottom = viewTop + container.clientHeight;

    if (elTop < viewTop) {
      container.scrollTop = Math.max(0, elTop - 6);
    } else if (elBottom > viewBottom) {
      container.scrollTop = elBottom - container.clientHeight + 6;
    }
  }, [currentPly]);

  const rows: MoveRow[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    rows.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: moves[i],
      black: moves[i + 1],
    });
  }

  const renderMoveCell = (move?: MoveReview) => {
    if (!move) {
      return <div className="px-2 py-1.5" />;
    }

    const isSelected = move.ply === currentPly;
    const meta = CLASSIFICATION_META[move.classification];
    const showBadge = move.classification !== 'good' && move.classification !== 'best';

    return (
      <button
        ref={isSelected ? activeMoveRef : null}
        type="button"
        onClick={() => onSelectPly(move.ply)}
        className={`w-full flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg text-left text-sm transition-colors cursor-pointer ${
          isSelected
            ? 'bg-white/12 text-white font-semibold border border-white/20'
            : 'border border-transparent text-[#d4d4d8] hover:bg-white/[0.05]'
        }`}
      >
        <span className="font-mono tracking-tight truncate">{move.san}</span>
        <span
          title={meta.label}
          className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded text-[11px] font-semibold leading-none shrink-0 ${
            showBadge
              ? `${meta.bgClass} ${meta.textClass}`
              : move.classification === 'best'
                ? 'text-[#81b64c]/85'
                : 'text-[#8a857c]'
          }`}
        >
          {meta.symbol}
        </span>
      </button>
    );
  };

  return (
    <div className="bg-[#0d0e12]/88 backdrop-blur-md border border-white/10 rounded-2xl flex flex-col overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
      <div className="px-3.5 py-2.5 border-b border-white/[0.08] flex items-center justify-between shrink-0">
        <span className="text-xs font-medium uppercase tracking-wider text-[#a1a1aa]">
          Moves
        </span>
        <button
          type="button"
          onClick={() => onSelectPly(0)}
          className={`text-xs px-2.5 py-0.5 rounded-md transition-colors cursor-pointer ${
            currentPly === 0
              ? 'bg-white/12 text-white border border-white/20'
              : 'text-[#8e8e96] hover:text-white'
          }`}
        >
          Start pos
        </button>
      </div>

      <div
        ref={listContainerRef}
        data-lenis-prevent
        onWheel={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        className="relative h-72 lg:h-[360px] overflow-y-auto overscroll-contain p-1.5 space-y-0.5"
      >
        {rows.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#8a857c]">
            Waiting for latest Stockfish 19 analysis…
          </div>
        ) : (
          rows.map((row) => (
            <div
              key={row.moveNumber}
              className="grid grid-cols-[36px_1fr_1fr] items-center gap-1"
            >
              <span className="text-xs font-mono text-[#8a857c] text-right pr-1.5 tabular-nums">
                {row.moveNumber}.
              </span>
              {renderMoveCell(row.white)}
              {renderMoveCell(row.black)}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
