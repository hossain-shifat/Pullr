import React, { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../src/theme/ThemeProvider';
import { sizes, type } from '../src/theme/tokens';
import { useLayout } from '../src/hooks/useLayout';
import { useApp } from '../src/state/AppContext';
import { Logo, StorageChip, ThemeToggle, useUi } from '../src/components/Shell';
import { T, Button, Card, IconButton, Thumb, Chip, ProgressBar, SquareBtn } from '../src/components/Ui';
import { ChapterTimeline } from '../src/components/MediaCard';
import { fmtTimestamp } from '../src/lib/format';
import { SourceRow, MediaCard, QuickPick, ChaptersPanel, ChaptersSheet } from '../src/components/MediaCard';
import { QualitySheet } from '../src/components/QualitySheet';
import { CommentChaptersCard } from '../src/components/CommentPicker';
import { FormatTable } from '../src/components/FormatTable';

function PhoneHeader() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Logo size={36} textSize={22} />
      <StorageChip />
    </View>
  );
}

const PLATFORMS = ['YouTube', 'Facebook', 'Instagram', 'TikTok', 'X', 'Vimeo'];

function ActiveList() {
  const { colors } = useTheme();
  const router = useRouter();
  const { downloads } = useApp();
  const live = downloads.active.filter((j) => ['downloading', 'merging', 'embedding', 'verifying', 'preparing', 'queued', 'paused'].includes(j.status)).slice(0, 3);
  if (!live.length) return null;
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T size={type.section + 2} weight="display">Downloading</T>
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/downloads')} style={{ minHeight: 44, justifyContent: 'center' }}><T weight="semibold" color={colors.primary}>See all</T></Pressable>
      </View>
      {live.map((j) => (
        <Pressable key={j.id} onPress={() => router.navigate('/downloads')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: sizes.radiusCard, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base200 }}>
          <Thumb uri={j.thumbnail} width={56} height={56} radius={sizes.radiusChip} />
          <View style={{ flex: 1, gap: 6 }}>
            <T size={type.option} weight="semibold" numberOfLines={1}>{j.title}</T>
            <ProgressBar value={j.progress} />
            <T size={type.meta} color={colors.muted}>{`${j.progress}% · ${j.status === 'downloading' ? 'Downloading' : STAGE[j.status] || j.status}`}</T>
          </View>
        </Pressable>
      ))}
    </View>
  );
}
const STAGE = { queued: 'Queued', preparing: 'Preparing', merging: 'Merging', embedding: 'Embedding chapters', verifying: 'Verifying', paused: 'Paused' };

function UrlEntry() {
  const { colors } = useTheme();
  const { analyze, showToast, engineError } = useApp();
  const { openAddLinks } = useUi();
  const router = useRouter();
  const [text, setText] = useState('');
  const submit = () => { const t = text.trim(); if (t) analyze(t); };
  const paste = async () => {
    try { const t = await Clipboard.getStringAsync(); if (t) setText(t.trim()); else showToast('Clipboard is empty'); }
    catch { showToast('Clipboard permission denied', 'error'); }
  };
  return (
    <View style={{ gap: 16 }}>
      {engineError ? (
        <Card padded style={{ borderColor: colors.warning, gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Feather name="alert-triangle" size={18} color={colors.warning} /><T size={type.option} weight="semibold">Download engine not ready</T></View>
          <T color={colors.muted}>{engineError.message}</T>
          <Button label="Open Settings" variant="secondary" onPress={() => router.navigate('/settings')} />
        </Card>
      ) : null}
      <Card padded style={{ gap: 14 }}>
        <View style={{ gap: 4 }}>
          <T size={type.section + 4} weight="display">Paste a video link</T>
          <T color={colors.muted}>Works with YouTube, Facebook and more.</T>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <TextInput value={text} onChangeText={setText} onSubmitEditing={submit} autoCapitalize="none" autoCorrect={false} keyboardType="url" returnKeyType="go" placeholder="https://…" placeholderTextColor={colors.muted}
            style={{ flex: 1, height: 52, borderRadius: sizes.radiusButton, borderWidth: 1.5, borderColor: text ? colors.primary : colors.line, backgroundColor: colors.base100, paddingHorizontal: 14, color: colors.text, fontFamily: type.family.regular, fontSize: 16, outlineWidth: 0 }} />
          {text ? <IconButton name="x" label="Clear" onPress={() => setText('')} /> : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label="Paste" icon="clipboard" variant="secondary" flex={1} onPress={paste} />
          <Button label="Analyze" icon="search" flex={1.4} disabled={!text.trim()} onPress={submit} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {PLATFORMS.map((n) => <Chip key={n} tone="neutral" label={n} />)}
        </View>
      </Card>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Pressable accessibilityRole="button" onPress={openAddLinks} style={{ flex: 1, minHeight: 92, padding: 14, gap: 8, borderRadius: sizes.radiusCard, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base200 }}>
          <Feather name="layers" size={22} color={colors.primary} />
          <T weight="display" size={type.option}>Add several links</T>
          <T size={type.meta} color={colors.muted}>Paste a list, one per line</T>
        </Pressable>
        <View style={{ flex: 1, minHeight: 92, padding: 14, gap: 8, borderRadius: sizes.radiusCard, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base200 }}>
          <Feather name="share-2" size={22} color={colors.audio} />
          <T weight="display" size={type.option}>Share to Pullr</T>
          <T size={type.meta} color={colors.muted}>Use the Share menu in any app</T>
        </View>
      </View>
      <ActiveList />
    </View>
  );
}

function Step({ label, state }) {
  const { colors } = useTheme();
  const done = state === 'done'; const cur = state === 'current';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 32 }}>
      <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? colors.primary : 'transparent', borderWidth: done ? 0 : 1.5, borderColor: cur ? colors.primary : colors.line }}>
        {done ? <Feather name="check" size={14} color={colors.primaryContent} /> : cur ? <ActivityIndicator size="small" color={colors.primary} style={{ transform: [{ scale: 0.6 }] }} /> : null}
      </View>
      <T size={type.option} weight={cur ? 'semibold' : 'regular'} color={done || cur ? colors.text : colors.muted}>{label}</T>
    </View>
  );
}

