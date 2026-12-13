import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Scroll as ScrollView } from '../../src/lib/motion';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { useTheme } from '../../src/theme/ThemeProvider';
import { sizes, type } from '../../src/theme/tokens';
import { engine } from '../../src/engine';
import { useApp } from '../../src/state/AppContext';
import { T, Chip, Thumb, Card, Button, IconButton, ProgressBar, SquareBtn } from '../../src/components/Ui';
import { jobRes, fmtBytes, fmtDone, fmtDuration, fmtEta, fmtSpeed, STAGE_LABEL } from '../../src/lib/format';
import { PlayerModal } from '../../src/components/PlayerModal';
import { ChapterTimeline, ChaptersSheet } from '../../src/components/MediaCard';
import { openJobFile, shareJobFile } from '../../src/lib/fileActions';

const LIVE = ['queued', 'preparing', 'downloading', 'merging', 'embedding', 'verifying'];

function Section({ title, children, right }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 }}>
        <T size={type.label} weight="bold" color={colors.muted} style={{ letterSpacing: 1.2 }}>{String(title).toUpperCase()}</T>
        {right}
      </View>
      {children}
    </View>
  );
}

const well = (colors, size) => ({ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.well, boxShadow: colors.inset, alignItems: 'center', justifyContent: 'center' });

/** Label / value line inside a grouped card: icon in an inset well, fixed label column, value right-aligned. */
function Line({ icon, label, value, last, selectable, onCopy }) {
  const { colors } = useTheme();
  if (value == null || value === '') return null;
  return (
    <View style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.line }}>
      <View style={well(colors, 30)}><Feather name={icon} size={14} color={colors.muted} /></View>
      <T size={type.body} color={colors.muted} style={{ width: 92, marginLeft: 12 }}>{label}</T>
      <T size={type.body} weight="medium" selectable={selectable} numberOfLines={onCopy ? 2 : 1} style={{ flex: 1, textAlign: 'right', marginLeft: 8 }}>{String(value)}</T>
      {onCopy ? <IconButton name="copy" size={16} label={`Copy ${label}`} onPress={onCopy} style={{ width: 32, height: 32, marginLeft: 6 }} /> : null}
    </View>
  );
}

/** Neumorphic stat tile: raised card, icon in an inset well, big value, small sub line. All tiles share one height so rows line up. */
function Stat({ icon, label, value, sub, tone }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, minHeight: 100, justifyContent: 'center', gap: 4, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base200, boxShadow: colors.raised }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={well(colors, 24)}><Feather name={icon} size={12} color={tone || colors.muted} /></View>
        <T size={type.label} weight="semibold" color={colors.muted} numberOfLines={1} style={{ letterSpacing: 0.8, flexShrink: 1 }}>{label}</T>
      </View>
      <T size={19} weight="display" numberOfLines={1} adjustsFontSizeToFit style={{ fontVariant: ['tabular-nums'], lineHeight: 26, marginTop: 4 }}>{value}</T>
      <T size={type.meta} color={colors.muted} numberOfLines={1} style={{ minHeight: 16 }}>{sub || ' '}</T>
    </View>
  );
}

