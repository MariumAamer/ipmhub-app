/* eslint-disable prettier/prettier */
/**
 * ShareProfileSheet — "ProjectProfile · Owner · Share profile (overlay)".
 * Opened from the owner's More Options → Share profile.
 *
 * Sheet: #F2F2F7, radius 13 13 0 0, padding 16 16 34, gap 16.
 * Header: 38px avatar, "{name} · ProjectProfile" (H5) + "Profile link"
 * (Caption, Dark Grey), 24px Dark Blue close.
 * Targets: 60px white tiles (radius 14) — AirDrop (system share sheet; on
 * Android labelled "Share"), Messages (sms:), Mail (mailto:), LinkedIn
 * (share-offsite URL). Then a white "Copy link" row.
 *
 * Rendered as an in-screen overlay (not a native <Modal>), same as the
 * MemberModeration sheets.
 */
import React, {useEffect, useRef, useState} from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  Share,
  Linking,
  Platform,
  Clipboard,
} from 'react-native';
import Svg, {Path} from 'react-native-svg';

const NAVY = '#192546';
const DARK_BLUE = '#0C4D91';
const OFFSCREEN = 400;

const CloseIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Path fill={DARK_BLUE} d="M6.96002 8.01614L10.824 11.8801L6.96002 15.7201C6.81602 15.8641 6.74402 16.0401 6.74402 16.2481C6.74402 16.4561 6.81602 16.6321 6.96002 16.7761C7.10402 16.9201 7.28002 16.9921 7.48802 16.9921C7.69602 16.9921 7.87202 16.9201 8.01602 16.7761L11.88 12.9361L15.72 16.7761C15.864 16.9201 16.04 16.9921 16.248 16.9921C16.456 16.9921 16.632 16.9201 16.776 16.7761C16.92 16.6321 16.992 16.4561 16.992 16.2481C16.992 16.0401 16.92 15.8641 16.776 15.7201L12.936 11.8801L16.776 8.01614C16.92 7.87214 16.992 7.69614 16.992 7.48814C16.992 7.28014 16.92 7.10414 16.776 6.96014C16.632 6.81614 16.456 6.74414 16.248 6.74414C16.04 6.74414 15.864 6.81614 15.72 6.96014L11.88 10.8001L8.01602 6.96014C7.87202 6.81614 7.69602 6.74414 7.48802 6.74414C7.28002 6.74414 7.10402 6.81614 6.96002 6.96014C6.81602 7.10414 6.74402 7.28014 6.74402 7.48814C6.74402 7.69614 6.81602 7.87214 6.96002 8.01614Z" />
  </Svg>
);

const AirDropIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Path fill={DARK_BLUE} d="M4.22404 9.50353L19.44 3.83953L13.8 19.0795L10.848 13.5835L15.6 8.83153C15.744 8.68753 15.816 8.51153 15.816 8.30353C15.816 8.09553 15.744 7.91953 15.6 7.77553C15.456 7.63153 15.28 7.55953 15.072 7.55953C14.864 7.55953 14.688 7.63153 14.544 7.77553L9.81604 12.5035C9.81604 12.4875 9.81604 12.4795 9.81604 12.4795L4.22404 9.50353ZM19.944 2.06353L2.66404 8.47153C2.40804 8.56753 2.22404 8.73553 2.11204 8.97553C2.00004 9.21553 1.98404 9.46353 2.06404 9.71953C2.12804 9.97553 2.28004 10.1675 2.52004 10.2955L9.07204 13.7995C9.26404 13.8955 9.40004 14.0315 9.48004 14.2075L12.984 20.7595C13.112 20.9995 13.304 21.1595 13.56 21.2395C13.816 21.3195 14.064 21.3035 14.304 21.1915C14.544 21.0795 14.712 20.8955 14.808 20.6395L21.216 3.35953C21.312 3.10353 21.312 2.85553 21.216 2.61553C21.104 2.37553 20.928 2.19953 20.688 2.08753C20.448 1.97553 20.2 1.96753 19.944 2.06353Z" />
  </Svg>
);

const MessagesIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Path fill={DARK_BLUE} d="M21.504 10.9678C21.536 9.70381 21.248 8.53581 20.64 7.46381C20.064 6.40781 19.256 5.56781 18.216 4.94381C17.16 4.31981 16.008 4.00781 14.76 4.00781H8.97601C7.85601 4.00781 6.79201 4.26381 5.78401 4.77581C4.77601 5.27181 3.94401 5.95181 3.28801 6.81581C2.61601 7.72781 2.20801 8.74381 2.06401 9.86381C1.90401 11.0638 2.04801 12.2078 2.49601 13.2958C2.92801 14.3358 3.58401 15.2238 4.46401 15.9598C5.34401 16.6798 6.34401 17.1518 7.46401 17.3758V19.2718C7.46401 19.6238 7.59201 19.9198 7.84801 20.1598C8.08801 20.3998 8.37601 20.5278 8.71201 20.5438C9.04801 20.5438 9.34401 20.4158 9.60001 20.1598L10.608 19.1278L12.24 17.4958H14.496C15.696 17.4958 16.832 17.2078 17.904 16.6318C18.96 16.0558 19.808 15.2798 20.448 14.3038C21.12 13.2958 21.472 12.1838 21.504 10.9678ZM14.76 5.49581C15.736 5.49581 16.632 5.74381 17.448 6.23981C18.248 6.71981 18.88 7.37581 19.344 8.20781C19.808 9.03981 20.024 9.94381 19.992 10.9198C19.976 11.8478 19.712 12.7038 19.2 13.4878C18.688 14.2558 18.016 14.8718 17.184 15.3358C16.352 15.7838 15.456 16.0078 14.496 16.0078H11.928C11.72 16.0078 11.544 16.0798 11.4 16.2238C10.872 16.7678 10.248 17.3918 9.52801 18.0958L8.95201 18.6718V16.7278C8.95201 16.5358 8.88801 16.3678 8.76001 16.2238C8.63201 16.0798 8.47201 15.9998 8.28001 15.9838C7.32001 15.9038 6.45601 15.5838 5.68801 15.0238C4.92001 14.4638 4.34401 13.7518 3.96001 12.8878C3.56001 11.9918 3.42401 11.0478 3.55201 10.0558C3.64801 9.20781 3.96001 8.43981 4.48801 7.75181C5.00001 7.04781 5.65601 6.49581 6.45601 6.09581C7.24001 5.69581 8.08001 5.49581 8.97601 5.49581H14.76Z" />
  </Svg>
);

const MailIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Path fill={DARK_BLUE} d="M1.99194 7.94381V16.7998C1.99194 17.5198 2.16794 18.1838 2.51994 18.7918C2.87194 19.3998 3.35194 19.8798 3.95994 20.2318C4.56794 20.5838 5.22394 20.7598 5.92794 20.7598H18.0719C18.7759 20.7598 19.4319 20.5838 20.0399 20.2318C20.6479 19.8798 21.1279 19.3998 21.4799 18.7918C21.8319 18.1838 22.0079 17.5198 22.0079 16.7998V7.94381C22.0079 7.22381 21.8319 6.56781 21.4799 5.97581C21.1279 5.36781 20.6479 4.88781 20.0399 4.53581C19.4319 4.18381 18.7759 4.00781 18.0719 4.00781H5.92794C5.22394 4.00781 4.56794 4.18381 3.95994 4.53581C3.35194 4.88781 2.87194 5.36781 2.51994 5.97581C2.16794 6.56781 1.99194 7.22381 1.99194 7.94381ZM5.92794 5.49581H18.0719C18.5199 5.49581 18.9279 5.60781 19.2959 5.83181C19.6639 6.05581 19.9599 6.35181 20.1839 6.71981C20.3919 7.08781 20.4959 7.49581 20.4959 7.94381V16.7998C20.4959 17.2478 20.3919 17.6638 20.1839 18.0478C19.9599 18.4158 19.6639 18.7118 19.2959 18.9358C18.9279 19.1438 18.5199 19.2478 18.0719 19.2478H5.92794C5.47994 19.2478 5.07194 19.1438 4.70394 18.9358C4.33594 18.7118 4.04794 18.4158 3.83994 18.0478C3.61594 17.6638 3.50394 17.2478 3.50394 16.7998V7.94381C3.50394 7.49581 3.61594 7.08781 3.83994 6.71981C4.04794 6.35181 4.33594 6.05581 4.70394 5.83181C5.07194 5.60781 5.47994 5.49581 5.92794 5.49581ZM5.23194 8.39981C5.10394 8.55981 5.05594 8.74381 5.08794 8.95181C5.10394 9.15981 5.19994 9.32781 5.37594 9.45581L10.1039 13.0078C10.6639 13.4078 11.2959 13.6078 11.9999 13.6078C12.6879 13.6078 13.3039 13.4078 13.8479 13.0078L18.5519 9.47981C18.7119 9.35181 18.8079 9.19181 18.8399 8.99981C18.8719 8.79181 18.8239 8.59981 18.6959 8.42381C18.5679 8.24781 18.3999 8.15181 18.1919 8.13581C17.9839 8.10381 17.7999 8.15181 17.6399 8.27981L12.9359 11.8078C12.6479 12.0158 12.3279 12.1198 11.9759 12.1198C11.6079 12.1198 11.2879 12.0158 11.0159 11.8078L6.28794 8.25581C6.11194 8.12781 5.91994 8.07981 5.71194 8.11181C5.50394 8.14381 5.34394 8.23981 5.23194 8.39981Z" />
  </Svg>
);

const LinkedInIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Path fill="#084D92" d="M12 0C18.6274 0 24 5.37258 24 12C24 18.6274 18.6274 24 12 24C5.37258 24 0 18.6274 0 12C0 5.37258 5.37258 0 12 0ZM6.16406 9.90332V18H8.95117V9.90332H6.16406ZM15.792 9.71387C14.3132 9.71387 13.6505 10.4991 13.2803 11.0508V9.90332H10.4932C10.5297 10.663 10.4932 18 10.4932 18H13.2803V13.4785C13.2803 13.2367 13.2986 12.9952 13.3721 12.8223C13.5735 12.3388 14.032 11.8379 14.8018 11.8379C15.8101 11.8379 16.2139 12.5806 16.2139 13.6689V18H19V13.3574C19 10.8707 17.6253 9.71398 15.792 9.71387ZM7.57617 6C6.62336 6.00016 6.00024 6.60434 6 7.39844C6 8.1754 6.60484 8.79785 7.54004 8.79785H7.55859C8.53008 8.79765 9.13477 8.17524 9.13477 7.39844C9.11644 6.60422 8.52935 6 7.57617 6Z" />
  </Svg>
);

