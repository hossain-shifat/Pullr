import React from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { sizes, type } from '../theme/tokens';
import { fmtBytes, fmtDuration, fmtEta, fmtRelativeDay, fmtSpeed, STAGE_LABEL, fmtPair, jobRes } from '../lib/format';
import { T, Chip, Thumb, ProgressBar } from './Ui';

const MenuButton = ({ onPress }) => {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="More actions" onPress={onPress} hitSlop={6} style={{ width: sizes.menuW, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' }}>
      <Feather name="more-vertical" size={22} color={colors.text} />
    </Pressable>
  );
};

function PreviewWithChip({ job }) {
  return (
    <Thumb uri={job.thumbnail} width={sizes.preview} height={sizes.preview} radius={sizes.radiusChip}>
      <View style={{ position: 'absolute', left: 4, bottom: 4 }}><Chip tone="dark" label={job.container} style={{ height: 20, justifyContent: 'center', paddingHorizontal: 6 }} /></View>
    </Thumb>
  );
}

/** Round action button on active cards: pause / resume / retry (no 3-dot; long-press opens the menu). */
function ActionButton({ job, onPress }) {
  const { colors } = useTheme();
  const st = job.status;
  const icon = ['queued', 'preparing', 'downloading'].includes(st) ? 'pause' : st === 'paused' ? 'play' : ['failed', 'cancelled'].includes(st) ? 'refresh-cw' : null;
  const label = icon === 'pause' ? 'Pause' : icon === 'play' ? 'Resume' : 'Retry';
  const tone = st === 'failed' ? colors.error : colors.primary;
  if (!icon) return <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator size="small" color={colors.muted} /></View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.base300 : colors.base100, borderWidth: 1.5, borderColor: tone })}>
      <Feather name={icon} size={18} color={tone} />
    </Pressable>
  );
}

/** Active card: preview + title + progress, two tidy meta rows (percent | speed, size | ETA), round action button. Long-press = menu. */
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
  return (
    <Pressable onPress={onPress} onLongPress={onMenu} delayLongPress={350} accessibilityRole="button" accessibilityHint="Long press for more actions"
      style={{ minHeight: sizes.downloadCardH, margin: sizes.cardMargin, padding: sizes.cardPad, flexDirection: 'row', alignItems: 'center', gap: sizes.cardGap, borderRadius: sizes.radiusCard, borderWidth: 1, borderColor: job.status === 'failed' ? colors.error : colors.line, backgroundColor: colors.base200 }}>
      <PreviewWithChip job={job} />
      <View style={{ flex: 1, gap: 5 }}>
        <T size={type.option} weight="semibold" numberOfLines={1}>{job.title}</T>
        {job.status === 'failed' && job.error?.message ? <T size={type.meta} color={colors.error} numberOfLines={1}>{job.error.message}</T> : null}
        <ProgressBar value={job.progress} color={barColor} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <T size={type.body} weight="bold">{`${job.progress}%`}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
            {speed ? <Feather name="arrow-down" size={13} color={colors.primary} /> : null}
            <T size={type.body} weight={speed ? 'semibold' : 'regular'} color={speed ? colors.primary : job.status === 'failed' ? colors.error : colors.muted} numberOfLines={1}>{stage}</T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <T size={type.meta} color={colors.muted} numberOfLines={1} style={{ flexShrink: 1 }}>{sizeTxt}</T>
          {eta ? <T size={type.meta} weight="semibold" color={colors.muted}>{eta}</T> : null}
        </View>
      </View>
      <ActionButton job={job} onPress={onAction} />
    </Pressable>
  );
}

export function DoneCard({ job, onMenu, onPress }) {
  const { colors } = useTheme();
  const audio = job.kind === 'audio';
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ minHeight: sizes.downloadCardH, margin: sizes.cardMargin, padding: sizes.cardPad, flexDirection: 'row', alignItems: 'center', gap: sizes.cardGap, borderRadius: sizes.radiusCard, borderWidth: 1, borderColor: job.fileMissing ? colors.warning : colors.line, backgroundColor: colors.base200 }}>
      <Thumb uri={job.thumbnail} width={sizes.preview} height={sizes.preview} radius={sizes.radiusChip}>
        {audio ? <View style={{ position: 'absolute', right: 4, bottom: 4 }}><Feather name="music" size={14} color={colors.audio} /></View> : null}
      </Thumb>
      <View style={{ flex: 1, gap: 5 }}>
        <T size={type.option} weight="semibold" numberOfLines={2} style={{ lineHeight: 20 }}>{job.displayName ? job.displayName.replace(/\.[A-Za-z0-9]{2,4}$/, '') : job.title}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {audio ? <Chip tone="audio" label={job.container || 'Audio'} style={{ height: 24, justifyContent: 'center' }} /> : <Chip tone="primary" label={jobRes(job)} style={{ height: 24, justifyContent: 'center' }} />}
          {job.fileSize ? <Chip tone="neutral" label={fmtBytes(job.fileSize)} style={{ height: 24, justifyContent: 'center' }} /> : null}
          {job.fileMissing ? <Chip tone="error" icon="alert-triangle" label="Missing" style={{ height: 24, justifyContent: 'center' }} /> : job.duration ? <Chip tone="neutral" icon="clock" label={fmtDuration(job.duration)} style={{ height: 24, justifyContent: 'center' }} /> : null}
        </View>
        <T size={type.meta} color={colors.muted}>{fmtRelativeDay(job.completedAt)}</T>
      </View>
      <MenuButton onPress={onMenu} />
    </Pressable>
  );
}
