/* eslint-disable prettier/prettier */
/**
 * MemberActivityScreen — "ProjectProfile · Owner · Activity".
 * Opened from "Show all activity" on the ProjectProfile's Activity card.
 * Params: {userId: number, isOwn?: boolean}.
 *
 * Re-fetches /custom/v1/member-profile/{userId} on focus. Lists the member's
 * posts, forum activity and comments (profileData.activity), newest first,
 * grouped into This week / Last few weeks / Earlier, with All / Posts /
 * Forums / Comments filters.
 */
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  View, Text, Image, ScrollView, StatusBar, StyleSheet, ActivityIndicator, TouchableOpacity, Linking,
} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import AppHeader from '../components/AppHeader';
import ProfileDrawer from '../components/ProfileDrawer';
import BackButton from '../components/BackButton';
import {apiRequest} from '../api/apiClient';
import {
  ActivityPostCard, ForumSlideCard, memberTier, decodeEntities, stripHtml, timeAgo, formatConnCount,
} from './MemberProfileScreen';

const BASE = 'https://hub.instituteprojectmanagement.com/wp-json';
const NAVY = '#192546';
const GREY = '#7C86A1';

const PostTypeIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path fill={NAVY} d="M12.9588 3.01411C12.9588 2.41432 12.3861 1.92836 11.6792 1.92836H3.67953C2.97265 1.92836 2.39991 2.41432 2.39991 3.01411V11.838C2.39991 12.4378 2.97265 12.9237 3.67953 12.9237H11.6792C12.3861 12.9237 12.9588 12.4378 12.9588 11.838V3.01411ZM14.3993 11.838C14.3993 13.1125 13.1813 14.146 11.6792 14.146H3.67953C2.17739 14.146 0.959351 13.1125 0.959351 11.838V3.01411C0.959351 1.73955 2.17739 0.706055 3.67953 0.706055H11.6792C13.1813 0.706055 14.3993 1.73955 14.3993 3.01411V11.838Z" />
    <Path fill={NAVY} d="M8.07934 9.19061C8.47694 9.19061 8.79958 9.46437 8.79958 9.80173C8.79958 10.1391 8.47694 10.4128 8.07934 10.4128H4.87948C4.48185 10.4128 4.1592 10.1391 4.1592 9.80173C4.1592 9.46437 4.48185 9.19061 4.87948 9.19061H8.07934ZM10.4793 6.81491C10.8769 6.81491 11.1995 7.08867 11.1995 7.42605C11.1995 7.76344 10.8769 8.03725 10.4793 8.03725H4.87948C4.48185 8.03725 4.1592 7.76344 4.1592 7.42605C4.1592 7.08867 4.48185 6.81491 4.87948 6.81491H10.4793ZM10.4793 4.43925C10.8769 4.43925 11.1995 4.71301 11.1995 5.05039C11.1995 5.38777 10.8769 5.66154 10.4793 5.66154H4.87948C4.48185 5.66154 4.1592 5.38777 4.1592 5.05039C4.1592 4.71301 4.48185 4.43925 4.87948 4.43925H10.4793Z" />
  </Svg>
);

type Kind = 'posts' | 'forums' | 'comments';
type Item = {kind: Kind; data: any; ts: number};

const tsOf = (x: any): number => {
  const t = new Date(x?.date || x?.date_recorded || x?.date_gmt || 0).getTime();
  return isNaN(t) ? 0 : t;
};

const groupOf = (ts: number): string => {
  if (!ts) return 'Earlier';
  const days = (Date.now() - ts) / 86400000;
  if (days <= 7) return 'This week';
  if (days <= 35) return 'Last few weeks';
  return 'Earlier';
};

// ─── Comments tab item (Figma: original post card + the member's comment nested
// under it, with Like · Reply). activity.comments shape is read defensively.
const origOf = (c: any): any => c?.post || c?.parent_post || c?.original_post || c?.parent || c?.activity || {};
const origAuthorName = (o: any): string =>
  decodeEntities(o?.author?.name || o?.author_name || o?.user?.name || o?.name || '');
const firstName = (n: string) => (n || '').trim().split(/\s+/)[0] || '';
const countOf = (...vals: any[]) => Number(vals.find(v => v !== undefined && v !== null)) || 0;

