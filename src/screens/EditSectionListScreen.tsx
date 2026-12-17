/* eslint-disable prettier/prettier */
/**
 * EditSectionListScreen — Figma "ProjectProfile · Edit profile · Work experience /
 * Education / Projects / Credential" (the list step of list-then-edit).
 *
 * Routes: EditExperienceList · EditEducationList · EditProjectsList · EditCredentialList
 *
 * Title, "+ Add …" (outlined, 36px), then the entries in a white card (shadow),
 * each row: 48px icon tile (logo when there is one) · title (H4, 2 lines) ·
 * subtitle (H5, 2 lines) · meta (Caption, Dark Grey) · ✎ on the right.
 * ✎ opens the single-entry edit screen with {index}; "+ Add" opens it with
 * {addNew: true}. Up to 5 entries (edit-profile max_slots). Data is
 * member-profile/{me}, reloaded every time the screen comes back into view.
 */
import React, {useCallback, useEffect, useState} from 'react';
import {View, Text, Image, ScrollView, StyleSheet, StatusBar, TouchableOpacity, ActivityIndicator} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import AppHeader from '../components/AppHeader';
import ProfileDrawer from '../components/ProfileDrawer';
import BackButton from '../components/BackButton';
import SuccessToast from '../components/SuccessToast';
import {useSavedToast, BASE} from '../components/editShared';
import {apiRequest} from '../api/apiClient';
import {getUserIdFromToken} from '../api/profileApi';
import {decodeEntities, ProjectThumbIcon, CredentialIcon} from './MemberProfileScreen';

const NAVY = '#192546';
const DARK_BLUE = '#0C4D91';
const DARK_GREY = '#7C86A1';
const MAX = 5;

type Kind = 'experience' | 'education' | 'projects' | 'credentials';
const KIND_BY_ROUTE: Record<string, Kind> = {
  EditExperienceList: 'experience',
  EditEducationList: 'education',
  EditProjectsList: 'projects',
  EditCredentialList: 'credentials',
};
const CONF: Record<Kind, {title: string; add: string; edit: string; empty: string}> = {
  experience:  {title: 'Work Experience', add: 'Add experience', edit: 'EditExperience', empty: 'No experience added yet.'},
  education:   {title: 'Education',       add: 'Add education',  edit: 'EditEducation',  empty: 'No education added yet.'},
  projects:    {title: 'Projects',        add: 'Add project',    edit: 'EditProjects',   empty: 'No projects added yet.'},
  credentials: {title: 'Credential',      add: 'Add credential', edit: 'EditCredential', empty: 'No credentials added yet.'},
};

