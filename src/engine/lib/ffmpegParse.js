// FFprobe-equivalent: FFmpeg prints full stream/chapter info for `ffmpeg -i file`; we parse that.
// (youtubedl-android bundles ffmpeg only, not ffprobe.)

export function parseFfmpegInfo(stderr = '') {
  const lines = String(stderr).split(/\r?\n/);
  const info = { duration: null, hasVideo: false, hasAudio: false, videoCodec: null, audioCodec: null, width: null, height: null, chapters: [] };
  const d = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (d) info.duration = Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]);
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/Stream #\d+:\d+/.test(l)) {
      if (/Video:/.test(l) && !/attached pic/.test(l) && !info.hasVideo) {
        info.hasVideo = true;
        info.videoCodec = (l.match(/Video:\s*([\w]+)/) || [])[1] || null;
        const wh = l.match(/,\s*(\d{2,5})x(\d{2,5})/);
        if (wh) { info.width = Number(wh[1]); info.height = Number(wh[2]); }
      } else if (/Audio:/.test(l) && !info.hasAudio) {
        info.hasAudio = true;
        info.audioCodec = (l.match(/Audio:\s*([\w]+)/) || [])[1] || null;
      }
    }
    const c = l.match(/^\s*Chapter #\d+:\d+: start ([\d.]+), end ([\d.]+)/);
    if (c) {
      let title = '';
      for (let j = i + 1; j < Math.min(i + 4, lines.length); j++) {
        const t = lines[j].match(/^\s*title\s*:\s?(.*)$/i);
        if (t) { title = t[1].trim(); break; }
        if (/Chapter #|Stream #/.test(lines[j])) break;
      }
      info.chapters.push({ start: Number(c[1]), end: Number(c[2]), title });
    }
  }
  return info;
}

export function compareChapters(canon, found, tol = 1.0) {
  const exp = canon.chapters.length;
  if (found.length !== exp) return { ok: false, found: found.length, expected: exp, message: `Expected ${exp} chapters, found ${found.length}.` };
  for (let i = 0; i < exp; i++) {
    if (Math.abs(found[i].start - canon.chapters[i].startTime) > tol) return { ok: false, found: found.length, expected: exp, message: `Chapter ${i + 1} timing mismatch.` };
    if (found[i].title.trim() !== canon.chapters[i].title.trim()) return { ok: false, found: found.length, expected: exp, message: `Chapter ${i + 1} title mismatch.` };
  }
  return { ok: true, found: found.length, expected: exp, message: 'Chapters embedded and verified.' };
}
