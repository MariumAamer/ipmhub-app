/**
 * EditCredential — Credential image, Credential Name, Country, Organisation Name.
 * Multiple entries supported.
 *
 * Save now uses Robby's dedicated POST /custom/v1/edit-profile/credentials
 * (entries array + real image_base64/image_filename upload support).
 *
 * Load still uses the old xProfile field-ID read (group 7 "Certificates",
 * confirmed IDs: image=1188, credentialName=1193, organisationName=1198,
 * location=1203) — the new consolidated /custom/v1/member-profile/{id}
 * endpoint doesn't have a "credentials" array (its "certifications" field
 * is a different concept — earned course certificates, not self-entered
 * credentials), so there's no confirmed new read source for this yet.
 *
 * NOTE on "Country": the real backend field (1203) is called "Location"
 * and is a plain textbox — there's no country taxonomy field on the load
 * side. Kept the SearchableDropdown/flag UX since it's a reasonable layer
 * over a free-text field.
 */
import React, {useState, useEffect} from 'react';
import {ScrollView, View, Text, StyleSheet, StatusBar, Alert, TouchableOpacity} from 'react-native';
import AppHeader from '../components/AppHeader';
import ProfileDrawer from '../components/ProfileDrawer';
import ConfirmPopup from '../components/ConfirmPopup';
import {BackBtn,PageHeader,Field,SearchableDropdown,DateRow,REQUIRED_MSG,ImageUpload,SaveCancelRow,goBackWithToast,sh,TrashIcon,Divider,COUNTRIES,BASE,loadXProfileGroups,saveEditProfileCredentials,pickImage} from '../components/editShared';
import {apiRequest} from '../api/apiClient';
import {getUserIdFromToken} from '../api/profileApi';

interface CredEntry {
  id: string; imageUri?: string;
  imageBase64?: string; imageFilename?: string;
  credentialName: string; country: string; organisationName: string;
  issueMonth: string; issueYear: string; // DateRow uses full month names
}

const newEntry = (): CredEntry => ({
  id: Date.now().toString(),
  credentialName:'', country:'', organisationName:'', issueMonth:'', issueYear:'',
});

// Backend months are "Jan"…"Dec" (edit-profile/options); the picker shows full names.
const FULL_MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const toFullMonth = (m: string) => FULL_MONTHS.find(f => f.toLowerCase().startsWith(String(m || '').trim().toLowerCase().slice(0, 3))) || '';
// "2021-01-15" / "Jan 2021" / {issue_month, issue_year} → {month, year}
const readIssue = (c: any): {month: string; year: string} => {
  if (c?.issue_month || c?.issue_year) return {month: toFullMonth(c.issue_month || ''), year: String(c.issue_year || '')};
  const raw = String(c?.issue_date || c?.issued || '');
  const iso = raw.match(/^(\d{4})-(\d{2})/);
  if (iso) return {month: FULL_MONTHS[Number(iso[2]) - 1] || '', year: iso[1]};
  const txt = raw.match(/([A-Za-z]+)\s+(\d{4})/);
  if (txt) return {month: toFullMonth(txt[1]), year: txt[2]};
  return {month: '', year: ''};
};

// Confirmed real field IDs (Postman, group 7 "Certificates", first entry) — load only.
const FIELD = {
  image: 1188,
  credentialName: 1193,
  organisationName: 1198,
  location: 1203,
};

