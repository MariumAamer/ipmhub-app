/* eslint-disable prettier/prettier */
/**
 * iapDisabled — stand-in for `react-native-iap` while Gold/Silver membership
 * is hidden (release 2.2.0).
 *
 * Why: react-native-iap needs react-native-nitro-modules, and nitro-modules
 * 0.37.x doesn't compile on iOS with React Native 0.87.1 (Codemagic build 19,
 * 18 Dec 2026: "'jserrorhandler/ErrorUtils.h' file not found" → "could not
 * build Objective-C module 'NitroModules'"). Membership isn't in this release,
 * so both packages are removed and membershipBilling.ts imports this file.
 *
 * To bring in-app purchases back: `npm install react-native-iap
 * react-native-nitro-modules` (a version that builds on RN 0.87), point the
 * two imports in membershipBilling.ts back to 'react-native-iap', and
 * `cd ios && pod install`.
 */

/* eslint-disable @typescript-eslint/no-unused-vars */
export type Purchase = any;
export type PurchaseError = {code?: string; message?: string};
export type ProductSubscription = any;

const UNAVAILABLE = 'In-app purchases are not available in this version of the app.';

export const ErrorCode = {
  UserCancelled: 'user-cancelled',
  AlreadyOwned: 'already-owned',
} as const;

export const initConnection = async (): Promise<boolean> => false;
export const fetchProducts = async (_req: any): Promise<any[]> => [];
export const requestPurchase = async (_req: any): Promise<void> => {
  throw new Error(UNAVAILABLE);
};
export const finishTransaction = async (_args: any): Promise<void> => {};
export const getAvailablePurchases = async (_opts?: any): Promise<Purchase[]> => [];
export const restorePurchases = async (): Promise<void> => {};
export const purchaseUpdatedListener = (_cb: (p: Purchase) => void) => ({remove: () => {}});
export const purchaseErrorListener = (_cb: (e: PurchaseError) => void) => ({remove: () => {}});
export const deepLinkToSubscriptions = async (_opts?: any): Promise<void> => {};
