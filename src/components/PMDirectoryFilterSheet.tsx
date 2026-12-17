/* eslint-disable prettier/prettier */
/**
 * PMDirectory's filter sheet — Figma "PMDirectory – Filters" (2026-12-06).
 * One scrolling sheet with every filter, in the Figma's order:
 *
 *   Member         search · "All members" + one member (radio)   col[member]=<user id>
 *   Job title      search · checkboxes                            col[title][]
 *   Country        search · checkboxes with flags                 col[country][]
 *   Project name   search · "All projects" + one project (radio)  col[project]
 *   Description    "Contains…" text box                            col[desc]
 *   Role           search · "All roles" + one role (radio)        col[role]
 *   Year           "All years" + one year (radio), newest first   col[year]
 *   Created date   "All dates" + Last 7/30/90 days, This year     col[created]
 *   Organisation   search · "All" + one organisation (radio)      col[org]
 *   Project type   checkboxes                                     type[]
 *   Industry       checkboxes                                     industry[]
 *   Approach       "All" + one approach (radio)                   col[approach]
 *   Budget/size    checkboxes                                     budget[]
 *
 * Every option list comes from the directory's facets=1 response (members,
 * titles, countries, projects, roles, years, orgs, types, industries,
 * approaches, budgets) and `created_ranges`. Radio sections are single-value
 * on the server; checkbox sections take several values (OR'd).
 * Created date counts come from `created_range_counts` (2026-12-08).
 * Project name still has no counts (facets.projects is a list of names).
 *
 * Sheet: 390 wide, 20px top radius, 34px bottom padding; option rows 8px
 * vertical padding / 12px gap; section headings Heading/H3 navy; the sheet's
 * own title uses the same H3 scale in IPM Dark Blue (see forumStyleControls'
 * sheetTitle). Sections are separated by a hairline, as in the Figma.
 * Search boxes, radios and the selected-checkbox tick are matched to the
 * screenshots — no exact specs yet.
 *
 * A dedicated component rather than a change to forumStyleControls.tsx: none
 * of that file's sheets support checkboxes, radios, flags, search or per-
 * section "Show all", and Forums/Courses depend on it as-is.
 */
import React, {useEffect, useMemo, useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView, Platform, TextInput, Dimensions} from 'react-native';
import Svg, {Path, Rect, Circle} from 'react-native-svg';
import {SafeAreaProvider, useSafeAreaInsets} from 'react-native-safe-area-context';
import {CloseIcon} from './forumStyleControls';
import {PMFacets, PMFilters, flagEmoji} from '../api/pmDirectoryApi';

const NAVY = '#192546';
const DARK_BLUE = '#0C4D91';
const GREY = '#8F9098';
const LIGHT_BLUE = '#46B0E3';
const HAIRLINE = '#E8E9F1';
const INPUT_BORDER = '#C5C6CC';

const SHOW_INITIAL = 5;

// ─── Icons ──────────────────────────────────────────────────────────────────
const CheckboxOff = () => (
  <Svg width={18} height={18} viewBox="0 0 18 18" fill="none">
    <Rect x={0.5625} y={0.5625} width={16.875} height={16.875} rx={1.6875} stroke={GREY} strokeWidth={1.125} />
  </Svg>
);

// Selected — exact Figma (2026-12-07): Dark Blue box, radius 2.25, with the
// white 13.5px tick centred (an alpha mask over a white rect in Figma, drawn
// here as the tick shape itself).
const CheckboxOn = () => (
  <Svg width={18} height={18} viewBox="0 0 18 18" fill="none">
    <Rect width={18} height={18} rx={2.25} fill={DARK_BLUE} />
    <Path
      transform="translate(2.25 2.25)"
      d="M11.4078 3.4965C11.3268 3.4155 11.2278 3.375 11.1108 3.375C10.9938 3.375 10.8948 3.4155 10.8139 3.4965L4.92742 9.38236L2.40298 6.87142C2.32199 6.79042 2.22299 6.74992 2.10599 6.74992C1.98899 6.74992 1.89 6.79042 1.809 6.87142C1.728 6.95242 1.6875 7.05141 1.6875 7.16841C1.6875 7.28541 1.728 7.38441 1.809 7.4654L4.63043 10.2868C4.71143 10.3678 4.81043 10.4083 4.92742 10.4083C5.04442 10.4083 5.14342 10.3678 5.22442 10.2868L11.4078 4.09048C11.4888 4.00949 11.5293 3.91049 11.5293 3.79349C11.5293 3.67649 11.4888 3.5775 11.4078 3.4965Z"
      fill="#FFFFFF"
    />
  </Svg>
);

