import { NextResponse } from "next/server";
import { jsonError, requireAuth } from "../../../../lib/auth";

const MAX_BYTES = 2 * 1024 * 1024; // 2MB
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * POST /api/me/photo (auth required)
 * Multipart form-data with field `photo`.
 * Validates type and size. Stores as data URL in mock; TODO(DB/storage): upload to real storage.
 */
export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    return jsonError("Expected multipart/form-data with a 'photo' file.", 400);
  }

  const form = await request.formData().catch(() => null);
  if (!form) return jsonError("Invalid form data.", 400);
  const file = form.get("photo");
  if (!file || typeof file === "string" || typeof (file as Blob).arrayBuffer !== "function") {
    return jsonError("photo file is required.", 400);
  }
  const blob = file as Blob & { name?: string };

  if (!ALLOWED_TYPES.has(blob.type)) {
    return jsonError("Only JPEG, PNG, and WebP images are allowed.", 415);
  }
  if (blob.size <= 0) return jsonError("Empty file.", 400);
  if (blob.size > MAX_BYTES) {
    return jsonError("Photo is too large. Maximum size is 2 MB.", 413);
  }

  // TODO(storage): upload to S3/GCS/local disk and store the resulting URL.
  // Mock: return a data URL so the UI can preview; not for production use.
  const bytes = Buffer.from(await blob.arrayBuffer());
  const dataUrl = `data:${blob.type};base64,${bytes.toString("base64")}`;

  auth.user.photoUrl = dataUrl;
  auth.user.avatarUrl = dataUrl;

  return NextResponse.json({ data: { photoUrl: dataUrl } }, { status: 201 });
}
