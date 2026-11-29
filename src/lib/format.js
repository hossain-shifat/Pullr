export function fmtBytes(n) {
  if (n == null || !Number.isFinite(n)) return null;
  // Decimal units (1 GB = 1000 MB) like Android's Files app, so sizes match what the phone shows.
  if (n >= 1e9) return `${(n / 1e9).toFixed(n >= 10e9 ? 0 : 1)} GB`;
  if (n >= 1e6) return `${Math.round(n / 1e6)} MB`;
  if (n >= 1e3) return `${Math.round(n / 1e3)} KB`;
  return `${n} B`;
}
/** Estimated sizes get "~". Unknown stays unknown: never invented. */
export const fmtEst = (n) => (n == null ? null : `~${fmtBytes(n)}`);
/** Real byte counts show plain; approximations show "~". */
export const fmtOpt = (o) => (!o || o.size == null ? null : o.sizeExact ? fmtBytes(o.size) : `~${fmtBytes(o.size)}`);

export function fmtDuration(sec) {
  if (sec == null || !Number.isFinite(sec)) return '--:--';
  sec = Math.round(sec);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  const p = (x) => String(x).padStart(2, '0');
  return h ? `${p(h)}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
}
export const fmtTimestamp = (sec) => fmtDuration(sec);

export function fmtSpeed(bps) {
  if (!bps || bps < 1) return null;
  if (bps >= 1024 ** 2) return `${(bps / 1024 ** 2).toFixed(1)} MB/s`;
  return `${Math.max(1, Math.round(bps / 1024))} KB/s`;
}
export function fmtEta(s) { if (s == null) return null; if (s < 60) return `${s}s left`; if (s < 3600) return `${Math.round(s / 60)}m left`; return `${(s / 3600).toFixed(1)}h left`; }
export function fmtViews(n) {
  if (n == null) return null;
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B views`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M views`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K views`;
  return `${n} views`;
}
export function fmtRelativeDay(ts) {
  if (!ts) return '';
  const d = new Date(ts), now = new Date();
  const days = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return d.toLocaleDateString();
}
export const STAGE_LABEL = {
  queued: 'Queued', preparing: 'Preparing', downloading: 'Downloading', merging: 'Merging',
  embedding: 'Embedding chapters', verifying: 'Verifying', completed: 'Completed',
  paused: 'Paused', cancelled: 'Cancelled', failed: 'Failed',
};

/** "1.12 / 2.87 GB": downloaded and total in the SAME unit (chosen by the total) so they are comparable at a glance. */
export function fmtPair(done, total) {
  const d = Math.max(0, done || 0);
  if (!total || !Number.isFinite(total)) return d ? fmtBytes(d) : null;
  const [div, unit, dec] = total >= 1e9 ? [1e9, 'GB', 2] : total >= 1e6 ? [1e6, 'MB', total >= 1e8 ? 0 : 1] : [1e3, 'KB', 0];
  return `${(Math.min(d, total) / div).toFixed(dec)} / ${(total / div).toFixed(dec)} ${unit}`;
}
