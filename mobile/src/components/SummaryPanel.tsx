import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { GameMetadata, PlayerSummary } from '../types/chess';
import { COLORS, FONTS, RADII } from '../theme/tokens';
import {
  CLASSIFICATION_META,
  SUMMARY_CLASSIFICATION_ORDER,
} from '../utils/classificationMeta';
import { ClassificationBadge } from './ClassificationBadge';

interface SummaryPanelProps {
  game: GameMetadata;
  whiteSummary: PlayerSummary;
  blackSummary: PlayerSummary;
}

export function SummaryPanel({
  game,
  whiteSummary,
  blackSummary,
}: SummaryPanelProps) {
  return (
    <View style={styles.card}>
      {/* Players & Accuracy Header */}
      <View style={styles.playersRow}>
        <View style={styles.playerBox}>
          <View style={styles.playerNameRow}>
            <View style={[styles.colorSquare, styles.whiteSquare]} />
            <Text style={styles.playerName} numberOfLines={1}>
              {whiteSummary.name}
            </Text>
            {whiteSummary.elo && <Text style={styles.elo}>({whiteSummary.elo})</Text>}
          </View>
          <View style={styles.accRow}>
            <Text style={styles.accLabel}>ACCURACY</Text>
            <Text style={styles.accValue}>{whiteSummary.accuracy.toFixed(1)}%</Text>
          </View>
        </View>

        <View style={styles.playerBox}>
          <View style={styles.playerNameRow}>
            <View style={[styles.colorSquare, styles.blackSquare]} />
            <Text style={styles.playerName} numberOfLines={1}>
              {blackSummary.name}
            </Text>
            {blackSummary.elo && <Text style={styles.elo}>({blackSummary.elo})</Text>}
          </View>
          <View style={styles.accRow}>
            <Text style={styles.accLabel}>ACCURACY</Text>
            <Text style={styles.accValue}>{blackSummary.accuracy.toFixed(1)}%</Text>
          </View>
        </View>
      </View>

      {/* Classification Counts Breakdown */}
      <View style={styles.countsList}>
        {SUMMARY_CLASSIFICATION_ORDER.map((cls) => {
          const meta = CLASSIFICATION_META[cls];
          return (
            <View key={cls} style={styles.countRow}>
              <Text style={styles.countLeft}>{whiteSummary.counts[cls]}</Text>
              <View style={styles.countCenter}>
                <ClassificationBadge classification={cls} size={16} />
                <Text style={[styles.countLabel, { color: meta.color }]}>{meta.label}</Text>
              </View>
              <Text style={styles.countRight}>{blackSummary.counts[cls]}</Text>
            </View>
          );
        })}
      </View>

      {/* Metadata Footer */}
      {(game.opening || game.event || game.result !== '*') && (
        <View style={styles.metaFooter}>
          <Text style={styles.openingText} numberOfLines={1}>
            {game.eco ? `${game.eco} · ` : ''}
            {game.opening || game.event || 'Chess Game'}
          </Text>
          <Text style={styles.resultText}>Result: {game.result}</Text>
        </View>
      )}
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
    gap: 14,
  },
  playersRow: {
    flexDirection: 'row',
    gap: 10,
  },
  playerBox: {
    flex: 1,
    borderRadius: RADII.inset,
    backgroundColor: COLORS.inset,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 10,
  },
  playerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  colorSquare: {
    width: 10,
    height: 10,
    borderRadius: 2,
    borderWidth: 1,
  },
  whiteSquare: {
    backgroundColor: COLORS.textSoft,
    borderColor: 'rgba(255, 255, 255, 0.30)',
  },
  blackSquare: {
    backgroundColor: '#16171d',
    borderColor: COLORS.borderStrong,
  },
  playerName: {
    flexShrink: 1,
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  elo: {
    fontFamily: FONTS.monoRegular,
    fontSize: 11,
    color: '#8e8e96',
  },
  accRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  accLabel: {
    fontFamily: FONTS.sansRegular,
    fontSize: 10,
    letterSpacing: 0.7,
    color: '#8e8e96',
  },
  accValue: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 18,
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  countsList: {
    gap: 4,
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  countLeft: {
    width: 44,
    fontFamily: FONTS.monoSemiBold,
    fontSize: 12,
    color: COLORS.textSilver,
    fontVariant: ['tabular-nums'],
  },
  countCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  countLabel: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
  },
  countRight: {
    width: 44,
    textAlign: 'right',
    fontFamily: FONTS.monoSemiBold,
    fontSize: 12,
    color: COLORS.textSilver,
    fontVariant: ['tabular-nums'],
  },
  metaFooter: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  openingText: {
    flex: 1,
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  resultText: {
    fontFamily: FONTS.monoRegular,
    fontSize: 12,
    color: COLORS.textSilver,
  },
});
