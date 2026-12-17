/* eslint-disable prettier/prettier */
import {Linking} from 'react-native';
import {getToken} from './feedApi';
import {registerSessionReset} from './sessionReset';

// ─────────────────────────────────────────────────────────────────────────
// Support / Contact Us — CONFIRMED endpoints (backend doc
// "App endpoints: Support / Contact Us", live on hub. 2026-12-16):
//   GET  /custom/v1/support           FAQs, contacts (phones + email), form
//                                     dropdown options, phone defaults,
//                                     prefill (signed in) / null (signed out)
//   POST /custom/v1/support/enquiry   201 sent · 422 errors{field: msg} ·
//                                     429 rate limited · 500 send failed ·
//                                     400 rest_invalid_json
// Both work signed in or out. An expired/invalid token is refused by the
// JWT plugin before the endpoint runs (e.g. 403 jwt_auth_invalid_token), so
// on that error we retry once without the Authorization header.
// Enquiries go to the same inbox as the website's Submit an Enquiry form,
// subject "[IPM Hub App] Enquiry from First Last".
// ─────────────────────────────────────────────────────────────────────────

const BASE = 'https://hub.instituteprojectmanagement.com/wp-json/custom/v1';
const SUPPORT_ENDPOINT = `${BASE}/support`;
const ENQUIRY_ENDPOINT = `${BASE}/support/enquiry`;
export const FALLBACK_SUPPORT_EMAIL = 'info@instituteprojectmanagement.com';

// ─── Types (GET /support) ──────────────────────────────────────────────────
export interface SupportFaq {
  id: number;
  question: string;
  answer_html: string;
  answer_text: string;
}

export interface SupportPhone {
  label: string;   // "Ireland", "UK"
  country: string; // ISO-2, e.g. "IE"
  number: string;  // display, e.g. "+353 1 661 4677"
  tel: string;     // "tel:+35316614677"
}

export interface SupportOption {
  value: string; // what POST accepts (exact match)
  label: string; // what the dropdown shows
}

export interface SupportPrefill {
  user_id: number;
  first_name: string;
  last_name: string;
  email: string;
}

export interface SupportData {
  faqs: SupportFaq[];
  contacts: {phones: SupportPhone[]; email: string};
  form: {
    courses: SupportOption[];
    interested_in: SupportOption[];
    default_country: string;
    preferred_countries: string[];
  };
  prefill: SupportPrefill | null;
}

// Used when GET /support fails — same values the endpoint returns today,
// so Call us / Email us always work.
export const FALLBACK_CONTACTS: SupportData['contacts'] = {
  phones: [
    {label: 'Ireland', country: 'IE', number: '+353 1 661 4677', tel: 'tel:+35316614677'},
    {label: 'UK', country: 'GB', number: '+44 204 532 1469', tel: 'tel:+442045321469'},
  ],
  email: FALLBACK_SUPPORT_EMAIL,
};

// ─── Fetch helper: send the token when signed in, retry without it if the
// JWT plugin rejects an expired/invalid one ──────────────────────────────
const isJwtRejection = (status: number, data: any) =>
  (status === 401 || status === 403) && typeof data?.code === 'string' && data.code.startsWith('jwt_auth');

const fetchWithOptionalAuth = async (
  url: string,
  init: RequestInit = {},
): Promise<{res: Response; data: any}> => {
  const base: Record<string, string> = {Accept: 'application/json', ...((init.headers as any) || {})};
  const token = await getToken();
  const first = await fetch(url, {...init, headers: token ? {...base, Authorization: `Bearer ${token}`} : base});
  const firstData = await first.json().catch(() => null);
  if (token && isJwtRejection(first.status, firstData)) {
    const retry = await fetch(url, {...init, headers: base});
    return {res: retry, data: await retry.json().catch(() => null)};
  }
  return {res: first, data: firstData};
};

// ─── GET /support ──────────────────────────────────────────────────────────
// Cached for the session (server caches 1h anyway); reset on sign-out so a
// new account never sees the previous member's prefill.
let supportCache: SupportData | null = null;

const normaliseOptions = (list: any): SupportOption[] =>
  Array.isArray(list)
    ? list
        .filter((o: any) => o && typeof o.value === 'string')
        .map((o: any) => ({value: o.value, label: o.label || o.value}))
    : [];

