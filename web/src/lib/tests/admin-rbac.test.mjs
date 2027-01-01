import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { loadCompiled } from "../games/test-utils.mjs";

process.env.SESSION_SECRET = process.env.SESSION_SECRET || "test-session-secret-do-not-use";
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "test-admin-password";

const { mockUser } = loadCompiled("lib/mock-data.js");
const { createSessionToken, SESSION_COOKIE_NAME } = loadCompiled("lib/server/session.js");
const { getDataStore, resetStorageForTests } = loadCompiled("lib/server/storage.js");
const { clearAuditForTests, listAuditEntries } = loadCompiled("lib/audit-store.js");
const { ADMIN_EMAIL, ADMIN_NAME, ADMIN_USER_ID } = loadCompiled("lib/admin-identity.js");
const { ADMIN_SECTION_PERMISSIONS, canAccessSection } = loadCompiled("config/roles.js");

const routes = {
  audit: loadCompiled("app/api/admin/audit/route.js"),
  btech: loadCompiled("app/api/admin/btech/resources/route.js"),
  btechId: loadCompiled("app/api/admin/btech/resources/[id]/route.js"),
  certs: loadCompiled("app/api/admin/certificates/route.js"),
  certId: loadCompiled("app/api/admin/certificates/[id]/route.js"),
  dbHealth: loadCompiled("app/api/admin/db-health/route.js"),
  attendance: loadCompiled("app/api/admin/events/[id]/attendance/route.js"),
  eventCerts: loadCompiled("app/api/admin/events/[id]/certificates/route.js"),
  registrations: loadCompiled("app/api/admin/events/[id]/registrations/route.js"),
  games: loadCompiled("app/api/admin/games/route.js"),
  leaderboardReset: loadCompiled("app/api/admin/games/[id]/leaderboard/reset/route.js"),
  scores: loadCompiled("app/api/admin/games/[id]/scores/route.js"),
  scoreId: loadCompiled("app/api/admin/games/[id]/scores/[scoreId]/route.js"),
  important: loadCompiled("app/api/admin/important-notice/route.js"),
  importantId: loadCompiled("app/api/admin/important-notice/[id]/route.js"),
  quote: loadCompiled("app/api/admin/quote/route.js"),
  users: loadCompiled("app/api/users/route.js"),
  userPost: loadCompiled("app/api/users/[id]/post/route.js"),
  contacts: loadCompiled("app/api/contacts/route.js"),
  contactId: loadCompiled("app/api/contacts/[id]/route.js"),
  events: loadCompiled("app/api/events/route.js"),
  eventId: loadCompiled("app/api/events/[id]/route.js"),
  ideas: loadCompiled("app/api/ideas/route.js"),
  ideaId: loadCompiled("app/api/ideas/[id]/route.js"),
  notices: loadCompiled("app/api/notices/route.js"),
  noticeId: loadCompiled("app/api/notices/[id]/route.js"),
  me: loadCompiled("app/api/me/route.js"),
};

function cookieFor(payload) { return { cookie: SESSION_COOKIE_NAME + "=" + createSessionToken(payload) }; }
const admin = () => cookieFor({ uid: ADMIN_USER_ID, post: "admin", email: ADMIN_EMAIL, name: ADMIN_NAME });
const student = () => cookieFor({ uid: "stu_003", post: "student", email: "member@college.edu", name: "Student Member" });
const lead = () => cookieFor({ uid: "stu_002", post: "student_lead", email: "lead@college.edu", name: "Student Lead" });
const faculty = () => cookieFor({ uid: mockUser.id, post: "faculty_coordinator", email: mockUser.email, name: mockUser.name });
const UNAUTH = { "x-iedc-unauthenticated": "1" };
const J = { "content-type": "application/json" };
function ctx(params) { return { params: Promise.resolve(params) }; }
function req(url, opts = {}) { const init = { method: opts.method || "GET", headers: { ...(opts.headers || {}) } }; if (opts.body !== undefined) init.body = typeof opts.body === "string" ? opts.body : JSON.stringify(opts.body); return new Request("http://localhost" + url, init); }
function j(url, method, body, headers = {}) { return req(url, { method, body, headers: { ...J, ...headers } }); }
async function statusOf(call) { return (await call()).status; }

