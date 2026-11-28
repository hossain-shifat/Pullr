import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Switch, TextInput, View, Pressable } from 'react-native';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../src/theme/ThemeProvider';
import { sizes, type } from '../src/theme/tokens';
import { useLayout } from '../src/hooks/useLayout';
import { useApp } from '../src/state/AppContext';
import { engine } from '../src/engine';
import * as IntentLauncher from 'expo-intent-launcher';
import { Feather } from '@expo/vector-icons';
import { T, Button, Card, Divider, ProgressBar } from '../src/components/Ui';
import { fmtBytes } from '../src/lib/format';
import { APP_VERSION } from '../src/version';
import { pickSaveFolder } from '../src/lib/saveLocation';

function Group({ title, children }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <T size={type.label} weight="bold" color={colors.muted} style={{ letterSpacing: 1.1, paddingHorizontal: 4 }}>{title}</T>
      <Card style={{ padding: 0, overflow: 'hidden' }}>{React.Children.toArray(children).filter(Boolean).map((c, i, a) => <View key={i}>{c}{i < a.length - 1 ? <Divider /> : null}</View>)}</Card>
    </View>
  );
}

/** Inline row: label + hint on the left, compact control on the right. */
function Row({ label, hint, children }) {
  const { colors } = useTheme();
  return (
    <View style={{ minHeight: 60, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <T size={type.option} weight="medium">{label}</T>
        {hint ? <T size={type.meta} color={colors.muted} style={{ marginTop: 2, lineHeight: 17 }}>{hint}</T> : null}
      </View>
      {children}
    </View>
  );
}

/** Stacked row: label + hint on top, full-width control below. */
function StackRow({ label, hint, children }) {
  const { colors } = useTheme();
  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 10 }}>
      <View>
        <T size={type.option} weight="medium">{label}</T>
        {hint ? <T size={type.meta} color={colors.muted} style={{ marginTop: 2, lineHeight: 17 }}>{hint}</T> : null}
      </View>
      {children}
    </View>
  );
}

/** Compact action button used across Settings: fixed 36px height, consistent width and typography. */
function Small({ label, icon, onPress, variant = 'secondary', loading, flex, disabled }) {
  const { colors } = useTheme();
  const primary = variant === 'primary';
  const fg = primary ? colors.primaryContent : colors.text;
  return (
    <Pressable accessibilityRole="button" disabled={disabled || loading} onPress={onPress}
      style={({ pressed }) => ({ height: 36, minWidth: 76, flex, paddingHorizontal: 14, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
        backgroundColor: primary ? colors.primary : colors.base300, borderWidth: primary ? 0 : 1, borderColor: colors.line, opacity: pressed || disabled ? 0.75 : 1 })}>
      {loading ? <ActivityIndicator size="small" color={fg} /> : icon ? <Feather name={icon} size={15} color={fg} /> : null}
      <T size={13} weight="semibold" color={fg} numberOfLines={1}>{label}</T>
    </Pressable>
  );
}

function Segmented({ options, value, onChange }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: colors.line, borderRadius: sizes.radiusButton, overflow: 'hidden' }}>
      {options.map(([k, l], i) => (
        <Pressable key={String(k)} onPress={() => onChange(k)} accessibilityRole="button"
          style={{ flex: 1, height: 38, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: value === k ? colors.selectedBg : 'transparent', borderLeftWidth: i ? 1 : 0, borderLeftColor: colors.line }}>
          <T size={type.body} weight="semibold" color={value === k ? colors.primary : colors.muted} numberOfLines={1}>{l}</T>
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
      style={{ height: 42, borderRadius: sizes.radiusButton, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base100, paddingHorizontal: 12, color: colors.text, fontFamily: type.family.regular, fontSize: 15 }} />
  );
}

const Toggle = ({ value, onChange }) => {
  const { colors } = useTheme();
  return <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: colors.base300 }} thumbColor={colors.text} />;
};

