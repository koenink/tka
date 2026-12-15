import AsyncStorage from '@react-native-async-storage/async-storage';
import { MAX_STORED_ATTEMPTS } from '../config';
import { EMPTY_STATE, normalizeState, type PersistedState } from '../logic/persist';

const KEY = 'latihan-tka:state:v1';

export async function loadState(): Promise<PersistedState> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return EMPTY_STATE;
    return normalizeState(JSON.parse(raw), MAX_STORED_ATTEMPTS);
  } catch {
    return EMPTY_STATE;
  }
}

export async function saveState(state: PersistedState): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Penyimpanan penuh atau tidak tersedia: aplikasi tetap berjalan, data sesi ini hanya ada di memori.
  }
}

export async function clearState(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    // diabaikan
  }
}
