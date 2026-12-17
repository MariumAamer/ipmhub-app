/* eslint-disable prettier/prettier */
import React, {useState, useEffect, useRef, useCallback, useMemo} from 'react';
import {View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, Image, StatusBar, ActivityIndicator, Modal, Alert, KeyboardAvoidingView, ScrollView} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import {BRAND_GRADIENT} from '../config/brandGradient';
import Svg, {Path, Circle, G, Mask, Rect} from 'react-native-svg';
import {launchImageLibrary} from 'react-native-image-picker';
import {pick, types, isErrorWithCode, errorCodes} from '@react-native-documents/picker';
import AppHeader from '../components/AppHeader';
import ProfileDrawer from '../components/ProfileDrawer';
import BackButton from '../components/BackButton';
import ReportModal from '../components/ReportModal';
import {submitReport} from '../api/reportApi';
import {useMemberBlock} from '../hooks/useMemberBlock';
import {BlockMemberSheet, ReportIcon, BlockIcon} from '../components/MemberModeration';
import {
  getThreadDetail,
  sendMessage,
  deleteMessages,
  markThreadRead,
  DMMessage,
  DMThreadDetail,
  groupMessagesByDate,
  formatMessageTime,
  stripHtml,
  searchGifs,
  GiphyGif,
  isGifUrl,
} from '../api/dmApi';

// ─── Icons ────────────────────────────────────────────────────────────────────

const DotsIcon = () => (
  <Svg width={5} height={21} viewBox="0 0 5 21" fill="none">
    <Circle cx="2.279" cy="2.278" r="2.278" transform="rotate(90 2.279 2.278)" fill="#E8E9F1" />
    <Circle cx="2.279" cy="10.479" r="2.278" transform="rotate(90 2.279 10.479)" fill="#E8E9F1" />
    <Circle cx="2.279" cy="18.679" r="2.278" transform="rotate(90 2.279 18.679)" fill="#E8E9F1" />
  </Svg>
);

const OnlineDot = () => (
  <Svg width={11} height={11} viewBox="0 0 11 11" fill="none">
    <Circle cx="5.385" cy="5.385" r="5.385" fill="#0C4D91" />
  </Svg>
);

const AaIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 20 20" fill="none">
    <Path d="M11.0023 13.3253L7.71459 4.55815C7.67151 4.44326 7.59439 4.34424 7.49354 4.27434C7.39269 4.20444 7.2729 4.16699 7.1502 4.16699C7.02749 4.16699 6.90771 4.20444 6.80685 4.27434C6.706 4.34424 6.62888 4.44326 6.58581 4.55815L3.29811 13.3253C3.24374 13.4746 3.25051 13.6394 3.31696 13.7837C3.38341 13.928 3.50416 14.0403 3.65295 14.096C3.80173 14.1518 3.96651 14.1465 4.11145 14.0814C4.25639 14.0163 4.36975 13.8966 4.42689 13.7484L5.41758 11.1067C5.42148 11.0963 5.42848 11.0872 5.43763 11.0809C5.44679 11.0745 5.45767 11.0711 5.46882 11.0711H8.83158C8.84273 11.0711 8.85361 11.0745 8.86276 11.0809C8.87192 11.0872 8.87891 11.0963 8.88281 11.1067L9.87351 13.7484C9.93064 13.8966 10.044 14.0163 10.1889 14.0814C10.3339 14.1465 10.4987 14.1518 10.6474 14.096C10.7962 14.0403 10.917 13.928 10.9834 13.7837C11.0499 13.6394 11.0567 13.4746 11.0023 13.3253ZM5.91074 9.79107L7.09896 6.62255C7.10291 6.61216 7.10992 6.60321 7.11907 6.59689C7.12822 6.59057 7.13908 6.58719 7.1502 6.58719C7.16132 6.58719 7.17217 6.59057 7.18132 6.59689C7.19047 6.60321 7.19749 6.61216 7.20143 6.62255L8.38966 9.79162C8.39275 9.7999 8.3938 9.8088 8.3927 9.81758C8.39161 9.82635 8.38841 9.83473 8.38338 9.84199C8.37834 9.84926 8.37163 9.8552 8.3638 9.85931C8.35597 9.86342 8.34727 9.86558 8.33843 9.86559H5.96197C5.95313 9.86558 5.94442 9.86342 5.9366 9.85931C5.92877 9.8552 5.92205 9.84926 5.91702 9.84199C5.91199 9.83473 5.90879 9.82635 5.90769 9.81758C5.9066 9.8088 5.90764 9.7999 5.91074 9.79162V9.79107ZM13.9659 6.79707C12.8228 6.78886 11.7993 7.45105 11.3631 8.47928C11.3006 8.62642 11.2991 8.79236 11.359 8.94059C11.4189 9.08882 11.5351 9.20721 11.6823 9.2697C11.8294 9.33219 11.9954 9.33366 12.1436 9.27381C12.2918 9.21395 12.4102 9.09766 12.4727 8.95052C12.716 8.37818 13.2883 8.00695 13.9335 8.00256C14.819 7.99654 15.5338 8.7286 15.5338 9.6149C15.5338 9.62557 15.5297 9.63582 15.5223 9.64349C15.5149 9.65116 15.5048 9.65564 15.4941 9.656C14.8935 9.67271 14.1812 9.71271 13.5456 9.78751C12.0456 9.96395 11.1502 10.7818 11.1502 11.9752C11.1502 12.6105 11.3902 13.1807 11.8261 13.5829C12.2352 13.9596 12.7941 14.167 13.3968 14.167C14.2461 14.167 14.9774 13.9478 15.5322 13.5308H15.5338C15.5335 13.61 15.5487 13.6884 15.5787 13.7617C15.6087 13.8349 15.6528 13.9016 15.7085 13.9578C15.7642 14.014 15.8305 14.0587 15.9035 14.0893C15.9765 14.1199 16.0548 14.1358 16.134 14.1362C16.2131 14.1365 16.2916 14.1213 16.3648 14.0913C16.4381 14.0613 16.5047 14.0172 16.5609 13.9615C16.6171 13.9057 16.6618 13.8395 16.6924 13.7665C16.723 13.6935 16.739 13.6152 16.7393 13.536V9.61819C16.7393 8.079 15.5064 6.80831 13.9659 6.79707ZM13.3968 12.9615C12.9165 12.9615 12.3557 12.7031 12.3557 11.9752C12.3557 11.6829 12.4606 11.4782 12.6963 11.3114C12.9256 11.1489 13.2771 11.033 13.6864 10.9848C14.265 10.9166 14.9144 10.879 15.4711 10.8623C15.4785 10.8623 15.4859 10.8638 15.4927 10.8667C15.4995 10.8697 15.5057 10.8739 15.5108 10.8793C15.516 10.8847 15.5199 10.8911 15.5225 10.898C15.5251 10.905 15.5262 10.9124 15.5259 10.9198C15.4516 12.293 14.7519 12.9615 13.3968 12.9615Z" fill="#192647" />
  </Svg>
);

const CameraIcon = () => (
  // Figma composer icon (17 Dec): 24px, #192546 (alpha mask over a Navy rect
  // in Figma, drawn here as the shape itself).
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Path d="M13.8006 14.849C14.1295 14.5201 14.3474 14.1296 14.4543 13.6774C14.5612 13.2251 14.5612 12.777 14.4543 12.333C14.3474 11.889 14.1295 11.5026 13.8006 11.1737C13.4717 10.8448 13.0894 10.6228 12.6536 10.5077C12.2178 10.3926 11.778 10.3926 11.334 10.5077C10.89 10.6228 10.5035 10.8448 10.1746 11.1737C9.84575 11.5026 9.62785 11.889 9.52101 12.333C9.41408 12.777 9.41408 13.2251 9.52101 13.6774C9.62785 14.1296 9.84575 14.5201 10.1746 14.849C10.5035 15.1779 10.89 15.3999 11.334 15.515C11.778 15.6301 12.2178 15.6301 12.6536 15.515C13.0894 15.3999 13.4717 15.1779 13.8006 14.849ZM21.25 16.8223V10.2857C21.25 9.6608 21.0937 9.08114 20.7813 8.5467C20.4689 8.01225 20.0454 7.58881 19.5109 7.27636C18.9766 6.96393 18.3969 6.8077 17.7719 6.8077H17.1306L16.2179 4.95771C16.0206 4.57949 15.737 4.27526 15.3669 4.04504C14.997 3.81482 14.5899 3.69971 14.146 3.69971H9.80465C9.37712 3.69971 8.97423 3.81482 8.596 4.04504C8.21777 4.27526 7.92999 4.59593 7.73266 5.00704L6.86933 6.8077H6.22799C5.60311 6.8077 5.02344 6.96393 4.489 7.27636C3.95455 7.58881 3.53112 8.01225 3.21867 8.5467C2.90623 9.08114 2.75 9.6608 2.75 10.2857V16.8223C2.75 17.4473 2.90623 18.0269 3.21867 18.5613C3.53112 19.0958 3.95455 19.5193 4.489 19.8317C5.02344 20.1441 5.60311 20.3003 6.22799 20.3003H17.7719C18.3969 20.3003 18.9766 20.1441 19.5109 19.8317C20.0454 19.5193 20.4689 19.0958 20.7813 18.5613C21.0937 18.0269 21.25 17.4473 21.25 16.8223ZM14.886 15.9344C14.3597 16.4606 13.7472 16.8182 13.0483 17.0073C12.3494 17.1965 11.6464 17.1965 10.9393 17.0073C10.2322 16.8182 9.61553 16.4606 9.08934 15.9344C8.5631 15.4081 8.20955 14.7914 8.02866 14.0843C7.84777 13.3772 7.84777 12.666 8.02866 11.9507C8.20955 11.2353 8.5631 10.6145 9.08934 10.0884C9.61553 9.56214 10.2281 9.20859 10.927 9.02769C11.6258 8.84681 12.3289 8.84681 13.0359 9.02769C13.7431 9.20859 14.3597 9.56214 14.886 10.0884C15.4122 10.6145 15.7658 11.2353 15.9466 11.9507C16.1276 12.666 16.1276 13.3772 15.9466 14.0843C15.7658 14.7914 15.4122 15.4081 14.886 15.9344Z" fill="#192546" />
  </Svg>
);

