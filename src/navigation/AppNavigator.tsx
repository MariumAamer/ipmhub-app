/* eslint-disable prettier/prettier */
import React, {useEffect, useState} from 'react';
import {Linking, Platform} from 'react-native';
import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import * as Keychain from 'react-native-keychain';
// SafeAreaProvider is what actually measures the real per-device insets
// (status bar height, notch/cutout, gesture nav bar / 3-button nav bar) and
// feeds them to every useSafeAreaInsets()/SafeAreaView call in the app. It
// was missing entirely — screens calling useSafeAreaInsets() (e.g.
// OnboardingScreen) were silently getting back {top:0,bottom:0,left:0,right:0}
// with no provider mounted, and every other screen instead hand-guessed the
// top inset with `Platform.OS === 'android' ? StatusBar.currentHeight : ...`
// (AppHeader, ProfileDrawer, WelcomeScreen, ForumTopicScreen, etc). That
// guess only ever accounted for the status bar, never the bottom gesture/
// nav bar, and isn't reliable across every Android status-bar/notch
// configuration — hence content sitting under the clock/battery icons on
// some phones, and tappable buttons hidden behind the Android back/
// multitasking bar at the bottom on others. Mounting SafeAreaProvider once
// here, at the true root, makes real device insets available everywhere.
import {SafeAreaProvider} from 'react-native-safe-area-context';

import SplashScreen from '../screens/SplashScreen';
import OnboardingScreen from '../screens/OnboardingScreen';
import SignUpScreen from '../screens/SignUpScreen';
import SignInScreen from '../screens/SignInScreen';
import VerifyEmailScreen from '../screens/VerifyEmailScreen';
import WelcomeScreen from '../screens/WelcomeScreen';
import ProfileSetupScreen from '../screens/ProfileSetupScreen';
import CongratulationsScreen from '../screens/CongratulationsScreen';
import CreatePostScreen from '../screens/CreatePostScreen';
import ScheduledPostsScreen from '../screens/ScheduledPostsScreen';
import ResourceDetailScreen from '../screens/ResourceDetailScreen';
import ArticleSubmissionScreen from '../screens/ArticleSubmissionScreen';
import CoursesScreen from '../screens/CoursesScreen';
import CourseDetailScreen from '../screens/CourseDetailScreen';
import MentorApplicationScreen from '../screens/MentorApplicationScreen';
import BottomTabNavigator from './BottomTabNavigator';
import AccountSettingsScreen from '../screens/AccountSettingsScreen';
import ChangePasswordScreen from '../screens/ChangePasswordScreen';
import ChangeEmailScreen from '../screens/ChangeEmailScreen';
import SetPasswordScreen from '../screens/SetPasswordScreen';
import BlockedMembersScreen from '../screens/BlockedMembersScreen';
import MemberProfileScreen from '../screens/MemberProfileScreen';
import ChangeProfilePhotoScreen from '../screens/ChangeProfilePhotoScreen';
import EditProfileScreen from '../screens/EditProfileScreen';
import EditProfileDetails from '../screens/EditProfileDetails';
import EditAboutScreen from '../screens/EditAboutScreen';
import EditCoverScreen from '../screens/EditCoverScreen';
import EditSectionListScreen from '../screens/EditSectionListScreen';
import EditExperience from '../screens/EditExperience';
import EditEducation from '../screens/EditEducation';
import EditCredential from '../screens/EditCredential';
import EditSpecialities from '../screens/EditSpecialities';
import EditProject from '../screens/EditProject';
import ForumTopicScreen from '../screens/ForumTopicScreen';
import ReplyToDiscussionScreen from '../screens/ReplyToDiscussionScreen';
import ShareLinkedInScreen from '../screens/ShareLinkedInScreen';
import CertificationsScreen from '../screens/CertificationsScreen';
import LessonDetailScreen from '../screens/LessonDetailScreen';
import ForgptPasswordScreen from '../screens/ForgotPasswordScreen';
import EventsScreen from '../screens/EventsScreen';
import EventDetailScreen from '../screens/EventDetailScreen';
import EventThankYouScreen from '../screens/EventThankYouScreen';
import DMListScreen from '../screens/DMListScreen';
import DMConversationScreen from '../screens/DMConversationScreen';
import DMNewMessageScreen from '../screens/DMNewMessageScreen';
import DMMembersScreen from '../screens/DMMembersScreen';
import StoreScreen from '../screens/StoreScreen';
import BadgesScreen from '../screens/BadgesScreen';
import StepContentScreen from '../screens/StepContentScreen';
import QuizScreen from '../screens/QuizScreen';
import CommentsScreen from '../screens/CommentsScreen';
import PrivacyPolicyScreen from '../screens/PrivacyPolicyScreen';
import CommunityGuidelinesScreen from '../screens/CommunityGuidelinesScreen';
import DeleteAccountScreen from '../screens/DeleteAccountScreen';
import ConfirmDeleteScreen from '../screens/ConfirmDeleteScreen';
import DeleteAccountResultScreen from '../screens/DeleteAccountResultScreen';
import ScheduledDeletionSheetHost from '../components/ScheduledDeletionSheetHost';
import DownloadMyDataScreen from '../screens/DownloadMyDataScreen';
import HelpSupportScreen from '../screens/HelpSupportScreen';
import SubmitEnquiryScreen from '../screens/SubmitEnquiryScreen';
import MentorshipSupportScreen from '../screens/MentorshipSupportScreen';
import NewDiscussionScreen from '../screens/NewDiscussionScreen';
import OptionPickerScreen from '../screens/OptionPickerScreen';
import LikedByScreen from '../screens/LikedByScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import PDUsTrackerScreen from '../screens/PDUsTrackerScreen';
import AddEditCPDRecordScreen from '../screens/AddEditCPDRecordScreen';
import GlossaryScreen from '../screens/GlossaryScreen'
import WebinarDetailScreen from '../screens/WebinarDetailScreen';
import PMDirectoryScreen from '../screens/PMDirectoryScreen';
import ProjectExperienceScreen from '../screens/ProjectExperienceScreen';
import MemberActivityScreen from '../screens/MemberActivityScreen';
import MemberConnectionsScreen from '../screens/MemberConnectionsScreen';
import PMProjectDetailScreen from '../screens/PMProjectDetailScreen';
import MembersScreen from '../screens/MembersScreen';
import ChoosePlanScreen from '../screens/ChoosePlanScreen';
import ComparePlansScreen from '../screens/ComparePlansScreen';
import MembershipWelcomeScreen from '../screens/MembershipWelcomeScreen';
import MyMembershipScreen from '../screens/MyMembershipScreen';


