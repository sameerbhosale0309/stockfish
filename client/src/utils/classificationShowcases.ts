import { Chess } from 'chess.js';
import type { MoveClassification } from '../types/chess';

export interface ClassificationShowcase {
  classification: MoveClassification;
  moveLabel: string;
  san: string;
  fenBefore: string;
  fenAfter: string;
  from: string;
  to: string;
  bestMoveSan?: string;
  bestFrom?: string;
  bestTo?: string;
  evalShift: string;
  tagline: string;
  description: string;
}

function buildShowcase(params: {
  classification: MoveClassification;
  moveNumberPrefix: string;
  fenBefore: string;
  san: string;
  bestSan?: string;
  evalShift: string;
  tagline: string;
  description: string;
}): ClassificationShowcase {
  const chess = new Chess(params.fenBefore);
  const played = chess.move(params.san);

  let bestFrom: string | undefined;
  let bestTo: string | undefined;
  if (params.bestSan) {
    const bestBoard = new Chess(params.fenBefore);
    const bestMove = bestBoard.move(params.bestSan);
    bestFrom = bestMove.from;
    bestTo = bestMove.to;
  }

  return {
    classification: params.classification,
    moveLabel: `${params.moveNumberPrefix} ${played.san}`,
    san: played.san,
    fenBefore: params.fenBefore,
    fenAfter: chess.fen(),
    from: played.from,
    to: played.to,
    bestMoveSan: params.bestSan,
    bestFrom,
    bestTo,
    evalShift: params.evalShift,
    tagline: params.tagline,
    description: params.description,
  };
}

export const CLASSIFICATION_SHOWCASES: ClassificationShowcase[] = [
  buildShowcase({
    classification: 'brilliant',
    moveNumberPrefix: '16.',
    // Paul Morphy's Opera Game: 16. Qb8+!! forcing 16... Nxb8 17. Rd8#
    fenBefore: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16',
    san: 'Qb8+',
    evalShift: '+6.4 → M2',
    tagline: 'Decisive sacrifice for mate',
    description:
      'Morphy sacrifices his Queen on b8 to deflect the knight and deliver checkmate on d8 next move.',
  }),
  buildShowcase({
    classification: 'great',
    moveNumberPrefix: '13.',
    // Only-move exchange sacrifice keeping the crushing attack
    fenBefore: '3rkb1r/p2nqppp/5n2/1B2p1B1/4P3/1Q6/PPP2PPP/2KR3R w k - 3 13',
    san: 'Rxd7',
    evalShift: '+1.8 → +4.2',
    tagline: 'Critical only move',
    description:
      'The single tactical strike that keeps the initiative alive while every quieter continuation lets Black consolidate.',
  }),
  buildShowcase({
    classification: 'best',
    moveNumberPrefix: '3.',
    fenBefore: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
    san: 'Bb5',
    evalShift: '+0.2 → +0.3',
    tagline: 'Top Stockfish 19 choice',
    description:
      'Matches the latest Stockfish 19’s highest-evaluated continuation, putting immediate pressure on Black’s e5 defender.',
  }),
  buildShowcase({
    classification: 'good',
    moveNumberPrefix: '3...',
    fenBefore: 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
    san: 'Nf6',
    evalShift: '+0.3 → +0.3',
    tagline: 'Solid, balanced reply',
    description:
      'Develops a piece toward the center with minimal evaluation loss, keeping the position completely sound.',
  }),
  buildShowcase({
    classification: 'inaccuracy',
    moveNumberPrefix: '5.',
    fenBefore: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 4 5',
    san: 'a3',
    bestSan: 'd3',
    evalShift: '+0.3 → -0.2',
    tagline: 'Small positional slip',
    description:
      'A slow prophylaxis move losing roughly half a pawn. Supporting the center with d3 keeps stronger tempo.',
  }),
  buildShowcase({
    classification: 'mistake',
    moveNumberPrefix: '3...',
    fenBefore: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
    san: 'Be7',
    bestSan: 'Bc5',
    evalShift: '+0.2 → +1.1',
    tagline: 'Noticeable loss of control',
    description:
      'Allows White easy central expansion and initiative. Active development with Bc5 keeps equal counterplay.',
  }),
  buildShowcase({
    classification: 'miss',
    moveNumberPrefix: '24.',
    fenBefore: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 24',
    san: 'Kf1',
    bestSan: 'Re8#',
    evalShift: 'M1 → +0.2',
    tagline: 'Missed winning tactic or mate',
    description:
      'White overlooks a back-rank checkmate with Re8# and lets Black escape with h6.',
  }),
  buildShowcase({
    classification: 'blunder',
    moveNumberPrefix: '4.',
    fenBefore: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 4',
    san: 'Ke2',
    bestSan: 'O-O',
    evalShift: '+0.3 → -2.9',
    tagline: 'Major tactical error',
    description:
      'Stepping the king into the center blocks the queen and forfeits king safety; castling O-O keeps White comfortable.',
  }),
];
