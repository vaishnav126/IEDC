/**
 * Singleton factories for the unified DataStore and FileStorage interfaces.
 *
 * Selection is automatic from server env vars:
 * - Supabase (SUPABASE_URL + SUPABASE_SECRET_KEY): all filled -> Supabase, all blank -> local, partial -> clear error.
 * - Google Drive (GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET + GOOGLE_REFRESH_TOKEN + GOOGLE_DRIVE_FOLDER_ID):
 *   all filled -> Google Drive, all blank -> local, partial -> clear error.
 */
import type { DataStore } from "./data-store";
import type { FileStorage } from "./file-storage";
import { createGoogleDriveFileStorage } from "./gdrive-file-storage";
import { createLocalDataStore } from "./local-data-store";
import { createLocalFileStorage } from "./local-file-storage";
import { resolveDataStoreConfig, resolveFileStorageConfig } from "./service-config";
import { createSupabaseDataStore } from "./supabase-data-store";

declare global {
  // eslint-disable-next-line no-var
  var __iedcDataStore: { key: string; store: DataStore } | undefined;
  // eslint-disable-next-line no-var
  var __iedcFileStorage: { key: string; storage: FileStorage } | undefined;
}

export function getDataStore(): DataStore {
  const cfg = resolveDataStoreConfig();
  const key = cfg.kind === "supabase" ? `supabase:${cfg.url}` : `local:${cfg.dataDir}`;
  if (globalThis.__iedcDataStore?.key === key) {
    return globalThis.__iedcDataStore.store;
  }
  const store =
    cfg.kind === "supabase"
      ? createSupabaseDataStore(cfg)
      : createLocalDataStore({ dataDir: cfg.dataDir });
  globalThis.__iedcDataStore = { key, store };
  return store;
}

export function getFileStorage(): FileStorage {
  const cfg = resolveFileStorageConfig();
  const key = cfg.kind === "gdrive" ? `gdrive:${cfg.folderId}` : `local:${cfg.uploadsDir}`;
  if (globalThis.__iedcFileStorage?.key === key) {
    return globalThis.__iedcFileStorage.storage;
  }
  const storage =
    cfg.kind === "gdrive"
      ? createGoogleDriveFileStorage(cfg)
      : createLocalFileStorage(cfg.uploadsDir);
  globalThis.__iedcFileStorage = { key, storage };
  return storage;
}

/** Test helper to clear cached adapter instances after env changes. */
export function resetStorageForTests(): void {
  globalThis.__iedcDataStore = undefined;
  globalThis.__iedcFileStorage = undefined;
}
