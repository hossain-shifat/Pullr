import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useTheme } from '../theme/ThemeProvider';
import { sizes, type } from '../theme/tokens';
import { useApp } from '../state/AppContext';
import { classifyUrl, extractUrls } from '../lib/urls';
import { T, Button, IconButton, Divider } from './Ui';

export function AddLinksModal({ visible, onClose }) {
  const { colors } = useTheme();
  const { analyzeLinks, showToast } = useApp();
  const [text, setText] = useState('');
  const detected = useMemo(() => {
    const lines = text.split(/\s+/).filter(Boolean);
    const urls = [...new Set([...extractUrls(text), ...lines.filter((l) => /^[\w.-]+\.[a-z]{2,}\//i.test(l)).map((l) => `https://${l}`)])];
    return urls.map(classifyUrl);
  }, [text]);
  const usable = detected.filter((d) => d.status !== 'invalid');

  const paste = async () => {
    try { const t = await Clipboard.getStringAsync(); if (t) setText((p) => (p ? `${p}\n${t}` : t)); else showToast('Clipboard is empty'); }
    catch { showToast('Clipboard permission denied', 'error'); }
  };
  const close = () => { setText(''); onClose(); };
  const go = () => { analyzeLinks(usable.map((u) => u.url)); close(); };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', padding: 16 }}>
        <View style={{ alignSelf: 'center', width: '100%', maxWidth: 520, maxHeight: '92%', backgroundColor: colors.base200, borderWidth: 1, borderColor: colors.line, borderRadius: sizes.radiusSheet, padding: 20 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T size={type.sheet + 2} weight="semibold">Add links</T>
            <IconButton name="x" label="Close" onPress={close} />
          </View>
          <T size={type.body} color={colors.muted} style={{ marginTop: 4, marginBottom: 16 }}>Paste one or more video links, one per line.</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <T size={type.label + 1} weight="semibold" color={colors.muted} style={{ letterSpacing: 1 }}>LINKS</T>
            <Pressable accessibilityRole="button" onPress={paste} style={{ height: 44, paddingHorizontal: 16, borderRadius: sizes.radiusButton, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base300, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Feather name="clipboard" size={16} color={colors.text} /><T size={type.body} weight="semibold">Paste</T>
            </Pressable>
          </View>
          <TextInput value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://…" placeholderTextColor={colors.muted}
            style={{ minHeight: 120, maxHeight: 180, textAlignVertical: 'top', color: colors.text, fontFamily: type.family.regular, fontSize: 16, lineHeight: 24, padding: 16, borderRadius: sizes.radiusButton, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base100 }} />
          {detected.length ? (
            <View style={{ marginTop: 16 }}>
              <T size={type.label + 1} weight="semibold" color={colors.muted} style={{ letterSpacing: 1, marginBottom: 8 }}>{`DETECTED · ${detected.length}`}</T>
              <Divider />
              {detected.map((d, i) => (
                <View key={d.url + i}>
                  <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 36, height: 36, borderRadius: sizes.radiusButton, backgroundColor: colors.base300, alignItems: 'center', justifyContent: 'center' }}>
                      <Feather name="play" size={14} color={d.platform === 'YouTube' ? colors.error : d.status === 'invalid' ? colors.muted : colors.primary} />
                    </View>
                    <T size={15} numberOfLines={1} style={{ flex: 1 }}>{d.display || d.url}</T>
                    {d.status === 'invalid' ? <T size={type.body} weight="semibold" color={colors.error}>Unsupported</T>
                      : d.status === 'known' ? <Feather name="check" size={20} color={colors.success} />
                      : <T size={type.meta} weight="semibold" color={colors.muted}>Will check</T>}
                  </View>
                  <Divider />
                </View>
              ))}
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 20 }}>
            <Button label="Cancel" variant="secondary" height={48} flex={1} onPress={close} />
            <Button label={usable.length ? `Analyze ${usable.length} link${usable.length > 1 ? 's' : ''}` : 'Analyze'} height={48} flex={1.6} disabled={!usable.length} onPress={go} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
