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
import { T, Button, Card, IconButton, Thumb } from '../src/components/Ui';
import { SourceRow, MediaCard, QuickPick, ChaptersPanel } from '../src/components/MediaCard';
import { QualitySheet } from '../src/components/QualitySheet';
import { CommentChaptersCard } from '../src/components/CommentPicker';
import { FormatTable } from '../src/components/FormatTable';

function PhoneHeader() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 12, minHeight: 56 + insets.top, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Logo />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><StorageChip /><ThemeToggle /></View>
    </View>
  );
}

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
      <Card padded style={{ gap: 12 }}>
        <T size={type.section + 2} weight="semibold">Paste a video link</T>
        <T color={colors.muted}>Or share a video from YouTube, Facebook and more directly to Pullr.</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <TextInput value={text} onChangeText={setText} onSubmitEditing={submit} autoCapitalize="none" autoCorrect={false} keyboardType="url" returnKeyType="go" placeholder="https://…" placeholderTextColor={colors.muted}
            style={{ flex: 1, height: 48, borderRadius: sizes.radiusButton, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base100, paddingHorizontal: 14, color: colors.text, fontFamily: type.family.regular, fontSize: 16, outlineWidth: 0 }} />
          {text ? <IconButton name="x" label="Clear" onPress={() => setText('')} /> : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label="Paste" icon="clipboard" variant="secondary" flex={1} onPress={paste} />
          <Button label="Analyze" flex={1.4} disabled={!text.trim()} onPress={submit} />
        </View>
        <Pressable onPress={openAddLinks} accessibilityRole="button" style={{ alignSelf: 'center', minHeight: 44, justifyContent: 'center' }}>
          <T weight="semibold" color={colors.primary}>Add several links</T>
        </Pressable>
      </Card>
    </View>
  );
}

function Analyzing() {
  const { colors } = useTheme();
  const { media, clearMedia } = useApp();
  return (
    <View style={{ gap: 16 }}>
      {media.preview ? (
        <Card>
          <Thumb uri={media.preview.thumbnail} width="100%" radius={0} style={{ aspectRatio: 16 / 9 }} />
          <View style={{ padding: 16, gap: 4 }}>
            <T size={type.sheet} weight="semibold" numberOfLines={2} style={{ lineHeight: 24 }}>{media.preview.title}</T>
            {media.preview.author ? <T size={type.body} color={colors.muted}>{media.preview.author}</T> : null}
          </View>
        </Card>
      ) : <SourceRow media={media} onClear={clearMedia} status="analyzing" />}
      <Card padded style={{ alignItems: 'center', gap: 12, paddingVertical: media.preview ? 20 : 40 }}>
        <ActivityIndicator color={colors.primary} size="large" />
        <T size={type.option} weight="semibold">Analyzing link…</T>
        <T color={colors.muted} style={{ textAlign: 'center' }}>Reading formats and chapters from the source.</T>
      </Card>
    </View>
  );
}

function ErrorState() {
  const { colors } = useTheme();
  const { media, clearMedia, analyze } = useApp();
  return (
    <Card padded style={{ gap: 12, borderColor: colors.error }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Feather name="alert-circle" size={20} color={colors.error} /><T size={type.option + 1} weight="semibold" style={{ flex: 1 }}>Could not analyze this link</T></View>
      <T color={colors.muted}>{media.error?.message}</T>
      <T size={type.meta} color={colors.muted} numberOfLines={1}>{media.url}</T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="New link" variant="secondary" flex={1} onPress={clearMedia} />
        {media.error?.code !== 'UNSUPPORTED_URL' && media.error?.code !== 'INVALID_URL' ? <Button label="Try again" flex={1} onPress={() => analyze(media.url)} /> : null}
      </View>
    </Card>
  );
}

function ChaptersModal({ visible, onClose, chapters }) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' }} onPress={onClose}>
        <Pressable style={{ maxHeight: '80%', backgroundColor: colors.base100, borderTopLeftRadius: sizes.radiusSheet, borderTopRightRadius: sizes.radiusSheet, padding: 16, paddingBottom: 24 }}>
          <ScrollView showsVerticalScrollIndicator={false}><ChaptersPanel chapters={chapters} all /></ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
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
        <ScrollView contentContainerStyle={{ paddingHorizontal: pad, paddingTop: 4, paddingBottom: 20, gap: 16 }}>
          <MediaCard data={data} onClear={clearMedia} onPreviewChapters={() => setChap(true)}>
            <QuickPick data={data} selectedId={selectedId} onSelect={setSelectedId} />
          </MediaCard>
          <CommentChaptersCard data={data} />
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.base100 }}>
          <Button label="Quality" icon="sliders" variant="secondary" flex={1} onPress={() => setSheet(true)} />
          <Button label="Download" icon="download" flex={1.5} disabled={!selectedOption} loading={creating} onPress={startDownload} />
        </View>
        <QualitySheet visible={sheet} onClose={() => setSheet(false)} />
        <ChaptersModal visible={chap} onClose={() => setChap(false)} chapters={data.chapters} />
      </View>
    );
  }

  // ---- tablet (stacked panels) / desktop (380 source column + fluid table) ----
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: pad, gap: layout.desktop ? sizes.panelGap : 20, paddingBottom: pad + insets.bottom }}>
      {layout.desktop ? (
        <View style={{ flexDirection: 'row', gap: sizes.panelGap, alignItems: 'flex-start' }}>
          <View style={{ width: sizes.sourceCol, gap: 16 }}>
            <MediaCard data={data} onClear={clearMedia} />
            <CommentChaptersCard data={data} />
            <ChaptersPanel chapters={data.chapters} />
          </View>
          <View style={{ flex: 1, height: Math.max(560, layout.height - 240) }}><FormatTable /></View>
        </View>
      ) : (
        <>
          <MediaCard data={data} horizontal onClear={clearMedia} />
          <CommentChaptersCard data={data} />
          <View style={{ height: 620 }}><FormatTable /></View>
        </>
      )}
    </ScrollView>
  );
}
