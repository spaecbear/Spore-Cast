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
  return persist(res.assets[0].uri);
}

function persist(uri: string): string {
  if (Platform.OS === 'web') return uri; // no persistent file system on web
  const dir = photoDir();
  if (!dir.exists) dir.create({ intermediates: true });
  const src = new File(uri);
  const dest = new File(dir, `${Date.now()}-${src.name}`);
  src.copy(dest);
  return dest.uri;
}

export function deletePhoto(uri: string | null) {
  if (!uri || Platform.OS === 'web') return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // already gone
  }
}