// Copy link icon (Figma, 20px)
const LinkIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 20 20" fill="none">
    <Path fill="#192647" d="M10.7 4.40008L9.61996 5.48008C9.49996 5.60008 9.43996 5.74674 9.43996 5.92008C9.43996 6.09341 9.49996 6.24008 9.61996 6.36008C9.73996 6.48008 9.88662 6.54008 10.06 6.54008C10.2333 6.54008 10.38 6.48008 10.5 6.36008L11.58 5.28008C11.9 4.97341 12.28 4.76674 12.72 4.66008C13.1466 4.55341 13.5733 4.56008 14 4.68008C14.4133 4.78674 14.78 5.00008 15.1 5.32008C15.42 5.64008 15.64 6.01341 15.76 6.44008C15.88 6.86674 15.8866 7.29341 15.78 7.72008C15.6733 8.14674 15.46 8.52674 15.14 8.86008L13.26 10.7401C13.0066 10.9934 12.7066 11.1867 12.36 11.3201C12.0133 11.4401 11.66 11.4934 11.3 11.4801C10.94 11.4534 10.6 11.3534 10.28 11.1801C9.95996 10.9934 9.68662 10.7534 9.45996 10.4601C9.35329 10.3134 9.21329 10.2334 9.03996 10.2201C8.86662 10.1934 8.71329 10.2334 8.57996 10.3401C8.44662 10.4334 8.36662 10.5667 8.33996 10.7401C8.31329 10.9134 8.35329 11.0734 8.45996 11.2201C8.79329 11.6467 9.19996 11.9934 9.67996 12.2601C10.16 12.5267 10.6733 12.6801 11.22 12.7201C11.7533 12.7601 12.28 12.6867 12.8 12.5001C13.32 12.3001 13.7666 12.0067 14.14 11.6201L16.04 9.74008V9.72008C16.5066 9.24008 16.82 8.68008 16.98 8.04008C17.14 7.40008 17.1333 6.76008 16.96 6.12008C16.7866 5.48008 16.4666 4.92008 16 4.44008C15.52 3.96008 14.96 3.63341 14.32 3.46008C13.68 3.28674 13.04 3.28674 12.4 3.46008C11.7466 3.62008 11.18 3.93341 10.7 4.40008ZM6.27996 8.80008L4.39996 10.6801V10.7001C3.93329 11.1801 3.61996 11.7401 3.45996 12.3801C3.28662 13.0201 3.28662 13.6601 3.45996 14.3001C3.63329 14.9401 3.95996 15.5001 4.43996 15.9801C4.91996 16.4601 5.47996 16.7867 6.11996 16.9601C6.75996 17.1334 7.39996 17.1401 8.03996 16.9801C8.67996 16.8067 9.23996 16.4867 9.71996 16.0201L10.8 14.9401C10.9333 14.8201 11 14.6734 11 14.5001C11 14.3267 10.94 14.1801 10.82 14.0601C10.6866 13.9401 10.5333 13.8801 10.36 13.8801C10.1866 13.8801 10.04 13.9401 9.91996 14.0601L8.85996 15.1201C8.52662 15.4401 8.14662 15.6534 7.71996 15.7601C7.29329 15.8667 6.86662 15.8667 6.43996 15.7601C6.01329 15.6401 5.63996 15.4201 5.31996 15.1001C4.99996 14.7801 4.78662 14.4067 4.67996 13.9801C4.55996 13.5534 4.55329 13.1267 4.65996 12.7001C4.76662 12.2734 4.97329 11.8934 5.27996 11.5601L7.17996 9.68008C7.43329 9.42674 7.73329 9.23341 8.07996 9.10008C8.41329 8.96674 8.76662 8.91341 9.13996 8.94008C9.49996 8.96674 9.84662 9.07341 10.18 9.26008C10.5 9.43341 10.7666 9.66674 10.98 9.96008C11.0866 10.0934 11.2266 10.1734 11.4 10.2001C11.56 10.2134 11.7066 10.1734 11.84 10.0801C11.9733 9.98674 12.06 9.85341 12.1 9.68008C12.1266 9.50674 12.0866 9.34674 11.98 9.20008C11.6466 8.76008 11.24 8.41341 10.76 8.16008C10.28 7.89341 9.76662 7.74008 9.21996 7.70008C8.67329 7.66008 8.14662 7.74008 7.63996 7.94008C7.11996 8.12674 6.66662 8.41341 6.27996 8.80008Z" />
  </Svg>
);

