import React, { useEffect, useState } from 'react';
import { ScrollView, Switch, TextInput, View, Pressable } from 'react-native';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../src/theme/ThemeProvider';
import { sizes, type } from '../src/theme/tokens';
import { useLayout } from '../src/hooks/useLayout';
import { useApp } from '../src/state/AppContext';
import { engine } from '../src/engine';
import * as IntentLauncher from 'expo-intent-launcher';
import { T, Button, Card, Divider, ProgressBar } from '../src/components/Ui';
import { fmtBytes } from '../src/lib/format';
import { APP_VERSION, BUILD, RELEASE_NOTES } from '../src/version';

function Group({ title, children }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <T size={type.label + 1} weight="bold" color={colors.muted} style={{ letterSpacing: 1.2, paddingHorizontal: 4 }}>{title}</T>
      <Card>{React.Children.toArray(children).map((c, i, a) => <View key={i}>{c}{i < a.length - 1 ? <Divider /> : null}</View>)}</Card>
    </View>
  );
}

function Row({ label, hint, children, column }) {
  const { colors } = useTheme();
  return (
    <View style={{ minHeight: 56, paddingHorizontal: 16, paddingVertical: 10, flexDirection: column ? 'column' : 'row', alignItems: column ? 'stretch' : 'center', gap: 10, justifyContent: 'space-between' }}>
      <View style={{ flexShrink: 1 }}><T size={type.option} weight="medium">{label}</T>{hint ? <T size={type.meta} color={colors.muted}>{hint}</T> : null}</View>
      {children}
    </View>
  );
}

function Segmented({ options, value, onChange }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: colors.line, borderRadius: sizes.radiusButton, overflow: 'hidden', alignSelf: 'flex-start', flexWrap: 'wrap' }}>
      {options.map(([k, l]) => (
        <Pressable key={String(k)} onPress={() => onChange(k)} accessibilityRole="button" style={{ minHeight: 40, minWidth: 56, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: value === k ? colors.selectedBg : 'transparent' }}>
          <T size={type.body} weight="semibold" color={value === k ? colors.primary : colors.muted}>{l}</T>
        </Pressable>
      ))}
    </View>
  );
}

function Field({ value, onSave, placeholder, secure, keyboardType }) {
  const { colors } = useTheme();
  const [v, setV] = useState(value || '');
  useEffect(() => setV(value || ''), [value]);
  return (
    <TextInput value={v} onChangeText={setV} onBlur={() => v !== (value || '') && onSave(v.trim())} onSubmitEditing={() => onSave(v.trim())} placeholder={placeholder} placeholderTextColor={colors.muted}
      secureTextEntry={secure} autoCapitalize="none" autoCorrect={false} keyboardType={keyboardType}
      style={{ height: 44, borderRadius: sizes.radiusButton, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base100, paddingHorizontal: 12, color: colors.text, fontFamily: type.family.regular, fontSize: 15 }} />
  );
}

