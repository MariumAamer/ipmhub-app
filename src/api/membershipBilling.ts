/* eslint-disable prettier/prettier */
/**
 * membershipBilling — in-app subscriptions for IPM Gold / Silver memberships.
 *   Android: Google Play Billing      iOS: Apple In-App Purchase (StoreKit 2)
 *
 * Tapping "Upgrade to Gold/Silver" calls purchaseTier(), which asks the store
 * to open its own purchase sheet (plan, price, payment method, Subscribe /
 * Face ID). That sheet is drawn by Google Play / Apple, not by the app — the
 * app only starts the flow and receives the result.
 *
 * Flow
 *   1. initConnection()               — once per app session
 *   2. fetchProducts({type: 'subs'})  — real product + localized price
 *                                        (+ base-plan offer token on Android)
 *   3. requestPurchase(...)           — the store shows its purchase sheet
 *   4. purchaseUpdatedListener        — result comes back here
 *   5. verifyWithBackend()            — server checks the purchase with Google /
 *                                        Apple and grants the membership
 *   6. finishTransaction()            — acknowledges (Android) / finishes (iOS)
 *                                        the purchase. Only runs after the server
 *                                        has granted the membership: Google
 *                                        refunds purchases not acknowledged within
 *                                        3 days, and iOS re-delivers unfinished
 *                                        transactions on next launch so they can
 *                                        be retried.
 *
 * NOTE (18 Dec 2026): react-native-iap is removed for release 2.2.0 (its
 * nitro-modules dependency doesn't build on iOS with RN 0.87); the imports
 * below point to ./iapDisabled. See that file to bring purchases back.
 *
 * Needs: react-native-iap + react-native-nitro-modules (package.json; iOS also
 * `cd ios && pod install`), the two subscriptions created in Play Console AND
 * App Store Connect with the IDs below, and the backend endpoint below.
 */
import {LogBox, Platform} from 'react-native';
import {
  initConnection,
  fetchProducts,
  requestPurchase,
  finishTransaction,
  getAvailablePurchases,
  restorePurchases,
  purchaseUpdatedListener,
  purchaseErrorListener,
  deepLinkToSubscriptions,
  ErrorCode,
} from './iapDisabled'; // was 'react-native-iap' — removed while membership is hidden (see iapDisabled.ts)
import type {Purchase, PurchaseError, ProductSubscription} from './iapDisabled';
import {apiRequest, BASE_URL} from './apiClient';
import {getUserIdFromToken} from './profileApi';

// react-native-iap console.error()s every failed store call (it has no switch
// to turn that off), which raises LogBox's red overlay in dev builds. Every
// failure is already handled here and shown to the user as a toast/sheet, so
// keep them out of LogBox. They still print in the Metro terminal.
LogBox.ignoreLogs(['[RN-IAP]']);

export type Tier = 'gold' | 'silver';

const IS_IOS = Platform.OS === 'ios';

// ─── Store wording (used in the UI copy) ─────────────────────────────────────
/** "Cancel any time in {STORE_NAME}." */
export const STORE_NAME = IS_IOS ? 'the App Store' : 'Google Play';
/** "Your receipt is sent by {RECEIPT_SENDER}." */
export const RECEIPT_SENDER = IS_IOS ? 'Apple' : 'Google Play';
/** "Paid with {STORE_LABEL}". */
export const STORE_LABEL = IS_IOS ? 'App Store' : 'Google Play';
/** "…on this {STORE_ACCOUNT}." */
export const STORE_ACCOUNT = IS_IOS ? 'Apple Account' : 'Google account';

// TODO: create the subscriptions with these exact product IDs in BOTH
//   Play Console › Monetize › Subscriptions, and
//   App Store Connect › the app › Subscriptions (one subscription group,
//   Gold ranked above Silver so Apple treats Silver → Gold as an upgrade).
export const SUBSCRIPTION_IDS: Record<Tier, string> = {
  gold: 'ipm_gold_membership',
  silver: 'ipm_silver_membership',
};

// TODO(backend): endpoint that verifies a store purchase and activates the
// membership on the signed-in IPM account (request is authenticated with the
// member's token, like every apiRequest).
//   POST {platform: 'android', productId, purchaseToken, packageName}
//     → verify with the Google Play Developer API
//   POST {platform: 'ios', productId, transactionId, signedTransaction, bundleId}
//     → verify the JWS / transaction with the App Store Server API
// Expected response: 2xx once the membership is active.
const VERIFY_URL = `${BASE_URL}/custom/v1/membership/verify`;
const ANDROID_PACKAGE = 'com.ipmmobileapp';
const IOS_BUNDLE_ID = 'com.instituteprojectmanagement.ipmhub';

