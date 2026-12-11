import { FadeIn } from '../lib/motion';
import React from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { sizes, type } from '../theme/tokens';
import { fmtBytes, fmtDuration, fmtEta, fmtRelativeDay, fmtSpeed, STAGE_LABEL, fmtPair, jobRes } from '../lib/format';
import { T, Chip, Thumb, ProgressBar } from './Ui';

const CARD_H = sizes.downloadCardH; // fixed: cards never grow
const THUMB_W = 72;
const NUM = { fontVariant: ['tabular-nums'] };

const cardStyle = (colors, border) => ({
  height: CARD_H + 2, margin: sizes.cardMargin, padding: sizes.cardPad, flexDirection: 'row', alignItems: 'center', gap: 10,
  borderRadius: 16, borderWidth: 1, borderColor: border || colors.line, backgroundColor: colors.base200, boxShadow: colors.raised,
});
const Row = ({ children }) => <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>{children}</View>;
const Meta = ({ children, color, style }) => {
  const { colors } = useTheme();
  return <T size={type.label} weight="medium" color={color || colors.muted} numberOfLines={1} style={[NUM, style]}>{children}</T>;
};
const smallBtn = (colors, pressed) => ({ width: 32, height: 32, borderRadius: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base200, boxShadow: pressed ? colors.inset : colors.raised, alignItems: 'center', justifyContent: 'center' });

const MenuButton = ({ onPress }) => {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="More actions" onPress={onPress} hitSlop={8} style={({ pressed }) => smallBtn(colors, pressed)}>
      <Feather name="more-vertical" size={16} color={colors.text} />
    </Pressable>
  );
};

/** Compact action button on active cards: pause / resume / retry (no 3-dot; long-press opens the menu). */
function ActionButton({ job, onPress }) {
  const { colors } = useTheme();
  const st = job.status;
  const icon = ['queued', 'preparing', 'downloading'].includes(st) ? 'pause' : st === 'paused' ? 'play' : ['failed', 'cancelled'].includes(st) ? 'refresh-cw' : null;
  const label = icon === 'pause' ? 'Pause' : icon === 'play' ? 'Resume' : 'Retry';
  const tone = st === 'failed' ? colors.error : colors.primary;
  if (!icon) return <View style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator size="small" color={colors.muted} /></View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={({ pressed }) => smallBtn(colors, pressed)}>
      <Feather name={icon} size={16} color={tone} />
    </Pressable>
  );
}

export function ActiveCard({ job, onMenu, onAction, onPress }) {
  const { colors } = useTheme();
  const failed = job.status === 'failed' || job.status === 'cancelled';
  const paused = job.status === 'paused';
  const downloading = job.status === 'downloading';
  const speed = downloading ? fmtSpeed(job.speed) : null;
  // Total = the real size once known; until then the same size the quality sheet showed (with its "~" when it was an estimate).
  const sizeTxt = (job.total ? fmtPair(job.downloaded, job.total) : job.estSize ? `${fmtPair(job.downloaded, job.estSize)}`.replace(' / ', job.estExact ? ' / ' : ' / ~') : fmtPair(job.downloaded, null)) || '—';
  const eta = downloading ? (fmtEta(job.eta) || (job.progress > 0 ? 'Calculating time…' : null)) : null;
  const stage = job.status === 'failed' ? 'Failed' : job.status === 'cancelled' ? 'Cancelled' : paused ? 'Paused' : downloading ? (speed || (job.progress > 0 ? 'Downloading' : 'Connecting…')) : STAGE_LABEL[job.status];
  const barColor = job.status === 'failed' ? colors.error : paused ? colors.muted : colors.primary;
  const bad = job.status === 'failed';
  // Speed lives on the size row only. The last row is time left (or the state), never the speed again.
  const detail = bad ? (job.error?.message || 'Failed') : paused ? 'Paused' : downloading ? (eta || 'Connecting…') : (STAGE_LABEL[job.status] || stage);
  return (
    <FadeIn><Pressable onPress={onPress} onLongPress={onMenu} delayLongPress={350} accessibilityRole="button" accessibilityHint="Long press for more actions"
      style={cardStyle(colors, bad ? colors.error : null)}>
      <Thumb uri={job.thumbnail} width={THUMB_W} height={80} radius={10}>
        <View style={{ position: 'absolute', left: 4, bottom: 4 }}><Chip tone="dark" label={job.container} style={{ minHeight: 18, paddingHorizontal: 5 }} /></View>
      </Thumb>
      <View style={{ flex: 1, gap: 4 }}>
        <Row>
          <T size={13} weight="semibold" numberOfLines={1} style={{ flex: 1 }}>{job.title}</T>
          <Meta color={barColor}>{`${job.progress}%`}</Meta>
        </Row>
        <Row>
          <Meta style={{ flexShrink: 1 }}>{sizeTxt}</Meta>
          {speed ? <Meta color={colors.primary}>{speed}</Meta> : null}
        </Row>
        <ProgressBar value={job.progress} color={barColor} height={6} />
        <Meta color={bad ? colors.error : paused ? colors.warning : null}>{detail}</Meta>
      </View>
      <ActionButton job={job} onPress={onAction} />
    </Pressable></FadeIn>
  );
}

export function DoneCard({ job, onMenu, onPress }) {
  const { colors } = useTheme();
  const audio = job.kind === 'audio';
  const chip = { minHeight: 20, paddingHorizontal: 6 };
  return (
    <FadeIn><Pressable onPress={onPress} accessibilityRole="button" style={cardStyle(colors, job.fileMissing ? colors.warning : null)}>
      <Thumb uri={job.thumbnail} width={THUMB_W} height={80} radius={10}>
        {audio ? <View style={{ position: 'absolute', right: 4, bottom: 4 }}><Feather name="music" size={14} color={colors.audio} /></View> : null}
      </Thumb>
      <View style={{ flex: 1, gap: 6 }}>
        <T size={13} weight="semibold" numberOfLines={1}>{job.displayName ? job.displayName.replace(/\.[A-Za-z0-9]{2,4}$/, '') : job.title}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, overflow: 'hidden' }}>
          <Chip tone={audio ? 'audio' : 'primary'} label={audio ? job.container || 'Audio' : jobRes(job) || job.container} style={chip} />
          {job.fileSize ? <Chip label={fmtBytes(job.fileSize)} style={chip} /> : null}
          {job.duration ? <Chip label={fmtDuration(job.duration)} style={chip} /> : null}
          {job.chapters?.count > 0 ? <Chip tone="chapters" icon="bookmark" label={String(job.chapters.count)} style={chip} /> : null}
        </View>
        <Meta color={job.fileMissing ? colors.warning : null}>{job.fileMissing ? 'File missing' : fmtRelativeDay(job.completedAt)}</Meta>
      </View>
      <MenuButton onPress={onMenu} />
    </Pressable></FadeIn>
  );
}
