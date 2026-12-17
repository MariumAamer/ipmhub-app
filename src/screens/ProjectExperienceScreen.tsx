/* eslint-disable prettier/prettier */
/**
 * ProjectExperienceScreen — full-page lists for the ProjectProfile:
 *  - route ProjectExperienceList → "Owner · Projects" (every project)
 *  - route WorkExperienceList    → Work Experience + Education (every entry)
 * Opened from "Show all (N)" on those cards.
 * Params: {userId: number, isOwn?: boolean}.
 *
 * Re-fetches /custom/v1/member-profile/{userId} on every focus so the list
 * is current after Edit Projects, then renders the same Project Experience
 * card with every project (`full`).
 */
import React, {useCallback, useEffect, useState} from 'react';
import {View, ScrollView, StatusBar, StyleSheet, ActivityIndicator} from 'react-native';
import AppHeader from '../components/AppHeader';
import ProfileDrawer from '../components/ProfileDrawer';
import BackButton from '../components/BackButton';
import SuccessToast from '../components/SuccessToast';
import {useSavedToast} from '../components/editShared';
import {apiRequest} from '../api/apiClient';
import {ProjectExperienceCard, WorkExperienceCard, EducationCard} from './MemberProfileScreen';

const BASE = 'https://hub.instituteprojectmanagement.com/wp-json';

const ProjectExperienceScreen = ({navigation, route}: any) => {
  const [savedToast, clearSavedToast] = useSavedToast(route);
  const {userId, isOwn} = route?.params || {};
  const [profileData, setProfileData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const load = useCallback(async () => {
    if (!userId) { setLoading(false); return; }
    try {
      const mp = await apiRequest(`${BASE}/custom/v1/member-profile/${userId}`);
      setProfileData(mp || null);
    } catch {
      // keep whatever was shown
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
    const unsub = navigation?.addListener?.('focus', load);
    return unsub;
  }, [navigation, load]);

  return (
    <View style={st.container}>
      <StatusBar barStyle="dark-content" />
      <AppHeader navigation={navigation} onDrawerOpen={() => setDrawerOpen(true)} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom: 40}}>
        <View style={st.backRow}>
          <BackButton navigation={navigation} />
        </View>
        {loading && !profileData ? (
          <ActivityIndicator style={{marginTop: 40}} color="#0C4D91" />
        ) : route?.name === 'WorkExperienceList' ? (
          <>
            <WorkExperienceCard profileData={profileData} loading={false} isOwn={!!isOwn} navigation={navigation} userId={userId} full />
            <EducationCard profileData={profileData} loading={false} isOwn={!!isOwn} navigation={navigation} userId={userId} full />
          </>
        ) : (
          <ProjectExperienceCard
            profileData={profileData}
            loading={false}
            isOwn={!!isOwn}
            navigation={navigation}
            userId={userId}
            full
          />
        )}
      </ScrollView>
      <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
      <SuccessToast visible={!!savedToast} message={savedToast || ''} onHide={clearSavedToast} />
    </View>
  );
};

const st = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#FFF'},
  backRow: {paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8},
});

export default ProjectExperienceScreen;
