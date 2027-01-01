/**
 * Service selection for the DataStore (local vs Supabase) and FileStorage (local vs Google Drive).
 *
 * Rules:
 * - All env vars for a service filled -> use that remote service.
 * - All env vars for a service blank  -> use local persistent storage (.local-data/).
 * - Only some env vars filled         -> throw ServiceConfigError listing missing keys.
 *
 * Server-only: never prefix any of these env vars with NEXT_PUBLIC_.
 */

export const SUPABASE_ENV_KEYS = ["SUPABASE_URL", "SUPABASE_SECRET_KEY"] as const;
export const GOOGLE_DRIVE_ENV_KEYS = [
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_REFRESH_TOKEN",
  "GOOGLE_DRIVE_FOLDER_ID",
] as const;

export type SupabaseConfig = {
  kind: "supabase";
  url: string;
  secretKey: string;
};

export type LocalDataConfig = {
  kind: "local";
  dataDir: string;
};

export type DataStoreConfig = SupabaseConfig | LocalDataConfig;

export type GoogleDriveConfig = {
  kind: "gdrive";
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  folderId: string;
};

export type LocalFileStorageConfig = {
  kind: "local";
  uploadsDir: string;
};

export type FileStorageConfig = GoogleDriveConfig | LocalFileStorageConfig;

export class ServiceConfigError extends Error {
  readonly service: "supabase" | "gdrive";
  readonly missing: string[];
  readonly present: string[];

  constructor(service: "supabase" | "gdrive", missing: string[], present: string[]) {
    const label = service === "supabase" ? "Supabase" : "Google Drive";
    const fallback = service === "supabase" ? "local data store" : "local file storage";
    super(
      `${label} configuration is incomplete. Missing: ${missing.join(", ")} (set: ${present.join(", ")}). ` +
        `Fill all ${label} env vars to use ${label}, or leave all of them blank to use ${fallback}.`,
    );
    this.name = "ServiceConfigError";
    this.service = service;
    this.missing = missing;
    this.present = present;
  }
}

function readEnv(key: string): string {
  const raw = process.env[key];
  return typeof raw === "string" ? raw.trim() : "";
}

export function getLocalDataDir(): string {
  return readEnv("LOCAL_DATA_DIR") || ".local-data";
}

function partitionEnvKeys(keys: readonly string[]) {
  const values: Record<string, string> = {};
  const present: string[] = [];
  const missing: string[] = [];
  for (const key of keys) {
    const val = readEnv(key);
    values[key] = val;
    if (val) present.push(key);
    else missing.push(key);
  }
  return { values, present, missing };
}

export function assertLocalStorageAllowed(kind: "data" | "files"): void {
  if (process.env.NODE_ENV === "production") {
    const label = kind === "data" ? "Local data store" : "Local file storage";
    const required =
      kind === "data"
        ? SUPABASE_ENV_KEYS.join(", ")
        : GOOGLE_DRIVE_ENV_KEYS.join(", ");
    throw new Error(
      `${label} is disabled when NODE_ENV=production. Configure ${required} instead.`,
    );
  }
}

export function resolveDataStoreConfig(): DataStoreConfig {
  const { values, present, missing } = partitionEnvKeys(SUPABASE_ENV_KEYS);
  if (present.length === 0) {
    assertLocalStorageAllowed("data");
    return { kind: "local", dataDir: getLocalDataDir() };
  }
  if (missing.length > 0) {
    throw new ServiceConfigError("supabase", missing, present);
  }
  const url = values.SUPABASE_URL.replace(/\/+$/, "");
  if (!/^https?:\/\/\S+$/i.test(url)) {
    throw new Error("SUPABASE_URL must be a valid http:// or https:// URL.");
  }
  return {
    kind: "supabase",
    url,
    secretKey: values.SUPABASE_SECRET_KEY,
  };
}

export function resolveFileStorageConfig(): FileStorageConfig {
  const { values, present, missing } = partitionEnvKeys(GOOGLE_DRIVE_ENV_KEYS);
  if (present.length === 0) {
    assertLocalStorageAllowed("files");
    return { kind: "local", uploadsDir: `${getLocalDataDir()}/uploads` };
  }
  if (missing.length > 0) {
    throw new ServiceConfigError("gdrive", missing, present);
  }
  return {
    kind: "gdrive",
    clientId: values.GOOGLE_CLIENT_ID,
    clientSecret: values.GOOGLE_CLIENT_SECRET,
    refreshToken: values.GOOGLE_REFRESH_TOKEN,
    folderId: values.GOOGLE_DRIVE_FOLDER_ID,
  };
}
