/* eslint-disable prettier/prettier */
/**
 * PMDirectory data layer — GET /custom/v1/pm-directory (signed-in only;
 * 401 `ipm_appdir_signed_out` otherwise), plus Saved Views.
 *
 * Confirmed from a live Postman response (2026-11-25):
 *  - projects[]: id ("uid-index"), uid, member, initials, avatar, title (job
 *    title), country, cc, project, desc, type, industry, role, year, created,
 *    approach, org, budget, budget_label, image
 *  - total_projects, total_members, page, pages, per_page, from, to
 *  - state: echo of the applied query → {q, industry[], type[], budget[],
 *    col{member,title,country,project,role,year,created,approach,org,desc},
 *    sort, page, per_page}
 *  - card: "Your spot" box → {state, title, text, button}
 *  - sorts: recent | member | project | country;  per_pages: 10 | 25 | 50
 *  - facets (only with facets=1): industries, types, budgets, approaches,
 *    countries, roles, titles, years, …; created_ranges: {7d, 30d, 90d, year}
 *
 * Confirmed by the backend dev (2026-11-26):
 *  - industry[]=, type[]=, budget[]= take several values, OR'd within a
 *    filter, AND'd across filters. A comma list (industry=IT,Finance) also
 *    works.
 *  - col[country][]= and col[title][]= now ALSO take several values (sent as
 *    repeated params, echoed back as arrays in `state.col`) — confirmed live
 *    2026-11-26, after first being asked to add it.
 *  - col[role]=, col[year]=, col[approach]=, col[project]=, col[org]= still
 *    take exactly one value each, matched exactly.
 *  - col[created]= takes 7d | 30d | 90d | year.
 *  - col[desc]= matches part of the description text (not wired up here).
 *  - col[member]= takes a uid (not wired up here).
 *  - facets=1 now returns {name, count} per option (highest count first,
 *    sample-mode de-dupe no longer needed — the server aggregates). Country
 *    options also carry `cc` (ISO-2); the placeholder "Country" entry is
 *    gone. Hide the flag when `cc` is empty rather than guessing it.
 *  - card.state is `none` | `some` | `full` (no projects / 1–4 / all 5) but
 *    the card is shown in every state — never hide it, just render
 *    card.title/text/button as given.
 *
 * Saved Views — GET/POST /custom/v1/pm-directory/views, DELETE .../{id}:
 *  - POST body: {name, state: {q, industry: [], type: [], budget: [],
 *    col: {...}, sort, per_page}}. `col` entries for country/title can be a
 *    string or an array now that those filters are multi-value. `page` isn't
 *    saved. Posting an existing name updates that view.
 *  - Applying a view is `?state={...}` on the GET, with any other params you
 *    send taking priority over it (not used here — we re-derive query params
 *    from the saved state via buildQuery instead).
 */
import {apiRequest, BASE_URL} from './apiClient';

const ENDPOINT = `${BASE_URL}/custom/v1/pm-directory`;
const VIEWS_ENDPOINT = `${ENDPOINT}/views`;

// ─── Types ────────────────────────────────────────────────────────────────

export interface PMListing {
  id: string;
  uid: number;
  member: string;
  initials: string;
  avatar: string;
  profileUrl: string;
  title: string; // member's job title ("designation")
  country: string;
  cc: string; // ISO-2
  project: string;
  desc: string;
  type: string;
  industry: string;
  role: string; // member's role on this project
  year: string;
  created: string;
  approach: string;
  org: string;
  budgetLabel: string;
  image: string;
  activityId: number; // BuddyPress activity the project's comments hang off
  commentCount: number;
}

export interface PMCard {
  state: string; // 'none' | 'some' | 'full' — always shown regardless
  title: string;
  text: string;
  button: string;
}

export interface FacetOption {
  name: string;
  count: number;
}

export interface CountryFacetOption extends FacetOption {
  cc: string; // ISO-2; empty if the backend had none — hide the flag then
}

