/* eslint-disable prettier/prettier */
/**
 * membersApi — data layer for the Members directory screen
 * (All members / Following / Followers / Mentors).
 *
 * Backend: /custom/v1/members-directory (Junaid, live since 25 Nov; values
 * confirmed 9 Dec; responses checked in Postman 16 Dec). Same Bearer token as
 * /buddyboss/v1.
 *
 *  GET  /custom/v1/members-directory
 *       ?tab=all|following|followers|mentors
 *       &sort=newest|active|name|followed
 *       &q=          name, job title, skills, company (not country)
 *       &industry[]= industry names from /filters
 *       &type[]=     mentor | student | author
 *       &country[]=  full country names from /filters (several allowed, OR'd;
 *                    each also matches its other spellings, e.g. UK / Great
 *                    Britain). Junaid, 18 Dec. Echoed in state.countries.
 *       &projects=1  only members with PM Directory projects
 *       &online=1    only members online now
 *       &plan[]=     silver | gold (ignored until paid membership is live)
 *       &page=       per_page is fixed at 12; keep paging while `more`
 *   → {locked, upgrade_url?, members: [{uid, name, initials, avatar, profile,
 *      title, country, cc, industry, badges[], online, canFollow, following,
 *      followsYou, can_message, is_following, plan}], total, of, shown, page,
 *      per_page, more, state}
 *   `total` = members matching the request, `of` = members in that tab overall.
 *   locked: true (Free plan) → show the locked screen.
 *
 *  GET  /custom/v1/members-directory/filters
 *   → {locked, tabs, sorts, types: [{value, label}], industries: string[],
 *      countries: string[], plans? (once paid membership is live)}
 *
 *  POST /custom/v1/members-directory/follow  {member, follow: 1|0}
 *   → {member, following}
 *
 *  Message: can_message + uid with the BuddyBoss messages API.
 */
import {getToken} from './apiClient';
import {getThreadList} from './dmApi';

const BASE = 'https://hub.instituteprojectmanagement.com/wp-json';
const DIRECTORY = `${BASE}/custom/v1/members-directory`;

// ─── Types ────────────────────────────────────────────────────────────────

export type MembersTab = 'all' | 'following' | 'followers' | 'mentors';
export type MembersSort = 'newest' | 'active' | 'name' | 'followed';

// Server values with the Figma "Members – Sort by" order and labels
// (17 Dec). The app always shows these labels, whatever /filters calls them
// ("Most popular" / "Alphabetical" in Junaid's 9 Dec list).
export const SORT_OPTIONS: {id: MembersSort; label: string}[] = [
  {id: 'active', label: 'Recently active'},
  {id: 'newest', label: 'Newest members'},
  {id: 'followed', label: 'Most followed'},
  {id: 'name', label: 'Alphabetical (A–Z)'},
];
export const DEFAULT_SORT: MembersSort = 'active'; // Figma default

export interface MemberCardItem {
  id: number; // WP user id (`uid`)
  name: string;
  avatar: string;
  title: string;
  country: string;
  cc: string;
  industry: string;
  tier: string; // "Gold Member" / "Silver Member" from `plan`, '' if none
  isMentor: boolean;
  isFollowing: boolean;
  followsYou: boolean;
  canFollow: boolean;
  canMessage: boolean;
  online: boolean;
  /** Badge labels ("Mentor", "Student", "Author"). */
  types: string[];
  mentorId?: number;
}

// ─── Filters (Figma "Members – Filters") — all server-side now ────────────
// OR within a group, AND across groups. Country takes ONE value.

export type MemberTypeId = 'mentor' | 'student' | 'author';
export type MembershipId = 'silver' | 'gold';

export interface MemberFilters {
  industry?: string[]; // industry names, exactly as /filters lists them
  memberType?: MemberTypeId[];
  membership?: MembershipId[];
  country?: string[]; // several allowed — sent as country[] (Junaid, 18 Dec)
  hasProjects?: boolean; // "Show only: Has projects in PM Directory"
}

