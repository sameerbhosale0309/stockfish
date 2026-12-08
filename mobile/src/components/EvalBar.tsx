import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import type { EngineEvaluation } from '../types/chess';
import { COLORS, FONTS, RADII } from '../theme/tokens';
import { formatEvalLabel } from '../utils/moveClassifier';

interface EvalBarProps {
  evaluation: EngineEvaluation;
  orientation: 'white' | 'black';
  height: number;
}

export function EvalBar({ evaluation, orientation, height }: EvalBarProps) {
  let whitePct = 50;
  if (evaluation.mate !== null) {
    if (evaluation.mate > 0 || (evaluation.mate === 0 && evaluation.cp > 0)) {
      whitePct = 100;
    } else {
      whitePct = 0;
    }
  } else {
    const pawns = Math.max(-8, Math.min(8, evaluation.cp / 100));
    whitePct = 50 + (pawns / 8) * 46;
  }

  const label = formatEvalLabel(evaluation);
  const whiteWinning =
    evaluation.mate !== null
      ? evaluation.mate > 0 || (evaluation.mate === 0 && evaluation.cp > 0)
      : evaluation.cp >= 0;
  const topIsBlack = orientation === 'white';
  const blackPct = 100 - whitePct;

  const animatedBlackHeight = useSharedValue((blackPct / 100) * height);
  const animatedWhiteHeight = useSharedValue((whitePct / 100) * height);

  useEffect(() => {
    const cfg = { duration: 280, easing: Easing.out(Easing.cubic) };
    animatedBlackHeight.value = withTiming((blackPct / 100) * height, cfg);
    animatedWhiteHeight.value = withTiming((whitePct / 100) * height, cfg);
  }, [animatedBlackHeight, animatedWhiteHeight, blackPct, height, whitePct]);

  const blackStyle = useAnimatedStyle(() => ({ height: animatedBlackHeight.value }));
  const whiteStyle = useAnimatedStyle(() => ({ height: animatedWhiteHeight.value }));

  const labelAtBottom = whiteWinning ? topIsBlack : !topIsBlack;

  return (
    <View style={[styles.container, { height }]}>
      {topIsBlack ? (
        <>
          <Animated.View style={[styles.blackBar, blackStyle]} />
          <Animated.View style={[styles.whiteBar, whiteStyle]} />
        </>
      ) : (
        <>
          <Animated.View style={[styles.whiteBar, whiteStyle]} />
          <Animated.View style={[styles.blackBar, blackStyle]} />
        </>
      )}

      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          styles.label,
          labelAtBottom ? { bottom: 6 } : { top: 6 },
          { color: whiteWinning ? '#09090b' : COLORS.textSoft },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 28,
    borderRadius: RADII.inset,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderCard,
    backgroundColor: '#121318',
    position: 'relative',
  },
  blackBar: {
    width: '100%',
    backgroundColor: '#13141a',
  },
  whiteBar: {
    width: '100%',
    backgroundColor: COLORS.textSoft,
  },
  label: {
    position: 'absolute',
    left: 1,
    right: 1,
    textAlign: 'center',
    fontFamily: FONTS.monoSemiBold,
    fontSize: 9,
  },
});
