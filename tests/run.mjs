import './loader.mjs';
import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

const { createLocalEngine } = await import('../src/engine/localEngine.js');
const { buildOptions } = await import('../src/engine/lib/formats.js');
const { buildCanonical, toMatroskaXml, msToTimecode, chaptersFromComments } = await import('../src/engine/lib/chapters.js');
const { parseUrlLite } = await import('../src/engine/lib/urlCheck.js');
const { classifyYtdlpError } = await import('../src/engine/lib/errors.js');
const { safeName } = await import('../src/engine/lib/names.js');
const { parseFfmpegInfo } = await import('../src/engine/lib/ffmpegParse.js');
const { validatePatch, parseExtraArgs } = await import('../src/engine/lib/settings.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const exec = (bin, args) => new Promise((res) => { const p = spawn(bin, args); let err = ''; p.stderr.on('data', (d) => (err += d)); p.on('close', (code) => res({ exitCode: code, stderr: err })); p.on('error', () => res({ exitCode: -1, stderr: 'spawn error' })); });

// ---------- pure-logic tests ----------
const info = { duration: 12, formats: [
  { format_id: '251', ext: 'webm', acodec: 'opus', vcodec: 'none', abr: 160, filesize: 21e6, audio_ext: 'webm' },
  { format_id: '140', ext: 'm4a', acodec: 'mp4a.40.2', vcodec: 'none', abr: 128, filesize: 17e6, audio_ext: 'm4a' },
  { format_id: '249', ext: 'webm', acodec: 'opus', vcodec: 'none', abr: 70, audio_ext: 'webm' },
  { format_id: '271', ext: 'webm', vcodec: 'vp9', acodec: 'none', height: 1440, fps: 60, tbr: 9000, filesize: 590e6 },
  { format_id: '137', ext: 'mp4', vcodec: 'avc1.640028', acodec: 'none', height: 1080, fps: 30, tbr: 4000, filesize: 224e6 },
  { format_id: '18', ext: 'mp4', vcodec: 'avc1.42001E', acodec: 'mp4a.40.2', height: 360, fps: 30, tbr: 500, filesize: 38e6 },
]};
const o = buildOptions(info);
assert.deepEqual(o.video.map((v) => v.height), [1440, 1080, 360]);
assert.equal(o.audio[2].size, 105000); // last resort: 70 kbps x 12 s (flagged estimate)
assert.equal(o.audio[2].sizeExact, false)
{ // pair formatting: own unit each, GB only from 1000 MB
  const { fmtPair } = await import('../src/lib/format.js');
  const { fmtBytes, fmtEta } = await import('../src/lib/format.js');
  assert.equal(fmtPair(412e6, 2.87e9), '412 MB / 2.87 GB'); assert.equal(fmtPair(1.12e9, 6.9e9), '1.12 GB / 6.90 GB'); assert.equal(fmtPair(5e6, null), '5.0 MB');
  // real sizes: 11 MB reads 11.0 MB (never 0.11), KB below 1 MB (never "0.01 MB"), GB with two decimals
  assert.equal(fmtPair(11e6, 6.9e9), '11.0 MB / 6.90 GB'); assert.equal(fmtPair(340e3, 1.4e9), '340 KB / 1.40 GB'); assert.equal(fmtPair(2.4e6, 50e6), '2.4 MB / 50.0 MB');
  assert.equal(fmtPair(0, 1.4e9), '0 B / 1.40 GB'); assert.equal(fmtPair(500e3, 800e3), '500 KB / 800 KB'); assert.equal(fmtPair(3000, null), '3 KB');
  assert.equal(fmtBytes(999.6e6), '1.00 GB'); assert.equal(fmtBytes(99.96e6), '100 MB'); assert.equal(fmtBytes(999.6e3), '1.0 MB'); assert.equal(fmtBytes(1.126e9), '1.13 GB'); assert.equal(fmtBytes(150e9), '150.0 GB');
  assert.equal(fmtEta(32 * 60 + 8), '32m 8s left'); assert.equal(fmtEta(3900), '1h 5m left'); assert.equal(fmtEta(59), '59s left'); assert.equal(fmtEta(90000), '1d 1h left'); assert.equal(fmtEta(null), null);
}
{ // sizes: exact priority, no guesses, separate-stream sum, audio-only independent, resolution string
  const mk = (extra) => ({ duration: 600, formats: [
    { format_id: '140', ext: 'm4a', vcodec: 'none', acodec: 'mp4a.40.2', abr: 128, filesize: 9600000 },
    { format_id: '137', ext: 'mp4', vcodec: 'avc1.640028', acodec: 'none', width: 1920, height: 1080, fps: 30, tbr: 4000, ...extra },
    { format_id: '22', ext: 'mp4', vcodec: 'avc1.64001F', acodec: 'mp4a.40.2', width: 1280, height: 720, filesize_approx: 55e6, tbr: 900 } ] });
  const a = buildOptions(mk({ filesize: 300e6 }));
  const v1080 = a.video.find((x) => x.height === 1080);
  assert.equal(v1080.size, 309600000); assert.equal(v1080.sizeExact, true); assert.deepEqual(v1080.parts, [300e6, 9.6e6]);
  assert.equal(v1080.resolution, '1920×1080'); assert.equal(v1080.selector, '137+140');
  assert.equal(a.video.find((x) => x.height === 720).size, 55e6); assert.equal(a.video.find((x) => x.height === 720).sizeExact, false); // approx-only: shown with ~
  const b = buildOptions(mk({ url: 'https://x/vp?clen=250000000' }));
  assert.equal(b.video.find((x) => x.height === 1080).size, 259600000); // clen from URL
  assert.equal(a.audio[0].size, 9600000); // audio-only: its own size, not the video's
  assert.equal(buildOptions(mk({ tbr: 0 })).video.find((x) => x.height === 1080).size, null); // nothing known: null
  const est = buildOptions(mk({ tbr: 4000 })).video.find((x) => x.height === 1080); assert.equal(est.sizeExact, false); assert.equal(est.size, 4000 * 125 * 600 + 9600000); // last resort: tbr x duration, flagged as estimate
}
assert.deepEqual(o.video.find((v) => v.height === 1080).parts, [224e6, 17e6]);
assert.ok(buildOptions(info, { defaultFormat: 'mkv' }).video.every((v) => v.container === 'MKV'));
const c = buildCanonical({ duration: 100, chapters: [{ title: 'B', start_time: 40, end_time: 80 }, { title: '', start_time: 0 }, { title: 'dup', start_time: 40 }, { title: 'late', start_time: 500 }] });
assert.equal(c.chapters.length, 2); assert.equal(c.chapters[0].title, 'Chapter 1');
assert.equal(buildCanonical({ duration: 9, chapters: [] }), null);
assert.equal(buildCanonical({ duration: 600, description: 'x\n0:00 A\n1:05 B\n9:59 C' }).chapters[1].startTime, 65);
assert.equal(msToTimecode(3725.5), '01:02:05.500000000');
assert.ok(toMatroskaXml({ ...c, chapters: [{ ...c.chapters[0], title: 'A & <B>' }] }).includes('A &amp; &lt;B&gt;'));
for (const bad of ['http://localhost/x', 'http://127.0.0.1/', 'http://192.168.1.1/', 'file:///x', 'https://u:p@a.com', 'nope']) assert.throws(() => parseUrlLite(bad), bad);
assert.ok(parseUrlLite('https://youtu.be/abc'));
assert.equal(classifyYtdlpError('ERROR: Private video'), 'VIDEO_PRIVATE');
assert.equal(classifyYtdlpError("Sign in to confirm you're not a bot"), 'BOT_CHECK');
assert.equal(safeName('../../etc/passwd'), 'etc passwd'); assert.equal(safeName('CON'), 'download');
assert.throws(() => validatePatch({ extraArgs: '--exec rm' }));
assert.throws(() => validatePatch({ folderName: '../x' }));
assert.deepEqual(parseExtraArgs('--extractor-args youtube:player_client=android_vr --no-check-certificates'), { flags: ['--no-check-certificates'], opts: { '--extractor-args': 'youtube:player_client=android_vr' } });
// chapters from comments
const cm = [
  { text: 'great video!! 1:23 was funny', like_count: 900 },
  { text: 'Timestamps:\n0:00 Intro\n1:05 Setup\n10:30 Final thoughts', like_count: 3 },
  { text: 'Intro 0:00\nSetup 1:05\nBuild 2:10\nEnd 9:59', like_count: 1 },
];
const cc = chaptersFromComments(cm, 700);
assert.equal(cc.length, 4); assert.equal(cc[1].title, 'Setup'); assert.equal(cc[1].startTime, 65);
assert.equal(chaptersFromComments([{ text: '5:00 a\n6:00 b\n7:00 c' }], 700).length, 0); // no 0:00, not pinned
assert.equal(chaptersFromComments([{ text: '5:00 a\n6:00 b\n7:00 c', is_pinned: true }], 700).length, 3);
assert.equal(chaptersFromComments([{ text: 'nothing here' }], 700).length, 0);
const cb = buildCanonical({ duration: 700, description: 'no chapters', _commentChapters: cc });
assert.equal(cb.source, 'comment'); assert.equal(cb.chapters.length, 4);
assert.equal(buildCanonical({ duration: 700, description: '0:00 A\n1:00 B\n2:00 C', _commentChapters: cc }).source, 'description');
console.log('logic tests OK');

// ---------- engine integration test (real ffmpeg + real SQLite, fake yt-dlp/MediaStore) ----------
const root = await fsp.mkdtemp(path.join(os.tmpdir(), 'pullr-e2e-'));
const media = path.join(root, 'MediaStore'); await fsp.mkdir(media, { recursive: true });
const dbFile = path.join(root, 'pullr.sqlite');

const FAKE_INFO = { id: 'abc123', title: 'Silent: Home/Server?', extractor_key: 'Youtube', uploader: 'Tech Workshop', duration: 12, thumbnail: 'https://x/t.jpg', view_count: 5,
  chapters: [{ title: 'Introduction', start_time: 0, end_time: 4 }, { title: 'Hardware & "Overview"', start_time: 4, end_time: 8 }, { title: 'Final verdict', start_time: 8, end_time: 12 }],
  formats: [
    { format_id: '140', ext: 'm4a', acodec: 'mp4a.40.2', vcodec: 'none', abr: 128, filesize: 2e6, audio_ext: 'm4a' },
    { format_id: '251', ext: 'webm', acodec: 'opus', vcodec: 'none', abr: 160, filesize: 3e6, audio_ext: 'webm' },
    { format_id: '137', ext: 'mp4', vcodec: 'avc1.640028', acodec: 'none', height: 1080, fps: 30, tbr: 4000, filesize: 8e6 },
    { format_id: '271', ext: 'webm', vcodec: 'vp9', acodec: 'none', height: 1440, fps: 60, tbr: 9000, filesize: 9e6 },
  ] };

function makeNative({ slow = false } = {}) {
  let listener = () => {}; const aborted = new Set();
  return {
    calls: [],
    init: async () => true,
    extract: async () => JSON.stringify(FAKE_INFO),
    addProgressListener: (cb) => { listener = cb; },
    hasFfmpeg: () => true,
    storage: async () => ({ free: 50e9, total: 100e9 }),
    startKeepAlive() { this.calls.push('keepalive'); }, stopKeepAlive() { this.calls.push('stopkeepalive'); },
    cancel(id) { aborted.add(id); return true; },
    async download(id, url, flags, opts) {
      aborted.delete(id);
      const outTpl = opts['-o']; const ext = opts['--merge-output-format'] || 'm4a';
      const out = outTpl.replace('%(ext)s', ext);
      listener({ id, progress: 0, eta: 5, line: '[download] Destination: video.f137.mp4' });
      for (const p of [10, 50, 100]) { if (slow) await sleep(150); if (aborted.has(id)) throw new Error('process destroyed'); listener({ id, progress: p, eta: 3, line: `[download]  ${p}.0% of ~ 8.00MiB at 2.00MiB/s ETA 00:03` }); }
      listener({ id, progress: 0, eta: 0, line: '[download] Destination: audio.f140.m4a' });
      listener({ id, progress: 100, eta: 0, line: '[download] 100.0% of 2.00MiB at 1.00MiB/s ETA 00:00' });
      if (ext === 'm4a') listener({ id, progress: 100, eta: 0, line: '[Merger] n/a' });
      const args = ext === 'mp4' || ext === 'mkv'
        ? ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=15:duration=12', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=12', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', out]
        : ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=12', '-c:a', 'aac', out];
      const r = await exec('ffmpeg', args); if (r.exitCode !== 0) throw new Error('fake ffmpeg failed ' + r.stderr);
      return { exitCode: 0, out: '', err: '' };
    },
    runFfmpeg: (args) => exec('ffmpeg', args),
    hasQuickTimeChapterTrack(p) { return fsSyncHas(p); },
    async publish(src, name, mime, kind, folder) {
      const dir = path.join(media, kind === 'video' ? 'Movies' : 'Music', folder); await fsp.mkdir(dir, { recursive: true });
      let dest = path.join(dir, name); let i = 2; while (await fsp.stat(dest).then(() => true, () => false)) dest = path.join(dir, name.replace(/(\.\w+)$/, ` (${i++})$1`));
      await fsp.copyFile(src, dest); const st = await fsp.stat(dest); return { uri: 'file://' + dest, size: st.size, displayName: path.basename(dest) };
    },
    // MediaStore keeps the content URI stable across rename; emulate with an alias map.
    mediaExists: (u) => fsSyncExists(realPath(u)),
    mediaRename(u, n) { const p = realPath(u); const d = path.join(path.dirname(p), n); fsSyncRename(p, d); aliases.set(u, d); return n; },
    mediaDelete(u) { return fsSyncRm(realPath(u)); },
  };
}
import { existsSync, renameSync, rmSync, readFileSync } from 'node:fs';
const aliases = new Map();
const realPath = (u) => aliases.get(u) || u.replace('file://', '');
const fsSyncExists = existsSync; const fsSyncRename = renameSync; const fsSyncRm = (p) => { rmSync(p, { force: true }); return true; };
const fsSyncHas = (p) => { const b = readFileSync(p); return b.includes('tref') && b.includes('chap') && b.includes('gmhd'); };

function makeEngine(native) {
  const db = new DatabaseSync(dbFile);
  const sql = { exec: async (s) => db.exec(s), run: async (s, p = []) => db.prepare(s).run(...p), all: async (s, p = []) => db.prepare(s).all(...p) };
  const tmpRoot = path.join(root, 'tmp') + '/';
  const fs = {
    tmpRoot,
    mkdir: (p) => fsp.mkdir(p, { recursive: true }), readDir: (p) => fsp.readdir(p).catch(() => []),
    size: async (p) => (await fsp.stat(p)).size, write: (p, t) => fsp.writeFile(p, t), remove: (p) => fsp.rm(p, { recursive: true, force: true }),
  };
  return { engine: createLocalEngine({ native, fs, sql, uuid: () => crypto.randomUUID() }), db };
}
async function waitFor(engine, id, statuses, ms = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const l = await engine.listDownloads(); const j = [...l.active, ...l.completed].find((x) => x.id === id);
    if (j && statuses.includes(j.status)) return j; await sleep(100);
  }
  throw new Error('timeout waiting ' + statuses);
}

