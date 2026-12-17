/* eslint-disable prettier/prettier */
/**
 * MembersScreen — "Find & Connect with IPM Members".
 * Figma: Members – All members / Followers / No results / Chat (390 wide;
 * content padding 24/16/40, 24 between blocks).
 *
 * Tabs: All members | Following | Followers | Mentors
 *
 * Search bar, filter button, Sort card, "Showing…" box and the sort/filter
 * sheets are the same components + styles as PMDirectoryScreen
 * (forumStyleControls SortSheet / GroupedFilterSheet, useDebouncedValue,
 * config/industries).
 *
 * Data: api/membersApi.ts (see its header for what's confirmed vs not).
 *  - All members: search + sort are server-side (BuddyBoss `search` / `type`).
 *  - Following / Followers / Mentors: search + alphabetical sort client-side.
 *  - Industry / Country filters are client-side on every tab — no confirmed
 *    xprofile filter param on /buddyboss/v1/members yet. While one is active
 *    on a paged tab, auto-paging pauses and a "Load More" button shows instead
 *    (otherwise a rare industry would page through the whole directory).
 *
 * `gap` is unreliable on Android/Hermes in this codebase, so spacing uses margins.
 * Fonts use the explicit Runda-* families (fontWeight + 'Runda' falls back to
 * Normal on Android — see ResourcesScreen note).
 */
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  TextInput,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Platform,
} from 'react-native';
import Svg, {Path, Circle, Mask, G, Rect} from 'react-native-svg';
import AppHeader from '../components/AppHeader';
import {TierBadge, tierFromLabel} from '../components/TierBadge';
import LinearGradient from 'react-native-linear-gradient';
import ProfileDrawer from '../components/ProfileDrawer';
import {SortSheet} from '../components/forumStyleControls';
import MembersFilterSheet from '../components/MembersFilterSheet';
import {useDebouncedValue} from '../hooks/useDebouncedValue';
import {getUserIdFromToken} from '../api/profileApi';
import {
  MemberCardItem,
  MembersTab,
  MembersSort,
  SORT_OPTIONS,
  DEFAULT_SORT,
  formatMemberTotal,
  getMembersDirectory,
  getMemberFilterOptions,
  MemberFilterOptions,
  setFollowing,
  findThreadWith,
  MemberFilters,
  countMemberFilters,
  MEMBER_TYPE_OPTIONS,
  MEMBERSHIP_OPTIONS,
} from '../api/membersApi';

const TABS: {key: MembersTab; label: string}[] = [
  {key: 'all', label: 'All members'},
  {key: 'following', label: 'Following'},
  {key: 'followers', label: 'Followers'},
  {key: 'mentors', label: 'Mentors'},
];

const NAVY = '#192546';
const DARK_BLUE = '#0C4D91';
const LIGHT_BLUE = '#46B0E3';
const GREY = '#8F9098'; // Neutral Dark / Lightest
const HAIRLINE = '#E8E9F1'; // Neutral Light / Medium

// ─── Icons ──────────────────────────────────────────────────────────────────
// Search / filter / check-circle — same Figma paths as PMDirectoryScreen.
const SearchIcon = ({color = GREY}: {color?: string}) => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path
      d="M6.42765 0.333252C3.06482 0.333252 0.333984 3.03764 0.333984 6.37948C0.333984 9.72131 3.06482 12.4257 6.42765 12.4257C7.6814 12.4257 8.84764 12.0497 9.81693 11.4049L13.7923 15.3475C14.2213 15.7729 14.9156 15.7729 15.3445 15.3475C15.7749 14.9206 15.7749 14.2273 15.3445 13.8004L11.3945 9.88304C12.1038 8.89479 12.5213 7.68523 12.5213 6.37948C12.5213 3.03764 9.79049 0.333252 6.42765 0.333252ZM2.53182 6.37948C2.53182 4.2497 4.27344 2.51847 6.42765 2.51847C8.58187 2.51847 10.3235 4.2497 10.3235 6.37948C10.3235 8.50925 8.58187 10.2405 6.42765 10.2405C4.27344 10.2405 2.53182 8.50925 2.53182 6.37948Z"
      fillRule="evenodd" clipRule="evenodd" fill={color}
    />
  </Svg>
);

const FilterIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path
      d="M2 5.16812C2 5.30679 2.048 5.42412 2.144 5.52012C2.24 5.61612 2.35733 5.66412 2.496 5.66412H13.168C13.3067 5.66412 13.424 5.61612 13.52 5.52012C13.616 5.42412 13.664 5.30679 13.664 5.16812C13.664 5.02945 13.616 4.91212 13.52 4.81612C13.424 4.72012 13.3067 4.67212 13.168 4.67212H2.496C2.35733 4.67212 2.24 4.72012 2.144 4.81612C2.048 4.91212 2 5.02945 2 5.16812ZM3.776 8.12812C3.776 8.26679 3.824 8.38412 3.92 8.48012C4.016 8.57612 4.13333 8.62412 4.272 8.62412H11.392C11.5307 8.62412 11.648 8.57612 11.744 8.48012C11.84 8.38412 11.888 8.26679 11.888 8.12812C11.888 7.98945 11.84 7.87212 11.744 7.77612C11.648 7.68012 11.5307 7.63212 11.392 7.63212H4.272C4.13333 7.63212 4.016 7.68012 3.92 7.77612C3.824 7.87212 3.776 7.98945 3.776 8.12812ZM6.656 10.5921C6.51733 10.5921 6.4 10.6401 6.304 10.7361C6.19733 10.8321 6.144 10.9495 6.144 11.0881C6.144 11.2268 6.19733 11.3441 6.304 11.4401C6.4 11.5361 6.51733 11.5841 6.656 11.5841H9.024C9.16267 11.5841 9.28 11.5361 9.376 11.4401C9.472 11.3441 9.52 11.2268 9.52 11.0881C9.52 10.9495 9.472 10.8321 9.376 10.7361C9.28 10.6401 9.16267 10.5921 9.024 10.5921H6.656Z"
      fill={NAVY}
    />
  </Svg>
);

const CheckCircleIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Circle cx={7.99935} cy={8.00008} r={7.33333} fill={DARK_BLUE} />
    <Path
      d="M11.1953 5.88769C10.9358 5.60819 10.5056 5.60384 10.2409 5.87877L7.26103 8.97474L5.7609 7.4162C5.49628 7.14127 5.06609 7.14562 4.80659 7.42512C4.55354 7.69768 4.55703 8.13115 4.81503 8.3992L7.26103 10.9405L11.1868 6.86177C11.4448 6.59373 11.4483 6.16025 11.1953 5.88769Z"
      fill="#FFFFFF"
    />
  </Svg>
);

// Figma location pin — 12x12, Dark-Blue
const PinIcon = () => (
  <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
    <Path
      d="M5.17419 10.4554C5.26219 10.5354 5.36619 10.5754 5.48619 10.5754C5.60619 10.5754 5.71019 10.5354 5.79819 10.4554C6.24619 10.0394 6.67819 9.58735 7.09419 9.09935C7.71019 8.38735 8.19419 7.69135 8.54619 7.01135C9.01019 6.14735 9.24219 5.35135 9.24219 4.62335C9.24219 3.91935 9.07019 3.26335 8.72619 2.65535C8.39819 2.07135 7.95019 1.60735 7.38219 1.26335C6.79819 0.911352 6.16619 0.735352 5.48619 0.735352C4.80619 0.735352 4.17819 0.911352 3.60219 1.26335C3.03419 1.60735 2.58619 2.07135 2.25819 2.65535C1.91419 3.26335 1.74219 3.91935 1.74219 4.62335C1.74219 5.35135 1.97019 6.14735 2.42619 7.01135C2.78619 7.69135 3.27419 8.38735 3.89019 9.09935C4.29819 9.57935 4.72619 10.0314 5.17419 10.4554ZM8.54619 4.61135C8.54619 5.15535 8.37819 5.76335 8.04219 6.43535C7.77019 6.97935 7.39419 7.55135 6.91419 8.15135C6.61019 8.53535 6.23019 8.95535 5.77419 9.41135L5.47419 9.68735L5.18619 9.41135C4.73019 8.95535 4.35019 8.53535 4.04619 8.15135C3.56619 7.55935 3.18619 6.98735 2.90619 6.43535C2.57819 5.77135 2.41419 5.16335 2.41419 4.61135C2.41419 4.02735 2.55419 3.48735 2.83419 2.99135C3.10619 2.51135 3.47819 2.13135 3.95019 1.85135C4.41419 1.56335 4.92219 1.41935 5.47419 1.41935C6.02619 1.41935 6.53819 1.56335 7.01019 1.85135C7.48219 2.13135 7.85419 2.51135 8.12619 2.99135C8.40619 3.48735 8.54619 4.02735 8.54619 4.61135Z"
      fill={DARK_BLUE}
    />
  </Svg>
);

// Figma "Following" tick — 12x12, white (masked path, same Mask/G/Rect
// pattern already used by DMConversationScreen's CheckIcon)
const TickIcon = () => (
  <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
    <Mask id="memberTick" maskUnits="userSpaceOnUse" x="1" y="3" width="10" height="7">
      <Path
        d="M10.1402 3.108C10.0682 3.036 9.98017 3 9.87617 3C9.77218 3 9.68418 3.036 9.61218 3.108L4.37989 8.33988L2.13598 6.10793C2.06398 6.03593 1.97598 5.99993 1.87199 5.99993C1.76799 5.99993 1.67999 6.03593 1.608 6.10793C1.536 6.17993 1.5 6.26792 1.5 6.37192C1.5 6.47592 1.536 6.56392 1.608 6.63592L4.1159 9.14386C4.18789 9.21586 4.27589 9.25185 4.37989 9.25185C4.48388 9.25185 4.57188 9.21586 4.64388 9.14386L10.1402 3.63599C10.2122 3.56399 10.2482 3.47599 10.2482 3.37199C10.2482 3.26799 10.2122 3.18 10.1402 3.108Z"
        fill="#FFFFFF"
      />
    </Mask>
    <G mask="url(#memberTick)">
      <Rect width={11.9995} height={11.9997} fill="#FFFFFF" />
    </G>
  </Svg>
);

