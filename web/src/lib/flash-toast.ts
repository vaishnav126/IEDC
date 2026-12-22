/**
 * Flash toast hand-off across full-page redirects (for example a 401 redirect to
 * /login?next=...). sessionStorage only; never stores sensitive data.
 */
export const FLASH_TOAST_KEY = "iedc_flash_toast";

export type FlashToast = { message: string; kind: "success" | "error" | "info" };

export function setFlashToast(message: string, kind: FlashToast["kind"] = "info") {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(FLASH_TOAST_KEY, JSON.stringify({ message, kind }));
  } catch {
    // Storage unavailable; the redirect still works.
  }
}

export function consumeFlashToast(): FlashToast | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(FLASH_TOAST_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(FLASH_TOAST_KEY);
    const parsed = JSON.parse(raw) as Partial<FlashToast> | null;
    if (!parsed || typeof parsed.message !== "string" || !parsed.message) return null;
    const kind = parsed.kind === "success" || parsed.kind === "error" ? parsed.kind : "info";
    return { message: parsed.message, kind };
  } catch {
    return null;
  }
}
