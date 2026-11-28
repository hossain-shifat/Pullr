import { Directory } from 'expo-file-system';

/** "content://…/tree/primary%3ADownload%2FPullr" -> "Internal storage/Download/Pullr" */
export function labelFromTree(uri) {
  try {
    const m = String(uri).match(/\/tree\/([^/?]+)/);
    if (!m) return 'Chosen folder';
    const id = decodeURIComponent(m[1]);
    const i = id.indexOf(':');
    const vol = i < 0 ? id : id.slice(0, i);
    const rel = i < 0 ? '' : id.slice(i + 1);
    const root = vol === 'primary' ? 'Internal storage' : 'SD card';
    return rel ? `${root}/${rel}` : root;
  } catch { return 'Chosen folder'; }
}

/** Opens the system folder picker. Returns { uri, label } or null when cancelled. Permission is persisted by the picker. */
export async function pickSaveFolder() {
  try {
    const d = await Directory.pickDirectoryAsync();
    const uri = d?.uri;
    if (!uri || !String(uri).startsWith('content://')) return null;
    return { uri: String(uri), label: labelFromTree(uri) };
  } catch { return null; }
}
