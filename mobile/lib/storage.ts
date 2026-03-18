import { createMMKV } from 'react-native-mmkv';
import type { StateStorage } from 'zustand/middleware';

const mmkv = createMMKV({ id: 'scopedin-storage' });

/** Synchronous key-value storage for Zustand persist middleware */
export const mmkvStorage: StateStorage = {
  getItem: (name: string) => mmkv.getString(name) ?? null,
  setItem: (name: string, value: string) => mmkv.set(name, value),
  removeItem: (name: string) => {
    mmkv.remove(name);
  },
};

/** Direct MMKV instance for non-Zustand usage (widget state, sync, etc.) */
export { mmkv };
