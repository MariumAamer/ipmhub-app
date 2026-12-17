/* eslint-disable prettier/prettier */
/**
 * editShared.tsx — Shared components for all Edit Profile screens
 * Figma-exact typography, colors, and layout
 *
 * CHANGELOG (this pass):
 * - Field/Dropdown container: padding 16, radius ~8, border #E8E9F1 per
 *   Marium's "profile setting" card spec.
 * - Multiline textarea ("About Me" / "Description"): height 90, grey bg
 *   #E8E9F1, border #C5C6CC, radius 5 per "about us"/"description" spec.
 *   NOTE: the literal Figma padding (12px 15.251px 62px 15.251px) leaves
 *   very little room for actual typed text inside a fixed 90px box — that
 *   much bottom padding reads like it's sized for the empty/placeholder
 *   state only. Used top-aligned text with generous but workable padding
 *   instead of the literal 62px bottom value so typed content stays
 *   readable; flag if this needs to match the literal spec exactly.
 * - Dropdown/SearchableDropdown: chevron hides once a value is selected;
 *   accepts a `placeholder` (so Month/Year show "Month"/"Year" instead of
 *   "Please Select").
 * - SearchableDropdown now navigates to a full-page OptionPicker screen
 *   instead of showing an in-place Modal (Country + Specialities both use
 *   this) — requires a `navigation` prop from here on.
 * - ImageUpload: `placeholder` is now optional. No local asset is required
 *   — with no imageUri and no placeholder passed, a plain empty circle
 *   renders instead (avoids requiring image assets that may not exist,
 *   and matches "leave the image blank, it's from the backend").
 *   Change/Delete Picture buttons restyled: height 38, flex:1 each, radius 5.
 * - SaveBtn: height 40, pill (radius 100), bg #0C4D91.
 * - AddMoreBtn: swapped in the exact plus-in-circle SVG, text color #084D92.
 * - Fonts: Runda-Medium is confirmed to exist (full family: Black, Bold,
 *   Light, Medium, Normal + italics) and is now used for every weight:500
 *   ("Action"/"Heading H5") spec Marium gave — field labels, image-upload
 *   labels, "+Add more", the Add Speciality pill, and OptionPicker list
 *   rows. Runda-Bold stays for actual bold/700 emphasis (CTA button text,
 *   page titles); Runda-Normal for weight:400 body text. Make sure
 *   Runda-Medium is linked in react-native.config.js the same way
 *   Runda-Bold/Runda-Normal already are.
 * - BackBtn now delegates to the single shared BackButton component
 *   (components/BackButton.tsx) instead of drawing its own chevron, so
 *   every Edit* screen/OptionPicker that imports BackBtn from here picks
 *   up the canonical Figma-exact icon automatically.
 */
import React, {useState, useEffect} from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Image, ActivityIndicator, ScrollView,
} from 'react-native';
import Svg, {Path, Circle} from 'react-native-svg';
import {launchImageLibrary} from 'react-native-image-picker';
import {apiRequest} from '../api/apiClient';
import BackButton from './BackButton';
import {ChevronDownIcon} from './forumsIcons';

// ─── Country flags (must be before components) ───────────────────────────────
export const COUNTRY_FLAGS: Record<string, string> = {
  'Afghanistan':'🇦🇫','Albania':'🇦🇱','Algeria':'🇩🇿','Argentina':'🇦🇷',
  'Australia':'🇦🇺','Austria':'🇦🇹','Bangladesh':'🇧🇩','Belgium':'🇧🇪',
  'Brazil':'🇧🇷','Canada':'🇨🇦','Chile':'🇨🇱','China':'🇨🇳',
  'Colombia':'🇨🇴','Croatia':'🇭🇷','Czech Republic':'🇨🇿','Denmark':'🇩🇰',
  'Dominican Republic':'🇩🇴','Egypt':'🇪🇬','Ethiopia':'🇪🇹','Finland':'🇫🇮',
  'France':'🇫🇷','Germany':'🇩🇪','Ghana':'🇬🇭','Greece':'🇬🇷',
  'Hungary':'🇭🇺','India':'🇮🇳','Indonesia':'🇮🇩','Iran':'🇮🇷',
  'Iraq':'🇮🇶','Ireland':'🇮🇪','Israel':'🇮🇱','Italy':'🇮🇹',
  'Japan':'🇯🇵','Jordan':'🇯🇴','Kenya':'🇰🇪','Malaysia':'🇲🇾',
  'Mexico':'🇲🇽','Morocco':'🇲🇦','Netherlands':'🇳🇱','New Zealand':'🇳🇿',
  'Nigeria':'🇳🇬','Norway':'🇳🇴','Pakistan':'🇵🇰','Peru':'🇵🇪',
  'Philippines':'🇵🇭','Poland':'🇵🇱','Portugal':'🇵🇹','Romania':'🇷🇴',
  'Russia':'🇷🇺','Saudi Arabia':'🇸🇦','South Africa':'🇿🇦','South Korea':'🇰🇷',
  'Spain':'🇪🇸','Sri Lanka':'🇱🇰','Sudan':'🇸🇩','Sweden':'🇸🇪',
  'Switzerland':'🇨🇭','Thailand':'🇹🇭','Turkey':'🇹🇷','UAE':'🇦🇪',
  'Uganda':'🇺🇬','UK':'🇬🇧','Ukraine':'🇺🇦','USA':'🇺🇸',
  'Venezuela':'🇻🇪','Vietnam':'🇻🇳','Zimbabwe':'🇿🇼',
};
export const COUNTRIES = Object.keys(COUNTRY_FLAGS).sort();

