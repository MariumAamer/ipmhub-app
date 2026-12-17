/* eslint-disable prettier/prettier */
/**
 * ContactOptionsCard — Help & Support contact block under the FAQs.
 * Figma: "02 - IPM Mobile App - Android" → Help & Support (node 4526-34324).
 *
 * One card with three expandable rows (any number can be open at once, as
 * in the prototype; Enquiry form starts open):
 *   Call us       — "Ireland & UK Support"  → one light-blue pill per number
 *                   (flag + "tel: +353 1 661 4677"), tap to call
 *   Email us      — support email address   → Send Email button (mailto:)
 *   Enquiry form  — "Tell us how we can support you." → Submit Enquiry
 *                   (opens SubmitEnquiryScreen)
 * Phones and email come from GET /custom/v1/support (contacts.phones[] /
 * contacts.email), with FALLBACK_CONTACTS until it loads.
 *
 * Figma specs (Marium, 2026-12-16):
 *   - Card: column, background #FFF
 *   - Row header: padding 14/16, gap 12, centred
 *   - Icon circle: 40×40, padding 9.333, radius full, #CAE1F0; icons are the
 *     exported call (21.333px) / email (22px) / form (16×20) SVGs in #46B1E4
 *   - Title: Heading/H4 — Runda 14/500, #192546
 *   - Subtitle: Body/Body S — Runda 12/400, line-height 16, #8F9098
 *   - Chevron: exported 12×12 masked arrow, #7C86A1 (rotated when open)
 *   - Button: height 36, padding 12/16, gap 8, radius 5, #46B0E3
 *   - Chevron up (open): separate exported masked arrow, same #7C86A1
 *   - Phone pill: padding 8/16, gap 10, radius 100, #E9F6FE, stretch
 *   - Flag: 30×15 (2:1) image — drawn as SVG for IE / GB, emoji otherwise
 *   - Number: Body/Body M — Runda 14/400, line-height 18, #192647
 *   - Open content: directly under the header, 16px bottom padding
 *     (card auto-layout padding-bottom 16)
 *   - Card corner radius: 12 (Contact Banner component)
 * Not in the specs (taken from the prototype screenshot): card border
 * colour, row dividers, the gap between the two pills (10).
 *
 * If the phone can't open tel:/mailto: (iPad, no mail app set up) the
 * number/address is shown in an alert instead of the tap doing nothing.
 */
import React, {useState} from 'react';
import {View, Text, TouchableOpacity, StyleSheet, Linking, Alert, LayoutAnimation} from 'react-native';
import Svg, {Path, Mask, G, Rect, ClipPath, Defs} from 'react-native-svg';
import {SupportPhone} from '../api/supportEnquiryApi';

const C = {
  navy: '#192546',
  sub: '#8F9098',
  blue: '#46B0E3',
  iconBlue: '#46B1E4',
  iconBg: '#CAE1F0',
  chevron: '#7C86A1',
  pillBg: '#E9F6FE',
  phoneText: '#192647',
  border: '#E8E9F1',
  white: '#FFFFFF',
};

type Key = 'call' | 'email' | 'enquiry';

// ISO-2 country code → flag emoji ("IE" → 🇮🇪), used only for countries
// without an SVG flag below.
const emojiFlag = (iso: string) =>
  /^[A-Za-z]{2}$/.test(iso || '')
    ? iso.toUpperCase().replace(/./g, ch => String.fromCodePoint(127397 + ch.charCodeAt(0)))
    : '';

// Figma flag: 30×15 (2:1) rectangle image. IE + GB drawn as SVG at that size.
const IrelandFlag = () => (
  <Svg width={30} height={15} viewBox="0 0 3 1.5">
    <Rect x={0} y={0} width={1} height={1.5} fill="#169B62" />
    <Rect x={1} y={0} width={1} height={1.5} fill="#FFFFFF" />
    <Rect x={2} y={0} width={1} height={1.5} fill="#FF883E" />
  </Svg>
);

const UKFlag = () => (
  <Svg width={30} height={15} viewBox="0 0 60 30">
    <Defs>
      <ClipPath id="ukFlagFrame"><Path d="M0,0 v30 h60 v-30 z" /></ClipPath>
      <ClipPath id="ukFlagSaltire"><Path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" /></ClipPath>
    </Defs>
    <G clipPath="url(#ukFlagFrame)">
      <Path d="M0,0 v30 h60 v-30 z" fill="#012169" />
      <Path d="M0,0 L60,30 M60,0 L0,30" stroke="#FFFFFF" strokeWidth={6} />
      <Path d="M0,0 L60,30 M60,0 L0,30" clipPath="url(#ukFlagSaltire)" stroke="#C8102E" strokeWidth={4} />
      <Path d="M30,0 v30 M0,15 h60" stroke="#FFFFFF" strokeWidth={10} />
      <Path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth={6} />
    </G>
  </Svg>
);

