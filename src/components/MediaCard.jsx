import React from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { sizes, type } from '../theme/tokens';
import { fmtDuration, fmtViews, fmtTimestamp, fmtEst } from '../lib/format';
import { T, Chip, Thumb, Card, ChaptersBadge } from './Ui';

export function SourceRow({ media, onClear, status, newLinkLabel }) {
  const { colors } = useTheme();
  const platform = media.data?.platform;
  const ready = status === 'ready';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: sizes.radiusCard, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base200 }}>
      <View style={{ width: 48, height: 48, borderRadius: sizes.radiusButton, backgroundColor: colors.base300, alignItems: 'center', justifyContent: 'center' }}>
        <Feather name="play" size={18} color={platform === 'YouTube' ? colors.error : colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <T size={type.body} color={colors.muted} numberOfLines={1}>{`${platform || 'Link'} · ${media.source === 'share' ? 'shared link' : media.source === 'clipboard' ? 'from clipboard' : 'link'}`}</T>
        <T size={16} weight="semibold" numberOfLines={1}>{media.url}</T>
      </View>
      {ready ? <Chip tone="success" icon="check" label={newLinkLabel ? 'Analyzed' : 'Ready'} style={{ height: 28, justifyContent: 'center' }} /> : null}
      {newLinkLabel ? (
        <Pressable accessibilityRole="button" onPress={onClear} style={{ height: 40, paddingHorizontal: 16, borderRadius: sizes.radiusButton, backgroundColor: colors.base300, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' }}>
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
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 12, borderLeftWidth: border ? 1 : 0, borderLeftColor: colors.line }}>
      <T size={type.label + 1} weight="semibold" color={colors.muted} style={{ letterSpacing: 1 }}>{label}</T>
      <T size={type.sheet + 2} weight="bold">{value}</T>
    </View>
  );
}

export function MediaCard({ data, horizontal, children, onPreviewChapters }) {
  const { colors } = useTheme();
  const channelInitial = (data.channel || '?')[0].toUpperCase();
  const thumb = (
    <Thumb uri={data.thumbnail} width={horizontal ? '42%' : '100%'} height={horizontal ? undefined : undefined} radius={0} style={horizontal ? { aspectRatio: undefined, alignSelf: 'stretch', minHeight: 190 } : { aspectRatio: 16 / 9 }}>
      <View style={{ position: 'absolute', top: 12, left: 12 }}><Chip tone="dark" label={data.platform} style={{ height: 28, justifyContent: 'center' }} /></View>
      <View style={{ position: 'absolute', bottom: 12, right: 12 }}><Chip tone="dark" label={fmtDuration(data.duration)} style={{ height: 28, justifyContent: 'center' }} /></View>
    </Thumb>
  );
  const info = (
    <View style={{ flex: horizontal ? 1 : undefined }}>
      <View style={{ padding: 16, gap: 12 }}>
        <T size={type.sheet + 4} weight="semibold" style={{ lineHeight: 28 }} numberOfLines={3}>{data.title}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: colors.chapters, alignItems: 'center', justifyContent: 'center' }}>
            <T size={15} weight="bold" color={colors.primaryContent}>{channelInitial}</T>
          </View>
          <T size={15} weight="medium" numberOfLines={1} style={{ flexShrink: 1 }}>{data.channel || 'Unknown creator'}</T>
          {fmtViews(data.viewCount) ? <T size={type.body} color={colors.muted}>{`· ${fmtViews(data.viewCount)}`}</T> : null}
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
        <Pressable accessibilityRole="button" onPress={onPreviewChapters} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderTopWidth: 1, borderTopColor: colors.line }}>
          <ChaptersBadge count={data.chapters.count} />
          <T size={15} weight="medium" style={{ flex: 1 }}>Chapters detected</T>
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
        style={{ flex: 1, minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: sizes.radiusCard, borderWidth: sel ? 2 : 1, borderColor: sel ? accent : colors.line, backgroundColor: sel ? (audioTone ? colors.audioBg : colors.selectedBg) : colors.base200 }}>
        <View style={{ width: 44, height: 44, borderRadius: sizes.radiusButton, backgroundColor: sel ? accent : colors.base300, alignItems: 'center', justifyContent: 'center' }}>
          <Feather name={icon} size={22} color={sel ? colors.primaryContent : colors.text} />
        </View>
        <View style={{ flex: 1 }}>
          <T size={17} weight="semibold">{title}</T>
          <T size={type.body} color={colors.muted}>{sub}</T>
        </View>
      </Pressable>
    );
  };
  if (!bestVideo && !audio) return null;
  return (
    <View style={{ padding: 16, paddingTop: 12, gap: 10 }}>
      <T size={type.label + 2} weight="bold" color={colors.muted} style={{ letterSpacing: 1.2 }}>QUICK PICK</T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {bestVideo ? <Item opt={bestVideo} title="Best video" icon="film" sub={`${bestVideo.label}${fmtEst(bestVideo.size) ? ` · ${fmtEst(bestVideo.size)}` : ''}`} /> : null}
        {audio ? <Item opt={audio} title="Audio only" icon="music" audioTone sub={`${audio.codec || audio.container}${fmtEst(audio.size) ? ` · ${fmtEst(audio.size)}` : ''}`} /> : null}
      </View>
    </View>
  );
}

export function ChaptersPanel({ chapters, style, all }) {
  const { colors } = useTheme();
  const list = chapters.list;
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, 5);
  return (
    <Card style={[{ borderRadius: sizes.radiusPanel }, style]}>
      <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.line }}>
        <T size={type.section + 2} weight="semibold">Chapters</T>
        <ChaptersBadge count={chapters.count ?? list.length} />
      </View>
      <View style={{ padding: 16, gap: 0 }}>
        {shown.map((c, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', height: 34, gap: 12 }}>
            <View style={{ width: 10, alignItems: 'center' }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: i === 0 ? colors.chapters : colors.muted }} />
            </View>
            <T size={type.body} color={colors.muted} style={{ width: 44 }}>{fmtTimestamp(c.startTime)}</T>
            <T size={15} numberOfLines={1} style={{ flex: 1 }}>{c.title}</T>
          </View>
        ))}
        {list.length > shown.length ? <T size={type.meta + 1} color={colors.muted} style={{ marginTop: 8 }}>{`+ ${list.length - shown.length} more · embedded in video downloads only`}</T> : null}
      </View>
    </Card>
  );
}