// ─── Design tokens ────────────────────────────────────────────────────────────
const C = {
  navy:    '#192546',
  blue:    '#46B0E3',
  blueDark:'#0C4D91',
  linkBlue:'#084D92',
  red:     '#ED3241',
  border:  '#E8E9F1',
  descBorder: '#C5C6CC',
  descBg:  '#E8E9F1',
  bg:      '#F5F6FA',
  hint:    '#AAAAAA',
  sub:     '#8F9098',
  white:   '#FFFFFF',
  searchBg:'#F8F9FE',
};

// ─── Back button ──────────────────────────────────────────────────────────────
// Delegates to the single shared BackButton component so this screen family
// stays visually consistent with every other back control in the app.
export const BackBtn = ({onPress}: {onPress: () => void}) => (
  <BackButton onPress={onPress} style={sh.backBtn} />
);

// ─── Page header — H2 + description ──────────────────────────────────────────
export const PageHeader = ({title, subtitle}: {title: string; subtitle?: string}) => (
  <View style={sh.pageHeader}>
    <Text style={sh.pageTitle}>{title}</Text>
    {subtitle ? <Text style={sh.pageSub}>{subtitle}</Text> : null}
  </View>
);

// ─── Field label ──────────────────────────────────────────────────────────────
const FieldLabel = ({label, required, info}: {label: string; required?: boolean; info?: boolean}) => (
  <Text style={sh.fieldLabel}>
    {label}
    {required ? <Text style={sh.required}>{'*'}</Text> : null}
    {info     ? <Text style={sh.info}>{'  ⓘ'}</Text>   : null}
  </Text>
);

// ─── Text field ───────────────────────────────────────────────────────────────
// ─── Inline validation (Figma): red 1.5px border + "This field is required" ──
export const REQUIRED_MSG = 'This field is required';
export const ErrorText = ({text}: {text?: string}) =>
  text ? <Text style={sh.errorText}>{text}</Text> : null;

export const Field = ({
  label, value, onChangeText, placeholder, required,
  multiline, info, keyboardType, error,
}: {
  label: string; value: string; onChangeText: (t: string) => void;
  placeholder?: string; required?: boolean; multiline?: boolean;
  info?: boolean; keyboardType?: any; error?: string;
}) => (
  <View style={sh.fieldWrap}>
    {label ? <FieldLabel label={label} required={required} info={info} /> : null}
    <TextInput
      style={[sh.input, multiline && sh.inputMulti, !!error && sh.inputError]}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder || ''}
      placeholderTextColor={C.hint}
      multiline={multiline}
      keyboardType={keyboardType}
      textAlignVertical={multiline ? 'top' : 'center'}
    />
    <ErrorText text={error} />
  </View>
);

// ─── Chevron (only shown when nothing selected yet) ───────────────────────────
const Chevron = () => <ChevronDownIcon color="#192546" />;

