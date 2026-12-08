import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { ArrowLeft, ArrowRight, Crosshair, Layers } from 'lucide-react-native';
import type { MoveClassification, SitePageTab } from '../types/chess';
import { COLORS, FONTS, RADII } from '../theme/tokens';
import { CLASSIFICATION_META } from '../utils/classificationMeta';
import { CLASSIFICATION_SHOWCASES } from '../utils/classificationShowcases';
import { ChessBoardView } from '../components/ChessBoardView';
import { ClassificationBadge } from '../components/ClassificationBadge';
import { ResignFlagIcon } from '../components/ResignFlagIcon';
import { WhiteChessFooter } from '../components/WhiteChessFooter';

interface GuideScreenProps {
  activeSection: Exclude<SitePageTab, 'home'>;
  onGoToAnalyzer: () => void;
}

const STEPS = [
  {
    step: '01',
    title: 'Paste a Game URL or PGN',
    description:
      'Copy any Chess.com live/daily URL, Lichess game link, or raw PGN moves into the analyzer console.',
  },
  {
    step: '02',
    title: 'Run Stockfish 19 (Latest NNUE)',
    description:
      'Clears UCI hash and evaluates every move at fixed MultiPV=2 depth (D10, D12, or D15) using the latest Stockfish 19.',
  },
  {
    step: '03',
    title: 'Review Every Move & Tactic',
    description:
      'Step through moves, inspect classification badges on each piece, and view best-move arrows.',
  },
];