const ACTORS = {
  admin: admin(),
  faculty_coordinator: faculty(),
  student_lead: lead(),
  student: student(),
};

// Exhaustive matrix: every admin-permission endpoint x every role (+ unauth).
// "section" is the permission-table key in web/src/config/roles.ts.
const CASES = [
  // activity_log
  { name: "GET /api/admin/audit", section: "activity_log", call: (h) => routes.audit.GET(req("/api/admin/audit", { headers: h })) },

  // btech
  { name: "GET /api/admin/btech/resources", section: "btech", call: (h) => routes.btech.GET(req("/api/admin/btech/resources", { headers: h })) },
  { name: "POST /api/admin/btech/resources", section: "btech", call: (h) => routes.btech.POST(j("/api/admin/btech/resources", "POST", { title: "T", description: "D", type: "note", url: "https://example.com" }, h)) },
  { name: "PATCH /api/admin/btech/resources/:id", section: "btech", call: (h) => routes.btechId.PATCH(j("/api/admin/btech/resources/r1", "PATCH", { title: "T2" }, h), ctx({ id: "r1" })) },
  { name: "DELETE /api/admin/btech/resources/:id", section: "btech", call: (h) => routes.btechId.DELETE(req("/api/admin/btech/resources/r1", { method: "DELETE", headers: h }), ctx({ id: "r1" })) },

  // certificates
  { name: "GET /api/admin/certificates", section: "certificates", call: (h) => routes.certs.GET(req("/api/admin/certificates", { headers: h })) },
  { name: "DELETE /api/admin/certificates/:id", section: "certificates", call: (h) => routes.certId.DELETE(req("/api/admin/certificates/c1", { method: "DELETE", headers: h }), ctx({ id: "c1" })) },
  { name: "GET /api/admin/events/:id/certificates", section: "certificates", call: (h) => routes.eventCerts.GET(req("/api/admin/events/evt_001/certificates", { headers: h }), ctx({ id: "evt_001" })) },
  { name: "POST /api/admin/events/:id/certificates", section: "certificates", call: (h) => routes.eventCerts.POST(j("/api/admin/events/evt_001/certificates", "POST", {}, h), ctx({ id: "evt_001" })) },

  // db_health (admin only)
  { name: "GET /api/admin/db-health", section: "db_health", call: (h) => routes.dbHealth.GET(req("/api/admin/db-health", { headers: h })) },

  // attendance
  { name: "PATCH /api/admin/events/:id/attendance", section: "attendance", call: (h) => routes.attendance.PATCH(j("/api/admin/events/evt_001/attendance", "PATCH", { updates: [] }, h), ctx({ id: "evt_001" })) },

  // registrations
  { name: "GET /api/admin/events/:id/registrations", section: "registrations", call: (h) => routes.registrations.GET(req("/api/admin/events/evt_001/registrations", { headers: h }), ctx({ id: "evt_001" })) },

  // games
  { name: "GET /api/admin/games", section: "games", call: (h) => routes.games.GET(req("/api/admin/games", { headers: h })) },
  { name: "PATCH /api/admin/games", section: "games", call: (h) => routes.games.PATCH(j("/api/admin/games", "PATCH", { gameId: "word-guess", enabled: true }, h)) },
  { name: "POST /api/admin/games/:id/leaderboard/reset", section: "games", call: (h) => routes.leaderboardReset.POST(req("/api/admin/games/word-guess/leaderboard/reset", { method: "POST", headers: h }), ctx({ id: "word-guess" })) },
  { name: "GET /api/admin/games/:id/scores", section: "games", call: (h) => routes.scores.GET(req("/api/admin/games/word-guess/scores", { headers: h }), ctx({ id: "word-guess" })) },
  { name: "DELETE /api/admin/games/:id/scores/:scoreId", section: "games", call: (h) => routes.scoreId.DELETE(req("/api/admin/games/word-guess/scores/s1", { method: "DELETE", headers: h }), ctx({ id: "word-guess", scoreId: "s1" })) },

  // important_notice
  { name: "GET /api/admin/important-notice", section: "important_notice", call: (h) => routes.important.GET(req("/api/admin/important-notice", { headers: h })) },
  { name: "POST /api/admin/important-notice", section: "important_notice", call: (h) => routes.important.POST(j("/api/admin/important-notice", "POST", { message: "Hello" }, h)) },
  { name: "DELETE /api/admin/important-notice/:id", section: "important_notice", call: (h) => routes.importantId.DELETE(req("/api/admin/important-notice/n1", { method: "DELETE", headers: h }), ctx({ id: "n1" })) },

  // quote
  { name: "GET /api/admin/quote", section: "quote", call: (h) => routes.quote.GET(req("/api/admin/quote", { headers: h })) },
  { name: "POST /api/admin/quote", section: "quote", call: (h) => routes.quote.POST(j("/api/admin/quote", "POST", { text: "Quote", author: "A" }, h)) },
  { name: "DELETE /api/admin/quote", section: "quote", call: (h) => routes.quote.DELETE(req("/api/admin/quote", { method: "DELETE", headers: h })) },

  // users (post management, admin only)
  { name: "GET /api/users", section: "users", call: (h) => routes.users.GET(req("/api/users", { headers: h })) },
  { name: "PATCH /api/users/:id/post", section: "users", call: (h) => routes.userPost.PATCH(j("/api/users/stu_003/post", "PATCH", { post: "student_lead" }, h), ctx({ id: "stu_003" })) },

  // contacts
  { name: "POST /api/contacts", section: "contacts", call: (h) => routes.contacts.POST(j("/api/contacts", "POST", { name: "Alex", role: "Role", group: "team" }, h)) },
  { name: "PATCH /api/contacts/:id", section: "contacts", call: (h) => routes.contactId.PATCH(j("/api/contacts/c1", "PATCH", { name: "Alex2" }, h), ctx({ id: "c1" })) },
  { name: "DELETE /api/contacts/:id", section: "contacts", call: (h) => routes.contactId.DELETE(req("/api/contacts/c1", { method: "DELETE", headers: h }), ctx({ id: "c1" })) },

  // events
  { name: "POST /api/events", section: "events", call: (h) => routes.events.POST(j("/api/events", "POST", { title: "T", description: "Desc long enough", date: "2026-12-30T10:00:00+05:30", venue: "Hall", registrationOpen: true }, h)) },
  { name: "PATCH /api/events/:id", section: "events", call: (h) => routes.eventId.PATCH(j("/api/events/evt_001", "PATCH", { title: "New" }, h), ctx({ id: "evt_001" })) },
  { name: "DELETE /api/events/:id", section: "events", call: (h) => routes.eventId.DELETE(req("/api/events/evt_001", { method: "DELETE", headers: h }), ctx({ id: "evt_001" })) },

  // ideas (admin moderation endpoints)
  { name: "GET /api/ideas", section: "ideas", call: (h) => routes.ideas.GET(req("/api/ideas", { headers: h })) },
  { name: "GET /api/ideas/:id", section: "ideas", call: (h) => routes.ideaId.GET(req("/api/ideas/idea_001", { headers: h }), ctx({ id: "idea_001" })) },
  { name: "PATCH /api/ideas/:id", section: "ideas", call: (h) => routes.ideaId.PATCH(j("/api/ideas/idea_001", "PATCH", { status: "reviewing" }, h), ctx({ id: "idea_001" })) },

  // notices
  { name: "POST /api/notices", section: "notices", call: (h) => routes.notices.POST(j("/api/notices", "POST", { title: "N", body: "Body text long enough", category: "general" }, h)) },
  { name: "PATCH /api/notices/:id", section: "notices", call: (h) => routes.noticeId.PATCH(j("/api/notices/notice_001", "PATCH", { title: "N2" }, h), ctx({ id: "notice_001" })) },
  { name: "DELETE /api/notices/:id", section: "notices", call: (h) => routes.noticeId.DELETE(req("/api/notices/notice_001", { method: "DELETE", headers: h }), ctx({ id: "notice_001" })) },
];