const native = makeNative();
let { engine, db } = makeEngine(native);
const ex = await engine.extract('https://youtu.be/abc123');
assert.equal(ex.platform, 'YouTube'); assert.equal(ex.chapters.count, 3);
const mp4 = ex.options.video.find((v) => v.container === 'MP4'); const mkv = ex.options.video.find((v) => v.container === 'MKV');
assert.ok(mp4 && mkv && ex.options.audio.length === 2);

// MP4 with QuickTime chapter track
let j = await engine.createDownload('https://youtu.be/abc123', mp4.id);
j = await waitFor(engine, j.id, ['completed', 'failed']);
assert.equal(j.status, 'completed', JSON.stringify(j.error));
assert.equal(j.chapters.status, 'verified'); assert.equal(j.chapters.qtTrack, true);
assert.ok(j.fileSize > 0 && j.hasFile && j.contentUri.includes('Movies/Pullr'));
assert.ok(j.displayName.endsWith('.mp4') && !/[\/?:]/.test(j.displayName));
const mp4Id = j.id;
console.log('MP4 job:', j.displayName, j.chapters.message);

// MKV native chapters
let k = await engine.createDownload('https://youtu.be/abc123', mkv.id);
k = await waitFor(engine, k.id, ['completed', 'failed']);
assert.equal(k.status, 'completed'); assert.equal(k.chapters.status, 'verified');
console.log('MKV job:', k.displayName, k.chapters.message);

