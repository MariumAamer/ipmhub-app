/* eslint-disable prettier/prettier */
// Shared search row + filter / sort sheets. Visual spec is copied 1:1 from
// ForumsScreen (the reference UI) so every search bar, filter sheet and sort
// sheet in the app looks identical. Change the look here, not per screen.
import React, {useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  FlatList,
  ScrollView,
  Dimensions,
  ViewStyle,
  Platform,
} from 'react-native';
import {SafeAreaProvider, useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg, {Path} from 'react-native-svg';
import {SearchIcon, FilterIcon} from './forumsIcons';

const {height: SCREEN_HEIGHT} = Dimensions.get('window');

// Sheet-close "✕" — exact Figma path (2026-11-26, from the PMDirectory Sort
// sheet spec). Used by every sheet's close button below; pass the color each
// context already used so this is a pure glyph→vector swap, no recolor.
export const CloseIcon = ({color = '#C5C6CC'}: {color?: string}) => (
  <Svg width={20} height={20} viewBox="0 0 20 20" fill="none">
    <Path
      d="M5.79914 6.67986L9.01914 9.89981L5.79914 13.0998C5.67914 13.2198 5.61914 13.3664 5.61914 13.5397C5.61914 13.7131 5.67914 13.8597 5.79914 13.9797C5.91914 14.0997 6.06581 14.1597 6.23914 14.1597C6.41247 14.1597 6.55914 14.0997 6.67914 13.9797L9.89914 10.7798L13.0991 13.9797C13.2191 14.0997 13.3658 14.1597 13.5391 14.1597C13.7125 14.1597 13.8591 14.0997 13.9791 13.9797C14.0991 13.8597 14.1591 13.7131 14.1591 13.5397C14.1591 13.3664 14.0991 13.2198 13.9791 13.0998L10.7791 9.89981L13.9791 6.67986C14.0991 6.55986 14.1591 6.41319 14.1591 6.23986C14.1591 6.06653 14.0991 5.91987 13.9791 5.79987C13.8591 5.67987 13.7125 5.61987 13.5391 5.61987C13.3658 5.61987 13.2191 5.67987 13.0991 5.79987L9.89914 8.99982L6.67914 5.79987C6.55914 5.67987 6.41247 5.61987 6.23914 5.61987C6.06581 5.61987 5.91914 5.67987 5.79914 5.79987C5.67914 5.91987 5.61914 6.06653 5.61914 6.23986C5.61914 6.41319 5.67914 6.55986 5.79914 6.67986Z"
      fill={color}
    />
  </Svg>
);

// ─── Search + filter row ────────────────────────────────────────────────────
export interface SearchRowButton {
  icon?: React.ReactNode; // defaults to the Forums filter icon
  onPress: () => void;
  badge?: number;
}

export const SearchFilterRow = ({
  value,
  onChangeText,
  placeholder = 'Search',
  onSubmitEditing,
  buttons,
  style,
}: {
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  onSubmitEditing?: () => void;
  buttons?: SearchRowButton[];
  style?: ViewStyle;
}) => (
  <View style={[st.searchRow, style]}>
    <View style={st.searchBar}>
      <SearchIcon />
      <TextInput
        style={st.searchInput}
        placeholder={placeholder}
        placeholderTextColor="#8F9098"
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmitEditing}
        returnKeyType="search"
      />
    </View>
    {(buttons || []).map((b, i) => (
      <TouchableOpacity key={i} style={st.filterBtn} onPress={b.onPress} activeOpacity={0.8}>
        {b.icon || <FilterIcon />}
        {b.badge ? (
          <View style={st.badge}>
            <Text style={st.badgeText}>{b.badge}</Text>
          </View>
        ) : null}
      </TouchableOpacity>
    ))}
  </View>
);

// A Modal is its own native window, so the sheets get their own
// SafeAreaProvider. This spacer keeps the last row / Continue button clear of
// the iOS home indicator (Android keeps its existing spacing).
const BottomInset = () => {
  const insets = useSafeAreaInsets();
  return <View style={{height: Platform.OS === 'ios' ? insets.bottom : 0}} />;
};

