import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { sizes, type } from '../theme/tokens';
import { fmtDuration, fmtViews, fmtTimestamp, fmtOpt } from '../lib/format';
import { T, Chip, Thumb, Card, ChaptersBadge, IconButton, Sheet } from './Ui';

export function SourceRow({ media, onClear, status, newLinkLabel }) {
  const { colors } = useTheme();
  const platform = media.data?.platform;
  const ready = status === 'ready';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: sizes.radiusCard, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base200 }}>
      <View style={{ width: 40, height: 40, borderRadius: sizes.radiusButton, backgroundColor: colors.base300, alignItems: 'center', justifyContent: 'center' }}>
        <Feather name="play" size={18} color={platform === 'YouTube' ? colors.error : colors.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T size={type.meta} color={colors.muted} numberOfLines={1}>{`${platform || 'Link'} · ${media.source === 'share' ? 'shared link' : media.source === 'clipboard' ? 'from clipboard' : 'link'}`}</T>
        <T size={type.body} weight="semibold" numberOfLines={1}>{media.url}</T>
      </View>
      {ready ? <Chip tone="success" icon="check" label={newLinkLabel ? 'Analyzed' : 'Ready'} style={{ height: 24, justifyContent: 'center' }} /> : null}
      {newLinkLabel ? (
        <Pressable accessibilityRole="button" onPress={onClear} style={{ height: 36, paddingHorizontal: 14, borderRadius: sizes.radiusButton, backgroundColor: colors.base300, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' }}>
          <T size={type.body} weight="semibold">{newLinkLabel}</T>
        </Pressable>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel="Clear link" onPress={onClear} hitSlop={8} style={{ width: sizes.tap, height: sizes.tap, alignItems: 'center', justifyContent: 'center' }}>
          <Feather name="x" size={22} color={colors.muted} />
        </Pressable>
      )}
    </View>
  );
}

function Stat({ label, value, border }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: 10, borderLeftWidth: border ? 1 : 0, borderLeftColor: colors.line }}>
      <T size={10} weight="semibold" color={colors.muted} style={{ letterSpacing: 0.8 }}>{label}</T>
      <T size={type.section} weight="bold">{value}</T>
    </View>
  );
}

export function MediaCard({ data, horizontal, children, onPreviewChapters, onClear }) {
  const { colors } = useTheme();
  const channelInitial = (data.channel || '?')[0].toUpperCase();
  const thumb = (
    <Thumb uri={data.thumbnail} width={horizontal ? '42%' : '100%'} height={horizontal ? undefined : undefined} radius={0} style={horizontal ? { aspectRatio: undefined, alignSelf: 'stretch', minHeight: 180 } : { aspectRatio: 16 / 9 }}>
      <View style={{ position: 'absolute', top: 8, left: 8 }}><Chip tone="dark" label={data.platform} style={{ height: 24, justifyContent: 'center' }} /></View>
      {onClear ? (
        <Pressable accessibilityRole="button" accessibilityLabel="New link" onPress={onClear} hitSlop={8}
          style={{ position: 'absolute', top: 8, right: 8, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.72)', alignItems: 'center', justifyContent: 'center' }}>
          <Feather name="x" size={18} color="#DBDFDC" />
        </Pressable>
      ) : null}
      <View style={{ position: 'absolute', bottom: 8, right: 8 }}><Chip tone="dark" label={fmtDuration(data.duration)} style={{ height: 24, justifyContent: 'center' }} /></View>
    </Thumb>
  );
  const info = (
    <View style={{ flex: horizontal ? 1 : undefined }}>
      <View style={{ padding: 16, gap: 12 }}>
        <T size={type.sheet + 2} weight="semibold" style={{ lineHeight: 24 }} numberOfLines={2}>{data.title}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.chapters, alignItems: 'center', justifyContent: 'center' }}>
            <T size={type.body} weight="bold" color={colors.primaryContent}>{channelInitial}</T>
          </View>
          <T size={type.body} weight="medium" numberOfLines={1} style={{ flexShrink: 1 }}>{data.channel || 'Unknown creator'}</T>
          {fmtViews(data.viewCount) ? <T size={type.meta} color={colors.muted} numberOfLines={1}>{`· ${fmtViews(data.viewCount)}`}</T> : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.line }}>
        <Stat label="DURATION" value={fmtDuration(data.duration)} />
        <Stat label="FORMATS" value={data.formatCount} border />
        <Stat label="CHAPTERS" value={data.chapters.count} border />
      </View>
    </View>
  );
  return (
    <Card style={{ borderRadius: sizes.radiusCard }}>
      <View style={{ flexDirection: horizontal ? 'row' : 'column' }}>{thumb}{info}</View>
      {data.chapters.count > 0 && onPreviewChapters ? (
        <Pressable accessibilityRole="button" onPress={onPreviewChapters} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line }}>
          <ChaptersBadge count={data.chapters.count} />
          <View style={{ flex: 1 }}>
            <T size={type.body} weight="medium">Chapters detected</T>
            {data.chapters.source === 'comment' ? <T size={type.meta} color={colors.muted}>Found in a video comment</T> : null}
          </View>
          <T size={type.body} color={colors.muted}>Preview</T>
          <Feather name="chevron-right" size={18} color={colors.muted} />
        </Pressable>
      ) : null}
      {children}
    </Card>
  );
}

