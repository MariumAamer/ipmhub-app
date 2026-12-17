/* eslint-disable prettier/prettier */
/**
 * PMDirectory — "Find Project Managers by Industry, Role and Experience".
 * Figma: PMDirectory – Default (390 wide; content padding 24/16/40, 24 gap
 * between blocks; heading block centred with 16 gap).
 *
 * Data: GET /custom/v1/pm-directory via api/pmDirectoryApi.ts — listings,
 * totals, paging, filter options (facets) and the "Your spot" card.
 * Filter sheet: Country + Job title, checkboxes — components/PMDirectoryFilterSheet.tsx.
 * Saved Views: GET/POST/DELETE .../pm-directory/views (confirmed 2026-11-26).
 * No Figma spec for this sheet's own look, so it borrows the app's existing
 * sort-sheet styling rather than inventing a new one.
 *
 * `gap` is unreliable on Android/Hermes in this codebase (see ProfileDrawer),
 * so vertical rhythm uses explicit margins.
 */
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  LayoutAnimation,
  Platform,
  UIManager,
  TextInput,
  Modal,
  Alert,
  KeyboardAvoidingView,
} from 'react-native';
import Svg, {Path, Circle} from 'react-native-svg';
import AppHeader from '../components/AppHeader';
import SuccessToast from '../components/SuccessToast';
import ProfileDrawer from '../components/ProfileDrawer';
import {SortSheet, CloseIcon} from '../components/forumStyleControls';
import {PMDirectoryFilterSheet} from '../components/PMDirectoryFilterSheet';
import {useDebouncedValue} from '../hooks/useDebouncedValue';
import {
  PMListing,
  PMCard,
  PMFacets,
  PMFilters,
  PMSavedView,
  DEFAULT_SORTS,
  getPMDirectory,
  getSavedViews,
  saveView,
  deleteSavedView,
  filtersToState,
  stateToFilters,
  sortLabel as labelForSort,
  sortPillLabel,
  flagEmoji,
} from '../api/pmDirectoryApi';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const NAVY = '#192546';
const DARK_BLUE = '#0C4D91'; // IPM Color Palette / Dark Blue
const BUTTON_BLUE = DARK_BLUE;
const DARK_GREY = '#7C86A1'; // IPM Color Palette / Dark Grey
const GREY = '#8F9098';
const HAIRLINE = '#E8E9F1'; // Neutral Light / Medium
const NEUTRAL_DARK_LIGHTEST = '#8F9098';

// ─── Icons ──────────────────────────────────────────────────────────────────
// Info icon — from Figma (24x24). The Figma mask (circle r=11 over a 24x24
// rect) is drawn directly as a circle — same result, no <Mask> needed.
const InfoIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={11} fill={DARK_BLUE} />
    <Path
      d="M9.63401 10.8133C9.63401 10.261 10.0817 9.81328 10.634 9.81328H12.0008C12.5531 9.81328 13.0008 10.261 13.0008 10.8133V15.47H14.2067C14.7589 15.47 15.2067 15.9178 15.2067 16.47C15.2067 17.0223 14.7589 17.47 14.2067 17.47H9.79492C9.24264 17.47 8.79492 17.0223 8.79492 16.47C8.79492 15.9178 9.24264 15.47 9.79492 15.47H11.0008V11.8133H10.634C10.0817 11.8133 9.63401 11.3656 9.63401 10.8133Z"
      fillRule="evenodd" clipRule="evenodd" fill="#FFFFFF"
    />
    <Path
      d="M13.2334 7.83851C13.2334 8.56117 12.6476 9.147 11.9249 9.147C11.2023 9.147 10.6164 8.56117 10.6164 7.83851C10.6164 7.11586 11.2023 6.53003 11.9249 6.53003C12.6476 6.53003 13.2334 7.11586 13.2334 7.83851Z"
      fill="#FFFFFF"
    />
  </Svg>
);

const CaretDown = ({open = false}: {open?: boolean}) => (
  <View style={open ? {transform: [{rotate: '180deg'}]} : undefined}>
    <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
      <Path d="M6.50145 9.94208C6.24146 10.2573 5.75854 10.2573 5.49855 9.94208L1.24806 4.78863C0.898392 4.36468 1.19996 3.72505 1.74951 3.72505L10.2505 3.72505C10.8 3.72505 11.1016 4.36468 10.7519 4.78863L6.50145 9.94208Z" fill={NAVY} />
    </Svg>
  </View>
);

// Figma icons below use alpha masks over a solid rect; drawn here as the
// masked shape filled with the rect's colour (same pixels, no <Mask>).
const CheckCircleIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Circle cx={7.99935} cy={8.00008} r={7.33333} fill={DARK_BLUE} />
    <Path
      d="M11.1953 5.88769C10.9358 5.60819 10.5056 5.60384 10.2409 5.87877L7.26103 8.97474L5.7609 7.4162C5.49628 7.14127 5.06609 7.14562 4.80659 7.42512C4.55354 7.69768 4.55703 8.13115 4.81503 8.3992L7.26103 10.9405L11.1868 6.86177C11.4448 6.59373 11.4483 6.16025 11.1953 5.88769Z"
      fill="#FFFFFF"
    />
  </Svg>
);

// "Save current view" plus — exact Figma path (2026-11-26).
const PlusIcon = ({color = DARK_BLUE}: {color?: string}) => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path
      d="M8.33588 3.16812C8.33588 3.02945 8.28787 2.91212 8.19187 2.81612C8.09587 2.72012 7.97854 2.67212 7.83987 2.67212C7.70121 2.67212 7.58387 2.72012 7.48787 2.81612C7.38121 2.91212 7.32787 3.02945 7.32787 3.16812V7.32812H3.16787C3.02921 7.32812 2.91187 7.38145 2.81587 7.48812C2.71988 7.58412 2.67188 7.70145 2.67188 7.84012C2.67188 7.97879 2.71988 8.09612 2.81587 8.19212C2.91187 8.28812 3.02921 8.33612 3.16787 8.33612H7.32787V12.4961C7.32787 12.6348 7.38121 12.7521 7.48787 12.8481C7.58387 12.9441 7.70121 12.9921 7.83987 12.9921C7.97854 12.9921 8.09587 12.9441 8.19187 12.8481C8.28787 12.7521 8.33588 12.6348 8.33588 12.4961V8.33612H12.4959C12.6345 8.33612 12.7572 8.28812 12.8639 8.19212C12.9599 8.09612 13.0079 7.97879 13.0079 7.84012C13.0079 7.69079 12.9599 7.56812 12.8639 7.47212C12.7679 7.37612 12.6452 7.32812 12.4959 7.32812H8.33588V3.16812Z"
      fill={color}
    />
  </Svg>
);

