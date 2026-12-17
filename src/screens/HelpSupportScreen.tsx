/* eslint-disable prettier/prettier */
import React, {useState, useEffect, useRef, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  StatusBar,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Modal,
  Alert,
  BackHandler,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Path, Circle, Mask, G, Rect} from 'react-native-svg';
import AppHeader from '../components/AppHeader';
import ProfileDrawer from '../components/ProfileDrawer';
import BackButton from '../components/BackButton';
import SuccessToast from '../components/SuccessToast';
import ContactOptionsCard from '../components/ContactOptionsCard';
import {getSupport, FALLBACK_CONTACTS, SupportData} from '../api/supportEnquiryApi';
import {useSavedToast} from '../components/editShared';
import {
  Faq,
  SupportCategory,
  getHubPage,
  getSupportCategories,
  getSupportHubTab,
  searchSupportHub,
  getFaqDetail,
  getRelatedFaqs,
  parseFaqHtml,
  FaqContentBlock,
} from '../api/supportHubApi';


// ─── Icons ──────────────────────────────────────────────────────────────────

const SearchIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M6.42765 0.333496C3.06482 0.333496 0.333984 3.03789 0.333984 6.37972C0.333984 9.72155 3.06482 12.4259 6.42765 12.4259C7.6814 12.4259 8.84764 12.0499 9.81693 11.4052L13.7923 15.3478C14.2213 15.7732 14.9156 15.7732 15.3445 15.3478C15.7749 14.9209 15.7749 14.2276 15.3445 13.8007L11.3945 9.88328C12.1038 8.89503 12.5213 7.68547 12.5213 6.37972C12.5213 3.03789 9.79049 0.333496 6.42765 0.333496ZM2.53182 6.37972C2.53182 4.24994 4.27344 2.51872 6.42765 2.51872C8.58187 2.51872 10.3235 4.24994 10.3235 6.37972C10.3235 8.5095 8.58187 10.2407 6.42765 10.2407C4.27344 10.2407 2.53182 8.5095 2.53182 6.37972Z"
      fill="#8F9098"
    />
  </Svg>
);

// Masked funnel icon — mirrors the Figma export's alpha-mask + fill-rect
// approach exactly (mask shape below, solid navy rect clipped through it).
const FilterIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Mask id="filterMask" maskUnits="userSpaceOnUse" x={1} y={2} width={14} height={13}>
      <Path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M1.33398 3C1.33398 2.73478 1.43432 2.48043 1.61293 2.29289C1.79154 2.10536 2.03378 2 2.28637 2H13.7149C13.9675 2 14.2098 2.10536 14.3884 2.29289C14.567 2.48043 14.6673 2.73478 14.6673 3C14.6673 3.26522 14.567 3.51957 14.3884 3.70711C14.2098 3.89464 13.9675 4 13.7149 4H2.28637C2.03378 4 1.79154 3.89464 1.61293 3.70711C1.43432 3.51957 1.33398 3.26522 1.33398 3ZM3.4326 8C3.4326 7.73478 3.53294 7.48043 3.71155 7.29289C3.89015 7.10536 4.1324 7 4.38498 7H11.6626C11.9152 7 12.1575 7.10536 12.3361 7.29289C12.5147 7.48043 12.615 7.73478 12.615 8C12.615 8.26522 12.5147 8.51957 12.3361 8.70711C12.1575 8.89464 11.9152 9 11.6626 9H4.38498C4.1324 9 3.89015 8.89464 3.71155 8.70711C3.53294 8.51957 3.4326 8.26522 3.4326 8ZM5.88041 13.1322C5.88041 12.867 5.98075 12.6127 6.15936 12.4251C6.33796 12.2376 6.58021 12.1322 6.83279 12.1322H9.21669C9.46927 12.1322 9.71152 12.2376 9.89012 12.4251C10.0687 12.6127 10.1691 12.867 10.1691 13.1322C10.1691 13.3974 10.0687 13.6518 9.89012 13.8393C9.71152 14.0269 9.46927 14.1322 9.21669 14.1322H6.83279C6.58021 14.1322 6.33796 14.0269 6.15936 13.8393C5.98075 13.6518 5.88041 13.3974 5.88041 13.1322Z"
        fill="#fff"
      />
    </Mask>
    <G mask="url(#filterMask)">
      <Rect x={0} y={0} width={16} height={16} fill="#192546" />
    </G>
  </Svg>
);

