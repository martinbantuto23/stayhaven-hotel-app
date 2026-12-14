import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { supabase } from '@/lib/supabase';

export async function pickAndUploadPhoto(folder: 'hotels' | 'rooms'): Promise<string | null> {
  const selected = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'], allowsEditing: true, quality: 0.75, base64: true,
  });
  if (selected.canceled) return null;
  const photo = selected.assets[0];
  if (photo.fileSize && photo.fileSize > 5 * 1024 * 1024) {
    throw new Error('Choose a photo smaller than 5 MB.');
  }
  let bytes: ArrayBuffer | File;
  let contentType = 'image/jpeg';
  let ext = 'jpg';
  if (Platform.OS === 'web' && photo.file) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.file.type)) {
      throw new Error('Choose a JPEG, PNG, or WebP photo.');
    }
    bytes = photo.file;
    contentType = photo.file.type;
    ext = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
  } else {
    if (!photo.base64) throw new Error('The selected image could not be read.');
    // ImagePicker's base64 field contains JPEG data, even for converted HEIC images.
    bytes = decode(photo.base64);
    if (bytes.byteLength > 5 * 1024 * 1024) throw new Error('Choose a photo smaller than 5 MB.');
  }
  const filename = Date.now() + '-' + Math.random().toString(36).slice(2, 12) + '.' + ext;
  const path = folder + '/' + filename;
  const { error } = await supabase.storage.from('hotel-images').upload(path, bytes, {
    contentType, upsert: false, cacheControl: '3600',
  });
  if (error) throw new Error(error.message);
  return supabase.storage.from('hotel-images').getPublicUrl(path).data.publicUrl;
}
