/* eslint-disable prettier/prettier */
/**
 * TierAvatar — member photo inside a gold/silver conic ring with the small
 * "IPM" tier badge, per Figma (Membership › Choose a plan / Welcome).
 *
 *   <TierAvatar avatar={uri} theme={PLANS.gold.theme} />            // 72px + IPM badge
 *   <TierAvatar avatar={uri} theme={theme} size={48} innerSize={44.308}
 *               photoSize={40.615} showBadge={false} />                // My Membership
 *   <TierAvatar avatar={uri} theme={null} … />                        // Free: plain ring
 *
 * Also exports useMyAvatar() — loads the signed-in member's photo the same
 * way AppHeader does.
 */
import React, {useEffect, useMemo, useState} from 'react';
import {View, Text, Image, StyleSheet} from 'react-native';
import Svg, {Path, Circle} from 'react-native-svg';
import LinearGradient from 'react-native-linear-gradient';
import {apiRequest, BASE_URL} from '../api/apiClient';
import {getUserIdFromToken} from '../api/profileApi';
import {NAVY, WHITE, ConicStops, PlanTheme} from '../config/membershipPlans';

const FREE_RING = '#E8E9F1'; // Neutral-Light-Medium — Free members get a plain ring

// ─── Conic ring ──────────────────────────────────────────────────────────────
// Neither RN nor react-native-svg support conic gradients, so the ring is
// drawn as thin pie wedges, each filled with the colour interpolated at its
// angle. 120 wedges (3° each) is visually smooth at 72px.
const hexToRgb = (hex: string) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const colourAt = (stops: ConicStops, deg: number) => {
  for (let i = 0; i < stops.length - 1; i++) {
    const [c0, a0] = stops[i];
    const [c1, a1] = stops[i + 1];
    if (deg >= a0 && deg <= a1) {
      const t = a1 === a0 ? 0 : (deg - a0) / (a1 - a0);
      const [r0, g0, b0] = hexToRgb(c0);
      const [r1, g1, b1] = hexToRgb(c1);
      const mix = (x: number, y: number) => Math.round(x + (y - x) * t);
      return `rgb(${mix(r0, r1)},${mix(g0, g1)},${mix(b0, b1)})`;
    }
  }
  return stops[stops.length - 1][0];
};

const ConicRing = ({size, innerSize, stops}: {size: number; innerSize: number; stops: ConicStops | null}) => {
  const wedges = useMemo(() => {
    const SEGMENTS = 120;
    const step = 360 / SEGMENTS;
    const r = size / 2;
    const c = size / 2;
    // CSS conic angles are clockwise from 12 o'clock; `from 90deg` rotates the start to 3 o'clock.
    const pt = (deg: number) => {
      const rad = ((deg + 90) * Math.PI) / 180;
      return `${c + r * Math.sin(rad)} ${c - r * Math.cos(rad)}`;
    };
    if (!stops) return [];
    return Array.from({length: SEGMENTS}, (_, i) => {
      const a0 = i * step;
      const a1 = a0 + step + 0.6; // slight overlap hides anti-aliasing seams
      return {
        d: `M ${c} ${c} L ${pt(a0)} A ${r} ${r} 0 0 1 ${pt(a1)} Z`,
        fill: colourAt(stops, a0 + step / 2),
      };
    });
  }, [size, stops]);

  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
      {stops ? (
        wedges.map((w, i) => <Path key={i} d={w.d} fill={w.fill} />)
      ) : (
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={FREE_RING} />
      )}
      {/* White disc inside the ring, then the photo on top */}
      <Circle cx={size / 2} cy={size / 2} r={innerSize / 2} fill={WHITE} />
    </Svg>
  );
};

interface TierAvatarProps {
  avatar: string | null;
  /** null = Free member (plain grey ring, no badge). */
  theme: PlanTheme | null;
  size?: number;
  /** Diameter of the white disc inside the ring. Default: 3px ring. */
  innerSize?: number;
  photoSize?: number;
  showBadge?: boolean;
}

const TierAvatar = ({
  avatar,
  theme,
  size = 72,
  innerSize,
  photoSize = 60.923,
  showBadge = true,
}: TierAvatarProps) => {
  const photo = {width: photoSize, height: photoSize, borderRadius: photoSize / 2};
  return (
  <View style={[styles.avatarWrap, {width: size, height: size}]}>
    <ConicRing size={size} innerSize={innerSize ?? size - 6} stops={theme ? theme.ring : null} />
    {avatar ? (
      <Image source={{uri: avatar}} style={photo} />
    ) : (
      <View style={[photo, styles.photoPlaceholder]}>
        <Text style={styles.photoPlaceholderText}>{'Me'}</Text>
      </View>
    )}
    {showBadge && theme ? (
    <LinearGradient
      colors={theme.badge}
      locations={[0, 0.5, 1]}
      start={{x: 0, y: 0}}
      end={{x: 1, y: 0}}
      style={styles.tierBadge}>
      <Text style={styles.tierBadgeText}>{'IPM'}</Text>
    </LinearGradient>
    ) : null}
  </View>
  );
};

/** Signed-in member's photo (BuddyBoss `full` — sharper than `thumb` at 61px). */
export const useMyAvatar = () => {
  const [avatar, setAvatar] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const userId = await getUserIdFromToken();
        if (!userId) return;
        const profile = await apiRequest(`${BASE_URL}/buddyboss/v1/members/${userId}`);
        const url = profile?.avatar_urls?.full || profile?.avatar_urls?.thumb || null;
        if (alive) setAvatar(url);
      } catch {}
    })();
    return () => {
      alive = false;
    };
  }, []);
  return avatar;
};

const styles = StyleSheet.create({
  avatarWrap: {alignItems: 'center', justifyContent: 'center'},
  photoPlaceholder: {backgroundColor: '#1A3A6B', alignItems: 'center', justifyContent: 'center'},
  photoPlaceholderText: {color: WHITE, fontFamily: 'Runda-Bold', fontSize: 14},
  // Tier badge: 22.154 square, radius 5.538, 2.077 white border, CTA gradient
  tierBadge: {
    position: 'absolute',
    right: -3,
    bottom: 1,
    width: 22.154,
    height: 22.154,
    borderRadius: 5.538,
    borderWidth: 2.077,
    borderColor: WHITE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tierBadgeText: {fontFamily: 'Runda-Bold', fontSize: 6.5, color: NAVY, letterSpacing: 0.2},
});

export default TierAvatar;
