// Builds the Video / Audio option list ONLY from real extractor data. Nothing is invented:
// missing sizes stay null, resolutions not present are never listed.

// Size of one format: { n, exact }. Only REAL byte counts are used (filesize, probed Content-Length, or YouTube clen=).
// Last resort: the extractor's own filesize_approx (marked "~"). No bitrate x duration guesses: unknown stays null.
const clenOf = (f) => { const m = /[?&/]clen[=/](\d+)/.exec(String(f?.url || '')); return m ? Number(m[1]) : null; };
const sizeInfo = (f, dur) => {
  if (Number.isFinite(f?.filesize) && f.filesize > 0) return { n: f.filesize, exact: true };
  const c = clenOf(f);
  if (c) return { n: c, exact: true };
  if (Number.isFinite(f?.filesize_approx) && f.filesize_approx > 0) return { n: f.filesize_approx, exact: false }; // extractor's own approximation, shown with "~"
  const kbps = Number.isFinite(f?.tbr) && f.tbr > 0 ? f.tbr : (Number(f?.vbr) || 0) + (Number(f?.abr) || 0);
  if (kbps > 0 && Number.isFinite(dur) && dur > 0) return { n: Math.round(kbps * 125 * dur), exact: false }; // LAST resort, always shown with "~"
  return { n: null, exact: false };
};
// Resolution class = SHORT side (1920x1080 -> 1080, vertical 1080x1920 -> 1080), never the long side.
export const resP = (w, h) => (w && h ? Math.min(w, h) : h);
// Same, but when width is missing use the format's own hints ("1080p" note, "1920x1080" resolution) before falling back to height.
export const resOf = (f, h) => {
  if (f.width && h) return Math.min(f.width, h);
  const m = /(\d{3,5})\s*[x×]\s*(\d{3,5})/.exec(f.resolution || '');
  if (m) return Math.min(Number(m[1]), Number(m[2]));
  const n = /(\d{3,4})p/.exec(f.format_note || '');
  return n ? Number(n[1]) : h;
};
const hasVideo = (f) => f.vcodec && f.vcodec !== 'none';
const hasAudio = (f) => f.acodec && f.acodec !== 'none';
const isAvc = (c) => /^(avc1|h264)/i.test(c || '');
const isAac = (f) => /^(mp4a|aac)/i.test(f.acodec || '');

export function codecName(c) {
  if (!c || c === 'none') return null;
  const s = c.toLowerCase();
  if (s.startsWith('avc1') || s.startsWith('h264')) return 'H.264';
  if (s.startsWith('hev1') || s.startsWith('hvc1') || s.startsWith('h265')) return 'H.265';
  if (s.startsWith('vp09') || s.startsWith('vp9')) return 'VP9';
  if (s.startsWith('vp8')) return 'VP8';
  if (s.startsWith('av01') || s.startsWith('av1')) return 'AV1';
  if (s.startsWith('mp4a') || s.startsWith('aac')) return 'AAC';
  if (s.startsWith('opus')) return 'Opus';
  if (s.startsWith('vorbis')) return 'Vorbis';
  if (s.startsWith('mp3')) return 'MP3';
  if (s.startsWith('ec-3') || s.startsWith('eac3')) return 'E-AC-3';
  return c.split('.')[0];
}

const tbr = (f) => f.tbr || f.vbr || f.abr || 0;
const bestBy = (arr, score) => arr.reduce((b, f) => (!b || score(f) > score(b) ? f : b), null);

