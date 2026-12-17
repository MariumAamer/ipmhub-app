/* eslint-disable prettier/prettier */
/**
 * SubmitEnquiryScreen — "Submit an Enquiry" form, opened from
 * Help & Support → Enquiry form → Submit Enquiry.
 *
 * Built like the Edit Profile screens (AppHeader + BackBtn + keyboard-aware
 * scroll, full-page OptionPicker for long lists, inline field errors), with
 * the field styling from Marium's enquiry spec:
 *   - Title: Runda Bold 18, #192647, letter-spacing 0.09
 *   - Intro + "Avg. response time": Body S — 12/16, #8F9098
 *   - Labels: Runda Medium 12, navy; required "*" #ED3241
 *   - Inputs: height 48, padding 12/16, radius 5, 1.5px #0C4D91 border;
 *     text Body M — 14/18, #192546
 *   - 16px between fields and 16px side padding
 * Empty, unfocused fields use a light #C5C6CC border (as in the design); a
 * field turns dark blue once it's focused or filled.
 *
 * Data — CONFIRMED backend (supportEnquiryApi.ts):
 *   GET  /custom/v1/support  → Courses / Interested in options (show label,
 *        send value), phone default_country + preferred_countries, prefill
 *        (signed in). Falls back to the stored account name/email if prefill
 *        is null.
 *   POST /custom/v1/support/enquiry → 201 toast + back · 422 server message
 *        under each field · 429 alert · 500/network alert with "Send by
 *        email" fallback.
 * Phone is required (the server requires it, and Figma marks it with *).
 *
 * Layout per the Figma prototype (Help & Support → Submit Enquiry, node
 * 5016-31750): back button fixed under the header; Send Message and the
 * consent line scroll with the form (not pinned).
 */
import React, {useState, useEffect} from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, StatusBar,
  ActivityIndicator, Alert, Platform, Linking,
} from 'react-native';
import {KeyboardAwareScrollView} from 'react-native-keyboard-aware-scroll-view';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg, {Path} from 'react-native-svg';
import AppHeader from '../components/AppHeader';
import ProfileDrawer from '../components/ProfileDrawer';
import {BackBtn, ErrorText, REQUIRED_MSG, goBackWithToast} from '../components/editShared';
import {ChevronDownIcon} from '../components/forumsIcons';
import {fetchCountries, STATIC_COUNTRIES, Country} from '../api/countriesApi';
import {getStoredUserFields} from '../api/eventsApi';
import {
  getSupport, submitEnquiry, openEnquiryEmail, EnquiryPayload, EnquiryField,
  SupportOption, MESSAGE_MAX, FALLBACK_SUPPORT_EMAIL,
} from '../api/supportEnquiryApi';

const C = {
  title: '#192647',
  navy: '#192546',
  blueDark: '#0C4D91',
  sub: '#8F9098',
  red: '#ED3241',
  errorBorder: '#FF616D',
  emptyBorder: '#C5C6CC',
  greyBg: '#E8E9F1',
  hint: '#AAAAAA',
  white: '#FFFFFF',
};

const findCountry = (list: Country[], code: string) =>
  list.find(c => c.code === code.toUpperCase());

const DEFAULT_COUNTRY: Country =
  findCountry(STATIC_COUNTRIES, 'IE') || {name: 'Ireland', flag: '🇮🇪', code: 'IE', dialCode: '+353'};

// Same Terms URL as the Sign Up checkbox / SocialTermsNotice.
const TERMS_URL = 'https://projectmanagement.ie/terms-and-conditions/';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const countryOption = (c: Country) => `${c.flag} ${c.name} (${c.dialCode})`;

