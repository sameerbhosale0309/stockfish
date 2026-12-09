import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import type { Arrow, PieceDropHandlerArgs, SquareRenderer } from 'react-chessboard';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Pause,
  Play,
  RefreshCw,
  Square,
} from 'lucide-react';
import type {
  EngineEvaluation,
  GameAnalysisResult,
  GameMetadata,
  MoveReview,
} from '../types/chess';
import type { AnalysisProgress } from '../hooks/useGameAnalysis';
import { CLASSIFICATION_META } from '../utils/classificationMeta';
import {
  findCheckedKingSquare,
  getBoardVisualConfig,
  type BoardTheme,
} from '../utils/boardStyles';
import { classifyMove, getTerminalEvaluation } from '../utils/moveClassifier';
import { StockfishEngine } from '../utils/stockfishWorker';
import { EvalBar } from './EvalBar';
import { ClassificationBadge } from './ClassificationBadge';
import { EvalChart } from './EvalChart';
import { MoveFeedbackCard } from './MoveFeedbackCard';
import { MoveListPanel } from './MoveListPanel';
import { SummaryPanel } from './SummaryPanel';

interface ExploreMoveEntry {
  id: number;
  fenBefore: string;
  fenAfter: string;
  from: string;
  to: string;
  san: string;
  evalBefore: EngineEvaluation | null;
  review: MoveReview | null;
}

const STANDARD_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

interface GameReviewDashboardProps {
  game: GameMetadata;
  analysis: GameAnalysisResult | null;
  isAnalyzing: boolean;
  progress: AnalysisProgress;
  error: string | null;
  onStopAnalysis: () => void;
  onNewGame: () => void;
}

