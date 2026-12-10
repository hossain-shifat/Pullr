import React, { useEffect, useRef, useState } from 'react';
import { Modal, PanResponder, Pressable, View, useWindowDimensions } from 'react-native';
import { Scroll as ScrollView } from '../lib/motion';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as Brightness from 'expo-brightness';
import { StatusBar } from 'expo-status-bar';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { T } from './Ui';
import { palettes } from '../theme/tokens';
import { fmtDuration } from '../lib/format';

const C = palettes.dark; // the player is always dark
const FITS = [['contain', 'Fit'], ['cover', 'Fill'], ['fill', 'Stretch']];
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const SLEEP = [0, 15, 30, 60];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function Btn({ icon, text, label, onPress, on, big }) {
  const s = big ? 60 : 36;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={5}
      style={({ pressed }) => ({ minWidth: s, height: s, paddingHorizontal: text ? 10 : 0, borderRadius: big ? 30 : 11, alignItems: 'center', justifyContent: 'center', backgroundColor: big ? C.primary : on || pressed ? C.well : C.base200, borderWidth: 1, borderColor: C.line, boxShadow: on || pressed ? C.inset : C.raised })}>
      {icon ? <Feather name={icon} size={big ? 26 : 17} color={big ? C.primaryContent : on ? C.primary : C.text} />
        : <T size={12} weight="bold" color={on ? C.primary : C.text}>{text}</T>}
    </Pressable>
  );
}

function Options({ title, items, value, onPick }) {
  return (
    <View style={{ gap: 6 }}>
      <T size={12} color={C.muted}>{title}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {items.map(([k, l]) => <Btn key={String(k)} text={l} label={`${title}: ${l}`} on={k === value} onPress={() => onPick(k)} />)}
      </View>
    </View>
  );
}

function SeekBar({ time, duration, chapters, onSeek }) {
  const w = useRef(1);
  const pct = duration ? clamp(time / duration, 0, 1) * 100 : 0;
  const seek = (e) => duration && onSeek(clamp(e.nativeEvent.locationX / w.current, 0, 1) * duration);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <T size={12} color={C.text}>{fmtDuration(time)}</T>
      <View accessibilityRole="adjustable" accessibilityLabel="Seek" onLayout={(e) => { w.current = e.nativeEvent.layout.width || 1; }}
        onStartShouldSetResponder={() => true} onResponderGrant={seek} onResponderMove={seek} onResponderTerminationRequest={() => false}
        style={{ flex: 1, height: 32, justifyContent: 'center' }}>
        <View pointerEvents="none" style={{ height: 32, justifyContent: 'center' }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: C.well }}><View style={{ width: `${pct}%`, height: 6, borderRadius: 3, backgroundColor: C.primary }} /></View>
          {duration ? chapters.map((c) => <View key={c.startTime} style={{ position: 'absolute', left: `${(c.startTime / duration) * 100}%`, top: 13, width: 2, height: 6, backgroundColor: '#000' }} />) : null}
          <View style={{ position: 'absolute', left: `${pct}%`, marginLeft: -7, top: 9, width: 14, height: 14, borderRadius: 7, backgroundColor: C.text }} />
        </View>
      </View>
      <T size={12} color={C.text}>{fmtDuration(duration)}</T>
    </View>
  );
}

