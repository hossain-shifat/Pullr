import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, PanResponder, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Image } from 'expo-image';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as Brightness from 'expo-brightness';
import * as Volume from 'react-native-volume-manager';
import { StatusBar } from 'expo-status-bar';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { T } from './Ui';
import { palettes } from '../theme/tokens';
import { fmtDuration, jobRes } from '../lib/format';

const C = palettes.dark; // the player is always Foresty dark
const FITS = [['contain', 'Fit'], ['cover', 'Fill'], ['fill', 'Stretch']];
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const SLEEP = [0, 15, 30, 60];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const SH = { textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 1 } }; // text sits straight on the video, no dark overlay
const BTN = 32; // every small control is the same size so rows line up (tap area is larger via hitSlop)

function Btn({ icon, text, label, onPress, on, big, dim }) {
  const s = big ? 56 : BTN;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={big ? 4 : 8} disabled={dim}
      style={({ pressed }) => ({ width: text ? undefined : s, minWidth: s, height: s, paddingHorizontal: text ? 10 : 0, borderRadius: big ? 28 : 10, opacity: dim ? 0.35 : 1, alignItems: 'center', justifyContent: 'center', backgroundColor: big ? C.primary : on || pressed ? C.well : C.base200, borderWidth: 1, borderColor: big ? C.primary : C.line, boxShadow: on || pressed ? C.inset : C.raised })}>
      {icon ? <Feather name={icon} size={big ? 24 : 16} color={big ? C.primaryContent : on ? C.primary : C.text} />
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

/** Seek bar sliced by chapter (one piece per chapter, small gaps). Without chapters it is one bar. Tap or drag to seek. */
const GAP = 3;
function SeekBar({ time, buffered, duration, chapters, onSeek }) {
  const [w, setW] = useState(1);
  const starts = chapters.length && duration ? [...new Set([0, ...chapters.map((c) => c.startTime).filter((t) => t > 0 && t < duration)])].sort((a, b) => a - b) : [0];
  const segs = starts.map((st, i) => ({ st, len: Math.max(0.001, (starts[i + 1] ?? (duration || 1)) - st) }));
  const avail = Math.max(1, w - GAP * (segs.length - 1));
  const total = segs.reduce((a, g) => a + g.len, 0) || 1;
  const px = segs.map((g) => (avail * g.len) / total);
  const xAt = (t) => { let x = 0; for (let i = 0; i < segs.length; i++) { const g = segs[i]; if (t <= g.st + g.len || i === segs.length - 1) return x + clamp((t - g.st) / g.len, 0, 1) * px[i]; x += px[i] + GAP; } return x; };
  const tAt = (x) => { let a = 0; for (let i = 0; i < segs.length; i++) { if (x <= a + px[i] + GAP / 2 || i === segs.length - 1) return segs[i].st + clamp((x - a) / px[i], 0, 1) * segs[i].len; a += px[i] + GAP; } return 0; };
  const seek = (e) => duration && onSeek(clamp(tAt(e.nativeEvent.locationX), 0, duration));
  return (
    <View accessibilityRole="adjustable" accessibilityLabel="Seek" onLayout={(e) => setW(e.nativeEvent.layout.width || 1)}
      onStartShouldSetResponder={() => true} onResponderGrant={seek} onResponderMove={seek} onResponderTerminationRequest={() => false}
      style={{ flex: 1, height: 24, justifyContent: 'center' }}>
      <View pointerEvents="none" style={{ height: 24, justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', gap: GAP, height: 6 }}>
          {segs.map((g, i) => (
            <View key={g.st} style={{ width: px[i], height: 6, borderRadius: 3, backgroundColor: 'rgba(12,19,15,0.7)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' }}>
              <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${clamp((buffered - g.st) / g.len, 0, 1) * 100}%`, backgroundColor: '#4A6650' }} />
              <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${clamp((time - g.st) / g.len, 0, 1) * 100}%`, backgroundColor: C.primary }} />
            </View>
          ))}
        </View>
        <View style={{ position: 'absolute', left: xAt(time), marginLeft: -7, top: 5, width: 14, height: 14, borderRadius: 7, backgroundColor: C.text }} />
      </View>
    </View>
  );
}

/** Brightness / volume level that appears only while you swipe, then fades. */
function Indicator({ icon, value }) {
  return (
    <View style={{ width: 40, height: 150, paddingVertical: 10, alignItems: 'center', gap: 8, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: '#16221A', boxShadow: C.raised }}>
      <Feather name={icon} size={16} color={C.text} />
      <View style={{ flex: 1, width: 6, borderRadius: 3, backgroundColor: '#0C130F', justifyContent: 'flex-end' }}>
        <View style={{ height: `${value * 100}%`, width: 6, borderRadius: 3, backgroundColor: C.primary }} />
      </View>
      <T size={10} weight="bold" color={C.muted} style={{ fontVariant: ['tabular-nums'] }}>{Math.round(value * 100)}</T>
    </View>
  );
}

function ChapterRow({ c, thumb, fallback, current, onPress }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: 14, borderWidth: 1, borderColor: current ? C.primary : C.line, backgroundColor: current || pressed ? C.well : C.base200, boxShadow: current || pressed ? C.inset : C.raised })}>
      <View style={{ width: 104, height: 58, borderRadius: 10, overflow: 'hidden', backgroundColor: C.thumbA, alignItems: 'center', justifyContent: 'center' }}>
        {thumb || fallback ? <Image source={thumb || { uri: fallback }} style={{ width: 104, height: 58 }} contentFit="cover" /> : <Feather name="film" size={20} color={C.primary} />}
        <View style={{ position: 'absolute', left: 4, bottom: 4, paddingHorizontal: 5, height: 16, borderRadius: 4, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center' }}><T size={10} weight="bold" color="#fff">{fmtDuration(c.startTime)}</T></View>
      </View>
      <T size={13} weight="semibold" color={current ? C.primary : C.text} numberOfLines={3} style={{ flex: 1 }}>{c.title}</T>
    </Pressable>
  );
}

