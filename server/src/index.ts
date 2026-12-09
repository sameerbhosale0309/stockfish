import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createGamesRouter } from './routes/games.js';
import { createEngineRouter } from './routes/engine.js';
import { InMemoryGameRepository } from './repositories/gameRepository.js';
import { StockfishNativeService } from './services/stockfishNativeService.js';
import {
  createCorsMiddleware,
  createRateLimiter,
  securityHeaders,
} from './middleware/security.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3001);
const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(securityHeaders);
app.use(createCorsMiddleware());
app.use(express.json({ limit: '128kb' }));

const apiRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 180,
});
const gameFetchRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 35,
  message: 'Too many game fetch requests. Please wait a minute before trying again.',
});

const gameRepository = new InMemoryGameRepository();
const nativeEngine = new StockfishNativeService();
app.use('/api', apiRateLimiter);
app.use('/api/games/fetch', gameFetchRateLimiter);
app.use('/api/games', createGamesRouter(gameRepository));
app.use('/api/engine', createEngineRouter(nativeEngine));

// Serve Stockfish WASM assets directly for both web and local mobile fallback
const stockfishDistPath = path.resolve(__dirname, '../../node_modules/stockfish/bin');
const clientStockfishPath = path.resolve(__dirname, '../../client/public/stockfish');
if (fs.existsSync(clientStockfishPath)) {
  app.use('/stockfish', express.static(clientStockfishPath));
} else if (fs.existsSync(stockfishDistPath)) {
  app.use('/stockfish', express.static(stockfishDistPath));
}

// Serve built Vite client in production if client/dist exists
const clientDistPath = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.json({
      ok: true,
      service: 'OpenReview API',
      nativeEngine: nativeEngine.isAvailable(),
    });
  });
}

// Centralized error handler so CORS, malformed JSON, or payload limit errors never expose stack traces
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.too.large') {
    res.status(413).json({ error: 'Request payload is too large.' });
    return;
  }
  if (err instanceof SyntaxError && 'status' in err && err.status === 400) {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }
  const message = err instanceof Error ? err.message : '';
  if (message.includes('CORS')) {
    res.status(403).json({ error: 'Cross-origin request blocked by CORS policy.' });
    return;
  }
  res.status(500).json({ error: 'Internal server error.' });
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(
    `Chess Review API listening on http://0.0.0.0:${PORT} (Native Stockfish 19: ${
      nativeEngine.isAvailable() ? 'READY' : 'WASM-only'
    })`
  );
});

const handleShutdown = () => {
  nativeEngine.dispose();
  server.close();
};

process.on('SIGINT', handleShutdown);
process.on('SIGTERM', handleShutdown);
