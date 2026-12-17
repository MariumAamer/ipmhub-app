/* eslint-disable prettier/prettier */
/**
 * ChoosePlanScreen — Membership › "Choose a plan" (Gold / Silver).
 *
 * Figma: "Membership – Choose a plan · Gold selected" / "· Silver selected".
 *
 * Layout
 *   AppHeader
 *   ScrollView
 *     BackButton
 *     "Choose a plan" (H2) + "Your plan: …" (Body M, grey) | "Compare plans" (Action L, blue)
 *     Gold | Silver segmented buttons
 *     Plan card (tier-coloured border, ring avatar, price, benefits)
 *   MembershipFooter (Upgrade CTA · renewal note · Restore / Terms / Privacy)
 *
 * Usage
 *   navigation.navigate('ChoosePlan')                          // Gold tab first
 *   navigation.navigate('ChoosePlan', {initialTier: 'silver'})
 *   navigation.navigate('ChoosePlan', {currentTier: 'free'})   // member's current plan
 *
 * Plan data + tokens live in src/config/membershipPlans.ts; purchases go
 * through Google Play Billing / Apple In-App Purchase (src/api/membershipBilling.ts) via
 * MembershipFooter. Prices in PLANS are fallbacks — once the Play products
 * load, the store's localized price is shown instead.
 */