// Radio — exact Figma (2026-12-06): 20×20, ring r 9.479 / 1.042 stroke.
// Unselected: #8F9098 ring. Selected: Dark Blue ring + r 4.861 dot.
const RadioOff = () => (
  <Svg width={20} height={20} viewBox="0 0 20 20" fill="none">
    <Circle cx={10} cy={10} r={9.47917} stroke={GREY} strokeWidth={1.04167} />
  </Svg>
);
const RadioOn = () => (
  <Svg width={20} height={20} viewBox="0 0 20 20" fill="none">
    <Circle cx={10} cy={10} r={9.47917} stroke={DARK_BLUE} strokeWidth={1.04167} />
    <Circle cx={9.99978} cy={10} r={4.86111} fill={DARK_BLUE} />
  </Svg>
);

// Section search icon — exact Figma path (16px, #8F9098; an alpha mask over a
// grey rect in Figma, drawn here as the shape itself).
const SearchGlass = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M6.42765 0.333374C3.06482 0.333374 0.333984 3.03777 0.333984 6.3796C0.333984 9.72143 3.06482 12.4258 6.42765 12.4258C7.6814 12.4258 8.84764 12.0498 9.81693 11.405L13.7923 15.3477C14.2213 15.7731 14.9156 15.7731 15.3445 15.3477C15.7749 14.9207 15.7749 14.2274 15.3445 13.8005L11.3945 9.88316C12.1038 8.89491 12.5213 7.68535 12.5213 6.3796C12.5213 3.03777 9.79049 0.333374 6.42765 0.333374ZM2.53182 6.3796C2.53182 4.24982 4.27344 2.5186 6.42765 2.5186C8.58187 2.5186 10.3235 4.24982 10.3235 6.3796C10.3235 8.50938 8.58187 10.2406 6.42765 10.2406C4.27344 10.2406 2.53182 8.50938 2.53182 6.3796Z"
      fill={GREY}
    />
  </Svg>
);

// ─── Pieces ─────────────────────────────────────────────────────────────────
const BottomInset = () => {
  const insets = useSafeAreaInsets();
  return <View style={{height: Platform.OS === 'ios' ? insets.bottom : 0}} />;
};

const OptionRow = ({
  label,
  flag,
  count,
  selected,
  radio,
  onPress,
}: {
  label: string;
  flag?: string;
  count?: number | null;
  selected: boolean;
  radio?: boolean;
  onPress: () => void;
}) => (
  <TouchableOpacity style={st.row} activeOpacity={0.7} onPress={onPress}>
    {radio ? (selected ? <RadioOn /> : <RadioOff />) : selected ? <CheckboxOn /> : <CheckboxOff />}
    {flag ? (
      <View style={st.flagBox}>
        <Text style={st.flagEmoji}>{flag}</Text>
      </View>
    ) : null}
    <Text style={st.rowLabel} numberOfLines={1}>{label}</Text>
    {count != null ? <Text style={st.rowCount}>{count}</Text> : null}
  </TouchableOpacity>
);

const SearchBox = ({value, onChange, placeholder}: {value: string; onChange: (v: string) => void; placeholder: string}) => (
  <View style={st.search}>
    <SearchGlass />
    <TextInput
      style={st.searchInput}
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={GREY}
      autoCorrect={false}
      autoCapitalize="none"
      returnKeyType="search"
    />
  </View>
);

type Opt = {key: string; label: string; count?: number; flag?: string};

