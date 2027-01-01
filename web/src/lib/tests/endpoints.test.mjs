import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCompiled } from '../games/test-utils.mjs';

// Set test secrets before loading compiled server modules.
process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-session-secret-do-not-use';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'test-admin-password';

const { mockUser } = loadCompiled('lib/mock-data.js');
const audit = loadCompiled('lib/audit-store.js');
const { ADMIN_EMAIL, ADMIN_NAME, ADMIN_USER_ID } = loadCompiled('lib/admin-identity.js');
const { createSessionToken, SESSION_COOKIE_NAME } = loadCompiled('lib/server/session.js');

const eventsRoute = loadCompiled('app/api/events/route.js');
const contactsRoute = loadCompiled('app/api/contacts/route.js');
const contactIdRoute = loadCompiled('app/api/contacts/[id]/route.js');
const userPostRoute = loadCompiled('app/api/users/[id]/post/route.js');
const adminGamesRoute = loadCompiled('app/api/admin/games/route.js');
const dbHealthRoute = loadCompiled('app/api/admin/db-health/route.js');
const meRoute = loadCompiled('app/api/me/route.js');
const attendanceRoute = loadCompiled('app/api/admin/events/[id]/attendance/route.js');
const adminQuoteRoute = loadCompiled('app/api/admin/quote/route.js');
const ideasRoute = loadCompiled('app/api/ideas/route.js');
const ideaIdRoute = loadCompiled('app/api/ideas/[id]/route.js');

const UNAUTH = { 'x-iedc-unauthenticated': '1' };
const LEAD = { uid: 'stu_002', post: 'student_lead', email: 'lead@college.edu', name: 'Student Lead' };
const FACULTY = { uid: mockUser.id, post: 'faculty_coordinator', email: mockUser.email, name: mockUser.name };
const JSON_HEADERS = { 'content-type': 'application/json' };

function cookieFor(payload) {
  return { cookie: `${SESSION_COOKIE_NAME}=${createSessionToken(payload)}` };
}

function adminHeaders() {
  return cookieFor({ uid: ADMIN_USER_ID, post: 'admin', email: ADMIN_EMAIL, name: ADMIN_NAME });
}

function studentHeaders() {
  return cookieFor({ uid: 'stu_003', post: 'student', email: 'member@college.edu', name: 'Student Member' });
}
function leadHeaders() { return cookieFor(LEAD); }
function facultyHeaders() { return cookieFor(FACULTY); }

function ctx(params) {
  return { params: Promise.resolve(params) };
}

function makeRequest(url, { method = 'GET', body, headers = {} } = {}) {
  const init = { method, headers: { ...headers } };
  if (body !== undefined) {
    if (typeof body === 'string') init.body = body;
    else init.body = JSON.stringify(body);
  }
  return new Request(`http://localhost${url}`, init);
}

function jsonRequest(url, method, body, headers = {}) {
  return makeRequest(url, { method, body, headers: { ...JSON_HEADERS, ...headers } });
}

