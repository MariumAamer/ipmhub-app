/* eslint-disable prettier/prettier */
/**
 * EditAboutScreen — Figma "ProjectProfile · Edit profile · About".
 * Opened from the ✎ on the ProjectProfile "About" card (and "Write your intro").
 *
 * One field (About me) in a card, then Cancel / Save changes.
 *
 * Save goes through POST /custom/v1/edit-profile/basic. That call saves the
 * whole "basic" block, so the current values are loaded first and sent back
 * unchanged with the new About text — nothing else on the profile is cleared.
 */
import React, {useEffect, useState} from 'react';
import {View, Text, TextInput, StyleSheet, StatusBar, Alert, Platform} from 'react-native';
import {KeyboardAwareScrollView} from 'react-native-keyboard-aware-scroll-view';
import AppHeader from '../components/AppHeader';
import ProfileDrawer from '../components/ProfileDrawer';
import {
  BackBtn, PageHeader, SaveCancelRow, BASE, saveEditProfileBasic, goBackWithToast,
} from '../components/editShared';
import {apiRequest} from '../api/apiClient';
import {getUserIdFromToken} from '../api/profileApi';

const NAVY = '#192546';

const EditAboutScreen = ({navigation}: any) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [userId, setUserId] = useState<number | null>(null);
  const [basic, setBasic] = useState<any>(null);
  const [about, setAbout] = useState('');
  const [fetching, setFetching] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const uid = await getUserIdFromToken();
        setUserId(uid);
        if (!uid) return;
        const mp = await apiRequest(`${BASE}/custom/v1/member-profile/${uid}`);
        const b = mp?.basic || {};
        setBasic(b);
        setAbout(b.about || '');
      } catch (e) {
        console.log('[EditAbout] load', e);
      } finally {
        setFetching(false);
      }
    })();
  }, []);

  const handleSave = async () => {
    // Never save before the current profile has loaded — that would blank it.
    if (!userId || !basic || saving) return;
    setSaving(true);
    try {
      const y = basic.years_of_experience;
      await saveEditProfileBasic(userId, {
        first_name: basic.first_name || '',
        last_name: basic.last_name || '',
        headline: basic.headline || '',
        company: basic.company || '',
        linkedin: basic.linkedin || '',
        country: basic.country || '',
        about: about.trim(),
        ...(basic.industry ? {industry: basic.industry} : {}),
        ...(y !== null && y !== undefined && y !== '' ? {years_of_experience: Number(y)} : {}),
      });
      goBackWithToast(navigation, 'Your profile has been saved');
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to save. Please try again.');
    } finally {
      setSaving(false);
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
        <PageHeader title="Edit about" />

        {fetching ? (
          <Text style={st.loading}>{'Loading...'}</Text>
        ) : (
          <>
            {/* Card: label + 160px text box */}
            <View style={st.card}>
              <View style={st.field}>
                <Text style={st.label}>{'About me'}</Text>
                <TextInput
                  style={st.input}
                  value={about}
                  onChangeText={setAbout}
                  placeholder="Write a short bio about yourself..."
                  placeholderTextColor="#AAAAAA"
                  multiline
                  textAlignVertical="top"
                />
              </View>
            </View>

            <SaveCancelRow onSave={handleSave} onCancel={() => navigation?.goBack()} loading={saving} />
          </>
        )}
        <View style={{height: 40}} />
      </KeyboardAwareScrollView>
      <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );
};

const st = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#FFF'},
  content: {paddingHorizontal: 16, paddingTop: 20, paddingBottom: 40},
  loading: {color: '#888', textAlign: 'center', marginTop: 40},
  // Card — padding 16, gap 16, radius 8.201, border 1.367 #E8E9F1, white
  card: {
    alignSelf: 'stretch', padding: 16, gap: 16, marginBottom: 16,
    borderRadius: 8.201, borderWidth: 1.367, borderColor: '#E8E9F1', backgroundColor: '#FFF',
  },
  field: {alignSelf: 'stretch', gap: 8},
  // Heading/H5
  label: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},
  // Text box — 160 tall, padding 12/15.251, radius 5, border #C5C6CC; Body M
  input: {
    alignSelf: 'stretch', height: 160,
    paddingTop: 12, paddingBottom: 12, paddingHorizontal: 15.251,
    borderRadius: 5, borderWidth: 1, borderColor: '#C5C6CC', backgroundColor: '#FFF',
    color: NAVY, fontFamily: 'Runda-Normal', fontSize: 14, fontWeight: '400', lineHeight: 18,
  },
});

export default EditAboutScreen;