type SectionDef =
  | {
      kind: 'radio';
      filter: 'member' | 'project' | 'role' | 'year' | 'created' | 'org' | 'approach';
      title: string;
      options: Opt[];
      allLabel: string;
      search?: string;
    }
  | {
      kind: 'check';
      filter: 'title' | 'country' | 'type' | 'industry' | 'budget';
      title: string;
      options: Opt[];
      search?: string;
    }
  | {kind: 'text'; filter: 'desc'; title: string; placeholder: string};

const ListSection = ({
  def,
  draft,
  totalProjects,
  onRadio,
  onToggle,
}: {
  def: Extract<SectionDef, {kind: 'radio' | 'check'}>;
  draft: PMFilters;
  totalProjects: number;
  onRadio: (filter: string, value: string) => void;
  onToggle: (filter: string, value: string) => void;
}) => {
  const [expanded, setExpanded] = useState(false);
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const radioSel = def.kind === 'radio' ? (draft[def.filter] as string | undefined) ?? '' : '';
  const checkSel = def.kind === 'check' ? (draft[def.filter] as string[] | undefined) ?? [] : [];
  // Hide options with no projects (count 0), e.g. industries no project uses
  // yet; they come back as soon as the server counts one. An option that is
  // already selected (e.g. from a saved view) stays so it can be unticked.
  const live = def.options.filter(
    o => o.count == null || o.count > 0 || (def.kind === 'radio' ? radioSel === o.key : checkSel.includes(o.key)),
  );
  const matches = needle ? live.filter(o => o.label.toLowerCase().includes(needle)) : live;
  const visible = expanded || needle ? matches : matches.slice(0, SHOW_INITIAL);
  const hasMore = matches.length > SHOW_INITIAL;

  if (!live.length) return null;

  const radioValue = def.kind === 'radio' ? (draft[def.filter] as string | undefined) ?? '' : '';
  const checked = def.kind === 'check' ? (draft[def.filter] as string[] | undefined) ?? [] : [];

  return (
    <View style={st.section}>
      <Text style={st.sectionTitle}>{def.title}</Text>
      {def.search ? (
        <View style={st.searchWrap}>
          <SearchBox value={q} onChange={setQ} placeholder={def.search} />
        </View>
      ) : null}
      {def.kind === 'radio' && !needle ? (
        <OptionRow label={def.allLabel} count={totalProjects || null} radio selected={!radioValue} onPress={() => onRadio(def.filter, '')} />
      ) : null}
      {visible.map(o => (
        <OptionRow
          key={o.key}
          label={o.label}
          count={o.count}
          flag={o.flag}
          radio={def.kind === 'radio'}
          selected={def.kind === 'radio' ? radioValue === o.key : checked.includes(o.key)}
          onPress={() => (def.kind === 'radio' ? onRadio(def.filter, o.key) : onToggle(def.filter, o.key))}
        />
      ))}
      {needle && matches.length === 0 ? <Text style={st.noMatch}>{'No matches'}</Text> : null}
      {!needle && hasMore && (
        <TouchableOpacity onPress={() => setExpanded(e => !e)} hitSlop={{top: 4, bottom: 4}}>
          <Text style={st.showAll}>{expanded ? 'Show less' : `Show all (${matches.length})`}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

// ─── Sheet ──────────────────────────────────────────────────────────────────
const opts = (list: {name: string; count: number}[] = []): Opt[] =>
  list.map(o => ({key: o.name, label: o.name, count: o.count}));

export const PMDirectoryFilterSheet = ({
  visible,
  facets,
  totalProjects,
  value,
  onApply,
  onClose,
}: {
  visible: boolean;
  facets: PMFacets | null;
  /** Count next to the "All …" rows — every project in the directory. */
  totalProjects: number;
  value: PMFilters;
  onApply: (v: PMFilters) => void;
  onClose: () => void;
}) => {
  const [draft, setDraft] = useState<PMFilters>(value);
  useEffect(() => {
    if (visible) setDraft(value);
  }, [visible, value]);

  const sections = useMemo<SectionDef[]>(() => {
    const f = facets;
    const years = [...(f?.years ?? [])].sort((a, b) => Number(b.name) - Number(a.name)); // newest first
    return [
      {kind: 'radio', filter: 'member', title: 'Member', allLabel: 'All members', search: 'Search members...',
        options: (f?.members ?? []).map(m => ({key: String(m.id), label: m.name, count: m.count}))},
      {kind: 'check', filter: 'title', title: 'Job title', search: 'Search job titles...', options: opts(f?.titles)},
      {kind: 'check', filter: 'country', title: 'Country', search: 'Search countries...',
        options: (f?.countries ?? []).map(o => ({key: o.name, label: o.name, count: o.count, flag: flagEmoji(o.cc)}))},
      {kind: 'radio', filter: 'project', title: 'Project name', allLabel: 'All projects', search: 'Search projects...',
        options: (f?.projects ?? []).map(name => ({key: name, label: name}))},
      {kind: 'text', filter: 'desc', title: 'Description', placeholder: 'Contains...'},
      {kind: 'radio', filter: 'role', title: 'Role', allLabel: 'All roles', search: 'Search roles...', options: opts(f?.roles)},
      {kind: 'radio', filter: 'year', title: 'Year', allLabel: 'All years', options: opts(years)},
      {kind: 'radio', filter: 'created', title: 'Created date', allLabel: 'All dates',
        options: (f?.createdRanges ?? []).map(r => ({key: r.id, label: r.label, count: r.count}))},
      {kind: 'radio', filter: 'org', title: 'Organisation', allLabel: 'All', search: 'Search organisations...', options: opts(f?.orgs)},
      {kind: 'check', filter: 'type', title: 'Project type', options: opts(f?.types)},
      {kind: 'check', filter: 'industry', title: 'Industry', options: opts(f?.industries)},
      {kind: 'radio', filter: 'approach', title: 'Approach', allLabel: 'All', options: opts(f?.approaches)},
      {kind: 'check', filter: 'budget', title: 'Budget/size', options: opts(f?.budgets)},
    ];
  }, [facets]);

  const setRadio = (filter: string, v: string) =>
    setDraft(p => {
      const next: Record<string, unknown> = {...p};
      if (v) next[filter] = v;
      else delete next[filter];
      return next as PMFilters;
    });

  const toggle = (filter: string, v: string) =>
    setDraft(p => {
      const next: Record<string, unknown> = {...p};
      const cur = (next[filter] as string[] | undefined) ?? [];
      const arr = cur.includes(v) ? cur.filter(x => x !== v) : [...cur, v];
      if (arr.length) next[filter] = arr;
      else delete next[filter];
      return next as PMFilters;
    });

  const setText = (v: string) =>
    setDraft(p => {
      const next: PMFilters = {...p};
      if (v) next.desc = v;
      else delete next.desc;
      return next;
    });

  const apply = () => {
    const out: PMFilters = {...draft};
    if (out.desc) out.desc = out.desc.trim();
    if (!out.desc) delete out.desc;
    onApply(out);
    onClose();
  };

  if (!visible) return null;

  // Only sections that have something to show, so the dividers line up.
  const shown = sections.filter(d => d.kind === 'text' || d.options.length > 0);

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

            <ScrollView
              style={st.body}
              contentContainerStyle={st.bodyContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled">
              {shown.map((def, i) => (
                <View key={def.filter} style={i > 0 && st.divided}>
                  {def.kind === 'text' ? (
                    <View style={st.section}>
                      <Text style={st.sectionTitle}>{def.title}</Text>
                      <TextInput
                        style={[st.textBox, st.mt12]}
                        value={draft.desc ?? ''}
                        onChangeText={setText}
                        placeholder={def.placeholder}
                        placeholderTextColor={GREY}
                        autoCorrect={false}
                        returnKeyType="done"
                      />
                    </View>
                  ) : (
                    <ListSection def={def} draft={draft} totalProjects={totalProjects} onRadio={setRadio} onToggle={toggle} />
                  )}
                </View>
              ))}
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

const st = StyleSheet.create({
  overlay: {flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'flex-end'},
  sheet: {backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 34},
  // Full-width hairline under the title (Figma).
  header: {
    height: 56, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderBottomWidth: 1, borderBottomColor: HAIRLINE,
  },
  headerTitle: {color: DARK_BLUE, textAlign: 'center', fontFamily: 'Runda-Medium', fontSize: 16, lineHeight: 20, letterSpacing: 0.08},
  closeBtn: {position: 'absolute', right: 20, padding: 4},

  // Scrolling body — exact Figma (2026-12-06): 560 tall, padding 16, 16
  // between sections (a hairline sits in that gap). Capped to the screen on
  // small phones.
  body: {maxHeight: Math.min(560, Math.round(Dimensions.get('window').height * 0.62))},
  bodyContent: {padding: 16},
  divided: {borderTopWidth: 1, borderTopColor: HAIRLINE, paddingTop: 16},
  // Inside a section: title → search 8, then rows / "Show all" 4 apart.
  section: {marginBottom: 16},
  sectionTitle: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 16, lineHeight: 20, letterSpacing: 0.08}, // Heading/H3
  mt8: {marginTop: 8},
  mt12: {marginTop: 12}, // Description: title → box (Figma 2026-12-07)

  searchWrap: {marginTop: 8},
  // Search box — exact Figma (2026-12-06): 36 tall, padding 12/16, gap 16,
  // radius 5, 1px Neutral Dark Lightest #8F9098 border. Placeholder Body M
  // (14/18) #8F9098. (Vertical padding is left to the 36 height so the
  // TextInput isn't squeezed.)
  search: {
    height: 36, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16,
    borderRadius: 5, borderWidth: 1, borderColor: GREY, backgroundColor: '#FFFFFF',
  },
  searchInput: {flex: 1, marginLeft: 16, paddingVertical: 0, color: NAVY, fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18},
  // Description box. Placeholder exact (Figma 2026-12-07): Body M 14/18
  // #8F9098. Box itself not spec'd — matched to the screenshot.
  textBox: {
    height: 48, paddingHorizontal: 16, paddingVertical: 0, borderRadius: 5, borderWidth: 1, borderColor: INPUT_BORDER,
    color: NAVY, fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18,
  },
  noMatch: {color: GREY, fontFamily: 'Runda-Normal', fontSize: 12, paddingVertical: 8},

  row: {flexDirection: 'row', alignItems: 'center', paddingVertical: 8, marginTop: 4, gap: 12},
  flagBox: {width: 21, height: 14, alignItems: 'center', justifyContent: 'center', overflow: 'hidden'},
  flagEmoji: {fontSize: 13, lineHeight: 16, includeFontPadding: false},
  rowLabel: {flex: 1, color: NAVY, fontFamily: 'Runda-Medium', fontSize: 14}, // Heading/H4 (Figma 2026-12-07)
  rowCount: {color: GREY, fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18, marginLeft: 8}, // Body/Body M #8F9098
  showAll: {color: LIGHT_BLUE, fontFamily: 'Runda-Medium', fontSize: 12, marginTop: 4}, // Action/Action M

  // Buttons — exact Figma (2026-12-06): both 40 tall, padding 12/16, full
  // width; Apply = Dark Blue pill (radius 50); Clear All = Dark Blue text,
  // Action/Action M (12, 500).
  footer: {paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: HAIRLINE},
  applyBtn: {
    marginTop: 12, height: 40, paddingVertical: 12, paddingHorizontal: 16, alignSelf: 'stretch',
    borderRadius: 50, alignItems: 'center', justifyContent: 'center', backgroundColor: DARK_BLUE,
  },
  applyText: {color: '#FFFFFF', fontFamily: 'Runda-Medium', fontSize: 12},
  clearBtn: {height: 40, paddingVertical: 12, paddingHorizontal: 16, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', marginTop: 4},
  clearText: {color: DARK_BLUE, fontFamily: 'Runda-Medium', fontSize: 12}, // Action/Action M
});

export default PMDirectoryFilterSheet;