// Selected saved-view tick — exact Figma path (2026-12-08), 14px. The copied
// SVG fills it white (it's a mask layer); on the light-blue selected row it's
// drawn in Dark Blue to match the selected name.
const ViewCheckIcon = () => (
  <Svg width={14} height={14} viewBox="0 0 14 14" fill="none">
    <Path d="M11.4078 3.4965C11.3268 3.4155 11.2278 3.375 11.1108 3.375C10.9938 3.375 10.8948 3.4155 10.8139 3.4965L4.92742 9.38236L2.40298 6.87142C2.32199 6.79042 2.22299 6.74992 2.10599 6.74992C1.98899 6.74992 1.89 6.79042 1.809 6.87142C1.728 6.95242 1.6875 7.05141 1.6875 7.16841C1.6875 7.28541 1.728 7.38441 1.809 7.4654L4.63043 10.2868C4.71143 10.3678 4.81043 10.4083 4.92742 10.4083C5.04442 10.4083 5.14342 10.3678 5.22442 10.2868L11.4078 4.09048C11.4888 4.00949 11.5293 3.91049 11.5293 3.79349C11.5293 3.67649 11.4888 3.5775 11.4078 3.4965Z" fill={DARK_BLUE} />
  </Svg>
);

// Saved-view delete — exact Figma path (16px, Dark Grey), 2026-12-06.
const TrashIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path
      d="M9.40788 2.992C9.50388 2.992 9.58388 3.02933 9.64787 3.104C9.71187 3.168 9.74388 3.24267 9.74388 3.328V3.712H6.68788V3.328C6.68788 3.24267 6.72521 3.168 6.79988 3.104C6.86387 3.02933 6.93854 2.992 7.02388 2.992H9.40788ZM10.7519 3.712V3.328C10.7519 2.96533 10.6239 2.656 10.3679 2.4C10.1012 2.13333 9.78121 2 9.40788 2H7.02388C6.66121 2 6.35188 2.128 6.09588 2.384C5.82921 2.64 5.69587 2.95467 5.69587 3.328V3.712H3.16788C3.02921 3.712 2.91188 3.76 2.81588 3.856C2.71988 3.952 2.67188 4.06933 2.67188 4.208C2.67188 4.34667 2.71988 4.464 2.81588 4.56C2.91188 4.656 3.02921 4.704 3.16788 4.704H3.85588L4.33588 12.128C4.35721 12.48 4.46388 12.8 4.65588 13.088C4.83721 13.3653 5.07721 13.5893 5.37588 13.76C5.67454 13.92 5.99454 14 6.33588 14H10.0959C10.4479 14 10.7732 13.92 11.0719 13.76C11.3599 13.5893 11.5999 13.36 11.7919 13.072C11.9732 12.784 12.0745 12.4693 12.0959 12.128L12.5919 4.704H13.2799C13.4185 4.704 13.5359 4.656 13.6319 4.56C13.7279 4.464 13.7759 4.34667 13.7759 4.208C13.7759 4.06933 13.7279 3.952 13.6319 3.856C13.5359 3.76 13.4185 3.712 13.2799 3.712H10.7519ZM4.86388 4.896H11.5679L11.1039 12.064C11.0932 12.3307 10.9919 12.5547 10.7999 12.736C10.5972 12.9067 10.3625 12.992 10.0959 12.992H6.33588C6.06921 12.992 5.83988 12.9067 5.64788 12.736C5.45588 12.5547 5.35454 12.3307 5.34387 12.064L4.86388 4.896ZM7.10388 6.864C6.96521 6.864 6.84788 6.912 6.75187 7.008C6.64521 7.104 6.59188 7.22133 6.59188 7.36V10.784C6.59188 10.9227 6.64521 11.04 6.75187 11.136C6.84788 11.232 6.96521 11.28 7.10388 11.28C7.24254 11.28 7.35988 11.232 7.45588 11.136C7.55188 11.04 7.59988 10.9227 7.59988 10.784V7.36C7.59988 7.22133 7.55188 7.104 7.45588 7.008C7.35988 6.912 7.24254 6.864 7.10388 6.864ZM9.83988 7.36C9.83988 7.22133 9.79188 7.104 9.69588 7.008C9.59988 6.912 9.48254 6.864 9.34388 6.864C9.20521 6.864 9.08787 6.912 8.99187 7.008C8.89587 7.104 8.84788 7.22133 8.84788 7.36V10.784C8.84788 10.9227 8.89587 11.04 8.99187 11.136C9.08787 11.232 9.20521 11.28 9.34388 11.28C9.48254 11.28 9.59988 11.232 9.69588 11.136C9.79188 11.04 9.83988 10.9227 9.83988 10.784V7.36Z"
      fill={DARK_GREY}
    />
  </Svg>
);

const ChevronRight = () => (
  <Svg width={15} height={15} viewBox="0 0 15 15" fill="none">
    <Path
      d="M5.75999 10.7998C5.84999 10.8898 5.95999 10.9348 6.08998 10.9348C6.21998 10.9348 6.32997 10.8898 6.41997 10.7998L9.55547 7.67991C9.64547 7.57991 9.69047 7.46991 9.69047 7.34992C9.69047 7.21992 9.64547 7.10492 9.55547 7.00492L6.41997 3.885C6.32997 3.795 6.21998 3.75 6.08998 3.75C5.95999 3.75 5.84999 3.795 5.75999 3.885C5.67 3.97499 5.625 4.08499 5.625 4.21499C5.625 4.34499 5.67 4.45498 5.75999 4.54498L8.55051 7.34992L5.75999 10.1399C5.67 10.2298 5.625 10.3398 5.625 10.4698C5.625 10.5998 5.67 10.7098 5.75999 10.7998Z"
      fill={NAVY}
    />
  </Svg>
);

const SearchIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path
      d="M6.42765 0.333252C3.06482 0.333252 0.333984 3.03764 0.333984 6.37948C0.333984 9.72131 3.06482 12.4257 6.42765 12.4257C7.6814 12.4257 8.84764 12.0497 9.81693 11.4049L13.7923 15.3475C14.2213 15.7729 14.9156 15.7729 15.3445 15.3475C15.7749 14.9206 15.7749 14.2273 15.3445 13.8004L11.3945 9.88304C12.1038 8.89479 12.5213 7.68523 12.5213 6.37948C12.5213 3.03764 9.79049 0.333252 6.42765 0.333252ZM2.53182 6.37948C2.53182 4.2497 4.27344 2.51847 6.42765 2.51847C8.58187 2.51847 10.3235 4.2497 10.3235 6.37948C10.3235 8.50925 8.58187 10.2405 6.42765 10.2405C4.27344 10.2405 2.53182 8.50925 2.53182 6.37948Z"
      fillRule="evenodd" clipRule="evenodd" fill={NEUTRAL_DARK_LIGHTEST}
    />
  </Svg>
);

const FilterIcon = ({color = NAVY}: {color?: string}) => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path
      d="M2 5.16812C2 5.30679 2.048 5.42412 2.144 5.52012C2.24 5.61612 2.35733 5.66412 2.496 5.66412H13.168C13.3067 5.66412 13.424 5.61612 13.52 5.52012C13.616 5.42412 13.664 5.30679 13.664 5.16812C13.664 5.02945 13.616 4.91212 13.52 4.81612C13.424 4.72012 13.3067 4.67212 13.168 4.67212H2.496C2.35733 4.67212 2.24 4.72012 2.144 4.81612C2.048 4.91212 2 5.02945 2 5.16812ZM3.776 8.12812C3.776 8.26679 3.824 8.38412 3.92 8.48012C4.016 8.57612 4.13333 8.62412 4.272 8.62412H11.392C11.5307 8.62412 11.648 8.57612 11.744 8.48012C11.84 8.38412 11.888 8.26679 11.888 8.12812C11.888 7.98945 11.84 7.87212 11.744 7.77612C11.648 7.68012 11.5307 7.63212 11.392 7.63212H4.272C4.13333 7.63212 4.016 7.68012 3.92 7.77612C3.824 7.87212 3.776 7.98945 3.776 8.12812ZM6.656 10.5921C6.51733 10.5921 6.4 10.6401 6.304 10.7361C6.19733 10.8321 6.144 10.9495 6.144 11.0881C6.144 11.2268 6.19733 11.3441 6.304 11.4401C6.4 11.5361 6.51733 11.5841 6.656 11.5841H9.024C9.16267 11.5841 9.28 11.5361 9.376 11.4401C9.472 11.3441 9.52 11.2268 9.52 11.0881C9.52 10.9495 9.472 10.8321 9.376 10.7361C9.28 10.6401 9.16267 10.5921 9.024 10.5921H6.656Z"
      fill={color}
    />
  </Svg>
);