// Clear search — exact Figma (17 Dec): 16x16, #8F9098 (alpha mask over a grey
// rect in Figma, drawn here as the shape itself).
const ClearIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path
      d="M4.64009 5.34409L7.21609 7.92009L4.64009 10.4801C4.54409 10.5761 4.49609 10.6934 4.49609 10.8321C4.49609 10.9708 4.54409 11.0881 4.64009 11.1841C4.73609 11.2801 4.85343 11.3281 4.99209 11.3281C5.13076 11.3281 5.24809 11.2801 5.34409 11.1841L7.92009 8.62409L10.4801 11.1841C10.5761 11.2801 10.6934 11.3281 10.8321 11.3281C10.9708 11.3281 11.0881 11.2801 11.1841 11.1841C11.2801 11.0881 11.3281 10.9708 11.3281 10.8321C11.3281 10.6934 11.2801 10.5761 11.1841 10.4801L8.62409 7.92009L11.1841 5.34409C11.2801 5.24809 11.3281 5.13076 11.3281 4.99209C11.3281 4.85343 11.2801 4.73609 11.1841 4.64009C11.0881 4.54409 10.9708 4.49609 10.8321 4.49609C10.6934 4.49609 10.5761 4.54409 10.4801 4.64009L7.92009 7.20009L5.34409 4.64009C5.24809 4.54409 5.13076 4.49609 4.99209 4.49609C4.85343 4.49609 4.73609 4.54409 4.64009 4.64009C4.54409 4.73609 4.49609 4.85343 4.49609 4.99209C4.49609 5.13076 4.54409 5.24809 4.64009 5.34409Z"
      fill={GREY}
    />
  </Svg>
);

// "+ Follow" — not in the Figma export; same 12x12 box/weight as the tick
const PlusIcon = () => (
  <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
    <Path d="M6 1.75V10.25M1.75 6H10.25" stroke="#FFFFFF" strokeWidth={1.1} strokeLinecap="round" />
  </Svg>
);

// Figma "Message" paper plane — 12x12, Dark-Blue
const SendIcon = () => (
  <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
    <Path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M1.36027 5.85471C1.70079 6.19519 1.9684 6.18935 2.41551 6.33998C2.87625 6.49519 3.44923 6.64669 3.9384 6.81182L4.3124 6.93004C4.37636 6.94882 4.34667 6.95505 4.40585 6.92177C4.4225 6.91233 4.49649 6.85424 4.51274 6.84062C4.75874 6.63384 5.03092 6.41957 5.27419 6.23382L7.59854 4.42607C7.48746 4.537 7.37464 4.68754 7.27953 4.81325L5.04708 7.61731L5.27205 8.33835C5.33425 8.5859 5.44114 8.82519 5.50334 9.07275C5.56496 9.31821 5.66358 9.55369 5.72714 9.79374C5.82137 10.1491 5.87112 10.3638 6.12909 10.6216C6.46668 10.959 7.09973 10.9599 7.43821 10.6216C7.67233 10.3875 7.69043 10.2736 7.79955 9.99401L8.47816 8.28492C8.63535 7.90144 8.77465 7.53285 8.92665 7.14995L9.60026 5.45421C9.68241 5.25366 9.74895 5.08055 9.8314 4.88L10.7317 2.61015C10.7717 2.51031 10.805 2.43033 10.8358 2.32972C10.8927 2.14386 10.8877 1.93514 10.8203 1.75552C10.7806 1.64984 10.7232 1.5539 10.6528 1.47051L10.5362 1.35393C10.3076 1.16049 9.99571 1.07428 9.6957 1.15543L7.13098 2.16566C6.94485 2.24302 6.74675 2.31298 6.55653 2.39258L4.84674 3.07148C4.65399 3.14884 4.48052 3.22045 4.28563 3.29528C4.08578 3.37215 3.91201 3.44523 3.71129 3.5223L2.00139 4.19974C1.76299 4.29286 1.59906 4.33422 1.38694 4.54624C1.03241 4.90054 1.05188 5.54655 1.36027 5.85471Z"
      fill={DARK_BLUE}
    />
  </Svg>
);

// ─── Member card — Figma spec ─────────────────────────────────────────────
// Member-type pills — exact Figma (17 Dec): 3/10 padding, radius 24, Heading/H6
// (Runda 10 / 500 / 14). Mentor = Gradients/Active Mentor (90deg #084D92 →
// #C157DE, white text); Author = #E8E9F1 / Navy; Student = #EEF7FC / Dark Blue.
const TypePill = ({label}: {label: string}) => {
  if (/mentor/i.test(label)) {
    return (
      <LinearGradient colors={['#084D92', '#C157DE']} start={{x: 0, y: 0}} end={{x: 1, y: 0}} style={s.pill}>
        <Text style={s.pillTextLight}>{'Mentor'}</Text>
      </LinearGradient>
    );
  }
  const student = /student/i.test(label);
  return (
    <View style={[s.pill, student ? s.pillStudent : s.pillAuthor]}>
      <Text style={student ? s.pillTextStudent : s.pillTextAuthor}>{label}</Text>
    </View>
  );
};

