import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Line, Path, Pattern, Polygon, Rect } from 'react-native-svg';
import type { BoardTheme, MoveClassification } from '../types/chess';
import { COLORS, FONTS, RADII } from '../theme/tokens';
import { findCheckedKingSquare } from '../utils/moveClassifier';
import { ChessPieceIcon } from './ChessPieceIcon';
import { ClassificationBadge } from './ClassificationBadge';

export interface BoardArrow {
  from: string;
  to: string;
  color?: string;
}

interface ChessBoardViewProps {
  fen: string;
  size: number;
  orientation?: 'white' | 'black';
  theme?: BoardTheme;
  highlightFrom?: string;
  highlightTo?: string;
  badgeSquare?: string;
  badgeClassification?: MoveClassification;
  arrows?: BoardArrow[];
  interactive?: boolean;
  animationDurationMs?: number;
  onMovePiece?: (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') => boolean;
}

interface TrackedPiece {
  id: string;
  color: 'w' | 'b';
  type: PieceSymbol;
  square: string;
  prevX: number;
  prevY: number;
  targetX: number;
  targetY: number;
  isNew: boolean;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

function squareTopLeft(square: string, orientation: 'white' | 'black', sqSize: number) {
  const fileIdx = FILES.indexOf(square[0] as (typeof FILES)[number]);
  const rankNum = Number(square[1]);
  const col = orientation === 'white' ? fileIdx : 7 - fileIdx;
  const row = orientation === 'white' ? 8 - rankNum : rankNum - 1;
  return {
    x: col * sqSize,
    y: row * sqSize,
  };
}

function squareToCoords(square: string, orientation: 'white' | 'black', sqSize: number) {
  const topLeft = squareTopLeft(square, orientation, sqSize);
  return {
    x: topLeft.x + sqSize / 2,
    y: topLeft.y + sqSize / 2,
  };
}

function AnimatedPieceNode({
  piece,
  sqSize,
  theme,
  duration,
}: {
  piece: TrackedPiece;
  sqSize: number;
  theme: BoardTheme;
  duration: number;
}) {
  const x = useSharedValue(piece.prevX);
  const y = useSharedValue(piece.prevY);
  const opacity = useSharedValue(piece.isNew ? 0 : 1);
  const scale = useSharedValue(piece.isNew ? 0.78 : 1);

  useEffect(() => {
    const moveCfg = { duration, easing: Easing.out(Easing.cubic) };
    x.value = withTiming(piece.targetX, moveCfg);
    y.value = withTiming(piece.targetY, moveCfg);
    opacity.value = withTiming(1, {
      duration: Math.min(duration, 200),
      easing: Easing.out(Easing.quad),
    });
    scale.value = withTiming(1, moveCfg);
  }, [duration, opacity, piece.targetX, piece.targetY, scale, x, y]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { scale: scale.value },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.animatedPieceSlot,
        { width: sqSize, height: sqSize },
        animStyle,
      ]}
    >
      <ChessPieceIcon
        color={piece.color}
        type={piece.type}
        size={sqSize * 0.84}
        theme={theme}
      />
    </Animated.View>
  );
}