export interface MemberFacetOption extends FacetOption {
  id: number; // user id → col[member]
}

export interface PMFacets {
  members: MemberFacetOption[]; // highest project count first
  projects: string[]; // project names, A–Z, no counts
  orgs: FacetOption[];
  industries: FacetOption[];
  types: FacetOption[];
  budgets: FacetOption[];
  approaches: FacetOption[];
  countries: CountryFacetOption[];
  roles: FacetOption[];
  titles: FacetOption[]; // member's job title (Figma "Job title" filter) — col[title]
  years: FacetOption[];
  createdRanges: {id: string; label: string; count?: number}[];
}

export type PMSort = 'recent' | 'member' | 'project' | 'country';

// Wording from the Figma "PMDirectory – Sort" sheet (2026-12-06).
const SORT_LABELS: Record<string, string> = {
  recent: 'Recently added',
  member: 'Member (A–Z)',
  project: 'Project name (A–Z)',
  country: 'Country (A–Z)',
};
export const sortLabel = (id: string) => SORT_LABELS[id] ?? id;
// The "Sort by :" pill title-cases the default ("Sort by : Recently Added").
export const sortPillLabel = (id: string) => (id === 'recent' ? 'Recently Added' : sortLabel(id));
export const DEFAULT_SORTS: PMSort[] = ['recent', 'member', 'project', 'country'];

export const PM_PAGE_SIZE = 25; // Figma: "Showing 1–25 of 50"

/** Filter keys used by the screen → how they're sent. */
export const ARRAY_FILTERS = ['industry', 'type', 'budget'] as const;
// Single-value column filters — one exact value each.
// `member` = the project owner's user id (from facets.members[].id), sent as
// col[member]=<id>; confirmed in the live facets response 2026-12-06.
// project / org: exact match; desc: "contains" text match (backend 2026-11-26).
export const COL_FILTERS = ['member', 'project', 'desc', 'role', 'year', 'created', 'org', 'approach'] as const;
// Multi-select (checkbox) column filters — the Figma filter sheet's two
// sections. Sent as col[country][]=A&col[country][]=B per value; confirmed
// live 2026-11-26.
export const MULTI_COL_FILTERS = ['country', 'title'] as const;
// industry[] / type[] / budget[] take several values (OR'd), like country/title.
export type PMFilters = Partial<Record<(typeof COL_FILTERS)[number], string>> &
  Partial<Record<(typeof ARRAY_FILTERS)[number] | (typeof MULTI_COL_FILTERS)[number], string[]>>;

export interface PMDirectoryParams {
  q?: string;
  sort?: string;
  filters?: PMFilters;
  page?: number;
  withFacets?: boolean;
}

export interface PMDirectoryPage {
  items: PMListing[];
  total: number;
  totalMembers: number;
  page: number;
  pages: number;
  hasMore: boolean;
  card: PMCard | null;
  sorts: string[];
  facets: PMFacets | null;
}

// Saved Views
export interface PMSavedViewState {
  q?: string;
  industry?: string[];
  type?: string[];
  budget?: string[];
  col?: Partial<Record<(typeof COL_FILTERS)[number] | (typeof MULTI_COL_FILTERS)[number], string | string[]>>;
  sort?: string;
  per_page?: number;
}

export interface PMSavedView {
  id: string;
  name: string;
  state: PMSavedViewState;
}

// ─── Helpers ──────────────────────────────────────────────────────────────

const decode = (str: unknown): string =>
  String(str ?? '')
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

const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(decode).filter(Boolean) : [];

// Defensive only — the backend confirmed the "Country" placeholder entry is
// gone from facets.countries as of 2026-11-26.
const PLACEHOLDER_VALUES = new Set(['country']);

