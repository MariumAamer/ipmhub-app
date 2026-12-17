/* eslint-disable prettier/prettier */
/**
 * ComparePlansScreen — Membership › "Compare plans" (Free / Silver / Gold).
 *
 * Opened from "Compare plans" on ChoosePlanScreen.
 *
 * Layout
 *   AppHeader
 *   ScrollView
 *     BackButton
 *     "Compare plans" (H2) + "See what each plan includes, side by side." (Body M, grey)
 *     Table card: Features | Free | Silver | Gold
 *       - member's current plan column is tinted and labelled "Your plan"
 *       - cells: tick = included, "Preview" = partial, dash = not included
 *   MembershipFooter (Upgrade to Gold · renewal note · Restore / Terms / Privacy)
 *
 * Usage
 *   navigation.navigate('ComparePlans', {currentTier: 'free' | 'silver' | 'gold'})
 *
 * Table rows live in COMPARE_ROWS (src/config/membershipPlans.ts).
 */
import React, {useEffect, useState} from 'react';
import {View, Text, StyleSheet, ScrollView, StatusBar} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import AppHeader from '../components/AppHeader';
import ProfileDrawer from '../components/ProfileDrawer';
import BackButton from '../components/BackButton';
import MembershipFooter, {TickIcon} from '../components/MembershipFooter';
import {ensureBillingConnection, loadMembershipProducts} from '../api/membershipBilling';
import {
  PLANS,
  PLAN_LABELS,
  COMPARE_ROWS,
  CompareCell,
  PlanLevel,
  Tier,
  nextTier,
  NAVY,
  DARK_BLUE,
  DARK_GREY,
  WHITE,
} from '../config/membershipPlans';

const LEVELS: PlanLevel[] = ['free', 'silver', 'gold'];
const LIGHT_MEDIUM = '#E8E9F1'; // Neutral-Light-Medium — card border + row dividers
const CURRENT_TINT = '#F8F9FE'; // Neutral-Light-Light — current-plan column
// Figma table is 358 wide: features column 166 + three plan columns of 64.
// Columns keep those proportions on any screen width, so text wraps the same
// way it does in Figma.
const FEATURE_COL_FLEX = 166;
const PLAN_COL_FLEX = 64;

// Figma "not included" dash: 16x16, #C5C6CC
const DashIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path
      d="M2.67188 7.84013C2.67188 7.97879 2.71988 8.09613 2.81588 8.19213C2.91188 8.28813 3.02921 8.33613 3.16788 8.33613H12.4959C12.6345 8.33613 12.7572 8.28813 12.8639 8.19213C12.9599 8.09613 13.0079 7.97879 13.0079 7.84013C13.0079 7.69079 12.9599 7.56813 12.8639 7.47213C12.7679 7.37613 12.6452 7.32812 12.4959 7.32812H3.16788C3.02921 7.32812 2.91188 7.38146 2.81588 7.48812C2.71988 7.58413 2.67188 7.70146 2.67188 7.84013Z"
      fill="#C5C6CC"
    />
  </Svg>
);

const Cell = ({value, level}: {value: CompareCell; level: PlanLevel}) => {
  const label =
    value === true ? 'Included' : value === false ? 'Not included' : value;
  return (
    <View
      style={styles.planCell}
      accessible
      accessibilityLabel={`${PLAN_LABELS[level]}: ${label}`}>
      {value === true ? (
        <TickIcon />
      ) : value === false ? (
        <DashIcon />
      ) : (
        <Text style={styles.partial}>{value}</Text>
      )}
    </View>
  );
};