function Analyzing() {
  const { colors } = useTheme();
  const { media, clearMedia } = useApp();
  const hasPrev = !!media.preview;
  return (
    <View style={{ gap: 16 }}>
      {hasPrev ? (
        <Card>
          <Thumb uri={media.preview.thumbnail} width="100%" radius={0} style={{ aspectRatio: 16 / 9 }} />
          <View style={{ padding: 16, gap: 4 }}>
            <T size={type.sheet} weight="display" numberOfLines={2} style={{ lineHeight: 24 }}>{media.preview.title}</T>
            {media.preview.author ? <T size={type.body} color={colors.muted}>{media.preview.author}</T> : null}
          </View>
        </Card>
      ) : <SourceRow media={media} onClear={clearMedia} status="analyzing" />}
      <Card padded style={{ gap: 6 }}>
        <T size={type.section + 2} weight="display" style={{ marginBottom: 6 }}>Analyzing link…</T>
        <Step label="Link verified" state={hasPrev ? 'done' : 'current'} />
        <Step label="Reading formats" state={hasPrev ? 'current' : 'pending'} />
        <Step label="Looking for chapters" state="pending" />
        <Step label="Checking file sizes" state="pending" />
        <View style={{ height: 8 }} />
        <Button label="Cancel" variant="secondary" onPress={clearMedia} />
      </Card>
    </View>
  );
}

