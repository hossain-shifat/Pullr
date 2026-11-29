import React from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { sizes, type } from '../theme/tokens';
import { useApp } from '../state/AppContext';
import { T, Button } from './Ui';

/** In-app confirmation dialog (replaces system Alert). Driven by useApp().confirm({title, message, confirmLabel, danger}). */
export function ConfirmHost() {
  const { colors } = useTheme();
  const { confirmState, resolveConfirm } = useApp();
  const c = confirmState;
  const tone = c?.danger ? colors.error : colors.primary;
  return (
    <Modal visible={!!c} transparent animationType="fade" onRequestClose={() => resolveConfirm(false)} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
        <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.overlay }} onPress={() => resolveConfirm(false)} />
        {c ? (
          <View style={{ width: '100%', maxWidth: 360, borderRadius: sizes.radiusSheet, backgroundColor: colors.base200, borderWidth: 1, borderColor: colors.line, padding: 20, gap: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.base300 }}>
              <Feather name={c.icon || (c.danger ? 'trash-2' : 'help-circle')} size={20} color={tone} />
            </View>
            <T size={type.option + 4} weight="display">{c.title}</T>
            {c.message ? <T size={type.body} color={colors.muted} style={{ lineHeight: 20 }}>{c.message}</T> : null}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              <Button label={c.cancelLabel || 'Cancel'} variant="secondary" flex={1} height={44} onPress={() => resolveConfirm(false)} />
              <Button label={c.confirmLabel || 'OK'} flex={1} height={44} onPress={() => resolveConfirm(true)} style={c.danger ? { backgroundColor: colors.error } : null} />
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