export function GameReviewDashboard({
  game,
  analysis,
  isAnalyzing,
  progress,
  error,
  onStopAnalysis,
  onNewGame,
}: GameReviewDashboardProps) {
  const [currentPly, setCurrentPly] = useState(0);
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [boardTheme, setBoardTheme] = useState<BoardTheme>('monochrome');
  const [isPlaying, setIsPlaying] = useState(false);
  const [arrowOverride, setArrowOverride] = useState<boolean | null>(null);
  const [exploreMoves, setExploreMoves] = useState<ExploreMoveEntry[]>([]);
  const [isEvaluatingExplore, setIsEvaluatingExplore] = useState(false);

  const exploreEngineRef = useRef<StockfishEngine | null>(null);
  const exploreRunIdRef = useRef(0);
  const exploreEntryIdRef = useRef(0);

  useEffect(() => {
    return () => {
      if (exploreEngineRef.current) {
        exploreEngineRef.current.terminate();
        exploreEngineRef.current = null;
      }
    };
  }, []);

  // Build base move positions from PGN immediately so the board is navigable even while analyzing
  const baseFens = useMemo(() => {
    const chess = new Chess();
    try {
      chess.loadPgn(game.pgn, { strict: false });
      const verbose = chess.history({ verbose: true });
      if (verbose.length === 0) return [new Chess().fen()];
      return [verbose[0].before, ...verbose.map((m) => m.after)];
    } catch {
      return [new Chess().fen()];
    }
  }, [game.pgn]);

  const maxNavigablePly = Math.max(
    analysis?.moves.length ?? 0,
    baseFens.length - 1
  );

  const clearExplore = useCallback(() => {
    exploreRunIdRef.current += 1;
    setExploreMoves([]);
    setIsEvaluatingExplore(false);
    setArrowOverride(null);
  }, []);

  const undoExplore = useCallback(() => {
    exploreRunIdRef.current += 1;
    setExploreMoves((prev) => prev.slice(0, -1));
    setIsEvaluatingExplore(false);
    setArrowOverride(null);
  }, []);

  const selectPly = useCallback(
    (ply: number) => {
      const clamped = Math.max(0, Math.min(maxNavigablePly, ply));
      setCurrentPly(clamped);
      clearExplore();
    },
    [maxNavigablePly, clearExplore]
  );

  // Auto-play timer
  useEffect(() => {
    if (!isPlaying) return;
    if (currentPly >= maxNavigablePly) {
      setIsPlaying(false);
      return;
    }

    const timer = window.setInterval(() => {
      setCurrentPly((prev) => {
        if (prev >= maxNavigablePly) {
          setIsPlaying(false);
          return prev;
        }
        clearExplore();
        return prev + 1;
      });
    }, 850);

    return () => window.clearInterval(timer);
  }, [isPlaying, currentPly, maxNavigablePly, clearExplore]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsPlaying(false);
        if (exploreMoves.length > 0) {
          undoExplore();
        } else {
          selectPly(currentPly - 1);
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsPlaying(false);
        selectPly(currentPly + 1);
      } else if (e.key === 'Home' || e.key === 'ArrowUp') {
        e.preventDefault();
        setIsPlaying(false);
        selectPly(0);
      } else if (e.key === 'End' || e.key === 'ArrowDown') {
        e.preventDefault();
        setIsPlaying(false);
        selectPly(maxNavigablePly);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      } else if (e.key.toLowerCase() === 'f') {
        setOrientation((prev) => (prev === 'white' ? 'black' : 'white'));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentPly, maxNavigablePly, selectPly, exploreMoves.length, undoExplore]);

  const gameMove =
    currentPly > 0 && analysis?.moves[currentPly - 1]
      ? analysis.moves[currentPly - 1]
      : null;

  const startingEval = analysis?.startingEval ?? {
    cp: 0,
    mate: null,
    bestMoveUci: 'e2e4',
    pvUci: ['e2e4'],
    depth: 0,
  };

  const isExploring = exploreMoves.length > 0;
  const latestExplore = isExploring ? exploreMoves[exploreMoves.length - 1] : null;
  const activeMove = isExploring ? (latestExplore?.review ?? null) : gameMove;
  const activeFrom = isExploring ? latestExplore?.from : gameMove?.from;
  const activeTo = isExploring ? latestExplore?.to : gameMove?.to;

  const gameEval = gameMove ? gameMove.evalAfter : startingEval;
  const activeEval = isExploring
    ? (latestExplore?.review?.evalAfter ?? latestExplore?.evalBefore ?? gameEval)
    : gameEval;

  const isSuboptimalMove =
    activeMove !== null &&
    (activeMove.classification === 'inaccuracy' ||
      activeMove.classification === 'mistake' ||
      activeMove.classification === 'miss' ||
      activeMove.classification === 'blunder');

  const showBestArrow =
    activeMove !== null &&
    activeMove.bestMoveUci.length >= 4 &&
    activeMove.bestMoveUci !== activeMove.uci &&
    (arrowOverride !== null ? arrowOverride : isSuboptimalMove);

  // Position displayed on the board
  const boardPosition = latestExplore
    ? latestExplore.fenAfter
    : baseFens[currentPly] ?? baseFens[0];

  const boardVisuals = useMemo(() => getBoardVisualConfig(boardTheme), [boardTheme]);

  // Highlight last played move squares + check square according to active board theme
  const squareStyles = useMemo<Record<string, React.CSSProperties>>(() => {
    const styles: Record<string, React.CSSProperties> = {};
    if (activeFrom && activeTo) {
      styles[activeFrom] = {
        backgroundColor:
          boardTheme === 'classic' ? 'rgba(205, 210, 106, 0.45)' : 'rgba(59, 130, 246, 0.30)',
      };
      styles[activeTo] = {
        backgroundColor:
          boardTheme === 'classic' ? 'rgba(205, 210, 106, 0.62)' : 'rgba(59, 130, 246, 0.48)',
      };
    }
    const checkedSquare = findCheckedKingSquare(boardPosition);
    if (checkedSquare) {
      styles[checkedSquare] = {
        backgroundColor:
          boardTheme === 'classic' ? 'rgba(220, 38, 38, 0.72)' : 'rgba(245, 158, 11, 0.85)',
      };
    }
    return styles;
  }, [activeFrom, activeTo, boardPosition, boardTheme]);

  // Chess.com-style move classification badge overlaid on the moved piece's destination square
  const squareRenderer = useCallback<SquareRenderer>(
    ({ square, children }) => {
      const showBadge = activeMove !== null && square === activeMove.to;
      const meta = showBadge ? CLASSIFICATION_META[activeMove.classification] : null;

      return (
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            ...squareStyles[square],
          }}
        >
          {children}
          {meta && (
            <span
              title={`${meta.label}: ${activeMove!.san}`}
              className="pointer-events-none absolute top-0.5 right-0.5 z-20 rounded-full ring-2 ring-[#161512] shadow-md flex items-center justify-center select-none"
            >
              <ClassificationBadge
                classification={activeMove!.classification}
                className="w-5 h-5 sm:w-[22px] sm:h-[22px]"
              />
            </span>
          )}
        </div>
      );
    },
    [activeMove, squareStyles]
  );

  // Automatically show engine's better move arrow on wrong/inaccuracy moves (toggleable)
  const arrows: Arrow[] = useMemo(() => {
    if (!showBestArrow || !activeMove) {
      return [];
    }
    return [
      {
        startSquare: activeMove.bestMoveUci.slice(0, 2),
        endSquare: activeMove.bestMoveUci.slice(2, 4),
        color: 'rgba(16, 185, 129, 0.92)',
      },
    ];
  }, [showBestArrow, activeMove]);

  const handlePieceDrop = ({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean => {
    if (!targetSquare) return false;
    try {
      const chess = new Chess(boardPosition);
      const move = chess.move({
        from: sourceSquare,
        to: targetSquare,
        promotion: 'q',
      });
      if (!move) return false;

      const fenBefore = boardPosition;
      const fenAfter = chess.fen();
      const priorExplore = exploreMoves[exploreMoves.length - 1];
      const baseEval = priorExplore
        ? (priorExplore.review?.evalAfter ?? null)
        : gameMove
          ? gameMove.evalAfter
          : currentPly === 0 && fenBefore === STANDARD_START_FEN
            ? startingEval
            : null;

      const entryId = ++exploreEntryIdRef.current;
      const ply = currentPly + exploreMoves.length + 1;
      const moveNumber = Math.floor((ply - 1) / 2) + 1;

      setIsPlaying(false);
      setArrowOverride(null);
      setIsEvaluatingExplore(true);
      setExploreMoves((prev) => [
        ...prev,
        {
          id: entryId,
          fenBefore,
          fenAfter,
          from: move.from,
          to: move.to,
          san: move.san,
          evalBefore: baseEval,
          review: null,
        },
      ]);

      const runId = ++exploreRunIdRef.current;
      if (!exploreEngineRef.current) {
        exploreEngineRef.current = new StockfishEngine();
      }
      const engine = exploreEngineRef.current;

      void (async () => {
        try {
          const resolvedBefore =
            baseEval && (baseEval.bestMoveUci || baseEval.depth > 0 || fenBefore === STANDARD_START_FEN)
              ? baseEval
              : (getTerminalEvaluation(fenBefore) ??
                (await engine.evaluatePosition(fenBefore, { depth: 12, multiPv: 2 })));

          if (exploreRunIdRef.current !== runId) return;

          const resolvedAfter =
            getTerminalEvaluation(fenAfter) ??
            (await engine.evaluatePosition(fenAfter, { depth: 12, multiPv: 2 }));

          if (exploreRunIdRef.current !== runId) return;

          const review = classifyMove({
            ply,
            moveNumber,
            playedMove: move,
            fenBefore,
            fenAfter,
            evalBefore: resolvedBefore,
            evalAfter: resolvedAfter,
          });

          setExploreMoves((prev) =>
            prev.map((item) =>
              item.id === entryId
                ? { ...item, evalBefore: resolvedBefore, review }
                : item
            )
          );
          setIsEvaluatingExplore(false);
        } catch {
          if (exploreRunIdRef.current === runId) {
            setIsEvaluatingExplore(false);
          }
        }
      })();

      return true;
    } catch {
      return false;
    }
  };

  const pctDone =
    progress.totalMoves > 0
      ? Math.round((progress.completedMoves / progress.totalMoves) * 100)
      : 0;

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-clip bg-[#070709] text-[#eae8e3]">
      {/* Subtle Landing-Connected Studio Glow & Faint Background Silhouettes */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 60% 45% at 24% 35%, rgba(255, 255, 255, 0.055), transparent 72%), radial-gradient(ellipse 50% 40% at 80% 60%, rgba(255, 255, 255, 0.04), transparent 72%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none hidden xl:block fixed inset-0 overflow-hidden select-none"
      >
        <img
          src="/images/knight.jpg"
          alt=""
          width={682}
          height={1024}
          loading="lazy"
          decoding="async"
          className="absolute bottom-[-4%] left-[-4%] w-[24%] max-w-[340px] h-[68%] object-cover object-[68%_50%] opacity-[0.09] mix-blend-screen"
          style={{
            maskImage: 'radial-gradient(ellipse 55% 68% at 62% 52%, black 20%, transparent 74%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 55% 68% at 62% 52%, black 20%, transparent 74%)',
          }}
        />
        <img
          src="/images/oracle.jpg"
          alt=""
          width={735}
          height={490}
          loading="lazy"
          decoding="async"
          className="absolute top-[6%] right-[-3%] w-[22%] max-w-[320px] h-[50%] object-cover object-top opacity-[0.08] mix-blend-screen"
          style={{
            maskImage: 'radial-gradient(ellipse 56% 62% at 50% 48%, black 20%, transparent 74%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 56% 62% at 50% 48%, black 20%, transparent 74%)',
          }}
        />
      </div>

      {/* Top Bar */}
      <header className="relative z-20 border-b border-white/[0.08] bg-[#070709]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="hidden sm:inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#e4e4e7] text-[#070709] font-bold text-sm shrink-0">
              ♞
            </span>
            <button
              type="button"
              onClick={onNewGame}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-[#0d0e12] hover:border-white/40 hover:bg-[#15161c] text-xs font-medium text-[#f4f4f5] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              New Game
            </button>
            <div className="hidden sm:flex items-center gap-2 text-sm font-medium text-white truncate">
              <span className="truncate">{game.white}</span>
              <span className="text-[#8a8a94] text-xs">vs</span>
              <span className="truncate">{game.black}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isAnalyzing && (
              <div className="flex items-center gap-2.5">
                <div className="hidden md:flex flex-col items-end">
                  <span className="text-[11px] text-[#a1a1aa]">{progress.statusMessage}</span>
                  <div className="w-40 h-1.5 bg-white/10 rounded-full overflow-hidden mt-1">
                    <div
                      className="h-full bg-white transition-all duration-200"
                      style={{ width: `${pctDone}%` }}
                    />
                  </div>
                </div>
                <span className="md:hidden text-xs font-mono text-white">{pctDone}%</span>
                <button
                  type="button"
                  onClick={onStopAnalysis}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-white/15 bg-[#0d0e12] hover:bg-[#17181f] text-xs text-[#e4e4e7] cursor-pointer"
                  title="Stop engine analysis"
                >
                  <Square className="w-3 h-3 fill-current" />
                  Stop
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setOrientation((prev) => (prev === 'white' ? 'black' : 'white'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-[#0d0e12] hover:border-white/40 hover:bg-[#15161c] text-xs font-medium text-[#e4e4e7] transition-colors cursor-pointer"
              title="Flip board (F)"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Flip
            </button>
          </div>
        </div>
      </header>

      {error && (
        <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-3">
          <div className="rounded-lg border border-[#ca3431]/40 bg-[#ca3431]/10 px-4 py-2.5 text-sm text-[#f08380]">
            {error}
          </div>
        </div>
      )}

      {/* Main Responsive Two-Column Workspace */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 grid grid-cols-1 lg:grid-cols-[minmax(0,520px)_1fr] gap-6 items-start">
        {/* Left Column: Eval Bar + Board + Navigation + Feedback (sticky so board stays anchored) */}
        <div className="space-y-3 lg:sticky lg:top-4">
          {/* Top player label + Board theme toggle right over the board */}
          <div className="flex items-center justify-between gap-2 px-1 text-xs text-[#a1a1aa]">
            <div className="flex items-center gap-2 font-medium text-[#f4f4f5] min-w-0">
              <span
                className={`w-2.5 h-2.5 rounded-sm border border-white/30 shrink-0 ${
                  orientation === 'white' ? 'bg-[#16171d]' : 'bg-[#f4f4f5]'
                }`}
              />
              <span className="truncate">{orientation === 'white' ? game.black : game.white}</span>
              {(orientation === 'white' ? game.blackElo : game.whiteElo) && (
                <span className="font-mono text-[#8e8e96] shrink-0">
                  ({orientation === 'white' ? game.blackElo : game.whiteElo})
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {showBestArrow && activeMove && (
                <span className="hidden sm:inline text-[11px] font-medium text-[#34d399]">
                  Best: {activeMove.bestMoveSan}
                </span>
              )}
              <button
                type="button"
                onClick={() =>
                  setBoardTheme((prev) => (prev === 'monochrome' ? 'classic' : 'monochrome'))
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-white/15 bg-[#0d0e12] hover:border-white/40 hover:bg-[#15161c] text-[11px] font-medium text-[#e4e4e7] transition-colors cursor-pointer"
                title="Toggle between Dark Monochrome and Classic Green board"
              >
                <span
                  aria-hidden="true"
                  className="grid grid-cols-2 w-3 h-3 rounded-[2px] overflow-hidden border border-white/25"
                >
                  <span className={boardTheme === 'classic' ? 'bg-[#ebecd0]' : 'bg-[#191b22]'} />
                  <span className={boardTheme === 'classic' ? 'bg-[#739552]' : 'bg-[#3f424e]'} />
                  <span className={boardTheme === 'classic' ? 'bg-[#739552]' : 'bg-[#3f424e]'} />
                  <span className={boardTheme === 'classic' ? 'bg-[#ebecd0]' : 'bg-[#191b22]'} />
                </span>
                <span>{boardTheme === 'classic' ? 'Green' : 'Dark'}</span>
              </button>
            </div>
          </div>

          {/* Board + EvalBar */}
          <div className="flex gap-2.5 items-stretch">
            <EvalBar evaluation={activeEval} orientation={orientation} />
            <div className="flex-1 aspect-square lg:max-w-[calc(100vh-15rem)] rounded-xl overflow-hidden border border-white/15 bg-[#0d0e12] shadow-[0_24px_60px_-18px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.06)]">
              <Chessboard
                options={{
                  id: 'game-review-board',
                  position: boardPosition,
                  boardOrientation: orientation,
                  pieces: boardVisuals.pieces,
                  squareStyles,
                  squareRenderer,
                  arrows,
                  allowDragging: true,
                  onPieceDrop: handlePieceDrop,
                  animationDurationInMs: 160,
                  darkSquareStyle: boardVisuals.darkSquareStyle,
                  lightSquareStyle: boardVisuals.lightSquareStyle,
                  darkSquareNotationStyle: boardVisuals.darkSquareNotationStyle,
                  lightSquareNotationStyle: boardVisuals.lightSquareNotationStyle,
                }}
              />
            </div>
          </div>

          {/* Bottom player label + Navigation bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[#f4f4f5]">
              <span
                className={`w-2.5 h-2.5 rounded-sm border border-white/30 ${
                  orientation === 'white' ? 'bg-[#f4f4f5]' : 'bg-[#16171d]'
                }`}
              />
              <span>{orientation === 'white' ? game.white : game.black}</span>
              {(orientation === 'white' ? game.whiteElo : game.blackElo) && (
                <span className="font-mono text-[#8e8e96]">
                  ({orientation === 'white' ? game.whiteElo : game.blackElo})
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 bg-[#0d0e12]/90 backdrop-blur-md border border-white/10 rounded-xl p-1">
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  selectPly(0);
                }}
                disabled={currentPly === 0 && !isExploring}
                className="p-1.5 rounded-lg hover:bg-white/10 disabled:opacity-35 text-[#e4e4e7] transition-colors cursor-pointer"
                title="First move (Home)"
                aria-label="First move"
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  if (isExploring) {
                    undoExplore();
                  } else {
                    selectPly(currentPly - 1);
                  }
                }}
                disabled={currentPly === 0 && !isExploring}
                className="p-1.5 rounded-lg hover:bg-white/10 disabled:opacity-35 text-[#e4e4e7] transition-colors cursor-pointer"
                title="Previous move (Left Arrow)"
                aria-label="Previous move"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying((prev) => !prev)}
                disabled={maxNavigablePly === 0}
                className="p-1.5 rounded-lg bg-white text-[#08090c] hover:bg-[#e4e4e7] disabled:opacity-35 transition-colors cursor-pointer"
                title="Play / Pause (Space)"
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  selectPly(currentPly + 1);
                }}
                disabled={currentPly >= maxNavigablePly}
                className="p-1.5 rounded-lg hover:bg-white/10 disabled:opacity-35 text-[#e4e4e7] transition-colors cursor-pointer"
                title="Next move (Right Arrow)"
                aria-label="Next move"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  selectPly(maxNavigablePly);
                }}
                disabled={currentPly >= maxNavigablePly}
                className="p-1.5 rounded-lg hover:bg-white/10 disabled:opacity-35 text-[#e4e4e7] transition-colors cursor-pointer"
                title="Last move (End)"
                aria-label="Last move"
              >
                <ChevronsRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Move Feedback Card */}
          <MoveFeedbackCard
            currentMove={activeMove}
            startingEval={startingEval}
            showBestMoveArrow={showBestArrow}
            onToggleBestMoveArrow={() => setArrowOverride(!showBestArrow)}
            isExploring={isExploring}
            isEvaluatingExplore={isEvaluatingExplore}
            exploreDepthCount={exploreMoves.length}
            pendingExploreSan={latestExplore?.san}
            onUndoExplore={undoExplore}
            onResetExploration={clearExplore}
          />
        </div>

        {/* Right Column: Accuracy Summary + Eval Graph + Annotated Move List */}
        <div className="flex flex-col gap-3.5 min-w-0">
          {analysis && (
            <>
              <div className="shrink-0">
                <SummaryPanel
                  game={game}
                  whiteSummary={analysis.whiteSummary}
                  blackSummary={analysis.blackSummary}
                />
              </div>

              <div className="shrink-0">
                <EvalChart
                  startingEval={analysis.startingEval}
                  moves={analysis.moves}
                  currentPly={currentPly}
                  onSelectPly={(ply) => {
                    setIsPlaying(false);
                    selectPly(ply);
                  }}
                />
              </div>

              <MoveListPanel
                moves={analysis.moves}
                currentPly={currentPly}
                onSelectPly={(ply) => {
                  setIsPlaying(false);
                  selectPly(ply);
                }}
              />
            </>
          )}
        </div>
      </main>
    </div>
  );
}
