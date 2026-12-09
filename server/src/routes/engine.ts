import { Router } from 'express';
import { Chess } from 'chess.js';
import { StockfishNativeService } from '../services/stockfishNativeService.js';

export function createEngineRouter(engine: StockfishNativeService): Router {
  const router = Router();

  router.get('/status', (_req, res) => {
    res.json({
      available: engine.isAvailable(),
      engineName: 'Stockfish 19 Native',
    });
  });

  router.post('/reset', async (_req, res) => {
    if (!engine.isAvailable()) {
      res.status(503).json({ error: 'Native Stockfish 19 executable is unavailable.' });
      return;
    }
    try {
      await engine.resetGame();
      res.json({ ok: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to reset engine.';
      res.status(500).json({ error: msg });
    }
  });

  router.post('/evaluate', async (req, res) => {
    if (!engine.isAvailable()) {
      res.status(503).json({ error: 'Native Stockfish 19 executable is unavailable.' });
      return;
    }

    const rawFen = typeof req.body?.fen === 'string' ? req.body.fen.trim() : '';
    const depth =
      typeof req.body?.depth === 'number' && Number.isFinite(req.body.depth)
        ? req.body.depth
        : 12;
    const multiPv =
      typeof req.body?.multiPv === 'number' && Number.isFinite(req.body.multiPv)
        ? req.body.multiPv
        : 2;

    if (!rawFen || rawFen.length > 128 || /[\r\n\0]/.test(rawFen)) {
      res.status(400).json({ error: 'Invalid FEN string.' });
      return;
    }

    let normalizedFen: string;
    try {
      const chess = new Chess(rawFen);
      normalizedFen = chess.fen();
    } catch {
      res.status(400).json({ error: 'Invalid FEN string.' });
      return;
    }

    try {
      const evaluation = await engine.evaluatePosition(normalizedFen, { depth, multiPv });
      res.json({ evaluation });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Stockfish evaluation failed.';
      const status = msg.includes('busy') ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });

  return router;
}
