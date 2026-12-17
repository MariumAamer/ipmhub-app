/* eslint-disable prettier/prettier */
/**
 * SuccessToast — navy bottom toast with a green check, per Figma
 * ("Verification email sent. Check your inbox.").
 *
 * Rendered as a plain in-screen overlay (not a native <Modal>), same
 * reasoning as LogoutConfirmDialog. Mount it as the LAST child of a
 * full-screen container so it sits above siblings.
 *
 * Usage:
 *   const [toast, setToast] = useState(false);
 *   ...
 *   <SuccessToast
 *     visible={toast}
 *     message="Verification email sent. Check your inbox."
 *     onHide={() => setToast(false)}
 *   />
 *
 * Auto-hides after `duration` ms (default 3000) and calls onHide.
 *
 * Optional action (e.g. PM Directory's "View deleted · Undo"): pass
 * `actionLabel` + `onAction`. The label is Figma Action/Action L in Light
 * Blue #46B0E3, on the right; the toast then accepts taps (only the action
 * is pressable — the rest of the screen stays usable).
 * `gap` is avoided on purpose (unreliable on Android/Hermes) — spacing is
 * done with margins to match the Figma gap of 8.
 */

import React, {useEffect, useRef} from 'react';
import {Animated, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import Svg, {Circle, Path} from 'react-native-svg';

const NAVY = '#192546';

// Figma: 16x16 green circle (#3BBB06) with a white tick.
const CheckIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Circle cx={7.9974} cy={8.00008} r={7.33333} fill="#3BBB06" />
    <Path
      d="M11.1933 5.88769C10.9338 5.60819 10.5036 5.60384 10.239 5.87877L7.25907 8.97474L5.75895 7.4162C5.49433 7.14127 5.06414 7.14562 4.80464 7.42512C4.55159 7.69768 4.55508 8.13115 4.81308 8.3992L7.25907 10.9405L11.1849 6.86177C11.4429 6.59373 11.4464 6.16025 11.1933 5.88769Z"
      fill="#FFFFFF"
    />
  </Svg>
);

// Info variant (Figma "You blocked …" toast): #46B0E3 circle with a white "i".
const InfoIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Circle cx={7.99984} cy={7.99935} r={7.33333} fill="#46B0E3" />
    <Path
      d="M6.42219 7.20901C6.42219 6.84082 6.72066 6.54235 7.08885 6.54235H8.00004C8.36823 6.54235 8.66671 6.84082 8.66671 7.20901V10.3135H9.47062C9.83881 10.3135 10.1373 10.612 10.1373 10.9802C10.1373 11.3484 9.83881 11.6469 9.47062 11.6469H6.52946C6.16127 11.6469 5.86279 11.3484 5.86279 10.9802C5.86279 10.612 6.16127 10.3135 6.52946 10.3135H7.33337V7.87568H7.08885C6.72066 7.87568 6.42219 7.5772 6.42219 7.20901Z"
      fill="#FFFFFF"
      fillRule="evenodd"
      clipRule="evenodd"
    />
    <Path
      d="M8.82179 5.22584C8.82179 5.70761 8.43123 6.09816 7.94946 6.09816C7.46769 6.09816 7.07714 5.70761 7.07714 5.22584C7.07714 4.74407 7.46769 4.35352 7.94946 4.35352C8.43123 4.35352 8.82179 4.74407 8.82179 5.22584Z"
      fill="#FFFFFF"
    />
  </Svg>
);

// Error variant (Figma "Something went wrong…" toast): same 16x16 red "!"
// as InlineErrorBanner.
const ErrorIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Circle cx={8.0013} cy={8.00008} r={7.33333} fill="#ED3241" />
    <Path
      d="M7.63098 4.04008C7.74717 3.98891 7.87276 3.96254 7.99972 3.96265C8.12659 3.96268 8.25207 3.98915 8.36814 4.04038C8.48422 4.09161 8.58834 4.16647 8.67387 4.26018C8.7594 4.3539 8.82445 4.46441 8.86489 4.58467C8.90533 4.70493 8.92025 4.8323 8.90872 4.95865L8.54472 8.96465C8.53057 9.09933 8.46705 9.224 8.36641 9.31462C8.26577 9.40524 8.13514 9.45539 7.99972 9.45539C7.86429 9.45539 7.73367 9.40524 7.63303 9.31462C7.53239 9.224 7.46887 9.09933 7.45472 8.96465L7.08972 4.95865C7.07818 4.83221 7.09313 4.70476 7.13363 4.58443C7.17412 4.4641 7.23927 4.35354 7.32491 4.25981C7.41054 4.16608 7.51479 4.09125 7.63098 4.04008Z"
      fill="#FFFFFF"
    />
    <Circle cx={7.99976} cy={11.1652} r={0.8723} fill="#FFFFFF" />
  </Svg>
);

