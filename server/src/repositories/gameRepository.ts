export interface SavedGameSummary {
  id: string;
  source: 'chesscom' | 'lichess' | 'pgn';
  sourceUrl?: string;
  pgn: string;
  white: string;
  black: string;
  whiteAccuracy?: number;
  blackAccuracy?: number;
  createdAt: string;
}

/**
 * Storage abstraction so an in-memory store can be swapped for MongoDB
 * (e.g., via Mongoose or the official mongodb driver) without touching routes.
 */
export interface GameRepository {
  save(game: Omit<SavedGameSummary, 'id' | 'createdAt'>): Promise<SavedGameSummary>;
  findById(id: string): Promise<SavedGameSummary | null>;
  listRecent(limit?: number): Promise<SavedGameSummary[]>;
}

export class InMemoryGameRepository implements GameRepository {
  private readonly store = new Map<string, SavedGameSummary>();

  async save(game: Omit<SavedGameSummary, 'id' | 'createdAt'>): Promise<SavedGameSummary> {
    const id = crypto.randomUUID();
    const record: SavedGameSummary = {
      ...game,
      id,
      createdAt: new Date().toISOString(),
    };
    this.store.set(id, record);
    return record;
  }

  async findById(id: string): Promise<SavedGameSummary | null> {
    return this.store.get(id) ?? null;
  }

  async listRecent(limit = 20): Promise<SavedGameSummary[]> {
    return Array.from(this.store.values())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }
}