export function GuideScreen({ activeSection, onGoToAnalyzer }: GuideScreenProps) {
  const { width } = useWindowDimensions();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const [sectionOffsets, setSectionOffsets] = useState<Partial<Record<string, number>>>({});
  const [selectedCls, setSelectedCls] = useState<MoveClassification>('brilliant');

  useEffect(() => {
    const offset = sectionOffsets[activeSection];
    if (typeof offset === 'number' && scrollRef.current) {
      scrollRef.current.scrollTo({ y: Math.max(0, offset - 76), animated: true });
    } else if (activeSection === 'how-it-works') {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  }, [activeSection, sectionOffsets]);

  const activeShowcase = useMemo(
    () =>
      CLASSIFICATION_SHOWCASES.find((s) => s.classification === selectedCls) ??
      CLASSIFICATION_SHOWCASES[0],
    [selectedCls]
  );

  const activeMeta = CLASSIFICATION_META[activeShowcase.classification];
  const boardCardMaxWidth = Math.min(width - 32, 390);
  const boardSize = boardCardMaxWidth - 28;

  const arrows = useMemo(() => {
    if (!activeShowcase.bestFrom || !activeShowcase.bestTo) return [];
    return [
      {
        from: activeShowcase.bestFrom,
        to: activeShowcase.bestTo,
        color: COLORS.arrowGreen,
      },
    ];
  }, [activeShowcase]);

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.root}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.content}>
        {/* Top Page Intro */}
        <View style={styles.introBlock}>
          <Pressable
            onPress={onGoToAnalyzer}
            accessibilityLabel="Back to Analyzer"
            style={styles.backIconRow}
          >
            <ArrowLeft size={20} color="#b4b4bc" />
            <ResignFlagIcon size={20} color="#b4b4bc" />
          </Pressable>

          <Text style={styles.pageTitle}>How OpenReview Works</Text>
          <Text style={styles.pageSubtitle}>
            Powered by the latest Stockfish 19 NNUE engine for Chess.com links, Lichess URLs, and raw
            PGNs
          </Text>

          <Pressable onPress={onGoToAnalyzer} style={styles.openAnalyzerBtn}>
            <Text style={styles.openAnalyzerText}>Open Analyzer</Text>
            <ArrowRight size={15} color={COLORS.inset} strokeWidth={2.3} />
          </Pressable>
        </View>

        {/* Section 1: 3-Step Review Workflow */}
        <View
          onLayout={(ev) => {
            const y = ev.nativeEvent.layout.y;
            setSectionOffsets((prev) => ({ ...prev, 'how-it-works': y, engine: y }));
          }}
          style={styles.section}
        >
          <View style={styles.sectionKickerRow}>
            <Layers size={15} color={COLORS.textPrimary} />
            <Text style={styles.sectionKicker}>3-STEP REVIEW WORKFLOW</Text>
          </View>

          <View style={styles.stepsList}>
            {STEPS.map((item) => (
              <View key={item.step} style={styles.stepCard}>
                <Text style={styles.stepTag}>STEP {item.step}</Text>
                <Text style={styles.stepTitle}>{item.title}</Text>
                <Text style={styles.stepDesc}>{item.description}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Section 2: Mobile 4x2 Tile Switcher + Board + Bottom Explanation Box */}
        <View
          onLayout={(ev) => {
            const y = ev.nativeEvent.layout.y;
            setSectionOffsets((prev) => ({ ...prev, features: y }));
          }}
          style={styles.section}
        >
          <View style={styles.featuresHeader}>
            <View style={styles.sectionKickerRow}>
              <Crosshair size={15} color={COLORS.textPrimary} />
              <Text style={styles.sectionKicker}>MOVE CLASSIFICATIONS & BOARD OVERLAYS</Text>
            </View>
            <Text style={styles.featuresTitle}>Every move, explained visually</Text>
            <Text style={styles.featuresHint}>
              Tap any move icon to preview it on the board below
            </Text>
          </View>

          {/* TOP: 4x2 8-Box Icon Selector Matching Wireframe */}
          <View style={[styles.tileGridCard, { width: boardCardMaxWidth }]}>
            <View style={styles.tileGrid}>
              {CLASSIFICATION_SHOWCASES.map((showcase) => {
                const meta = CLASSIFICATION_META[showcase.classification];
                const isSelected = selectedCls === showcase.classification;
                return (
                  <Pressable
                    key={showcase.classification}
                    onPress={() => setSelectedCls(showcase.classification)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    style={[
                      styles.tileButton,
                      isSelected ? styles.tileButtonSelected : styles.tileButtonIdle,
                    ]}
                  >
                    <ClassificationBadge classification={showcase.classification} size={32} />
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.tileLabel,
                        isSelected && { color: COLORS.textPrimary },
                      ]}
                    >
                      {meta.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* MIDDLE & BOTTOM: Chessboard Card + Explanation Box Directly Underneath */}
          <View style={[styles.boardCard, { width: boardCardMaxWidth }]}>
            <View style={styles.boardHeader}>
              <View style={styles.boardHeaderLeft}>
                <View
                  style={[
                    styles.clsBadgePill,
                    { backgroundColor: activeMeta.bgColor, borderColor: activeMeta.borderColor },
                  ]}
                >
                  <ClassificationBadge
                    classification={activeShowcase.classification}
                    size={16}
                  />
                  <Text style={[styles.clsBadgeText, { color: activeMeta.textColor }]}>
                    {activeMeta.label}
                  </Text>
                </View>
                <Text style={styles.moveLabel}>{activeShowcase.moveLabel}</Text>
              </View>

              <View style={styles.evalChip}>
                <Text style={styles.evalChipText}>{activeShowcase.evalShift}</Text>
              </View>
            </View>

            <ChessBoardView
              fen={activeShowcase.fenAfter}
              size={boardSize}
              theme="monochrome"
              highlightFrom={activeShowcase.from}
              highlightTo={activeShowcase.to}
              badgeSquare={activeShowcase.to}
              badgeClassification={activeShowcase.classification}
              arrows={arrows}
              animationDurationMs={280}
            />

            <View style={styles.captionBox}>
              <View style={styles.captionTop}>
                <Text style={styles.captionTagline}>{activeShowcase.tagline}</Text>
                {activeShowcase.bestMoveSan && (
                  <Text style={styles.captionBetter}>
                    Better: {activeShowcase.bestMoveSan}
                  </Text>
                )}
              </View>
              <Text style={styles.captionDesc}>{activeShowcase.description}</Text>
            </View>
          </View>
        </View>
      </View>

      <WhiteChessFooter />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    paddingTop: 92,
    paddingHorizontal: 16,
    paddingBottom: 44,
    gap: 40,
  },
  introBlock: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
    paddingBottom: 24,
    gap: 10,
  },
  backIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  pageTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 28,
    letterSpacing: -0.5,
    color: COLORS.textPrimary,
  },
  pageSubtitle: {
    fontFamily: FONTS.sansRegular,
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textBody,
  },
  openAnalyzerBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADII.button,
    backgroundColor: COLORS.textPrimary,
    paddingVertical: 11,
    paddingHorizontal: 18,
    alignSelf: 'flex-start',
  },
  openAnalyzerText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
    color: COLORS.inset,
  },
  section: {
    gap: 14,
  },
  sectionKickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionKicker: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11,
    letterSpacing: 0.9,
    color: COLORS.textSecondary,
  },
  stepsList: {
    gap: 12,
  },
  stepCard: {
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: 'rgba(13, 14, 18, 0.92)',
    padding: 18,
    gap: 8,
  },
  stepTag: {
    fontFamily: FONTS.monoRegular,
    fontSize: 11,
    color: '#8e8e96',
  },
  stepTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 16,
    color: COLORS.textPrimary,
  },
  stepDesc: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.textMuted,
  },
  featuresHeader: {
    gap: 4,
  },
  featuresTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 23,
    letterSpacing: -0.4,
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  featuresHint: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    color: '#8e8e96',
  },
  tileGridCard: {
    alignSelf: 'center',
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.borderCard,
    backgroundColor: 'rgba(13, 14, 18, 0.92)',
    padding: 10,
  },
  tileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tileButton: {
    width: '23%',
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: RADII.inset,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  tileButtonSelected: {
    borderColor: COLORS.borderStrong,
    backgroundColor: '#181922',
  },
  tileButtonIdle: {
    borderColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: COLORS.inset,
  },
  tileLabel: {
    fontFamily: FONTS.sansMedium,
    fontSize: 10,
    color: COLORS.textBody,
  },
  boardCard: {
    alignSelf: 'center',
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.borderCard,
    backgroundColor: 'rgba(13, 14, 18, 0.92)',
    padding: 14,
    gap: 12,
  },
  boardHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  boardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clsBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  clsBadgeText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  moveLabel: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 12.5,
    color: COLORS.textPrimary,
  },
  evalChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: COLORS.inset,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  evalChipText: {
    fontFamily: FONTS.monoRegular,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  captionBox: {
    borderRadius: RADII.inset,
    backgroundColor: COLORS.inset,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 12,
    gap: 4,
  },
  captionTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  captionTagline: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12.5,
    color: COLORS.textPrimary,
  },
  captionBetter: {
    fontFamily: FONTS.monoRegular,
    fontSize: 11,
    color: COLORS.emeraldText,
  },
  captionDesc: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.textMuted,
  },
});