// ─── Dropdown (Month/Year, Employment Type, Location Type, etc.) ─────────────
// Still a local inline picker (short static option lists) — only the
// Country/Specialities searchable pickers moved to a full page.
export const Dropdown = ({
  label, value, options, onSelect, required, placeholder, error, bare,
}: {
  label: string; value: string; options: string[];
  onSelect: (v: string) => void; required?: boolean; placeholder?: string;
  error?: string; // message under the box; '' or ' ' = red border only
  bare?: boolean; // no bottom margin (used inside rows)
}) => {
  const [open, setOpen] = useState(false);
  return (
    <View style={bare ? null : sh.fieldWrap}>
      {label ? <FieldLabel label={label} required={required} /> : null}
      <TouchableOpacity style={[sh.dropdown, error !== undefined && sh.inputError]} onPress={() => setOpen(o => !o)}>
        <Text style={[sh.dropdownText, !value && {color: C.hint}]}>
          {value || placeholder || 'Please Select'}
        </Text>
        {!value && <Chevron />}
      </TouchableOpacity>
      {open && (
        // CONFIRMED bug fix: this used to be a plain View with
        // maxHeight:220 + overflow:'hidden' on inlineOptionBox — that
        // clips anything past 220px, but a plain View has nothing to
        // scroll, so everything past ~5 rows (220 / 41px row height) was
        // simply unreachable (e.g. Month stopped at May, Year showed only
        // the first few years). Now a real ScrollView, so the full
        // MONTHS/YEARS/etc. list is reachable while keeping the same
        // visible height. nestedScrollEnabled matters here since this
        // list sits inside the screen's own outer ScrollView.
        <View style={sh.inlineOptionBox}>
          <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={true} keyboardShouldPersistTaps="handled">
            {options.map(opt => (
              <TouchableOpacity
                key={opt}
                style={sh.inlineOptionRow}
                onPress={() => { onSelect(opt); setOpen(false); }}>
                <Text style={[sh.inlineOptionText, opt === value && {color: C.blueDark, fontFamily: 'Runda-Bold'}]}>
                  {opt}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
      {error && error.trim() ? <ErrorText text={error} /> : null}
    </View>
  );
};

// ─── Searchable dropdown (Country / Specialities) ─────────────────────────────
// Opens a full-page OptionPicker screen instead of an in-place modal.
// `navigation` is now required — every call site needs to pass it through.
export const SearchableDropdown = ({
  label, value, options, onSelect, placeholder, required, showFlags, navigation, pickerTitle, error,
}: {
  label: string; value: string; options: string[];
  onSelect: (v: string) => void; placeholder?: string;
  required?: boolean; showFlags?: boolean; navigation: any; pickerTitle?: string; error?: string;
}) => {
  const openPicker = () => {
    navigation?.navigate('OptionPicker', {
      title: pickerTitle || label,
      options,
      selected: value,
      showFlags: !!showFlags,
      onSelect,
    });
  };

  return (
    <View style={sh.fieldWrap}>
      {label ? <FieldLabel label={label} required={required} /> : null}
      <TouchableOpacity style={[sh.dropdown, !!error && sh.inputError]} onPress={openPicker}>
        <View style={{flexDirection:'row', alignItems:'center', gap:8, flex:1}}>
          {showFlags && value && COUNTRY_FLAGS[value]
            ? <Text style={{fontSize:18}}>{COUNTRY_FLAGS[value]}</Text>
            : null
          }
          <Text style={[sh.dropdownText, !value && {color: C.hint}, {flex:1}]}>
            {value || placeholder || 'Please Select'}
          </Text>
        </View>
        {/* Arrow disappears once a value is selected */}
        {!value && <Chevron />}
      </TouchableOpacity>
      <ErrorText text={error} />
    </View>
  );
};

// ─── Date row (Month + Year) ──────────────────────────────────────────────────
const MONTHS = ['January','February','March','April','May','June',
                'July','August','September','October','November','December'];
const YEARS  = Array.from({length: 50}, (_, i) => String(new Date().getFullYear() - i));

export const DateRow = ({
  label, month, year, onMonth, onYear, required, monthError, yearError,
}: {
  label: string; month: string; year: string;
  onMonth: (m: string) => void; onYear: (y: string) => void; required?: boolean;
  monthError?: string; yearError?: string;
}) => (
  <View style={sh.fieldWrap}>
    {label ? <FieldLabel label={label} required={required} /> : null}
    <View style={{flexDirection:'row', gap:12}}>
      <View style={{flex:1}}>
        <Dropdown label="" bare value={month} options={MONTHS} onSelect={onMonth} placeholder="Month" error={monthError} />
      </View>
      <View style={{flex:1}}>
        <Dropdown label="" bare value={year} options={YEARS} onSelect={onYear} placeholder="Year" error={yearError} />
      </View>
    </View>
  </View>
);

// ─── Back to the previous screen with a toast ────────────────────────────────
// Hands {savedToast: {message, ts}} to the screen we return to; that screen
// shows it with SuccessToast via useSavedToast(route).
export const goBackWithToast = (navigation: any, message: string) => {
  const st = navigation?.getState?.();
  const routes: any[] = st?.routes || [];
  const idx = typeof st?.index === 'number' ? st.index : routes.length - 1;
  const prev = routes[idx - 1];
  if (prev) {
    navigation.navigate({name: prev.name, key: prev.key, params: {...(prev.params || {}), savedToast: {message, ts: Date.now()}}, merge: true});
  } else {
    navigation?.goBack?.();
  }
};
export const useSavedToast = (route: any): [string | null, () => void] => {
  const [msg, setMsg] = useState<string | null>(null);
  const t = route?.params?.savedToast;
  useEffect(() => { if (t?.message) setMsg(t.message); }, [t?.ts]);
  return [msg, () => setMsg(null)];
};

// ─── Checkbox ─────────────────────────────────────────────────────────────────
export const Checkbox = ({label, value, onToggle}: {
  label: string; value: boolean; onToggle: () => void;
}) => (
  <TouchableOpacity style={sh.checkRow} onPress={onToggle} activeOpacity={0.7}>
    <View style={[sh.checkBox, value && sh.checkBoxActive]}>
      {value && (
        <Svg width={10} height={10} viewBox="0 0 12 12" fill="none">
          <Path d="M2 6l3 3 5-5" stroke="#FFF" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      )}
    </View>
    <Text style={sh.checkLabel}>{label}</Text>
  </TouchableOpacity>
);

// ─── Image upload ─────────────────────────────────────────────────────────────
// `placeholder` is optional now — pass nothing to get a plain blank circle
// (e.g. Credential, where the image is backend-driven, not a local asset).
export const ImageUpload = ({
  label, imageUri, placeholder, onChangePicture, onDeletePicture,
}: {
  label: string; imageUri?: string; placeholder?: any;
  onChangePicture: () => void; onDeletePicture: () => void;
}) => (
  <View style={sh.imgSection}>
    <Text style={sh.imgLabel}>{label}</Text>
    <View style={sh.imgCircle}>
      {imageUri
        ? <Image source={{uri: imageUri}} style={sh.imgPreview} />
        : placeholder
        ? <Image source={placeholder} style={sh.imgPreview} resizeMode="cover" />
        : null /* blank circle — no local asset required */
      }
    </View>
    <View style={sh.imgBtns}>
      <TouchableOpacity style={sh.changeBtn} onPress={onChangePicture}>
        <Text style={sh.changeBtnText}>{'Change Picture'}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={sh.deleteBtn} onPress={onDeletePicture}>
        <Text style={sh.deleteBtnText}>{'Delete Picture'}</Text>
      </TouchableOpacity>
    </View>
  </View>
);

// ─── Save button ──────────────────────────────────────────────────────────────
export const SaveBtn = ({onPress, loading}: {onPress: () => void; loading?: boolean}) => (
  <TouchableOpacity style={sh.saveBtn} onPress={onPress} disabled={loading}>
    {loading
      ? <ActivityIndicator color="#FFF" />
      : <Text style={sh.saveBtnText}>{'Save changes'}</Text>
    }
  </TouchableOpacity>
);

// ─── Cancel + Save changes (Figma, Profile edit) ─────────────────────────────
// Two equal buttons, 40px tall, radius 5: outlined Cancel, filled Save changes.
export const SaveCancelRow = ({onSave, onCancel, loading, saveLabel, saveDisabled}: {
  onSave: () => void; onCancel: () => void; loading?: boolean;
  saveLabel?: string; saveDisabled?: boolean;
}) => (
  <View style={sh.scRow}>
    <TouchableOpacity style={[sh.scBtn, sh.scCancel]} onPress={onCancel} activeOpacity={0.7} disabled={loading}>
      <Text style={sh.scCancelText}>{'Cancel'}</Text>
    </TouchableOpacity>
    <TouchableOpacity style={[sh.scBtn, sh.scSave, saveDisabled && {opacity: 0.5}]} onPress={onSave} activeOpacity={0.85} disabled={loading || saveDisabled}>
      {loading ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={sh.scSaveText}>{saveLabel || 'Save changes'}</Text>}
    </TouchableOpacity>
  </View>
);

// ─── "Delete experience" etc. — 24px red circle with a white bin (Figma) ──────
export const TrashIcon = () => (
  <View style={sh.deleteCircle}>
    <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
      <Path fill="#FFF" d="M9.408 2.992C9.504 2.992 9.584 3.02933 9.648 3.104C9.712 3.168 9.744 3.24267 9.744 3.328V3.712H6.688V3.328C6.688 3.24267 6.72533 3.168 6.8 3.104C6.864 3.02933 6.93866 2.992 7.024 2.992H9.408ZM10.752 3.712V3.328C10.752 2.96533 10.624 2.656 10.368 2.4C10.1013 2.13333 9.78133 2 9.408 2H7.024C6.66133 2 6.352 2.128 6.096 2.384C5.82933 2.64 5.696 2.95467 5.696 3.328V3.712H3.168C3.02933 3.712 2.912 3.76 2.816 3.856C2.72 3.952 2.672 4.06933 2.672 4.208C2.672 4.34667 2.72 4.464 2.816 4.56C2.912 4.656 3.02933 4.704 3.168 4.704H3.856L4.336 12.128C4.35733 12.48 4.464 12.8 4.656 13.088C4.83733 13.3653 5.07733 13.5893 5.376 13.76C5.67466 13.92 5.99466 14 6.336 14H10.096C10.448 14 10.7733 13.92 11.072 13.76C11.36 13.5893 11.6 13.36 11.792 13.072C11.9733 12.784 12.0747 12.4693 12.096 12.128L12.592 4.704H13.28C13.4187 4.704 13.536 4.656 13.632 4.56C13.728 4.464 13.776 4.34667 13.776 4.208C13.776 4.06933 13.728 3.952 13.632 3.856C13.536 3.76 13.4187 3.712 13.28 3.712H10.752ZM4.864 4.896H11.568L11.104 12.064C11.0933 12.3307 10.992 12.5547 10.8 12.736C10.5973 12.9067 10.3627 12.992 10.096 12.992H6.336C6.06933 12.992 5.84 12.9067 5.648 12.736C5.456 12.5547 5.35466 12.3307 5.344 12.064L4.864 4.896ZM7.104 6.864C6.96533 6.864 6.848 6.912 6.752 7.008C6.64533 7.104 6.592 7.22133 6.592 7.36V10.784C6.592 10.9227 6.64533 11.04 6.752 11.136C6.848 11.232 6.96533 11.28 7.104 11.28C7.24266 11.28 7.36 11.232 7.456 11.136C7.552 11.04 7.6 10.9227 7.6 10.784V7.36C7.6 7.22133 7.552 7.104 7.456 7.008C7.36 6.912 7.24266 6.864 7.104 6.864ZM9.84 7.36C9.84 7.22133 9.792 7.104 9.696 7.008C9.6 6.912 9.48266 6.864 9.344 6.864C9.20533 6.864 9.088 6.912 8.992 7.008C8.896 7.104 8.848 7.22133 8.848 7.36V10.784C8.848 10.9227 8.896 11.04 8.992 11.136C9.088 11.232 9.20533 11.28 9.344 11.28C9.48266 11.28 9.6 11.232 9.696 11.136C9.792 11.04 9.84 10.9227 9.84 10.784V7.36Z" />
    </Svg>
  </View>
);

// ─── Add more button ──────────────────────────────────────────────────────────
const PlusCircleIcon = () => (
  <Svg width={15} height={15} viewBox="0 0 15 15" fill="none">
    <Circle cx={7.5} cy={7.5} r={7.24138} stroke="#084D92" strokeWidth={0.517241} />
    <Path d="M4.1377 6.78965H6.77436V4.1377H8.23778V6.78965H10.8618V8.22245H8.23778V10.8618H6.77436V8.22245H4.1377V6.78965Z" fill="#084D92" />
  </Svg>
);

export const AddMoreBtn = ({onPress}: {onPress: () => void}) => (
  <TouchableOpacity style={sh.addMoreBtn} onPress={onPress} activeOpacity={0.7}>
    <PlusCircleIcon />
    <Text style={sh.addMoreText}>{'Add more'}</Text>
  </TouchableOpacity>
);

// ─── Add Speciality pill button ────────────────────────────────────────────
// Used by EditProject.tsx (and anywhere else that needs to attach
// specialities to a sub-entry) — opens the full-page OptionPicker rather
// than the old inline free-text input.
const SpecialityPlusIcon = () => (
  <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
    <Path
      d="M6.25203 2.37591C6.25203 2.27191 6.21603 2.18391 6.14403 2.11191C6.07203 2.03991 5.98403 2.00391 5.88003 2.00391C5.77603 2.00391 5.68803 2.03991 5.61603 2.11191C5.53603 2.18391 5.49603 2.27191 5.49603 2.37591V5.49591H2.37603C2.27203 5.49591 2.18403 5.53591 2.11203 5.61591C2.04003 5.68791 2.00403 5.77591 2.00403 5.87991C2.00403 5.98391 2.04003 6.07191 2.11203 6.14391C2.18403 6.21591 2.27203 6.25191 2.37603 6.25191H5.49603V9.37191C5.49603 9.47591 5.53603 9.56391 5.61603 9.63591C5.68803 9.70791 5.77603 9.74391 5.88003 9.74391C5.98403 9.74391 6.07203 9.70791 6.14403 9.63591C6.21603 9.56391 6.25203 9.47591 6.25203 9.37191V6.25191H9.37203C9.47603 6.25191 9.56803 6.21591 9.64803 6.14391C9.72003 6.07191 9.75603 5.98391 9.75603 5.87991C9.75603 5.76791 9.72003 5.67591 9.64803 5.60391C9.57603 5.53191 9.48403 5.49591 9.37203 5.49591H6.25203V2.37591Z"
      fill="#192546"
    />
  </Svg>
);

export const AddSpecialityBtn = ({onPress, label}: {onPress: () => void; label?: string}) => (
  <TouchableOpacity style={sh.addSpecialityBtn} onPress={onPress} activeOpacity={0.7}>
    <Text style={sh.addSpecialityBtnText}>{label || 'Add Speciality'}</Text>
    <SpecialityPlusIcon />
  </TouchableOpacity>
);

// ─── Divider ──────────────────────────────────────────────────────────────────
export const Divider = () => <View style={sh.divider} />;

// ─── Search bar (used by the full-page OptionPicker) ──────────────────────────
export const SearchBar = ({value, onChangeText, placeholder}: {
  value: string; onChangeText: (t: string) => void; placeholder?: string;
}) => (
  <View style={sh.searchBarWrap}>
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z"
        stroke="#8F9098" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
    <TextInput
      style={sh.searchBarInput}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder || 'Search'}
      placeholderTextColor={C.hint}
      autoFocus
    />
  </View>
);

// ─── Close (X) icon for selected tags — Marium's exact SVG, in a filled circle
export const TagCloseIcon = () => (
  <View style={sh.tagCloseCircle}>
    <Svg width={9} height={9} viewBox="0 0 9 9" fill="none">
      <Path fillRule="evenodd" clipRule="evenodd" d="M0.661005 0.661494C0.860705 0.461794 1.18448 0.461794 1.38418 0.661494L7.52055 6.79786C7.72025 6.99756 7.72025 7.32134 7.52055 7.52104C7.32085 7.72074 6.99707 7.72074 6.79737 7.52104L0.661005 1.38467C0.461305 1.18497 0.461305 0.861194 0.661005 0.661494Z" fill="#FFF"/>
      <Path fillRule="evenodd" clipRule="evenodd" d="M7.52055 0.661494C7.32085 0.461794 6.99707 0.461794 6.79737 0.661494L0.661006 6.79786C0.461306 6.99756 0.461306 7.32134 0.661006 7.52104C0.860706 7.72074 1.18448 7.72074 1.38418 7.52104L7.52055 1.38467C7.72025 1.18497 7.72025 0.861194 7.52055 0.661494Z" fill="#FFF"/>
    </Svg>
  </View>
);

// ─── Styles ───────────────────────────────────────────────────────────────────
export const sh = StyleSheet.create({
  // Layout only — BackButton draws its own bordered box (no second wrapper box).
  backBtn: {alignSelf:'flex-start', marginBottom:20},

  pageHeader: {marginBottom:20},
  pageTitle: {
    fontSize:18, fontFamily:'Runda-Bold', color:C.navy,
    marginBottom:6, letterSpacing:0.09,
  },
  pageSub: {
    fontSize:14, fontFamily:'Runda-Normal', color:C.sub,
    lineHeight:18,
  },

  fieldWrap:  {marginBottom:16},
  fieldLabel: {
    fontSize:12, fontFamily:'Runda-Medium', color:C.navy,
    marginBottom:8, alignSelf:'flex-start',
  },
  required:   {color:'#ED3241'},
  info:       {color:C.blueDark, fontSize:14},

  // Input — "profile setting" card spec: padding 16, radius ~8, border #E8E9F1
  input: {
    borderWidth:1, borderColor:C.border, borderRadius:8,
    paddingHorizontal:16, paddingVertical:16,
    fontSize:14, color:C.navy, fontFamily:'Runda-Normal',
    backgroundColor:C.white,
  },
  // Description / About Me textarea — "about us" spec (see file header note)
  inputMulti: {
    height:90,
    paddingHorizontal:15,
    paddingTop:12,
    paddingBottom:12,
    borderColor: C.descBorder,
    backgroundColor: C.descBg,
    borderRadius:5,
  },

  dropdown: {
    flexDirection:'row', alignItems:'center', justifyContent:'space-between',
    borderWidth:1, borderColor:C.border, borderRadius:8,
    paddingHorizontal:16, paddingVertical:16,
    backgroundColor:C.white,
  },
  dropdownText: {fontSize:14, fontFamily:'Runda-Normal', color:C.navy, flex:1, lineHeight:18},

  inlineOptionBox: {
    borderWidth:1, borderColor:C.border, borderRadius:5,
    backgroundColor:C.white, marginTop:6, maxHeight:220, overflow:'hidden',
  },
  inlineOptionRow: {
    height:41, paddingHorizontal:20, justifyContent:'center',
    borderBottomWidth:1, borderBottomColor:'#F5F6FA',
  },
  inlineOptionText: {
    color:C.navy, fontFamily:'Runda-Normal', fontSize:14,
  },

  checkRow:       {flexDirection:'row', alignItems:'center', gap:10, marginBottom:16},
  checkBox:       {width:18, height:18, borderRadius:4, borderWidth:1.5, borderColor:C.border, alignItems:'center', justifyContent:'center'},
  checkBoxActive: {backgroundColor:C.navy, borderColor:C.navy},
  checkLabel:     {fontSize:14, fontFamily:'Runda-Normal', color:C.navy},

  imgSection:     {marginBottom:20},
  imgLabel: {
    fontSize:12, fontFamily:'Runda-Medium', color:C.navy,
    marginBottom:10, alignSelf:'flex-start',
  },
  imgCircle: {
    width:100, height:100, borderRadius:125,
    backgroundColor:'#D9D9D9', alignItems:'center', justifyContent:'center',
    marginBottom:14, overflow:'hidden', alignSelf:'center',
    aspectRatio:1,
  },
  imgPreview:     {width:100, height:100, borderRadius:125},
  imgBtns:        {flexDirection:'row', gap:12},
  changeBtn: {
    height:38, borderRadius:5, backgroundColor:C.blueDark,
    paddingHorizontal:16, paddingVertical:12,
    flex:1, alignItems:'center', justifyContent:'center',
  },
  changeBtnText: {color:C.white, fontSize:13, fontFamily:'Runda-Bold'},
  deleteBtn: {
    height:38, borderRadius:5, backgroundColor:C.red,
    paddingHorizontal:16, paddingVertical:12,
    flex:1, alignItems:'center', justifyContent:'center',
  },
  deleteBtnText: {color:C.white, fontSize:13, fontFamily:'Runda-Bold'},

  saveBtn: {
    borderRadius:100, backgroundColor:C.blueDark,
    paddingHorizontal:16, paddingVertical:12,
    alignItems:'center', justifyContent:'center',
    marginTop:8, marginBottom:16,
  },
  saveBtnText: {color:C.white, fontSize:15, fontFamily:'Runda-Bold', letterSpacing:0.3},

  addMoreBtn:  {flexDirection:'row', alignItems:'center', gap:6, marginBottom:20, paddingVertical:4},
  addMoreText: {fontSize:12, color:C.linkBlue, fontFamily:'Runda-Medium'},

  // Add Speciality pill — height 38, radius 100, border navy, text navy
  addSpecialityBtn: {
    flexDirection:'row', alignItems:'center', justifyContent:'center', gap:8,
    height:38, paddingHorizontal:16, paddingVertical:12,
    borderRadius:100, borderWidth:1, borderColor:C.navy,
    alignSelf:'flex-start', // Figma: hugs "Add Speciality +"
  },
  addSpecialityBtnText: {color:C.navy, fontSize:12, fontFamily:'Runda-Medium'},
  addSpecialityPlus:    {color:C.navy, fontSize:16, fontFamily:'Runda-Medium'},

  divider: {height:1, backgroundColor:'#F0F0F0', marginVertical:20},

  // Inline validation — border Support-Error-Medium, text Support-Error-Dark (Body XS)
  inputError: {borderWidth:1.5, borderColor:'#FF616D', borderRadius:5},
  errorText: {
    color:'#ED3241', fontFamily:'Inter', fontSize:10, fontWeight:'400',
    lineHeight:14, letterSpacing:0.15, marginTop:4,
  },

  scRow:    {flexDirection:'row', gap:12, marginTop:8, marginBottom:16},
  deleteCircle: {width:24, height:24, borderRadius:66.667, backgroundColor:'#ED3241', alignItems:'center', justifyContent:'center'},
  deleteRow:    {flexDirection:'row', alignItems:'center', gap:8, alignSelf:'flex-start', marginTop:4, marginBottom:16},
  deleteRowText:{color:'#ED3241', fontFamily:'Runda-Medium', fontSize:12, fontWeight:'500'},
  scBtn:    {flex:1, height:40, paddingHorizontal:16, borderRadius:5, alignItems:'center', justifyContent:'center'},
  scCancel: {borderWidth:1, borderColor:C.blueDark, backgroundColor:C.white},
  scSave:   {backgroundColor:C.blueDark},
  scCancelText: {color:C.blueDark, fontFamily:'Runda-Medium', fontSize:12, fontWeight:'500'},
  scSaveText:   {color:C.white, fontFamily:'Runda-Medium', fontSize:12, fontWeight:'500'},

  searchBarWrap: {
    flexDirection:'row', alignItems:'center', gap:14,
    paddingHorizontal:20, paddingVertical:12,
    borderRadius:5, backgroundColor:C.searchBg,
    marginBottom:16,
  },
  searchBarInput: {flex:1, fontSize:14, fontFamily:'Runda-Normal', color:C.navy},

  optionRow: {
    height:41, paddingHorizontal:20, justifyContent:'center',
    borderRadius:5, backgroundColor:C.white,
  },
  optionRowText: {
    color:C.navy, fontFamily:'Runda-Medium', fontSize:14,
  },
  optionSectionLabel: {
    fontSize:13, color:C.sub, fontFamily:'Runda-Normal', marginBottom:8, marginTop:4,
  },

  tagCloseCircle: {
    width:15, height:15, borderRadius:34.091,
    backgroundColor:C.blueDark, alignItems:'center', justifyContent:'center',
  },
});

// ─── Constants ────────────────────────────────────────────────────────────────
export const BASE = 'https://hub.instituteprojectmanagement.com/wp-json';

// ─── Confirmed-working xProfile read/write ────────────────────────────────────
// `GET/PATCH .../xprofile/data/{user_id}` — used by every Edit screen until
// now — is NOT a real route on this server (confirmed 404 via Postman,
// twice). The header on MemberProfileScreen never had this problem because
// it sources xprofile data differently (GET /members/{id}?xprofile=1,
// same pattern dmApi.ts's getFullName already uses correctly). Writes need
// the field-id-first per-field route profileApi.ts's updateField already
// uses correctly: POST /xprofile/{field_id}/data/{user_id} with {value} —
// there's no bulk multi-field update endpoint on this server.
//
// Every Edit screen should use these two instead of hitting BASE directly.

export const loadXProfileGroups = async (userId: number): Promise<any> => {
  const data = await apiRequest(`${BASE}/buddyboss/v1/members/${userId}?xprofile=1`);
  return data?.xprofile?.groups || {};
};

export const saveXProfileFields = async (
  userId: number,
  fields: {field_id: number; value: string}[],
): Promise<void> => {
  const results = await Promise.allSettled(
    fields.map(f =>
      apiRequest(`${BASE}/buddyboss/v1/xprofile/${f.field_id}/data/${userId}`, 'POST', {value: f.value}),
    ),
  );
  const failed = results.filter(r => r.status === 'rejected');
  if (failed.length > 0) {
    console.log(`[saveXProfileFields] ${failed.length}/${fields.length} field(s) failed to save`, failed);
    throw new Error(`${failed.length} of ${fields.length} fields failed to save`);
  }
};

// ─── Robby's new dedicated edit-profile endpoints ─────────────────────────────
// Replaces the fragile per-field-ID xProfile save approach entirely for
// these six sections. Each takes user_id + the relevant payload directly —
// no more guessing which of the duplicate repeater slots is "live", and
// (per Robby) these are the same endpoints powering web's own save, which
// is what should fix the app-save-doesn't-reflect-anywhere issue we saw
// with Specialities.
export const saveEditProfileBasic = (userId: number, data: {
  first_name?: string; last_name?: string; headline?: string; company?: string;
  linkedin?: string; country?: string; about?: string;
  industry?: string; years_of_experience?: number; // industry = edit-profile/options value; years 0–60
}) => apiRequest(`${BASE}/custom/v1/edit-profile/basic`, 'POST', {user_id: userId, ...data});
// NOTE: the live route list (GET /wp-json/custom/v1) shows /edit-profile is
// GET-only and the basic-details save is POST/PUT/PATCH /edit-profile/basic.
// Posting to /edit-profile returned "No route was found matching the URL and
// request method" (rest_no_route) when saving Profile/About Me.

export const saveEditProfileExperience = (userId: number, entries: any[]) =>
  apiRequest(`${BASE}/custom/v1/edit-profile/experience`, 'POST', {user_id: userId, entries});

export const saveEditProfileEducation = (userId: number, entries: any[]) =>
  apiRequest(`${BASE}/custom/v1/edit-profile/education`, 'POST', {user_id: userId, entries});

// ─── edit-profile/options — {value, label} choice lists (Junaid, 2026-12-14) ──
// Projects: industries, project_types, approaches, currencies, budget_ranges
// (+ default_currency). Send `value` exactly (budget ranges use an en dash);
// a value outside the list gets 400 invalid_project_choice and nothing saves.
export interface ChoiceOpt {value: string; label: string}
export interface EditProfileOptions {
  industries: ChoiceOpt[];
  project_types: ChoiceOpt[];
  approaches: ChoiceOpt[];
  currencies: ChoiceOpt[];
  budget_ranges: ChoiceOpt[];
  default_currency: string;
}
const toChoices = (v: unknown): ChoiceOpt[] =>
  Array.isArray(v)
    ? v
        .map((o: any) => typeof o === 'string'
          ? {value: o, label: o}
          : {value: String(o?.value ?? o?.slug ?? o?.label ?? o?.name ?? ''), label: String(o?.label ?? o?.name ?? o?.value ?? '')})
        .filter(o => o.value)
    : [];
let optionsCache: EditProfileOptions | null = null;
export const getEditProfileOptions = async (): Promise<EditProfileOptions | null> => {
  if (optionsCache) return optionsCache;
  try {
    const res: any = await apiRequest(`${BASE}/custom/v1/edit-profile/options`);
    const o = res?.options || res?.data || res || {};
    optionsCache = {
      industries: toChoices(o.industries),
      project_types: toChoices(o.project_types),
      approaches: toChoices(o.approaches),
      currencies: toChoices(o.currencies),
      budget_ranges: toChoices(o.budget_ranges),
      default_currency: String(o.default_currency || 'EUR'),
    };
    return optionsCache;
  } catch (e) {
    console.log('[editShared] options', e);
    return null;
  }
};
// value → label for display; label → value when picked; '' if unknown.
export const choiceLabel = (opts: ChoiceOpt[], value: string) =>
  opts.find(o => o.value === value)?.label || '';
export const choiceValue = (opts: ChoiceOpt[], label: string) =>
  opts.find(o => o.label === label)?.value || '';
// Match a saved value OR label (older data may have stored either), '' if not in the list.
export const normalizeChoice = (opts: ChoiceOpt[], v: string) => {
  if (!v) return '';
  const k = String(v).trim().toLowerCase();
  return opts.find(o => o.value.toLowerCase() === k || o.label.toLowerCase() === k)?.value || '';
};

export const saveEditProfileProjects = (userId: number, entries: any[]) =>
  apiRequest(`${BASE}/custom/v1/edit-profile/projects`, 'POST', {user_id: userId, entries});

export const saveEditProfileCredentials = (userId: number, entries: any[]) =>
  apiRequest(`${BASE}/custom/v1/edit-profile/credentials`, 'POST', {user_id: userId, entries});

export const saveEditProfileSpecialities = (userId: number, specialities: string[]) =>
  apiRequest(`${BASE}/custom/v1/edit-profile/specialities`, 'POST', {user_id: userId, specialities});

// ─── Shared image picker for Change Picture buttons ──────────────────────────
// Opens the device gallery and hands back the local URI (for preview) plus
// base64 + filename (for the actual upload — Robby's edit-profile
// endpoints take logo_base64/image_base64 + a filename directly in the
// JSON body, so no separate multipart upload route is needed after all).
export const pickImage = (onPicked: (result: {uri: string; base64: string; filename: string}) => void) => {
  launchImageLibrary({mediaType: 'photo', quality: 0.8, includeBase64: true}, (res) => {
    if (res.didCancel || res.errorCode) return;
    const asset = res.assets?.[0];
    if (asset?.uri && asset?.base64) {
      const ext = (asset.fileName || asset.uri).split('.').pop()?.toLowerCase() || 'jpg';
      const mime = ext === 'png' ? 'image/png' : ext === 'gif' ? 'image/gif' : 'image/jpeg';
      onPicked({
        uri: asset.uri,
        base64: `data:${mime};base64,${asset.base64}`,
        filename: asset.fileName || `photo.${ext}`,
      });
    }
  });
};

// All available specialities for the searchable dropdown
export const ALL_SPECIALITIES = [
  'Artificial Intelligence','Asana','Automation','Benefits Realisation',
  'Budget Management','Business Case Development','Business Strategy',
  'Change Management','ClickUp','Coaching','Communication','Conflict Resolution',
  'Cost Control','Data Analysis','Digital Transformation','Earned Value Management',
  'Figma','Governance','Jira','Leadership','Microsoft Project','Negotiation',
  'Procurement','Program Management','Project Management','Quality Management',
  'Resource Management','Risk Management','Scrum','SEO','Six Sigma',
  'Stakeholder Management','Strategic Planning','UI/UX','Vendor Management',
  'Waterfall','Agile','PRINCE2','PMP','PMO','PMI','Lean','Kanban',
];

// Confirmed real options from the backend field definitions (group 3,
// fields 42 "Employment Type" / 51 "Location") — casing matches exactly
// since these need to round-trip as the saved value.
export const EMPLOYMENT_TYPES = [
  'Full-Time', 'Part-Time', 'Self-employed', 'Freelance', 'Contract', 'Internship', 'Apprenticeship', 'Seasonal',
];
export const LOCATION_TYPES = ['On-site', 'Hybrid', 'Remote'];
