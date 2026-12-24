import type { StateStorage } from 'zustand/middleware';

const memoryFallback = new Map<string, string>();

let sqliteStorage: {
  getItemSync(key: string): string | null;
  setItemSync(key: string, value: string): void;
  removeItemSync(key: string): void;
} | null = null;

function getBackend() {
  if (sqliteStorage) return sqliteStorage;
  try {
    // Dynamically required so pure Node/Vitest tests never choke on Expo native modules
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-sqlite/kv-store');
    if (mod?.Storage?.getItemSync) {
      sqliteStorage = mod.Storage;
      return sqliteStorage;
    }
  } catch {
    // Fall back to in-memory map on Node/Vitest
  }
  return null;
}

export function createNamespacedKvStorage(namespace: string): StateStorage {
  const prefix = `examos.${namespace}.`;
  return {
    getItem(name: string): string | null {
      const key = prefix + name;
      const backend = getBackend();
      if (backend) {
        try {
          return backend.getItemSync(key);
        } catch {
          return memoryFallback.get(key) ?? null;
        }
      }
      return memoryFallback.get(key) ?? null;
    },
    setItem(name: string, value: string): void {
      const key = prefix + name;
      const backend = getBackend();
      if (backend) {
        try {
          backend.setItemSync(key, value);
          return;
        } catch {
          memoryFallback.set(key, value);
          return;
        }
      }
      memoryFallback.set(key, value);
    },
    removeItem(name: string): void {
      const key = prefix + name;
      const backend = getBackend();
      if (backend) {
        try {
          backend.removeItemSync(key);
          return;
        } catch {
          memoryFallback.delete(key);
          return;
        }
      }
      memoryFallback.delete(key);
    },
  };
}
