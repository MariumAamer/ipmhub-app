/* eslint-disable prettier/prettier */
/**
 * Members filter sheet — Figma "Members – Filters" (2026-12-07).
 * One scrolling sheet, checkboxes only (several values per group):
 *
 *   PM Industry Group   4 shown → "Show all 15 groups"     industry[]
 *   Member Type         Mentor / Student / Author          memberType[]
 *   Membership          Silver Member / Gold Member        membership[]
 *   Country             7 shown, with flags → "Show all countries"   country[]
 *   Show Only           Has projects in PM Directory       hasProjects
 *
 * Sheet chrome, section headings, rows, dividers and the Apply / Clear All
 * footer reuse PMDirectoryFilterSheet's styles (same Figma family). Exact from
 * the Figma: Heading/H3 section titles, the 18×18 tickbox + its 16px tick, and
 * the Light-Blue Action/Action M "Show all" link.
 *
 * Options come from GET /custom/v1/members-directory/filters (industries,
 * countries, types, and plans once paid membership is live). Until that
 * loads, the local INDUSTRIES / WELCOME_INTRO_COUNTRIES lists are used.
 * Country takes several values (country[], Junaid 18 Dec), like Industry.
 * Membership is only shown when /filters returns plans.
 */
import React, {useEffect, useMemo, useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView, Platform, Dimensions} from 'react-native';
import Svg, {Path, Rect} from 'react-native-svg';
import {SafeAreaProvider, useSafeAreaInsets} from 'react-native-safe-area-context';
import {CloseIcon} from './forumStyleControls';
import {INDUSTRIES} from '../config/industries';
import {WELCOME_INTRO_COUNTRIES} from '../api/profileApi';
import {countryFlag} from '../api/feedApi';
import {flagEmoji} from '../api/pmDirectoryApi';
import {MEMBER_TYPE_OPTIONS, MemberFilters, MemberFilterOptions} from '../api/membersApi';

const NAVY = '#192546';
const DARK_BLUE = '#0C4D91';
const GREY = '#8F9098';
const LIGHT_BLUE = '#46B0E3';
const HAIRLINE = '#E8E9F1';

const INDUSTRY_INITIAL = 4;
const COUNTRY_INITIAL = 7;

// WELCOME_INTRO_COUNTRIES names that feedApi's COUNTRY_TO_ISO doesn't cover.
const EXTRA_ISO: Record<string, string> = {
  'Antigua & Deps': 'AG', 'Bosnia Herzegovina': 'BA', 'Burkina': 'BF', 'Cape Verde': 'CV',
  'Central African Rep': 'CF', 'Comoros': 'KM', 'Congo {Democratic Rep}': 'CD', 'Dominica': 'DM',
  'East Timor': 'TL', 'Equatorial Guinea': 'GQ', 'Eritrea': 'ER', 'Grenada': 'GD',
  'Guinea-Bissau': 'GW', 'Ivory Coast': 'CI', 'Kiribati': 'KI', 'Korea North': 'KP',
  'Korea South': 'KR', 'Macedonia': 'MK', 'Marshall Islands': 'MH', 'Micronesia': 'FM',
  'Myanmar {Burma}': 'MM', 'Nauru': 'NR', 'Palau': 'PW', 'Russian Federation': 'RU',
  'St Kitts & Nevis': 'KN', 'St Lucia': 'LC', 'Saint Vincent & the Grenadines': 'VC', 'Samoa': 'WS',
  'San Marino': 'SM', 'Sao Tome & Principe': 'ST', 'Seychelles': 'SC', 'Sierra Leone': 'SL',
  'Solomon Islands': 'SB', 'Suriname': 'SR', 'Swaziland': 'SZ', 'Tonga': 'TO',
  'Trinidad & Tobago': 'TT', 'Tuvalu': 'TV', 'Vanuatu': 'VU', 'Vatican City': 'VA',
};
const flagFor = (name: string): string => countryFlag(name) || flagEmoji(EXTRA_ISO[name] ?? '');

// ─── Tickbox — exact Figma (2026-12-07) ─────────────────────────────────────
// Off: 18×18, radius 2.531, 1.266 #8F9098 border.
const CheckboxOff = () => (
  <Svg width={18} height={18} viewBox="0 0 18 18" fill="none">
    <Rect x={0.632812} y={0.632812} width={16.7344} height={16.7344} rx={1.89844} strokeWidth={1.26562} stroke={GREY} />
  </Svg>
);

