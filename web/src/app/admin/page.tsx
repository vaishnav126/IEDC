"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AdminGuard } from "./AdminGuard";

export default function AdminHomePage() {
  const [post, setPost] = useState("");
  useEffect(() => {
    fetch("/api/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => setPost(json?.data?.post || ""))
      .catch(() => setPost(""));
  }, []);

  return (
    <AdminGuard>
      <h1 style={{ marginTop: 0 }}>Admin</h1>
      <p className="muted">Signed in as: {post || "loading..."}</p>
      <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
        <Link className="card" style={{ padding: 16 }} href="/admin/important-notice">Important Notice Banner</Link>
        <Link className="card" style={{ padding: 16 }} href="/admin/notices">Manage Notices</Link>
        <Link className="card" style={{ padding: 16 }} href="/admin/events">Manage Events</Link>
        <Link className="card" style={{ padding: 16 }} href="/admin/ideas">Review Ideas</Link>
        <Link className="card" style={{ padding: 16 }} href="/admin/games">Manage Games</Link>
        <Link className="card" style={{ padding: 16 }} href="/admin/users">Manage Roles</Link>
      </div>
    </AdminGuard>
  );
}