const MemberCard = ({
  member,
  busy,
  onOpen,
  onToggleFollow,
  onMessage,
}: {
  member: MemberCardItem;
  busy: boolean;
  onOpen: (m: MemberCardItem) => void;
  onToggleFollow: (m: MemberCardItem) => void;
  onMessage: (m: MemberCardItem) => void;
}) => {
  const tier = tierFromLabel(member.tier);
  // Badge labels in the order the API sends them; Mentor guaranteed if isMentor.
  const typeLabels = member.isMentor && !member.types.some(t => /mentor/i.test(t))
    ? ['Mentor', ...member.types]
    : member.types;
  const hasPills = typeLabels.length > 0;
  const hasTags = hasPills || !!member.industry;

  return (
    <TouchableOpacity style={s.card} activeOpacity={0.9} onPress={() => onOpen(member)}>
      {/* Top row — 54.432 avatar + name / job title / location */}
      <View style={s.cardRow}>
        {member.avatar ? (
          <Image source={{uri: member.avatar}} style={s.avatar} />
        ) : (
          <View style={[s.avatar, s.avatarFallback]}>
            <Text style={s.avatarInitial}>{(member.name[0] || '?').toUpperCase()}</Text>
          </View>
        )}
        <View style={s.cardInfo}>
          {/* Name + Silver/Gold tier badge (Figma: badge after the name, no tier pill) */}
          <View style={s.nameRow}>
            <Text style={s.name} numberOfLines={1}>{member.name}</Text>
            {!!tier && (
              <View style={s.tierBadge}>
                <TierBadge tier={tier} />
              </View>
            )}
          </View>
          {!!member.title && (
            <Text style={s.title} numberOfLines={1}>{member.title}</Text>
          )}
          {!!member.country && (
            <View style={s.countryRow}>
              <PinIcon />
              <Text style={s.country} numberOfLines={1}>{member.country}</Text>
            </View>
          )}
        </View>
      </View>

      {/* Tier / Mentor pills, then industry chip */}
      {hasTags && (
        <View style={s.cardSection}>
          {hasPills && (
            <View style={s.pillsRow}>
              {typeLabels.map(t => <TypePill key={t} label={t} />)}
            </View>
          )}
          {!!member.industry && (
            <View style={[s.industryChip, hasPills && s.industryChipSpaced]}>
              <Text style={s.industryText} numberOfLines={1}>{member.industry}</Text>
            </View>
          )}
        </View>
      )}

      {/* Follow / Message — both 38px pills, 8px apart */}
      <View style={[s.actionsRow, s.cardSection]}>
        <TouchableOpacity
          style={[s.actionBtn, s.followBtn, member.isFollowing ? s.followingBtn : s.notFollowingBtn]}
          onPress={() => onToggleFollow(member)}
          disabled={busy}
          activeOpacity={0.85}>
          {busy ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              {member.isFollowing ? <TickIcon /> : <PlusIcon />}
              <Text style={s.followBtnText}>{member.isFollowing ? 'Following' : 'Follow'}</Text>
            </>
          )}
        </TouchableOpacity>
        {member.canMessage && (
          <TouchableOpacity
            style={[s.actionBtn, s.messageBtn]}
            onPress={() => onMessage(member)}
            activeOpacity={0.85}>
            <SendIcon />
            <Text style={s.messageBtnText}>{'Message'}</Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
};

const CardSkeleton = () => (
  <View style={[s.card, {opacity: 0.6}]}>
    <View style={s.cardRow}>
      <View style={[s.avatar, {backgroundColor: '#E8E9F1'}]} />
      <View style={s.cardInfo}>
        <View style={{height: 12, width: '55%', borderRadius: 6, backgroundColor: '#E8E9F1', marginBottom: 8}} />
        <View style={{height: 10, width: '75%', borderRadius: 5, backgroundColor: '#E8E9F1', marginBottom: 8}} />
        <View style={{height: 10, width: '30%', borderRadius: 5, backgroundColor: '#E8E9F1'}} />
      </View>
    </View>
    <View style={{height: 38, borderRadius: 50, backgroundColor: '#E8E9F1', marginTop: 12}} />
  </View>
);

// ─── Screen ─────────────────────────────────────────────────────────────────
const MembersScreen = ({navigation, route}: any) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tab, setTab] = useState<MembersTab>(route?.params?.initialTab || 'all');

  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 300);
  const [sort, setSort] = useState<MembersSort>(DEFAULT_SORT);
  const [filters, setFilters] = useState<MemberFilters>({});
  const [filterOptions, setFilterOptions] = useState<MemberFilterOptions | null>(null);
  const [sortOpen, setSortOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const [myUserId, setMyUserId] = useState<number | null>(null);

  // One server-paged list for the current tab (search, sort and filters are
  // all applied by /custom/v1/members-directory).
  const [members, setMembers] = useState<MemberCardItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [heroTotal, setHeroTotal] = useState(0);
  const [locked, setLocked] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState<Record<number, boolean>>({});

  // Ignore responses from superseded requests (fast typing, tab/sort switches).
  const reqId = useRef(0);

  useEffect(() => {
    getUserIdFromToken().then(setMyUserId);
    getMemberFilterOptions()
      .then(setFilterOptions)
      .catch(e => {
        if (__DEV__) console.log('[Members] filter options error', e);
      });
  }, []);

  // ── Loader ───────────────────────────────────────────────────────────────
  const load = useCallback(async (nextPage: number) => {
    const id = ++reqId.current;
    if (nextPage === 1) setLoading(true);
    else setLoadingMore(true);
    setError(false);
    try {
      const res = await getMembersDirectory({tab, sort, q: debouncedQuery, filters, page: nextPage});
      if (id !== reqId.current) return;
      setLocked(res.locked);
      setMembers(prev => {
        if (nextPage === 1) return res.members;
        const seen = new Set(prev.map(m => m.id));
        return [...prev, ...res.members.filter(m => !seen.has(m.id))];
      });
      setPage(res.page);
      setHasMore(res.more);
      setTotal(res.total);
      if (tab === 'all' && res.of) setHeroTotal(res.of);
    } catch (e) {
      if (id !== reqId.current) return;
      if (__DEV__) console.log('[Members] load error', e);
      if (nextPage === 1) setError(true);
    } finally {
      if (id === reqId.current) {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    }
  }, [tab, sort, debouncedQuery, filters]);

  useEffect(() => {
    load(1);
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load(1);
  };

  // ── Derived ──────────────────────────────────────────────────────────────
  const activeFilterCount = countMemberFilters(filters);
  const isSearching = !!debouncedQuery.trim() || activeFilterCount > 0;
  const listLoading = loading;
  const visible = members;

  // Figma "Members – Search results": … for “Project Manager”
  const q = debouncedQuery.trim();
  const forQuery = q ? ` for “${q}”` : '';
  const resultsText = (() => {
    if (listLoading) return 'Loading members…';
    const n = visible.length;
    const of = total > n ? ` of ${formatMemberTotal(total)}` : '';
    const pl = (one: string, many: string) => ((total || n) === 1 ? one : many);
    switch (tab) {
      case 'all':
        return `Showing ${n}${of} ${pl('member', 'members')}${forQuery}`;
      case 'following':
        return `Showing ${n}${of} ${pl('member', 'members')} you follow${forQuery}`;
      case 'followers':
        return `Showing ${n}${of} ${pl('follower', 'followers')}${forQuery}`;
      case 'mentors':
        return `Showing ${n}${of} ${pl('mentor', 'mentors')}${forQuery}`;
    }
  })();

  // ── Actions ──────────────────────────────────────────────────────────────
  const setFollowInList = (id: number, value: boolean) =>
    setMembers(list => list.map(m => (m.id === id ? {...m, isFollowing: value} : m)));

  const doToggle = async (m: MemberCardItem) => {
    const was = m.isFollowing;
    setBusy(p => ({...p, [m.id]: true}));
    setFollowInList(m.id, !was);
    try {
      // POST /members-directory/follow (blocked members, locked page rules).
      // On Following/Followers the row stays put so an accidental unfollow
      // can be undone with one tap.
      const now = await setFollowing(m.id, !was);
      setFollowInList(m.id, now);
    } catch {
      setFollowInList(m.id, was);
      Alert.alert(
        'Could not update',
        was
          ? "Couldn't unfollow this person right now. Please try again."
          : "Couldn't follow this person right now. Please try again.",
      );
    } finally {
      setBusy(p => ({...p, [m.id]: false}));
    }
  };

  const handleToggleFollow = useCallback((m: MemberCardItem) => {
    if (m.isFollowing) {
      Alert.alert(`Unfollow ${m.name}?`, undefined, [
        {text: 'Cancel', style: 'cancel'},
        {text: 'Unfollow', style: 'destructive', onPress: () => doToggle(m)},
      ]);
    } else {
      doToggle(m);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMessage = useCallback(async (m: MemberCardItem) => {
    const threadId = await findThreadWith(m.id);
    navigation?.navigate('DMConversation', {
      threadId,
      recipientName: m.name,
      recipientAvatar: m.avatar,
      recipientUserId: m.id,
      currentUserId: myUserId,
      recipientTitle: m.title,
      recipientCountry: m.country,
    });
  }, [navigation, myUserId]);

  const handleOpen = useCallback((m: MemberCardItem) => {
    navigation?.push('MemberProfile', {userId: m.id});
  }, [navigation]);

  const clearSearch = () => {
    setQuery('');
    setFilters({});
  };

  const onEndReached = () => {
    if (loading || loadingMore || !hasMore || error) return;
    load(page + 1);
  };

  // ── Sheets ───────────────────────────────────────────────────────────────
  // Figma order + labels; drop any option the server stops offering.
  const serverSorts = filterOptions?.sorts?.map(o => o.id);
  const sortOptions = serverSorts?.length
    ? SORT_OPTIONS.filter(o => serverSorts.includes(o.id))
    : SORT_OPTIONS;
  const sortLabel = SORT_OPTIONS.find(o => o.id === sort)?.label ?? 'Recently active';

  // Active filter chips under Sort by (Figma "Members – Filtered"), one per
  // selected value, each removable.
  const typeLabel = (id: string) =>
    filterOptions?.types?.find(t => t.id === id)?.label ?? MEMBER_TYPE_OPTIONS.find(t => t.id === id)?.label ?? id;
  const planLabel = (id: string) =>
    filterOptions?.plans?.find(p => p.id === id)?.label ?? MEMBERSHIP_OPTIONS.find(p => p.id === id)?.label ?? id;
  const filterChips: {key: keyof MemberFilters; value: string; label: string}[] = [
    ...(filters.industry ?? []).map(v => ({key: 'industry' as const, value: v, label: v})),
    ...(filters.memberType ?? []).map(v => ({key: 'memberType' as const, value: v, label: typeLabel(v)})),
    ...(filters.membership ?? []).map(v => ({key: 'membership' as const, value: v, label: planLabel(v)})),
    ...(filters.country ?? []).map(v => ({key: 'country' as const, value: v, label: v})),
    ...(filters.hasProjects ? [{key: 'hasProjects' as const, value: '1', label: 'Has projects in PM Directory'}] : []),
  ];
  const removeFilterChip = (key: keyof MemberFilters, value: string) =>
    setFilters(prev => {
      const next: MemberFilters = {...prev};
      const cur = next[key];
      if (Array.isArray(cur)) {
        const rest = (cur as string[]).filter(x => x !== value);
        if (rest.length) (next as any)[key] = rest;
        else delete next[key];
      } else {
        delete next[key];
      }
      return next;
    });
  const totalText = heroTotal ? `${formatMemberTotal(heroTotal)} members` : 'thousands of members';

  // ── Header (an element, not a component, so the TextInput keeps focus) ──
  const header = (
    <View>
      {/* Heading — Heading/H2 + 85x1 Light-Blue line + Body/Body M */}
      <View style={[s.block, s.headingBlock]}>
        <Text style={s.h2}>{'Find & Connect with IPM Members'}</Text>
        <View style={[s.accentLine, s.mt16]} />
        <Text style={[s.body, s.mt16]}>
          {`Find and connect with project managers across the IPM community – ${totalText} worldwide.`}
        </Text>
        <View style={[s.hairline, s.mt16]} />
      </View>

      {/* Tabs — Action/Action L; underline stretches to the label */}
      <View style={[s.block, s.tabsRow]}>
        {TABS.map(t => {
          const active = t.key === tab;
          return (
            <TouchableOpacity key={t.key} style={s.tabItem} onPress={() => setTab(t.key)}>
              <Text style={[s.tabLabel, active && s.tabLabelActive]}>{t.label}</Text>
              <View style={[s.tabUnderline, active && s.tabUnderlineActive]} />
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Search, sort and results — one group, 16 between rows (PMDirectory) */}
      <View style={s.block}>
        <View style={s.searchRow}>
          <View style={s.searchBar}>
            <SearchIcon />
            <TextInput
              style={s.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Search name, job title or skill"
              placeholderTextColor={GREY}
              returnKeyType="search"
              autoCorrect={false}
            />
            {query.length > 0 && (
              <TouchableOpacity
                style={s.clearBtn}
                onPress={() => setQuery('')}
                hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                accessibilityLabel="Clear search">
                <ClearIcon />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity style={s.filterBtn} activeOpacity={0.8} onPress={() => setFilterOpen(true)}>
            <FilterIcon />
            {activeFilterCount > 0 && (
              <View style={s.filterBadge}>
                <Text style={s.filterBadgeText}>{activeFilterCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={[s.shadowBox, s.sortPill, s.mt16]} activeOpacity={0.8} onPress={() => setSortOpen(true)}>
          <Text style={s.sortText} numberOfLines={1}>
            {'Sort by : '}
            <Text style={s.sortTextBold}>{sortLabel}</Text>
          </Text>
        </TouchableOpacity>

        {filterChips.length > 0 && (
          <View style={[s.chipsRow, s.mt16]}>
            {filterChips.map(c => (
              <TouchableOpacity
                key={`${c.key}:${c.value}`}
                style={s.chip}
                activeOpacity={0.7}
                onPress={() => removeFilterChip(c.key, c.value)}
                accessibilityLabel={`Remove filter ${c.label}`}>
                <Text style={s.chipText} numberOfLines={1}>{c.label}</Text>
                <Text style={[s.chipText, s.chipClose]}>{'x'}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {(listLoading || (!error && visible.length > 0)) && (
          <View style={[s.banner, s.mt16]}>
            <CheckCircleIcon />
            <Text style={s.bannerText}>{resultsText}</Text>
          </View>
        )}
      </View>
    </View>
  );

  // ── Empty / error / footer ───────────────────────────────────────────────
  const emptyCopy: Record<MembersTab, {title: string; body: string}> = {
    all: {title: 'No members yet', body: 'Members will appear here as the community grows.'},
    following: {title: 'You aren’t following anyone yet', body: 'Follow members to see them here and keep up with their activity.'},
    followers: {title: 'No followers yet', body: 'When other members follow you, they’ll show up here.'},
    mentors: {title: 'No mentors found', body: 'Check back soon — new mentors join regularly.'},
  };

  const empty = listLoading ? (
    <View>
      <CardSkeleton />
      <View style={s.sep} />
      <CardSkeleton />
    </View>
  ) : locked ? (
    // locked: true = the member's plan doesn't include the directory. No
    // upgrade link: purchase paths stay out of the app (App Store review).
    <View style={s.emptyWrap}>
      <Text style={s.emptyTitle}>{'Members directory is locked'}</Text>
      <Text style={s.emptyBody}>{'The Members directory isn’t included in your current plan.'}</Text>
    </View>
  ) : error ? (
    <View style={s.emptyWrap}>
      <Text style={s.emptyTitle}>{'Couldn’t load members'}</Text>
      <Text style={s.emptyBody}>{'Check your connection and try again.'}</Text>
      <TouchableOpacity style={s.outlineBtn} onPress={onRefresh}>
        <Text style={s.outlineBtnText}>{'Retry'}</Text>
      </TouchableOpacity>
    </View>
  ) : (
    <View style={s.emptyWrap}>
      <View style={s.emptyIcon}>
        <SearchIcon color={DARK_BLUE} />
      </View>
      <Text style={s.emptyTitle}>{isSearching ? 'No members match your search' : emptyCopy[tab].title}</Text>
      <Text style={s.emptyBody}>
        {isSearching
          ? 'Try a different name, job title, company or skill, or clear your search to see all members.'
          : emptyCopy[tab].body}
      </Text>
      {isSearching ? (
        <TouchableOpacity style={s.outlineBtn} onPress={clearSearch}>
          <Text style={s.outlineBtnText}>{'Clear search'}</Text>
        </TouchableOpacity>
      ) : (tab === 'following' || tab === 'followers') ? (
        <TouchableOpacity style={s.outlineBtn} onPress={() => setTab('all')}>
          <Text style={s.outlineBtnText}>{'Browse all members'}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );

  const footer = loadingMore ? (
    <ActivityIndicator style={s.footerLoader} color={DARK_BLUE} />
  ) : null;

  return (
    <View style={s.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <AppHeader navigation={navigation} onDrawerOpen={() => setDrawerOpen(true)} />

      <FlatList
        data={listLoading || error ? [] : visible}
        keyExtractor={m => String(m.id)}
        renderItem={({item}) => (
          <MemberCard
            member={item}
            busy={!!busy[item.id]}
            onOpen={handleOpen}
            onToggleFollow={handleToggleFollow}
            onMessage={handleMessage}
          />
        )}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={footer}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.4}
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={DARK_BLUE} colors={[DARK_BLUE]} />}
      />

      <SortSheet
        visible={sortOpen}
        options={sortOptions}
        selectedId={sort}
        onSelect={id => setSort(id as MembersSort)}
        onClose={() => setSortOpen(false)}
      />

      <MembersFilterSheet
        visible={filterOpen}
        options={filterOptions}
        value={filters}
        onApply={setFilters}
        onClose={() => setFilterOpen(false)}
      />

      <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );
};

const Separator = () => <View style={s.sep} />;

// ─── Styles ─────────────────────────────────────────────────────────────────
// "Drop Shadow - Boxes" — same as PMDirectoryScreen
const SHADOW = Platform.select({
  ios: {shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 5, shadowOffset: {width: 0, height: 0}},
  android: {elevation: 3},
});

// Member card shadow — Figma 0 0 10.023 -1.822 rgba(0,0,0,0.15). RN has no
// spread, so the -1.822 is approximated with a slightly smaller radius.
const CARD_SHADOW = Platform.select({
  ios: {shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 8.2, shadowOffset: {width: 0, height: 0}},
  android: {elevation: 3},
});

const s = StyleSheet.create({
  root: {flex: 1, backgroundColor: '#FFFFFF'},
  content: {paddingTop: 24, paddingHorizontal: 16, paddingBottom: 40},

  block: {marginBottom: 24, alignSelf: 'stretch'},
  mt16: {marginTop: 16},
  sep: {height: 16},

  // Heading
  headingBlock: {alignItems: 'center'},
  h2: {color: NAVY, textAlign: 'center', fontFamily: 'Runda-Bold', fontSize: 18, letterSpacing: 0.09},
  body: {color: NAVY, textAlign: 'center', fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18},
  accentLine: {width: 85, height: 1, backgroundColor: LIGHT_BLUE},
  hairline: {alignSelf: 'stretch', height: 1, backgroundColor: HAIRLINE},

  // Tabs ("slide bar") — Action/Action L 14 Medium; selected Dark Blue + 2px
  tabsRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start'},
  tabItem: {flexDirection: 'column', alignItems: 'flex-start'},
  tabLabel: {color: GREY, fontFamily: 'Runda-Medium', fontSize: 14, paddingBottom: 8},
  tabLabelActive: {color: DARK_BLUE},
  tabUnderline: {height: 2, alignSelf: 'stretch', backgroundColor: 'transparent'},
  tabUnderlineActive: {backgroundColor: DARK_BLUE},

  // Search bar + filter button — PMDirectory
  searchRow: {flexDirection: 'row', alignItems: 'center'},
  searchBar: {
    flex: 1, height: 36, flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, borderRadius: 5, borderWidth: 1, borderColor: GREY,
  },
  searchInput: {
    flex: 1, marginLeft: 16, paddingVertical: 0, height: 34,
    color: NAVY, fontFamily: 'Runda-Normal', fontSize: 14,
  },
  clearBtn: {marginLeft: 8},
  // Active filter chips — same as PMDirectory's (Figma 2026-12-08)
  chipsRow: {flexDirection: 'row', flexWrap: 'wrap', marginBottom: -8},
  chip: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', maxWidth: '100%',
    height: 27.773, paddingVertical: 3.561, paddingHorizontal: 10.682, marginRight: 8, marginBottom: 8,
    borderRadius: 3.561, borderWidth: 0.855, borderColor: '#C5C6CC', backgroundColor: '#F8F9FE',
  },
  chipText: {flexShrink: 1, color: NAVY, fontFamily: 'Runda-Medium', fontSize: 12}, // Heading/H5
  chipClose: {marginLeft: 7.121, flexShrink: 0},
  filterBtn: {
    marginLeft: 12, height: 36, width: 40, alignItems: 'center', justifyContent: 'center',
    borderRadius: 5, borderWidth: 1, borderColor: GREY,
  },
  filterBadge: {
    position: 'absolute', top: -6, right: -6, minWidth: 16, height: 16, borderRadius: 8,
    paddingHorizontal: 4, backgroundColor: DARK_BLUE, alignItems: 'center', justifyContent: 'center',
  },
  filterBadgeText: {color: '#FFFFFF', fontFamily: 'Runda-Bold', fontSize: 10},

  // Sort by — white box, Drop Shadow - Boxes (PMDirectory, full width here)
  shadowBox: {backgroundColor: '#FFFFFF', borderRadius: 5, ...SHADOW},
  sortPill: {minHeight: 42, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center'},
  sortText: {color: NAVY, fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18},
  sortTextBold: {fontFamily: 'Runda-Medium'},

  // Results box — PMDirectory
  banner: {
    flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 5,
    backgroundColor: '#EEF7FC', ...SHADOW,
  },
  bannerText: {marginLeft: 8, color: NAVY, fontFamily: 'Runda-Medium', fontSize: 12},

  // ── Member card — Figma ──
  card: {padding: 16, borderRadius: 8, backgroundColor: '#FFFFFF', ...CARD_SHADOW},
  cardSection: {marginTop: 12},
  cardRow: {flexDirection: 'row', alignItems: 'center'},
  avatar: {width: 54.432, height: 54.432, borderRadius: 27.216, backgroundColor: 'lightgray', marginRight: 12},
  avatarFallback: {backgroundColor: DARK_BLUE, alignItems: 'center', justifyContent: 'center'},
  avatarInitial: {color: '#FFFFFF', fontSize: 20, fontFamily: 'Runda-Bold'},
  cardInfo: {flex: 1},
  nameRow: {flexDirection: 'row', alignItems: 'center'},
  name: {flexShrink: 1, color: NAVY, fontFamily: 'Runda-Medium', fontSize: 14}, // Heading/H4
  tierBadge: {marginLeft: 4},
  title: {color: NAVY, fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, marginTop: 2}, // Body/Body S
  countryRow: {flexDirection: 'row', alignItems: 'center', marginTop: 2},
  country: {marginLeft: 4, flexShrink: 1, color: GREY, fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16},

  pillsRow: {flexDirection: 'row', flexWrap: 'wrap'},
  pill: {
    height: 20, paddingVertical: 3, paddingHorizontal: 10, borderRadius: 24,
    justifyContent: 'center', alignItems: 'center', marginRight: 8, overflow: 'hidden',
  },
  pillAuthor: {backgroundColor: HAIRLINE}, // Neutral Light / Medium
  pillStudent: {backgroundColor: '#EEF7FC'},
  pillTextAuthor: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 10, lineHeight: 14}, // Heading/H6
  pillTextStudent: {color: DARK_BLUE, fontFamily: 'Runda-Medium', fontSize: 10, lineHeight: 14},
  pillTextLight: {color: '#FFFFFF', fontFamily: 'Runda-Medium', fontSize: 10, lineHeight: 14},

  industryChip: {
    alignSelf: 'flex-start', maxWidth: '100%', paddingVertical: 3, paddingHorizontal: 10,
    borderRadius: 24, backgroundColor: '#F8F9FE',
  },
  industryChipSpaced: {marginTop: 8},
  industryText: {color: DARK_BLUE, fontFamily: 'Runda-Normal', fontSize: 10, lineHeight: 14}, // Body/Body XS

  actionsRow: {flexDirection: 'row'},
  actionBtn: {
    flex: 1, height: 38, paddingHorizontal: 16, borderRadius: 50,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
  },
  followBtn: {marginRight: 8},
  notFollowingBtn: {backgroundColor: DARK_BLUE},
  followingBtn: {backgroundColor: LIGHT_BLUE},
  followBtnText: {marginLeft: 8, color: '#FFFFFF', fontFamily: 'Runda-Medium', fontSize: 12}, // Action/Action M
  messageBtn: {borderWidth: 1, borderColor: DARK_BLUE, backgroundColor: '#FFFFFF'},
  messageBtnText: {marginLeft: 8, color: DARK_BLUE, fontFamily: 'Runda-Medium', fontSize: 12},

  // Empty / no results — Figma "Members – No results"
  emptyWrap: {alignItems: 'center', paddingHorizontal: 24, paddingTop: 24, paddingBottom: 24},
  emptyIcon: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: '#EEF7FC',
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
  },
  emptyTitle: {color: NAVY, fontFamily: 'Runda-Bold', fontSize: 14, textAlign: 'center', marginBottom: 6},
  emptyBody: {color: GREY, fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, textAlign: 'center', marginBottom: 16},
  outlineBtn: {
    height: 34, paddingHorizontal: 18, borderRadius: 50, borderWidth: 1, borderColor: DARK_BLUE,
    alignItems: 'center', justifyContent: 'center',
  },
  outlineBtnText: {color: DARK_BLUE, fontFamily: 'Runda-Medium', fontSize: 12},

  footerLoader: {marginVertical: 16},
  loadMoreBtn: {
    height: 40, marginTop: 16, borderRadius: 50, backgroundColor: NAVY,
    alignItems: 'center', justifyContent: 'center',
  },
  loadMoreText: {color: '#FFFFFF', fontFamily: 'Runda-Medium', fontSize: 12},
});

export default MembersScreen;
