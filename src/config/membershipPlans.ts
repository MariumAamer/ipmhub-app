/* eslint-disable prettier/prettier */
/**
 * Membership plans — shared data + Figma tokens for ChoosePlanScreen,
 * ComparePlansScreen and MembershipFooter.
 *
 * Prices here are fallbacks only: once the store's products load
 * (membershipBilling.loadMembershipProducts), the store's localized price
 * is shown instead.
 */
import type {Tier} from '../api/membershipBilling';

export type {Tier};
/** Every plan a member can be on, including the free one. */
export type PlanLevel = 'free' | Tier;

// ─── Tokens (Figma) ──────────────────────────────────────────────────────────
export const NAVY = '#192546'; // IPM-Color-Palette-Navy-Blue
export const DARK_BLUE = '#0C4D91'; // IPM-Color-Palette-Dark-Blue
export const DARK_GREY = '#7C86A1'; // IPM-Color-Palette-Dark-Grey
export const WHITE = '#FFFFFF'; // Neutral-Light-Lightest
export const TICK_BLUE = '#46B0E3';
export const DIVIDER = '#E6E9EF';

// TODO: confirm the Terms of Use URL (no in-app Terms screen exists yet).
export const TERMS_URL = 'https://hub.instituteprojectmanagement.com/terms-of-use/';

// Conic ring stops: [colour, angle in degrees], CSS `conic-gradient(from 90deg …)`.
export type ConicStops = Array<[string, number]>;

export interface PlanTheme {
  border: string;
  ring: ConicStops;
  badge: string[];
  cta: string[];
  banner?: string[];
}

export interface Plan {
  tier: Tier;
  tabLabel: string;
  title: string;
  price: string;
  period: string;
  /** Short period for the compare-table header ("per month"). */
  periodShort: string;
  banner?: string;
  benefitsHeading: string;
  benefits: string[];
  cta: string;
  theme: PlanTheme;
}

// Membership-Ring-Gold
const GOLD_RING: ConicStops = [
  ['#A8741E', 0],
  ['#F6DA86', 60.12],
  ['#B9852C', 119.88],
  ['#EFC864', 180],
  ['#946419', 240.12],
  ['#F2D27C', 299.88],
  ['#A8741E', 360],
];
// Membership-Ring-Silver
const SILVER_RING: ConicStops = [
  ['#8E97A3', 0],
  ['#F2F4F7', 60.12],
  ['#A9B1BC', 119.88],
  ['#E6E9ED', 180],
  ['#7E8894', 240.12],
  ['#DDE1E6', 299.88],
  ['#8E97A3', 360],
];

// Membership-Plan-CTA-Gold: linear-gradient(90deg, #EBC66A 0%, #CFA03C 50%, #EBC66A 100%)
const GOLD_CTA = ['#EBC66A', '#CFA03C', '#EBC66A'];
// Membership-Plan-CTA-Silver: linear-gradient(90deg, #E4E8ED 0%, #C2C9D2 50%, #E4E8ED 100%)
const SILVER_CTA = ['#E4E8ED', '#C2C9D2', '#E4E8ED'];

export const PLANS: Record<Tier, Plan> = {
  gold: {
    tier: 'gold',
    tabLabel: 'Gold',
    title: 'IPM Gold Member',
    price: '€185',
    period: 'per year',
    periodShort: 'per year',
    banner: 'Includes courses',
    benefitsHeading: 'Everything in Silver, plus:',
    benefits: [
      'Selected on-demand courses in My Courses',
      'Exclusive discount on all IPM on-demand courses',
      // TODO: replace [X] with the confirmed number of free consultations.
      'Project management software consultations ([X] free per year)',
      'IPM software partner offers',
    ],
    cta: 'Upgrade to Gold',
    theme: {
      border: '#C99A3A', // Membership-Tier-Gold
      ring: GOLD_RING,
      badge: GOLD_CTA, // tier badge uses the CTA gradient
      cta: GOLD_CTA,
      banner: GOLD_CTA,
    },
  },
  silver: {
    tier: 'silver',
    tabLabel: 'Silver',
    title: 'IPM Silver Member',
    price: '€9.75',
    period: 'per month, cancel any time',
    periodShort: 'per month',
    benefitsHeading: 'Everything in Free, plus:',
    benefits: [
      'Full access to premium resources',
      "Exclusive members' newsletter",
      'CEO monthly newsletter',
      "IPM's Data Digest: monthly, quarterly and annual reports",
      'Members directory',
    ],
    cta: 'Upgrade to Silver',
    theme: {
      border: '#A9B1BC', // Membership-Tier-Silver
      ring: SILVER_RING,
      badge: SILVER_CTA, // tier badge uses the CTA gradient
      cta: SILVER_CTA,
    },
  },
};