// ─── Icons (Figma) ────────────────────────────────────────────────────────────
const PlusIcon = () => (
  <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
    <Path fill={DARK_BLUE} d="M6.25203 2.37591C6.25203 2.27191 6.21603 2.18391 6.14403 2.11191C6.07203 2.03991 5.98403 2.00391 5.88003 2.00391C5.77603 2.00391 5.68803 2.03991 5.61603 2.11191C5.53603 2.18391 5.49603 2.27191 5.49603 2.37591V5.49591H2.37603C2.27203 5.49591 2.18403 5.53591 2.11203 5.61591C2.04003 5.68791 2.00403 5.77591 2.00403 5.87991C2.00403 5.98391 2.04003 6.07191 2.11203 6.14391C2.18403 6.21591 2.27203 6.25191 2.37603 6.25191H5.49603V9.37191C5.49603 9.47591 5.53603 9.56391 5.61603 9.63591C5.68803 9.70791 5.77603 9.74391 5.88003 9.74391C5.98403 9.74391 6.07203 9.70791 6.14403 9.63591C6.21603 9.56391 6.25203 9.47591 6.25203 9.37191V6.25191H9.37203C9.47603 6.25191 9.56803 6.21591 9.64803 6.14391C9.72003 6.07191 9.75603 5.98391 9.75603 5.87991C9.75603 5.76791 9.72003 5.67591 9.64803 5.60391C9.57603 5.53191 9.48403 5.49591 9.37203 5.49591H6.25203V2.37591Z" />
  </Svg>
);
const BriefcaseIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Path fillRule="evenodd" clipRule="evenodd" fill={NAVY} d="M14.3989 3.24023C14.9717 3.24023 15.5216 3.46786 15.9267 3.87305C16.3314 4.27798 16.5594 4.82672 16.5595 5.39941V6.24023H19.1992C20.7234 6.24023 21.9589 7.47568 21.9589 9V18C21.9588 19.5241 20.7233 20.7598 19.1992 20.7598H4.79974C3.27552 20.7598 2.04014 19.5241 2.03998 18V9C2.03998 7.4757 3.27544 6.24023 4.79974 6.24023H7.43939V5.39941C7.43947 4.82676 7.66741 4.27801 8.0722 3.87305C8.47728 3.46797 9.02717 3.24023 9.60004 3.24023H14.3989ZM3.95892 13.5601V18C3.95908 18.4637 4.33595 18.8394 4.79974 18.8394H19.1992C19.6629 18.8394 20.0398 18.4637 20.04 18V13.5601H3.95892ZM4.79974 8.15918C4.33583 8.15918 3.95892 8.53608 3.95892 9V11.6396H20.04V9C20.04 8.5361 19.663 8.15918 19.1992 8.15918H4.79974ZM9.60004 5.15918C9.53661 5.15918 9.47509 5.18476 9.43011 5.22949C9.38516 5.27446 9.35988 5.33589 9.3598 5.39941V6.24023H14.6391V5.39941C14.639 5.33591 14.6138 5.27449 14.5688 5.22949C14.5239 5.18483 14.4624 5.15918 14.3989 5.15918H9.60004Z" />
  </Svg>
);
const GradCapIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Path fillRule="evenodd" clipRule="evenodd" fill={NAVY} d="M11.6734 4.49765C11.9191 4.40885 12.1927 4.42333 12.4293 4.5416L22.0284 9.34189C22.3536 9.50449 22.5601 9.83671 22.5601 10.2003C22.5601 10.2259 22.5563 10.2512 22.5543 10.2765V15.0006C22.5537 15.5303 22.1246 15.96 21.5948 15.9601C21.0649 15.9601 20.6359 15.5303 20.6353 15.0006V11.7545L18.3546 12.8956V16.2003C18.3544 16.4414 18.2632 16.675 18.0997 16.8521C16.4878 18.5978 14.4357 19.5606 11.9942 19.5606C9.5527 19.5605 7.50053 18.598 5.88873 16.8521C5.72521 16.675 5.6355 16.4414 5.63531 16.2003V12.8912L1.97028 11.0587C1.64516 10.8961 1.44011 10.5638 1.44 10.2003C1.44004 9.83676 1.64514 9.50451 1.97028 9.34189L11.5709 4.5416L11.6734 4.49765ZM7.55426 15.8106C8.77342 17.013 10.2399 17.6401 11.9942 17.6402C13.7481 17.6402 15.2151 17.0137 16.4341 15.8121V13.8551L12.4293 15.859C12.1592 15.994 11.841 15.9938 11.5709 15.859L7.55426 13.8507V15.8106ZM4.54547 10.1988L11.9986 13.9254L19.4532 10.1988L11.9986 6.47226L4.54547 10.1988Z" />
  </Svg>
);
const EditIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 20 20" fill="none">
    <Path fill={DARK_BLUE} d="M9.27997 12.2202H7.69997V10.6602L15.34 3.04016C15.42 2.96016 15.52 2.92016 15.64 2.92016C15.7466 2.92016 15.84 2.96016 15.92 3.04016L16.9 4.02016C16.98 4.10016 17.02 4.20016 17.02 4.32016C17.02 4.42682 16.98 4.52016 16.9 4.60016L9.27997 12.2202ZM6.45997 10.1402V12.6402C6.45997 12.8668 6.54664 13.0668 6.71997 13.2402C6.87997 13.4002 7.07331 13.4802 7.29997 13.4802H9.79997L17.78 5.48016C18.1133 5.16016 18.28 4.77349 18.28 4.32016C18.28 3.85349 18.1133 3.46016 17.78 3.14016L16.8 2.16016C16.48 1.82682 16.0933 1.66016 15.64 1.66016C15.1733 1.66016 14.7733 1.82682 14.44 2.16016L6.45997 10.1402ZM4.79997 4.94016H8.95997C9.13331 4.94016 9.27997 4.88016 9.39997 4.76016C9.51997 4.62682 9.57997 4.47349 9.57997 4.30016C9.57997 4.12682 9.51997 3.98016 9.39997 3.86016C9.27997 3.74016 9.13331 3.68016 8.95997 3.68016H4.79997C4.22664 3.68016 3.69997 3.82016 3.21997 4.10016C2.73997 4.38016 2.35997 4.76016 2.07997 5.24016C1.79997 5.72016 1.65997 6.24016 1.65997 6.80016V15.1402C1.65997 15.7002 1.79997 16.2202 2.07997 16.7002C2.35997 17.1802 2.73997 17.5602 3.21997 17.8402C3.69997 18.1202 4.22664 18.2602 4.79997 18.2602H13.12C13.6933 18.2602 14.22 18.1202 14.7 17.8402C15.18 17.5602 15.56 17.1802 15.84 16.7002C16.12 16.2202 16.26 15.7002 16.26 15.1402V10.9802C16.26 10.8068 16.2 10.6602 16.08 10.5402C15.9466 10.4202 15.7933 10.3602 15.62 10.3602C15.4466 10.3602 15.3 10.4202 15.18 10.5402C15.06 10.6602 15 10.8068 15 10.9802V15.1402C15 15.6602 14.82 16.1068 14.46 16.4802C14.0866 16.8402 13.64 17.0202 13.12 17.0202H4.79997C4.27997 17.0202 3.83997 16.8402 3.47997 16.4802C3.10664 16.1068 2.91997 15.6602 2.91997 15.1402V6.80016C2.91997 6.29349 3.10664 5.86016 3.47997 5.50016C3.83997 5.12682 4.27997 4.94016 4.79997 4.94016Z" />
  </Svg>
);