export function ChessBoardView({
  fen,
  size,
  orientation = 'white',
  theme = 'monochrome',
  highlightFrom,
  highlightTo,
  badgeSquare,
  badgeClassification,
  arrows = [],
  interactive = false,
  animationDurationMs = 260,
  onMovePiece,
}: ChessBoardViewProps) {
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(
    null
  );
  const prevPiecesRef = useRef<TrackedPiece[]>([]);
  const nextIdSeqRef = useRef(1);

  const sqSize = size / 8;
  const isClassic = theme === 'classic';

  const { chess, gridSquares, checkedSquare, legalTargets } = useMemo(() => {
    const instance = new Chess(fen);
    const board = instance.board();
    const map = new Map<
      string,
      { type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k'; color: 'w' | 'b' }
    >();

    for (const row of board) {
      for (const cell of row) {
        if (cell) {
          map.set(cell.square, { type: cell.type, color: cell.color });
        }
      }
    }

    const targets = new Map<string, boolean>();
    if (interactive && selectedSquare) {
      const moves = instance.moves({ square: selectedSquare as Square, verbose: true });
      for (const m of moves) {
        targets.set(m.to, Boolean(m.captured));
      }
    }

    return {
      chess: instance,
      gridSquares: map,
      checkedSquare: findCheckedKingSquare(fen),
      legalTargets: targets,
    };
  }, [fen, interactive, selectedSquare]);

  // Compute persistent piece IDs & smooth glide origins across FEN updates
  const trackedPieces = useMemo<TrackedPiece[]>(() => {
    const prevList = prevPiecesRef.current;
    const prevPool = [...prevList];
    const nextList: TrackedPiece[] = [];
    const remainingEntries: Array<{
      square: string;
      color: 'w' | 'b';
      type: PieceSymbol;
    }> = [];

    for (const [square, p] of gridSquares.entries()) {
      remainingEntries.push({ square, color: p.color, type: p.type });
    }

    const consumePrev = (prevIdx: number) => prevPool.splice(prevIdx, 1)[0];

    // Pass 1: Keep pieces staying on the exact same square
    const afterExact: typeof remainingEntries = [];
    for (const item of remainingEntries) {
      const exactIdx = prevPool.findIndex(
        (prev) =>
          prev.square === item.square &&
          prev.color === item.color &&
          prev.type === item.type
      );
      if (exactIdx !== -1) {
        const matched = consumePrev(exactIdx);
        const start = squareTopLeft(matched.square, orientation, sqSize);
        const dest = squareTopLeft(item.square, orientation, sqSize);
        nextList.push({
          id: matched.id,
          color: item.color,
          type: item.type,
          square: item.square,
          prevX: start.x,
          prevY: start.y,
          targetX: dest.x,
          targetY: dest.y,
          isNew: false,
        });
      } else {
        afterExact.push(item);
      }
    }

    // Pass 2: Prioritize the highlighted played move (from -> to)
    const afterExplicit: typeof remainingEntries = [];
    for (const item of afterExact) {
      if (highlightFrom && highlightTo && item.square === highlightTo) {
        const moveIdx = prevPool.findIndex(
          (prev) =>
            prev.square === highlightFrom &&
            prev.color === item.color &&
            prev.type === item.type
        );
        if (moveIdx !== -1) {
          const matched = consumePrev(moveIdx);
          const start = squareTopLeft(matched.square, orientation, sqSize);
          const dest = squareTopLeft(item.square, orientation, sqSize);
          nextList.push({
            id: matched.id,
            color: item.color,
            type: item.type,
            square: item.square,
            prevX: start.x,
            prevY: start.y,
            targetX: dest.x,
            targetY: dest.y,
            isNew: false,
          });
          continue;
        }
      }
      afterExplicit.push(item);
    }

    // Pass 3: Match remaining pieces of identical color & type by shortest distance (smooth transition between showcase positions)
    for (const item of afterExplicit) {
      const dest = squareTopLeft(item.square, orientation, sqSize);
      let bestIdx = -1;
      let bestDistSq = Number.POSITIVE_INFINITY;

      for (let i = 0; i < prevPool.length; i += 1) {
        const candidate = prevPool[i];
        if (candidate.color !== item.color || candidate.type !== item.type) continue;
        const cPos = squareTopLeft(candidate.square, orientation, sqSize);
        const distSq = (dest.x - cPos.x) ** 2 + (dest.y - cPos.y) ** 2;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestIdx = i;
        }
      }

      if (bestIdx !== -1) {
        const matched = consumePrev(bestIdx);
        const start = squareTopLeft(matched.square, orientation, sqSize);
        nextList.push({
          id: matched.id,
          color: item.color,
          type: item.type,
          square: item.square,
          prevX: start.x,
          prevY: start.y,
          targetX: dest.x,
          targetY: dest.y,
          isNew: false,
        });
      } else {
        const id = `p-${nextIdSeqRef.current++}`;
        nextList.push({
          id,
          color: item.color,
          type: item.type,
          square: item.square,
          prevX: dest.x,
          prevY: dest.y,
          targetX: dest.x,
          targetY: dest.y,
          isNew: prevList.length > 0,
        });
      }
    }

    return nextList;
  }, [gridSquares, highlightFrom, highlightTo, orientation, sqSize]);

  useEffect(() => {
    prevPiecesRef.current = trackedPieces;
  }, [trackedPieces]);

  // Clear selection whenever external FEN changes
  React.useEffect(() => {
    setSelectedSquare(null);
    setPendingPromotion(null);
  }, [fen]);

  const orderedFiles = orientation === 'white' ? FILES : [...FILES].reverse();
  const orderedRanks = orientation === 'white' ? RANKS : [...RANKS].reverse();

  const handleSquareTap = (sq: string) => {
    if (!interactive || !onMovePiece) return;

    if (selectedSquare && legalTargets.has(sq)) {
      const movingPiece = gridSquares.get(selectedSquare);
      const isPawn = movingPiece?.type === 'p';
      const targetRank = sq[1];
      if (isPawn && (targetRank === '8' || targetRank === '1')) {
        setPendingPromotion({ from: selectedSquare, to: sq });
        return;
      }

      onMovePiece(selectedSquare, sq);
      setSelectedSquare(null);
      return;
    }

    const piece = gridSquares.get(sq);
    if (piece && piece.color === chess.turn()) {
      setSelectedSquare((prev) => (prev === sq ? null : sq));
    } else {
      setSelectedSquare(null);
    }
  };

  return (
    <View
      style={[
        styles.boardFrame,
        {
          width: size,
          height: size,
          backgroundColor: isClassic ? COLORS.boardDarkClassic : COLORS.boardLightMono,
        },
      ]}
    >
      {/* Background SVG diagonal hatch layer for monochrome dark theme */}
      {!isClassic && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width={size} height={size}>
            <Defs>
              <Pattern
                id="monoHatch"
                width={7}
                height={7}
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <Line
                  x1={0}
                  y1={0}
                  x2={0}
                  y2={7}
                  stroke="rgba(255,255,255,0.055)"
                  strokeWidth={1.4}
                />
              </Pattern>
            </Defs>
            {orderedRanks.map((rank, rIdx) =>
              orderedFiles.map((file, cIdx) => {
                const fileIdx = FILES.indexOf(file);
                const rankIdx = 8 - Number(rank);
                const isDark = (fileIdx + rankIdx) % 2 === 1;
                return (
                  <Rect
                    key={`${file}${rank}`}
                    x={cIdx * sqSize}
                    y={rIdx * sqSize}
                    width={sqSize}
                    height={sqSize}
                    fill={isDark ? COLORS.boardDarkMono : COLORS.boardLightMono}
                  />
                );
              })
            )}
            {orderedRanks.map((rank, rIdx) =>
              orderedFiles.map((file, cIdx) => {
                const fileIdx = FILES.indexOf(file);
                const rankIdx = 8 - Number(rank);
                const isDark = (fileIdx + rankIdx) % 2 === 1;
                if (!isDark) return null;
                return (
                  <Rect
                    key={`h-${file}${rank}`}
                    x={cIdx * sqSize}
                    y={rIdx * sqSize}
                    width={sqSize}
                    height={sqSize}
                    fill="url(#monoHatch)"
                  />
                );
              })
            )}
          </Svg>
        </View>
      )}

      {/* Square Grid */}
      <View style={styles.rowsContainer}>
        {orderedRanks.map((rank, rIdx) => (
          <View key={rank} style={styles.rankRow}>
            {orderedFiles.map((file, cIdx) => {
              const sq = `${file}${rank}`;
              const fileIdx = FILES.indexOf(file);
              const rankIdx = 8 - Number(rank);
              const isDark = (fileIdx + rankIdx) % 2 === 1;
              const piece = gridSquares.get(sq);
              const isFrom = highlightFrom === sq;
              const isTo = highlightTo === sq;
              const isChecked = checkedSquare === sq;
              const isSelected = selectedSquare === sq;
              const isLegalTarget = legalTargets.has(sq);
              const isLegalCapture = legalTargets.get(sq) === true;

              const baseBg = isClassic
                ? isDark
                  ? COLORS.boardDarkClassic
                  : COLORS.boardLightClassic
                : 'transparent';

              let overlayBg = 'transparent';
              if (isChecked) {
                overlayBg = COLORS.checkAmber;
              } else if (isSelected) {
                overlayBg = COLORS.selectedSquare;
              } else if (isTo) {
                overlayBg = COLORS.moveToBlue;
              } else if (isFrom) {
                overlayBg = COLORS.moveFromBlue;
              }

              const notationColor = isClassic
                ? isDark
                  ? COLORS.boardLightClassic
                  : COLORS.boardDarkClassic
                : 'rgba(228, 228, 231, 0.45)';

              return (
                <Pressable
                  key={sq}
                  disabled={!interactive}
                  onPress={() => handleSquareTap(sq)}
                  style={[
                    styles.squareCell,
                    {
                      width: sqSize,
                      height: sqSize,
                      backgroundColor: baseBg,
                    },
                  ]}
                >
                  {overlayBg !== 'transparent' && (
                    <View
                      pointerEvents="none"
                      style={[StyleSheet.absoluteFill, { backgroundColor: overlayBg }]}
                    />
                  )}

                  {/* Rank coordinate on left column */}
                  {cIdx === 0 && (
                    <Text
                      pointerEvents="none"
                      style={[styles.rankNotation, { color: notationColor }]}
                    >
                      {rank}
                    </Text>
                  )}

                  {/* File coordinate on bottom rank */}
                  {rIdx === 7 && (
                    <Text
                      pointerEvents="none"
                      style={[styles.fileNotation, { color: notationColor }]}
                    >
                      {file}
                    </Text>
                  )}

                  {/* Legal move indicator */}
                  {isLegalTarget && !isLegalCapture && (
                    <View
                      pointerEvents="none"
                      style={[
                        styles.legalDot,
                        {
                          width: sqSize * 0.28,
                          height: sqSize * 0.28,
                          borderRadius: sqSize,
                        },
                      ]}
                    />
                  )}
                  {isLegalCapture && (
                    <View
                      pointerEvents="none"
                      style={[
                        styles.legalCaptureRing,
                        {
                          width: sqSize * 0.84,
                          height: sqSize * 0.84,
                          borderRadius: sqSize,
                        },
                      ]}
                    />
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {/* Animated Chess Pieces Overlay (smooth glide across squares) */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {trackedPieces.map((piece) => (
          <AnimatedPieceNode
            key={piece.id}
            piece={piece}
            sqSize={sqSize}
            theme={theme}
            duration={animationDurationMs}
          />
        ))}
      </View>

      {/* Engine Best Move Arrow SVG Overlay */}
      {arrows.length > 0 && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width={size} height={size}>
            {arrows.map((arrow, idx) => {
              const p1 = squareToCoords(arrow.from, orientation, sqSize);
              const p2 = squareToCoords(arrow.to, orientation, sqSize);
              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const len = Math.hypot(dx, dy) || 1;
              const ux = dx / len;
              const uy = dy / len;
              const headLen = sqSize * 0.34;
              const headWidth = sqSize * 0.28;
              const lineEndX = p2.x - ux * headLen * 0.72;
              const lineEndY = p2.y - uy * headLen * 0.72;
              const baseX = p2.x - ux * headLen;
              const baseY = p2.y - uy * headLen;
              const perpX = -uy;
              const perpY = ux;
              const pLeftX = baseX + perpX * (headWidth / 2);
              const pLeftY = baseY + perpY * (headWidth / 2);
              const pRightX = baseX - perpX * (headWidth / 2);
              const pRightY = baseY - perpY * (headWidth / 2);
              const arrowColor = arrow.color ?? COLORS.arrowGreen;

              return (
                <React.Fragment key={`${arrow.from}-${arrow.to}-${idx}`}>
                  <Path
                    d={`M ${p1.x} ${p1.y} L ${lineEndX} ${lineEndY}`}
                    stroke={arrowColor}
                    strokeWidth={Math.max(4, sqSize * 0.14)}
                    strokeLinecap="round"
                  />
                  <Polygon
                    points={`${p2.x},${p2.y} ${pLeftX},${pLeftY} ${pRightX},${pRightY}`}
                    fill={arrowColor}
                  />
                </React.Fragment>
              );
            })}
          </Svg>
        </View>
      )}

      {/* Destination Classification Badge Floating Overlay */}
      {badgeSquare && badgeClassification && (
        <Animated.View
          key={`${badgeSquare}-${badgeClassification}`}
          entering={FadeIn.duration(220)}
          pointerEvents="none"
          style={[
            styles.badgeCorner,
            (() => {
              const badgeDiameter = Math.max(18, Math.round(sqSize * 0.42));
              const dest = squareTopLeft(badgeSquare, orientation, sqSize);
              return {
                left: dest.x + sqSize - badgeDiameter - 5,
                top: dest.y + 2,
                width: badgeDiameter + 4,
                height: badgeDiameter + 4,
                borderRadius: badgeDiameter,
              };
            })(),
          ]}
        >
          <ClassificationBadge
            classification={badgeClassification}
            size={Math.max(18, Math.round(sqSize * 0.42))}
          />
        </Animated.View>
      )}

      {/* Pawn Promotion Choice Sheet */}
      <Modal
        transparent
        visible={pendingPromotion !== null}
        animationType="fade"
        onRequestClose={() => setPendingPromotion(null)}
      >
        <Pressable style={styles.promoBackdrop} onPress={() => setPendingPromotion(null)}>
          <View style={styles.promoCard}>
            <Text style={styles.promoTitle}>Promote pawn to</Text>
            <View style={styles.promoRow}>
              {(['q', 'r', 'b', 'n'] as const).map((promoPiece) => (
                <Pressable
                  key={promoPiece}
                  onPress={() => {
                    if (pendingPromotion && onMovePiece) {
                      onMovePiece(pendingPromotion.from, pendingPromotion.to, promoPiece);
                    }
                    setPendingPromotion(null);
                    setSelectedSquare(null);
                  }}
                  style={styles.promoOption}
                >
                  <ChessPieceIcon
                    color={chess.turn()}
                    type={promoPiece}
                    size={40}
                    theme={theme}
                  />
                </Pressable>
              ))}
            </View>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  boardFrame: {
    borderRadius: RADII.inset,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderCard,
    position: 'relative',
  },
  rowsContainer: {
    flex: 1,
  },
  rankRow: {
    flexDirection: 'row',
  },
  squareCell: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankNotation: {
    position: 'absolute',
    top: 2,
    left: 3,
    fontFamily: FONTS.monoSemiBold,
    fontSize: 9,
    lineHeight: 11,
  },
  fileNotation: {
    position: 'absolute',
    bottom: 2,
    right: 3,
    fontFamily: FONTS.monoSemiBold,
    fontSize: 9,
    lineHeight: 11,
  },
  legalDot: {
    position: 'absolute',
    backgroundColor: COLORS.legalDot,
  },
  legalCaptureRing: {
    position: 'absolute',
    borderWidth: 3,
    borderColor: COLORS.legalDot,
  },
  animatedPieceSlot: {
    position: 'absolute',
    left: 0,
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeCorner: {
    position: 'absolute',
    backgroundColor: '#161512',
    alignItems: 'center',
    justifyContent: 'center',
  },
  promoBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  promoCard: {
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.borderCard,
    backgroundColor: COLORS.card,
    padding: 16,
    gap: 12,
    alignItems: 'center',
  },
  promoTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  promoRow: {
    flexDirection: 'row',
    gap: 10,
  },
  promoOption: {
    width: 54,
    height: 54,
    borderRadius: RADII.inset,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.inset,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
