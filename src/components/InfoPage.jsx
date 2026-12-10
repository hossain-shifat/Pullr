import React from 'react';
import { View } from 'react-native';
import { Scroll as ScrollView } from '../lib/motion';
import { useRouter } from 'expo-router';
import { useTheme } from '../theme/ThemeProvider';
import { useLayout } from '../hooks/useLayout';
import { Feather } from '@expo/vector-icons';
import { ScreenHeader, T, Card } from './Ui';

/** Shared shell for About / Licenses / Legal / Privacy sub-screens. */
export function InfoPage({ title, children }) {
  const { colors } = useTheme();
  const router = useRouter();
  const layout = useLayout();
  return (
    <View style={{ flex: 1, backgroundColor: colors.base100 }}>
      <ScreenHeader title={title} onBack={() => (router.canGoBack() ? router.back() : router.navigate('/settings'))} />
      <ScrollView dock contentContainerStyle={{ padding: layout.phone ? 16 : 24, gap: 16, maxWidth: 720, width: '100%', alignSelf: 'center', paddingBottom: layout.phone ? 130 : 40 }}>{children}</ScrollView>
    </View>
  );
}
export const P = ({ children, muted = true }) => { const { colors } = useTheme(); return <T size={15} color={muted ? colors.muted : colors.text} style={{ lineHeight: 23 }}>{children}</T>; };
export const H = ({ children }) => <T size={17} weight="display" style={{ marginTop: 4 }}>{children}</T>;

/** Header band + numbered cards for Privacy / Legal. */
export function InfoCards({ icon, title, sub, items }) {
  const { colors } = useTheme();
  return (
    <>
      <Card padded style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.well, boxShadow: colors.inset }}><Feather name={icon} size={22} color={colors.primary} /></View>
        <View style={{ flex: 1 }}><T size={17} weight="display">{title}</T><T size={13} color={colors.muted}>{sub}</T></View>
      </Card>
      {items.map(([h, p], i) => (
        <Card key={h} padded style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ minWidth: 28, height: 22, paddingHorizontal: 6, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.well, boxShadow: colors.inset }}><T size={11} weight="bold" color={colors.primary}>{String(i + 1).padStart(2, '0')}</T></View>
          <View style={{ flex: 1, gap: 4 }}><T size={15} weight="display">{h}</T><T size={14} color={colors.muted} style={{ lineHeight: 21 }}>{p}</T></View>
        </Card>
      ))}
    </>
  );
}
