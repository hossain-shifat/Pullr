import { buildOptions, pickDefaults } from './formats';
import { buildCanonical } from './chapters';
import { EngineError } from './errors';

export const MAX_DURATION = 6 * 3600;

/** Platform comes from the extractor result, not the hostname. */
export function platformFromInfo(info) {
  const raw = info.extractor_key || info.extractor || '';
  const key = raw.toLowerCase();
  const map = { youtube: 'YouTube', facebook: 'Facebook', instagram: 'Instagram', twitter: 'X', tiktok: 'TikTok', vimeo: 'Vimeo', dailymotion: 'Dailymotion', twitch: 'Twitch', reddit: 'Reddit', soundcloud: 'SoundCloud' };
  for (const k of Object.keys(map)) if (key.startsWith(k)) return map[k];
  return raw ? raw.replace(/([a-z])([A-Z])/g, '$1 $2') : 'Unknown';
}

export function checkInfo(info) {
  if (info._type === 'playlist' && info.entries?.length) info = info.entries[0];
  if (info.is_live) throw new EngineError('LIVE_STREAM');
  if (info.duration && info.duration > MAX_DURATION) throw new EngineError('TOO_LONG');
  return info;
}

export function buildExtractResponse(info, settings, url) {
  const canon = buildCanonical(info);
  const options = buildOptions(info, { defaultFormat: settings.defaultFormat });
  if (!options.video.length && !options.audio.length) throw new EngineError('NO_FORMATS');
  options.video = options.video.map((o) => ({ ...o, chapters: !!canon }));
  return {
    url,
    id: info.id || null,
    title: info.title || 'Untitled',
    description: (info.description || '').slice(0, 2000),
    thumbnail: info.thumbnail || null,
    platform: platformFromInfo(info),
    channel: info.uploader || info.channel || null,
    viewCount: info.view_count ?? null,
    duration: info.duration || null,
    chapters: canon ? { count: canon.chapters.length, source: canon.source, list: canon.chapters.map(({ title, startTime, endTime }) => ({ title, startTime, endTime })) } : { count: 0, list: [] },
    subtitles: Object.keys(info.subtitles || {}).slice(0, 40),
    formatCount: options.video.length + options.audio.length,
    options,
    defaults: pickDefaults(options, settings),
  };
}