const ComparePlansScreen = ({navigation, route}: any) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [storePrices, setStorePrices] = useState<Partial<Record<Tier, string>>>({});

  const currentTier: PlanLevel = route?.params?.currentTier ?? 'free';

  // Real (localized) prices from the store, when available.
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

  const priceFor = (level: PlanLevel) =>
    level === 'free' ? '€0' : storePrices[level] ?? PLANS[level].price;

  const tint = (level: PlanLevel) => (level === currentTier ? styles.currentCol : null);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <AppHeader navigation={navigation} onDrawerOpen={() => setDrawerOpen(true)} />

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        <BackButton style={styles.backBtn} onPress={() => navigation?.goBack()} />

        <View>
          <Text style={styles.title}>{'Compare plans'}</Text>
          <Text style={styles.subtitle}>{'See what each plan includes, side by side.'}</Text>
        </View>

        {/* Shadow on an outer wrapper so the inner overflow clip can't cut it off. */}
        <View style={styles.cardShadow}>
          <View style={styles.card}>
            {/* Header row */}
            <View style={styles.row}>
              <View style={[styles.featureCell, styles.headerFeatureCell]}>
                <Text style={styles.featuresLabel}>{'Features'}</Text>
              </View>
              {LEVELS.map(level => (
                <View key={level} style={[styles.planCell, styles.headerPlanCell, tint(level)]}>
                  <Text style={styles.planName}>{PLAN_LABELS[level]}</Text>
                  <Text style={styles.planPrice} numberOfLines={1}>
                    {priceFor(level)}
                  </Text>
                  {level === currentTier ? (
                    <Text style={styles.yourPlan} numberOfLines={1}>
                      {'Your plan'}
                    </Text>
                  ) : (
                    <Text style={styles.planPeriod} numberOfLines={1}>
                      {level === 'free' ? '' : PLANS[level].periodShort}
                    </Text>
                  )}
                </View>
              ))}
            </View>

            {/* Feature rows */}
            {COMPARE_ROWS.map(row => (
              <View key={row.feature} style={[styles.row, styles.rowDivider]}>
                <View style={styles.featureCell}>
                  <Text style={styles.featureText}>{row.feature}</Text>
                </View>
                {LEVELS.map(level => (
                  <View key={level} style={[styles.planCol, tint(level)]}>
                    <Cell value={row[level]} level={level} />
                  </View>
                ))}
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      <MembershipFooter tier={nextTier(currentTier)} navigation={navigation} />

      <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );
};

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: WHITE},
  scroll: {flex: 1},
  scrollContent: {paddingHorizontal: 16, paddingTop: 20, paddingBottom: 24, gap: 16},
  backBtn: {alignSelf: 'flex-start', marginBottom: 4},

  // Heading/H3 · Navy
  title: {fontFamily: 'Runda-Medium', fontSize: 16, lineHeight: 20, letterSpacing: 0.08, color: NAVY},
  // Caption/Caption · Dark Grey
  subtitle: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: DARK_GREY, marginTop: 4},

  // Table: radius 8, 1px Neutral-Light-Medium, white, 0 0 10px -1.8px rgba(0,0,0,.15)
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
    overflow: 'hidden',
  },

  // Row: min-height 44, border-top 1px Neutral-Light-Medium
  row: {flexDirection: 'row', alignItems: 'stretch', minHeight: 44},
  rowDivider: {borderTopWidth: 1, borderTopColor: LIGHT_MEDIUM},

  // Feature cell: padding 10 8 10 12, centred vertically
  featureCell: {flex: FEATURE_COL_FLEX, flexBasis: 0, justifyContent: 'center', paddingTop: 10, paddingRight: 8, paddingBottom: 10, paddingLeft: 12},
  headerFeatureCell: {justifyContent: 'flex-end'},
  // Caption/Caption · Dark Grey
  featuresLabel: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: DARK_GREY},
  // Body/Body S · Navy
  featureText: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: NAVY},

  planCol: {flex: PLAN_COL_FLEX, flexBasis: 0},
  planCell: {flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 10},
  headerPlanCell: {flex: PLAN_COL_FLEX, flexBasis: 0, paddingHorizontal: 2},
  // Neutral-Light-Light
  currentCol: {backgroundColor: CURRENT_TINT},

  // Heading/H5 · Navy
  planName: {fontFamily: 'Runda-Medium', fontSize: 12, color: NAVY, textAlign: 'center'},
  // Caption/Caption · Navy
  planPrice: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: NAVY, textAlign: 'center'},
  // Caption/Caption · Dark Grey
  planPeriod: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: DARK_GREY, textAlign: 'center'},
  // Heading/H5 · Dark Blue
  yourPlan: {fontFamily: 'Runda-Medium', fontSize: 12, color: DARK_BLUE, textAlign: 'center'},

  // Caption/Caption · Dark Grey
  partial: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: DARK_GREY, textAlign: 'center'},
});

export default ComparePlansScreen;
