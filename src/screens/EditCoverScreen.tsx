/* eslint-disable prettier/prettier */
/**
 * EditCoverScreen — Figma "ProjectProfile · Edit profile · Cover".
 * Opened from "Change cover" on the Edit Profile screen and "Change cover
 * photo" in the owner's ⋯ menu on the ProjectProfile.
 *
 * - Editor: the 92px "visible on your profile" band (white 1.5px frame) with a
 *   16px dimmed strip above and below, the member's photo on the left, and the
 *   "Drag to reposition" pill. Zoom row as on Edit profile photo (100–300%).
 * - IPM cover library: Upload · Current cover · the IPM presets.
 *   NOTE: the preset covers aren't in the app yet (waiting on Aulia/Tina) —
 *   add them to COVER_LIBRARY below and they appear in the grid.
 * - Remove cover (DELETE …/members/{id}/cover) · Cancel / Save cover.
 *
 * Save crops the 92px band (1584 px wide JPEG) with
 * @react-native-community/image-editor and uploads it via uploadCover().
 * Then it goes back to `returnTo` with {coverUpdate: {uri, ts}} and a toast.
 */
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  View, Text, Image, TouchableOpacity, ScrollView, StyleSheet, Alert, ActivityIndicator,
  PanResponder, StatusBar, LayoutChangeEvent, ImageSourcePropType,
} from 'react-native';
import Svg, {Path, Circle} from 'react-native-svg';
import {launchImageLibrary} from 'react-native-image-picker';
import ImageEditor from '@react-native-community/image-editor';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import AppHeader from '../components/AppHeader';
import BackButton from '../components/BackButton';
import ProfileDrawer from '../components/ProfileDrawer';
import ConfirmPopup from '../components/ConfirmPopup';
import {uploadCover, deleteCover, checkCoverAsset, getUserIdFromToken} from '../api/profileApi';
import {apiRequest} from '../api/apiClient';
import {SaveCancelRow} from '../components/editShared';
import {MoveIcon, ZoomOutIcon, ZoomInIcon, UploadIcon, TrashIcon, isRealPhoto} from './ChangeProfilePhotoScreen';

const BASE = 'https://hub.instituteprojectmanagement.com/wp-json';
const NAVY = '#192546';
const DARK_BLUE = '#0C4D91';
const GREY = '#8F9098';
const ERROR_DARK = '#ED3241';

const BAND = 16;            // dimmed strip above / below
const FRAME_H = 92;         // the part shown on the profile
const BOX_H = FRAME_H + BAND * 2;
const ZMAX = 3;
const TRACK = 154;
const OUT_W = 1584;         // uploaded cover width

// IPM preset covers — empty until the images are supplied.
// e.g. {id: 'ipm-curve', name: 'IPM Curve', source: require('../assets/covers/ipm-curve.jpg')}
type Preset = {id: string; name: string; source: ImageSourcePropType};
const COVER_LIBRARY: Preset[] = [];

type Src = {uri: string; w: number; h: number};
type Pick = 'current' | 'upload' | string; // string = preset id

