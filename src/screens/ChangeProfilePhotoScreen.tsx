/* eslint-disable prettier/prettier */
/**
 * ChangeProfilePhotoScreen — Figma "ProjectProfile · Edit profile · Photo"
 * (Edit profile photo, empty state, and the Remove profile photo pop-up).
 *
 * Opened from the camera button on the profile avatar, "Change photo" on the
 * Edit Profile screen, and "Add a profile photo" on the Complete-your-profile card.
 *
 * - Step bar: 1 Drag to reposition · 2 Zoom to fit your face · 3 Save
 * - 358×300 image area with a 220px circular crop (rule-of-thirds grid). Drag
 *   to move; the zoom slider / ± buttons go from 100% to 300%; ↻ resets.
 * - Preview: the crop as it will look in the profile header and in a post.
 * - Change photo (camera or library) · Remove (confirm pop-up).
 * - Cancel / Save photo. Save crops the circle area with
 *   @react-native-community/image-editor and uploads it (300×300 JPEG).
 *
 * On success it goes back to the screen that opened it (route param
 * `returnTo`, default MemberProfile) with {avatarUpdate: {uri, ts}} and a
 * "saved" toast; uri '' means the photo was removed.
 */
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  View, Text, Image, TouchableOpacity, ScrollView, StyleSheet, Alert, ActivityIndicator,
  Platform, PermissionsAndroid, Linking, PanResponder, StatusBar, LayoutChangeEvent,
} from 'react-native';
import Svg, {Path, Rect, Circle, Defs, ClipPath, G, Mask} from 'react-native-svg';
import {launchCamera, launchImageLibrary, ImagePickerResponse} from 'react-native-image-picker';
import ImageEditor from '@react-native-community/image-editor';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import AppHeader, {invalidateHeaderAvatar} from '../components/AppHeader';
import BackButton from '../components/BackButton';
import ProfileDrawer from '../components/ProfileDrawer';
import ConfirmPopup from '../components/ConfirmPopup';
import {uploadAvatar, deleteAvatar, getUserIdFromToken} from '../api/profileApi';
import {apiRequest} from '../api/apiClient';
import {SaveCancelRow} from '../components/editShared';

const BASE = 'https://hub.instituteprojectmanagement.com/wp-json';
const NAVY = '#192546';
const DARK_BLUE = '#0C4D91';
const GREY = '#8F9098';
const GREY_ICON = '#7C86A1';
const ERROR_DARK = '#ED3241';

const BOX_H = 300;      // image area height (width = screen − 32, 358 on a 390 screen)
const D = 220;          // crop circle diameter
const ZMAX = 3;         // 300%
const TRACK = 154;      // slider width
const OUT = 300;        // uploaded avatar size (px)

// Gravatar / BuddyBoss "mystery man" defaults don't count as a photo.
export const isRealPhoto = (url: string) =>
  !!url && !/mystery|gravatar\.com\/avatar\/[0-9a-f]+\?d=|default-avatar|avatar-default/i.test(url);

// ─── Icons (Figma) ────────────────────────────────────────────────────────────
const CropGuide = () => (
  <Svg width={220} height={220} viewBox="0 0 220 220" fill="none">
    <Defs>
      <ClipPath id="cropClip"><Rect width={220} height={220} rx={110} fill="#FFF" /></ClipPath>
    </Defs>
    <G clipPath="url(#cropClip)">
      <Rect x={73} width={1} height={220} fill="#FFF" fillOpacity={0.45} />
      <Rect y={73} width={220} height={1} fill="#FFF" fillOpacity={0.45} />
      <Rect x={147} width={1} height={220} fill="#FFF" fillOpacity={0.45} />
      <Rect y={147} width={220} height={1} fill="#FFF" fillOpacity={0.45} />
    </G>
    <Rect x={1} y={1} width={218} height={218} rx={109} stroke="#FFF" strokeWidth={2} />
  </Svg>
);

