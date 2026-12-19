"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { usePreferences, type TextSize, type ThemePreference } from "../../components/theme/PreferencesProvider";
import { useToast } from "../../components/ui/ToastProvider";
import { siteConfig } from "../../config/site";
import { defaultNotificationSettings, mergeNotificationSettings } from "../../lib/notification-settings";
import type { NotificationSettings, NotificationChannelPrefs, ReminderTiming, NoticeBoardMode } from "../../lib/types";

const APP_VERSION = "0.1.0";
const CONTACT_EMAIL = siteConfig.contactEmail;

const NOTIF_KEY = "iedc_notification_settings_v1";

type NotifKey = "newEvents" | "eventReminders" | "eventChanges" | "noticeBoard" | "certificateReady" | "ideaStatusUpdates";

const NOTIF_ITEMS: { key: NotifKey; label: string; hint: string }[] = [
  { key: "newEvents", label: "New events", hint: "When a new event is published." },
  { key: "eventReminders", label: "Reminders for events I registered for", hint: "Reminders before events you registered for." },
  { key: "eventChanges", label: "Changes to events I registered for", hint: "Time, venue, or cancellation changes." },
  { key: "noticeBoard", label: "Notice board", hint: "New notices on the notice board." },
  { key: "certificateReady", label: "Certificate ready", hint: "When a certificate is available." },
  { key: "ideaStatusUpdates", label: "Idea status updates", hint: "When your Idea Bin submission status changes." },
];

function loadLocalNotif(): NotificationSettings {
  try {
    const raw = localStorage.getItem(NOTIF_KEY);
    return raw ? mergeNotificationSettings(JSON.parse(raw)) : defaultNotificationSettings;
  } catch { return defaultNotificationSettings; }
}
function saveLocalNotif(s: NotificationSettings) {
  try { localStorage.setItem(NOTIF_KEY, JSON.stringify(s)); } catch {}
}

async function registerPush(): Promise<"granted" | "denied" | "unsupported"> {
  if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator)) return "unsupported";
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return "denied";
  try {
    const reg = await navigator.serviceWorker.register("/sw.js");
    // TODO(push): subscribe with VAPID public key and POST subscription to /api/me/push-subscription.
    console.log("SW registered", reg.scope);
  } catch (e) {
    console.warn("SW registration failed", e);
  }
  return "granted";
}

