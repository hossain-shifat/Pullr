import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '../src/theme/ThemeProvider';
import { InfoPage, P } from '../src/components/InfoPage';
import { LogoTile, Section, ListRow, T } from '../src/components/Ui';
import { APP_VERSION, BUILD as APP_BUILD } from '../src/version';

export default function About() {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <InfoPage title="About">
      <View style={{ alignItems: 'center', gap: 10, paddingVertical: 16 }}>
        <LogoTile size={84} />
        <T size={26} weight="display">Pullr</T>
        <T color={colors.muted}>{`Version ${APP_VERSION} (build ${APP_BUILD})`}</T>
      </View>
      <P>Pullr downloads video and audio to your phone. Everything runs on this device with yt-dlp and FFmpeg. There is no account and no server.</P>
      <Section title="Information">
        <ListRow icon="package" title="Open-source licenses" onPress={() => router.navigate('/licenses')} />
        <ListRow icon="file-text" title="Legal notice" onPress={() => router.navigate('/legal')} />
        <ListRow icon="shield" title="Privacy policy" onPress={() => router.navigate('/privacy')} />
      </Section>
    </InfoPage>
  );
}