const VideoIcon = () => (
  // Figma composer icon (17 Dec): 24px, #192546 (alpha mask over a Navy rect
  // in Figma, drawn here as the shape itself).
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Path d="M13.672 18.2068C14.128 18.2068 14.546 18.097 14.926 17.8775C15.3059 17.6579 15.6057 17.3581 15.8253 16.9782C16.0448 16.5981 16.1547 16.1801 16.1547 15.7241V8.27612C16.1547 7.82012 16.0448 7.40213 15.8253 7.02212C15.6057 6.64212 15.3059 6.34235 14.926 6.1228C14.546 5.90323 14.128 5.79346 13.672 5.79346H4.98266C4.52666 5.79346 4.10866 5.90323 3.72867 6.1228C3.34867 6.34235 3.04889 6.64212 2.82933 7.02212C2.60978 7.40213 2.5 7.82012 2.5 8.27612V15.7241C2.5 16.1801 2.60978 16.5981 2.82933 16.9782C3.04889 17.3581 3.34867 17.6579 3.72867 17.8775C4.10866 18.097 4.52666 18.2068 4.98266 18.2068H13.672ZM17.396 14.8881L19.4733 16.5855C19.7267 16.805 20.0138 16.8979 20.3346 16.8641C20.6555 16.8303 20.9299 16.6995 21.158 16.4714C21.386 16.2434 21.5 15.9606 21.5 15.6228V8.37745C21.5 8.03968 21.386 7.75679 21.158 7.52879C20.9299 7.30079 20.6555 7.1699 20.3346 7.13613C20.0138 7.10235 19.7267 7.19523 19.4733 7.41479L17.396 9.11212V14.8881Z" fill="#192546" />
  </Svg>
);

const AttachIcon = () => (
  // Figma composer icon (17 Dec): 24px, #192546 (alpha mask over a Navy rect
  // in Figma, drawn here as the shape itself).
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Path d="M16.3182 4.53931C16.8975 4.53931 17.4272 4.68414 17.9071 4.9738C18.3871 5.26345 18.772 5.65656 19.0617 6.15311C19.3513 6.64966 19.4962 7.18759 19.4962 7.7669L19.3969 12.9807C19.3969 13.4938 19.2189 13.9324 18.863 14.2965C18.5072 14.6607 18.0769 14.8428 17.572 14.8428C17.0671 14.8428 16.6327 14.6565 16.2686 14.2841C15.9044 13.9118 15.7141 13.4689 15.6975 12.9559L15.7968 7.74208C15.7968 7.57656 15.8506 7.44414 15.9582 7.34484C16.0658 7.24552 16.1899 7.19587 16.3306 7.19587C16.4713 7.19587 16.5954 7.24967 16.7031 7.35725C16.8106 7.46484 16.8644 7.59311 16.8644 7.74208L16.7651 12.2855C16.7651 12.5007 16.8396 12.6869 16.9886 12.8442C17.1376 13.0014 17.3196 13.08 17.5347 13.08C17.7499 13.08 17.932 13.0055 18.081 12.8566C18.2299 12.7076 18.3127 12.5256 18.3292 12.3103L18.4285 7.74208C18.4285 7.16277 18.2258 6.67036 17.8203 6.26484C17.4147 5.85932 16.9223 5.65241 16.343 5.64414C15.7638 5.63587 15.2713 5.83863 14.8657 6.25242C14.4602 6.66621 14.2575 7.16277 14.2575 7.74208L14.1582 12.9559C14.1582 13.5683 14.3113 14.1393 14.6175 14.669C14.9237 15.1986 15.3375 15.6207 15.8589 15.9352C16.3803 16.2496 16.9472 16.407 17.5596 16.407C18.172 16.407 18.7389 16.2538 19.2603 15.9476C19.7817 15.6414 20.1913 15.2234 20.4892 14.6938C20.7872 14.1641 20.9361 13.5931 20.9361 12.9807L21.0355 7.7669C21.0355 6.90622 20.8244 6.11173 20.4023 5.38345C19.9803 4.65517 19.4093 4.07586 18.6892 3.64552C17.9692 3.21517 17.1789 3 16.3182 3C15.4575 3 14.6713 3.21103 13.9596 3.63311C13.2478 4.05517 12.6809 4.63035 12.2589 5.35862C11.8369 6.0869 11.6258 6.88139 11.6258 7.74208L11.5265 12.9311C11.5265 13.1463 11.601 13.3324 11.75 13.4897C11.8989 13.6469 12.081 13.7256 12.2961 13.7256C12.5113 13.7256 12.6975 13.6511 12.8547 13.5021C13.012 13.3531 13.0906 13.1711 13.0906 12.9559L13.1899 7.74208C13.1899 7.16277 13.3265 6.62483 13.5996 6.12828C13.8727 5.63173 14.2492 5.24276 14.7292 4.96139C15.2093 4.68 15.7389 4.53931 16.3182 4.53931ZM10.2851 7.71725C10.2851 6.3269 10.6989 5.10207 11.5265 4.04276H6.36232C5.74991 4.04276 5.18301 4.19586 4.66163 4.50207C4.14025 4.80828 3.72645 5.22208 3.42025 5.74346C3.11404 6.26484 2.96094 6.83173 2.96094 7.44414V17.5738C2.96094 18.1863 3.11404 18.7572 3.42025 19.287C3.72645 19.8166 4.14025 20.2345 4.66163 20.5407C5.18301 20.8469 5.74991 21 6.36232 21H17.3361C17.9486 21 18.5155 20.8469 19.0369 20.5407C19.5583 20.2345 19.972 19.8166 20.2782 19.287C20.5845 18.7572 20.7375 18.1863 20.7375 17.5738V16.5063C20.3072 16.9035 19.819 17.2097 19.2727 17.4248C18.7265 17.64 18.1554 17.7476 17.5596 17.7476C16.583 17.7311 15.7057 17.4621 14.9278 16.9407C14.1499 16.4194 13.5789 15.7283 13.2148 14.8676C12.9003 15.0001 12.5858 15.0662 12.2713 15.0662C11.692 15.0497 11.1954 14.8303 10.7817 14.4083C10.3678 13.9863 10.1692 13.4855 10.1858 12.9062L10.2851 7.71725Z" fill="#192546" />
  </Svg>
);

const GifIcon = () => (
  // Figma composer icon (17 Dec): 24px, #192546 (alpha mask over a Navy rect
  // in Figma, drawn here as the shape itself).
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Path d="M18.5 4.5C20.433 4.5 22 6.067 22 8V16C22 17.933 20.433 19.5 18.5 19.5H5.5C3.567 19.5 2 17.933 2 16V8C2 6.067 3.567 4.5 5.5 4.5H18.5ZM7.59961 8.78711C5.5927 8.78715 4.51274 10.1281 4.5127 12C4.5127 14.1239 5.79952 15.2127 7.40137 15.2129C8.19331 15.2129 8.91327 14.9159 9.36328 14.376V15.1055H10.5156V11.6221H7.81543V12.7021H9.13867V12.8643C9.13857 13.4942 8.49965 13.9892 7.63574 13.9893C6.70874 13.9893 5.93457 13.44 5.93457 12C5.9346 10.5151 6.61919 9.9209 7.61816 9.9209C8.53577 9.92109 8.99457 10.4971 9.05762 11.127L10.3896 10.8838C10.2095 9.36303 9.03951 8.78711 7.59961 8.78711ZM11.9385 8.89551V15.1055H13.333V8.89551H11.9385ZM14.9873 8.89551V15.1055H16.3828V12.6934H18.9932V11.5596H16.3828V10.0293H19.4873V8.89551H14.9873Z" fillRule="evenodd" clipRule="evenodd" fill="#192546" />
  </Svg>
);

const EmojiIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 20 20" fill="none">
    <Path fillRule="evenodd" clipRule="evenodd" d="M10 4a6 6 0 110 12A6 6 0 0110 4zm2.861 7.404a.5.5 0 00-.707.07A2.43 2.43 0 019.875 12.304a2.43 2.43 0 01-1.78-.83.5.5 0 00-.756.656A3.43 3.43 0 009.875 13.304a3.43 3.43 0 002.536-1.174.5.5 0 00-.55-.726zM7.625 7.5c-.345 0-.625.392-.625.875s.28.875.625.875.625-.392.625-.875S7.97 7.5 7.625 7.5zm4.75 0c-.345 0-.625.392-.625.875s.28.875.625.875.625-.392.625-.875S12.72 7.5 12.375 7.5z" fill="#192546" />
  </Svg>
);

const RemoveIcon = () => (
  <Svg width={14} height={14} viewBox="0 0 14 14" fill="none">
    <Circle cx="7" cy="7" r="7" fill="#192546" />
    <Path d="M4.8 4.8L9.2 9.2M9.2 4.8L4.8 9.2" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
  </Svg>
);

// Expanded from a flat 32-emoji list to a categorized set covering the
// common ranges people actually reach for (per Marium — "it only shows
// selected emojis"), while staying plain unicode characters so nothing
// extra needs to be bundled or downloaded. Grouped into simple categories
// with small headers rather than one giant undifferentiated grid, since
// there are now a few hundred rather than 32.
const EMOJI_CATEGORIES: {label: string; emojis: string[]}[] = [
  {
    label: 'Smileys & Emotion',
    emojis: [
      '😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '🙃', '😉', '😊',
      '😇', '🥰', '😍', '🤩', '😘', '😗', '😚', '😙', '😋', '😛', '😜', '🤪',
      '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '😏',
      '😒', '🙄', '😬', '🤥', '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕',
      '🤢', '🤮', '🥵', '🥶', '🥴', '😵', '🤯', '🥳', '😎', '🤓', '🧐', '😕',
      '😟', '🙁', '😮', '😯', '😲', '😳', '🥺', '😦', '😧', '😨', '😰', '😥',
      '😢', '😭', '😱', '😖', '😣', '😞', '😓', '😩', '😫', '🥱', '😤', '😡',
      '😠', '🤬', '😈', '👿', '💀', '☠️', '💩',
    ],
  },
  {
    label: 'Gestures & People',
    emojis: [
      '👋', '🤚', '🖐️', '✋', '🖖', '👌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙',
      '👈', '👉', '👆', '🖕', '👇', '☝️', '👍', '👎', '✊', '👊', '🤛', '🤜',
      '👏', '🙌', '👐', '🤲', '🙏', '✍️', '💅', '🤳', '💪', '🦾', '🦵', '🦶',
      '👂', '👃', '🧠', '👀', '👁️', '👅', '👄', '💋', '🩸',
    ],
  },
  {
    label: 'Animals & Nature',
    emojis: [
      '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮',
      '🐷', '🐸', '🐵', '🙈', '🙉', '🙊', '🐔', '🐧', '🐦', '🐤', '🦆', '🦉',
      '🦇', '🐺', '🐗', '🐴', '🦄', '🐝', '🐛', '🦋', '🐌', '🐞', '🐢', '🐍',
      '🦎', '🦖', '🐙', '🦀', '🐬', '🐳', '🐘', '🦒', '🐫', '🐄', '🐑', '🐓',
      '🦃', '🐇', '🐿️', '🦔', '🌵', '🌲', '🌳', '🌴', '🌱', '🌿', '🍀', '🌸',
      '🌼', '🌻', '🌞', '🌝', '🌚', '🌕', '⭐', '🌟', '✨', '⚡', '🔥', '💧',
      '🌈', '☀️', '☁️', '⛈️', '❄️',
    ],
  },
  {
    label: 'Food & Drink',
    emojis: [
      '🍏', '🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍈', '🍒',
      '🍑', '🥭', '🍍', '🥥', '🥝', '🍅', '🍆', '🥑', '🥦', '🥬', '🥒', '🌶️',
      '🌽', '🥕', '🧄', '🧅', '🥔', '🍠', '🥐', '🍞', '🥖', '🥨', '🧀', '🥚',
      '🍳', '🥞', '🧇', '🥓', '🥩', '🍗', '🍖', '🌭', '🍔', '🍟', '🍕', '🥪',
      '🌮', '🌯', '🥙', '🧆', '🥗', '🍿', '🧈', '🧂', '🥫', '🍱', '🍜', '🍝',
      '🍣', '🍤', '🍙', '🍚', '🍛', '🍲', '🍥', '🥟', '🥠', '🍢', '🍡', '🍧',
      '🍨', '🍦', '🥧', '🍰', '🎂', '🧁', '🍮', '🍭', '🍬', '🍫', '🍩', '🍪',
      '☕', '🍵', '🧃', '🥤', '🍺', '🍻', '🥂', '🍷', '🥃', '🍸', '🍹', '🧊',
    ],
  },
  {
    label: 'Activities & Objects',
    emojis: [
      '⚽', '🏀', '🏈', '⚾', '🎾', '🏐', '🏉', '🎱', '🏓', '🏸', '🥅', '🏒',
      '🏑', '🥍', '🏏', '🥊', '🥋', '🎽', '🛹', '🛼', '🛷', '⛸️', '🥌', '🎿',
      '⛷️', '🏂', '🏋️', '🤼', '🤸', '⛹️', '🤺', '🤾', '🏌️', '🏇', '🧘', '🏄',
      '🏊', '🤽', '🚣', '🧗', '🚴', '🚵', '🏆', '🥇', '🥈', '🥉', '🏅', '🎖️',
      '🏵️', '🎗️', '🎫', '🎟️', '🎪', '🤹', '🎭', '🩰', '🎨', '🎬', '🎤', '🎧',
      '🎼', '🎹', '🥁', '🪘', '🎷', '🎺', '🎸', '🪕', '🎻', '🎲', '🧩', '♟️',
      '🎯', '🎳', '🎮', '🎰', '🧸', '🪀', '🪁', '🎈', '🎉', '🎊', '🎁', '🏮',
      '🧧',
    ],
  },
  {
    label: 'Travel & Places',
    emojis: [
      '🚗', '🚕', '🚙', '🚌', '🚎', '🏎️', '🚓', '🚑', '🚒', '🚐', '🛻', '🚚',
      '🚛', '🚜', '🛵', '🏍️', '🚲', '🛴', '🚨', '🚔', '🚍', '🚘', '🚖', '🚡',
      '🚠', '🚟', '🚃', '🚋', '🚞', '🚝', '🚄', '🚅', '🚈', '🚂', '🚆', '🚇',
      '🚊', '✈️', '🛫', '🛬', '🛩️', '💺', '🛰️', '🚀', '🛸', '🚁', '🛶', '⛵',
      '🚤', '🛥️', '🛳️', '⛴️', '🚢', '⚓', '🗺️', '🧭', '🏔️', '⛰️', '🌋', '🗻',
      '🏕️', '🏖️', '🏜️', '🏝️', '🏞️', '🏟️', '🏛️', '🏗️', '🧱', '🏘️', '🏚️', '🏠',
      '🏡', '🏢', '🏬', '🏣', '🏤', '🏥', '🏦', '🏨', '🏩', '🏪', '🏫', '🏭',
      '💒', '🗼', '🗽', '⛪', '🕌', '🛕', '🕍', '⛩️', '🕋', '⛲', '⛺', '🌁',
      '🌃', '🏙️', '🌄', '🌅', '🌆', '🌇', '🌉',
    ],
  },
  {
    label: 'Symbols',
    emojis: [
      '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕',
      '💞', '💓', '💗', '💖', '💘', '💝', '💟', '☮️', '✝️', '☪️', '🕉️', '☸️',
      '✡️', '🔯', '🕎', '☯️', '☦️', '🛐', '⛎', '♈', '♉', '♊', '♋', '♌',
      '♍', '♎', '♏', '♐', '♑', '♒', '♓', '🆔', '⚛️', '🉑', '☢️', '☣️',
      '📴', '📳', '🈶', '🈚', '🈸', '🈺', '🈷️', '✴️', '🆚', '💮', '🉐', '㊙️',
      '㊗️', '🈴', '🈵', '🈹', '🈲', '🅰️', '🅱️', '🆎', '🆑', '🅾️', '🆘', '❌',
      '⭕', '🛑', '⛔', '📛', '🚫', '💯', '💢', '♨️', '🚷', '🚯', '🚳', '🚱',
      '🔞', '📵', '🚭', '❗', '❓', '❕', '❔', '‼️', '⁉️', '🔅', '🔆', '〽️',
      '⚠️', '🚸', '🔱', '⚜️', '🔰', '♻️', '✅', '🈯', '💹', '❇️', '✳️', '❎',
      '🌐', '💠', 'Ⓜ️', '🌀', '💤', '🏧', '🚾', '♿', '🅿️', '🈳', '🈂️', '🛂',
      '🛃', '🛄', '🛅',
    ],
  },
];

