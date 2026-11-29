import React from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as Linking from 'expo-linking';
import { useTheme } from '../../src/theme/ThemeProvider';
import { InfoPage, P } from '../../src/components/InfoPage';
import { Button, Card, Chip, T } from '../../src/components/Ui';
import { LICENSES, LICENSE_TEXT } from '../../src/lib/licenses';

export default function LicenseDetail() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams();
  const l = LICENSES.find((x) => x.id === id);
  if (!l) return <InfoPage title="License"><P>Component not found.</P></InfoPage>;
  return (
    <InfoPage title={l.name}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Chip tone="primary" label={l.license} /></View>
      <P>{l.desc}</P>
      <Card padded><T size={14} color={colors.muted} style={{ lineHeight: 21 }}>{LICENSE_TEXT[l.license] || 'See the project page for the full license.'}</T></Card>
      <Button label="Open project page" icon="external-link" variant="secondary" onPress={() => Linking.openURL(l.url).catch(() => {})} />
    </InfoPage>
  );
}
