import React from 'react';
import Svg, { Circle, G, Path } from 'react-native-svg';
import type { BoardTheme } from '../types/chess';

interface ChessPieceIconProps {
  color: 'w' | 'b';
  type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
  size: number;
  theme: BoardTheme;
}

export function ChessPieceIcon({ color, type, size, theme }: ChessPieceIconProps) {
  const isWhite = color === 'w';
  const fill =
    theme === 'monochrome'
      ? isWhite
        ? '#f8fafc'
        : '#181a21'
      : isWhite
        ? '#ffffff'
        : '#1d1c1a';

  // Monochrome black pieces receive a silver outer rim stroke so they contrast crisply on #111217 dark squares
  const stroke =
    theme === 'monochrome'
      ? isWhite
        ? '#0f1117'
        : '#e4e4e7'
      : '#1b1a17';
  const innerStroke =
    theme === 'monochrome'
      ? isWhite
        ? '#1e293b'
        : '#d4d4d8'
      : isWhite
        ? '#1b1a17'
        : '#f4f4f5';
  const strokeWidth = theme === 'monochrome' && !isWhite ? 1.55 : 1.5;

  return (
    <Svg width={size} height={size} viewBox="0 0 45 45">
      {type === 'p' && (
        <Path
          d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4Z"
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
      )}

      {type === 'r' && (
        <G strokeLinejoin="round" strokeLinecap="round">
          <Path
            d="M9 39h27v-3H9v3ZM12 36v-4h21v4H12ZM14 29.5v-13h17v13H14ZM14 16.5L11 14h23l-3 2.5H14ZM11 14V9h4v2h5V9h5v2h5V9h4v5H11Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <Path d="M12.5 32h20M14 29.5h17" stroke={innerStroke} strokeWidth={1} fill="none" />
        </G>
      )}

      {type === 'n' && (
        <G strokeLinejoin="round" strokeLinecap="round">
          <Path
            d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.99-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.99 2.5-3c1 0 1 3 1 3"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <Circle cx={15} cy={15.5} r={0.9} fill={innerStroke} />
        </G>
      )}

      {type === 'b' && (
        <G strokeLinejoin="round" strokeLinecap="round">
          <Path
            d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <Path
            d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <Circle cx={22.5} cy={8} r={2.5} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          <Path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke={innerStroke} strokeWidth={1.2} fill="none" />
        </G>
      )}

      {type === 'q' && (
        <G strokeLinejoin="round" strokeLinecap="round">
          <Circle cx={6} cy={12} r={2.5} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          <Circle cx={14} cy={9} r={2.5} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          <Circle cx={22.5} cy={8} r={2.5} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          <Circle cx={31} cy={9} r={2.5} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          <Circle cx={39} cy={12} r={2.5} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          <Path
            d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <Path
            d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <Path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" stroke={innerStroke} strokeWidth={1.1} fill="none" />
        </G>
      )}

      {type === 'k' && (
        <G strokeLinejoin="round" strokeLinecap="round">
          <Path d="M22.5 11.63V6M20 8h5" stroke={stroke} strokeWidth={1.8} fill="none" />
          <Path
            d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <Path
            d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <Path
            d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"
            stroke={innerStroke}
            strokeWidth={1.1}
            fill="none"
          />
        </G>
      )}
    </Svg>
  );
}
