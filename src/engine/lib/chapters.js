// Canonical chapter model, independent of container.
// { schema:'universal-video-chapters', version:1, duration, language, chapters:[{id,title,startTime,endTime,language}] }

const TS_LINE = /^\s*[-•*\u2022]?\s*\(?(\d{1,2}:)?(\d{1,2}):(\d{2})\)?\s*[-–—:|]?\s*(.+?)\s*$/;

export function parseTimestamp(h, m, s) {
  return (h ? parseInt(h, 10) : 0) * 3600 + parseInt(m, 10) * 60 + parseInt(s, 10);
}

// "Intro 0:00" style (timestamp at end of line) - common in comments.
const TS_TRAIL = /^\s*[-•*\u2022]?\s*(.+?)\s*[-–—:|(\[]*\s*[(\[]?(\d{1,2}:)?(\d{1,2}):(\d{2})[)\]]?\s*$/;

function parseLines(text = '', allowTrailing = false) {
  const out = [];
  for (const line of String(text).split(/\r?\n/)) {
    let m = line.match(TS_LINE);
    if (m) { out.push({ title: m[4], startTime: parseTimestamp(m[1]?.replace(':', ''), m[2], m[3]) }); continue; }
    if (allowTrailing && (m = line.match(TS_TRAIL))) out.push({ title: m[1], startTime: parseTimestamp(m[2]?.replace(':', ''), m[3], m[4]) });
  }
  return out;
}

function parseDescription(desc = '') {
  const out = parseLines(desc);
  // YouTube-style rule: first chapter must start at 0 and need >= 3 entries.
  if (out.length >= 3 && out[0].startTime === 0) return out;
  return [];
}

/**
 * Some creators put chapters in a (pinned) comment instead of the description.
 * Picks the best candidate comment: pinned / by the uploader first, then most timestamp lines, then likes.
 * Needs >= 3 strictly increasing timestamps. Returns [{title,startTime}] or [].
 */
/** Timestamp list of ONE comment (strictly increasing, inside the video). [] if fewer than `min` usable lines. */
export function parseCommentChapters(text, duration = 0, min = 2) {
  const raw = parseLines(text, true);
  const list = [];
  for (const e of raw) {
    if (duration && e.startTime >= duration) continue;
    if (list.length && e.startTime <= list[list.length - 1].startTime) continue;
    list.push({ title: e.title.replace(/\s+/g, ' ').trim(), startTime: e.startTime });
  }
  return list.length >= min ? list : [];
}

export function chaptersFromComments(comments, duration = 0) {
  if (!Array.isArray(comments)) return [];
  let best = null;
  for (const c of comments) {
    if (!c || typeof c.text !== 'string') continue;
    const raw = parseLines(c.text, true);
    const list = [];
    for (const e of raw) {
      if (duration && e.startTime >= duration) continue;
      if (list.length && e.startTime <= list[list.length - 1].startTime) continue;
      list.push({ title: e.title.replace(/\s+/g, ' ').trim(), startTime: e.startTime });
    }
    if (list.length < 3 || raw.length - list.length > raw.length * 0.3) continue;
    const trusted = !!(c.is_pinned || c.author_is_uploader);
    if (list[0].startTime !== 0 && !trusted) continue;
    const score = list.length * 10 + (c.is_pinned ? 1000 : 0) + (c.author_is_uploader ? 500 : 0) + Math.min(Number(c.like_count) || 0, 99) / 100;
    if (!best || score > best.score) best = { score, list };
  }
  return best ? best.list : [];
}

const ISO3 = { en: 'eng', bn: 'ben', es: 'spa', fr: 'fre', de: 'ger', pt: 'por', ru: 'rus', ja: 'jpn', ko: 'kor', zh: 'chi', ar: 'ara', hi: 'hin', it: 'ita', tr: 'tur', id: 'ind' };
export const iso3 = (l) => ISO3[(l || '').slice(0, 2).toLowerCase()] || 'und';

/** Build + validate the canonical structure. Returns null when the source has no usable chapters (never invents). */
export function buildCanonical(info) {
  const duration = Number(info.duration) || 0;
  let raw = Array.isArray(info.chapters) && info.chapters.length
    ? info.chapters.map((c) => ({ title: c.title, startTime: Number(c.start_time), endTime: c.end_time != null ? Number(c.end_time) : null }))
    : parseDescription(info.description).map((c) => ({ ...c, endTime: null }));
  let source = Array.isArray(info.chapters) && info.chapters.length ? 'metadata' : 'description';
  if (!raw.length && Array.isArray(info._commentChapters) && info._commentChapters.length) {
    raw = info._commentChapters.map((c) => ({ title: c.title, startTime: Number(c.startTime), endTime: null }));
    source = 'comment';
  }
  if (!raw.length) return null;

  const language = (info.language || 'en').slice(0, 2).toLowerCase();
  const warnings = [];

  raw = raw.filter((c) => {
    if (!Number.isFinite(c.startTime) || c.startTime < 0) { warnings.push('negative/invalid start dropped'); return false; }
    if (duration && c.startTime >= duration) { warnings.push('start beyond duration dropped'); return false; }
    return true;
  });
  raw.sort((a, b) => a.startTime - b.startTime);
  const dedup = [];
  for (const c of raw) {
    if (dedup.length && dedup[dedup.length - 1].startTime === c.startTime) { warnings.push('duplicate timestamp dropped'); continue; }
    dedup.push(c);
  }
  if (!dedup.length) return null;

  const chapters = dedup.map((c, i) => {
    const next = dedup[i + 1];
    let end = c.endTime;
    if (end == null || !Number.isFinite(end) || end <= c.startTime) end = next ? next.startTime : duration || c.startTime + 1;
    if (duration && end > duration) end = duration;
    if (next && end > next.startTime) end = next.startTime;
    const title = (c.title || '').trim() || `Chapter ${i + 1}`;
    if (!(c.title || '').trim()) warnings.push('empty title replaced');
    return { id: `chapter-${String(i + 1).padStart(3, '0')}`, title, startTime: round3(c.startTime), endTime: round3(end), language };
  });
  return { schema: 'universal-video-chapters', version: 1, duration, language, source, chapters, warnings };
}
const round3 = (n) => Math.round(n * 1000) / 1000;

// ---- FFmetadata (used for MP4 / QuickTime chapter track via ffmpeg) ----
const escMeta = (s) => s.replace(/([=;#\\])/g, '\\$1').replace(/\r?\n/g, ' ');
export function toFfmetadata(canon) {
  let out = ';FFMETADATA1\n';
  for (const c of canon.chapters) {
    out += `[CHAPTER]\nTIMEBASE=1/1000\nSTART=${Math.round(c.startTime * 1000)}\nEND=${Math.round(c.endTime * 1000)}\ntitle=${escMeta(c.title)}\n`;
  }
  return out;
}

// ---- Matroska chapters XML (used with mkvmerge --chapters) ----
const escXml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function msToTimecode(sec) {
  const totalNs = Math.round(sec * 1000) * 1_000_000;
  const ms = Math.floor(totalNs / 1_000_000);
  const h = String(Math.floor(ms / 3_600_000)).padStart(2, '0');
  const m = String(Math.floor((ms % 3_600_000) / 60_000)).padStart(2, '0');
  const s = String(Math.floor((ms % 60_000) / 1000)).padStart(2, '0');
  const frac = String(ms % 1000).padStart(3, '0') + '000000';
  return `${h}:${m}:${s}.${frac}`;
}
export function toMatroskaXml(canon) {
  const lang = iso3(canon.language);
  const atoms = canon.chapters.map((c, i) => `    <ChapterAtom>
      <ChapterUID>${1000 + i}</ChapterUID>
      <ChapterTimeStart>${msToTimecode(c.startTime)}</ChapterTimeStart>
      <ChapterTimeEnd>${msToTimecode(c.endTime)}</ChapterTimeEnd>
      <ChapterFlagHidden>0</ChapterFlagHidden>
      <ChapterFlagEnabled>1</ChapterFlagEnabled>
      <ChapterDisplay>
        <ChapterString>${escXml(c.title)}</ChapterString>
        <ChapterLanguage>${lang}</ChapterLanguage>
      </ChapterDisplay>
    </ChapterAtom>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<Chapters>
  <EditionEntry>
    <EditionFlagHidden>0</EditionFlagHidden>
    <EditionFlagDefault>1</EditionFlagDefault>
    <EditionUID>1</EditionUID>
${atoms}
  </EditionEntry>
</Chapters>
`;
}
