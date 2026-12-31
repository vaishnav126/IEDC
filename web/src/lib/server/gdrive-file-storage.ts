/**
 * Google Drive REST API v3 FileStorage adapter (OAuth2 refresh token).
 *
 * Uses GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN, and
 * GOOGLE_DRIVE_FOLDER_ID (all server-only; never NEXT_PUBLIC_).
 * Zero extra SDK dependencies — uses standard fetch.
 */
import { randomBytes } from "node:crypto";
import {
  sanitizeFilename,
  type FileStorage,
  type FileUploadInput,
  type StoredFile,
} from "./file-storage";
import type { GoogleDriveConfig } from "./service-config";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const DRIVE_API_BASE = "https://www.googleapis.com/drive/v3";
const DRIVE_UPLOAD_BASE = "https://www.googleapis.com/upload/drive/v3";

type DriveFileMeta = {
  id: string;
  name?: string;
  mimeType?: string;
  size?: string;
  createdTime?: string;
  appProperties?: Record<string, string>;
};

export function createGoogleDriveFileStorage(config: GoogleDriveConfig): FileStorage {
  let cachedToken: { value: string; expiresAt: number } | null = null;

  function redact(text: string): string {
    return text
      .replaceAll(config.clientSecret, "[REDACTED]")
      .replaceAll(config.refreshToken, "[REDACTED]")
      .replaceAll(cachedToken?.value || "__never__", "[REDACTED]");
  }

  async function getAccessToken(): Promise<string> {
    if (cachedToken && cachedToken.expiresAt > Date.now()) {
      return cachedToken.value;
    }
    const body = new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: config.refreshToken,
      grant_type: "refresh_token",
    });
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      cache: "no-store",
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`Google OAuth token refresh failed (${res.status}): ${redact(text.slice(0, 300))}`);
    }
    const parsed = JSON.parse(text) as { access_token?: string; expires_in?: number };
    if (!parsed.access_token) {
      throw new Error("Google OAuth token response did not include an access_token.");
    }
    const ttlMs = Math.max(60, (parsed.expires_in ?? 3600) - 60) * 1000;
    cachedToken = { value: parsed.access_token, expiresAt: Date.now() + ttlMs };
    return parsed.access_token;
  }

  function mapMeta(file: DriveFileMeta): StoredFile {
    return {
      id: file.id,
      name: file.name || file.id,
      contentType: file.mimeType || "application/octet-stream",
      size: file.size ? Number(file.size) : 0,
      url: `/api/files/${encodeURIComponent(file.id)}`,
      provider: "gdrive",
      ...(file.appProperties?.iedcFolder ? { folder: file.appProperties.iedcFolder } : {}),
      createdAt: file.createdTime || new Date().toISOString(),
    };
  }

  return {
    kind: "gdrive",

    async healthcheck() {
      try {
        const token = await getAccessToken();
        const res = await fetch(
          `${DRIVE_API_BASE}/files/${encodeURIComponent(config.folderId)}?fields=id,name`,
          { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" },
        );
        if (!res.ok) {
          const text = await res.text();
          return {
            ok: false,
            kind: "gdrive",
            details: `Google Drive folder check failed (${res.status}): ${redact(text.slice(0, 200))}`,
          };
        }
        const meta = (await res.json()) as { id?: string; name?: string };
        return { ok: true, kind: "gdrive", details: meta.name || meta.id || config.folderId };
      } catch (err) {
        return {
          ok: false,
          kind: "gdrive",
          details: err instanceof Error ? redact(err.message) : "Google Drive healthcheck failed.",
        };
      }
    },

    async put(input: FileUploadInput): Promise<StoredFile> {
      const token = await getAccessToken();
      const cleanName = sanitizeFilename(input.filename);
      const folder = input.folder ? sanitizeFilename(input.folder) : undefined;
      const boundary = `iedc_${randomBytes(12).toString("hex")}`;
      const metadata = {
        name: cleanName,
        parents: [config.folderId],
        ...(folder ? { appProperties: { iedcFolder: folder } } : {}),
      };

      const preamble = Buffer.from(
        `--${boundary}\r\n` +
          `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
          `${JSON.stringify(metadata)}\r\n` +
          `--${boundary}\r\n` +
          `Content-Type: ${input.contentType || "application/octet-stream"}\r\n\r\n`,
        "utf8",
      );
      const epilogue = Buffer.from(`\r\n--${boundary}--`, "utf8");
      const body = Buffer.concat([preamble, input.buffer, epilogue]);

      const res = await fetch(
        `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,createdTime,appProperties`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": `multipart/related; boundary=${boundary}`,
          },
          body,
          cache: "no-store",
        },
      );
      const text = await res.text();
      if (!res.ok) {
        throw new Error(`Google Drive upload failed (${res.status}): ${redact(text.slice(0, 300))}`);
      }
      const created = JSON.parse(text) as DriveFileMeta;
      return mapMeta({
        ...created,
        size: created.size ?? String(input.buffer.byteLength),
        mimeType: created.mimeType ?? input.contentType,
      });
    },

    async get(id: string): Promise<{ buffer: Buffer; meta: StoredFile } | null> {
      const token = await getAccessToken();
      const metaRes = await fetch(
        `${DRIVE_API_BASE}/files/${encodeURIComponent(id)}?fields=id,name,mimeType,size,createdTime,appProperties`,
        { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" },
      );
      if (metaRes.status === 404) return null;
      if (!metaRes.ok) {
        const text = await metaRes.text();
        throw new Error(`Google Drive metadata failed (${metaRes.status}): ${redact(text.slice(0, 300))}`);
      }
      const metaJson = (await metaRes.json()) as DriveFileMeta;
      const dataRes = await fetch(
        `${DRIVE_API_BASE}/files/${encodeURIComponent(id)}?alt=media`,
        { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" },
      );
      if (dataRes.status === 404) return null;
      if (!dataRes.ok) {
        const text = await dataRes.text();
        throw new Error(`Google Drive download failed (${dataRes.status}): ${redact(text.slice(0, 300))}`);
      }
      const buffer = Buffer.from(await dataRes.arrayBuffer());
      return {
        buffer,
        meta: mapMeta({ ...metaJson, size: metaJson.size ?? String(buffer.byteLength) }),
      };
    },

    async delete(id: string): Promise<boolean> {
      const token = await getAccessToken();
      const res = await fetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (res.status === 404) return false;
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Google Drive delete failed (${res.status}): ${redact(text.slice(0, 300))}`);
      }
      return true;
    },

    async list(folder?: string): Promise<StoredFile[]> {
      const token = await getAccessToken();
      const escapedParent = config.folderId.replace(/['\\]/g, "\\$&");
      let q = `'${escapedParent}' in parents and trashed = false`;
      if (folder) {
        const cleanFolder = sanitizeFilename(folder).replace(/['\\]/g, "\\$&");
        q += ` and appProperties has { key='iedcFolder' and value='${cleanFolder}' }`;
      }
      const params = new URLSearchParams({
        q,
        fields: "files(id,name,mimeType,size,createdTime,appProperties)",
        orderBy: "createdTime desc",
        pageSize: "100",
      });
      const res = await fetch(`${DRIVE_API_BASE}/files?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const text = await res.text();
      if (!res.ok) {
        throw new Error(`Google Drive list failed (${res.status}): ${redact(text.slice(0, 300))}`);
      }
      const parsed = JSON.parse(text) as { files?: DriveFileMeta[] };
      return (parsed.files ?? []).map(mapMeta);
    },
  };
}
