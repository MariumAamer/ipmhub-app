/* eslint-disable prettier/prettier */
/**
 * MembershipFooter — fixed bottom bar shared by ChoosePlanScreen and
 * ComparePlansScreen:
 *   "Upgrade to …" CTA (tier gradient pill) · renewal note ·
 *   Restore purchases · Terms of Use · Privacy Policy
 *
 * Also owns the purchase/restore flow and its feedback:
 *   - plain failures / pending / restore results → SuccessToast above the bar
 *   - success / restored → MembershipWelcomeScreen (replaces the plan screens)
 *   - outcomes that need an action (not activated, already owned) → StatusSheet
 *
 * Returns a fragment so the toast and sheet are direct children of the
 * screen's full-screen container. Render it AFTER the ScrollView and before
 * ProfileDrawer.
 *
 * Usage:
 *   <MembershipFooter tier="gold" navigation={navigation} />
 *   <MembershipFooter tier={null} navigation={navigation} />  // links only
 */
import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Path} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {CommonActions} from '@react-navigation/native';
import StatusSheet, {StatusSheetProps} from './StatusSheet';
import SuccessToast from './SuccessToast';
import {
  purchaseTier,
  restoreMembershipPurchases,
  STORE_NAME,
  STORE_ACCOUNT,
  PurchaseOutcome,
  Tier,
} from '../api/membershipBilling';
import {
  PLANS,
  NAVY,
  DARK_BLUE,
  DARK_GREY,
  WHITE,
  TICK_BLUE,
  TERMS_URL,
} from '../config/membershipPlans';

type SheetState = Omit<StatusSheetProps, 'visible' | 'onClose'>;
type ToastState = {variant: 'success' | 'info' | 'error'; message: string; id: number};

const PURCHASE_ERROR_TOAST = "Something went wrong. You haven't been charged. Please try again.";

/** Figma tick (16x16, #46B0E3) used in plan benefits and the compare table. */
export const TickIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path
      d="M13.5207 4.144C13.4247 4.048 13.3073 4 13.1687 4C13.03 4 12.9127 4.048 12.8167 4.144L5.84 11.12L2.848 8.144C2.752 8.048 2.63467 8 2.496 8C2.35733 8 2.24 8.048 2.144 8.144C2.048 8.24 2 8.35733 2 8.496C2 8.63467 2.048 8.752 2.144 8.848L5.488 12.192C5.584 12.288 5.70133 12.336 5.84 12.336C5.97867 12.336 6.096 12.288 6.192 12.192L13.5207 4.848C13.6167 4.752 13.6647 4.63467 13.6647 4.496C13.6647 4.35733 13.6167 4.24 13.5207 4.144Z"
      fill={TICK_BLUE}
    />
  </Svg>
);

interface MembershipFooterProps {
  /** Plan the CTA buys. null hides the CTA (e.g. already on Gold). */
  tier: Tier | null;
  navigation: any;
}