const PlusIcon = () => (
  <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
    <Path
      d="M3.42438e-08 4.73271H4.70544V0L7.31707 2.52881e-07V4.73271L12 4.73271V7.28972L7.31707 7.28972V12H4.70544V7.28972H0L3.42438e-08 4.73271Z"
      fill="#46B0E3"
    />
  </Svg>
);

const BulletArrowIcon = () => (
  <Svg width={10} height={10} viewBox="0 0 10 10" fill="none">
    <Path
      d="M2.74829 0H10V7.33626C9.97447 7.36694 9.92841 7.3929 9.90009 7.42299C9.64631 7.69242 9.36878 7.93866 9.08885 8.17953C9.00785 8.24922 8.92873 8.33958 8.84677 8.40404C8.39803 8.75697 8.00596 9.17544 7.57081 9.54451C7.53936 9.57118 7.47157 9.59712 7.43222 9.6137L7.43483 6.06021L7.43395 5.38178C7.43264 5.19861 7.41466 4.78377 7.45666 4.63276C7.36968 4.72417 7.29422 4.82865 7.20479 4.91676C7.05122 5.06806 6.91373 5.23537 6.76513 5.39051L2.85612 9.40439C2.76928 9.49285 2.6868 9.57709 2.60624 9.67075C2.54934 9.73689 2.3506 9.98601 2.2826 10C2.14131 9.92762 1.72888 9.48077 1.59088 9.34684L0.800529 8.58287C0.681463 8.46822 0.00802145 7.86195 0 7.76512C0.0501734 7.71762 0.0672748 7.69014 0.107696 7.63695C0.14256 7.59108 0.192014 7.54295 0.231906 7.5002C1.0006 6.67648 1.86939 5.96362 2.63282 5.13526C2.68353 5.08024 2.75964 5.03058 2.81428 4.97799C3.22601 4.60624 3.59263 4.18542 3.99742 3.8059C4.11717 3.69363 4.25434 3.60358 4.3727 3.48925C4.51745 3.34968 4.65902 3.20597 4.79868 3.06114C4.9555 2.89476 5.11869 2.70793 5.31026 2.58217L1.76147 2.5787L0.750068 2.58007C0.671951 2.5801 0.34274 2.58381 0.27586 2.5727C0.253692 2.41277 2.29929 0.529362 2.54502 0.219996C2.59178 0.16113 2.70271 0.0716828 2.74829 0Z"
      fill="#46B0E3"
    />
  </Svg>
);

const GreenDotIcon = () => (
  <Svg width={5} height={5} viewBox="0 0 5 5" fill="none">
    <Circle cx={2.32238} cy={2.32238} r={2.32238} fill="#3BBB06" />
  </Svg>
);

type ViewState = 'home' | 'detail' | 'search';

// Category filter button next to "Filter questions..." (hidden for now).
const SHOW_CATEGORY_FILTER = false;

// ─── Screen ─────────────────────────────────────────────────────────────────