// facets=1 now returns {name, count} per option (highest count first). A
// bare string is accepted too, defensively, in case any group still sends one.
const facetOpt = (raw: any): FacetOption => ({
  name: decode(typeof raw === 'string' ? raw : raw?.name),
  count: typeof raw === 'object' ? Number(raw?.count) || 0 : 0,
});
const facetList = (v: unknown): FacetOption[] =>
  Array.isArray(v) ? v.map(facetOpt).filter(o => o.name) : [];

const countryFacetList = (v: unknown): CountryFacetOption[] =>
  Array.isArray(v)
    ? v
        .map((raw: any) => ({
          name: decode(typeof raw === 'string' ? raw : raw?.name),
          count: typeof raw === 'object' ? Number(raw?.count) || 0 : 0,
          cc: String((typeof raw === 'object' && raw?.cc) ?? '').toUpperCase(),
        }))
        .filter(o => o.name && !PLACEHOLDER_VALUES.has(o.name.toLowerCase()))
    : [];

const mapListing = (p: any): PMListing => ({
  id: String(p?.id ?? `${p?.uid}-${p?.project}`),
  uid: Number(p?.uid) || 0,
  member: decode(p?.member) || 'IPM Member',
  initials: decode(p?.initials),
  avatar: typeof p?.avatar === 'string' ? p.avatar : '',
  profileUrl: typeof p?.profile === 'string' ? p.profile : '',
  title: decode(p?.title),
  country: decode(p?.country),
  cc: String(p?.cc ?? '').toUpperCase(),
  project: decode(p?.project),
  desc: decode(p?.desc),
  type: decode(p?.type),
  industry: decode(p?.industry),
  role: decode(p?.role),
  year: decode(p?.year),
  created: decode(p?.created),
  approach: decode(p?.approach),
  org: decode(p?.org),
  budgetLabel: decode(p?.budget_label || p?.budget),
  image: typeof p?.image === 'string' ? p.image : '',
  activityId: Number(p?.activity_id) || 0,
  commentCount: Number(p?.comment_count) || 0,
});

const mapFacets = (data: any): PMFacets | null => {
  const f = data?.facets;
  if (!f) return null;
  // created_range_counts: [{key, name, count}] (2026-12-08). Falls back to
  // the older created_ranges map {7d: "Last 7 days", …} with no counts.
  const rangeCounts: any[] = Array.isArray(data?.created_range_counts) ? data.created_range_counts : [];
  const ranges = rangeCounts.length
    ? rangeCounts
        .map(r => ({id: String(r?.key ?? ''), label: decode(r?.name), count: Number(r?.count) || 0}))
        .filter(r => r.id && r.label)
    : data?.created_ranges && typeof data.created_ranges === 'object'
      ? Object.entries(data.created_ranges).map(([id, label]) => ({id, label: decode(label)}))
      : [];
  const members: MemberFacetOption[] = Array.isArray(f.members)
    ? f.members
        .map((m: any) => ({id: Number(m?.id ?? m?.uid) || 0, name: decode(m?.name), count: Number(m?.count) || 0}))
        .filter((m: MemberFacetOption) => m.id && m.name)
    : [];
  return {
    members,
    projects: strList(f.projects),
    orgs: facetList(f.orgs),
    industries: facetList(f.industries),
    types: facetList(f.types),
    budgets: facetList(f.budgets),
    approaches: facetList(f.approaches),
    countries: countryFacetList(f.countries),
    roles: facetList(f.roles),
    titles: facetList(f.titles),
    years: facetList(f.years),
    createdRanges: ranges,
  };
};

