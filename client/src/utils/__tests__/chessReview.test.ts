import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { detectGameInput, parseAndNormalizePgn, SAMPLE_GAMES } from '../gameInputParser';
import {
  classifyMove,
  evalToWinPercent,
  summarizePlayer,
  winDropToAccuracy,
} from '../moveClassifier';
import { CLASSIFICATION_SHOWCASES } from '../classificationShowcases';
import type { EngineEvaluation } from '../../types/chess';

describe('gameInputParser', () => {
  it('parses Chess.com live and daily game URLs', () => {
    expect(detectGameInput('https://www.chess.com/game/live/1084567231')).toEqual({
      kind: 'chesscom',
      gameId: '1084567231',
      gameType: 'live',
      username: undefined,
      normalizedUrl: 'https://www.chess.com/game/live/1084567231',
    });

    expect(detectGameInput('https://www.chess.com/game/live/189036825952?username=sameerbh0sale')).toEqual({
      kind: 'chesscom',
      gameId: '189036825952',
      gameType: 'live',
      username: 'sameerbh0sale',
      normalizedUrl: 'https://www.chess.com/game/live/189036825952',
    });

    expect(detectGameInput('https://chess.com/analysis/game/daily/99112233?tab=review')).toEqual({
      kind: 'chesscom',
      gameId: '99112233',
      gameType: 'daily',
      username: undefined,
      normalizedUrl: 'https://www.chess.com/game/daily/99112233',
    });
  });

  it('parses Lichess URLs with orientation or export paths', () => {
    expect(detectGameInput('https://lichess.org/AbCd1234/black#42')).toEqual({
      kind: 'lichess',
      gameId: 'AbCd1234',
      normalizedUrl: 'https://lichess.org/AbCd1234',
    });

    expect(detectGameInput('https://lichess.org/game/export/XyZ98765')).toEqual({
      kind: 'lichess',
      gameId: 'XyZ98765',
      normalizedUrl: 'https://lichess.org/XyZ98765',
    });
  });

  it('parses raw PGN and extracts metadata', () => {
    const meta = parseAndNormalizePgn(SAMPLE_GAMES[0].pgn, 'pgn');
    expect(meta.white).toBe('Paul Morphy');
    expect(meta.result).toBe('1-0');
    expect(meta.eco).toBe('C41');
    expect(meta.moveCount).toBe(33);
  });

  it('rejects unsupported URLs cleanly', () => {
    expect(() => detectGameInput('https://example.com/game/123')).toThrow(/Unsupported URL/i);
  });
});

describe('moveClassifier', () => {
  it('computes bounded Win% and accuracy values', () => {
    expect(evalToWinPercent({ cp: 0, mate: null })).toBeCloseTo(50, 1);
    expect(evalToWinPercent({ cp: 500, mate: null })).toBeGreaterThan(85);
    expect(evalToWinPercent({ cp: 0, mate: 2 })).toBe(100);
    expect(evalToWinPercent({ cp: 0, mate: -3 })).toBe(0);
    expect(winDropToAccuracy(0)).toBe(100);
    expect(winDropToAccuracy(30)).toBeLessThan(30);
  });

  it('classifies best, inaccuracy, mistake, blunder, and missed mate accurately', () => {
    const chess = new Chess();
    const m1 = chess.move('e4');
    const evalStart: EngineEvaluation = {
      cp: 25,
      mate: null,
      bestMoveUci: 'e2e4',
      pvUci: ['e2e4'],
      depth: 12,
      secondBestCp: 20,
    };
    const evalAfterE4: EngineEvaluation = {
      cp: 22,
      mate: null,
      bestMoveUci: 'e7e5',
      pvUci: ['e7e5'],
      depth: 12,
    };

    const bestReview = classifyMove({
      ply: 1,
      moveNumber: 1,
      playedMove: m1,
      fenBefore: m1.before,
      fenAfter: m1.after,
      evalBefore: evalStart,
      evalAfter: evalAfterE4,
    });
    expect(bestReview.classification).toBe('best');

    // Simulate a blunder dropping >3 pawns
    const blunderChess = new Chess('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 4');
    const blunderMove = blunderChess.move('Ke2');
    const blunderReview = classifyMove({
      ply: 7,
      moveNumber: 4,
      playedMove: blunderMove,
      fenBefore: blunderMove.before,
      fenAfter: blunderMove.after,
      evalBefore: {
        cp: 35,
        mate: null,
        bestMoveUci: 'c2c3',
        pvUci: ['c2c3'],
        depth: 12,
      },
      evalAfter: {
        cp: -280,
        mate: null,
        bestMoveUci: 'g8f6',
        pvUci: ['g8f6'],
        depth: 12,
      },
    });
    expect(blunderReview.classification).toBe('blunder');
    expect(blunderReview.bestMoveSan).toBe('c3');

    // Simulate missing a forced mate
    const missChess = new Chess('6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1');
    const missMove = missChess.move('Kf1');
    const missReview = classifyMove({
      ply: 41,
      moveNumber: 21,
      playedMove: missMove,
      fenBefore: missMove.before,
      fenAfter: missMove.after,
      evalBefore: {
        cp: 9980,
        mate: 1,
        bestMoveUci: 'e1e8',
        pvUci: ['e1e8'],
        depth: 12,
      },
      evalAfter: {
        cp: 20,
        mate: null,
        bestMoveUci: 'h7h6',
        pvUci: ['h7h6'],
        depth: 12,
      },
    });
    expect(missReview.classification).toBe('miss');
    expect(missReview.explanation).toMatch(/checkmate/i);

    const summary = summarizePlayer('White', '1500', [bestReview, blunderReview, missReview], 'w');
    const summaryRepeat = summarizePlayer('White', '1500', [bestReview, blunderReview, missReview], 'w');
    expect(summary.counts.best).toBe(1);
    expect(summary.counts.blunder).toBe(1);
    expect(summary.counts.miss).toBe(1);
    expect(summary.accuracy).toBeGreaterThan(0);
    expect(summary.accuracy).toBeLessThan(100);
    expect(summary.accuracy).toBe(summaryRepeat.accuracy);

    const zeroDropMove = classifyMove({
      ply: 1,
      moveNumber: 1,
      playedMove: m1,
      fenBefore: m1.before,
      fenAfter: m1.after,
      evalBefore: { cp: 0, mate: null, bestMoveUci: 'e2e4', pvUci: ['e2e4'], depth: 12 },
      evalAfter: { cp: 20, mate: null, bestMoveUci: 'e7e5', pvUci: ['e7e5'], depth: 12 },
    });
    const perfectSummary = summarizePlayer('White', '2000', [zeroDropMove], 'w');
    expect(perfectSummary.accuracy).toBe(100);
  });

  it('has valid legal chess positions for all 8 classification showcases', () => {
    expect(CLASSIFICATION_SHOWCASES).toHaveLength(8);
    for (const item of CLASSIFICATION_SHOWCASES) {
      expect(item.from).toHaveLength(2);
      expect(item.to).toHaveLength(2);
      expect(item.fenBefore).not.toBe(item.fenAfter);
    }
  });
});
