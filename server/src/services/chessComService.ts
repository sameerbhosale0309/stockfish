interface ChessComCallbackResponse {
  game?: {
    pgnHeaders?: {
      White?: string;
      Black?: string;
      Date?: string;
    };
  };
}

interface ChessComArchiveGame {
  url?: string;
  pgn?: string;
}

interface ChessComArchiveResponse {
  games?: ChessComArchiveGame[];
}

interface ChessComArchivesListResponse {
  archives?: string[];
}

const USER_AGENT = 'OpenReview-ChessAnalyzer/1.0 (https://github.com/openreview-chess)';
const FETCH_TIMEOUT_MS = 8000;

function isTrustedChessComArchiveUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && parsed.hostname === 'api.chess.com';
  } catch {
    return false;
  }
}

function isValidChessComUsername(username: string): boolean {
  return /^[a-zA-Z0-9_-]{1,64}$/.test(username);
}

function parseYearMonth(dateHeader?: string): { year: string; month: string } | null {
  if (!dateHeader) return null;
  const match = dateHeader.match(/^(\d{4})\.(\d{2})\.\d{2}$/);
  if (!match) return null;
  return { year: match[1], month: match[2] };
}

async function fetchArchiveByUrl(archiveUrl: string, gameId: string): Promise<string | null> {
  if (!isTrustedChessComArchiveUrl(archiveUrl)) {
    return null;
  }

  const response = await fetch(archiveUrl, {
    headers: {
      Accept: 'application/json',
      'User-Agent': USER_AGENT,
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });

  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as ChessComArchiveResponse;
  const match = data.games?.find((g) => g.url?.endsWith(`/${gameId}`));
  return match?.pgn?.trim() || null;
}

async function fetchFromPlayerArchive(
  username: string,
  year: string,
  month: string,
  gameId: string
): Promise<string | null> {
  if (!isValidChessComUsername(username)) {
    return null;
  }
  const archiveUrl = `https://api.chess.com/pub/player/${encodeURIComponent(
    username.toLowerCase()
  )}/games/${year}/${month}`;
  return fetchArchiveByUrl(archiveUrl, gameId);
}

async function fetchFromPlayerArchivesList(
  username: string,
  gameId: string
): Promise<string | null> {
  if (!isValidChessComUsername(username)) {
    return null;
  }
  const listUrl = `https://api.chess.com/pub/player/${encodeURIComponent(
    username.toLowerCase()
  )}/games/archives`;

  const response = await fetch(listUrl, {
    headers: {
      Accept: 'application/json',
      'User-Agent': USER_AGENT,
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });

  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as ChessComArchivesListResponse;
  const archives = data.archives ?? [];

  // Search newest months first (cap at last 12 months for responsiveness)
  const recentArchives = [...archives].reverse().slice(0, 12);
  for (const archiveUrl of recentArchives) {
    const pgn = await fetchArchiveByUrl(archiveUrl, gameId);
    if (pgn) return pgn;
  }

  return null;
}

export async function fetchChessComPgn(
  gameId: string,
  gameType: 'live' | 'daily',
  usernameHint?: string
): Promise<string> {
  if (!/^\d{1,20}$/.test(gameId)) {
    throw new Error('Invalid Chess.com game ID.');
  }

  // 1. Prefer official Chess.com PubAPI when username is supplied in the URL (?username=...)
  if (usernameHint && isValidChessComUsername(usernameHint)) {
    const pgnFromHint = await fetchFromPlayerArchivesList(usernameHint, gameId);
    if (pgnFromHint) {
      return pgnFromHint;
    }
  }

  // 2. Fallback to Chess.com callback metadata to discover player + year/month
  const callbackUrl = `https://www.chess.com/callback/${gameType}/game/${encodeURIComponent(
    gameId
  )}`;

  const callbackRes = await fetch(callbackUrl, {
    headers: {
      Accept: 'application/json',
      'User-Agent': USER_AGENT,
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });

  if (!callbackRes.ok) {
    throw new Error(
      `Could not fetch game #${gameId} from Chess.com (status ${callbackRes.status}). Copy the PGN from Chess.com (Share → PGN) and paste it directly.`
    );
  }

  const callbackData = (await callbackRes.json()) as ChessComCallbackResponse;
  const headers = callbackData.game?.pgnHeaders;
  const ym = parseYearMonth(headers?.Date);

  if (!ym || (!headers?.White && !headers?.Black)) {
    throw new Error(
      'Chess.com did not provide player archive metadata for this game. Please paste the PGN directly.'
    );
  }

  const candidates = [headers.White, headers.Black].filter(
    (name): name is string => Boolean(name && name.trim())
  );

  for (const player of candidates) {
    const pgn = await fetchFromPlayerArchive(player, ym.year, ym.month, gameId);
    if (pgn) {
      return pgn;
    }
  }

  throw new Error(
    `Game #${gameId} was not found in Chess.com's public monthly archive yet. Please paste the PGN directly (Share → PGN).`
  );
}