function ErrorState() {
  const { colors } = useTheme();
  const { media, clearMedia, analyze, showToast } = useApp();
  const tries = ['Check the link opens in your browser', 'Make sure the video is public', 'Check your internet connection', 'Update the engine in Settings'];
  const retry = media.error?.code !== 'UNSUPPORTED_URL' && media.error?.code !== 'INVALID_URL';
  return (
    <View style={{ gap: 16 }}>
      <View style={{ height: 52, borderRadius: sizes.radiusButton, borderWidth: 1.5, borderColor: colors.error, backgroundColor: colors.base200, paddingHorizontal: 14, justifyContent: 'center' }}>
        <T color={colors.text} numberOfLines={1}>{media.url}</T>
      </View>
      <Card padded style={{ gap: 12, borderColor: colors.error }}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Feather name="alert-circle" size={22} color={colors.error} /><T size={type.section + 2} weight="display" style={{ flex: 1 }}>Could not analyze this link</T></View>
        <T color={colors.muted}>{media.error?.message}</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label="New link" variant="secondary" flex={1} onPress={clearMedia} />
          {retry ? <Button label="Try again" icon="refresh-cw" flex={1} onPress={() => analyze(media.url)} /> : null}
        </View>
      </Card>
      <Card padded style={{ gap: 8 }}>
        <T size={type.label} weight="bold" color={colors.muted} style={{ letterSpacing: 1.2 }}>THINGS TO TRY</T>
        {tries.map((t) => <View key={t} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Feather name="check-circle" size={16} color={colors.primary} /><T style={{ flex: 1 }}>{t}</T></View>)}
      </Card>
      {media.error?.code ? (
        <Pressable accessibilityRole="button" onPress={async () => { try { await Clipboard.setStringAsync(`${media.error.code}: ${media.error.message}`); showToast('Copied'); } catch {} }} style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}>
          <T size={type.meta} color={colors.muted}>{`Technical detail · ${media.error.code} · tap to copy`}</T>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Phone "Video found" screen: step 1 chapters (before quality), step 2 quality sheet. */
function FoundPhone({ data, onClear, onContinue, onPreview }) {
  const { colors } = useTheme();
  const list = data.chapters.list || [];
  const detected = data.chapters.count > 0 && data.chapters.source !== 'comment';
  return (
    <View style={{ gap: 16 }}>
      <Card>
        <Thumb uri={data.thumbnail} width="100%" radius={0} style={{ aspectRatio: 16 / 9 }} />
        <View style={{ padding: 16, gap: 8 }}>
          <T size={type.sheet} weight="display" numberOfLines={2} style={{ lineHeight: 24 }}>{data.title}</T>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {data.author ? <T size={type.body} color={colors.muted}>{data.author}</T> : null}
            {data.duration ? <Chip tone="neutral" icon="clock" label={fmtTimestamp(data.duration)} /> : null}
            {data.chapters.count ? <Chip tone="chapters" icon="bookmark" label={`${data.chapters.count} chapters`} /> : null}
          </View>
        </View>
      </Card>
      <View style={{ flexDirection: 'row', padding: 4, gap: 4, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base200 }}>
        <View style={{ flex: 1, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary }}><T weight="bold" color={colors.primaryContent}>1 · Chapters</T></View>
        <Pressable accessibilityRole="button" onPress={onContinue} style={{ flex: 1, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}><T weight="bold" color={colors.muted}>2 · Quality</T></Pressable>
      </View>
      {detected ? (
        <Card padded style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Feather name="bookmark" size={18} color={colors.chapters} />
            <T size={type.option} weight="display" style={{ flex: 1 }}>{`Chapters detected · ${data.chapters.count}`}</T>
            <Pressable accessibilityRole="button" onPress={onPreview} style={{ minHeight: 44, justifyContent: 'center' }}><T weight="semibold" color={colors.primary}>Preview</T></Pressable>
          </View>
          <T size={type.meta} color={colors.muted}>Found in the video description. They will be embedded in the file.</T>
          <ChapterTimeline list={list.slice(0, 4)} />
        </Card>
      ) : null}
      {!detected ? <CommentChaptersCard data={data} /> : null}
      {!detected && !data.commentsAvailable ? (
        <Card padded style={{ gap: 6 }}>
          <T size={type.option} weight="display">No chapters found</T>
          <T size={type.meta} color={colors.muted}>This video has none in its description. You can still download it.</T>
        </Card>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Button label="New link" variant="secondary" flex={1} onPress={onClear} />
        <Button label="Continue" icon="arrow-right" flex={1.5} onPress={onContinue} />
      </View>
    </View>
  );
}

export default function Home() {
  const { colors } = useTheme();
  const layout = useLayout();
  const { media, clearMedia, selectedId, setSelectedId, selectedOption, startDownload, creating } = useApp();
  const [sheet, setSheet] = useState(false);
  const [chap, setChap] = useState(false);
  const insets = useSafeAreaInsets();
  const data = media.data;
  const pad = layout.phone ? 16 : 24;

  const body = media.status === 'idle' ? <UrlEntry />
    : media.status === 'analyzing' ? <Analyzing />
    : media.status === 'error' ? <ErrorState /> : null;

  if (!data || media.status !== 'ready') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.base100 }}>
        {layout.phone ? <PhoneHeader /> : null}
        <ScrollView contentContainerStyle={{ padding: pad, maxWidth: 720, width: '100%', alignSelf: 'center' }}>{body}</ScrollView>
      </View>
    );
  }

  // ---- phone ----
  if (layout.phone) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.base100 }}>
        <PhoneHeader />
        <ScrollView contentContainerStyle={{ paddingHorizontal: pad, paddingTop: 4, paddingBottom: 20 }}>
          <FoundPhone data={data} onClear={clearMedia} onContinue={() => setSheet(true)} onPreview={() => setChap(true)} />
        </ScrollView>
        <QualitySheet visible={sheet} onClose={() => setSheet(false)} />
        <ChaptersSheet visible={chap} onClose={() => setChap(false)} chapters={data.chapters} />
      </View>
    );
  }

  // ---- tablet (stacked panels) / desktop (380 source column + fluid table) ----
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: pad, gap: layout.desktop ? sizes.panelGap : 20, paddingBottom: pad + insets.bottom }}>
      {layout.desktop ? (
        <View style={{ flexDirection: 'row', gap: sizes.panelGap, alignItems: 'flex-start' }}>
          <View style={{ width: sizes.sourceCol, gap: 16 }}>
            <MediaCard data={data} onClear={clearMedia} onPreviewChapters={() => setChap(true)} />
            <CommentChaptersCard data={data} />
            <ChaptersPanel chapters={data.chapters} onShowAll={() => setChap(true)} />
          </View>
          <View style={{ flex: 1, height: Math.max(560, layout.height - 240) }}><FormatTable /></View>
        </View>
      ) : (
        <>
          <MediaCard data={data} horizontal onClear={clearMedia} onPreviewChapters={() => setChap(true)} />
          <CommentChaptersCard data={data} />
          <View style={{ height: 620 }}><FormatTable /></View>
        </>
      )}
      <ChaptersSheet visible={chap} onClose={() => setChap(false)} chapters={data.chapters} />
    </ScrollView>
  );
}