export default function Details() {
  const { id } = useLocalSearchParams();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { downloads, showToast, jobAction } = useApp();
  const [job, setJob] = useState(null);
  const [err, setErr] = useState(null);
  const [play, setPlay] = useState(false);
  const [allCh, setAllCh] = useState(false);
  const live = downloads.active.find((j) => j.id === id) || downloads.completed.find((j) => j.id === id);

  const load = useCallback(async () => { try { setJob(await engine.getDownload(id)); setErr(null); } catch (e) { setErr(e.message); } }, [id]);
  useEffect(() => { load(); }, [load, live?.status]);
  useEffect(() => { if (live && job) setJob((j) => ({ ...j, ...live, chapters: { ...j.chapters, ...live.chapters, list: j.chapters?.list } })); }, [live?.progress, live?.speed, live?.downloaded, live?.total, live?.eta]); // eslint-disable-line

  const act = async (fn) => { try { await fn(job); } catch (e) { showToast(e.message, 'error'); } };
  const copy = async (text, what) => { try { await Clipboard.setStringAsync(text); showToast(`${what} copied`, 'success'); } catch { /* ignore */ } };
  const ch = job?.chapters;
  const chTone = ch?.status === 'verified' ? 'success' : ch?.status === 'failed' ? 'error' : 'neutral';
  const chText = ch?.status === 'verified' ? `Embedded & verified${ch.qtTrack ? ' (QuickTime chapter track)' : job?.container === 'MKV' ? ' (native Matroska)' : ''}`
    : ch?.status === 'unverified' ? ch.message
    : ch?.status === 'failed' ? `Not embedded: ${ch.message || 'verification failed'}`
    : ch?.status === 'pending' ? 'Will be embedded after download' : 'Source has no chapters';

  const status = job?.status;
  const done = status === 'completed';
  const busy = ['queued', 'preparing', 'downloading'].includes(status);
  const failed = status === 'failed' || status === 'cancelled';
  const isLive = LIVE.includes(status) || status === 'paused';
  const speed = status === 'downloading' ? fmtSpeed(job?.speed) : null;
  const totalKnown = job?.total > 0;
  const tot = totalKnown ? job.total : job?.estSize || null;
  const left = tot ? Math.max(0, tot - (job?.downloaded || 0)) : null;
  const eta = status === 'downloading' ? fmtEta(job?.eta) : null;
  const tone = status === 'failed' ? colors.error : status === 'paused' ? colors.muted : colors.primary;

  return (
    <View style={{ flex: 1, backgroundColor: colors.base100 }}>
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 16, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <SquareBtn name="chevron-left" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/downloads'))} />
        <T size={type.page} weight="display" style={{ flex: 1 }}>Details</T>
      </View>
      {err ? <T color={colors.error} style={{ padding: 20 }}>{err}</T> : !job ? <T color={colors.muted} style={{ padding: 20 }}>Loading…</T> : (
        <ScrollView dock contentContainerStyle={{ padding: 16, gap: 24, maxWidth: 760, width: '100%', alignSelf: 'center', paddingBottom: 130 + insets.bottom }}>
          {/* hero */}
          <Card>
            <Thumb uri={job.thumbnail} width="100%" radius={0} style={{ aspectRatio: 16 / 9 }}>
              <View style={{ position: 'absolute', top: 8, left: 8, flexDirection: 'row', gap: 6 }}>
                <Chip tone="dark" label={job.container} style={{ height: 24, justifyContent: 'center' }} />
                <Chip tone="dark" label={jobRes(job) || job.label} style={{ height: 24, justifyContent: 'center' }} />
              </View>
              {done && job.hasFile ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}><Feather name="play" size={24} color={colors.primaryContent} /></View></View> : null}
              {job.duration ? <View style={{ position: 'absolute', bottom: 8, right: 8 }}><Chip tone="dark" label={fmtDuration(job.duration)} style={{ height: 24, justifyContent: 'center' }} /></View> : null}
            </Thumb>
            <View style={{ padding: 16, gap: 6 }}>
              <T size={type.sheet + 2} weight="display" style={{ lineHeight: 26 }}>{job.title}</T>
              <T size={type.body} color={colors.muted} numberOfLines={1}>{[job.channel, job.platform].filter(Boolean).join(' · ')}</T>
            </View>
          </Card>

          {/* live status */}
          {!done ? (
            <Card style={{ borderColor: status === 'failed' ? colors.error : colors.line }}>
              <View style={{ padding: 16, gap: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                  <T size={32} weight="bold" style={{ lineHeight: 36, fontVariant: ['tabular-nums'] }}>{`${job.progress}%`}</T>
                  <Chip tone={status === 'failed' ? 'error' : status === 'paused' ? 'neutral' : 'primary'} label={STAGE_LABEL[status] || status} />
                </View>
                <ProgressBar value={job.progress} color={tone} height={10} />
                <View style={{ gap: 12 }}>
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <Stat icon="arrow-down" label="DOWNLOADED" value={fmtDone(job.downloaded)} sub={tot ? `of ${totalKnown ? '' : '~'}${fmtBytes(tot)}` : 'total not known yet'} />
                    <Stat icon="download" label="REMAINING" value={left != null ? `${totalKnown ? '' : '~'}${fmtBytes(left)}` : '—'} sub={totalKnown ? 'still to download' : tot ? 'estimated' : 'size not known yet'} />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <Stat icon="zap" label="SPEED" value={speed || '—'} sub={status === 'paused' ? 'paused' : speed ? 'right now' : null} />
                    <Stat icon="clock" label="TIME LEFT" value={status === 'paused' ? 'Paused' : eta ? eta.replace(' left', '') : '—'} sub={eta ? 'estimated' : null} />
                  </View>
                </View>
                {job.error?.message ? <View style={{ flexDirection: 'row', gap: 8 }}><Feather name="alert-circle" size={16} color={colors.error} style={{ marginTop: 2 }} /><T size={type.body} color={colors.error} style={{ flex: 1 }}>{job.error.message}</T></View> : null}
                {(isLive || failed) ? (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {busy ? <Button label="Pause" icon="pause" variant="secondary" flex={1} onPress={() => jobAction('pause', id)} /> : null}
                    {status === 'paused' ? <Button label="Resume" icon="play" flex={1} onPress={() => jobAction('resume', id)} /> : null}
                    {failed ? <Button label="Retry" icon="refresh-cw" flex={1} onPress={() => jobAction('retry', id)} /> : null}
                    {isLive ? <Button label="Cancel" icon="x" variant="secondary" flex={1} onPress={() => jobAction('cancel', id)} /> : null}
                  </View>
                ) : null}
              </View>
            </Card>
          ) : null}

          {done && job.hasFile ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label="Play" icon="play" flex={1.4} onPress={() => setPlay(true)} />
              <Button label="Open" icon="external-link" variant="secondary" flex={1} onPress={() => act(openJobFile)} />
              <Button label="Share" icon="share-2" variant="secondary" flex={1} onPress={() => act(shareJobFile)} />
            </View>
          ) : null}
          {job.fileMissing ? <Card padded style={{ borderColor: colors.warning, flexDirection: 'row', gap: 10 }}><Feather name="alert-triangle" size={18} color={colors.warning} /><T color={colors.warning} weight="semibold" style={{ flex: 1 }}>The file is missing from your device storage.</T></Card> : null}

          {job.error?.log || job.error?.detail ? (
            <Section title="DIAGNOSTICS">
              <Card padded style={{ gap: 10, borderColor: colors.error }}>
                <T size={type.meta} color={colors.muted} selectable style={{ lineHeight: 18 }}>{[job.error.detail, job.error.log].filter(Boolean).join('\n\n')}</T>
                <Button label="Copy log" icon="copy" variant="secondary" onPress={() => copy([job.error.detail, job.error.log].filter(Boolean).join('\n\n'), 'Log')} />
              </Card>
            </Section>
          ) : null}

          {/* file */}
          <Section title="File">
            {done ? (
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Stat icon="hard-drive" label="SIZE" value={job.fileSize ? fmtBytes(job.fileSize) : '—'} />
                <Stat icon="clock" label="LENGTH" value={job.duration ? fmtDuration(job.duration) : '—'} />
                <Stat icon="monitor" label="QUALITY" value={jobRes(job) || job.label || '—'} />
              </View>
            ) : null}
            <Card>
              <Line icon="film" label="Format" value={job.container} />
              {!done ? <Line icon="monitor" label="Resolution" value={jobRes(job) || job.label} /> : null}
              <Line icon="video" label="Video codec" value={job.media?.videoCodec || job.vcodec} />
              <Line icon="volume-2" label="Audio codec" value={job.media?.audioCodec || job.acodec} />
              {!done ? <Line icon="hard-drive" label="Size" value={job.estSize ? `~${fmtBytes(job.estSize)}` : null} /> : null}
              {!done ? <Line icon="clock" label="Length" value={job.duration ? fmtDuration(job.duration) : null} /> : null}
              {done ? <Line icon="folder" label="Location" value={job.location || (job.kind === 'video' ? 'Movies/Pullr' : 'Music/Pullr')} last /> : null}
            </Card>
          </Section>

          {/* source */}
          <Section title="SOURCE">
            <Card>
              <Line icon="globe" label="Platform" value={job.platform} />
              <Line icon="user" label="Channel" value={job.channel} />
              <Line icon="calendar" label="Completed" value={job.completedAt ? new Date(job.completedAt).toLocaleString() : null} />
              <Line icon="link" label="Link" value={job.url} last selectable onCopy={() => copy(job.url, 'Link')} />
            </Card>
          </Section>

          {/* chapters */}
          {job.kind === 'video' ? (
            <Section title="CHAPTERS" right={<Chip tone="chapters" icon="bookmark" label={String(ch?.count || 0)} />}>
              <Card>
                <View style={{ padding: 16, paddingBottom: ch?.list?.length ? 8 : 16 }}>
                  <Chip tone={chTone} label={chText} style={{ height: 'auto', paddingVertical: 4 }} />
                  {ch?.source === 'comment' ? <T size={type.meta} color={colors.muted} style={{ marginTop: 8 }}>Chapters taken from a video comment</T> : null}
                </View>
                {ch?.list?.length ? (
                  <>
                    <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}><ChapterTimeline list={ch.list.slice(0, 6)} /></View>
                    {ch.list.length > 6 ? (
                      <Button label={`Show all ${ch.list.length} chapters`} variant="secondary" style={{ margin: 16, marginTop: 4 }} onPress={() => setAllCh(true)} />
                    ) : null}
                  </>
                ) : null}
              </Card>
            </Section>
          ) : null}
        </ScrollView>
      )}
      <ChaptersSheet visible={allCh} onClose={() => setAllCh(false)} chapters={ch ? { ...ch, count: ch.count ?? ch.list?.length } : null} />
      <PlayerModal job={play ? job : null} onClose={() => setPlay(false)} />
    </View>
  );
}
