/**
 * Unified server-side FileStorage interface for uploads (profile photos,
 * B.Tech resources, event posters, certificates).
 *
 * Implementations:
 * - LocalFileStorage (default when GOOGLE_* vars are blank): files under .local-data/uploads/
 * - GoogleDriveFileStorage (when all GOOGLE_* vars are set): Google Drive REST API v3
 */

export type FileStorageKind = "local" | "gdrive";

export type FileUploadInput = {
  buffer: Buffer;
  filename: string;
  contentType: string;
  folder?: string;
};

export type StoredFile = {
  id: string;
  name: string;
  contentType: string;
  size: number;
  url: string;
  provider: FileStorageKind;
  folder?: string;
  createdAt: string;
};

export interface FileStorage {
  readonly kind: FileStorageKind;

  put(input: FileUploadInput): Promise<StoredFile>;
  get(id: string): Promise<{ buffer: Buffer; meta: StoredFile } | null>;
  delete(id: string): Promise<boolean>;
  list(folder?: string): Promise<StoredFile[]>;
  healthcheck(): Promise<{ ok: boolean; kind: FileStorageKind; details?: string }>;
}

/** Sanitizes user-supplied filenames for safe storage on disk or in Drive. */
export function sanitizeFilename(filename: string): string {
  const leaf = filename.split(/[/\\]+/).filter(Boolean).pop() ?? "";
  const cleaned = leaf.replace(/[^a-zA-Z0-9._-]/g, "_").trim();
  const collapsed = cleaned.replace(/_+/g, "_").replace(/^[._]+/, "");
  return (collapsed || "file").slice(0, 120);
}

/** Validates that a storage file ID contains no path traversal segments. */
export function isSafeFileId(id: string): boolean {
  return /^[a-zA-Z0-9._-]+$/.test(id) && !id.includes("..") && id.length <= 200;
}
