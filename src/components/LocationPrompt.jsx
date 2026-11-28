import React, { useState } from 'react';
import { Modal, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { sizes, type } from '../theme/tokens';
import { useApp } from '../state/AppContext';
import { pickSaveFolder } from '../lib/saveLocation';
import { T, Button } from './Ui';

/** Shown ONCE on first launch: where should downloads be saved. The answer is stored; never asked again. */
export function LocationPrompt() {
  const { colors } = useTheme();
  const { engineSettings: s, updateEngineSettings, showToast } = useApp();
  const [busy, setBusy] = useState(false);
  if (!s || s.locationAsked) return null;
  const choose = async () => {
    setBusy(true);
    const r = await pickSaveFolder();
    if (r) await updateEngineSettings({ saveTreeUri: r.uri, saveLabel: r.label, locationAsked: true }).catch((e) => showToast(e?.message || 'Could not save folder', 'error'));
    else showToast('No folder selected', 'info');
    setBusy(false);
  };
  const useDefault = () => updateEngineSettings({ locationAsked: true }).catch(() => {});
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={() => {}}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: colors.overlay }}>
        <View style={{ width: '100%', maxWidth: 380, borderRadius: sizes.radiusSheet, backgroundColor: colors.base200, borderWidth: 1, borderColor: colors.line, padding: 20, gap: 12 }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.base300 }}>
            <Feather name="folder" size={22} color={colors.primary} />
          </View>
          <T size={type.option + 2} weight="bold">Where should downloads be saved?</T>
          <T size={type.body} color={colors.muted} style={{ lineHeight: 20 }}>Pick a folder once. Pullr saves every video and audio file there. You can change it later in Settings.</T>
          <View style={{ gap: 8, marginTop: 6 }}>
            <Button label="Choose folder" icon="folder-plus" height={44} loading={busy} onPress={choose} />
            <Button label="Use default (Movies/Pullr, Music/Pullr)" variant="secondary" height={44} onPress={useDefault} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