const Stack = createNativeStackNavigator();

// ─── Global deep-link handling ─────────────────────────────────────────────
// Previously, deep links (like the account activation email link) had NO
// app-wide handling at all — only ForgotPasswordScreen had a screen-local
// Linking listener, which only works if that screen already happens to be
// mounted. A cold app start (app fully closed, user taps a link in email)
// had nowhere to route to, regardless of whether Android correctly handed
// the URL to the app or not.
//
// navigationRef lets us imperatively navigate from outside of any specific
// screen component, once the navigator itself has mounted (onReady below) —
// needed because Linking.getInitialURL() can resolve before React
// Navigation is ready to accept a .navigate() call.
export const navigationRef = createNavigationContainerRef();

const handleDeepLink = (url: string | null) => {
  if (!url || !navigationRef.isReady()) return;

  // Account activation: https://hub.instituteprojectmanagement.com/activated/?key=...
  // SignInScreen already supports route.params.verified (shows the
  // "✓ Account verified!" banner) — it just never had anything wiring a
  // real link to it before now.
  // Matches https://…/activated/?key=… AND the custom-scheme hand-off from the
  // website's bounce page (ipmhub://activated, ipmhub://activate,
  // ipmhub://verified). Only the part before "?" is checked so an unrelated
  // deep link's query string (e.g. a LinkedIn code) can never match by accident.
  if (/activat|verified/i.test(url.split('?')[0])) {
    // We were previously showing "✓ Account verified!" purely because the
    // URL's path LOOKED like an activation link — never because anything
    // confirmed the key was actually accepted. A bad, expired, or
    // already-used key still hit this branch and showed success, which is
    // exactly how the app ended up showing "verified" and then a "not
    // activated" login error together.
    //
    // TODO(Robby): confirm the actual param(s) the /activated/ bounce page
    // appends on each outcome — this checks the common candidates
    // (status/result/error/success) as a best-effort guess in the
    // meantime. If the bounce page currently sends NO signal at all on
    // failure (i.e. a bad key redirects the same as a good one), this
    // can't be fully fixed client-side — the only reliable source of
    // truth is the server, so that page needs to append something we can
    // read, or the app needs a dedicated "is this account active" endpoint
    // to call before showing success.
    const query = url.split('?')[1] || '';
    const params = new URLSearchParams(query);
    const status = (params.get('status') || params.get('result') || '').toLowerCase();
    const success = (params.get('success') || '').toLowerCase();
    const looksFailed =
      !!params.get('error') ||
      ['fail', 'failed', 'error', 'invalid', 'expired'].some(s => status.includes(s)) ||
      success === 'false' ||
      success === '0';

    if (looksFailed) {
      navigationRef.navigate('SignIn' as never, {activationFailed: true} as never);
    } else {
      navigationRef.navigate('SignIn' as never, {verified: true} as never);
    }
    return;
  }

  // Password reset: ipmhub://reset-password?key=...&login=...
  // ForgotPasswordScreen already parses key/login itself via its own
  // Linking listener, but that only works if the screen is already
  // mounted. On a cold start (app closed, user taps the "create new
  // password" email link) there was previously nowhere to route to at
  // all, so the link just opened in Safari/Chrome and stayed there.
  // We still navigate with the raw key/login params here so
  // ForgotPasswordScreen can jump straight to the changePassword stage
  // even before its own listener has a chance to run.
  if (url.includes('reset-password')) {
    const query = url.split('?')[1] || '';
    const params = new URLSearchParams(query);
    const key = params.get('key');
    const login = params.get('login');
    if (key && login) {
      navigationRef.navigate('ForgotPassword' as never, {key, login} as never);
    } else {
      navigationRef.navigate('ForgotPassword' as never);
    }
  }
};