const Flag = ({iso}: {iso: string}) => {
  const code = (iso || '').toUpperCase();
  if (code === 'IE') return <IrelandFlag />;
  if (code === 'GB' || code === 'UK') return <UKFlag />;
  const e = emojiFlag(code);
  return e ? <View style={st.flagBox}><Text style={st.flagEmoji}>{e}</Text></View> : null;
};

// ─── Figma-exported icons ────────────────────────────────────────────────────
const CallIcon = () => (
  <Svg width={21.333} height={21.333} viewBox="0 0 22 22" fill="none">
    <Path
      d="M18.5692 9.15871C18.6813 8.40289 18.6435 7.63239 18.458 6.89115C18.2043 5.87835 17.6796 4.95374 16.9403 4.21649C16.2031 3.47699 15.2785 2.95214 14.2656 2.69826C13.5243 2.51294 12.7538 2.47534 11.998 2.5876M15.1958 8.80182C15.258 8.3893 15.2223 7.96795 15.0916 7.57176C14.961 7.17556 14.7391 6.81561 14.4438 6.52093C14.1491 6.22564 13.7892 6.00374 13.393 5.87311C12.9968 5.74249 12.5755 5.7068 12.1629 5.76893"
      strokeWidth={1.77778}
      strokeLinecap="round"
      strokeLinejoin="round"
      stroke={C.iconBlue}
    />
    <Path
      d="M6.38883 3.9082C6.54739 3.90828 6.70303 3.95077 6.83963 4.03127C6.97624 4.11176 7.08882 4.22732 7.16572 4.36598L8.25328 6.3242C8.32345 6.45058 8.36174 6.59215 8.36484 6.73667C8.36794 6.88118 8.33575 7.02427 8.27105 7.15354L7.2235 9.2482C7.2235 9.2482 7.52705 10.8091 8.79728 12.0793C10.0679 13.3495 11.6235 13.6482 11.6235 13.6482L13.7177 12.6006C13.8471 12.5359 13.9903 12.5038 14.1349 12.507C14.2795 12.5101 14.4211 12.5486 14.5475 12.6189L16.5119 13.7109C16.6504 13.7879 16.7656 13.9006 16.8459 14.0372C16.9261 14.1738 16.9684 14.3293 16.9684 14.4878V16.7429C16.9684 17.8909 15.9017 18.7206 14.8137 18.3531C12.5791 17.5993 9.11061 16.1633 6.9115 13.9651C4.71328 11.7664 3.27772 8.29754 2.5235 6.06287C2.15639 4.97487 2.98572 3.9082 4.13417 3.9082H6.38883Z"
      fill={C.iconBlue}
      strokeWidth={1.77778}
      strokeLinejoin="round"
      stroke={C.iconBlue}
    />
  </Svg>
);

const MailIcon = () => (
  <Svg width={22} height={22} viewBox="0 0 22 22" fill="none">
    <Path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M19.5551 6.09789L10.6662 11.2312L1.77734 6.09789V6.00011C1.77852 5.35216 2.03643 4.73109 2.4946 4.27292C2.95277 3.81476 3.57384 3.55684 4.22179 3.55566H17.1107C17.7586 3.55684 18.3797 3.81476 18.8379 4.27292C19.296 4.73109 19.5539 5.35216 19.5551 6.00011V6.09789ZM1.77734 7.63566L10.6662 12.769V12.7734L19.5551 7.64011V15.329C19.5539 15.9769 19.296 16.598 18.8379 17.0562C18.3797 17.5144 17.7586 17.7723 17.1107 17.7734H4.22179C3.57384 17.7723 2.95277 17.5144 2.4946 17.0562C2.03643 16.598 1.77852 15.9769 1.77734 15.329V7.63566Z"
      fill={C.iconBlue}
    />
  </Svg>
);

