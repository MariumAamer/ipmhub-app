/* eslint-disable prettier/prettier */
/**
 * MemberModeration — the "More Options" sheet opened from the three dots on
 * another member's profile cover, per Figma:
 *  - MemberMoreOptionsSheet : "Report {name}" and "Block {name}".
 *  - BlockMemberSheet       : "Block member" confirmation (UI only — the
 *                             block call isn't wired, backend not built yet).
 *
 * The Report follow-up screen is NOT built yet — waiting on its Figma spec.
 *
 * Rendered as a plain in-screen overlay (not a native <Modal>) — same
 * reasoning as StatusSheet / LogoutConfirmDialog: RN's iOS Modal can throw
 * when presented mid-transition. Mount it as the LAST child of a
 * full-screen container so it sits above siblings.
 *
 * `gap` is avoided on purpose (unreliable on Android/Hermes) — the Figma
 * gaps are done with margins.
 */
import React, {useEffect, useRef, useState} from 'react';
import {
  Linking,
  Platform,
  Animated,
  Easing,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, {Path} from 'react-native-svg';

const NAVY = '#192546';
const DARK_BLUE = '#0C4D91';
const OFFSCREEN = 400;

// ─── Icons (Figma exports, 15x15) ─────────────────────────────────────────────
export const ReportIcon = () => (
  <Svg width={15} height={15} viewBox="0 0 15 15" fill="none">
    <Path
      d="M2.65488 2.22C2.55488 2.32 2.50488 2.435 2.50488 2.565V13.125C2.50488 13.255 2.54988 13.365 2.63988 13.455C2.72988 13.545 2.83988 13.59 2.96988 13.59C3.09988 13.59 3.20988 13.545 3.29988 13.455C3.38988 13.365 3.43488 13.255 3.43488 13.125V8.445H12.1649C12.2949 8.445 12.3899 8.395 12.4499 8.295C12.5099 8.185 12.5049 8.08 12.4349 7.98L12.1649 7.515L10.9349 5.49C10.8749 5.38 10.8449 5.27 10.8449 5.16C10.8449 5.05 10.8749 4.945 10.9349 4.845L12.4349 2.355C12.5049 2.245 12.5099 2.14 12.4499 2.04C12.3899 1.93 12.2949 1.875 12.1649 1.875H3.20988C3.08988 1.875 2.97988 1.91 2.87988 1.98C2.76988 2.04 2.69488 2.12 2.65488 2.22ZM3.52488 2.805H11.0699L10.1399 4.35C9.98988 4.6 9.91488 4.87 9.91488 5.16C9.91488 5.45 9.98988 5.72 10.1399 5.97L11.0699 7.515H3.58488L3.52488 2.805Z"
      fill={NAVY}
    />
  </Svg>
);

export const BlockIcon = ({size = 15}: {size?: number}) => (
  <Svg width={size} height={size} viewBox="0 0 15 15" fill="none">
    <Path
      d="M7.5 12.18C6.65 12.18 5.86 11.97 5.13 11.55C4.43 11.13 3.87 10.57 3.45 9.87C3.03 9.14 2.82 8.35 2.82 7.5C2.82 6.95 2.91 6.42 3.09 5.91C3.27 5.4 3.53 4.94 3.87 4.53L10.305 11.265C9.905 11.555 9.4675 11.78 8.9925 11.94C8.5175 12.1 8.02 12.18 7.5 12.18ZM10.995 10.62L4.53 3.87C4.94 3.53 5.395 3.27 5.895 3.09C6.415 2.9 6.95 2.805 7.5 2.805C8.35 2.805 9.14 3.02 9.87 3.45C10.58 3.86 11.14 4.42 11.55 5.13C11.98 5.86 12.195 6.65 12.195 7.5C12.195 8.09 12.085 8.655 11.865 9.195C11.665 9.725 11.375 10.2 10.995 10.62ZM1.875 7.5C1.875 8.52 2.13 9.465 2.64 10.335C3.14 11.185 3.815 11.86 4.665 12.36C5.535 12.87 6.48 13.125 7.5 13.125C8.52 13.125 9.465 12.87 10.335 12.36C11.185 11.86 11.86 11.185 12.36 10.335C12.87 9.465 13.125 8.52 13.125 7.5C13.125 6.48 12.87 5.535 12.36 4.665C11.86 3.815 11.185 3.14 10.335 2.64C9.465 2.13 8.52 1.875 7.5 1.875C6.48 1.875 5.535 2.13 4.665 2.64C3.815 3.14 3.14 3.815 2.64 4.665C2.13 5.535 1.875 6.48 1.875 7.5Z"
      fill={NAVY}
    />
  </Svg>
);

// Figma close icon (20x20). The export draws the X as a mask over a
// #C5C6CC rect — same result as filling the X path directly.
const CloseIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 20 20" fill="none">
    <Path
      d="M5.80012 6.67912L9.02012 9.89907L5.80012 13.099C5.68012 13.219 5.62012 13.3657 5.62012 13.539C5.62012 13.7123 5.68012 13.859 5.80012 13.979C5.92012 14.099 6.06678 14.159 6.24012 14.159C6.41345 14.159 6.56012 14.099 6.68012 13.979L9.90012 10.7791L13.1001 13.979C13.2201 14.099 13.3668 14.159 13.5401 14.159C13.7135 14.159 13.8601 14.099 13.9801 13.979C14.1001 13.859 14.1601 13.7123 14.1601 13.539C14.1601 13.3657 14.1001 13.219 13.9801 13.099L10.7801 9.89907L13.9801 6.67912C14.1001 6.55913 14.1601 6.41246 14.1601 6.23913C14.1601 6.0658 14.1001 5.91914 13.9801 5.79914C13.8601 5.67914 13.7135 5.61914 13.5401 5.61914C13.3668 5.61914 13.2201 5.67914 13.1001 5.79914L9.90012 8.99909L6.68012 5.79914C6.56012 5.67914 6.41345 5.61914 6.24012 5.61914C6.06678 5.61914 5.92012 5.67914 5.80012 5.79914C5.68012 5.91914 5.62012 6.0658 5.62012 6.23913C5.62012 6.41246 5.68012 6.55913 5.80012 6.67912Z"
      fill="#C5C6CC"
    />
  </Svg>
);