const buildQuery = ({q, sort, filters = {}, page = 1, withFacets}: PMDirectoryParams): string => {
  const parts: string[] = [];
  const add = (k: string, v: string) => parts.push(`${k}=${encodeURIComponent(v)}`);
  if (q?.trim()) add('q', q.trim());
  if (sort) add('sort', sort);
  add('page', String(page));
  add('per_page', String(PM_PAGE_SIZE));
  if (withFacets) add('facets', '1');
  ARRAY_FILTERS.forEach(k => { (filters[k] ?? []).forEach(v => add(`${k}[]`, v)); });
  COL_FILTERS.forEach(k => { if (filters[k]) add(`col[${k}]`, filters[k] as string); });
  MULTI_COL_FILTERS.forEach(k => {
    const vals = filters[k] as string[] | undefined;
    if (vals?.length) vals.forEach(v => add(`col[${k}][]`, v));
  });
  return parts.join('&');
};

const warnIfFilterIgnored = (sent: PMFilters, state: any) => {
  if (!__DEV__ || !state) return;
  ARRAY_FILTERS.forEach(k => {
    const missing = (sent[k] ?? []).filter(v => !(Array.isArray(state[k]) && state[k].includes(v)));
    if (missing.length) {
      console.warn(`[pmDirectoryApi] server did not echo ${k}[]=${missing.join(',')} in state`, state[k]);
    }
  });
  COL_FILTERS.forEach(k => {
    if (sent[k] && String(state?.col?.[k] ?? '') !== sent[k]) {
      console.warn(`[pmDirectoryApi] server did not echo col[${k}]=${sent[k]} in state`, state?.col);
    }
  });
  MULTI_COL_FILTERS.forEach(k => {
    const vals = sent[k] as string[] | undefined;
    if (!vals?.length) return;
    const echoed = state?.col?.[k];
    const echoedArr: string[] = Array.isArray(echoed) ? echoed : echoed ? [echoed] : [];
    const missing = vals.filter(v => !echoedArr.includes(v));
    if (missing.length) {
      console.warn(`[pmDirectoryApi] server did not echo col[${k}][]=${missing.join(',')} in state`, state?.col);
    }
  });
};

// ─── Requests ─────────────────────────────────────────────────────────────

export const getPMDirectory = async (params: PMDirectoryParams = {}): Promise<PMDirectoryPage> => {
  const data = await apiRequest(`${ENDPOINT}?${buildQuery(params)}`);
  warnIfFilterIgnored(params.filters ?? {}, data?.state);

  const items = Array.isArray(data?.projects) ? data.projects.map(mapListing) : [];
  const page = Number(data?.page) || params.page || 1;
  const pages = Number(data?.pages) || 0;
  // The card is shown in every state (none/some/full) — only hide it when
  // the backend genuinely sends nothing.
  const card = data?.card && typeof data.card === 'object'
    ? {
        state: String(data.card.state ?? ''),
        title: decode(data.card.title),
        text: decode(data.card.text),
        button: decode(data.card.button),
      }
    : null;

  return {
    items,
    total: Number(data?.total_projects) || 0,
    totalMembers: Number(data?.total_members) || 0,
    page,
    pages,
    hasMore: pages ? page < pages : items.length === PM_PAGE_SIZE,
    card,
    sorts: strList(data?.sorts).length ? strList(data?.sorts) : DEFAULT_SORTS,
    facets: mapFacets(data),
  };
};

export const flagEmoji = (code: string): string =>
  /^[A-Z]{2}$/i.test(code)
    ? code.toUpperCase().replace(/./g, c => String.fromCodePoint(127397 + c.charCodeAt(0)))
    : '';

// ─── Saved Views ────────────────────────────────────────────────────────────

/** Current screen state → the `state` object the backend wants in POST body. */
export const filtersToState = (
  q: string,
  sort: string,
  filters: PMFilters,
  perPage: number = PM_PAGE_SIZE,
): PMSavedViewState => {
  const col: NonNullable<PMSavedViewState['col']> = {};
  COL_FILTERS.forEach(k => { if (filters[k]) col[k] = filters[k] as string; });
  MULTI_COL_FILTERS.forEach(k => {
    const v = filters[k] as string[] | undefined;
    if (v?.length) col[k] = v;
  });
  return {
    q: q?.trim() || '',
    industry: filters.industry ?? [],
    type: filters.type ?? [],
    budget: filters.budget ?? [],
    col,
    sort,
    per_page: perPage,
  };
};