export const MoveIcon = () => (
  <Svg width={14} height={14} viewBox="0 0 14 14" fill="none">
    <Path fill="#FFF" d="M7.01626 0.65682C7.02197 0.656998 7.02765 0.65759 7.03335 0.657959C7.0586 0.65959 7.08329 0.663042 7.10741 0.668213C7.1143 0.669687 7.12107 0.671578 7.12791 0.67334C7.15234 0.679654 7.17626 0.686999 7.19912 0.696696C7.25789 0.721527 7.31301 0.757661 7.36091 0.805501L9.11091 2.5555C9.31024 2.75483 9.31024 3.0785 9.11091 3.27783C8.91157 3.47712 8.58789 3.47715 8.38858 3.27783L7.51016 2.39941V6.48958H11.6003L10.7219 5.61117C10.5228 5.41183 10.5227 5.0881 10.7219 4.88883C10.9212 4.68957 11.2449 4.68971 11.4442 4.88883L13.1942 6.63883C13.3936 6.83817 13.3936 7.16184 13.1942 7.36117L11.4442 9.11117C11.2449 9.31046 10.9212 9.31048 10.7219 9.11117C10.5228 8.91183 10.5227 8.5881 10.7219 8.38883L11.6003 7.51042H7.51016V11.6006L8.38858 10.7222C8.58784 10.5229 8.91156 10.523 9.11091 10.7222C9.31024 10.9215 9.31024 11.2452 9.11091 11.4445L7.36091 13.1945C7.32749 13.2279 7.2902 13.2549 7.25096 13.2771C7.24756 13.279 7.24416 13.2809 7.24071 13.2828C7.19823 13.3056 7.15354 13.3219 7.10741 13.3318C7.10547 13.3322 7.10365 13.3331 7.10171 13.3335C7.03441 13.3471 6.96506 13.3472 6.89777 13.3335C6.89583 13.3331 6.89401 13.3322 6.89207 13.3318C6.79931 13.3118 6.7106 13.2665 6.63858 13.1945L4.88858 11.4445C4.68947 11.2452 4.68935 10.9214 4.88858 10.7222C5.08784 10.5229 5.41156 10.523 5.61091 10.7222L6.48932 11.6006V7.51042H2.39915L3.27757 8.38883C3.4769 8.58817 3.4769 8.91184 3.27757 9.11117C3.07824 9.31046 2.75456 9.31048 2.55524 9.11117L0.805242 7.36117C0.630692 7.18642 0.609294 6.91625 0.74087 6.71802C0.745537 6.71099 0.75068 6.70429 0.755681 6.69751C0.770686 6.67718 0.786837 6.65724 0.805242 6.63883L2.55524 4.88883C2.7545 4.68957 3.07823 4.68971 3.27757 4.88883C3.4769 5.08817 3.4769 5.41184 3.27757 5.61117L2.39915 6.48958H6.48932V2.39941L5.61091 3.27783C5.41157 3.47712 5.08789 3.47715 4.88858 3.27783C4.68947 3.0785 4.68935 2.75477 4.88858 2.5555L6.63858 0.805501L6.67731 0.770752C6.69263 0.758246 6.70882 0.747033 6.72516 0.736572C6.75721 0.71606 6.79187 0.699455 6.82827 0.686442C6.83309 0.684725 6.83766 0.682314 6.84251 0.680745L6.8972 0.667074C6.9051 0.665458 6.9131 0.664332 6.92113 0.663086C6.92684 0.662195 6.93248 0.660934 6.93822 0.660238C6.95839 0.657803 6.97891 0.65626 6.99974 0.65625C7.00519 0.65625 7.01086 0.65665 7.01626 0.65682Z" />
  </Svg>
);

export const ZoomOutIcon = () => (
  <Svg width={18} height={18} viewBox="0 0 18 18" fill="none">
    <Path fill={GREY_ICON} d="M10.5 7.59375C10.8624 7.59375 11.1562 7.88756 11.1562 8.25C11.1562 8.61244 10.8624 8.90625 10.5 8.90625H6C5.63756 8.90625 5.34375 8.61244 5.34375 8.25C5.34375 7.88756 5.63756 7.59375 6 7.59375H10.5Z" />
    <Path fill={GREY_ICON} fillRule="evenodd" clipRule="evenodd" d="M8.25 1.59375C11.9261 1.59375 14.9062 4.57385 14.9062 8.25C14.9062 9.85153 14.3398 11.3203 13.3975 12.4688L16.2144 15.2864C16.4703 15.5427 16.4705 15.9582 16.2144 16.2144C15.9582 16.4705 15.5427 16.4703 15.2864 16.2144L12.4688 13.3975C11.3203 14.3398 9.85153 14.9062 8.25 14.9062C4.57385 14.9062 1.59375 11.9261 1.59375 8.25C1.59375 4.57385 4.57385 1.59375 8.25 1.59375ZM8.25 2.90625C5.29873 2.90625 2.90625 5.29873 2.90625 8.25C2.90625 11.2013 5.29873 13.5938 8.25 13.5938C9.69601 13.5938 11.0065 13.018 11.9685 12.085C11.9852 12.0635 12.0037 12.0432 12.0234 12.0234C12.0432 12.0037 12.0635 11.9852 12.085 11.9685C13.018 11.0065 13.5938 9.69601 13.5938 8.25C13.5938 5.29873 11.2013 2.90625 8.25 2.90625Z" />
  </Svg>
);