export const MEMBER_TYPE_OPTIONS: {id: MemberTypeId; label: string}[] = [
  {id: 'mentor', label: 'Mentor'},
  {id: 'student', label: 'Student'},
  {id: 'author', label: 'Author'},
];

export const MEMBERSHIP_OPTIONS: {id: MembershipId; label: string}[] = [
  {id: 'silver', label: 'Silver Member'},
  {id: 'gold', label: 'Gold Member'},
];

/** Number of ticked options — drives the badge on the filter button. */
export const countMemberFilters = (f: MemberFilters): number =>
  (f.industry?.length ?? 0) +
  (f.memberType?.length ?? 0) +
  (f.membership?.length ?? 0) +
  (f.country?.length ?? 0) +
  (f.hasProjects ? 1 : 0);

// ─── Helpers ──────────────────────────────────────────────────────────────

const decode = (str: string): string =>
  (str || '')
    .replace(/<[^>]*>/g, '')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#039;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .trim();

const authHeaders = async (): Promise<Record<string, string>> => {
  const token = await getToken();
  return token ? {Authorization: `Bearer ${token}`} : {};
};

const getJson = async (url: string, init?: RequestInit): Promise<any> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(url, {
      ...init,
      headers: {...(init?.headers as Record<string, string>), ...(await authHeaders())},
      signal: controller.signal,
    });
    const data = await res.json().catch(() => null);
    if (res.status === 401) throw new Error('UNAUTHORIZED');
    if (!res.ok) throw new Error(data?.message || `Request failed (${res.status})`);
    return data;
  } finally {
    clearTimeout(timer);
  }
};

const BADGE_LABEL: Record<string, string> = {mentor: 'Mentor', student: 'Student', author: 'Author'};
const PLAN_LABEL: Record<string, string> = {gold: 'Gold Member', silver: 'Silver Member'};

const mapRow = (m: any): MemberCardItem => {
  const badges: string[] = Array.isArray(m?.badges) ? m.badges.map((b: any) => String(b).toLowerCase()) : [];
  const plan = String(m?.plan ?? '').toLowerCase();
  return {
    id: Number(m?.uid ?? m?.id) || 0,
    name: decode(m?.name) || 'IPM Member',
    avatar: typeof m?.avatar === 'string' ? m.avatar : '',
    title: decode(m?.title),
    country: decode(m?.country),
    cc: String(m?.cc ?? '').toUpperCase(),
    industry: decode(m?.industry),
    tier: PLAN_LABEL[plan] ?? '',
    isMentor: badges.includes('mentor'),
    isFollowing: !!(m?.is_following ?? m?.following),
    followsYou: !!m?.followsYou,
    canFollow: m?.canFollow !== false,
    canMessage: m?.can_message !== false,
    online: !!m?.online,
    types: badges.map(b => BADGE_LABEL[b] ?? b),
  };
};

/** 8423 → "8000+", 950 → "950" */
export const formatMemberTotal = (n: number): string => {
  if (!n || n <= 0) return '0';
  if (n < 1000) return String(n);
  return `${Math.floor(n / 1000) * 1000}+`;
};

// ─── List ─────────────────────────────────────────────────────────────────

export interface MembersPage {
  members: MemberCardItem[];
  total: number; // matching this request
  of: number; // in this tab overall
  page: number;
  more: boolean;
  locked: boolean;
  upgradeUrl: string;
}

export const getMembersDirectory = async (opts: {
  tab: MembersTab;
  sort: MembersSort;
  q?: string;
  filters?: MemberFilters;
  page?: number;
}): Promise<MembersPage> => {
  const page = opts.page ?? 1;
  const p = new URLSearchParams();
  p.append('tab', opts.tab);
  p.append('sort', opts.sort);
  p.append('page', String(page));
  const q = opts.q?.trim();
  if (q) p.append('q', q);
  const f = opts.filters ?? {};
  f.industry?.forEach(v => p.append('industry[]', v));
  f.memberType?.forEach(v => p.append('type[]', v));
  f.membership?.forEach(v => p.append('plan[]', v));
  f.country?.forEach(v => p.append('country[]', v));
  if (f.hasProjects) p.append('projects', '1');

  const data = await getJson(`${DIRECTORY}?${p.toString()}`);
  const list: any[] = Array.isArray(data?.members) ? data.members : [];
  const members = list.map(mapRow).filter(m => m.id);
  return {
    members,
    total: Number(data?.total) || 0,
    of: Number(data?.of) || 0,
    page: Number(data?.page) || page,
    more: !!data?.more,
    locked: !!data?.locked,
    upgradeUrl: typeof data?.upgrade_url === 'string' ? data.upgrade_url : '',
  };
};