function Player({ job, onClose }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const player = useVideoPlayer({ uri: job.contentUri, metadata: { title: job.title } }, (p) => { p.timeUpdateEventInterval = 0.25; if (job.startAt) p.currentTime = job.startAt; p.play(); });
  const [time, setTime] = useState(job.startAt || 0);
  const [playing, setPlaying] = useState(true);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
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
  const [thumbs, setThumbs] = useState(null);
  const [vol, setVol] = useState(1);
  const [br, setBr] = useState(0.6);
  const [ind, setInd] = useState(null);
  const [remain, setRemain] = useState(false);
  const indOp = useRef(new Animated.Value(0)).current;
  const indTimer = useRef(null);
  const lastSaved = useRef(0);
  const timeRef = useRef(0);
  const posKey = `pullr.pos.${job.id}`;
  const [buffered, setBuffered] = useState(0);
  const bright = useRef(0.6);
  const hudTimer = useRef(null);
  const abRef = useRef(ab);
  abRef.current = ab;
  const duration = player.duration || job.duration || 0;
  const chapters = job.chapters?.list || [];
  const curChapter = chapters.reduce((a, c) => (c.startTime <= time ? c : a), null);

  useEffect(() => {
    const subs = [
      player.addListener('timeUpdate', ({ currentTime }) => {
        const [a, b] = abRef.current;
        if (b != null && currentTime >= b) player.currentTime = a;
        setTime(currentTime);
        timeRef.current = currentTime;
        if (currentTime > 5 && Math.abs(currentTime - lastSaved.current) >= 5) { lastSaved.current = currentTime; AsyncStorage.setItem(posKey, String(Math.floor(currentTime))).catch(() => {}); }
        setBuffered(player.bufferedPosition || 0);
      }),
      player.addListener('playingChange', ({ isPlaying }) => setPlaying(isPlaying)),
      player.addListener('statusChange', ({ status, error: e }) => { setLoading(status === 'loading'); setError(status === 'error' ? e?.message || 'Cannot play this file' : null); }),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [player]);

  // Resume: pick up where you stopped (not when a chapter was chosen). Forget the spot once the end is reached.
  useEffect(() => {
    if (!job.startAt) AsyncStorage.getItem(posKey).then((v) => { const t = Number(v); if (t > 5) { player.currentTime = t; setTime(t); flash(`Resumed ${fmtDuration(t)}`); } }).catch(() => {});
    return () => {
      const t = timeRef.current; const d = player.duration || 0;
      if (d && t > d - 8) AsyncStorage.removeItem(posKey).catch(() => {});
      else if (t > 5) AsyncStorage.setItem(posKey, String(Math.floor(t))).catch(() => {});
    };
  }, []);

  useEffect(() => {
    const s = BackHandler.addEventListener('hardwareBackPress', () => { if (panel) setPanel(null); else onClose(); return true; });
    return () => s.remove();
  }, [panel, onClose]);

  useEffect(() => {
    ScreenOrientation.lockAsync(landscape ? ScreenOrientation.OrientationLock.LANDSCAPE : ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
  }, [landscape]);

  useEffect(() => {
    // Volume is the phone's own media volume (so the hardware buttons and the swipe agree); the player itself stays at full.
    player.volume = 1;
    Volume.getVolume().then((r) => setVol(r.volume)).catch(() => {});
    Volume.showNativeVolumeUI({ enabled: false }).catch(() => {});
    const volSub = Volume.addVolumeListener((r) => { setVol(r.volume); live.current.showInd?.('vol', r.volume); });
    Brightness.getBrightnessAsync().then((v) => { bright.current = v; setBr(v); }).catch(() => {});
    return () => {
      clearTimeout(hudTimer.current);
      clearTimeout(indTimer.current);
      volSub.remove();
      Volume.showNativeVolumeUI({ enabled: true }).catch(() => {});
      ScreenOrientation.unlockAsync().catch(() => {});
      Brightness.restoreSystemBrightnessAsync().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!sleep) return undefined;
    const t = setTimeout(() => { player.pause(); setSleep(0); }, sleep * 60000);
    return () => clearTimeout(t);
  }, [sleep, player]);

  // Chapter previews: one frame per chapter, made when the list is first opened.
  useEffect(() => {
    if (panel !== 'chapters' || thumbs || !chapters.length) return;
    let live = true;
    player.generateThumbnailsAsync(chapters.map((c) => c.startTime), { maxWidth: 320, maxHeight: 180 }).then((r) => { if (live) setThumbs(r); }).catch(() => { if (live) setThumbs([]); });
    return () => { live = false; };
  }, [panel]);

  // Controls fade away while playing.
  useEffect(() => {
    if (!ui || !playing || panel) return undefined;
    const t = setTimeout(() => setUi(false), 4000);
    return () => clearTimeout(t);
  }, [ui, playing, panel, time > 0 && Math.floor(time / 4)]);

  const showInd = (kind, value) => { setInd({ kind, value }); indOp.setValue(1); clearTimeout(indTimer.current); indTimer.current = setTimeout(() => Animated.timing(indOp, { toValue: 0, duration: 300, useNativeDriver: true }).start(), 700); };
  const flash = (text) => { setHud(text); clearTimeout(hudTimer.current); hudTimer.current = setTimeout(() => setHud(null), 800); };
  const seekTo = (s) => { const t = clamp(s, 0, duration || s); player.currentTime = t; setTime(t); };
  const skip = (d) => { seekTo(player.currentTime + d); flash(`${d > 0 ? '+' : ''}${d} s`); };
  const toggle = () => (player.playing ? player.pause() : player.play());

  // Gestures: swipe sideways = seek, left side = brightness, right side = volume,
  // double tap = ±10 s, hold = 2×. The responder is created once; live values come from this ref.
  const live = useRef({});
  live.current = { width, height, vol, locked, speed, duration, ui, panel, skip, seekTo, flash, showInd, fit, setFit };
  const g = useRef({ tap: 0 });
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => {
      const l = live.current;
      Object.assign(g.current, { x: e.nativeEvent.pageX, mode: null, held: false, pinch: 0, t0: player.currentTime, v0: l.vol, b0: bright.current });
      g.current.hold = setTimeout(() => { if (!l.locked) { g.current.held = true; player.playbackRate = 2; l.flash('2×'); } }, 500);
    },
    onPanResponderMove: (e, s) => {
      const l = live.current, r = g.current;
      if (l.locked || r.held) return;
      const tt = e.nativeEvent.touches;
      if (tt && tt.length === 2) { // pinch: spread = Fill, squeeze = Fit
        clearTimeout(r.hold);
        const d = Math.hypot(tt[0].pageX - tt[1].pageX, tt[0].pageY - tt[1].pageY);
        if (!r.pinch) { r.pinch = d; r.mode = 'pinch'; return; }
        if (d > r.pinch * 1.25 && l.fit !== 'cover') { l.setFit('cover'); l.flash('Fill'); } else if (d < r.pinch * 0.8 && l.fit !== 'contain') { l.setFit('contain'); l.flash('Fit'); }
        return;
      }
      if (!r.mode && Math.max(Math.abs(s.dx), Math.abs(s.dy)) > 14) {
        clearTimeout(r.hold);
        r.mode = Math.abs(s.dx) > Math.abs(s.dy) ? 'seek' : r.x < l.width / 2 ? 'vol' : 'bright';
      }
      const dv = -s.dy / (l.height * 0.7);
      if (r.mode === 'seek') { r.to = clamp(r.t0 + (s.dx / l.width) * 120, 0, l.duration); l.flash(fmtDuration(r.to)); }
      if (r.mode === 'vol') { const v = clamp(r.v0 + dv, 0, 1); if (Math.abs(v - (r.lastV ?? -1)) >= 0.01) { r.lastV = v; Volume.setVolume(v, { type: 'music', showUI: false }).catch(() => {}); } setVol(v); l.showInd('vol', v); }
      if (r.mode === 'bright') { const v = clamp(r.b0 + dv, 0.02, 1); bright.current = v; setBr(v); Brightness.setBrightnessAsync(v).catch(() => {}); l.showInd('bright', v); }
    },
    onPanResponderRelease: (_, s) => {
      const l = live.current, r = g.current;
      clearTimeout(r.hold);
      if (r.held) { player.playbackRate = l.speed; return; }
      if (r.mode === 'pinch') return;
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
  const padX = { paddingLeft: 24 + insets.left, paddingRight: 24 + insets.right };
  const setBright = (v) => { bright.current = v; setBr(v); Brightness.setBrightnessAsync(clamp(v, 0.02, 1)).catch(() => {}); };
  const chIdx = curChapter ? chapters.indexOf(curChapter) : -1;
  const prevChapter = () => { if (!chapters.length) return seekTo(0); const c = curChapter; if (c && time - c.startTime > 3) seekTo(c.startTime); else seekTo(chapters[Math.max(0, chIdx - 1)]?.startTime ?? 0); };
  const nextChapter = () => { const n = chapters[chIdx + 1]; if (n) seekTo(n.startTime); };
  const meta = [jobRes(job), job.media?.videoCodec || job.container].filter(Boolean).join(' · ');
  const panelW = landscape ? Math.min(420, width * 0.55) : '100%';

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <StatusBar hidden />
      <VideoView player={player} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }} nativeControls={false} contentFit={fit} surfaceType="textureView" />
      <View {...pan.panHandlers} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }} />

      {hud || error || loading ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: '22%', alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, backgroundColor: C.base200, boxShadow: C.raised }}>
          <T size={14} weight="bold" color={error ? C.error : C.primary}>{error || hud || 'Loading…'}</T>
        </View>
      ) : null}

      {ind ? (
        <Animated.View pointerEvents="none" style={{ position: 'absolute', top: '50%', marginTop: -75, opacity: indOp, ...(ind.kind === 'vol' ? { left: 28 + insets.left } : { right: 28 + insets.right }) }}>
          <Indicator icon={ind.kind === 'bright' ? 'sun' : (ind.value === 0 ? 'volume-x' : 'volume-2')} value={ind.value} />
        </Animated.View>
      ) : null}

      {locked ? (
        ui ? <View style={{ position: 'absolute', left: 24 + insets.left, top: '45%' }}><Btn icon="unlock" label="Unlock controls" on onPress={() => setLocked(false)} /></View> : null
      ) : ui || error ? (
        <>
          <View style={[{ position: 'absolute', left: 0, right: 0, top: 0, paddingTop: insets.top + 10, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }, padX]}>
            <Btn icon="chevron-left" label="Close player" onPress={onClose} />
            <View style={{ flex: 1, marginLeft: 2 }}>
              <T size={14} weight="bold" color={C.text} numberOfLines={2} style={SH}>{job.title}</T>
              {meta ? <T size={11} color={C.text} numberOfLines={1} style={[SH, { fontVariant: ['tabular-nums'] }]}>{meta}</T> : null}
            </View>
            {subTracks.length ? <Btn icon="type" label="Subtitles" on={sub != null} onPress={() => setPanel('options')} /> : null}
            {audioTracks.length > 1 ? <Btn icon="headphones" label="Audio track" onPress={() => setPanel('options')} /> : null}
            <Btn text={`${speed}×`} label="Playback speed" onPress={() => setPanel('options')} />
            <Btn icon="more-vertical" label="More options" onPress={() => setPanel('options')} />
          </View>

          <View pointerEvents="box-none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }, padX]}>
            <View style={{ alignItems: 'center', gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: landscape ? 24 : 16 }}>
                {chapters.length ? <Btn icon="skip-back" label="Previous chapter" onPress={prevChapter} /> : null}
                <Btn icon="rotate-ccw" label="Back 10 seconds" onPress={() => skip(-10)} />
                <Btn big icon={playing ? 'pause' : 'play'} label={playing ? 'Pause' : 'Play'} onPress={toggle} />
                <Btn icon="rotate-cw" label="Forward 10 seconds" onPress={() => skip(10)} />
                {chapters.length ? <Btn icon="skip-forward" label="Next chapter" dim={!chapters[chIdx + 1]} onPress={nextChapter} /> : null}
              </View>
            </View>
          </View>

          <View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 10, paddingBottom: insets.bottom + 10, gap: 8, }, padX]}>
            {curChapter ? (
              <View style={{ alignSelf: 'flex-start', maxWidth: '70%', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, height: 32, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: C.base200, boxShadow: C.raised }}>
                <Feather name="bookmark" size={14} color={C.chapters} />
                <T size={12} weight="bold" color={C.text} numberOfLines={1} style={{ flexShrink: 1 }}>{`Chapter ${chIdx + 1} · ${curChapter.title}`}</T>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <T size={12} weight="bold" color={C.text} style={[SH, { fontVariant: ['tabular-nums'], minWidth: 44 }]}>{fmtDuration(time)}</T>
              <SeekBar time={time} buffered={buffered} duration={duration} chapters={chapters} onSeek={seekTo} />
              <Pressable accessibilityRole="button" accessibilityLabel="Toggle remaining time" hitSlop={8} onPress={() => setRemain(!remain)}>
                <T size={12} weight="bold" color={C.text} style={[SH, { fontVariant: ['tabular-nums'], minWidth: 44, textAlign: 'right' }]}>{remain ? `-${fmtDuration(Math.max(0, duration - time))}` : fmtDuration(duration)}</T>
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <Btn icon="lock" label="Lock controls" onPress={() => setLocked(true)} />
                <Btn icon="smartphone" label={landscape ? 'Switch to portrait' : 'Switch to landscape'} onPress={() => setLandscape(!landscape)} />
                <Btn icon="maximize" label="Aspect ratio" onPress={() => { const i = (FITS.findIndex(([k]) => k === fit) + 1) % FITS.length; setFit(FITS[i][0]); flash(FITS[i][1]); }} />
                <Btn icon="repeat" label="Repeat" on={loop} onPress={() => { player.loop = !loop; setLoop(!loop); }} />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <Btn text="A–B" label="A to B repeat" on={ab.length > 0} onPress={markAb} />
                {chapters.length ? <Btn icon="list" label="Chapters" onPress={() => setPanel('chapters')} /> : null}
              </View>
            </View>
          </View>
        </>
      ) : null}

      {panel && !locked ? (
        <View style={{ position: 'absolute', right: 0, bottom: 0, top: landscape ? 0 : '40%', width: panelW, backgroundColor: C.base200, borderLeftWidth: 1, borderTopWidth: landscape ? 0 : 1, borderColor: C.line, borderTopLeftRadius: landscape ? 0 : 24 }}>
          <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 16 + insets.top, paddingRight: 16 + insets.right, paddingBottom: 24 + insets.bottom, gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <T size={16} weight="bold" color={C.text}>{panel === 'chapters' ? 'Chapters' : 'Playback options'}</T>
                {panel === 'chapters' ? <T size={12} color={C.muted}>{`${chapters.length} chapters`}</T> : null}
              </View>
              <Btn icon="x" label="Close panel" onPress={() => setPanel(null)} />
            </View>
            {panel === 'chapters' ? chapters.map((c, i) => (
              <ChapterRow key={`${c.startTime}-${i}`} c={c} thumb={thumbs?.[i]} fallback={job.thumbnail} current={curChapter?.startTime === c.startTime}
                onPress={() => { seekTo(c.startTime); setPanel(null); }} />
            )) : (
              <>
                <Options title="Speed" items={SPEEDS.map((s) => [s, `${s}×`])} value={speed} onPick={(s) => { player.playbackRate = s; setSpeed(s); }} />
                <Options title="Aspect" items={FITS} value={fit} onPick={setFit} />
                {audioTracks.length > 1 ? <Options title="Audio track" items={audioTracks.map((t, i) => [i, trackName(t, i)])} value={audio} onPick={(i) => { player.audioTrack = audioTracks[i]; setAudio(i); }} /> : null}
                {subTracks.length ? <Options title="Subtitles" items={[[null, 'Off'], ...subTracks.map((t, i) => [i, trackName(t, i)])]} value={sub} onPick={(i) => { player.subtitleTrack = i == null ? null : subTracks[i]; setSub(i); }} /> : null}
                <Options title="A–B repeat" items={[[0, ab.length === 1 ? 'A set' : ab.length === 2 ? 'Repeating' : 'Off']]} value={ab.length ? 0 : -1} onPick={markAb} />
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

const PlayerCtx = createContext(null);

/** The player is drawn once at the app root (not in a native Modal, which left the video surface black). */
export function PlayerProvider({ children }) {
  const [cur, setCur] = useState(null);
  const api = useRef({ show: (job, onClose) => setCur({ job, onClose }), hide: () => setCur(null) }).current;
  return (
    <PlayerCtx.Provider value={api}>
      {children}
      {cur ? (
        <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, zIndex: 100, elevation: 100, backgroundColor: '#000' }}>
          <Player key={`${cur.job.id}:${cur.job.startAt || 0}`} job={cur.job} onClose={() => { const c = cur.onClose; setCur(null); c?.(); }} />
        </View>
      ) : null}
    </PlayerCtx.Provider>
  );
}

/** Same props as before: render it with a job to play, or null to close. */
export function PlayerModal({ job, onClose }) {
  const host = useContext(PlayerCtx);
  const cb = useRef(onClose);
  cb.current = onClose;
  useEffect(() => {
    if (!host) return undefined;
    if (job) host.show(job, () => cb.current?.()); else host.hide();
    return () => host.hide();
  }, [job, host]);
  return null;
}
