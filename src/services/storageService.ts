import { PersistedState } from '../types';

const STORAGE_KEY = 'cherry_marketplace_state_v1';
export const CURRENT_SCHEMA_VERSION = 1;

/**
 * Storage adapter structured to mirror async repository patterns so
 * Firebase Firestore or Supabase can replace localStorage with minimal changes.
 */
export const storageService = {
  load(fallback: () => PersistedState): PersistedState {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback();
      const parsed = JSON.parse(raw) as PersistedState;
      if (!parsed || parsed.version !== CURRENT_SCHEMA_VERSION || !Array.isArray(parsed.providers)) {
        return fallback();
      }
      return parsed;
    } catch {
      return fallback();
    }
  },

  save(state: PersistedState): boolean {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      // Handle localStorage quota gracefully if many large images are uploaded
      return false;
    }
  },

  clear(): void {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
  },
};