// ─── Filter options ───────────────────────────────────────────────────────

export interface MemberFilterOptions {
  sorts: {id: MembersSort; label: string}[];
  types: {id: MemberTypeId; label: string}[];
  plans: {id: MembershipId; label: string}[]; // empty until paid membership is live
  industries: string[];
  countries: string[];
}

const valueLabels = (v: unknown): {id: string; label: string}[] =>
  Array.isArray(v)
    ? v
        .map((o: any) =>
          typeof o === 'string'
            ? {id: o, label: o}
            : {id: String(o?.value ?? ''), label: decode(o?.label ?? o?.value ?? '')},
        )
        .filter(o => o.id && o.label)
    : [];

const names = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.map((o: any) => decode(typeof o === 'string' ? o : o?.label ?? o?.value ?? '')).filter(Boolean)
    : [];

let filtersCache: {at: number; value: MemberFilterOptions} | null = null;
const FILTERS_TTL = 10 * 60 * 1000;

export const getMemberFilterOptions = async (): Promise<MemberFilterOptions> => {
  if (filtersCache && Date.now() - filtersCache.at < FILTERS_TTL) return filtersCache.value;
  const data = await getJson(`${DIRECTORY}/filters`);
  const sorts = valueLabels(data?.sorts) as {id: MembersSort; label: string}[];
  const types = valueLabels(data?.types) as {id: MemberTypeId; label: string}[];
  const plans = valueLabels(data?.plans) as {id: MembershipId; label: string}[];
  const value: MemberFilterOptions = {
    sorts: sorts.length ? sorts : SORT_OPTIONS,
    types: types.length ? types : MEMBER_TYPE_OPTIONS,
    plans,
    industries: names(data?.industries),
    countries: names(data?.countries),
  };
  filtersCache = {at: Date.now(), value};
  return value;
};

// ─── Follow ───────────────────────────────────────────────────────────────

/** Follow (true) or unfollow (false). Resolves to the server's new state. */
export const setFollowing = async (memberId: number, follow: boolean): Promise<boolean> => {
  const data = await getJson(`${DIRECTORY}/follow`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({member: memberId, follow: follow ? 1 : 0}),
  });
  return data?.following != null ? !!data.following : follow;
};

// ─── DM helper ────────────────────────────────────────────────────────────

/** Existing thread id with this member, or null to start a new one.
 *  GET /buddyboss/v1/messages/search-thread?recipient_id={uid} (confirmed
 *  2026-12-08) returns the existing thread, or [] if there isn't one — call
 *  it before opening a DM so a second thread isn't started. Falls back to
 *  scanning the first page of the inbox if the lookup fails. */
export const findThreadWith = async (userId: number): Promise<number | null> => {
  try {
    const res = await fetch(
      `${BASE}/buddyboss/v1/messages/search-thread?recipient_id=${encodeURIComponent(String(userId))}`,
      {headers: await authHeaders()},
    );
    if (res.ok) {
      const data = await res.json().catch(() => null);
      const t = Array.isArray(data) ? data[0] : data;
      const id = Number(t?.id ?? t?.thread_id);
      return id > 0 ? id : null;
    }
  } catch {
    // fall through to the inbox scan
  }
  try {
    const threads = await getThreadList(1);
    const existing = threads.find(t =>
      Object.values(t.recipients || {}).some(
        (r: any) => Number(r.user_id) === Number(userId),
      ),
    );
    return existing?.id ?? null;
  } catch {
    return null;
  }
};