// ─── Row data ────────────────────────────────────────────────────────────────
const years = (sy?: string, ey?: string, current?: boolean) => {
  if (!sy) return ey || '';
  if (current) return `${sy} – Present`;
  if (!ey || ey === sy) return sy;
  return `${sy} – ${ey}`;
};
const usableLogo = (u?: string) => {
  const raw = typeof u === 'string' ? u.trim() : '';
  return /^https?:\/\//i.test(raw) && !/\.svg(\?|$)/i.test(raw) ? raw : '';
};
type Row = {title: string; sub: string; meta: string; logo: string};
const toRow = (kind: Kind, x: any): Row => {
  const d = (v: any) => decodeEntities(String(v || ''));
  switch (kind) {
    case 'experience':
      return {
        title: d(x.job_title),
        sub: [d(x.company), d(x.employment_type)].filter(Boolean).join(' · '),
        meta: [years(x.start_year, x.end_year, x.currently_working), d(x.location)].filter(Boolean).join(' · '),
        logo: usableLogo(x.company_logo_url),
      };
    case 'education':
      return {
        title: d(x.institution_name),
        sub: d(x.degree) || d(x.field_of_study),
        meta: years(x.start_year, x.end_year, x.currently_studying),
        logo: usableLogo(x.institution_logo_url),
      };
    case 'projects':
      return {
        title: d(x.name),
        sub: [d(x.role), d(x.organisation)].filter(Boolean).join(' · '),
        meta: [d(x.industry), years(x.start_year, x.end_year)].filter(Boolean).join(' · '),
        logo: usableLogo(x.image_url),
      };
    default: {
      const issuedRaw = x.issue_date || x.issued || [x.issue_month, x.issue_year].filter(Boolean).join(' ');
      return {
        title: d(x.name || x.credential_name),
        sub: d(x.organisation || x.organization),
        meta: [d(x.country || x.location), issuedRaw ? `Issued ${d(issuedRaw)}` : ''].filter(Boolean).join(' · '),
        logo: usableLogo(x.image_url || x.image),
      };
    }
  }
};