const FormIcon = () => (
  <Svg width={16} height={20} viewBox="0 0 16 20" fill="none">
    <Path
      d="M7.82222 0H2.07778C1.52672 0 0.998226 0.218908 0.608567 0.608567C0.218908 0.998226 0 1.52672 0 2.07778V17.4778C0 18.0288 0.218908 18.5573 0.608567 18.947C0.998226 19.3366 1.52672 19.5556 2.07778 19.5556H13.5667C14.1177 19.5556 14.6462 19.3366 15.0359 18.947C15.4255 18.5573 15.6444 18.0288 15.6444 17.4778V7.82222H9.9C9.34894 7.82222 8.82045 7.60331 8.43079 7.21365C8.04113 6.824 7.82222 6.29551 7.82222 5.74444V0ZM15.4616 6.6C15.358 6.37035 15.2139 6.1612 15.0363 5.98253L9.66142 0.608667C9.48279 0.430859 9.27364 0.286623 9.04396 0.182844V5.74444C9.04396 6.21671 9.42725 6.6 9.89951 6.6H15.4616Z"
      fill={C.iconBlue}
    />
  </Svg>
);

// Masked down-arrow, exactly as exported (mask shape + #7C86A1 fill rect).
const ChevronIcon = ({id}: {id: string}) => (
  <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
    <Mask id={id} maskUnits="userSpaceOnUse" x={0} y={2} width={12} height={8}>
      <Path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M11.5303 2.72593C11.2374 2.42491 10.7626 2.42491 10.4697 2.72593L6.00013 7.31976L1.53057 2.72593C1.23768 2.42491 0.762819 2.42491 0.469933 2.72593C0.177046 3.02696 0.177046 3.51503 0.469933 3.81606L6.00013 9.5L11.5303 3.81606C11.8232 3.51503 11.8232 3.02696 11.5303 2.72593Z"
        fill="#FFFFFF"
      />
    </Mask>
    <G mask={`url(#${id})`}>
      <Rect y={-0.000976562} width={11.9997} height={11.9997} fill={C.chevron} />
    </G>
  </Svg>
);

// Up arrow for an open row — exported separately in Figma (not a rotation).
const ChevronUpIcon = ({id}: {id: string}) => (
  <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
    <Mask id={id} maskUnits="userSpaceOnUse" x={0} y={2} width={12} height={8}>
      <Path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M11.5303 9.27407C11.2374 9.57509 10.7626 9.57509 10.4697 9.27407L6.00013 4.68024L1.53057 9.27407C1.23768 9.57509 0.762819 9.57509 0.469933 9.27407C0.177046 8.97304 0.177046 8.48497 0.469933 8.18394L6.00013 2.5L11.5303 8.18394C11.8232 8.48497 11.8232 8.97304 11.5303 9.27407Z"
        fill="#FFFFFF"
      />
    </Mask>
    <G mask={`url(#${id})`}>
      <Rect width={11.9997} height={11.9997} fill={C.chevron} />
    </G>
  </Svg>
);

// ─── Row ─────────────────────────────────────────────────────────────────────
const Row = ({
  id, Icon, title, subtitle, open, onToggle, children, last,
}: {
  id: Key; Icon: () => React.JSX.Element; title: string; subtitle: string; open: boolean;
  onToggle: () => void; children: React.ReactNode; last?: boolean;
}) => (
  <View style={[st.row, !last && st.rowDivider]}>
    <TouchableOpacity
      style={st.rowHead}
      onPress={onToggle}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityState={{expanded: open}}
      accessibilityLabel={`${title}. ${subtitle}`}>
      <View style={st.iconCircle}><Icon /></View>
      <View style={st.rowText}>
        <Text style={st.title}>{title}</Text>
        <Text style={st.subtitle} numberOfLines={1}>{subtitle}</Text>
      </View>
      {open
        ? <ChevronUpIcon id={`contactChevronUpMask_${id}`} />
        : <ChevronIcon id={`contactChevronMask_${id}`} />}
    </TouchableOpacity>
    {open && <View style={st.rowBody}>{children}</View>}
  </View>
);

const ActionButton = ({label, onPress}: {label: string; onPress: () => void}) => (
  <View style={st.buttonRow}>
    <TouchableOpacity style={st.button} onPress={onPress} activeOpacity={0.85}>
      <Text style={st.buttonText}>{label}</Text>
    </TouchableOpacity>
  </View>
);

