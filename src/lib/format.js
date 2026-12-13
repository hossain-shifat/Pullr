export function fmtBytes(n) {
  if (n == null || !Number.isFinite(n)) return null;
  // Decimal units (1 GB = 1000 MB) like Android's Files app, so sizes match what the phone shows.
  // B / KB whole, MB one decimal up to 100 MB then whole, GB always two decimals ("1.12 GB"). Thresholds sit just below
  // the next unit so a rounded value never reads "1000 MB" or "100.0 MB".
  const v = Math.max(0, n);
  if (v >= 1e12) return `${(v / 1e12).toFixed(2)} TB`;
  if (v >= 99.95e9) return `${(v / 1e9).toFixed(1)} GB`;
  if (v >= 999.5e6) return `${(v / 1e9).toFixed(2)} GB`;
  if (v >= 99.95e6) return `${Math.round(v / 1e6)} MB`;
  if (v >= 999.5e3) return `${(v / 1e6).toFixed(1)} MB`;
  if (v >= 999.5) return `${Math.round(v / 1e3)} KB`;
  return `${Math.round(v)} B`;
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
export function fmtEta(s) {
  if (s == null || !Number.isFinite(s) || s < 0) return null;
  const t = Math.max(1, Math.round(s));
  if (t < 60) return `${t}s left`;
  if (t < 3600) { const m = Math.floor(t / 60); const r = t % 60; return r ? `${m}m ${r}s left` : `${m}m left`; }
  if (t < 86400) { const h = Math.floor(t / 3600); const m = Math.floor((t % 3600) / 60); return m ? `${h}h ${m}m left` : `${h}h left`; }
  const d = Math.floor(t / 86400); const h = Math.floor((t % 86400) / 3600); return h ? `${d}d ${h}h left` : `${d}d left`;
}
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

/** Downloaded-so-far: the same formatter as totals, so "11.4 MB / 52.3 MB" and "1.12 GB / 6.90 GB" always read in matching style. */
export const fmtDone = (n) => fmtBytes(Math.max(0, n || 0)) || '0 B';

/** "850 MB / 2.90 GB": real downloaded bytes over the total. No total -> just the downloaded amount (or null at 0). */
export function fmtPair(done, total) {
  const d = Math.max(0, done || 0);
  if (!total || !Number.isFinite(total)) return d ? fmtDone(d) : null;
  return `${fmtDone(Math.min(d, total))} / ${fmtBytes(total)}`;
}

/** Resolution class from real pixel size: short side (1920x1080 -> '1080p'). */
export const fmtRes = (w, h) => { const r = w && h ? Math.min(w, h) : h; return r ? `${r}p` : null; };

/** Best resolution label for a job: verified file dims > selected "WxH" > stored label; always short side ("1080p", never "1920p"). */
export function jobRes(job) {
  if (!job) return null;
  const fromMedia = fmtRes(job.media?.width, job.media?.height);
  if (fromMedia) return fromMedia;
  const m = /(\d{3,5})\s*[x×]\s*(\d{3,5})/.exec(job.resolution || '');
  if (m) return fmtRes(Number(m[1]), Number(m[2]));
  const l = /^(\d{3,5})p$/.exec(job.label || '');
  if (l) return job.label;
  return job.label || null;
}
