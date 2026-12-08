import type { EngineEvaluation } from '../types/chess';
import { getApiUrl } from './apiUrl';

export interface AnalyzePositionOptions {
  depth?: number;
  multiPv?: number;
}

interface QueuedJob {
  kind: 'eval' | 'reset';
  fen?: string;
  options?: Required<AnalyzePositionOptions>;
  resolve: (value: EngineEvaluation | void) => void;
  reject: (reason: unknown) => void;
}

const DEFAULT_WORKER_URL = '/stockfish/stockfish-19-lite-single.js';

export class StockfishEngine {
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private queue: QueuedJob[] = [];
  private activeJob: QueuedJob | null = null;
  private isDisposed = false;
  private nativeMode: boolean | null = null;
  private nativeProbePromise: Promise<boolean> | null = null;
  private activeAbortController: AbortController | null = null;

  // Deterministic cache for identical FEN + depth queries within a session
  private evalCache = new Map<string, EngineEvaluation>();

  // Per-job state accumulated from UCI "info" lines
  private pvScores = new Map<
    number,
    { cp: number; mate: number | null; depth: number; pv: string[] }
  >();

  constructor(private readonly workerUrl: string = DEFAULT_WORKER_URL) {}

  private ensureWorker(): Promise<void> {
    if (this.isDisposed) {
      return Promise.reject(new Error('Stockfish engine has been terminated.'));
    }
    if (this.readyPromise) {
      return this.readyPromise;
    }

    this.readyPromise = new Promise<void>((resolve, reject) => {
      try {
        const worker = new Worker(this.workerUrl);
        this.worker = worker;

        let uciOk = false;

        const handleInitMessage = (event: MessageEvent<string>) => {
          const line = typeof event.data === 'string' ? event.data.trim() : '';
          if (!line) return;

          if (line === 'uciok' && !uciOk) {
            uciOk = true;
            worker.postMessage('setoption name Hash value 32');
            worker.postMessage('setoption name MultiPV value 2');
            worker.postMessage('isready');
          } else if (line === 'readyok') {
            worker.onmessage = (ev: MessageEvent<string>) => this.handleEngineLine(ev.data);
            resolve();
          }
        };

        worker.onmessage = handleInitMessage;
        worker.onerror = (err) => {
          reject(
            new Error(`Stockfish worker error: ${err.message || 'Failed to load WASM engine'}`)
          );
        };

        worker.postMessage('uci');
      } catch (err) {
        reject(err);
      }
    });

    return this.readyPromise;
  }

  private handleEngineLine(rawData: string): void {
    const line = typeof rawData === 'string' ? rawData.trim() : '';
    if (!line || !this.activeJob) return;

    if (this.activeJob.kind === 'reset') {
      if (line === 'readyok') {
        const finished = this.activeJob;
        this.activeJob = null;
        finished.resolve(undefined);
        this.pumpQueue();
      }
      return;
    }

    if (line.startsWith('info ') && this.activeJob.fen) {
      this.parseInfoLine(line, this.activeJob.fen);
      return;
    }

    if (line.startsWith('bestmove ')) {
      const parts = line.split(/\s+/);
      const bestMoveUci = parts[1] && parts[1] !== '(none)' ? parts[1] : '';

      const primary = this.pvScores.get(1);
      const secondary = this.pvScores.get(2);

      const evaluation: EngineEvaluation = {
        cp: primary?.cp ?? 0,
        mate: primary?.mate ?? null,
        bestMoveUci: bestMoveUci || primary?.pv[0] || '',
        pvUci: primary?.pv ?? (bestMoveUci ? [bestMoveUci] : []),
        depth: primary?.depth ?? this.activeJob.options?.depth ?? 12,
        secondBestCp: secondary?.cp,
      };

      if (this.activeJob.fen && this.activeJob.options) {
        const cacheKey = `${this.activeJob.fen}@d${this.activeJob.options.depth}:pv${this.activeJob.options.multiPv}`;
        this.evalCache.set(cacheKey, evaluation);
      }

      const finished = this.activeJob;
      this.activeJob = null;
      this.pvScores.clear();
      finished.resolve(evaluation);
      this.pumpQueue();
    }
  }

  private parseInfoLine(line: string, fen: string): void {
    if (line.includes(' upperbound') || line.includes(' lowerbound')) {
      return;
    }

    const depthMatch = line.match(/\bdepth\s+(\d+)/);
    const multipvMatch = line.match(/\bmultipv\s+(\d+)/);
    const cpMatch = line.match(/\bscore\s+cp\s+(-?\d+)/);
    const mateMatch = line.match(/\bscore\s+mate\s+(-?\d+)/);
    const pvMatch = line.match(/\bpv\s+(.+)$/);

    if (!depthMatch || (!cpMatch && !mateMatch)) return;

    const depth = Number(depthMatch[1]);
    const multipv = multipvMatch ? Number(multipvMatch[1]) : 1;

    // Stockfish outputs scores from side-to-move perspective; normalize to White's perspective
    const sideToMove = fen.split(' ')[1] === 'b' ? 'b' : 'w';
    const perspectiveSign = sideToMove === 'w' ? 1 : -1;

    let cp = 0;
    let mate: number | null = null;

    if (mateMatch) {
      const rawMate = Number(mateMatch[1]);
      mate = rawMate * perspectiveSign;
      const sign = mate >= 0 ? 1 : -1;
      cp = sign * Math.max(9000, 10000 - Math.abs(mate) * 20);
    } else if (cpMatch) {
      cp = Number(cpMatch[1]) * perspectiveSign;
    }

    const pv = pvMatch ? pvMatch[1].trim().split(/\s+/) : [];
    const existing = this.pvScores.get(multipv);
    if (!existing || depth >= existing.depth) {
      this.pvScores.set(multipv, { cp, mate, depth, pv });
    }
  }