test('protected and admin endpoints return 401 without auth and 403 for plain students', async () => {
  const meUnauth = await meRoute.GET(makeRequest('/api/me', { headers: UNAUTH }));
  assert.equal(meUnauth.status, 401);
  assert.equal((await meUnauth.json()).error.message, 'Authentication required.');

  const contactUnauth = await contactsRoute.POST(
    jsonRequest('/api/contacts', 'POST', { name: 'Test', role: 'Lead', group: 'team' }, UNAUTH),
  );
  assert.equal(contactUnauth.status, 401);

  const student = studentHeaders();
  const contactForbidden = await contactsRoute.POST(
    jsonRequest('/api/contacts', 'POST', { name: 'Test', role: 'Lead', group: 'team' }, student),
  );
  assert.equal(contactForbidden.status, 403);

  const gamesForbidden = await adminGamesRoute.PATCH(
    jsonRequest('/api/admin/games', 'PATCH', { gameId: 'tech-quiz', enabled: true }, student),
  );
  assert.equal(gamesForbidden.status, 403);

  const ideasForbidden = await ideasRoute.GET(makeRequest('/api/ideas', { headers: student }));
  assert.equal(ideasForbidden.status, 403);

  const ideaPatchForbidden = await ideaIdRoute.PATCH(
    jsonRequest('/api/ideas/idea_001', 'PATCH', { status: 'reviewing' }, student),
    ctx({ id: 'idea_001' }),
  );
  assert.equal(ideaPatchForbidden.status, 403);

  const postChangeForbidden = await userPostRoute.PATCH(
    jsonRequest('/api/users/stu_003/post', 'PATCH', { post: 'student_lead' }, student),
    ctx({ id: 'stu_003' }),
  );
  assert.equal(postChangeForbidden.status, 403);

  const dbHealthUnauth = await dbHealthRoute.GET(makeRequest('/api/admin/db-health', { headers: UNAUTH }));
  assert.equal(dbHealthUnauth.status, 401);
  const dbHealthStudent = await dbHealthRoute.GET(makeRequest('/api/admin/db-health', { headers: student }));
  assert.equal(dbHealthStudent.status, 403);
  const dbHealthAdmin = await dbHealthRoute.GET(makeRequest('/api/admin/db-health', { headers: adminHeaders() }));
  assert.ok([200,500].includes(dbHealthAdmin.status));
  if (dbHealthAdmin.status === 500) {
    const j = await dbHealthAdmin.json();
    assert.notEqual(j?.error?.code, 'FORBIDDEN');
  }
});

test('signed-in student cannot create contacts or change user posts', async () => {
  const student = studentHeaders();
  const forbidden = await contactsRoute.POST(
    jsonRequest('/api/contacts', 'POST', { name: 'Test Lead', role: 'Event Lead', group: 'team' }, student),
  );
  assert.equal(forbidden.status, 403);

  const postChange = await userPostRoute.PATCH(
    jsonRequest('/api/users/stu_003/post', 'PATCH', { post: 'student_lead' }, student),
    ctx({ id: 'stu_003' }),
  );
  assert.equal(postChange.status, 403);
});

test('admin can create/delete contacts', async () => {
  const admin = adminHeaders();
  const createdRes = await contactsRoute.POST(
    jsonRequest('/api/contacts', 'POST', {
      name: 'Test Lead',
      role: 'Event Lead',
      group: 'team',
      email: 'lead.test@college.edu',
      socials: [{ label: 'Site', url: 'https://example.com' }],
    }, admin),
  );
  assert.equal(createdRes.status, 201);
  const created = (await createdRes.json()).data;
  assert.equal(created.name, 'Test Lead');
  assert.equal(created.group, 'team');

  const deleteRes = await contactIdRoute.DELETE(
    makeRequest(`/api/contacts/${created.id}`, { method: 'DELETE', headers: admin }),
    ctx({ id: created.id }),
  );
  assert.equal(deleteRes.status, 200);
  assert.equal((await deleteRes.json()).data.ok, true);
});