import React, {useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import AppHeader from '../components/AppHeader';
import ProfileDrawer from '../components/ProfileDrawer';
import BackButton from '../components/BackButton';
import MembershipFooter, {TickIcon} from '../components/MembershipFooter';
import TierAvatar, {useMyAvatar} from '../components/TierAvatar';
import {ensureBillingConnection, loadMembershipProducts} from '../api/membershipBilling';
import {
  PLANS,
  NAVY,
  DARK_BLUE,
  DARK_GREY,
  WHITE,
  DIVIDER,
  PlanLevel,
  Tier,
} from '../config/membershipPlans';

const CURRENT_PLAN_LABELS: Record<PlanLevel, string> = {
  free: 'IPM Member · Free',
  silver: 'IPM Silver Member',
  gold: 'IPM Gold Member',
};

// ─── Screen ──────────────────────────────────────────────────────────────────
const ChoosePlanScreen = ({navigation, route}: any) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tier, setTier] = useState<Tier>(route?.params?.initialTier === 'silver' ? 'silver' : 'gold');
  const avatar = useMyAvatar();
  const [storePrices, setStorePrices] = useState<Partial<Record<Tier, string>>>({});

  const currentTier: PlanLevel = route?.params?.currentTier ?? 'free';
  const currentPlanLabel: string = route?.params?.currentPlanLabel ?? CURRENT_PLAN_LABELS[currentTier];
  const plan = PLANS[tier];

  // Connect to the store and load the real (localized) prices.
  useEffect(() => {
    let alive = true;
    ensureBillingConnection()
      .then(ok => (ok ? loadMembershipProducts() : {}))
      .then(prices => {
        if (alive) setStorePrices(prices);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const handleComparePlans = () => navigation?.navigate('ComparePlans', {currentTier});

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <AppHeader navigation={navigation} onDrawerOpen={() => setDrawerOpen(true)} />

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        <BackButton style={styles.backBtn} onPress={() => navigation?.goBack()} />

        {/* Title block */}
        <View>
          <Text style={styles.title}>{'Choose a plan'}</Text>
          <View style={styles.subRow}>
            <Text style={styles.yourPlan} numberOfLines={1}>
              {`Your plan: ${currentPlanLabel}`}
            </Text>
            <TouchableOpacity
              onPress={handleComparePlans}
              hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}
              accessibilityRole="link">
              <Text style={styles.compare}>{'Compare plans'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Gold | Silver */}
        <View style={styles.tabs} accessibilityRole="tablist">
          {(['gold', 'silver'] as Tier[]).map(t => {
            const selected = t === tier;
            return (
              <TouchableOpacity
                key={t}
                activeOpacity={0.8}
                onPress={() => setTier(t)}
                accessibilityRole="tab"
                accessibilityState={{selected}}
                style={[styles.tab, selected ? styles.tabSelected : styles.tabUnselected]}>
                <Text style={[styles.tabText, selected ? styles.tabTextSelected : styles.tabTextUnselected]}>
                  {PLANS[t].tabLabel}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Plan card */}
        {/* Shadow sits on an outer wrapper so the inner overflow clip can't cut it off. */}
        <View style={styles.cardShadow}>
          <View style={[styles.card, {borderColor: plan.theme.border}]}>
            {plan.banner && plan.theme.banner ? (
              <LinearGradient
                colors={plan.theme.banner}
                locations={[0, 0.5, 1]}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 0}}
                style={styles.banner}>
                <Text style={styles.bannerText}>{plan.banner}</Text>
              </LinearGradient>
            ) : null}

            <View style={styles.cardBody}>
              <View style={styles.hero}>
                <View style={styles.avatarSpacing}>
                  <TierAvatar avatar={avatar} theme={plan.theme} />
                </View>
                <Text style={styles.planTitle}>{plan.title}</Text>
                <Text style={styles.price}>{storePrices[tier] ?? plan.price}</Text>
                <Text style={styles.period}>{plan.period}</Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.benefits}>
                <Text style={styles.benefitsHeading}>{plan.benefitsHeading}</Text>
                {plan.benefits.map(b => (
                  <View key={b} style={styles.benefitRow}>
                    <View style={styles.tick}>
                      <TickIcon />
                    </View>
                    <Text style={styles.benefitText}>{b}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      <MembershipFooter tier={tier} navigation={navigation} />

      <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );
};

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: WHITE},
  scroll: {flex: 1},
  // Frame: padding-bottom 24, gap 16
  scrollContent: {paddingHorizontal: 16, paddingTop: 20, paddingBottom: 24, gap: 16},
  backBtn: {alignSelf: 'flex-start', marginBottom: 4},

  // Heading/H2
  title: {fontFamily: 'Runda-Bold', fontSize: 18, letterSpacing: 0.09, color: NAVY},
  subRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4},
  // Body/Body M · Dark Grey
  yourPlan: {flexShrink: 1, marginRight: 12, fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18, color: DARK_GREY},
  // Action/Action L · Dark Blue
  compare: {fontFamily: 'Runda-Medium', fontSize: 14, color: DARK_BLUE},

  // Segmented buttons
  tabs: {flexDirection: 'row', gap: 8},
  tab: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 5,
    borderWidth: 1,
  },
  tabSelected: {backgroundColor: DARK_BLUE, borderColor: DARK_BLUE},
  tabUnselected: {backgroundColor: WHITE, borderColor: NAVY},
  tabText: {fontFamily: 'Runda-Medium', fontSize: 14},
  tabTextSelected: {color: WHITE},
  tabTextUnselected: {color: NAVY},

  // Plan card: radius 8, 1.5 tier border, 0 0 10px -1.8px rgba(0,0,0,.15)
  cardShadow: {
    borderRadius: 8,
    backgroundColor: WHITE,
    boxShadow: '0px 0px 10px -1.8px rgba(0, 0, 0, 0.15)',
  },
  card: {
    borderRadius: 8,
    borderWidth: 1.5,
    backgroundColor: WHITE,
    overflow: 'hidden',
  },
  banner: {paddingVertical: 4, alignItems: 'center', justifyContent: 'center'},
  // Heading/H5
  bannerText: {fontFamily: 'Runda-Medium', fontSize: 12, color: NAVY},
  // padding 20/16, gap 16, stretch
  cardBody: {paddingVertical: 20, paddingHorizontal: 16, gap: 16, alignSelf: 'stretch'},

  hero: {alignItems: 'center'},
  avatarSpacing: {marginBottom: 12},

  // Heading/H3
  planTitle: {fontFamily: 'Runda-Medium', fontSize: 16, lineHeight: 20, letterSpacing: 0.08, color: NAVY, textAlign: 'center'},
  // Heading/H1 · Dark Blue
  price: {fontFamily: 'Runda-Bold', fontSize: 24, letterSpacing: 0.24, color: DARK_BLUE, textAlign: 'center', marginTop: 8},
  // Caption/Caption · Dark Grey
  period: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: DARK_GREY, textAlign: 'center'},

  divider: {height: 1, backgroundColor: DIVIDER, alignSelf: 'stretch'},

  benefits: {gap: 10},
  // Heading/H4
  benefitsHeading: {fontFamily: 'Runda-Medium', fontSize: 14, color: NAVY, marginBottom: 2},
  benefitRow: {flexDirection: 'row', alignItems: 'flex-start'},
  tick: {marginTop: 1, marginRight: 8},
  // Body/Body M
  benefitText: {flex: 1, fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18, color: NAVY},
});

export default ChoosePlanScreen;
