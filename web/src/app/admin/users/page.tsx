"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminGuard } from "../AdminGuard";
import { getMe, listUsers, updateUserPost, type Me } from "../../../lib/api";
import type { Post, User } from "../../../lib/types";
import { useToast } from "../../../components/ui/ToastProvider";

const POSTS: { value: Post; label: string }[] = [
  { value: "student", label: "Student" },
  { value: "student_lead", label: "Student Lead" },
  { value: "faculty_coordinator", label: "Faculty Coordinator" },
];

function postLabel(post: string) {
  return POSTS.find((p) => p.value === post)?.label || post;
}

function isAdminPost(post: string) {
  return post === "student_lead" || post === "faculty_coordinator";
}

export default function AdminUsersPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  const [postFilter, setPostFilter] = useState("all");
  const [drafts, setDrafts] = useState<Record<string, Post>>({});
  const [confirming, setConfirming] = useState<{ user: User; nextPost: Post } | null>(null);
  const [actionError, setActionError] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const [meRes, usersRes] = await Promise.all([
        getMe({ skipAuthRedirect: true }),
        listUsers(),
      ]);
      if (!active) return;
      if (usersRes.error) {
        setError(usersRes.error.message);
        setUsers([]);
      } else {
        setError("");
        setUsers(usersRes.data || []);
        setDrafts({});
      }
      setMe(meRes.data ?? null);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  function retry() {
    setLoading(true);
    setError("");
    setActionError("");
    setReloadKey((k) => k + 1);
  }

  useEffect(() => {
    if (!confirming) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConfirming(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirming]);

  const canChangePosts = me?.post === "faculty_coordinator";
  const facultyCount = users.filter((u) => u.post === "faculty_coordinator").length;

  const q = query.trim().toLowerCase();
  const filtered = users.filter((u) => {
    if (postFilter !== "all" && u.post !== postFilter) return false;
    if (!q) return true;
    return `${u.name} ${u.email} ${u.rollNo || ""} ${u.department || ""} ${u.college || ""}`
      .toLowerCase()
      .includes(q);
  });

  function requestChange(user: User) {
    setActionError("");
    const nextPost = drafts[user.id] ?? user.post;
    if (nextPost === user.post) return;
    if (
      user.post === "faculty_coordinator" &&
      nextPost !== "faculty_coordinator" &&
      facultyCount <= 1
    ) {
      setActionError("At least one faculty coordinator must remain. Change another user to faculty coordinator first.");
      return;
    }
    setConfirming({ user, nextPost });
  }

  async function confirmChange() {
    if (!confirming || savingId) return;
    const { user, nextPost } = confirming;
    setSavingId(user.id);
    setActionError("");
    const res = await updateUserPost(user.id, nextPost);
    setSavingId(null);
    if (res.error) {
      setActionError(res.error.message);
      showToast(res.error.message, "error");
      setConfirming(null);
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === user.id ? res.data : u)));
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[user.id];
      return next;
    });
    setConfirming(null);
    showToast(`Changed ${user.name}'s post to ${postLabel(nextPost)}.`, "success");
  }

  return (
    <AdminGuard>
      <div style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <h1 style={{ margin: 0, flex: "1 1 220px", fontSize: 28 }}>Manage Users</h1>
          <Link href="/admin" className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }}>
            Back to admin
          </Link>
        </div>
        <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>
          {canChangePosts
            ? "As a faculty coordinator you can change a user's post. Changes take effect immediately in mock data."
            : "Read-only view. Only faculty coordinators can change user posts."}{" "}
          Admin access requires a student lead or faculty coordinator post; at least one faculty
          coordinator must always remain.
        </p>

        {actionError ? (
          <div className="card" role="alert" style={{ padding: 14, borderColor: "var(--danger)" }}>
            <p style={{ margin: 0, color: "var(--danger)", fontSize: 14 }}>{actionError}</p>
          </div>
        ) : null}

        {confirming ? (
          <section
            className="card"
            role="alertdialog"
            aria-modal="false"
            aria-labelledby="post-change-title"
            aria-describedby="post-change-desc"
            style={{ padding: 16, borderColor: "var(--accent)" }}
          >
            <h2 id="post-change-title" style={{ margin: "0 0 6px", fontSize: 16 }}>
              Confirm post change
            </h2>
            <p id="post-change-desc" className="muted" style={{ margin: "0 0 12px", fontSize: 14, lineHeight: 1.6 }}>
              Change <strong>{confirming.user.name}</strong> ({confirming.user.email}) from{" "}
              <strong>{postLabel(confirming.user.post)}</strong> to{" "}
              <strong>{postLabel(confirming.nextPost)}</strong>? This changes what they can manage.
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-primary"
                autoFocus
                disabled={savingId !== null}
                onClick={() => void confirmChange()}
              >
                {savingId ? "Saving..." : "Confirm change"}
              </button>
              <button
                type="button"
                className="btn"
                disabled={savingId !== null}
                onClick={() => setConfirming(null)}
              >
                Cancel
              </button>
            </div>
          </section>
        ) : null}

        <section className="card" style={{ padding: 16 }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end" }}>
            <label className="field-label" style={{ flex: "1 1 220px" }}>
              <span>Search users</span>
              <input
                className="input"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Name, email, roll number, department"
              />
            </label>
            <label className="field-label" style={{ minWidth: 190 }}>
              <span>Filter by post</span>
              <select
                className="select"
                value={postFilter}
                onChange={(e) => setPostFilter(e.target.value)}
              >
                <option value="all">All posts</option>
                {POSTS.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </label>
          </div>
          <p className="muted" style={{ margin: "10px 0 0", fontSize: 12 }}>
            Showing {filtered.length} of {users.length} users · {facultyCount} faculty coordinator
            {facultyCount === 1 ? "" : "s"}.
          </p>
        </section>

        {loading ? (
          <div className="card" style={{ padding: 20 }}>
            <p className="muted" style={{ margin: 0 }}>Loading users...</p>
          </div>
        ) : error ? (
          <div className="card" style={{ padding: 20 }} role="alert">
            <p style={{ margin: "0 0 6px", color: "var(--danger)", fontWeight: 600 }}>Could not load users</p>
            <p className="muted" style={{ margin: "0 0 12px" }}>{error}</p>
            <button type="button" className="btn btn-primary" onClick={retry}>Try again</button>
          </div>
        ) : users.length === 0 ? (
          <div className="card" style={{ padding: 24, textAlign: "center" }}>
            <p style={{ margin: 0, fontWeight: 600 }}>No users found</p>
            <button type="button" className="btn" style={{ marginTop: 12 }} onClick={retry}>Refresh</button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="card" style={{ padding: 24, textAlign: "center" }}>
            <p style={{ margin: 0, fontWeight: 600 }}>No matching users</p>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>
              Try a different search or post filter.
            </p>
          </div>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
            {filtered.map((u) => {
              const draft = drafts[u.id] ?? u.post;
              const changed = draft !== u.post;
              const lastFaculty =
                u.post === "faculty_coordinator" &&
                draft !== "faculty_coordinator" &&
                facultyCount <= 1;
              return (
                <li key={u.id} className="card" style={{ padding: 14 }}>
                  <div style={{ display: "flex", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
                    <div style={{ flex: "1 1 240px", minWidth: 0 }}>
                      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <strong style={{ fontSize: 15 }}>{u.name}</strong>
                        {me?.id === u.id ? <span className="pill">You</span> : null}
                        <span className={`status-pill ${isAdminPost(u.post) ? "status-open" : "status-neutral"}`}>
                          {postLabel(u.post)}
                        </span>
                      </div>
                      <div className="muted" style={{ fontSize: 12, marginTop: 4, overflowWrap: "anywhere" }}>
                        {u.email}
                        {u.rollNo ? ` · ${u.rollNo}` : ""}
                        {u.department ? ` · ${u.department}` : ""}
                        {u.semester ? ` · ${u.semester}` : ""}
                      </div>
                      <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                        ID: {u.id}
                      </div>
                    </div>

                    {canChangePosts ? (
                      <div style={{ display: "flex", gap: 8, alignItems: "end", flexWrap: "wrap" }}>
                        <label className="field-label" style={{ minWidth: 190 }}>
                          <span>Post for {u.name}</span>
                          <select
                            className="select"
                            value={draft}
                            onChange={(e) => {
                              setActionError("");
                              setDrafts((prev) => ({ ...prev, [u.id]: e.target.value as Post }));
                            }}
                          >
                            {POSTS.map((p) => (
                              <option key={p.value} value={p.value}>{p.label}</option>
                            ))}
                          </select>
                        </label>
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={!changed || savingId !== null}
                          onClick={() => requestChange(u)}
                          style={{ minHeight: 44 }}
                        >
                          Save post
                        </button>
                      </div>
                    ) : (
                      <div className="muted" style={{ fontSize: 12 }}>
                        Read-only
                      </div>
                    )}
                  </div>
                  {canChangePosts && lastFaculty ? (
                    <p style={{ margin: "8px 0 0", fontSize: 12, color: "var(--warning)" }}>
                      At least one faculty coordinator must remain. This is the only one.
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </AdminGuard>
  );
}