// ─── Sheet frame (overlay + rounded sheet + centered title + ✕) ─────────────
const SheetFrame = ({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) => {
  if (!visible) return null;
  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
      <SafeAreaProvider>
        <View style={st.overlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
          <View style={st.sheet}>
            <View style={st.sheetHeader}>
              <Text style={st.sheetTitle}>{title}</Text>
              <TouchableOpacity onPress={onClose} style={st.closeBtn} hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                <CloseIcon color="#8F9098" />
              </TouchableOpacity>
            </View>
            {children}
            <BottomInset />
          </View>
        </View>
      </SafeAreaProvider>
    </Modal>
  );
};

const ContinueButton = ({label = 'Continue', onPress}: {label?: string; onPress: () => void}) => (
  <TouchableOpacity onPress={onPress} style={st.continueBtn}>
    <Text style={st.continueText}>{label}</Text>
  </TouchableOpacity>
);

const Row = ({
  label,
  count,
  selected,
  onPress,
  icon,
  disabled,
}: {
  label: string;
  count?: number | null;
  selected: boolean;
  onPress: () => void;
  icon?: React.ReactNode;
  disabled?: boolean;
}) => (
  <TouchableOpacity
    disabled={disabled}
    style={[st.row, selected && st.rowActive, disabled && {opacity: 0.4}]}
    onPress={onPress}>
    {icon ? <View style={st.rowIcon}>{icon}</View> : null}
    <View style={st.rowTextGroup}>
      <Text style={[st.rowText, selected && st.rowTextActive]}>{label}</Text>
      {count != null ? <Text style={st.rowCount}>{` (${count})`}</Text> : null}
    </View>
  </TouchableOpacity>
);

// ─── Single-select filter sheet ─────────────────────────────────────────────
export interface SheetItem {
  id: string;
  label: string;
  count?: number | null;
  icon?: (color: string) => React.ReactNode;
}

export const FilterSheet = ({
  visible,
  title,
  items,
  selectedId,
  onApply,
  onClose,
  sectionLabel,
  applyOnTap = false,
}: {
  visible: boolean;
  title: string;
  items: SheetItem[];
  selectedId: string | null;
  onApply: (id: string) => void;
  onClose: () => void;
  sectionLabel?: string;
  // true = tapping a row applies it and closes the sheet (no Continue button).
  applyOnTap?: boolean;
}) => {
  const [draft, setDraft] = useState<string | null>(selectedId);
  useEffect(() => {
    if (visible) setDraft(selectedId);
  }, [visible, selectedId]);
  return (
    <SheetFrame visible={visible} title={title} onClose={onClose}>
      {sectionLabel ? <Text style={st.sectionLabel}>{sectionLabel}</Text> : null}
      <FlatList
        data={items}
        keyExtractor={i => i.id || 'all'}
        style={{maxHeight: 360}}
        renderItem={({item}) => {
          const sel = (draft ?? '') === item.id;
          return (
            <Row
              label={item.label}
              count={item.count}
              selected={sel}
              icon={item.icon ? item.icon(sel ? '#0C4D91' : '#192546') : null}
              onPress={() => {
                if (applyOnTap) {
                  onApply(item.id);
                  onClose();
                } else {
                  setDraft(item.id);
                }
              }}
            />
          );
        }}
      />
      {applyOnTap ? null : (
        <ContinueButton
          onPress={() => {
            onApply(draft ?? '');
            onClose();
          }}
        />
      )}
    </SheetFrame>
  );
};

// ─── Multi-select filter sheet (tags) ───────────────────────────────────────
export const MultiFilterSheet = ({
  visible,
  title,
  sectionLabel,
  items,
  selectedIds,
  onApply,
  onClose,
}: {
  visible: boolean;
  title: string;
  sectionLabel?: string;
  items: SheetItem[];
  selectedIds: string[];
  onApply: (ids: string[]) => void;
  onClose: () => void;
}) => {
  const [draft, setDraft] = useState<string[]>(selectedIds);
  useEffect(() => {
    if (visible) setDraft(selectedIds);
  }, [visible, selectedIds]);
  const toggle = (id: string) =>
    setDraft(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id]));
  return (
    <SheetFrame visible={visible} title={title} onClose={onClose}>
      {sectionLabel ? <Text style={st.sectionLabel}>{sectionLabel}</Text> : null}
      <FlatList
        data={items}
        keyExtractor={i => i.id}
        style={{maxHeight: 360}}
        renderItem={({item}) => (
          <Row
            label={item.label}
            count={item.count}
            selected={draft.includes(item.id)}
            onPress={() => toggle(item.id)}
          />
        )}
      />
      <ContinueButton
        label="Continue"
        onPress={() => {
          onApply(draft);
          onClose();
        }}
      />
      <TouchableOpacity style={st.clearBtn} onPress={() => setDraft([])}>
        <Text style={st.clearText}>{'Clear All'}</Text>
      </TouchableOpacity>
    </SheetFrame>
  );
};

// ─── Grouped single-select-per-group filter sheet (Courses) ─────────────────
export interface SheetGroup {
  key: string; // param name
  label: string;
  items: (SheetItem & {disabled?: boolean})[];
}

