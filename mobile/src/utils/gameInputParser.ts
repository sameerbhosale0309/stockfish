import { Chess } from 'chess.js';
import type { GameMetadata } from '../types/chess';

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

async function fetchChessComNativeCallback(
  gameId: string,
  gameType: 'live' | 'daily'
): Promise<string | null> {
  const callbackRes = await fetch(
    `https://www.chess.com/callback/${gameType}/game/${encodeURIComponent(gameId)}`,
    { headers: { Accept: 'application/json' } }
  );
  if (!callbackRes.ok) return null;

  const data = (await callbackRes.json()) as {
    game?: { pgnHeaders?: { White?: string; Black?: string; Date?: string } };
  };
  const headers = data.game?.pgnHeaders;
  const dateMatch = headers?.Date?.match(/^(\d{4})\.(\d{2})\.\d{2}$/);
  if (!dateMatch || (!headers?.White && !headers?.Black)) return null;

  const [, year, month] = dateMatch;
  const players = [headers.White, headers.Black].filter(
    (name): name is string => Boolean(name && name.trim())
  );

  for (const player of players) {
    const archiveRes = await fetch(
      `https://api.chess.com/pub/player/${encodeURIComponent(
        player.toLowerCase()
      )}/games/${year}/${month}`,
      { headers: { Accept: 'application/json' } }
    );
    if (!archiveRes.ok) continue;
    const archiveData = (await archiveRes.json()) as {
      games?: Array<{ url?: string; pgn?: string }>;
    };
    const match = archiveData.games?.find((g) => g.url?.endsWith(`/${gameId}`));
    if (match?.pgn) return match.pgn.trim();
  }
  return null;
}

export function resolveDefaultApiBase(): string {
  if (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }

  // On Expo Go / React Native devices, extract the Metro bundler host IP automatically
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const rn = require('react-native') as {
      NativeModules?: { SourceCode?: { scriptURL?: string } };
    };
    const scriptUrl = rn.NativeModules?.SourceCode?.scriptURL;
    if (scriptUrl) {
      const match = scriptUrl.match(/^https?:\/\/([^/:]+)/i);
      if (match?.[1] && match[1] !== 'localhost') {
        return `http://${match[1]}:3001`;
      }
    }
  } catch {
    // Running outside React Native (e.g., Node/Vitest)
  }

  return 'http://localhost:3001';
}

export async function loadGameFromInput(
  rawInput: string,
  apiBaseUrl: string = resolveDefaultApiBase()
): Promise<GameMetadata> {
  const detected = detectGameInput(rawInput);

  if (detected.kind === 'pgn') {
    return parseAndNormalizePgn(detected.pgn, 'pgn');
  }

  // Native React Native runtime (iOS/Android) has no browser CORS, so Chess.com & Lichess can be fetched directly
  const isNativeRuntime = typeof document === 'undefined';

  if (isNativeRuntime) {
    try {
      if (detected.kind === 'lichess') {
        const pgn = await fetchLichessDirect(detected.gameId);
        return parseAndNormalizePgn(pgn, 'lichess', detected.normalizedUrl);
      }

      if (detected.kind === 'chesscom') {
        if (detected.username) {
          const pgn = await fetchChessComPubDirect(detected.username, detected.gameId);
          if (pgn) return parseAndNormalizePgn(pgn, 'chesscom', detected.normalizedUrl);
        }
        const callbackPgn = await fetchChessComNativeCallback(detected.gameId, detected.gameType);
        if (callbackPgn) {
          return parseAndNormalizePgn(callbackPgn, 'chesscom', detected.normalizedUrl);
        }
      }
    } catch {
      // Fall through to the Express API proxy if direct native fetch fails
    }
  }

  // Fallback / Web runtime: query Express proxy with short timeout so unreachable server does not hang
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 3000) : null;

  try {
    const cleanBase = apiBaseUrl.replace(/\/+$/, '');
    const response = await fetch(`${cleanBase}/api/games/fetch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: rawInput }),
      signal: controller?.signal,
    });

    if (response.ok) {
      const data = (await response.json()) as { game: GameMetadata };
      return data.game;
    }

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const errData = (await response.json()) as { error?: string };
      if (errData.error) {
        throw new Error(errData.error);
      }
    }
  } catch (err) {
    const isNetworkError =
      err instanceof TypeError ||
      (err instanceof Error &&
        (/failed to fetch|network|abort|timeout/i.test(err.message) || err.name === 'AbortError'));

    if (!isNetworkError) {
      throw err;
    }
  } finally {
    if (timer) clearTimeout(timer);
  }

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
    `Could not fetch game #${detected.kind === 'chesscom' ? detected.gameId : ''} automatically. Verify your internet connection or paste the PGN directly.`
  );
}

export const SAMPLE_GAMES: Array<{ label: string; description: string; pgn: string }> = [
  {
    label: 'The Opera Game (1858)',
    description: 'Morphy vs Duke of Brunswick & Count Isouard, 17 moves',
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
];
