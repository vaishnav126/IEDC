"use client";

import { useState } from "react";
import type { Event } from "../../lib/types";
import { registrationClosedReason } from "../../lib/utils";
import { cancelRegistration, redirectToLogin, registerForEvent, type EventWithRegistration } from "../../lib/api";
import { features } from "../../config/features";
import { useToast } from "../ui/ToastProvider";

export type { EventWithRegistration };

type Props = {
  event: EventWithRegistration;
  onChange?: (next: EventWithRegistration) => void;
  compact?: boolean;
};

function isFull(event: EventWithRegistration) {
  return (
    typeof event.capacity === "number" &&
    typeof event.registeredCount === "number" &&
    event.registeredCount >= event.capacity
  );
}

export function EventRegisterButton({ event, onChange, compact }: Props) {
  const { showToast } = useToast();
  const [busy, setBusy] = useState<"register" | "cancel" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const registered = !!event.registered;
  const paidEventsOn = features.paidEvents;
  const pendingPayment =
    paidEventsOn && event.registrationStatus === "pending_payment";
  const full = isFull(event);
  const closedReason = registrationClosedReason(event);

  function currentReturnPath() {
    if (typeof window === "undefined") return "/events";
    return `${window.location.pathname}${window.location.search}` || "/events";
  }

  async function register() {
    if (busy) return;
    setActionError(null);
    if (closedReason) {
      setActionError(closedReason);
      showToast(closedReason, "error");
      return;
    }
    setBusy("register");
    const prev = { ...event };
    const willBePending = paidEventsOn && typeof event.fee === "number" && event.fee > 0;
    const optimistic: EventWithRegistration = {
      ...event,
      registered: true,
      registrationStatus: willBePending ? "pending_payment" : "confirmed",
      registeredCount:
        typeof event.registeredCount === "number"
          ? event.registeredCount + 1
          : event.registeredCount,
    };
    onChange?.(optimistic);

    const res = await registerForEvent(event.id, { skipAuthRedirect: true });
    if (res.error) {
      const status = res.error.status;
      const msg = res.error.message || "Could not register. Please try again.";
      if (status === 401) {
        onChange?.(prev);
        setBusy(null);
        redirectToLogin(currentReturnPath(), "Please sign in to register for this event.");
        return;
      }
      if (status === 409 && /already/i.test(msg)) {
        // Already registered: keep the registered state and explain clearly.
        setActionError("You are already registered for this event.");
        showToast("You are already registered for this event.", "info");
        setBusy(null);
        return;
      }
      onChange?.(prev);
      setActionError(msg);
      showToast(msg, "error");
      setBusy(null);
      return;
    }

    const data = res.data as
      | { registration?: { status?: string }; paymentRequired?: boolean }
      | undefined;
    const serverStatus = data?.registration?.status;
    const nextStatus =
      serverStatus === "pending_payment" && !paidEventsOn
        ? "confirmed"
        : ((serverStatus as EventWithRegistration["registrationStatus"]) ||
          optimistic.registrationStatus);
    const paymentRequired = paidEventsOn && !!data?.paymentRequired;
    onChange?.({ ...optimistic, registrationStatus: nextStatus, registered: true });
    if (paymentRequired || nextStatus === "pending_payment") {
      showToast("Spot reserved. Payment pending (no online payment yet).", "info");
    } else {
      showToast("Registered successfully.", "success");
    }
    setBusy(null);
  }

  async function cancel() {
    if (busy) return;
    setActionError(null);
    setBusy("cancel");
    const prev = { ...event };
    const optimistic: EventWithRegistration = {
      ...event,
      registered: false,
      registrationStatus: null,
      registeredCount:
        typeof event.registeredCount === "number"
          ? Math.max(0, event.registeredCount - 1)
          : event.registeredCount,
    };
    onChange?.(optimistic);

    const res = await cancelRegistration(event.id, { skipAuthRedirect: true });
    if (res.error) {
      onChange?.(prev);
      if (res.error.status === 401) {
        setBusy(null);
        redirectToLogin(
          currentReturnPath(),
          "Please sign in again to cancel your registration.",
        );
        return;
      }
      const msg = res.error.message || "Could not cancel registration.";
      setActionError(msg);
      showToast(msg, "error");
      setBusy(null);
      return;
    }
    showToast("Registration cancelled.", "success");
    setBusy(null);
  }

  if (registered) {
    return (
      <div style={{ display: "inline-flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <span
          className={`status-pill ${pendingPayment ? "status-warn" : "status-open"}`}
          aria-label={pendingPayment ? "Payment pending" : "Registered"}
        >
          {pendingPayment ? "Payment pending" : "Registered"}
        </span>
        {pendingPayment ? (
          <span className="muted" style={{ fontSize: 12 }}>
            Pay at desk (gateway TODO)
          </span>
        ) : null}
        {actionError ? (
          <span role="alert" style={{ color: "var(--danger)", fontSize: 12 }}>
            {actionError}
          </span>
        ) : null}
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

  if (closedReason) {
    const label = full
      ? "Full"
      : /deadline/i.test(closedReason)
        ? "Deadline passed"
        : "Closed";
    return (
      <span
        style={{
          display: "inline-flex",
          flexDirection: "column",
          gap: 4,
          alignItems: "flex-start",
        }}
      >
        <button
          type="button"
          className="btn"
          disabled
          title={closedReason}
          aria-label={`${label} for ${event.title}: ${closedReason}`}
          style={compact ? { minHeight: 38, padding: "8px 12px" } : undefined}
        >
          {label}
        </button>
        <span
          className="muted"
          style={{ fontSize: 12, lineHeight: 1.4, maxWidth: 220 }}
        >
          {closedReason}
        </span>
      </span>
    );
  }

  return (
    <span
      style={{
        display: "inline-flex",
        flexDirection: "column",
        gap: 4,
        alignItems: "flex-start",
      }}
    >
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
      {actionError ? (
        <span
          role="alert"
          style={{ color: "var(--danger)", fontSize: 12, lineHeight: 1.4, maxWidth: 220 }}
        >
          {actionError}
        </span>
      ) : null}
    </span>
  );
}
