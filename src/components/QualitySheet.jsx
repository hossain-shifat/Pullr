import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { sizes, type } from '../theme/tokens';
import { useApp } from '../state/AppContext';
import { fmtOpt } from '../lib/format';
import { Feather } from '@expo/vector-icons';
import { T, Chip, ChaptersBadge, Button, IconButton, Radio, Thumb, Sheet, Segmented } from './Ui';

/** Option row: 64px min, radius 6, constant 1.5px border (no layout shift on select). Audio selection uses magenta. */
export function OptionRow({ option, selected, onPress, thumbnail }) {
  const { colors } = useTheme();
  const audio = option.kind === 'audio';
  const accent = audio ? colors.audio : colors.primary;
  const sub = audio
    ? [option.codec, option.sampleRate ? `${(option.sampleRate / 1000).toFixed(1)} kHz` : option.bitrate ? `~${option.bitrate} kbps` : null].filter(Boolean).join(' · ')
    : [option.codec, option.fps ? `${option.fps} FPS` : null, option.needsMerge ? '+audio' : 'has audio'].filter(Boolean).join(' · ');
  const size = fmtOpt(option);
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
  const size = fmtOpt(option);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, flexWrap: 'wrap' }}>
        <Chip tone="primary" label={audio ? 'AUDIO' : 'VIDEO'} style={{ height: 24, justifyContent: 'center' }} />
        <T size={type.option} weight="semibold">{`${option.label} · ${option.container}`}</T>
        {!audio && option.chapters ? <Chip tone="chapters" icon="bookmark" label={`${chapterCount} chapters`} /> : null}
      </View>
      <T size={type.meta} color={colors.muted}>{size || 'Size n/a'}</T>
    </View>
  );
}

function PickRowSimple({ icon, title, sub, size, selected, onPress, audio }) {
  const { colors } = useTheme();
  const accent = audio ? colors.audio : colors.primary;
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress} style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, marginTop: 10, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: selected ? colors.well : colors.base200, boxShadow: selected || pressed ? colors.inset : colors.raised })}>
      <Feather name={icon} size={20} color={colors.muted} />
      <View style={{ flex: 1 }}>
        <T size={type.option} weight="semibold" numberOfLines={1}>{title}</T>
        {sub ? <T size={type.meta} color={colors.muted} numberOfLines={1}>{sub}</T> : null}
      </View>
      <T size={type.body} weight={selected ? 'bold' : 'regular'} color={selected ? colors.text : colors.muted}>{size || '…'}</T>
      <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: selected ? accent : colors.line, backgroundColor: selected ? accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {selected ? <Feather name="check" size={13} color={colors.primaryContent} /> : null}
      </View>
    </Pressable>
  );
}

export function QualitySheet({ visible, onClose }) {
  const { colors } = useTheme();
  const [more, setMore] = React.useState(false);
  const [tab, setTab] = React.useState(null);
  const { media, selectedId, setSelectedId, selectedOption, startDownload, creating } = useApp();
  const data = media.data;
  if (!data) return null;
  const aud = data.options.audio;
  const vid = [...data.options.video].sort((a, b) => a.height - b.height);
  const audSorted = [...aud].sort((a, b) => (a.size || a.bitrate || 0) - (b.size || b.bitrate || 0));
  const quick = (list, all) => { const u = list.filter((o, i, a) => o && a.indexOf(o) === i); const sel = all.find((o) => o.id === selectedId); return sel && !u.includes(sel) ? [...u, sel] : u; };
  const aQuick = aud.length > 1 ? quick([audSorted[0], audSorted[audSorted.length - 1]], aud) : aud;
  const vQuick = vid.length > 1 ? quick([vid[0], vid[vid.length - 1]], vid) : vid;
  const aShow = more ? audSorted : aQuick; const vShow = more ? vid : vQuick;
  const aName = (o, i) => (more ? `${o.label} · ${o.container}` : i === 0 && aShow.length > 1 ? 'Fast' : 'Best quality');
  const vName = (o, i) => (more ? `${o.label} · ${o.container}` : vid.length > 1 && o === vid[0] ? `Fast (${o.label})` : o === vid[vid.length - 1] ? `High quality (${o.label})` : o.label);
  const sub = (o) => (o.kind === 'video' ? [o.codec, o.fps ? `${o.fps} FPS` : null].filter(Boolean).join(' · ') : [o.codec, o.bitrate ? `${o.bitrate} kbps` : null].filter(Boolean).join(' · '));
  const kind = !vid.length ? 'audio' : !aud.length ? 'video' : tab || (selectedOption?.kind === 'audio' ? 'audio' : 'video');
  // Switching tabs also moves the selection, so Download never starts a hidden choice.
  const pickTab = (k) => { setTab(k); const list = k === 'audio' ? audSorted : vid; if (!list.some((o) => o.id === selectedId) && list.length) setSelectedId(list[list.length - 1].id); };
  return (
    <Sheet visible={visible} onClose={() => { setMore(false); onClose(); }} title="Download video as"
      footer={<Button label="Download" flex={1} disabled={!selectedOption} loading={creating} height={sizes.sheetFooterBtn} onPress={async () => { const ok = await startDownload(); if (ok) { setMore(false); onClose(); } }} />}>
      {vid.length && aud.length ? <Segmented options={[['video', 'Video'], ['audio', 'Audio']]} value={kind} onChange={pickTab} /> : null}
      {(kind === 'audio' ? aShow : []).map((o, i) => <PickRowSimple key={o.id} audio icon="music" title={aName(o, i)} sub={more ? sub(o) : null} size={fmtOpt(o)} selected={selectedId === o.id} onPress={() => setSelectedId(o.id)} />)}
      {(kind === 'video' ? vShow : []).map((o, i) => <PickRowSimple key={o.id} icon="play-circle" title={vName(o, i)} sub={more ? sub(o) : null} size={fmtOpt(o)} selected={selectedId === o.id} onPress={() => setSelectedId(o.id)} />)}
      {(aud.length > aQuick.length || vid.length > vQuick.length || more) ? (
        <Pressable accessibilityRole="button" onPress={() => setMore((m) => !m)} style={{ marginTop: 8, minHeight: 56, borderTopWidth: 1, borderTopColor: colors.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T size={type.option} weight="semibold">More formats</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><T color={colors.muted}>{more ? 'Less' : 'All'}</T><Feather name={more ? 'chevron-up' : 'chevron-right'} size={18} color={colors.muted} /></View>
        </Pressable>
      ) : null}
    </Sheet>
  );
}
