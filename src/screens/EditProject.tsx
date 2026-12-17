/* eslint-disable prettier/prettier */
/**
 * EditProjects — Project image, Name, Role, Organisation,
 * Start/End Date, Specialities tags, Description. Multiple entries.
 *
 * Loads via GET /custom/v1/member-profile/{id}'s `projects` array. Saves
 * via Robby's dedicated POST /custom/v1/edit-profile/projects, which
 * takes the whole entries array directly, includes a real per-project
 * `specialities` field (previously this had NO confirmed backend field at
 * all — the old version kept the picker UI local-only to avoid
 * accidentally overwriting the profile-level Specialities selection),
 * and real image upload support (image_base64/image_filename).
 */
import React, {useState, useEffect} from 'react';
import {View, Text, TextInput, StyleSheet, StatusBar, Alert, TouchableOpacity, Platform} from 'react-native';
import {KeyboardAwareScrollView} from 'react-native-keyboard-aware-scroll-view';
import Svg, {Circle, Path} from 'react-native-svg';
import AppHeader from '../components/AppHeader';
import ProfileDrawer from '../components/ProfileDrawer';
import ConfirmPopup from '../components/ConfirmPopup';
import {
  BackBtn, PageHeader, Field, DateRow, ImageUpload, Dropdown, SearchableDropdown,
  SaveCancelRow, TrashIcon, AddSpecialityBtn, Divider, TagCloseIcon, sh, ALL_SPECIALITIES,
  BASE, saveEditProfileProjects, pickImage,
  getEditProfileOptions, choiceLabel, choiceValue, normalizeChoice, ChoiceOpt,
  REQUIRED_MSG, goBackWithToast,
} from '../components/editShared';
import {INDUSTRIES} from '../config/industries';

// Choice lists come from GET /edit-profile/options ({value, label}). These are
// only the offline fallback — the same values Junaid listed on 2026-12-14.
const asOpts = (xs: string[]): ChoiceOpt[] => xs.map(x => ({value: x, label: x}));
const FALLBACK = {
  industries: asOpts(INDUSTRIES.map(i => i.label)),
  project_types: [] as ChoiceOpt[],
  approaches: asOpts(['Predictive (Waterfall)', 'Agile', 'Hybrid', 'Lean']),
  currencies: [{value: 'EUR', label: 'EUR (€)'}, {value: 'GBP', label: 'GBP (£)'}, {value: 'USD', label: 'USD ($)'}],
  budget_ranges: asOpts(['Under 100k', '100k–1M', '1M–10M', 'Over 10M', 'Prefer not to say']),
  default_currency: 'EUR',
};
const DESC_MAX = 800;
import {apiRequest} from '../api/apiClient';
import {getUserIdFromToken} from '../api/profileApi';

interface ProjEntry {
  id: string;
  imageUri?: string;
  imageBase64?: string;
  imageFilename?: string;
  projectName: string;
  roleInProject: string;
  organisationName: string;
  industry: string;
  projectType: string;
  approach: string;
  budgetCurrency: string;
  budget: string;
  startMonth: string;
  startYear: string;
  endMonth: string;
  endYear: string;
  specialities: string[];
  description: string;
}

const newEntry = (): ProjEntry => ({
  id: Date.now().toString(),
  projectName: '', roleInProject: '', organisationName: '',
  industry: '', projectType: '', approach: '', budgetCurrency: '', budget: '',
  startMonth: '', startYear: '', endMonth: '', endYear: '',
  specialities: [], description: '',
});

// Info icon for the visibility notice (16×16, light-blue disc, white "i").
const NoticeInfoIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Circle cx={8} cy={8} r={7.33333} fill="#46B0E3" />
    <Path
      d="M6.42219 7.20901C6.42219 6.84082 6.72066 6.54235 7.08885 6.54235H8.00004C8.36823 6.54235 8.66671 6.84082 8.66671 7.20901V10.3135H9.47062C9.83881 10.3135 10.1373 10.612 10.1373 10.9802C10.1373 11.3484 9.83881 11.6469 9.47062 11.6469H6.52946C6.16127 11.6469 5.86279 11.3484 5.86279 10.9802C5.86279 10.612 6.16127 10.3135 6.52946 10.3135H7.33337V7.87568H7.08885C6.72066 7.87568 6.42219 7.5772 6.42219 7.20901Z"
      fillRule="evenodd" clipRule="evenodd" fill="#FFFFFF"
    />
    <Path
      d="M8.82179 5.22584C8.82179 5.70761 8.43123 6.09816 7.94946 6.09816C7.46769 6.09816 7.07714 5.70761 7.07714 5.22584C7.07714 4.74407 7.46769 4.35352 7.94946 4.35352C8.43123 4.35352 8.82179 4.74407 8.82179 5.22584Z"
      fill="#FFFFFF"
    />
  </Svg>
);

