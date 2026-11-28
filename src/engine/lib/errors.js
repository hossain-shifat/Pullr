// Stable, user-safe error codes. Raw tool output is never shown to the user.
export const MESSAGES = {
  INVALID_URL: 'That does not look like a valid link.',
  UNSUPPORTED_URL: 'This link is not supported.',
  BLOCKED_URL: 'This address is not allowed.',
  VIDEO_UNAVAILABLE: 'This video is unavailable or was removed.',
  VIDEO_PRIVATE: 'This video is private or restricted.',
  AGE_RESTRICTED: 'This video is age-restricted and needs sign-in.',
  GEO_BLOCKED: 'This video is not available in your region.',
  DRM_PROTECTED: 'This video is DRM-protected and cannot be downloaded.',
  LIVE_STREAM: 'Live streams are not supported.',
  TOO_LONG: 'This video is longer than the allowed limit.',
  NO_FORMATS: 'No downloadable formats were found for this link.',
  BOT_CHECK: 'The site asked to verify you are not a bot. Try again later or update yt-dlp in Settings.',
  NETWORK: 'Network problem while contacting the source. Check your connection and try again.',
  EXTRACT_FAILED: 'Could not read this link. Try updating yt-dlp in Settings.',
  DOWNLOAD_FAILED: 'The download failed.',
  FFMPEG_FAILED: 'Media processing failed.',
  INSUFFICIENT_STORAGE: 'Not enough free storage for this download.',
  FILE_NOT_FOUND: 'The file is missing from your device.',
  PERMISSION_DENIED: 'Could not write the file to your device storage.',
  NO_ENGINE: 'The on-device download engine is not available in this build.',
  INTERRUPTED: 'Download was interrupted. Resume to continue.',
  NOT_FOUND: 'Not found.',
  BAD_REQUEST: 'Bad request.',
  BAD_STATE: 'That action is not available right now.',
  BAD_SETTING: 'Invalid setting.',
};

export class EngineError extends Error {
  constructor(code, detail) {
    super(MESSAGES[code] || code);
    this.code = code;
    this.detail = detail; // internal only
  }
}

export function classifyYtdlpError(stderr = '') {
  const s = String(stderr).toLowerCase();
  if (/unsupported url|no suitable extractor|is not a valid url/.test(s)) return 'UNSUPPORTED_URL';
  if (/not a bot|confirm you.re not a bot/.test(s)) return 'BOT_CHECK';
  if (/age-restricted|confirm your age/.test(s)) return 'AGE_RESTRICTED';
  if (/private video|this video is private|members-only|join this channel|login required|sign in to confirm|requires authentication/.test(s)) return 'VIDEO_PRIVATE';
  if (/video unavailable|has been removed|no longer available|does not exist|been terminated|404|not found|deleted/.test(s)) return 'VIDEO_UNAVAILABLE';
  if (/not available in your country|geo.?restrict|blocked it in your country/.test(s)) return 'GEO_BLOCKED';
  if (/drm/.test(s)) return 'DRM_PROTECTED';
  if (/is live|live event|live stream/.test(s)) return 'LIVE_STREAM';
  if (/requested format is not available|no video formats found/.test(s)) return 'NO_FORMATS';
  if (/no space left|enospc/.test(s)) return 'INSUFFICIENT_STORAGE';
  if (/permission denied|eacces/.test(s)) return 'PERMISSION_DENIED';
  if (/timed out|timeout|connection reset|temporary failure|network is unreachable|unable to download|name or service not known|getaddrinfo|ssl|unknownhost|unable to resolve/.test(s)) return 'NETWORK';
  return null;
}

/** Short, user-visible technical detail: prefers yt-dlp "ERROR:" lines, else the tail of the text. */
export function errorDetail(text = '') {
  const t = String(text || '').replace(/\x1b\[[0-9;]*m/g, '');
  const lines = t.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const errs = lines.filter((l) => /^ERROR:/i.test(l) || /error/i.test(l));
  return (errs.length ? errs.slice(-2) : lines.slice(-2)).join(' | ').slice(0, 400);
}