test("RBAC matrix is exhaustive over admin-permission route handlers", () => {
  // Scan source route files: any handler calling requirePermission must be listed.
  const apiRoot = path.resolve(process.cwd(), "src/app/api");
  function walk(dir) {
    const out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walk(full));
      else if (entry.name === "route.ts") out.push(full);
    }
    return out;
  }
  const routeFiles = walk(apiRoot);
  const missing = [];
  for (const file of routeFiles) {
    const src = fs.readFileSync(file, "utf8");
    if (!src.includes("requirePermission(")) continue;
    const methods = [...src.matchAll(/export async function (GET|POST|PATCH|PUT|DELETE)/g)].map((m) => m[1]);
    const rel = "/api/" + path.relative(apiRoot, file).replace(/\\/g, "/").replace(/\/route\.ts$/, "").replace(/\[([^\]]+)\]/g, ":$1");
    for (const method of methods) {
      // public GET handlers may coexist with guarded mutations in same file; only count guarded handlers.
      // A handler is guarded if requirePermission appears before next handler or appears at all and method is non-public in these files.
      // Heuristic: check that the method block contains requirePermission.
      const marker = `export async function ${method}`;
      const idx = src.indexOf(marker);
      const next = src.slice(idx + marker.length);
      const nextHandler = next.search(/export async function (GET|POST|PATCH|PUT|DELETE)/);
      const block = nextHandler === -1 ? next : next.slice(0, nextHandler);
      if (!block.includes("requirePermission(")) continue;
      const name = `${method} ${rel}`;
      const found = CASES.some((c) => c.name === name || c.name.startsWith(method + " " + rel));
      if (!found) missing.push(name + "  (" + path.relative(process.cwd(), file).replace(/\\/g, "/") + ")");
    }
  }
  assert.deepEqual(missing, [], "Admin-permission handlers missing from RBAC matrix:\n" + missing.join("\n"));
});