export const ZoomInIcon = () => (
  <Svg width={18} height={18} viewBox="0 0 18 18" fill="none">
    <Path fill={GREY_ICON} d="M8.25 5.34375C8.61244 5.34375 8.90625 5.63756 8.90625 6V7.59375H10.5C10.8624 7.59375 11.1562 7.88756 11.1562 8.25C11.1562 8.61244 10.8624 8.90625 10.5 8.90625H8.90625V10.5C8.90625 10.8624 8.61244 11.1562 8.25 11.1562C7.88756 11.1562 7.59375 10.8624 7.59375 10.5V8.90625H6C5.63756 8.90625 5.34375 8.61244 5.34375 8.25C5.34375 7.88756 5.63756 7.59375 6 7.59375H7.59375V6C7.59375 5.63756 7.88756 5.34375 8.25 5.34375Z" />
    <Path fill={GREY_ICON} fillRule="evenodd" clipRule="evenodd" d="M8.25 1.59375C11.9261 1.59375 14.9062 4.57385 14.9062 8.25C14.9062 9.85153 14.3398 11.3203 13.3975 12.4688L16.2144 15.2864C16.4703 15.5427 16.4705 15.9582 16.2144 16.2144C15.9582 16.4705 15.5427 16.4703 15.2864 16.2144L12.4688 13.3975C11.3203 14.3398 9.85153 14.9062 8.25 14.9062C4.57385 14.9062 1.59375 11.9261 1.59375 8.25C1.59375 4.57385 4.57385 1.59375 8.25 1.59375ZM8.25 2.90625C5.29873 2.90625 2.90625 5.29873 2.90625 8.25C2.90625 11.2013 5.29873 13.5938 8.25 13.5938C9.69601 13.5938 11.0065 13.018 11.9685 12.085C11.9852 12.0635 12.0037 12.0432 12.0234 12.0234C12.0432 12.0037 12.0635 11.9852 12.085 11.9685C13.018 11.0065 13.5938 9.69601 13.5938 8.25C13.5938 5.29873 11.2013 2.90625 8.25 2.90625Z" />
  </Svg>
);

export const ResetIcon = () => (
  <Svg width={18} height={18} viewBox="0 0 18 18" fill="none">
    <Path fill={NAVY} d="M15.75 1.59375C16.1124 1.59375 16.4062 1.88756 16.4062 2.25V5.98682C16.4067 6.00784 16.4056 6.02882 16.404 6.0498C16.4026 6.06864 16.3997 6.08711 16.3967 6.10547C16.3887 6.15523 16.3752 6.20403 16.3557 6.25122C16.3547 6.25356 16.3545 6.25622 16.3535 6.25854C16.3215 6.33328 16.2753 6.40341 16.2143 6.46436C16.1387 6.53998 16.0489 6.59231 15.9536 6.62329C15.9502 6.62442 15.9468 6.62588 15.9433 6.62695C15.9283 6.63156 15.9132 6.63517 15.8979 6.63867C15.8916 6.64013 15.8853 6.64179 15.8789 6.64307C15.8363 6.65154 15.7932 6.65626 15.75 6.65625H12C11.6376 6.65619 11.3437 6.3624 11.3437 6C11.3437 5.6376 11.6376 5.34381 12 5.34375H14.1658L13.6003 4.77832L13.363 4.56079C12.1552 3.50482 10.6083 2.90625 8.99999 2.90625C7.79489 2.90627 6.61676 3.26364 5.61473 3.93311C4.61266 4.60269 3.83107 5.55451 3.36986 6.66797C2.90868 7.7814 2.78833 9.00671 3.02342 10.1887C3.25855 11.3708 3.83895 12.4566 4.69115 13.3088C5.54335 14.161 6.62924 14.7414 7.81126 14.9766C8.99326 15.2117 10.2186 15.0913 11.332 14.6301C12.4455 14.1689 13.3973 13.3873 14.0669 12.3853C14.7364 11.3832 15.0937 10.2051 15.0937 9C15.0937 8.6376 15.3876 8.34381 15.75 8.34375C16.1124 8.34375 16.4062 8.63756 16.4062 9C16.4062 10.4648 15.972 11.8968 15.1582 13.1147C14.3444 14.3326 13.1876 15.2817 11.8345 15.8423C10.4812 16.4028 8.99155 16.5499 7.55492 16.2642C6.11834 15.9784 4.79889 15.2725 3.76317 14.2368C2.72745 13.2011 2.02161 11.8817 1.73583 10.4451C1.45006 9.00842 1.59716 7.51882 2.1577 6.16553C2.71826 4.81235 3.6674 3.65555 4.88524 2.8418C6.10315 2.02802 7.53522 1.59377 8.99999 1.59375C10.9353 1.59375 12.7871 2.31355 14.2273 3.57275L14.51 3.83203L15.0937 4.41504V2.25C15.0937 1.8876 15.3876 1.59381 15.75 1.59375Z" />
  </Svg>
);