const EditCredential = ({navigation, route}: any) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loading, setLoading]       = useState(false);
  const [userId, setUserId]         = useState<number|null>(null);
  const [entries, setEntries]       = useState<CredEntry[]>([newEntry()]);
  // List-then-edit: this screen edits ONE entry (route param `index`), or adds
  // one (`addNew`). The rest are kept as loaded and saved back unchanged.
  const editIndex: number | undefined = typeof route?.params?.index === 'number' ? route.params.index : undefined;
  const [editId, setEditId]         = useState<string | null>(null);
  const [isNew, setIsNew]           = useState<boolean>(!!route?.params?.addNew);
  const [tried, setTried]           = useState(false); // show required errors after a Save attempt
  const req = (v: string) => (tried && !String(v || '').trim() ? REQUIRED_MSG : undefined);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const uid = await getUserIdFromToken();
      setUserId(uid);
      if (!uid) return;
      // member-profile.credentials[] (every credential); older data falls
      // back to the single xProfile credential.
      const mp = await apiRequest(`${BASE}/custom/v1/member-profile/${uid}`).catch(() => null);
      let loaded: CredEntry[] = (Array.isArray(mp?.credentials) ? mp.credentials : []).map((c: any, i: number) => ({
        id: `${Date.now()}-${i}`,
        credentialName: c.name || c.credential_name || '',
        country: c.country || c.location || '',
        organisationName: c.organisation || c.organization || '',
        issueMonth: readIssue(c).month,
        issueYear: readIssue(c).year,
        imageUri: /^https?:\/\//.test(c.image_url || c.image || '') && !/\.svg(\?|$)/i.test(c.image_url || c.image || '') ? (c.image_url || c.image) : undefined,
      }));
      if (!loaded.length) {
        const groups = await loadXProfileGroups(uid);
        const byId: Record<number, string> = {};
        for (const gk of Object.keys(groups)) {
          const fields = groups[gk]?.fields || {};
          for (const fk of Object.keys(fields)) {
            byId[Number(fk)] = fields[fk]?.value?.raw || '';
          }
        }
        if (byId[FIELD.credentialName]) {
          loaded = [{
            ...newEntry(),
            credentialName: byId[FIELD.credentialName] || '',
            country: byId[FIELD.location] || '',
            organisationName: byId[FIELD.organisationName] || '',
          }];
        }
      }
      const addNew = !!route?.params?.addNew;
      const isNewNow = addNew && loaded.length < 5;
      const list = isNewNow || !loaded.length ? [...loaded, newEntry()] : loaded;
      setEntries(list);
      setIsNew(isNewNow || !loaded.length);
      setEditId((isNewNow || !loaded.length) ? list[list.length - 1].id : (list[editIndex ?? 0] || list[0]).id);
    } catch (e) { console.log('[EditCred] load', e); }
  };

  const update = (id: string, key: keyof CredEntry, val: any) =>
    setEntries(prev => prev.map(e => e.id === id ? {...e, [key]: val} : e));

  const handleSave = async (list: CredEntry[] = entries, deleted = false) => {
    if (!userId) return;
    if (!deleted) {
      setTried(true);
      const e = entries.find(x => x.id === editId) || entries[0];
      if (!e || ![e.credentialName, e.country, e.issueMonth, e.issueYear, e.organisationName].every(v => String(v || '').trim())) return;
    }
    setLoading(true);
    try {
      const payload = list.slice(0, 5).map(entry => {
        const e: any = {
          name: entry.credentialName,
          organisation: entry.organisationName,
          country: entry.country,
          // Issue date (Junaid, 17 Dec): issue_month "Jan"…"Dec", issue_year a number.
          // Required for a new or edited credential (else 422). Older credentials
          // with no date — or only a year — go back exactly as loaded, with null.
          issue_month: entry.issueMonth ? entry.issueMonth.slice(0, 3) : null,
          issue_year: entry.issueYear ? Number(entry.issueYear) : null,
        };
        if (entry.imageBase64) {
          e.image_base64 = entry.imageBase64;
          e.image_filename = entry.imageFilename;
        }
        return e;
      });

      await saveEditProfileCredentials(userId, payload);
      goBackWithToast(navigation, deleted ? 'Credential deleted' : 'Your credential has been saved');
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to save.');
    } finally { setLoading(false); }
  };

  // Figma "Delete this credential?" pop-up (DS Feedback/Confirm Pop-up).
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
      <ScrollView contentContainerStyle={st.content} showsVerticalScrollIndicator={false}>
        <BackBtn onPress={() => navigation?.goBack()} />
        <PageHeader title={isNew ? 'Add credential' : 'Edit credential'} />

        {shown.map((entry, idx) => (
          <View key={entry.id}>
            {idx > 0 && (
              <View style={st.entryHeader}>
                <Text style={st.entryNum}>{`Credential ${idx + 1}`}</Text>
                <TouchableOpacity onPress={() => setEntries(p => p.filter(e => e.id !== entry.id))}>
                  <Text style={st.removeText}>{'Remove'}</Text>
                </TouchableOpacity>
              </View>
            )}
            <ImageUpload
              label="Credential Image"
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
            {/* Fields card (Figma "Add credential") */}
            <View style={st.card}>
              <Field label="Credential Name" value={entry.credentialName} onChangeText={v => update(entry.id,'credentialName',v)} placeholder="Ex: Certified Project Management Diploma" required error={req(entry.credentialName)} />
              <SearchableDropdown label="Country" value={entry.country} options={COUNTRIES} onSelect={v => update(entry.id,'country',v)} placeholder="Country" required showFlags={true} navigation={navigation} error={req(entry.country)} />
              <DateRow
                label="Issue Date" required
                month={entry.issueMonth} year={entry.issueYear}
                onMonth={v => update(entry.id,'issueMonth',v)}
                onYear={v => update(entry.id,'issueYear',v)}
                monthError={req(entry.issueMonth)}
                yearError={req(entry.issueYear)}
              />
              <Field label="Organisation Name" value={entry.organisationName} onChangeText={v => update(entry.id,'organisationName',v)} placeholder="Ex: Institute of Project Management" required error={req(entry.organisationName)} />
            </View>
            {idx < shown.length - 1 && <Divider />}
          </View>
        ))}

        {!isNew ? (
          <TouchableOpacity style={sh.deleteRow} onPress={confirmDelete} activeOpacity={0.7}>
            <TrashIcon />
            <Text style={sh.deleteRowText}>{'Delete credential'}</Text>
          </TouchableOpacity>
        ) : null}
        <SaveCancelRow onSave={() => handleSave()} onCancel={() => navigation?.goBack()} loading={loading} />
        <View style={{height:40}} />
      </ScrollView>
      <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
      <ConfirmPopup
        visible={confirmOpen}
        title="Delete this credential?"
        message="This can't be undone."
        onCancel={() => setConfirmOpen(false)}
        onConfirm={doDelete}
      />
    </View>
  );
};

const st = StyleSheet.create({
  // Fields card — light border, radius 8, padding 16
  card: {borderWidth: 1, borderColor: '#E8E9F1', borderRadius: 8, padding: 16, paddingBottom: 0, marginBottom: 16},
  container: {flex:1, backgroundColor:'#FFF'},
  content: {paddingHorizontal:20, paddingTop:20, paddingBottom:40},
  entryHeader: {flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:12},
  entryNum: {fontSize:14, fontFamily:'Runda-Bold', color:'#192546', letterSpacing:0.09},
  removeText: {fontSize:13, color:'#ED3241', fontFamily:'Runda-Bold'},
});

export default EditCredential;
