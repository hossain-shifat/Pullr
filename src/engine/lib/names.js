const WINDOWS_RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i;

/** Safe single file-name component (no separators/control chars), bounded by bytes. */
export function safeName(input, fallback = 'download') {
  let s = String(input || '')
    .normalize('NFKC')
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .trim();
  if (!s || WINDOWS_RESERVED.test(s)) s = fallback;
  const enc = new TextEncoder();
  while (enc.encode(s).length > 150) s = s.slice(0, -1);
  return s.trim() || fallback;
}

export const extOf = (name = '') => (name.includes('.') ? name.split('.').pop().toLowerCase() : '');

const MIME = { mp4: 'video/mp4', mkv: 'video/x-matroska', webm: 'video/webm', m4a: 'audio/mp4', mp3: 'audio/mpeg', opus: 'audio/ogg', ogg: 'audio/ogg', aac: 'audio/aac' };
export const mimeFor = (ext, kind) => MIME[ext] || (kind === 'audio' ? 'audio/*' : 'video/*');