  private pumpQueue(): void {
    if (this.activeJob || this.queue.length === 0 || !this.worker || this.isDisposed) {
      return;
    }

    const next = this.queue.shift()!;
    this.activeJob = next;
    this.pvScores.clear();

    if (next.kind === 'reset') {
      this.worker.postMessage('ucinewgame');
      this.worker.postMessage('setoption name Clear Hash');
      this.worker.postMessage('isready');
      return;
    }

    const options = next.options!;
    this.worker.postMessage(`setoption name MultiPV value ${options.multiPv}`);
    this.worker.postMessage(`position fen ${next.fen}`);
    // Fixed depth search (no movetime) keeps repeated runs 100% deterministic
    this.worker.postMessage(`go depth ${options.depth}`);
  }

  private async checkNativeEngine(): Promise<boolean> {
    if (this.nativeMode !== null) {
      return this.nativeMode;
    }
    if (this.nativeProbePromise) {
      return this.nativeProbePromise;
    }

    this.nativeProbePromise = (async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1200);
      try {
        const res = await fetch(getApiUrl('/api/engine/status'), { signal: controller.signal });
        if (!res.ok) {
          this.nativeMode = false;
          return false;
        }
        const data = (await res.json()) as { available?: boolean };
        this.nativeMode = Boolean(data.available);
        return this.nativeMode;
      } catch {
        this.nativeMode = false;
        return false;
      } finally {
        clearTimeout(timeout);
        this.nativeProbePromise = null;
      }
    })();

    return this.nativeProbePromise;
  }

  async resetGame(): Promise<void> {
    if (this.isDisposed) {
      throw new Error('Stockfish engine has been terminated.');
    }

    if (await this.checkNativeEngine()) {
      const controller = new AbortController();
      this.activeAbortController = controller;
      try {
        const res = await fetch(getApiUrl('/api/engine/reset'), {
          method: 'POST',
          signal: controller.signal,
        });
        if (res.ok) {
          return;
        }
        this.nativeMode = false;
      } catch (err) {
        if (this.isDisposed || (err instanceof Error && err.name === 'AbortError')) {
          throw new Error('Analysis cancelled.');
        }
        this.nativeMode = false;
      } finally {
        if (this.activeAbortController === controller) {
          this.activeAbortController = null;
        }
      }
    }

    await this.ensureWorker();
    return new Promise<void>((resolve, reject) => {
      if (this.isDisposed) {
        reject(new Error('Stockfish engine has been terminated.'));
        return;
      }
      this.queue.push({
        kind: 'reset',
        resolve: () => resolve(),
        reject,
      });
      this.pumpQueue();
    });
  }

  async evaluatePosition(
    fen: string,
    options: AnalyzePositionOptions = {}
  ): Promise<EngineEvaluation> {
    if (this.isDisposed) {
      throw new Error('Stockfish engine has been terminated.');
    }

    const resolvedOptions: Required<AnalyzePositionOptions> = {
      depth: options.depth ?? 12,
      multiPv: options.multiPv ?? 2,
    };

    const cacheKey = `${fen}@d${resolvedOptions.depth}:pv${resolvedOptions.multiPv}`;
    const cached = this.evalCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    if (await this.checkNativeEngine()) {
      const controller = new AbortController();
      this.activeAbortController = controller;
      try {
        const res = await fetch(getApiUrl('/api/engine/evaluate'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fen,
            depth: resolvedOptions.depth,
            multiPv: resolvedOptions.multiPv,
          }),
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { evaluation: EngineEvaluation };
          this.evalCache.set(cacheKey, data.evaluation);
          return data.evaluation;
        }
        if (res.status === 503) {
          this.nativeMode = false;
        } else {
          const errBody = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errBody.error || `Native Stockfish failed (status ${res.status}).`);
        }
      } catch (err) {
        if (this.isDisposed || (err instanceof Error && err.name === 'AbortError')) {
          throw new Error('Analysis cancelled.');
        }
        this.nativeMode = false;
      } finally {
        if (this.activeAbortController === controller) {
          this.activeAbortController = null;
        }
      }
    }

    await this.ensureWorker();

    return new Promise<EngineEvaluation>((resolve, reject) => {
      if (this.isDisposed) {
        reject(new Error('Stockfish engine has been terminated.'));
        return;
      }
      this.queue.push({
        kind: 'eval',
        fen,
        options: resolvedOptions,
        resolve: (val) => resolve(val as EngineEvaluation),
        reject,
      });
      this.pumpQueue();
    });
  }

  terminate(): void {
    this.isDisposed = true;
    if (this.activeAbortController) {
      this.activeAbortController.abort();
      this.activeAbortController = null;
    }
    if (this.activeJob) {
      this.activeJob.reject(new Error('Analysis cancelled.'));
      this.activeJob = null;
    }
    while (this.queue.length > 0) {
      this.queue.shift()!.reject(new Error('Analysis cancelled.'));
    }
    if (this.worker) {
      this.worker.postMessage('quit');
      this.worker.terminate();
      this.worker = null;
    }
    this.readyPromise = null;
  }
}
