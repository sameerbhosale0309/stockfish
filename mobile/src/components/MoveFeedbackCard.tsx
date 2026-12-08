import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Eye, EyeOff, RotateCcw } from 'lucide-react-native';
import type { EngineEvaluation, MoveReview } from '../types/chess';
import { COLORS, FONTS, RADII } from '../theme/tokens';
import { CLASSIFICATION_META } from '../utils/classificationMeta';
import { formatEvalLabel } from '../utils/moveClassifier';
import { ClassificationBadge } from './ClassificationBadge';

interface MoveFeedbackCardProps {
  currentMove: MoveReview | null;
  startingEval: EngineEvaluation;
  showBestMoveArrow: boolean;
  onToggleBestMoveArrow: () => void;
  isExploring: boolean;
  isEvaluatingExplore: boolean;
  exploreDepthCount: number;
  pendingExploreSan?: string;
  onUndoExplore: () => void;
  onResetExploration: () => void;
}

export function MoveFeedbackCard({
  currentMove,
  startingEval,
  showBestMoveArrow,
  onToggleBestMoveArrow,
  isExploring,
  isEvaluatingExplore,
  exploreDepthCount,
  pendingExploreSan,
  onUndoExplore,
  onResetExploration,
}: MoveFeedbackCardProps) {
  if (!isExploring && !currentMove) {
    return (
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.startTitle}>Starting Position</Text>
          <View style={styles.evalChip}>
            <Text style={styles.evalChipText}>Eval {formatEvalLabel(startingEval)}</Text>
          </View>
        </View>
        <Text style={styles.helperText}>
          Step through moves with playback buttons or tap pieces on the board to test custom
          variations with the latest Stockfish 19
        </Text>
      </View>
    );
  }

  if (isExploring && (isEvaluatingExplore || !currentMove)) {
    return (
      <View style={[styles.card, { borderColor: COLORS.borderCard }]}>
        <View style={styles.exploreHeader}>
          <View style={styles.exploreLeft}>
            <View style={styles.exploreBadge}>
              <Text style={styles.exploreBadgeText}>Custom Variation · +{exploreDepthCount}</Text>
            </View>
            {pendingExploreSan && <Text style={styles.moveSan}>{pendingExploreSan}</Text>}
          </View>
          <View style={styles.exploreActions}>
            <Pressable onPress={onUndoExplore} style={styles.undoButton}>
              <RotateCcw size={12} color={COLORS.textSecondary} />
              <Text style={styles.undoButtonText}>Undo</Text>
            </Pressable>
            <Pressable onPress={onResetExploration} style={styles.returnButton}>
              <Text style={styles.returnButtonText}>Return to Game</Text>
            </Pressable>
          </View>
        </View>
        <Text style={styles.evaluatingText}>Latest Stockfish 19 is evaluating your move…</Text>
      </View>
    );
  }

  if (!currentMove) return null;

  const meta = CLASSIFICATION_META[currentMove.classification];
  const moveLabel = `${currentMove.moveNumber}${currentMove.color === 'w' ? '.' : '...'} ${currentMove.san}`;
  const playedEqualsBest =
    currentMove.bestMoveSan === currentMove.san ||
    currentMove.classification === 'best' ||
    currentMove.classification === 'great' ||
    currentMove.classification === 'brilliant';

  return (
    <View style={styles.card}>
      {isExploring && (
        <View style={styles.exploreBar}>
          <View style={styles.exploreBadge}>
            <Text style={styles.exploreBadgeText}>
              Custom Variation · +{exploreDepthCount} {exploreDepthCount === 1 ? 'move' : 'moves'}
            </Text>
          </View>
          <View style={styles.exploreActions}>
            <Pressable onPress={onUndoExplore} style={styles.undoButton}>
              <RotateCcw size={12} color={COLORS.textSecondary} />
              <Text style={styles.undoButtonText}>Undo</Text>
            </Pressable>
            <Pressable onPress={onResetExploration} style={styles.returnButton}>
              <Text style={styles.returnButtonText}>Return to Game</Text>
            </Pressable>
          </View>
        </View>
      )}

      <View style={styles.feedbackTop}>
        <View style={styles.clsLeft}>
          <View
            style={[
              styles.clsPill,
              { backgroundColor: meta.bgColor, borderColor: meta.borderColor },
            ]}
          >
            <ClassificationBadge classification={currentMove.classification} size={16} />
            <Text style={[styles.clsLabel, { color: meta.textColor }]}>{meta.label}</Text>
          </View>
          <Text style={styles.moveSan}>{moveLabel}</Text>
        </View>

        <View style={styles.clsRight}>
          <View style={styles.evalChip}>
            <Text style={styles.evalChipText}>
              {formatEvalLabel(currentMove.evalBefore)} → {formatEvalLabel(currentMove.evalAfter)}
            </Text>
          </View>
          {!playedEqualsBest && (
            <Pressable
              onPress={onToggleBestMoveArrow}
              style={[
                styles.bestButton,
                showBestMoveArrow ? styles.bestButtonOn : styles.bestButtonOff,
              ]}
            >
              {showBestMoveArrow ? (
                <Eye size={13} color={COLORS.emeraldText} />
              ) : (
                <EyeOff size={13} color={COLORS.textMuted} />
              )}
              <Text
                style={[
                  styles.bestButtonText,
                  { color: showBestMoveArrow ? COLORS.emeraldText : COLORS.textMuted },
                ]}
              >
                Best: <Text style={styles.bestSan}>{currentMove.bestMoveSan}</Text>
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      <Text style={styles.explanationText}>{currentMove.explanation}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: 'rgba(13, 14, 18, 0.92)',
    padding: 14,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  startTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  helperText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.textMuted,
    marginTop: 6,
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
    fontFamily: FONTS.monoMedium,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  exploreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  exploreBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 10,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  exploreLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  exploreBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  exploreBadgeText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11,
    color: COLORS.textSilver,
  },
  exploreActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  undoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.button,
    borderWidth: 1,
    borderColor: COLORS.borderCard,
    backgroundColor: COLORS.inset,
  },
  undoButtonText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  returnButton: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.button,
    backgroundColor: COLORS.textPrimary,
  },
  returnButtonText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
    color: COLORS.inset,
  },
  evaluatingText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    color: COLORS.textBody,
  },
  feedbackTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  clsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  clsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  clsLabel: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  moveSan: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  bestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  bestButtonOn: {
    backgroundColor: COLORS.emeraldBg,
    borderColor: COLORS.emeraldBorder,
  },
  bestButtonOff: {
    backgroundColor: COLORS.inset,
    borderColor: COLORS.borderSubtle,
  },
  bestButtonText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11,
  },
  bestSan: {
    fontFamily: FONTS.monoSemiBold,
  },
  explanationText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.textSecondary,
    marginTop: 10,
  },
});