// ─── Shared sheet shell: backdrop + slide-up card + Figma header ──────────────
const SheetShell = ({
  visible,
  title,
  onClose,
  divider = false,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  /** Hairline under the header (Block member sheet). */
  divider?: boolean;
  children: React.ReactNode;
}) => {
  const [mounted, setMounted] = useState(visible);
  const progress = useRef(new Animated.Value(visible ? 1 : 0)).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(progress, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else if (mounted) {
      Animated.timing(progress, {
        toValue: 0,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({finished}) => {
        if (finished) setMounted(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  if (!mounted) return null;

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [OFFSCREEN, 0],
  });

  return (
    <View style={s.overlay}>
      {/* Tapping the dimmed backdrop = dismiss. */}
      <Animated.View style={[s.backdrop, {opacity: progress}]}>
        <TouchableOpacity style={s.fill} activeOpacity={1} onPress={onClose} />
      </Animated.View>

      <Animated.View style={[s.sheet, {transform: [{translateY}]}]}>
        {/* Header: 56 tall, title centred, close at the right (24px in) */}
        <View style={[s.header, divider && s.headerDivider]}>
          <Text style={s.title}>{title}</Text>
          <TouchableOpacity
            onPress={onClose}
            style={s.closeBtn}
            hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
            <CloseIcon />
          </TouchableOpacity>
        </View>
        {children}
      </Animated.View>
    </View>
  );
};

// ─── More Options sheet (Figma) ───────────────────────────────────────────────
export const MemberMoreOptionsSheet = ({
  visible,
  name,
  onClose,
  onReport,
  onBlock,
  onShare,
}: {
  visible: boolean;
  name: string;
  onClose: () => void;
  onReport: () => void;
  onBlock: () => void;
  onShare?: () => void;
}) => (
  <SheetShell visible={visible} title="More Options" onClose={onClose}>
    {/* List: padding 0 16, 6px between rows */}
    {/* ProjectProfile visitor menu: Share profile / Report member / Block member */}
    <View style={s.list}>
      {onShare ? (
        <TouchableOpacity style={s.row} onPress={onShare} activeOpacity={0.6}>
          <ShareProfileIcon />
          <Text style={s.rowText}>{'Share profile'}</Text>
        </TouchableOpacity>
      ) : null}
      <TouchableOpacity style={[s.row, onShare ? s.rowSpaced : null]} onPress={onReport} activeOpacity={0.6}>
        <ReportIcon />
        <Text style={s.rowText}>{'Report member'}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[s.row, s.rowSpaced]} onPress={onBlock} activeOpacity={0.6}>
        <BlockIcon />
        <Text style={s.rowText}>{'Block member'}</Text>
      </TouchableOpacity>
    </View>
  </SheetShell>
);

// ─── Owner · More Options (Figma "ProjectProfile · Owner · More (overlay)") ──
const CoverPhotoIcon = () => (
  <Svg width={15} height={15} viewBox="0 0 15 15" fill="none">
    <Path fill={NAVY} d="M10.933 3.24785C11.278 3.24785 11.5942 3.3341 11.8817 3.50659C12.1692 3.67909 12.3992 3.91483 12.5717 4.21383C12.7442 4.50132 12.8304 4.81756 12.8304 5.16255V8.75047L11.554 7.5085C11.3125 7.26701 11.0308 7.10601 10.7088 7.02551C10.3868 6.94501 10.0648 6.94501 9.74282 7.02551C9.42083 7.10601 9.13909 7.26126 8.8976 7.49125L8.01717 8.31923C7.97117 8.36523 7.91942 8.38823 7.86192 8.38823C7.80442 8.38823 7.75268 8.36523 7.70668 8.31923L5.8955 6.54252C5.61951 6.27803 5.30327 6.09978 4.94679 6.00778C4.5903 5.91579 4.23381 5.91579 3.87733 6.00778C3.52084 6.09978 3.2046 6.27803 2.92861 6.54252L2.16964 7.28426V5.16255C2.16964 4.81756 2.25589 4.50132 2.42838 4.21383C2.60088 3.91483 2.83662 3.67909 3.13561 3.50659C3.4231 3.3341 3.73933 3.24785 4.08432 3.24785H10.933ZM2.16964 9.85445V8.88847L3.73933 7.35325C3.92333 7.15776 4.14757 7.06001 4.41206 7.06001C4.67655 7.06001 4.90079 7.15776 5.08478 7.35325L6.89596 9.12996C7.16045 9.39446 7.48244 9.5267 7.86192 9.5267C8.22991 9.5267 8.54638 9.40021 8.81135 9.14721L9.69107 8.31923C9.84056 8.16973 10.0188 8.10074 10.2258 8.11224C10.4213 8.11224 10.5995 8.18123 10.7605 8.31923L12.7787 10.3029C12.6752 10.7169 12.4567 11.0619 12.1232 11.3379C11.7782 11.6139 11.3815 11.7519 10.933 11.7519H4.08432C3.73933 11.7519 3.4231 11.6657 3.13561 11.4932C2.83662 11.3207 2.60088 11.0907 2.42838 10.8032C2.25589 10.5157 2.16964 10.1994 2.16964 9.85445ZM4.08432 2.10938C3.53234 2.10938 3.02636 2.24737 2.56638 2.52337C2.0949 2.79936 1.72116 3.1731 1.44517 3.64459C1.16918 4.10458 1.03119 4.61057 1.03119 5.16255V9.85445C1.03119 10.4064 1.16918 10.9182 1.44517 11.3897C1.72116 11.8496 2.0949 12.2176 2.56638 12.4936C3.02636 12.7581 3.53234 12.8904 4.08432 12.8904H10.933C11.485 12.8904 11.9967 12.7581 12.4682 12.4936C12.9282 12.2176 13.2962 11.8496 13.5722 11.3897C13.8367 10.9182 13.9689 10.4064 13.9689 9.85445V5.16255C13.9689 4.61057 13.8367 4.10458 13.5722 3.64459C13.2962 3.1731 12.9282 2.79936 12.4682 2.52337C11.9967 2.24737 11.485 2.10938 10.933 2.10938H4.08432ZM8.4139 5.3523C8.4139 5.4328 8.38515 5.5018 8.32765 5.5593C8.25866 5.61679 8.18391 5.64554 8.10341 5.64554C8.02292 5.64554 7.95392 5.61679 7.89642 5.5593C7.83892 5.5018 7.81017 5.4328 7.81017 5.3523C7.81017 5.2718 7.83892 5.2028 7.89642 5.1453C7.95392 5.08781 8.02867 5.05906 8.12066 5.05906C8.20116 5.05906 8.27016 5.08781 8.32765 5.1453C8.38515 5.2028 8.4139 5.2718 8.4139 5.3523ZM8.10341 6.78402C8.50638 6.78402 8.8516 6.64602 9.13909 6.37003C9.41508 6.08253 9.55307 5.74329 9.55307 5.3523C9.55307 4.94981 9.41508 4.61057 9.13909 4.33457C8.8516 4.04708 8.51213 3.90333 8.12066 3.90333C7.71818 3.90333 7.37894 4.04708 7.10295 4.33457C6.81546 4.61057 6.67172 4.94981 6.67172 5.3523C6.67172 5.74329 6.81546 6.08253 7.10295 6.37003C7.37894 6.64602 7.71243 6.78402 8.10341 6.78402Z" />
  </Svg>
);
const ShareProfileIcon = () => (
  <Svg width={15} height={15} viewBox="0 0 15 15" fill="none">
    <Path fill={NAVY} d="M2.63998 5.93959L12.15 2.39959L8.62498 11.9246L6.77998 8.48958L9.74998 5.51959C9.83998 5.42959 9.88498 5.31959 9.88498 5.18959C9.88498 5.05959 9.83998 4.94959 9.74998 4.85959C9.65998 4.76959 9.54998 4.72459 9.41998 4.72459C9.28998 4.72459 9.17998 4.76959 9.08998 4.85959L6.13498 7.81459C6.13498 7.80458 6.13498 7.79959 6.13498 7.79959L2.63998 5.93959ZM12.465 1.28959L1.66498 5.29459C1.50498 5.35459 1.38998 5.45959 1.31998 5.60959C1.24998 5.75959 1.23998 5.91459 1.28998 6.07459C1.32998 6.23459 1.42498 6.35459 1.57498 6.43459L5.66998 8.62459C5.78998 8.68459 5.87498 8.76959 5.92498 8.87959L8.11498 12.9746C8.19498 13.1246 8.31498 13.2246 8.47498 13.2746C8.63498 13.3246 8.78998 13.3146 8.93998 13.2446C9.08998 13.1746 9.19498 13.0596 9.25498 12.8996L13.26 2.09959C13.32 1.93959 13.32 1.78459 13.26 1.63459C13.19 1.48459 13.08 1.37459 12.93 1.30459C12.78 1.23459 12.625 1.22959 12.465 1.28959Z" />
  </Svg>
);
const EyeIcon = () => (
  <Svg width={15} height={15} viewBox="0 0 15 15" fill="none">
    <Path fill={NAVY} d="M7.49099 3.73807C8.58299 3.73807 9.64499 4.13407 10.677 4.92607C11.421 5.50207 12.105 6.24607 12.729 7.15807C12.801 7.26607 12.837 7.38007 12.837 7.50007C12.837 7.62007 12.801 7.72807 12.729 7.82407C12.105 8.73607 11.421 9.48007 10.677 10.0561C9.64499 10.8481 8.58299 11.2441 7.49099 11.2441C6.39899 11.2441 5.33699 10.8481 4.30499 10.0561C3.56099 9.48007 2.87699 8.73607 2.25299 7.82407C2.19299 7.72807 2.16299 7.62007 2.16299 7.50007C2.16299 7.38007 2.19299 7.26607 2.25299 7.15807C2.87699 6.24607 3.56099 5.50207 4.30499 4.92607C5.33699 4.13407 6.39899 3.73807 7.49099 3.73807ZM1.33499 6.52807C1.13099 6.82807 1.02899 7.15207 1.02899 7.50007C1.02899 7.84807 1.13099 8.16607 1.33499 8.45407C2.00699 9.46207 2.76899 10.2961 3.62099 10.9561C4.85699 11.9041 6.15299 12.3781 7.50899 12.3781C8.85299 12.3781 10.137 11.9041 11.361 10.9561C12.201 10.3081 12.969 9.47407 13.665 8.45407C13.869 8.16607 13.971 7.84807 13.971 7.50007C13.971 7.15207 13.869 6.82807 13.665 6.52807C12.969 5.52007 12.201 4.69207 11.361 4.04407C10.137 3.09607 8.85299 2.62207 7.50899 2.62207C6.15299 2.62207 4.85699 3.09607 3.62099 4.04407C2.76899 4.70407 2.00699 5.53207 1.33499 6.52807ZM7.50899 8.61607C7.19699 8.61607 6.93299 8.50807 6.71699 8.29207C6.48899 8.07607 6.37499 7.81207 6.37499 7.50007C6.37499 7.18807 6.48899 6.92407 6.71699 6.70807C6.93299 6.48007 7.19699 6.36607 7.50899 6.36607C7.82099 6.36607 8.09099 6.48007 8.31899 6.70807C8.53499 6.92407 8.64299 7.18807 8.64299 7.50007C8.64299 7.81207 8.53499 8.07607 8.31899 8.29207C8.09099 8.50807 7.82099 8.61607 7.50899 8.61607ZM9.77699 7.50007C9.77699 7.09207 9.67499 6.72007 9.47099 6.38407C9.26699 6.03607 8.99099 5.76007 8.64299 5.55607C8.29499 5.35207 7.91699 5.25007 7.50899 5.25007C7.10099 5.25007 6.72299 5.35207 6.37499 5.55607C6.02699 5.76007 5.75099 6.03607 5.54699 6.38407C5.34299 6.72007 5.24099 7.09207 5.24099 7.50007C5.24099 7.90807 5.34299 8.28607 5.54699 8.63407C5.75099 8.97007 6.02699 9.24007 6.37499 9.44407C6.72299 9.64807 7.10099 9.75007 7.50899 9.75007C7.91699 9.75007 8.29499 9.64807 8.64299 9.44407C8.99099 9.24007 9.26699 8.97007 9.47099 8.63407C9.67499 8.28607 9.77699 7.90807 9.77699 7.50007Z" />
  </Svg>
);
const SettingsGearIcon = () => (
  <Svg width={15} height={15} viewBox="0 0 15 15" fill="none">
    <Path fillRule="evenodd" clipRule="evenodd" fill={NAVY} d="M11.6219 4.02981L11.06 4.23195C10.2861 4.49448 9.54499 4.38315 9.01615 3.73758C8.71956 3.37549 8.68421 3.15241 8.60847 2.71142C8.59087 2.60971 8.54353 2.407 8.54087 2.29496H6.45379C6.45128 2.40571 6.4109 2.56911 6.38989 2.69076C6.31208 3.14194 6.28619 3.36186 5.97851 3.73758C5.45411 4.3777 4.72336 4.49232 3.95327 4.23797L3.37281 4.02981C3.08509 4.55731 2.61898 5.25782 2.3292 5.78891C2.47224 5.82592 2.99072 6.30809 3.10506 6.43419C3.62694 7.00932 3.62354 7.97623 3.11675 8.55265C2.82918 8.87974 2.75907 8.86597 2.44842 9.13352C2.38289 9.19004 2.41928 9.18732 2.3292 9.2107C2.40863 9.35631 2.49295 9.49532 2.58244 9.63979L3.11024 10.5255C3.2024 10.673 3.29382 10.8249 3.37281 10.9698C3.44573 10.9533 3.57443 10.9008 3.64603 10.8734C4.00105 10.7375 4.25518 10.6324 4.66479 10.6324C5.45604 10.6324 6.10898 11.1867 6.30809 11.8822L6.45379 12.7047H8.54087C8.54353 12.5939 8.58392 12.4305 8.60477 12.3088C8.68244 11.8585 8.7098 11.6448 9.01246 11.2584C9.28627 10.909 9.79454 10.6324 10.4044 10.6324C10.8923 10.6324 11.3355 10.905 11.6219 10.9698C11.9198 10.4238 12.3687 9.75455 12.6655 9.2107C12.5911 9.19133 12.0337 8.73829 11.9693 8.6568C11.7254 8.34808 11.4977 8.08813 11.4977 7.4998C11.4977 6.68252 11.9329 6.34539 12.4496 5.94112C12.4925 5.90755 12.5062 5.90066 12.5462 5.86609C12.6118 5.80957 12.5754 5.81229 12.6655 5.78891C12.586 5.6433 12.5019 5.50429 12.4122 5.35982C12.3181 5.20804 12.2426 5.0686 12.1485 4.91682L11.6219 4.02981ZM10.3299 3.37922C10.8154 3.37922 11.2012 3.04195 11.6219 3.04195C12.3452 3.04195 12.5579 3.67131 12.8597 4.15476L13.2952 4.88913C13.523 5.29383 13.898 5.74286 13.4811 6.33893C13.2365 6.68868 12.5164 6.95136 12.5164 7.4275C12.5164 7.82316 12.6041 7.91985 12.9196 8.16904C13.4089 8.55538 13.6594 8.67474 13.6594 9.3071C13.6594 9.59201 13.24 10.2109 13.0773 10.4776L12.4174 11.5726C12.2792 11.7601 11.952 11.9577 11.6219 11.9577C11.1853 11.9577 10.8623 11.6204 10.2802 11.6204C10.0413 11.6204 9.80223 11.8264 9.71614 11.9889C9.51511 12.3681 9.68522 13.0081 9.20846 13.4244C9.05314 13.56 8.84219 13.6686 8.61543 13.6686H6.37924C6.15883 13.6686 5.95292 13.5661 5.79952 13.4356C5.30486 13.0142 5.49553 12.3985 5.27868 11.9889C5.11152 11.6733 4.84659 11.6204 4.54053 11.6204C4.16983 11.6204 3.21512 12.3922 2.58096 11.569C2.44591 11.3937 2.07077 10.7225 1.91767 10.4773C1.75539 10.2175 1.33529 9.58699 1.33529 9.3071C1.33529 8.78233 1.48291 8.62897 1.87137 8.33287C1.94163 8.27936 1.99207 8.23503 2.0616 8.18009C2.13556 8.12156 2.18112 8.09 2.24887 8.02429C2.55685 7.72618 2.56218 7.27988 2.2613 6.98722L1.88542 6.67721C1.81382 6.62083 1.76945 6.58267 1.69371 6.52586C1.29919 6.22962 1.22552 5.65764 1.47922 5.25381C1.7051 4.89415 2.41751 3.64391 2.57727 3.427C2.71543 3.23949 3.04264 3.04195 3.37281 3.04195C3.90918 3.04195 4.7778 3.80774 5.26078 3.04152C5.51743 2.63424 5.25989 1.81322 5.98946 1.43492C6.0933 1.38098 6.22998 1.33105 6.37924 1.33105H8.61543C8.76128 1.33105 8.89382 1.37926 8.98894 1.4266L9.24692 1.61023C9.67191 2.02224 9.51969 2.67269 9.72472 3.02631C9.829 3.20607 10.051 3.37922 10.3299 3.37922Z" />
    <Path fillRule="evenodd" clipRule="evenodd" fill={NAVY} d="M8.93821 7.62133C8.93821 7.18019 8.86824 6.84205 8.52224 6.50665C7.85066 5.85534 6.66282 5.98775 6.2047 6.87405C6.00618 7.25823 5.99657 7.72462 6.19641 8.11153C6.42259 8.54908 6.90498 8.8984 7.37286 8.8984C7.68987 8.8984 7.82921 8.90686 8.12684 8.76211C8.30006 8.6779 8.39281 8.62052 8.52224 8.49499C8.6462 8.37477 8.70937 8.28239 8.7894 8.12759C8.85271 8.00522 8.93821 7.80366 8.93821 7.62133ZM9.95697 7.45262C9.95697 9.97736 6.49656 10.875 5.26878 8.50518C4.5361 7.09081 5.5701 5.11523 7.54668 5.11523C8.51189 5.11523 9.31601 5.70643 9.72532 6.49646C9.84366 6.72485 9.95697 7.11907 9.95697 7.45262Z" />
  </Svg>
);

export const OwnerMoreOptionsSheet = ({
  visible,
  onClose,
  onChangeCover,
  onShare,
  onViewAsVisitor,
  onSettings,
}: {
  visible: boolean;
  onClose: () => void;
  onChangeCover: () => void;
  onShare: () => void;
  onViewAsVisitor?: () => void; // row hidden when not passed
  onSettings: () => void;
}) => (
  <SheetShell visible={visible} title="More Options" onClose={onClose}>
    {/* List: padding 0 16, 6px between rows; rows padding 12 20, gap 10 */}
    <View style={s.list}>
      <TouchableOpacity style={s.row} onPress={onChangeCover} activeOpacity={0.6}>
        <CoverPhotoIcon />
        <Text style={s.rowText}>{'Change cover photo'}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[s.row, s.rowSpaced]} onPress={onShare} activeOpacity={0.6}>
        <ShareProfileIcon />
        <Text style={s.rowText}>{'Share profile'}</Text>
      </TouchableOpacity>
      {onViewAsVisitor ? (
        <TouchableOpacity style={[s.row, s.rowSpaced]} onPress={onViewAsVisitor} activeOpacity={0.6}>
          <EyeIcon />
          <Text style={s.rowText}>{'View as a visitor'}</Text>
        </TouchableOpacity>
      ) : null}
      <TouchableOpacity style={[s.row, s.rowSpaced]} onPress={onSettings} activeOpacity={0.6}>
        <SettingsGearIcon />
        <Text style={s.rowText}>{'Profile settings'}</Text>
      </TouchableOpacity>
    </View>
  </SheetShell>
);

// ─── Get in touch (ProjectProfile header link) ───────────────────────────────
const ContactMailIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path d="M13.5722 2.28613H2.4611C1.43835 2.28613 0.609253 3.13892 0.609253 4.19089V11.8099C0.609253 12.8619 1.43835 13.7147 2.4611 13.7147H13.5722C14.595 13.7147 15.4241 12.8619 15.4241 11.8099V4.19089C15.4241 3.13892 14.595 2.28613 13.5722 2.28613Z" strokeWidth={0.952381} strokeLinecap="round" strokeLinejoin="round" stroke={NAVY} />
    <Path d="M0.609375 5.14355L7.189 8.52736C7.44604 8.65948 7.72944 8.72825 8.01678 8.72825C8.30412 8.72825 8.5875 8.65948 8.84458 8.52736L15.4242 5.14355" strokeWidth={0.952381} strokeLinecap="round" strokeLinejoin="round" stroke={NAVY} />
  </Svg>
);
const ContactLinkedInIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path fill={NAVY} d="M3.99652 14.6667V4.77109H0.852835V14.6667H3.99652ZM2.42509 3.41921C3.52135 3.41921 4.20371 2.65934 4.20371 1.70977C4.18329 0.738774 3.52139 0 2.44589 0C1.37056 0 0.667358 0.738789 0.667358 1.70977C0.667358 2.65939 1.34956 3.41921 2.40456 3.41921H2.42509ZM5.73655 14.6667H8.88024V9.14049C8.88024 8.84474 8.90066 8.5493 8.98368 8.33788C9.21094 7.74697 9.7282 7.13496 10.5966 7.13496C11.7342 7.13496 12.1893 8.04242 12.1893 9.37268V14.6666H15.3328V8.99257C15.3328 5.95303 13.7818 4.53877 11.7135 4.53877C10.0176 4.53877 9.27299 5.53056 8.85932 6.20606H8.88031V4.77089H5.73662C5.77787 5.69943 5.73655 14.6667 5.73655 14.6667Z" />
  </Svg>
);
const ContactWebIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path d="M14.3333 8.00033C14.3333 11.4981 11.4978 14.3337 7.99996 14.3337C4.50215 14.3337 1.66663 11.4981 1.66663 8.00033C1.66663 4.50252 4.50215 1.66699 7.99996 1.66699C11.4978 1.66699 14.3333 4.50252 14.3333 8.00033Z" strokeLinecap="round" strokeLinejoin="round" stroke={NAVY} />
    <Path d="M8.00103 1.66699C6.26767 3.40033 5.401 5.53366 5.401 8.00033C5.401 10.467 6.26767 12.6003 8.00103 14.3337C9.73436 12.6003 10.601 10.467 10.601 8.00033C10.601 5.53366 9.73436 3.40033 8.00103 1.66699Z" strokeLinecap="round" strokeLinejoin="round" stroke={NAVY} />
    <Path d="M1.66663 8H14.3333" strokeLinecap="round" strokeLinejoin="round" stroke={NAVY} />
  </Svg>
);

