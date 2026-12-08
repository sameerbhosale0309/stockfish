import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import type { EngineEvaluation, MoveReview } from '../types/chess';
import { COLORS, FONTS, RADII } from '../theme/tokens';
import { evalToWinPercent } from '../utils/moveClassifier';

interface EvalChartProps {
  startingEval: EngineEvaluation;
  moves: MoveReview[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
}

export function EvalChart({
  startingEval,
  moves,
  currentPly,
  onSelectPly,
}: EvalChartProps) {
  const [chartWidth, setChartWidth] = useState(300);
  const chartHeight = 104;

  const points = useMemo(() => {
    const startPct = Math.round(evalToWinPercent(startingEval) * 10) / 10;
    return [
      { ply: 0, whiteWinPct: startPct },
      ...moves.map((m) => ({
        ply: m.ply,
        whiteWinPct: Math.round(m.winPctAfter * 10) / 10,
      })),
    ];
  }, [moves, startingEval]);

  const { linePath, areaPath, cursorX } = useMemo(() => {
    const count = points.length;
    if (count === 0) {
      return { linePath: '', areaPath: '', cursorX: 0 };
    }

    const padX = 2;
    const usableW = Math.max(10, chartWidth - padX * 2);
    const padY = 6;
    const usableH = chartHeight - padY * 2;

    const coords = points.map((pt, idx) => {
      const x = count === 1 ? padX : padX + (idx / (count - 1)) * usableW;
      const y = padY + (1 - pt.whiteWinPct / 100) * usableH;
      return { x, y, ply: pt.ply };
    });

    const line = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const last = coords[coords.length - 1];
    const first = coords[0];
    const area = `${line} L ${last.x.toFixed(1)} ${chartHeight} L ${first.x.toFixed(1)} ${chartHeight} Z`;

    const activeCoord = coords.find((c) => c.ply === currentPly) ?? first;
    return { linePath: line, areaPath: area, cursorX: activeCoord.x };
  }, [chartWidth, currentPly, points]);

  const handleTouch = (e: GestureResponderEvent) => {
    if (points.length <= 1 || chartWidth <= 0) return;
    const x = Math.max(0, Math.min(chartWidth, e.nativeEvent.locationX));
    const ratio = x / chartWidth;
    const idx = Math.round(ratio * (points.length - 1));
    const target = points[Math.max(0, Math.min(points.length - 1, idx))];
    if (target) {
      onSelectPly(target.ply);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>WIN PROBABILITY & ADVANTAGE</Text>
        <Text style={styles.hint}>Tap graph to jump</Text>
      </View>

      <View
        style={{ height: chartHeight, width: '100%' }}
        onLayout={(ev) => {
          const w = ev.nativeEvent.layout.width;
          if (w > 0) setChartWidth(w);
        }}
        onStartShouldSetResponder={() => true}
        onResponderGrant={handleTouch}
        onResponderMove={handleTouch}
      >
        <Svg width={chartWidth} height={chartHeight}>
          <Defs>
            <LinearGradient id="whiteAdvGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#f4f4f5" stopOpacity={0.38} />
              <Stop offset="100%" stopColor="#f4f4f5" stopOpacity={0.03} />
            </LinearGradient>
          </Defs>

          {/* 50% Equal Dashed Midline */}
          <Line
            x1={0}
            y1={chartHeight / 2}
            x2={chartWidth}
            y2={chartHeight / 2}
            stroke="#2e3039"
            strokeDasharray="4 4"
            strokeWidth={1}
          />

          {areaPath !== '' && <Path d={areaPath} fill="url(#whiteAdvGrad)" />}
          {linePath !== '' && (
            <Path d={linePath} fill="none" stroke={COLORS.textSilver} strokeWidth={1.75} />
          )}

          {/* Current ply cursor */}
          <Line
            x1={cursorX}
            y1={0}
            x2={cursorX}
            y2={chartHeight}
            stroke={COLORS.textSoft}
            strokeWidth={1.5}
          />
        </Svg>
      </View>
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  title: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11,
    letterSpacing: 0.7,
    color: COLORS.textBody,
  },
  hint: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
    color: COLORS.textAccessibleMuted,
  },
});
