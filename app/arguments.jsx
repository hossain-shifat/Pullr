import React, { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useTheme } from '../src/theme/ThemeProvider';
import { type } from '../src/theme/tokens';
import { useApp } from '../src/state/AppContext';
import { InfoPage } from '../src/components/InfoPage';
import { T, Button, Card } from '../src/components/Ui';

const QUICK = ['--retries 10', '--socket-timeout 30', '--extractor-args youtube:player_client=android_vr'];

export default function Arguments() {
  const { colors } = useTheme();
  const router = useRouter();
  const { engineSettings: s, updateEngineSettings, showToast } = useApp();
  const [text, setText] = useState('');
  useEffect(() => setText(s?.extraArgs || ''), [s?.extraArgs]);
  const add = (flag) => setText((t) => (t.includes(flag) ? t : `${t.trim()} ${flag}`.trim()));
  const paste = async () => { try { const v = await Clipboard.getStringAsync(); if (v) setText(v.trim()); } catch { showToast('Clipboard permission denied', 'error'); } };
  const save = async () => { await updateEngineSettings({ extraArgs: text.trim() }); showToast('Arguments saved', 'success'); router.back(); };
  const count = text.trim() ? text.trim().split(/\s--/).length : 0;
  return (
    <InfoPage title="Advanced arguments">
      <T color={colors.muted}>Extra options passed to yt-dlp on every download. Leave empty for default behaviour.</T>
      <TextInput value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} placeholder="--extractor-args youtube:player_client=android_vr" placeholderTextColor={colors.muted}
        style={{ minHeight: 140, textAlignVertical: 'top', padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.well, boxShadow: colors.inset, color: colors.text, fontFamily: 'monospace', fontSize: 14 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T size={type.meta} color={colors.muted}>{`${count} argument${count === 1 ? '' : 's'}`}</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label="Paste" variant="secondary" height={36} onPress={paste} />
          <Button label="Clear" variant="secondary" height={36} onPress={() => setText('')} />
        </View>
      </View>
      <T size={type.label} weight="bold" color={colors.muted} style={{ letterSpacing: 1.2 }}>QUICK ADD</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {QUICK.map((f) => (
          <Pressable key={f} accessibilityRole="button" onPress={() => add(f)} style={({ pressed }) => ({ height: 36, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.line, justifyContent: 'center', backgroundColor: colors.base200, boxShadow: pressed ? colors.inset : colors.raised })}>
            <T size={12} weight="semibold" color={colors.primary}>{`+ ${f}`}</T>
          </Pressable>
        ))}
      </View>
      <Card padded><T weight="semibold" color={colors.warning}>Wrong arguments can break downloads</T><T size={type.meta} color={colors.muted}>If a link stops working, clear this field first.</T></Card>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Button label="Cancel" variant="secondary" flex={1} onPress={() => router.back()} />
        <Button label="Save" flex={1} onPress={save} />
      </View>
    </InfoPage>
  );
}
