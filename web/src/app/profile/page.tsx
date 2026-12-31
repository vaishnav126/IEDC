"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { User } from "../../lib/types";
import { useToast } from "../../components/ui/ToastProvider";

type LoadState = "loading" | "ready" | "unauth" | "error";
type Form = { name: string; college: string; semester: string; phone: string };

const POST_LABELS: Record<string, string> = {
  student: "Student",
  student_lead: "Student Lead",
  faculty_coordinator: "Faculty Coordinator",
  admin: "Admin",
};

function postLabel(post?: string) {
  return POST_LABELS[post || "student"] || "Student";
}

function ProfilePageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const { showToast } = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [state, setState] = useState<LoadState>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [form, setForm] = useState<Form>({ name: "", college: "", semester: "", phone: "" });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      setState("loading");
      setError(null);
      try {
        const res = await fetch("/api/me", { cache: "no-store" });
        if (!active) return;
        if (res.status === 401) {
          setState("unauth");
          return;
        }
        const json = (await res.json().catch(() => ({}))) as { data?: User; error?: { message?: string } };
        if (!res.ok || !json.data) throw new Error(json.error?.message || "Could not load profile.");
        setUser(json.data);
        setForm({
          name: json.data.name || "",
          college: json.data.college || "",
          semester: json.data.semester || "",
          phone: json.data.phone || "",
        });
        setState("ready");
        // If we came here for auth-return, bounce back once profile is available.
        if (next) {
          // Small delay not needed; replace so profile isn't in the return loop.
          router.replace(next);
        }
      } catch (e) {
        if (!active) return;
        setError(e instanceof Error ? e.message : "Could not load profile.");
        setState("error");
      }
    })();
    return () => { active = false; };
  }, [next, router, reloadKey]);

  const dirty = useMemo(() => {
    if (!user) return false;
    return (
      form.name !== (user.name || "") ||
      form.college !== (user.college || "") ||
      form.semester !== (user.semester || "") ||
      form.phone !== (user.phone || "")
    );
  }, [form, user]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user || saving || !dirty) return;
    if (form.name.trim().length < 2) {
      showToast("Name is too short.", "error");
      return;
    }
    const phone = form.phone.trim();
    if (phone && !/^(\+91[\-\s]?)?[6-9]\d{9}$/.test(phone.replace(/\s/g, ""))) {
      showToast("Enter a valid Indian mobile number (10 digits, optional +91).", "error");
      return;
    }
    setSaving(true);
    const prev = user;
    const optimistic = { ...user, ...form };
    setUser(optimistic);
    try {
      const res = await fetch("/api/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          college: form.college.trim(),
          semester: form.semester.trim(),
          phone: form.phone.trim(),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { data?: User; error?: { message?: string } };
      if (!res.ok || !json.data) {
        setUser(prev);
        showToast(json.error?.message || "Could not save profile.", "error");
        return;
      }
      setUser(json.data);
      setForm({
        name: json.data.name || "",
        college: json.data.college || "",
        semester: json.data.semester || "",
        phone: json.data.phone || "",
      });
      try { localStorage.removeItem("iedc_signed_out"); } catch {}
      showToast("Profile updated.", "success");
    } catch {
      setUser(prev);
      showToast("Network error. Please try again.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function onPhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("photo", file);
      const res = await fetch("/api/me/photo", { method: "POST", body: fd });
      const json = (await res.json().catch(() => ({}))) as { data?: { photoUrl?: string }; error?: { message?: string } };
      if (res.status === 401) {
        setState("unauth");
        return;
      }
      if (!res.ok || !json.data?.photoUrl) {
        showToast(json.error?.message || "Could not upload photo.", "error");
        return;
      }
      setUser({ ...user, photoUrl: json.data.photoUrl, avatarUrl: json.data.photoUrl });
      showToast("Photo updated.", "success");
    } catch {
      showToast("Network error. Please try again.", "error");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function signInDemo() {
    // No real auth flow exists in this repo snapshot; /api/me is a stub that returns a mock user.
    // Clear the local sign-out hint so the app treats the session as signed in for UI/dev flows.
    try { localStorage.removeItem("iedc_signed_out"); } catch {}
    const target = next || "/profile";
    window.location.href = target;
  }

  if (state === "loading") {
    return (
      <div className="card" style={{ padding: 20 }}>
        <h1 style={{ marginTop: 0 }}>Profile</h1>
        <p className="muted">Loading your profile...</p>
      </div>
    );
  }

  if (state === "unauth") {
    return (
      <div style={{ display: "grid", gap: 16 }}>
        <section className="card" style={{ padding: 20 }}>
          <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>ACCOUNT</p>
          <h1 style={{ margin: "8px 0 6px", fontSize: 30, lineHeight: 1.2 }}>Sign in</h1>
          <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>
            Sign in to IEDC TEC CONNECT to register for events, manage your profile, and track your ideas.
            {next ? " You'll be returned to what you were doing after sign-in." : ""}
          </p>
          <div style={{ marginTop: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-primary" onClick={signInDemo}>Continue</button>
            <Link href="/" className="btn">Back to home</Link>
          </div>
          <p className="muted" style={{ margin: "14px 0 0", fontSize: 12, lineHeight: 1.6 }}>
            TODO(auth): replace this with real IEDC/college sign-in (T2/T0). The UI keeps a return path via <code>?next=</code>.
          </p>
        </section>
      </div>
    );
  }

  if (state === "error" || !user) {
    return (
      <div className="card" style={{ padding: 20 }}>
        <h1 style={{ marginTop: 0 }}>Profile</h1>
        <p className="muted" style={{ color: "var(--danger)" }}>{error || "Could not load profile."}</p>
        <button type="button" className="btn btn-primary" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>
      </div>
    );
  }

  const initial = (user.name || "U").trim().charAt(0).toUpperCase();

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="card" style={{ padding: 20, background: "linear-gradient(180deg, var(--surface) 0%, var(--bg-soft) 100%)" }}>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>ACCOUNT</p>
        <h1 style={{ margin: "8px 0 6px", fontSize: 30, lineHeight: 1.2 }}>Profile</h1>
        <p className="muted" style={{ margin: 0, maxWidth: 700, lineHeight: 1.7 }}>
          Manage your details. Your post is assigned by IEDC and shown as a badge.
        </p>
      </section>

      <section className="card" style={{ padding: 20 }}>
        <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
          <div
            aria-label="Profile photo"
            style={{
              width: 84,
              height: 84,
              borderRadius: 999,
              border: "1px solid var(--border)",
              background: "var(--surface-muted)",
              overflow: "hidden",
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            {user.photoUrl || user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={(user.photoUrl || user.avatarUrl) as string} alt={`${user.name} profile`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <span style={{ fontSize: 28, fontWeight: 700, color: "var(--accent)" }}>{initial}</span>
            )}
          </div>
          <div style={{ flex: "1 1 220px" }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ fontSize: 20, fontWeight: 700 }}>{user.name}</div>
              <span className="pill" style={{ color: "var(--accent)", background: "var(--accent-soft)", borderColor: "color-mix(in srgb, var(--accent) 25%, var(--border))" }}>
                {postLabel(user.post)}
              </span>
            </div>
            <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>{user.email}</div>
            <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={onPhotoChange} style={{ display: "none" }} />
              <button type="button" className="btn" onClick={() => fileRef.current?.click()} disabled={uploading}>
                {uploading ? "Uploading..." : (user.photoUrl ? "Change photo" : "Upload photo")}
              </button>
              <span className="muted" style={{ fontSize: 12, alignSelf: "center" }}>JPG, PNG or WebP. Max 2 MB.</span>
            </div>
          </div>
        </div>
      </section>

      <section className="card" style={{ padding: 20 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Personal details</h2>
        <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>Photo, name, college, semester and phone are editable. Email and post are display-only.</p>
        <p className="muted" style={{ margin: "6px 0 0", fontSize: 12 }}>Your phone number and email ID are visible only to you and IEDC admins (Student Lead / Faculty Coordinator), not to other students.</p>

        <form onSubmit={onSave} style={{ marginTop: 16, display: "grid", gap: 12 }}>
          <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
            <label className="field-label">
              <span>Full name</span>
              <input className="input" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="Your full name" autoComplete="name" />
            </label>
            <label className="field-label">
              <span>College</span>
              <input className="input" value={form.college} onChange={(e) => setForm((p) => ({ ...p, college: e.target.value }))} placeholder="Your college name" />
            </label>
            <label className="field-label">
              <span>Semester</span>
              <input className="input" value={form.semester} onChange={(e) => setForm((p) => ({ ...p, semester: e.target.value }))} placeholder="e.g. S6" />
            </label>
            <label className="field-label">
              <span>Phone number</span>
              <input className="input" value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} placeholder="10-digit mobile number" inputMode="tel" autoComplete="tel" />
              <span className="field-hint">Indian mobile number (10 digits, optional +91).</span>
            </label>
            <label className="field-label">
              <span>Post / role</span>
              <input className="input" value={postLabel(user.post)} disabled readOnly aria-readonly="true" />
              <span className="field-hint">Assigned by IEDC. Contact an admin to change.</span>
            </label>
            <label className="field-label">
              <span>Email ID</span>
              <input className="input" value={user.email || ""} disabled readOnly aria-readonly="true" />
              <span className="field-hint">From your sign-in account (read-only).</span>
            </label>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
            <button type="submit" className="btn btn-primary" disabled={saving || !dirty}>
              {saving ? "Saving..." : "Save changes"}
            </button>
            <Link href="/settings" className="btn">Settings</Link>
          </div>
        </form>
      </section>

      <section className="card" style={{ padding: 20 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Privacy & consent</h2>
        <p className="muted" style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.7 }}>
          By using IEDC TEC CONNECT you agree to the{" "}
          <Link href="/privacy" style={{ color: "var(--accent)", textDecoration: "underline" }}>Privacy Policy</Link>
          {" "}and{" "}
          <Link href="/terms" style={{ color: "var(--accent)", textDecoration: "underline" }}>Terms of Use</Link>.
          Your consent is recorded when you create your account.
        </p>
        <p className="muted" style={{ margin: "8px 0 0", fontSize: 13, lineHeight: 1.6 }}>
          Your phone number and email are visible only to you and IEDC admins. You can manage or delete your account in Settings.
        </p>
      </section>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="card" style={{ padding: 20 }}><h1 style={{ marginTop: 0 }}>Profile</h1><p className="muted">Loading your profile...</p></div>}>
      <ProfilePageInner />
    </Suspense>
  );
}
