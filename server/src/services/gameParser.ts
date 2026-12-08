export type DetectedInput =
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

// Lichess game IDs are 8-character alphanumeric strings (sometimes followed by /black or #move)
// Also handles 12-char IDs with player token by taking the first 8 chars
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

export function detectGameInput(rawInput: string): DetectedInput {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Please paste a Chess.com URL, Lichess URL, or PGN.');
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

  // Reject URLs from unsupported hosts or malformed Chess.com/Lichess links
  if (/^https?:\/\//i.test(trimmed)) {
    if (/chess\.com/i.test(trimmed)) {
      throw new Error(
        'Could not parse that Chess.com link. Expected a URL like https://www.chess.com/game/live/123456789.'
      );
    }
    if (/lichess\.org/i.test(trimmed)) {
      throw new Error(
        'Could not parse that Lichess link. Expected a URL like https://lichess.org/abcdefgh.'
      );
    }
    throw new Error(
      'Unsupported URL. Paste a Chess.com game URL, a Lichess game URL, or a raw PGN.'
    );
  }

  return {
    kind: 'pgn',
    pgn: trimmed,
  };
}