// ─── Card ────────────────────────────────────────────────────────────────────
const ContactOptionsCard = ({phones, email, onEnquiry}: {
  phones: SupportPhone[]; email: string; onEnquiry: () => void;
}) => {
  const [open, setOpen] = useState<Record<Key, boolean>>({call: false, email: false, enquiry: true});

  const toggle = (k: Key) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpen(o => ({...o, [k]: !o[k]}));
  };

  const openOrShow = (href: string, title: string, shown: string) => {
    Linking.openURL(href).catch(() => Alert.alert(title, shown));
  };

  return (
    <View style={st.card}>
      <Row
        id="call"
        Icon={CallIcon}
        title="Call Us"
        subtitle={`${phones.map(p => p.label).join(' & ')} Support`}
        open={open.call}
        onToggle={() => toggle('call')}>
        {phones.map(p => (
          <TouchableOpacity
            key={p.tel}
            style={st.phonePill}
            onPress={() => openOrShow(p.tel, `Call ${p.label}`, p.number)}
            activeOpacity={0.7}
            accessibilityRole="link"
            accessibilityLabel={`Call ${p.label}, ${p.number}`}>
            <Flag iso={p.country} />
            <Text style={st.phoneText}>{`tel: ${p.number}`}</Text>
          </TouchableOpacity>
        ))}
      </Row>
      <Row
        id="email"
        Icon={MailIcon}
        title="Email us"
        subtitle={email}
        open={open.email}
        onToggle={() => toggle('email')}>
        <ActionButton label="Send Email" onPress={() => openOrShow(`mailto:${email}`, 'Email us', email)} />
      </Row>
      <Row
        id="enquiry"
        Icon={FormIcon}
        title="Enquiry form"
        subtitle="Tell us how we can support you."
        open={open.enquiry}
        onToggle={() => toggle('enquiry')}
        last>
        <ActionButton label="Submit Enquiry" onPress={onEnquiry} />
      </Row>
    </View>
  );
};

const st = StyleSheet.create({
  // Figma: column, align-items flex-start, align-self stretch, #FFF.
  // Radius 12 per Figma (Contact Banner). Border colour from the screenshot (not in the specs).
  card: {
    flexDirection: 'column', alignSelf: 'stretch', backgroundColor: C.white,
    borderWidth: 1, borderColor: C.border, borderRadius: 12, overflow: 'hidden',
  },
  row: {alignSelf: 'stretch'},
  rowDivider: {borderBottomWidth: 1, borderBottomColor: C.border},
  // Figma: padding 14/16, gap 12, align-items center, align-self stretch
  rowHead: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch',
    paddingVertical: 14, paddingHorizontal: 16, gap: 12,
  },
  // Figma: 40×40, padding 9.333, radius 444.444 (full), #CAE1F0
  iconCircle: {
    width: 40, height: 40, padding: 9.333, borderRadius: 20, backgroundColor: C.iconBg,
    alignItems: 'center', justifyContent: 'center',
  },
  rowText: {flex: 1},
  // Heading/H4 — Runda 14/500, #192546
  title: {color: C.navy, fontFamily: 'Runda-Medium', fontSize: 14, fontWeight: '500'},
  // Body/Body S — Runda 12/400, lh 16, #8F9098
  subtitle: {color: C.sub, fontFamily: 'Runda-Normal', fontSize: 12, fontWeight: '400', lineHeight: 16},

  // Open content sits right under the header (its 14 bottom padding is the
  // gap, as in the Call Us screenshot), 16 bottom padding, 10 between items.
  rowBody: {paddingHorizontal: 16, paddingTop: 0, paddingBottom: 16, gap: 10},

  // Figma: height 36, padding 12/16, gap 8, flex 1 0 0, radius 5, #46B0E3
  buttonRow: {flexDirection: 'row'},
  button: {
    flex: 1, height: 36, paddingVertical: 12, paddingHorizontal: 16, gap: 8,
    borderRadius: 5, backgroundColor: C.blue,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
  },
  buttonText: {color: C.white, fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},

  // Figma: padding 8/16, gap 10, radius 100, #E9F6FE, align-self stretch
  phonePill: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', gap: 10,
    paddingVertical: 8, paddingHorizontal: 16, borderRadius: 100, backgroundColor: C.pillBg,
  },
  // Emoji fallback in the same 30×15 box as the SVG flags
  flagBox: {width: 30, height: 15, alignItems: 'center', justifyContent: 'center', overflow: 'hidden'},
  flagEmoji: {fontSize: 14, lineHeight: 16},
  // Body/Body M — Runda 14/400, lh 18, #192647
  phoneText: {color: C.phoneText, fontFamily: 'Runda-Normal', fontSize: 14, fontWeight: '400', lineHeight: 18},
});

export default ContactOptionsCard;