export default function Settings() {
  const { colors } = useTheme();
  const layout = useLayout();
  const insets = useSafeAreaInsets();
  const { prefs, setPrefs, engineSettings: s, updateEngineSettings, health, engineError, refreshHealth, showToast } = useApp();
  const [busy, setBusy] = useState(null);
  const [ffmpeg, setFfmpeg] = useState(null);
  const st = health?.storage;
  const set = (patch) => updateEngineSettings(patch);
  const customFolder = !!s?.saveTreeUri;
  const folderLabel = customFolder ? (s.saveLabel || 'Chosen folder') : `Movies/${s?.folderName || 'Pullr'} · Music/${s?.folderName || 'Pullr'}`;

  useEffect(() => { engine.engineStatus().then((r) => setFfmpeg(r.ffmpeg)).catch(() => setFfmpeg(null)); }, [health]);

  const update = async (channel) => {
    setBusy(channel);
    try { const r = await engine.updateYtdlp(channel); showToast(`yt-dlp update: ${String(r).replace(/_/g, ' ').toLowerCase()}`, 'success'); }
    catch (e) { showToast(e.message || 'Update failed. Check your connection.', 'error'); }
    setBusy(null);
  };
  const clean = async () => { try { const r = await engine.cleanTemp(); showToast(`Removed ${r.removed} temp folder(s)`, 'success'); } catch (e) { showToast(e.message, 'error'); } };
  const battery = () => IntentLauncher.startActivityAsync('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS').catch(() => showToast('Open Android Settings > Apps > Pullr > Battery', 'info'));
  const changeFolder = async () => {
    const r = await pickSaveFolder();
    if (r) { await set({ saveTreeUri: r.uri, saveLabel: r.label, locationAsked: true }); showToast('Save location updated', 'success'); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.base100 }}>
      {layout.phone ? <View style={{ paddingTop: insets.top + 4, paddingHorizontal: 16, height: 56 + insets.top, justifyContent: 'center' }}><T size={type.page} weight="bold">Settings</T></View> : null}
      <ScrollView contentContainerStyle={{ padding: 16, gap: 20, maxWidth: 720, width: '100%', alignSelf: 'center', paddingBottom: 40 }}>
        {s ? (
          <Group title="SAVE LOCATION">
            <View style={{ paddingHorizontal: 16, paddingVertical: 14, gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.base300 }}><Feather name="folder" size={20} color={colors.primary} /></View>
                <View style={{ flex: 1 }}>
                  <T size={type.meta} color={colors.muted}>{customFolder ? 'Downloads are saved to' : 'Default location'}</T>
                  <T size={type.option} weight="semibold" numberOfLines={2}>{folderLabel}</T>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Small label="Change folder" icon="folder" variant="primary" flex={1} onPress={changeFolder} />
                {customFolder ? <Small label="Use default" variant="secondary" flex={1} onPress={() => set({ saveTreeUri: '', saveLabel: '' })} /> : null}
              </View>
            </View>
            {!customFolder ? <StackRow label="Default folder name" hint="Inside Movies and Music. Visible in Gallery and Files."><Field value={s.folderName} onSave={(v) => v && set({ folderName: v })} placeholder="Pullr" /></StackRow> : null}
          </Group>
        ) : null}

        {s ? (
          <Group title="DOWNLOADS">
            <StackRow label="Default video format"><Segmented value={s.defaultFormat} onChange={(v) => set({ defaultFormat: v })} options={[['mp4', 'MP4'], ['mkv', 'MKV']]} /></StackRow>
            <StackRow label="Preferred video quality" hint="Used by Quick pick"><Segmented value={s.preferredVideoHeight} onChange={(v) => set({ preferredVideoHeight: v })} options={[[2160, '4K'], [1440, '1440p'], [1080, '1080p'], [720, '720p'], [480, '480p']]} /></StackRow>
            <StackRow label="Preferred audio format"><Segmented value={s.preferredAudioFormat} onChange={(v) => set({ preferredAudioFormat: v })} options={[['best', 'Best'], ['m4a', 'M4A'], ['webm', 'WEBM']]} /></StackRow>
            <StackRow label="Simultaneous downloads"><Segmented value={s.maxConcurrent} onChange={(v) => set({ maxConcurrent: v })} options={[1, 2, 3, 4].map((n) => [n, String(n)])} /></StackRow>
            <StackRow label="File names"><Segmented value={s.filenameTemplate} onChange={(v) => set({ filenameTemplate: v })} options={[['title', 'Title'], ['title-quality', '+ quality'], ['title-id', '+ id']]} /></StackRow>
            <StackRow label="Bandwidth limit" hint="Per download, e.g. 2M or 500K. Empty means unlimited."><Field value={s.bandwidthLimit} onSave={(v) => set({ bandwidthLimit: v })} placeholder="Unlimited" /></StackRow>
            <Row label="Auto-clean temp files" hint="Delete working files after completion"><Toggle value={s.autoCleanTemp} onChange={(v) => set({ autoCleanTemp: v })} /></Row>
          </Group>
        ) : null}

        <Group title="APP">
          <StackRow label="Theme"><Segmented value={prefs.theme} onChange={(theme) => setPrefs({ theme })} options={[['dark', 'Dark'], ['light', 'Light'], ['system', 'System']]} /></StackRow>
          <Row label="Notifications" hint="Downloading, completed and failed"><Toggle value={prefs.notifications} onChange={(v) => setPrefs({ notifications: v })} /></Row>
          <Row label="Clipboard link detection" hint="Checked when the app opens. Never auto-downloads."><Toggle value={prefs.clipboardDetect} onChange={(v) => setPrefs({ clipboardDetect: v })} /></Row>
          <Row label="Battery optimization" hint="Set to Unrestricted so long downloads keep running"><Small label="Open" variant="secondary" onPress={battery} /></Row>
        </Group>

        <Group title="ENGINE">
          <Row label={engineError ? 'Engine not ready' : 'Engine ready'} hint={engineError ? engineError.message : `yt-dlp + FFmpeg on this device · FFmpeg ${ffmpeg === null ? '…' : ffmpeg ? 'available' : 'not found'}`}>
            <Small label="Retry" variant="secondary" onPress={refreshHealth} />
          </Row>
          <Row label="Update yt-dlp" hint="Update if a link stops working">
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Small label="Stable" variant="secondary" loading={busy === 'stable'} onPress={() => update('stable')} />
              <Small label="Nightly" variant="secondary" loading={busy === 'nightly'} onPress={() => update('nightly')} />
            </View>
          </Row>
          <Row label="Clean temporary files" hint="Leftovers of finished or cancelled jobs"><Small label="Clean" variant="secondary" onPress={clean} /></Row>
          {s ? <StackRow label="Advanced yt-dlp arguments" hint="Optional. Example: --extractor-args youtube:player_client=android_vr"><Field value={s.extraArgs} onSave={(v) => set({ extraArgs: v })} placeholder="None" /></StackRow> : null}
        </Group>

        <Group title="STORAGE">
          <View style={{ paddingHorizontal: 16, paddingVertical: 14, gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <T size={type.option} weight="medium">Free space</T>
              <T size={type.option} weight="semibold" color={colors.muted}>{st?.free != null ? fmtBytes(st.free) : '—'}</T>
            </View>
            <ProgressBar value={st?.total ? ((st.total - st.free) / st.total) * 100 : 0} color={colors.muted} />
            <T size={type.meta} color={colors.muted}>{st?.total ? `${fmtBytes(st.total - st.free)} of ${fmtBytes(st.total)} used` : 'Reading storage…'}</T>
          </View>
        </Group>

        <Group title="ABOUT">
          <Row label="Pullr" hint="Video and audio downloader"><T size={type.body} weight="semibold" color={colors.muted}>{`v${APP_VERSION}`}</T></Row>
          <Row label="Use responsibly" hint="Only download content you are authorized to download. DRM is not circumvented." />
          <Row label="Open-source components" hint="yt-dlp, FFmpeg, youtubedl-android (GPL-3.0). See NOTICE.md." />
        </Group>
      </ScrollView>
    </View>
  );
}