// Empty-results magnifier — exact Figma path (alpha mask over #0C4D91,
// drawn as the masked shape).
const EmptySearchIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Path
      d="M17.496 10.992C17.496 12.176 17.208 13.264 16.632 14.256C16.04 15.248 15.248 16.04 14.256 16.632C13.264 17.208 12.184 17.496 11.016 17.496C9.832 17.496 8.744 17.208 7.752 16.632C6.76 16.04 5.976 15.248 5.4 14.256C4.808 13.264 4.512 12.184 4.512 11.016C4.512 9.832 4.808 8.744 5.4 7.752C5.976 6.744 6.752 5.952 7.728 5.376C8.736 4.784 9.832 4.488 11.016 4.488C12.184 4.488 13.272 4.784 14.28 5.376C15.256 5.952 16.04 6.744 16.632 7.752C17.208 8.744 17.496 9.824 17.496 10.992ZM17.592 15.528C18.04 14.872 18.392 14.16 18.648 13.392C18.888 12.624 19.008 11.824 19.008 10.992C19.008 9.552 18.64 8.208 17.904 6.96C17.2 5.76 16.24 4.8 15.024 4.08C13.792 3.36 12.448 3 10.992 3C9.536 3 8.192 3.36 6.96 4.08C5.76 4.8 4.8 5.76 4.08 6.96C3.36 8.192 3 9.536 3 10.992C3 12.448 3.36 13.792 4.08 15.024C4.8 16.24 5.76 17.2 6.96 17.904C8.208 18.64 9.552 19.008 10.992 19.008C11.84 19.008 12.664 18.88 13.464 18.624C14.232 18.368 14.944 18.008 15.6 17.544L19.008 20.616C19.296 20.856 19.632 20.976 20.016 20.976C20.384 20.96 20.704 20.816 20.976 20.544C21.248 20.256 21.384 19.912 21.384 19.512C21.368 19.112 21.208 18.776 20.904 18.504L17.592 15.528Z"
      fill={DARK_BLUE}
    />
  </Svg>
);

// Active-view chip bookmark — exact Figma (2026-12-08): 12x14 frame, 10x12
// outline, 1.5 black stroke, round caps/joins. The exported path sits at 0,0
// inside a 12x14 clip, which would cut off half the stroke on the top and
// left edges, so it's drawn 1px in (centred in the frame) here.
const BookmarkIcon = () => (
  <Svg width={12} height={14} viewBox="0 0 12 14" fill="none">
    <Path
      d="M1 1H11V13L6 9.5L1 13V1Z"
      stroke="#000000" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"
    />
  </Svg>
);

// col[created] keys → readable chip / summary text.
const CREATED_LABELS: Record<string, string> = {
  '7d': 'Added in last 7 days',
  '30d': 'Added in last 30 days',
  '90d': 'Added in last 90 days',
  year: 'Added this year',
};

/** Every active filter value as a flat {key, value, label} list. */
const filterChipsOf = (filters: PMFilters, memberName: (id: string) => string = id => id) =>
  Object.entries(filters).flatMap(([key, v]) => {
    const vals = Array.isArray(v) ? v : v ? [v] : [];
    return vals.map(value => ({
      key,
      value: String(value),
      label:
        key === 'created'
          ? CREATED_LABELS[String(value)] ?? String(value)
          : key === 'member'
            ? memberName(String(value)) // chip shows the name, not the user id
            : key === 'desc'
              ? `Contains “${value}”`
              : String(value),
    }));
  });

// ─── "How the PMDirectory works" content (Figma, expanded state) ─────────────
const HOW_IT_WORKS =
  'Each result is one project. Projects added to member profiles are visible here to signed-in members. Search and filters apply to each project.';

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

// ─── Row ────────────────────────────────────────────────────────────────────
const ListingRow = React.memo(({item, onPress}: {item: PMListing; onPress: (i: PMListing) => void}) => (
  <TouchableOpacity style={s.row} activeOpacity={0.7} onPress={() => onPress(item)}>
    {item.avatar ? (
      <Image source={{uri: item.avatar}} style={s.avatar} />
    ) : (
      <View style={[s.avatar, s.avatarFallback]}>
        <Text style={s.avatarInitials}>{item.initials || initials(item.member)}</Text>
      </View>
    )}
    <View style={s.rowBody}>
      <Text style={s.rowTitle} numberOfLines={1}>{item.project}</Text>
      <Text style={s.rowMember} numberOfLines={1}>
        {item.title ? `${item.member} · ${item.title}` : item.member}
      </Text>
      {(!!item.country || !!item.year) && (
        <View style={s.rowMeta}>
          {!!flagEmoji(item.cc) && (
            <View style={s.flagBox}>
              <Text style={s.flagEmoji}>{flagEmoji(item.cc)}</Text>
            </View>
          )}
          {!!item.country && <Text style={s.rowCountry} numberOfLines={1}>{item.country}</Text>}
          {!!item.year && <Text style={s.rowYear}>{item.country ? ` · ${item.year}` : item.year}</Text>}
        </View>
      )}
    </View>
    <ChevronRight />
  </TouchableOpacity>
));