export default function Settings() {
  const { colors } = useTheme();
  const layout = useLayout();
  const insets = useSafeAreaInsets();
  const { prefs, setPrefs, engineSettings: s, updateEngineSettings, health, engineError, refreshHealth, showToast } = useApp();
  const [busy, setBusy] = useState(null);
  const [ffmpeg, setFfmpeg] = useState(null);
  const st = health?.storage;
  const set = (patch) => updateEngineSettings(patch);

  useEffect(() => { engine.engineStatus().then((r) => setFfmpeg(r.ffmpeg)).catch(() => setFfmpeg(null)); }, [health]);

  const update = async (channel) => {
    setBusy(channel);
    try { const r = await engine.updateYtdlp(channel); showToast(`yt-dlp update: ${String(r).replace(/_/g, ' ').toLowerCase()}`, 'success'); }
    catch (e) { showToast(e.message || 'Update failed. Check your connection.', 'error'); }
    setBusy(null);
  };
  const clean = async () => { try { const r = await engine.cleanTemp(); showToast(`Removed ${r.removed} temp folder(s)`, 'success'); } catch (e) { showToast(e.message, 'error'); } };
  const battery = () => IntentLauncher.startActivityAsync('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS').catch(() => showToast('Open Android Settings > Apps > Pullr > Battery', 'info'));

  return (
    <View style={{ flex: 1, backgroundColor: colors.base100 }}>
      {layout.phone ? <View style={{ paddingTop: insets.top + 4, paddingHorizontal: 16, height: 56 + insets.top, justifyContent: 'center' }}><T size={type.page} weight="bold">Settings</T></View> : null}
      <ScrollView contentContainerStyle={{ padding: 16, gap: 20, maxWidth: 720, width: '100%', alignSelf: 'center', paddingBottom: 40 }}>
        <Group title="APPEARANCE">
          <Row label="Theme" column><Segmented value={prefs.theme} onChange={(theme) => setPrefs({ theme })} options={[['dark', 'Dark'], ['light', 'Light'], ['system', 'System']]} /></Row>
        </Group>

        {s ? (
          <Group title="DOWNLOADS">
            <Row label="Default output format" hint="Video container preference" column><Segmented value={s.defaultFormat} onChange={(v) => set({ defaultFormat: v })} options={[['mp4', 'MP4'], ['mkv', 'MKV']]} /></Row>
            <Row label="Preferred video quality" hint="Used for Quick pick" column><Segmented value={s.preferredVideoHeight} onChange={(v) => set({ preferredVideoHeight: v })} options={[[2160, '4K'], [1440, '1440p'], [1080, '1080p'], [720, '720p'], [480, '480p']]} /></Row>
            <Row label="Preferred audio format" column><Segmented value={s.preferredAudioFormat} onChange={(v) => set({ preferredAudioFormat: v })} options={[['best', 'Best'], ['m4a', 'M4A'], ['webm', 'WEBM']]} /></Row>
            <Row label="Simultaneous downloads" column><Segmented value={s.maxConcurrent} onChange={(v) => set({ maxConcurrent: v })} options={[1, 2, 3, 4].map((n) => [n, String(n)])} /></Row>
            <Row label="Bandwidth limit" hint="Per download, e.g. 2M or 500K. Empty = unlimited" column><Field value={s.bandwidthLimit} onSave={(v) => set({ bandwidthLimit: v })} placeholder="Unlimited" /></Row>
            <Row label="File names" column><Segmented value={s.filenameTemplate} onChange={(v) => set({ filenameTemplate: v })} options={[['title', 'Title'], ['title-quality', 'Title [quality]'], ['title-id', 'Title [id]']]} /></Row>
            <Row label="Auto-clean temp files" hint="Delete working files after completion"><Switch value={s.autoCleanTemp} onValueChange={(v) => set({ autoCleanTemp: v })} trackColor={{ true: colors.primary, false: colors.base300 }} thumbColor={colors.text} /></Row>
          </Group>
        ) : null}

        <Group title="DOWNLOAD LOCATION">
          <Row label="Folder name" hint={`Videos: Movies/${s?.folderName || 'Pullr'} · Audio: Music/${s?.folderName || 'Pullr'}. Visible in Gallery and Files.`} column>
            <Field value={s?.folderName} onSave={(v) => v && set({ folderName: v })} placeholder="Pullr" />
          </Row>
        </Group>

        <Group title="APP">
          <Row label="Clipboard link detection" hint="Checked when the app opens. Never auto-downloads."><Switch value={prefs.clipboardDetect} onValueChange={(v) => setPrefs({ clipboardDetect: v })} trackColor={{ true: colors.primary, false: colors.base300 }} thumbColor={colors.text} /></Row>
          <Row label="Notifications" hint="Download started, completed, failed"><Switch value={prefs.notifications} onValueChange={(v) => setPrefs({ notifications: v })} trackColor={{ true: colors.primary, false: colors.base300 }} thumbColor={colors.text} /></Row>
          <Row label="Battery optimization" hint="Set Pullr to Unrestricted so long downloads are not stopped in the background"><Button label="Open" variant="secondary" height={44} onPress={battery} /></Row>
        </Group>

        <Group title="DOWNLOAD ENGINE (ON THIS DEVICE)">
          <Row label={engineError ? 'Engine not ready' : 'Engine ready'} hint={engineError ? engineError.message : `yt-dlp + FFmpeg run inside the app · FFmpeg: ${ffmpeg === null ? '…' : ffmpeg ? 'available' : 'not found (chapters limited)'}`}>
            <Button label="Retry" variant="secondary" height={44} onPress={refreshHealth} />
          </Row>
          <Row label="Update yt-dlp" hint="Sites change often. Update if a link stops working."><View style={{ flexDirection: 'row', gap: 8 }}>
            <Button label="Stable" variant="secondary" height={44} loading={busy === 'stable'} onPress={() => update('stable')} />
            <Button label="Nightly" variant="secondary" height={44} loading={busy === 'nightly'} onPress={() => update('nightly')} />
          </View></Row>
          {s ? <Row label="Advanced yt-dlp arguments" hint="Optional. Example: --extractor-args youtube:player_client=android_vr" column><Field value={s.extraArgs} onSave={(v) => set({ extraArgs: v })} placeholder="None" /></Row> : null}
          <Row label="Clean temporary files" hint="Removes leftovers of finished or cancelled jobs"><Button label="Clean" variant="secondary" height={44} onPress={clean} /></Row>
        </Group>

        <Group title="STORAGE">
          <View style={{ padding: 16, gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T weight="semibold">Free space</T><T weight="semibold" color={colors.muted}>{st?.free != null ? fmtBytes(st.free) : '—'}</T></View>
            <ProgressBar value={st?.total ? ((st.total - st.free) / st.total) * 100 : 0} color={colors.muted} />
            <T size={type.meta} color={colors.muted}>{st?.total ? `${fmtBytes(st.total - st.free)} of ${fmtBytes(st.total)} used` : 'Reading storage…'}</T>
          </View>
        </Group>

        <Group title="ABOUT">
          <Row label="Pullr"><T color={colors.muted}>{`v${APP_VERSION} (build ${BUILD})`}</T></Row>
          <View style={{ padding: 16, gap: 10 }}>
            <T size={type.option} weight="medium">What's new</T>
            {RELEASE_NOTES.slice(0, 3).map((r) => (
              <View key={r.version} style={{ gap: 4 }}>
                <T size={type.meta} weight="bold" color={colors.primary}>{`v${r.version}`}</T>
                {r.notes.map((n, i) => <T key={i} size={type.meta} color={colors.muted} style={{ lineHeight: 18 }}>{`• ${n}`}</T>)}
              </View>
            ))}
          </View>
          <Row label="Use responsibly" hint="Only download content you are authorized to download and that complies with platform rules and applicable law. DRM is not circumvented." column><View /></Row>
          <Row label="Open-source components" hint="yt-dlp, FFmpeg, youtubedl-android (GPL-3.0). See NOTICE.md." column><View /></Row>
        </Group>
      </ScrollView>
    </View>
  );
}