// On: same box filled Dark Blue with the Figma 16px tick (white) centred in it.
const CheckboxOn = () => (
  <Svg width={18} height={18} viewBox="0 0 18 18" fill="none">
    <Rect width={18} height={18} rx={2.53125} fill={DARK_BLUE} />
    <Path
      transform="translate(1 1)"
      d="M12.8338 3.93356C12.7427 3.84244 12.6313 3.79688 12.4997 3.79688C12.3681 3.79688 12.2567 3.84244 12.1656 3.93356L5.54335 10.5552L2.70336 7.73035C2.61223 7.63922 2.50086 7.59366 2.36924 7.59366C2.23762 7.59366 2.12624 7.63922 2.03512 7.73035C1.944 7.82147 1.89844 7.93284 1.89844 8.06446C1.89844 8.19608 1.944 8.30746 2.03512 8.39858L5.20924 11.5727C5.30036 11.6638 5.41173 11.7094 5.54335 11.7094C5.67498 11.7094 5.78635 11.6638 5.87747 11.5727L12.8338 4.60179C12.9249 4.51067 12.9705 4.3993 12.9705 4.26768C12.9705 4.13605 12.9249 4.02468 12.8338 3.93356Z"
      fill="#FFFFFF"
    />
  </Svg>
);

// ─── Pieces ─────────────────────────────────────────────────────────────────
const BottomInset = () => {
  const insets = useSafeAreaInsets();
  return <View style={{height: Platform.OS === 'ios' ? insets.bottom : 0}} />;
};

const CheckRow = ({label, flag, selected, onPress}: {label: string; flag?: string; selected: boolean; onPress: () => void}) => (
  <TouchableOpacity style={st.row} activeOpacity={0.7} onPress={onPress}>
    {selected ? <CheckboxOn /> : <CheckboxOff />}
    {flag ? (
      <View style={st.flagBox}>
        <Text style={st.flagEmoji}>{flag}</Text>
      </View>
    ) : null}
    <Text style={st.rowLabel} numberOfLines={1}>{label}</Text>
  </TouchableOpacity>
);

type Opt = {id: string; label: string; flag?: string};