// ─── Saved Views sheet + save-as-new-view prompt ───────────────────────────
// No Figma spec was given for this interaction, so it reuses the existing
// sort-sheet visual language (same overlay/sheet/row styles as SortSheet in
// forumStyleControls) rather than inventing a new look.
const ViewsSheet = ({
  visible,
  views,
  activeId,
  onSelect,
  onDelete,
  onSaveCurrent,
  canSave,
  undoVisible,
  onUndo,
  onClose,
}: {
  visible: boolean;
  views: PMSavedView[];
  activeId: string;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onSaveCurrent: () => void;
  /** False when there's nothing new to save. */
  canSave: boolean;
  undoVisible: boolean;
  onUndo: () => void;
  onClose: () => void;
}) => {
  const hasActiveView = activeId !== 'all' && views.some(v => v.id === activeId);
  if (!visible) return null;
  // Figma: the bin deletes straight away and offers "Undo" instead of asking first.
  const confirmDelete = (v: PMSavedView) => onDelete(v.id);
  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
      <View style={s.viewsOverlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
        <View style={s.viewsSheet}>
          <View style={s.viewsHeader}>
            <Text style={s.viewsTitle}>{'Saved Views'}</Text>
            <TouchableOpacity onPress={onClose} style={s.viewsCloseBtn} hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
              <CloseIcon color="#C5C6CC" />
            </TouchableOpacity>
          </View>

          <View style={s.viewsBody}>
            <TouchableOpacity
              style={[s.viewsSaveCard, !canSave && s.viewsSaveCardDisabled]}
              activeOpacity={0.8}
              disabled={!canSave}
              onPress={onSaveCurrent}>
              <View style={s.viewsSaveIcon}>
                <PlusIcon color={canSave ? DARK_BLUE : GREY} />
              </View>
              <View style={s.viewsSaveTextGroup}>
                <Text style={[s.viewsSaveTitle, !canSave && s.viewsSaveTitleDisabled]}>{'Save current view'}</Text>
                <Text style={s.viewsSaveSubtitle}>
                  {canSave
                    ? 'Keeps your search, filters and sort order.'
                    : hasActiveView
                      ? 'Change your search, filters or sort to save a new view.'
                      : 'Add a search, filter or sort to save a view.'}
                </Text>
              </View>
            </TouchableOpacity>

            {views.length > 0 ? (
              <>
                <Text style={[s.viewsSectionLabel, s.mt12]}>{'Your saved views'}</Text>
                <View style={s.mt12}>
                  {views.map(v => (
                    <TouchableOpacity
                      key={v.id}
                      style={[s.viewsRow, activeId === v.id && s.viewsRowActive]}
                      activeOpacity={0.7}
                      onPress={() => onSelect(v.id)}
                      onLongPress={() => confirmDelete(v)}>
                      {activeId === v.id && (
                        <View style={s.viewsCheck}>
                          <ViewCheckIcon />
                        </View>
                      )}
                      <Text style={[s.viewsRowText, activeId === v.id && s.viewsRowTextActive]} numberOfLines={1}>
                        {v.name}
                      </Text>
                      <TouchableOpacity
                        style={s.viewsDeleteBtn}
                        onPress={() => confirmDelete(v)}
                        hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}
                        accessibilityLabel={`Delete ${v.name}`}>
                        <TrashIcon />
                      </TouchableOpacity>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={[s.viewsFootnote, s.mt12]}>
                  {'Saved views keep your search, filters and sort. Only you can see them.'}
                </Text>
                {hasActiveView && (
                  <TouchableOpacity style={s.viewsClearBtn} onPress={() => onSelect('all')} hitSlop={{top: 8, bottom: 8}}>
                    <Text style={s.viewsClearText}>{'Clear View'}</Text>
                  </TouchableOpacity>
                )}
              </>
            ) : (
              <View style={s.viewsEmpty}>
                <Text style={s.viewsEmptyTitle}>{'No saved views yet.'}</Text>
                <Text style={[s.viewsEmptyText, s.mt8]}>
                  {'Save your search, filters and sort to get back to them in one tap.'}
                </Text>
              </View>
            )}
          </View>
        </View>
        <UndoToast visible={undoVisible} message="View deleted" onUndo={onUndo} />
      </View>
    </Modal>
  );
};

// Delete-with-Undo window: the server delete runs after this unless Undo is tapped.
const UNDO_MS = 5000;

// "View deleted · Undo" — the app's shared toast (components/SuccessToast)
// with its Undo action. Rendered inside the Saved Views sheet's Modal while
// it's open (a toast on the screen would sit behind the Modal), and on the
// screen otherwise.
const UndoToast = ({visible, message, onUndo}: {visible: boolean; message: string; onUndo: () => void}) => (
  <SuccessToast visible={visible} message={message} actionLabel="Undo" onAction={onUndo} duration={UNDO_MS - 500} />
);

// Name-the-view sheet — Figma "PMDirectory – Saved Views · Name view"
// (2026-12-01). Bottom sheet that rides above the keyboard.
const SaveViewModal = ({
  visible,
  value,
  saving,
  summary,
  onChangeText,
  onCancel,
  onSave,
}: {
  visible: boolean;
  value: string;
  saving: boolean;
  summary: string;
  onChangeText: (t: string) => void;
  onCancel: () => void;
  onSave: () => void;
}) => {
  if (!visible) return null;
  const canSave = !!value.trim() && !saving;
  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onCancel}>
      <KeyboardAvoidingView
        style={s.viewsOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onCancel} />
        <View style={s.saveSheet}>
          <View style={s.saveHeader}>
            <Text style={s.viewsTitle}>{'Saved Views'}</Text>
            <TouchableOpacity onPress={onCancel} style={s.saveCloseBtn} hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
              <CloseIcon color="#C5C6CC" />
            </TouchableOpacity>
          </View>

          <View style={s.saveBody}>
            <Text style={s.saveLabel}>{'View name'}</Text>
            <TextInput
              style={s.saveInput}
              value={value}
              onChangeText={onChangeText}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={() => { if (canSave) onSave(); }}
              selectionColor={DARK_BLUE}
            />
            {!!summary && (
              <View style={[s.saveSummary, s.mt12]}>
                <FilterIcon color={GREY} />
                <Text style={s.saveSummaryText} numberOfLines={2}>{summary}</Text>
              </View>
            )}
            <TouchableOpacity
              style={[s.saveBtn, s.mt12, !canSave && s.saveBtnDisabled]}
              activeOpacity={0.85}
              disabled={!canSave}
              onPress={onSave}>
              {saving
                ? <ActivityIndicator size="small" color="#FFFFFF" />
                : <Text style={s.saveBtnText}>{'Save'}</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={[s.cancelBtn, s.mt12]} activeOpacity={0.7} onPress={onCancel}>
              <Text style={s.cancelBtnText}>{'Cancel'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// ─── Screen ─────────────────────────────────────────────────────────────────
const PMDirectoryScreen = ({navigation, route}: any) => {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [howOpen, setHowOpen] = useState(false);
  const [card, setCard] = useState<PMCard | null>(null);

  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 300);
  const [sort, setSort] = useState<string>('recent');
  const [sorts, setSorts] = useState<string[]>(DEFAULT_SORTS);
  const [filters, setFilters] = useState<PMFilters>({});
  const [facets, setFacets] = useState<PMFacets | null>(null);

  const [items, setItems] = useState<PMListing[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);

  const [sortOpen, setSortOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [viewsOpen, setViewsOpen] = useState(false);

  const [views, setViews] = useState<PMSavedView[]>([]);
  const [activeViewId, setActiveViewId] = useState('all');
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [savingView, setSavingView] = useState(false);

  // "View saved" — the app's shared toast (components/SuccessToast).
  const [toastVisible, setToastVisible] = useState(false);
  const showSavedToast = useCallback(() => setToastVisible(true), []);

  // Ignore responses from superseded requests (fast typing / filter changes).
  const reqId = useRef(0);
  const facetsLoaded = useRef(false);

  const load = useCallback(async (nextPage: number) => {
    const id = ++reqId.current;
    if (nextPage === 1) setLoading(true);
    else setLoadingMore(true);
    setError(false);
    try {
      const res = await getPMDirectory({
        q: debouncedQuery,
        sort,
        filters,
        page: nextPage,
        // Filter options only need fetching once per visit.
        withFacets: !facetsLoaded.current,
      });
      if (id !== reqId.current) return;
      setItems(prev => (nextPage === 1 ? res.items : [...prev, ...res.items]));
      setTotal(res.total);
      setPage(res.page);
      setHasMore(res.hasMore);
      setCard(res.card);
      setSorts(res.sorts);
      if (res.facets) {
        facetsLoaded.current = true;
        setFacets(res.facets);
      }
    } catch (e) {
      if (id !== reqId.current) return;
      if (__DEV__) console.log('[PMDirectory] load error', e);
      setError(true);
    } finally {
      if (id === reqId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [debouncedQuery, sort, filters]);

  useEffect(() => { load(1); }, [load]);

  // Coming back (e.g. from Edit Projects) → refresh so the "Your spot" card
  // and the member's own new projects show up. Skips the initial focus.
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    let first = true;
    const unsub = navigation?.addListener?.('focus', () => {
      if (first) { first = false; return; }
      loadRef.current(1);
    });
    return unsub;
  }, [navigation]);

  const onEndReached = () => {
    if (!loading && !loadingMore && hasMore) load(page + 1);
  };

  // Saved Views — fetched once; errors are non-fatal (default view still works).
  useEffect(() => {
    getSavedViews()
      .then(setViews)
      .catch(e => { if (__DEV__) console.warn('[PMDirectory] saved views load failed', e); });
  }, []);

  // Opened with filters (e.g. "View in PMDirectory" from a project's owner
  // view → {filters: {project: name}}): start from exactly those filters.
  const routeFilters: PMFilters | undefined = route?.params?.filters;
  useEffect(() => {
    if (!routeFilters) return;
    setQuery('');
    setSort('recent');
    setFilters(routeFilters);
    setActiveViewId('all');
    navigation?.setParams?.({filters: undefined}); // apply once
  }, [routeFilters, navigation]);

  const applyView = (id: string) => {
    if (id === 'all') {
      setQuery('');
      setSort('recent');
      setFilters({});
    } else {
      const v = views.find(x => x.id === id);
      if (v) {
        const {q, sort: s, filters: f} = stateToFilters(v.state);
        setQuery(q);
        setSort(s);
        setFilters(f);
      }
    }
    setActiveViewId(id);
    setViewsOpen(false);
  };

  // Delete with Undo: hide the view now, call the server only once the
  // "View deleted · Undo" toast has gone without Undo being tapped.
  const pendingDelete = useRef<{view: PMSavedView; index: number; wasActive: boolean; timer: ReturnType<typeof setTimeout>} | null>(null);
  const [undoVisible, setUndoVisible] = useState(false);

  const commitDelete = useCallback(() => {
    const p = pendingDelete.current;
    if (!p) return;
    clearTimeout(p.timer);
    pendingDelete.current = null;
    setUndoVisible(false);
    deleteSavedView(p.view.id).catch(e => {
      if (__DEV__) console.warn('[PMDirectory] delete view failed', e);
      // Server refused — put it back so the list stays truthful.
      setViews(prev => (prev.some(v => v.id === p.view.id) ? prev : [...prev.slice(0, p.index), p.view, ...prev.slice(p.index)]));
    });
  }, []);

  const removeView = (id: string) => {
    const index = views.findIndex(v => v.id === id);
    if (index < 0) return;
    commitDelete(); // one undo at a time — finish any earlier delete first
    const wasActive = activeViewId === id;
    pendingDelete.current = {view: views[index], index, wasActive, timer: setTimeout(commitDelete, UNDO_MS)};
    setViews(prev => prev.filter(v => v.id !== id));
    if (wasActive) setActiveViewId('all');
    setUndoVisible(true);
  };

  const undoDelete = () => {
    const p = pendingDelete.current;
    if (!p) return;
    clearTimeout(p.timer);
    pendingDelete.current = null;
    setUndoVisible(false);
    setViews(prev => [...prev.slice(0, p.index), p.view, ...prev.slice(p.index)]);
    if (p.wasActive) setActiveViewId(p.view.id);
  };

  // Leaving the screen with a delete pending → make it final.
  useEffect(() => () => commitDelete(), [commitDelete]);

  const openSaveModal = () => {
    setSaveName('');
    setViewsOpen(false);
    setSaveModalOpen(true);
  };

  const confirmSaveView = async () => {
    const name = saveName.trim();
    if (!name) return;
    setSavingView(true);
    try {
      const state = filtersToState(query, sort, filters);
      const {view, views: serverViews} = await saveView(name, state);
      // The server is the source of truth for ids/renames/dedup — replace,
      // don't merge.
      setViews(serverViews);
      setActiveViewId(view.id);
      setSaveModalOpen(false);
      showSavedToast();
    } catch (e) {
      if (__DEV__) console.warn('[PMDirectory] save view failed', e);
    } finally {
      setSavingView(false);
    }
  };

  const toggleHow = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setHowOpen(o => !o);
  };

  // Each row is one project → open its Project details (member profile is
  // one tap further, from the member row on that screen).
  const openListing = useCallback((item: PMListing) => {
    navigation?.push('PMProjectDetail', {listing: item});
  }, [navigation]);

  // Filters sheet (Figma 2026-12-06) edits `filters` directly — every facet
  // the backend offers is in it (see components/PMDirectoryFilterSheet).
  // "All …" count = every project in the directory (each project has exactly
  // one owner, so the member counts add up to it).
  const totalAll = useMemo(() => (facets?.members ?? []).reduce((n, m) => n + m.count, 0), [facets]);

  const sortOptions = useMemo(() => sorts.map(id => ({id, label: labelForSort(id)})), [sorts]);
  const sortLabel = sortPillLabel(sort);

  // Active view + filter chips (shown under Sort / Saved Views).
  const activeView = activeViewId === 'all' ? undefined : views.find(v => v.id === activeViewId);
  const memberName = useCallback(
    (id: string) => facets?.members.find(m => String(m.id) === id)?.name ?? 'Member',
    [facets],
  );
  const filterChips = useMemo(() => filterChipsOf(filters, memberName), [filters, memberName]);
  const activeFilterCount = filterChips.length; // one per selected value
  // Applied saved view with nothing changed since → nothing new to save.
  const viewUnchanged = useMemo(() => {
    if (!activeView) return false;
    const saved = stateToFilters(activeView.state);
    return (
      JSON.stringify(filtersToState(query, sort, filters)) ===
      JSON.stringify(filtersToState(saved.q, saved.sort, saved.filters))
    );
  }, [activeView, query, sort, filters]);
  const saveSummary = [
    query.trim() ? `“${query.trim()}”` : '',
    ...filterChips.map(c => c.label),
    sortLabel,
  ].filter(Boolean).join(' · ');

  // No-results "Clear All Filters" — drops every filter (and the applied
  // saved view, whose filters they were); search text and sort stay.
  const clearAllFilters = () => {
    setFilters({});
    setActiveViewId('all');
  };

  const removeFilterChip = (key: string, value: string) => {
    setFilters(prev => {
      const next: Record<string, any> = {...prev};
      const cur = next[key];
      if (Array.isArray(cur)) {
        const rest = cur.filter((x: string) => x !== value);
        if (rest.length) next[key] = rest;
        else delete next[key];
      } else {
        delete next[key];
      }
      return next as PMFilters;
    });
  };

  const resultsText = loading
    ? 'Loading projects…'
    : error
      ? 'Couldn’t load projects'
      : total === 0
        ? 'No projects match your search'
        : `Showing 1–${items.length} of ${total} project${total === 1 ? '' : 's'}`;

  const header = (
    <View>
      {/* ── Heading ── */}
      <View style={[s.block, s.headingBlock]}>
        <Text style={s.h2}>{'Find Project Managers by Industry, Role and Experience'}</Text>
        <View style={[s.accentLine, s.mt16]} />
        <Text style={[s.body, s.mt16]}>
          {'Explore the projects IPM Hub members have delivered. Search by name or project, then narrow the results to find relevant experience. Listings are visible to signed-in Hub members.'}
        </Text>
        <View style={[s.hairline, s.mt16]} />
      </View>

      {/* ── How the PMDirectory works ── */}
      <View style={[s.block, s.card, s.howCard]}>
        <TouchableOpacity style={s.howHeader} onPress={toggleHow} activeOpacity={0.7}>
          <InfoIcon />
          <Text style={s.howTitle}>{'How the PMDirectory works'}</Text>
          <CaretDown open={howOpen} />
        </TouchableOpacity>
        {howOpen && <Text style={s.howText}>{HOW_IT_WORKS}</Text>}
      </View>

      {/* ── Your spot is waiting ── */}
      {/* Copy comes from the API's `card` (it changes with the member's
          state); the Figma wording is only a fallback. */}
      {!!card && (
        <View style={[s.block, s.card, s.spotCard]}>
          <View style={s.spotTextCol}>
            <Text style={s.spotTitle}>{card.title || 'Your spot in the PMDirectory is waiting.'}</Text>
            {!!card.text && <Text style={s.spotSub}>{card.text}</Text>}
          </View>
          <TouchableOpacity
            style={s.spotBtn}
            activeOpacity={0.85}
            onPress={() => navigation?.navigate('EditProjects', {addNew: true})}>
            <Text style={s.spotBtnText}>{card.button || 'Add Your Projects'}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ── Search, sort and results — one group, 16 between rows ── */}
      <View style={s.block}>
        <View style={s.searchRow}>
          <View style={s.searchBar}>
            <SearchIcon />
            <TextInput
              style={s.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Members, projects, roles or orgs"
              placeholderTextColor={NEUTRAL_DARK_LIGHTEST}
              returnKeyType="search"
              autoCorrect={false}
            />
          </View>
          <TouchableOpacity
            style={[s.filterBtn, !facets && s.disabled]}
            activeOpacity={0.8}
            disabled={!facets}
            onPress={() => setFilterOpen(true)}>
            <FilterIcon />
            {activeFilterCount > 0 && (
              <View style={s.filterBadge}>
                <Text style={s.filterBadgeText}>{activeFilterCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        <View style={[s.sortRow, s.mt16]}>
          <TouchableOpacity style={[s.card, s.sortPill]} activeOpacity={0.8} onPress={() => setSortOpen(true)}>
            <Text style={s.sortText} numberOfLines={1}>
              {'Sort by : '}
              <Text style={s.sortTextBold}>{sortLabel}</Text>
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.card, s.viewsPill]} activeOpacity={0.8} onPress={() => setViewsOpen(true)}>
            <Text style={[s.sortText, s.mr6]} numberOfLines={1}>{'Saved Views'}</Text>
            {!!activeView && <View style={s.viewsDot} />}
            <CaretDown />
          </TouchableOpacity>
        </View>

        {(!!activeView || filterChips.length > 0) && (
          <View style={[s.chipsRow, s.mt16]}>
            {!!activeView && (
              <TouchableOpacity style={s.chip} activeOpacity={0.7} onPress={() => applyView('all')}>
                <BookmarkIcon />
                <Text style={[s.chipText, s.chipTextAfterIcon]} numberOfLines={1}>{activeView.name}</Text>
                <Text style={[s.chipText, s.chipClose]}>{'x'}</Text>
              </TouchableOpacity>
            )}
            {filterChips.map(c => (
              <TouchableOpacity
                key={`${c.key}:${c.value}`}
                style={s.chip}
                activeOpacity={0.7}
                onPress={() => removeFilterChip(c.key, c.value)}>
                <Text style={s.chipText} numberOfLines={1}>{c.label}</Text>
                <Text style={[s.chipText, s.chipClose]}>{'x'}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {!(total === 0 && !loading && !error) && (
          <View style={[s.banner, s.mt16]}>
            <CheckCircleIcon />
            <Text style={s.bannerText}>{resultsText}</Text>
          </View>
        )}
      </View>
    </View>
  );

  const empty = loading ? (
    <ActivityIndicator style={s.loader} size="large" color={BUTTON_BLUE} />
  ) : error ? (
    <TouchableOpacity onPress={() => load(1)} style={s.emptyWrap}>
      <Text style={s.emptyText}>{"Couldn't load the directory. Tap to retry."}</Text>
    </TouchableOpacity>
  ) : (
    // Figma "PMDirectory – No results (filters)": padding 32/24, centred, 12 gap.
    <View style={s.noResults}>
      <View style={s.noResultsIcon}>
        <EmptySearchIcon />
      </View>
      <Text style={[s.noResultsText, s.mt12]}>
        {filterChips.length > 0
          ? 'No projects match these filters'
          : query.trim()
            ? 'No projects match your search'
            : 'No projects in the PMDirectory yet'}
      </Text>
      {filterChips.length > 0 && (
        <Text style={[s.noResultsHint, s.mt12]}>{'Try removing one filter, or search by name instead.'}</Text>
      )}
      {filterChips.length > 0 && (
        <TouchableOpacity style={[s.clearFiltersBtn, s.mt12]} activeOpacity={0.85} onPress={clearAllFilters}>
          <Text style={s.clearFiltersText}>{'Clear All Filters'}</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <View style={s.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <AppHeader navigation={navigation} onDrawerOpen={() => setDrawerOpen(true)} />

      <FlatList
        data={loading ? [] : items}
        keyExtractor={i => i.id}
        renderItem={({item}) => <ListingRow item={item} onPress={openListing} />}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={loadingMore ? <ActivityIndicator style={s.footerLoader} color={BUTTON_BLUE} /> : null}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.4}
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        initialNumToRender={12}
        windowSize={9}
      />

      <SortSheet
        visible={sortOpen}
        title="Sort Results by"
        options={sortOptions}
        selectedId={sort}
        onSelect={id => setSort(id)}
        onClose={() => setSortOpen(false)}
      />

      <PMDirectoryFilterSheet
        visible={filterOpen}
        facets={facets}
        totalProjects={totalAll}
        value={filters}
        onApply={setFilters}
        onClose={() => setFilterOpen(false)}
      />

      <ViewsSheet
        visible={viewsOpen}
        views={views}
        activeId={activeViewId}
        onSelect={applyView}
        onDelete={removeView}
        onSaveCurrent={openSaveModal}
        canSave={!viewUnchanged && (!!query.trim() || filterChips.length > 0 || sort !== 'recent')}
        undoVisible={undoVisible && viewsOpen}
        onUndo={undoDelete}
        onClose={() => setViewsOpen(false)}
      />

      <SaveViewModal
        visible={saveModalOpen}
        value={saveName}
        saving={savingView}
        summary={saveSummary}
        onChangeText={setSaveName}
        onCancel={() => setSaveModalOpen(false)}
        onSave={confirmSaveView}
      />

      <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />

      <UndoToast visible={undoVisible && !viewsOpen} message="View deleted" onUndo={undoDelete} />

      <SuccessToast
        visible={toastVisible}
        message="View saved"
        onHide={() => setToastVisible(false)}
      />
    </View>
  );
};

// ─── Styles ─────────────────────────────────────────────────────────────────
const SHADOW = Platform.select({
  ios: {shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 5, shadowOffset: {width: 0, height: 0}},
  android: {elevation: 3},
});

const s = StyleSheet.create({
  root: {flex: 1, backgroundColor: '#FFFFFF'},
  content: {paddingTop: 24, paddingHorizontal: 16, paddingBottom: 40},

  block: {marginBottom: 24, alignSelf: 'stretch'},
  mt16: {marginTop: 16},
  mt8: {marginTop: 8},

  // Heading — Heading/H2 + Body/Body M
  headingBlock: {alignItems: 'center'},
  h2: {color: NAVY, textAlign: 'center', fontFamily: 'Runda-Bold', fontSize: 18, letterSpacing: 0.09},
  body: {color: NAVY, textAlign: 'center', fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18},
  accentLine: {width: 85, height: 1, backgroundColor: '#46B0E3'}, // IPM Light Blue, 85x1
  hairline: {alignSelf: 'stretch', height: 1, backgroundColor: HAIRLINE},

  // Shared white card — Drop Shadow - Boxes
  card: {backgroundColor: '#FFFFFF', borderRadius: 5, ...SHADOW},

  howCard: {paddingVertical: 12, paddingHorizontal: 16},
  howHeader: {flexDirection: 'row', alignItems: 'center'},
  howTitle: {flex: 1, marginLeft: 8, color: NAVY, fontFamily: 'Runda-Medium', fontSize: 14}, // Heading/H4
  howText: {marginTop: 8, color: NAVY, fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16}, // Body/Body S

  spotCard: {flexDirection: 'row', alignItems: 'center', padding: 16},
  spotTextCol: {flex: 1, marginRight: 12},
  spotTitle: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 14}, // Heading/H4
  spotSub: {marginTop: 4, color: DARK_GREY, fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16}, // Caption/Caption
  spotBtn: {height: 36, paddingHorizontal: 16, borderRadius: 50, backgroundColor: DARK_BLUE, alignItems: 'center', justifyContent: 'center'},
  spotBtnText: {color: '#FFFFFF', fontFamily: 'Runda-Medium', fontSize: 12}, // Action/Action M

  // Search bar + filter button
  searchRow: {flexDirection: 'row', alignItems: 'center'},
  searchBar: {
    flex: 1, height: 36, flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, borderRadius: 5, borderWidth: 1, borderColor: NEUTRAL_DARK_LIGHTEST,
  },
  searchInput: {
    flex: 1, marginLeft: 16, paddingVertical: 0, height: 34,
    color: NAVY, fontFamily: 'Runda-Normal', fontSize: 14,
  },
  filterBtn: {
    marginLeft: 12, height: 36, paddingHorizontal: 12, flexDirection: 'row',
    justifyContent: 'center', alignItems: 'center', gap: 8,
    borderRadius: 5, borderWidth: 1, borderColor: NEUTRAL_DARK_LIGHTEST,
  },
  filterBadge: {
    width: 20, height: 20, borderRadius: 100, backgroundColor: '#46B0E3' /* Light-Blue */,
    alignItems: 'center', justifyContent: 'center',
  },
  filterBadgeText: {
    color: '#FFFFFF' /* Neutral-Light-Lightest */,
    fontFamily: 'Runda-Medium', fontSize: 14, // Heading/H4
  },

  // Sort by / Saved Views — white boxes with Drop Shadow - Boxes
  sortRow: {flexDirection: 'row', alignItems: 'stretch'},
  sortPill: {flex: 1, minHeight: 42, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', marginRight: 12},
  viewsPill: {height: 42, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center'},
  sortText: {color: NAVY, fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18}, // Body/Body M
  sortTextBold: {fontFamily: 'Runda-Medium'}, // Heading/H4
  mr6: {marginRight: 6},

  // Results banner
  banner: {
    flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 5,
    backgroundColor: '#EEF7FC', ...SHADOW,
  },
  bannerText: {marginLeft: 8, color: NAVY, fontFamily: 'Runda-Medium', fontSize: 12}, // Heading/H5

  // List rows — min 64, padding 12/4, 12 gap, bottom border
  row: {
    flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingVertical: 12, paddingHorizontal: 4,
    borderBottomWidth: 1, borderBottomColor: HAIRLINE, backgroundColor: '#FFFFFF',
  },
  avatar: {width: 40, height: 40, borderRadius: 100, backgroundColor: 'lightgray'},
  avatarFallback: {backgroundColor: HAIRLINE, alignItems: 'center', justifyContent: 'center'},
  avatarInitials: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 13},
  rowBody: {flex: 1, marginHorizontal: 12},
  rowTitle: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 14}, // Heading/H4
  rowMember: {color: NAVY, fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16}, // Body/Body S
  rowMeta: {flexDirection: 'row', alignItems: 'center'},
  flagBox: {width: 21, height: 14, marginRight: 6, alignItems: 'center', justifyContent: 'center', overflow: 'hidden'},
  flagEmoji: {fontSize: 13, lineHeight: 16, includeFontPadding: false},
  rowCountry: {flexShrink: 1, color: NAVY, fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16},
  rowYear: {color: NEUTRAL_DARK_LIGHTEST, fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16},

  loader: {marginTop: 24},
  disabled: {opacity: 0.5},
  footerLoader: {marginVertical: 16},
  emptyWrap: {paddingVertical: 24, alignItems: 'center'},
  emptyText: {color: GREY, fontFamily: 'Runda-Normal', fontSize: 13, textAlign: 'center'},

  // Saved Views sheet — no Figma spec for this one; borrows the app's
  // existing sort-sheet look (overlay/rounded sheet/centered title).
  viewsOverlay: {flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'flex-end'},
  viewsSheet: {backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 34},
  // Full-width hairline under the title (Figma).
  viewsHeader: {height: 56, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: HAIRLINE},
  viewsTitle: {color: DARK_BLUE, textAlign: 'center', fontFamily: 'Runda-Medium', fontSize: 16, lineHeight: 20, letterSpacing: 0.08},
  viewsCloseBtn: {position: 'absolute', right: 20, padding: 4},
  // Body — Figma: padding 16, 12 between blocks.
  viewsBody: {padding: 16, alignSelf: 'stretch'},
  // "Save current view" card — exact spec (2026-11-26):
  // padding: 12px 16px; align-items: center; gap: 8px; align-self: stretch;
  // border-radius: 5px; border: 1px solid #E8E9F1 (Neutral-Light-Medium)
  // Disabled (nothing to save) — 2026-12-06: align-items flex-start,
  // background Neutral Light / Light #F8F9FE, grey plus.
  viewsSaveCard: {
    flexDirection: 'row', alignItems: 'flex-start',
    paddingVertical: 12, paddingHorizontal: 16, alignSelf: 'stretch',
    borderRadius: 5, borderWidth: 1, borderColor: '#E8E9F1', backgroundColor: '#FFFFFF',
  },
  viewsSaveCardDisabled: {backgroundColor: '#F8F9FE'},
  viewsSaveIcon: {marginRight: 8, marginTop: 1},
  viewsSaveTextGroup: {flex: 1},
  viewsSaveTitle: {color: DARK_BLUE, fontFamily: 'Runda-Medium', fontSize: 14}, // Heading/H4
  viewsSaveTitleDisabled: {color: GREY},
  viewsSaveSubtitle: {
    color: '#7C86A1' /* Dark Grey */, fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, // Body/Body S
  },
  viewsSectionLabel: {color: '#7C86A1' /* Dark Grey */, fontFamily: 'Runda-Medium', fontSize: 12},
  // Row — Figma 2026-12-06: 56 tall, padding 6/0/6/20, 10 gap; selected row
  // #EEF7FC with radius 5. Name: Body M navy, one line.
  viewsRow: {height: 56, paddingVertical: 6, paddingLeft: 20, paddingRight: 0, flexDirection: 'row', alignItems: 'center', borderRadius: 5},
  viewsRowActive: {backgroundColor: '#EEF7FC'},
  viewsRowText: {flex: 1, color: NAVY, fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18}, // Body/Body M
  viewsCheck: {marginRight: 8},
  viewsRowTextActive: {color: DARK_BLUE, fontFamily: 'Runda-Medium'}, // Heading/H4, Dark Blue (Figma 2026-12-08)
  viewsClearBtn: {marginTop: 16, alignSelf: 'center', height: 40, paddingHorizontal: 16, justifyContent: 'center'},
  viewsClearText: {color: DARK_BLUE, fontFamily: 'Runda-Medium', fontSize: 12}, // Action/Action M
  // Blue dot on the Saved Views pill while a view is applied — exact Figma (2026-12-06): 8×8, Light Blue.
  viewsDot: {width: 8, height: 8, borderRadius: 4, backgroundColor: '#46B0E3', marginRight: 6},
  viewsDeleteBtn: {marginLeft: 10, paddingHorizontal: 12, height: 44, justifyContent: 'center'},
  viewsFootnote: {color: '#7C86A1', fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16}, // Body/Body S
  // Empty (no saved views) — matched to the Figma frame.
  viewsEmpty: {paddingVertical: 32, paddingHorizontal: 8, alignItems: 'center'},
  viewsEmptyTitle: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 14, textAlign: 'center'}, // Heading/H4
  viewsEmptyText: {color: '#7C86A1', fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, textAlign: 'center'}, // Body/Body S

  // Name-view sheet — exact spec (2026-12-01).
  saveSheet: {backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: Platform.OS === 'ios' ? 8 : 0},
  // Header: height 56; padding 18 24 16.5; title centred, close on the right.
  saveHeader: {
    height: 56, paddingTop: 18, paddingBottom: 16.5, paddingHorizontal: 24,
    alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center',
    borderBottomWidth: 1, borderBottomColor: HAIRLINE,
  },
  saveCloseBtn: {position: 'absolute', right: 24, top: 18},
  // Body: padding 16; column; gap 12 (as margins — gap is flaky on Android here).
  saveBody: {padding: 16, alignSelf: 'stretch', alignItems: 'stretch'},
  mt12: {marginTop: 12},
  saveLabel: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 12, marginBottom: 12}, // Heading/H5
  // Input: height 48; padding 12 16; radius 5; 1.5px Dark Blue border.
  saveInput: {
    height: 48, paddingVertical: 12, paddingHorizontal: 16, alignSelf: 'stretch',
    borderRadius: 5, borderWidth: 1.5, borderColor: DARK_BLUE,
    color: NAVY, fontFamily: 'Runda-Normal', fontSize: 14,
  },
  saveSummary: {flexDirection: 'row', alignItems: 'center'},
  saveSummaryText: {flex: 1, marginLeft: 8, color: GREY, fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16},
  // Save: height 40; padding 12 16; radius 50; Dark Blue; 0.4 opacity when disabled.
  saveBtn: {
    height: 40, paddingVertical: 12, paddingHorizontal: 16, alignSelf: 'stretch',
    borderRadius: 50, backgroundColor: DARK_BLUE, alignItems: 'center', justifyContent: 'center',
  },
  saveBtnDisabled: {opacity: 0.4},
  saveBtnText: {color: '#FFFFFF', fontFamily: 'Runda-Medium', fontSize: 12}, // Action/Action M
  // Cancel: height 40; padding 12 16; text-only, Dark Blue.
  cancelBtn: {height: 40, paddingVertical: 12, paddingHorizontal: 16, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center'},
  cancelBtnText: {color: DARK_BLUE, fontFamily: 'Runda-Medium', fontSize: 12}, // Action/Action M

  // Active view / filter chips — Figma filter tab (2026-12-06): 27.77 tall,
  // padding 3.56/10.68, gap 7.12, radius 3.56, 0.855 border #C5C6CC on
  // Neutral Light / Light #F8F9FE; label Heading/H5 (12, 500, navy).
  chipsRow: {flexDirection: 'row', flexWrap: 'wrap', marginBottom: -8},
  chip: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', maxWidth: '100%',
    height: 27.773, paddingVertical: 3.561, paddingHorizontal: 10.682, marginRight: 8, marginBottom: 8,
    borderRadius: 3.561, borderWidth: 0.855, borderColor: '#C5C6CC', backgroundColor: '#F8F9FE',
  },
  chipText: {flexShrink: 1, color: NAVY, fontFamily: 'Runda-Medium', fontSize: 12}, // Heading/H5
  chipTextAfterIcon: {marginLeft: 7.121},
  // Remove "x" — Figma (2026-12-08): the letter x in Heading/H5 (12, 500), Navy.
  chipClose: {marginLeft: 7.121, flexShrink: 0},

  // No results (filters)
  noResults: {paddingVertical: 32, paddingHorizontal: 24, alignItems: 'center', alignSelf: 'stretch'},
  // Magnifier circle — exact Figma (2026-12-06): 48×48, radius 24, Neutral Light / Light #F8F9FE.
  noResultsIcon: {width: 48, height: 48, borderRadius: 24, backgroundColor: '#F8F9FE', alignItems: 'center', justifyContent: 'center'},
  // No results — exact Figma (2026-12-07): padding 32/24, centred, 12 gap.
  // "Clear All Filters": 36 tall, padding 12/16, radius 50, 1px Dark Blue
  // outline, Dark Blue Action M (12, 500) text.
  clearFiltersBtn: {
    // Fixed 36 tall, so no vertical padding: 12 top + 12 bottom + borders left
    // ~10px for the text and clipped it. The height centres it instead.
    height: 36, paddingHorizontal: 16, borderRadius: 50,
    borderWidth: 1, borderColor: DARK_BLUE, alignItems: 'center', justifyContent: 'center',
  },
  clearFiltersText: {color: DARK_BLUE, fontFamily: 'Runda-Medium', fontSize: 12, lineHeight: 16},
  noResultsText: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 14, textAlign: 'center'}, // Heading/H4
  noResultsHint: {color: '#7C86A1', fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, textAlign: 'center'}, // Body/Body S, Dark Grey
});

export default PMDirectoryScreen;