export const UploadIcon = () => (
  <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
    <Path fill={DARK_BLUE} d="M3.924 4.356L5.496 2.784V7.212C5.496 7.316 5.536 7.404 5.616 7.476C5.688 7.548 5.776 7.584 5.88 7.584C5.984 7.584 6.072 7.548 6.144 7.476C6.216 7.404 6.252 7.316 6.252 7.212V2.784L7.836 4.356C7.908 4.436 7.996 4.476 8.1 4.476C8.204 4.476 8.292 4.44 8.364 4.368C8.436 4.288 8.472 4.196 8.472 4.092C8.472 3.988 8.436 3.9 8.364 3.828L6.156 1.62C6.076 1.54 5.984 1.5 5.88 1.5H5.844C5.748 1.516 5.672 1.552 5.616 1.608L3.384 3.828C3.312 3.9 3.276 3.988 3.276 4.092C3.276 4.196 3.316 4.288 3.396 4.368C3.468 4.44 3.556 4.476 3.66 4.476C3.756 4.476 3.844 4.436 3.924 4.356ZM9.504 7.212V8.988C9.504 9.124 9.456 9.244 9.36 9.348C9.256 9.452 9.132 9.504 8.988 9.504H2.76C2.624 9.504 2.508 9.452 2.412 9.348C2.308 9.244 2.256 9.124 2.256 8.988V7.212C2.256 7.1 2.22 7.008 2.148 6.936C2.076 6.864 1.988 6.828 1.884 6.828C1.772 6.828 1.68 6.868 1.608 6.948C1.536 7.02 1.5 7.108 1.5 7.212V8.988C1.5 9.22 1.556 9.432 1.668 9.624C1.78 9.816 1.932 9.968 2.124 10.08C2.316 10.192 2.528 10.248 2.76 10.248H8.988C9.22 10.248 9.432 10.192 9.624 10.08C9.816 9.968 9.968 9.816 10.08 9.624C10.192 9.432 10.248 9.22 10.248 8.988V7.212C10.248 7.108 10.212 7.02 10.14 6.948C10.068 6.868 9.98 6.828 9.876 6.828C9.772 6.828 9.684 6.868 9.612 6.948C9.54 7.02 9.504 7.108 9.504 7.212Z" />
  </Svg>
);

export const TrashIcon = () => (
  <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
    <Path fill={ERROR_DARK} d="M7.05603 2.244C7.12803 2.244 7.18803 2.272 7.23603 2.328C7.28403 2.376 7.30803 2.432 7.30803 2.496V2.784H5.01603V2.496C5.01603 2.432 5.04403 2.376 5.10003 2.328C5.14803 2.272 5.20403 2.244 5.26803 2.244H7.05603ZM8.06403 2.784V2.496C8.06403 2.224 7.96803 1.992 7.77603 1.8C7.57603 1.6 7.33603 1.5 7.05603 1.5H5.26803C4.99603 1.5 4.76403 1.596 4.57203 1.788C4.37203 1.98 4.27203 2.216 4.27203 2.496V2.784H2.37603C2.27203 2.784 2.18403 2.82 2.11203 2.892C2.04003 2.964 2.00403 3.052 2.00403 3.156C2.00403 3.26 2.04003 3.348 2.11203 3.42C2.18403 3.492 2.27203 3.528 2.37603 3.528H2.89203L3.25203 9.096C3.26803 9.36 3.34803 9.6 3.49203 9.816C3.62803 10.024 3.80803 10.192 4.03203 10.32C4.25603 10.44 4.49603 10.5 4.75203 10.5H7.57203C7.83603 10.5 8.08003 10.44 8.30403 10.32C8.52003 10.192 8.70003 10.02 8.84403 9.804C8.98003 9.588 9.05603 9.352 9.07203 9.096L9.44403 3.528H9.96003C10.064 3.528 10.152 3.492 10.224 3.42C10.296 3.348 10.332 3.26 10.332 3.156C10.332 3.052 10.296 2.964 10.224 2.892C10.152 2.82 10.064 2.784 9.96003 2.784H8.06403ZM3.64803 3.672H8.67603L8.32803 9.048C8.32003 9.248 8.24403 9.416 8.10003 9.552C7.94803 9.68 7.77203 9.744 7.57203 9.744H4.75203C4.55203 9.744 4.38003 9.68 4.23603 9.552C4.09203 9.416 4.01603 9.248 4.00803 9.048L3.64803 3.672ZM5.32803 5.148C5.22403 5.148 5.13603 5.184 5.06403 5.256C4.98403 5.328 4.94403 5.416 4.94403 5.52V8.088C4.94403 8.192 4.98403 8.28 5.06403 8.352C5.13603 8.424 5.22403 8.46 5.32803 8.46C5.43203 8.46 5.52003 8.424 5.59203 8.352C5.66403 8.28 5.70003 8.192 5.70003 8.088V5.52C5.70003 5.416 5.66403 5.328 5.59203 5.256C5.52003 5.184 5.43203 5.148 5.32803 5.148ZM7.38003 5.52C7.38003 5.416 7.34403 5.328 7.27203 5.256C7.20003 5.184 7.11203 5.148 7.00803 5.148C6.90403 5.148 6.81603 5.184 6.74403 5.256C6.67203 5.328 6.63603 5.416 6.63603 5.52V8.088C6.63603 8.192 6.67203 8.28 6.74403 8.352C6.81603 8.424 6.90403 8.46 7.00803 8.46C7.11203 8.46 7.20003 8.424 7.27203 8.352C7.34403 8.28 7.38003 8.192 7.38003 8.088V5.52Z" />
  </Svg>
);

