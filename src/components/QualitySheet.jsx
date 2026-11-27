import React from 'react';
import { Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { sizes, type } from '../theme/tokens';
import { useApp } from '../state/AppContext';
import { fmtEst } from '../lib/format';
import { T, Chip, ChaptersBadge, Button, IconButton, Radio } from './Ui';

/** Rectangular option row (56px, radius 6). Selected: primary border + tinted bg + filled radio. Audio selection uses magenta. */
export function OptionRow({ option, selected, onPress }) {
  const { colors } = useTheme();
  const audio = option.kind === 'audio';
  const accent = audio ? colors.audio : colors.primary;
  const sub = audio
    ? [option.codec, option.sampleRate ? `${(option.sampleRate / 1000).toFixed(1)} kHz` : option.bitrate ? `~${option.bitrate} kbps` : null].filter(Boolean).join(' · ')
    : [option.codec, option.fps ? `${option.fps} FPS` : null, option.needsMerge ? '+audio' : 'has audio'].filter(Boolean).join(' · ');
  const size = fmtEst(option.size);
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={`${option.label} ${option.container}`} onPress={onPress}
      style={({ pressed }) => ({
        minHeight: sizes.optionH + 8, borderRadius: sizes.radiusCard, borderWidth: selected ? 2 : 1, borderColor: selected ? accent : colors.line,
        backgroundColor: selected ? (audio ? colors.audioBg : colors.selectedBg) : colors.base200, marginBottom: sizes.optionRowGap, paddingHorizontal: selected ? 22 : 23,
        flexDirection: 'row', alignItems: 'center', gap: sizes.optionGap, opacity: pressed ? 0.9 : 1,
      })}>
      <View style={{ width: sizes.badgeW + 6, height: 34, borderRadius: sizes.radiusChip, alignItems: 'center', justifyContent: 'center',
        backgroundColor: selected ? accent : audio ? colors.selectedBg : colors.base300 }}>
        <T size={12} weight="bold" color={selected ? colors.primaryContent : audio ? colors.audio : colors.text}>{option.container}</T>
      </View>
      <View style={{ flex: 1, paddingVertical: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <T size={18} weight="semibold">{option.label}</T>
          {option.kind === 'video' && option.chapters ? <ChaptersBadge count={option.chapterCount} /> : null}
        </View>
        <T size={type.meta + 1} color={colors.muted} numberOfLines={1}>{sub}</T>
      </View>
      <View style={{ alignItems: 'flex-end', minWidth: 64 }}>
        {size ? <T size={15} weight="semibold">{size}</T> : <T size={type.meta + 1} color={colors.muted} style={{ textAlign: 'right' }}>{'Size\nunavailable'}</T>}
      </View>
      <Radio selected={selected} tone={audio ? 'audio' : 'primary'} />
    </Pressable>
  );
}

export function SectionLabel({ children }) {
  const { colors } = useTheme();
  return <T size={type.label + 2} weight="bold" color={colors.muted} style={{ letterSpacing: 1.2, marginTop: 12, marginBottom: 10 }}>{children}</T>;
}

export function SelectionSummary({ option, chapterCount }) {
  const { colors } = useTheme();
  if (!option) return <T color={colors.muted}>Select a quality</T>;
  const audio = option.kind === 'audio';
  const title = audio ? `${option.label} · ${option.container}` : `${option.label} · ${option.container}`;
  const size = fmtEst(option.size);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap', flex: 1 }}>
      <Chip tone="primary" label={audio ? 'AUDIO' : 'VIDEO'} style={{ height: 28, justifyContent: 'center' }} />
      <T size={16} weight="semibold">{title}</T>
      {!audio && option.chapters ? <Chip tone="chapters" icon="bookmark" label={`${chapterCount} chapters`} /> : null}
      <View style={{ flex: 1 }} />
      <T size={type.body} color={colors.muted}>{size ? `${size} est.` : 'Size unavailable'}</T>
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
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end', alignItems: 'center' }} onPress={onClose}>
        <Pressable style={{ width: '100%', maxWidth: 560, height: Math.min(sizes.sheetH + insets.bottom, winH * 0.92), backgroundColor: colors.base100, borderTopLeftRadius: sizes.radiusSheet, borderTopRightRadius: sizes.radiusSheet, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
          <View style={{ height: sizes.sheetHeader, borderBottomWidth: 1, borderBottomColor: colors.line, justifyContent: 'center' }}>
            <View style={{ position: 'absolute', top: 8, alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 8, paddingTop: 10 }}>
              <T size={type.sheet + 4} weight="semibold">Choose quality</T>
              <IconButton name="x" label="Close" onPress={onClose} />
            </View>
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            {data.options.audio.length ? <><SectionLabel>AUDIO</SectionLabel>
              {data.options.audio.map((o) => <OptionRow key={o.id} option={decorate(o)} selected={selectedId === o.id} onPress={() => setSelectedId(o.id)} />)}</> : null}
            {data.options.video.length ? <><SectionLabel>VIDEO</SectionLabel>
              {data.options.video.map((o) => <OptionRow key={o.id} option={decorate(o)} selected={selectedId === o.id} onPress={() => setSelectedId(o.id)} />)}</> : null}
          </ScrollView>
          <View style={{ borderTopWidth: 1, borderTopColor: colors.line, padding: 16, paddingBottom: 16 + insets.bottom, gap: 14, backgroundColor: colors.base100 }}>
            <SelectionSummary option={selectedOption} chapterCount={cc} />
            <Button label="Download" icon="download" disabled={!selectedOption} loading={creating} height={sizes.sheetFooterBtn} onPress={async () => { const ok = await startDownload(); if (ok) onClose(); }} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
