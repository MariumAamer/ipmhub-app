/* eslint-disable prettier/prettier */
/**
 * MembershipWelcomeScreen — shown after a successful Gold/Silver purchase
 * (or a restored purchase).
 *
 * Figma: "You're now an IPM Gold Member".
 *
 * Layout
 *   AppHeader
 *   ScrollView
 *     Hero card: tier ring avatar · tier pill · "✓ Payment successful" ·
 *                "You're now an IPM Gold Member" · "Your plan is active…"
 *     "Now included in your plan" + perk cards (title, accent bar, text, link)
 *   Footer: primary (filled) + secondary (outline) buttons
 *
 * Usage (MembershipFooter does this, replacing the plan screens in the stack):
 *   navigation.navigate('MembershipWelcome', {tier: 'gold'})
 *   navigation.navigate('MembershipWelcome', {tier: 'silver', restored: true})
 *
 * Copy per tier lives in WELCOME (src/config/membershipPlans.ts).
 */
import React, {useState} from 'react';
import {View, Text, StyleSheet, ScrollView, StatusBar, TouchableOpacity} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Path} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import AppHeader from '../components/AppHeader';
import ProfileDrawer from '../components/ProfileDrawer';
import TierAvatar, {useMyAvatar} from '../components/TierAvatar';
import {RECEIPT_SENDER} from '../api/membershipBilling';
import {
  PLANS,
  WELCOME,
  WelcomeDestination,
  Tier,
  NAVY,
  DARK_BLUE,
  DARK_GREY,
  WHITE,
  TICK_BLUE,
} from '../config/membershipPlans';

const SUCCESS_GREEN = '#3BBB06'; // same green as SuccessToast's check
const LIGHT_MEDIUM = '#E8E9F1'; // Neutral-Light-Medium

const SuccessTick = () => (
  <Svg width={14} height={14} viewBox="0 0 16 16" fill="none">
    <Path
      d="M13.5207 4.144C13.4247 4.048 13.3073 4 13.1687 4C13.03 4 12.9127 4.048 12.8167 4.144L5.84 11.12L2.848 8.144C2.752 8.048 2.63467 8 2.496 8C2.35733 8 2.24 8.048 2.144 8.144C2.048 8.24 2 8.35733 2 8.496C2 8.63467 2.048 8.752 2.144 8.848L5.488 12.192C5.584 12.288 5.70133 12.336 5.84 12.336C5.97867 12.336 6.096 12.288 6.192 12.192L13.5207 4.848C13.6167 4.752 13.6647 4.63467 13.6647 4.496C13.6647 4.35733 13.6167 4.24 13.5207 4.144Z"
      fill={SUCCESS_GREEN}
    />
  </Svg>
);