/** A saved view's `state` → {q, sort, filters} the screen can apply. */
export const stateToFilters = (state: PMSavedViewState | undefined | null): {q: string; sort: string; filters: PMFilters} => {
  const col = state?.col || {};
  const filters: PMFilters = {};
  COL_FILTERS.forEach(k => {
    const v: unknown = col[k];
    // col[member] can come back as a number (the server echoes `member: 0`).
    if ((typeof v === 'string' && v) || (typeof v === 'number' && v > 0)) {
      (filters as Record<string, string>)[k] = String(v);
    }
  });
  MULTI_COL_FILTERS.forEach(k => {
    const v = col[k];
    const arr = Array.isArray(v) ? v : typeof v === 'string' && v ? [v] : [];
    if (arr.length) (filters as Record<string, string[]>)[k] = arr;
  });
  ARRAY_FILTERS.forEach(k => {
    const arr = strList(state?.[k]);
    if (arr.length) filters[k] = arr;
  });
  return {q: state?.q || '', sort: state?.sort || 'recent', filters};
};

// Both GET and POST return the SAME shape: {"views": [...]}. POST additionally
// returns the id of the view just created/updated at the top level — it does
// NOT return that view's {name, state} flat (confirmed via Postman
// 2026-11-26: POST's response is {"id": "...", "views": [...]}, identical to
// a plain GET plus that one extra field).
const parseViews = (data: any): PMSavedView[] => {
  const list = Array.isArray(data) ? data : Array.isArray(data?.views) ? data.views : [];
  return list.map((v: any) => ({
    id: String(v?.id ?? ''),
    name: decode(v?.name),
    state: (v?.state && typeof v.state === 'object' ? v.state : {}) as PMSavedViewState,
  }));
};

export const getSavedViews = async (): Promise<PMSavedView[]> => {
  const data = await apiRequest(VIEWS_ENDPOINT);
  return parseViews(data);
};

/**
 * Posting an existing name updates that view (per the backend dev). Returns
 * the saved view plus the full, authoritative list the server sent back —
 * callers should replace their local list with `views` rather than merge,
 * since the server is the source of truth for ids/renames/dedup.
 */
export const saveView = async (name: string, state: PMSavedViewState): Promise<{view: PMSavedView; views: PMSavedView[]}> => {
  const data = await apiRequest(VIEWS_ENDPOINT, 'POST', {name, state});
  const views = parseViews(data);
  const id = String(data?.id ?? '');
  const view = views.find(v => v.id === id) ?? {id, name, state};
  return {view, views};
};

export const deleteSavedView = async (id: string): Promise<void> => {
  await apiRequest(`${VIEWS_ENDPOINT}/${encodeURIComponent(id)}`, 'DELETE');
};

// ─── Project comments (Project details screen) ────────────────────────────
/**
 * Contract confirmed by the backend dev (2026-12-04 → 12-08):
 *  GET    /custom/v1/pm-directory/projects/{key}/comments?order=&page=&per_page=
 *  POST   /custom/v1/pm-directory/projects/{key}/comments  {content, parent_id?}
 *  DELETE /custom/v1/pm-directory/projects/{key}/comments/{id}
 * {key} = "{uid}-{slot}" — the listing's `id`, or `pm_project.key` on a Feed
 * post.
 *
 * GET → {project, activity_id, commentable, can_favorite, comments, total,
 *        top_level, page, pages, per_page, more, order, orders}
 *  - order = newest | oldest | liked (liked = most likes, then newest).
 *  - Each comment: id, parent_id, text, date (ISO), author {user_id, name, avatar, job_title,
 *    country_code, profile_url}, favorite_count, favorited, is_mine,
 *    can_delete, replies[] (nested, oldest first).
 *  - commentable: false → project has no Feed post yet; hide the section.
 *  - can_favorite: show the like button only when true.
 * DELETE (only when can_delete) also removes the replies and returns
 *  {deleted: true, id, activity_id, comment_count}; 403 / 404 otherwise.
 * Likes: POST /buddyboss/v1/activity/{commentId}/favorite — a toggle (call it
 *  again to unlike; there is no DELETE).
 * Report: item_type "activity_comment".
 */