test("section/page-guard matrix: every admin section enforces permission table for every role", () => {
  const roles = ["student", "student_lead", "faculty_coordinator", "admin"];
  const sections = Object.keys(ADMIN_SECTION_PERMISSIONS);
  // ensure every section from config is covered
  assert.ok(sections.length >= 14, "expected admin sections");
  for (const section of sections) {
    for (const role of roles) {
      const allowed = canAccessSection(role, section);
      const expected = ADMIN_SECTION_PERMISSIONS[section].includes(role);
      assert.equal(allowed, expected, `section ${section} role ${role}`);
    }
    assert.equal(canAccessSection(undefined, section), false, `section ${section} unauthenticated`);
    assert.equal(canAccessSection(null, section), false, `section ${section} null`);
  }
});

test("role matrix: every admin endpoint enforces the permission table for unauthenticated/student/student_lead/faculty_coordinator/admin", async () => {
  for (const c of CASES) {
    for (const [role, headers] of Object.entries(ACTORS)) {
      // Reset/normalize actor posts before every call because some cases mutate users (e.g. post change).
      resetStorageForTests();
      const store = getDataStore();
      for (const [id, post] of [["stu_003", "student"], ["stu_002", "student_lead"], [mockUser.id, "faculty_coordinator"]]) {
        const u = await store.users.getById(id);
        if (u) await store.users.update(id, { post });
      }
      const status = await statusOf(() => c.call(headers));
      const allowed = canAccessSection(role, c.section);
      if (allowed) {
        assert.notEqual(status, 401, `${c.name} should not be 401 for ${role}`);
        assert.notEqual(status, 403, `${c.name} should not be 403 for ${role} (section ${c.section})`);
      } else {
        assert.equal(status, 403, `${c.name} should be 403 for ${role} (section ${c.section})`);
      }
    }
    resetStorageForTests();
    const store = getDataStore();
    for (const [id, post] of [["stu_003", "student"], ["stu_002", "student_lead"], [mockUser.id, "faculty_coordinator"]]) {
      const u = await store.users.getById(id);
      if (u) await store.users.update(id, { post });
    }
    const unauthStatus = await statusOf(() => c.call(UNAUTH));
    assert.equal(unauthStatus, 401, `${c.name} should be 401 when unauthenticated`);
  }
});

