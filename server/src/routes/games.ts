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

const MAX_INPUT_CHARS = 100_000;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_SOURCE_HOSTS = new Set(['chess.com', 'www.chess.com', 'lichess.org', 'www.lichess.org']);

function validateOptionalSourceUrl(rawUrl: unknown): string | undefined {
  if (rawUrl === undefined || rawUrl === null || rawUrl === '') {
    return undefined;
  }
  if (typeof rawUrl !== 'string' || rawUrl.length > 512) {
    throw new Error('Invalid sourceUrl format.');
  }
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' || !ALLOWED_SOURCE_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error('sourceUrl must be an HTTPS Chess.com or Lichess URL.');
  }
  return parsed.toString();
}

function validateAccuracy(raw: unknown): number | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || raw > 100) {
    throw new Error('Accuracy values must be numbers between 0 and 100.');
  }
  return Math.round(raw * 10) / 10;
}

export function createGamesRouter(repository: GameRepository): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'chess-review-api' });
  });

  router.post('/fetch', async (req, res) => {
    const rawInput = typeof req.body?.input === 'string' ? req.body.input : '';
    if (rawInput.length > MAX_INPUT_CHARS) {
      res.status(413).json({ error: 'Input exceeds maximum allowed size.' });
      return;
    }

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
    const body = req.body ?? {};
    const rawPgn = typeof body.pgn === 'string' ? body.pgn.trim() : '';
    const rawWhite = typeof body.white === 'string' ? body.white.trim().slice(0, 80) : '';
    const rawBlack = typeof body.black === 'string' ? body.black.trim().slice(0, 80) : '';
    const source: 'chesscom' | 'lichess' | 'pgn' =
      body.source === 'chesscom' || body.source === 'lichess' || body.source === 'pgn'
        ? body.source
        : 'pgn';

    if (!rawPgn || !rawWhite || !rawBlack) {
      res.status(400).json({ error: 'pgn, white, and black are required.' });
      return;
    }
    if (rawPgn.length > MAX_INPUT_CHARS) {
      res.status(413).json({ error: 'PGN exceeds maximum allowed size.' });
      return;
    }

    try {
      validateAndNormalizePgn(rawPgn, source);
      const safeSourceUrl = validateOptionalSourceUrl(body.sourceUrl);
      const whiteAccuracy = validateAccuracy(body.whiteAccuracy);
      const blackAccuracy = validateAccuracy(body.blackAccuracy);

      const saved = await repository.save({
        source,
        sourceUrl: safeSourceUrl,
        pgn: rawPgn,
        white: rawWhite,
        black: rawBlack,
        whiteAccuracy,
        blackAccuracy,
      });
      res.status(201).json({ game: saved });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid game payload.';
      res.status(400).json({ error: message });
    }
  });

  router.get('/:id', async (req, res) => {
    if (!UUID_REGEX.test(req.params.id)) {
      res.status(400).json({ error: 'Invalid game ID format.' });
      return;
    }
    const found = await repository.findById(req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Saved game not found.' });
      return;
    }
    res.json({ game: found });
  });

  return router;
}