export default function SettingsPage() {
  const router = useRouter();
  const { prefs, setPrefs, resetPrefs } = usePreferences();
  const { showToast } = useToast();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [deleting, setDeleting] = useState(false);

  const [notif, setNotif] = useState<NotificationSettings>(defaultNotificationSettings);
  const [notifLoaded, setNotifLoaded] = useState(false);
  const [notifSaving, setNotifSaving] = useState(false);

  // Games privacy (leaderboard visibility) - stored with profile when signed in.
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(true);
  const [gamesPrefLoaded, setGamesPrefLoaded] = useState(false);

  // Load games leaderboard preference (profile) when signed in.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/me", { cache: "no-store" });
        if (!active) return;
        if (res.ok) {
          const json = await res.json();
          const v = json?.data?.showOnLeaderboard;
          setShowOnLeaderboard(typeof v === "boolean" ? v : true);
        } else {
          // signed out: keep local preference
          const local = localStorage.getItem("iedc_show_on_leaderboard");
          if (local === "0") setShowOnLeaderboard(false);
        }
      } catch {
        const local = localStorage.getItem("iedc_show_on_leaderboard");
        if (local === "0") setShowOnLeaderboard(false);
      } finally {
        if (active) setGamesPrefLoaded(true);
      }
    })();
    return () => { active = false; };
  }, []);

  async function updateShowOnLeaderboard(v: boolean) {
    setShowOnLeaderboard(v);
    try { localStorage.setItem("iedc_show_on_leaderboard", v ? "1" : "0"); } catch {}
    try {
      const res = await fetch("/api/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ showOnLeaderboard: v }) });
      if (res.ok) showToast(v ? "You will appear on leaderboards." : "You will appear as Anonymous on leaderboards.", "success");
      // 401 means signed out - local pref saved is fine
    } catch {
      // local saved
    }
  }

  // Load notification settings: server when logged in, else local storage.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/me/notification-settings", { cache: "no-store" });
        if (!active) return;
        if (res.ok) {
          const json = (await res.json()) as { data?: NotificationSettings };
          const merged = mergeNotificationSettings(json.data);
          setNotif(merged);
          saveLocalNotif(merged);
          setNotifLoaded(true);
          return;
        }
      } catch { /* fall back */ }
      if (!active) return;
      setNotif(loadLocalNotif());
      setNotifLoaded(true);
    })();
    return () => { active = false; };
  }, []);

  async function persistNotif(next: NotificationSettings) {
    setNotif(next);
    saveLocalNotif(next);
    setNotifSaving(true);
    try {
      await fetch("/api/me/notification-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      // 401 is fine (logged out) — local fallback already saved.
    } catch { /* local fallback already saved */ }
    finally { setNotifSaving(false); }
  }

  async function updateNotif(patch: Partial<NotificationSettings>) {
    const next = mergeNotificationSettings({ ...notif, ...patch });
    await persistNotif(next);
  }

  async function updateChannel<K extends NotifKey>(key: K, patch: Partial<NotificationSettings[K]>) {
    const next = mergeNotificationSettings({ ...notif, [key]: { ...(notif[key] as any), ...patch } });
    // If enabling push for any type, request permission.
    if ((patch as any).push === true || (patch as any).masterEnabled === true) {
      const perm = await registerPush();
      if (perm === "denied") showToast("Notifications are blocked in your browser settings.", "error");
      if (perm === "unsupported") showToast("Push isn't supported in this browser. In-app banners still work.", "info");
    }
    await persistNotif(next);
  }

  async function onMasterToggle(v: boolean) {
    if (v) {
      const perm = await registerPush();
      if (perm === "denied") { showToast("Notifications blocked in browser settings.", "error"); }
      if (perm === "unsupported") { showToast("Push not supported here. You can still use in-app banners. On iOS, install the app to the home screen for push.", "info"); }
    }
    await updateNotif({ masterEnabled: v });
  }

  async function handleSignOut() {
    try { await fetch("/api/auth/logout", { method: "POST" }); } catch {}
    try { localStorage.setItem("iedc_signed_out", "1"); } catch {}
    showToast("Signed out.", "success");
    router.push("/profile");
    router.refresh();
  }

  async function handleDeleteAccount() {
    if (deleteText.trim().toUpperCase() !== "DELETE") return;
    setDeleting(true);
    try {
      // TODO(server): implement DELETE /api/me (account deletion) and real auth revocation.
      const res = await fetch("/api/me", { method: "DELETE" });
      if (res.ok || res.status === 404 || res.status === 405) {
        try { localStorage.setItem("iedc_signed_out", "1"); } catch {}
        showToast("Account deletion requested. (Server deletion TODO)", "info");
        setShowDeleteConfirm(false);
        setDeleteText("");
        router.push("/");
        router.refresh();
        return;
      }
      showToast("Could not delete account. Please contact IEDC.", "error");
    } catch {
      showToast("Network error. Please try again.", "error");
    } finally {
      setDeleting(false);
    }
  }

  function sendFeedback() {
    const subject = encodeURIComponent("IEDC TEC CONNECT feedback");
    const body = encodeURIComponent("Hi IEDC team,\n\nFeedback:\n");
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  }

  const channel = (key: NotifKey) => notif[key] as NotificationChannelPrefs & { timing?: ReminderTiming; mode?: NoticeBoardMode };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="card" style={{ padding: 20, background: "linear-gradient(180deg, var(--surface) 0%, var(--bg-soft) 100%)" }}>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>ACCOUNT</p>
        <h1 style={{ margin: "8px 0 6px", fontSize: 30, lineHeight: 1.2 }}>Settings</h1>
        <p className="muted" style={{ margin: 0, maxWidth: 720, lineHeight: 1.7 }}>
          Manage appearance, accessibility, notifications, and your account. Preferences are saved on this device.
        </p>
      </section>

      {/* Appearance */}
      <section className="card" style={{ padding: 18 }}>
        <h2 style={sectionTitle}>Appearance</h2>
        <p style={sectionHint}>Choose how IEDC TEC CONNECT looks.</p>
        <div style={rows}>
          <Row label="Theme" hint="System follows your device setting.">
            <div style={segmentedWrap} role="radiogroup" aria-label="Theme">
              {(["light", "dark", "system"] as ThemePreference[]).map((value) => (
                <SegButton key={value} active={prefs.theme === value} onClick={() => setPrefs({ theme: value })} label={value === "light" ? "Light" : value === "dark" ? "Dark" : "System"} />
              ))}
            </div>
          </Row>
          <Row label="Text size" hint="Adjust text size across the app.">
            <div style={segmentedWrap} role="radiogroup" aria-label="Text size">
              {(["s", "m", "l"] as TextSize[]).map((value) => (
                <SegButton key={value} active={prefs.textSize === value} onClick={() => setPrefs({ textSize: value })} label={value === "s" ? "S" : value === "m" ? "M" : "L"} />
              ))}
            </div>
          </Row>
          <Row label="High contrast" hint="Increase contrast for text and surfaces.">
            <Toggle checked={prefs.highContrast} onChange={(v) => setPrefs({ highContrast: v })} label="High contrast" />
          </Row>
        </div>
      </section>

      {/* Accessibility */}
      <section className="card" style={{ padding: 18 }}>
        <h2 style={sectionTitle}>Accessibility</h2>
        <p style={sectionHint}>Make the app easier to read and use.</p>
        <div style={rows}>
          <Row label="Bold text" hint="Use heavier text weight across the app.">
            <Toggle checked={prefs.boldText} onChange={(v) => setPrefs({ boldText: v })} label="Bold text" />
          </Row>
          <Row label="Reduce motion" hint="Minimize animations and transitions.">
            <Toggle checked={prefs.reduceMotion} onChange={(v) => setPrefs({ reduceMotion: v })} label="Reduce motion" />
          </Row>
          <Row label="Colour-blind-friendly status colours" hint="Use blue/orange/purple status cues instead of green/red.">
            <Toggle checked={prefs.colorBlind} onChange={(v) => setPrefs({ colorBlind: v })} label="Colour-blind-friendly status colours" />
          </Row>
        </div>
      </section>

      {/* Notifications */}
      <section className="card" style={{ padding: 18 }}>
        <h2 style={sectionTitle}>Notifications</h2>
        <p style={sectionHint}>
          Choose what you want to be notified about. {notifSaving ? "Saving…" : "Saved per account when signed in; locally when signed out."}
        </p>
        <div style={rows}>
          <Row label="Master notifications" hint="Turn all notifications on or off.">
            <Toggle checked={notif.masterEnabled} onChange={(v) => void onMasterToggle(v)} label="Master notifications" />
          </Row>
        </div>

        <div style={{ marginTop: 8, opacity: notif.masterEnabled ? 1 : 0.6 }}>
          {NOTIF_ITEMS.map((item) => {
            const c = channel(item.key);
            return (
              <div key={item.key} style={{ padding: "14px 0", borderBottom: "1px solid var(--border)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
                  <div style={{ flex: "1 1 220px" }}>
                    <div style={{ fontSize: 14, color: "var(--text)", fontWeight: 600 }}>{item.label}</div>
                    <div className="muted" style={{ fontSize: 12, marginTop: 3, lineHeight: 1.5 }}>{item.hint}</div>
                  </div>
                  <Toggle checked={c.push || c.inApp} onChange={(v) => void updateChannel(item.key, { push: v, inApp: v })} label={`${item.label} enabled`} />
                </div>

                {(c.push || c.inApp) ? (
                  <div style={{ marginTop: 10, display: "grid", gap: 8, paddingLeft: 4 }}>
                    <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 13 }}>
                      <label style={checkLabel}><input type="checkbox" checked={c.push} onChange={(e) => void updateChannel(item.key, { push: e.target.checked })} /> Push</label>
                      <label style={checkLabel}><input type="checkbox" checked={c.inApp} onChange={(e) => void updateChannel(item.key, { inApp: e.target.checked })} /> In-app banner</label>
                      <label style={checkLabel}><input type="checkbox" checked={c.sound} onChange={(e) => void updateChannel(item.key, { sound: e.target.checked })} /> Sound</label>
                      <label style={checkLabel}><input type="checkbox" checked={c.vibrate} onChange={(e) => void updateChannel(item.key, { vibrate: e.target.checked })} /> Vibrate</label>
                    </div>

                    {item.key === "eventReminders" ? (
                      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <span className="muted" style={{ fontSize: 12 }}>Timing:</span>
                        <div style={segmentedWrap}>
                          {([["1d","1 day"],["1h","1 hour"],["both","Both"]] as [ReminderTiming,string][]).map(([v,l]) => (
                            <SegButton key={v} active={(c.timing || "both") === v} onClick={() => void updateChannel("eventReminders", { timing: v })} label={l} />
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {item.key === "noticeBoard" ? (
                      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <span className="muted" style={{ fontSize: 12 }}>Show:</span>
                        <div style={segmentedWrap}>
                          {([["all","All notices"],["pinned_only","Pinned only"]] as [NoticeBoardMode,string][]).map(([v,l]) => (
                            <SegButton key={v} active={(c.mode || "all") === v} onClick={() => void updateChannel("noticeBoard", { mode: v })} label={l} />
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--border)" }}>
          <Row label="Quiet hours" hint="Silence sound and vibration during these hours. Push/in-app may still arrive silently.">
            <Toggle checked={notif.quietHours.enabled} onChange={(v) => void updateNotif({ quietHours: { ...notif.quietHours, enabled: v } })} label="Quiet hours" />
          </Row>
          {notif.quietHours.enabled ? (
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
              <label className="field-label" style={{ minWidth: 140 }}>
                <span>From</span>
                <input className="input" type="time" value={notif.quietHours.from} onChange={(e) => void updateNotif({ quietHours: { ...notif.quietHours, from: e.target.value } })} />
              </label>
              <label className="field-label" style={{ minWidth: 140 }}>
                <span>To</span>
                <input className="input" type="time" value={notif.quietHours.to} onChange={(e) => void updateNotif({ quietHours: { ...notif.quietHours, to: e.target.value } })} />
              </label>
            </div>
          ) : null}
          <p className="muted" style={{ margin: "10px 0 0", fontSize: 12, lineHeight: 1.6 }}>
            iPhone/iPad: web push works only after you install IEDC TEC CONNECT to the Home Screen (Share → Add to Home Screen), then enable notifications. {/* TODO(push): VAPID + server push subscription */}
          </p>
        </div>
      </section>

      {/* Games */}
      <section className="card" style={{ padding: 18 }}>
        <h2 style={sectionTitle}>Games</h2>
        <p style={sectionHint}>Control how you appear in game leaderboards.</p>
        <div style={rows}>
          <Row label="Show me on leaderboards" hint={'When off, your name appears as "Anonymous" on leaderboards. You can still play and see your own rank.'}>
            <Toggle checked={showOnLeaderboard} onChange={(v) => void updateShowOnLeaderboard(v)} label="Show me on leaderboards" />
          </Row>
        </div>
        {!gamesPrefLoaded ? <p className="muted" style={{ margin: "8px 0 0", fontSize: 12 }}>Loading preference...</p> : null}
      </section>

      {/* Account */}
      <section className="card" style={{ padding: 18 }}>
        <h2 style={sectionTitle}>Account</h2>
        <p style={sectionHint}>Manage your account.</p>
        <div style={{ display: "grid", gap: 10, marginTop: 8 }}>
          <Link href="/profile" className="btn" style={{ justifyContent: "space-between" }}>
            <span>Edit profile</span>
            <span aria-hidden="true" style={{ color: "var(--text-muted)" }}>→</span>
          </Link>
          <button type="button" className="btn" onClick={handleSignOut} style={{ justifyContent: "space-between" }}>
            <span>Sign out</span>
            <span aria-hidden="true" style={{ color: "var(--text-muted)" }}>→</span>
          </button>

          <div style={{ borderTop: "1px solid var(--border)", paddingTop: 12, marginTop: 4 }}>
            <p style={{ margin: "0 0 8px", fontSize: 14, fontWeight: 600, color: "var(--danger)" }}>Danger zone</p>
            {!showDeleteConfirm ? (
              <button type="button" className="btn btn-danger" onClick={() => setShowDeleteConfirm(true)}>
                Delete account
              </button>
            ) : (
              <div style={{ padding: 12, borderRadius: 12, border: "1px solid color-mix(in srgb, var(--danger) 30%, var(--border))", background: "color-mix(in srgb, var(--danger) 5%, var(--surface))" }}>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "var(--text)" }}>Confirm account deletion</p>
                <p className="muted" style={{ margin: "6px 0 10px", fontSize: 13, lineHeight: 1.6 }}>
                  This will request deletion of your account. This action cannot be undone. Type <strong>DELETE</strong> to confirm.
                </p>
                <input className="input" value={deleteText} onChange={(e) => setDeleteText(e.target.value)} placeholder="Type DELETE" aria-label="Type DELETE to confirm" style={{ maxWidth: 260 }} />
                <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                  <button type="button" className="btn btn-danger" onClick={handleDeleteAccount} disabled={deleting || deleteText.trim().toUpperCase() !== "DELETE"}>
                    {deleting ? "Deleting..." : "Permanently delete account"}
                  </button>
                  <button type="button" className="btn" onClick={() => { setShowDeleteConfirm(false); setDeleteText(""); }}>Cancel</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* About */}
      <section className="card" style={{ padding: 18 }}>
        <h2 style={sectionTitle}>About</h2>
        <p style={sectionHint}>App info and support.</p>
        <div style={rows}>
          <InfoRow label="App name" value={siteConfig.name} />
          <InfoRow label="College" value={siteConfig.collegeName} />
          <InfoRow label="App version" value={APP_VERSION} />
          <InfoRow label="IEDC contact" value={<a href={`mailto:${CONTACT_EMAIL}`} style={{ color: "var(--accent)" }}>{CONTACT_EMAIL}</a>} />
          <InfoRow label="Terms & privacy" value={<span style={{ display: "inline-flex", gap: 10, flexWrap: "wrap" }}><Link href="/privacy" style={{ color: "var(--accent)" }}>Privacy</Link><Link href="/terms" style={{ color: "var(--accent)" }}>Terms</Link></span>} />
        </div>
        <div style={{ marginTop: 14, display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="btn" onClick={sendFeedback}>Send feedback</button>
          <button type="button" className="btn btn-ghost" onClick={() => { resetPrefs(); showToast("Preferences reset to defaults.", "success"); }}>
            Reset preferences
          </button>
        </div>
        <p className="muted" style={{ margin: "12px 0 0", fontSize: 12 }}>
          Notification settings sync to your account when signed in (local fallback when signed out). {/* TODO: real push delivery pipeline */}
        </p>
      </section>
    </div>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 16, padding: "12px 0", borderBottom: "1px solid var(--border)", alignItems: "center", flexWrap: "wrap" }}>
      <div style={{ minWidth: 180, flex: "1 1 220px" }}>
        <div style={{ fontSize: 14, color: "var(--text)", fontWeight: 500 }}>{label}</div>
        {hint ? <div className="muted" style={{ fontSize: 12, marginTop: 3, lineHeight: 1.5 }}>{hint}</div> : null}
      </div>
      <div>{children}</div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 16, padding: "12px 0", borderBottom: "1px solid var(--border)", alignItems: "baseline", flexWrap: "wrap" }}>
      <span style={{ fontSize: 14, color: "var(--text)" }}>{label}</span>
      <span style={{ fontSize: 13, color: "var(--text-muted)" }}>{value}</span>
    </div>
  );
}

function SegButton({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      style={{ minHeight: 36, padding: "6px 12px", borderRadius: 10, border: "1px solid " + (active ? "var(--accent)" : "transparent"), background: active ? "var(--accent-soft)" : "transparent", color: active ? "var(--accent)" : "var(--text-muted)", fontSize: 13, fontWeight: active ? 700 : 500, cursor: "pointer" }}>
      {label}
    </button>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      style={{ width: 48, height: 28, borderRadius: 999, border: "1px solid " + (checked ? "var(--accent)" : "var(--border-strong)"), background: checked ? "var(--accent)" : "var(--surface-muted)", padding: 2, display: "inline-flex", alignItems: "center", justifyContent: checked ? "flex-end" : "flex-start", cursor: "pointer", flexShrink: 0 }}>
      <span aria-hidden="true" style={{ width: 22, height: 22, borderRadius: 999, background: "var(--bg)", boxShadow: "var(--shadow-thumb)" }} />
    </button>
  );
}

const sectionTitle: React.CSSProperties = { margin: 0, fontSize: 18 };
const sectionHint: React.CSSProperties = { margin: "6px 0 0", fontSize: 14, color: "var(--text-muted)", lineHeight: 1.6 };
const rows: React.CSSProperties = { marginTop: 8 };
const segmentedWrap: React.CSSProperties = { display: "inline-flex", gap: 4, padding: 4, borderRadius: 12, border: "1px solid var(--border)", background: "var(--bg-soft)", flexWrap: "wrap" };
const checkLabel: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 6, color: "var(--text)", fontSize: 13 };
