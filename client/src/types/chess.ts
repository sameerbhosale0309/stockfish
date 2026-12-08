export type MoveClassification =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'
  | 'miss';

export interface EngineEvaluation {
  /** Centipawns from White's perspective (positive = White advantage) */
  cp: number;
  /** Mate in N from White's perspective (positive = White mates, negative = Black mates) */
  mate: number | null;
  /** Engine's top move in UCI format (e.g., "e2e4", "e7e8q") */
  bestMoveUci: string;
  /** Principal variation in UCI */
  pvUci: string[];
  /** Search depth reached */
  depth: number;
  /** Second-best move eval in centipawns from White's perspective (MultiPV=2) */
  secondBestCp?: number;
}

export interface MoveReview {
  ply: number;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  uci: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: EngineEvaluation;
  evalAfter: EngineEvaluation;
  /** White's win probability (0–100) before this move */
  winPctBefore: number;
  /** White's win probability (0–100) after this move */
  winPctAfter: number;
  /** Win probability drop from the moving player's perspective (0–100) */
  winPctDrop: number;
  /** Centipawn loss from the moving player's perspective (>= 0) */
  cpLoss: number;
  classification: MoveClassification;
  bestMoveUci: string;
  bestMoveSan: string;
  explanation: string;
}

export type ClassificationCounts = Record<MoveClassification, number>;

export interface PlayerSummary {
  name: string;
  elo?: string;
  accuracy: number;
  counts: ClassificationCounts;
}

export interface GameMetadata {
  source: 'chesscom' | 'lichess' | 'pgn';
  sourceUrl?: string;
  pgn: string;
  white: string;
  black: string;
  whiteElo?: string;
  blackElo?: string;
  result: string;
  event?: string;
  date?: string;
  eco?: string;
  opening?: string;
  timeControl?: string;
  moveCount: number;
}

export interface GameAnalysisResult {
  game: GameMetadata;
  startingEval: EngineEvaluation;
  moves: MoveReview[];
  whiteSummary: PlayerSummary;
  blackSummary: PlayerSummary;
}