export function QuickPick({ data, selectedId, onSelect }) {
  const { colors } = useTheme();
  const bestVideoId = data.defaults.video;
  const bestVideo = data.options.video.find((o) => o.id === bestVideoId);
  const audio = data.options.audio.find((o) => o.id === data.defaults.audio);
  const Item = ({ opt, title, icon, sub, audioTone }) => {
    const sel = selectedId === opt.id;
    const accent = audioTone ? colors.audio : colors.primary;
    return (
      <Pressable accessibilityRole="radio" accessibilityState={{ selected: sel }} onPress={() => onSelect(opt.id)}
        style={{ flex: 1, minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: sizes.radiusCard, borderWidth: 1.5, borderColor: sel ? accent : colors.line, backgroundColor: sel ? (audioTone ? colors.audioBg : colors.selectedBg) : colors.base100 }}>
        <View style={{ width: 36, height: 36, borderRadius: sizes.radiusButton, backgroundColor: sel ? accent : colors.base300, alignItems: 'center', justifyContent: 'center' }}>
          <Feather name={icon} size={18} color={sel ? colors.primaryContent : colors.text} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T size={type.option} weight="semibold" numberOfLines={1}>{title}</T>
          <T size={type.meta} color={colors.muted} numberOfLines={1}>{sub}</T>
        </View>
      </Pressable>
    );
  };
  if (!bestVideo && !audio) return null;
  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16, gap: 10, borderTopWidth: 1, borderTopColor: colors.line }}>
      <T size={type.label} weight="bold" color={colors.muted} style={{ letterSpacing: 1 }}>QUICK PICK</T>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {bestVideo ? <Item opt={bestVideo} title="Best video" icon="film" sub={`${bestVideo.label}${fmtOpt(bestVideo) ? ` · ${fmtOpt(bestVideo)}` : ''}`} /> : null}
        {audio ? <Item opt={audio} title="Audio only" icon="music" audioTone sub={`${audio.codec || audio.container}${fmtOpt(audio) ? ` · ${fmtOpt(audio)}` : ''}`} /> : null}
      </View>
    </View>
  );
}

