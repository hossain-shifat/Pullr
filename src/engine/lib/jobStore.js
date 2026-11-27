/**
 * SQLite persistence for download history/job metadata and settings.
 * `x` is a tiny executor so the same SQL runs on expo-sqlite (device) and node:sqlite (tests):
 *   { exec(sql), run(sql, params), all(sql, params) }  (all async)
 */
export function createJobStore(x) {
  return {
    async init() {
      await x.exec(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS jobs (
          id TEXT PRIMARY KEY, status TEXT NOT NULL, created_at INTEGER NOT NULL,
          title TEXT, url TEXT, kind TEXT, output_uri TEXT, file_size INTEGER, data TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      `);
    },
    async save(j) {
      await x.run(
        `INSERT INTO jobs (id,status,created_at,title,url,kind,output_uri,file_size,data) VALUES (?,?,?,?,?,?,?,?,?)
         ON CONFLICT(id) DO UPDATE SET status=excluded.status,title=excluded.title,output_uri=excluded.output_uri,file_size=excluded.file_size,data=excluded.data`,
        [j.id, j.status, j.createdAt, j.title, j.url, j.kind, j.contentUri || null, j.fileSize || null, JSON.stringify(j)]
      );
    },
    async loadAll() {
      const rows = await x.all('SELECT data FROM jobs ORDER BY created_at DESC', []);
      return rows.map((r) => JSON.parse(r.data));
    },
    async remove(id) { await x.run('DELETE FROM jobs WHERE id=?', [id]); },
    async getSetting(key, fallback) {
      const r = await x.all('SELECT value FROM settings WHERE key=?', [key]);
      return r.length ? JSON.parse(r[0].value) : fallback;
    },
    async setSetting(key, value) {
      await x.run('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', [key, JSON.stringify(value)]);
    },
  };
}
