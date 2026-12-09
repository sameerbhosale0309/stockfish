import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface NativeEvaluation {
  cp: number;
  mate: number | null;
  bestMoveUci: string;
  pvUci: string[];
  depth: number;
  secondBestCp?: number;
}

interface PvEntry {
  cp: number;
  mate: number | null;
  depth: number;
  pv: string[];
}

interface QueuedJob {
  kind: 'reset' | 'eval';
  fen?: string;
  depth?: number;
  multiPv?: number;
  resolve: (value: NativeEvaluation | void) => void;
  reject: (reason: Error) => void;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function resolveNativeStockfishPath(): string | null {
  const candidates = [
    process.env.STOCKFISH_BINARY_PATH,
    path.resolve(
      __dirname,
      '../../../client/public/stockfish/stockfish-windows-x86-64-universal.exe'
    ),
    path.resolve(
      process.cwd(),
      'client/public/stockfish/stockfish-windows-x86-64-universal.exe'
    ),
    path.resolve(
      process.cwd(),
      '../client/public/stockfish/stockfish-windows-x86-64-universal.exe'
    ),
  ].filter((p): p is string => Boolean(p));

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

export class StockfishNativeService {
  private readonly binaryPath: string | null;
  private proc: ChildProcessWithoutNullStreams | null = null;
  private readyPromise: Promise<void> | null = null;
  private isReady = false;
  private lineBuffer = '';
  private queue: QueuedJob[] = [];
  private activeJob: QueuedJob | null = null;
  private pvScores = new Map<number, PvEntry>();
  private evalCache = new Map<string, NativeEvaluation>();
  private disposed = false;

  constructor(binaryPath: string | null = resolveNativeStockfishPath()) {
    this.binaryPath = binaryPath;
  }

  isAvailable(): boolean {
    return !this.disposed && Boolean(this.binaryPath && fs.existsSync(this.binaryPath));
  }

  private ensureProcess(): Promise<void> {
    if (this.disposed) {
      return Promise.reject(new Error('Native Stockfish service has been shut down.'));
    }
    if (!this.binaryPath || !fs.existsSync(this.binaryPath)) {
      return Promise.reject(new Error('Native Stockfish 19 executable not found on server.'));
    }
    if (this.isReady && this.proc) {
      return Promise.resolve();
    }
    if (this.readyPromise) {
      return this.readyPromise;
    }

    const exePath = this.binaryPath;
    this.readyPromise = new Promise<void>((resolve, reject) => {
      try {
        const proc = spawn(exePath, [], {
          stdio: ['pipe', 'pipe', 'pipe'],
          windowsHide: true,
        });
        this.proc = proc;
        this.lineBuffer = '';

        let uciOk = false;

        const onStdoutData = (chunk: Buffer) => {
          this.lineBuffer += chunk.toString('utf8');
          const lines = this.lineBuffer.split(/\r?\n/);
          this.lineBuffer = lines.pop() ?? '';

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line) continue;

            if (!this.isReady) {
              if (line === 'uciok' && !uciOk) {
                uciOk = true;
                const threads = Math.max(2, Math.min(8, Math.floor(os.cpus().length / 2) || 2));
                proc.stdin.write(`setoption name Threads value ${threads}\n`);
                proc.stdin.write('setoption name Hash value 128\n');
                proc.stdin.write('setoption name MultiPV value 2\n');
                proc.stdin.write('isready\n');
              } else if (line === 'readyok') {
                this.isReady = true;
                resolve();
                this.pumpQueue();
              }
              continue;
            }

            this.handleEngineLine(line);
          }
        };

        proc.stdout.on('data', onStdoutData);

        proc.on('error', (err) => {
          this.handleProcessExit(err instanceof Error ? err : new Error(String(err)));
          if (!this.isReady) {
            reject(err);
          }
        });

        proc.on('close', (code) => {
          const msg = new Error(`Stockfish process exited unexpectedly (code ${code ?? 'null'}).`);
          if (!this.isReady) {
            reject(msg);
          }
          this.handleProcessExit(msg);
        });

        proc.stdin.write('uci\n');
      } catch (err) {
        this.readyPromise = null;
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });

    return this.readyPromise;
  }

  private handleProcessExit(err: Error): void {
    this.proc = null;
    this.isReady = false;
    this.readyPromise = null;
    if (this.activeJob) {
      this.activeJob.reject(err);
      this.activeJob = null;
    }
    while (this.queue.length > 0) {
      this.queue.shift()!.reject(err);
    }
  }

  private handleEngineLine(line: string): void {
    const active = this.activeJob;
    if (!active) return;

    if (active.kind === 'reset') {
      if (line === 'readyok') {
        this.activeJob = null;
        active.resolve(undefined);
        this.pumpQueue();
      }
      return;
    }

    if (line.startsWith('info ') && active.fen) {
      this.parseInfoLine(line, active.fen);
      return;
    }

    if (line.startsWith('bestmove ')) {
      const parts = line.split(/\s+/);
      const bestMoveUci = parts[1] && parts[1] !== '(none)' ? parts[1] : '';

      const primary = this.pvScores.get(1);
      const secondary = this.pvScores.get(2);

      const evaluation: NativeEvaluation = {
        cp: primary?.cp ?? 0,
        mate: primary?.mate ?? null,
        bestMoveUci: bestMoveUci || primary?.pv[0] || '',
        pvUci: primary?.pv ?? (bestMoveUci ? [bestMoveUci] : []),
        depth: primary?.depth ?? active.depth ?? 12,
        secondBestCp: secondary?.cp,
      };

      if (active.fen && active.depth && active.multiPv) {
        if (this.evalCache.size >= 500) {
          const oldestKey = this.evalCache.keys().next().value;
          if (oldestKey) this.evalCache.delete(oldestKey);
        }
        const cacheKey = `${active.fen}@d${active.depth}:pv${active.multiPv}`;
        this.evalCache.set(cacheKey, evaluation);
      }

      this.activeJob = null;
      this.pvScores.clear();
      active.resolve(evaluation);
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
    if (this.activeJob || this.queue.length === 0 || !this.proc || !this.isReady) {
      return;
    }

    const next = this.queue.shift()!;
    this.activeJob = next;
    this.pvScores.clear();

    if (next.kind === 'reset') {
      this.proc.stdin.write('ucinewgame\n');
      this.proc.stdin.write('setoption name Clear Hash\n');
      this.proc.stdin.write('isready\n');
      return;
    }

    const multiPv = next.multiPv ?? 2;
    const depth = next.depth ?? 12;
    this.proc.stdin.write(`setoption name MultiPV value ${multiPv}\n`);
    this.proc.stdin.write(`position fen ${next.fen}\n`);
    this.proc.stdin.write(`go depth ${depth}\n`);
  }

  async resetGame(): Promise<void> {
    await this.ensureProcess();
    return new Promise<void>((resolve, reject) => {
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
    options: { depth?: number; multiPv?: number } = {}
  ): Promise<NativeEvaluation> {
    if (!fen || fen.length > 128 || /[\r\n\0]/.test(fen)) {
      throw new Error('Invalid FEN string.');
    }
    await this.ensureProcess();

    const depth = Math.max(1, Math.min(20, Math.round(options.depth ?? 12)));
    const multiPv = Math.max(1, Math.min(4, Math.round(options.multiPv ?? 2)));
    const cacheKey = `${fen}@d${depth}:pv${multiPv}`;

    const cached = this.evalCache.get(cacheKey);
    if (cached) return cached;

    if (this.queue.length >= 50) {
      throw new Error('Engine is busy. Please retry in a moment.');
    }

    return new Promise<NativeEvaluation>((resolve, reject) => {
      this.queue.push({
        kind: 'eval',
        fen,
        depth,
        multiPv,
        resolve: (val) => resolve(val as NativeEvaluation),
        reject,
      });
      this.pumpQueue();
    });
  }

  dispose(): void {
    this.disposed = true;
    const err = new Error('Server shutting down.');
    const target = this.proc;
    this.handleProcessExit(err);
    if (target) {
      try {
        target.stdin.write('quit\n');
        target.stdin.end();
        target.stdout.destroy();
        target.stderr.destroy();
        target.kill();
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}
