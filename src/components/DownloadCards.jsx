import React from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { sizes, type } from '../theme/tokens';
import { fmtRes, fmtBytes, fmtDuration, fmtEta, fmtRelativeDay, fmtSpeed, STAGE_LABEL, fmtPair } from '../lib/format';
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

/** Square action button on active cards: pause / resume / retry. */
function ActionButton({ job, onPress }) {
  const { colors } = useTheme();
  const st = job.status;
  const icon = ['queued', 'preparing', 'downloading'].includes(st) ? 'pause' : st === 'paused' ? 'play' : ['failed', 'cancelled'].includes(st) ? 'refresh-cw' : null;
  const label = icon === 'pause' ? 'Pause' : icon === 'play' ? 'Resume' : 'Retry';
  if (!icon) return <View style={{ width: 52, height: 52, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator size="small" color={colors.muted} /></View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4}
      style={({ pressed }) => ({ width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.line : colors.base300 })}>
      <Feather name={icon} size={22} color={st === 'failed' ? colors.error : colors.text} />
    </Pressable>
  );
}

const THUMB_W = 116;

/** Active card (design): thumb with quality chip, title, bar, "64%  ↓ speed", "1.6 of 2.4 GB · 1 min left", square pause. */
export function ActiveCard({ job, onMenu, onAction, onPress }) {
  const { colors } = useTheme();
  const failed = job.status === 'failed' || job.status === 'cancelled';
  const paused = job.status === 'paused';
  const downloading = job.status === 'downloading';
  const speed = downloading ? fmtSpeed(job.speed) : null;
  const pair = fmtPair(job.downloaded, job.total);
  const sizeTxt = pair ? pair.replace(' / ', ' of ') : null;
  const eta = downloading ? fmtEta(job.eta) : null;
  const stage = failed ? (job.status === 'failed' ? 'Failed' : 'Cancelled') : paused ? 'Paused' : downloading ? (speed || (job.progress > 0 ? 'Downloading' : 'Connecting…')) : STAGE_LABEL[job.status];
  const lineTail = paused ? 'Paused' : eta;
  const barColor = job.status === 'failed' ? colors.error : paused ? colors.muted : colors.primary;
  return (
    <Pressable onPress={onPress} onLongPress={onMenu} delayLongPress={350} accessibilityRole="button" accessibilityHint="Long press for more actions"
      style={{ margin: 6, marginHorizontal: 12, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: sizes.radiusCard, borderWidth: 1, borderColor: job.status === 'failed' ? colors.error : colors.line, backgroundColor: colors.base200 }}>
      <Thumb uri={job.thumbnail} width={THUMB_W} height={80} radius={12}>
        <View style={{ position: 'absolute', left: 6, bottom: 6 }}><Chip tone="dark" label={fmtRes(job.media?.width, job.media?.height) || job.label} style={{ height: 22, justifyContent: 'center', paddingHorizontal: 7 }} /></View>
      </Thumb>
      <View style={{ flex: 1, gap: 6 }}>
        <T size={type.option + 1} weight="display" numberOfLines={1}>{job.title}</T>
        {failed && job.error?.message ? <T size={type.meta} color={colors.error} numberOfLines={1}>{job.error.message}</T> : null}
        <ProgressBar value={job.progress} color={barColor} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <T size={type.option} weight="display">{`${job.progress}%`}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 }}>
            {speed ? <Feather name="arrow-down" size={13} color={colors.primary} /> : null}
            <T size={type.body} weight="semibold" color={speed ? colors.primary : failed ? colors.error : colors.muted} numberOfLines={1}>{stage}</T>
          </View>
        </View>
        <T size={type.meta + 1} color={colors.muted} numberOfLines={1}>{[sizeTxt, lineTail].filter(Boolean).join(' · ') || '—'}</T>
      </View>
      <ActionButton job={job} onPress={onAction} />
    </Pressable>
  );
}

/** Done card (design): big thumb with duration chip, 2-line title, green quality chip + size chip, day, 3-dot. */
export function DoneCard({ job, onMenu, onPress }) {
  const { colors } = useTheme();
  const audio = job.kind === 'audio';
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ margin: 6, marginHorizontal: 12, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: sizes.radiusCard, borderWidth: 1, borderColor: job.fileMissing ? colors.warning : colors.line, backgroundColor: colors.base200 }}>
      <Thumb uri={job.thumbnail} width={THUMB_W + 8} height={94} radius={12}>
        {audio ? <View style={{ position: 'absolute', left: 6, top: 6 }}><Feather name="music" size={16} color={colors.audio} /></View> : null}
        {job.duration ? <View style={{ position: 'absolute', right: 6, bottom: 6 }}><Chip tone="dark" label={fmtDuration(job.duration)} style={{ height: 22, justifyContent: 'center', paddingHorizontal: 7 }} /></View> : null}
      </Thumb>
      <View style={{ flex: 1, gap: 8 }}>
        <T size={type.option + 1} weight="display" numberOfLines={2} style={{ lineHeight: 22 }}>{job.displayName ? job.displayName.replace(/\.[A-Za-z0-9]{2,4}$/, '') : job.title}</T>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Chip tone="primary" label={audio ? (job.container || 'Audio') : fmtRes(job.media?.width, job.media?.height) || job.label} style={{ height: 30, paddingHorizontal: 12, justifyContent: 'center' }} />
          {job.fileSize ? <Chip tone="neutral" label={fmtBytes(job.fileSize)} style={{ height: 30, paddingHorizontal: 12, justifyContent: 'center' }} /> : null}
          {job.fileMissing ? <Chip tone="error" icon="alert-triangle" label="File missing" style={{ height: 30, justifyContent: 'center' }} /> : null}
        </View>
        <T size={type.body} color={colors.muted}>{fmtRelativeDay(job.completedAt)}</T>
      </View>
      <MenuButton onPress={onMenu} />
    </Pressable>
  );
}
