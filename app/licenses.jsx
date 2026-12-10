import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '../src/theme/ThemeProvider';
import { type, sizes } from '../src/theme/tokens';
import { InfoPage } from '../src/components/InfoPage';
import { ListRow, Section, T, Chip } from '../src/components/Ui';
import { LICENSES } from '../src/lib/licenses';

export default function Licenses() {
  const { colors } = useTheme();
  const router = useRouter();
  const [q, setQ] = useState('');
  const list = LICENSES.filter((l) => (l.name + l.license).toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <InfoPage title="Open-source licenses">
      <View style={{ height: 48, borderRadius: sizes.radiusButton, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.well, boxShadow: colors.inset, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8 }}>
        <Feather name="search" size={18} color={colors.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search licenses" placeholderTextColor={colors.muted} autoCapitalize="none" style={{ flex: 1, color: colors.text, fontFamily: type.family.regular, fontSize: 15, outlineWidth: 0 }} />
      </View>
      {list.length ? (
        <Section>
          {list.map((l) => <ListRow key={l.id} title={l.name} hint={l.desc} right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Chip tone="primary" label={l.license} /><Feather name="chevron-right" size={18} color={colors.muted} /></View>} onPress={() => router.navigate(`/license/${l.id}`)} />)}
        </Section>
      ) : <T color={colors.muted} style={{ textAlign: 'center', paddingVertical: 24 }}>No matching licenses</T>}
    </InfoPage>
  );
}
