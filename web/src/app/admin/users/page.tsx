"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminGuard } from "../AdminGuard";
import { getMe, listUsers, updateUserPost } from "../../../lib/api";
import type { Post, User } from "../../../lib/types";
import { useToast } from "../../../components/ui/ToastProvider";
import { ASSIGNABLE_POSTS, canManageUserPosts } from "../../../config/roles";

const POSTS: { value: Post; label: string }[] = [
  { value: "student", label: "Student" },
  { value: "student_lead", label: "Student Lead" },
  { value: "faculty_coordinator", label: "Faculty Coordinator" },
];

function postLabel(post: string) {
  return POSTS.find((p) => p.value === post)?.label || post;
}

function isAdminUser(u: Pick<User, "id" | "post" | "email">) {
  return u.post === "admin" || u.id === "admin" || (u.email || "").toLowerCase() === "admin#iedc@gmail.com";
}

export default function AdminUsersPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [me, setMe] = useState<{ id: string; name: string; post?: Post } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | Post>("all");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<{ user: User; nextPost: Post } | null>(null);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [usersRes, meRes] = await Promise.all([listUsers(), getMe()]);
      setUsers(usersRes.data || []);
      const d = meRes.data as any; setMe(d ? { id: d.id, name: d.name, post: d.post } : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load users.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const canManagePosts = canManageUserPosts(me?.post);

  async function confirmChangePost() {
    if (!confirming) return;
    const { user: target, nextPost } = confirming;
    if (isAdminUser(target) || !canManagePosts) return;
    if (!(ASSIGNABLE_POSTS as readonly string[]).includes(nextPost)) return;
    if (target.post === nextPost) {
      setConfirming(null);
      return;
    }
    setSavingId(target.id);
    try {
      const res = await updateUserPost(target.id, nextPost);
      const updated = res.data;
      if (!updated) throw new Error('No user returned.');
      setUsers((prev) => prev.map((u) => (u.id === target.id ? { ...u, post: updated.post } : u)));
      showToast(`${target.name} is now ${postLabel(updated.post)}.`, "success");
      setConfirming(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update post.", "error");
    } finally {
      setSavingId(null);
    }
  }

  const visibleUsers = users.filter((u) => {
    if (filter !== "all" && u.post !== filter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const hay = `${u.name} ${u.email} ${u.department || ""} ${u.year || ""} ${u.rollNo || ""}`.toLowerCase();
    return hay.includes(q);
  });

  return (
    <AdminGuard section="users">
      <main>
        <section style={{ padding: "8px 0 24px" }}>
          <p className="eyebrow">Admin</p>
          <h1 className="page-title">Manage Users & Posts</h1>
          <p className="page-subtitle">
            Only the admin account can assign posts. Roles available: Student, Student Lead, Faculty Coordinator. The reserved admin account cannot be changed.
          </p>
        </section>

        <section className="card" style={{ padding: 16, display: "grid", gap: 12, marginBottom: 12 }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <Link href="/admin" className="btn-secondary" style={{ textDecoration: "none" }}>Back to Admin</Link>
            <button type="button" className="btn-secondary" onClick={() => void load()} disabled={loading}>
              {loading ? "Refreshing..." : "Refresh"}
            </button>
            <span className="muted" style={{ fontSize: 13 }}>{visibleUsers.length} user(s)</span>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <label style={{ display: "grid", gap: 6, flex: "1 1 220px" }}>
              <span className="muted" style={{ fontSize: 13 }}>Search</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Name, email, department..."
                style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)" }}
              />
            </label>
            <label style={{ display: "grid", gap: 6, width: "min(220px, 100%)" }}>
              <span className="muted" style={{ fontSize: 13 }}>Filter by post</span>
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value as "all" | Post)}
                style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)" }}
              >
                <option value="all">All posts</option>
                {POSTS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </label>
          </div>

          {!canManagePosts ? (
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Post changes are restricted to the admin account.
            </p>
          ) : null}
        </section>

        {error ? <p style={{ color: "var(--danger)", marginBottom: 12 }}>{error}</p> : null}
        {loading ? <p className="muted">Loading users...</p> : null}

        {!loading && !error ? (
          <section style={{ display: "grid", gap: 10 }}>
            {visibleUsers.map((u) => {
              const reserved = isAdminUser(u);
              return (
                <article key={u.id} className="card" style={{ padding: 14, display: "grid", gap: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "start", flexWrap: "wrap" }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <strong style={{ fontSize: 16 }}>{u.name}</strong>
                        {me?.id === u.id ? <span className="status-pill status-neutral">You</span> : null}
                        {reserved ? <span className="status-pill status-neutral">Reserved admin</span> : null}
                      </div>
                      <div className="muted" style={{ fontSize: 13, marginTop: 4, wordBreak: "break-word" }}>
                        {u.email}
                        {u.department ? ` · ${u.department}` : ""}
                        {u.year ? ` · Year ${u.year}` : ""}
                        {u.rollNo ? ` · ${u.rollNo}` : ""}
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <span className={`status-pill ${u.post === "faculty_coordinator" ? "status-open" : u.post === "student_lead" ? "status-open" : "status-neutral"}`}>
                        {postLabel(u.post)}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 10, alignItems: "end", flexWrap: "wrap" }}>
                    <label style={{ display: "grid", gap: 6, minWidth: 220 }}>
                      <span className="muted" style={{ fontSize: 12 }}>Assign post</span>
                      <select
                        value={u.post}
                        disabled={!canManagePosts || reserved || savingId === u.id}
                        onChange={(e) => {
                          const next = e.target.value as Post;
                          if (next === u.post) return;
                          if (!(ASSIGNABLE_POSTS as readonly string[]).includes(next)) return;
                          setConfirming({ user: u, nextPost: next });
                        }}
                        style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)" }}
                      >
                        {POSTS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                      </select>
                    </label>
                    {reserved ? <span className="muted" style={{ fontSize: 12 }}>This account is fixed as admin.</span> : null}
                    {!reserved && !canManagePosts ? <span className="muted" style={{ fontSize: 12 }}>Admin only.</span> : null}
                  </div>
                </article>
              );
            })}
            {visibleUsers.length === 0 ? <p className="muted">No users match this filter.</p> : null}
          </section>
        ) : null}

        {confirming ? (
          <div className="action-modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm post change">
            <div className="action-modal card">
              <h3 style={{ marginTop: 0 }}>Confirm post change</h3>
              <p className="muted" style={{ marginTop: 0 }}>
                Change <strong>{confirming.user.name}</strong> ({confirming.user.email}) from <strong>{postLabel(confirming.user.post)}</strong> to <strong>{postLabel(confirming.nextPost)}</strong>?
              </p>
              <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>
                Access updates are enforced server-side on the next request.
              </p>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
                <button type="button" className="btn-secondary" onClick={() => setConfirming(null)} disabled={savingId === confirming.user.id}>Cancel</button>
                <button type="button" className="btn" onClick={() => void confirmChangePost()} disabled={savingId === confirming.user.id}>
                  {savingId === confirming.user.id ? "Saving..." : "Confirm change"}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </AdminGuard>
  );
}