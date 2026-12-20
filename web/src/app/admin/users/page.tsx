"use client";

import { useEffect, useState } from "react";
import { AdminGuard } from "../AdminGuard";
import { ADMIN_POSTS } from "../../../config/roles";

type User = { id: string; name: string; email: string; post: string };
const POSTS: string[] = ["student", ...ADMIN_POSTS];

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    try {
      // Scaffold has no user-list endpoint; show the current user via /api/me.
      const res = await fetch("/api/me", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load user");
      const json = (await res.json()) as { data: User };
      setUsers(json.data ? [json.data] : []);
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to load user"); }
  }

  useEffect(() => { void load(); }, []);

  async function update(user: User) {
    setError("");
    try {
      const res = await fetch(`/api/users/${user.id}/post`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post: user.post }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || "Failed to update post");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to update post"); }
  }

  return (
    <AdminGuard>
      <h1 style={{ marginTop: 0 }}>Manage Roles</h1>
      <p className="muted">Only faculty coordinators can change a user post. This scaffold shows the current user; a full user list needs a DB endpoint.</p>
      {error ? <p style={{ color: "var(--danger)" }}>{error}</p> : null}
      {users.map((u) => (
        <div key={u.id} className="card" style={{ padding: 16, marginBottom: 10 }}>
          <strong>{u.name}</strong>
          <p className="muted" style={{ fontSize: 13 }}>{u.email}</p>
          <label style={{ display: "grid", gap: 6 }}>
            Post
            <select value={u.post} onChange={(e) => setUsers((prev) => prev.map((x) => x.id === u.id ? { ...x, post: e.target.value } : x))}>
              {POSTS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </label>
          <button type="button" style={{ marginTop: 10 }} onClick={() => update(u)}>Save post</button>
        </div>
      ))}
    </AdminGuard>
  );
}