export type PMCommentSort = 'newest' | 'oldest' | 'liked';
export const COMMENT_SORTS: {id: PMCommentSort; label: string}[] = [
  {id: 'newest', label: 'Newest first'},
  {id: 'oldest', label: 'Oldest first'},
  {id: 'liked', label: 'Most liked'},
];

export interface PMCommentAuthor {
  id: number;
  name: string;
  avatar: string;
  initials: string;
  title: string;
  cc: string;
  profileUrl: string;
  company: string; // author.company (live 18 Dec), "" if none
}

export interface PMComment {
  id: number;
  parentId: number;
  content: string;
  date: string;
  timeAgo: string;
  likes: number;
  liked: boolean;
  isOwn: boolean;
  canDelete: boolean;
  author: PMCommentAuthor;
  replies: PMComment[];
}

const commentsUrl = (projectId: string) => `${ENDPOINT}/projects/${encodeURIComponent(projectId)}/comments`;

/** "2 hours ago" from an ISO / MySQL date — used when the server sends no time_ago. */
export const timeAgo = (dateStr: string): string => {
  if (!dateStr) return '';
  const t = new Date(dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T')).getTime();
  if (isNaN(t)) return '';
  const sec = Math.max(0, Math.round((Date.now() - t) / 1000));
  const units: [number, string][] = [
    [31536000, 'year'], [2592000, 'month'], [604800, 'week'],
    [86400, 'day'], [3600, 'hour'], [60, 'minute'],
  ];
  for (const [size, name] of units) {
    const n = Math.floor(sec / size);
    if (n >= 1) return `${n} ${name}${n === 1 ? '' : 's'} ago`;
  }
  return 'Just now';
};

const nameInitials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

/** One comment (without its replies). Exported for the Feed's latest_comment. */
export const mapComment = (c: any, myId: number | null): PMComment => {
  const a = c?.author && typeof c.author === 'object' ? c.author : {};
  // Confirmed 2026-12-08: author.user_id (not author.id).
  const authorId = Number(a.user_id ?? a.id ?? c?.author_id ?? c?.user_id) || 0;
  const name = decode(a.name ?? c?.author_name) || 'IPM Member';
  const date = String(c?.date ?? c?.date_gmt ?? c?.created ?? '');
  const av = a.avatar ?? c?.author_avatar ?? c?.author_avatar_urls?.['96'] ?? '';
  const isOwn = c?.is_mine != null ? !!c.is_mine : myId != null && authorId === myId;
  return {
    id: Number(c?.id) || 0,
    parentId: Number(c?.parent_id ?? c?.parent) || 0,
    // Confirmed 2026-12-08: the comment body is `text`.
    content: decode(c?.text ?? c?.content?.rendered ?? c?.content),
    date,
    timeAgo: decode(c?.time_ago) || timeAgo(date),
    likes: Number(c?.favorite_count ?? c?.likes) || 0,
    liked: !!(c?.favorited ?? c?.liked),
    isOwn,
    canDelete: c?.can_delete != null ? !!c.can_delete : isOwn,
    author: {
      id: authorId,
      name,
      avatar: typeof av === 'string' ? av : '',
      initials: decode(a.initials) || nameInitials(name),
      title: decode(a.job_title ?? a.title ?? c?.author_title),
      cc: String(a.country_code ?? a.cc ?? '').toUpperCase(),
      profileUrl: String(a.profile_url ?? ''),
      company: decode(a.company ?? a.organisation ?? ''),
    },
    replies: [],
  };
};

/**
 * Server comment (with nested `replies`) → one top-level comment whose
 * `.replies` holds every descendant, oldest first. The Figma shows a single
 * indent level, so a reply to a reply sits under the same top comment.
 */
const mapThread = (c: any, myId: number | null): PMComment => {
  const top = mapComment(c, myId);
  const out: PMComment[] = [];
  const walk = (list: any) => {
    if (!Array.isArray(list)) return;
    list.forEach(r => {
      const m = mapComment(r, myId);
      if (m.id) out.push({...m, parentId: m.parentId || top.id});
      walk(r?.replies);
    });
  };
  walk(c?.replies);
  out.sort((x, y) => x.date.localeCompare(y.date));
  return {...top, replies: out};
};

export interface PMCommentsPage {
  comments: PMComment[]; // top-level, each with .replies
  total: number;
  commentable: boolean;
  canFavorite: boolean;
  page: number;
  more: boolean;
}

export const getProjectComments = async (
  projectId: string,
  sort: PMCommentSort = 'newest',
  myId: number | null = null,
  page = 1,
  perPage = 20,
): Promise<PMCommentsPage> => {
  const data = await apiRequest(`${commentsUrl(projectId)}?order=${sort}&page=${page}&per_page=${perPage}`);
  const raw: any[] = Array.isArray(data?.comments) ? data.comments : Array.isArray(data) ? data : [];
  const comments = raw.map(c => mapThread(c, myId)).filter(c => c.id);
  const pageNo = Number(data?.page) || page;
  return {
    comments,
    total: Number(data?.total ?? data?.comment_count) || 0,
    commentable: data?.commentable !== false,
    canFavorite: !!data?.can_favorite,
    page: pageNo,
    more: data?.more != null ? !!data.more : pageNo < (Number(data?.pages) || 1),
  };
};

export const postProjectComment = async (
  projectId: string,
  content: string,
  parentId = 0,
  myId: number | null = null,
): Promise<PMComment & {commentCount?: number}> => {
  const data = await apiRequest(commentsUrl(projectId), 'POST', {
    content,
    ...(parentId ? {parent_id: parentId} : {}),
  });
  // Confirmed 2026-12-08: {created, id, comment: {...}, activity_id, comment_count}.
  const c = mapComment(data?.comment ?? data, myId);
  return {
    ...c,
    isOwn: true,
    canDelete: true,
    parentId: c.parentId || parentId,
    commentCount: data?.comment_count != null ? Number(data.comment_count) : undefined,
  };
};

/**
 * Delete a comment (and its replies). Only call when the comment's
 * `canDelete` is true. Resolves to the project's new comment count, or null
 * if the server didn't send one.
 */
export const deleteProjectComment = async (projectId: string, commentId: number): Promise<number | null> => {
  const data = await apiRequest(`${commentsUrl(projectId)}/${commentId}`, 'DELETE');
  return data?.comment_count != null ? Number(data.comment_count) : null;
};

/**
 * Like / unlike a project comment. BuddyBoss's favorite endpoint is a toggle:
 * the same POST likes and unlikes.
 */
export const toggleCommentFavorite = async (commentId: number): Promise<void> => {
  await apiRequest(`${BASE_URL}/buddyboss/v1/activity/${commentId}/favorite`, 'POST');
};

/**
 * Load one project by its key ("{uid}-{slot}"), e.g. from a Feed post's
 * pm_project.key. The directory has no single-project endpoint, so this
 * lists the owner's projects (col[member]=uid, at most 5) and picks the slot.
 * Resolves to null when the project is no longer in the directory.
 */
export const getProjectByKey = async (key: string): Promise<PMListing | null> => {
  const uid = String(key).split('-')[0];
  if (!uid) return null;
  const res = await getPMDirectory({filters: {member: uid}});
  return res.items.find(i => i.id === key) ?? null;
};
