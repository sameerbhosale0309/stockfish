import { Router } from 'express';
import { Chess } from 'chess.js';
import { detectGameInput } from '../services/gameParser.js';
import { fetchLichessPgn } from '../services/lichessService.js';
import { fetchChessComPgn } from '../services/chessComService.js';
import { GameRepository } from '../repositories/gameRepository.js';

export interface NormalizedGamePayload {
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

function validateAndNormalizePgn(
  pgn: string,
  source: 'chesscom' | 'lichess' | 'pgn',
  sourceUrl?: string
): NormalizedGamePayload {
  const chess = new Chess();
  try {
    chess.loadPgn(pgn, { strict: false });
  } catch {
    throw new Error('The provided PGN could not be parsed. Check that it contains valid moves.');
  }

  const history = chess.history();
  if (history.length === 0) {
    throw new Error('No chess moves were found in the provided game.');
  }

  const headers = chess.header();
  return {
    source,
    sourceUrl,
    pgn,
    white: headers.White || 'White',
    black: headers.Black || 'Black',
    whiteElo: headers.WhiteElo && headers.WhiteElo !== '?' ? headers.WhiteElo : undefined,
    blackElo: headers.BlackElo && headers.BlackElo !== '?' ? headers.BlackElo : undefined,
    result: headers.Result || '*',
    event: headers.Event && headers.Event !== '?' ? headers.Event : undefined,
    date: headers.Date && headers.Date !== '????.??.??' ? headers.Date : undefined,
    eco: headers.ECO || undefined,
    opening: headers.Opening || undefined,
    timeControl: headers.TimeControl && headers.TimeControl !== '-' ? headers.TimeControl : undefined,
    moveCount: history.length,
  };
}

export function createGamesRouter(repository: GameRepository): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'chess-review-api' });
  });

  router.post('/fetch', async (req, res) => {
    const rawInput = typeof req.body?.input === 'string' ? req.body.input : '';

    try {
      const detected = detectGameInput(rawInput);

      let pgn: string;
      let sourceUrl: string | undefined;

      if (detected.kind === 'lichess') {
        pgn = await fetchLichessPgn(detected.gameId);
        sourceUrl = detected.normalizedUrl;
      } else if (detected.kind === 'chesscom') {
        pgn = await fetchChessComPgn(detected.gameId, detected.gameType, detected.username);
        sourceUrl = detected.normalizedUrl;
      } else {
        pgn = detected.pgn;
      }

      const game = validateAndNormalizePgn(pgn, detected.kind, sourceUrl);
      res.json({ game });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load game.';
      res.status(422).json({ error: message });
    }
  });

  // Optional stateless/in-memory persistence endpoints (ready for MongoDB swap)
  router.get('/', async (_req, res) => {
    const recent = await repository.listRecent(10);
    res.json({ games: recent });
  });

  router.post('/', async (req, res) => {
    const { source, sourceUrl, pgn, white, black, whiteAccuracy, blackAccuracy } = req.body ?? {};
    if (!pgn || !white || !black) {
      res.status(400).json({ error: 'pgn, white, and black are required.' });
      return;
    }
    const saved = await repository.save({
      source: source || 'pgn',
      sourceUrl,
      pgn,
      white,
      black,
      whiteAccuracy,
      blackAccuracy,
    });
    res.status(201).json({ game: saved });
  });

  router.get('/:id', async (req, res) => {
    const found = await repository.findById(req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Saved game not found.' });
      return;
    }
    res.json({ game: found });
  });

  return router;
}