const EditProjects = ({navigation, route}: any) => {
  // Opened from ProjectProfile's "+" → start with a blank project after the saved ones
  const addNew: boolean = !!route?.params?.addNew;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loading,    setLoading]    = useState(false);
  const [userId,     setUserId]     = useState<number | null>(null);
  const [entries,    setEntries]    = useState<ProjEntry[]>([newEntry()]);
  // List-then-edit: one project per screen (route param `index`), or a new one (`addNew`).
  const editIndex: number | undefined = typeof route?.params?.index === 'number' ? route.params.index : undefined;
  const [editId,     setEditId]     = useState<string | null>(null);
  const [isNew,      setIsNew]      = useState<boolean>(addNew);
  const [opts,       setOpts]       = useState(FALLBACK);
  const scrollRef = React.useRef<any>(null);
  // Inline validation: entry id → required keys still empty (shown after Save)
  const [errors,     setErrors]     = useState<Record<string, string[]>>({});
  const errOf = (id: string, key: string) => (errors[id]?.includes(key) ? REQUIRED_MSG : undefined);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const uid = await getUserIdFromToken();
      setUserId(uid);
      if (!uid) return;
      const [mp, o] = await Promise.all([
        apiRequest(`${BASE}/custom/v1/member-profile/${uid}`),
        getEditProfileOptions(),
      ]);
      // Server lists win; keep a fallback only for a list the server left empty.
      const live = {
        industries: o?.industries?.length ? o.industries : FALLBACK.industries,
        project_types: o?.project_types?.length ? o.project_types : FALLBACK.project_types,
        approaches: o?.approaches?.length ? o.approaches : FALLBACK.approaches,
        currencies: o?.currencies?.length ? o.currencies : FALLBACK.currencies,
        budget_ranges: o?.budget_ranges?.length ? o.budget_ranges : FALLBACK.budget_ranges,
        default_currency: o?.default_currency || FALLBACK.default_currency,
      };
      setOpts(live);
      // Blank entries pick up the default currency
      setEntries(prev => prev.map(e => (e.budgetCurrency ? e : {...e, budgetCurrency: live.default_currency})));
      const loaded: ProjEntry[] = (mp?.projects || []).map((p: any) => ({
        id: Date.now().toString() + Math.random(),
        projectName: p.name || '',
        roleInProject: p.role || '',
        organisationName: p.organisation || '',
        industry: normalizeChoice(live.industries, p.industry || ''),
        projectType: normalizeChoice(live.project_types, p.project_type || ''),
        approach: normalizeChoice(live.approaches, p.approach || ''),
        budgetCurrency: normalizeChoice(live.currencies, p.budget_currency || '') || live.default_currency,
        budget: normalizeChoice(live.budget_ranges, p.budget || ''),
        startMonth: p.start_month || '',
        startYear: p.start_year || '',
        endMonth: p.end_month || '',
        endYear: p.end_year || '',
        specialities: p.specialities || [],
        description: p.description || '',
        imageUri: p.image_url || undefined,
      }));
      const blank = (): ProjEntry => ({...newEntry(), budgetCurrency: live.default_currency});
      const isNewNow = (addNew && loaded.length < 5) || !loaded.length;
      const list = isNewNow ? [...loaded, blank()] : loaded;
      setEntries(list);
      setIsNew(isNewNow);
      setEditId(isNewNow ? list[list.length - 1].id : (list[editIndex ?? 0] || list[0]).id);
    } catch (e) { console.log('[EditProj] load', e); }
  };

  const update = (id: string, key: keyof ProjEntry, val: any) => {
    setEntries(prev => prev.map(e => e.id === id ? {...e, [key]: val} : e));
    // clear that field's error as soon as it's filled
    setErrors(prev => (prev[id]?.includes(key as string) ? {...prev, [id]: prev[id].filter(k => k !== key)} : prev));
  };

  const openSpecialityPicker = (entryId: string) => {
    const entry = entries.find(e => e.id === entryId);
    if (!entry) return;
    navigation?.navigate('OptionPicker', {
      title: 'Specialities',
      options: ALL_SPECIALITIES.filter(s => !entry.specialities.includes(s)),
      onSelect: (val: string) => {
        setEntries(prev => prev.map(e =>
          e.id === entryId && !e.specialities.includes(val)
            ? {...e, specialities: [...e.specialities, val]}
            : e,
        ));
      },
    });
  };

  const removeSpeciality = (entryId: string, spec: string) => {
    const entry = entries.find(e => e.id === entryId);
    if (entry) update(entryId, 'specialities', entry.specialities.filter(s => s !== spec));
  };

  // An untouched extra project (added with "+ Add more") is ignored, not saved.
  const isBlank = (e: ProjEntry) =>
    !e.projectName.trim() && !e.roleInProject.trim() && !e.organisationName.trim() && !e.industry
    && !e.projectType && !e.approach && !e.budget && !e.startMonth && !e.startYear
    && !e.description.trim() && !e.specialities.length && !e.imageUri;

  // Required (Figma *): name, role, organisation, industry, project type,
  // approach, budget/size, start date.
  const missingFor = (e: ProjEntry): string[] => [
    !e.projectName.trim() && 'projectName',
    !e.roleInProject.trim() && 'roleInProject',
    !e.organisationName.trim() && 'organisationName',
    !e.industry && 'industry',
    opts.project_types.length > 0 && !e.projectType && 'projectType',
    !e.approach && 'approach',
    !e.budget && 'budget',
    !e.startMonth && 'startMonth',
    !e.startYear && 'startYear',
  ].filter(Boolean) as string[];

  const handleSave = async (list: ProjEntry[] = entries, deleted = false) => {
    if (!userId) return;
    // the project being edited is always checked, even if left empty
    const toSave = list.slice(0, 5).filter(e => (!deleted && e.id === editId) || !isBlank(e));
    const next: Record<string, string[]> = {};
    // Only the project being edited is checked (the others are saved as they were).
    if (!deleted) toSave.filter(e => e.id === editId).forEach(e => { const m = missingFor(e); if (m.length) next[e.id] = m; });
    setErrors(next);
    if (Object.keys(next).length) {
      scrollRef.current?.scrollToPosition?.(0, 0, true);
      return;
    }
    setLoading(true);
    try {
      const payload = toSave.map(entry => {
        const e: any = {
          name: entry.projectName,
          role: entry.roleInProject,
          organisation: entry.organisationName,
        };
        // Choice fields: send the option `value` exactly, and only when it's in
        // the server's list — anything else is a 400 that saves nothing.
        const pick = (list: ChoiceOpt[], v: string) => (v && list.some(o => o.value === v) ? v : undefined);
        const choices: Record<string, string | undefined> = {
          industry: pick(opts.industries, entry.industry),
          project_type: pick(opts.project_types, entry.projectType),
          approach: pick(opts.approaches, entry.approach),
          budget: pick(opts.budget_ranges, entry.budget),
          budget_currency: entry.budget ? pick(opts.currencies, entry.budgetCurrency) : undefined,
        };
        Object.entries(choices).forEach(([k, v]) => { if (v) e[k] = v; });
        Object.assign(e, {
          start_month: entry.startMonth,
          start_year: entry.startYear,
          end_month: entry.endMonth,
          end_year: entry.endYear,
          description: entry.description,
          specialities: entry.specialities,
        });
        if (entry.imageBase64) {
          e.image_base64 = entry.imageBase64;
          e.image_filename = entry.imageFilename;
        }
        return e;
      });

      await saveEditProfileProjects(userId, payload);
      goBackWithToast(navigation, deleted ? 'Project deleted' : 'Your project has been saved');
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to save.');
    } finally { setLoading(false); }
  };

  // Figma "Delete this project?" pop-up (DS Feedback/Confirm Pop-up).
  const [confirmOpen, setConfirmOpen] = useState(false);
  const confirmDelete = () => setConfirmOpen(true);
  const doDelete = () => {
    setConfirmOpen(false);
    handleSave(entries.filter(e => e.id !== editId), true);
  };
  const shown = editId ? entries.filter(e => e.id === editId) : entries.slice(0, 1);

  return (
    <View style={st.container}>
      <StatusBar barStyle="dark-content" />
      <AppHeader navigation={navigation} onDrawerOpen={() => setDrawerOpen(true)} />
      <KeyboardAwareScrollView
        ref={scrollRef}
        contentContainerStyle={st.content}
        showsVerticalScrollIndicator={false}
        enableOnAndroid
        extraScrollHeight={Platform.OS === 'ios' ? 20 : 0}
        keyboardOpeningTime={0}
        keyboardShouldPersistTaps="handled">
        <BackBtn onPress={() => navigation?.goBack()} />
        <PageHeader title={isNew ? 'Add Your Projects' : 'Edit project'} />

        {/* Visibility notice */}
        <View style={st.notice}>
          <NoticeInfoIcon />
          <Text style={st.noticeText}>
            {'Projects you add appear on your profile and in the PMDirectory, visible to signed-in members.'}
          </Text>
        </View>

        {shown.map((entry, idx) => (
          <View key={entry.id}>
            {idx > 0 && (
              <View style={st.entryHeader}>
                <Text style={st.entryNum}>{`Project ${idx + 1}`}</Text>
                <TouchableOpacity onPress={() => setEntries(p => p.filter(e => e.id !== entry.id))}>
                  <Text style={st.removeText}>{'Remove'}</Text>
                </TouchableOpacity>
              </View>
            )}

            <ImageUpload
              label="Project Image"
              imageUri={entry.imageUri}
              placeholder={require('../assets/images/projectslogo.png')}
              onChangePicture={() => pickImage(({uri, base64, filename}) =>
                setEntries(prev => prev.map(e => e.id === entry.id
                  ? {...e, imageUri: uri, imageBase64: base64, imageFilename: filename}
                  : e,
                )),
              )}
              onDeletePicture={() => setEntries(prev => prev.map(e => e.id === entry.id
                ? {...e, imageUri: undefined, imageBase64: undefined, imageFilename: undefined}
                : e,
              ))}
            />

            <Field
              label="Project Name" required
              value={entry.projectName}
              onChangeText={v => update(entry.id, 'projectName', v)}
              error={errOf(entry.id, 'projectName')}
              placeholder="Ex: Corporate Website Redesign..."
            />
            <Field
              label="Role in Project" required
              value={entry.roleInProject}
              onChangeText={v => update(entry.id, 'roleInProject', v)}
              error={errOf(entry.id, 'roleInProject')}
              placeholder="Ex: Project Manager"
            />
            <Field
              label="Organisation Name" required
              value={entry.organisationName}
              onChangeText={v => update(entry.id, 'organisationName', v)}
              error={errOf(entry.id, 'organisationName')}
              placeholder="Ex: Tesla"
            />

            <SearchableDropdown
              label="Industry" required
              value={choiceLabel(opts.industries, entry.industry)}
              options={opts.industries.map(o => o.label)}
              onSelect={v => update(entry.id, 'industry', choiceValue(opts.industries, v))}
              error={errOf(entry.id, 'industry')}
              placeholder="Please Select"
              navigation={navigation}
            />
            {opts.project_types.length ? (
              <SearchableDropdown
                label="Project type" required
                value={choiceLabel(opts.project_types, entry.projectType)}
                options={opts.project_types.map(o => o.label)}
                onSelect={v => update(entry.id, 'projectType', choiceValue(opts.project_types, v))}
                error={errOf(entry.id, 'projectType')}
                placeholder="Please Select"
                navigation={navigation}
              />
            ) : null}
            <Dropdown
              label="Approach" required
              value={choiceLabel(opts.approaches, entry.approach)}
              options={opts.approaches.map(o => o.label)}
              onSelect={v => update(entry.id, 'approach', choiceValue(opts.approaches, v))}
              error={errOf(entry.id, 'approach')}
            />
            {/* Budget/Size — currency + range side by side, like the date rows */}
            <View style={sh.fieldWrap}>
              <Text style={sh.fieldLabel}>
                {'Budget/size'}<Text style={sh.required}>{'*'}</Text>
              </Text>
              <View style={st.budgetRow}>
                <View style={{flex: 1}}>
                  <Dropdown
                    bare label="" value={choiceLabel(opts.currencies, entry.budgetCurrency)} options={opts.currencies.map(o => o.label)}
                    onSelect={v => update(entry.id, 'budgetCurrency', choiceValue(opts.currencies, v))} placeholder="Currency"
                  />
                </View>
                <View style={{flex: 1}}>
                  <Dropdown
                    bare error={errOf(entry.id, 'budget')}
                    label="" value={choiceLabel(opts.budget_ranges, entry.budget)} options={opts.budget_ranges.map(o => o.label)}
                    onSelect={v => update(entry.id, 'budget', choiceValue(opts.budget_ranges, v))} placeholder="Range"
                  />
                </View>
              </View>
            </View>

            <DateRow
              label="Start Date" required
              month={entry.startMonth} year={entry.startYear}
              onMonth={v => update(entry.id, 'startMonth', v)}
              onYear={v => update(entry.id, 'startYear', v)}
              monthError={errOf(entry.id, 'startMonth')}
              yearError={errOf(entry.id, 'startYear')}
            />
            <DateRow
              label="End Date"
              month={entry.endMonth} year={entry.endYear}
              onMonth={v => update(entry.id, 'endMonth', v)}
              onYear={v => update(entry.id, 'endYear', v)}
            />

            {/* Specialities — now actually persisted, via Robby's new
                per-project specialities field. */}
            <View style={sh.fieldWrap}>
              <Text style={sh.fieldLabel}>{'Specialities'}</Text>
              {entry.specialities.length > 0 && (
                <View style={st.tagsRow}>
                  {entry.specialities.map(sp => (
                    <TouchableOpacity
                      key={sp} style={st.tag} activeOpacity={0.7}
                      onPress={() => removeSpeciality(entry.id, sp)}>
                      <Text style={st.tagText}>{sp}</Text>
                      <View style={st.tagClose}><TagCloseIcon /></View>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              <AddSpecialityBtn onPress={() => openSpecialityPicker(entry.id)} />
            </View>

            {/* Description — 90px box + "n/800" counter (Figma) */}
            <View style={sh.fieldWrap}>
              <Text style={sh.fieldLabel}>{'Description'}</Text>
              <TextInput
                style={st.desc}
                value={entry.description}
                onChangeText={v => update(entry.id, 'description', v.slice(0, DESC_MAX))}
                placeholder="Describe the project..."
                placeholderTextColor="#AAAAAA"
                multiline
                maxLength={DESC_MAX}
                textAlignVertical="top"
              />
              <Text style={st.counter}>{`${entry.description.length}/${DESC_MAX}`}</Text>
            </View>

            {idx < shown.length - 1 && <Divider />}
          </View>
        ))}

        {!isNew ? (
          <TouchableOpacity style={sh.deleteRow} onPress={confirmDelete} activeOpacity={0.7}>
            <TrashIcon />
            <Text style={sh.deleteRowText}>{'Delete project'}</Text>
          </TouchableOpacity>
        ) : null}
        <SaveCancelRow onSave={() => handleSave()} onCancel={() => navigation?.goBack()} loading={loading} />
        <View style={{height: 40}} />
      </KeyboardAwareScrollView>
      <ProfileDrawer
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        navigation={navigation}
      />
      <ConfirmPopup
        visible={confirmOpen}
        title="Delete this project?"
        message="It will be removed from your profile and the PMDirectory. This can't be undone."
        onCancel={() => setConfirmOpen(false)}
        onConfirm={doDelete}
      />
    </View>
  );
};

const st = StyleSheet.create({
  container: {flex:1, backgroundColor:'#FFF'},
  content: {paddingHorizontal:20, paddingTop:20, paddingBottom:40},
  entryHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12},
  entryNum: {fontSize:14, fontFamily:'Runda-Bold', color:'#192546', letterSpacing:0.09},
  removeText: {fontSize:13, color:'#ED3241', fontFamily:'Runda-Bold'},
  // Selected speciality chips — light-blue pill, close badge on the top-right corner
  tagsRow:  {flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingTop: 6, paddingRight: 6, marginBottom: 12},
  tag: {
    height: 38, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 100,
    backgroundColor: '#46B0E3', alignItems: 'center', justifyContent: 'center',
  },
  tagText:  {color: '#192546', fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},
  tagClose: {position: 'absolute', top: -5, right: -5},
  budgetRow: {flexDirection: 'row', gap: 12},
  desc: {
    height: 90, alignSelf: 'stretch',
    paddingTop: 12, paddingBottom: 12, paddingHorizontal: 15.251,
    borderRadius: 5, borderWidth: 1, borderColor: '#C5C6CC', backgroundColor: '#FFFFFF',
    color: '#192546', fontFamily: 'Runda-Normal', fontSize: 14,
  },
  counter: {
    marginTop: 6, color: '#7C86A1',
    fontFamily: 'Runda-Normal', fontSize: 12, fontWeight: '400', lineHeight: 16,
  },
  notice: {
    flexDirection: 'row', alignItems: 'flex-start', alignSelf: 'stretch',
    gap: 12, padding: 16, borderRadius: 5,
    borderWidth: 1, borderColor: '#46B0E3', backgroundColor: '#EEF7FC',
    marginBottom: 20,
  },
  noticeText: {
    flex: 1, color: '#192546',
    fontFamily: 'Runda-Normal', fontSize: 12, fontWeight: '400', lineHeight: 16,
  },
});

export default EditProjects;
