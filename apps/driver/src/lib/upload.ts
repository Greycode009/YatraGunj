/**
 * Document photo upload:
 *   1. take/pick a photo
 *   2. shrink it (max 1280px, JPEG 60%) — a 4 MB camera photo becomes ~200 KB,
 *      which matters on slow mobile data
 *   3. ask the API for an upload URL, PUT the file straight to storage
 *   4. tell the API it's uploaded
 */
import { fetch as expoFetch } from 'expo/fetch';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import type { DocumentType, DriverMeView } from '@autoride/types';
import { api } from './api';

export type PhotoSource = 'camera' | 'gallery';

/** Returns the local uri of the chosen photo, or null if the user cancelled / denied. */
export async function pickPhoto(source: PhotoSource): Promise<string | null> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('CAMERA_PERMISSION');
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsEditing: false };
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled) return null;
  return result.assets[0]?.uri ?? null;
}

async function compress(uri: string): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  context.resize({ width: 1280, height: null });
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.6 });
  return saved.uri;
}

export async function uploadDocument(type: DocumentType, photoUri: string): Promise<DriverMeView> {
  const file = new File(await compress(photoUri));
  const contentType = 'image/jpeg';

  const upload = await api.drivers.documentUploadUrl({ type, contentType, sizeBytes: file.size });

  // expo/fetch can send a File as the body. Content-Length is set automatically
  // and must equal sizeBytes (storage checks it).
  const res = await expoFetch(upload.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: file,
  });
  if (!res.ok) throw new Error(`Upload failed (${res.status})`);

  return api.drivers.confirmDocument({ type, key: upload.key });
}