test('admin post changes validate input, protect admin identity, block last-faculty demotion, and record audit', async () => {
  const admin = adminHeaders();
  const originalPost = mockUser.post;
  const { mockUsers } = loadCompiled('lib/mock-data.js');
  const stu2 = mockUsers.find((u) => u.id === 'stu_002');
  const originalStu2Post = stu2?.post;
  mockUser.post = 'faculty_coordinator';
  if (stu2) stu2.post = 'student';
  for (const u of mockUsers) { if (u.id !== mockUser.id && u.post === 'faculty_coordinator') u.post = 'student'; }
  try {
    const storage = loadCompiled('lib/server/storage.js');
    storage.resetStorageForTests();
    const store = storage.getDataStore();
    const all = await store.users.list();
    for (const u of all) { await store.users.update(u.id, { post: u.id === mockUser.id ? 'faculty_coordinator' : (u.post === 'faculty_coordinator' ? 'student' : u.post) }); }
  } catch { /* mock-only fallback */ }

  try {
    const unauth = await userPostRoute.PATCH(
      jsonRequest('/api/users/stu_003/post', 'PATCH', { post: 'student_lead' }, UNAUTH),
      ctx({ id: 'stu_003' }),
    );
    assert.equal(unauth.status, 401);

    const missing = await userPostRoute.PATCH(
      jsonRequest('/api/users/does_not_exist/post', 'PATCH', { post: 'student_lead' }, admin),
      ctx({ id: 'does_not_exist' }),
    );
    assert.equal(missing.status, 404);

    const invalid = await userPostRoute.PATCH(
      jsonRequest('/api/users/stu_003/post', 'PATCH', { post: 'super_admin' }, admin),
      ctx({ id: 'stu_003' }),
    );
    assert.equal(invalid.status, 400);

    const reservedPost = await userPostRoute.PATCH(
      jsonRequest('/api/users/stu_003/post', 'PATCH', { post: 'admin' }, admin),
      ctx({ id: 'stu_003' }),
    );
    assert.equal(reservedPost.status, 403);

    const reservedUser = await userPostRoute.PATCH(
      jsonRequest(`/api/users/${ADMIN_USER_ID}/post`, 'PATCH', { post: 'student' }, admin),
      ctx({ id: ADMIN_USER_ID }),
    );
    assert.equal(reservedUser.status, 403);

    const lastFaculty = await userPostRoute.PATCH(
      jsonRequest('/api/users/stu_001/post', 'PATCH', { post: 'student' }, admin),
      ctx({ id: 'stu_001' }),
    );
    assert.equal(lastFaculty.status, 409);
    assert.match((await lastFaculty.json()).error.message, /At least one faculty coordinator/);

    const changed = await userPostRoute.PATCH(
      jsonRequest('/api/users/stu_003/post', 'PATCH', { post: 'student_lead' }, admin),
      ctx({ id: 'stu_003' }),
    );
    assert.equal(changed.status, 200);
    assert.equal((await changed.json()).data.post, 'student_lead');
    const latest = audit.listAuditEntries({ type: 'user', limit: 1 })[0];
    assert.equal(latest.action, 'change_post');
    assert.equal(latest.targetId, 'stu_003');
  } finally {
    await userPostRoute.PATCH(
      jsonRequest('/api/users/stu_003/post', 'PATCH', { post: 'student' }, admin),
      ctx({ id: 'stu_003' }),
    );
    mockUser.post = originalPost;
  }
});

test('PATCH /api/me blocks privilege escalation, reserved admin identity and validates allowed fields', async () => {
  const student = studentHeaders();
  for (const field of ['post', 'role', 'id']) {
    const res = await meRoute.PATCH(jsonRequest('/api/me', 'PATCH', { [field]: 'faculty_coordinator' }, student));
    assert.equal(res.status, 403, `${field} should be rejected with 403`);
  }

  const reservedEmail = await meRoute.PATCH(
    jsonRequest('/api/me', 'PATCH', { email: ADMIN_EMAIL }, student),
  );
  assert.equal(reservedEmail.status, 403);

  const email = await meRoute.PATCH(jsonRequest('/api/me', 'PATCH', { email: 'new@college.edu' }, student));
  assert.equal(email.status, 400);

  for (const reservedName of ['Admin', 'admin']) {
    const res = await meRoute.PATCH(jsonRequest('/api/me', 'PATCH', { name: reservedName }, student));
    assert.equal(res.status, 403, `${reservedName} should be rejected with 403`);
  }

  const phone = await meRoute.PATCH(jsonRequest('/api/me', 'PATCH', { phone: '123' }, student));
  assert.equal(phone.status, 400);

  const shortName = await meRoute.PATCH(jsonRequest('/api/me', 'PATCH', { name: 'A' }, student));
  assert.equal(shortName.status, 400);

  const adminEdit = await meRoute.PATCH(jsonRequest('/api/me', 'PATCH', { name: 'Someone' }, adminHeaders()));
  assert.equal(adminEdit.status, 403);

  const previousName = mockUser.name;
  try {
    const ok = await meRoute.PATCH(jsonRequest('/api/me', 'PATCH', { name: 'Updated Name' }, student));
    assert.equal(ok.status, 200);
    assert.equal((await ok.json()).data.name, 'Updated Name');
  } finally {
    mockUser.name = previousName;
  }
});

