/* eslint-disable prettier/prettier */
/**
 * MemberConnectionsScreen — opened from the "10K+ connections" row on the
 * ProjectProfile header (and the profile drawer).
 * Params: {userId: number, isOwn?: boolean, initialTab?: 'followers' | 'following'}.
 *
 * Data: header + counts from /custom/v1/member-profile/{userId}; the list
 * from GET /member-profile/{id}/connections (paged, server-side search and
 * sort). If that call fails, it falls back to member-profile's
 * connections.{followers, following} with search/sort done in the app. Follow uses POST buddyboss/v1/members/action/{id}
 * ({action: follow|unfollow}); Message opens (or starts) a DM thread.
 */
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  View, Text, Image, ScrollView, StatusBar, StyleSheet, ActivityIndicator, TouchableOpacity, TextInput,
} from 'react-native';
import Svg, {Path, Circle} from 'react-native-svg';
import AppHeader from '../components/AppHeader';
import ProfileDrawer from '../components/ProfileDrawer';
import BackButton from '../components/BackButton';
import {apiRequest, API, getToken} from '../api/apiClient';
import {getUserIdFromToken} from '../api/profileApi';
import {getThreadList} from '../api/dmApi';
import {decodeEntities} from './MemberProfileScreen';
import {SortSheet} from '../components/forumStyleControls';

const BASE = 'https://hub.instituteprojectmanagement.com/wp-json';
const NAVY = '#192546';
const GREY = '#7C86A1';
const DARK_BLUE = '#0C4D91';

type Tab = 'followers' | 'following';
// Figma "Sort by" sheet: Most recent / Name A–Z / Mutual connections
type SortKey = 'recent' | 'az' | 'mutual';
const SORT_LABEL: Record<SortKey, string> = {recent: 'Most recent', az: 'Name A–Z', mutual: 'Mutual connections'};

const SearchIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path fillRule="evenodd" clipRule="evenodd" fill="#8F9098" d="M6.427 0.333008C3.06416 0.333008 0.333328 3.0374 0.333328 6.37923C0.333328 9.72106 3.06416 12.4255 6.427 12.4255C7.68074 12.4255 8.84699 12.0494 9.81627 11.4047L13.7917 15.3473C14.2206 15.7727 14.9149 15.7727 15.3438 15.3473C15.7743 14.9204 15.7743 14.2271 15.3438 13.8002L11.3939 9.8828C12.1032 8.89455 12.5207 7.68498 12.5207 6.37923C12.5207 3.0374 9.78983 0.333008 6.427 0.333008ZM2.53116 6.37923C2.53116 4.24945 4.27278 2.51823 6.427 2.51823C8.58121 2.51823 10.3228 4.24945 10.3228 6.37923C10.3228 8.50901 8.58121 10.2402 6.427 10.2402C4.27278 10.2402 2.53116 8.50901 2.53116 6.37923Z" />
  </Svg>
);
const PinIcon = () => (
  <Svg width={9} height={12} viewBox="0 0 10 13" fill="none">
    <Path fill="#8F9098" d="M8.40039 4.85059C8.40039 2.90964 6.79152 1.30089 4.85059 1.30078C2.90957 1.30078 1.30078 2.90957 1.30078 4.85059C1.30087 6.26474 2.22265 7.86296 3.26172 9.18652C3.76749 9.83077 4.27479 10.3777 4.65625 10.7637C4.72431 10.8325 4.79056 10.8941 4.84961 10.9521C4.90885 10.894 4.97563 10.8328 5.04395 10.7637C5.42544 10.3776 5.9336 9.83088 6.43945 9.18652C7.47848 7.86299 8.40031 6.26469 8.40039 4.85059ZM9.7002 4.85059C9.70011 6.73626 8.52274 8.63796 7.46191 9.98926C6.91776 10.6824 6.37476 11.2669 5.96875 11.6777C5.76555 11.8833 5.59572 12.0466 5.47559 12.1592C5.41548 12.2155 5.3672 12.2589 5.33398 12.2891L4.85 12.45L4.4209 12.3379C4.28548 12.2153 4.1054 12.0466 3.73145 11.6777C3.32546 11.2669 2.78334 10.6823 2.23926 9.98926C1.17841 8.63795 0 6.73632 0 4.85059C0 2.1916 2.1916 0 4.85059 0C7.50948 0 9.7002 2.19166 9.7002 4.85059Z" />
    <Circle cx={4.85} cy={4.85} r={1.5} fill="#8F9098" />
  </Svg>
);
const CheckIcon = () => (
  <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
    <Path fill="#FFF" d="M10.1401 3.108C10.0681 3.036 9.98011 3 9.87611 3C9.77211 3 9.68412 3.036 9.61212 3.108L4.37983 8.33988L2.13591 6.10793C2.06392 6.03593 1.97592 5.99993 1.87192 5.99993C1.76793 5.99993 1.67993 6.03593 1.60793 6.10793C1.53594 6.17993 1.49994 6.26792 1.49994 6.37192C1.49994 6.47592 1.53594 6.56392 1.60793 6.63592L4.11584 9.14386C4.18783 9.21586 4.27583 9.25185 4.37983 9.25185C4.48382 9.25185 4.57182 9.21586 4.64382 9.14386L10.1401 3.63599C10.2121 3.56399 10.2481 3.47599 10.2481 3.37199C10.2481 3.26799 10.2121 3.18 10.1401 3.108Z" />
  </Svg>
);
const SendIcon = () => (
  <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
    <Path fillRule="evenodd" clipRule="evenodd" fill={DARK_BLUE} d="M1.36027 5.85471C1.70079 6.19519 1.9684 6.18935 2.41551 6.33998C2.87625 6.49519 3.44923 6.64669 3.9384 6.81182L4.3124 6.93004C4.37636 6.94882 4.34667 6.95505 4.40585 6.92177C4.4225 6.91233 4.49649 6.85424 4.51274 6.84062C4.75874 6.63384 5.03092 6.41957 5.27419 6.23382L7.59854 4.42607C7.48746 4.537 7.37464 4.68754 7.27953 4.81325L5.04708 7.61731L5.27205 8.33835C5.33425 8.5859 5.44114 8.82519 5.50334 9.07275C5.56496 9.31821 5.66358 9.55369 5.72714 9.79374C5.82137 10.1491 5.87112 10.3638 6.12909 10.6216C6.46668 10.959 7.09973 10.9599 7.43821 10.6216C7.67233 10.3875 7.69043 10.2736 7.79955 9.99401L8.47816 8.28492C8.63535 7.90144 8.77465 7.53285 8.92665 7.14995L9.60026 5.45421C9.68241 5.25366 9.74895 5.08055 9.8314 4.88L10.7317 2.61015C10.7717 2.51031 10.805 2.43033 10.8358 2.32972C10.8927 2.14386 10.8877 1.93514 10.8203 1.75552C10.7806 1.64984 10.7232 1.5539 10.6528 1.47051L10.5362 1.35393C10.3076 1.16049 9.99571 1.07428 9.6957 1.15543L7.13098 2.16566C6.94485 2.24302 6.74675 2.31298 6.55653 2.39258L4.84674 3.07148C4.65399 3.14884 4.48052 3.22045 4.28563 3.29528C4.08578 3.37215 3.91201 3.44523 3.71129 3.5223L2.00139 4.19974C1.76299 4.29286 1.59906 4.33422 1.38694 4.54624C1.03241 4.90054 1.05188 5.54655 1.36027 5.85471Z" />
  </Svg>
);
const PlusIcon = () => (
  <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
    <Path fill="#FFF" d="M6.252 2.37591C6.252 2.27191 6.216 2.18391 6.144 2.11191C6.072 2.03991 5.984 2.00391 5.88 2.00391C5.776 2.00391 5.688 2.03991 5.616 2.11191C5.536 2.18391 5.496 2.27191 5.496 2.37591V5.49591H2.376C2.272 5.49591 2.184 5.53591 2.112 5.61591C2.04 5.68791 2.004 5.77591 2.004 5.87991C2.004 5.98391 2.04 6.07191 2.112 6.14391C2.184 6.21591 2.272 6.25191 2.376 6.25191H5.496V9.37191C5.496 9.47591 5.536 9.56391 5.616 9.63591C5.688 9.70791 5.776 9.74391 5.88 9.74391C5.984 9.74391 6.072 9.70791 6.144 9.63591C6.216 9.56391 6.252 9.47591 6.252 9.37191V6.25191H9.372C9.476 6.25191 9.568 6.21591 9.648 6.14391C9.72 6.07191 9.756 5.98391 9.756 5.87991C9.756 5.76791 9.72 5.67591 9.648 5.60391C9.576 5.53191 9.484 5.49591 9.372 5.49591H6.252V2.37591Z" />
  </Svg>
);