/** Vertical timeline: fixed-width tabular timestamps, titles wrap to 2 lines, dot + connecting line. */
export function ChapterTimeline({ list }) {
  const { colors } = useTheme();
  const DOT_Y = 18;
  return (
    <View>
      {list.map((c, i) => {
        const first = i === 0; const last = i === list.length - 1;
        return (
          <View key={i} style={{ flexDirection: 'row', minHeight: 40 }}>
            <View style={{ width: 16, alignItems: 'center' }}>
              {!(first && last) ? <View style={[{ position: 'absolute', width: 2, backgroundColor: colors.line }, first ? { top: DOT_Y, bottom: 0 } : last ? { top: 0, height: DOT_Y } : { top: 0, bottom: 0 }]} /> : null}
              <View style={{ marginTop: DOT_Y - 4, width: 8, height: 8, borderRadius: 4, backgroundColor: first ? colors.chapters : colors.muted }} />
            </View>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 10, paddingLeft: 8 }}>
              <T size={type.body} weight="medium" color={first ? colors.chapters : colors.muted} style={{ width: 62, lineHeight: 20, fontVariant: ['tabular-nums'] }}>{fmtTimestamp(c.startTime)}</T>
              <T size={type.body} numberOfLines={2} style={{ flex: 1, lineHeight: 20 }}>{c.title}</T>
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function ChaptersPanel({ chapters, style, onShowAll }) {
  const { colors } = useTheme();
  const list = chapters.list;
  if (!list.length) return null;
  const shown = onShowAll ? list.slice(0, 5) : list;
  return (
    <Card style={[{ borderRadius: sizes.radiusPanel }, style]}>
      <View style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line }}>
        <View style={{ flex: 1 }}>
          <T size={type.section} weight="semibold">Chapters</T>
          {chapters.source === 'comment' ? <T size={type.meta} color={colors.muted}>Found in a video comment</T> : null}
        </View>
        <ChaptersBadge count={chapters.count ?? list.length} />
      </View>
      <View style={{ paddingHorizontal: 16, paddingVertical: 8 }}><ChapterTimeline list={shown} /></View>
      {onShowAll && list.length > shown.length ? (
        <Pressable accessibilityRole="button" onPress={onShowAll} style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: pressed ? colors.base300 : 'transparent' })}>
          <T size={type.body} weight="semibold" color={colors.primary}>{`Show all ${list.length} chapters`}</T>
          <Feather name="chevron-right" size={16} color={colors.primary} />
        </Pressable>
      ) : null}
    </Card>
  );
}

/** Bottom sheet with a real scrolling list of every chapter. */
export function ChaptersSheet({ visible, onClose, chapters }) {
  const { colors } = useTheme();
  const list = chapters?.list || [];
  const total = chapters?.count ?? list.length;
  const last = list.length ? list[list.length - 1] : null;
  const fromComment = chapters?.source === 'comment';
  return (
    <Sheet visible={visible} onClose={onClose} title="Chapters" subtitle={fromComment ? 'Found in a video comment' : 'Found in the video description'} heightPct={0.85}>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4, marginBottom: 12, flexWrap: 'wrap' }}>
        <ChaptersBadge count={total} />
        {last?.endTime ? <Chip tone="neutral" icon="clock" label={fmtTimestamp(last.endTime)} /> : null}
        <Chip tone="success" icon="check" label="Will be embedded" />
      </View>
      <View style={{ borderRadius: sizes.radiusCard, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base100, overflow: 'hidden' }}>
        {list.map((c, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: i === 0 ? colors.chaptersBg : colors.base300, alignItems: 'center', justifyContent: 'center' }}>
              <T size={12} weight="bold" color={i === 0 ? colors.chapters : colors.muted}>{i + 1}</T>
            </View>
            <T size={type.body} weight="semibold" color={colors.chapters} style={{ width: 60, fontVariant: ['tabular-nums'] }}>{fmtTimestamp(c.startTime)}</T>
            <T size={type.body} numberOfLines={2} style={{ flex: 1, lineHeight: 20 }}>{c.title}</T>
          </View>
        ))}
        {!list.length ? <T color={colors.muted} style={{ padding: 20, textAlign: 'center' }}>No chapters</T> : null}
      </View>
    </Sheet>
  );
}