const EditSectionListScreen = ({navigation, route}: any) => {
  const kind: Kind = KIND_BY_ROUTE[route?.name] || route?.params?.kind || 'experience';
  const conf = CONF[kind];
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [items, setItems] = useState<any[] | null>(null);
  const [savedToast, clearSavedToast] = useSavedToast(route);

  const load = useCallback(async () => {
    try {
      const uid = await getUserIdFromToken();
      if (!uid) { setItems([]); return; }
      const mp = await apiRequest(`${BASE}/custom/v1/member-profile/${uid}`);
      setItems(Array.isArray(mp?.[kind]) ? mp[kind] : []);
    } catch {
      setItems(prev => prev ?? []);
    }
  }, [kind]);

  useEffect(() => {
    load();
    const unsub = navigation?.addListener?.('focus', load);
    return unsub;
  }, [navigation, load]);

  const tileIcon = kind === 'experience' ? <BriefcaseIcon /> : kind === 'education' ? <GradCapIcon /> : <CredentialIcon />;

  return (
    <View style={st.container}>
      <StatusBar barStyle="dark-content" />
      <AppHeader navigation={navigation} onDrawerOpen={() => setDrawerOpen(true)} />
      <ScrollView contentContainerStyle={st.content} showsVerticalScrollIndicator={false}>
        <BackButton navigation={navigation} style={st.back} />
        <Text style={st.title}>{conf.title}</Text>

        {items === null ? (
          <ActivityIndicator style={{marginTop: 24}} color={DARK_BLUE} />
        ) : (
          <View style={st.card}>
            {items.length < MAX ? (
              <TouchableOpacity style={st.addBtn} activeOpacity={0.7} onPress={() => navigation?.navigate(conf.edit, {addNew: true})}>
                <PlusIcon />
                <Text style={st.addText}>{conf.add}</Text>
              </TouchableOpacity>
            ) : null}

            {items.length ? (
              <View style={{alignSelf: 'stretch'}}>
                {items.map((x, i) => {
                  const r = toRow(kind, x);
                  return (
                    <View key={`${r.title}-${i}`} style={st.rowWrap}>
                      <View style={[st.row, i === items.length - 1 && {borderBottomWidth: 0}]}>
                        {kind === 'projects' && !r.logo ? (
                          <ProjectThumbIcon />
                        ) : (
                          <View style={st.tile}>
                            {r.logo ? <Image source={{uri: r.logo}} style={st.tileImg} /> : tileIcon}
                          </View>
                        )}
                        <View style={st.texts}>
                          {r.title ? <Text style={st.rowTitle} numberOfLines={2} ellipsizeMode="tail">{r.title}</Text> : null}
                          {r.sub ? <Text style={st.rowSub} numberOfLines={2} ellipsizeMode="tail">{r.sub}</Text> : null}
                          {r.meta ? <Text style={st.rowMeta} numberOfLines={2} ellipsizeMode="tail">{r.meta}</Text> : null}
                        </View>
                      </View>
                      <TouchableOpacity
                        style={st.editBtn}
                        hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}
                        onPress={() => navigation?.navigate(conf.edit, {index: i})}>
                        <EditIcon />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            ) : (
              <Text style={st.rowMeta}>{conf.empty}</Text>
            )}
          </View>
        )}
        <View style={{height: 40}} />
      </ScrollView>
      <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
      <SuccessToast visible={!!savedToast} message={savedToast || ''} onHide={clearSavedToast} />
    </View>
  );
};

const st = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#FFF'},
  // Figma: padding 0 16, column, gap 16
  content: {paddingHorizontal: 16, paddingTop: 20, gap: 16},
  back: {alignSelf: 'flex-start'},
  title: {color: NAVY, fontFamily: 'Runda-Bold', fontSize: 18, fontWeight: '700', letterSpacing: 0.09},

  // White card, padding 16, gap 12, radius 8, "Drop Shadow - Boxes"
  card: {
    alignSelf: 'stretch', padding: 16, gap: 12, borderRadius: 8, backgroundColor: '#FFF',
    shadowColor: '#000', shadowOffset: {width: 0, height: 0}, shadowOpacity: 0.15, shadowRadius: 5, elevation: 3,
  },
  // + Add …: 36px, padding 12/16, radius 5, Dark Blue outline
  addBtn: {
    alignSelf: 'stretch', height: 36, paddingHorizontal: 16, borderRadius: 5,
    borderWidth: 1, borderColor: DARK_BLUE,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  addText: {color: DARK_BLUE, fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},

  // Row: [content (flex 1) | ✎], gap 8
  rowWrap: {flexDirection: 'row', alignItems: 'flex-start', gap: 8, alignSelf: 'stretch'},
  // Content: padding 12/0, gap 12, bottom border Neutral-Light-Light
  row: {
    flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F8F9FE',
  },
  tile: {width: 48, height: 48, borderRadius: 8, backgroundColor: '#EEF7FC', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'},
  tileImg: {width: 48, height: 48},
  texts: {flex: 1},
  rowTitle: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 14, fontWeight: '500'},   // Heading/H4
  rowSub: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},     // Heading/H5
  rowMeta: {color: DARK_GREY, fontFamily: 'Runda-Normal', fontSize: 12, fontWeight: '400', lineHeight: 16}, // Caption
  editBtn: {paddingTop: 2},
});

export default EditSectionListScreen;
