/* eslint-disable prettier/prettier */
/**
 * ConfirmPopup — DS "Feedback/Confirm Pop-up" (Figma, Tina 18 Dec 2026),
 * e.g. "ProjectProfile · Delete comment pop-up":
 *
 *   ✕ (top right)
 *   Delete this comment?                       Heading/H2, Navy, centred
 *   It will be removed from … This can't be undone.   Body M, #8F9098, centred
 *   [ Cancel ]  [ Delete ]                     grey outline · Error Dark fill
 *
 * Card: 326 wide (stretches to screen − 32 on small phones), padding 16,
 * radius 8.2, gap 6, shadow 0 0 10 rgba(0,0,0,.15). Buttons: 141 wide each,
 * padding 10/15, radius 5.
 *
 * Rendered as an in-screen overlay (not a native <Modal>), like
 * LogoutConfirmDialog. Mount it as the LAST child of a full-screen container.
 *
 *   <ConfirmPopup
 *     visible={open}
 *     title="Delete this experience?"
 *     message="It will be removed from your profile. This can't be undone."
 *     onCancel={() => setOpen(false)}
 *     onConfirm={doDelete}
 *   />
 */

import React from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import Svg, {Path} from 'react-native-svg';

const NAVY = '#192546';
const GREY_LIGHT = '#8F9098';   // Neutral/Dark/Lightest
const GREY = '#71727A';
const ERROR_DARK = '#ED3241';   // Support/Error/Dark

const CloseIcon = () => (
  <Svg width={14} height={14} viewBox="0 0 14 14" fill="none">
    <Path d="M3.5 3.5L10.5 10.5M10.5 3.5L3.5 10.5" stroke={GREY} strokeWidth={1.4} strokeLinecap="round" />
  </Svg>
);

interface ConfirmPopupProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;   // default "Delete"
  cancelLabel?: string;    // default "Cancel"
  onCancel: () => void;
  onConfirm: () => void;
}

const ConfirmPopup = ({
  visible, title, message, confirmLabel = 'Delete', cancelLabel = 'Cancel', onCancel, onConfirm,
}: ConfirmPopupProps) => {
  if (!visible) return null;
  return (
    <View style={s.overlay}>
      {/* Tapping the dimmed backdrop = Cancel. */}
      <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onCancel} />
      <View style={s.card} accessibilityViewIsModal>
        <TouchableOpacity onPress={onCancel} hitSlop={{top: 10, bottom: 10, left: 10, right: 10}} accessibilityLabel="Close">
          <CloseIcon />
        </TouchableOpacity>
        <Text style={s.title}>{title}</Text>
        <Text style={s.message}>{message}</Text>
        <View style={s.actions}>
          <TouchableOpacity style={[s.btn, s.cancelBtn]} onPress={onCancel} activeOpacity={0.7}>
            <Text style={s.cancelText}>{cancelLabel}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.btn, s.confirmBtn]} onPress={onConfirm} activeOpacity={0.85}>
            <Text style={s.confirmText}>{confirmLabel}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  overlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000, elevation: 1000,
    backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
  },
  card: {
    width: 326, maxWidth: '100%', padding: 16, alignItems: 'flex-end', gap: 6,
    borderRadius: 8.2, backgroundColor: '#FFF',
    shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 10, shadowOffset: {width: 0, height: 0}, elevation: 6,
  },
  // Heading/H2
  title: {
    alignSelf: 'stretch', color: NAVY, textAlign: 'center',
    fontFamily: 'Runda-Bold', fontSize: 18, fontWeight: '700', letterSpacing: 0.09,
  },
  // Body/Body M
  message: {
    alignSelf: 'stretch', color: GREY_LIGHT, textAlign: 'center',
    fontFamily: 'Runda-Normal', fontSize: 14, fontWeight: '400', lineHeight: 18,
  },
  actions: {alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginTop: 10},
  btn: {flex: 1, maxWidth: 141, paddingVertical: 10, paddingHorizontal: 15, borderRadius: 5, alignItems: 'center', justifyContent: 'center'},
  cancelBtn: {borderWidth: 1, borderColor: GREY_LIGHT, backgroundColor: '#FFF'},
  confirmBtn: {backgroundColor: ERROR_DARK},
  cancelText: {color: GREY, fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},
  confirmText: {color: '#FFF', fontFamily: 'Runda-Medium', fontSize: 12, fontWeight: '500'},
});

export default ConfirmPopup;
