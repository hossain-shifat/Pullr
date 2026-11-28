import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../src/theme/ThemeProvider';
import { sizes, type } from '../../src/theme/tokens';
import { engine } from '../../src/engine';
import { useApp } from '../../src/state/AppContext';
import * as Clipboard from 'expo-clipboard';
import { T, Chip, Thumb, Card, Button, IconButton, ProgressBar, Divider } from '../../src/components/Ui';
import { fmtBytes, fmtDuration, fmtTimestamp, STAGE_LABEL } from '../../src/lib/format';
import { PlayerModal } from '../../src/components/PlayerModal';
import { openJobFile, shareJobFile } from '../../src/lib/fileActions';

const Row = ({ label, value }) => {
  const { colors } = useTheme();
  if (value == null || value === '') return null;
  return (
    <View style={{ flexDirection: 'row', paddingVertical: 10, gap: 12 }}>
      <T color={colors.muted} style={{ width: 120 }}>{label}</T>
      <T weight="medium" style={{ flex: 1 }} selectable>{String(value)}</T>
    </View>
  );
};

export default function Details() {
  const { id } = useLocalSearchParams();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { downloads, showToast } = useApp();
  const [job, setJob] = useState(null);
  const [err, setErr] = useState(null);
  const [play, setPlay] = useState(false);
  const live = downloads.active.find((j) => j.id === id) || downloads.completed.find((j) => j.id === id);

  const load = useCallback(async () => { try { setJob(await engine.getDownload(id)); setErr(null); } catch (e) { setErr(e.message); } }, [id]);
  useEffect(() => { load(); }, [load, live?.status]);
  useEffect(() => { if (live && job) setJob((j) => ({ ...j, ...live, chapters: { ...j.chapters, ...live.chapters, list: j.chapters?.list } })); }, [live?.progress, live?.speed]); // eslint-disable-line

  const act = async (fn) => { try { await fn(job); } catch (e) { showToast(e.message, 'error'); } };
  const ch = job?.chapters;
  const chTone = ch?.status === 'verified' ? 'success' : ch?.status === 'unverified' ? 'neutral' : ch?.status === 'failed' ? 'error' : 'neutral';
  const chText = ch?.status === 'verified' ? `Embedded & verified${ch.qtTrack ? ' (QuickTime chapter track)' : job?.container === 'MKV' ? ' (native Matroska)' : ''}`
    : ch?.status === 'unverified' ? ch.message
    : ch?.status === 'failed' ? `Not embedded: ${ch.message || 'verification failed'}`
    : ch?.status === 'pending' ? 'Will be embedded after download' : 'Source has no chapters';

  return (
    <View style={{ flex: 1, backgroundColor: colors.base100 }}>
      <View style={{ paddingTop: insets.top + 4, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, height: 56 + insets.top }}>
        <IconButton name="arrow-left" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/downloads'))} />
        <T size={type.sheet + 2} weight="semibold">Details</T>
      </View>
      {err ? <T color={colors.error} style={{ padding: 20 }}>{err}</T> : !job ? <T color={colors.muted} style={{ padding: 20 }}>Loading…</T> : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, maxWidth: 760, width: '100%', alignSelf: 'center', paddingBottom: 32 }}>
          <Card>
            <Thumb uri={job.thumbnail} width="100%" radius={0} style={{ aspectRatio: 16 / 9 }} />
            <View style={{ padding: 16, gap: 10 }}>
              <T size={type.sheet} weight="semibold" style={{ lineHeight: 24 }}>{job.title}</T>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                <Chip tone="primary" label={job.label} /><Chip label={job.container} />
                {job.status === 'completed' ? <Chip tone="success" icon="check" label="Completed" /> : <Chip tone={job.status === 'failed' ? 'error' : 'neutral'} label={STAGE_LABEL[job.status] || job.status} />}
              </View>
              {job.status !== 'completed' ? <><ProgressBar value={job.progress} color={job.status === 'failed' ? colors.error : colors.primary} /><T color={colors.muted}>{`${job.progress}%${job.error ? ` · ${job.error.message}` : ''}`}</T>{job.error?.detail ? <T size={12} color={colors.muted} selectable>{`Details: ${job.error.detail}`}</T> : null}</> : null}
            </View>
          </Card>
          {job.status === 'completed' && job.hasFile ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label="Play" icon="play" flex={1} onPress={() => setPlay(true)} />
              <Button label="Open" icon="external-link" variant="secondary" height={48} flex={1} onPress={() => act(openJobFile)} />
              <Button label="Share" icon="share-2" variant="secondary" height={48} flex={1} onPress={() => act(shareJobFile)} />
            </View>
          ) : null}
          {job.error?.log || job.error?.detail ? (
            <Card padded style={{ gap: 10, borderColor: colors.error }}>
              <T size={type.option} weight="semibold">Diagnostics</T>
              <T size={type.meta} color={colors.muted} selectable style={{ lineHeight: 18 }}>{[job.error.detail, job.error.log].filter(Boolean).join('\n\n')}</T>
              <Button label="Copy log" icon="copy" variant="secondary" onPress={async () => { await Clipboard.setStringAsync([job.error.detail, job.error.log].filter(Boolean).join('\n\n')); showToast('Log copied', 'success'); }} />
            </Card>
          ) : null}
          {job.fileMissing ? <Card padded style={{ borderColor: colors.warning }}><T color={colors.warning} weight="semibold">The file is missing from your device storage.</T></Card> : null}
          <Card padded>
            <Row label="Source" value={job.platform} />
            <Row label="Channel" value={job.channel} />
            <Row label="Source URL" value={job.url} />
            <Row label="Quality" value={job.label} />
            <Row label="Format" value={job.container} />
            <Row label="Video codec" value={job.media?.videoCodec || job.vcodec} />
            <Row label="Audio codec" value={job.media?.audioCodec || job.acodec} />
            <Row label="File size" value={job.fileSize ? fmtBytes(job.fileSize) : job.estSize ? `~${fmtBytes(job.estSize)} (estimated)` : 'Unavailable'} />
            <Row label="Duration" value={job.duration ? fmtDuration(job.duration) : null} />
            <Row label="Downloaded" value={job.completedAt ? new Date(job.completedAt).toLocaleString() : null} />
            <Row label="Status" value={STAGE_LABEL[job.status] || job.status} />
            {job.status === 'completed' ? <Row label="Location" value={job.kind === 'video' ? 'Movies/Pullr (device storage)' : 'Music/Pullr (device storage)'} /> : null}
            {job.kind === 'video' ? <Row label="Chapters" value={ch?.count || 0} /> : null}
          </Card>
          {job.kind === 'video' ? (
            <Card>
              <View style={{ padding: 16, gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <T size={type.section} weight="semibold" style={{ flex: 1 }}>Chapters</T>
                  <Chip tone="chapters" icon="bookmark" label={String(ch?.count || 0)} />
                </View>
                <Chip tone={chTone} label={chText} style={{ alignSelf: 'flex-start', height: 'auto', paddingVertical: 4 }} />
              </View>
              {ch?.list?.length ? <><Divider /><View style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
                {ch.list.map((c, i) => (
                  <View key={i} style={{ flexDirection: 'row', gap: 12, minHeight: 40, paddingVertical: 10, alignItems: 'flex-start', borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
                    <T size={type.body} weight="medium" color={colors.muted} style={{ width: 62, lineHeight: 20, fontVariant: ['tabular-nums'] }}>{fmtTimestamp(c.startTime)}</T>
                    <T size={type.body} numberOfLines={2} style={{ flex: 1, lineHeight: 20 }}>{c.title}</T>
                  </View>))}
              </View></> : null}
            </Card>
          ) : null}
        </ScrollView>
      )}
      <PlayerModal job={play ? job : null} onClose={() => setPlay(false)} />
    </View>
  );
}