test('POST /api/events validates admin payload fields', async () => {
  const base = {
    title: 'Test Event',
    description: 'A valid test event description.',
    date: '2026-12-30T10:00:00+05:30',
    venue: 'Hall',
    registrationOpen: true,
  };
  const admin = adminHeaders();

  const badJson = await eventsRoute.POST(jsonRequest('/api/events', 'POST', '{not-json', admin));
  assert.equal(badJson.status, 400);

  const missingTitle = await eventsRoute.POST(jsonRequest('/api/events', 'POST', { ...base, title: '' }, admin));
  assert.equal(missingTitle.status, 400);

  const shortTitle = await eventsRoute.POST(jsonRequest('/api/events', 'POST', { ...base, title: 'ab' }, admin));
  assert.equal(shortTitle.status, 400);

  const badDate = await eventsRoute.POST(jsonRequest('/api/events', 'POST', { ...base, date: 'not-a-date' }, admin));
  assert.equal(badDate.status, 400);

  const badOpen = await eventsRoute.POST(jsonRequest('/api/events', 'POST', { ...base, registrationOpen: 'yes' }, admin));
  assert.equal(badOpen.status, 400);

  const badCapacity = await eventsRoute.POST(jsonRequest('/api/events', 'POST', { ...base, capacity: 0 }, admin));
  assert.equal(badCapacity.status, 400);

  const badFee = await eventsRoute.POST(jsonRequest('/api/events', 'POST', { ...base, fee: -10 }, admin));
  assert.equal(badFee.status, 400);
});

test('contact create/patch validation and missing-id responses', async () => {
  const admin = adminHeaders();
  const missingName = await contactsRoute.POST(jsonRequest('/api/contacts', 'POST', { role: 'Lead', group: 'team' }, admin));
  assert.equal(missingName.status, 400);

  const badGroup = await contactsRoute.POST(
    jsonRequest('/api/contacts', 'POST', { name: 'Test', role: 'Lead', group: 'unknown' }, admin),
  );
  assert.equal(badGroup.status, 400);

  const badEmail = await contactsRoute.POST(
    jsonRequest('/api/contacts', 'POST', { name: 'Test', role: 'Lead', group: 'team', email: 'bad' }, admin),
  );
  assert.equal(badEmail.status, 400);

  const badSocial = await contactsRoute.POST(
    jsonRequest('/api/contacts', 'POST', {
      name: 'Test',
      role: 'Lead',
      group: 'team',
      socials: [{ label: 'X', url: 'javascript:alert(1)' }],
    }, admin),
  );
  assert.equal(badSocial.status, 400);

  const badOrder = await contactIdRoute.PATCH(
    jsonRequest('/api/contacts/contact_001', 'PATCH', { order: -1 }, admin),
    ctx({ id: 'contact_001' }),
  );
  assert.equal(badOrder.status, 400);

  const missingPatch = await contactIdRoute.PATCH(
    jsonRequest('/api/contacts/missing', 'PATCH', { name: 'Still Missing' }, admin),
    ctx({ id: 'missing' }),
  );
  assert.equal(missingPatch.status, 404);

  const missingDelete = await contactIdRoute.DELETE(
    makeRequest('/api/contacts/missing', { method: 'DELETE', headers: admin }),
    ctx({ id: 'missing' }),
  );
  assert.equal(missingDelete.status, 404);
});

test('admin games PATCH validates payload and unknown games, and toggles known games', async () => {
  const admin = adminHeaders();
  const missing = await adminGamesRoute.PATCH(jsonRequest('/api/admin/games', 'PATCH', { gameId: 'tech-quiz' }, admin));
  assert.equal(missing.status, 400);

  const unknown = await adminGamesRoute.PATCH(
    jsonRequest('/api/admin/games', 'PATCH', { gameId: 'not-a-game', enabled: false }, admin),
  );
  assert.equal(unknown.status, 404);

  try {
    const disabled = await adminGamesRoute.PATCH(
      jsonRequest('/api/admin/games', 'PATCH', { gameId: 'tech-quiz', enabled: false }, admin),
    );
    assert.equal(disabled.status, 200);
    assert.equal((await disabled.json()).data.enabled, false);
  } finally {
    const restored = await adminGamesRoute.PATCH(
      jsonRequest('/api/admin/games', 'PATCH', { gameId: 'tech-quiz', enabled: true }, admin),
    );
    assert.equal(restored.status, 200);
    assert.equal((await restored.json()).data.enabled, true);
  }
});

