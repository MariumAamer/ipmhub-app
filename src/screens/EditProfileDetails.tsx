/* eslint-disable prettier/prettier */
/**
 * EditProfileDetails — First Name, Last Name, Job Title, Company,
 * LinkedIn URL, Country, About Me
 *
 * Loads via GET /custom/v1/member-profile/{id}'s `basic` object (same
 * confirmed source MemberProfileScreen's header uses). Saves via Robby's
 * dedicated POST /custom/v1/edit-profile/basic — replaces the old per-field
 * xProfile POST loop entirely.
 */
import React, {useState, useEffect} from 'react';
import {View, Text, Image, TouchableOpacity, ActivityIndicator, StyleSheet, StatusBar, Alert, Platform} from 'react-native';
import {KeyboardAwareScrollView} from 'react-native-keyboard-aware-scroll-view';
import AppHeader from '../components/AppHeader';
import ProfileDrawer from '../components/ProfileDrawer';
import {
  BackBtn, PageHeader, Field, Dropdown, SearchableDropdown, SaveCancelRow, sh, BASE, COUNTRIES,
  saveEditProfileBasic, getEditProfileOptions, REQUIRED_MSG, goBackWithToast, useSavedToast, choiceLabel, choiceValue, normalizeChoice, ChoiceOpt,
} from '../components/editShared';
import {apiRequest} from '../api/apiClient';
import {getUserIdFromToken} from '../api/profileApi';
import {INDUSTRIES} from '../config/industries';
import SuccessToast from '../components/SuccessToast';

const YEAR_OPTIONS = Array.from({length: 61}, (_, i) => String(i)); // years_of_experience 0–60

// Gravatar / BuddyBoss "mystery man" defaults count as no photo.
const isRealPhoto = (url: string) =>
  !!url && !/mystery|gravatar\.com\/avatar\/[0-9a-f]+\?d=|default-avatar|avatar-default/i.test(url);