export type PurchaseOutcome =
  | {status: 'success'; tier: Tier}
  | {status: 'pending'} // e.g. cash payment (Android) / Ask to Buy (iOS) not completed yet
  | {status: 'cancelled'}
  | {status: 'already-owned'}
  | {status: 'not-activated'; message: string} // paid, but server didn't confirm yet
  | {status: 'error'; message: string};

// ─── Connection + listeners (module-level, set up once) ─────────────────────
let connected: Promise<boolean> | null = null;
let products: Partial<Record<Tier, ProductSubscription>> = {};
let waiter: ((o: PurchaseOutcome) => void) | null = null;

const tierForProduct = (productId: string): Tier | null =>
  (Object.keys(SUBSCRIPTION_IDS) as Tier[]).find(t => SUBSCRIPTION_IDS[t] === productId) ?? null;

/**
 * Apple's appAccountToken must be a UUID. Encode the numeric IPM user id in
 * the last group so the backend can read it back from the transaction:
 *   user 1234 → 00000000-0000-4000-8000-0000000004d2
 */
const appAccountTokenFor = (userId: number | string | null) => {
  const n = Number(userId);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0').slice(-12)}`;
};

const settle = (o: PurchaseOutcome) => {
  const w = waiter;
  waiter = null;
  w?.(o);
};

const verifyWithBackend = async (purchase: Purchase) => {
  const body = IS_IOS
    ? {
        platform: 'ios',
        productId: purchase.productId,
        transactionId: purchase.transactionId ?? purchase.id,
        signedTransaction: purchase.purchaseToken, // JWS on iOS
        bundleId: IOS_BUNDLE_ID,
      }
    : {
        platform: 'android',
        productId: purchase.productId,
        purchaseToken: purchase.purchaseToken,
        packageName: ANDROID_PACKAGE,
      };
  await apiRequest(VERIFY_URL, 'POST', body);
};

/** Verify with the server, then acknowledge/finish. Throws if the server didn't confirm. */
const completePurchase = async (purchase: Purchase) => {
  await verifyWithBackend(purchase);
  await finishTransaction({purchase, isConsumable: false});
};

const handlePurchaseUpdate = async (purchase: Purchase) => {
  const tier = tierForProduct(purchase.productId);
  if (!tier) return; // not a membership purchase

  if (purchase.purchaseState === 'pending') {
    settle({status: 'pending'});
    return;
  }
  // StoreKit can report 'unknown' for a verified transaction; only Android's
  // explicit non-purchased states are skipped.
  if (purchase.purchaseState !== 'purchased' && !IS_IOS) return;

  try {
    await completePurchase(purchase);
    settle({status: 'success', tier});
  } catch (e: any) {
    // Left unfinished on purpose: "Restore purchases" retries (and iOS
    // re-delivers it on next launch). On Android, if it never succeeds Google
    // refunds the user automatically after 3 days.
    settle({
      status: 'not-activated',
      message: e?.message || 'Could not activate membership',
    });
  }
};

const handlePurchaseError = (error: PurchaseError) => {
  if (error.code === ErrorCode.UserCancelled) settle({status: 'cancelled'});
  else if (error.code === ErrorCode.AlreadyOwned) settle({status: 'already-owned'});
  else settle({status: 'error', message: error.message || 'Purchase failed'});
};

export const ensureBillingConnection = (): Promise<boolean> => {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return Promise.resolve(false);
  if (!connected) {
    connected = initConnection()
      .then(ok => {
        purchaseUpdatedListener(p => {
          handlePurchaseUpdate(p);
        });
        purchaseErrorListener(handlePurchaseError);
        return !!ok;
      })
      .catch(() => {
        connected = null; // allow a retry next time
        return false;
      });
  }
  return connected;
};

// ─── Products ────────────────────────────────────────────────────────────────
// Android: prefer the plain base-plan offer (no offer tags) over promotional ones.
const basePlanOffer = (p: ProductSubscription) => {
  const offers = (p.subscriptionOffers || []).filter(o => !!o.offerTokenAndroid);
  return offers.find(o => !o.offerTagsAndroid?.length) || offers[0];
};

/** Loads both subscriptions. Returns the localized price strings by tier. */
export const loadMembershipProducts = async (): Promise<Partial<Record<Tier, string>>> => {
  if (!(await ensureBillingConnection())) return {};
  const list = (await fetchProducts({
    skus: Object.values(SUBSCRIPTION_IDS),
    type: 'subs',
  })) as ProductSubscription[] | null;
  const prices: Partial<Record<Tier, string>> = {};
  (list || []).forEach(p => {
    const tier = tierForProduct(p.id);
    if (!tier) return;
    products[tier] = p;
    prices[tier] = (!IS_IOS && basePlanOffer(p)?.displayPrice) || p.displayPrice;
  });
  return prices;
};

