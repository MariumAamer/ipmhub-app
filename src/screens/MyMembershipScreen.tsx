/* eslint-disable prettier/prettier */
/**
 * MyMembershipScreen — "My Membership" (side drawer › Membership).
 *
 * Layout
 *   AppHeader
 *   ScrollView
 *     BackButton
 *     "My Membership" (H2)
 *     Section "Your plan":   48px tier avatar · plan name · member since · tier pill
 *                            rows: Price · Status (pill) · Renewal
 *     Section "Payment":     rows: Paid with · Billing · Receipts
 *     Section "Manage":      Change plan · Manage in Google Play / App Store · Restore purchases
 *   Free members: "Upgrade to Gold" CTA in place of the Payment section.
 *
 * Each section: padding 8/16/24/16, gap 16 · heading H5 Dark Blue + 24x2 Light Blue bar
 * Each row:     height 44, padding 12/16, radius 5 · label Body S grey · value H5 navy, right
 *
 * Membership comes from the store (membershipBilling.getMyMembership) until
 * the backend can return the verified plan for the IPM account.
 */
import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import AppHeader from '../components/AppHeader';
import ProfileDrawer from '../components/ProfileDrawer';
import BackButton from '../components/BackButton';
import SuccessToast from '../components/SuccessToast';
import TierAvatar, {useMyAvatar} from '../components/TierAvatar';
import {
  getMyMembership,
  loadMembershipProducts,
  openManageSubscriptions,
  restoreMembershipPurchases,
  STORE_NAME,
  STORE_LABEL,
  STORE_ACCOUNT,
  RECEIPT_SENDER,
  MyMembership,
} from '../api/membershipBilling';
import {PLANS, Tier, NAVY, DARK_BLUE, DARK_GREY, WHITE, TICK_BLUE} from '../config/membershipPlans';

const LIGHT_LIGHT = '#F8F9FE'; // Neutral-Light-Light — alternate row background
const FREE_PILL_BG = '#E8E9F1'; // Neutral-Light-Medium

// Status pills. "Active" is from Figma; the other two follow the same shape.
// TODO: confirm colours for "Cancelled" and "Payment on hold".
const STATUS = {
  active: {label: 'Active', bg: '#E8F6F1', fg: '#12704F'},
  cancelled: {label: 'Cancelled', bg: '#FFF4E0', fg: '#8A5A00'},
  onHold: {label: 'Payment on hold', bg: '#FDECEE', fg: '#B3261E'},
};

const formatMonthYear = (ms: number) => {
  try {
    return new Date(ms).toLocaleDateString('en-GB', {month: 'long', year: 'numeric'});
  } catch {
    return '';
  }
};

// ─── Building blocks ─────────────────────────────────────────────────────────
const Section = ({title, children}: {title: string; children: React.ReactNode}) => (
  <View style={styles.section}>
    <View>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionBar} />
    </View>
    <View style={styles.rows}>{children}</View>
  </View>
);

const Row = ({
  label,
  value,
  shaded,
  onPress,
  action,
}: {
  label: string;
  value?: React.ReactNode;
  shaded?: boolean;
  onPress?: () => void;
  /** Action rows: the label itself is the link. */
  action?: boolean;
}) => {
  const content = (
    <>
      <Text style={action ? styles.rowAction : styles.rowLabel} numberOfLines={1}>
        {label}
      </Text>
      {typeof value === 'string' ? (
        <Text style={styles.rowValue} numberOfLines={1}>
          {value}
        </Text>
      ) : (
        value ?? null
      )}
    </>
  );
  const style = [styles.row, shaded && styles.rowShaded];
  return onPress ? (
    <TouchableOpacity style={style} onPress={onPress} activeOpacity={0.7} accessibilityRole="button">
      {content}
    </TouchableOpacity>
  ) : (
    <View style={style}>{content}</View>
  );
};

const Pill = ({label, bg, fg}: {label: string; bg: string; fg: string}) => (
  <View style={[styles.statusPill, {backgroundColor: bg}]}>
    <Text style={[styles.statusPillText, {color: fg}]}>{label}</Text>
  </View>
);