function Player({ job, onClose }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const player = useVideoPlayer({ uri: job.contentUri, metadata: { title: job.title } }, (p) => { p.timeUpdateEventInterval = 0.25; p.play(); });
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [error, setError] = useState(null);
  const [ui, setUi] = useState(true);
  const [locked, setLocked] = useState(false);
  const [panel, setPanel] = useState(null); // 'options' | 'chapters'
  const [landscape, setLandscape] = useState(job.kind !== 'audio');
  const [fit, setFit] = useState('contain');
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(false);
  const [bg, setBg] = useState(false);
  const [sleep, setSleep] = useState(0);
  const [ab, setAb] = useState([]);
  const [audio, setAudio] = useState(null);
  const [sub, setSub] = useState(null);
  const [hud, setHud] = useState(null);
  const bright = useRef(0.6);
  const hudTimer = useRef(null);
  const abRef = useRef(ab);
  abRef.current = ab;
  const duration = player.duration || job.duration || 0;
  const chapters = job.chapters?.list || [];

  useEffect(() => {
    const subs = [
      player.addListener('timeUpdate', ({ currentTime }) => {
        const [a, b] = abRef.current;
        if (b != null && currentTime >= b) player.currentTime = a;
        setTime(currentTime);
      }),
      player.addListener('playingChange', ({ isPlaying }) => setPlaying(isPlaying)),
      player.addListener('statusChange', ({ status, error: e }) => setError(status === 'error' ? e?.message || 'Cannot play this file' : null)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [player]);

  useEffect(() => {
    ScreenOrientation.lockAsync(landscape ? ScreenOrientation.OrientationLock.LANDSCAPE : ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
  }, [landscape]);

  useEffect(() => {
    Brightness.getBrightnessAsync().then((v) => { bright.current = v; }).catch(() => {});
    return () => {
      clearTimeout(hudTimer.current);
      ScreenOrientation.unlockAsync().catch(() => {});
      Brightness.restoreSystemBrightnessAsync().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!sleep) return undefined;
    const t = setTimeout(() => { player.pause(); setSleep(0); }, sleep * 60000);
    return () => clearTimeout(t);
  }, [sleep, player]);

  // Controls fade away while playing.
  useEffect(() => {
    if (!ui || !playing || panel) return undefined;
    const t = setTimeout(() => setUi(false), 4000);
    return () => clearTimeout(t);
  }, [ui, playing, panel, time > 0 && Math.floor(time / 4)]);

  const flash = (text) => { setHud(text); clearTimeout(hudTimer.current); hudTimer.current = setTimeout(() => setHud(null), 800); };
  const seekTo = (s) => { const t = clamp(s, 0, duration || s); player.currentTime = t; setTime(t); };
  const skip = (d) => { seekTo(player.currentTime + d); flash(`${d > 0 ? '+' : ''}${d} s`); };
  const toggle = () => (player.playing ? player.pause() : player.play());

  // Gestures: swipe sideways = seek, left side = brightness, right side = volume,
  // double tap = ±10 s, hold = 2×. The responder is created once; live values come from this ref.
  const live = useRef({});
  live.current = { width, height, locked, speed, duration, ui, panel, skip, seekTo, flash };
  const g = useRef({ tap: 0 });
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => {
      const l = live.current;
      Object.assign(g.current, { x: e.nativeEvent.pageX, mode: null, held: false, t0: player.currentTime, v0: player.volume, b0: bright.current });
      g.current.hold = setTimeout(() => { if (!l.locked) { g.current.held = true; player.playbackRate = 2; l.flash('2×'); } }, 500);
    },
    onPanResponderMove: (_, s) => {
      const l = live.current, r = g.current;
      if (l.locked || r.held) return;
      if (!r.mode && Math.max(Math.abs(s.dx), Math.abs(s.dy)) > 14) {
        clearTimeout(r.hold);
        r.mode = Math.abs(s.dx) > Math.abs(s.dy) ? 'seek' : r.x < l.width / 2 ? 'bright' : 'vol';
      }
      const dv = -s.dy / (l.height * 0.7);
      if (r.mode === 'seek') { r.to = clamp(r.t0 + (s.dx / l.width) * 120, 0, l.duration); l.flash(fmtDuration(r.to)); }
      if (r.mode === 'vol') { const v = clamp(r.v0 + dv, 0, 1); player.volume = v; l.flash(`Volume ${Math.round(v * 100)}%`); }
      if (r.mode === 'bright') { const v = clamp(r.b0 + dv, 0.02, 1); bright.current = v; Brightness.setBrightnessAsync(v).catch(() => {}); l.flash(`Brightness ${Math.round(v * 100)}%`); }
    },
    onPanResponderRelease: (_, s) => {
      const l = live.current, r = g.current;
      clearTimeout(r.hold);
      if (r.held) { player.playbackRate = l.speed; return; }
      if (r.mode === 'seek') { l.seekTo(r.to); return; }
      if (r.mode || Math.abs(s.dx) + Math.abs(s.dy) > 14) return;
      const now = Date.now();
      if (!l.locked && now - r.tap < 280) { l.skip(r.x < l.width / 2 ? -10 : 10); r.tap = 0; return; }
      r.tap = now;
      if (l.panel) setPanel(null); else setUi(!l.ui);
    },
    onPanResponderTerminate: () => { clearTimeout(g.current.hold); player.playbackRate = live.current.speed; },
  })).current;

  const markAb = () => {
    if (!ab.length) { setAb([player.currentTime]); flash('A set'); }
    else if (ab.length === 1 && player.currentTime > ab[0]) { setAb([ab[0], player.currentTime]); flash('Repeating A–B'); }
    else { setAb([]); flash('A–B off'); }
  };

  const audioTracks = player.availableAudioTracks || [];
  const subTracks = player.availableSubtitleTracks || [];
  const trackName = (t, i) => t.label || t.language || `Track ${i + 1}`;
  const pad = { paddingLeft: 16 + insets.left, paddingRight: 16 + insets.right };

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <StatusBar hidden />
      <VideoView player={player} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }} nativeControls={false} contentFit={fit} surfaceType="textureView" />
      <View {...pan.panHandlers} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }} />

      {hud || error ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: '22%', alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, backgroundColor: C.base200 }}>
          <T size={14} weight="bold" color={error ? C.error : C.primary}>{error || hud}</T>
        </View>
      ) : null}

      {locked ? (
        ui ? <View style={{ position: 'absolute', left: 24 + insets.left, top: '45%' }}><Btn icon="unlock" label="Unlock controls" on onPress={() => setLocked(false)} /></View> : null
      ) : ui || error ? (
        <>
          <View style={[{ position: 'absolute', top: insets.top + 10, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 10 }, pad]}>
            <Btn icon="chevron-left" label="Close player" onPress={onClose} />
            <T size={14} weight="bold" color={C.text} numberOfLines={1} style={{ flex: 1 }}>{job.title}</T>
            <Btn text={`${speed}×`} label="Playback speed" onPress={() => setPanel('options')} />
            <Btn icon="sliders" label="Playback options" onPress={() => setPanel('options')} />
          </View>
          <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28 }}>
            <Btn icon="rotate-ccw" label="Back 10 seconds" onPress={() => skip(-10)} />
            <Btn big icon={playing ? 'pause' : 'play'} label={playing ? 'Pause' : 'Play'} onPress={toggle} />
            <Btn icon="rotate-cw" label="Forward 10 seconds" onPress={() => skip(10)} />
          </View>
          <View style={[{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 10, gap: 8 }, pad]}>
            <SeekBar time={time} duration={duration} chapters={chapters} onSeek={seekTo} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Btn icon="lock" label="Lock controls" onPress={() => setLocked(true)} />
              <Btn icon="smartphone" label={landscape ? 'Switch to portrait' : 'Switch to landscape'} onPress={() => setLandscape(!landscape)} />
              <Btn icon="maximize" label="Aspect ratio" onPress={() => { const i = (FITS.findIndex(([k]) => k === fit) + 1) % FITS.length; setFit(FITS[i][0]); flash(FITS[i][1]); }} />
              <Btn icon="repeat" label="Repeat" on={loop} onPress={() => { player.loop = !loop; setLoop(!loop); }} />
              <Btn text="A–B" label="A to B repeat" on={ab.length > 0} onPress={markAb} />
              {chapters.length ? <Btn icon="list" label="Chapters" onPress={() => setPanel('chapters')} /> : null}
            </View>
          </View>
        </>
      ) : null}

      {panel && !locked ? (
        <View style={{ position: 'absolute', right: 0, bottom: 0, top: landscape ? 0 : '45%', width: landscape ? Math.min(380, width * 0.6) : '100%', backgroundColor: C.base200, borderLeftWidth: 1, borderColor: C.line }}>
          <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 16 + insets.top, paddingRight: 16 + insets.right, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <T size={16} weight="bold" color={C.text} style={{ flex: 1 }}>{panel === 'chapters' ? 'Chapters' : 'Playback options'}</T>
              <Btn icon="x" label="Close panel" onPress={() => setPanel(null)} />
            </View>
            {panel === 'chapters' ? chapters.map((c) => (
              <Pressable key={c.startTime} onPress={() => { seekTo(c.startTime); setPanel(null); }} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <T size={12} color={C.primary}>{fmtDuration(c.startTime)}</T>
                <T size={13} color={C.text} style={{ flex: 1 }}>{c.title}</T>
              </Pressable>
            )) : (
              <>
                <Options title="Speed" items={SPEEDS.map((s) => [s, `${s}×`])} value={speed} onPick={(s) => { player.playbackRate = s; setSpeed(s); }} />
                <Options title="Aspect" items={FITS} value={fit} onPick={setFit} />
                {audioTracks.length > 1 ? <Options title="Audio track" items={audioTracks.map((t, i) => [i, trackName(t, i)])} value={audio} onPick={(i) => { player.audioTrack = audioTracks[i]; setAudio(i); }} /> : null}
                {subTracks.length ? <Options title="Subtitles" items={[[null, 'Off'], ...subTracks.map((t, i) => [i, trackName(t, i)])]} value={sub} onPick={(i) => { player.subtitleTrack = i == null ? null : subTracks[i]; setSub(i); }} /> : null}
                <Options title="Sleep timer" items={SLEEP.map((m) => [m, m ? `${m} min` : 'Off'])} value={sleep} onPick={setSleep} />
                <Options title="Background play" items={[[false, 'Off'], [true, 'On']]} value={bg} onPick={(v) => { player.staysActiveInBackground = v; player.showNowPlayingNotification = v; setBg(v); }} />
              </>
            )}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

/** Plays the finished file straight from MediaStore (video and audio). Landscape by default for video. */
export function PlayerModal({ job, onClose }) {
  if (!job) return null;
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent supportedOrientations={['portrait', 'landscape']}>
      <Player job={job} onClose={onClose} />
    </Modal>
  );
}