const shortUrl = (url: string) => url.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');

export const GetInTouchSheet = ({
  visible,
  onClose,
  email,
  linkedIn,
  website,
  onMessage,
}: {
  visible: boolean;
  onClose: () => void;
  email?: string;
  linkedIn?: string;
  website?: string;
  onMessage?: () => void;
}) => {
  const withProto = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);
  const rows = [
    // Email: Android only for now (iOS still to be decided)
    email && Platform.OS === 'android' ? {key: 'email', icon: <ContactMailIcon />, text: email, url: `mailto:${email}`} : null,
    linkedIn ? {key: 'linkedin', icon: <ContactLinkedInIcon />, text: shortUrl(linkedIn), url: withProto(linkedIn)} : null,
    website ? {key: 'web', icon: <ContactWebIcon />, text: shortUrl(website), url: withProto(website)} : null,
  ].filter(Boolean) as {key: string; icon: React.ReactNode; text: string; url: string}[];
  return (
    <SheetShell visible={visible} title="Get in touch" onClose={onClose}>
      <View style={s.contactList}>
        {rows.map(r => (
          <TouchableOpacity
            key={r.key}
            style={s.contactRow}
            activeOpacity={0.6}
            onPress={() => { onClose(); Linking.openURL(r.url).catch(() => {}); }}>
            {r.icon}
            <Text style={s.contactText} numberOfLines={1}>{r.text}</Text>
          </TouchableOpacity>
        ))}
        {onMessage ? (
          <>
            <Text style={s.contactNote}>{'Prefers messages on IPM Hub'}</Text>
            <TouchableOpacity style={s.contactBtn} activeOpacity={0.85} onPress={() => { onClose(); onMessage(); }}>
              <Text style={s.contactBtnText}>{'Send a message'}</Text>
            </TouchableOpacity>
          </>
        ) : null}
      </View>
    </SheetShell>
  );
};

