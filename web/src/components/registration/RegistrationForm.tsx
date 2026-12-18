\"use client\";

import Link from \"next/link\";
import { useEffect, useMemo, useState } from \"react\";
import type { CSSProperties, FormEvent, ReactNode } from \"react\";
import type { Event, Registration, User } from \"../../lib/types\";
import { formatDateTime, isRegistrationOpen } from \"../../lib/utils\";
import { EventSummaryCard } from \"./EventSummaryCard\";

type FormState = {
  name: string;
  email: string;
  phone: string;
  rollNo: string;
  department: string;
  year: string;
  semester: string;
  confirm: boolean;
};

type LoadState = \"loading\" | \"ready\" | \"not_found\" | \"error\";
type AuthState = \"loading\" | \"authed\" | \"unauthed\";

const emptyForm: FormState = {
  name: \"\",
  email: \"\",
  phone: \"\",
  rollNo: \"\",
  department: \"\",
  year: \"\",
  semester: \"\",
  confirm: false,
};

function validate(values: FormState): Partial<Record<keyof FormState, string>> {
  const errors: Partial<Record<keyof FormState, string>> = {};
  const req = (k: keyof FormState, label: string) => {
    if (!String(values[k]).trim()) errors[k] = ${label} is required.;
  };
  req(\"name\", \"Full name\");
  req(\"email\", \"Email\");
  req(\"phone\", \"Phone number\");
  req(\"rollNo\", \"Roll number / College ID\");
  req(\"department\", \"Department\");
  req(\"year\", \"Year\");

  if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = \"Enter a valid email address.\";
  }
  if (values.phone && !/^[0-9+\-\s]{8,15}$/.test(values.phone.trim())) {
    errors.phone = \"Enter a valid phone number.\";
  }
  if (!values.confirm) errors.confirm = \"Please confirm your details before submitting.\";
  return errors;
}

function prefillFromUser(user: User): Partial<FormState> {
  return {
    name: user.name || \"\",
    email: user.email || \"\",
    phone: user.phone || \"\",
    rollNo: user.rollNo || \"\",
    department: user.department || \"\",
    year: user.year || \"\",
    semester: user.semester || \"\",
  };
}

export function RegistrationForm({ eventId }: { eventId: string }) {
  const [loadState, setLoadState] = useState<LoadState>(\"loading\");
  const [authState, setAuthState] = useState<AuthState>(\"loading\");
  const [event, setEvent] = useState<Event | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [existing, setExisting] = useState<Registration | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState<Registration | null>(null);

  const nextUrl = useMemo(() => /register/, [eventId]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoadState(\"loading\");
      setAuthState(\"loading\");
      setSubmitError(null);
      try {
        const eventRes = await fetch(/api/events/, { cache: \"no-store\" });
        if (eventRes.status === 404) {
          if (!cancelled) { setEvent(null); setLoadState(\"not_found\"); }
          return;
        }
        const eventJson = (await eventRes.json()) as { data?: Event; error?: { message?: string } };
        if (!eventRes.ok || !eventJson.data) {
          throw new Error(eventJson.error?.message || \"Failed to load event.\");
        }
        if (cancelled) return;
        setEvent(eventJson.data);
        setLoadState(\"ready\");

        const meRes = await fetch(\"/api/me\", { cache: \"no-store\" });
        if (meRes.status === 401) {
          if (!cancelled) { setAuthState(\"unauthed\"); setUser(null); }
          return;
        }
        const meJson = (await meRes.json()) as { data?: User };
        if (!meRes.ok || !meJson.data) {
          if (!cancelled) { setAuthState(\"unauthed\"); setUser(null); }
          return;
        }
        if (cancelled) return;
        setUser(meJson.data);
        setAuthState(\"authed\");
        setForm((prev) => ({ ...prev, ...prefillFromUser(meJson.data as User) }));

        const regRes = await fetch(/api/registrations/me?eventId=, { cache: \"no-store\" });
        if (regRes.ok) {
          const regJson = (await regRes.json()) as { data?: Registration | null };
          if (!cancelled) setExisting(regJson.data ?? null);
        } else if (regRes.status === 401) {
          if (!cancelled) { setAuthState(\"unauthed\"); setUser(null); }
        }
      } catch (e) {
        if (!cancelled) {
          setLoadState(\"error\");
          setSubmitError(e instanceof Error ? e.message : \"Could not load registration page.\");
        }
      }
    }
    load();
    return () => { cancelled = true; };
  }, [eventId]);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    if (!event) return;
    if (authState !== \"authed\") {
      setSubmitError(\"Please log in to register.\");
      return;
    }
    if (existing) {
      setSubmitError(\"You are already registered for this event.\");
      return;
    }
    if (!isRegistrationOpen(event)) {
      setSubmitError(\"Registration is closed for this event.\");
      return;
    }

    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setSubmitError(\"Please fix the highlighted fields.\");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(\"/api/registrations\", {
        method: \"POST\",
        headers: { \"Content-Type\": \"application/json\" },
        body: JSON.stringify({
          eventId,
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          rollNo: form.rollNo.trim(),
          department: form.department.trim(),
          year: form.year.trim(),
          semester: form.semester.trim() || undefined,
          answers: {},
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: { registration?: Registration; message?: string };
        error?: { message?: string };
      };

      if (res.status === 401) {
        setAuthState(\"unauthed\");
        setSubmitError(\"Your session expired. Please log in and try again.\");
        return;
      }
      if (!res.ok) {
        setSubmitError(json.error?.message || \"Registration failed. Please try again.\");
        if (res.status === 409) {
          setExisting((prev) => prev ?? ({ id: \"existing\", eventId, studentId: user?.id || \"\", name: form.name, email: form.email, phone: form.phone, rollNo: form.rollNo, department: form.department, year: form.year, semester: form.semester || undefined, status: \"registered\", attendance: \"pending\", registeredAt: new Date().toISOString() } as Registration));
        }
        return;
      }

      const reg = json.data?.registration ?? null;
      setSuccess(reg);
      if (reg) setExisting(reg);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : \"Network error. Please try again.\");
    } finally {
      setSubmitting(false);
    }
  }

  if (loadState === \"loading\") {
    return (
      <div style={{ display: \"grid\", gap: 16 }}>
        <SkeletonCard height={160} />
        <SkeletonCard height={420} />
      </div>
    );
  }

  if (loadState === \"not_found\") {
    return (
      <div className=\"card\" style={{ padding: 20 }}>
        <h2 style={{ margin: \"0 0 8px\", fontSize: 20 }}>Event not found</h2>
        <p className=\"muted\" style={{ margin: \"0 0 14px\" }}>
          We couldn&apos;t find this event. It may have been removed or the link may be incorrect.
        </p>
        <Link href=\"/events?open=registration\" style={primaryLinkStyle}>Browse open events</Link>
      </div>
    );
  }

  if (loadState === \"error\" || !event) {
    return (
      <div className=\"card\" style={{ padding: 20 }}>
        <h2 style={{ margin: \"0 0 8px\", fontSize: 20 }}>Could not load registration</h2>
        <p className=\"muted\" style={{ margin: \"0 0 14px\" }}>{submitError || \"Something went wrong while loading this page.\"}</p>
        <button type=\"button\" onClick={() => window.location.reload()} style={secondaryBtnStyle}>Try again</button>
      </div>
    );
  }

  const open = isRegistrationOpen(event);
  const deadlinePassed = new Date(event.registrationDeadline).getTime() < Date.now();
  const full = typeof event.capacity === \"number\" && typeof event.registeredCount === \"number\" && event.registeredCount >= event.capacity;
  const closedReason = !event.registrationOpen
    ? \"Registration is closed for this event.\"
    : deadlinePassed
      ? \"The registration deadline has passed.\"
      : full
        ? \"This event has reached full capacity.\"
        : \"Registration is not available right now.\";

  return (
    <div style={{ display: \"grid\", gap: 16 }}>
      <EventSummaryCard event={event} />

      {success ? (
        <section className=\"card\" style={{ padding: 20, borderColor: \"#D7EAE3\", background: \"#F7FCFA\" }}>
          <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: \"#2E7D6B\" }}>REGISTRATION CONFIRMED</p>
          <h2 style={{ margin: \"8px 0 6px\", fontSize: 24 }}>Registration successful</h2>
          <p className=\"muted\" style={{ margin: 0, lineHeight: 1.6 }}>
            You&apos;re registered for <strong style={{ color: \"var(--text)\" }}>{event.title}</strong>
            {event.startAt ? <> on <strong style={{ color: \"var(--text)\" }}>{formatDateTime(event.startAt)}</strong></> : null}.
          </p>
          <div style={{ marginTop: 16, display: \"flex\", gap: 10, flexWrap: \"wrap\" }}>
            <Link href=\"/my-events\" style={primaryLinkStyle}>Go to My Events</Link>
            <Link href={/events/} style={secondaryLinkStyle}>View Event</Link>
          </div>
        </section>
      ) : null}

      {authState === \"unauthed\" ? (
        <section className=\"card\" style={{ padding: 18, background: \"var(--bg-soft)\" }}>
          <h2 style={{ margin: \"0 0 6px\", fontSize: 18 }}>Login required</h2>
          <p className=\"muted\" style={{ margin: \"0 0 14px\", fontSize: 14, lineHeight: 1.6 }}>
            You need to log in before registering for an event. Your details can be prefilled from your profile.
          </p>
          <Link href={/profile?next=} style={primaryLinkStyle}>
            Log in to continue
          </Link>
        </section>
      ) : null}

      {existing && !success ? (
        <section className=\"card\" style={{ padding: 18, background: \"var(--bg-soft)\" }}>
          <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: \"var(--accent)\" }}>ALREADY REGISTERED</p>
          <h2 style={{ margin: \"8px 0 6px\", fontSize: 20 }}>You&apos;re already registered</h2>
          <p className=\"muted\" style={{ margin: 0, fontSize: 14, lineHeight: 1.6 }}>
            You have an active registration for this event{existing.registeredAt ? <> (registered on {formatDateTime(existing.registeredAt)})</> : \"\"}.
          </p>
          <div style={{ marginTop: 14, display: \"flex\", gap: 10, flexWrap: \"wrap\" }}>
            <Link href=\"/my-events\" style={primaryLinkStyle}>Go to My Events</Link>
            <Link href={/events/} style={secondaryLinkStyle}>View Event</Link>
          </div>
        </section>
      ) : null}

      {!open && !existing && !success ? (
        <section className=\"card\" style={{ padding: 18, background: \"#FBFAF8\" }}>
          <h2 style={{ margin: \"0 0 6px\", fontSize: 18 }}>Registration unavailable</h2>
          <p className=\"muted\" style={{ margin: \"0 0 14px\", fontSize: 14, lineHeight: 1.6 }}>{closedReason}</p>
          <Link href=\"/events?open=registration\" style={secondaryLinkStyle}>Browse other events</Link>
        </section>
      ) : null}

      <section className=\"card\" style={{ padding: 20 }}>
        <div style={{ display: \"flex\", justifyContent: \"space-between\", gap: 12, alignItems: \"flex-start\", flexWrap: \"wrap\" }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20 }}>Your details</h2>
            <p className=\"muted\" style={{ margin: \"6px 0 0\", fontSize: 14 }}>
              {authState === \"authed\" ? \"We prefilled details from your profile. Review before submitting.\" : \"Log in to prefill your details and submit registration.\"}
            </p>
          </div>
          {authState === \"authed\" && user ? (
            <span style={{ fontSize: 12, color: \"var(--text-muted)\", background: \"var(--surface-muted)\", padding: \"6px 10px\", borderRadius: 999 }}>
              Signed in as {user.email}
            </span>
          ) : null}
        </div>

        {submitError && !success ? (
          <div role=\"alert\" style={{ marginTop: 14, padding: \"10px 12px\", borderRadius: 12, background: \"#FBECEC\", color: \"#A44A4A\", fontSize: 14, border: \"1px solid #F2D7D7\" }}>
            {submitError}
          </div>
        ) : null}

        <form onSubmit={onSubmit} style={{ marginTop: 16, display: \"grid\", gap: 12 }}>
          <div style={{ display: \"grid\", gap: 12, gridTemplateColumns: \"repeat(auto-fit, minmax(220px, 1fr))\" }}>
            <Field label=\"Full name\" required error={errors.name}>
              <input value={form.name} onChange={(e) => setField(\"name\", e.target.value)} placeholder=\"Your full name\" style={inputStyle(!!errors.name)} autoComplete=\"name\" disabled={submitting || !!success} />
            </Field>
            <Field label=\"Email\" required error={errors.email} hint=\"Prefilled from your account.\">
              <input value={form.email} onChange={(e) => setField(\"email\", e.target.value)} placeholder=\"you@college.edu\" style={inputStyle(!!errors.email)} autoComplete=\"email\" inputMode=\"email\" disabled={submitting || !!success || authState === \"authed\"} readOnly={authState === \"authed\"} />
            </Field>
            <Field label=\"Phone number\" required error={errors.phone}>
              <input value={form.phone} onChange={(e) => setField(\"phone\", e.target.value)} placeholder=\"10-digit phone number\" style={inputStyle(!!errors.phone)} autoComplete=\"tel\" inputMode=\"tel\" disabled={submitting || !!success} />
            </Field>
            <Field label=\"Roll number / College ID\" required error={errors.rollNo}>
              <input value={form.rollNo} onChange={(e) => setField(\"rollNo\", e.target.value)} placeholder=\"e.g. BT23CSE000\" style={inputStyle(!!errors.rollNo)} disabled={submitting || !!success} />
            </Field>
            <Field label=\"Department\" required error={errors.department}>
              <input value={form.department} onChange={(e) => setField(\"department\", e.target.value)} placeholder=\"e.g. CSE\" style={inputStyle(!!errors.department)} disabled={submitting || !!success} />
            </Field>
            <Field label=\"Year\" required error={errors.year}>
              <select value={form.year} onChange={(e) => setField(\"year\", e.target.value)} style={inputStyle(!!errors.year)} disabled={submitting || !!success}>
                <option value=\"\">Select year</option>
                <option value=\"1\">1st year</option>
                <option value=\"2\">2nd year</option>
                <option value=\"3\">3rd year</option>
                <option value=\"4\">4th year</option>
                <option value=\"5\">5th year</option>
                <option value=\"Other\">Other</option>
              </select>
            </Field>
            <Field label=\"Semester (optional)\" error={errors.semester}>
              <input value={form.semester} onChange={(e) => setField(\"semester\", e.target.value)} placeholder=\"e.g. S6\" style={inputStyle(!!errors.semester)} disabled={submitting || !!success} />
            </Field>
          </div>

          <label style={{ display: \"flex\", gap: 10, alignItems: \"flex-start\", fontSize: 14, color: \"var(--text)\", marginTop: 4 }}>
            <input
              type=\"checkbox\"
              checked={form.confirm}
              onChange={(e) => setField(\"confirm\", e.target.checked)}
              disabled={submitting || !!success}
              style={{ marginTop: 3, width: 16, height: 16 }}
            />
            <span>
              I confirm the details above are correct.
              {errors.confirm ? <span style={{ display: \"block\", color: \"#B85C5C\", fontSize: 12, marginTop: 4 }}>{errors.confirm}</span> : null}
            </span>
          </label>

          <div style={{ display: \"flex\", gap: 10, flexWrap: \"wrap\", alignItems: \"center\", marginTop: 6 }}>
            <button
              type=\"submit\"
              disabled={submitting || !!success || !!existing || !open || authState !== \"authed\"}
              style={{
                ...primaryBtnStyle,
                opacity: submitting || !!success || !!existing || !open || authState !== \"authed\" ? 0.6 : 1,
                cursor: submitting || !!success || !!existing || !open || authState !== \"authed\" ? \"not-allowed\" : \"pointer\",
              }}
            >
              {submitting ? \"Submitting...\" : success ? \"Registered\" : \"Submit registration\"}
            </button>
            <Link href={/events/} style={{ fontSize: 14, color: \"var(--text-muted)\", textDecoration: \"underline\" }}>
              Back to event details
            </Link>
          </div>

          <p className=\"muted\" style={{ margin: \"4px 0 0\", fontSize: 12, lineHeight: 1.6 }}>
            By registering, your details will be shared with the IEDC team for this event. Registration is validated on the server.
          </p>
        </form>
      </section>
    </div>
  );
}

function Field({
  label,
  required,
  error,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label style={{ display: \"grid\", gap: 6 }}>
      <span style={{ fontSize: 13, color: \"var(--text)\", fontWeight: 500 }}>
        {label} {required ? <span style={{ color: \"#B85C5C\" }}>*</span> : null}
      </span>
      {children}
      {hint && !error ? <span style={{ fontSize: 12, color: \"var(--text-muted)\" }}>{hint}</span> : null}
      {error ? <span style={{ fontSize: 12, color: \"#B85C5C\" }}>{error}</span> : null}
    </label>
  );
}

function SkeletonCard({ height }: { height: number }) {
  return (
    <div className=\"card\" style={{ padding: 20, minHeight: height }}>
      <div style={{ height: 12, width: 120, background: \"#EEF1F4\", borderRadius: 8 }} />
      <div style={{ height: 20, width: \"60%\", background: \"#EEF1F4\", borderRadius: 8, marginTop: 14 }} />
      <div style={{ height: 12, width: \"85%\", background: \"#F3F5F7\", borderRadius: 8, marginTop: 12 }} />
      <div style={{ height: 12, width: \"70%\", background: \"#F3F5F7\", borderRadius: 8, marginTop: 8 }} />
    </div>
  );
}

function inputStyle(hasError: boolean): CSSProperties {
  return {
    width: \"100%\",
    minHeight: 44,
    padding: \"10px 12px\",
    borderRadius: 12,
    border: `1px solid ${hasError ? "var(--danger)" : "var(--border)"}`,
    background: hasError ? \"#FFF9F9\" : \"var(--bg)\",
    color: \"var(--text)\",
    fontSize: 14,
    outline: \"none\",
  };
}

const primaryBtnStyle: CSSProperties = {
  minHeight: 44,
  padding: \"10px 16px\",
  borderRadius: 12,
  border: \"1px solid var(--accent)\",
  background: \"var(--accent)\",
  color: \"#fff\",
  fontWeight: 600,
  fontSize: 14,
};

const secondaryBtnStyle: CSSProperties = {
  minHeight: 44,
  padding: \"10px 16px\",
  borderRadius: 12,
  border: \"1px solid var(--border)\",
  background: \"var(--surface)\",
  color: \"var(--text)\",
  fontWeight: 600,
  fontSize: 14,
  cursor: \"pointer\",
};

const primaryLinkStyle: CSSProperties = {
  display: \"inline-flex\",
  alignItems: \"center\",
  justifyContent: \"center\",
  minHeight: 44,
  padding: \"10px 16px\",
  borderRadius: 12,
  border: \"1px solid var(--accent)\",
  background: \"var(--accent)\",
  color: \"#fff\",
  fontWeight: 600,
  fontSize: 14,
  textDecoration: \"none\",
};

const secondaryLinkStyle: CSSProperties = {
  display: \"inline-flex\",
  alignItems: \"center\",
  justifyContent: \"center\",
  minHeight: 44,
  padding: \"10px 16px\",
  borderRadius: 12,
  border: \"1px solid var(--border)\",
  background: \"var(--surface)\",
  color: \"var(--text)\",
  fontWeight: 600,
  fontSize: 14,
  textDecoration: \"none\",
};