// The backend stores emoji as HTML numeric/named character entities
// (e.g. &#x1f600;, &#128512;) — decode them back to real glyphs for display.
const decodeHtmlEntities = (str: string): string => {
  const named: Record<string, string> = {
    '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'",
    '&nbsp;': ' ',
  };
  return str
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&[a-zA-Z]+;/g, match => named[match] ?? match);
};

const CheckIcon = () => (
  <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
    <Mask id="ck" maskUnits="userSpaceOnUse" x="0" y="2" width="12" height="9">
      <Path fillRule="evenodd" clipRule="evenodd" d="M11.7541 2.30086C12.0858 2.63911 12.0809 3.18261 11.7432 3.51481L4.5973 10.5437L0.25653 6.27403C-0.0811989 5.94183 -0.0860879 5.39832 0.24561 5.06008C0.577309 4.72184 1.11999 4.71694 1.45772 5.04915L4.5973 8.13734L10.542 2.28993C10.8797 1.95773 11.4224 1.96262 11.7541 2.30086Z" fill="#006FFD" />
    </Mask>
    <G mask="url(#ck)">
      <Rect width="11.9997" height="11.9997" fill="white" />
    </G>
  </Svg>
);

const ViewMembersIcon = () => (
  <Svg width={15} height={15} viewBox="0 0 15 15" fill="none">
    <Path fillRule="evenodd" clipRule="evenodd" d="M8.41005 7.52155C9.93566 7.52166 11.1766 8.76261 11.1767 10.2882V11.042C11.1767 11.7389 10.6139 12.3017 9.91702 12.3017H5.39548C4.69865 12.3017 4.13577 11.7389 4.13577 11.042V10.2882C4.13589 8.76261 5.37683 7.52166 6.90245 7.52155H8.41005ZM6.90245 8.53335C6.43712 8.5334 5.99071 8.71841 5.66167 9.04745C5.33263 9.37648 5.14763 9.8229 5.14757 10.2882V11.042C5.14757 11.1817 5.25582 11.2899 5.39548 11.2899H9.91702C10.0567 11.2899 10.1649 11.1817 10.1649 11.042V10.2882C10.1649 9.8229 9.97987 9.37648 9.65083 9.04745C9.32179 8.71841 8.87538 8.5334 8.41005 8.53335H6.90245Z" fill="#192546" />
    <Path d="M5.39548 3C5.67776 3 5.90126 3.22364 5.90137 3.5059C5.90137 3.78825 5.67783 4.0118 5.39548 4.0118C4.84134 4.0118 4.3944 4.45937 4.3944 5.0135C4.39451 5.56754 4.84141 6.01458 5.39548 6.01458C5.67783 6.01458 5.90137 6.23812 5.90137 6.52048C5.90137 6.80283 5.67783 7.02637 5.39548 7.02637H4.64167C4.17635 7.02643 3.72993 7.21144 3.4009 7.54047C3.07188 7.86955 2.8868 8.3159 2.8868 8.78125C2.8868 8.92091 2.99504 9.02915 3.1347 9.02915C3.41705 9.02915 3.6406 9.2527 3.6406 9.53505C3.64049 9.81731 3.41698 10.041 3.1347 10.041C2.43787 10.041 1.875 9.47808 1.875 8.78125C1.875 7.5668 2.65723 6.53834 3.74847 6.16534C3.52047 5.83876 3.38265 5.44448 3.3826 5.0135C3.3826 4.47963 3.59429 3.96733 3.97177 3.58979C4.34931 3.21225 4.86155 3 5.39548 3Z" fill="#192546" />
    <Path d="M9.91702 3C10.4509 3 10.9632 3.21225 11.3407 3.58979C11.7182 3.96733 11.9299 4.47963 11.9299 5.0135C11.9299 5.44361 11.7973 5.83802 11.5647 6.16597C12.6489 6.53935 13.4375 7.56703 13.4375 8.78125C13.4375 9.47808 12.8746 10.041 12.1778 10.041C11.8955 10.041 11.672 9.81731 11.6719 9.53505C11.6719 9.2527 11.8954 9.02915 12.1778 9.02915C12.3175 9.02915 12.4257 8.92091 12.4257 8.78125C12.4257 8.3159 12.2406 7.86955 11.9116 7.54047C11.5826 7.21144 11.1361 7.02643 10.6708 7.02637H9.91702C9.63467 7.02637 9.41113 6.80283 9.41113 6.52048C9.41113 6.23812 9.63467 6.01458 9.91702 6.01458C10.4711 6.01458 10.918 5.56754 10.9181 5.0135C10.9181 4.45937 10.4712 4.0118 9.91702 4.0118C9.63467 4.0118 9.41113 3.78825 9.41113 3.5059C9.41124 3.22364 9.63474 3 9.91702 3Z" fill="#192546" />
    <Path fillRule="evenodd" clipRule="evenodd" d="M7.65625 3C8.19017 3 8.70242 3.21225 9.07996 3.58979C9.45743 3.96733 9.66912 4.47963 9.66912 5.0135C9.66907 5.54725 9.45732 6.05911 9.07996 6.43658C8.70242 6.81412 8.19017 7.02637 7.65625 7.02637C7.12232 7.02637 6.61008 6.81412 6.23254 6.43658C5.85518 6.05911 5.64343 5.54725 5.64338 5.0135C5.64338 4.47963 5.85507 3.96733 6.23254 3.58979C6.61008 3.21225 7.12232 3 7.65625 3ZM7.65625 4.0118C7.10212 4.0118 6.65518 4.45937 6.65518 5.0135C6.65529 5.56754 7.10219 6.01458 7.65625 6.01458C8.21031 6.01458 8.65721 5.56754 8.65732 5.0135C8.65732 4.45937 8.21038 4.0118 7.65625 4.0118Z" fill="#192546" />
  </Svg>
);

const DeleteMsgIcon = () => (
  <Svg width={15} height={15} viewBox="0 0 15 15" fill="none">
    <Path d="M12.344 3.125a.469.469 0 010 .937H2.344a.469.469 0 010-.937h10z" fill="#192546" />
    <Path d="M12.219 3.125l-.6 9a1.196 1.196 0 01-1.195 1.188H4.47A1.196 1.196 0 013.275 12.125l-.6-9h9.544zm-7.714 9a.187.187 0 00.187.188h5.616a.187.187 0 00.187-.188l.534-8H4.002l.503 8z" fill="#192546" />
    <Path d="M5.625 9.844V6.719a.469.469 0 01.938 0v3.125a.469.469 0 01-.938 0zm2.5 0V6.719a.469.469 0 01.938 0v3.125a.469.469 0 01-.938 0zm.418-8.594a1.197 1.197 0 011.094 1.188v1.234a.469.469 0 01-.938 0V2.438a.262.262 0 00-.183-.25l-.404-.438H6.888l-.403.438a.262.262 0 00-.184.25v1.234a.469.469 0 01-.937 0V2.438A1.197 1.197 0 016.458 1.25h2.085z" fill="#192546" />
  </Svg>
);

// ─── DMConversationScreen ─────────────────────────────────────────────────────