// ─── Block member sheet (Figma "Member Profile - Public View - Block") ────────
const BLOCK_RESTRICTIONS = [
  'See their posts and comments',
  'Mention them in posts',
  'Invite them to groups',
  'Message them',
  'Follow them',
];

export const BlockMemberSheet = ({
  visible,
  name,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  name: string;
  onClose: () => void;
  onConfirm: () => void;
}) => (
  <SheetShell visible={visible} title="Block member" onClose={onClose} divider>
    <View style={s.blockBody}>
      <Text style={s.blockHeading}>{`Block ${name}?`}</Text>
      <Text style={s.blockText}>
        {'Please confirm you want to block this member. You will no longer be able to:'}
      </Text>
      <View style={s.bullets}>
        {BLOCK_RESTRICTIONS.map(item => (
          <Text key={item} style={s.bullet}>{`\u00B7  ${item}`}</Text>
        ))}
      </View>
      <Text style={s.blockNote}>
        {"This also removes the follow between you. They won't be notified."}
      </Text>

      <TouchableOpacity style={s.blockBtn} onPress={onConfirm} activeOpacity={0.85}>
        <Text style={s.blockBtnText}>{'Block member'}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={s.cancelBtn} onPress={onClose} activeOpacity={0.6}>
        <Text style={s.cancelText}>{'Cancel'}</Text>
      </TouchableOpacity>
    </View>
  </SheetShell>
);

