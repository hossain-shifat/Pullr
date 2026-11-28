import { EngineError } from './errors';

export const DEFAULTS = {
  defaultFormat: 'mp4',         // 'mp4' | 'mkv' container preference for video
  preferredVideoHeight: 1080,   // quick-pick target
  preferredAudioFormat: 'best', // 'best' | 'm4a' | 'webm'
  maxConcurrent: 2,
  bandwidthLimit: '',           // yt-dlp --limit-rate e.g. "2M"; '' = unlimited
  filenameTemplate: 'title',    // 'title' | 'title-quality' | 'title-id'
  autoCleanTemp: true,
  folderName: 'Pullr',          // sub-folder inside Movies/ and Music/
  saveTreeUri: '',              // SAF tree uri of the folder the user chose ('' = default Movies/Pullr, Music/Pullr)
  saveLabel: '',                // readable path of that folder
  locationAsked: false,         // the first-run location prompt was answered
  extraArgs: '',                // advanced yt-dlp args, e.g. --extractor-args youtube:player_client=android_vr
};

const BLOCKED_ARGS = /^(--exec|--exec-before-download|--config-locations?|--plugin-dirs?|-o|--output|-P|--paths|-a|--batch-file|--load-info-json|--cookies|--cookies-from-browser|--netrc|--ffmpeg-location|--use-postprocessor|--print-to-file|--download-archive|--write-.*|--dump-.*|--no-clean-info-json)$/;

export const VALIDATORS = {
  defaultFormat: (v) => ['mp4', 'mkv'].includes(v),
  preferredVideoHeight: (v) => Number.isInteger(v) && v >= 144 && v <= 4320,
  preferredAudioFormat: (v) => ['best', 'm4a', 'webm'].includes(v),
  maxConcurrent: (v) => Number.isInteger(v) && v >= 1 && v <= 4,
  bandwidthLimit: (v) => typeof v === 'string' && (v === '' || /^\d+(\.\d+)?[KkMm]?$/.test(v)),
  filenameTemplate: (v) => ['title', 'title-quality', 'title-id'].includes(v),
  autoCleanTemp: (v) => typeof v === 'boolean',
  folderName: (v) => typeof v === 'string' && /^[\w][\w .-]{0,39}$/.test(v) && !v.includes('..'),
  saveTreeUri: (v) => typeof v === 'string' && v.length <= 800 && (v === '' || v.startsWith('content://')),
  saveLabel: (v) => typeof v === 'string' && v.length <= 200,
  locationAsked: (v) => typeof v === 'boolean',
  extraArgs: (v) => typeof v === 'string' && v.length <= 300 && tokenize(v).every((t) => !t.startsWith('-') || !BLOCKED_ARGS.test(t.split('=')[0])),
};

export function tokenize(str = '') {
  const out = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(str))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

/** Split "--a b --c" into valueless flags and option->value pairs (matches the native module's API). */
export function parseExtraArgs(str = '') {
  const t = tokenize(str);
  const flags = [];
  const opts = {};
  for (let i = 0; i < t.length; i++) {
    const tok = t[i];
    if (!tok.startsWith('-')) continue;
    if (tok.includes('=')) { const [k, ...v] = tok.split('='); opts[k] = v.join('='); continue; }
    const next = t[i + 1];
    if (next !== undefined && !next.startsWith('-')) { opts[tok] = next; i++; } else flags.push(tok);
  }
  return { flags, opts };
}

export function validatePatch(patch) {
  const clean = {};
  for (const [k, v] of Object.entries(patch || {})) {
    if (!(k in VALIDATORS)) continue;
    if (!VALIDATORS[k](v)) throw new EngineError('BAD_SETTING', k);
    clean[k] = v;
  }
  return clean;
}
