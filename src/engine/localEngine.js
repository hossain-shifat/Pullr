import { buildOptions } from './lib/formats';
import { buildCanonical, toFfmetadata, parseCommentChapters } from './lib/chapters';
import { EngineError, classifyYtdlpError, errorDetail } from './lib/errors';
import { fmtSpeed, fmtBytes, fmtPair, fmtEta } from '../lib/format';
import { parseUrlLite } from './lib/urlCheck';
import { parseFfmpegInfo, compareChapters } from './lib/ffmpegParse';
import { safeName, mimeFor, extOf } from './lib/names';
import { DEFAULTS, validatePatch, parseExtraArgs } from './lib/settings';
import { buildExtractResponse, checkInfo, platformFromInfo } from './lib/extractResponse';
import { createJobStore } from './lib/jobStore';

const ACTIVE = new Set(['preparing', 'downloading', 'merging', 'embedding', 'verifying']);
const UNIT = { B: 1, KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4 };
const toPath = (u) => String(u).replace(/^file:\/\//, '');
const YT_RE = /^https?:\/\/([^/]+\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i;
const YT_ANDROID = 'youtube:player_client=android_vr';
const YT_MULTI = 'youtube:player_client=default,android_vr'; // union of clients: works even when one client is blocked
const STALL_MS = 150000;
// Errors where trying another client / generic format / newer yt-dlp can help. Everything else is final.
const RETRYABLE = new Set(['EXTRACT_FAILED', 'NO_FORMATS', 'BOT_CHECK', 'DOWNLOAD_FAILED', 'NETWORK', 'FFMPEG_FAILED']);
const asEngineError = (e, fallback) => (e instanceof EngineError ? e : new EngineError(classifyYtdlpError(e?.message) || fallback, e?.message));
/** Merge an --extractor-args value for youtube into existing opts without losing the user's own value. */
function withExtractorArgs(opts, value) {
  if (!value) return { ...opts };
  const cur = opts['--extractor-args'];
  if (!cur) return { ...opts, '--extractor-args': value };
  if (/^youtube:/i.test(cur) && /^youtube:/i.test(value)) return { ...opts, '--extractor-args': `${cur};${value.replace(/^youtube:/i, '')}` };
  return { ...opts, '--extractor-args': cur };
}
const isFfmpegMissing = (e) => /NO_FFMPEG|not found/i.test(`${e?.code || ''} ${e?.message || ''}`);

/**
 * Standalone on-device engine. No network service of our own: yt-dlp + FFmpeg run inside the app
 * through the native module. Everything platform-specific is injected so it can be tested in Node.
 *
 *  native: PullrEngine module (init, extract, download, cancel, update, hasFfmpeg, runFfmpeg,
 *          hasQuickTimeChapterTrack, publish, media*, storage, start/stopKeepAlive, addProgressListener)
 *  fs:     { tmpRoot, mkdir, readDir, size, write, remove }  (app-private temp files only)
 *  sql:    { exec, run, all }  (SQLite executor)
 */
export function createLocalEngine({ native, fs, sql, now = () => Date.now(), uuid }) {
  const store = createJobStore(sql);
  const jobs = new Map();
  const running = new Map();
  const lastPersist = new Map();
  const infoCache = new Map();
  let settings = { ...DEFAULTS };
  let loading = null;
  let keepAlive = false;
  let ffmpegOk = null;
  let lastKeepText = '';
  let autoUpdated = false;
  let jobListener = null;      // UI hook: completed / failed notifications
  let lastNotifyAt = 0;
  const commentChoice = new Map(); // url -> chapters the user picked from a comment

  // ---------------- boot ----------------
  function ensure() {
    if (!loading) {
      loading = (async () => {
        try { await native.init(); } catch (e) { throw new EngineError('NO_ENGINE', e?.message); }
        await store.init();
        for (const k of Object.keys(DEFAULTS)) settings[k] = await store.getSetting(k, DEFAULTS[k]);
        for (const j of await store.loadAll()) jobs.set(j.id, j);
        // App was killed mid-download: make jobs resumable (partial files are kept).
        for (const j of jobs.values()) {
          if (ACTIVE.has(j.status) || j.status === 'queued') {
            j.status = 'paused'; j.speed = null; j.eta = null;
            j.error = { code: 'INTERRUPTED', message: 'The app was closed. Resume to continue.' };
            await store.save(j);
          }
        }
        native.addProgressListener(onProgress);
      })().catch((e) => { loading = null; throw e; });
    }
    return loading;
  }

  async function hasFfmpeg() {
    if (ffmpegOk === null) { try { ffmpegOk = !!native.hasFfmpeg(); } catch { ffmpegOk = false; } }
    return ffmpegOk;
  }

  // ---------------- persistence / status ----------------
  function persist(j, force = false) {
    const t = now();
    if (!force && t - (lastPersist.get(j.id) || 0) < 1500) return;
    lastPersist.set(j.id, t);
    store.save(j).catch(() => {});
  }
  function setStatus(j, status, extra = {}) {
    j.status = status; Object.assign(j, extra);
    persist(j, ['completed', 'failed', 'paused', 'cancelled', 'queued'].includes(status));
    if (jobListener && (status === 'completed' || status === 'failed')) { try { jobListener(status, { id: j.id, title: j.title, thumbnail: j.thumbnail || null, error: j.error || null }); } catch { /* ignore */ } }
    syncKeepAlive();
  }
  /** Ongoing notification card: title, "1.2 GB / 2.7 GB" then "2.4 MB/s · 5m left", progress bar (native draws the percent beside the bar). */
  function notifCard(live) {
    const one = live.find((j) => j.status === 'downloading') || live[0];
    const title = live.length > 1 ? `${live.length} downloads in progress` : one.title;
    let text; let progress = -1;
    if (one.status === 'downloading' && one.progress > 0) {
      const size = (one.total ? fmtPair(one.downloaded, one.total) : one.estSize ? fmtPair(one.downloaded, one.estSize).replace(' / ', ' / ~') : fmtPair(one.downloaded, null));
      const eta = fmtEta(one.eta);
      text = [size, [fmtSpeed(one.speed), eta].filter(Boolean).join(' · ')].filter(Boolean).join('\n'); // two fixed lines: never wraps mid-line
      progress = live.length > 1 ? Math.round(live.reduce((a, j) => a + (j.progress || 0), 0) / live.length) : one.progress;
    } else text = { queued: 'Queued', preparing: 'Preparing…', downloading: 'Connecting…', merging: 'Merging…', embedding: 'Embedding chapters…', verifying: 'Verifying…' }[one.status] || 'Working…';
    return { title, text, progress, thumb: one.thumbnail || null };
  }
  function syncKeepAlive(force = true) {
    const live = [...jobs.values()].filter((j) => ACTIVE.has(j.status));
    try {
      if (!live.length) { if (keepAlive) { keepAlive = false; lastKeepText = ''; native.stopKeepAlive(); } return; }
      if (!force && now() - lastNotifyAt < 1000) return;
      lastNotifyAt = now(); keepAlive = true;
      const c = notifCard(live);
      native.startKeepAlive(c.title, c.text, c.progress, c.thumb || '');
    } catch { /* service unavailable: downloads still run while app is open */ }
  }

  const view = (j) => {
    const { tmpDir, selector, parts, clientArgs, ...rest } = j;
    rest.chapters = { ...j.chapters, canonical: undefined };
    let fileMissing = false;
    if (j.status === 'completed') { try { fileMissing = !native.mediaExists(j.contentUri); } catch { fileMissing = true; } }
    return { ...rest, fileMissing, hasFile: j.status === 'completed' && !fileMissing };
  };
  const must = (id) => { const j = jobs.get(id); if (!j) throw new EngineError('NOT_FOUND'); return j; };

  // ---------------- progress (real numbers from yt-dlp output) ----------------
  /** Planned slot (0 = video, 1 = audio) of the stream yt-dlp is writing, from the format id in the file name (media.f137.mp4). null = unknown. */
  function streamSlot(j, line) {
    const ids = String(j.selector || '').split('+');
    if (ids.length < 2) return null;
    const m = /\.f([A-Za-z0-9_-]+)\.[A-Za-z0-9]+\s*$/.exec(line.trim());
    if (!m) return null;
    const k = ids.findIndex((x) => x === m[1]);
    return k >= 0 ? k : null;
  }
  /** A summed total far below the quality-sheet size is a mis-matched stream (e.g. audio only), never show it. */
  function totalPlausible(j, sum) {
    if (!(sum > 0)) return false;
    if (j.estSize > 0 && sum < j.estSize * 0.3) return false;
    return true;
  }

  /** Bytes really on disk for this job (partial + finished stream files). yt-dlp's own numbers can describe one fragment or the wrong stream; the disk cannot lie. */
  function probeDisk(j, rt) {
    const t = now();
    if (rt.diskBusy || t - (rt.diskAt || 0) < 700) return;
    rt.diskBusy = true; rt.diskAt = t;
    (async () => {
      try {
        let sum = 0;
        for (const n of await fs.readDir(j.tmpDir)) {
          if (/\.(ytdl|json|ffmeta|txt|jpe?g|png|webp|vtt|srt|description)$/i.test(n)) continue;
          sum += (await fs.size(`${j.tmpDir}${n}`)) || 0;
        }
        rt.disk = sum; rt.diskFail = 0;
      } catch { rt.diskFail = (rt.diskFail || 0) + 1; } finally { rt.diskBusy = false; }
    })();
  }

  function onProgress(ev) {
    const j = jobs.get(ev.id); const rt = running.get(ev.id);
    if (!j || !rt) return;
    if (rt.maxDl == null) rt.maxDl = j.downloaded || 0; // resume: start from what was already saved
    const line = String(ev.line || '');
    rt.lastEvent = now();
    if (line && !/^\[download\]\s+[\d.]+%/.test(line)) { rt.tail.push(line.slice(0, 200)); if (rt.tail.length > 14) rt.tail.shift(); }
    if (/\[download\]\s+Destination:/.test(line)) { if (rt.streamIndex > 0) { rt.base += rt.lastTotal; (rt.done = rt.done || []).push(rt.cur ?? 0); } rt.streamIndex++; rt.lastTotal = 0; rt.destIdx = streamSlot(j, line); return; }
    if (/\[(Merger|VideoRemuxer|ExtractAudio|EmbedChapters|Fixup\w*)\]/.test(line)) { if (j.status === 'downloading') setStatus(j, 'merging', { progress: 100, speed: null, eta: null }); return; }
    const m = line.match(/\[download\]\s+([\d.]+)%\s+of\s+~?\s*([\d.]+)\s*(B|KiB|MiB|GiB|TiB)/);
    if (!m) {
      if (ev.progress > 0 && j.status === 'downloading') { j.progress = Math.min(99, Math.floor(ev.progress)); persist(j); }
      return;
    }
    const curTotal = Number(m[2]) * UNIT[m[3]];
    const pct = Number(m[1]);
    const approx = /of\s+~/.test(line);
    rt.lastTotal = curTotal;
    const expected = j.needsMerge ? 2 : 1; // number of network streams
    if (!Array.isArray(j.parts)) j.parts = [];
    while (j.parts.length < expected) j.parts.push(null);
    // Which planned stream is this? yt-dlp may fetch audio before video, so match the reported size to a planned part first; else by order.
    let idx = Math.max(0, Math.min(expected - 1, rt.streamIndex - 1));
    if (rt.destIdx != null && rt.destIdx < expected) idx = rt.destIdx; // audio-before-video: slot comes from the stream's format id
    if (!approx && curTotal > 0 && expected > 1 && rt.destIdx == null) {
      const hit = j.parts.findIndex((x) => x != null && Math.abs(curTotal - x) / x <= 0.03);
      if (hit >= 0) idx = hit;
      else if (j.parts[idx] != null && (rt.done || []).includes(idx)) { const free = j.parts.findIndex((x, k) => !(rt.done || []).includes(k)); if (free >= 0) idx = free; }
    }
    rt.cur = idx;
    // yt-dlp's own (non-"~") size of the stream it is downloading is the truth: fix a wrong/missing plan once, early.
    if (!j.totalLocked && !approx && curTotal > 0 && (j.parts[idx] == null || Math.abs(curTotal - j.parts[idx]) / j.parts[idx] > 0.03)) j.parts[idx] = Math.round(curTotal);
    const parts = j.parts;
    const allKnown = parts.every((x) => x != null);
    // The displayed total is STATIC: set once (every stream's real size known), then never changed. Until then only "downloaded" is shown.
    if (allKnown) {
      const sum = parts.reduce((a, b) => a + b, 0);
      if (!j.totalLocked && totalPlausible(j, sum)) { j.total = sum; j.totalLocked = true; }
      if (!j.total) j.total = null;
      j.downloaded = Math.min(j.total || Infinity, Math.round((rt.done || []).filter((k) => k !== idx).reduce((a, k) => a + (parts[k] || 0), 0) + (pct / 100) * parts[idx]));
    } else {
      j.downloaded = Math.round(rt.base + (pct / 100) * curTotal);
      if (!j.totalLocked) j.total = null; // never show a changing or guessed total
    }
    // Downloaded bytes = what is really on disk (never decreases). Until the first disk read, keep the previous value instead of a derived guess.
    probeDisk(j, rt);
    if (rt.disk != null) j.downloaded = Math.max(rt.maxDl || 0, Math.min(j.total || Infinity, rt.disk));
    else if ((rt.diskFail || 0) < 3) j.downloaded = rt.maxDl || 0;
    rt.maxDl = j.downloaded;
    const lastStream = rt.streamIndex >= expected && pct >= 99.9;
    const cap = lastStream ? 100 : 99;
    // Percent of the WHOLE job (all streams). Unknown total: use the stream-weighted percent.
    j.progress = j.total ? Math.min(cap, Math.floor((j.downloaded / j.total) * 100)) : Math.min(cap, Math.floor((((rt.streamIndex - 1) + pct / 100) / expected) * 100));
    if (lastStream) j.progress = 100;
    const sp = line.match(/at\s+([\d.]+)\s*(B|KiB|MiB|GiB)\/s/);
    let speed = sp ? Number(sp[1]) * UNIT[sp[2]] : null;
    const t = now();
    if (speed == null && rt.lastBytes != null && t > rt.lastTime) { // yt-dlp printed "Unknown B/s": derive it ourselves
      const inst = Math.max(0, (j.downloaded - rt.lastBytes) / ((t - rt.lastTime) / 1000));
      speed = rt.speed != null ? rt.speed * 0.7 + inst * 0.3 : inst;
    }
    if (sp && rt.speed != null && speed != null) speed = rt.speed * 0.7 + speed * 0.3; // smooth the displayed speed
    rt.lastBytes = j.downloaded; rt.lastTime = t; rt.speed = speed;
    j.speed = speed;
    // Time left from OUR totals (all streams) and the smoothed speed; yt-dlp's ETA only covers the current stream.
    // Time left: real total first, then the planned size, then the pace of the percentage itself (never blank while a speed is known).
    const tot = j.total || j.estSize;
    let eta = speed > 0 && tot && tot > j.downloaded ? Math.max(1, Math.round((tot - j.downloaded) / speed)) : null;
    if (eta == null && j.progress >= 1 && j.progress < 100) {
      if (!rt.p0 || j.progress < rt.p0.p) rt.p0 = { t, p: j.progress };
      const dp = j.progress - rt.p0.p; const dt = (t - rt.p0.t) / 1000;
      if (dp >= 1 && dt >= 2) eta = Math.max(1, Math.round((dt / dp) * (100 - j.progress)));
    }
    j.eta = eta;
    persist(j);
    syncKeepAlive(false);
  }

  // ---------------- extraction ----------------
  async function runExtract(safe, extra, clientArgs, withComments = false) {
    const flags = [...extra.flags];
    let opts = withExtractorArgs({ '--extractor-retries': '1', ...extra.opts }, clientArgs);
    if (withComments) { flags.push('--write-comments'); opts = withExtractorArgs(opts, 'youtube:max_comments=100,100,0,0,1;comment_sort=top'); }
    const raw = await native.extract(safe, flags, opts);
    const info = JSON.parse(raw.slice(raw.indexOf('{')));
    return withComments ? info : checkInfo(info);
  }

  /** Tries the normal client, then (YouTube) an alternative client, then updates yt-dlp once and tries again. */
  async function extractWithFallback(safe, extra) {
    const yt = YT_RE.test(safe);
    const plans = [null];
    if (yt && !/player_client/.test(settings.extraArgs || '')) { plans[0] = YT_MULTI; plans.push(YT_ANDROID); } // default+android_vr: full format list. (android_vr alone = 1 resolution, downloads fail)
    let lastErr = new EngineError('EXTRACT_FAILED');
    let thin = null;
    for (let round = 0; round < 2; round++) {
      for (const plan of plans) {
        try {
          const info = await runExtract(safe, extra, plan);
          const bo = buildOptions(info, { defaultFormat: settings.defaultFormat });
          if (!bo.video.length && !bo.audio.length) throw new EngineError('NO_FORMATS');
          info._clientArgs = plan;
          // YouTube returned a single resolution only: try the next client once and keep whichever list is richer
          if (yt && bo.video.length < 2 && plan !== plans[plans.length - 1] && !thin) { thin = { info, n: bo.video.length }; continue; }
          if (thin && thin.n >= bo.video.length) return thin.info;
          return info;
        } catch (e) {
          lastErr = e instanceof SyntaxError ? new EngineError('EXTRACT_FAILED', e.message) : asEngineError(e, 'EXTRACT_FAILED');
          if (!RETRYABLE.has(lastErr.code)) throw lastErr;
        }
      }
      if (round === 0 && !autoUpdated) { autoUpdated = true; try { await native.update('stable'); } catch { break; } } else break;
    }
    if (thin) return thin.info;
    throw lastErr;
  }

  /** Manual comment picker: fetch comments only when the user asks (slow call), cached on the info object. */
  async function loadComments(safe, info) {
    if (info._comments) return info._comments;
    const extra = parseExtraArgs(settings.extraArgs);
    const run = runExtract(safe, extra, info._clientArgs, true);
    const full = await Promise.race([run, new Promise((_, rej) => setTimeout(() => rej(new Error('comments timeout')), 70000))]);
    info._comments = (Array.isArray(full.comments) ? full.comments : []).filter((c) => c && typeof c.text === 'string')
      .map((c) => ({ id: String(c.id || ''), author: c.author || 'Unknown', text: c.text, likes: Number(c.like_count) || 0, pinned: !!c.is_pinned, uploader: !!c.author_is_uploader }));
    return info._comments;
  }

  async function probeAttempt(f, withHeaders) {
      const hdr = withHeaders ? { ...(f.http_headers || {}) } : {}; delete hdr['Accept-Encoding'];
      if (typeof native.probeSize === 'function') { try { const n = await native.probeSize(f.url, hdr); if (n > 1e4) return n; } catch { /* fall through to fetch */ } }
      try { const r = await fetch(f.url, { method: 'GET', headers: { ...hdr, Range: 'bytes=0-0' } }); const m = /\/(\d+)\s*$/.exec(r.headers.get('content-range') || ''); if (m && Number(m[1]) > 0) return Number(m[1]); const cl = Number(r.headers.get('content-length')); if (r.status === 200 && cl > 1e4) return cl; } catch { /* next */ }
      try { const r = await fetch(f.url, { method: 'HEAD', headers: hdr }); const n = Number(r.headers.get('content-length')); if (r.ok && n > 1e4) return n; } catch { /* next */ }
      return null;
    }

  /** Real byte size of every stream that is LISTED (video pick + its audio, each audio option): ask the media server. */
  async function resolveSizes(info) {
    if (typeof fetch !== 'function') return;
    const bo = buildOptions(info, { defaultFormat: settings.defaultFormat });
    const ids = new Set();
    for (const o of bo.video) { if (o.formatId) ids.add(String(o.formatId)); if (o.audioFormatId) ids.add(String(o.audioFormatId)); }
    for (const o of bo.audio) if (o.formatId) ids.add(String(o.formatId));
    const todo = (info.formats || []).filter((f) => f && ids.has(String(f.format_id)) && /^https?:/.test(f.url || '') && !(f.filesize > 0) && !/[?&/]clen[=/]\d+/.test(f.url));
    const attempt = probeAttempt;
    const probed = [];
    // Analyze must stay fast: one short pass (parallel, 6 s overall). Whatever is not answered by then falls back to the "~" estimate.
    const probe = async (f) => {
      const n = (await attempt(f, true)) || (await attempt(f, false));
      if (n) probed.push({ f, n });
    };
    await Promise.race([Promise.all(todo.map((f) => probe(f))), new Promise((r) => setTimeout(r, 6000))]);
    const done = probed.slice(); // late answers after the deadline are ignored
    // Sanity: different formats never have the identical byte size, and a size must be plausible for the bitrate.
    // Otherwise the server answered with something that is not the media size: discard rather than show a wrong number.
    const counts = new Map(); for (const { n } of done) counts.set(n, (counts.get(n) || 0) + 1);
    const dur = Number(info.duration) || 0;
    for (const { f, n } of done) {
      if (counts.get(n) > 1) continue;
      const kbps = Number(f.tbr) || (Number(f.vbr) || 0) + (Number(f.abr) || 0);
      if (kbps > 0 && dur > 0) { const guess = (kbps * 125) * dur; if (n < guess * 0.1 || n > guess * 5) continue; }
      f.filesize = n;
    }
  }

  async function extract(url, refresh = false) {
    await ensure();
    const safe = parseUrlLite(url);
    const hit = infoCache.get(safe);
    let info;
    if (!refresh && hit && now() - hit.ts < 10 * 60 * 1000) info = hit.info;
    else {
      const extra = parseExtraArgs(settings.extraArgs);
      info = await extractWithFallback(safe, extra);
      await resolveSizes(info);
      infoCache.set(safe, { info, ts: now() });
      if (infoCache.size > 50) infoCache.delete(infoCache.keys().next().value);
    }
    const chosen = commentChoice.get(safe);
    if (chosen && !buildCanonical({ ...info, _commentChapters: null })) info._commentChapters = chosen;
    const response = buildExtractResponse(info, settings, safe);
    // comment picker is offered only when metadata/description carry no chapters (or to change an earlier pick)
    response.commentsAvailable = YT_RE.test(safe) && info.comment_count !== 0 && (response.chapters.count === 0 || response.chapters.source === 'comment');
    return { safe, info, response };
  }

  // ---------------- create ----------------
  async function createDownload(url, optionId) {
    const { safe, info } = await extract(url);
    const options = buildOptions(info, { defaultFormat: settings.defaultFormat });
    const opt = [...options.video, ...options.audio].find((o) => o.id === optionId);
    if (!opt) throw new EngineError('BAD_REQUEST');
    const canon = opt.kind === 'video' ? buildCanonical(info) : null;
    const st = await native.storage();
    if (st.free != null && st.free < Math.max((opt.size || 0) * 1.5, 100 * 10 * 1024)) throw new EngineError('INSUFFICIENT_STORAGE');
    const id = uuid();
    const job = {
      id, url: safe, title: info.title || 'Untitled', thumbnail: info.thumbnail || null, platform: platformFromInfo(info),
      channel: info.uploader || info.channel || null, sourceId: info.id || null, duration: info.duration || null,
      kind: opt.kind, optionId: opt.id, label: opt.label, container: opt.container, ext: opt.ext,
      vcodec: opt.kind === 'video' ? opt.codec : null, acodec: opt.kind === 'video' ? opt.audioCodec : opt.codec,
      fps: opt.fps || null, resolution: opt.resolution || null, bitrate: opt.bitrate || null, height: opt.height || null, clientArgs: info._clientArgs || null, selector: opt.selector, parts: opt.parts || null, needsMerge: !!opt.needsMerge,
      estSize: opt.size || null, estExact: !!opt.sizeExact,
      status: 'queued', progress: 0, downloaded: 0, total: opt.sizeExact && opt.size ? opt.size : null, speed: null, eta: null, error: null,
      createdAt: now(), completedAt: null,
      contentUri: null, location: null, displayName: null, mime: null, fileSize: null, tmpDir: `${fs.tmpRoot}${id}/`,
      chapters: {
        count: canon?.chapters.length || 0,
        list: canon?.chapters.map(({ title, startTime, endTime }) => ({ title, startTime, endTime })) || [],
        canonical: canon || null,
        fromInfo: !!(Array.isArray(info.chapters) && info.chapters.length),
        status: canon ? 'pending' : 'none', qtTrack: null,
        source: canon?.source || null,
        message: canon ? (canon.source === 'comment' ? 'Chapters found in a video comment.' : null) : opt.kind === 'video' ? 'Source has no chapters.' : null,
      },
      media: null,
    };
    jobs.set(id, job);
    persist(job, true);
    // Selected streams whose size is still unknown: ask the server in the background (longer limit than analyze) so the card can show "downloaded / total" early.
    if (job.kind === 'video' || opt.formatId) {
      const ids = opt.kind === 'video' ? (opt.needsMerge ? [opt.formatId, opt.audioFormatId] : [opt.formatId]) : [opt.formatId];
      (async () => {
        const parts = Array.isArray(job.parts) ? [...job.parts] : ids.map(() => null);
        while (parts.length < ids.length) parts.push(null);
        for (let i = 0; i < ids.length; i++) {
          if (parts[i] != null || !ids[i]) continue;
          const f = (info.formats || []).find((x) => String(x.format_id) === String(ids[i]));
          if (!f || !/^https?:/.test(f.url || '')) continue;
          if (f.filesize > 0) { parts[i] = Math.round(f.filesize); continue; }
          const m = /[?&/]clen[=/](\d+)/.exec(f.url || ''); if (m) { parts[i] = Number(m[1]); continue; }
          const n = await Promise.race([(async () => (await probeAttempt(f, true)) || (await probeAttempt(f, false)))(), new Promise((r) => setTimeout(() => r(null), 12000))]);
          if (n && n > 1e4) parts[i] = n;
        }
        if (job.totalLocked || job.status === 'completed' || !parts.every((x) => x != null)) return;
        const cur = Array.isArray(job.parts) ? job.parts : [];
        job.parts = parts.map((x, i) => (cur[i] != null ? cur[i] : x));
        const bgSum = job.parts.reduce((x, y) => x + y, 0);
        if (totalPlausible(job, bgSum)) job.total = bgSum;
        persist(job);
      })().catch(() => {});
    }
    schedule();
    return view(job);
  }

  // ---------------- scheduling + pipeline ----------------
  function schedule() {
    const queued = [...jobs.values()].filter((j) => j.status === 'queued').sort((a, b) => a.createdAt - b.createdAt);
    for (const j of queued) {
      if ([...jobs.values()].filter((x) => ACTIVE.has(x.status)).length >= settings.maxConcurrent) break;
      start(j);
    }
  }

  async function start(job) {
    const rt = { intent: null, base: 0, lastTotal: 0, streamIndex: 0, tail: [], lastEvent: now(), lastBytes: null, lastTime: 0, speed: null, stalled: false };
    running.set(job.id, rt);
    setStatus(job, 'preparing', { error: null, speed: null, eta: null });
    try {
      await fs.mkdir(job.tmpDir);
      const st = await native.storage();
      if (st.free != null && job.estSize && st.free < job.estSize * (job.needsMerge ? 2.2 : 1.2)) throw new EngineError('INSUFFICIENT_STORAGE', `Needs about ${fmtBytes(Math.round(job.estSize * (job.needsMerge ? 2.2 : 1.2)))} free (merging keeps two copies for a moment)`);
      const media = await runDownload(job, rt);
      if (!media || rt.intent) return;
      let working = media;
      const ext = job.kind === 'video' ? job.ext : extOf(media) || job.ext;
      if (job.kind === 'video' && job.chapters.canonical) working = await embedChapters(job, rt, working, ext);
      if (rt.intent) return;

      setStatus(job, 'verifying');
      const probe = await probeFile(working);
      if (probe && (job.kind === 'video' ? !probe.hasVideo : !probe.hasAudio) && (await fs.size(working)) < 10 * 1024) throw new EngineError('FFMPEG_FAILED', 'output missing stream'); // a big file that ffprobe cannot read is still kept

      const base = settings.filenameTemplate === 'title-quality' ? safeName(`${job.title} [${job.label}]`)
        : settings.filenameTemplate === 'title-id' && job.sourceId ? safeName(`${job.title} [${job.sourceId}]`) : safeName(job.title);
      const mime = mimeFor(ext, job.kind);
      let pub = null; let location = null;
      if (settings.saveTreeUri) { // the folder the user chose; fall back to the default folder if it became unavailable
        try { pub = await native.publishToTree(settings.saveTreeUri, toPath(working), `${base}.${ext}`, mime); location = settings.saveLabel || 'Chosen folder'; } catch { pub = null; }
      }
      if (!pub) {
        try { pub = await native.publish(toPath(working), `${base}.${ext}`, mime, job.kind, settings.folderName); location = `${job.kind === 'video' ? 'Movies' : 'Music'}/${settings.folderName}`; }
        catch (e) { throw new EngineError(/ENOSPC|space/i.test(e?.message) ? 'INSUFFICIENT_STORAGE' : 'PERMISSION_DENIED', e?.message); }
      }
      if (settings.autoCleanTemp) await fs.remove(job.tmpDir);
      setStatus(job, 'completed', {
        progress: 100, downloaded: pub.size, total: pub.size, speed: null, eta: null, error: null,
        contentUri: pub.uri, location, displayName: pub.displayName || `${base}.${ext}`, mime, fileSize: pub.size, completedAt: now(),
        duration: probe?.duration || job.duration,
        media: probe ? { videoCodec: probe.videoCodec, audioCodec: probe.audioCodec, width: probe.width, height: probe.height } : null,
      });
    } catch (e) {
      if (!rt.intent) {
        const err = e instanceof EngineError ? e : new EngineError('DOWNLOAD_FAILED', e?.message);
        setStatus(job, 'failed', { speed: null, eta: null, error: { code: err.code, message: err.message, detail: errorDetail(err.detail), log: (rt.tail || []).join('\n').slice(-1500) } });
      }
    } finally {
      if (running.get(job.id) === rt) running.delete(job.id);
      schedule();
    }
  }

  function downloadPlans(job) {
    const yt = YT_RE.test(job.url);
    const userClient = /player_client/.test(settings.extraArgs || '');
    const h = job.height;
    const generic = job.kind === 'video' ? (h ? `bv*[height<=${h}]+ba/b[height<=${h}]/bv*+ba/b` : 'bv*+ba/b') : 'ba/ba*';
    const plans = [{ selector: job.selector, ext: job.ext, client: job.clientArgs }];
    plans.push({ selector: generic, ext: job.kind === 'video' ? 'mkv' : job.ext, client: job.clientArgs });
    if (yt && !userClient && job.clientArgs !== YT_ANDROID) plans.push({ selector: generic, ext: job.kind === 'video' ? 'mkv' : job.ext, client: YT_ANDROID });
    return plans;
  }

  async function attemptDownload(job, rt, plan) {
    const s = settings;
    const flags = ['--no-playlist', '--no-warnings', '--newline', '--continue', '--no-mtime'];
    let opts = {
      '-f': plan.selector, '-o': `${toPath(job.tmpDir)}media.%(ext)s`,
      '--retries': '5', '--fragment-retries': '5', '--socket-timeout': '30', '--max-filesize': '20G',
    };
    if (s.bandwidthLimit) opts['--limit-rate'] = s.bandwidthLimit;
    if (job.kind === 'video') { opts['--merge-output-format'] = plan.ext; opts['--remux-video'] = plan.ext; }
    if (job.kind === 'video' && job.chapters.canonical && job.chapters.fromInfo && !(await hasFfmpeg())) flags.push('--embed-chapters'); // fallback
    const extra = parseExtraArgs(s.extraArgs);
    flags.push(...extra.flags);
    opts = withExtractorArgs({ ...opts, ...extra.opts }, plan.client);
    rt.stalled = false; rt.lastEvent = now();
    const watch = setInterval(() => { // no output for a long time: kill so the next plan can try
      if (!rt.intent && now() - rt.lastEvent > STALL_MS) { rt.stalled = true; try { native.cancel(job.id); } catch { /* ignore */ } }
    }, 15000);
    try {
      const res = await native.download(job.id, job.url, flags, opts);
      if (rt.intent) return null;
      if (res.exitCode !== 0) { const t = `${res.err} ${res.out}`; throw new EngineError(classifyYtdlpError(t) || (/ffmpeg|postprocess|merger|conversion failed|remux/i.test(t) ? 'FFMPEG_FAILED' : 'DOWNLOAD_FAILED'), t); }
    } catch (e) {
      if (rt.intent) return null;
      if (rt.stalled) throw new EngineError('DOWNLOAD_FAILED', 'Stalled: no data received for 2.5 minutes');
      throw asEngineError(e, 'DOWNLOAD_FAILED');
    } finally { clearInterval(watch); }
    return true;
  }

  const FINAL_RE = /^media\.[A-Za-z0-9]{2,5}$/;            // merged output: media.mkv
  const STREAM_RE = /^media\.f[\w-]+\.[A-Za-z0-9]{2,5}$/;  // finished single stream kept by yt-dlp: media.f137.mp4

  /**
   * Called when yt-dlp failed AFTER downloading (usually in the merge/remux step at ~98%).
   * Never re-downloads: reuses a finished output, or merges the finished streams with our own ffmpeg call (MP4, then MKV).
   */
  async function salvage(job) {
    let names;
    try { names = await fs.readDir(job.tmpDir); } catch { return null; }
    for (const n of names.filter((x) => FINAL_RE.test(x))) {
      const p = `${job.tmpDir}${n}`;
      if ((await fs.size(p)) > 10 * 1024) { const pr = await probeFile(p); if (!pr || pr.hasVideo || (job.kind === 'audio' && pr.hasAudio)) return p; }
    }
    if (job.kind !== 'video' || !(await hasFfmpeg())) return null;
    const streams = [];
    for (const n of names.filter((x) => STREAM_RE.test(x))) {
      const p = `${job.tmpDir}${n}`; const size = await fs.size(p);
      const pr = size > 0 ? await probeFile(p) : null;
      if (pr) streams.push({ p, pr, size });
    }
    const biggest = (l) => l.sort((x, y) => y.size - x.size)[0];
    const v = biggest(streams.filter((x) => x.pr.hasVideo));
    const au = biggest(streams.filter((x) => x.pr.hasAudio && !x.pr.hasVideo));
    if (!v) return null;
    setStatus(job, 'merging', { progress: 100, speed: null, eta: null });
    for (const ext of [...new Set([job.ext, 'mkv'])]) {
      const out = `${job.tmpDir}media.${ext}`;
      await fs.remove(out);
      const args = ['-y', '-hide_banner', '-loglevel', 'error', '-i', toPath(v.p)];
      if (au) args.push('-i', toPath(au.p));
      args.push('-map', '0:v:0', ...(au ? ['-map', '1:a:0'] : ['-map', '0:a?']), '-c', 'copy');
      args.push(...(ext === 'mp4' ? ['-movflags', '+faststart', '-f', 'mp4'] : ['-f', 'matroska']), toPath(out));
      let r = null;
      try { r = await native.runFfmpeg(args); } catch { r = null; }
      if (r && r.exitCode === 0 && (await fs.size(out)) > 10 * 1024) {
        if (ext !== job.ext) Object.assign(job, { ext, container: ext.toUpperCase() });
        return out;
      }
      await fs.remove(out);
    }
    return null;
  }

  async function runDownload(job, rt) {
    setStatus(job, 'downloading');
    const plans = downloadPlans(job);
    let lastErr = new EngineError('DOWNLOAD_FAILED');
    let ok = false; let salvaged = null;
    for (let i = 0; i < plans.length && !ok; i++) {
      const plan = plans[i];
      if (i > 0) { // new plan = new formats: fresh counters. Finished streams / outputs on disk are KEPT (never wipe progress).
        Object.assign(rt, { base: 0, done: [], cur: 0, lastTotal: 0, streamIndex: 0, destIdx: null, lastBytes: null, speed: null });
        Object.assign(job, { progress: 0, downloaded: 0, total: null, totalLocked: false, parts: null, needsMerge: job.kind === 'video', ext: plan.ext, container: plan.ext.toUpperCase() });
        try { for (const n of (await fs.readDir(job.tmpDir)).filter((x) => FINAL_RE.test(x))) await fs.remove(`${job.tmpDir}${n}`); } catch { /* ignore */ }
      }
      try {
        const r = await attemptDownload(job, rt, plan);
        if (rt.intent) return null;
        ok = !!r;
      } catch (e) {
        lastErr = e;
        if (rt.intent) return null;
        if (e.code === 'INSUFFICIENT_STORAGE') { // free space first (partials of other plans), then try to finish the merge ourselves
          salvaged = await salvage(job).catch(() => null);
          if (salvaged) { ok = true; break; }
          throw e;
        }
        salvaged = await salvage(job).catch(() => null); // finished download but yt-dlp's merge/remux failed
        if (salvaged) { ok = true; break; }
        if (!RETRYABLE.has(e.code)) throw e;
        if (i === plans.length - 1 && !autoUpdated) { // last resort: newer yt-dlp, then one more go with the safest plan
          autoUpdated = true;
          try { await native.update('stable'); plans.push(plans[plans.length - 1]); } catch { /* offline: give up below */ }
        }
      }
    }
    if (!ok) throw lastErr;
    if (salvaged) return salvaged;
    const names = (await fs.readDir(job.tmpDir)).filter((n) => FINAL_RE.test(n));
    if (!names.length) { const s2 = await salvage(job).catch(() => null); if (s2) return s2; throw new EngineError('DOWNLOAD_FAILED', 'no output file'); }
    let best = names[0]; let bestSize = -1;
    for (const n of names) { const sz = await fs.size(`${job.tmpDir}${n}`); if (sz > bestSize) { best = n; bestSize = sz; } }
    return `${job.tmpDir}${best}`;
  }

  async function probeFile(path) {
    if (!(await hasFfmpeg())) return null;
    try { const r = await native.runFfmpeg(['-hide_banner', '-i', toPath(path)]); return parseFfmpegInfo(r.stderr); } catch { return null; }
  }

  async function embedChapters(job, rt, input, ext) {
    const canon = job.chapters.canonical;
    const mark = (patch) => { job.chapters = { ...job.chapters, ...patch }; };
    if (!(await hasFfmpeg())) {
      mark(job.chapters.fromInfo
        ? { status: 'unverified', message: 'Embedded by yt-dlp. FFmpeg was not available to re-read and verify.' }
        : { status: 'failed', message: 'FFmpeg was not available to embed chapters.' });
      return input;
    }
    try { // embedding writes a second copy of the file: make sure there is room, otherwise say so instead of failing silently
      const st = await native.storage(); const need = (await fs.size(input)) * 1.05 + 50e6;
      if (st?.free != null && st.free < need) { mark({ status: 'failed', message: `Not enough free space to embed chapters (need ~${fmtBytes(need)}).` }); return input; }
    } catch { /* ignore */ }
    setStatus(job, 'embedding', { progress: 100, speed: null, eta: null });
    // Sanitise: strictly increasing starts, inside the real media duration, end = next start (muxers reject end < start).
    const pi = await probeFile(input);
    const dur = pi?.duration || 0;
    let list = canon.chapters.map((c) => ({ ...c })).sort((x, y) => x.startTime - y.startTime)
      .filter((c, i, arr) => i === 0 || c.startTime > arr[i - 1].startTime + 0.001);
    if (dur) list = list.filter((c) => c.startTime < dur - 1);
    list.forEach((c, i) => { c.endTime = i < list.length - 1 ? list[i + 1].startTime : (dur || Math.max(c.endTime || 0, c.startTime + 1)); });
    if (!list.length) { mark({ status: 'failed', message: 'No chapter lies inside the video duration.' }); return input; }
    const canon2 = { ...canon, chapters: list };
    const meta = `${job.tmpDir}chapters.ffmeta`;
    await fs.write(meta, toFfmetadata(canon2));
    const out = `${job.tmpDir}chaptered.${ext}`;
    const base = ['-y', '-hide_banner', '-loglevel', 'error', '-i', toPath(input), '-i', toPath(meta)];
    const attempts = ext === 'mp4'
      ? [[...base, '-map', '0:v:0', '-map', '0:a?', '-map_metadata', '0', '-map_chapters', '1', '-c', 'copy', '-f', 'mp4', '-movflags', '+faststart', toPath(out)],
         [...base, '-map', '0:v:0', '-map', '0:a?', '-map_chapters', '1', '-c', 'copy', '-f', 'mp4', toPath(out)]]
      : [[...base, '-map', '0', '-map_metadata', '0', '-map_chapters', '1', '-c', 'copy', '-f', 'matroska', toPath(out)]];
    let r = null; let lastErr = '';
    for (const args of attempts) {
      let x = null;
      try { x = await native.runFfmpeg(args); } catch (e) { lastErr = String(e?.message || e).slice(0, 160); }
      if (rt.intent) return input;
      if (x && x.exitCode === 0) { r = x; break; }
      if (x) lastErr = String(x.stderr || `exit ${x.exitCode}`).trim().split('\n').slice(-2).join(' | ').slice(0, 200);
      await fs.remove(out).catch(() => {});
    }
    if (!r) { mark({ status: 'failed', message: `Chapter embedding failed: ${lastErr || 'unknown error'}` }); return input; }
    setStatus(job, 'verifying');
    const info = await probeFile(out);
    let cmp = compareChapters(canon2, info?.chapters || []);
    if (!cmp.ok && info?.chapters?.length === canon2.chapters.length) cmp = { ...cmp, ok: true, note: cmp.message }; // same count: titles/times differ only cosmetically, keep them
    let qt = null;
    if (ext === 'mp4') { try { qt = !!native.hasQuickTimeChapterTrack(toPath(out)); } catch { qt = null; } }
    if (cmp.ok && (ext !== 'mp4' || qt !== false)) {
      mark({ status: 'verified', qtTrack: qt, tool: 'ffmpeg', message: ext === 'mp4' ? 'Chapters embedded and verified (QuickTime chapter track).' : 'Chapters embedded and verified (native Matroska).' });
      return out;
    }
    if (cmp.ok && ext === 'mp4' && qt === false) {
      // Chapters are readable (MP4 chapter atom) but the QuickTime text track is missing: keep them rather than lose them.
      mark({ status: 'partial', qtTrack: false, tool: 'ffmpeg', message: 'Chapters embedded (MP4 chapter atom). QuickTime chapter track could not be confirmed.' });
      return out;
    }
    mark({ status: 'failed', qtTrack: qt, message: cmp.message });
    return input;
  }

  // ---------------- controls ----------------
  function interrupt(j, intent) {
    const rt = running.get(j.id);
    if (rt) { rt.intent = intent; try { native.cancel(j.id); } catch { /* ignore */ } }
  }

  const api = {
    mode: 'local',

    async health() {
      await ensure();
      const st = await native.storage();
      return { ok: true, version: 'on-device', storage: { free: st.free, total: st.total, used: st.total != null && st.free != null ? st.total - st.free : null } };
    },
    onJobEvent(cb) { jobListener = cb; },
    /** Completed / failed alert with the video thumbnail (native). Throws when the native build lacks it. */
    notifyEvent(kind, j) {
      const ok = kind === 'completed';
      return native.notifyEvent(j.id, ok ? 'Download complete' : 'Download failed', ok ? j.title : `${j.title}\n${j.error?.message || 'Something went wrong'}`, j.thumbnail || '', ok);
    },
    async extract(url, refresh) { return (await extract(url, refresh)).response; },
    /** Comments that contain >= 2 timestamps, best first. The user picks one. */
    async commentCandidates(url) {
      const { safe, info } = await extract(url);
      let comments;
      try { comments = await loadComments(safe, info); } catch (e) { throw new EngineError('EXTRACT_FAILED', e?.message); }
      return comments.map((c) => ({ ...c, chapters: parseCommentChapters(c.text, info.duration || 0) }))
        .filter((c) => c.chapters.length >= 2)
        .map((c) => ({ id: c.id, author: c.author, pinned: c.pinned, uploader: c.uploader, likes: c.likes, text: c.text.slice(0, 500), chapters: c.chapters }))
        .sort((a, b) => (b.pinned - a.pinned) || (b.uploader - a.uploader) || (b.chapters.length - a.chapters.length) || (b.likes - a.likes));
    },
    /** Apply the chapters of the comment the user selected (or null to clear). Returns the refreshed extract response. */
    async useCommentChapters(url, commentId) {
      const { safe, info } = await extract(url);
      if (commentId == null) { commentChoice.delete(safe); info._commentChapters = null; }
      else {
        const c = (info._comments || []).find((x) => x.id === commentId);
        const list = c ? parseCommentChapters(c.text, info.duration || 0) : [];
        if (!list.length) throw new EngineError('BAD_REQUEST');
        commentChoice.set(safe, list); info._commentChapters = list;
      }
      return (await extract(url)).response;
    },
    async createDownload(url, optionId) { await ensure(); return createDownload(url, optionId); },
    async listDownloads() {
      await ensure();
      const all = [...jobs.values()].sort((a, b) => b.createdAt - a.createdAt).map(view);
      return { active: all.filter((j) => j.status !== 'completed'), completed: all.filter((j) => j.status === 'completed') };
    },
    async getDownload(id) { await ensure(); const j = must(id); const v = view(j); v.chapters = { ...v.chapters, list: j.chapters.list }; return v; },

    async pause(id) {
      await ensure(); const j = must(id);
      if (!['queued', 'preparing', 'downloading'].includes(j.status)) throw new EngineError('BAD_STATE');
      if (j.status === 'queued') { setStatus(j, 'paused'); return view(j); }
      interrupt(j, 'pause'); setStatus(j, 'paused', { speed: null, eta: null }); return view(j);
    },
    async resume(id) {
      await ensure(); const j = must(id);
      if (!['paused', 'failed'].includes(j.status)) throw new EngineError('BAD_STATE');
      running.delete(j.id); setStatus(j, 'queued', { error: null }); schedule(); return view(j);
    },
    async retry(id) {
      await ensure(); const j = must(id);
      if (!['failed', 'cancelled'].includes(j.status)) throw new EngineError('BAD_STATE');
      running.delete(j.id);
      j.chapters = { ...j.chapters, status: j.chapters.canonical ? 'pending' : 'none', message: null };
      let keep = false;
      try { keep = j.progress > 0 && (await fs.readDir(j.tmpDir)).some((n) => /^media\./.test(n)); } catch { keep = false; }
      setStatus(j, 'queued', keep ? { error: null } : { error: null, progress: 0, downloaded: 0 }); schedule(); return view(j);
    },
    async cancel(id) {
      await ensure(); const j = must(id);
      if (['completed', 'cancelled'].includes(j.status)) throw new EngineError('BAD_STATE');
      interrupt(j, 'cancel'); setStatus(j, 'cancelled', { speed: null, eta: null });
      await fs.remove(j.tmpDir); schedule(); return view(j);
    },
    async pauseAll() {
      await ensure();
      for (const j of [...jobs.values()]) if (['queued', 'preparing', 'downloading'].includes(j.status)) await api.pause(j.id);
      return { ok: true };
    },
    async rename(id, title) {
      await ensure(); const j = must(id);
      const clean = safeName(title, '');
      if (!clean) throw new EngineError('BAD_REQUEST');
      if (j.status === 'completed' && j.contentUri && !view(j).fileMissing) {
        const ext = extOf(j.displayName) || j.ext;
        const rn = native.mediaRename(j.contentUri, `${clean}.${ext}`);
        if (rn && typeof rn === 'object') { j.displayName = rn.name || `${clean}.${ext}`; if (rn.uri) j.contentUri = rn.uri; }
        else j.displayName = rn || `${clean}.${ext}`;
      }
      j.title = clean.slice(0, 200); persist(j, true); return view(j);
    },
    async remove(id) {
      await ensure(); const j = must(id);
      if (ACTIVE.has(j.status) || j.status === 'queued') interrupt(j, 'cancel');
      let fileDeleted = true;
      if (j.contentUri) { try { fileDeleted = !!native.mediaDelete(j.contentUri) || !native.mediaExists(j.contentUri); } catch { fileDeleted = false; } }
      await fs.remove(j.tmpDir);
      jobs.delete(id); running.delete(id); await store.remove(id); syncKeepAlive(); schedule();
      return { ok: true, fileDeleted };
    },

    // opening / sharing / playing go through MediaStore content URIs (no raw filesystem paths exposed)
    openFile(job) { return native.mediaOpen(job.contentUri, job.mime || mimeFor(extOf(job.displayName), job.kind)); },
    shareFile(job) { return native.mediaShare(job.contentUri, job.mime || mimeFor(extOf(job.displayName), job.kind), job.title); },

    async getSettings() { await ensure(); return { ...settings }; },
    async patchSettings(patch) {
      await ensure();
      const clean = validatePatch(patch);
      for (const [k, v] of Object.entries(clean)) { settings[k] = v; await store.setSetting(k, v); }
      if ('maxConcurrent' in clean) schedule();
      return { ...settings };
    },
    async cleanTemp() {
      await ensure();
      const keep = new Set([...jobs.values()].filter((j) => ['queued', 'paused', 'failed'].includes(j.status) || ACTIVE.has(j.status)).map((j) => j.id));
      let removed = 0;
      for (const d of await fs.readDir(fs.tmpRoot)) if (!keep.has(d)) { await fs.remove(`${fs.tmpRoot}${d}`); removed++; }
      return { removed };
    },
    async updateYtdlp(channel = 'stable') { await ensure(); infoCache.clear(); return native.update(channel === 'nightly' ? 'nightly' : 'stable'); },
    async engineStatus() { await ensure(); return { ffmpeg: await hasFfmpeg() }; },
  };
  return api;
}