const CloseIcon = () => (
  <Svg width={14} height={14} viewBox="0 0 14 14" fill="none">
    <Path d="M3.5 3.5L10.5 10.5M10.5 3.5L3.5 10.5" stroke={GREY} strokeWidth={1.4} strokeLinecap="round" />
  </Svg>
);

// Grey person silhouette (no photo yet)
const PersonFill = ({size}: {size: number}) => (
  <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
    <Circle cx={50} cy={50} r={50} fill="#C5C6CC" />
    <Circle cx={50} cy={38} r={17} fill="#FFF" />
    <Path d="M18 86C22 68 35 60 50 60C65 60 78 68 82 86C74 94 62 99 50 99C38 99 26 94 18 86Z" fill="#FFF" />
  </Svg>
);

// ─── Screen ───────────────────────────────────────────────────────────────────
type Src = {uri: string; w: number; h: number};

const ChangeProfilePhotoScreen = ({navigation, route}: any) => {
  const returnTo: string = route?.params?.returnTo || 'MemberProfile';
  const insets = useSafeAreaInsets();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [boxW, setBoxW] = useState(358);
  const [src, setSrc] = useState<Src | null>(null);       // what's in the editor
  const [hadPhoto, setHadPhoto] = useState(false);         // member has a photo on the server
  const [changed, setChanged] = useState(false);           // new photo, or moved / zoomed
  const [zoom, setZoomState] = useState(1);
  const [pos, setPos] = useState({x: 0, y: 0});            // image centre offset from box centre
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [scrollOn, setScrollOn] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // ── Load the current photo + name ─────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const uid = await getUserIdFromToken();
        if (!uid) return;
        const mp = await apiRequest(`${BASE}/custom/v1/member-profile/${uid}`);
        const b = mp?.basic || {};
        setName(b.full_name || [b.first_name, b.last_name].filter(Boolean).join(' '));
        const url: string = b.avatar_url || '';
        if (isRealPhoto(url)) {
          setHadPhoto(true);
          Image.getSize(url, (w, h) => setSrc({uri: url, w, h}), () => setSrc({uri: url, w: 300, h: 300}));
        }
      } catch (e) {
        console.log('[EditPhoto] load', e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // ── Geometry ──────────────────────────────────────────────────────────────
  // 100% = the photo just covers the whole image area; ZMAX = 300%.
  const geom = (z: number, s0src: Src | null = src, w: number = boxW) => {
    if (!s0src) return {s: 1, dw: 0, dh: 0};
    const s = Math.max(w / s0src.w, BOX_H / s0src.h) * z;
    return {s, dw: s0src.w * s, dh: s0src.h * s};
  };
  // Keep the crop circle covered by the photo.
  const clamp = (x: number, y: number, z: number, cs: Src | null = src) => {
    const {dw, dh} = geom(z, cs);
    const mx = Math.max(0, (dw - D) / 2);
    const my = Math.max(0, (dh - D) / 2);
    return {x: Math.min(mx, Math.max(-mx, x)), y: Math.min(my, Math.max(-my, y))};
  };

  // Refs so the PanResponders (created once) see current values
  const live = useRef({src, zoom, pos, clamp});
  live.current = {src, zoom, pos, clamp};

  const setZoom = (z: number) => {
    const nz = Math.min(ZMAX, Math.max(1, z));
    setZoomState(nz);
    setPos(p => live.current.clamp(p.x, p.y, nz));
    setChanged(true);
  };
  const reset = () => { setZoomState(1); setPos({x: 0, y: 0}); setChanged(true); };

  // Drag the photo
  const dragStart = useRef({x: 0, y: 0});
  const dragPan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !!live.current.src,
    onMoveShouldSetPanResponder: () => !!live.current.src,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { dragStart.current = {...live.current.pos}; setScrollOn(false); },
    onPanResponderMove: (_e, g) => {
      const {clamp: c, zoom: z} = live.current;
      setPos(c(dragStart.current.x + g.dx, dragStart.current.y + g.dy, z));
      setChanged(true);
    },
    onPanResponderRelease: () => setScrollOn(true),
    onPanResponderTerminate: () => setScrollOn(true),
  }), []);

  // Zoom slider (drag anywhere on the track)
  const sliderStart = useRef(0);
  const sliderPan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !!live.current.src,
    onMoveShouldSetPanResponder: () => !!live.current.src,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      // jump to where the track was touched, then follow the finger
      const x = Math.min(TRACK, Math.max(0, e.nativeEvent.locationX));
      sliderStart.current = x;
      setScrollOn(false);
      setZoom(1 + (x / TRACK) * (ZMAX - 1));
    },
    onPanResponderMove: (_e, g) => {
      const x = Math.min(TRACK, Math.max(0, sliderStart.current + g.dx));
      setZoom(1 + (x / TRACK) * (ZMAX - 1));
    },
    onPanResponderRelease: () => setScrollOn(true),
    onPanResponderTerminate: () => setScrollOn(true),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  // ── Pick a photo ──────────────────────────────────────────────────────────
  const onPicked = (res: ImagePickerResponse) => {
    if (res.didCancel) return;
    if (res.errorCode) {
      Alert.alert('Could not get photo', res.errorCode === 'camera_unavailable'
        ? 'The camera is not available on this device.'
        : res.errorMessage || 'Something went wrong. Please try again.');
      return;
    }
    const a = res.assets?.[0];
    if (!a?.uri) return;
    const type = (a.type || '').toLowerCase();
    if (type && !/^image\/(png|jpe?g)$/.test(type)) {
      Alert.alert('Unsupported format', 'Please choose a PNG or JPG image.');
      return;
    }
    const next = {uri: a.uri, w: a.width || 1000, h: a.height || 1000};
    setSrc(next);
    setZoomState(1);
    setPos({x: 0, y: 0});
    setChanged(true);
  };
  const pickerOptions = {mediaType: 'photo' as const, quality: 0.9 as const, maxWidth: 2000, maxHeight: 2000, saveToPhotos: false};

  const ensureCameraPermission = async (): Promise<boolean> => {
    if (Platform.OS !== 'android') return true;
    try {
      const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
      if (r === PermissionsAndroid.RESULTS.GRANTED) return true;
      Alert.alert('Camera permission needed', 'Allow camera access in Settings to take a profile photo.', [
        {text: 'Cancel', style: 'cancel'},
        {text: 'Open Settings', onPress: () => Linking.openSettings()},
      ]);
      return false;
    } catch {
      return false;
    }
  };

  const changePhoto = () => {
    Alert.alert('Change photo', undefined, [
      {text: 'Take photo', onPress: async () => { if (await ensureCameraPermission()) launchCamera(pickerOptions, onPicked); }},
      {text: 'Choose from library', onPress: () => launchImageLibrary({...pickerOptions, selectionLimit: 1}, onPicked)},
      {text: 'Cancel', style: 'cancel'},
    ]);
  };

  // ── Save / Remove ─────────────────────────────────────────────────────────
  const finish = (uri: string, message: string) => {
    invalidateHeaderAvatar();
    navigation.navigate({
      name: returnTo,
      params: {avatarUpdate: {uri, ts: Date.now()}, savedToast: {message, ts: Date.now()}},
      merge: true,
    });
  };

  const save = async () => {
    if (!src || busy) return;
    if (!changed) { navigation.goBack(); return; }
    setBusy(true);
    try {
      const {s, dw, dh} = geom(zoom);
      const size = D / s;
      const ox = (dw / 2 - pos.x - D / 2) / s;
      const oy = (dh / 2 - pos.y - D / 2) / s;
      const crop = await ImageEditor.cropImage(src.uri, {
        offset: {x: Math.max(0, Math.round(ox)), y: Math.max(0, Math.round(oy))},
        size: {width: Math.round(Math.min(size, src.w)), height: Math.round(Math.min(size, src.h))},
        displaySize: {width: OUT, height: OUT},
        resizeMode: 'cover',
        format: 'jpeg',
        quality: 0.9,
      });
      const url = await uploadAvatar(crop.uri);
      if (!url) throw new Error('upload');
      finish(crop.uri, 'Your photo has been saved');
    } catch (e) {
      console.log('[EditPhoto] save', e);
      Alert.alert('Upload failed', 'We could not update your profile photo. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setConfirmOpen(false);
    if (!hadPhoto) { setSrc(null); setChanged(false); return; } // only a picked, unsaved photo
    setBusy(true);
    const ok = await deleteAvatar();
    setBusy(false);
    if (!ok) {
      Alert.alert('Could not remove photo', 'We could not remove your profile photo. Please try again.');
      return;
    }
    finish('', 'Your photo has been removed');
  };

  // ── Rendering helpers ─────────────────────────────────────────────────────
  const {dw, dh} = geom(zoom);
  // The same crop, drawn into a small circle (preview)
  const CropPreview = ({size}: {size: number}) => {
    if (!src) return <PersonFill size={size} />;
    const k = size / D;
    return (
      <View style={{width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: 'lightgray'}}>
        <Image
          source={{uri: src.uri}}
          style={{position: 'absolute', width: dw * k, height: dh * k, left: size / 2 + pos.x * k - (dw * k) / 2, top: size / 2 + pos.y * k - (dh * k) / 2}}
        />
      </View>
    );
  };

  const onBoxLayout = (e: LayoutChangeEvent) => setBoxW(e.nativeEvent.layout.width);
  // Dim everything outside the crop circle
  const cx = boxW / 2, cy = BOX_H / 2, r = D / 2;
  const dimPath = `M0 0H${boxW}V${BOX_H}H0Z M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

  return (
    <View style={st.container}>
      <StatusBar barStyle="dark-content" />
      <AppHeader navigation={navigation} onDrawerOpen={() => setDrawerOpen(true)} />

      <ScrollView
        scrollEnabled={scrollOn}
        contentContainerStyle={[st.content, {paddingBottom: insets.bottom + 24}]}
        showsVerticalScrollIndicator={false}>
        <BackButton navigation={navigation} style={st.back} />

        <View style={st.headBlock}>
          <Text style={st.title}>{'Edit profile photo'}</Text>
          <Text style={st.subtitle}>{'Shown on your profile, posts, comments and messages.'}</Text>
        </View>

        {loading ? (
          <ActivityIndicator style={{marginTop: 40}} color={DARK_BLUE} />
        ) : (
          <>
            {/* Steps */}
            {src ? (
              <View style={st.steps}>
                {['Drag to reposition', 'Zoom to fit your face', 'Save'].map((t, i) => (
                  <View key={t} style={st.step}>
                    <View style={st.stepNum}><Text style={st.stepNumText}>{String(i + 1)}</Text></View>
                    <Text style={st.stepText}>{t}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {/* Image area */}
            <View style={st.box} onLayout={onBoxLayout} {...(src ? dragPan.panHandlers : {})}>
              {src ? (
                <>
                  <Image
                    source={{uri: src.uri}}
                    style={{position: 'absolute', width: dw, height: dh, left: boxW / 2 + pos.x - dw / 2, top: BOX_H / 2 + pos.y - dh / 2}}
                  />
                  <Svg width={boxW} height={BOX_H} style={StyleSheet.absoluteFill} pointerEvents="none">
                    <Path d={dimPath} fill="#FFFFFF" fillOpacity={0.3} fillRule="evenodd" />
                  </Svg>
                  <View style={st.guide} pointerEvents="none"><CropGuide /></View>
                  <View style={st.dragPill} pointerEvents="none">
                    <MoveIcon />
                    <Text style={st.dragPillText}>{'Drag to reposition'}</Text>
                  </View>
                </>
              ) : (
                <View style={st.emptyBox}><PersonFill size={180} /></View>
              )}
            </View>

            {/* Zoom */}
            {src ? (
              <View style={st.zoomRow}>
                <Text style={st.zoomLabel}>{'Zoom'}</Text>
                <TouchableOpacity onPress={() => setZoom(zoom - 0.1)} hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                  <ZoomOutIcon />
                </TouchableOpacity>
                <View style={st.track} {...sliderPan.panHandlers}>
                  <View style={st.trackBase} pointerEvents="none" />
                  <View style={[st.trackFill, {width: ((zoom - 1) / (ZMAX - 1)) * TRACK}]} pointerEvents="none" />
                  <View style={[st.knob, {left: ((zoom - 1) / (ZMAX - 1)) * TRACK - 8}]} pointerEvents="none" />
                </View>
                <View style={{flex: 1}} />
                <TouchableOpacity onPress={() => setZoom(zoom + 0.1)} hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                  <ZoomInIcon />
                </TouchableOpacity>
                <Text style={st.zoomLabel}>{`${Math.round(zoom * 100)}%`}</Text>
                <TouchableOpacity style={st.resetBtn} onPress={reset} activeOpacity={0.7}>
                  <ResetIcon />
                </TouchableOpacity>
              </View>
            ) : null}

            {/* Preview */}
            <View style={st.preview}>
              <View style={{gap: 2}}>
                <Text style={st.previewTitle}>{'Preview'}</Text>
                <Text style={st.caption}>{'Updates as you adjust'}</Text>
              </View>
              <View style={st.previewRow}>
                <View style={st.previewCol}>
                  <View style={st.previewAvatar}><CropPreview size={50} /></View>
                  <Text style={st.caption}>{'Profile header'}</Text>
                </View>
                <View style={st.previewCol}>
                  <View style={st.postCard}>
                    <CropPreview size={24} />
                    <View>
                      <Text style={st.postName} numberOfLines={1}>{name || 'You'}</Text>
                      <Text style={st.caption}>{'2h ago · Feed'}</Text>
                    </View>
                  </View>
                  <Text style={st.caption}>{'In a post'}</Text>
                </View>
              </View>
            </View>

            {/* Change photo · Remove */}
            <View style={st.actions}>
              <TouchableOpacity style={st.action} onPress={changePhoto} activeOpacity={0.7}>
                <UploadIcon />
                <Text style={st.changeText}>{'Change photo'}</Text>
              </TouchableOpacity>
              {src ? (
                <TouchableOpacity style={st.action} onPress={() => setConfirmOpen(true)} activeOpacity={0.7}>
                  <TrashIcon />
                  <Text style={st.removeText}>{'Remove'}</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <View style={st.rule} />

            <View style={{alignSelf: 'stretch'}}>
              <SaveCancelRow
                saveLabel="Save photo"
                onSave={save}
                onCancel={() => navigation.goBack()}
                loading={busy}
                saveDisabled={!src}
              />
            </View>
          </>
        )}
      </ScrollView>

      <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />

      {/* Remove profile photo — DS Feedback/Confirm Pop-up */}
      <ConfirmPopup
        visible={confirmOpen}
        title="Remove profile photo?"
        message="Your photo will be removed from your profile, posts, comments and messages. This can't be undone."
        confirmLabel="Remove"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={remove}
      />
    </View>
  );
};

const st = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#FFF'},
  // Figma: padding 0 16 24, column, centred, gap 16
  content: {paddingHorizontal: 16, paddingTop: 20, alignItems: 'center', gap: 16},
  back: {alignSelf: 'flex-start'},
  headBlock: {alignSelf: 'stretch', gap: 4},
  title: {color: NAVY, fontFamily: 'Runda-Bold', fontSize: 18, fontWeight: '700', letterSpacing: 0.09},
  subtitle: {color: GREY, fontFamily: 'Runda-Normal', fontSize: 14, fontWeight: '400', lineHeight: 18},

  steps: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', alignSelf: 'stretch',
    paddingVertical: 10, paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#EEF7FC',
  },
  step: {flexDirection: 'row', alignItems: 'center', gap: 4},
  stepNum: {width: 16, height: 16, borderRadius: 8, backgroundColor: DARK_BLUE, alignItems: 'center', justifyContent: 'center'},
  stepNumText: {color: '#FFF', fontFamily: 'Runda-Medium', fontSize: 10, fontWeight: '500'},
  stepText: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},

  box: {alignSelf: 'stretch', height: BOX_H, backgroundColor: '#D9D9D9', overflow: 'hidden'},
  emptyBox: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  guide: {position: 'absolute', left: 0, right: 0, top: (BOX_H - D) / 2, alignItems: 'center'},
  dragPill: {
    position: 'absolute', bottom: 12, alignSelf: 'center',
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: 6, paddingHorizontal: 12, borderRadius: 50, backgroundColor: 'rgba(25, 37, 70, 0.85)',
  },
  dragPillText: {color: '#FFF', fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},

  zoomRow: {flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch'},
  zoomLabel: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},
  track: {width: TRACK, height: 20, justifyContent: 'center'},
  trackBase: {position: 'absolute', left: 0, right: 0, height: 4, borderRadius: 2, backgroundColor: '#E8E9F1'},
  trackFill: {position: 'absolute', left: 0, height: 4, borderRadius: 2, backgroundColor: DARK_BLUE},
  knob: {position: 'absolute', width: 16, height: 16, borderRadius: 16, borderWidth: 2, borderColor: DARK_BLUE, backgroundColor: '#FFF'},
  resetBtn: {width: 36, height: 36, borderRadius: 8, borderWidth: 1, borderColor: DARK_BLUE, alignItems: 'center', justifyContent: 'center'},

  preview: {alignSelf: 'stretch', padding: 16, gap: 12, borderRadius: 8, backgroundColor: '#F8F9FE'},
  previewTitle: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},
  caption: {color: GREY, fontFamily: 'Runda-Normal', fontSize: 12, fontWeight: '400', lineHeight: 16},
  previewRow: {flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-around'},
  previewCol: {alignItems: 'center', gap: 8},
  // 56px avatar with a 3px white ring
  previewAvatar: {width: 56, height: 56, borderRadius: 56, borderWidth: 3, borderColor: '#FFF', overflow: 'hidden', backgroundColor: 'lightgray'},
  postCard: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8,
    borderWidth: 1, borderColor: '#E8E9F1', backgroundColor: '#FFF',
  },
  postName: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500', maxWidth: 130},

  actions: {flexDirection: 'row', alignItems: 'center', gap: 24, alignSelf: 'stretch'},
  action: {flexDirection: 'row', alignItems: 'center', gap: 6},
  changeText: {color: DARK_BLUE, fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},
  removeText: {color: ERROR_DARK, fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},
  rule: {alignSelf: 'stretch', height: 1, backgroundColor: '#E8E9F1'},

  overlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
  },
  dialog: {alignSelf: 'stretch', backgroundColor: '#FFF', borderRadius: 8, paddingHorizontal: 16, paddingTop: 36, paddingBottom: 16, gap: 12},
  dialogClose: {position: 'absolute', top: 12, right: 12},
  // Heading/H2, centred
  dialogTitle: {color: NAVY, textAlign: 'center', fontFamily: 'Runda-Bold', fontSize: 18, fontWeight: '700', letterSpacing: 0.09},
  // Body/Body M, centred
  dialogText: {color: GREY, textAlign: 'center', fontFamily: 'Runda-Normal', fontSize: 14, fontWeight: '400', lineHeight: 18},
  dialogBtns: {flexDirection: 'row', gap: 12, marginTop: 8},
  dialogBtn: {flex: 1, paddingVertical: 10, paddingHorizontal: 15, borderRadius: 5, alignItems: 'center', justifyContent: 'center'},
  // Cancel — grey outline; Remove — Support-Error-Dark fill
  dialogCancel: {borderWidth: 1, borderColor: GREY, backgroundColor: '#FFF'},
  dialogRemove: {backgroundColor: ERROR_DARK},
  dialogCancelText: {color: GREY, fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},
  dialogRemoveText: {color: '#FFF', fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},
});

export default ChangeProfilePhotoScreen;
