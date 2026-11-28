import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { sizes, type } from '../theme/tokens';
import { useApp } from '../state/AppContext';
import { fmtEst, fmtBytes } from '../lib/format';
import { Feather } from '@expo/vector-icons';
import { T, Chip, ChaptersBadge, Button, IconButton, Radio, Thumb } from './Ui';

/** Option row: 64px min, radius 6, constant 1.5px border (no layout shift on select). Audio selection uses magenta. */
export function OptionRow({ option, selected, onPress, thumbnail }) {
  const { colors } = useTheme();
  const audio = option.kind === 'audio';
  const accent = audio ? colors.audio : colors.primary;
  const sub = audio
    ? [option.codec, option.sampleRate ? `${(option.sampleRate / 1000).toFixed(1)} kHz` : option.bitrate ? `~${option.bitrate} kbps` : null].filter(Boolean).join(' · ')
    : [option.codec, option.fps ? `${option.fps} FPS` : null, option.needsMerge ? '+audio' : 'has audio'].filter(Boolean).join(' · ');
  const size = option.sizeExact ? fmtBytes(option.size) : fmtEst(option.size);
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={`${option.label} ${option.container}`} onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 64, borderRadius: sizes.radiusCard, borderWidth: 1.5, borderColor: selected ? accent : colors.line,
        backgroundColor: selected ? (audio ? colors.audioBg : colors.selectedBg) : colors.base200, marginBottom: 8, padding: 12,
        flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.9 : 1,
      })}>
      <Thumb uri={thumbnail} width={64} height={40} radius={sizes.radiusChip}>
        {audio ? <View style={{ position: 'absolute', right: 3, bottom: 3, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.audio, alignItems: 'center', justifyContent: 'center' }}><Feather name="music" size={10} color={colors.primaryContent} /></View> : null}
      </Thumb>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <T size={type.option + 1} weight="semibold" numberOfLines={1}>{option.label}</T>
          <Chip tone={audio ? 'audio' : selected ? 'solid' : 'neutral'} label={option.container} />
          {option.kind === 'video' && option.chapters && option.chapterCount ? <ChaptersBadge count={option.chapterCount} /> : null}
        </View>
        <T size={type.meta} color={colors.muted} numberOfLines={1}>{sub}</T>
      </View>
      <T size={type.body} weight={size ? 'semibold' : 'regular'} color={size ? colors.text : colors.muted} style={{ minWidth: 56, textAlign: 'right' }}>{size || 'Size n/a'}</T>
      <Radio selected={selected} tone={audio ? 'audio' : 'primary'} />
    </Pressable>
  );
}

export function SectionLabel({ children }) {
  const { colors } = useTheme();
  return <T size={type.label} weight="bold" color={colors.muted} style={{ letterSpacing: 1, marginTop: 16, marginBottom: 8 }}>{children}</T>;
}

export function SelectionSummary({ option, chapterCount }) {
  const { colors } = useTheme();
  if (!option) return <T size={type.body} color={colors.muted}>Select a quality</T>;
  const audio = option.kind === 'audio';
  const size = option.sizeExact ? fmtBytes(option.size) : fmtEst(option.size);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, flexWrap: 'wrap' }}>
        <Chip tone="primary" label={audio ? 'AUDIO' : 'VIDEO'} style={{ height: 24, justifyContent: 'center' }} />
        <T size={type.option} weight="semibold">{`${option.label} · ${option.container}`}</T>
        {!audio && option.chapters ? <Chip tone="chapters" icon="bookmark" label={`${chapterCount} chapters`} /> : null}
      </View>
      <T size={type.meta} color={colors.muted}>{size ? (option.sizeExact ? size : `${size} est.`) : 'Size n/a'}</T>
    </View>
  );
}

export function QualitySheet({ visible, onClose }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const { media, selectedId, setSelectedId, selectedOption, startDownload, creating } = useApp();
  const data = media.data;
  if (!data) return null;
  const cc = data.chapters.count;
  const decorate = (o) => ({ ...o, chapterCount: cc });
  const thumb = data.thumbnail;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end', alignItems: 'center' }}>
        <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={{ width: '100%', maxWidth: 560, height: Math.min(sizes.sheetH + insets.bottom, winH * 0.88), backgroundColor: colors.base100, borderTopLeftRadius: sizes.radiusSheet, borderTopRightRadius: sizes.radiusSheet, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
          <View style={{ height: sizes.sheetHeader, borderBottomWidth: 1, borderBottomColor: colors.line, justifyContent: 'center' }}>
            <View style={{ position: 'absolute', top: 8, alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 8, paddingTop: 10 }}>
              <T size={type.sheet} weight="semibold">Choose quality</T>
              <IconButton name="x" label="Close" onPress={onClose} />
            </View>
          </View>
          <ScrollView style={{ flex: 1 }} nestedScrollEnabled contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8 }}>
            {data.options.audio.length ? <><SectionLabel>AUDIO</SectionLabel>
              {data.options.audio.map((o) => <OptionRow key={o.id} thumbnail={thumb} option={decorate(o)} selected={selectedId === o.id} onPress={() => setSelectedId(o.id)} />)}</> : null}
            {data.options.video.length ? <><SectionLabel>VIDEO</SectionLabel>
              {data.options.video.map((o) => <OptionRow key={o.id} thumbnail={thumb} option={decorate(o)} selected={selectedId === o.id} onPress={() => setSelectedId(o.id)} />)}</> : null}
          </ScrollView>
          <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 + insets.bottom, gap: 12, backgroundColor: colors.base100 }}>
            <SelectionSummary option={selectedOption} chapterCount={cc} />
            <Button label="Download" icon="download" disabled={!selectedOption} loading={creating} height={sizes.sheetFooterBtn} onPress={async () => { const ok = await startDownload(); if (ok) onClose(); }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