export const GroupedFilterSheet = ({
  visible,
  title = 'Filters',
  groups,
  selected,
  onApply,
  onClose,
}: {
  visible: boolean;
  title?: string;
  groups: SheetGroup[];
  selected: Record<string, string>;
  onApply: (map: Record<string, string>) => void;
  onClose: () => void;
}) => {
  const [draft, setDraft] = useState<Record<string, string>>(selected);
  useEffect(() => {
    if (visible) setDraft(selected);
  }, [visible, selected]);
  const pick = (key: string, id: string) =>
    setDraft(p => {
      const n = {...p};
      if (n[key] === id) delete n[key];
      else n[key] = id;
      return n;
    });
  return (
    <SheetFrame visible={visible} title={title} onClose={onClose}>
      <ScrollView style={{maxHeight: SCREEN_HEIGHT * 0.55}} showsVerticalScrollIndicator={false}>
        {groups.map(g => (
          <View key={g.key} style={{marginBottom: 8}}>
            <Text style={st.sectionLabel}>{g.label}</Text>
            {g.items.map(it => (
              <Row
                key={it.id}
                label={it.label}
                count={it.count || null}
                disabled={it.disabled}
                selected={draft[g.key] === it.id}
                onPress={() => pick(g.key, it.id)}
              />
            ))}
          </View>
        ))}
      </ScrollView>
      <ContinueButton
        label="Apply Filters"
        onPress={() => {
          onApply(draft);
          onClose();
        }}
      />
      <TouchableOpacity style={st.clearBtn} onPress={() => setDraft({})}>
        <Text style={st.clearText}>{'Clear filters'}</Text>
      </TouchableOpacity>
    </SheetFrame>
  );
};

// ─── Sort sheet (tap a row = select + close) ────────────────────────────────
export const SortSheet = ({
  visible,
  title = 'Sort by',
  options,
  selectedId,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title?: string;
  options: {id: string; label: string}[];
  selectedId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}) => {
  if (!visible) return null;
  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
      <SafeAreaProvider>
      <View style={st.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
        <View style={st.sortSheet}>
          <View style={st.sortHeader}>
            <Text style={st.sortTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose} style={st.sortCloseBtn} hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
              <CloseIcon color="#C5C6CC" />
            </TouchableOpacity>
          </View>
          <View style={st.sortDivider} />
          {options.map(o => {
            const sel = selectedId === o.id;
            return (
              <TouchableOpacity
                key={o.id}
                style={[st.sortRow, sel && st.sortRowActive]}
                onPress={() => {
                  onSelect(o.id);
                  onClose();
                }}>
                <Text style={[st.sortRowText, sel && st.sortRowTextActive]}>{o.label}</Text>
              </TouchableOpacity>
            );
          })}
          <BottomInset />
        </View>
      </View>
      </SafeAreaProvider>
    </Modal>
  );
};

const st = StyleSheet.create({
  // Search row — identical to ForumsScreen
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    borderWidth: 1,
    borderColor: '#C5C6CC',
    gap: 8,
  },
  searchInput: {flex: 1, fontSize: 14, color: '#192546', fontFamily: 'Runda'},
  filterBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#C5C6CC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#46B0E3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {color: '#FFFFFF', fontFamily: 'Runda', fontSize: 11, fontWeight: '700'},

  // Sheets — identical to ForumsScreen FilterSheet / SortSheet
  overlay: {flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'flex-end'},
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  sheetHeader: {height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center'},
  sheetTitle: {
    color: '#0C4D91',
    textAlign: 'center',
    fontFamily: 'Runda',
    fontSize: 16,
    fontWeight: '500',
    lineHeight: 20,
    letterSpacing: 0.08,
  },
  closeBtn: {position: 'absolute', right: 0, padding: 4},
  sectionLabel: {
    color: '#192546',
    fontFamily: 'Runda',
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  row: {flexDirection: 'row', alignItems: 'center', height: 41, paddingHorizontal: 4, borderRadius: 5},
  rowActive: {backgroundColor: '#EEF7FC'},
  rowIcon: {width: 24, alignItems: 'center', marginRight: 8},
  rowTextGroup: {flexDirection: 'row', alignItems: 'baseline', flex: 1},
  rowText: {color: '#192546', fontFamily: 'Runda', fontSize: 14, fontWeight: '400', lineHeight: 18},
  rowTextActive: {color: '#0C4D91', fontWeight: '500'},
  rowCount: {color: '#8F9098', fontFamily: 'Runda', fontSize: 14},
  continueBtn: {
    marginTop: 12,
    borderRadius: 50,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: '#0C4D91',
  },
  continueText: {color: '#FFFFFF', fontSize: 14, fontWeight: '700', fontFamily: 'Runda'},
  clearBtn: {alignItems: 'center', paddingVertical: 14},
  clearText: {color: '#8F9098', fontFamily: 'Runda', fontSize: 14, fontWeight: '500'},

  sortSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    alignItems: 'center',
    paddingBottom: 34,
  },
  sortHeader: {
    height: 56,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  sortTitle: {
    // Heading/H3 — matches sheetTitle above; this one was previously 700
    // where sheetTitle is 500, confirmed a bug by the PMDirectory Sort spec.
    color: '#0C4D91',
    textAlign: 'center',
    fontFamily: 'Runda-Medium',
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: 0.08,
  },
  sortCloseBtn: {position: 'absolute', right: 24, padding: 2},
  sortDivider: {height: 1, width: '100%', backgroundColor: '#E8E9F1'},
  sortRow: {
    height: 56,
    width: '100%',
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderRadius: 5,
  },
  sortRowActive: {backgroundColor: '#E8E9F1'},
  // Action/Action L
  sortRowText: {color: '#192546', fontFamily: 'Runda-Medium', fontSize: 14},
  sortRowTextActive: {color: '#46B0E3'},
});
