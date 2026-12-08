import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { ArrowRight, Check } from 'lucide-react-native';
import type { AnalysisDepthPreset } from '../types/chess';
import { COLORS, FONTS, RADII } from '../theme/tokens';
import { WhiteChessFooter } from '../components/WhiteChessFooter';

interface LandingScreenProps {
  onSubmitInput: (rawInput: string, preset: AnalysisDepthPreset) => Promise<void>;
  isLoading: boolean;
  error: string | null;
}

const PIXEL_ACCENT_CHARS = new Set(['e', 'o', 'p', 'u', 'y']);

function HybridPixelText({
  text,
  color = COLORS.textPrimary,
}: {
  text: string;
  color?: string;
}) {
  return (
    <>
      {Array.from(text).map((char, idx) => (
        <Text
          key={idx}
          style={[
            styles.headlineBase,
            {
              color,
              fontFamily: PIXEL_ACCENT_CHARS.has(char) ? FONTS.pixelBold : FONTS.sansBold,
            },
          ]}
        >
          {char}
        </Text>
      ))}
    </>
  );
}

const FEATURE_CHECKS = [
  'Unlimited free reviews',
  'Stockfish 19 (Latest)',
  'Move annotations & accuracy',
  'No account required',
];

export function LandingScreen({ onSubmitInput, isLoading, error }: LandingScreenProps) {
  const { width, height } = useWindowDimensions();
  const [input, setInput] = useState('');
  const [preset, setPreset] = useState<AnalysisDepthPreset>('balanced');

  const canSubmit = Boolean(input.trim()) && !isLoading;

  const handleAnalyze = () => {
    if (!canSubmit) return;
    void onSubmitInput(input, preset);
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.root}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Full Initial Viewport Hero Band (Keeps Footer Below the Fold Until Scroll) */}
        <View style={[styles.heroViewport, { minHeight: height }]}>
          {/* Subtle Obsidian Radial Rim Glow */}
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width={width} height={height}>
              <Defs>
                <RadialGradient id="glowLeft" cx="16%" cy="55%" r="48%">
                  <Stop offset="0%" stopColor="#ffffff" stopOpacity={0.12} />
                  <Stop offset="100%" stopColor="#ffffff" stopOpacity={0} />
                </RadialGradient>
                <RadialGradient id="glowRight" cx="84%" cy="45%" r="48%">
                  <Stop offset="0%" stopColor="#ffffff" stopOpacity={0.11} />
                  <Stop offset="100%" stopColor="#ffffff" stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Rect width={width} height={height} fill="url(#glowLeft)" />
              <Rect width={width} height={height} fill="url(#glowRight)" />
            </Svg>
          </View>

          <View style={styles.heroInner}>
            {/* Two-Line Hybrid Pixel/Sans Headline */}
            <Animated.View entering={FadeInDown.delay(100).duration(520)}>
              <Text style={styles.headlineContainer}>
                <HybridPixelText text="Unlimited chess game review," />
                {'\n'}
                <HybridPixelText text="without the paywall" color={COLORS.textSecondary} />
              </Text>
            </Animated.View>

            {/* Centered Subtitle */}
            <Animated.View entering={FadeInDown.delay(200).duration(520)}>
              <Text style={styles.subtitle}>
                Paste a Chess.com URL, Lichess link, or PGN for Stockfish 19 (latest) analysis
              </Text>
            </Animated.View>

            {/* Architectural Input Console Card */}
            <Animated.View
              entering={FadeInDown.delay(300).duration(540)}
              style={styles.formCard}
            >
              <View style={styles.labelRow}>
                <Text style={styles.inputLabel}>Game URL or PGN</Text>
                <Text style={styles.inputHint}>Chess.com · Lichess · Raw PGN</Text>
              </View>

              <TextInput
                value={input}
                onChangeText={setInput}
                placeholder="Paste Chess.com or Lichess URL, or PGN moves"
                placeholderTextColor={COLORS.placeholder}
                multiline
                numberOfLines={2}
                textAlignVertical="top"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.textInput}
              />

              {error && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              {/* Engine Depth Selector + Analyze Button */}
              <View style={styles.controlsStack}>
                <View style={styles.depthRow}>
                  <Text style={styles.depthLabel}>Engine depth:</Text>
                  <View style={styles.depthToggle}>
                    {(
                      [
                        { id: 'fast', label: 'Fast' },
                        { id: 'balanced', label: 'Balanced' },
                        { id: 'deep', label: 'Deep' },
                      ] as const
                    ).map((opt) => {
                      const active = preset === opt.id;
                      return (
                        <Pressable
                          key={opt.id}
                          onPress={() => setPreset(opt.id)}
                          style={[
                            styles.depthOption,
                            active ? styles.depthOptionActive : styles.depthOptionIdle,
                          ]}
                        >
                          <Text
                            style={[
                              styles.depthOptionText,
                              active && { color: COLORS.textPrimary },
                            ]}
                          >
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <Pressable
                  onPress={handleAnalyze}
                  disabled={!canSubmit}
                  style={[styles.analyzeBtn, !canSubmit && styles.analyzeBtnDisabled]}
                >
                  {isLoading ? (
                    <ActivityIndicator size="small" color={COLORS.inset} />
                  ) : null}
                  <Text style={styles.analyzeBtnText}>
                    {isLoading ? 'Loading game…' : 'Analyze Game'}
                  </Text>
                  {!isLoading && <ArrowRight size={15} color={COLORS.inset} strokeWidth={2.3} />}
                </Pressable>
              </View>
            </Animated.View>

            {/* 2x2 Feature Verification Strip Linked Directly Underneath */}
            <Animated.View
              entering={FadeInDown.delay(420).duration(540)}
              style={styles.verifyGrid}
            >
              {FEATURE_CHECKS.map((item) => (
                <View key={item} style={styles.verifyItem}>
                  <Check size={14} color={COLORS.textSilver} strokeWidth={2.2} />
                  <Text style={styles.verifyText}>{item}</Text>
                </View>
              ))}
            </Animated.View>
          </View>
        </View>

        {/* White Footer Visible Only on Scroll Down */}
        <WhiteChessFooter />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  heroViewport: {
    position: 'relative',
    justifyContent: 'center',
    backgroundColor: COLORS.bg,
    paddingHorizontal: 18,
    paddingTop: 84,
    paddingBottom: 24,
  },
  heroInner: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    alignItems: 'center',
  },
  headlineContainer: {
    textAlign: 'center',
    lineHeight: 31,
  },
  headlineBase: {
    fontSize: 24,
    letterSpacing: -0.5,
  },
  subtitle: {
    marginTop: 12,
    maxWidth: 325,
    textAlign: 'center',
    fontFamily: FONTS.sansRegular,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textBody,
  },
  formCard: {
    marginTop: 22,
    width: '100%',
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.borderCard,
    backgroundColor: COLORS.cardHero,
    padding: 14,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  inputLabel: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11.5,
    color: COLORS.textSilver,
  },
  inputHint: {
    fontFamily: FONTS.sansRegular,
    fontSize: 10.5,
    color: COLORS.textAccessibleMuted,
  },
  textInput: {
    width: '100%',
    minHeight: 56,
    maxHeight: 112,
    borderRadius: RADII.inset,
    backgroundColor: COLORS.inset,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.sansRegular,
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.textSoft,
  },
  errorBox: {
    marginTop: 10,
    borderRadius: RADII.button,
    borderWidth: 1,
    borderColor: COLORS.errorBorder,
    backgroundColor: COLORS.errorBg,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  errorText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    color: COLORS.errorText,
  },
  controlsStack: {
    marginTop: 12,
    gap: 10,
  },
  depthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  depthLabel: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11.5,
    color: '#8b8b94',
  },
  depthToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.button,
    backgroundColor: COLORS.inset,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 2,
  },
  depthOption: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
  },
  depthOptionActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderColor: COLORS.borderActive,
  },
  depthOptionIdle: {
    borderColor: 'transparent',
  },
  depthOptionText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11.5,
    color: '#85858e',
  },
  analyzeBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADII.button,
    backgroundColor: COLORS.textPrimary,
    paddingVertical: 11,
    paddingHorizontal: 16,
  },
  analyzeBtnDisabled: {
    opacity: 0.45,
  },
  analyzeBtnText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13.5,
    color: COLORS.inset,
  },
  verifyGrid: {
    marginTop: 18,
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    rowGap: 8,
    columnGap: 14,
  },
  verifyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: '46%',
    justifyContent: 'center',
  },
  verifyText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
    color: COLORS.textMuted,
  },
});
