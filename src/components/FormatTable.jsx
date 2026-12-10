import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Scroll as ScrollView } from '../lib/motion';
import { useTheme } from '../theme/ThemeProvider';
import { sizes, type } from '../theme/tokens';
import { useApp } from '../state/AppContext';
import { useLayout } from '../hooks/useLayout';
import { fmtOpt } from '../lib/format';
import { T, Chip, ChaptersBadge, Button, Radio, Card } from './Ui';
import { SelectionSummary } from './QualitySheet';

const COLS = (desktop) => (desktop
  ? { quality: 1.4, format: 0.9, codec: 1, rate: 1, chapters: 1, size: 1 }
  : { quality: 3, format: 1.1, chapters: 1.2, size: 1 }); // tablet drops codec + rate (spec)

function Head({ cols }) {
  const { colors } = useTheme();
  const L = { quality: 'QUALITY', format: 'FORMAT', codec: 'CODEC', rate: 'RATE', chapters: 'CHAPTERS', size: 'SIZE' };
  return (
    <View style={{ flexDirection: 'row', height: 44, alignItems: 'center', paddingLeft: 52, paddingRight: 16, borderBottomWidth: 1, borderBottomColor: colors.line }}>
      {Object.keys(cols).map((k) => <T key={k} size={type.label + 1} weight="semibold" color={colors.muted} style={{ flex: cols[k], letterSpacing: 1, textAlign: k === 'size' ? 'right' : 'left' }}>{L[k]}</T>)}
    </View>
  );
}

function Group({ color, label, count }) {
  const { colors } = useTheme();
  return (
    <View style={{ height: 32, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, backgroundColor: colors.base100, borderBottomWidth: 1, borderBottomColor: colors.line }}>
      <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: color }} />
      <T size={type.label + 1} weight="bold" color={colors.muted} style={{ letterSpacing: 1 }}>{`${label} · ${count}`}</T>
    </View>
  );
}

function Row({ o, cols, desktop, selected, onPress, chapterCount }) {
  const { colors } = useTheme();
  const audio = o.kind === 'audio';
  const size = fmtOpt(o);
  const sub = desktop ? (audio ? 'audio only' : o.needsMerge ? 'merges audio' : 'has audio')
    : [audio ? 'audio only' : o.needsMerge ? 'merges audio' : 'has audio', o.codec, audio ? (o.bitrate ? `~${o.bitrate} kbps` : null) : o.fps ? `${o.fps} FPS` : null].filter(Boolean).join(' · ');
  const cell = (k) => {
    if (k === 'quality') return <View key={k} style={{ flex: cols.quality }}><T size={15} weight="semibold">{o.label}</T><T size={type.meta} color={colors.muted} numberOfLines={1}>{sub}</T></View>;
    if (k === 'format') return <View key={k} style={{ flex: cols.format }}><Chip tone={audio ? (selected ? 'solidAudio' : 'audio') : selected ? 'solid' : 'neutral'} label={o.container} /></View>;
    if (k === 'codec') return <T key={k} size={type.body} style={{ flex: cols.codec }}>{o.codec || '—'}</T>;
    if (k === 'rate') return <T key={k} size={type.body} color={colors.muted} style={{ flex: cols.rate }}>{audio ? (o.bitrate ? `~${o.bitrate} kbps` : '—') : o.fps ? `${o.fps} FPS` : '—'}</T>;
    if (k === 'chapters') return <View key={k} style={{ flex: cols.chapters }}>{!audio && o.chapters ? <ChaptersBadge count={chapterCount} /> : <T color={colors.muted}>—</T>}</View>;
    return <View key={k} style={{ flex: cols.size, alignItems: 'flex-end' }}>{size ? <T size={15} weight="semibold">{size}</T> : <T size={type.meta} color={colors.muted} style={{ textAlign: 'right' }}>{'n/a'}</T>}</View>;
  };
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress}
      style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingLeft: 13, paddingRight: 16, borderBottomWidth: 1, borderBottomColor: colors.line,
        backgroundColor: selected ? (audio ? colors.audioBg : colors.selectedBg) : pressed ? colors.base300 : 'transparent', borderLeftWidth: 3, borderLeftColor: selected ? (audio ? colors.audio : colors.primary) : 'transparent' })}>
      <View style={{ width: 36 }}><Radio selected={selected} tone={audio ? 'audio' : 'primary'} /></View>
      {Object.keys(cols).map(cell)}
    </Pressable>
  );
}

/** "Available formats" panel for tablet/desktop (designs 7/8/9). Same single-selection state as the phone sheet. */
export function FormatTable() {
  const { colors } = useTheme();
  const { desktop } = useLayout();
  const { media, selectedId, setSelectedId, selectedOption, startDownload, creating, engineSettings } = useApp();
  const [filter, setFilter] = useState('all');
  const data = media.data;
  if (!data) return null;
  const cols = COLS(desktop);
  const cc = data.chapters.count;
  const audio = data.options.audio, video = data.options.video;
  const total = audio.length + video.length;
  const dest = selectedOption && fmtOpt(selectedOption);
  return (
    <Card style={{ flex: 1, borderRadius: sizes.radiusPanel }}>
      <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.line }}>
        <T size={type.section} weight="semibold">Available formats</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <T size={type.meta + 1} color={colors.muted}>{`${total} formats`}</T>
          <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: colors.line, borderRadius: sizes.radiusButton, overflow: 'hidden' }}>
            {['all', 'video', 'audio'].map((f) => (
              <Pressable key={f} onPress={() => setFilter(f)} accessibilityRole="button" style={{ height: 32, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: filter === f ? colors.base300 : 'transparent' }}>
                <T size={type.body} weight={filter === f ? 'bold' : 'medium'} color={filter === f ? colors.text : colors.muted}>{f[0].toUpperCase() + f.slice(1)}</T>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
      <Head cols={cols} />
      <ScrollView style={{ flex: 1 }} nestedScrollEnabled>
        {filter !== 'video' && audio.length ? <><Group color={colors.audio} label="AUDIO" count={audio.length} />
          {audio.map((o) => <Row key={o.id} o={o} cols={cols} desktop={desktop} chapterCount={cc} selected={selectedId === o.id} onPress={() => setSelectedId(o.id)} />)}</> : null}
        {filter !== 'audio' && video.length ? <><Group color={colors.primary} label="VIDEO" count={video.length} />
          {[...video].sort((a, b) => a.height - b.height).map((o) => <Row key={o.id} o={o} cols={cols} desktop={desktop} chapterCount={cc} selected={selectedId === o.id} onPress={() => setSelectedId(o.id)} />)}</> : null}
      </ScrollView>
      <View style={{ borderTopWidth: 1, borderTopColor: colors.line, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <SelectionSummary option={selectedOption} chapterCount={cc} />
          {selectedOption ? <T size={type.meta} color={colors.muted}>{`${dest ? `${dest} est. · ` : ''}saves to ${selectedOption.kind === 'video' ? 'Movies' : 'Music'}/${engineSettings?.folderName || 'Pullr'}`}</T> : null}
        </View>
        <Button label="Download" icon="download" style={{ paddingHorizontal: 24 }} disabled={!selectedOption} loading={creating} onPress={startDownload} />
      </View>
    </Card>
  );
}
