/**
 * Persistent local file storage under .local-data/uploads/ (gitignored).
 * Stores raw blobs and an atomic meta.json index so uploaded files survive restarts.
 */
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  isSafeFileId,
  sanitizeFilename,
  type FileStorage,
  type FileUploadInput,
  type StoredFile,
} from "./file-storage";
import { assertLocalStorageAllowed } from "./service-config";

type MetaIndex = Record<string, StoredFile>;

export function createLocalFileStorage(uploadsDir?: string): FileStorage {
  assertLocalStorageAllowed("files");
  const rootDir = uploadsDir
    ? path.resolve(uploadsDir)
    : path.resolve(process.cwd(), ".local-data", "uploads");
  const metaPath = path.join(rootDir, "meta.json");

  let index: MetaIndex | null = null;
  let queue: Promise<unknown> = Promise.resolve();

  function ensureDir() {
    mkdirSync(rootDir, { recursive: true });
  }

  function writeAtomic(target: string, data: Buffer | string) {
    ensureDir();
    const tmp = `${target}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`;
    try {
      if (typeof data === "string") writeFileSync(tmp, data, "utf8");
      else writeFileSync(tmp, data);
      renameSync(tmp, target);
    } catch (err) {
      try {
        if (existsSync(tmp)) unlinkSync(tmp);
      } catch {
        // ignore cleanup failure
      }
      throw err;
    }
  }

  function loadIndex(): MetaIndex {
    if (index) return index;
    if (existsSync(metaPath)) {
      const parsed = JSON.parse(readFileSync(metaPath, "utf8")) as MetaIndex;
      index = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } else {
      index = {};
      ensureDir();
      writeAtomic(metaPath, JSON.stringify(index, null, 2));
    }
    return index;
  }

  function resolveBlobPath(id: string): string {
    if (!isSafeFileId(id)) {
      throw new Error("Invalid file ID.");
    }
    const target = path.resolve(rootDir, id);
    const prefix = rootDir.endsWith(path.sep) ? rootDir : `${rootDir}${path.sep}`;
    if (!target.startsWith(prefix)) {
      throw new Error("Invalid file path.");
    }
    return target;
  }

  function enqueue<T>(fn: () => T): Promise<T> {
    const task = queue.then(fn);
    queue = task.catch(() => {});
    return task;
  }

  return {
    kind: "local",

    async healthcheck() {
      try {
        ensureDir();
        loadIndex();
        return { ok: true, kind: "local", details: rootDir };
      } catch (err) {
        return {
          ok: false,
          kind: "local",
          details: err instanceof Error ? err.message : "Failed to initialize local uploads.",
        };
      }
    },

    put(input: FileUploadInput): Promise<StoredFile> {
      return enqueue(() => {
        const cleanName = sanitizeFilename(input.filename);
        const ext = path.extname(cleanName).slice(0, 16);
        const id = `${Date.now().toString(36)}_${randomBytes(8).toString("hex")}${ext}`;
        const folder = input.folder ? sanitizeFilename(input.folder) : undefined;
        const blobPath = resolveBlobPath(id);
        const meta: StoredFile = {
          id,
          name: cleanName,
          contentType: input.contentType || "application/octet-stream",
          size: input.buffer.byteLength,
          url: `/api/files/${encodeURIComponent(id)}`,
          provider: "local",
          ...(folder ? { folder } : {}),
          createdAt: new Date().toISOString(),
        };

        writeAtomic(blobPath, input.buffer);
        const idx = loadIndex();
        idx[id] = meta;
        writeAtomic(metaPath, JSON.stringify(idx, null, 2));
        return { ...meta };
      });
    },

    get(id: string): Promise<{ buffer: Buffer; meta: StoredFile } | null> {
      return enqueue(() => {
        if (!isSafeFileId(id)) return null;
        const idx = loadIndex();
        const meta = idx[id];
        if (!meta) return null;
        const blobPath = resolveBlobPath(id);
        if (!existsSync(blobPath)) return null;
        return {
          buffer: readFileSync(blobPath),
          meta: { ...meta },
        };
      });
    },

    delete(id: string): Promise<boolean> {
      return enqueue(() => {
        if (!isSafeFileId(id)) return false;
        const idx = loadIndex();
        if (!(id in idx)) return false;
        const blobPath = resolveBlobPath(id);
        if (existsSync(blobPath)) unlinkSync(blobPath);
        delete idx[id];
        writeAtomic(metaPath, JSON.stringify(idx, null, 2));
        return true;
      });
    },

    list(folder?: string): Promise<StoredFile[]> {
      return enqueue(() => {
        const idx = loadIndex();
        const cleanFolder = folder ? sanitizeFilename(folder) : undefined;
        return Object.values(idx)
          .filter((item) => !cleanFolder || item.folder === cleanFolder)
          .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
          .map((item) => ({ ...item }));
      });
    },
  };
}
