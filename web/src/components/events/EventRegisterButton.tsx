"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Event } from "../../lib/types";
import { isRegistrationOpen } from "../../lib/utils";
import { useToast } from "../ui/ToastProvider";

export type EventWithRegistration = Event & { registered?: boolean; registrationStatus?: "registered" | "cancelled" | "pending_payment" | "confirmed" | null };

type Props = {
  event: EventWithRegistration;
  onChange?: (next: EventWithRegistration) => void;
  compact?: boolean;
};

function isFull(event: Event) {
  return typeof event.capacity === "number" && typeof event.registeredCount === "number" && event.registeredCount >= event.capacity;
}

export function EventRegisterButton({ event, onChange, compact }: Props) {
  const router = useRouter();
  const { showToast } = useToast();
  const [busy, setBusy] = useState<"register" | "cancel" | null>(null);

  const registered = !!event.registered;
  const pendingPayment = event.registrationStatus === "pending_payment";
  const full = isFull(event);
  const open = isRegistrationOpen(event);

  async function register() {
    if (busy) return;
    setBusy("register");
    const prev = { ...event };
    const optimistic: EventWithRegistration = {
      ...event,
      registered: true,
      registrationStatus: (typeof event.fee === "number" && event.fee > 0) ? "pending_payment" : "confirmed",
      registeredCount: typeof event.registeredCount === "number" ? event.registeredCount + 1 : event.registeredCount,
    };
    onChange?.(optimistic);
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(event.id)}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (res.status === 401) {
        onChange?.(prev);
        const next = `/events?focus=${encodeURIComponent(event.id)}`;
        router.push(`/profile?next=${encodeURIComponent(next)}`);
        return;
      }
      const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        // If server says already registered, keep the optimistic registered state.
        if (res.status === 409) {
          showToast(json.error?.message || "You are already registered.", "info");
          return;
        }
        onChange?.(prev);
        showToast(json.error?.message || "Could not register. Please try again.", "error");
        return;
      }
      const data = (json as any)?.data;
      if (data?.paymentRequired) showToast("Spot reserved. Payment pending (no online payment yet).", "info");
      else showToast("Registered successfully.", "success");
      if (data?.registration?.status) {
        onChange?.({ ...optimistic, registrationStatus: data.registration.status, registered: true });
      }
    } catch {
      onChange?.(prev);
      showToast("Network error. Please try again.", "error");
    } finally {
      setBusy(null);
    }
  }

  async function cancel() {
    if (busy) return;
    setBusy("cancel");
    const prev = { ...event };
    const optimistic: EventWithRegistration = {
      ...event,
      registered: false,
      registrationStatus: null,
      registeredCount: typeof event.registeredCount === "number" ? Math.max(0, event.registeredCount - 1) : event.registeredCount,
    };
    onChange?.(optimistic);
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(event.id)}/register`, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (res.status === 401) {
        onChange?.(prev);
        router.push(`/profile?next=${encodeURIComponent(`/events?focus=${encodeURIComponent(event.id)}`)}`);
        return;
      }
      if (!res.ok) {
        onChange?.(prev);
        showToast(json.error?.message || "Could not cancel registration.", "error");
        return;
      }
      showToast("Registration cancelled.", "success");
    } catch {
      onChange?.(prev);
      showToast("Network error. Please try again.", "error");
    } finally {
      setBusy(null);
    }
  }

  if (registered) {
    return (
      <div style={{ display: "inline-flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <span className={`status-pill ${pendingPayment ? "status-warn" : "status-open"}`} aria-label={pendingPayment ? "Payment pending" : "Registered"}>
          {pendingPayment ? "Payment pending" : "Registered"}
        </span>
        {pendingPayment ? <span className="muted" style={{ fontSize: 12 }}>Pay at desk (gateway TODO)</span> : null}
        <button
          type="button"
          className="btn btn-ghost"
          onClick={cancel}
          disabled={busy !== null}
          style={{ minHeight: 36, padding: "6px 10px", fontSize: 13 }}
          aria-label={`Cancel registration for ${event.title}`}
        >
          {busy === "cancel" ? "Cancelling..." : "Cancel"}
        </button>
      </div>
    );
  }

  if (!open) {
    const label = full ? "Full" : "Closed";
    return (
      <button type="button" className="btn" disabled aria-label={`${label} for ${event.title}`} style={compact ? { minHeight: 38, padding: "8px 12px" } : undefined}>
        {label}
      </button>
    );
  }

  return (
    <button
      type="button"
      className="btn btn-primary"
      onClick={register}
      disabled={busy !== null}
      aria-label={`Register for ${event.title}`}
      style={compact ? { minHeight: 38, padding: "8px 12px" } : undefined}
    >
      {busy === "register" ? "Registering..." : "Register"}
    </button>
  );
}

