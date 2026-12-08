import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import type { EngineEvaluation } from '../types/chess';
import { resolveDefaultApiBase } from '../utils/gameInputParser';

export interface AnalyzePositionOptions {
  depth?: number;
  multiPv?: number;
}

export interface StockfishClient {
  resetGame: () => Promise<void>;
  evaluatePosition: (fen: string, options?: AnalyzePositionOptions) => Promise<EngineEvaluation>;
  cancelAll: () => void;
}

interface QueuedJob {
  kind: 'eval' | 'reset';
  fen?: string;
  options?: Required<AnalyzePositionOptions>;
  resolve: (value: EngineEvaluation | void) => void;
  reject: (reason: unknown) => void;
}

interface PvEntry {
  cp: number;
  mate: number | null;
  depth: number;
  pv: string[];
}

const StockfishContext = createContext<StockfishClient | null>(null);

function buildWebViewStockfishHtml(localApiBase: string): string {
  const mirrors = [
    'https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin',
    'https://unpkg.com/stockfish@19.0.1/bin',
    `${localApiBase.replace(/\/+$/, '')}/stockfish`,
  ];

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /></head>
<body>
<script>
(function () {
  var sf = null;
  var bootPending = [];
  var searchQueue = [];

  function postToApp(type, line) {
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: type, line: line }));
    }
  }

  function runImmediate(cmd) {
    if (!sf) return;
    sf.ccall('command', null, ['string'], [cmd], { async: /^go\\b/.test(cmd) });
  }

  function drainSearchQueue() {
    while (sf && searchQueue.length > 0 && (!sf._isSearching || !sf._isSearching())) {
      runImmediate(searchQueue.shift());
    }
  }

  function dispatchUci(cmd) {
    var trimmed = String(cmd || '').trim();
    if (!trimmed) return;
    if (!sf) {
      bootPending.push(trimmed);
      return;
    }
    if (trimmed.indexOf('go') === 0 || trimmed.indexOf('setoption') === 0) {
      searchQueue.push(trimmed);
    } else {
      runImmediate(trimmed);
    }
    drainSearchQueue();
  }

  window.__sendUci = dispatchUci;

  async function tryMirror(baseUrl) {
    var jsRes = await fetch(baseUrl + '/stockfish-19-lite-single.js');
    if (!jsRes.ok) throw new Error('HTTP ' + jsRes.status);
    var jsCode = await jsRes.text();

    var wasmRes = await fetch(baseUrl + '/stockfish-19-lite-single.wasm');
    if (!wasmRes.ok) throw new Error('HTTP ' + wasmRes.status);
    var wasmBuf = await wasmRes.arrayBuffer();

    var script = document.createElement('script');
    script.text = jsCode;
    document.head.appendChild(script);
    var factory = script._exports;
    if (typeof factory !== 'function') {
      throw new Error('Stockfish factory export missing');
    }

    var instance = await factory({
      wasmBinary: new Uint8Array(wasmBuf),
      listener: function (line) {
        postToApp('uci', line);
      }
    });

    sf = instance;
    sf.onDoneSearching = function () {
      setTimeout(drainSearchQueue, 1);
    };
    dispatchUci('uci');
    while (bootPending.length > 0) {
      dispatchUci(bootPending.shift());
    }
  }

  (async function boot() {
    var bases = ${JSON.stringify(mirrors)};
    var lastErr = null;
    for (var i = 0; i < bases.length; i += 1) {
      try {
        await tryMirror(bases[i]);
        return;
      } catch (err) {
        lastErr = err;
      }
    }
    postToApp('error', lastErr && lastErr.message ? lastErr.message : 'Unable to load Stockfish 19 WASM');
  })();
})();
</script>
</body>
</html>`;
}

export function parseUciInfoLine(
  line: string,
  fen: string,
  pvScores: Map<number, PvEntry>
): void {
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
  const existing = pvScores.get(multipv);
  if (!existing || depth >= existing.depth) {
    pvScores.set(multipv, { cp, mate, depth, pv });
  }
}

export function StockfishBridgeProvider({ children }: { children: React.ReactNode }) {
  const webViewRef = useRef<WebView<Record<never, never>> | null>(null);
  const TypedWebView = WebView as unknown as React.ComponentClass<WebViewProps>;
  const webWorkerRef = useRef<Worker | null>(null);
  const [webViewKey, setWebViewKey] = useState(0);
  const webViewHtml = useMemo(() => buildWebViewStockfishHtml(resolveDefaultApiBase()), []);
  const readyRef = useRef(false);
  const readyWaitersRef = useRef<Array<{ resolve: () => void; reject: (err: Error) => void }>>([]);
  const queueRef = useRef<QueuedJob[]>([]);
  const activeJobRef = useRef<QueuedJob | null>(null);
  const pvScoresRef = useRef<Map<number, PvEntry>>(new Map());
  const evalCacheRef = useRef<Map<string, EngineEvaluation>>(new Map());
  const initStateRef = useRef<'idle' | 'booting' | 'ready' | 'failed'>('idle');
  const bootErrorRef = useRef<string | null>(null);
  const apiBase = useMemo(() => resolveDefaultApiBase().replace(/\/+$/, ''), []);
  const nativeAvailableRef = useRef<boolean | null>(null);
  const nativeProbeRef = useRef<Promise<boolean> | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);

  const sendRawUci = useCallback((cmd: string) => {
    if (Platform.OS === 'web') {
      webWorkerRef.current?.postMessage(cmd);
    } else {
      const serialized = JSON.stringify(cmd);
      webViewRef.current?.injectJavaScript(`window.__sendUci && window.__sendUci(${serialized}); true;`);
    }
  }, []);

  const pumpQueue = useCallback(() => {
    if (activeJobRef.current || queueRef.current.length === 0 || !readyRef.current) {
      return;
    }

    const next = queueRef.current.shift()!;
    activeJobRef.current = next;
    pvScoresRef.current.clear();

    if (next.kind === 'reset') {
      sendRawUci('ucinewgame');
      sendRawUci('setoption name Clear Hash');
      sendRawUci('isready');
      return;
    }

    const options = next.options!;
    sendRawUci(`setoption name MultiPV value ${options.multiPv}`);
    sendRawUci(`position fen ${next.fen}`);
    sendRawUci(`go depth ${options.depth}`);
  }, [sendRawUci]);

  const handleUciLine = useCallback(
    (rawLine: string) => {
      const line = rawLine.trim();
      if (!line) return;

      if (!readyRef.current) {
        if (line === 'uciok') {
          sendRawUci('setoption name Hash value 32');
          sendRawUci('setoption name MultiPV value 2');
          sendRawUci('isready');
          return;
        }
        if (line === 'readyok') {
          readyRef.current = true;
          initStateRef.current = 'ready';
          const waiters = readyWaitersRef.current.splice(0);
          for (const w of waiters) w.resolve();
          pumpQueue();
          return;
        }
      }

      const active = activeJobRef.current;
      if (!active) return;

      if (active.kind === 'reset') {
        if (line === 'readyok') {
          activeJobRef.current = null;
          active.resolve(undefined);
          pumpQueue();
        }
        return;
      }

      if (line.startsWith('info ') && active.fen) {
        parseUciInfoLine(line, active.fen, pvScoresRef.current);
        return;
      }

      if (line.startsWith('bestmove ')) {
        const parts = line.split(/\s+/);
        const bestMoveUci = parts[1] && parts[1] !== '(none)' ? parts[1] : '';

        const primary = pvScoresRef.current.get(1);
        const secondary = pvScoresRef.current.get(2);

        const evaluation: EngineEvaluation = {
          cp: primary?.cp ?? 0,
          mate: primary?.mate ?? null,
          bestMoveUci: bestMoveUci || primary?.pv[0] || '',
          pvUci: primary?.pv ?? (bestMoveUci ? [bestMoveUci] : []),
          depth: primary?.depth ?? active.options?.depth ?? 12,
          secondBestCp: secondary?.cp,
        };

        if (active.fen && active.options) {
          const cacheKey = `${active.fen}@d${active.options.depth}:pv${active.options.multiPv}`;
          evalCacheRef.current.set(cacheKey, evaluation);
        }

        activeJobRef.current = null;
        pvScoresRef.current.clear();
        active.resolve(evaluation);
        pumpQueue();
      }
    },
    [pumpQueue, sendRawUci]
  );

  const handleEngineFailure = useCallback((message: string) => {
    initStateRef.current = 'failed';
    bootErrorRef.current = message;
    const waiters = readyWaitersRef.current.splice(0);
    for (const w of waiters) w.reject(new Error(message));
  }, []);

  // Boot direct Web Worker on Expo Web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof Worker === 'undefined') return;
    initStateRef.current = 'booting';
    try {
      const worker = new Worker('/stockfish/stockfish-19-lite-single.js');
      webWorkerRef.current = worker;
      worker.onmessage = (ev: MessageEvent<string>) => {
        if (typeof ev.data === 'string') handleUciLine(ev.data);
      };
      worker.onerror = (err) => {
        handleEngineFailure(err.message || 'Stockfish web worker failed to start.');
      };
      worker.postMessage('uci');
      return () => {
        worker.postMessage('quit');
        worker.terminate();
        webWorkerRef.current = null;
      };
    } catch (err) {
      handleEngineFailure(err instanceof Error ? err.message : 'Stockfish worker unavailable.');
      return undefined;
    }
  }, [handleEngineFailure, handleUciLine]);

  const ensureReady = useCallback((): Promise<void> => {
    if (readyRef.current) return Promise.resolve();
    if (initStateRef.current === 'failed') {
      if (Platform.OS !== 'web') {
        // Reload hidden WebView cleanly if a prior boot attempt hit a transient network issue
        initStateRef.current = 'booting';
        bootErrorRef.current = null;
        setWebViewKey((k) => k + 1);
      } else {
        return Promise.reject(new Error(bootErrorRef.current || 'Stockfish failed to initialize.'));
      }
    }
    return new Promise<void>((resolve, reject) => {
      readyWaitersRef.current.push({ resolve, reject });
    });
  }, []);

  const checkNativeApi = useCallback(async (): Promise<boolean> => {
    if (nativeAvailableRef.current !== null) {
      return nativeAvailableRef.current;
    }
    if (nativeProbeRef.current) {
      return nativeProbeRef.current;
    }

    nativeProbeRef.current = (async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1400);
      try {
        const res = await fetch(`${apiBase}/api/engine/status`, { signal: controller.signal });
        if (!res.ok) {
          nativeAvailableRef.current = false;
          return false;
        }
        const data = (await res.json()) as { available?: boolean };
        nativeAvailableRef.current = Boolean(data.available);
        return nativeAvailableRef.current;
      } catch {
        nativeAvailableRef.current = false;
        return false;
      } finally {
        clearTimeout(timeout);
        nativeProbeRef.current = null;
      }
    })();

    return nativeProbeRef.current;
  }, [apiBase]);

  const resetGame = useCallback(async () => {
    // Re-probe backend native Stockfish 19 on new game start so newly launched PC servers are picked up
    nativeAvailableRef.current = null;
    if (await checkNativeApi()) {
      const controller = new AbortController();
      activeAbortRef.current = controller;
      try {
        const res = await fetch(`${apiBase}/api/engine/reset`, {
          method: 'POST',
          signal: controller.signal,
        });
        if (res.ok) {
          return;
        }
        nativeAvailableRef.current = false;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          throw new Error('Analysis cancelled.');
        }
        nativeAvailableRef.current = false;
      } finally {
        if (activeAbortRef.current === controller) {
          activeAbortRef.current = null;
        }
      }
    }

    await ensureReady();
    return new Promise<void>((resolve, reject) => {
      queueRef.current.push({
        kind: 'reset',
        resolve: () => resolve(),
        reject,
      });
      pumpQueue();
    });
  }, [apiBase, checkNativeApi, ensureReady, pumpQueue]);

  const evaluatePosition = useCallback(
    async (fen: string, options: AnalyzePositionOptions = {}): Promise<EngineEvaluation> => {
      const resolved: Required<AnalyzePositionOptions> = {
        depth: options.depth ?? 12,
        multiPv: options.multiPv ?? 2,
      };
      const cacheKey = `${fen}@d${resolved.depth}:pv${resolved.multiPv}`;
      const cached = evalCacheRef.current.get(cacheKey);
      if (cached) return cached;

      if (await checkNativeApi()) {
        const controller = new AbortController();
        activeAbortRef.current = controller;
        try {
          const res = await fetch(`${apiBase}/api/engine/evaluate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fen,
              depth: resolved.depth,
              multiPv: resolved.multiPv,
            }),
            signal: controller.signal,
          });
          if (res.ok) {
            const data = (await res.json()) as { evaluation: EngineEvaluation };
            evalCacheRef.current.set(cacheKey, data.evaluation);
            return data.evaluation;
          }
          nativeAvailableRef.current = false;
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            throw new Error('Analysis cancelled.');
          }
          nativeAvailableRef.current = false;
        } finally {
          if (activeAbortRef.current === controller) {
            activeAbortRef.current = null;
          }
        }
      }

      await ensureReady();
      return new Promise<EngineEvaluation>((resolve, reject) => {
        queueRef.current.push({
          kind: 'eval',
          fen,
          options: resolved,
          resolve: (val) => resolve(val as EngineEvaluation),
          reject,
        });
        pumpQueue();
      });
    },
    [apiBase, checkNativeApi, ensureReady, pumpQueue]
  );

  const cancelAll = useCallback(() => {
    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
      activeAbortRef.current = null;
    }
    if (activeJobRef.current) {
      sendRawUci('stop');
      activeJobRef.current.reject(new Error('Analysis cancelled.'));
      activeJobRef.current = null;
    }
    while (queueRef.current.length > 0) {
      queueRef.current.shift()!.reject(new Error('Analysis cancelled.'));
    }
  }, [sendRawUci]);

  const handleWebViewMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const parsed = JSON.parse(event.nativeEvent.data) as { type?: string; line?: string };
        if (parsed.type === 'uci' && parsed.line) {
          handleUciLine(parsed.line);
        } else if (parsed.type === 'error') {
          handleEngineFailure(parsed.line || 'Stockfish WebView engine error.');
        }
      } catch {
        // Ignore malformed worker logs
      }
    },
    [handleEngineFailure, handleUciLine]
  );

  const clientValue: StockfishClient = {
    resetGame,
    evaluatePosition,
    cancelAll,
  };

  return (
    <StockfishContext.Provider value={clientValue}>
      {children}
      {Platform.OS !== 'web' && (
        <View style={{ width: 0, height: 0, opacity: 0 }} pointerEvents="none">
          <TypedWebView
            key={webViewKey}
            ref={webViewRef as unknown as React.LegacyRef<WebView<undefined>>}
            originWhitelist={['*']}
            source={{ html: webViewHtml, baseUrl: 'https://cdn.jsdelivr.net' }}
            javaScriptEnabled
            mixedContentMode="compatibility"
            onMessage={handleWebViewMessage}
          />
        </View>
      )}
    </StockfishContext.Provider>
  );
}

export function useStockfishEngine(): StockfishClient {
  const ctx = useContext(StockfishContext);
  if (!ctx) {
    throw new Error('useStockfishEngine must be used inside StockfishBridgeProvider.');
  }
  return ctx;
}
