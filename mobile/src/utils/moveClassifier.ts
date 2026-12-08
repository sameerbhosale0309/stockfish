import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';
import type {
  ClassificationCounts,
  EngineEvaluation,
  MoveClassification,
  MoveReview,
  PlayerSummary,
} from '../types/chess';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 0,
};

const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

export function findCheckedKingSquare(fen: string): string | null {
  try {
    const chess = new Chess(fen);
    if (!chess.inCheck()) return null;
    const turn = chess.turn();
    for (const row of chess.board()) {
      for (const cell of row) {
        if (cell && cell.type === 'k' && cell.color === turn) {
          return cell.square;
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function getTerminalEvaluation(fen: string): EngineEvaluation | null {
  const chess = new Chess(fen);
  if (chess.isCheckmate()) {
    const sideToMove = chess.turn();
    const winnerSign = sideToMove === 'w' ? -1 : 1;
    return {
      cp: winnerSign * 10000,
      mate: 0,
      bestMoveUci: '',
      pvUci: [],
      depth: 0,
    };
  }
  if (
    chess.isDraw() ||
    chess.isStalemate() ||
    chess.isThreefoldRepetition() ||
    chess.isInsufficientMaterial()
  ) {
    return {
      cp: 0,
      mate: null,
      bestMoveUci: '',
      pvUci: [],
      depth: 0,
    };
  }
  return null;
}

/**
 * Lichess empirical centipawn-to-win-probability curve (0..100 for White).
 */
export function evalToWinPercent(evaluation: Pick<EngineEvaluation, 'cp' | 'mate'>): number {
  if (evaluation.mate !== null) {
    if (evaluation.mate > 0) return 100;
    if (evaluation.mate < 0) return 0;
    return evaluation.cp >= 0 ? 100 : 0;
  }
  const clamped = Math.max(-1500, Math.min(1500, evaluation.cp));
  const win = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
  return Math.max(0, Math.min(100, win));
}

/**
 * Standard Lichess per-move accuracy formula from win% drop (0..100).
 */
export function winDropToAccuracy(winPctDrop: number): number {
  const drop = Math.max(0, winPctDrop);
  if (drop === 0) return 100;
  const raw = 103.1668 * Math.exp(-0.04354 * drop) - 3.1669;
  return Math.max(0, Math.min(100, raw));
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

export function uciToSan(fen: string, uci: string): string {
  if (!uci || uci.length < 4) return '';
  try {
    const chess = new Chess(fen);
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? (uci[4] as 'q' | 'r' | 'b' | 'n') : undefined;
    const move = chess.move({ from, to, promotion });
    return move ? move.san : uci;
  } catch {
    return uci;
  }
}

function getMaterialBalanceCp(fen: string, perspective: 'w' | 'b'): number {
  const chess = new Chess(fen);
  let total = 0;
  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq) continue;
      const val = PIECE_VALUES[sq.type];
      total += sq.color === perspective ? val : -val;
    }
  }
  return total;
}

function isLikelySacrifice(
  fenBefore: string,
  fenAfter: string,
  playedMove: Move,
  evalAfter: EngineEvaluation
): boolean {
  const mover = playedMove.color;
  const matBefore = getMaterialBalanceCp(fenBefore, mover);
  const matAfter = getMaterialBalanceCp(fenAfter, mover);

  const afterBoard = new Chess(fenAfter);
  const movedPieceValue = PIECE_VALUES[playedMove.piece];
  const enemyReplies = afterBoard.moves({ verbose: true });
  const capturesMovedSquare = enemyReplies.filter((m) => m.to === playedMove.to);
  const isCaptureSacrifice = capturesMovedSquare.some((reply) => {
    const attackerVal = PIECE_VALUES[reply.piece];
    return attackerVal < movedPieceValue || !afterBoard.isAttacked(playedMove.to as Square, mover);
  });

  const bestReplyCapturesUs =
    evalAfter.bestMoveUci.slice(2, 4) === playedMove.to && capturesMovedSquare.length > 0;

  const netMaterialDrop = matBefore - matAfter;

  return (
    (playedMove.piece !== 'p' && (isCaptureSacrifice || bestReplyCapturesUs)) ||
    netMaterialDrop >= 150
  );
}

function detectMissedTacticOrMate(
  fenBefore: string,
  mover: 'w' | 'b',
  evalBefore: EngineEvaluation,
  evalAfter: EngineEvaluation,
  bestMoveUci: string
): boolean {
  const sign = mover === 'w' ? 1 : -1;

  const hadMate = evalBefore.mate !== null && evalBefore.mate * sign > 0;
  const keptMate = evalAfter.mate !== null && evalAfter.mate * sign > 0;
  if (hadMate && !keptMate) {
    return true;
  }

  const winBefore = mover === 'w' ? evalToWinPercent(evalBefore) : 100 - evalToWinPercent(evalBefore);
  const winAfter = mover === 'w' ? evalToWinPercent(evalAfter) : 100 - evalToWinPercent(evalAfter);
  const winDrop = winBefore - winAfter;

  if (winBefore >= 68 && winDrop >= 10 && winAfter >= 45) {
    try {
      const chess = new Chess(fenBefore);
      const bestMove = chess.move({
        from: bestMoveUci.slice(0, 2),
        to: bestMoveUci.slice(2, 4),
        promotion: bestMoveUci.length > 4 ? (bestMoveUci[4] as 'q' | 'r' | 'b' | 'n') : undefined,
      });
      if (bestMove && (bestMove.captured || bestMove.san.includes('+'))) {
        return true;
      }
    } catch {
      return false;
    }
  }

  return false;
}

function buildMoveExplanation(params: {
  classification: MoveClassification;
  playedMove: Move;
  fenBefore: string;
  fenAfter: string;
  bestMoveSan: string;
  bestMoveUci: string;
  evalBefore: EngineEvaluation;
  evalAfter: EngineEvaluation;
  cpLoss: number;
}): string {
  const {
    classification,
    playedMove,
    fenBefore,
    fenAfter,
    bestMoveSan,
    bestMoveUci,
    evalBefore,
    evalAfter,
    cpLoss,
  } = params;

  const mover = playedMove.color;
  const sign = mover === 'w' ? 1 : -1;
  const san = playedMove.san;

  if (san.endsWith('#')) {
    return `${san} delivers checkmate and ends the game immediately.`;
  }
  if (classification === 'brilliant') {
    return `Brilliant sacrifice: ${san} gives up material to seize decisive attacking momentum.`;
  }
  if (classification === 'great') {
    return `Great find: ${san} was the single move that keeps control.`;
  }
  if (classification === 'best') {
    if (evalAfter.mate !== null && evalAfter.mate * sign > 0) {
      return `${san} is the top engine move, keeping a forced mate in ${Math.abs(evalAfter.mate)}.`;
    }
    if (playedMove.captured) {
      return `${san} is the strongest continuation, winning material cleanly.`;
    }
    return `${san} matches the latest Stockfish 19's top choice for this position.`;
  }
  if (classification === 'good') {
    return bestMoveSan && bestMoveSan !== san
      ? `${san} is a solid move. ${bestMoveSan} was slightly more precise.`
      : `${san} keeps a solid, balanced position.`;
  }

  if (
    evalBefore.mate !== null &&
    evalBefore.mate * sign > 0 &&
    (evalAfter.mate === null || evalAfter.mate * sign <= 0)
  ) {
    return `${san} misses a forced checkmate. ${bestMoveSan} led to a winning mating attack.`;
  }

  if (evalAfter.mate !== null && evalAfter.mate * sign < 0) {
    return `${san} walks into a forced mate in ${Math.abs(evalAfter.mate)}. ${bestMoveSan} was required to defend.`;
  }

  if (evalAfter.bestMoveUci.length >= 4) {
    try {
      const afterChess = new Chess(fenAfter);
      const reply = afterChess.move({
        from: evalAfter.bestMoveUci.slice(0, 2),
        to: evalAfter.bestMoveUci.slice(2, 4),
        promotion:
          evalAfter.bestMoveUci.length > 4
            ? (evalAfter.bestMoveUci[4] as 'q' | 'r' | 'b' | 'n')
            : undefined,
      });

      if (reply) {
        if (reply.captured && reply.to === playedMove.to) {
          return `Moving to ${playedMove.to} leaves your ${PIECE_NAMES[playedMove.piece]} vulnerable to ${reply.san}. Play ${bestMoveSan} instead.`;
        }
        if (reply.captured) {
          return `This leaves your ${PIECE_NAMES[reply.captured]} on ${reply.to} undefended against ${reply.san}. ${bestMoveSan} protects the position.`;
        }
        if (reply.san.includes('+')) {
          return `${san} weakens king safety and allows ${reply.san}. ${bestMoveSan} was stronger.`;
        }
      }
    } catch {
      // Ignore invalid PV edge cases
    }
  }

  if (bestMoveUci.length >= 4) {
    try {
      const beforeChess = new Chess(fenBefore);
      const bestMove = beforeChess.move({
        from: bestMoveUci.slice(0, 2),
        to: bestMoveUci.slice(2, 4),
        promotion:
          bestMoveUci.length > 4 ? (bestMoveUci[4] as 'q' | 'r' | 'b' | 'n') : undefined,
      });

      if (bestMove?.captured) {
        return `${san} misses a chance to capture the ${PIECE_NAMES[bestMove.captured]} with ${bestMoveSan}.`;
      }
      if (bestMove?.san.includes('+')) {
        return `${bestMoveSan} created immediate pressure with check; ${san} lets the advantage slip.`;
      }
    } catch {
      // Ignore
    }
  }

  const pawnLoss = (cpLoss / 100).toFixed(1);
  if (classification === 'miss') {
    return `${san} misses a key tactical opportunity. ${bestMoveSan} was the winning continuation.`;
  }
  if (classification === 'blunder') {
    return `${san} is a major blunder losing roughly ${pawnLoss} pawns. ${bestMoveSan} was much better.`;
  }
  if (classification === 'mistake') {
    return `${san} drops roughly ${pawnLoss} pawns of advantage. Playing ${bestMoveSan} keeps control.`;
  }
  return `${san} is a slight inaccuracy costing ${pawnLoss} pawns. ${bestMoveSan} was more accurate.`;
}

export function classifyMove(params: {
  ply: number;
  moveNumber: number;
  playedMove: Move;
  fenBefore: string;
  fenAfter: string;
  evalBefore: EngineEvaluation;
  evalAfter: EngineEvaluation;
}): MoveReview {
  const { ply, moveNumber, playedMove, fenBefore, fenAfter, evalBefore, evalAfter } = params;
  const color = playedMove.color;
  const sign = color === 'w' ? 1 : -1;
  const uci = `${playedMove.from}${playedMove.to}${playedMove.promotion ?? ''}`;

  const winPctBeforeWhite = evalToWinPercent(evalBefore);
  const winPctAfterWhite = evalToWinPercent(evalAfter);

  const winBeforeMover = color === 'w' ? winPctBeforeWhite : 100 - winPctBeforeWhite;
  const winAfterMover = color === 'w' ? winPctAfterWhite : 100 - winPctAfterWhite;
  const winPctDrop = Math.max(0, winBeforeMover - winAfterMover);

  const evalBeforeMover = evalBefore.cp * sign;
  const evalAfterMover = evalAfter.cp * sign;
  const cpLoss = Math.max(0, evalBeforeMover - evalAfterMover);

  const bestMoveUci = evalBefore.bestMoveUci || uci;
  const bestMoveSan = uciToSan(fenBefore, bestMoveUci) || playedMove.san;
  const isTopMove = uci === bestMoveUci || (winPctDrop <= 0.6 && cpLoss <= 12);

  let classification: MoveClassification;

  if (playedMove.san.endsWith('#')) {
    classification = isLikelySacrifice(fenBefore, fenAfter, playedMove, evalAfter)
      ? 'brilliant'
      : 'best';
  } else if (isTopMove) {
    const sacrifice = isLikelySacrifice(fenBefore, fenAfter, playedMove, evalAfter);
    const secondGapWin =
      evalBefore.secondBestCp !== undefined
        ? winBeforeMover -
          (color === 'w'
            ? evalToWinPercent({ cp: evalBefore.secondBestCp, mate: null })
            : 100 - evalToWinPercent({ cp: evalBefore.secondBestCp, mate: null }))
        : 0;

    if (sacrifice && winAfterMover >= 62 && evalBeforeMover < 850) {
      classification = 'brilliant';
    } else if (secondGapWin >= 12 && winAfterMover >= 45) {
      classification = 'great';
    } else {
      classification = 'best';
    }
  } else if (detectMissedTacticOrMate(fenBefore, color, evalBefore, evalAfter, bestMoveUci)) {
    classification = 'miss';
  } else if (
    cpLoss >= 200 ||
    winPctDrop >= 20 ||
    (winBeforeMover >= 70 && winAfterMover <= 40)
  ) {
    classification = 'blunder';
  } else if (cpLoss >= 80 || winPctDrop >= 10) {
    classification = 'mistake';
  } else if (cpLoss >= 30 || winPctDrop >= 4) {
    classification = 'inaccuracy';
  } else {
    classification = 'good';
  }

  const explanation = buildMoveExplanation({
    classification,
    playedMove,
    fenBefore,
    fenAfter,
    bestMoveSan,
    bestMoveUci,
    evalBefore,
    evalAfter,
    cpLoss,
  });

  return {
    ply,
    moveNumber,
    color,
    san: playedMove.san,
    uci,
    from: playedMove.from,
    to: playedMove.to,
    fenBefore,
    fenAfter,
    evalBefore,
    evalAfter,
    winPctBefore: winPctBeforeWhite,
    winPctAfter: winPctAfterWhite,
    winPctDrop,
    cpLoss,
    classification,
    bestMoveUci,
    bestMoveSan,
    explanation,
  };
}

export function createEmptyCounts(): ClassificationCounts {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
    miss: 0,
  };
}

function windowVolatilityWeight(moves: MoveReview[], index: number): number {
  const start = Math.max(0, index - 2);
  const end = Math.min(moves.length - 1, index + 2);
  const slice = moves.slice(start, end + 1);
  if (slice.length <= 1) return 1;

  const values = slice.map((m) => m.winPctAfter);
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  const variance =
    values.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / values.length;
  const stdDev = Math.sqrt(variance);
  return Math.max(0.5, Math.min(12, stdDev));
}

export function summarizePlayer(
  name: string,
  elo: string | undefined,
  moves: MoveReview[],
  color: 'w' | 'b'
): PlayerSummary {
  const counts = createEmptyCounts();
  const indexedPlayerMoves: Array<{ move: MoveReview; index: number }> = [];

  for (let i = 0; i < moves.length; i += 1) {
    if (moves[i].color === color) {
      indexedPlayerMoves.push({ move: moves[i], index: i });
      counts[moves[i].classification] += 1;
    }
  }

  if (indexedPlayerMoves.length === 0) {
    return { name, elo, accuracy: 100, counts };
  }

  let weightedSum = 0;
  let weightTotal = 0;
  let reciprocalSum = 0;

  for (const { move, index } of indexedPlayerMoves) {
    const moveAcc = winDropToAccuracy(move.winPctDrop);
    const weight = windowVolatilityWeight(moves, index);
    weightedSum += moveAcc * weight;
    weightTotal += weight;
    reciprocalSum += 1 / Math.max(1, moveAcc);
  }

  const weightedMean = weightTotal > 0 ? weightedSum / weightTotal : 100;
  const harmonicMean = indexedPlayerMoves.length / reciprocalSum;
  const combined = Math.max(0, Math.min(100, (weightedMean + harmonicMean) / 2));
  const accuracy = Math.round(combined * 10) / 10;

  return { name, elo, accuracy, counts };
}