export function buildOptions(info, { defaultFormat = 'mp4' } = {}) {
  const all = (info.formats || []).filter((f) => f.format_id && f.protocol !== 'mhtml' && !/storyboard/i.test(f.format_note || ''));
  const audioOnly = all.filter((f) => !hasVideo(f) && hasAudio(f));
  const videoOnly = all.filter((f) => hasVideo(f) && !hasAudio(f));
  const muxed = all.filter((f) => hasVideo(f) && hasAudio(f));

  // ---- audio ----
  const audioOpts = [];
  const seen = new Set();
  const sortedAudio = [...audioOnly].sort((a, b) => (b.abr || tbr(b)) - (a.abr || tbr(a)));
  for (const f of sortedAudio) {
    const ext = f.audio_ext && f.audio_ext !== 'none' ? f.audio_ext : f.ext;
    const container = ext === 'mp4' ? 'm4a' : ext;
    const abr = Math.round(f.abr || f.tbr || 0);
    const key = `${container}-${abr}-${f.acodec}`;
    if (seen.has(key)) continue;
    seen.add(key);
    audioOpts.push({
      id: `a:${f.format_id}`,
      formatId: f.format_id,
      kind: 'audio',
      container: container.toUpperCase(),
      ext: container,
      label: abr ? `${abr} kbps` : 'Audio',
      codec: codecName(f.acodec),
      bitrate: abr || null,
      sampleRate: f.asr || null,
      size: sizeInfo(f, info?.duration).n,
      sizeExact: sizeInfo(f, info?.duration).exact,
      chapters: false,
      selector: f.format_id,
    });
  }
  if (audioOpts.length) audioOpts[0] = { ...audioOpts[0], label: 'Best available', best: true };
  const trimmedAudio = audioOpts.slice(0, 6);

  // ---- video ----
  const byHeight = new Map();
  for (const f of [...videoOnly, ...muxed]) {
    if (!f.height) continue;
    if (!byHeight.has(f.height)) byHeight.set(f.height, []);
    byHeight.get(f.height).push(f);
  }
  const m4aAudio = bestBy(audioOnly.filter((f) => isAac(f) && (f.audio_ext === 'm4a' || f.ext === 'm4a')), (f) => f.abr || tbr(f));
  const anyAudio = bestBy(audioOnly, (f) => f.abr || tbr(f));

  const videoOpts = [];
  for (const [height, cands] of [...byHeight.entries()].sort((a, b) => b[0] - a[0])) {
    const avc = cands.filter((f) => isAvc(f.vcodec));
    const preferAvc = defaultFormat === 'mp4' && avc.length;
    const pick = bestBy(preferAvc ? avc : cands, (f) => tbr(f) + (f.fps || 0) * 0.001);
    const isMuxed = hasAudio(pick);
    let audio = null;
    let container;
    if (isMuxed) {
      container = pick.ext === 'mp4' ? 'mp4' : 'mkv';
    } else if (isAvc(pick.vcodec) && m4aAudio) {
      audio = m4aAudio; container = 'mp4';
    } else {
      audio = anyAudio; container = 'mkv';
    }
    if (defaultFormat === 'mkv') container = 'mkv'; // user prefers Matroska: accepts any codec, stream copy
    if (!isMuxed && !audio) continue; // video-only with no audio source: skip, never fake
    const vi = sizeInfo(pick, info?.duration);
    const ai = audio ? sizeInfo(audio, info?.duration) : { n: 0, exact: true };
    const vs = vi.n; const as = ai.n;
    videoOpts.push({
      id: `v:${height}:${pick.format_id}`,
      kind: 'video',
      height,
      width: pick.width || null,
      resolution: pick.width ? `${pick.width}×${height}` : null,
      formatId: pick.format_id,
      audioFormatId: audio ? audio.format_id : null,
      res: resOf(pick, height),
      label: `${resOf(pick, height)}p`,
      container: container.toUpperCase(),
      ext: container,
      codec: codecName(pick.vcodec),
      audioCodec: codecName((audio || pick).acodec),
      fps: pick.fps ? Math.round(pick.fps) : null,
      size: vs !== null && (audio ? as !== null : true) ? vs + (as || 0) : null,
      sizeExact: vi.exact && ai.exact && vs !== null,
      parts: isMuxed ? [vi.exact ? vs : null] : [vi.exact ? vs : null, ai.exact && as ? as : null], // exact byte counts only
      needsMerge: !isMuxed,
      chapters: true, // refined by caller once chapter count is known
      selector: isMuxed ? pick.format_id : `${pick.format_id}+${audio.format_id}`,
    });
  }
  return { video: videoOpts, audio: trimmedAudio };
}

export function pickDefaults({ video, audio }, { preferredVideoHeight = 1080, preferredAudioFormat = 'best' } = {}) {
  const bestVideo = video.find((v) => (v.res || v.height) <= preferredVideoHeight) || video[video.length - 1] || null;
  let bestAudio = audio[0] || null;
  if (preferredAudioFormat !== 'best') bestAudio = audio.find((a) => a.ext === preferredAudioFormat) || bestAudio;
  return { video: bestVideo?.id || null, audio: bestAudio?.id || null };
}
