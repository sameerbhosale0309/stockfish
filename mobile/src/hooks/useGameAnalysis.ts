import { useCallback, useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type {
  AnalysisDepthPreset,
  EngineEvaluation,
  GameAnalysisResult,
  GameMetadata,
  MoveReview,
} from '../types/chess';
import { useStockfishEngine } from '../engine/StockfishBridge';
import {
  classifyMove,
  getTerminalEvaluation,
  summarizePlayer,
} from '../utils/moveClassifier';

const STANDARD_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const PRESET_CONFIG: Record<AnalysisDepthPreset, { depth: number }> = {
  fast: { depth: 10 },
  balanced: { depth: 12 },
  deep: { depth: 15 },
};

export interface AnalysisProgress {
  completedMoves: number;
  totalMoves: number;
  statusMessage: string;
}

export function useGameAnalysis() {
  const engine = useStockfishEngine();
  const [analysis, setAnalysis] = useState<GameAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progress, setProgress] = useState<AnalysisProgress>({
    completedMoves: 0,
    totalMoves: 0,
    statusMessage: '',
  });
  const [error, setError] = useState<string | null>(null);
  const runIdRef = useRef(0);

  const stopAnalysis = useCallback(() => {
    runIdRef.current += 1;
    engine.cancelAll();
    setIsAnalyzing(false);
  }, [engine]);

  useEffect(() => {
    return () => {
      engine.cancelAll();
    };
  }, [engine]);

  const analyzeGame = useCallback(
    async (game: GameMetadata, preset: AnalysisDepthPreset = 'balanced') => {
      stopAnalysis();
      const currentRunId = ++runIdRef.current;

      setError(null);
      setIsAnalyzing(true);

      try {
        const chess = new Chess();
        chess.loadPgn(game.pgn, { strict: false });
        const verboseMoves = chess.history({ verbose: true });

        if (verboseMoves.length === 0) {
          throw new Error('No moves to analyze.');
        }

        const totalMoves = verboseMoves.length;
        const { depth } = PRESET_CONFIG[preset];

        setProgress({
          completedMoves: 0,
          totalMoves,
          statusMessage: `Booting latest Stockfish 19 NNUE (Depth ${depth})…`,
        });

        await engine.resetGame();
        if (runIdRef.current !== currentRunId) return;

        const startingFen = verboseMoves[0].before;
        const isStandardStart = startingFen === STANDARD_START_FEN;

        const startingEval: EngineEvaluation = isStandardStart
          ? {
              cp: 0,
              mate: null,
              bestMoveUci: 'e2e4',
              pvUci: ['e2e4'],
              depth: 0,
            }
          : (getTerminalEvaluation(startingFen) ??
            (await engine.evaluatePosition(startingFen, {
              depth,
              multiPv: 2,
            })));

        if (runIdRef.current !== currentRunId) return;

        const reviewedMoves: MoveReview[] = [];
        let prevEval = startingEval;

        setAnalysis({
          game,
          startingEval,
          moves: [],
          whiteSummary: summarizePlayer(game.white, game.whiteElo, [], 'w'),
          blackSummary: summarizePlayer(game.black, game.blackElo, [], 'b'),
        });

        for (let i = 0; i < verboseMoves.length; i += 1) {
          if (runIdRef.current !== currentRunId) return;

          const move = verboseMoves[i];
          const ply = i + 1;
          const moveNumber = Math.floor(i / 2) + 1;

          setProgress({
            completedMoves: i,
            totalMoves,
            statusMessage: `Analyzing ${moveNumber}${move.color === 'w' ? '.' : '...'} ${move.san} (${ply}/${totalMoves})`,
          });

          const evalAfter =
            getTerminalEvaluation(move.after) ??
            (await engine.evaluatePosition(move.after, {
              depth,
              multiPv: 2,
            }));

          if (runIdRef.current !== currentRunId) return;

          const moveReview = classifyMove({
            ply,
            moveNumber,
            playedMove: move,
            fenBefore: move.before,
            fenAfter: move.after,
            evalBefore: prevEval,
            evalAfter,
          });

          reviewedMoves.push(moveReview);
          prevEval = evalAfter;

          setAnalysis({
            game,
            startingEval,
            moves: [...reviewedMoves],
            whiteSummary: summarizePlayer(game.white, game.whiteElo, reviewedMoves, 'w'),
            blackSummary: summarizePlayer(game.black, game.blackElo, reviewedMoves, 'b'),
          });
        }

        if (runIdRef.current !== currentRunId) return;

        setProgress({
          completedMoves: totalMoves,
          totalMoves,
          statusMessage: 'Analysis complete',
        });
        setIsAnalyzing(false);
      } catch (err) {
        if (runIdRef.current !== currentRunId) return;
        const message = err instanceof Error ? err.message : 'Stockfish analysis failed.';
        if (!/cancelled/i.test(message)) {
          setError(message);
        }
        setIsAnalyzing(false);
      }
    },
    [engine, stopAnalysis]
  );

  return {
    analysis,
    isAnalyzing,
    progress,
    error,
    analyzeGame,
    stopAnalysis,
    clearAnalysis: () => {
      stopAnalysis();
      setAnalysis(null);
      setError(null);
    },
  };
}
