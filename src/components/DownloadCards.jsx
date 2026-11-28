import React from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { sizes, type } from '../theme/tokens';
import { fmtBytes, fmtDuration, fmtEta, fmtRelativeDay, fmtSpeed, STAGE_LABEL } from '../lib/format';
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

/** Active card: 96px tall, 4px margin, 8px padding, radius 6, 80px preview, 44px menu. */
export function ActiveCard({ job, onMenu, onRetry, onPress }) {
  const { colors } = useTheme();
  const failed = job.status === 'failed';
  const paused = job.status === 'paused';
  const sizeTxt = job.total ? `${fmtBytes(job.downloaded) ? fmtBytes(job.downloaded).replace(/ (MB|GB|KB)$/, '') : '0'} / ${fmtBytes(job.total)}` : job.downloaded ? fmtBytes(job.downloaded) : '';
  const speed = job.status === 'downloading' ? fmtSpeed(job.speed) : null;
  const stage = failed ? 'Failed' : paused ? 'Paused' : job.status === 'downloading' ? (speed || (job.progress > 0 ? 'Downloading' : 'Connecting…')) : STAGE_LABEL[job.status];
  const barColor = failed ? colors.error : colors.primary;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ height: sizes.downloadCardH, margin: sizes.cardMargin, padding: sizes.cardPad, flexDirection: 'row', alignItems: 'center', gap: sizes.cardGap, borderRadius: sizes.radiusCard, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base200 }}>
      <PreviewWithChip job={job} />
      <View style={{ flex: 1, gap: 6 }}>
        <T size={type.option + 1} weight="semibold" numberOfLines={failed ? 1 : 2} style={{ lineHeight: 21 }}>{job.title}</T>
        {failed && job.error?.message ? <T size={type.meta} color={colors.error} numberOfLines={1}>{job.error.message}</T> : null}
        <ProgressBar value={job.progress} color={barColor} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <T size={type.body} weight="bold" color={colors.muted}>{`${job.progress}%`}</T>
          {failed ? (
            <Pressable onPress={onRetry} hitSlop={8} accessibilityRole="button"><T size={type.body} weight="semibold" color={colors.error}>Failed · Retry</T></Pressable>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
              {speed ? <Feather name="arrow-down" size={13} color={colors.primary} /> : null}
              <T size={type.body} weight={speed ? 'semibold' : 'regular'} color={speed ? colors.primary : colors.muted} numberOfLines={1} style={{ flexShrink: 1 }}>{stage}{job.status === 'downloading' && fmtEta(job.eta) ? ` · ${fmtEta(job.eta)}` : ''}</T>
            </View>
          )}
          <T size={type.body} color={colors.muted} numberOfLines={1}>{sizeTxt}</T>
        </View>
      </View>
      <MenuButton onPress={onMenu} />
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
      <View style={{ flex: 1, gap: 6 }}>
        <T size={type.option + 1} weight="semibold" numberOfLines={1}>{job.title}</T>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          <Chip tone="primary" label={job.label} style={{ height: 24, justifyContent: 'center' }} />
          <Chip tone="neutral" label={job.container} style={{ height: 24, justifyContent: 'center' }} />
          {job.fileSize ? <Chip tone="neutral" label={fmtBytes(job.fileSize)} style={{ height: 24, justifyContent: 'center' }} /> : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {job.fileMissing ? <Chip tone="error" icon="alert-triangle" label="File missing" style={{ height: 24, justifyContent: 'center' }} /> : (
            <Chip tone="neutral" icon="clock" label={fmtDuration(job.duration)} style={{ height: 24, justifyContent: 'center' }} />
          )}
          <T size={type.body} color={colors.muted}>{fmtRelativeDay(job.completedAt)}</T>
        </View>
      </View>
      <MenuButton onPress={onMenu} />
    </Pressable>
  );
}