const MembershipFooter = ({tier, navigation}: MembershipFooterProps) => {
  const insets = useSafeAreaInsets();
  const [purchasing, setPurchasing] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  // Toasts float just above this bar, so track its height.
  const [footerHeight, setFooterHeight] = useState(0);

  const plan = tier ? PLANS[tier] : null;

  const closeSheet = () => setSheet(null);
  const showToast = (variant: ToastState['variant'], message: string) =>
    setToast({variant, message, id: Date.now()});

  const hasRoute = (name: string) =>
    !!navigation?.getState?.()?.routeNames?.includes(name);

  const handleTerms = () => {
    if (hasRoute('TermsOfUse')) navigation.navigate('TermsOfUse');
    else Linking.openURL(TERMS_URL).catch(() => {});
  };

  // After a successful purchase/restore, swap the plan screens for the
  // welcome screen, so Back doesn't return to "Choose a plan".
  const goToWelcome = (paidTier: Tier, restored = false) => {
    closeSheet();
    const state = navigation?.getState?.();
    const routes: any[] = state?.routes || [];
    const firstPlanIdx = routes.findIndex(r => r.name === 'ChoosePlan' || r.name === 'ComparePlans');
    const kept = firstPlanIdx >= 0 ? routes.slice(0, firstPlanIdx) : routes;
    const welcome = {name: 'MembershipWelcome', params: {tier: paidTier, restored}};
    navigation.dispatch(
      CommonActions.reset({
        ...state,
        routes: [...kept, welcome],
        index: kept.length,
      }),
    );
  };

  const handleRestore = async () => {
    if (restoring) return;
    setRestoring(true);
    try {
      const restored = await restoreMembershipPurchases();
      if (restored.length) {
        goToWelcome(restored.includes('gold') ? 'gold' : 'silver', true);
      } else {
        showToast('info', `No active IPM membership found on this ${STORE_ACCOUNT}.`);
      }
    } catch (e: any) {
      if (__DEV__) console.log('[MembershipFooter] restore error:', e?.message);
      showToast('error', "We couldn't restore your purchases. Please try again.");
    } finally {
      setRestoring(false);
    }
  };

  const showOutcome = (o: PurchaseOutcome) => {
    switch (o.status) {
      case 'cancelled':
        return; // user closed the store's purchase sheet — nothing to say
      case 'success':
        goToWelcome(o.tier);
        return;
      case 'pending':
        showToast('info', 'Payment pending. Your membership will activate once the payment is approved.');
        return;
      case 'already-owned':
        setSheet({
          variant: 'error',
          headerTitle: 'Already subscribed',
          title: 'You already have this membership',
          message: `This ${STORE_ACCOUNT} already has this plan. Restore your purchase to activate it on your IPM account.`,
          primaryLabel: 'Restore purchases',
          onPrimary: () => {
            closeSheet();
            handleRestore();
          },
          secondaryLabel: 'Close',
          onSecondary: closeSheet,
        });
        return;
      case 'not-activated':
        setSheet({
          variant: 'error',
          headerTitle: 'Almost there',
          title: "We couldn't activate your membership yet",
          message: "Your payment went through, but we couldn't confirm it with your IPM account. Try again — you won't be charged twice.",
          primaryLabel: 'Try again',
          onPrimary: () => {
            closeSheet();
            handleRestore();
          },
          secondaryLabel: 'Close',
          onSecondary: closeSheet,
        });
        return;
      case 'error':
        if (__DEV__) console.log('[MembershipFooter] purchase error:', o.message);
        showToast('error', PURCHASE_ERROR_TOAST);
    }
  };

  // Opens the store's purchase sheet (Google Play / Apple: plan, price, payment, confirm).
  const handleUpgrade = async () => {
    if (!tier || purchasing) return;
    setPurchasing(true);
    try {
      showOutcome(await purchaseTier(tier));
    } finally {
      setPurchasing(false);
    }
  };

  return (
    <>
      <View
        style={[styles.footer, {paddingBottom: Math.max(insets.bottom, 12) + 4}]}
        onLayout={e => setFooterHeight(e.nativeEvent.layout.height)}>
        {plan ? (
          <>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleUpgrade}
              disabled={purchasing}
              accessibilityRole="button">
              <LinearGradient
                colors={plan.theme.cta}
                locations={[0, 0.5, 1]}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 0}}
                style={styles.cta}>
                {purchasing ? (
                  <ActivityIndicator size="small" color={NAVY} />
                ) : (
                  <Text style={styles.ctaText}>{plan.cta}</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <Text style={styles.renewNote}>
              {`Renews automatically. Cancel any time in ${STORE_NAME}.`}
            </Text>
          </>
        ) : null}

        <View style={styles.links}>
          <TouchableOpacity onPress={handleRestore} disabled={restoring} hitSlop={{top: 8, bottom: 8, left: 4, right: 4}}>
            <Text style={styles.link}>{restoring ? 'Restoring…' : 'Restore purchases'}</Text>
          </TouchableOpacity>
          <Text style={styles.linkSep}>{'·'}</Text>
          <TouchableOpacity onPress={handleTerms} hitSlop={{top: 8, bottom: 8, left: 4, right: 4}}>
            <Text style={styles.link}>{'Terms of Use'}</Text>
          </TouchableOpacity>
          <Text style={styles.linkSep}>{'·'}</Text>
          <TouchableOpacity
            onPress={() => navigation?.navigate('PrivacyPolicy')}
            hitSlop={{top: 8, bottom: 8, left: 4, right: 4}}>
            <Text style={styles.link}>{'Privacy Policy'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Errors / pending / restore results — floats just above the footer. */}
      {toast ? (
        <SuccessToast
          key={toast.id}
          visible
          variant={toast.variant}
          message={toast.message}
          bottomOffset={footerHeight + 8}
          duration={4000}
          onHide={() => setToast(null)}
        />
      ) : null}

      {/* Outcomes that need an action (not activated, already owned). */}
      {sheet ? <StatusSheet visible onClose={closeSheet} {...sheet} /> : null}
    </>
  );
};

const styles = StyleSheet.create({
  footer: {
    paddingTop: 12,
    paddingHorizontal: 16,
    backgroundColor: WHITE,
    alignItems: 'stretch',
    gap: 8,
    boxShadow: '0px -2px 8px 0px rgba(0, 0, 0, 0.06)',
  },
  // 358 x 40, padding 12/16, radius 50
  cta: {
    height: 40,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  // Action/Action M · Navy
  ctaText: {fontFamily: 'Runda-Medium', fontSize: 12, color: NAVY},
  // Caption/Caption · Dark Grey
  renewNote: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: DARK_GREY, textAlign: 'center'},
  links: {flexDirection: 'row', justifyContent: 'center', alignItems: 'center'},
  // Action/Action M · Dark Blue
  link: {fontFamily: 'Runda-Medium', fontSize: 12, color: DARK_BLUE},
  linkSep: {fontFamily: 'Runda-Medium', fontSize: 12, color: DARK_GREY, marginHorizontal: 6},
});

export default MembershipFooter;
