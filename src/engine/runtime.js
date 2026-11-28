import * as FileSystem from 'expo-file-system/legacy';
import * as SQLite from 'expo-sqlite';
import native, { nativeAvailable } from '../../modules/pullr-engine';
import { createLocalEngine } from './localEngine';
import { EngineError } from './lib/errors';

let dbPromise;
const db = () => (dbPromise ||= SQLite.openDatabaseAsync('pullr.db'));
const sql = {
  exec: async (s) => (await db()).execAsync(s),
  run: async (s, p = []) => (await db()).runAsync(s, p),
  all: async (s, p = []) => (await db()).getAllAsync(s, p),
};

// App-private temp area only. Final files go to MediaStore via the native module.
const tmpRoot = `${FileSystem.documentDirectory}pullr-tmp/`;
const fs = {
  tmpRoot,
  mkdir: (p) => FileSystem.makeDirectoryAsync(p, { intermediates: true }).catch(() => {}),
  readDir: (p) => FileSystem.readDirectoryAsync(p).catch(() => []),
  size: async (p) => (await FileSystem.getInfoAsync(p)).size || 0,
  write: (p, t) => FileSystem.writeAsStringAsync(p, t),
  remove: (p) => FileSystem.deleteAsync(p, { idempotent: true }),
};

const nativeApi = nativeAvailable ? new Proxy(native, {
  get(t, k) {
    if (k === 'addProgressListener') return (cb) => t.addListener('onProgress', cb);
    return t[k];
  },
}) : null;

const uuid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
  const r = (Math.random() * 16) | 0;
  return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
});

// If this build has no native module (Expo Go, web, outdated APK) every call fails with a clear error.
const unavailable = new Proxy({ mode: 'unavailable', onJobEvent: () => {}, notifyEvent: () => { throw new EngineError('NO_ENGINE'); } }, {
  get: (t, k) => (k in t ? t[k] : async () => { throw new EngineError('NO_ENGINE'); }),
});

export const engine = nativeAvailable ? createLocalEngine({ native: nativeApi, fs, sql, uuid }) : unavailable;
export { nativeAvailable };