// Audio: no chapters
let a = await engine.createDownload('https://youtu.be/abc123', ex.options.audio[0].id);
a = await waitFor(engine, a.id, ['completed', 'failed']);
assert.equal(a.status, 'completed'); assert.equal(a.chapters.status, 'none'); assert.ok(a.contentUri.includes('Music/Pullr'));

// Persistence: new engine instance + same SQLite file => history recovered
({ engine, db } = makeEngine(makeNative()));
const l2 = await engine.listDownloads();
assert.equal(l2.completed.length, 3); assert.equal(l2.completed.find((x) => x.id === mp4Id).chapters.count, 3);

// Rename + file existence + delete
const r = await engine.rename(mp4Id, 'My: Renamed/Video'); assert.ok(r.displayName.startsWith('My Renamed Video'));
assert.equal((await engine.getDownload(mp4Id)).hasFile, true);
const del = await engine.remove(mp4Id); assert.equal(del.fileDeleted, true);
assert.equal((await engine.listDownloads()).completed.length, 2);

// Pause / resume / cancel with a slow downloader
const slowNative = makeNative({ slow: true }); ({ engine } = makeEngine(slowNative));
let p = await engine.createDownload('https://youtu.be/abc123', mp4.id);
await waitFor(engine, p.id, ['downloading']);
await engine.pause(p.id); p = await waitFor(engine, p.id, ['paused']); assert.equal(p.status, 'paused');
await engine.resume(p.id); p = await waitFor(engine, p.id, ['completed', 'failed']); assert.equal(p.status, 'completed');
let q = await engine.createDownload('https://youtu.be/abc123', mkv.id);
await waitFor(engine, q.id, ['downloading']); await engine.cancel(q.id); q = await waitFor(engine, q.id, ['cancelled']); assert.equal(q.status, 'cancelled');
await sleep(300);
const rows = db.prepare('SELECT status FROM jobs').all(); assert.ok(rows.length >= 3);
assert.ok(slowNative.calls.includes('keepalive') && slowNative.calls.includes('stopkeepalive'), 'foreground keep-alive started and stopped');