// ─── Blocked state (Figma: shown in place of the tabs once blocked) ──────────
export const BlockedGlyph = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 19.488C10.64 19.488 9.376 19.152 8.208 18.48C7.088 17.808 6.192 16.912 5.52 15.792C4.848 14.624 4.512 13.36 4.512 12C4.512 11.12 4.656 10.272 4.944 9.456C5.232 8.64 5.648 7.904 6.192 7.248L16.488 18.024C15.848 18.488 15.148 18.848 14.388 19.104C13.628 19.36 12.832 19.488 12 19.488ZM17.592 16.992L7.248 6.192C7.904 5.648 8.632 5.232 9.432 4.944C10.264 4.64 11.12 4.488 12 4.488C13.36 4.488 14.624 4.832 15.792 5.52C16.928 6.176 17.824 7.072 18.48 8.208C19.168 9.376 19.512 10.64 19.512 12C19.512 12.944 19.336 13.848 18.984 14.712C18.664 15.56 18.2 16.32 17.592 16.992ZM3 12C3 13.632 3.408 15.144 4.224 16.536C5.024 17.896 6.104 18.976 7.464 19.776C8.856 20.592 10.368 21 12 21C13.632 21 15.144 20.592 16.536 19.776C17.896 18.976 18.976 17.896 19.776 16.536C20.592 15.144 21 13.632 21 12C21 10.368 20.592 8.856 19.776 7.464C18.976 6.104 17.896 5.024 16.536 4.224C15.144 3.408 13.632 3 12 3C10.368 3 8.856 3.408 7.464 4.224C6.104 5.024 5.024 6.104 4.224 7.464C3.408 8.856 3 10.368 3 12Z"
      fill={NAVY}
    />
  </Svg>
);

