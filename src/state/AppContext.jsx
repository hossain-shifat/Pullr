import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useIncomingShare } from 'expo-sharing';
import { engine } from '../engine';
import { extractUrls, classifyUrl, pickBestUrl } from '../lib/urls';

const PREFS_KEY = 'pullr.prefs.v2';
const LAST_CLIP_KEY = 'pullr.lastClipboard';
const DEFAULT_PREFS = { theme: 'system', clipboardDetect: true, notifications: true };
const LIVE = ['queued', 'preparing', 'downloading', 'merging', 'embedding', 'verifying'];

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }) {
  const router = useRouter();
  const [prefs, setPrefsState] = useState(DEFAULT_PREFS);
  const [ready, setReady] = useState(false);
  const [health, setHealth] = useState(null);          // { storage: {free,total,used} }
  const [engineError, setEngineError] = useState(null);
  const [engineSettings, setEngineSettings] = useState(null);
  const [downloads, setDownloads] = useState({ active: [], completed: [] });
  const [downloadsLoaded, setDownloadsLoaded] = useState(false);
  const [media, setMedia] = useState({ status: 'idle', url: null, data: null, error: null, source: null });
  const [selectedId, setSelectedIdRaw] = useState(null);
  const [linkQueue, setLinkQueue] = useState([]);
  const [creating, setCreating] = useState(false);
  const [toast, setToast] = useState(null);
  const [clipboardUrl, setClipboardUrl] = useState(null);
  const [query, setQuery] = useState('');
  const prevStatus = useRef({});
  const analyzeSeq = useRef(0);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  const [confirmState, setConfirmState] = useState(null);
  const confirmRes = useRef(null);
  const confirm = useCallback((opts) => new Promise((resolve) => { confirmRes.current = resolve; setConfirmState(opts); }), []);
  const resolveConfirm = useCallback((v) => { const r = confirmRes.current; confirmRes.current = null; setConfirmState(null); if (r) r(v); }, []);
  const showToast = useCallback((message, tone = 'info') => setToast({ message, tone, id: Date.now() }), []);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const notify = useCallback(async (title, body, jobId) => {
    if (!prefsRef.current.notifications) return;
    try { await Notifications.scheduleNotificationAsync({ content: { title, body, data: { jobId: jobId || null } }, trigger: Platform.OS === 'android' ? { channelId: 'pullr_events' } : null }); } catch { /* permission denied */ }
  }, []);

  // channel + runtime permission (Android 13+ never shows notifications until this is granted)
  useEffect(() => {
    if (!ready) return;
    (async () => {
      try {
        if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('pullr_events', { name: 'Download events', importance: Notifications.AndroidImportance.HIGH });
        if (prefsRef.current.notifications) await Notifications.requestPermissionsAsync();
      } catch { /* ignore */ }
    })();
  }, [ready]);
  // tapping a notification opens that download
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const id = r?.notification?.request?.content?.data?.jobId;
      router.push(id ? `/details/${id}` : '/downloads');
    });
    return () => sub.remove();
  }, [router]);
  // completed / failed come straight from the engine (works even when the UI is not polling)
  useEffect(() => {
    engine.onJobEvent((kind, j) => {
      if (!prefsRef.current.notifications) return;
      try { engine.notifyEvent(kind, j); } catch { // old native build: plain notification without thumbnail
        if (kind === 'completed') notify('Download complete', j.title, j.id);
        else if (kind === 'failed') notify('Download failed', `${j.title}\n${j.error?.message || 'Something went wrong'}`, j.id);
      }
    });
    return () => engine.onJobEvent(null);
  }, [notify]);

  // ---------- preferences (UI only; engine settings live in SQLite) ----------
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(PREFS_KEY);
        if (raw) setPrefsState({ ...DEFAULT_PREFS, ...JSON.parse(raw) });
      } catch { /* defaults */ }
      setReady(true);
    })();
  }, []);

  const setPrefs = useCallback(async (patch) => {
    const next = { ...prefsRef.current, ...patch };
    prefsRef.current = next;
    setPrefsState(next);
    try { await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    if (patch.notifications) { try { await Notifications.requestPermissionsAsync(); } catch { /* ignore */ } }
  }, []);

  // ---------- engine boot / storage ----------
  const refreshHealth = useCallback(async () => {
    try {
      setHealth(await engine.health());
      setEngineSettings(await engine.getSettings());
      setEngineError(null);
      return true;
    } catch (e) { setEngineError(e); setHealth(null); return false; }
  }, []);
  useEffect(() => { if (ready) refreshHealth(); }, [ready, refreshHealth]);

  const updateEngineSettings = useCallback(async (patch) => {
    try { setEngineSettings(await engine.patchSettings(patch)); } catch (e) { showToast(e.message, 'error'); }
  }, [showToast]);

  // ---------- downloads (local jobs, persisted in SQLite) ----------
  const refreshDownloads = useCallback(async () => {
    try {
      const d = await engine.listDownloads();
      for (const j of [...d.active, ...d.completed]) {
        const before = prevStatus.current[j.id];
        if (before && before !== j.status) {
          if (j.status === 'completed') { showToast(`Downloaded: ${j.title}`, 'success'); }
          else if (j.status === 'failed') { showToast(`Failed: ${j.error?.message || j.title}`, 'error'); }
          else if (j.status === 'cancelled') showToast('Download cancelled', 'info');
        }
        prevStatus.current[j.id] = j.status;
      }
      setDownloads(d); setDownloadsLoaded(true);
    } catch (e) { setEngineError(e); }
  }, [notify, showToast]);

  const hasLive = downloads.active.some((j) => LIVE.includes(j.status));
  useEffect(() => {
    if (!ready) return undefined;
    refreshDownloads();
    const t = setInterval(refreshDownloads, hasLive ? 1000 : 5000);
    return () => clearInterval(t);
  }, [ready, hasLive, refreshDownloads]);

  const jobAction = useCallback(async (kind, id, arg) => {
    try {
      if (kind === 'pause') await engine.pause(id);
      else if (kind === 'resume') await engine.resume(id);
      else if (kind === 'cancel') await engine.cancel(id);
      else if (kind === 'retry') await engine.retry(id);
      else if (kind === 'rename') await engine.rename(id, arg);
      else if (kind === 'remove') {
        const r = await engine.remove(id);
        if (!r.fileDeleted) showToast('Record removed. The file could not be deleted; remove it from your gallery/files app.', 'info');
      } else if (kind === 'pauseAll') await engine.pauseAll();
      await refreshDownloads();
    } catch (e) { showToast(e.message, 'error'); }
  }, [refreshDownloads, showToast]);

  // ---------- analyze ----------
  const analyze = useCallback(async (rawUrl, { source = 'manual', queue = [] } = {}) => {
    const c = classifyUrl(rawUrl);
    if (c.status === 'invalid') { setMedia({ status: 'error', url: rawUrl, data: null, error: { code: 'INVALID_URL', message: 'That does not look like a valid link.' }, source }); return; }
    const seq = ++analyzeSeq.current;
    setLinkQueue(queue);
    setSelectedIdRaw(null);
    setMedia({ status: 'analyzing', url: c.url, data: null, error: null, source, preview: null });
    if (/^https?:\/\/([^/]+\.)?(youtube\.com|youtu\.be)\//i.test(c.url)) { // instant title + thumbnail while yt-dlp works
      (async () => {
        try {
          const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
          const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(c.url)}`, { signal: ctl.signal }); clearTimeout(t);
          const j = await r.json();
          if (seq === analyzeSeq.current) setMedia((m) => (m.status === 'analyzing' ? { ...m, preview: { title: j.title, thumbnail: j.thumbnail_url, author: j.author_name } } : m));
        } catch { /* optional */ }
      })();
    }
    try {
      const data = await engine.extract(c.url);
      if (seq !== analyzeSeq.current) return;
      setMedia({ status: 'ready', url: data.url, data, error: null, source });
      { // default: the previously chosen quality (nearest not above), else the highest
        const vids = [...data.options.video].sort((a, b) => b.height - a.height);
        const lastH = prefsRef.current.lastHeight;
        let pick = null;
        if (prefsRef.current.lastKind === 'audio' && data.options.audio.length) pick = data.options.audio[0];
        else if (vids.length) pick = (lastH && (vids.find((v) => v.height === lastH) || vids.find((v) => v.height < lastH))) || vids[0];
        else pick = data.options.audio[0] || null;
        setSelectedIdRaw(pick ? pick.id : (data.defaults.video || data.defaults.audio));
      }
      showToast('Analysis complete', 'success');
    } catch (e) {
      if (seq !== analyzeSeq.current) return;
      setMedia({ status: 'error', url: c.url, data: null, error: { code: e.code, message: e.message }, source });
    }
  }, [showToast]);

  const loadCommentCandidates = useCallback(() => engine.commentCandidates(media.url), [media.url]);
  const applyCommentChapters = useCallback(async (commentId) => {
    const data = await engine.useCommentChapters(media.url, commentId);
    setMedia((m) => ({ ...m, data }));
    return data;
  }, [media.url]);

  const clearMedia = useCallback(() => {
    analyzeSeq.current++;
    setMedia({ status: 'idle', url: null, data: null, error: null, source: null });
    setSelectedIdRaw(null);
    setLinkQueue([]);
  }, []);

  const analyzeNext = useCallback(() => {
    setLinkQueue((q) => {
      if (!q.length) { clearMedia(); return q; }
      const [next, ...rest] = q;
      analyze(next, { source: 'queue', queue: rest });
      return rest;
    });
  }, [analyze, clearMedia]);

  const allOptions = useMemo(() => (media.data ? [...media.data.options.audio, ...media.data.options.video] : []), [media.data]);
  const setSelectedId = useCallback((id) => {
    setSelectedIdRaw(id);
    const o = allOptions.find((x) => x.id === id);
    if (o) setPrefs(o.kind === 'audio' ? { lastKind: 'audio' } : { lastKind: 'video', lastHeight: o.height });
  }, [allOptions, setPrefs]);
  const selectedOption = useMemo(() => allOptions.find((o) => o.id === selectedId) || null, [allOptions, selectedId]);

  const startDownload = useCallback(async () => {
    if (!media.data || !selectedOption || creating) return false; // disabled until selected; no duplicate submits
    setCreating(true);
    try {
      await engine.createDownload(media.data.url, selectedOption.id);
      showToast('Download started', 'success');
      await refreshDownloads();
      analyzeNext();
      router.push('/downloads'); // only after the engine created the persistent job
      return true;
    } catch (e) {
      showToast(e.message, 'error');
      return false;
    } finally { setCreating(false); }
  }, [media.data, selectedOption, creating, refreshDownloads, analyzeNext, router, showToast]);

  const analyzeLinks = useCallback((urls) => {
    const valid = urls.map(classifyUrl).filter((c) => c.status !== 'invalid').map((c) => c.url);
    if (!valid.length) return;
    const [first, ...rest] = valid;
    analyze(first, { source: 'manual', queue: rest });
    router.push('/');
  }, [analyze, router]);

  // ---------- Android share sheet (official expo-sharing receiver) ----------
  const { sharedPayloads, clearSharedPayloads } = useIncomingShare();
  useEffect(() => {
    if (!ready || !sharedPayloads || !sharedPayloads.length) return;
    const text = sharedPayloads
      .filter((p) => !p.shareType || p.shareType === 'text' || p.shareType === 'url')
      .map((p) => p.value)
      .filter(Boolean)
      .join('\n');
    clearSharedPayloads();
    const urls = extractUrls(text).map(classifyUrl).filter((c) => c.status !== 'invalid');
    if (!urls.length) { showToast('No video link found in the shared content', 'error'); return; }
    const best = urls.find((u) => u.status === 'known') || urls[0];
    const rest = urls.filter((u) => u.url !== best.url).map((u) => u.url);
    router.replace('/');
    analyze(best.url, { source: 'share', queue: rest });
  }, [sharedPayloads, ready, clearSharedPayloads, analyze, router, showToast]);

  // ---------- clipboard detection (on foreground only; no polling) ----------
  const checkClipboard = useCallback(async () => {
    if (!prefsRef.current.clipboardDetect) return;
    try {
      if (Platform.OS === 'android' && !(await Clipboard.hasStringAsync())) return;
      const best = pickBestUrl(await Clipboard.getStringAsync());
      if (!best || best.status !== 'known') return;
      if ((await AsyncStorage.getItem(LAST_CLIP_KEY)) === best.url) return; // never show the same URL twice
      await AsyncStorage.setItem(LAST_CLIP_KEY, best.url);
      setClipboardUrl(best.url);
    } catch { /* clipboard denied or empty */ }
  }, []);
  useEffect(() => {
    if (!ready) return undefined;
    checkClipboard();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') checkClipboard(); });
    return () => sub.remove();
  }, [ready, checkClipboard]);
  const dismissClipboard = useCallback(() => setClipboardUrl(null), []);
  const acceptClipboard = useCallback(() => {
    const u = clipboardUrl; setClipboardUrl(null);
    if (u) { router.push('/'); analyze(u, { source: 'clipboard' }); }
  }, [clipboardUrl, analyze, router]);

  const value = {
    ready, prefs, setPrefs, health, engineError, refreshHealth, engineSettings, updateEngineSettings,
    downloads, downloadsLoaded, refreshDownloads, jobAction,
    media, analyze, clearMedia, analyzeLinks, linkQueue, selectedId, setSelectedId, selectedOption, allOptions,
    startDownload, creating, loadCommentCandidates, applyCommentChapters,
    confirm, confirmState, resolveConfirm,
    toast, showToast, clipboardUrl, acceptClipboard, dismissClipboard,
    query, setQuery,
    activeCount: downloads.active.filter((j) => j.status !== 'cancelled').length,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