// ─── Purchase ────────────────────────────────────────────────────────────────
/** Opens the store's purchase sheet for the tier and resolves with the outcome. */
export const purchaseTier = async (tier: Tier): Promise<PurchaseOutcome> => {
  if (!(await ensureBillingConnection())) {
    return {status: 'error', message: `${STORE_NAME} is not available on this device.`};
  }
  if (!products[tier]) {
    try {
      await loadMembershipProducts();
    } catch (e: any) {
      // Plans couldn't be loaded from the store (not set up yet, app not
      // installed from the store / TestFlight, offline…).
      return {status: 'error', message: e?.message || 'Could not load plans'};
    }
  }
  const product = products[tier];
  if (!product) return {status: 'error', message: 'This plan is not available right now.'};

  const sku = SUBSCRIPTION_IDS[tier];
  const userId = await getUserIdFromToken().catch(() => null);

  let request: Parameters<typeof requestPurchase>[0];
  if (IS_IOS) {
    request = {
      type: 'subs',
      request: {
        apple: {
          sku,
          // Ties the Apple transaction to the IPM account (no personal data).
          appAccountToken: appAccountTokenFor(userId),
        },
      },
    };
  } else {
    const offer = basePlanOffer(product);
    if (!offer?.offerTokenAndroid) {
      return {status: 'error', message: 'This plan is not available right now.'};
    }
    request = {
      type: 'subs',
      request: {
        google: {
          skus: [sku],
          subscriptionOffers: [{sku, offerToken: offer.offerTokenAndroid}],
          // Ties the Play purchase to the IPM account (no personal data).
          obfuscatedAccountId: userId ? String(userId) : undefined,
        },
      },
    };
  }

  // Only one purchase sheet at a time.
  if (waiter) settle({status: 'cancelled'});
  const outcome = new Promise<PurchaseOutcome>(resolve => {
    waiter = resolve;
  });

  try {
    await requestPurchase(request);
  } catch (e: any) {
    // Most failures also arrive through purchaseErrorListener; this covers
    // the ones that are thrown instead.
    if (e?.code === ErrorCode.UserCancelled) settle({status: 'cancelled'});
    else settle({status: 'error', message: e?.message || 'Purchase failed'});
  }
  return outcome;
};

// ─── Restore ─────────────────────────────────────────────────────────────────
const isActiveMembership = (p: Purchase) =>
  !!tierForProduct(p.productId) &&
  (p.purchaseState === 'purchased' || (IS_IOS && p.purchaseState === 'unknown'));

/**
 * Re-sends any active membership purchases on this store account to the
 * server (and acknowledges/finishes them). Returns the tiers now active.
 * On iOS this first syncs with the App Store (may ask the member to sign in).
 */
export const restoreMembershipPurchases = async (): Promise<Tier[]> => {
  if (!(await ensureBillingConnection())) return [];
  if (IS_IOS) await restorePurchases();
  const purchases = (await getAvailablePurchases({onlyIncludeActiveItemsIOS: true})) || [];
  const restored: Tier[] = [];
  for (const p of purchases) {
    if (!isActiveMembership(p) || (p as any).isSuspendedAndroid) continue;
    await completePurchase(p);
    restored.push(tierForProduct(p.productId) as Tier);
  }
  return restored;
};

/** Opens the store's subscription management page (cancel / change payment). */
export const openManageSubscriptions = (tier?: Tier) =>
  deepLinkToSubscriptions({
    packageNameAndroid: ANDROID_PACKAGE,
    skuAndroid: tier ? SUBSCRIPTION_IDS[tier] : undefined,
  }).catch(() => {});

// ─── Current membership ──────────────────────────────────────────────────────
export interface MyMembership {
  tier: Tier;
  /** When the subscription was first bought (ms since epoch). */
  since: number;
  /** false once the member has cancelled — access continues until the period ends. */
  autoRenewing: boolean;
  /** Android: payment failed and Google Play has put the subscription on hold. */
  onHold: boolean;
}

/**
 * The member's active Gold/Silver subscription on the store account signed
 * in on this device, or null (Free / billing unavailable).
 *
 * TODO(backend): the store only knows the Google / Apple account, not the IPM
 * account, and doesn't give the next renewal date on Android. Once the backend
 * stores verified memberships, read the plan + renewal date from there instead.
 */
export const getMyMembership = async (): Promise<MyMembership | null> => {
  if (!(await ensureBillingConnection())) return null;
  const purchases =
    (await getAvailablePurchases({
      onlyIncludeActiveItemsIOS: true,
      includeSuspendedAndroid: true, // so "Payment on hold" can be shown
    })) || [];
  const mine = purchases.filter(isActiveMembership).map(p => ({
    tier: tierForProduct(p.productId) as Tier,
    since: p.transactionDate,
    autoRenewing: !!p.isAutoRenewing,
    onHold: !!(p as any).isSuspendedAndroid,
  }));
  // If somehow both are active, Gold wins.
  return mine.find(m => m.tier === 'gold') || mine[0] || null;
};
