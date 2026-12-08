import React from 'react';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import type { MoveClassification } from '../types/chess';
import { CLASSIFICATION_META } from '../utils/classificationMeta';

interface ClassificationBadgeProps {
  classification: MoveClassification;
  size?: number;
}

const QUESTION_PATH =
  'M12.2 13.6c0-3.4 2.6-5.7 6-5.7 3.5 0 5.8 2 5.8 5.1 0 2.3-1.2 3.7-3.1 4.9-1.3.8-1.7 1.4-1.7 2.7v.6h-3.6v-.9c0-2 .8-3.1 2.4-4.1 1.4-.9 2-1.6 2-2.8 0-1.3-.9-2.2-2.2-2.2-1.4 0-2.3.9-2.4 2.4h-3.2Zm3.3 10.2h4v4h-4v-4Z';

function BadgeGlyph({
  classification,
  fillColor,
}: {
  classification: MoveClassification;
  fillColor: string;
}) {
  switch (classification) {
    case 'brilliant':
      return (
        <G>
          <Path
            d="M11.1 7.8a.7.7 0 0 1 .7-.7h3.4a.7.7 0 0 1 .7.7l-.4 12.2a.7.7 0 0 1-.7.7h-2.6a.7.7 0 0 1-.7-.7L11.1 7.8Z"
            fill={fillColor}
          />
          <Rect x="11.4" y="23.2" width="4.2" height="4.4" rx="0.8" fill={fillColor} />
          <Path
            d="M20.1 7.8a.7.7 0 0 1 .7-.7h3.4a.7.7 0 0 1 .7.7l-.4 12.2a.7.7 0 0 1-.7.7h-2.6a.7.7 0 0 1-.7-.7l-.4-12.2Z"
            fill={fillColor}
          />
          <Rect x="20.4" y="23.2" width="4.2" height="4.4" rx="0.8" fill={fillColor} />
        </G>
      );

    case 'great':
      return (
        <G>
          <Rect x="15.6" y="7.5" width="4.8" height="13.6" rx="1" fill={fillColor} />
          <Rect x="15.6" y="23.4" width="4.8" height="4.6" rx="1" fill={fillColor} />
        </G>
      );

    case 'best':
      return (
        <Path
          d="M18 8.3l2.95 5.95 6.55.95-4.75 4.62 1.12 6.53L18 23.26l-5.87 3.09 1.12-6.53-4.75-4.62 6.55-.95L18 8.3Z"
          fill={fillColor}
          stroke={fillColor}
          strokeWidth={2.1}
          strokeLinejoin="round"
        />
      );

    case 'good':
      return (
        <Path
          d="M10.4 18.6l5.2 5.2 10.2-10.6"
          fill="none"
          stroke={fillColor}
          strokeWidth={4.3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case 'inaccuracy':
      return (
        <G transform="translate(18 18) rotate(7) scale(0.84) translate(-18 -18)">
          <G transform="translate(-5.2 0)">
            <Path d={QUESTION_PATH} fill={fillColor} />
          </G>
          <G transform="translate(6.6 0)">
            <Rect x="15.7" y="7.9" width="4.4" height="13.3" rx="1" fill={fillColor} />
            <Rect x="15.7" y="23.8" width="4.4" height="4.2" rx="1" fill={fillColor} />
          </G>
        </G>
      );

    case 'mistake':
      return <Path d={QUESTION_PATH} fill={fillColor} />;

    case 'miss':
      return (
        <Path
          d="M12 12l12 12M24 12L12 24"
          fill="none"
          stroke={fillColor}
          strokeWidth={4.4}
          strokeLinecap="round"
        />
      );

    case 'blunder':
      return (
        <G transform="translate(18 18) rotate(7) scale(0.8) translate(-18 -18)">
          <G transform="translate(-5.8 0)">
            <Path d={QUESTION_PATH} fill={fillColor} />
          </G>
          <G transform="translate(5.8 0)">
            <Path d={QUESTION_PATH} fill={fillColor} />
          </G>
        </G>
      );
  }
}

export function ClassificationBadge({
  classification,
  size = 24,
}: ClassificationBadgeProps) {
  const meta = CLASSIFICATION_META[classification];

  return (
    <Svg width={size} height={size} viewBox="0 0 36 36">
      <Circle cx={18} cy={18} r={17} fill={meta.color} />
      <G transform="translate(0.5 1.15)">
        <BadgeGlyph classification={classification} fillColor="rgba(0, 0, 0, 0.22)" />
      </G>
      <BadgeGlyph classification={classification} fillColor="#ffffff" />
    </Svg>
  );
}
