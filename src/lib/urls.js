const URL_RE = /https?:\/\/[^\s<>"'()]+/gi;

const KNOWN = [
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$|(^|\.)youtube-nocookie\.com$/, 'YouTube'],
  [/(^|\.)facebook\.com$|(^|\.)fb\.watch$|(^|\.)fb\.com$/, 'Facebook'],
  [/(^|\.)instagram\.com$/, 'Instagram'],
  [/(^|\.)tiktok\.com$/, 'TikTok'],
  [/(^|\.)twitter\.com$|(^|\.)x\.com$/, 'X'],
  [/(^|\.)vimeo\.com$/, 'Vimeo'],
  [/(^|\.)dailymotion\.com$|(^|\.)dai\.ly$/, 'Dailymotion'],
  [/(^|\.)twitch\.tv$/, 'Twitch'],
  [/(^|\.)reddit\.com$|(^|\.)redd\.it$/, 'Reddit'],
  [/(^|\.)soundcloud\.com$/, 'SoundCloud'],
];

const PRIVATE_HOST = /^(localhost|.*\.local|.*\.internal|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[?::1\]?$)/i;

export function knownPlatform(host) {
  for (const [re, name] of KNOWN) if (re.test(host)) return name;
  return null;
}

/** Pull every http(s) URL out of arbitrary shared text; trims trailing punctuation; dedupes. */
export function extractUrls(text) {
  if (!text || typeof text !== 'string') return [];
  const found = text.match(URL_RE) || [];
  const out = [];
  for (const raw of found) {
    const cleaned = raw.replace(/[.,;:!?)\]}>]+$/, '');
    if (!out.includes(cleaned)) out.push(cleaned);
  }
  return out;
}

/** Classify for UI: invalid | known(platform) | unverified (yt-dlp decides during analysis) */
export function classifyUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { return { status: 'invalid', url: raw }; }
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) return { status: 'invalid', url: raw };
  if (PRIVATE_HOST.test(u.hostname)) return { status: 'invalid', url: raw };
  const platform = knownPlatform(u.hostname);
  return { status: platform ? 'known' : 'unverified', platform, url: u.toString(), display: u.host.replace(/^www\./, '') + (u.pathname === '/' ? '' : u.pathname) + u.search };
}

/** Choose the best URL out of shared text: known platforms first, else first valid. */
export function pickBestUrl(text) {
  const all = extractUrls(text).map(classifyUrl).filter((c) => c.status !== 'invalid');
  return all.find((c) => c.status === 'known') || all[0] || null;
}

export const shortUrl = (url) => { try { const u = new URL(url); return (u.host.replace(/^www\./, '') + u.pathname + u.search).slice(0, 40); } catch { return url; } };
