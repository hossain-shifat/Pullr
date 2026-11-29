import React from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '../theme/ThemeProvider';
import { useLayout } from '../hooks/useLayout';
import { ScreenHeader, T } from './Ui';

/** Shared shell for About / Licenses / Legal / Privacy sub-screens. */
export function InfoPage({ title, children }) {
  const { colors } = useTheme();
  const router = useRouter();
  const layout = useLayout();
  return (
    <View style={{ flex: 1, backgroundColor: colors.base100 }}>
      <ScreenHeader title={title} onBack={() => (router.canGoBack() ? router.back() : router.navigate('/settings'))} />
      <ScrollView contentContainerStyle={{ padding: layout.phone ? 16 : 24, gap: 16, maxWidth: 720, width: '100%', alignSelf: 'center', paddingBottom: 40 }}>{children}</ScrollView>
    </View>
  );
}
export const P = ({ children, muted = true }) => { const { colors } = useTheme(); return <T size={15} color={muted ? colors.muted : colors.text} style={{ lineHeight: 23 }}>{children}</T>; };
export const H = ({ children }) => <T size={17} weight="display" style={{ marginTop: 4 }}>{children}</T>;
