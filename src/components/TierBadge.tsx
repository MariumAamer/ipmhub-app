/* eslint-disable prettier/prettier */
/**
 * Silver / Gold membership tier badge — exact Figma SVGs (17 Dec 2026):
 * 14×14 hexagon with a vertical three-stop gradient and a white tick.
 * Used after the member's name on the Members cards.
 */
import React from 'react';
import {View} from 'react-native';
import Svg, {Path, Defs, LinearGradient, Stop} from 'react-native-svg';

export type Tier = 'silver' | 'gold';

const STOPS: Record<Tier, [string, string, string]> = {
  gold: ['#EFC864', '#BF8D33', '#946419'],
  silver: ['#DDE1E6', '#99A2AD', '#7E8894'],
};

/** "Gold Member" / "gold" → 'gold', "Silver Member" → 'silver', else ''. */
export const tierFromLabel = (label?: string): Tier | '' =>
  /gold/i.test(label || '') ? 'gold' : /silver/i.test(label || '') ? 'silver' : '';

export const TierBadge = ({tier, size = 14}: {tier: Tier; size?: number}) => {
  const [c0, c1, c2] = STOPS[tier];
  // Unique per tier/size so two badges on one screen don't share a gradient id.
  const id = `tierBadge_${tier}_${size}`;
  return (
    <View style={{width: size, height: size}}>
      <Svg width={size} height={size} viewBox="0 0 14 14" fill="none">
        <Defs>
          <LinearGradient id={id} x1="6.99968" y1="0.749023" x2="6.99968" y2="13.251" gradientUnits="userSpaceOnUse">
            <Stop stopColor={c0} />
            <Stop offset="0.4" stopColor={c1} />
            <Stop offset="1" stopColor={c2} />
          </LinearGradient>
        </Defs>
        <Path
          d="M5.61757 1.14802C6.53898 0.616023 7.46038 0.616023 8.38179 1.14802L11.3762 2.87702C12.2982 3.40902 12.7591 4.20702 12.7591 5.27102V8.72902C12.7591 9.79302 12.2982 10.591 11.3762 11.123L8.38179 12.852C7.46038 13.384 6.53898 13.384 5.61757 12.852L2.62312 11.123C1.7012 10.591 1.24023 9.79302 1.24023 8.72902V5.27102C1.24023 4.20702 1.7012 3.40902 2.62312 2.87702L5.61757 1.14802Z"
          fill={`url(#${id})`}
        />
        <Path
          d="M4.31641 7.17503L6.12474 8.92503L9.68307 5.3667"
          strokeWidth={1.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="#FFFFFF"
        />
      </Svg>
    </View>
  );
};

export default TierBadge;
