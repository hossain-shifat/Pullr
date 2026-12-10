import React from 'react';
import { View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import * as Linking from 'expo-linking';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useApp } from '../../src/state/AppContext';
import { InfoPage, P } from '../../src/components/InfoPage';
import { Button, Card, Chip, T } from '../../src/components/Ui';
import { LICENSES, LICENSE_TEXT } from '../../src/lib/licenses';

export default function LicenseDetail() {
  const { colors } = useTheme();
  const { showToast } = useApp();
  const { id } = useLocalSearchParams();
  const l = LICENSES.find((x) => x.id === id);
  if (!l) return <InfoPage title="License"><P>Component not found.</P></InfoPage>;
  const text = LICENSE_TEXT[l.license] || 'See the project page for the full license.';
  const copy = async () => { try { await Clipboard.setStringAsync(text); showToast('License copied', 'success'); } catch { showToast('Could not copy', 'error'); } };
  return (
    <InfoPage title={l.name}>
      <Card padded style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.well, boxShadow: colors.inset }}><Feather name="file-text" size={22} color={colors.primary} /></View>
        <View style={{ flex: 1, gap: 4 }}>
          <T size={17} weight="display">{l.name}</T>
          <T size={13} color={colors.muted}>{l.desc}</T>
        </View>
        <Chip tone="primary" label={l.license} />
      </Card>
      <View style={{ padding: 16, borderRadius: 14, backgroundColor: colors.well, boxShadow: colors.inset }}>
        <T size={13} color={colors.muted} selectable style={{ lineHeight: 20 }}>{text}</T>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Button label="Copy text" icon="copy" variant="secondary" flex={1} onPress={copy} />
        <Button label="Project page" icon="external-link" flex={1} onPress={() => Linking.openURL(l.url).catch(() => {})} />
      </View>
    </InfoPage>
  );
}
