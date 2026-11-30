/** The calls that touch the file system, the share sheet and the file picker. */

import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Writes the text to a file in the cache directory (replacing one of the same name) and opens the share sheet. */
export async function shareCsvFile(name: string, text: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }
  const file = new File(Paths.cache, name);
  if (!file.exists) file.create();
  file.write(text);
  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
  });
}

/** Lets the user pick a CSV file and returns its text, or null if they cancelled. */
export async function pickCsvText(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: 'text/csv' });
  if (result.canceled) return null;
  return new File(result.assets[0].uri).text();
}