const PAGE = 10;
const fmt = (n: number) => (n || 0).toLocaleString('en-US');
// `mutual` is requested from Junaid (not live yet) — if the server rejects it,
// the screen falls back to its own list and sorts by mutual count itself.
const SORT_PARAM: Record<SortKey, string> = {recent: 'recent', az: 'name_asc', mutual: 'mutual'};

// GET /member-profile/{id}/connections?type=&page=&per_page=&search=&sort=
// (Junaid, 2026-12-14). Sign-in required; totals come in X-WP-Total /
// X-WP-TotalPages. Returns null on failure so the screen can fall back to
// the member-profile lists.
const normMember = (m: any) => {
  // mutual_connections may be an array or {count, members}
  const mc: any = m?.mutual_connections ?? m?.mutual;
  const mList: any[] = Array.isArray(mc) ? mc : (mc?.members || mc?.users || mc?.items || []);
  const mCount = Array.isArray(mc) ? mc.length : Number(mc?.count ?? mc?.total ?? mList.length) || 0;
  return {
  ...m,
  mutual: mList.map((x: any) => ({...x, avatar_url: x?.avatar_url || x?.avatar || x?.avatar_urls?.thumb || ''})),
  mutual_connections: undefined,
  mutual_count: m?.mutual_count ?? mCount,
  user_id: Number(m?.user_id ?? m?.id) || 0,
  name: m?.name || m?.display_name || '',
  avatar_url: m?.avatar_url || m?.avatar || m?.avatar_urls?.thumb || m?.avatar_urls?.full || '',
  };
};
const fetchConnections = async (
  userId: number, type: Tab, page: number, search: string, sort: SortKey,
): Promise<{items: any[]; total: number; pages: number} | null> => {
  try {
    const token = await getToken();
    const q = `type=${type}&page=${page}&per_page=${PAGE}&sort=${SORT_PARAM[sort]}${search ? `&search=${encodeURIComponent(search)}` : ''}`;
    const res = await fetch(`${BASE}/custom/v1/member-profile/${userId}/connections?${q}`, {
      headers: token ? {Authorization: `Bearer ${token}`} : {},
    });
    if (!res.ok) return null;
    const d: any = await res.json();
    const arr: any[] = Array.isArray(d) ? d : (d?.members || d?.items || d?.data || d?.connections || []);
    const total = Number(res.headers.get('X-WP-Total') ?? d?.total) || arr.length;
    const pages = Number(res.headers.get('X-WP-TotalPages') ?? d?.total_pages ?? d?.pages) || 1;
    return {items: arr.map(normMember), total, pages};
  } catch {
    return null;
  }
};

