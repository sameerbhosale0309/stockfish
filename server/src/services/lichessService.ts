export async function fetchLichessPgn(gameId: string): Promise<string> {
  if (!/^[a-zA-Z0-9]{8}$/.test(gameId)) {
    throw new Error('Invalid Lichess game ID.');
  }

  const url = `https://lichess.org/game/export/${encodeURIComponent(
    gameId
  )}?clocks=true&evals=false&opening=true`;

  const response = await fetch(url, {
    headers: {
      Accept: 'application/x-chess-pgn',
      'User-Agent': 'OpenReview-ChessAnalyzer/1.0',
    },
    signal: AbortSignal.timeout(8000),
  });

  if (response.status === 404) {
    throw new Error(`Lichess game "${gameId}" was not found.`);
  }

  if (!response.ok) {
    throw new Error(
      `Lichess API returned status ${response.status}. You can paste the game PGN directly as a fallback.`
    );
  }

  const pgn = (await response.text()).trim();
  if (!pgn) {
    throw new Error('Lichess returned an empty PGN for this game.');
  }

  return pgn;
}
