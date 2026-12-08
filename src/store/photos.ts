// Photos live as files in the app's document directory; state stores only their URI.
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

const photoDir = () => new Directory(Paths.document, 'photos');

/** Ask for a photo from the camera or library and copy it somewhere permanent. */
export async function pickPhoto(source: 'camera' | 'library'): Promise<string | null> {
  const perm =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
  const res =
    source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets[0]) return null;
  if (Platform.OS === 'web') return compressForWeb(res.assets[0].uri);
  return persist(res.assets[0].uri);
}

/** Web build max photo edge. Small JPEGs (~60-120 KB) keep browser storage from filling up. */
const WEB_MAX_EDGE = 1024;

/**
 * The web build has no file system and picked images are temporary blob URLs,
 * so photos are shrunk and stored inline as data URLs with the rest of the state.
 */
function compressForWeb(uri: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => {
      const scale = Math.min(1, WEB_MAX_EDGE / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Canvas unavailable'));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.6));
    };
    img.onerror = () => reject(new Error('Could not read that image'));
    img.src = uri;
  });
}

function persist(uri: string): string {
  const dir = photoDir();
  if (!dir.exists) dir.create({ intermediates: true });
  const src = new File(uri);
  const dest = new File(dir, `${Date.now()}-${src.name}`);
  src.copy(dest);
  return dest.uri;
}

export function deletePhoto(uri: string | null) {
  if (!uri || Platform.OS === 'web' || uri.startsWith('data:')) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // already gone
  }
}
