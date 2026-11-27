import { EngineError } from './errors';

const BLOCKED_HOST = /^(localhost|.*\.local|.*\.internal|.*\.localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[?::1?\]?$|\[?f[cd][0-9a-f]{2}:|\[?fe[89ab][0-9a-f]:)/i;

/** Parse + sanity-check a URL typed/shared by the user. Returns the normalized string. */
export function parseUrlLite(input) {
  if (typeof input !== 'string' || input.length > 2048) throw new EngineError('INVALID_URL');
  let u;
  try { u = new URL(input.trim()); } catch { throw new EngineError('INVALID_URL'); }
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) throw new EngineError('INVALID_URL');
  if (!u.hostname || BLOCKED_HOST.test(u.hostname.toLowerCase())) throw new EngineError('BLOCKED_URL');
  return u.toString();
}
