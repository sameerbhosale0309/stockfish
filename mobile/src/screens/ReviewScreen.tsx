import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chess } from 'chess.js';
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
} from 'lucide-react-native';
import type {
  BoardTheme,
  EngineEvaluation,
  GameAnalysisResult,
  GameMetadata,
  MoveReview,
} from '../types/chess';
import type { AnalysisProgress } from '../hooks/useGameAnalysis';
import { useStockfishEngine } from '../engine/StockfishBridge';
import { COLORS, FONTS, RADII } from '../theme/tokens';
import { classifyMove, getTerminalEvaluation } from '../utils/moveClassifier';
import { ChessBoardView } from '../components/ChessBoardView';
import { EvalBar } from '../components/EvalBar';
import { EvalChart } from '../components/EvalChart';
import { MoveFeedbackCard } from '../components/MoveFeedbackCard';
import { MoveListPanel } from '../components/MoveListPanel';
import { SummaryPanel } from '../components/SummaryPanel';

interface ReviewScreenProps {
  game: GameMetadata;
  analysis: GameAnalysisResult | null;
  isAnalyzing: boolean;
  progress: AnalysisProgress;
  error: string | null;
  onStopAnalysis: () => void;
  onNewGame: () => void;
}

interface ExploreMoveEntry {
  id: number;
  fenBefore: string;
  fenAfter: string;
  san: string;
  from: string;
  to: string;
  review: MoveReview | null;
}

const NEUTRAL_EVAL: EngineEvaluation = {
  cp: 0,
  mate: null,
  bestMoveUci: 'e2e4',
  pvUci: ['e2e4'],
  depth: 0,
};

