import { NextResponse } from "next/server";
import { actorFromUser, jsonError, requirePermission } from "../../../../lib/auth";
import {
  clearQuoteOverride,
  getQuoteOverride,
  setQuoteOverride,
} from "../../../../lib/quote-store";
import { optionalIsoDate, requireString } from "../../../../lib/validate";
import { recordAudit } from "../../../../lib/audit-store";

/**
 * GET /api/admin/quote (admin)
 * MOCK: returns the stored Home quote override (active or scheduled/inactive), or null.
 */
export async function GET(request: Request) {
  const auth = await requirePermission(request, "quote");
  if (!auth.ok) return auth.response;
  return NextResponse.json({ data: getQuoteOverride() });
}

/**
 * POST /api/admin/quote (admin)
 * MOCK: sets the custom Home quote override. When its optional startsAt/endsAt
 * window includes now it replaces the daily quote on Home.
 * Body: { text, attribution, startsAt?, endsAt? }
 */
export async function POST(request: Request) {
  const auth = await requirePermission(request, "quote");
  if (!auth.ok) return auth.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400);

  const text = requireString(body, "text", { min: 3, max: 300 });
  if ("error" in text) return jsonError(text.error!, 400);
  const attribution = requireString(body, "attribution", { min: 1, max: 100 });
  if ("error" in attribution) return jsonError(attribution.error!, 400);
  const startsAt = optionalIsoDate(body, "startsAt");
  if ("error" in startsAt) return jsonError(startsAt.error!, 400);
  const endsAt = optionalIsoDate(body, "endsAt");
  if ("error" in endsAt) return jsonError(endsAt.error!, 400);

  if (startsAt.value && endsAt.value && new Date(startsAt.value).getTime() >= new Date(endsAt.value).getTime()) {
    return jsonError("endsAt must be after startsAt.", 400);
  }

  const saved = setQuoteOverride({
    text: text.value!,
    attribution: attribution.value!,
    startsAt: startsAt.value,
    endsAt: endsAt.value,
  });
  recordAudit({
    actor: actorFromUser(auth.user),
    type: "quote",
    action: "set_quote_override",
    summary: `Set custom Home quote: "${saved.text.slice(0, 60)}"`,
    targetType: "quote",
  });
  return NextResponse.json({ data: saved }, { status: 201 });
}

/**
 * DELETE /api/admin/quote (admin)
 * MOCK: clears the override so Home returns to the daily quote rotation.
 */
export async function DELETE(request: Request) {
  const auth = await requirePermission(request, "quote");
  if (!auth.ok) return auth.response;
  const cleared = clearQuoteOverride();
  if (cleared) {
    recordAudit({
      actor: actorFromUser(auth.user),
      type: "quote",
      action: "clear_quote_override",
      summary: "Cleared custom Home quote override",
      targetType: "quote",
    });
  }
  return NextResponse.json({ data: { ok: true, cleared } });
}