export const BlockedMemberPanel = ({
  name,
  onUnblock,
}: {
  name: string;
  onUnblock: () => void;
}) => (
  <View style={s.blockedWrap}>
    <View style={s.blockedIconCircle}>
      <BlockedGlyph />
    </View>
    <Text style={s.blockedTitle}>{`You blocked ${name}`}</Text>
    <Text style={s.blockedText}>
      {"You won't see their posts, and they can't message you, mention you or see your activity."}
    </Text>
    <TouchableOpacity style={s.unblockBtn} onPress={onUnblock} activeOpacity={0.7}>
      <Text style={s.unblockText}>{'Unblock'}</Text>
    </TouchableOpacity>
  </View>
);

// ─── Unblock member sheet (Figma) ─────────────────────────────────────────────
// Wording read from the screenshot; fonts/sizes are estimates (no CSS yet).
export const UnblockMemberSheet = ({
  visible,
  name,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  name: string;
  onClose: () => void;
  onConfirm: () => void;
}) => (
  <SheetShell visible={visible} title="Unblock member" onClose={onClose} divider>
    <View style={s.unblockBody}>
      <Text style={s.unblockHeading}>{`Unblock ${name}?`}</Text>
      <Text style={s.unblockText2}>
        {"They'll be able to see your posts, message you and connect with you again. They won't be notified."}
      </Text>
      <Text style={s.unblockNote}>{'You can block them again at any time from their profile'}</Text>

      <TouchableOpacity style={s.blockBtn} onPress={onConfirm} activeOpacity={0.85}>
        <Text style={s.blockBtnText}>{'Unblock'}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={s.cancelBtn} onPress={onClose} activeOpacity={0.6}>
        <Text style={s.cancelText}>{'Cancel'}</Text>
      </TouchableOpacity>
    </View>
  </SheetShell>
);

