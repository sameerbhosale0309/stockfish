import { useEffect, useRef, useState } from 'react';
import LocomotiveScroll from 'locomotive-scroll';
import { LandingView } from './components/LandingView';
import { GuidePage } from './components/GuidePage';
import { SiteHeader, WhiteChessFooter, type SitePageTab } from './components/SiteChrome';
import { GameReviewDashboard } from './components/GameReviewDashboard';
import { loadGameFromInput } from './utils/gameInputParser';
import { useGameAnalysis, type AnalysisDepthPreset } from './hooks/useGameAnalysis';
import type { GameMetadata } from './types/chess';

export function App() {
  const [activeGame, setActiveGame] = useState<GameMetadata | null>(null);
  const [activeTab, setActiveTab] = useState<SitePageTab>('home');
  const [isLoadingGame, setIsLoadingGame] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const scrollRef = useRef<LocomotiveScroll | null>(null);

  useEffect(() => {
    const scroll = new LocomotiveScroll({
      lenisOptions: {
        lerp: 0.085,
        duration: 1.15,
        smoothWheel: true,
      },
    });
    scrollRef.current = scroll;

    return () => {
      scroll.destroy();
      scrollRef.current = null;
    };
  }, []);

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

        <div className="flex-1 flex flex-col">
          {activeTab === 'home' ? (
            <LandingView
              onSubmitInput={handleAnalyzeInput}
              isLoading={isLoadingGame}
              error={loadError}
            />
          ) : (
            <GuidePage
              activeSection={activeTab}
              onGoToAnalyzer={() => setActiveTab('home')}
            />
          )}
        </div>

        <WhiteChessFooter />
      </div>
    );
  }

  return (
    <GameReviewDashboard
      game={activeGame}
      analysis={analysis}
      isAnalyzing={isAnalyzing}
      progress={progress}
      error={analysisError}
      onStopAnalysis={stopAnalysis}
      onNewGame={handleNewGame}
    />
  );
}

export default App;
