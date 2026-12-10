import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '../src/theme/ThemeProvider';
import { InfoPage, P } from '../src/components/InfoPage';
import { LogoTile, Section, ListRow, T, Chip } from '../src/components/Ui';
import { APP_VERSION, BUILD as APP_BUILD } from '../src/version';

export default function About() {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <InfoPage title="About">
      <View style={{ alignItems: 'center', gap: 10, paddingVertical: 16 }}>
        <View style={{ width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.base200, boxShadow: colors.raised }}><View style={{ width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.well, boxShadow: colors.inset }}><LogoTile size={60} /></View></View>
        <T size={26} weight="display">Pullr</T>
        <View style={{ flexDirection: 'row', gap: 8 }}><Chip tone="primary" label={`v${APP_VERSION}`} /><Chip tone="neutral" label={`build ${APP_BUILD}`} /></View>
      </View>
      <P>Pullr downloads video and audio to your phone. Everything runs on this device with yt-dlp and FFmpeg. There is no account and no server.</P>
      <Section title="Information">
        <ListRow icon="package" title="Open-source licenses" hint="Components and their licenses" onPress={() => router.navigate('/licenses')} />
        <ListRow icon="file-text" title="Legal notice" hint="Terms of use" onPress={() => router.navigate('/legal')} />
        <ListRow icon="shield" title="Privacy policy" hint="What stays on your phone" onPress={() => router.navigate('/privacy')} />
      </Section>
    </InfoPage>
  );
}
