import { Chess } from 'chess.js';
import type { GameMetadata } from '../types/chess';
import { getApiUrl } from './apiUrl';

export type ParsedInputSource =
  | {
      kind: 'chesscom';
      gameId: string;
      gameType: 'live' | 'daily';
      username?: string;
      normalizedUrl: string;
    }
  | {
      kind: 'lichess';
      gameId: string;
      normalizedUrl: string;
    }
  | {
      kind: 'pgn';
      pgn: string;
    };

const CHESS_COM_REGEX =
  /chess\.com\/(?:(?:analysis\/)?game\/)?(live|daily)(?:\/game)?\/(\d+)/i;

const LICHESS_REGEX =
  /lichess\.org\/(?:game\/export\/)?([a-zA-Z0-9]{8})(?:[a-zA-Z0-9]{4})?(?:\/(?:white|black))?(?:[?#].*)?$/i;

function extractChessComUsername(rawUrl: string): string | undefined {
  try {
    const url = new URL(rawUrl);
    const username = url.searchParams.get('username')?.trim();
    return username || undefined;
  } catch {
    const match = rawUrl.match(/[?&]username=([^&#\s]+)/i);
    return match?.[1] ? decodeURIComponent(match[1]) : undefined;
  }
}

export function detectGameInput(rawInput: string): ParsedInputSource {
  if (rawInput.length > 100_000) {
    throw new Error('Input is too large. Paste a single chess game URL or PGN.');
  }
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Paste a Chess.com URL, Lichess URL, or PGN to begin.');
  }

  const chessComMatch = trimmed.match(CHESS_COM_REGEX);
  if (chessComMatch) {
    const gameType = chessComMatch[1].toLowerCase() === 'daily' ? 'daily' : 'live';
    const gameId = chessComMatch[2];
    const username = extractChessComUsername(trimmed);
    return {
      kind: 'chesscom',
      gameId,
      gameType,
      username,
      normalizedUrl: `https://www.chess.com/game/${gameType}/${gameId}`,
    };
  }

  const lichessMatch = trimmed.match(LICHESS_REGEX);
  if (lichessMatch) {
    const gameId = lichessMatch[1];
    return {
      kind: 'lichess',
      gameId,
      normalizedUrl: `https://lichess.org/${gameId}`,
    };
  }

  if (/^https?:\/\//i.test(trimmed)) {
    if (/chess\.com/i.test(trimmed)) {
      throw new Error(
        'Unrecognized Chess.com link. Expected a URL like https://www.chess.com/game/live/123456789.'
      );
    }
    if (/lichess\.org/i.test(trimmed)) {
      throw new Error(
        'Unrecognized Lichess link. Expected a URL like https://lichess.org/abcdefgh.'
      );
    }
    throw new Error('Unsupported URL. Please paste a Chess.com URL, Lichess URL, or raw PGN.');
  }

  return { kind: 'pgn', pgn: trimmed };
}

export function parseAndNormalizePgn(
  pgn: string,
  source: 'chesscom' | 'lichess' | 'pgn',
  sourceUrl?: string
): GameMetadata {
  const chess = new Chess();
  try {
    chess.loadPgn(pgn, { strict: false });
  } catch {
    throw new Error('Invalid PGN format. Please verify the moves and try again.');
  }

  const moves = chess.history();
  if (moves.length === 0) {
    throw new Error('No legal moves found in the provided PGN.');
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
    timeControl:
      headers.TimeControl && headers.TimeControl !== '-' ? headers.TimeControl : undefined,
    moveCount: moves.length,
  };
}

async function fetchLichessDirect(gameId: string): Promise<string> {
  const res = await fetch(
    `https://lichess.org/game/export/${encodeURIComponent(
      gameId
    )}?clocks=true&evals=false&opening=true`,
    { headers: { Accept: 'application/x-chess-pgn' } }
  );
  if (!res.ok) {
    throw new Error(`Lichess returned status ${res.status}. Paste the PGN directly instead.`);
  }
  return (await res.text()).trim();
}

async function fetchChessComPubDirect(username: string, gameId: string): Promise<string | null> {
  const listRes = await fetch(
    `https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}/games/archives`,
    { headers: { Accept: 'application/json' } }
  );
  if (!listRes.ok) return null;

  const listData = (await listRes.json()) as { archives?: string[] };
  const recentArchives = [...(listData.archives ?? [])].reverse().slice(0, 6);

  for (const archiveUrl of recentArchives) {
    try {
      const parsedArchive = new URL(archiveUrl);
      if (parsedArchive.protocol !== 'https:' || parsedArchive.hostname !== 'api.chess.com') {
        continue;
      }
    } catch {
      continue;
    }
    const archiveRes = await fetch(archiveUrl, { headers: { Accept: 'application/json' } });
    if (!archiveRes.ok) continue;
    const archiveData = (await archiveRes.json()) as {
      games?: Array<{ url?: string; pgn?: string }>;
    };
    const match = archiveData.games?.find((g) => g.url?.endsWith(`/${gameId}`));
    if (match?.pgn) return match.pgn.trim();
  }
  return null;
}

export async function loadGameFromInput(rawInput: string): Promise<GameMetadata> {
  const detected = detectGameInput(rawInput);

  // Raw PGN can be parsed instantaneously on the client
  if (detected.kind === 'pgn') {
    return parseAndNormalizePgn(detected.pgn, 'pgn');
  }

  // Try our Node.js backend proxy first (handles Chess.com & Lichess cleanly)
  try {
    const response = await fetch(getApiUrl('/api/games/fetch'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: rawInput }),
    });

    if (response.ok) {
      const data = (await response.json()) as { game: GameMetadata };
      return data.game;
    }

    // If the server responded with a structured 4xx/5xx error, surface its message
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const errData = (await response.json()) as { error?: string };
      if (errData.error) {
        throw new Error(errData.error);
      }
    }
  } catch (err) {
    // Only fall back to direct browser fetch when the Node API itself is unreachable
    const isNetworkError =
      err instanceof TypeError ||
      (err instanceof Error && /failed to fetch|network/i.test(err.message));

    if (!isNetworkError) {
      throw err;
    }
  }

  // Client-side fallback when running without the Node.js server
  if (detected.kind === 'lichess') {
    const pgn = await fetchLichessDirect(detected.gameId);
    return parseAndNormalizePgn(pgn, 'lichess', detected.normalizedUrl);
  }

  if (detected.kind === 'chesscom' && detected.username) {
    const pgn = await fetchChessComPubDirect(detected.username, detected.gameId);
    if (pgn) {
      return parseAndNormalizePgn(pgn, 'chesscom', detected.normalizedUrl);
    }
  }

  throw new Error(
    'Unable to reach the game-fetch server for Chess.com (browser CORS blocks direct Chess.com requests). Start the Node.js server (`npm run dev`) or paste the game PGN directly.'
  );
}

export const SAMPLE_GAMES: Array<{ label: string; description: string; pgn: string }> = [
  {
    label: 'The Opera Game (1858)',
    description: 'Morphy vs Duke of Brunswick & Count Isouard — 17 moves',
    pgn: `[Event "Paris Opera"]
[Site "Paris FRA"]
[Date "1858.11.02"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]
[ECO "C41"]
[Opening "Philidor Defense"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7
8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8
13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`,
  },
  {
    label: 'Tactical Miniature',
    description: 'Sharp Sicilian blunder & mating net — 15 moves',
    pgn: `[Event "Casual Blitz"]
[White "Player A"]
[Black "Player B"]
[WhiteElo "1620"]
[BlackElo "1595"]
[Result "1-0"]
[ECO "B50"]
[Opening "Sicilian Defense"]

1. e4 c5 2. Nf3 d6 3. Bc4 Nc6 4. O-O Nf6 5. Nc3 Bg4 6. h3 Bh5 7. d3 e6
8. Bg5 Be7 9. g4 Bg6 10. Nh4 h6 11. Nxg6 fxg6 12. Bxe6 hxg5 13. Qf3 Nd4
14. Bf7+ Kxf7 15. Qe3 Nxc2 0-1`,
  },
];
