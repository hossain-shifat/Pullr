import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Switch, TextInput, View, Pressable } from 'react-native';
import { Scroll as ScrollView } from '../src/lib/motion';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../src/theme/ThemeProvider';
import { sizes, type } from '../src/theme/tokens';
import { useLayout } from '../src/hooks/useLayout';
import { useApp } from '../src/state/AppContext';
import { engine } from '../src/engine';
import * as IntentLauncher from 'expo-intent-launcher';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { T, Button, Card, Divider, ProgressBar, Sheet, Segmented, Section, ListRow, OptionPick, Toggle, LogoTile } from '../src/components/Ui';
import { fmtBytes } from '../src/lib/format';
import { APP_VERSION } from '../src/version';
import { pickSaveFolder } from '../src/lib/saveLocation';

function Group({ title, children }) { return <Section title={title}>{children}</Section>; }

/** Row whose value opens a picker sheet. */
function PickRow({ title, hint, options, current, onPick, sheetTitle }) {
  const [open, setOpen] = useState(false);
  const label = options.find((o) => o.v === current)?.t ?? String(current ?? '');
  return (
    <>
      <ListRow title={title} hint={hint} value={label} onPress={() => setOpen(true)} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={sheetTitle || title}>
        {options.map((o) => <OptionPick key={String(o.v)} title={o.t} hint={o.h} tag={o.tag} selected={current === o.v} onPress={() => { onPick(o.v); setOpen(false); }} />)}
      </Sheet>
    </>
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
        backgroundColor: primary ? colors.primary : colors.base200, borderWidth: 1, borderColor: primary ? colors.primary : colors.line, boxShadow: pressed || disabled ? colors.inset : colors.raised })}>
      {loading ? <ActivityIndicator size="small" color={fg} /> : icon ? <Feather name={icon} size={15} color={fg} /> : null}
      <T size={13} weight="semibold" color={fg} numberOfLines={1}>{label}</T>
    </Pressable>
  );
}

function Field({ value, onSave, placeholder, secure, keyboardType }) {
  const { colors } = useTheme();
  const [v, setV] = useState(value || '');
  useEffect(() => setV(value || ''), [value]);
  return (
    <TextInput value={v} onChangeText={setV} onBlur={() => v !== (value || '') && onSave(v.trim())} onSubmitEditing={() => onSave(v.trim())} placeholder={placeholder} placeholderTextColor={colors.muted}
      secureTextEntry={secure} autoCapitalize="none" autoCorrect={false} keyboardType={keyboardType}
      style={{ height: 42, borderRadius: sizes.radiusButton, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.well, boxShadow: colors.inset, paddingHorizontal: 12, color: colors.text, fontFamily: type.family.regular, fontSize: 15 }} />
  );
}

export default function Settings() {
  const { colors } = useTheme();
  const layout = useLayout();
  const insets = useSafeAreaInsets();
  const router = useRouter();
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
      {layout.phone ? <View style={{ paddingTop: insets.top + 4, paddingHorizontal: 16, height: 56 + insets.top, justifyContent: 'center' }}><T size={type.page} weight="display">Settings</T></View> : null}
      <ScrollView dock contentContainerStyle={{ padding: 16, gap: 20, maxWidth: 720, width: '100%', alignSelf: 'center', paddingBottom: 130 }}>
        {s ? (
          <Group title="SAVE LOCATION">
            <View style={{ paddingHorizontal: 16, paddingVertical: 14, gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.well, boxShadow: colors.inset }}><Feather name="folder" size={20} color={colors.primary} /></View>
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
            <PickRow title="Default video format" current={s.defaultFormat} onPick={(v) => set({ defaultFormat: v })} options={[{ v: 'mp4', t: 'MP4', h: 'Best compatibility', tag: 'Recommended' }, { v: 'mkv', t: 'MKV', h: 'Keeps every stream and chapter' }]} />
            <PickRow title="Preferred quality" hint="Used by Quick pick" current={s.preferredVideoHeight} onPick={(v) => set({ preferredVideoHeight: v })} options={[{ v: 2160, t: '4K' }, { v: 1440, t: '1440p' }, { v: 1080, t: '1080p', tag: 'Recommended' }, { v: 720, t: '720p' }, { v: 480, t: '480p' }]} />
            <PickRow title="Preferred audio format" current={s.preferredAudioFormat} onPick={(v) => set({ preferredAudioFormat: v })} options={[{ v: 'best', t: 'Best available' }, { v: 'm4a', t: 'M4A' }, { v: 'webm', t: 'WEBM' }]} />
            <PickRow title="Simultaneous downloads" current={s.maxConcurrent} onPick={(v) => set({ maxConcurrent: v })} options={[1, 2, 3, 4].map((n) => ({ v: n, t: String(n), tag: n === 2 ? 'Recommended' : undefined }))} />
            <PickRow title="Filename template" current={s.filenameTemplate} onPick={(v) => set({ filenameTemplate: v })} options={[{ v: 'title', t: 'Title', h: 'My video.mp4' }, { v: 'title-quality', t: 'Title + quality', h: 'My video 1080p.mp4' }, { v: 'title-id', t: 'Title + id', h: 'My video [abc123].mp4' }]} />
            <StackRow label="Bandwidth limit" hint="Per download, e.g. 2M or 500K. Empty means unlimited."><Field value={s.bandwidthLimit} onSave={(v) => set({ bandwidthLimit: v })} placeholder="Unlimited" /></StackRow>
            <ListRow title="Auto-clean temp files" hint="Delete working files after completion" right={<Toggle value={s.autoCleanTemp} onChange={(v) => set({ autoCleanTemp: v })} />} />
          </Group>
        ) : null}

        <Group title="APP">
          <StackRow label="Theme"><Segmented value={prefs.theme} onChange={(theme) => setPrefs({ theme })} options={[['dark', 'Dark'], ['light', 'Light'], ['system', 'System']]} /></StackRow>
          <ListRow title="Notifications" hint="Downloading, completed and failed" right={<Toggle value={prefs.notifications} onChange={(v) => setPrefs({ notifications: v })} />} />
          <ListRow title="Clipboard link detection" hint="Checked when the app opens. Never auto-downloads." right={<Toggle value={prefs.clipboardDetect} onChange={(v) => setPrefs({ clipboardDetect: v })} />} />
          <ListRow title="Battery optimization" hint="Set to Unrestricted so long downloads keep running" onPress={battery} />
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
          {s ? <ListRow icon="terminal" title="Advanced yt-dlp arguments" hint="Optional, for experts" value={s.extraArgs ? 'Custom' : 'None'} onPress={() => router.navigate('/arguments')} /> : null}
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
          <ListRow icon="info" title="About Pullr" value={`v${APP_VERSION}`} onPress={() => router.navigate('/about')} />
          <ListRow icon="package" title="Open-source licenses" onPress={() => router.navigate('/licenses')} />
          <ListRow icon="file-text" title="Legal notice" onPress={() => router.navigate('/legal')} />
          <ListRow icon="shield" title="Privacy policy" onPress={() => router.navigate('/privacy')} />
        </Group>
      </ScrollView>
    </View>
  );
}