// Figma 16×16 upload icon (navy) for the Upload tile
const UploadIcon16 = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path fill={NAVY} d="M5.232 5.808L7.328 3.712V9.616C7.328 9.75467 7.38133 9.872 7.488 9.968C7.584 10.064 7.70133 10.112 7.84 10.112C7.97867 10.112 8.096 10.064 8.192 9.968C8.288 9.872 8.336 9.75467 8.336 9.616V3.712L10.448 5.808C10.544 5.91467 10.6613 5.968 10.8 5.968C10.9387 5.968 11.056 5.92 11.152 5.824C11.248 5.71733 11.296 5.59467 11.296 5.456C11.296 5.31733 11.248 5.2 11.152 5.104L8.208 2.16C8.10133 2.05333 7.97867 2 7.84 2H7.792C7.664 2.02133 7.56267 2.06933 7.488 2.144L4.512 5.104C4.416 5.2 4.368 5.31733 4.368 5.456C4.368 5.59467 4.42133 5.71733 4.528 5.824C4.624 5.92 4.74133 5.968 4.88 5.968C5.008 5.968 5.12533 5.91467 5.232 5.808ZM12.672 9.616V11.984C12.672 12.1653 12.608 12.3253 12.48 12.464C12.3413 12.6027 12.176 12.672 11.984 12.672H3.68C3.49867 12.672 3.344 12.6027 3.216 12.464C3.07733 12.3253 3.008 12.1653 3.008 11.984V9.616C3.008 9.46667 2.96 9.344 2.864 9.248C2.768 9.152 2.65067 9.104 2.512 9.104C2.36267 9.104 2.24 9.15733 2.144 9.264C2.048 9.36 2 9.47733 2 9.616V11.984C2 12.2933 2.07467 12.576 2.224 12.832C2.37333 13.088 2.576 13.2907 2.832 13.44C3.088 13.5893 3.37067 13.664 3.68 13.664H11.984C12.2933 13.664 12.576 13.5893 12.832 13.44C13.088 13.2907 13.2907 13.088 13.44 12.832C13.5893 12.576 13.664 12.2933 13.664 11.984V9.616C13.664 9.47733 13.616 9.36 13.52 9.264C13.424 9.15733 13.3067 9.104 13.168 9.104C13.0293 9.104 12.912 9.15733 12.816 9.264C12.72 9.36 12.672 9.47733 12.672 9.616Z" />
  </Svg>
);