export const PLAN_LABELS: Record<PlanLevel, string> = {
  free: 'Free',
  silver: 'Silver',
  gold: 'Gold',
};

// ─── Compare plans table ─────────────────────────────────────────────────────
/** true = included (tick), false = not included (dash), string = partial ("Preview"). */
export type CompareCell = boolean | string;

export interface CompareRow {
  feature: string;
  free: CompareCell;
  silver: CompareCell;
  gold: CompareCell;
}

export const COMPARE_ROWS: CompareRow[] = [
  {feature: 'Social network & forums', free: true, silver: true, gold: true},
  {feature: 'Events & recordings', free: true, silver: true, gold: true},
  {feature: 'Premium resources', free: 'Preview', silver: true, gold: true},
  {feature: "Members' & CEO newsletters", free: false, silver: true, gold: true},
  {feature: "IPM's Data Digest", free: 'Preview', silver: true, gold: true},
  {feature: 'Members directory', free: false, silver: true, gold: true},
  {feature: 'On-demand courses in My Courses', free: false, silver: false, gold: true},
  {feature: 'Software partner offers', free: false, silver: false, gold: true},
];

/** The plan a member on `current` would upgrade to (null when already on Gold). */
export const nextTier = (current: PlanLevel): Tier | null =>
  current === 'gold' ? null : 'gold';

// ─── Welcome screen (after purchase / restore) ───────────────────────────────
/** Where a welcome-screen link or button goes. */
export type WelcomeDestination = 'courses' | 'resources' | 'feed' | 'members';

export interface WelcomePerk {
  title: string;
  body: string;
  link?: {label: string; to: WelcomeDestination};
}

export interface WelcomeContent {
  pill: string;
  perks: WelcomePerk[];
  primary: {label: string; to: WelcomeDestination};
  secondary: {label: string; to: WelcomeDestination};
}

// First two Gold perks are from Figma; the rest follow the same pattern.
// TODO: confirm copy for the perks that aren't in the Figma frame.
export const WELCOME: Record<Tier, WelcomeContent> = {
  gold: {
    pill: 'Gold Member',
    perks: [
      {
        title: 'Your Gold courses',
        body: 'Selected on-demand courses are now in My Courses.',
        link: {label: 'Start a course', to: 'courses'},
      },
      {
        title: 'Premium resources',
        body: 'Every template, e-book and video is open.',
        link: {label: 'Go to Resources', to: 'resources'},
      },
      {
        title: "IPM's Data Digest",
        body: 'Monthly, quarterly and annual reports on project management.',
        link: {label: 'Go to Resources', to: 'resources'},
      },
      {
        title: 'Members directory',
        body: 'Find and connect with IPM members.',
        link: {label: 'Open directory', to: 'members'},
      },
    ],
    primary: {label: 'Start a course', to: 'courses'},
    secondary: {label: 'Go to Feed', to: 'feed'},
  },
  silver: {
    pill: 'Silver Member',
    perks: [
      {
        title: 'Premium resources',
        body: 'Every template, e-book and video is open.',
        link: {label: 'Go to Resources', to: 'resources'},
      },
      {
        title: "IPM's Data Digest",
        body: 'Monthly, quarterly and annual reports on project management.',
        link: {label: 'Go to Resources', to: 'resources'},
      },
      {
        title: 'Members directory',
        body: 'Find and connect with IPM members.',
        link: {label: 'Open directory', to: 'members'},
      },
      {
        title: "Members' & CEO newsletters",
        body: 'Both newsletters now arrive in your inbox.',
      },
    ],
    primary: {label: 'Go to Resources', to: 'resources'},
    secondary: {label: 'Go to Feed', to: 'feed'},
  },
};