const MemberConnectionsScreen = ({navigation, route}: any) => {
  const {userId, initialTab, isOwn} = route?.params || {};
  const [mp, setMp] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tab, setTab] = useState<Tab>(initialTab === 'following' ? 'following' : 'followers');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('recent');
  const [sortOpen, setSortOpen] = useState(false);
  const [myId, setMyId] = useState<number | null>(null);
  // viewer's follow state per member (optimistic)
  const [followMap, setFollowMap] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState<Record<number, boolean>>({});
  // "Load more": the list is revealed 10 at a time (fallback mode only)
  const [shown, setShown] = useState(PAGE);
  useEffect(() => { setShown(PAGE); }, [tab, query, sort]);

  // Server-paged list (search + sort done by the backend)
  const [srv, setSrv] = useState<{items: any[]; total: number; pages: number; page: number} | null>(null);
  const [srvFailed, setSrvFailed] = useState(false);
  const [listLoading, setListLoading] = useState(false);
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    setListLoading(true);
    fetchConnections(Number(userId), tab, 1, debounced, sort).then(r => {
      if (!alive) return;
      if (r) { setSrv({...r, page: 1}); setSrvFailed(false); } else { setSrv(null); setSrvFailed(true); }
      setListLoading(false);
    });
    return () => { alive = false; };
  }, [userId, tab, debounced, sort]);
  const loadMoreSrv = async () => {
    if (!srv || listLoading || srv.page >= srv.pages) return;
    setListLoading(true);
    const r = await fetchConnections(Number(userId), tab, srv.page + 1, debounced, sort);
    if (r) setSrv(p => (p ? {...p, items: [...p.items, ...r.items], page: p.page + 1, total: r.total, pages: r.pages} : p));
    setListLoading(false);
  };
  const useServer = !!srv && !srvFailed;

  useEffect(() => { getUserIdFromToken().then(setMyId); }, []);

  const load = useCallback(async () => {
    if (!userId) { setLoading(false); return; }
    try {
      const d = await apiRequest(`${BASE}/custom/v1/member-profile/${userId}`);
      setMp(d || null);
    } catch {
      // keep what's shown
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
    const unsub = navigation?.addListener?.('focus', load);
    return unsub;
  }, [navigation, load]);

  const basic = mp?.basic || {};
  const name = decodeEntities(basic.full_name || '');
  const headline = decodeEntities(basic.headline || '');
  const avatar = basic.avatar_url || '';
  const flag = basic.country_flag
    ? String.fromCodePoint(...[...String(basic.country_flag).toUpperCase()].map((c: string) => 127397 + c.charCodeAt(0)))
    : '';
  const followersRaw: any[] = mp?.connections?.followers || [];
  const followingRaw: any[] = mp?.connections?.following || [];
  const fCount: number = mp?.connections?.followers_count ?? followersRaw.length;
  const fgCount: number = mp?.connections?.following_count ?? followingRaw.length;

  // On your own profile, everyone in Following is someone you follow, and
  // anyone in Followers who is also in Following is followed back.
  const ownFollowingIds = useMemo(
    () => new Set<number>(isOwn ? followingRaw.map((m: any) => Number(m.user_id)) : []),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [mp, isOwn]);
  const isFollowing = (m: any) => {
    const id = Number(m.user_id);
    if (id in followMap) return followMap[id];
    if (isOwn && (tab === 'following' || ownFollowingIds.has(id))) return true;
    return !!m.is_following;
  };

  const list = useMemo(() => {
    const raw = tab === 'followers' ? followersRaw : followingRaw;
    const q = query.trim().toLowerCase();
    let out = raw.filter(m => !q || decodeEntities(m.name || '').toLowerCase().includes(q));
    if (sort === 'az') {
      out = [...out].sort((a, b) => decodeEntities(a.name || '').localeCompare(decodeEntities(b.name || '')));
    } else if (sort === 'mutual') {
      const mc = (m: any) => Number(m.mutual_count ?? m.mutual_connections?.count ?? (Array.isArray(m.mutual) ? m.mutual.length : 0)) || 0;
      out = [...out].sort((a, b) => mc(b) - mc(a));
    }
    return out;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mp, tab, query, sort]);
  const total = useServer ? srv!.total : (tab === 'followers' ? fCount : fgCount);
  // The /connections endpoint sends first names only and no country — fill
  // both in from member-profile's lists when the same member is there.
  const known = useMemo(() => {
    const m: Record<number, any> = {};
    [...followersRaw, ...followingRaw].forEach((x: any) => { if (x?.user_id) m[Number(x.user_id)] = x; });
    return m;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mp]);
  const enrich = (x: any) => {
    const k = known[Number(x.user_id)];
    return k ? {...x, name: k.name || x.name, country: x.country || k.country || '', headline: x.headline || k.headline || ''} : x;
  };
  const visible = useServer ? srv!.items.map(enrich) : list.slice(0, shown);
  const hasMore = useServer ? srv!.page < srv!.pages : list.length > shown;

  const toggleFollow = async (m: any) => {
    const id = Number(m.user_id);
    if (!id || busy[id]) return;
    const next = !isFollowing(m);
    setFollowMap(p => ({...p, [id]: next}));
    setBusy(p => ({...p, [id]: true}));
    try {
      await apiRequest(API.FOLLOW_MEMBER(id), 'POST', {action: next ? 'follow' : 'unfollow'});
    } catch {
      setFollowMap(p => ({...p, [id]: !next}));
    } finally {
      setBusy(p => ({...p, [id]: false}));
    }
  };

  const openDM = async (m: any) => {
    let threadId: number | null = null;
    try {
      const threads = await getThreadList(1);
      const existing = threads.find((t: any) =>
        Object.values(t.recipients || {}).some((r: any) => Number(r.user_id) === Number(m.user_id)),
      );
      threadId = existing?.id ?? null;
    } catch {}
    navigation?.navigate('DMConversation', {
      threadId,
      recipientName: decodeEntities(m.name || ''),
      recipientAvatar: m.avatar_url || '',
      recipientUserId: m.user_id,
      currentUserId: myId,
    });
  };

  const renderMember = (m: any, i: number) => {
    const id = Number(m.user_id);
    const self = !!m.is_me || (myId != null && id === Number(myId));
    const following = isFollowing(m);
    const mutualArr: any[] = Array.isArray(m.mutual) ? m.mutual : Array.isArray(m.mutual_connections) ? m.mutual_connections : [];
    const mutualAvatars: string[] = mutualArr.map((x: any) => x?.avatar_url).filter(Boolean).slice(0, 2);
    const mutualCount: number = Number(m.mutual_count ?? mutualArr.length ?? 0) || 0;
    const mutualFirst = decodeEntities(mutualArr[0]?.name || '');
    return (
      <View key={`${id}-${i}`} style={st.card}>
        <TouchableOpacity style={st.cardTop} activeOpacity={0.8} onPress={() => navigation?.push('MemberProfile', {userId: id})}>
          {m.avatar_url ? <Image source={{uri: m.avatar_url}} style={st.memberAvatar} /> : <View style={st.memberAvatar} />}
          <View style={{flex: 1, gap: 2}}>
            <Text style={st.memberName} numberOfLines={1}>{decodeEntities(m.name || '')}</Text>
            {m.headline ? <Text style={st.memberJob} numberOfLines={1} ellipsizeMode="tail">{decodeEntities(m.headline)}</Text> : null}
            {m.country ? (
              <View style={st.memberLoc}>
                <PinIcon />
                <Text style={st.memberCountry}>{decodeEntities(m.country)}</Text>
              </View>
            ) : null}
          </View>
        </TouchableOpacity>
        {mutualCount > 0 ? (
          <View style={st.mutualRow}>
            {mutualAvatars.length ? (
              <View style={{flexDirection: 'row'}}>
                {mutualAvatars.map((u, j) => <Image key={j} source={{uri: u}} style={[st.mutualAvatar, j > 0 && {marginLeft: -6}]} />)}
              </View>
            ) : null}
            <Text style={[st.caption, {flex: 1}]} numberOfLines={1} ellipsizeMode="tail">
              {mutualFirst
                ? `${mutualFirst}${mutualCount > 1 ? ` and ${mutualCount - 1} other mutual connection${mutualCount - 1 === 1 ? '' : 's'}` : ''}`
                : `${mutualCount} mutual connection${mutualCount === 1 ? '' : 's'}`}
            </Text>
          </View>
        ) : null}
        {!self ? (
          <View style={st.btnRow}>
            <TouchableOpacity
              style={[st.followBtn, following ? st.followingBtn : st.followFilled]}
              activeOpacity={0.85}
              disabled={!!busy[id]}
              onPress={() => toggleFollow(m)}>
              {following ? <CheckIcon /> : <PlusIcon />}
              <Text style={st.followText}>{following ? 'Following' : 'Follow'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={st.msgBtn} activeOpacity={0.85} onPress={() => openDM(m)}>
              <SendIcon />
              <Text style={st.msgText}>{'Message'}</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View style={st.container}>
      <StatusBar barStyle="dark-content" />
      <AppHeader navigation={navigation} onDrawerOpen={() => setDrawerOpen(true)} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={st.content} keyboardShouldPersistTaps="handled">
        <BackButton navigation={navigation} />

        {loading && !mp ? (
          <ActivityIndicator style={{marginTop: 40}} color={DARK_BLUE} />
        ) : (
          <>
            {/* Member */}
            <View style={st.member}>
              {avatar ? <Image source={{uri: avatar}} style={st.avatar} /> : <View style={st.avatar} />}
              <View style={{flex: 1}}>
                <View style={st.nameRow}>
                  <Text style={st.name} numberOfLines={1}>{name}</Text>
                  {flag ? <Text style={st.flag}>{flag}</Text> : null}
                </View>
                {headline ? <Text style={st.caption} numberOfLines={1}>{headline}</Text> : null}
                <Text style={st.caption}>{`${fmt(fCount)} followers · ${fmt(fgCount)} following`}</Text>
              </View>
            </View>

            <Text style={st.title}>{'Connections'}</Text>

            {/* Followers / Following */}
            <View style={st.tabs}>
              {([['followers', 'Followers', fCount], ['following', 'Following', fgCount]] as [Tab, string, number][]).map(([k, label, n]) => {
                const on = tab === k;
                return (
                  <TouchableOpacity key={k} style={st.tab} onPress={() => { setTab(k); setQuery(''); }} activeOpacity={0.8}>
                    <View style={st.tabInner}>
                      <Text style={[st.tabLabel, on && st.tabLabelOn]}>{label}</Text>
                      <View style={[st.countPill, on && st.countPillOn]}>
                        <Text style={[st.countText, on && st.countTextOn]}>{fmt(n)}</Text>
                      </View>
                    </View>
                    <View style={[st.tabLine, on && st.tabLineOn]} />
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={st.rule} />

            {/* Search */}
            <View style={st.search}>
              <SearchIcon />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={`Search ${tab} by name`}
                placeholderTextColor="#8F9098"
                style={st.searchInput}
                autoCorrect={false}
                returnKeyType="search"
              />
            </View>

            {/* Sort */}
            <View>
              <TouchableOpacity style={st.sortBox} activeOpacity={0.85} onPress={() => setSortOpen(true)}>
                <Text style={st.sortText}>
                  {'Sort by : '}
                  <Text style={st.sortValue}>{SORT_LABEL[sort]}</Text>
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={st.caption}>{`Showing ${fmt(visible.length)} of ${fmt(useServer || !query ? total : list.length)} ${tab}`}</Text>

            {visible.length ? visible.map(renderMember) : listLoading ? (
              <ActivityIndicator style={{marginTop: 16}} color={DARK_BLUE} />
            ) : (
              <Text style={[st.caption, {marginTop: 8}]}>
                {query ? 'No one matches that name.' : tab === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}
              </Text>
            )}

            {hasMore ? (
              <TouchableOpacity
                style={st.loadMore}
                activeOpacity={0.85}
                disabled={listLoading}
                onPress={() => (useServer ? loadMoreSrv() : setShown(n => n + PAGE))}>
                {listLoading && useServer
                  ? <ActivityIndicator size="small" color={DARK_BLUE} />
                  : <Text style={st.loadMoreText}>{'Load more'}</Text>}
              </TouchableOpacity>
            ) : null}
          </>
        )}
      </ScrollView>
      <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
      {/* Sort by — the app's shared bottom sheet (Forums / Webinars) */}
      <SortSheet
        visible={sortOpen}
        options={(Object.keys(SORT_LABEL) as SortKey[]).map(k => ({id: k, label: SORT_LABEL[k]}))}
        selectedId={sort}
        onSelect={id => setSort(id as SortKey)}
        onClose={() => setSortOpen(false)}
      />
    </View>
  );
};

const shadow = {shadowColor: '#000', shadowOffset: {width: 0, height: 0}, shadowOpacity: 0.15, shadowRadius: 4.1, elevation: 3};

const st = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#FFF'},
  content: {padding: 16, paddingBottom: 48, gap: 16},
  member: {flexDirection: 'row', alignItems: 'center', gap: 12},
  avatar: {width: 48, height: 48, borderRadius: 24, backgroundColor: 'lightgray'},
  nameRow: {flexDirection: 'row', alignItems: 'center', gap: 6},
  // Heading/H2
  name: {flexShrink: 1, fontFamily: 'Runda-Bold', fontSize: 18, fontWeight: '700', letterSpacing: 0.09, color: NAVY},
  flag: {fontSize: 14},
  // Body S / Caption · Dark Grey
  caption: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: GREY, flexShrink: 1},
  title: {fontFamily: 'Runda-Bold', fontSize: 18, fontWeight: '700', letterSpacing: 0.09, color: NAVY},
  // Followers / Following tabs (H4); 2px Dark Blue underline on the selected one
  tabs: {flexDirection: 'row', gap: 24, marginBottom: -16},
  tab: {alignItems: 'stretch'},
  tabInner: {flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: 8},
  tabLabel: {fontFamily: 'Runda-Medium', fontSize: 14, fontWeight: '500', color: GREY},
  tabLabelOn: {color: NAVY},
  // count pills: padding 1/6, radius 10, Caption
  countPill: {paddingHorizontal: 6, paddingVertical: 1, borderRadius: 10, backgroundColor: '#E8E9F1'},
  countPillOn: {backgroundColor: DARK_BLUE},
  countText: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: NAVY},
  countTextOn: {color: '#FFF'},
  tabLine: {height: 2, alignSelf: 'stretch', backgroundColor: 'transparent'},
  tabLineOn: {backgroundColor: DARK_BLUE},
  rule: {height: 1, alignSelf: 'stretch', backgroundColor: '#E8E9F1'},
  // Search: 36 tall, padding 12/16, gap 16, radius 5, 1px #8F9098
  search: {flexDirection: 'row', alignItems: 'center', gap: 16, height: 36, paddingHorizontal: 16, borderRadius: 5, borderWidth: 1, borderColor: '#8F9098'},
  searchInput: {flex: 1, paddingVertical: 0, fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18, color: NAVY},
  // Sort: padding 12/16, centred, radius 5, shadow; "Sort by :" Body M + value H4
  sortBox: {paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', borderRadius: 5, backgroundColor: '#FFF', ...shadow},
  sortText: {fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18, color: NAVY},
  sortValue: {fontFamily: 'Runda-Medium', fontWeight: '500'},
  sortMenu: {marginTop: 6, borderRadius: 5, backgroundColor: '#FFF', ...shadow},
  sortItem: {paddingVertical: 10, paddingHorizontal: 16},
  sortItemText: {fontFamily: 'Runda-Normal', fontSize: 14, color: NAVY},
  // Member card: padding 16, gap 12, radius 8, shadow
  card: {alignSelf: 'stretch', padding: 16, gap: 12, borderRadius: 8, backgroundColor: '#FFF', ...shadow},
  cardTop: {flexDirection: 'row', alignItems: 'center', gap: 12},
  memberAvatar: {width: 54.432, height: 54.432, borderRadius: 27.216, backgroundColor: 'lightgray'},
  // H4, 1 line · Body S Navy, 1 line · Body S #8F9098
  memberName: {fontFamily: 'Runda-Medium', fontSize: 14, fontWeight: '500', color: NAVY},
  memberJob: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: NAVY},
  memberLoc: {flexDirection: 'row', alignItems: 'center', gap: 4},
  memberCountry: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: '#8F9098'},
  // Mutuals: gap 8; 20px avatars, 1.5px white border, -6 overlap
  mutualRow: {flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch'},
  mutualAvatar: {width: 20, height: 20, borderRadius: 20, borderWidth: 1.5, borderColor: '#FFF', backgroundColor: 'lightgray'},
  btnRow: {flexDirection: 'row', gap: 8, alignSelf: 'stretch'},
  // Following (Light Blue) / Follow (Dark Blue): padding 12/16, gap 8, radius 50
  followBtn: {flex: 1, height: 38, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 50},
  followingBtn: {backgroundColor: '#46B0E3'},
  followFilled: {backgroundColor: DARK_BLUE},
  followText: {fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500', color: '#FFF'},
  // Message: 38 tall, 1px Dark Blue
  msgBtn: {flex: 1, height: 38, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 50, borderWidth: 1, borderColor: DARK_BLUE},
  msgText: {fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500', color: DARK_BLUE},
  // Load more: 40 tall, 1px Dark Blue, Action M
  loadMore: {alignSelf: 'stretch', height: 40, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 50, borderWidth: 1, borderColor: DARK_BLUE},
  loadMoreText: {fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500', color: DARK_BLUE},
});

export default MemberConnectionsScreen;
