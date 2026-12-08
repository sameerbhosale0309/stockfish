import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { MoveReview } from '../types/chess';
import { COLORS, FONTS, RADII } from '../theme/tokens';
import { CLASSIFICATION_META } from '../utils/classificationMeta';

interface MoveListPanelProps {
  moves: MoveReview[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
}

interface MoveRow {
  moveNumber: number;
  white?: MoveReview;
  black?: MoveReview;
}

export function MoveListPanel({ moves, currentPly, onSelectPly }: MoveListPanelProps) {
  const rows: MoveRow[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    rows.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: moves[i],
      black: moves[i + 1],
    });
  }

  const renderCell = (move?: MoveReview) => {
    if (!move) return <View style={styles.emptyCell} />;

    const isSelected = move.ply === currentPly;
    const meta = CLASSIFICATION_META[move.classification];
    const showBadge = move.classification !== 'good' && move.classification !== 'best';

    return (
      <Pressable
        onPress={() => onSelectPly(move.ply)}
        style={[styles.cell, isSelected ? styles.cellSelected : styles.cellIdle]}
      >
        <Text
          numberOfLines={1}
          style={[styles.cellSan, isSelected && { color: COLORS.textPrimary, fontFamily: FONTS.monoSemiBold }]}
        >
          {move.san}
        </Text>
        <View
          style={[
            styles.symbolPill,
            showBadge && { backgroundColor: meta.bgColor },
          ]}
        >
          <Text
            style={[
              styles.symbolText,
              {
                color: showBadge
                  ? meta.textColor
                  : move.classification === 'best'
                    ? '#81b64c'
                    : '#8a857c',
              },
            ]}
          >
            {meta.symbol}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>MOVES</Text>
        <Pressable
          onPress={() => onSelectPly(0)}
          style={[styles.startBtn, currentPly === 0 && styles.startBtnActive]}
        >
          <Text
            style={[
              styles.startBtnText,
              currentPly === 0 && { color: COLORS.textPrimary },
            ]}
          >
            Start pos
          </Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.listScroll}
        nestedScrollEnabled
        contentContainerStyle={styles.listContent}
      >
        {rows.length === 0 ? (
          <Text style={styles.waitingText}>Waiting for latest Stockfish 19 analysis…</Text>
        ) : (
          rows.map((row) => (
            <View key={row.moveNumber} style={styles.moveRow}>
              <Text style={styles.moveNum}>{row.moveNumber}.</Text>
              {renderCell(row.white)}
              {renderCell(row.black)}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: 'rgba(13, 14, 18, 0.92)',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  headerTitle: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11,
    letterSpacing: 0.7,
    color: COLORS.textBody,
  },
  startBtn: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  startBtnActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderColor: 'rgba(255, 255, 255, 0.20)',
  },
  startBtnText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
    color: '#8e8e96',
  },
  listScroll: {
    maxHeight: 280,
  },
  listContent: {
    padding: 6,
    gap: 2,
  },
  waitingText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    color: '#8a857c',
    textAlign: 'center',
    paddingVertical: 28,
  },
  moveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  moveNum: {
    width: 32,
    textAlign: 'right',
    paddingRight: 4,
    fontFamily: FONTS.monoRegular,
    fontSize: 12,
    color: '#8a857c',
    fontVariant: ['tabular-nums'],
  },
  emptyCell: {
    flex: 1,
    height: 30,
  },
  cell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.button,
    borderWidth: 1,
  },
  cellSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderColor: 'rgba(255, 255, 255, 0.20)',
  },
  cellIdle: {
    borderColor: 'transparent',
  },
  cellSan: {
    fontFamily: FONTS.monoRegular,
    fontSize: 13,
    color: COLORS.textSecondary,
    flexShrink: 1,
  },
  symbolPill: {
    minWidth: 22,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbolText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
  },
});