const AppNavigator = () => {
  const [isNavReady, setIsNavReady] = useState(false);

  useEffect(() => {
    if (!isNavReady) return;
    Linking.getInitialURL().then(handleDeepLink);
    const sub = Linking.addEventListener('url', ({url}) => handleDeepLink(url));
    return () => sub.remove();
  }, [isNavReady]);

  return (
    // SafeAreaProvider must sit above NavigationContainer (and everything
    // else) so that every screen — regardless of how deep it is in the
    // stack — can call useSafeAreaInsets()/SafeAreaView and get real,
    // device-measured insets instead of zeros or a hand-guessed constant.
    <SafeAreaProvider>
      <NavigationContainer
        ref={navigationRef}
        onReady={() => setIsNavReady(true)}>
        <Stack.Navigator screenOptions={{headerShown: false}}>
        <Stack.Screen name="Splash"           component={SplashScreen} />
        <Stack.Screen name="Onboarding"       component={OnboardingScreen} />
        <Stack.Screen name="SignIn"           component={SignInScreen} />
        <Stack.Screen name="ForgotPassword"   component={ForgptPasswordScreen} />
        <Stack.Screen name="SignUp"           component={SignUpScreen} />
        <Stack.Screen name="CommunityGuidelines" component={CommunityGuidelinesScreen} />
        <Stack.Screen name="VerifyEmail"      component={VerifyEmailScreen} />
        <Stack.Screen name="Welcome"          component={WelcomeScreen} />
        <Stack.Screen name="ProfileSetup"     component={ProfileSetupScreen} />
        <Stack.Screen name="Congratulations"  component={CongratulationsScreen} />
        <Stack.Screen name="MainApp"          component={BottomTabNavigator} />
        <Stack.Screen name="CreatePost"       component={CreatePostScreen}       options={{presentation: 'modal'}} />
        <Stack.Screen name="ScheduledPosts"   component={ScheduledPostsScreen}   options={{presentation: 'modal'}} />
        <Stack.Screen name="ResourceDetail"   component={ResourceDetailScreen} />
        <Stack.Screen name="MentorApplication" component={MentorApplicationScreen} />
        <Stack.Screen name="ArticleSubmission" component={ArticleSubmissionScreen} />
        <Stack.Screen name="Courses"          component={CoursesScreen} />
        <Stack.Screen name="Settings"         component={AccountSettingsScreen}  options={{headerShown: false}} />
        <Stack.Screen name="ChangePassword"   component={ChangePasswordScreen}   options={{headerShown: false}} />
        <Stack.Screen name="ChangeEmail"      component={ChangeEmailScreen}      options={{headerShown: false}} />
        <Stack.Screen name="SetPassword"      component={SetPasswordScreen}      options={{headerShown: false}} />
        <Stack.Screen name="CourseDetail"     component={CourseDetailScreen} />
        <Stack.Screen name="MemberProfile"    component={MemberProfileScreen} />
        <Stack.Screen name="ChangeProfilePhoto" component={ChangeProfilePhotoScreen} />
        <Stack.Screen name="EditProfile"      component={EditProfileScreen} />
        <Stack.Screen name="EditProfileDetails" component={EditProfileDetails} />
        <Stack.Screen name="EditAbout" component={EditAboutScreen} />
        <Stack.Screen name="EditCover" component={EditCoverScreen} />
        <Stack.Screen name="EditExperienceList" component={EditSectionListScreen} />
        <Stack.Screen name="EditEducationList"  component={EditSectionListScreen} />
        <Stack.Screen name="EditProjectsList"   component={EditSectionListScreen} />
        <Stack.Screen name="EditCredentialList" component={EditSectionListScreen} />
        <Stack.Screen name="EditExperience"   component={EditExperience} />
        <Stack.Screen name="EditEducation"    component={EditEducation} />
        <Stack.Screen name="EditProjects"     component={EditProject} />
        <Stack.Screen name="EditCredential"   component={EditCredential} />
        <Stack.Screen name="EditSpecialities" component={EditSpecialities} />
        <Stack.Screen name="ForumTopic"       component={ForumTopicScreen} />
        <Stack.Screen name="ReplyToDiscussion" component={ReplyToDiscussionScreen} options={{presentation: 'modal'}} />
        <Stack.Screen name="ShareLinkedIn"    component={ShareLinkedInScreen}    options={{presentation: 'modal'}} />
        <Stack.Screen name="Certifications"   component={CertificationsScreen} />
        <Stack.Screen name="LessonDetail"     component={LessonDetailScreen}     options={{headerShown: false}} />
        <Stack.Screen name="Events"           component={EventsScreen}           options={{headerShown: false}} />
        <Stack.Screen name="EventDetail"    component={EventDetailScreen}    options={{headerShown: false}} />
        <Stack.Screen name="EventThankYou" component={EventThankYouScreen}  options={{headerShown: false}} />
        <Stack.Screen name="DMList" component={DMListScreen} options={{headerShown: false}} />
  <Stack.Screen name="DMConversation" component={DMConversationScreen} options={{headerShown: false}} />
  <Stack.Screen name="DMNewMessage" component={DMNewMessageScreen} options={{headerShown: false}} />
  <Stack.Screen name="DMMembers" component={DMMembersScreen} options={{headerShown: false}} />
  {/* Store (prices / external purchase links) is not registered on iOS. */}
  {Platform.OS !== 'ios' && (
    <Stack.Screen name="Store" component={StoreScreen} options={{headerShown: false}} />
  )}
  <Stack.Screen name="Badges" component={BadgesScreen} />
  <Stack.Screen name="StepContent" component={StepContentScreen} />
  <Stack.Screen name="Quiz" component={QuizScreen} />
  <Stack.Screen name="Comments" component={CommentsScreen} />
  <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
  <Stack.Screen name="BlockedMembers" component={BlockedMembersScreen} options={{headerShown: false}} />
  <Stack.Screen name="DeleteAccount" component={DeleteAccountScreen} />
  <Stack.Screen name="ConfirmDelete" component={ConfirmDeleteScreen} />
  <Stack.Screen name="DownloadMyData" component={DownloadMyDataScreen} />
  <Stack.Screen name="DeleteAccountResult"component={DeleteAccountResultScreen} options={{headerShown: false, gestureEnabled: false}} />
  <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
  <Stack.Screen name="SubmitEnquiry" component={SubmitEnquiryScreen} />
  <Stack.Screen name="MentorshipSupport" component={MentorshipSupportScreen} options={{headerShown: false}} />
  <Stack.Screen name="NewDiscussion" component={NewDiscussionScreen} />
  <Stack.Screen name="OptionPicker" component={OptionPickerScreen} />
  <Stack.Screen name="LikedBy" component={LikedByScreen} />
  <Stack.Screen name="Notifications" component={NotificationsScreen} options={{headerShown: false}} />
  <Stack.Screen name="PDUsTracker" component={PDUsTrackerScreen} />
<Stack.Screen name="AddEditCPDRecord" component={AddEditCPDRecordScreen} />
<Stack.Screen name="Glossary" component={GlossaryScreen} />
<Stack.Screen name="WebinarDetail" component={WebinarDetailScreen} />
<Stack.Screen name="PMDirectory" component={PMDirectoryScreen} options={{headerShown: false}} />
<Stack.Screen name="ProjectExperienceList" component={ProjectExperienceScreen} options={{headerShown: false}} />
<Stack.Screen name="WorkExperienceList" component={ProjectExperienceScreen} options={{headerShown: false}} />
<Stack.Screen name="MemberActivity" component={MemberActivityScreen} options={{headerShown: false}} />
<Stack.Screen name="MemberConnections" component={MemberConnectionsScreen} options={{headerShown: false}} />
<Stack.Screen name="PMProjectDetail" component={PMProjectDetailScreen} options={{headerShown: false}} />
<Stack.Screen name="Members" component={MembersScreen} options={{headerShown: false}} />
<Stack.Screen name="ChoosePlan" component={ChoosePlanScreen} options={{headerShown: false}} />
<Stack.Screen name="ComparePlans" component={ComparePlansScreen} options={{headerShown: false}} />
<Stack.Screen name="MembershipWelcome" component={MembershipWelcomeScreen} options={{headerShown: false}} />
<Stack.Screen name="MyMembership" component={MyMembershipScreen} options={{headerShown: false}} />

  </Stack.Navigator>
      </NavigationContainer>
      {/* Post-sign-in "Restore account?" sheet — above every screen. */}
      <ScheduledDeletionSheetHost />
    </SafeAreaProvider>
  );
};

export default AppNavigator;