interface SuccessToastProps {
  /** 'success' (green check, default), 'info' (blue "i") or 'error' (red "!"). */
  variant?: 'success' | 'info' | 'error';
  visible: boolean;
  message: string;
  onHide?: () => void;
  duration?: number;
  /** Distance from the bottom edge. Default 24. Ignored when `inline`. */
  bottomOffset?: number;
  /**
   * Render in normal layout flow (full width of its parent) instead of
   * floating at the bottom of the screen. The parent should reserve the
   * height (~44) so content doesn't jump when the toast appears.
   */
  inline?: boolean;
  /** Optional button on the right, e.g. "Undo". */
  actionLabel?: string;
  onAction?: () => void;
}

const SuccessToast = ({
  visible,
  message,
  onHide,
  duration = 3000,
  bottomOffset = 24,
  inline = false,
  variant = 'success',
  actionLabel,
  onAction,
}: SuccessToastProps) => {
  const hasAction = !!actionLabel && !!onAction;
  const opacity = useRef(new Animated.Value(0)).current;
  const onHideRef = useRef(onHide);
  onHideRef.current = onHide;

  useEffect(() => {
    if (!visible) {
      opacity.setValue(0);
      return;
    }
    const anim = Animated.sequence([
      Animated.timing(opacity, {toValue: 1, duration: 200, useNativeDriver: true}),
      Animated.delay(duration),
      Animated.timing(opacity, {toValue: 0, duration: 300, useNativeDriver: true}),
    ]);
    anim.start(({finished}) => {
      if (finished) onHideRef.current?.();
    });
    return () => anim.stop();
  }, [visible, duration, opacity]);

  if (!visible) return null;

  const body = (
    <Animated.View style={[s.toast, {opacity}]}>
      <View style={s.icon}>
        {variant === 'info' ? <InfoIcon /> : variant === 'error' ? <ErrorIcon /> : <CheckIcon />}
      </View>
      <Text style={[s.text, variant !== 'success' && s.textInfo]}>{message}</Text>
      {hasAction && (
        <TouchableOpacity onPress={onAction} hitSlop={{top: 10, bottom: 10, left: 10, right: 10}} style={s.actionBtn}>
          <Text style={s.actionText}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </Animated.View>
  );

  if (inline) {
    return (
      <View style={s.inline} pointerEvents={hasAction ? 'box-none' : 'none'}>
        {body}
      </View>
    );
  }

  return (
    <View style={[s.overlay, {bottom: bottomOffset}]} pointerEvents={hasAction ? 'box-none' : 'none'}>
      {body}
    </View>
  );
};

const s = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 10000,
    elevation: 10000,
  },
  inline: {alignSelf: 'stretch'},
  // padding 12/16; radius 5; navy; shadow 0 0 9.418 -1.712 rgba(0,0,0,.15)
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 5,
    backgroundColor: NAVY,
    shadowColor: '#000000',
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 0.15,
    shadowRadius: 5,
    elevation: 10001,
  },
  icon: {width: 16, height: 16, marginRight: 8},
  text: {
    flex: 1,
    color: '#FFFFFF',
    fontFamily: 'Runda-Medium',
    fontSize: 12,
    lineHeight: 16,
  },
  // Figma Body/Body M (info + error toasts): Runda 400, 14/18, #FFF
  textInfo: {fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18},
  // Action — Figma Action/Action L: Runda 500, 14, Light Blue #46B0E3.
  actionBtn: {marginLeft: 8},
  actionText: {color: '#46B0E3', fontFamily: 'Runda-Medium', fontSize: 14},
});

export default SuccessToast;
