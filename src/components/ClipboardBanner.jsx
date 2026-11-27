import React from 'react';
import { View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { sizes, type } from '../theme/tokens';
import { useApp } from '../state/AppContext';
import { useLayout } from '../hooks/useLayout';
import { shortUrl } from '../lib/urls';
import { T, Button } from './Ui';

/** Contextual notification — never auto-starts a download; user chooses Analyze or Dismiss. */
export function ClipboardBanner() {
  const { colors } = useTheme();
  const { phone } = useLayout();
  const insets = useSafeAreaInsets();
  const { clipboardUrl, acceptClipboard, dismissClipboard } = useApp();
  if (!clipboardUrl) return null;
  return (
    <View style={{ marginTop: phone ? insets.top + 8 : 8, marginHorizontal: 16, padding: 12, borderRadius: sizes.radiusCard, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.selectedBg, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Feather name="clipboard" size={18} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <T size={type.body} weight="semibold">Video link detected from clipboard</T>
          <T size={type.meta} color={colors.muted} numberOfLines={1}>{shortUrl(clipboardUrl)}</T>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="Dismiss" variant="secondary" height={44} flex={1} onPress={dismissClipboard} />
        <Button label="Analyze" height={44} flex={1} onPress={acceptClipboard} />
      </View>
    </View>
  );
}