const MembershipWelcomeScreen = ({navigation, route}: any) => {
  const insets = useSafeAreaInsets();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const avatar = useMyAvatar();

  const tier: Tier = route?.params?.tier === 'silver' ? 'silver' : 'gold';
  const restored: boolean = !!route?.params?.restored;
  const plan = PLANS[tier];
  const content = WELCOME[tier];

  const go = (to: WelcomeDestination) => {
    switch (to) {
      case 'courses':
        navigation.navigate('Courses'); // opens on the My Courses tab
        break;
      case 'resources':
        navigation.navigate('MainApp', {screen: 'Resources'});
        break;
      case 'members':
        navigation.navigate('Members');
        break;
      case 'feed':
        navigation.navigate('MainApp', {screen: 'Feed'});
        break;
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <AppHeader navigation={navigation} onDrawerOpen={() => setDrawerOpen(true)} />

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        {/* Hero */}
        <View style={styles.cardShadow}>
          <View style={[styles.card, styles.hero]}>
            <TierAvatar avatar={avatar} theme={plan.theme} />

            <LinearGradient
              colors={plan.theme.cta}
              locations={[0, 0.5, 1]}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 0}}
              style={styles.pill}>
              <Text style={styles.pillText}>{content.pill}</Text>
            </LinearGradient>

            <View style={styles.statusRow}>
              <SuccessTick />
              <Text style={styles.statusText}>
                {restored ? 'Membership restored' : 'Payment successful'}
              </Text>
            </View>

            <Text style={styles.heroTitle}>{`You're now an ${plan.title}`}</Text>
            <Text style={styles.heroBody}>
              {restored
                ? 'Your plan is active on your IPM account.'
                : `Your plan is active.\nYour receipt is sent by ${RECEIPT_SENDER}.`}
            </Text>
          </View>
        </View>

        {/* Perks */}
        <Text style={styles.sectionTitle}>{'Now included in your plan'}</Text>
        {content.perks.map(perk => (
          <View key={perk.title} style={styles.cardShadow}>
            <View style={[styles.card, styles.perk]}>
              <Text style={styles.perkTitle}>{perk.title}</Text>
              <View style={styles.accent} />
              <Text style={styles.perkBody}>{perk.body}</Text>
              {perk.link ? (
                <TouchableOpacity
                  onPress={() => go(perk.link!.to)}
                  hitSlop={{top: 8, bottom: 8, left: 4, right: 4}}
                  accessibilityRole="link"
                  style={styles.perkLinkWrap}>
                  <Text style={styles.perkLink}>{perk.link.label}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Footer */}
      <View style={[styles.footer, {paddingBottom: Math.max(insets.bottom, 12) + 4}]}>
        <TouchableOpacity
          activeOpacity={0.85}
          style={[styles.btn, styles.btnPrimary]}
          onPress={() => go(content.primary.to)}
          accessibilityRole="button">
          <Text style={[styles.btnText, styles.btnPrimaryText]}>{content.primary.label}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.85}
          style={[styles.btn, styles.btnSecondary]}
          onPress={() => go(content.secondary.to)}
          accessibilityRole="button">
          <Text style={[styles.btnText, styles.btnSecondaryText]}>{content.secondary.label}</Text>
        </TouchableOpacity>
      </View>

      <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: WHITE},
  scroll: {flex: 1},
  scrollContent: {paddingHorizontal: 16, paddingTop: 20, paddingBottom: 24, gap: 12},

  // Cards: radius 8, 1px Neutral-Light-Medium, 0 0 10px -1.8px rgba(0,0,0,.15)
  cardShadow: {
    borderRadius: 8,
    backgroundColor: WHITE,
    boxShadow: '0px 0px 10px -1.8px rgba(0, 0, 0, 0.15)',
  },
  card: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: LIGHT_MEDIUM,
    backgroundColor: WHITE,
  },

  // Hero
  hero: {alignItems: 'center', paddingVertical: 20, paddingHorizontal: 16},
  pill: {
    marginTop: 8,
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 50,
  },
  // Heading/H5
  pillText: {fontFamily: 'Runda-Medium', fontSize: 12, color: NAVY},
  statusRow: {flexDirection: 'row', alignItems: 'center', marginTop: 10},
  // Caption/Caption · green
  statusText: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: SUCCESS_GREEN, marginLeft: 4},
  // Heading/H2
  heroTitle: {
    fontFamily: 'Runda-Bold',
    fontSize: 18,
    letterSpacing: 0.09,
    color: NAVY,
    textAlign: 'center',
    marginTop: 6,
  },
  // Body/Body M · Dark Grey
  heroBody: {
    fontFamily: 'Runda-Normal',
    fontSize: 14,
    lineHeight: 18,
    color: DARK_GREY,
    textAlign: 'center',
    marginTop: 6,
  },

  // Heading/H3
  sectionTitle: {
    fontFamily: 'Runda-Medium',
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: 0.08,
    color: NAVY,
    marginTop: 12,
  },

  // Perk cards
  perk: {paddingVertical: 14, paddingHorizontal: 12},
  // Heading/H4
  perkTitle: {fontFamily: 'Runda-Medium', fontSize: 14, color: NAVY},
  accent: {width: 16, height: 2, borderRadius: 1, backgroundColor: TICK_BLUE, marginTop: 8},
  // Caption/Caption · Dark Grey
  perkBody: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: DARK_GREY, marginTop: 8},
  perkLinkWrap: {alignSelf: 'flex-start', marginTop: 6},
  // Action/Action M · Light Blue
  perkLink: {fontFamily: 'Runda-Medium', fontSize: 12, color: TICK_BLUE},

  // Footer
  footer: {
    paddingTop: 12,
    paddingHorizontal: 16,
    backgroundColor: WHITE,
    gap: 8,
    boxShadow: '0px -2px 8px 0px rgba(0, 0, 0, 0.06)',
  },
  btn: {
    height: 40,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  btnPrimary: {backgroundColor: DARK_BLUE},
  btnSecondary: {backgroundColor: WHITE, borderWidth: 1, borderColor: DARK_BLUE},
  // Action/Action M
  btnText: {fontFamily: 'Runda-Medium', fontSize: 12},
  btnPrimaryText: {color: WHITE},
  btnSecondaryText: {color: DARK_BLUE},
});

export default MembershipWelcomeScreen;