test('attendance PATCH validates updates, event/registration existence, and confirmed status', async () => {
  const admin = adminHeaders();
  const missingEvent = await attendanceRoute.PATCH(
    jsonRequest('/api/admin/events/missing/attendance', 'PATCH', { updates: [] }, admin),
    ctx({ id: 'missing' }),
  );
  assert.equal(missingEvent.status, 404);

  const empty = await attendanceRoute.PATCH(
    jsonRequest('/api/admin/events/evt_001/attendance', 'PATCH', { updates: [] }, admin),
    ctx({ id: 'evt_001' }),
  );
  assert.equal(empty.status, 400);

  const badStatus = await attendanceRoute.PATCH(
    jsonRequest('/api/admin/events/evt_001/attendance', 'PATCH', {
      updates: [{ registrationId: 'reg_001', attendance: 'late' }],
    }, admin),
    ctx({ id: 'evt_001' }),
  );
  assert.equal(badStatus.status, 400);

  const duplicate = await attendanceRoute.PATCH(
    jsonRequest('/api/admin/events/evt_001/attendance', 'PATCH', {
      updates: [
        { registrationId: 'reg_001', attendance: 'present' },
        { registrationId: 'reg_001', attendance: 'absent' },
      ],
    }, admin),
    ctx({ id: 'evt_001' }),
  );
  assert.equal(duplicate.status, 400);

  const missingReg = await attendanceRoute.PATCH(
    jsonRequest('/api/admin/events/evt_001/attendance', 'PATCH', {
      updates: [{ registrationId: 'reg_missing', attendance: 'present' }],
    }, admin),
    ctx({ id: 'evt_001' }),
  );
  assert.equal(missingReg.status, 404);

  const cancelled = await attendanceRoute.PATCH(
    jsonRequest('/api/admin/events/evt_001/attendance', 'PATCH', {
      updates: [{ registrationId: 'reg_004', attendance: 'present' }],
    }, admin),
    ctx({ id: 'evt_001' }),
  );
  assert.equal(cancelled.status, 400);
  assert.match((await cancelled.json()).error.message, /confirmed/i);
});

test('quote and idea endpoints validate admin/input rules', async () => {
  const admin = adminHeaders();
  const quoteMissing = await adminQuoteRoute.POST(
    jsonRequest('/api/admin/quote', 'POST', { text: 'Quote', attribution: '' }, admin),
  );
  assert.equal(quoteMissing.status, 400);

  const quoteWindow = await adminQuoteRoute.POST(
    jsonRequest('/api/admin/quote', 'POST', {
      text: 'Stay curious.',
      attribution: 'IEDC',
      startsAt: '2026-12-20T10:00:00.000Z',
      endsAt: '2026-12-19T10:00:00.000Z',
    }, admin),
  );
  assert.equal(quoteWindow.status, 400);
  assert.match((await quoteWindow.json()).error.message, /endsAt must be after startsAt/);

  const ideaUnauth = await ideasRoute.POST(
    jsonRequest('/api/ideas', 'POST', { title: 'Idea title', description: 'Long enough description here.' }, UNAUTH),
  );
  assert.equal(ideaUnauth.status, 401);

  const ideaShort = await ideasRoute.POST(
    jsonRequest('/api/ideas', 'POST', { title: 'Idea title', description: 'too short' }, admin),
  );
  assert.equal(ideaShort.status, 400);

  const ideaBadStatus = await ideaIdRoute.PATCH(
    jsonRequest('/api/ideas/idea_001', 'PATCH', { status: 'pending' }, admin),
    ctx({ id: 'idea_001' }),
  );
  assert.equal(ideaBadStatus.status, 400);

  const ideaMissing = await ideaIdRoute.PATCH(
    jsonRequest('/api/ideas/idea_missing', 'PATCH', { status: 'reviewing' }, admin),
    ctx({ id: 'idea_missing' }),
  );
  assert.equal(ideaMissing.status, 404);
});