const CommentItem = ({c, myName, myAvatar}: {c: any; myName: string; myAvatar: string}) => {
  const o = origOf(c);
  const hasOrig = !!(o && (o.content || o.excerpt || o.title || o.image || o.author));
  const text = stripHtml(c?.content?.rendered || c?.content || c?.excerpt || '');
  const likes = countOf(c?.like_count, c?.likes_count, c?.favorite_count, c?.likes);
  const replies = countOf(c?.reply_count, c?.replies_count, c?.children_count);
  const link = c?.permalink || o?.permalink || '';
  const canOpen = /^https?:\/\//i.test(link);
  return (
    <TouchableOpacity
      style={st.commentCard}
      activeOpacity={canOpen ? 0.85 : 1}
      disabled={!canOpen}
      onPress={() => Linking.openURL(link).catch(() => {})}>
      {hasOrig ? (
        <ActivityPostCard
          post={o}
          avatar={o?.author?.avatar_url || o?.author?.avatar || o?.author_avatar || ''}
          name={origAuthorName(o) || 'Member'}
          subtitle={decodeEntities(o?.author?.headline || o?.author_headline || '')}
          wide
        />
      ) : c?.parent_title || c?.title ? (
        <Text style={st.commentOn} numberOfLines={1}>{`On “${stripHtml(c.parent_title || c.title)}”`}</Text>
      ) : null}
      {/* The member's comment, nested under the post */}
      <View style={st.nested}>
        {myAvatar ? <Image source={{uri: myAvatar}} style={st.nestedAvatar} /> : <View style={st.nestedAvatar} />}
        <View style={st.nestedBubbleWrap}>
          <View style={st.nestedBubble}>
            <Text style={st.nestedName} numberOfLines={1}>{myName}</Text>
            {text ? <Text style={st.commentText}>{text}</Text> : null}
          </View>
          <Text style={st.nestedActions}>
            {[
              likes ? `Like · ${likes}` : 'Like',
              replies ? `Reply · ${replies}` : 'Reply',
              timeAgo(c?.date || c?.date_recorded) || '',
            ].filter(Boolean).join('   ')}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const MemberActivityScreen = ({navigation, route}: any) => {
  const {userId, isOwn} = route?.params || {};
  const [profileData, setProfileData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | Kind>('all');
  // Comments past the first page: GET /member-profile/{id}/comments?page=&per_page=
  const [moreComments, setMoreComments] = useState<any[]>([]);
  const [commentsPage, setCommentsPage] = useState(1);
  const [commentsDone, setCommentsDone] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);

  const load = useCallback(async () => {
    if (!userId) { setLoading(false); return; }
    try {
      const mp = await apiRequest(`${BASE}/custom/v1/member-profile/${userId}`);
      setProfileData(mp || null);
      setMoreComments([]); setCommentsPage(1); setCommentsDone(false);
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

  const basic = profileData?.basic || {};
  const name = decodeEntities(basic.full_name || '');
  const headline = decodeEntities(basic.headline || '');
  const avatar = basic.avatar_url || '';
  const flag = basic.country_flag
    ? String.fromCodePoint(...[...String(basic.country_flag).toUpperCase()].map((c: string) => 127397 + c.charCodeAt(0)))
    : '';
  const followers: number = profileData?.connections?.followers_count ?? (profileData?.connections?.followers || []).length ?? 0;

  const firstComments: any[] = profileData?.activity?.comments || [];
  const lists = useMemo(() => {
    const seen = new Set<string>();
    const comments = [...firstComments, ...moreComments].filter(c => {
      const k = String(c?.id ?? JSON.stringify(c).slice(0, 80));
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    return {
      posts: (profileData?.activity?.posts || []) as any[],
      forums: (profileData?.activity?.forums || []) as any[],
      comments,
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileData, moreComments]);
  // Page size = what member-profile sent as page 1 (fallback 10)
  const commentsPerPage = firstComments.length || 10;
  const commentsTotal = Number(profileData?.activity?.comments_total ?? profileData?.activity?.comments_count) || 0;
  // member-profile sends comments_count + comments_more with the first page
  const firstMore = profileData?.activity?.comments_more;
  const canLoadMoreComments = !commentsDone && firstComments.length > 0
    && (moreComments.length === 0 && typeof firstMore === 'boolean'
      ? firstMore
      : (commentsTotal ? lists.comments.length < commentsTotal : firstComments.length >= commentsPerPage));
  const loadMoreComments = async () => {
    if (!userId || commentsLoading) return;
    setCommentsLoading(true);
    try {
      const next = commentsPage + 1;
      const d: any = await apiRequest(`${BASE}/custom/v1/member-profile/${userId}/comments?page=${next}&per_page=${commentsPerPage}`);
      const arr: any[] = Array.isArray(d) ? d : (d?.comments || d?.items || d?.data || []);
      setMoreComments(p => [...p, ...arr]);
      setCommentsPage(next);
      // Response: {comments, total, page, per_page, total_pages, more}
      if (typeof d?.more === 'boolean' ? !d.more : arr.length < commentsPerPage) setCommentsDone(true);
    } catch {
      setCommentsDone(true);
    } finally {
      setCommentsLoading(false);
    }
  };
  const total = lists.posts.length + lists.forums.length + lists.comments.length;

  const items: Item[] = useMemo(() => {
    const kinds: Kind[] = filter === 'all' ? ['posts', 'forums', 'comments'] : [filter];
    return kinds
      .flatMap(k => lists[k].map(d => ({kind: k, data: d, ts: tsOf(d)})))
      .sort((a, b) => b.ts - a.ts);
  }, [lists, filter]);

  const groups: {label: string; items: Item[]}[] = [];
  items.forEach(it => {
    const label = groupOf(it.ts);
    const g = groups.find(x => x.label === label);
    if (g) g.items.push(it); else groups.push({label, items: [it]});
  });

  const tabs: {key: 'all' | Kind; label: string; n: number}[] = [
    {key: 'all', label: 'All', n: total},
    {key: 'posts', label: 'Posts', n: lists.posts.length},
    {key: 'forums', label: 'Forums', n: lists.forums.length},
    {key: 'comments', label: 'Comments', n: Math.max(commentsTotal, lists.comments.length)},
  ];

  const actionLabel = (it: Item): string => {
    if (it.kind === 'posts') return 'Posted';
    if (it.kind === 'comments') {
      const who = firstName(origAuthorName(origOf(it.data)));
      return who ? `Commented on ${who}’s post` : 'Commented on a post';
    }
    const isReply = it.data?.type === 'reply' || it.data?.is_reply || it.data?.type === 'bbp_reply_create';
    return isReply ? 'Replied to a discussion' : 'Started a discussion';
  };

  const renderItem = (it: Item, i: number) => {
    const when = timeAgo(it.data?.date || it.data?.date_recorded);
    return (
      <View key={`${it.kind}-${it.data?.id ?? i}`} style={st.item}>
        <View style={st.itemHead}>
          <PostTypeIcon />
          <Text style={st.itemHeadText}>{[actionLabel(it), when].filter(Boolean).join(' · ')}</Text>
        </View>
        {it.kind === 'posts' ? (
          <ActivityPostCard post={it.data} avatar={avatar} name={name} subtitle={headline} wide tier={memberTier(null, {...basic, membership_tier: profileData?.membership_tier ?? basic.membership_tier})} flag={flag} />
        ) : it.kind === 'forums' ? (
          <ForumSlideCard forum={it.data} navigation={navigation} wide />
        ) : (
          <CommentItem c={it.data} myName={name} myAvatar={avatar} />
        )}
      </View>
    );
  };

  return (
    <View style={st.container}>
      <StatusBar barStyle="dark-content" />
      <AppHeader navigation={navigation} onDrawerOpen={() => setDrawerOpen(true)} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={st.content}>
        <BackButton navigation={navigation} />

        {loading && !profileData ? (
          <ActivityIndicator style={{marginTop: 40}} color="#0C4D91" />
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
                {headline ? <Text style={st.bodyS} numberOfLines={1}>{headline}</Text> : null}
                <Text style={st.bodyS} numberOfLines={1}>
                  {[`All activity`, `${total} item${total === 1 ? '' : 's'}`, followers > 0 ? `${formatConnCount(followers)} follower${followers === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ')}
                </Text>
              </View>
            </View>

            {isOwn ? (
              <TouchableOpacity style={st.createBtn} activeOpacity={0.85} onPress={() => navigation?.navigate('CreatePost')}>
                <Text style={st.createPlus}>{'+'}</Text>
                <Text style={st.createText}>{'Create a post'}</Text>
              </TouchableOpacity>
            ) : null}

            {/* Title + filters */}
            <View style={st.titleRow}>
              <Text style={st.title}>{'Activity'}</Text>
              <Text style={st.caption}>{`${total} item${total === 1 ? '' : 's'}`}</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.tabs}>
              {tabs.map(t => {
                const on = filter === t.key;
                return (
                  <TouchableOpacity key={t.key} style={[st.tab, on && st.tabOn]} onPress={() => setFilter(t.key)} activeOpacity={0.8}>
                    <Text style={[st.tabText, on && st.tabTextOn]}>{`${t.label} · ${t.n}`}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Grouped items */}
            {groups.length ? groups.map(g => (
              <View key={g.label} style={st.group}>
                <View style={st.groupHead}>
                  <Text style={st.groupLabel}>{g.label}</Text>
                  <View style={st.groupLine} />
                </View>
                {g.items.map(renderItem)}
              </View>
            )) : (
              <Text style={[st.caption, {marginTop: 16}]}>{'Nothing here yet.'}</Text>
            )}

            {(filter === 'comments' || filter === 'all') && canLoadMoreComments ? (
              <TouchableOpacity style={st.loadMore} activeOpacity={0.85} disabled={commentsLoading} onPress={loadMoreComments}>
                {commentsLoading
                  ? <ActivityIndicator size="small" color="#0C4D91" />
                  : <Text style={st.loadMoreText}>{'Load more comments'}</Text>}
              </TouchableOpacity>
            ) : null}
          </>
        )}
      </ScrollView>
      <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );
};

const st = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#FFF'},
  content: {padding: 16, paddingBottom: 48, gap: 16},
  member: {flexDirection: 'row', alignItems: 'center', gap: 12},
  avatar: {width: 48, height: 48, borderRadius: 24, backgroundColor: 'lightgray'},
  nameRow: {flexDirection: 'row', alignItems: 'center', gap: 6},
  name: {flexShrink: 1, fontFamily: 'Runda-Bold', fontSize: 16, fontWeight: '700', color: NAVY},
  flag: {fontSize: 14},
  // Body/Body S · Dark Grey
  bodyS: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: GREY},
  // 40px Dark Blue pill
  createBtn: {alignSelf: 'stretch', height: 40, paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, borderRadius: 50, backgroundColor: '#0C4D91'},
  createPlus: {fontFamily: 'Runda-Medium', fontSize: 14, color: '#FFF', marginTop: -2},
  createText: {fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500', color: '#FFF'},
  titleRow: {flexDirection: 'row', alignItems: 'baseline', gap: 8},
  // Heading/H2
  title: {fontFamily: 'Runda-Bold', fontSize: 18, fontWeight: '700', letterSpacing: 0.09, color: NAVY},
  caption: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: GREY},
  tabs: {flexDirection: 'row', gap: 8},
  // Filter tabs: padding 8/10, radius 5; grey #E8E9F1 / Dark Blue
  tab: {paddingVertical: 8, paddingHorizontal: 10, borderRadius: 5, backgroundColor: '#E8E9F1'},
  tabOn: {backgroundColor: '#0C4D91'},
  tabText: {fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500', color: NAVY},
  tabTextOn: {color: '#FFF'},
  group: {gap: 12},
  groupHead: {flexDirection: 'row', alignItems: 'center', gap: 8},
  // Heading/H5 · Dark Grey, then a 1px #E8E9F1 line
  groupLabel: {fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500', color: GREY},
  groupLine: {flex: 1, height: 1, backgroundColor: '#E8E9F1'},
  item: {gap: 8},
  itemHead: {flexDirection: 'row', alignItems: 'center', gap: 6},
  itemHeadText: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: GREY},
  commentCard: {alignSelf: 'stretch', padding: 12, gap: 10, borderRadius: 8, borderWidth: 1, borderColor: '#E8E9F1', backgroundColor: '#FFF'},
  nested: {flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingLeft: 12},
  nestedAvatar: {width: 28, height: 28, borderRadius: 14, backgroundColor: 'lightgray'},
  nestedBubbleWrap: {flex: 1, gap: 4},
  nestedBubble: {backgroundColor: '#F4F7FB', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, gap: 2},
  nestedName: {fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500', color: NAVY},
  nestedActions: {fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500', color: GREY, paddingLeft: 4},
  loadMore: {alignSelf: 'stretch', height: 40, borderRadius: 100, borderWidth: 1, borderColor: '#0C4D91', alignItems: 'center', justifyContent: 'center'},
  loadMoreText: {fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500', color: '#0C4D91'},
  commentOn: {fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500', color: NAVY},
  commentText: {fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, color: NAVY},
});

export default MemberActivityScreen;