// ─── Icons ──────────────────────────────────────────────────────────────────
const SendIcon = () => (
  <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
    <Path
      d="M21.4 2.6 2.9 9.7c-.9.4-.9 1.6 0 1.9l6.9 2.6 2.6 6.9c.3.9 1.6.9 1.9 0L21.4 2.6Z M9.8 14.2l4.6-4.6"
      stroke={C.white}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// ─── Small building blocks ──────────────────────────────────────────────────
const Label = ({text, required}: {text: string; required?: boolean}) => (
  <Text style={st.label}>
    {text}
    {required ? <Text style={st.required}>{'*'}</Text> : null}
  </Text>
);

const borderFor = (filled: boolean, focused: boolean, error?: string) =>
  error ? st.boxError : filled || focused ? st.boxActive : st.boxEmpty;

const InputField = ({
  label, value, onChangeText, placeholder, required, error, keyboardType,
  autoCapitalize, autoComplete, textContentType, maxLength,
}: {
  label: string; value: string; onChangeText: (t: string) => void;
  placeholder?: string; required?: boolean; error?: string; keyboardType?: any;
  autoCapitalize?: any; autoComplete?: any; textContentType?: any; maxLength?: number;
}) => {
  const [focused, setFocused] = useState(false);
  return (
    <View style={st.fieldWrap}>
      <Label text={label} required={required} />
      <TextInput
        style={[st.box, st.inputText, borderFor(!!value.trim(), focused, error)]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.hint}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoComplete={autoComplete}
        textContentType={textContentType}
        maxLength={maxLength}
        autoCorrect={false}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
      <ErrorText text={error} />
    </View>
  );
};

const SelectField = ({label, value, onPress, error, loading}: {
  label: string; value: string; onPress: () => void; error?: string; loading?: boolean;
}) => (
  <View style={st.fieldWrap}>
    <Label text={label} />
    <TouchableOpacity
      style={[st.box, st.selectBox, borderFor(!!value, false, error)]}
      onPress={onPress}
      activeOpacity={0.7}
      disabled={loading}>
      <Text style={[st.inputText, st.selectText, !value && {color: C.hint}]} numberOfLines={1}>
        {value || 'Select'}
      </Text>
      {loading ? <ActivityIndicator size="small" color={C.sub} /> : <ChevronDownIcon color={C.sub} />}
    </TouchableOpacity>
    <ErrorText text={error} />
  </View>
);

// ─── Screen ─────────────────────────────────────────────────────────────────
const SubmitEnquiryScreen = ({navigation, route}: any) => {
  const insets = useSafeAreaInsets();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Support address for the email fallback (passed in from Help & Support).
  const [supportEmail, setSupportEmail] = useState<string>(
    String(route?.params?.supportEmail || '').replace(/^mailto:/i, '').split('?')[0] || FALLBACK_SUPPORT_EMAIL,
  );

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneFocused, setPhoneFocused] = useState(false);
  const [phoneCountry, setPhoneCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [countries, setCountries] = useState<Country[]>(STATIC_COUNTRIES);
  const [preferredCodes, setPreferredCodes] = useState<string[]>(['IE', 'GB', 'US']);
  const [course, setCourse] = useState<SupportOption | null>(null);
  const [interest, setInterest] = useState<SupportOption | null>(null);
  const [message, setMessage] = useState('');
  const [messageFocused, setMessageFocused] = useState(false);

  const [courseOptions, setCourseOptions] = useState<SupportOption[]>([]);
  const [interestOptions, setInterestOptions] = useState<SupportOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(true);

  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  // 422 messages from the server, one per field; cleared as the user edits that field.
  const [serverErrors, setServerErrors] = useState<Partial<Record<EnquiryField, string>>>({});

  const clearServerError = (f: EnquiryField) =>
    setServerErrors(prev => (prev[f] ? {...prev, [f]: undefined} : prev));
  const edit = (f: EnquiryField, setter: (v: string) => void) => (v: string) => {
    setter(v);
    clearServerError(f);
  };

  // Client-side checks (only after the first Send), server messages win.
  // A number typed in international form (+353… / 00353…) is sent as typed;
  // otherwise the chosen dial code is added and a leading trunk 0 dropped.
  const phoneIntl = /^\s*(\+|00)/.test(phone);
  const phoneDigits = phone.replace(/[^\d]/g, '').replace(phoneIntl ? /^00/ : /^0+/, '');
  const clientError = (f: EnquiryField): string | undefined => {
    if (!tried) return undefined;
    switch (f) {
      case 'first_name': return firstName.trim() ? undefined : REQUIRED_MSG;
      case 'last_name': return lastName.trim() ? undefined : REQUIRED_MSG;
      case 'email':
        return !email.trim() ? REQUIRED_MSG : EMAIL_RE.test(email.trim()) ? undefined : 'Please enter a valid email address.';
      case 'phone':
        return !phoneDigits ? REQUIRED_MSG : phoneDigits.length < 6 ? 'Please enter a valid phone number.' : undefined;
      case 'message': return message.trim() ? undefined : REQUIRED_MSG;
      default: return undefined;
    }
  };
  const err = (f: EnquiryField) => serverErrors[f] || clientError(f);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [support, countryList] = await Promise.all([
        getSupport(),
        fetchCountries().catch(() => STATIC_COUNTRIES),
      ]);
      if (cancelled) return;
      const list = countryList?.length ? countryList : STATIC_COUNTRIES;
      setCountries(list);

      if (support) {
        setCourseOptions(support.form.courses);
        setInterestOptions(support.form.interested_in);
        if (support.form.preferred_countries.length) setPreferredCodes(support.form.preferred_countries);
        const start = findCountry(list, support.form.default_country);
        if (start) setPhoneCountry(start);
        if (support.contacts.email && !route?.params?.supportEmail) setSupportEmail(support.contacts.email);
      }
      setOptionsLoading(false);

      // Pre-fill (never overwrite what the user has already typed).
      let pre: {first_name?: string; last_name?: string; email?: string} | null = support?.prefill || null;
      if (!pre) pre = await getStoredUserFields().catch(() => ({}));
      if (cancelled || !pre) return;
      if (pre.first_name) setFirstName(prev => prev || pre!.first_name || '');
      if (pre.last_name) setLastName(prev => prev || pre!.last_name || '');
      if (pre.email) setEmail(prev => prev || pre!.email || '');
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openOptionPicker = (
    title: string, options: SupportOption[], selected: SupportOption | null,
    onPick: (o: SupportOption) => void,
  ) => {
    if (!options.length) {
      Alert.alert(title, "These options couldn't be loaded. You can still send your enquiry without choosing one.");
      return;
    }
    navigation.navigate('OptionPicker', {
      title,
      options: options.map(o => o.label),
      selected: selected?.label || '',
      onSelect: (label: string) => {
        const o = options.find(x => x.label === label);
        if (o) onPick(o);
      },
    });
  };

  const pickDialCode = () => {
    const preferred = preferredCodes
      .map(code => findCountry(countries, code))
      .filter(Boolean) as Country[];
    navigation.navigate('OptionPicker', {
      title: 'Select Country',
      options: countries.map(countryOption),
      selected: countryOption(phoneCountry),
      sectionLabel: preferred.length ? 'Suggested' : undefined,
      sectionItems: preferred.map(countryOption),
      onSelect: (v: string) => {
        const c = countries.find(x => countryOption(x) === v);
        if (c) {
          setPhoneCountry(c);
          clearServerError('phone');
        }
      },
    });
  };

  const handleSend = async () => {
    if (sending) return;
    setTried(true);
    setServerErrors({});
    const fields: EnquiryField[] = ['first_name', 'last_name', 'email', 'phone', 'message'];
    const invalid = fields.some(f => {
      // clientError reads `tried`, which only updates next render — check directly.
      switch (f) {
        case 'first_name': return !firstName.trim();
        case 'last_name': return !lastName.trim();
        case 'email': return !EMAIL_RE.test(email.trim());
        case 'phone': return phoneDigits.length < 6;
        case 'message': return !message.trim();
      }
      return false;
    });
    if (invalid) return;

    const payload: EnquiryPayload = {
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      email: email.trim(),
      phone: phoneIntl ? `+${phoneDigits}` : `${phoneCountry.dialCode}${phoneDigits}`,
      course: course?.value || '',
      interested_in: interest?.value || '',
      message: message.trim(),
    };

    setSending(true);
    const result = await submitEnquiry(payload);
    setSending(false);

    if (result.ok) {
      // Figma (Tina, 18 Dec): fixed toast text, shown for 4 s on Help & Support.
      goBackWithToast(navigation, 'Thanks! Your enquiry has been sent.');
      return;
    }
    if (result.status === 422) {
      const errors = result.errors || {};
      setServerErrors(errors);
      if (!Object.keys(errors).length) Alert.alert('Please check your enquiry', result.message);
      return;
    }
    if (result.status === 429) {
      Alert.alert('Please try again later', result.message);
      return;
    }
    // 500, 400, network: show the server's message and offer the email route.
    Alert.alert("Couldn't send your enquiry", result.message, [
      {text: 'OK', style: 'cancel'},
      {
        text: 'Send by email',
        onPress: async () => {
          const opened = await openEnquiryEmail(payload, supportEmail);
          if (!opened) {
            Alert.alert('No mail app found', `Please email ${supportEmail}, or call us from the Help & Support screen.`);
          }
        },
      },
    ]);
  };

  const phoneBorder = borderFor(!!phoneDigits, phoneFocused, err('phone'));
  const messageBorder = borderFor(!!message.trim(), messageFocused, err('message'));

  return (
    <View style={st.container}>
      <StatusBar barStyle="dark-content" />
      <AppHeader navigation={navigation} onDrawerOpen={() => setDrawerOpen(true)} />

      {/* Back button stays fixed under the header (Figma); the form scrolls below it. */}
      <View style={st.topBar}>
        <BackBtn onPress={() => navigation.goBack()} />
      </View>

      <KeyboardAwareScrollView
        style={st.flex}
        contentContainerStyle={st.content}
        showsVerticalScrollIndicator={false}
        enableOnAndroid
        extraScrollHeight={Platform.OS === 'ios' ? 20 : 0}
        keyboardOpeningTime={0}
        keyboardShouldPersistTaps="handled">
        <View style={st.header}>
          <Text style={st.title}>{'Submit an Enquiry'}</Text>
          <Text style={st.bodyS}>
            {'Complete the enquiry form below, a member of the IPM team will review your enquiry and be in touch to provide the guidance you need.'}
          </Text>
        </View>

        <InputField label="First Name" required value={firstName} onChangeText={edit('first_name', setFirstName)}
          placeholder="First Name" error={err('first_name')} autoCapitalize="words" maxLength={100}
          autoComplete="given-name" textContentType="givenName" />
        <InputField label="Last Name" required value={lastName} onChangeText={edit('last_name', setLastName)}
          placeholder="Last Name" error={err('last_name')} autoCapitalize="words" maxLength={100}
          autoComplete="family-name" textContentType="familyName" />
        <InputField label="Email" required value={email} onChangeText={edit('email', setEmail)}
          placeholder="name@example.com" error={err('email')} keyboardType="email-address" maxLength={254}
          autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />

        {/* Phone: dial-code chip (flag + caret, grey) + code + number */}
        <View style={st.fieldWrap}>
          <Label text="Phone Number" required />
          <View style={[st.box, st.phoneBox, phoneBorder]}>
            <TouchableOpacity
              style={st.dialChip}
              onPress={pickDialCode}
              activeOpacity={0.7}
              accessibilityLabel={`Country code ${phoneCountry.name} ${phoneCountry.dialCode}`}>
              <Text style={st.flag}>{phoneCountry.flag}</Text>
              <ChevronDownIcon color={C.navy} width={9} height={6} />
            </TouchableOpacity>
            <Text style={[st.inputText, st.dialCode]}>{phoneCountry.dialCode}</Text>
            <TextInput
              style={[st.inputText, st.phoneInput]}
              value={phone}
              onChangeText={edit('phone', setPhone)}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              placeholderTextColor={C.hint}
              onFocus={() => setPhoneFocused(true)}
              onBlur={() => setPhoneFocused(false)}
            />
          </View>
          <ErrorText text={err('phone')} />
        </View>

        <SelectField label="Courses" value={course?.label || ''} loading={optionsLoading} error={err('course')}
          onPress={() => openOptionPicker('Courses', courseOptions, course, o => { setCourse(o); clearServerError('course'); })} />
        <SelectField label="Interested in?" value={interest?.label || ''} loading={optionsLoading} error={err('interested_in')}
          onPress={() => openOptionPicker('Interested in?', interestOptions, interest, o => { setInterest(o); clearServerError('interested_in'); })} />

        <View style={st.fieldWrap}>
          <Label text="What can we help you with?" required />
          <TextInput
            style={[st.textArea, st.inputText, messageBorder]}
            value={message}
            onChangeText={edit('message', setMessage)}
            placeholder="Type request details..."
            placeholderTextColor={C.hint}
            multiline
            maxLength={MESSAGE_MAX}
            textAlignVertical="top"
            onFocus={() => setMessageFocused(true)}
            onBlur={() => setMessageFocused(false)}
          />
          <ErrorText text={err('message')} />
          <View style={st.messageMeta}>
            <Text style={st.bodyS}>{'Avg. response time: 48 hours.'}</Text>
            {message.length > MESSAGE_MAX - 200 && (
              <Text style={st.bodyS}>{`${message.length}/${MESSAGE_MAX}`}</Text>
            )}
          </View>
        </View>

        {/* Send Message + consent — part of the scrolling form (Figma) */}
        <TouchableOpacity style={[st.sendBtn, sending && st.sendBtnBusy]} onPress={handleSend} disabled={sending} activeOpacity={0.85}>
          {sending ? (
            <ActivityIndicator color={C.white} size="small" />
          ) : (
            <>
              <SendIcon />
              <Text style={st.sendText}>{'Send Message'}</Text>
            </>
          )}
        </TouchableOpacity>
        <Text style={st.consent}>
          {'By clicking '}
          <Text style={st.consentHighlight}>{"'Send Message'"}</Text>
          {' you agree to our '}
          <Text style={st.consentLink} onPress={() => Linking.openURL(TERMS_URL).catch(() => {})}>
            {'terms'}
          </Text>
          {' and '}
          <Text style={st.consentLink} onPress={() => navigation.navigate('PrivacyPolicy')}>
            {'privacy policy'}
          </Text>
          {'.'}
        </Text>
        <View style={{height: Math.max(insets.bottom, 16)}} />
      </KeyboardAwareScrollView>

      <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );
};

// ─── Styles ─────────────────────────────────────────────────────────────────
const st = StyleSheet.create({
  container: {flex: 1, backgroundColor: C.white},
  flex: {flex: 1},
  // BackBtn carries its own 20px bottom margin (editShared sh.backBtn).
  topBar: {paddingHorizontal: 16, paddingTop: 20, backgroundColor: C.white},
  content: {paddingHorizontal: 16, paddingBottom: 8},

  header: {marginBottom: 16},
  title: {
    color: C.title, fontFamily: 'Runda-Bold', fontSize: 18, fontWeight: '700',
    letterSpacing: 0.09, marginBottom: 6,
  },
  bodyS: {color: C.sub, fontFamily: 'Runda-Normal', fontSize: 12, fontWeight: '400', lineHeight: 16},

  fieldWrap: {marginBottom: 16},
  label: {color: C.navy, fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500', marginBottom: 8},
  required: {color: C.red, fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},

  // Input box — height 48, padding 12/16, radius 5 (border set by state below)
  box: {
    height: 48, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 5,
    backgroundColor: C.white,
  },
  boxActive: {borderWidth: 1.5, borderColor: C.blueDark},
  boxEmpty: {borderWidth: 1, borderColor: C.emptyBorder},
  boxError: {borderWidth: 1.5, borderColor: C.errorBorder},

  // Body M — 14/18 navy
  inputText: {color: C.navy, fontFamily: 'Runda-Normal', fontSize: 14, fontWeight: '400', lineHeight: 18},

  selectBox: {flexDirection: 'row', alignItems: 'center', gap: 8},
  selectText: {flex: 1},

  phoneBox: {flexDirection: 'row', alignItems: 'center', paddingLeft: 0, paddingVertical: 0, overflow: 'hidden', gap: 8},
  dialChip: {
    height: '100%', flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, backgroundColor: C.greyBg,
  },
  flag: {fontSize: 18},
  dialCode: {marginLeft: 4},
  phoneInput: {flex: 1, height: '100%', paddingVertical: 0},

  textArea: {
    minHeight: 90, borderRadius: 5, paddingHorizontal: 15, paddingTop: 12, paddingBottom: 12,
    backgroundColor: C.greyBg,
  },
  messageMeta: {flexDirection: 'row', justifyContent: 'space-between', marginTop: 6},

  sendBtn: {
    marginTop: 8, height: 40, borderRadius: 100, backgroundColor: C.blueDark,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  sendBtnBusy: {opacity: 0.7},
  sendText: {color: C.white, fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},
  // Body S grey, left-aligned; 'Send Message' in light blue (Figma). "terms" /
  // "privacy policy" are grey in Figma — kept grey, underlined so they read as links.
  consent: {color: C.sub, fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16, marginTop: 8},
  consentHighlight: {color: '#46B0E3'},
  consentLink: {textDecorationLine: 'underline'},
});

export default SubmitEnquiryScreen;