const EditProfileDetails = ({navigation, route}: any) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loading,    setLoading]    = useState(false);
  const [fetching,   setFetching]   = useState(true);
  const [userId,     setUserId]     = useState<number|null>(null);

  const [firstName,  setFirstName]  = useState('');
  const [lastName,   setLastName]   = useState('');
  const [jobTitle,   setJobTitle]   = useState('');
  const [company,    setCompany]    = useState('');
  const [linkedin,   setLinkedin]   = useState('');
  const [country,    setCountry]    = useState('');
  const [aboutMe,    setAboutMe]    = useState('');
  const [avatarUrl,  setAvatarUrl]  = useState('');
  const [coverUrl,   setCoverUrl]   = useState('');
  const [coverBusy,  setCoverBusy]  = useState(false);
  const [industry,   setIndustry]   = useState('');   // options value
  const [years,      setYears]      = useState('');   // '0'–'60'
  const [yearsBand,  setYearsBand]  = useState('');   // e.g. "3–5" — older profiles only have the band
  const [tried,      setTried]      = useState(false); // show required errors after a Save attempt
  const req = (v: string) => (tried && !v.trim() ? REQUIRED_MSG : undefined);
  const [industries, setIndustries] = useState<ChoiceOpt[]>(INDUSTRIES.map(i => ({value: i.label, label: i.label})));

  // ChangeProfilePhoto hands the new photo back here ({uri, ts}; '' = removed).
  const avatarUpdate = route?.params?.avatarUpdate;
  const [savedToast, clearSavedToast] = useSavedToast(route);
  useEffect(() => {
    if (avatarUpdate) setAvatarUrl(avatarUpdate.uri || '');
  }, [avatarUpdate?.ts]);

  useEffect(() => { loadProfile(); }, []);

  const loadProfile = async () => {
    setFetching(true);
    try {
      const uid = await getUserIdFromToken();
      setUserId(uid);
      if (!uid) return;

      const [mp, opts] = await Promise.all([
        apiRequest(`${BASE}/custom/v1/member-profile/${uid}`),
        getEditProfileOptions(),
      ]);
      const basic = mp?.basic || {};
      const inds = opts?.industries?.length ? opts.industries : industries;
      if (opts?.industries?.length) setIndustries(opts.industries);
      setIndustry(normalizeChoice(inds, basic.industry || ''));
      const y = basic.years_of_experience;
      setYears(y === null || y === undefined || y === '' ? '' : String(y));
      setYearsBand(basic.years_of_experience_band || '');

      setFirstName(basic.first_name || '');
      setLastName(basic.last_name || '');
      setJobTitle(basic.headline || '');
      setCountry(basic.country || '');
      setCompany(basic.company || '');
      setLinkedin(basic.linkedin || '');
      setAboutMe(basic.about || '');
      setAvatarUrl(basic.avatar_url || '');
      setCoverUrl(basic.cover_url || ''); // "" when there's no cover
    } catch (e) {
      console.log('[EditProfile] load error', e);
    } finally {
      setFetching(false);
    }
  };

  // Change cover — opens the Edit cover screen (crop, zoom, IPM library).
  const changeCover = () => {
    if (coverBusy) return;
    navigation?.navigate('EditCover', {returnTo: 'EditProfileDetails'});
  };
  // EditCover hands back {coverUpdate: {uri, ts}} ('' = removed)
  const coverUpdate = route?.params?.coverUpdate;
  useEffect(() => {
    if (coverUpdate) setCoverUrl(coverUpdate.uri || '');
  }, [coverUpdate?.ts]);
  const handleSave = async () => {
    if (!userId) return;
    setTried(true);
    if (![firstName, lastName, jobTitle, company].every(v => v.trim())) return;
    setLoading(true);
    try {
      await saveEditProfileBasic(userId, {
        first_name: firstName,
        last_name: lastName,
        headline: jobTitle,
        company,
        linkedin,
        country,
        about: aboutMe,
        // Only send when set and valid (industry must be an options value; years 0–60)
        ...(industry && industries.some(o => o.value === industry) ? {industry} : {}),
        ...(years !== '' ? {years_of_experience: Math.max(0, Math.min(60, Number(years) || 0))} : {}),
      });

      // Keep the WP display name in sync too (separate system from the
      // custom edit-profile endpoint).
      if (firstName || lastName) {
        await apiRequest(`${BASE}/wp/v2/users/${userId}`, 'POST', {
          first_name: firstName,
          last_name: lastName,
          name: `${firstName} ${lastName}`.trim(),
        }).catch(() => {});
      }

      goBackWithToast(navigation, 'Your profile has been saved');
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to save. Please try again.');
    } finally {
      setLoading(false);
    }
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
          title="Profile"
          subtitle="Update your personal details and professional summary."
        />

        {/* Cover + photo card (Figma) */}
        <View style={st.mediaCard}>
          <View style={st.cover}>
            {coverUrl
              ? <Image source={{uri: coverUrl}} style={st.coverImg} resizeMode="cover" />
              : <View style={[st.coverImg, {backgroundColor: '#1A3A6B'}]} />}
            <TouchableOpacity style={st.coverBtn} onPress={changeCover} activeOpacity={0.8}>
              {coverBusy
                ? <ActivityIndicator size="small" color="#0C4D91" />
                : <Text style={st.coverBtnText}>{'Change cover'}</Text>}
            </TouchableOpacity>
          </View>
          <View style={st.photoRow}>
            <View style={st.avatarWrap}>
              {isRealPhoto(avatarUrl)
                ? <Image source={{uri: avatarUrl}} style={st.avatar} />
                : <View style={[st.avatar, {backgroundColor: '#D9D9D9'}]} />}
            </View>
            <TouchableOpacity
              style={st.photoBtn}
              activeOpacity={0.7}
              onPress={() => navigation?.navigate('ChangeProfilePhoto', {returnTo: 'EditProfileDetails'})}>
              <Text style={st.photoBtnText}>{'Change photo'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {fetching ? (
          <Text style={st.loading}>{'Loading...'}</Text>
        ) : (
          <>
            <Field label="First Name" value={firstName} onChangeText={setFirstName}
              placeholder="First Name" required error={req(firstName)} />
            <Field label="Last Name" value={lastName} onChangeText={setLastName}
              placeholder="Last Name" required error={req(lastName)} />
            <Field label="Job Title" value={jobTitle} onChangeText={setJobTitle}
              placeholder="e.g. Project Manager" required error={req(jobTitle)} />
            <Field label="Company" value={company} onChangeText={setCompany}
              placeholder="e.g. Company Name" required error={req(company)} />
            <SearchableDropdown
              label="Industry"
              value={choiceLabel(industries, industry)}
              options={industries.map(o => o.label)}
              onSelect={v => setIndustry(choiceValue(industries, v))}
              placeholder="Please Select"
              navigation={navigation}
            />
            <SearchableDropdown label="Country" value={country} options={COUNTRIES} onSelect={setCountry} showFlags navigation={navigation} />
            <Dropdown
              label="Years of experience"
              value={years}
              options={YEAR_OPTIONS}
              onSelect={setYears}
              // Junaid: show years_of_experience_band when the number is null
              placeholder={yearsBand ? `${yearsBand} years` : 'Please Select'}
            />
            <Field label="LinkedIn URL" value={linkedin} onChangeText={setLinkedin}
              placeholder="https://linkedin.com/in/yourname" info keyboardType="url" />
            <Field label="About Me" value={aboutMe} onChangeText={setAboutMe}
              placeholder="Write a short bio about yourself..." multiline />
          </>
        )}

        <SaveCancelRow onSave={handleSave} onCancel={() => navigation?.goBack()} loading={loading} />
        <View style={{height: 40}} />
      </KeyboardAwareScrollView>

      <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
      <SuccessToast visible={!!savedToast} message={savedToast || ''} onHide={clearSavedToast} />
    </View>
  );
};

