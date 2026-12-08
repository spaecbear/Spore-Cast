import { exportHistory, pickBackupText, restorePhotos } from '../store/backupFiles';
import { mergeHistory, parseHistoryFile, photosToRestore } from '../store/history';
import { useStore } from '../store/StoreProvider';
import { notify } from './confirm';

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 'es'}`;

/** Export finished grows (with photos) and merge them in on another device. */
export function useHistoryTransfer() {
  const { state, update } = useStore();
  const endedCount = state.batches.filter((b) => b.status === 'ended').length;

  const exportNow = async () => {
    if (!endedCount) {
      notify('Nothing to export yet', 'End a batch first; finished grows are what History exports.');
      return;
    }
    try {
      await exportHistory(state);
    } catch (e) {
      notify('Export failed', e instanceof Error ? e.message : String(e));
    }
  };

  const importNow = async () => {
    try {
      const text = await pickBackupText();
      if (!text) return;
      let file;
      try {
        file = parseHistoryFile(text);
      } catch (e) {
        if (text.includes('"data"')) throw new Error('That looks like a full backup. Use Settings → Restore everything from backup instead.');
        throw e;
      }
      const photoMap = restorePhotos(file, photosToRestore(state, file));
      const preview = mergeHistory(state, file, photoMap);
      update((s) => mergeHistory(s, file, photoMap).state);
      const photos = Object.keys(photoMap).length;
      notify(
        'History imported',
        [
          `${plural(preview.added, 'batch')} added`,
          preview.skipped ? `${preview.skipped} already here` : null,
          preview.speciesAdded ? `${preview.speciesAdded} species added` : null,
          photos ? `${photos} photo${photos === 1 ? '' : 's'}` : null,
        ]
          .filter(Boolean)
          .join(', ') + '.',
      );
    } catch (e) {
      notify('Import failed', e instanceof Error ? e.message : String(e));
    }
  };

  return { exportNow, importNow, endedCount };
}
