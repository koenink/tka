import AsyncStorage from '@react-native-async-storage/async-storage';

/** Sesi SIMTRO yang sedang berjalan atau dijeda, disimpan agar bisa dilanjutkan. */
const KEY = 'simtro:run:v1';

export async function loadRun(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export async function saveRun(raw: string): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, raw);
  } catch {
    // penyimpanan penuh atau tidak tersedia: sesi tetap berjalan di memori
  }
}

export async function clearRun(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    // diabaikan
  }
}
