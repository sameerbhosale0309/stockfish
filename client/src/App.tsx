import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import type LocomotiveScroll from 'locomotive-scroll';
import { LandingView } from './components/LandingView';
import { SiteHeader, WhiteChessFooter, type SitePageTab } from './components/SiteChrome';
import { loadGameFromInput } from './utils/gameInputParser';
import { useGameAnalysis, type AnalysisDepthPreset } from './hooks/useGameAnalysis';
import type { GameMetadata } from './types/chess';

const GuidePage = lazy(() =>
  import('./components/GuidePage').then((mod) => ({ default: mod.GuidePage }))
);
const GameReviewDashboard = lazy(() =>
  import('./components/GameReviewDashboard').then((mod) => ({
    default: mod.GameReviewDashboard,
  }))
);

function SectionLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-[70vh] flex-1 flex flex-col items-center justify-center bg-[#070709] text-[#a1a1aa] px-4"
    >
      <div className="h-6 w-6 rounded-full border-2 border-white/20 border-t-white animate-spin" />
      <p className="mt-3 text-xs tracking-wide text-[#94949c]">Loading workspace…</p>
    </div>
  );
}

export function App() {
  const [activeGame, setActiveGame] = useState<GameMetadata | null>(null);
  const [activeTab, setActiveTab] = useState<SitePageTab>('home');
  const [isLoadingGame, setIsLoadingGame] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const scrollRef = useRef<LocomotiveScroll | null>(null);
  const scrollInitPromiseRef = useRef<Promise<LocomotiveScroll | null> | null>(null);
  const unmountedRef = useRef(false);

  const ensureSmoothScroll = useCallback(() => {
    if (scrollRef.current) {
      return Promise.resolve(scrollRef.current);
    }
    if (!scrollInitPromiseRef.current) {
      scrollInitPromiseRef.current = import('locomotive-scroll')
        .then(({ default: SmoothScroll }) => {
          if (unmountedRef.current) return null;
          if (!scrollRef.current) {
            scrollRef.current = new SmoothScroll({
              lenisOptions: {
                lerp: 0.085,
                duration: 1.15,
                smoothWheel: true,
              },
            });
          }
          return scrollRef.current;
        })
        .catch(() => null);
    }
    return scrollInitPromiseRef.current;
  }, []);

  useEffect(() => {
    unmountedRef.current = false;

    // Defer smooth-scroll boot until after first paint so FCP/LCP stay unblocked
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    let idleId: number | undefined;
    let timerId: number | undefined;

    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(() => {
        void ensureSmoothScroll();
      }, { timeout: 600 });
    } else {
      timerId = window.setTimeout(() => {
        void ensureSmoothScroll();
      }, 150);
    }

    return () => {
      unmountedRef.current = true;
      if (idleId !== undefined && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
      scrollRef.current?.destroy();
      scrollRef.current = null;
      scrollInitPromiseRef.current = null;
    };
  }, [ensureSmoothScroll]);

  const scrollToSection = useCallback(
    async (targetId: SitePageTab) => {
      const scroll = await ensureSmoothScroll();
      if (unmountedRef.current) return;

      // Wait two animation frames so newly mounted/switched sections settle their full layout height
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });
      if (unmountedRef.current) return;

      scroll?.resize();

      const headerOffset = -108;
      if (targetId === 'home') {
        if (scroll) {
          scroll.scrollTo(0, { duration: 0.75 });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }

      const el = document.getElementById(targetId);
      if (el) {
        if (scroll) {
          scroll.scrollTo(el, { offset: headerOffset, duration: 0.85 });
        } else {
          const y = Math.max(0, el.getBoundingClientRect().top + window.scrollY + headerOffset);
          window.scrollTo({ top: y, behavior: 'smooth' });
        }
      } else if (scroll) {
        scroll.scrollTo(0, { duration: 0.75 });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [ensureSmoothScroll]
  );

  const {
    analysis,
    isAnalyzing,
    progress,
    error: analysisError,
    analyzeGame,
    stopAnalysis,
    clearAnalysis,
  } = useGameAnalysis();

  const hasAnalysis = analysis !== null;
  useEffect(() => {
    scrollRef.current?.resize();
  }, [activeTab, activeGame, hasAnalysis]);

  useEffect(() => {
    if (!activeGame && activeTab === 'home') {
      void scrollToSection('home');
    }
  }, [activeGame, activeTab, scrollToSection]);

  const handleAnalyzeInput = async (rawInput: string, preset: AnalysisDepthPreset) => {
    setLoadError(null);
    setIsLoadingGame(true);
    try {
      const game = await loadGameFromInput(rawInput);
      setActiveGame(game);
      setIsLoadingGame(false);
      void analyzeGame(game, preset);
    } catch (err) {
      setIsLoadingGame(false);
      setLoadError(err instanceof Error ? err.message : 'Unable to load game.');
    }
  };

  const handleNewGame = () => {
    clearAnalysis();
    setActiveGame(null);
    setLoadError(null);
    setActiveTab('home');
  };

  if (!activeGame) {
    return (
      <div className="min-h-screen flex flex-col bg-[#070709] text-[#eae8e3]">
        <SiteHeader activeTab={activeTab} onSelectTab={setActiveTab} />

        <main id="main-content" className="flex-1 flex flex-col">
          {activeTab === 'home' ? (
            <LandingView
              onSubmitInput={handleAnalyzeInput}
              isLoading={isLoadingGame}
              error={loadError}
            />
          ) : (
            <Suspense fallback={<SectionLoadingFallback />}>
              <GuidePage
                activeSection={activeTab}
                onGoToAnalyzer={() => setActiveTab('home')}
                onScrollToSection={scrollToSection}
              />
            </Suspense>
          )}
        </main>

        <WhiteChessFooter />
      </div>
    );
  }

  return (
    <Suspense fallback={<SectionLoadingFallback />}>
      <GameReviewDashboard
        game={activeGame}
        analysis={analysis}
        isAnalyzing={isAnalyzing}
        progress={progress}
        error={analysisError}
        onStopAnalysis={stopAnalysis}
        onNewGame={handleNewGame}
      />
    </Suspense>
  );
}

export default App;
