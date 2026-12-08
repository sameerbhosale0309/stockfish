import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import {
  SpaceGrotesk_400Regular,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
  JetBrainsMono_600SemiBold,
} from '@expo-google-fonts/jetbrains-mono';
import { PixelifySans_700Bold } from '@expo-google-fonts/pixelify-sans';
import type { AnalysisDepthPreset, GameMetadata, SitePageTab } from './src/types/chess';
import { COLORS } from './src/theme/tokens';
import { StockfishBridgeProvider } from './src/engine/StockfishBridge';
import { useGameAnalysis } from './src/hooks/useGameAnalysis';
import { loadGameFromInput } from './src/utils/gameInputParser';
import { SiteHeader } from './src/components/SiteHeader';
import { LandingScreen } from './src/screens/LandingScreen';
import { GuideScreen } from './src/screens/GuideScreen';
import { ReviewScreen } from './src/screens/ReviewScreen';

function AppRoot() {
  const [activeGame, setActiveGame] = useState<GameMetadata | null>(null);
  const [activeTab, setActiveTab] = useState<SitePageTab>('home');
  const [isLoadingGame, setIsLoadingGame] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const {
    analysis,
    isAnalyzing,
    progress,
    error: analysisError,
    analyzeGame,
    stopAnalysis,
    clearAnalysis,
  } = useGameAnalysis();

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

  if (activeGame) {
    return (
      <ReviewScreen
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

  return (
    <View style={styles.root}>
      <SiteHeader activeTab={activeTab} onSelectTab={setActiveTab} />
      {activeTab === 'home' ? (
        <LandingScreen
          onSubmitInput={handleAnalyzeInput}
          isLoading={isLoadingGame}
          error={loadError}
        />
      ) : (
        <GuideScreen
          activeSection={activeTab}
          onGoToAnalyzer={() => setActiveTab('home')}
        />
      )}
    </View>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
    JetBrainsMono_600SemiBold,
    PixelifySans_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <View style={styles.splash}>
        <StatusBar style="light" />
        <ActivityIndicator size="small" color={COLORS.textPrimary} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <StockfishBridgeProvider>
        <AppRoot />
      </StockfishBridgeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  splash: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
