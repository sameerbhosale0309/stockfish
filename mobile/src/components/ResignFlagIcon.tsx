import React from 'react';
import Svg, { Path } from 'react-native-svg';

interface ResignFlagIconProps {
  size?: number;
  color?: string;
}

export function ResignFlagIcon({ size = 20, color = '#b4b4bc' }: ResignFlagIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M4 4.5C4 3.67 4.67 3 5.5 3c1.9 0 3.7.5 5.4 1.4 1.3.7 2.7 1.1 4.1 1.1 1.2 0 2.4-.2 3.5-.7A1.2 1.2 0 0 1 20 5.9v8.8a1.2 1.2 0 0 1-.8 1.1c-1.2.5-2.6.7-4.1.7-1.7 0-3.3-.4-4.7-1.2-1.1-.6-2.2-1-3.4-1.1V20.5a1.5 1.5 0 0 1-3 0V4.5Z"
      />
    </Svg>
  );
}