const st = StyleSheet.create({
  container: {flex:1, backgroundColor:'#FFF'},
  content:   {paddingHorizontal:20, paddingTop:20, paddingBottom:40},
  loading:   {color:'#888', textAlign:'center', marginTop:40},

  mediaCard: {
    borderWidth: 1, borderColor: '#E8E9F1', borderRadius: 8,
    padding: 16, marginBottom: 24, backgroundColor: '#FFF',
  },
  cover:    {height: 84, borderRadius: 8, overflow: 'hidden'},
  coverImg: {width: '100%', height: '100%'},
  // Change cover — white chip, top-right of the cover (height 30, padding 14, radius 5)
  coverBtn: {
    position: 'absolute', top: 8, right: 8,
    height: 30, paddingHorizontal: 14, borderRadius: 5,
    backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
  },
  coverBtnText: {color: '#0C4D91', fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},
  // Avatar overlaps the bottom of the cover; Change photo sits beside it
  photoRow:   {flexDirection: 'row', alignItems: 'flex-end', marginTop: -40, paddingLeft: 8, gap: 12},
  avatarWrap: {width: 84, height: 84, borderRadius: 42, borderWidth: 3, borderColor: '#FFF', backgroundColor: '#FFF', overflow: 'hidden'},
  avatar:     {width: '100%', height: '100%'},
  // Change photo — outlined (height 32, padding 16, radius 5, border #0C4D91)
  photoBtn: {
    height: 32, paddingHorizontal: 16, borderRadius: 5, marginBottom: 6,
    borderWidth: 1, borderColor: '#0C4D91', alignItems: 'center', justifyContent: 'center',
  },
  photoBtnText: {color: '#0C4D91', fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},
});

export default EditProfileDetails;
