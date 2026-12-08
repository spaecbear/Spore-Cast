// File I/O for backups: write + share sheet for export, document picker for import.
import { format } from 'date-fns';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { toBackup } from './backup';
import { selectHistory, toHistoryFile, type HistoryFile } from './history';
import type { AppState } from './state';

export async function exportBackup(state: AppState): Promise<void> {
  await shareJson(`spore-cast-backup-${format(new Date(), 'yyyy-MM-dd')}.json`, toBackup(state));
}

/** Web: download. Native: write to cache and open the share sheet (Drive, Files, AirDrop, email…). */
async function shareJson(name: string, json: string): Promise<void> {
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(json);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save Spore-Cast file' });
}

/** Returns the picked file's text, or null if cancelled. */
export async function pickBackupText(): Promise<string | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets[0]) return null;
  const uri = res.assets[0].uri;
  if (Platform.OS === 'web') return (await fetch(uri)).text();
  return new File(uri).text();
}

// ---- History transfer (merge, with photos embedded) ---------------------------------

async function readPhotos(uris: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  if (Platform.OS === 'web') return out;
  for (const uri of uris) {
    try {
      const f = new File(uri);
      if (f.exists) out[uri] = await f.base64();
    } catch {
      // missing photo: export the note without it
    }
  }
  return out;
}

export async function exportHistory(state: AppState): Promise<{ batches: number; photos: number }> {
  const sel = selectHistory(state);
  const photos = await readPhotos(sel.photoUris);
  const json = toHistoryFile(sel, photos);
  const name = `spore-cast-history-${format(new Date(), 'yyyy-MM-dd')}.json`;
  await shareJson(name, json);
  return { batches: sel.batches.length, photos: Object.keys(photos).length };
}

/** Save embedded photos into this device's photo folder; returns old URI -> new URI. */
export function restorePhotos(file: HistoryFile, uris: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  if (Platform.OS === 'web') return map;
  const dir = new Directory(Paths.document, 'photos');
  if (!dir.exists) dir.create({ intermediates: true });
  uris.forEach((uri, i) => {
    try {
      const ext = uri.split('.').pop()?.split('?')[0] || 'jpg';
      const dest = new File(dir, `imported-${Date.now()}-${i}.${ext}`);
      dest.create();
      dest.write(file.photos[uri], { encoding: 'base64' });
      map[uri] = dest.uri;
    } catch {
      // skip unreadable photo
    }
  });
  return map;
}