const ShareProfileSheet = ({
  visible,
  onClose,
  name,
  avatarUrl,
  link,
  onCopied,
}: {
  visible: boolean;
  onClose: () => void;
  name: string;
  avatarUrl?: string;
  link: string;
  onCopied?: () => void;
}) => {
  const progress = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(progress, {toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true}).start();
    } else if (mounted) {
      Animated.timing(progress, {toValue: 0, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true})
        .start(({finished}) => { if (finished) setMounted(false); });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  if (!mounted) return null;

  const message = `${name} on IPM Hub: ${link}`;
  const enc = encodeURIComponent;
  const open = (url: string) => {
    onClose();
    Linking.openURL(url).catch(() => Share.share({message, url: link}).catch(() => {}));
  };

  const targets = [
    {
      label: Platform.OS === 'ios' ? 'AirDrop' : 'Share',
      icon: <AirDropIcon />,
      onPress: () => { onClose(); Share.share({message, url: link}).catch(() => {}); },
    },
    {
      label: 'Messages',
      icon: <MessagesIcon />,
      onPress: () => open(`sms:${Platform.OS === 'ios' ? '&' : '?'}body=${enc(message)}`),
    },
    {
      label: 'Mail',
      icon: <MailIcon />,
      onPress: () => open(`mailto:?subject=${enc(`${name} · ProjectProfile`)}&body=${enc(message)}`),
    },
    {
      label: 'LinkedIn',
      icon: <LinkedInIcon />,
      onPress: () => open(`https://www.linkedin.com/sharing/share-offsite/?url=${enc(link)}`),
    },
  ];

  const translateY = progress.interpolate({inputRange: [0, 1], outputRange: [OFFSCREEN, 0]});

  return (
    <View style={st.overlay}>
      <Animated.View style={[st.backdrop, {opacity: progress}]}>
        <TouchableOpacity style={st.fill} activeOpacity={1} onPress={onClose} />
      </Animated.View>

      <Animated.View style={[st.sheet, {transform: [{translateY}]}]}>
        {/* Header */}
        <View style={st.header}>
          {avatarUrl
            ? <Image source={{uri: avatarUrl}} style={st.avatar} />
            : <View style={st.avatar} />}
          <View style={{flex: 1}}>
            <Text style={st.name} numberOfLines={1}>{`${name} · ProjectProfile`}</Text>
            <Text style={st.sub}>{'Profile link'}</Text>
          </View>
          <TouchableOpacity onPress={onClose} hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
            <CloseIcon />
          </TouchableOpacity>
        </View>

        {/* Share targets */}
        <View style={st.targets}>
          {targets.map(t => (
            <TouchableOpacity key={t.label} style={st.target} onPress={t.onPress} activeOpacity={0.7}>
              <View style={st.tile}>{t.icon}</View>
              <Text style={st.targetLabel}>{t.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Copy link */}
        <TouchableOpacity
          style={st.copyRow}
          activeOpacity={0.7}
          onPress={() => { Clipboard.setString(link); onClose(); onCopied?.(); }}>
          <Text style={st.copyText}>{'Copy link'}</Text>
          <LinkIcon />
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

const st = StyleSheet.create({
  overlay:  {position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, elevation: 50, justifyContent: 'flex-end'},
  backdrop: {position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)'},
  fill:     {flex: 1},
  // #F2F2F7, radius 13 13 0 0, padding 16 16 34, gap 16
  sheet:    {alignSelf: 'stretch', paddingTop: 16, paddingHorizontal: 16, paddingBottom: 34, gap: 16, borderTopLeftRadius: 13, borderTopRightRadius: 13, backgroundColor: '#F2F2F7'},
  header:   {flexDirection: 'row', alignItems: 'center', gap: 10},
  avatar:   {width: 38, height: 38, borderRadius: 19, backgroundColor: 'lightgray'},
  // Heading/H5 · Caption
  name:     {fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500', color: NAVY},
  sub:      {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: '#7C86A1'},
  targets:  {flexDirection: 'row', gap: 22},
  target:   {alignItems: 'center', gap: 6},
  // 60px white tile, radius 14
  tile:     {width: 60, height: 60, borderRadius: 14, backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center'},
  targetLabel: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: NAVY},
  copyRow:  {alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#FFF'},
  copyText: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: NAVY},
});

export default ShareProfileSheet;