const CheckSection = ({
  title,
  options,
  selected,
  onToggle,
  initial,
  showAllLabel,
}: {
  title: string;
  options: Opt[];
  selected: string[];
  onToggle: (id: string) => void;
  initial?: number;
  showAllLabel?: string;
}) => {
  const [expanded, setExpanded] = useState(false);
  const collapsible = !!initial && options.length > initial;
  // Keep ticked options visible when collapsed, so a choice never "disappears".
  const visible = !collapsible || expanded
    ? options
    : options.filter((o, i) => i < initial! || selected.includes(o.id));
  return (
    <View style={st.section}>
      <Text style={st.sectionTitle}>{title}</Text>
      {visible.map(o => (
        <CheckRow key={o.id} label={o.label} flag={o.flag} selected={selected.includes(o.id)} onPress={() => onToggle(o.id)} />
      ))}
      {collapsible && (
        <TouchableOpacity onPress={() => setExpanded(e => !e)} hitSlop={{top: 4, bottom: 4}}>
          <Text style={st.showAll}>{expanded ? 'Show less' : showAllLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

// ─── Sheet ──────────────────────────────────────────────────────────────────
type ListKey = 'industry' | 'memberType' | 'membership' | 'country';

export const MembersFilterSheet = ({
  visible,
  options,
  value,
  onApply,
  onClose,
}: {
  visible: boolean;
  options?: MemberFilterOptions | null;
  value: MemberFilters;
  onApply: (v: MemberFilters) => void;
  onClose: () => void;
}) => {
  const [draft, setDraft] = useState<MemberFilters>(value);
  useEffect(() => {
    if (visible) setDraft(value);
  }, [visible, value]);

  // The server filters by name, so option ids are the names themselves.
  const industryOpts = useMemo<Opt[]>(
    () =>
      (options?.industries?.length ? options.industries : INDUSTRIES.map(i => i.label)).map(n => ({id: n, label: n})),
    [options],
  );
  const countryOpts = useMemo<Opt[]>(
    () =>
      (options?.countries?.length ? options.countries : WELCOME_INTRO_COUNTRIES).map(c => ({
        id: c,
        label: c,
        flag: flagFor(c),
      })),
    [options],
  );
  const typeOpts = options?.types?.length ? options.types : MEMBER_TYPE_OPTIONS;
  const planOpts = options?.plans ?? [];

  const toggle = (key: ListKey, id: string) =>
    setDraft(p => {
      const cur = (p[key] as string[] | undefined) ?? [];
      const arr = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id];
      const next: MemberFilters = {...p};
      if (arr.length) (next as any)[key] = arr;
      else delete next[key];
      return next;
    });

  const toggleProjects = () =>
    setDraft(p => {
      const next: MemberFilters = {...p};
      if (next.hasProjects) delete next.hasProjects;
      else next.hasProjects = true;
      return next;
    });

  const apply = () => {
    onApply(draft);
    onClose();
  };

  if (!visible) return null;

  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
      <SafeAreaProvider>
        <View style={st.overlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
          <View style={st.sheet}>
            <View style={st.header}>
              <Text style={st.headerTitle}>{'Filters'}</Text>
              <TouchableOpacity onPress={onClose} style={st.closeBtn} hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                <CloseIcon />
              </TouchableOpacity>
            </View>

            <ScrollView style={st.body} contentContainerStyle={st.bodyContent} showsVerticalScrollIndicator={false}>
              <CheckSection
                title="PM Industry Group"
                options={industryOpts}
                selected={draft.industry ?? []}
                onToggle={id => toggle('industry', id)}
                initial={INDUSTRY_INITIAL}
                showAllLabel={`Show all ${industryOpts.length} groups`}
              />
              <View style={st.divided}>
                <CheckSection
                  title="Member Type"
                  options={typeOpts}
                  selected={draft.memberType ?? []}
                  onToggle={id => toggle('memberType', id)}
                />
              </View>
              {/* Silver / Gold: shown once /filters returns plans (paid membership live). */}
              {planOpts.length > 0 && (
                <View style={st.divided}>
                  <CheckSection
                    title="Membership"
                    options={planOpts}
                    selected={draft.membership ?? []}
                    onToggle={id => toggle('membership', id)}
                  />
                </View>
              )}
              <View style={st.divided}>
                <CheckSection
                  title="Country"
                  options={countryOpts}
                  selected={draft.country ?? []}
                  onToggle={id => toggle('country', id)}
                  initial={COUNTRY_INITIAL}
                  showAllLabel="Show all countries"
                />
              </View>
              <View style={st.divided}>
                <View style={st.section}>
                  <Text style={st.sectionTitle}>{'Show Only'}</Text>
                  <CheckRow label="Has projects in PM Directory" selected={!!draft.hasProjects} onPress={toggleProjects} />
                </View>
              </View>
            </ScrollView>

            <View style={st.footer}>
              <TouchableOpacity style={st.applyBtn} activeOpacity={0.85} onPress={apply}>
                <Text style={st.applyText}>{'Apply Filters'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={st.clearBtn} onPress={() => setDraft({})}>
                <Text style={st.clearText}>{'Clear All'}</Text>
              </TouchableOpacity>
            </View>
            <BottomInset />
          </View>
        </View>
      </SafeAreaProvider>
    </Modal>
  );
};

// Same values as PMDirectoryFilterSheet. Row spacing uses margins, not `gap`
// (unreliable on Android/Hermes in this codebase).
const st = StyleSheet.create({
  overlay: {flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'flex-end'},
  sheet: {backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 34},
  header: {
    height: 56, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderBottomWidth: 1, borderBottomColor: HAIRLINE,
  },
  headerTitle: {color: DARK_BLUE, textAlign: 'center', fontFamily: 'Runda-Medium', fontSize: 16, lineHeight: 20, letterSpacing: 0.08},
  closeBtn: {position: 'absolute', right: 20, padding: 4},

  body: {maxHeight: Math.min(560, Math.round(Dimensions.get('window').height * 0.62))},
  bodyContent: {padding: 16},
  divided: {borderTopWidth: 1, borderTopColor: HAIRLINE, paddingTop: 16},
  section: {marginBottom: 16, alignSelf: 'stretch'},
  // Heading/H3 — Navy, Runda 16 / 500 / 20, 0.08 tracking
  sectionTitle: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 16, lineHeight: 20, letterSpacing: 0.08},

  row: {flexDirection: 'row', alignItems: 'center', paddingVertical: 8, marginTop: 4},
  flagBox: {width: 21, height: 14, marginLeft: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden'},
  flagEmoji: {fontSize: 13, lineHeight: 16, includeFontPadding: false},
  rowLabel: {flex: 1, marginLeft: 12, color: NAVY, fontFamily: 'Runda-Medium', fontSize: 14},
  // Action/Action M — Light Blue, 12 / 500
  showAll: {color: LIGHT_BLUE, fontFamily: 'Runda-Medium', fontSize: 12, marginTop: 4},

  footer: {paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: HAIRLINE},
  applyBtn: {
    marginTop: 12, height: 40, paddingVertical: 12, paddingHorizontal: 16, alignSelf: 'stretch',
    borderRadius: 50, alignItems: 'center', justifyContent: 'center', backgroundColor: DARK_BLUE,
  },
  applyText: {color: '#FFFFFF', fontFamily: 'Runda-Medium', fontSize: 12},
  clearBtn: {height: 40, paddingVertical: 12, paddingHorizontal: 16, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', marginTop: 4},
  clearText: {color: DARK_BLUE, fontFamily: 'Runda-Medium', fontSize: 12},
});

export default MembersFilterSheet;