const HelpSupportScreen = ({navigation, route}: any) => {
  // "Your enquiry has been sent" toast handed back by SubmitEnquiry.
  const [savedToast, clearSavedToast] = useSavedToast(route);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [view, setView] = useState<ViewState>('home');
  const [loading, setLoading] = useState(true);
  const [errored, setErrored] = useState(false);

  // Measured height of the hero's real content (heroContent). The gradient
  // below is positioned absolutely behind it and, on this build of
  // react-native-linear-gradient, doesn't reliably resolve `bottom: 0`
  // auto-stretch against an auto-sized parent on iOS — it just renders at
  // zero height and never paints. Giving it this explicit numeric height
  // once we've measured it sidesteps that entirely instead of relying on
  // the library to stretch itself to match a sibling's size.
  const [heroHeight, setHeroHeight] = useState(0);

  const [heroTitle, setHeroTitle] = useState('How can we help you?');
  const [heroSubtitle, setHeroSubtitle] = useState(
    'Search our help articles, or reach the student support team directly by phone or email.',
  );
  // Call us / Email us — from GET /custom/v1/support (contacts), fallback until it loads.
  const [contacts, setContacts] = useState<SupportData['contacts']>(FALLBACK_CONTACTS);

  const [categories, setCategories] = useState<SupportCategory[]>([]);
  const [activeCategory, setActiveCategory] = useState<SupportCategory | null>(null);
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [expandedFaqId, setExpandedFaqId] = useState<number | null>(null);

  const [faqFilterQuery, setFaqFilterQuery] = useState('');
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [pendingFilterCategoryId, setPendingFilterCategoryId] = useState<number | null>(null);

  const [query, setQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<Faq[]>([]);

  const [activeFaq, setActiveFaq] = useState<Faq | null>(null);
  const [activeFaqBlocks, setActiveFaqBlocks] = useState<FaqContentBlock[]>([]);
  const [relatedFaqs, setRelatedFaqs] = useState<Faq[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [faqsLoading, setFaqsLoading] = useState(false);
  // A failed load shows an error + Retry instead of looking like "no content".
  const [faqsError, setFaqsError] = useState(false);
  const [searchError, setSearchError] = useState(false);
  // Where the answer page was opened from, so Back returns there (search
  // results stay intact) rather than always jumping to the FAQ home.
  const [detailFrom, setDetailFrom] = useState<'home' | 'search'>('home');
  // Latest request ids — a slower, older response must not overwrite a newer
  // one (fast category switching / repeated searches).
  const categoryReq = useRef(0);
  const searchReq = useRef(0);

  useEffect(() => {
    loadInitial();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadInitial = async () => {
    setLoading(true);
    setErrored(false);
    // PERF: hub page and categories are independent requests — run in parallel.
    const [page, cats] = await Promise.all([getHubPage(), getSupportCategories()]);
    // Contacts don't hold up the screen — the card shows the fallback meanwhile.
    getSupport().then(sup => { if (sup) setContacts(sup.contacts); });
    if (page) {
      setHeroTitle(page.banner_title || page.title || 'How can we help you?');
      if (page.banner_subtitle) setHeroSubtitle(page.banner_subtitle);
    }
    setCategories(cats);
    const defaultCategory = cats.find(c => c.is_default) || cats[0] || null;
    // PERF: show the hero, Call/Email buttons and category UI now; the FAQ
    // list has its own spinner instead of holding the whole screen.
    setLoading(false);
    if (defaultCategory) {
      await selectCategory(defaultCategory);
    } else {
      setErrored(true);
    }
  };

  const selectCategory = async (category: SupportCategory) => {
    const req = ++categoryReq.current;
    setActiveCategory(category);
    setExpandedFaqId(null);
    setFaqFilterQuery('');
    setFaqs([]); // clear the old category's list so the spinner shows
    setFaqsError(false);
    setFaqsLoading(true);
    const data = await getSupportHubTab(category.faqs_endpoint);
    if (req !== categoryReq.current) return; // a newer category was picked meanwhile
    if (data) {
      setFaqs(data.faqs ?? []);
    } else {
      setFaqsError(true);
    }
    setFaqsLoading(false);
  };

  const handleSearch = async () => {
    const q = query.trim();
    if (!q) return;
    const req = ++searchReq.current;
    setSearchLoading(true);
    setSearchError(false);
    setView('search');
    const result = await searchSupportHub(q);
    if (req !== searchReq.current) return;
    setSearchResults(result.faqs);
    setSearchError(!!result.failed);
    setSearchLoading(false);
  };

  const openFaq = async (faq: Faq) => {
    // Opening a Related FAQ from an answer keeps the original origin.
    const from = view === 'detail' ? detailFrom : view;
    setDetailFrom(from);
    setDetailLoading(true);
    setView('detail');
    const full = await getFaqDetail(faq);
    setActiveFaq(full);
    const blocks = parseFaqHtml(full.content_html || '');
    // No parsable HTML → fall back to the plain-text answer, one paragraph per blank line.
    setActiveFaqBlocks(
      blocks.length || !full.content_text
        ? blocks
        : full.content_text
            .split(/\n\s*\n/)
            .map(t => t.trim())
            .filter(Boolean)
            .map(t => ({type: 'paragraph' as const, segments: [{text: t}]})),
    );
    // Related = other FAQs from the same list the answer was opened from
    // (search results or the active category's list) sharing a category.
    const pool = from === 'search' ? searchResults : faqs;
    const related = getRelatedFaqs(
      full,
      pool.filter(f => f.categories?.some(c => full.categories?.some(fc => fc.slug === c.slug))),
    );
    setRelatedFaqs(related);
    setDetailLoading(false);
  };

  // On-screen back arrow AND the Android system Back both use this:
  // answer → where it was opened from (search results or FAQ home);
  // search results → FAQ home.
  const goBack = () => {
    if (view === 'detail') {
      setView(detailFrom);
      setActiveFaq(null);
    } else {
      setView('home');
    }
  };

  // Android hardware Back / back gesture: step back inside the screen first;
  // only leave Help & Support from the FAQ home. Focus-scoped so it never
  // intercepts Back on a screen pushed on top (e.g. Submit an Enquiry).
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (view === 'home') return false; // default: leave the screen
        goBack();
        return true;
      });
      return () => sub.remove();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [view, detailFrom]),
  );

  // Links inside answers: if the device can't open it (no mail app, iPad
  // with tel:), show the address instead of the tap doing nothing.
  const handleLinkPress = (url?: string) => {
    if (!url) return;
    Linking.openURL(url).catch(() => {
      const shown = url.replace(/^(mailto|tel):/i, '').split('?')[0];
      Alert.alert("Couldn't open this link", shown);
    });
  };

  // Call us / Email us now live in ContactOptionsCard (under the FAQs),
  // which also catches tel:/mailto: failures. Enquiry form → SubmitEnquiry;
  // the mailto link is passed along as the form's fallback if sending fails.
  const handleEnquiry = () => {
    navigation.navigate('SubmitEnquiry', {supportEmail: contacts.email});
  };

  const handleBrowseGlossary = () => {
    navigation.navigate('Glossary');
  };

  const openFilterModal = () => {
    setPendingFilterCategoryId(activeCategory?.id ?? categories[0]?.id ?? null);
    setFilterModalVisible(true);
  };

  const closeFilterModal = () => setFilterModalVisible(false);

  const applyFilter = async () => {
    const category = categories.find(c => c.id === pendingFilterCategoryId);
    setFilterModalVisible(false);
    if (category && category.id !== activeCategory?.id) {
      await selectCategory(category);
    }
  };

  const filteredFaqs = faqFilterQuery.trim()
    ? faqs.filter(f => f.title.toLowerCase().includes(faqFilterQuery.trim().toLowerCase()))
    : faqs;

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" />

      {/* Fixed siblings above the ScrollView — neither the shared app header
          nor the back button should scroll away with the content. */}
      <AppHeader navigation={navigation} onDrawerOpen={() => setDrawerOpen(true)} />

      {view !== 'home' && (
        <View style={s.topBar}>
          <BackButton onPress={goBack} />
        </View>
      )}

      {/* ── Hero (badge + title + search + glossary link) — fixed ──────── */}
      {/* LinearGradient no longer carries the layout styles (padding/
          alignItems/etc) directly. On iOS, LinearGradient can compute its
          own box before children that size themselves intrinsically (like
          the "Browse IPM's Glossary" link below) have finished reporting
          their height, which crops the bottom of the hero — Android doesn't
          have this issue, which is why this only showed up on device.
          Fix: LinearGradient is now a pure background layer, positioned
          behind a plain View that owns the padding/sizing, so layout is
          driven by a normal View and the gradient just paints behind it.
          See: https://github.com/react-native-community/react-native-linear-gradient/issues/195
          It's given an explicit measured height (via onLayout below)
          rather than `bottom: 0` auto-stretch — on this library/iOS combo,
          auto-stretch against an auto-sized parent resolves to zero height
          and the gradient never paints at all (it did fix the cropping,
          but left the background blank/white until this). */}
      <View style={s.hero} onLayout={e => setHeroHeight(e.nativeEvent.layout.height)}>
        <LinearGradient
          colors={['#004C96', '#001830']}
          start={{x: 1, y: 0}}
          end={{x: 0, y: 1}}
          style={[s.heroGradient, heroHeight ? {height: heroHeight} : null]}
        />
        <View style={s.heroContent}>
          <View style={s.hubPill}>
            <GreenDotIcon />
            <Text style={s.hubPillText}>{'Support Hub'}</Text>
          </View>
          <Text style={[s.heroTitle, s.heroSpacing]}>{heroTitle}</Text>
          <Text style={[s.heroSubtitle, s.heroSpacing]}>{heroSubtitle}</Text>
          <View style={[s.searchOuter, s.heroSpacing]}>
            <View style={s.searchInputRow}>
              <SearchIcon />
              <TextInput
                style={s.searchInput}
                placeholder="Keyword search..."
                placeholderTextColor="#979797"
                value={query}
                onChangeText={setQuery}
                returnKeyType="search"
                onSubmitEditing={handleSearch}
              />
            </View>
            <TouchableOpacity style={s.searchBtn} onPress={handleSearch} activeOpacity={0.85}>
              <Text style={s.searchBtnText}>{'Search'}</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={s.heroSpacing} onPress={handleBrowseGlossary} activeOpacity={0.7}>
            <Text style={s.glossaryLink}>{"Browse IPM's Glossary →"}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={s.centerFill}>
          <ActivityIndicator size="large" color="#0C4D91" />
        </View>
      ) : errored ? (
        <View style={s.centerFill}>
          <Text style={s.errorText}>{"Couldn't load Help & Support. Check your connection and tap Retry."}</Text>
          <TouchableOpacity style={s.retryBtn} onPress={loadInitial} activeOpacity={0.85}>
            <Text style={s.viewAnswerText}>{'Retry'}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          style={s.scroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={s.scrollContent}
          keyboardShouldPersistTaps="handled">
          {/* ── Home: FAQ list + contact card (Call / Email / Enquiry) ────── */}
          {view === 'home' && (
            <View style={s.body}>
              <View style={s.faqSection}>
                <Text style={s.faqHeading}>{'Frequently Asked Questions'}</Text>
                <Text style={s.faqSubheading}>
                  {'Get in depth information about the hub and answers to frequently asked questions.'}
                </Text>

                <View style={s.filterRow}>
                  <View style={s.filterSearchBox}>
                    <SearchIcon />
                    <TextInput
                      style={s.filterSearchInput}
                      placeholder="Filter questions..."
                      placeholderTextColor="#8F9098"
                      value={faqFilterQuery}
                      onChangeText={setFaqFilterQuery}
                    />
                  </View>
                  {/* Category filter button hidden (Tina, 18 Dec): GET /support
                      has no FAQ categories, so the search box takes the full
                      width. Bring it back if /support returns categories. */}
                  {SHOW_CATEGORY_FILTER ? (
                    <TouchableOpacity style={s.filterIconBtn} onPress={openFilterModal} activeOpacity={0.7}>
                      <FilterIcon />
                    </TouchableOpacity>
                  ) : null}
                </View>

                {filteredFaqs.map(f => {
                  const expanded = expandedFaqId === f.id;
                  return (
                    <View key={f.id} style={s.faqCard}>
                      <TouchableOpacity
                        style={s.faqCardRow}
                        activeOpacity={0.7}
                        onPress={() => setExpandedFaqId(expanded ? null : f.id)}>
                        <Text style={s.faqQuestion}>{f.title}</Text>
                        <PlusIcon />
                      </TouchableOpacity>
                      {expanded && (
                        <TouchableOpacity style={s.viewAnswerBtn} onPress={() => openFaq(f)} activeOpacity={0.85}>
                          <Text style={s.viewAnswerText}>{'View Answer'}</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
                {faqsLoading && !faqs.length && (
                  <ActivityIndicator color="#0C4D91" style={s.listSpinner} />
                )}
                {!faqsLoading && faqsError && (
                  <View style={s.inlineError}>
                    <Text style={s.emptyText}>{"Couldn't load these questions. Check your connection and try again."}</Text>
                    <TouchableOpacity
                      style={s.retryBtn}
                      onPress={() => activeCategory && selectCategory(activeCategory)}
                      activeOpacity={0.85}>
                      <Text style={s.viewAnswerText}>{'Retry'}</Text>
                    </TouchableOpacity>
                  </View>
                )}
                {!faqsLoading && !faqsError && !filteredFaqs.length && (
                  <Text style={s.emptyText}>
                    {faqs.length ? 'No matching questions.' : 'No FAQs in this category yet.'}
                  </Text>
                )}
              </View>

              <ContactOptionsCard
                phones={contacts.phones}
                email={contacts.email}
                onEnquiry={handleEnquiry}
              />
            </View>
          )}

          {/* ── Detail: answer + related FAQ ────────────────────────────── */}
          {view === 'detail' && (
            <View style={s.body}>
              {detailLoading || !activeFaq ? (
                <ActivityIndicator size="small" color="#0C4D91" />
              ) : (
                <>
                  <View style={s.answerCard}>
                    <Text style={s.answerHeading}>{activeFaq.title}</Text>
                    {activeFaqBlocks.map((block, i) =>
                      block.type === 'bullet' ? (
                        <View key={i} style={s.bulletRow}>
                          <BulletArrowIcon />
                          <Text style={s.answerText}>
                            {block.segments.map((seg, si) =>
                              seg.url ? (
                                <Text key={si} style={s.answerLink} onPress={() => handleLinkPress(seg.url)}>
                                  {seg.text}
                                </Text>
                              ) : (
                                <Text key={si}>{seg.text}</Text>
                              ),
                            )}
                          </Text>
                        </View>
                      ) : (
                        <Text key={i} style={s.answerText}>
                          {block.segments.map((seg, si) =>
                            seg.url ? (
                              <Text key={si} style={s.answerLink} onPress={() => handleLinkPress(seg.url)}>
                                {seg.text}
                              </Text>
                            ) : (
                              <Text key={si}>{seg.text}</Text>
                            ),
                          )}
                        </Text>
                      ),
                    )}
                  </View>

                  {!!relatedFaqs.length && (
                    <>
                      <Text style={s.relatedHeading}>{'Related FAQ'}</Text>
                      {relatedFaqs.map(rf => (
                        <View key={rf.id} style={s.relatedCard}>
                          <Text style={s.relatedQuestion}>{rf.title}</Text>
                          <TouchableOpacity style={s.viewAnswerBtn} onPress={() => openFaq(rf)} activeOpacity={0.85}>
                            <Text style={s.viewAnswerText}>{'View Answer'}</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </>
                  )}
                </>
              )}
            </View>
          )}

          {/* ── Search results ───────────────────────────────────────────── */}
          {view === 'search' && (
            <View style={s.body}>
              <Text style={s.sectionHeading}>{'Search Results:'}</Text>

              {searchLoading ? (
                <ActivityIndicator size="small" color="#0C4D91" />
              ) : searchError ? (
                <View style={s.inlineError}>
                  <Text style={s.emptyText}>{"Couldn't search right now. Check your connection and try again."}</Text>
                  <TouchableOpacity style={s.retryBtn} onPress={handleSearch} activeOpacity={0.85}>
                    <Text style={s.viewAnswerText}>{'Retry'}</Text>
                  </TouchableOpacity>
                </View>
              ) : searchResults.length ? (
                searchResults.map(f => (
                  <View key={f.id} style={s.relatedCard}>
                    <Text style={s.relatedQuestion}>{f.title}</Text>
                    <TouchableOpacity style={s.viewAnswerBtn} onPress={() => openFaq(f)} activeOpacity={0.85}>
                      <Text style={s.viewAnswerText}>{'View Answer'}</Text>
                    </TouchableOpacity>
                  </View>
                ))
              ) : (
                <Text style={s.emptyText}>{'No results found.'}</Text>
              )}
            </View>
          )}
        </ScrollView>
      )}

      <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
      <SuccessToast visible={!!savedToast} message={savedToast || ''} onHide={clearSavedToast} duration={4000} />

      {/* ── Filter modal (category picker) ───────────────────────────────── */}
      <Modal transparent visible={filterModalVisible} animationType="slide" onRequestClose={closeFilterModal}>
        <View style={s.modalBackdrop}>
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={closeFilterModal} />
          <View style={s.modalSheet}>
            <View style={s.modalHandle} />
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>{'Filter'}</Text>
              <TouchableOpacity style={s.modalClose} onPress={closeFilterModal} hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                <Text style={s.modalCloseIcon}>{'×'}</Text>
              </TouchableOpacity>
            </View>

            {categories.map(category => {
              const isSelected = pendingFilterCategoryId === category.id;
              return (
                <TouchableOpacity
                  key={category.id}
                  style={[s.filterOption, isSelected && s.filterOptionSelected]}
                  onPress={() => setPendingFilterCategoryId(category.id)}
                  activeOpacity={0.7}>
                  <Text style={[s.filterOptionText, isSelected && s.filterOptionTextSelected]}>
                    {category.name}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity style={s.modalContinueBtn} onPress={applyFilter} activeOpacity={0.85}>
              <Text style={s.modalContinueText}>{'Continue'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

// ─── Styles ─────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: {flex: 1, backgroundColor: '#FFFFFF'},
  scroll: {flex: 1},
  scrollContent: {flexGrow: 1, paddingBottom: 40},
  centerFill: {flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 16},
  errorText: {color: '#192546', fontFamily: 'Runda', fontSize: 14, textAlign: 'center'},
  retryBtn: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 5,
    backgroundColor: '#46B0E3',
  },
  listSpinner: {marginVertical: 24},
  inlineError: {alignItems: 'center', gap: 12, paddingVertical: 12},
  emptyText: {color: '#8F9098', fontFamily: 'Runda', fontSize: 13, textAlign: 'center', paddingVertical: 12},

  topBar: {paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4, backgroundColor: '#FFFFFF'},

  // ── Hero ──
  // Now a plain View (was LinearGradient directly) — see the comment above
  // the JSX for why. It owns the padding/sizing; the gradient behind it is
  // absolutely positioned and purely decorative.
  hero: {
    paddingHorizontal: 16,
    paddingTop: 29,
    paddingBottom: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // No `bottom: 0` — height is set explicitly at render time from the
  // measured `heroHeight` instead of relying on auto-stretch. Before that
  // first measurement lands, it simply renders at 0 height for a frame
  // rather than staying invisible indefinitely.
  heroGradient: {position: 'absolute', top: 0, left: 0, right: 0},
  heroContent: {
    width: '100%',
    maxWidth: 358,
    alignItems: 'flex-start',
    // `gap` removed — only reliably supported from RN 0.71's Yoga onward
    // and was one of the contributors to the iOS cropping bug. Spacing is
    // now explicit via `heroSpacing` (marginTop) on every child after the
    // first, which behaves identically on both platforms regardless of RN
    // version.
  },
  heroSpacing: {marginTop: 12},
  hubPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4.645,
    paddingHorizontal: 12.386,
    gap: 6.193,
    borderRadius: 15.483,
    backgroundColor: 'rgba(255,255,255,0.10)',
  },
  hubPillText: {color: '#FFFFFF', fontFamily: 'Runda', fontSize: 10, fontWeight: '500', lineHeight: 14},
  heroTitle: {
    color: '#FFFFFF',
    fontFamily: 'Runda',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.09,
  },
  heroSubtitle: {
    color: 'rgba(255,255,255,0.88)',
    fontFamily: 'Runda',
    fontSize: 12,
    fontWeight: '400',
    lineHeight: 16,
  },
  glossaryLink: {color: '#46B1E4', fontFamily: 'Runda', fontSize: 12, fontWeight: '500'},

  searchOuter: {
    width: '100%',
    flexDirection: 'row',
    borderRadius: 8,
    overflow: 'hidden',
  },
  searchInputRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
  },
  searchInput: {
    flex: 1,
    height: 16,
    lineHeight: 16,
    color: '#192546',
    fontFamily: 'Runda',
    fontSize: 12,
    padding: 0,
    margin: 0,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  searchBtn: {
    width: 92.895,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#46B1E4',
  },
  searchBtnText: {color: '#FFFFFF', fontFamily: 'Runda', fontSize: 14, fontWeight: '700'},

  body: {paddingHorizontal: 16, paddingTop: 24, gap: 24},

  // ── FAQ section ──
  faqSection: {gap: 12},
  faqHeading: {
    color: '#192546',
    fontFamily: 'Runda',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.09,
  },
  faqSubheading: {
    color: '#979797',
    fontFamily: 'Runda',
    fontSize: 14,
    fontWeight: '400',
    lineHeight: 18,
    marginTop: -8,
  },
  sectionHeading: {
    color: '#192546',
    fontFamily: 'Runda',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.09,
    marginBottom: 4,
  },

  filterRow: {flexDirection: 'row', gap: 12, alignSelf: 'stretch'},
  filterSearchBox: {
    flex: 1,
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 16,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#8F9098',
    overflow: 'hidden',
  },
  filterSearchInput: {
    flex: 1,
    height: 18,
    lineHeight: 18,
    color: '#192546',
    fontFamily: 'Runda',
    fontSize: 13,
    padding: 0,
    margin: 0,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  filterIconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#8F9098',
  },

  faqCard: {
    padding: 16,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 0.15,
    shadowRadius: 9.4,
    elevation: 2,
  },
  faqCardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  faqQuestion: {
    flex: 1,
    color: '#192546',
    fontFamily: 'Runda',
    fontSize: 12,
    fontWeight: '700',
  },

  // ── Answer detail ──
  answerCard: {
    padding: 16,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
    gap: 10,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 0.15,
    shadowRadius: 9.4,
    elevation: 2,
  },
  answerHeading: {
    color: '#192546',
    fontFamily: 'Runda',
    fontSize: 12,
    fontWeight: '700',
  },
  answerText: {
    color: '#192546',
    fontFamily: 'Runda',
    fontSize: 12,
    fontWeight: '400',
    lineHeight: 16,
    flex: 1,
  },
  answerLink: {color: '#0C4D91', textDecorationLine: 'underline'},
  bulletRow: {flexDirection: 'row', alignItems: 'flex-start', gap: 8},

  relatedHeading: {
    color: '#192546',
    fontFamily: 'Runda',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.09,
    marginTop: 4,
    marginBottom: -8,
  },
  relatedCard: {
    padding: 16,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 0.15,
    shadowRadius: 9.4,
    elevation: 2,
    marginTop: 12,
  },
  relatedQuestion: {
    alignSelf: 'stretch',
    color: '#192546',
    fontFamily: 'Runda',
    fontSize: 12,
    fontWeight: '700',
  },
  // minHeight instead of a fixed height — height + paddingVertical together
  // fight each other and clip the label (same fix as ResourceDetailScreen's
  // courseBtnPrimary/tocBtn).
  viewAnswerBtn: {
    minHeight: 36,
    paddingHorizontal: 16,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'stretch',
    borderRadius: 5,
    backgroundColor: '#46B0E3',
  },
  viewAnswerText: {color: '#FFFFFF', fontFamily: 'Runda', fontSize: 13, fontWeight: '700'},

  // ── Filter modal ──
  modalBackdrop: {flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end'},
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 24,
    paddingBottom: 32,
    paddingTop: 8,
  },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D9D9D9',
    alignSelf: 'center',
    marginVertical: 8,
  },
  modalHeader: {
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    marginBottom: 8,
  },
  modalTitle: {
    color: '#0C4D91',
    textAlign: 'center',
    fontFamily: 'Runda',
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 20,
    letterSpacing: 0.08,
  },
  modalClose: {position: 'absolute', right: 0, top: 14},
  modalCloseIcon: {fontSize: 20, color: '#8F9098'},
  filterOption: {
    minHeight: 41,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 5,
    marginBottom: 4,
  },
  filterOptionSelected: {backgroundColor: '#E8E9F1'},
  filterOptionText: {color: '#192546', fontFamily: 'Runda', fontSize: 14, fontWeight: '700'},
  filterOptionTextSelected: {color: '#46B0E3'},
  modalContinueBtn: {
    marginTop: 16,
    height: 48,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0C4D91',
  },
  modalContinueText: {color: '#FFFFFF', fontFamily: 'Runda', fontSize: 15, fontWeight: '700'},
});

export default HelpSupportScreen;