const CheckCircle = () => (
  <Svg width={18} height={18} viewBox="0 0 18 18" fill="none">
    <Circle cx={9} cy={9} r={8.25} stroke="#FFF" strokeWidth={1.5} />
    <Path d="M5.5 9.2L7.8 11.4L12.5 6.7" stroke="#FFF" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

const EditCoverScreen = ({navigation, route}: any) => {
  const returnTo: string = route?.params?.returnTo || 'MemberProfile';
  const insets = useSafeAreaInsets();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [boxW, setBoxW] = useState(358);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [scrollOn, setScrollOn] = useState(true);

  const [avatar, setAvatar] = useState('');
  const [current, setCurrent] = useState<Src | null>(null);  // cover on the server
  const [uploaded, setUploaded] = useState<Src | null>(null); // picked from the phone
  const [pick, setPick] = useState<Pick>('current');
  const [presetSrc, setPresetSrc] = useState<Src | null>(null);
  const [zoom, setZoomState] = useState(1);
  const [pos, setPos] = useState({x: 0, y: 0});
  const [changed, setChanged] = useState(false);

  const src: Src | null = pick === 'current' ? current : pick === 'upload' ? uploaded : presetSrc;

  useEffect(() => {
    (async () => {
      try {
        const uid = await getUserIdFromToken();
        if (!uid) return;
        const mp = await apiRequest(`${BASE}/custom/v1/member-profile/${uid}`);
        const b = mp?.basic || {};
        setAvatar(isRealPhoto(b.avatar_url || '') ? b.avatar_url : '');
        const cover: string = b.cover_url || '';
        if (cover) Image.getSize(cover, (w, h) => setCurrent({uri: cover, w, h}), () => setCurrent({uri: cover, w: 1584, h: 396}));
      } catch (e) {
        console.log('[EditCover] load', e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // 100% = the image covers the whole editor; keep the 92px frame covered.
  const geom = (z: number, s: Src | null = src) => {
    if (!s) return {sc: 1, dw: 0, dh: 0};
    const sc = Math.max(boxW / s.w, BOX_H / s.h) * z;
    return {sc, dw: s.w * sc, dh: s.h * sc};
  };
  const clamp = (x: number, y: number, z: number) => {
    const {dw, dh} = geom(z);
    const mx = Math.max(0, (dw - boxW) / 2);
    const my = Math.max(0, (dh - FRAME_H) / 2);
    return {x: Math.min(mx, Math.max(-mx, x)), y: Math.min(my, Math.max(-my, y))};
  };
  const live = useRef({src, zoom, pos, clamp});
  live.current = {src, zoom, pos, clamp};

  const setZoom = (z: number) => {
    const nz = Math.min(ZMAX, Math.max(1, z));
    setZoomState(nz);
    setPos(p => live.current.clamp(p.x, p.y, nz));
    setChanged(true);
  };
  const resetFrame = () => { setZoomState(1); setPos({x: 0, y: 0}); };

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

  const sliderStart = useRef(0);
  const sliderPan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !!live.current.src,
    onMoveShouldSetPanResponder: () => !!live.current.src,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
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

  // ── Choosing a cover ──────────────────────────────────────────────────────
  const choose = (p: Pick) => { setPick(p); resetFrame(); setChanged(p !== 'current'); };

  const upload = () => {
    launchImageLibrary({mediaType: 'photo', quality: 0.9, maxWidth: 2560, maxHeight: 2560, selectionLimit: 1}, res => {
      if (res?.didCancel || !res?.assets?.[0]) return;
      const a = res.assets[0];
      const {asset, error} = checkCoverAsset(a); // JPEG / PNG / GIF, max 5 MB
      if (!asset) { Alert.alert('Cover photo', error || 'Please choose another image.'); return; }
      setUploaded({uri: asset.uri, w: a.width || 1584, h: a.height || 396});
      choose('upload');
    });
  };

  const choosePreset = (p: Preset) => {
    const r = Image.resolveAssetSource(p.source);
    setPresetSrc({uri: r.uri, w: r.width, h: r.height});
    choose(p.id);
  };

  // ── Save / Remove ─────────────────────────────────────────────────────────
  const finish = (uri: string, message: string) => {
    navigation.navigate({
      name: returnTo,
      params: {coverUpdate: {uri, ts: Date.now()}, savedToast: {message, ts: Date.now()}},
      merge: true,
    });
  };

  const save = async () => {
    if (!src || busy) return;
    if (!changed) { navigation.goBack(); return; }
    setBusy(true);
    try {
      const {sc, dw, dh} = geom(zoom);
      const ox = (dw / 2 - pos.x - boxW / 2) / sc;
      const oy = (dh / 2 - pos.y - FRAME_H / 2) / sc;
      const crop = await ImageEditor.cropImage(src.uri, {
        offset: {x: Math.max(0, Math.round(ox)), y: Math.max(0, Math.round(oy))},
        size: {width: Math.round(Math.min(boxW / sc, src.w)), height: Math.round(Math.min(FRAME_H / sc, src.h))},
        displaySize: {width: OUT_W, height: Math.round((OUT_W * FRAME_H) / boxW)},
        resizeMode: 'cover',
        format: 'jpeg',
        quality: 0.9,
      });
      const url = await uploadCover({uri: crop.uri, type: 'image/jpeg', name: 'cover.jpg'});
      if (!url) throw new Error('upload');
      finish(crop.uri, 'Your cover has been saved');
    } catch (e) {
      console.log('[EditCover] save', e);
      Alert.alert('Upload failed', 'We could not update your cover photo. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  // Figma confirm pop-up (DS Feedback/Confirm Pop-up). After removing, the
  // profile shows the default IPM cover.
  const [confirmOpen, setConfirmOpen] = useState(false);
  const remove = () => setConfirmOpen(true);
  const doRemove = async () => {
    setConfirmOpen(false);
    setBusy(true);
    const ok = await deleteCover();
    setBusy(false);
    if (!ok) { Alert.alert('Could not remove cover', 'Please try again.'); return; }
    finish('', 'Cover removed');
  };

  // ── Render ────────────────────────────────────────────────────────────────
  const {dw, dh} = geom(zoom);
  const onBoxLayout = (e: LayoutChangeEvent) => setBoxW(e.nativeEvent.layout.width);
  const tileW = (boxW - 12) / 2;

  const Tile = ({k, label, children}: {k: Pick; label: string; children: React.ReactNode}) => {
    const on = pick === k;
    return (
      <View style={{width: tileW, gap: 6}}>
        <TouchableOpacity
          style={[st.tile, on && st.tileOn]}
          activeOpacity={0.85}
          onPress={() => (k === 'upload' && !uploaded ? upload() : choose(k))}>
          {children}
          {on ? <View style={st.tileCheck}><CheckCircle /></View> : null}
        </TouchableOpacity>
        <Text style={[st.caption, on && st.captionOn]} numberOfLines={1}>{on ? `${label} · Selected` : label}</Text>
      </View>
    );
  };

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
          <Text style={st.title}>{'Edit cover'}</Text>
          <Text style={st.subtitle}>{'Upload your own cover. Best at 1584 × 396 px · JPG or PNG up to 5 MB.'}</Text>
        </View>

        {loading ? (
          <ActivityIndicator style={{marginTop: 40}} color={DARK_BLUE} />
        ) : (
          <>
            {/* Editor */}
            <View style={st.box} onLayout={onBoxLayout} {...(src ? dragPan.panHandlers : {})}>
              {src ? (
                <Image
                  source={{uri: src.uri}}
                  style={{position: 'absolute', width: dw, height: dh, left: boxW / 2 + pos.x - dw / 2, top: BOX_H / 2 + pos.y - dh / 2}}
                />
              ) : null}
              {/* dimmed strips outside the visible band */}
              <View style={[st.band, {top: 0}]} pointerEvents="none" />
              <View style={[st.band, {bottom: 0}]} pointerEvents="none" />
              <View style={st.frame} pointerEvents="none">
                <View style={st.visibleTag}><Text style={st.visibleTagText}>{'Visible on your profile'}</Text></View>
              </View>
              <View style={st.dpWrap} pointerEvents="none">
                {avatar ? <Image source={{uri: avatar}} style={st.dp} /> : <View style={st.dp} />}
              </View>
              {src ? (
                <View style={st.dragPill} pointerEvents="none">
                  <MoveIcon />
                  <Text style={st.dragPillText}>{'Drag to reposition'}</Text>
                </View>
              ) : null}
            </View>

            {/* Zoom */}
            {src ? (
              <View style={st.zoomRow}>
                <Text style={st.label}>{'Zoom'}</Text>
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
                <Text style={st.label}>{`${Math.round(zoom * 100)}%`}</Text>
              </View>
            ) : null}

            {/* Upload only — the IPM cover library is on hold (Aulia, 16 Dec): it
                comes back once the website has the same covers. */}
            <View style={st.library}>
              <TouchableOpacity style={st.uploadBtn} activeOpacity={0.85} onPress={upload}>
                <UploadIcon16 />
                <Text style={st.uploadText}>{uploaded ? 'Upload a different image' : 'Upload'}</Text>
              </TouchableOpacity>
              <Text style={st.caption}>{'JPG or PNG, up to 5 MB'}</Text>
            </View>

            <View style={st.rule} />

            {current ? (
              <TouchableOpacity style={st.removeRow} onPress={remove} activeOpacity={0.7}>
                <TrashIcon />
                <Text style={st.removeText}>{'Remove cover'}</Text>
              </TouchableOpacity>
            ) : null}

            <View style={{alignSelf: 'stretch'}}>
              <SaveCancelRow
                saveLabel="Save cover"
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
      <ConfirmPopup
        visible={confirmOpen}
        title="Remove this cover?"
        message="Your profile will show the default IPM cover. This can't be undone."
        confirmLabel="Remove"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={doRemove}
      />
    </View>
  );
};

const st = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#FFF'},
  content: {paddingHorizontal: 16, paddingTop: 20, alignItems: 'center', gap: 16},
  back: {alignSelf: 'flex-start'},
  headBlock: {alignSelf: 'stretch', gap: 4},
  title: {color: NAVY, fontFamily: 'Runda-Bold', fontSize: 18, fontWeight: '700', letterSpacing: 0.09},
  subtitle: {color: GREY, fontFamily: 'Runda-Normal', fontSize: 14, fontWeight: '400', lineHeight: 18},

  // Editor: 16 dim + 92 visible + 16 dim; navy behind when there's no cover yet
  box: {alignSelf: 'stretch', height: BOX_H, backgroundColor: '#1A3A6B', overflow: 'hidden', borderRadius: 6},
  band: {position: 'absolute', left: 0, right: 0, height: BAND, backgroundColor: 'rgba(5, 13, 31, 0.50)'},
  frame: {
    position: 'absolute', left: 0, right: 0, top: BAND, height: FRAME_H,
    borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.90)', padding: 8,
  },
  visibleTag: {alignSelf: 'flex-start', paddingVertical: 4, paddingHorizontal: 8, borderRadius: 4, backgroundColor: '#FFF'},
  visibleTagText: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 10, fontWeight: '500'},
  dpWrap: {position: 'absolute', left: 10, bottom: 6},
  dp: {width: 52, height: 52, borderRadius: 52, borderWidth: 2.5, borderColor: '#FFF', backgroundColor: 'lightgray'},
  dragPill: {
    position: 'absolute', top: BAND + FRAME_H / 2 - 14, alignSelf: 'center',
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: 6, paddingHorizontal: 12, borderRadius: 50, backgroundColor: 'rgba(25, 37, 70, 0.85)',
  },
  dragPillText: {color: '#FFF', fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},

  zoomRow: {flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch'},
  label: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},
  track: {width: TRACK, height: 20, justifyContent: 'center'},
  trackBase: {position: 'absolute', left: 0, right: 0, height: 4, borderRadius: 2, backgroundColor: '#E8E9F1'},
  trackFill: {position: 'absolute', left: 0, height: 4, borderRadius: 2, backgroundColor: DARK_BLUE},
  knob: {position: 'absolute', width: 16, height: 16, borderRadius: 16, borderWidth: 2, borderColor: DARK_BLUE, backgroundColor: '#FFF'},

  library: {alignSelf: 'stretch', gap: 6},
  libTitle: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 14, fontWeight: '500'},
  caption: {color: GREY, fontFamily: 'Runda-Normal', fontSize: 12, fontWeight: '400', lineHeight: 16},
  // "· Selected" caption — Heading/H5, Dark Blue
  captionOn: {color: DARK_BLUE, fontFamily: 'Runda-Medium', fontWeight: '500', lineHeight: undefined},
  grid: {flexDirection: 'row', flexWrap: 'wrap', gap: 12},
  // Library tiles — 173×58 on a 390 screen (two per row, 12 apart), radius 8
  tile: {height: 58, borderRadius: 8, overflow: 'hidden', backgroundColor: '#E8E9F1'},
  tileOn: {borderWidth: 2, borderColor: DARK_BLUE},
  tileImg: {width: '100%', height: '100%'},
  tileCheck: {position: 'absolute', top: 6, right: 6},
  // Upload button — dashed Dark Blue border, Neutral-Light-Light fill, 58px tall
  uploadBtn: {
    alignSelf: 'stretch', height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderWidth: 1, borderStyle: 'dashed', borderColor: DARK_BLUE, borderRadius: 8, backgroundColor: '#F8F9FE',
  },
  // Upload tile — dashed Dark Blue border, Neutral-Light-Light fill
  uploadInner: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderWidth: 1, borderStyle: 'dashed', borderColor: DARK_BLUE, borderRadius: 8, backgroundColor: '#F8F9FE',
  },
  uploadText: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},
  reUpload: {position: 'absolute', left: 6, bottom: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center'},

  rule: {alignSelf: 'stretch', height: 1, backgroundColor: '#E8E9F1'},
  removeRow: {flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'stretch'},
  removeText: {color: ERROR_DARK, fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},
});

export default EditCoverScreen;