test("stale-cookie demotion: user loses admin access immediately after post change in store", async () => {
  resetStorageForTests();
  const store = getDataStore();
  const existing = await store.users.getByEmail("lead@college.edu");
  assert.ok(existing, "seeded lead user should exist");
  await store.users.update(existing.id, { post: "student_lead" });
  const staleLeadCookie = cookieFor({ uid: existing.id, post: "student_lead", email: existing.email, name: existing.name });
  const before = await routes.games.GET(req("/api/admin/games", { headers: staleLeadCookie }));
  assert.equal(before.status, 200);
  await store.users.update(existing.id, { post: "student" });
  const after = await routes.games.GET(req("/api/admin/games", { headers: staleLeadCookie }));
  assert.equal(after.status, 403);
  await store.users.update(existing.id, { post: "student_lead" });
});

test("only admin can change posts; faculty/student_lead cannot", async () => {
  const targetId = "stu_003";
  assert.equal((await routes.userPost.PATCH(j("/api/users/" + targetId + "/post", "PATCH", { post: "student_lead" }, faculty()), ctx({ id: targetId }))).status, 403);
  assert.equal((await routes.userPost.PATCH(j("/api/users/" + targetId + "/post", "PATCH", { post: "student_lead" }, lead()), ctx({ id: targetId }))).status, 403);
  assert.equal((await routes.userPost.PATCH(j("/api/users/" + targetId + "/post", "PATCH", { post: "student_lead" }, admin()), ctx({ id: targetId }))).status, 200);
  await routes.userPost.PATCH(j("/api/users/" + targetId + "/post", "PATCH", { post: "student" }, admin()), ctx({ id: targetId }));
});

test("reserved admin protections and no admin post assignment", async () => {
  assert.equal((await routes.userPost.PATCH(j("/api/users/" + ADMIN_USER_ID + "/post", "PATCH", { post: "student" }, admin()), ctx({ id: ADMIN_USER_ID }))).status, 403);
  assert.equal((await routes.userPost.PATCH(j("/api/users/stu_003/post", "PATCH", { post: "admin" }, admin()), ctx({ id: "stu_003" }))).status, 403);
  assert.equal((await routes.me.PATCH(j("/api/me", "PATCH", { name: "x" }, admin()))).status, 403);
});

test("post change audit records real actor and old/new values", async () => {
  clearAuditForTests();
  const res = await routes.userPost.PATCH(j("/api/users/stu_003/post", "PATCH", { post: "student_lead" }, admin()), ctx({ id: "stu_003" }));
  assert.equal(res.status, 200);
  const e = listAuditEntries({ type: "user", limit: 10 }).find((x) => x.action === "change_post" && x.targetId === "stu_003");
  assert.ok(e, "audit entry exists");
  assert.equal(e.actorId, ADMIN_USER_ID);
  assert.equal(e.actorName, ADMIN_NAME);
  assert.equal(e.actorPost, "admin");
  assert.equal(e.actorEmail, ADMIN_EMAIL);
  assert.equal(e.meta.from, "student");
  assert.equal(e.meta.to, "student_lead");
  await routes.userPost.PATCH(j("/api/users/stu_003/post", "PATCH", { post: "student" }, admin()), ctx({ id: "stu_003" }));
});