// ffmpeg output parser on real output
const probe = await exec('ffmpeg', ['-hide_banner', '-i', path.join(media, 'Movies/Pullr', (await fsp.readdir(path.join(media, 'Movies/Pullr')))[0])]);
const pi = parseFfmpegInfo(probe.stderr); assert.ok(pi.hasVideo && pi.hasAudio && pi.chapters.length === 3 && pi.chapters[1].title === 'Hardware & "Overview"');

// ---- chapters from comment + download fallback (first selector fails, generic one works) ----
{
  const noCh = { ...FAKE_INFO, id: 'cm1', chapters: undefined, description: 'no timestamps here' };
  const withComments = { ...noCh, comments: [{ id: 'c1', text: '0:00 Intro\n0:04 Middle\n0:08 End', is_pinned: true }, { id: 'c2', text: 'nice video' }] };
  const n2 = makeNative();
  n2.extract = async (url, flags) => JSON.stringify(flags.includes('--write-comments') ? withComments : noCh);
  const realDl = n2.download.bind(n2); const sels = [];
  n2.download = async (id, url, flags, opts) => { sels.push(opts['-f']); if (sels.length === 1) throw new Error('ERROR: unable to download video data: HTTP Error 403'); return realDl(id, url, flags, opts); };
  const { engine: e2 } = makeEngine(n2);
  let r = await e2.extract('https://youtu.be/cm1');
  assert.equal(r.chapters.count, 0); assert.equal(r.commentsAvailable, true); // never auto-grabbed
  const cands = await e2.commentCandidates('https://youtu.be/cm1');
  assert.equal(cands.length, 1); assert.equal(cands[0].chapters.length, 3);
  r = await e2.useCommentChapters('https://youtu.be/cm1', cands[0].id);
  assert.equal(r.chapters.count, 3); assert.equal(r.chapters.source, 'comment'); assert.equal(r.commentsAvailable, true);
  const v = r.options.video.find((x) => x.height === 1080);
  let jb = await e2.createDownload('https://youtu.be/cm1', v.id);
  jb = await waitFor(e2, jb.id, ['completed', 'failed']);
  assert.equal(jb.status, 'completed', JSON.stringify(jb.error)); assert.ok(sels.length >= 2 && sels[1].startsWith('bv*'));
  assert.equal(jb.chapters.status, 'verified'); assert.equal(jb.chapters.source, 'comment');
  // final failure keeps technical detail
  const n3 = makeNative(); n3.download = async () => { throw new Error('ERROR: [youtube] abc: No supported JavaScript runtime could be found'); };
  const { engine: e3 } = makeEngine(n3);
  const r3 = await e3.extract('https://youtu.be/abc123'); let f = await e3.createDownload('https://youtu.be/abc123', r3.options.audio[0].id);
  f = await waitFor(e3, f.id, ['failed']); assert.ok(/JavaScript runtime/.test(f.error.detail), f.error.detail);
  console.log('comment chapters + fallback OK');
}

// ---- merge failure at ~98%: streams are kept, Pullr merges them itself, no re-download ----
{
  const n5 = makeNative(); let dl = 0;
  n5.download = async (id, url, flags, opts) => {
    dl++;
    const dir = opts['-o'].replace('media.%(ext)s', '');
    await exec('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=15:duration=12', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', `${dir}media.f137.mp4`]);
    await exec('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=12', '-c:a', 'aac', `${dir}media.f140.m4a`]);
    throw new Error('ERROR: Postprocessing: ffmpeg exited with code 1');
  };
  const { engine: e5 } = makeEngine(n5);
  const r5 = await e5.extract('https://youtu.be/merge1');
  let j5 = await e5.createDownload('https://youtu.be/merge1', r5.options.video.find((x) => x.height === 1080).id);
  j5 = await waitFor(e5, j5.id, ['completed', 'failed']);
  assert.equal(j5.status, 'completed', JSON.stringify(j5.error)); assert.equal(dl, 1, 'must not re-download');
  console.log('merge salvage OK');
}

await fsp.rm(root, { recursive: true, force: true });
console.log('ENGINE E2E OK (real ffmpeg + SQLite)');