export const getSupport = async (force = false): Promise<SupportData | null> => {
  if (supportCache && !force) return supportCache;
  try {
    const {res, data} = await fetchWithOptionalAuth(SUPPORT_ENDPOINT);
    if (!res.ok || !data) return null;
    const phones: SupportPhone[] = Array.isArray(data.contacts?.phones)
      ? data.contacts.phones.filter((p: any) => p?.tel && p?.number)
      : [];
    supportCache = {
      faqs: Array.isArray(data.faqs) ? data.faqs : [],
      contacts: {
        phones: phones.length ? phones : FALLBACK_CONTACTS.phones,
        email: data.contacts?.email || FALLBACK_CONTACTS.email,
      },
      form: {
        courses: normaliseOptions(data.form?.courses),
        interested_in: normaliseOptions(data.form?.interested_in),
        default_country: data.form?.default_country || 'IE',
        preferred_countries: Array.isArray(data.form?.preferred_countries) ? data.form.preferred_countries : [],
      },
      prefill: data.prefill && typeof data.prefill === 'object' ? data.prefill : null,
    };
    return supportCache;
  } catch {
    return null;
  }
};

registerSessionReset(() => { supportCache = null; });

// ─── POST /support/enquiry ─────────────────────────────────────────────────
export interface EnquiryPayload {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;         // E.164, e.g. "+353871234567" (required)
  course: string;        // '' or a form.courses[].value
  interested_in: string; // '' or a form.interested_in[].value
  message: string;       // up to 2,000 characters
}

export type EnquiryField = keyof EnquiryPayload;

export interface EnquiryResult {
  ok: boolean;
  status: number;                                   // 0 = network error
  message: string;                                  // show as-is
  errors?: Partial<Record<EnquiryField, string>>;   // 422 only
  retryAfterSeconds?: number;                       // 429 only
}

export const MESSAGE_MAX = 2000;

export const submitEnquiry = async (payload: EnquiryPayload): Promise<EnquiryResult> => {
  try {
    // No `website` field — that's the server's honeypot.
    const {res, data} = await fetchWithOptionalAuth(ENQUIRY_ENDPOINT, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload),
    });

    if (res.status === 201 || (res.ok && data?.success)) {
      return {
        ok: true,
        status: res.status,
        message: data?.message || "Thanks, we've received your enquiry. A member of the IPM team will be in touch.",
      };
    }
    if (res.status === 422) {
      return {
        ok: false,
        status: 422,
        message: data?.message || 'Please fix the highlighted fields.',
        errors: data?.errors && typeof data.errors === 'object' ? data.errors : {},
      };
    }
    if (res.status === 429) {
      const ra = Number(res.headers.get('Retry-After'));
      return {
        ok: false,
        status: 429,
        message: data?.message || 'You have sent several enquiries in the last hour. Please try again later, or call or email us.',
        retryAfterSeconds: Number.isFinite(ra) && ra > 0 ? ra : undefined,
      };
    }
    return {
      ok: false,
      status: res.status,
      message: data?.message || `Sorry, we couldn't send your enquiry. Please try again, or email us at ${FALLBACK_SUPPORT_EMAIL}.`,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "We couldn't reach the server. Check your connection and try again, or email us instead.",
    };
  }
};

// Fallback for a 500 / network failure: the user's mail app with the
// enquiry already written out. Resolves false if no mail app can open it.
export const openEnquiryEmail = async (p: EnquiryPayload, to: string = FALLBACK_SUPPORT_EMAIL): Promise<boolean> => {
  const lines = [
    p.message,
    '',
    '—',
    `Name: ${`${p.first_name} ${p.last_name}`.trim()}`,
    `Email: ${p.email}`,
    p.phone ? `Phone: ${p.phone}` : '',
    p.course ? `Course: ${p.course}` : '',
    p.interested_in ? `Interested in: ${p.interested_in}` : '',
  ].filter((l, i) => l !== '' || i === 1);
  const url =
    `mailto:${to}?subject=${encodeURIComponent('Enquiry from the IPM Hub app')}` +
    `&body=${encodeURIComponent(lines.join('\n'))}`;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
};