const DMConversationScreen = ({route, navigation}: any) => {
  const {
    recipientName,
    recipientAvatar,
    recipientUserId,
    currentUserId,
    // Sent by the Members screen; used for the header subtitle.
    recipientTitle = '',
    recipientCountry = '',
  } = route.params;
  const headerSub = [recipientTitle, recipientCountry].filter(Boolean).join(' · ');
  // Composer sits above the home indicator / Android nav bar (edge-to-edge).
  const insets = useSafeAreaInsets();

  // Kept as state rather than read straight off route.params: sending a
  // message can come back with a *different* thread id than the one this
  // screen opened with (BuddyBoss creates a fresh thread if the original
  // one was hidden/deleted on the server side). If we kept reloading with
  // the original id after that, the message would post successfully but
  // never show up here — it'd just look like it vanished on send.
  // null = no conversation with this member yet; the first send creates it.
  const [threadId, setThreadId] = useState<number | null>(route.params.threadId ?? null);
  const [thread, setThread] = useState<DMThreadDetail | null>(null);
  // Raw messages, not the grouped display list — kept separate so a newly
  // sent message can be appended locally and show up instantly, instead of
  // waiting on a full re-fetch of the thread (which is what made sent
  // messages take a few seconds to appear).
  const [rawMessages, setRawMessages] = useState<DMMessage[]>([]);
  const messages = useMemo(() => groupMessagesByDate(rawMessages), [rawMessages]);
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const {block, isBlocked} = useMemberBlock(recipientUserId);
  const cannotCompose = isBlocked || thread?.can_send_message === false;
  const [deleteMode, setDeleteMode] = useState(false);
  const [selectedMsgIds, setSelectedMsgIds] = useState<number[]>([]);
  const [attachments, setAttachments] = useState<
    {uri: string; type: 'image' | 'video' | 'file'; name: string}[]
  >([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [gifQuery, setGifQuery] = useState('');
  const [gifResults, setGifResults] = useState<GiphyGif[]>([]);
  const [gifLoading, setGifLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [textSelection, setTextSelection] = useState({start: 0, end: 0});
  const [loadError, setLoadError] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    if (threadId) {
      loadThread();
      markThreadRead(threadId).catch(() => {});
    } else {
      setLoading(false); // brand-new conversation: nothing to load yet
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Loads/searches Giphy whenever the picker is open and the query changes.
  // Empty query pulls trending GIFs so the panel isn't blank on open.
  useEffect(() => {
    if (!showGifPicker) return;
    let cancelled = false;
    setGifLoading(true);
    const timer = setTimeout(async () => {
      try {
        const data = await searchGifs(gifQuery);
        if (!cancelled) setGifResults(data);
      } catch {
        if (!cancelled) setGifResults([]);
      } finally {
        if (!cancelled) setGifLoading(false);
      }
    }, gifQuery.trim() ? 350 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [showGifPicker, gifQuery]);

  const loadThread = async (idOverride?: number) => {
    const id = idOverride ?? threadId;
    if (!id) {
      setLoading(false);
      return;
    }
    setLoadError(false);
    try {
      const data = await getThreadDetail(id);
      setThread(data);
      setRawMessages(data?.messages ?? []);
    } catch (e) {
      console.log('Thread load error:', e);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async () => {
    if ((!messageText.trim() && !attachments.length) || sending) return;

    // Attachment upload isn't wired to the backend yet — the media_upload
    // endpoint is cookie/nonce-based on web and hasn't been confirmed to
    // work with our JWT auth. Once that's confirmed, this branch should
    // upload each attachment and pass the returned media objects into
    // sendMessage() alongside the text.
    if (attachments.length) {
      Alert.alert(
        'Attachments not sent',
        'Photo/video/file sending isn’t connected to the server yet — only your text will be sent for now.',
      );
    }

    if (!messageText.trim()) {
      setAttachments([]);
      return;
    }

    const text = messageText.trim();
    setMessageText('');
    setSending(true);
    try {
      const res = await sendMessage(threadId, [recipientUserId], text);
      // The server can hand back a different thread id than the one we sent
      // (see note by the threadId state above).
      const newThreadId = res?.id;
      if (newThreadId && newThreadId !== threadId) {
        setThreadId(newThreadId);
      }
      setAttachments([]);
      // The send response already includes the full message object (with
      // sender_data, id, date_sent, etc.) — show it immediately instead of
      // waiting on a second GET request to reload the whole thread. That
      // second round trip was what made a sent message take a few seconds
      // to appear.
      const sentMsg: DMMessage | undefined = res?.messages?.[0];
      if (sentMsg) {
        setRawMessages(prev =>
          prev.some(m => m.id === sentMsg.id) ? prev : [...prev, sentMsg],
        );
        setTimeout(() => flatListRef.current?.scrollToEnd({animated: true}), 50);
      }
      // Reconcile with the server in the background (doesn't block the UI) —
      // covers cases like the sent message needing server-side fields we
      // don't have locally, or another message having arrived meanwhile.
      loadThread(newThreadId ?? threadId).catch(() => {});
    } catch (e) {
      console.log('Send error:', e);
      Alert.alert('Error', 'Could not send message.');
      setMessageText(text);
    } finally {
      setSending(false);
    }
  };

  // Sends a picked GIF immediately as its own message (rather than inserting
  // it into the text box) — matches how GIFs behave in most chat apps. The
  // GIF's direct image URL is sent as the message text; renderItem below
  // detects GIF-URL-only messages and displays them as an image instead of
  // a plain text link.
  const handleSendGif = async (gif: GiphyGif) => {
    if (!gif.url || sending) return;
    setShowGifPicker(false);
    setSending(true);
    try {
      const res = await sendMessage(threadId, [recipientUserId], gif.url);
      const newThreadId = res?.id;
      if (newThreadId && newThreadId !== threadId) {
        setThreadId(newThreadId);
      }
      const sentMsg: DMMessage | undefined = res?.messages?.[0];
      if (sentMsg) {
        setRawMessages(prev =>
          prev.some(m => m.id === sentMsg.id) ? prev : [...prev, sentMsg],
        );
        setTimeout(() => flatListRef.current?.scrollToEnd({animated: true}), 50);
      }
      loadThread(newThreadId ?? threadId).catch(() => {});
    } catch (e) {
      console.log('GIF send error:', e);
      Alert.alert('Error', 'Could not send GIF.');
    } finally {
      setSending(false);
    }
  };

  const handlePickPhoto = () => {
    launchImageLibrary({mediaType: 'photo', selectionLimit: 4, quality: 0.8}, res => {
      if (res.didCancel || res.errorCode) return;
      const picked = (res.assets || [])
        .filter(a => a.uri)
        .map(a => ({
          uri: a.uri as string,
          type: 'image' as const,
          name: a.fileName || 'photo.jpg',
        }));
      setAttachments(prev => [...prev, ...picked]);
    });
  };

  const handlePickVideo = () => {
    launchImageLibrary({mediaType: 'video', selectionLimit: 1, quality: 0.8}, res => {
      if (res.didCancel || res.errorCode) return;
      const picked = (res.assets || [])
        .filter(a => a.uri)
        .map(a => ({
          uri: a.uri as string,
          type: 'video' as const,
          name: a.fileName || 'video.mp4',
        }));
      setAttachments(prev => [...prev, ...picked]);
    });
  };

  const handlePickFile = async () => {
    try {
      const results = await pick({
        allowMultiSelection: true,
        type: [types.allFiles],
      });
      const picked = results
        .filter((r: any) => r.uri)
        .map((r: any) => ({
          uri: r.uri as string,
          type: 'file' as const,
          name: r.name || 'file',
        }));
      setAttachments(prev => [...prev, ...picked]);
    } catch (err: any) {
      if (!(isErrorWithCode(err) && err.code === errorCodes.OPERATION_CANCELED)) {
        Alert.alert('Error', 'Could not pick file. Please try again.');
      }
    }
  };

  const removeAttachment = (uri: string) => {
    setAttachments(prev => prev.filter(a => a.uri !== uri));
  };

  const insertEmoji = (emoji: string) => {
    const {start, end} = textSelection;
    const before = messageText.slice(0, start);
    const after = messageText.slice(end);
    const next = `${before}${emoji}${after}`;
    setMessageText(next);
    const cursor = start + emoji.length;
    setTextSelection({start: cursor, end: cursor});
  };

  const toggleBold = () => {
    const {start, end} = textSelection;
    if (start === end) {
      // Nothing selected — insert empty bold markers and place cursor between them
      const before = messageText.slice(0, start);
      const after = messageText.slice(start);
      setMessageText(`${before}****${after}`);
      const cursor = start + 2;
      setTextSelection({start: cursor, end: cursor});
      return;
    }
    const before = messageText.slice(0, start);
    const selected = messageText.slice(start, end);
    const after = messageText.slice(end);
    setMessageText(`${before}**${selected}**${after}`);
  };

  const handleDeleteSelected = async () => {
    if (!selectedMsgIds.length || !threadId) return;
    try {
      await deleteMessages(threadId, selectedMsgIds);
      setDeleteMode(false);
      setSelectedMsgIds([]);
      loadThread();
    } catch {
      Alert.alert('Error', 'Could not delete messages.');
    }
  };

  const toggleSelectMessage = (id: number) => {
    setSelectedMsgIds(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id],
    );
  };

  const renderItem = ({item}: any) => {
    if (item.type === 'date') {
      return (
        <View style={c.dateSeparatorWrap}>
          <View style={c.datePill}>
            <Text style={c.datePillText}>{item.label}</Text>
          </View>
        </View>
      );
    }

    const msg: DMMessage = item.data;
    const isMe = msg.sender_id === currentUserId;
    const time = formatMessageTime(msg.date_sent);
    const text = decodeHtmlEntities(
      msg.message?.raw
        ? stripHtml(msg.message.raw)
        : stripHtml(msg.message?.rendered ?? ''),
    );
    const isSelected = selectedMsgIds.includes(msg.id);
    const hasImage = msg.bp_media_ids?.length;
    const hasVideo = msg.bp_videos?.length;
    const hasDoc = msg.bp_documents?.length;
    const textIsGif = !!text && isGifUrl(text);
    // sender_data can come back null/undefined from the API — e.g. a message
    // from a user whose account was later deleted or deactivated. Reading
    // .user_avatars/.sender_name off it unconditionally used to throw inside
    // this renderItem, which is what made the whole conversation screen
    // freeze or crash on load for threads containing such a message.
    const senderName = msg.sender_data?.sender_name ?? 'Deleted user';
    const senderAvatar = msg.sender_data?.user_avatars?.thumb;

    return (
      <TouchableOpacity
        activeOpacity={deleteMode ? 0.7 : 1}
        onPress={() => deleteMode && toggleSelectMessage(msg.id)}
        style={c.msgRow}>
        <View style={c.avatarWrap}>
          {senderAvatar ? (
            <Image source={{uri: senderAvatar}} style={c.msgAvatar} />
          ) : (
            <View style={[c.msgAvatar, c.msgAvatarFallback]} />
          )}
          <View style={c.onlineBadge}><OnlineDot /></View>
        </View>
        <View style={c.msgBubble}>
          <View style={c.msgMetaRow}>
            <Text style={c.msgSenderName}>{senderName}</Text>
            <Text style={c.msgMetaTime}>{` · ${time}`}</Text>
          </View>
          {!!text && (
            textIsGif ? (
              <Image source={{uri: text}} style={c.msgGifImage} resizeMode="cover" />
            ) : (
              <Text style={c.msgText}>{text}</Text>
            )
          )}
          {hasImage && (
            <Image
              source={{uri: msg.bp_media_ids![0].attachment_data.full}}
              style={c.msgImage}
              resizeMode="cover"
            />
          )}
          {hasDoc && (
            <View style={c.docPreview}>
              <Text style={c.docName} numberOfLines={2}>{msg.bp_documents![0].filename}</Text>
              <Text style={c.docSize}>{msg.bp_documents![0].size}</Text>
            </View>
          )}
          {hasVideo && (
            <View style={c.videoPreview}>
              <Text style={c.docName} numberOfLines={1}>{msg.bp_videos![0].title}</Text>
              <Text style={c.docSize}>{'Video'}</Text>
            </View>
          )}
        </View>

        {deleteMode && (
          <TouchableOpacity
            style={[c.checkbox, isSelected && c.checkboxSelected]}
            onPress={() => toggleSelectMessage(msg.id)}>
            {isSelected && <CheckIcon />}
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={c.container}>
      <StatusBar barStyle="dark-content" />

      {/* App Header - always visible */}
      <AppHeader navigation={navigation} onDrawerOpen={() => setDrawerOpen(true)} />

      {/* Person header - always visible */}
      <View style={c.personHeader}>
        <BackButton style={c.backBtn} onPress={() => navigation.goBack()} />
        <View style={c.personInfo}>
          <Image source={{uri: recipientAvatar}} style={c.headerAvatar} />
          <View>
            <Text style={c.headerName}>{recipientName}</Text>
            {!!headerSub && <Text style={c.headerSub}>{headerSub}</Text>}
          </View>
        </View>
        <TouchableOpacity
          style={c.dotsBtn}
          onPress={() => setShowMoreOptions(true)}>
          <DotsIcon />
        </TouchableOpacity>
      </View>

      {/* Delete bar - replaces nothing, shown below headers */}
      {deleteMode && (
        <View style={c.deleteBar}>
          <View style={c.deleteBarLeft}>
            <DeleteMsgIcon />
            <Text style={c.deleteBarText}>{'Select messages to delete'}</Text>
          </View>
          <TouchableOpacity
            style={[c.deleteBtn, !selectedMsgIds.length && {opacity: 0.4}]}
            onPress={handleDeleteSelected}
            disabled={!selectedMsgIds.length}>
            <Text style={c.deleteBtnText}>{'Delete'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={c.cancelBtn}
            onPress={() => {setDeleteMode(false); setSelectedMsgIds([]);}}>
            <Text style={c.cancelBtnText}>{'Cancel'}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Messages */}
      {loading ? (
        <ActivityIndicator color="#192546" style={{marginTop: 40}} />
      ) : loadError ? (
        <View style={c.errorWrap}>
          <Text style={c.errorText}>{'Could not load this conversation.'}</Text>
          <TouchableOpacity style={c.retryBtn} onPress={() => loadThread()}>
            <Text style={c.retryBtnText}>{'Retry'}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item, idx) =>
            item.type === 'date' ? `date-${idx}` : `msg-${item.data.id}`
          }
          renderItem={renderItem}
          contentContainerStyle={c.messagesList}
          style={{backgroundColor: '#FFFFFF'}}
          // Figma "Members – Chat · Mark Devlin": a new conversation opens on
          // the member's photo, name, "title · country" and a Say hello! line.
          ListEmptyComponent={
            <View style={c.introWrap}>
              {recipientAvatar ? (
                <Image source={{uri: recipientAvatar}} style={c.introAvatar} />
              ) : (
                <View style={[c.introAvatar, c.msgAvatarFallback, c.introAvatarFallback]}>
                  <Text style={c.introInitial}>{String(recipientName || '?').charAt(0).toUpperCase()}</Text>
                </View>
              )}
              <Text style={[c.introName, c.introGap]}>{recipientName}</Text>
              {!!headerSub && <Text style={[c.introText, c.introGap]}>{headerSub}</Text>}
              <Text style={[c.introText, c.introGap]}>
                {`This is the start of your conversation with ${String(recipientName || '').trim().split(/\s+/)[0] || 'them'}. Say hello!`}
              </Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() =>
            flatListRef.current?.scrollToEnd({animated: false})
          }
        />
      )}

      {/* Can't message this member: no text box / send — just a notice.
          - I blocked them → our own wording.
          - They blocked me (or the server won't allow it): the thread comes
            back with can_send_message: false → plain "You cannot send message". */}
      {cannotCompose && (
        <View style={c.blockedBar}>
          <Text style={c.blockedBarText}>
            {isBlocked
              ? `You blocked ${recipientName}, so you can't send messages to this member.`
              : 'You cannot send message'}
          </Text>
        </View>
      )}

      {/* Compose box */}
      {!cannotCompose && (
      // 'padding' on BOTH platforms: Android runs edge-to-edge (targetSdk 36),
      // where adjustResize no longer lifts the screen, so with behavior
      // undefined the keyboard sat on top of the text box. The offset is 0
      // because this view's parent starts at the top of the screen (the old 90
      // left a gap above the keyboard on iOS).
      <KeyboardAvoidingView
        behavior="padding"
        keyboardVerticalOffset={0}>
        <View style={[c.composeOuter, {paddingBottom: 4 + insets.bottom}]}>
          {/* Message box — Figma: min 44, padding 12/16, 1px #C5C6CC, radius 5, white */}
          <View style={c.composeBox}>
          {attachments.length > 0 && (
            <View style={c.attachmentsStrip}>
              {attachments.map(att => (
                <View key={att.uri} style={c.attachmentThumbWrap}>
                  {att.type === 'file' ? (
                    <View style={c.attachmentFileChip}>
                      <Text style={c.attachmentFileName} numberOfLines={1}>
                        {att.name}
                      </Text>
                    </View>
                  ) : (
                    <Image source={{uri: att.uri}} style={c.attachmentThumb} />
                  )}
                  {att.type === 'video' && (
                    <View style={c.attachmentVideoBadge}>
                      <Text style={c.attachmentVideoBadgeText}>▶</Text>
                    </View>
                  )}
                  <TouchableOpacity
                    style={c.attachmentRemoveBtn}
                    onPress={() => removeAttachment(att.uri)}>
                    <RemoveIcon />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
          <TextInput
            style={c.composeInput}
            placeholder="Write a message..."
            placeholderTextColor="#8F9098"
            value={messageText}
            onChangeText={setMessageText}
            onFocus={() =>
              // Keep the newest message in view once the keyboard has opened.
              setTimeout(() => flatListRef.current?.scrollToEnd({animated: true}), 300)
            }
            onSelectionChange={e => setTextSelection(e.nativeEvent.selection)}
            multiline
            textAlignVertical="top"
          />
          </View>
          {/* Lower row — Figma: 44 tall, camera · video · attach · GIF (44x44
              each), Send on the right. The Aa (bold) and emoji buttons aren't
              in the Figma composer, so they're no longer shown. */}
          <View style={c.composeActionsRow}>
            <View style={c.iconsFrame}>
              <TouchableOpacity style={c.composeIconBtn} onPress={handlePickPhoto} accessibilityLabel="Add photo"><CameraIcon /></TouchableOpacity>
              <TouchableOpacity style={c.composeIconBtn} onPress={handlePickVideo} accessibilityLabel="Add video"><VideoIcon /></TouchableOpacity>
              <TouchableOpacity style={c.composeIconBtn} onPress={handlePickFile} accessibilityLabel="Attach file"><AttachIcon /></TouchableOpacity>
              <TouchableOpacity style={c.composeIconBtn} onPress={() => { setGifQuery(''); setShowGifPicker(true); }} accessibilityLabel="Add GIF"><GifIcon /></TouchableOpacity>
            </View>
            {(() => {
              const canSend = (!!messageText.trim() || attachments.length > 0) && !sending;
              if (!canSend && !sending) {
                // Disabled — Figma: #F8F9FE fill, 1px #C5C6CC border, #8F9098 text.
                return (
                  <View style={[c.sendBtn, c.sendBtnDisabled]}>
                    <Text style={[c.sendBtnText, c.sendBtnTextDisabled]}>{'Send'}</Text>
                  </View>
                );
              }
              return (
                <TouchableOpacity onPress={handleSend} disabled={!canSend}>
                  <LinearGradient {...BRAND_GRADIENT} style={c.sendBtn}>
                    {sending ? (
                      <ActivityIndicator size="small" color="#FFF" />
                    ) : (
                      <Text style={c.sendBtnText}>{'Send'}</Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              );
            })()}
          </View>
        </View>
        {showEmojiPicker && (
          <View style={c.emojiPanel}>
            <View style={c.emojiPanelHeader}>
              <Text style={c.emojiPanelTitle}>{'Emoji'}</Text>
              <TouchableOpacity onPress={() => setShowEmojiPicker(false)}>
                <Text style={c.optionsClose}>{'✕'}</Text>
              </TouchableOpacity>
            </View>
            {/* Categorized, scrollable — was a single flat 32-emoji grid
                before, which read as "only a few selected emojis". Now
                covers a few hundred common emoji across simple categories,
                capped to a fixed height so it doesn't take over the screen. */}
            <ScrollView style={c.emojiScrollArea} nestedScrollEnabled showsVerticalScrollIndicator={true}>
              {EMOJI_CATEGORIES.map(category => (
                <View key={category.label}>
                  <Text style={c.emojiCategoryLabel}>{category.label}</Text>
                  <View style={c.emojiGrid}>
                    {category.emojis.map((emoji, idx) => (
                      <TouchableOpacity
                        key={`${category.label}-${idx}`}
                        style={c.emojiCell}
                        onPress={() => insertEmoji(emoji)}>
                        <Text style={c.emojiText}>{emoji}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        )}
      </KeyboardAvoidingView>
      )}

      {/* More Options Modal */}
      <Modal
        visible={showMoreOptions}
        transparent
        animationType="slide"
        onRequestClose={() => setShowMoreOptions(false)}>
        <TouchableOpacity
          style={c.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowMoreOptions(false)}>
          <View style={c.optionsSheet}>
            <View style={c.optionsHeader}>
              <Text style={c.optionsTitle}>{'More Options'}</Text>
              <TouchableOpacity
                onPress={() => setShowMoreOptions(false)}
                style={c.optionsCloseBtn}>
                <Text style={c.optionsClose}>{'✕'}</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={c.optionRow}
              onPress={() => {
                setShowMoreOptions(false);
                navigation.navigate('DMMembers', {thread, currentUserId});
              }}>
              <ViewMembersIcon />
              <Text style={c.optionText}>{'View Members'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={c.optionRow}
              onPress={() => {
                setShowMoreOptions(false);
                setDeleteMode(true);
              }}>
              <DeleteMsgIcon />
              <Text style={c.optionText}>{'Delete Messages'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={c.optionRow}
              onPress={() => {
                setShowMoreOptions(false);
                // Let this Modal finish dismissing first — iOS can drop a Modal
                // presented while another is still closing.
                setTimeout(() => setReportOpen(true), 400);
              }}>
              <ReportIcon />
              <Text style={c.optionText}>{'Report member'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={c.optionRow}
              onPress={() => {
                setShowMoreOptions(false);
                setBlockOpen(true);
              }}>
              <BlockIcon />
              <Text style={c.optionText}>{'Block member'}</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* GIF Picker Modal — search Giphy directly and tap a result to send it. */}
      <Modal
        visible={showGifPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowGifPicker(false)}>
        <TouchableOpacity
          style={c.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowGifPicker(false)}>
          <TouchableOpacity activeOpacity={1} style={c.optionsSheet}>
            <View style={c.optionsHeader}>
              <Text style={c.optionsTitle}>{'GIFs'}</Text>
              <TouchableOpacity
                onPress={() => setShowGifPicker(false)}
                style={c.optionsCloseBtn}>
                <Text style={c.optionsClose}>{'✕'}</Text>
              </TouchableOpacity>
            </View>
            <View style={c.gifSearchWrap}>
              <TextInput
                style={c.gifSearchInput}
                placeholder="Search GIPHY"
                placeholderTextColor="#8F9098"
                value={gifQuery}
                onChangeText={setGifQuery}
                autoCorrect={false}
              />
            </View>
            {gifLoading ? (
              <ActivityIndicator color="#192546" style={{marginVertical: 24}} />
            ) : (
              <FlatList
                data={gifResults}
                keyExtractor={g => g.id}
                numColumns={3}
                contentContainerStyle={c.gifGrid}
                style={c.gifListArea}
                keyboardShouldPersistTaps="handled"
                renderItem={({item}) => (
                  <TouchableOpacity style={c.gifCell} onPress={() => handleSendGif(item)}>
                    <Image source={{uri: item.previewUrl}} style={c.gifThumb} resizeMode="cover" />
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <Text style={c.gifEmptyText}>{'No GIFs found'}</Text>
                }
              />
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      <ProfileDrawer
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        navigation={navigation}
      />

      <ReportModal
        visible={reportOpen}
        noun="Member"
        showIntro={false}
        onClose={() => setReportOpen(false)}
        onSubmit={async (labels, note) => {
          const id = Number(recipientUserId);
          if (!id) throw new Error('Member not found.');
          await submitReport('user_report', id, labels, note);
        }}
      />
      <BlockMemberSheet
        visible={blockOpen}
        name={recipientName}
        onClose={() => setBlockOpen(false)}
        onConfirm={async () => {
          setBlockOpen(false);
          const err = await block({name: recipientName, avatarUrl: recipientAvatar, title: ''});
          if (err) Alert.alert('Could not block member', err);
          else navigation?.navigate('DMList', {toast: 'Member blocked.'});
        }}
      />
    </View>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const c = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#FFFFFF'},

  // Person header
  personHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E8E9F1',
    gap: 16,
  },
  backBtn: {padding: 2},
  personInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flex: 1,
  },
  headerAvatar: {width: 40, height: 40, borderRadius: 20},
  // New-conversation intro — Figma (17 Dec): padding 8/16, column, centred,
  // 6 between items (margins, not gap — unreliable on Android/Hermes here).
  // Title and hint: Body/Body S (Runda 12 / 400 / 16), #8F9098, centred.
  // Photo size and name style read off the frame (≈64px, Navy 16 Medium).
  introWrap: {alignSelf: 'stretch', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 16, marginTop: 24},
  introGap: {marginTop: 6},
  introAvatar: {width: 64, height: 64, borderRadius: 32},
  introAvatarFallback: {alignItems: 'center', justifyContent: 'center'},
  introInitial: {color: '#192546', fontFamily: 'Runda-Medium', fontSize: 24},
  introName: {color: '#192546', textAlign: 'center', fontFamily: 'Runda-Medium', fontSize: 16, lineHeight: 20},
  introText: {color: '#8F9098', textAlign: 'center', fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16},
  headerName: {
    fontFamily: 'Runda',
    fontSize: 16,
    fontWeight: '700',
    color: '#192546',
    lineHeight: 20,
    letterSpacing: 0.08,
  },
  headerSub: {
    fontFamily: 'Runda',
    fontSize: 14,
    fontWeight: '500',
    color: '#8F9098',
  },
  dotsBtn: {padding: 8},

  // Delete bar
  deleteBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E8E9F1',
    backgroundColor: '#F9FAFB',
  },
  deleteBarLeft: {flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1},
  deleteBarText: {
    fontFamily: 'Runda',
    fontSize: 14,
    fontWeight: '500',
    color: '#192546',
  },
  deleteBtn: {
    height: 36,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#E53935',
    borderRadius: 5,
  },
  deleteBtnText: {color: '#FFF', fontFamily: 'Runda', fontSize: 14, fontWeight: '500'},
  cancelBtn: {
    height: 36,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#0C4D91',
  },
  cancelBtnText: {color: '#0C4D91', fontFamily: 'Runda', fontSize: 14, fontWeight: '500'},

  // Messages
  messagesList: {
    padding: 16,
    paddingBottom: 8,
    backgroundColor: '#FFFFFF',
    gap: 24,
  },

  errorWrap: {alignItems: 'center', justifyContent: 'center', paddingTop: 60, gap: 12},
  errorText: {fontFamily: 'Runda', fontSize: 14, color: '#8F9098'},
  retryBtn: {
    height: 36,
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#0C4D91',
  },
  retryBtnText: {color: '#0C4D91', fontFamily: 'Runda', fontSize: 14, fontWeight: '500'},

  dateSeparatorWrap: {alignItems: 'center', marginVertical: 8},
  datePill: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    backgroundColor: '#E8E9F1',
    borderRadius: 3,
  },
  datePillText: {
    fontFamily: 'Runda',
    fontSize: 12,
    color: '#8F9098',
  },

  msgRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  msgRowMe: {},
  avatarWrap: {position: 'relative', width: 40, height: 40},
  msgAvatar: {width: 40, height: 40, borderRadius: 20},
  msgAvatarFallback: {backgroundColor: '#E8E9F1'},
  onlineBadge: {position: 'absolute', bottom: 0, right: 0},

  msgBubble: {flex: 1},
  msgBubbleMe: {},

  msgMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  msgSenderName: {
    fontFamily: 'Runda',
    fontSize: 14,
    fontWeight: '700',
    color: '#192546',
    lineHeight: 18,
  },
  msgMetaTime: {
    fontFamily: 'Runda',
    fontSize: 14,
    fontWeight: '400',
    color: '#8F9098',
    lineHeight: 18,
  },
  msgMeta: {
    fontFamily: 'Runda',
    fontSize: 14,
    fontWeight: '400',
    color: '#8F9098',
    lineHeight: 18,
    marginBottom: 4,
  },
  msgMetaMe: {},

  msgText: {
    fontFamily: 'Runda',
    fontSize: 14,
    fontWeight: '400',
    color: '#192546',
    lineHeight: 18,
  },

  msgImage: {width: 200, height: 150, borderRadius: 8, marginTop: 6},

  // GIF messages — square-ish preview, distinct from photo attachments
  // mostly in that it comes straight from a GIF URL rather than an uploaded
  // attachment object.
  msgGifImage: {
    width: 180,
    height: 180,
    borderRadius: 8,
    marginTop: 4,
    backgroundColor: '#E8E9F1',
  },

  docPreview: {
    backgroundColor: '#F8F9FE',
    borderRadius: 8,
    padding: 10,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#E8E9F1',
  },
  videoPreview: {
    backgroundColor: '#F8F9FE',
    borderRadius: 8,
    padding: 10,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#E8E9F1',
  },
  docName: {fontFamily: 'Runda', fontSize: 13, color: '#192546', fontWeight: '500'},
  docSize: {fontFamily: 'Runda', fontSize: 11, color: '#8F9098', marginTop: 2},

  // Square checkbox
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 3,
    borderWidth: 1.5,
    borderColor: '#C5C6CC',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxSelected: {
    backgroundColor: '#192546',
    borderColor: '#192546',
  },

  // Compose
  // Replaces the compose box when the member is blocked.
  blockedBar: {
    marginHorizontal: 16,
    marginBottom: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 5,
    backgroundColor: '#F5F6FA',
    alignItems: 'center',
  },
  blockedBarText: {
    fontFamily: 'Runda-Normal',
    fontSize: 14,
    lineHeight: 18,
    color: '#192546',
    textAlign: 'center',
  },
  // Composer — Figma "Members – Chat" (17 Dec): white bar with a 1px #E8E9F1
  // top border, padding 8/4/4/4, column, 4 between the message box and the
  // icon row (margin, not gap).
  composeOuter: {
    alignSelf: 'stretch',
    flexDirection: 'column',
    paddingTop: 8,
    paddingHorizontal: 4,
    paddingBottom: 4,
    borderTopWidth: 1,
    borderTopColor: '#E8E9F1',
    backgroundColor: '#FFFFFF',
  },
  // Inset to line up with the screen's 16px edge (as in the frame).
  composeBox: {
    minHeight: 44,
    marginHorizontal: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    justifyContent: 'flex-end',
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#C5C6CC',
    backgroundColor: '#FFFFFF',
  },
  composeInput: {
    maxHeight: 108,
    padding: 0,
    fontFamily: 'Runda',
    fontSize: 14,
    fontWeight: '400',
    color: '#192546',
    lineHeight: 18,
    textAlignVertical: 'top',
  },

  // Attachment previews
  // Inside the message box now, which has its own 12/16 padding.
  attachmentsStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingBottom: 8,
  },
  attachmentThumbWrap: {
    width: 56,
    height: 56,
    marginRight: 8,
    marginBottom: 8,
    borderRadius: 6,
    overflow: 'visible',
  },
  attachmentThumb: {
    width: 56,
    height: 56,
    borderRadius: 6,
    backgroundColor: '#C5C6CC',
  },
  attachmentFileChip: {
    width: 56,
    height: 56,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#C5C6CC',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  attachmentFileName: {
    fontFamily: 'Runda',
    fontSize: 9,
    color: '#192546',
    textAlign: 'center',
  },
  attachmentVideoBadge: {
    position: 'absolute',
    bottom: 2,
    left: 2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  attachmentVideoBadgeText: {
    color: '#FFFFFF',
    fontSize: 8,
  },
  attachmentRemoveBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
  },

  // Emoji picker
  emojiPanel: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E8E9F1',
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E8E9F1',
  },
  emojiPanelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E8E9F1',
  },
  emojiPanelTitle: {
    fontFamily: 'Runda',
    fontSize: 13,
    fontWeight: '700',
    color: '#192546',
  },
  // Capped height so a few hundred emoji don't push the compose box and
  // send button off screen — scrolls internally instead.
  emojiScrollArea: {
    maxHeight: 260,
  },
  emojiCategoryLabel: {
    fontFamily: 'Runda',
    fontSize: 11,
    fontWeight: '700',
    color: '#8F9098',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 4,
  },
  emojiCell: {
    width: '12.5%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  emojiText: {
    fontSize: 22,
  },

  // GIF picker — search box + result grid
  gifSearchWrap: {
    paddingHorizontal: 24,
    paddingBottom: 12,
  },
  gifSearchInput: {
    height: 40,
    borderWidth: 1,
    borderColor: '#E8E9F1',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontFamily: 'Runda',
    fontSize: 14,
    color: '#192546',
    backgroundColor: '#F9FAFB',
  },
  gifListArea: {
    maxHeight: 340,
  },
  gifGrid: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  gifCell: {
    flex: 1 / 3,
    aspectRatio: 1,
    margin: 4,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#E8E9F1',
  },
  gifThumb: {
    width: '100%',
    height: '100%',
  },
  gifEmptyText: {
    fontFamily: 'Runda',
    fontSize: 13,
    color: '#8F9098',
    textAlign: 'center',
    paddingVertical: 24,
  },

  // Lower row — Figma: 44 tall; icons are 44x44 targets; Send 12 in from the
  // bar's edge so it lines up with the message box.
  composeActionsRow: {
    height: 44,
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
  },
  iconsFrame: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  composeIconBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Send — Figma: 36 tall, padding 12/24, radius 50; Action/Action M text.
  sendBtn: {
    height: 36,
    marginRight: 12,
    paddingHorizontal: 24,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnDisabled: {
    borderWidth: 1,
    borderColor: '#C5C6CC',
    backgroundColor: '#F8F9FE',
  },
  sendBtnTextDisabled: {color: '#8F9098'},
  sendBtnText: {
    color: '#FFFFFF',
    fontFamily: 'Runda-Medium', // Action/Action M (12 / 500)
    fontSize: 12,
  },

  // More Options Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'flex-end',
  },
  optionsSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 36,
  },
  optionsHeader: {
    height: 56,
    paddingHorizontal: 24,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 16.5,
    position: 'relative',
    borderBottomWidth: 1,
    borderBottomColor: '#E8E9F1',
  },
  optionsTitle: {
    fontFamily: 'Runda',
    fontSize: 16,
    fontWeight: '700',
    color: '#0C4D91',
    lineHeight: 20,
    letterSpacing: 0.08,
    textAlign: 'center',
  },
  optionsCloseBtn: {position: 'absolute', right: 24, top: 18, padding: 2},
  optionsClose: {fontSize: 16, color: '#8F9098'},
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  optionText: {
    fontFamily: 'Runda',
    fontSize: 14,
    fontWeight: '700',
    color: '#192546',
  },
});

export default DMConversationScreen;