// ─── Screen ──────────────────────────────────────────────────────────────────
const MyMembershipScreen = ({navigation}: any) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const avatar = useMyAvatar();
  const [loading, setLoading] = useState(true);
  const [membership, setMembership] = useState<MyMembership | null>(null);
  const [prices, setPrices] = useState<Partial<Record<Tier, string>>>({});
  const [restoring, setRestoring] = useState(false);
  const [toast, setToast] = useState<{variant: 'success' | 'info' | 'error'; message: string; id: number} | null>(null);

  const load = useCallback(async () => {
    try {
      const [m, p] = await Promise.all([
        getMyMembership().catch(() => null),
        loadMembershipProducts().catch(() => ({})),
      ]);
      setMembership(m);
      setPrices(p);
    } finally {
      setLoading(false);
    }
  }, []);

  // Reload whenever the screen comes back into focus (e.g. after upgrading).
  useEffect(() => {
    load();
    const unsub = navigation?.addListener?.('focus', load);
    return unsub;
  }, [navigation, load]);

  const tier = membership?.tier ?? null;
  const plan = tier ? PLANS[tier] : null;

  const status = !membership
    ? STATUS.active
    : membership.onHold
    ? STATUS.onHold
    : membership.autoRenewing
    ? STATUS.active
    : STATUS.cancelled;

  const priceLabel = plan
    ? `${prices[plan.tier] ?? plan.price} / ${plan.tier === 'gold' ? 'year' : 'month'}`
    : '€0';

  const handleRestore = async () => {
    if (restoring) return;
    setRestoring(true);
    try {
      const restored = await restoreMembershipPurchases();
      if (restored.length) {
        setToast({variant: 'success', message: 'Your membership has been restored.', id: Date.now()});
        load();
      } else {
        setToast({variant: 'info', message: `No active IPM membership found on this ${STORE_ACCOUNT}.`, id: Date.now()});
      }
    } catch {
      setToast({variant: 'error', message: "We couldn't restore your purchases. Please try again.", id: Date.now()});
    } finally {
      setRestoring(false);
    }
  };

  const pillColors = plan ? plan.theme.cta : [FREE_PILL_BG, FREE_PILL_BG, FREE_PILL_BG];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <AppHeader navigation={navigation} onDrawerOpen={() => setDrawerOpen(true)} />

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.top}>
          <BackButton style={styles.backBtn} onPress={() => navigation?.goBack()} />
          {/* Heading/H2 */}
          <Text style={styles.title}>{'My Membership'}</Text>
        </View>

        {loading ? (
          <ActivityIndicator style={styles.loader} color={DARK_BLUE} />
        ) : (
          <>
            <Section title="Your plan">
              {/* Plan summary */}
              <View style={styles.summary}>
                <TierAvatar
                  avatar={avatar}
                  theme={plan ? plan.theme : null}
                  size={48}
                  innerSize={44.308}
                  photoSize={40.615}
                  showBadge={false}
                />
                <View style={styles.summaryText}>
                  <Text style={styles.planName}>{plan ? plan.title : 'IPM Member'}</Text>
                  <Text style={styles.tenure}>
                    {membership ? `Member since ${formatMonthYear(membership.since)}` : 'Free plan'}
                  </Text>
                </View>
                <LinearGradient
                  colors={pillColors}
                  locations={[0, 0.5, 1]}
                  start={{x: 0, y: 0}}
                  end={{x: 1, y: 0}}
                  style={styles.tierPill}>
                  <Text style={styles.tierPillText}>{plan ? `${plan.tabLabel} Member` : 'Free'}</Text>
                </LinearGradient>
              </View>

              <Row label="Price" value={priceLabel} shaded />
              <Row label="Status" value={<Pill {...status} />} />
              {membership ? (
                <Row
                  label="Renewal"
                  value={membership.autoRenewing ? 'Automatic' : 'Off — ends at the end of this period'}
                  shaded
                />
              ) : null}
            </Section>

            {membership && plan ? (
              <Section title="Payment">
                <Row label="Paid with" value={STORE_LABEL} shaded />
                <Row label="Billing" value={plan.tier === 'gold' ? 'Yearly' : 'Monthly'} />
                <Row label="Receipts" value={`Sent by ${RECEIPT_SENDER}`} shaded />
              </Section>
            ) : (
              <View style={styles.upgradeWrap}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => navigation.navigate('ChoosePlan', {currentTier: 'free'})}
                  accessibilityRole="button">
                  <LinearGradient
                    colors={PLANS.gold.theme.cta}
                    locations={[0, 0.5, 1]}
                    start={{x: 0, y: 0}}
                    end={{x: 1, y: 0}}
                    style={styles.upgradeBtn}>
                    <Text style={styles.upgradeText}>{PLANS.gold.cta}</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            )}

            <Section title="Manage">
              {membership ? (
                <>
                  {membership.tier !== 'gold' ? (
                    <Row
                      label="Change plan"
                      action
                      shaded
                      onPress={() => navigation.navigate('ChoosePlan', {currentTier: membership.tier})}
                    />
                  ) : (
                    <Row
                      label="Compare plans"
                      action
                      shaded
                      onPress={() => navigation.navigate('ComparePlans', {currentTier: membership.tier})}
                    />
                  )}
                  <Row
                    label={`Cancel or update payment in ${STORE_NAME}`}
                    action
                    onPress={() => openManageSubscriptions(membership.tier)}
                  />
                </>
              ) : (
                <Row
                  label="Compare plans"
                  action
                  onPress={() => navigation.navigate('ComparePlans', {currentTier: 'free'})}
                />
              )}
              <Row
                label={restoring ? 'Restoring…' : 'Restore purchases'}
                action
                shaded
                onPress={handleRestore}
              />
            </Section>
          </>
        )}
      </ScrollView>

      {toast ? (
        <SuccessToast
          key={toast.id}
          visible
          variant={toast.variant}
          message={toast.message}
          bottomOffset={24}
          duration={4000}
          onHide={() => setToast(null)}
        />
      ) : null}

      <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: WHITE},
  scroll: {flex: 1},
  scrollContent: {paddingBottom: 24},
  top: {paddingHorizontal: 16, paddingTop: 20, paddingBottom: 8, gap: 16},
  backBtn: {alignSelf: 'flex-start'},
  // Heading/H2 · Navy
  title: {fontFamily: 'Runda-Bold', fontSize: 18, letterSpacing: 0.09, color: NAVY},
  loader: {marginTop: 40},

  // Section: padding 8 16 24 16, gap 16
  section: {paddingTop: 8, paddingHorizontal: 16, paddingBottom: 24, gap: 16, alignSelf: 'stretch'},
  // Heading/H5 · Dark Blue
  sectionTitle: {fontFamily: 'Runda-Medium', fontSize: 12, color: DARK_BLUE},
  // 24 x 2, radius 1, Light Blue
  sectionBar: {width: 24, height: 2, borderRadius: 1, backgroundColor: TICK_BLUE, marginTop: 6},
  rows: {gap: 0},

  // Plan summary
  summary: {flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8},
  summaryText: {flex: 1},
  // Heading/H3 · Navy
  planName: {fontFamily: 'Runda-Medium', fontSize: 16, lineHeight: 20, letterSpacing: 0.08, color: NAVY},
  // Body/Body S · Dark Grey
  tenure: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: DARK_GREY, marginTop: 2},
  // padding 3/10, radius 24, tier CTA gradient
  tierPill: {paddingVertical: 3, paddingHorizontal: 10, borderRadius: 24, alignItems: 'center'},
  // Heading/H5 · Navy
  tierPillText: {fontFamily: 'Runda-Medium', fontSize: 12, color: NAVY},

  // Row: height 44, padding 12/16, gap 10, radius 5
  row: {
    height: 44,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 5,
    alignSelf: 'stretch',
  },
  rowShaded: {backgroundColor: LIGHT_LIGHT},
  // Body/Body S · Dark Grey
  rowLabel: {flex: 1, fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: DARK_GREY},
  // Heading/H5 · Navy, right-aligned
  rowValue: {flexShrink: 1, fontFamily: 'Runda-Medium', fontSize: 12, color: NAVY, textAlign: 'right'},
  // Action/Action M · Dark Blue
  rowAction: {flex: 1, fontFamily: 'Runda-Medium', fontSize: 12, color: DARK_BLUE},

  // Status pill: padding 3/10, radius 24
  statusPill: {paddingVertical: 3, paddingHorizontal: 10, borderRadius: 24, alignItems: 'center'},
  // Heading/H6 — 10/14 Medium
  statusPillText: {fontFamily: 'Runda-Medium', fontSize: 10, lineHeight: 14},

  // Free members: upgrade CTA (same as plan screens)
  upgradeWrap: {paddingHorizontal: 16, paddingBottom: 24},
  upgradeBtn: {height: 40, borderRadius: 50, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16},
  upgradeText: {fontFamily: 'Runda-Medium', fontSize: 12, color: NAVY},
});

export default MyMembershipScreen;