export function ReviewScreen({
  game,
  analysis,
  isAnalyzing,
  progress,
  error,
  onStopAnalysis,
  onNewGame,
}: ReviewScreenProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const engine = useStockfishEngine();

  const [currentPly, setCurrentPly] = useState(0);
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [boardTheme, setBoardTheme] = useState<BoardTheme>('monochrome');
  const [isPlaying, setIsPlaying] = useState(false);
  const [arrowOverride, setArrowOverride] = useState<boolean | null>(null);

  const [exploreMoves, setExploreMoves] = useState<ExploreMoveEntry[]>([]);
  const [isEvaluatingExplore, setIsEvaluatingExplore] = useState(false);
  const exploreSeqRef = useRef(0);

  const parsedPositions = useMemo(() => {
    const chess = new Chess();
    try {
      chess.loadPgn(game.pgn, { strict: false });
    } catch {
      return { fens: [new Chess().fen()], verboseMoves: [] };
    }
    const history = chess.history({ verbose: true });
    const fens: string[] = [];
    if (history.length > 0) {
      fens.push(history[0].before);
      for (const m of history) fens.push(m.after);
    } else {
      fens.push(new Chess().fen());
    }
    return { fens, verboseMoves: history };
  }, [game.pgn]);

  const maxNavigablePly = analysis ? analysis.moves.length : parsedPositions.fens.length - 1;

  const clearExplore = useCallback(() => {
    exploreSeqRef.current += 1;
    setExploreMoves([]);
    setIsEvaluatingExplore(false);
    setArrowOverride(null);
  }, []);

  const undoExplore = useCallback(() => {
    exploreSeqRef.current += 1;
    setExploreMoves((prev) => prev.slice(0, -1));
    setIsEvaluatingExplore(false);
    setArrowOverride(null);
  }, []);

  const selectPly = useCallback(
    (nextPly: number) => {
      clearExplore();
      const clamped = Math.max(0, Math.min(maxNavigablePly, nextPly));
      setCurrentPly(clamped);
    },
    [clearExplore, maxNavigablePly]
  );

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return;
    if (currentPly >= maxNavigablePly) {
      setIsPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      clearExplore();
      setCurrentPly((prev) => Math.min(maxNavigablePly, prev + 1));
    }, 900);
    return () => clearTimeout(timer);
  }, [clearExplore, currentPly, isPlaying, maxNavigablePly]);

  const startingEval = analysis?.startingEval ?? NEUTRAL_EVAL;
  const gameMove: MoveReview | null =
    currentPly > 0 && analysis ? (analysis.moves[currentPly - 1] ?? null) : null;

  const isExploring = exploreMoves.length > 0;
  const latestExplore = isExploring ? exploreMoves[exploreMoves.length - 1] : null;
  const activeMove: MoveReview | null = isExploring
    ? (latestExplore?.review ?? null)
    : gameMove;

  const boardPosition = isExploring
    ? latestExplore!.fenAfter
    : (parsedPositions.fens[currentPly] ?? parsedPositions.fens[0]);

  const fallbackMove =
    !isExploring && currentPly > 0 ? parsedPositions.verboseMoves[currentPly - 1] : undefined;
  const highlightFrom = isExploring
    ? latestExplore?.from
    : (gameMove?.from ?? fallbackMove?.from);
  const highlightTo = isExploring ? latestExplore?.to : (gameMove?.to ?? fallbackMove?.to);

  const prevEval =
    exploreMoves.length > 1
      ? (exploreMoves[exploreMoves.length - 2].review?.evalAfter ?? startingEval)
      : currentPly === 0
        ? startingEval
        : (gameMove?.evalAfter ?? startingEval);

  const activeEval: EngineEvaluation = isExploring
    ? (latestExplore?.review?.evalAfter ?? prevEval)
    : currentPly === 0
      ? startingEval
      : (gameMove?.evalAfter ?? startingEval);

  const defaultShowArrow =
    activeMove !== null &&
    (activeMove.classification === 'inaccuracy' ||
      activeMove.classification === 'mistake' ||
      activeMove.classification === 'blunder' ||
      activeMove.classification === 'miss');
  const showBestArrow = arrowOverride ?? defaultShowArrow;

  const arrows = useMemo(() => {
    if (!showBestArrow || !activeMove) return [];
    const uci = activeMove.bestMoveUci;
    if (!uci || uci.length < 4 || uci === activeMove.uci) return [];
    return [
      {
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        color: COLORS.arrowGreen,
      },
    ];
  }, [activeMove, showBestArrow]);

  const handlePieceMove = useCallback(
    (from: string, to: string, promotion: 'q' | 'r' | 'b' | 'n' = 'q'): boolean => {
      if (from === to) return false;
      setIsPlaying(false);

      const chess = new Chess(boardPosition);
      const customMoveNumber = chess.moveNumber();
      let moveResult;
      try {
        moveResult = chess.move({ from, to, promotion });
      } catch {
        return false;
      }
      if (!moveResult) return false;

      const fenBefore = boardPosition;
      const fenAfter = chess.fen();
      const requestId = ++exploreSeqRef.current;

      const evalBeforeForCustom: EngineEvaluation = isExploring
        ? (latestExplore?.review?.evalAfter ?? NEUTRAL_EVAL)
        : currentPly === 0
          ? startingEval
          : (gameMove?.evalAfter ?? NEUTRAL_EVAL);

      const entry: ExploreMoveEntry = {
        id: requestId,
        fenBefore,
        fenAfter,
        san: moveResult.san,
        from: moveResult.from,
        to: moveResult.to,
        review: null,
      };

      setArrowOverride(null);
      setExploreMoves((prev) => [...prev, entry]);

      const terminalEval = getTerminalEvaluation(fenAfter);
      if (terminalEval) {
        const review = classifyMove({
          ply: currentPly + exploreMoves.length + 1,
          moveNumber: customMoveNumber,
          playedMove: moveResult,
          fenBefore,
          fenAfter,
          evalBefore: evalBeforeForCustom,
          evalAfter: terminalEval,
        });
        setExploreMoves((prev) =>
          prev.map((item) => (item.id === requestId ? { ...item, review } : item))
        );
        setIsEvaluatingExplore(false);
        return true;
      }

      setIsEvaluatingExplore(true);
      void (async () => {
        try {
          let resolvedBefore = evalBeforeForCustom;
          if (!resolvedBefore.bestMoveUci) {
            resolvedBefore = await engine.evaluatePosition(fenBefore, { depth: 12, multiPv: 2 });
          }
          const evalAfter = await engine.evaluatePosition(fenAfter, { depth: 12, multiPv: 2 });
          if (exploreSeqRef.current !== requestId) return;

          const review = classifyMove({
            ply: currentPly + exploreMoves.length + 1,
            moveNumber: customMoveNumber,
            playedMove: moveResult,
            fenBefore,
            fenAfter,
            evalBefore: resolvedBefore,
            evalAfter,
          });
          setExploreMoves((prev) =>
            prev.map((item) => (item.id === requestId ? { ...item, review } : item))
          );
        } catch {
          // Evaluation cancelled or offline
        } finally {
          if (exploreSeqRef.current === requestId) {
            setIsEvaluatingExplore(false);
          }
        }
      })();

      return true;
    },
    [
      boardPosition,
      currentPly,
      engine,
      exploreMoves.length,
      gameMove,
      isExploring,
      latestExplore,
      startingEval,
    ]
  );

  const pctDone =
    progress.totalMoves > 0
      ? Math.round((progress.completedMoves / progress.totalMoves) * 100)
      : 0;

  // Compute responsive square board width alongside 28px EvalBar + 10px gap + 28px horizontal padding
  const boardSize = Math.min(width - 28 - 28 - 10, 440);

  return (
    <View style={styles.root}>
      {/* Top Action Header */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 8) }]}>
        <View style={styles.topBarInner}>
          <Pressable onPress={onNewGame} style={styles.topBarBtn}>
            <ArrowLeft size={14} color={COLORS.textSoft} />
            <Text style={styles.topBarBtnText}>New Game</Text>
          </Pressable>

          <View style={styles.topBarRight}>
            {isAnalyzing && (
              <View style={styles.analyzeStatusRow}>
                <Text style={styles.pctText}>{pctDone}%</Text>
                <Pressable onPress={onStopAnalysis} style={styles.stopBtn}>
                  <Square size={10} color={COLORS.textSilver} fill={COLORS.textSilver} />
                  <Text style={styles.stopBtnText}>Stop</Text>
                </Pressable>
              </View>
            )}
            <Pressable
              onPress={() => setOrientation((prev) => (prev === 'white' ? 'black' : 'white'))}
              style={styles.topBarBtn}
            >
              <RefreshCw size={13} color={COLORS.textSilver} />
              <Text style={styles.topBarBtnText}>Flip</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(28, insets.bottom + 16) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Top Player Strip + Board Theme Switcher */}
        <View style={styles.playerStrip}>
          <View style={styles.playerStripLeft}>
            <View
              style={[
                styles.miniSquare,
                orientation === 'white' ? styles.darkSquare : styles.lightSquare,
              ]}
            />
            <Text style={styles.stripName} numberOfLines={1}>
              {orientation === 'white' ? game.black : game.white}
            </Text>
            {(orientation === 'white' ? game.blackElo : game.whiteElo) && (
              <Text style={styles.stripElo}>
                ({orientation === 'white' ? game.blackElo : game.whiteElo})
              </Text>
            )}
          </View>

          <Pressable
            onPress={() =>
              setBoardTheme((prev) => (prev === 'monochrome' ? 'classic' : 'monochrome'))
            }
            style={styles.themeBtn}
          >
            <View style={styles.miniGrid2x2}>
              <View
                style={[
                  styles.miniGridCell,
                  { backgroundColor: boardTheme === 'classic' ? '#ebecd0' : '#191b22' },
                ]}
              />
              <View
                style={[
                  styles.miniGridCell,
                  { backgroundColor: boardTheme === 'classic' ? '#739552' : '#3f424e' },
                ]}
              />
              <View
                style={[
                  styles.miniGridCell,
                  { backgroundColor: boardTheme === 'classic' ? '#739552' : '#3f424e' },
                ]}
              />
              <View
                style={[
                  styles.miniGridCell,
                  { backgroundColor: boardTheme === 'classic' ? '#ebecd0' : '#191b22' },
                ]}
              />
            </View>
            <Text style={styles.themeBtnText}>
              {boardTheme === 'classic' ? 'Green' : 'Dark'}
            </Text>
          </Pressable>
        </View>

        {/* EvalBar + Interactive Chessboard */}
        <View style={styles.boardRow}>
          <EvalBar evaluation={activeEval} orientation={orientation} height={boardSize} />
          <ChessBoardView
            fen={boardPosition}
            size={boardSize}
            orientation={orientation}
            theme={boardTheme}
            highlightFrom={highlightFrom}
            highlightTo={highlightTo}
            badgeSquare={activeMove ? activeMove.to : undefined}
            badgeClassification={activeMove ? activeMove.classification : undefined}
            arrows={arrows}
            animationDurationMs={160}
            interactive
            onMovePiece={handlePieceMove}
          />
        </View>

        {/* Bottom Player Strip + Playback Controls */}
        <View style={styles.bottomControls}>
          <View style={styles.playerStripLeft}>
            <View
              style={[
                styles.miniSquare,
                orientation === 'white' ? styles.lightSquare : styles.darkSquare,
              ]}
            />
            <Text style={styles.stripName} numberOfLines={1}>
              {orientation === 'white' ? game.white : game.black}
            </Text>
            {(orientation === 'white' ? game.whiteElo : game.blackElo) && (
              <Text style={styles.stripElo}>
                ({orientation === 'white' ? game.whiteElo : game.blackElo})
              </Text>
            )}
          </View>

          <View style={styles.playbackPill}>
            <Pressable
              onPress={() => {
                setIsPlaying(false);
                selectPly(0);
              }}
              disabled={currentPly === 0 && !isExploring}
              style={[styles.playNavBtn, currentPly === 0 && !isExploring && styles.btnDisabled]}
            >
              <ChevronsLeft size={16} color={COLORS.textSilver} />
            </Pressable>

            <Pressable
              onPress={() => {
                setIsPlaying(false);
                if (isExploring) {
                  undoExplore();
                } else {
                  selectPly(currentPly - 1);
                }
              }}
              disabled={currentPly === 0 && !isExploring}
              style={[styles.playNavBtn, currentPly === 0 && !isExploring && styles.btnDisabled]}
            >
              <ChevronLeft size={16} color={COLORS.textSilver} />
            </Pressable>

            <Pressable
              onPress={() => setIsPlaying((prev) => !prev)}
              disabled={maxNavigablePly === 0}
              style={[styles.playMainBtn, maxNavigablePly === 0 && styles.btnDisabled]}
            >
              {isPlaying ? (
                <Pause size={16} color={COLORS.inset} />
              ) : (
                <Play size={16} color={COLORS.inset} />
              )}
            </Pressable>

            <Pressable
              onPress={() => {
                setIsPlaying(false);
                selectPly(currentPly + 1);
              }}
              disabled={currentPly >= maxNavigablePly}
              style={[styles.playNavBtn, currentPly >= maxNavigablePly && styles.btnDisabled]}
            >
              <ChevronRight size={16} color={COLORS.textSilver} />
            </Pressable>

            <Pressable
              onPress={() => {
                setIsPlaying(false);
                selectPly(maxNavigablePly);
              }}
              disabled={currentPly >= maxNavigablePly}
              style={[styles.playNavBtn, currentPly >= maxNavigablePly && styles.btnDisabled]}
            >
              <ChevronsRight size={16} color={COLORS.textSilver} />
            </Pressable>
          </View>
        </View>

        {/* Feedback, Accuracy Summary, Eval Chart, and Move List */}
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

        {analysis && (
          <>
            <SummaryPanel
              game={game}
              whiteSummary={analysis.whiteSummary}
              blackSummary={analysis.blackSummary}
            />
            <EvalChart
              startingEval={analysis.startingEval}
              moves={analysis.moves}
              currentPly={currentPly}
              onSelectPly={(ply) => {
                setIsPlaying(false);
                selectPly(ply);
              }}
            />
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
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  topBar: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(7, 7, 9, 0.94)',
  },
  topBarInner: {
    height: 52,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topBarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.button,
    borderWidth: 1,
    borderColor: COLORS.borderCard,
    backgroundColor: COLORS.card,
  },
  topBarBtnText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
    color: COLORS.textSoft,
  },
  analyzeStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pctText: {
    fontFamily: FONTS.monoMedium,
    fontSize: 12,
    color: COLORS.textPrimary,
  },
  stopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.borderCard,
    backgroundColor: COLORS.card,
  },
  stopBtnText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11,
    color: COLORS.textSilver,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 14,
    gap: 12,
  },
  errorBox: {
    borderRadius: RADII.button,
    borderWidth: 1,
    borderColor: COLORS.errorBorder,
    backgroundColor: COLORS.errorBg,
    padding: 10,
  },
  errorText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12.5,
    color: COLORS.errorText,
  },
  playerStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 2,
  },
  playerStripLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  miniSquare: {
    width: 10,
    height: 10,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  darkSquare: {
    backgroundColor: '#16171d',
  },
  lightSquare: {
    backgroundColor: COLORS.textSoft,
  },
  stripName: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12.5,
    color: COLORS.textSoft,
    flexShrink: 1,
  },
  stripElo: {
    fontFamily: FONTS.monoRegular,
    fontSize: 11.5,
    color: '#8e8e96',
  },
  themeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.button,
    borderWidth: 1,
    borderColor: COLORS.borderCard,
    backgroundColor: COLORS.card,
  },
  miniGrid2x2: {
    width: 12,
    height: 12,
    borderRadius: 2,
    overflow: 'hidden',
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderWidth: 1,
    borderColor: COLORS.borderActive,
  },
  miniGridCell: {
    width: 5,
    height: 5,
  },
  themeBtnText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11,
    color: COLORS.textSilver,
  },
  boardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  bottomControls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 2,
  },
  playbackPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: RADII.inset,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 4,
  },
  playNavBtn: {
    padding: 6,
    borderRadius: RADII.button,
  },
  playMainBtn: {
    padding: 6,
    borderRadius: RADII.button,
    backgroundColor: COLORS.textPrimary,
  },
  btnDisabled: {
    opacity: 0.35,
  },
});
