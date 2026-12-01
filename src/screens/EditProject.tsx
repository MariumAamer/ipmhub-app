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
import {View, Text, StyleSheet, StatusBar, Alert, TouchableOpacity, Platform} from 'react-native';
import {KeyboardAwareScrollView} from 'react-native-keyboard-aware-scroll-view';
import Svg, {Circle, Path} from 'react-native-svg';
import AppHeader from '../components/AppHeader';
import ProfileDrawer from '../components/ProfileDrawer';
import {
  BackBtn, PageHeader, Field, DateRow, ImageUpload,
  SaveBtn, AddMoreBtn, AddSpecialityBtn, Divider, sh, ALL_SPECIALITIES,
  BASE, saveEditProfileProjects, pickImage,
} from '../components/editShared';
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

const EditProjects = ({navigation}: any) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loading,    setLoading]    = useState(false);
  const [userId,     setUserId]     = useState<number | null>(null);
  const [entries,    setEntries]    = useState<ProjEntry[]>([newEntry()]);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const uid = await getUserIdFromToken();
      setUserId(uid);
      if (!uid) return;
      const mp = await apiRequest(`${BASE}/custom/v1/member-profile/${uid}`);
      const loaded: ProjEntry[] = (mp?.projects || []).map((p: any) => ({
        id: Date.now().toString() + Math.random(),
        projectName: p.name || '',
        roleInProject: p.role || '',
        organisationName: p.organisation || '',
        startMonth: p.start_month || '',
        startYear: p.start_year || '',
        endMonth: p.end_month || '',
        endYear: p.end_year || '',
        specialities: p.specialities || [],
        description: p.description || '',
        imageUri: p.image_url || undefined,
      }));
      if (loaded.length > 0) setEntries(loaded);
    } catch (e) { console.log('[EditProj] load', e); }
  };

  const update = (id: string, key: keyof ProjEntry, val: any) =>
    setEntries(prev => prev.map(e => e.id === id ? {...e, [key]: val} : e));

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

  const handleSave = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const payload = entries.slice(0, 5).map(entry => {
        const e: any = {
          name: entry.projectName,
          role: entry.roleInProject,
          organisation: entry.organisationName,
          start_month: entry.startMonth,
          start_year: entry.startYear,
          end_month: entry.endMonth,
          end_year: entry.endYear,
          description: entry.description,
          specialities: entry.specialities,
        };
        if (entry.imageBase64) {
          e.image_base64 = entry.imageBase64;
          e.image_filename = entry.imageFilename;
        }
        return e;
      });

      await saveEditProfileProjects(userId, payload);
      Alert.alert('Success', 'Projects saved!');
      navigation?.goBack();
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to save.');
    } finally { setLoading(false); }
  };

  return (
    <View style={st.container}>
      <StatusBar barStyle="dark-content" />
      <AppHeader navigation={navigation} onDrawerOpen={() => setDrawerOpen(true)} />
      <KeyboardAwareScrollView
        contentContainerStyle={st.content}
        showsVerticalScrollIndicator={false}
        enableOnAndroid
        extraScrollHeight={Platform.OS === 'ios' ? 20 : 0}
        keyboardOpeningTime={0}
        keyboardShouldPersistTaps="handled">
        <BackBtn onPress={() => navigation?.goBack()} />
        <PageHeader
          title="Projects"
          subtitle="Showcase projects you've worked on and your contributions."
        />

        {/* Visibility notice */}
        <View style={st.notice}>
          <NoticeInfoIcon />
          <Text style={st.noticeText}>
            {'Projects you add appear on your profile and in the PMDirectory, visible to signed-in members.'}
          </Text>
        </View>
        <Divider />

        {entries.map((entry, idx) => (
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
              placeholder="Ex: Corporate Website Redesign..."
            />
            <Field
              label="Role in Project" required
              value={entry.roleInProject}
              onChangeText={v => update(entry.id, 'roleInProject', v)}
              placeholder="Ex: Project Manager"
            />
            <Field
              label="Organisation Name" required
              value={entry.organisationName}
              onChangeText={v => update(entry.id, 'organisationName', v)}
              placeholder="Ex: Tesla"
            />

            <DateRow
              label="Start Date" required
              month={entry.startMonth} year={entry.startYear}
              onMonth={v => update(entry.id, 'startMonth', v)}
              onYear={v => update(entry.id, 'startYear', v)}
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
                      key={sp} style={st.tag}
                      onPress={() => removeSpeciality(entry.id, sp)}>
                      <Text style={st.tagText}>{`${sp}  ✕`}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              <AddSpecialityBtn onPress={() => openSpecialityPicker(entry.id)} />
            </View>

            <Field
              label="Description"
              value={entry.description}
              onChangeText={v => update(entry.id, 'description', v)}
              placeholder="Describe the project..."
              multiline
            />

            {idx < entries.length - 1 && <Divider />}
          </View>
        ))}

        {entries.length < 5 && <AddMoreBtn onPress={() => setEntries(p => [...p, newEntry()])} />}
        <SaveBtn onPress={handleSave} loading={loading} />
        <View style={{height: 40}} />
      </KeyboardAwareScrollView>
      <ProfileDrawer
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        navigation={navigation}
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
  tagsRow:     {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10},
  tag:         {backgroundColor: '#E8F1FF', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6},
  tagText:     {fontSize: 12, color: '#0C4D91', fontFamily:'Runda-Bold'},
  notice: {
    flexDirection: 'row', alignItems: 'flex-start', alignSelf: 'stretch',
    gap: 12, padding: 16, borderRadius: 5,
    borderWidth: 1, borderColor: '#46B0E3', backgroundColor: '#EEF7FC',
  },
  noticeText: {
    flex: 1, color: '#192546',
    fontFamily: 'Runda-Normal', fontSize: 12, fontWeight: '400', lineHeight: 16,
  },
});

export default EditProjects;
