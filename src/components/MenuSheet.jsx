import React from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { sizes, type } from '../theme/tokens';
import { T } from './Ui';

/** Action menu opened by the 3-dot button on download cards. items: [{label, icon, onPress, danger}] */
export function MenuSheet({ visible, title, items, onClose }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end', alignItems: 'center' }} onPress={onClose}>
        <Pressable style={{ width: '100%', maxWidth: 520, backgroundColor: colors.base200, borderTopLeftRadius: sizes.radiusSheet, borderTopRightRadius: sizes.radiusSheet, borderTopWidth: 1, borderColor: colors.line, paddingBottom: insets.bottom + 8 }}>
          <View style={{ alignItems: 'center', paddingTop: 8 }}><View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line }} /></View>
          {title ? <T size={type.option} weight="display" numberOfLines={1} style={{ paddingHorizontal: 20, paddingVertical: 14 }}>{title}</T> : null}
          {items.map((it) => (
            <Pressable key={it.label} onPress={() => { onClose(); setTimeout(it.onPress, 50); }} accessibilityRole="button"
              style={({ pressed }) => ({ height: 56, marginHorizontal: 10, paddingHorizontal: 12, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: pressed ? colors.base300 : 'transparent' })}>
              <Feather name={it.icon} size={20} color={it.danger ? colors.error : colors.text} />
              <T size={type.option} weight="medium" color={it.danger ? colors.error : colors.text}>{it.label}</T>
            </Pressable>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