const s = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10000,
    elevation: 10000,
    justifyContent: 'flex-end',
  },
  fill: {flex: 1},
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },

  // Figma: width 390, padding-bottom 34, radius 20 20 0 0, white
  sheet: {
    alignSelf: 'stretch',
    paddingBottom: 34,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    backgroundColor: '#FFFFFF',
    elevation: 10001,
  },

  // Figma: height 56, padding 18 24 16.5 142.5 (title centred, close right)
  header: {
    height: 56,
    paddingTop: 18,
    paddingBottom: 16.5,
    alignItems: 'center',
  },
  // Figma Heading/H3: Runda 500, 16/20, letter-spacing 0.08, #0C4D91
  title: {
    fontFamily: 'Runda-Medium',
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: 0.08,
    color: DARK_BLUE,
    textAlign: 'center',
  },
  closeBtn: {position: 'absolute', top: 18, right: 24},
  headerDivider: {borderBottomWidth: 1, borderBottomColor: '#E8E9F1'},

  list: {paddingHorizontal: 16},
  // Figma row: padding 12 20, gap 10, align center
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  rowSpaced: {marginTop: 6},
  // Get in touch: rows start 16px in (358 wide); Body M · Navy
  contactList: {paddingHorizontal: 16},
  contactRow: {flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', paddingVertical: 10},
  contactText: {flex: 1, fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18, color: NAVY, marginLeft: 12},
  // Caption · Neutral Dark Lightest, centred
  contactNote: {alignSelf: 'stretch', marginTop: 12, textAlign: 'center', fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: '#8F9098'},
  contactBtn: {alignSelf: 'stretch', marginTop: 16, height: 44, borderRadius: 50, backgroundColor: '#0C4D91', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16},
  contactBtnText: {fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500', color: '#FFF'},
  // Figma Action/Action L: Runda 500, 14, #192546
  rowText: {fontFamily: 'Runda-Medium', fontSize: 14, color: NAVY, marginLeft: 10},

  // ── Block member sheet — confirm text, bullets, note and button use the Figma
  // CSS; heading, spacing between blocks and Cancel are still screenshot estimates.
  blockBody: {paddingHorizontal: 24, paddingTop: 16},
  // Figma Heading/H3: Runda 500, 16/20, letter-spacing 0.08, #192546
  blockHeading: {
    fontFamily: 'Runda-Medium',
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: 0.08,
    color: NAVY,
    marginBottom: 12,
  },
  // Figma Body/Body M: Runda 400, 14/18, #192546
  blockText: {fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18, color: NAVY},
  bullets: {marginTop: 8},
  // Figma Body/Body S: Runda 400, 12/16, #192546
  bullet: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: NAVY},
  blockNote: {
    fontFamily: 'Runda-Normal',
    fontSize: 12,
    lineHeight: 16,
    // Figma Caption: Runda 400, 12/16, Dark Grey #7C86A1
    color: '#7C86A1',
    marginTop: 16,
    marginBottom: 24,
  },
  blockBtn: {
    // Figma: height 40, padding 12 16, radius 50, #0C4D91
    height: 40,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 50,
    backgroundColor: DARK_BLUE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Figma Action/Action M: Runda 500, 12, #FFF
  blockBtnText: {fontFamily: 'Runda-Medium', fontSize: 12, color: '#FFFFFF'},
  // Figma Cancel: height 40, padding 12 16, radius 50, stretch; label is
  // Action/Action M (Runda 500, 12) in #0C4D91. No fill/border in the CSS.
  cancelBtn: {
    alignSelf: 'stretch',
    height: 40,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  cancelText: {fontFamily: 'Runda-Medium', fontSize: 12, color: DARK_BLUE},

  // Blocked state panel — Figma: padding 32/24, column, centred, gap 12
  blockedWrap: {alignSelf: 'stretch', alignItems: 'center', paddingVertical: 32, paddingHorizontal: 24},
  // 48x48, radius 24, #F8F9FE
  blockedIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F8F9FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Figma Heading/H4: Runda 500, 14, #192546
  blockedTitle: {fontFamily: 'Runda-Medium', fontSize: 14, color: NAVY, textAlign: 'center', marginTop: 12},
  // Figma Body/Body S: Runda 400, 12/16, Dark Grey #7C86A1
  blockedText: {
    fontFamily: 'Runda-Normal',
    fontSize: 12,
    lineHeight: 16,
    color: '#7C86A1',
    textAlign: 'center',
    marginTop: 12,
  },
  // Figma: height 36, padding 12/16, radius 50, 1px #0C4D91; Action M 12/500
  unblockBtn: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 50,
    borderWidth: 1,
    borderColor: DARK_BLUE,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  unblockText: {fontFamily: 'Runda-Medium', fontSize: 12, lineHeight: 16, color: DARK_BLUE},

  // Unblock member sheet (centred text; sizes estimated from screenshot)
  unblockBody: {paddingHorizontal: 24, paddingTop: 16},
  unblockHeading: {
    fontFamily: 'Runda-Medium',
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: 0.08,
    color: NAVY,
    textAlign: 'center',
    marginBottom: 12,
  },
  unblockText2: {fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18, color: NAVY, textAlign: 'center'},
  unblockNote: {
    fontFamily: 'Runda-Normal',
    fontSize: 12,
    lineHeight: 16,
    color: '#7C86A1',
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 24,
  },
});
