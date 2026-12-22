import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCompiled } from '../games/test-utils.mjs';

const { mockUser } = loadCompiled('lib/mock-data.js');
const audit = loadCompiled('lib/audit-store.js');

const eventsRoute = loadCompiled('app/api/events/route.js');
const contactsRoute = loadCompiled('app/api/contacts/route.js');
const contactIdRoute = loadCompiled('app/api/contacts/[id]/route.js');
const userPostRoute = loadCompiled('app/api/users/[id]/post/route.js');
const adminGamesRoute = loadCompiled('app/api/admin/games/route.js');
const meRoute = loadCompiled('app/api/me/route.js');
const attendanceRoute = loadCompiled('app/api/admin/events/[id]/attendance/route.js');
const adminQuoteRoute = loadCompiled('app/api/admin/quote/route.js');
const ideasRoute = loadCompiled('app/api/ideas/route.js');
const ideaIdRoute = loadCompiled('app/api/ideas/[id]/route.js');

const UNAUTH = { 'x-iedc-unauthenticated': '1' };
const JSON_HEADERS = { 'content-type': 'application/json' };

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

async function asPost(post, fn) {
  const previous = mockUser.post;
  mockUser.post = post;
  try {
    await fn();
  } finally {
    mockUser.post = previous;
  }
}

test('protected and admin endpoints return 401 without auth and 403 for plain students', async () => {
  const meUnauth = await meRoute.GET(makeRequest('/api/me', { headers: UNAUTH }));
  assert.equal(meUnauth.status, 401);
  assert.equal((await meUnauth.json()).error.message, 'Authentication required.');

  const contactUnauth = await contactsRoute.POST(
    jsonRequest('/api/contacts', 'POST', { name: 'Test', role: 'Lead', group: 'team' }, UNAUTH),
  );
  assert.equal(contactUnauth.status, 401);

  await asPost('student', async () => {
    const contactForbidden = await contactsRoute.POST(
      jsonRequest('/api/contacts', 'POST', { name: 'Test', role: 'Lead', group: 'team' }),
    );
    assert.equal(contactForbidden.status, 403);

    const gamesForbidden = await adminGamesRoute.PATCH(
      jsonRequest('/api/admin/games', 'PATCH', { gameId: 'tech-quiz', enabled: true }),
    );
    assert.equal(gamesForbidden.status, 403);

    const ideasForbidden = await ideasRoute.GET(makeRequest('/api/ideas'));
    assert.equal(ideasForbidden.status, 403);

    const ideaPatchForbidden = await ideaIdRoute.PATCH(
      jsonRequest('/api/ideas/idea_001', 'PATCH', { status: 'reviewing' }),
      ctx({ id: 'idea_001' }),
    );
    assert.equal(ideaPatchForbidden.status, 403);

    const postChangeForbidden = await userPostRoute.PATCH(
      jsonRequest('/api/users/stu_003/post', 'PATCH', { post: 'student_lead' }),
      ctx({ id: 'stu_003' }),
    );
    assert.equal(postChangeForbidden.status, 403);
  });
});

test('student lead can create/delete contacts but cannot change user posts', async () => {
  await asPost('student_lead', async () => {
    const createdRes = await contactsRoute.POST(
      jsonRequest('/api/contacts', 'POST', {
        name: 'Test Lead',
        role: 'Event Lead',
        group: 'team',
        email: 'lead.test@college.edu',
        socials: [{ label: 'Site', url: 'https://example.com' }],
      }),
    );
    assert.equal(createdRes.status, 201);
    const created = (await createdRes.json()).data;
    assert.equal(created.name, 'Test Lead');
    assert.equal(created.group, 'team');

    const deleteRes = await contactIdRoute.DELETE(
      makeRequest(`/api/contacts/${created.id}`, { method: 'DELETE' }),
      ctx({ id: created.id }),
    );
    assert.equal(deleteRes.status, 200);
    assert.equal((await deleteRes.json()).data.ok, true);

    const postChange = await userPostRoute.PATCH(
      jsonRequest('/api/users/stu_003/post', 'PATCH', { post: 'student_lead' }),
      ctx({ id: 'stu_003' }),
    );
    assert.equal(postChange.status, 403);
  });
});

test('faculty coordinator post changes validate input, block last-faculty demotion, and record audit', async () => {
  const originalPost = mockUser.post;
  mockUser.post = 'faculty_coordinator';
  try {
    const unauth = await userPostRoute.PATCH(
      jsonRequest('/api/users/stu_003/post', 'PATCH', { post: 'student_lead' }, UNAUTH),
      ctx({ id: 'stu_003' }),
    );
    assert.equal(unauth.status, 401);

    const missing = await userPostRoute.PATCH(
      jsonRequest('/api/users/does_not_exist/post', 'PATCH', { post: 'student_lead' }),
      ctx({ id: 'does_not_exist' }),
    );
    assert.equal(missing.status, 404);

    const invalid = await userPostRoute.PATCH(
      jsonRequest('/api/users/stu_003/post', 'PATCH', { post: 'super_admin' }),
      ctx({ id: 'stu_003' }),
    );
    assert.equal(invalid.status, 400);

    const lastFaculty = await userPostRoute.PATCH(
      jsonRequest('/api/users/stu_001/post', 'PATCH', { post: 'student' }),
      ctx({ id: 'stu_001' }),
    );
    assert.equal(lastFaculty.status, 409);
    assert.match((await lastFaculty.json()).error.message, /At least one faculty coordinator/);

    const changed = await userPostRoute.PATCH(
      jsonRequest('/api/users/stu_003/post', 'PATCH', { post: 'student_lead' }),
      ctx({ id: 'stu_003' }),
    );
    assert.equal(changed.status, 200);
    assert.equal((await changed.json()).data.post, 'student_lead');
    const latest = audit.listAuditEntries({ type: 'user', limit: 1 })[0];
    assert.equal(latest.action, 'change_post');
    assert.equal(latest.targetId, 'stu_003');
  } finally {
    await userPostRoute.PATCH(
      jsonRequest('/api/users/stu_003/post', 'PATCH', { post: 'student' }),
      ctx({ id: 'stu_003' }),
    );
    mockUser.post = originalPost;
  }
});

test('PATCH /api/me blocks privilege escalation and validates allowed fields', async () => {
  for (const field of ['post', 'role', 'id']) {
    const res = await meRoute.PATCH(jsonRequest('/api/me', 'PATCH', { [field]: 'faculty_coordinator' }));
    assert.equal(res.status, 403, `${field} should be rejected with 403`);
  }

  const email = await meRoute.PATCH(jsonRequest('/api/me', 'PATCH', { email: 'new@college.edu' }));
  assert.equal(email.status, 400);

  const phone = await meRoute.PATCH(jsonRequest('/api/me', 'PATCH', { phone: '123' }));
  assert.equal(phone.status, 400);

  const shortName = await meRoute.PATCH(jsonRequest('/api/me', 'PATCH', { name: 'A' }));
  assert.equal(shortName.status, 400);

  const previousName = mockUser.name;
  try {
    const ok = await meRoute.PATCH(jsonRequest('/api/me', 'PATCH', { name: 'Updated Name' }));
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

  const badJson = await eventsRoute.POST(jsonRequest('/api/events', 'POST', '{not-json'));
  assert.equal(badJson.status, 400);

  const missingTitle = await eventsRoute.POST(jsonRequest('/api/events', 'POST', { ...base, title: '' }));
  assert.equal(missingTitle.status, 400);

  const shortTitle = await eventsRoute.POST(jsonRequest('/api/events', 'POST', { ...base, title: 'ab' }));
  assert.equal(shortTitle.status, 400);

  const badDate = await eventsRoute.POST(jsonRequest('/api/events', 'POST', { ...base, date: 'not-a-date' }));
  assert.equal(badDate.status, 400);

  const badOpen = await eventsRoute.POST(jsonRequest('/api/events', 'POST', { ...base, registrationOpen: 'yes' }));
  assert.equal(badOpen.status, 400);

  const badCapacity = await eventsRoute.POST(jsonRequest('/api/events', 'POST', { ...base, capacity: 0 }));
  assert.equal(badCapacity.status, 400);

  const badFee = await eventsRoute.POST(jsonRequest('/api/events', 'POST', { ...base, fee: -10 }));
  assert.equal(badFee.status, 400);
});

test('contact create/patch validation and missing-id responses', async () => {
  const missingName = await contactsRoute.POST(jsonRequest('/api/contacts', 'POST', { role: 'Lead', group: 'team' }));
  assert.equal(missingName.status, 400);

  const badGroup = await contactsRoute.POST(
    jsonRequest('/api/contacts', 'POST', { name: 'Test', role: 'Lead', group: 'unknown' }),
  );
  assert.equal(badGroup.status, 400);

  const badEmail = await contactsRoute.POST(
    jsonRequest('/api/contacts', 'POST', { name: 'Test', role: 'Lead', group: 'team', email: 'bad' }),
  );
  assert.equal(badEmail.status, 400);

  const badSocial = await contactsRoute.POST(
    jsonRequest('/api/contacts', 'POST', {
      name: 'Test',
      role: 'Lead',
      group: 'team',
      socials: [{ label: 'X', url: 'javascript:alert(1)' }],
    }),
  );
  assert.equal(badSocial.status, 400);

  const badOrder = await contactIdRoute.PATCH(
    jsonRequest('/api/contacts/contact_001', 'PATCH', { order: -1 }),
    ctx({ id: 'contact_001' }),
  );
  assert.equal(badOrder.status, 400);

  const missingPatch = await contactIdRoute.PATCH(
    jsonRequest('/api/contacts/missing', 'PATCH', { name: 'Still Missing' }),
    ctx({ id: 'missing' }),
  );
  assert.equal(missingPatch.status, 404);

  const missingDelete = await contactIdRoute.DELETE(
    makeRequest('/api/contacts/missing', { method: 'DELETE' }),
    ctx({ id: 'missing' }),
  );
  assert.equal(missingDelete.status, 404);
});

test('admin games PATCH validates payload and unknown games, and toggles known games', async () => {
  const missing = await adminGamesRoute.PATCH(jsonRequest('/api/admin/games', 'PATCH', { gameId: 'tech-quiz' }));
  assert.equal(missing.status, 400);

  const unknown = await adminGamesRoute.PATCH(
    jsonRequest('/api/admin/games', 'PATCH', { gameId: 'not-a-game', enabled: false }),
  );
  assert.equal(unknown.status, 404);

  try {
    const disabled = await adminGamesRoute.PATCH(
      jsonRequest('/api/admin/games', 'PATCH', { gameId: 'tech-quiz', enabled: false }),
    );
    assert.equal(disabled.status, 200);
    assert.equal((await disabled.json()).data.enabled, false);
  } finally {
    const restored = await adminGamesRoute.PATCH(
      jsonRequest('/api/admin/games', 'PATCH', { gameId: 'tech-quiz', enabled: true }),
    );
    assert.equal(restored.status, 200);
    assert.equal((await restored.json()).data.enabled, true);
  }
});

test('attendance PATCH validates updates, event/registration existence, and confirmed status', async () => {
  const missingEvent = await attendanceRoute.PATCH(
    jsonRequest('/api/admin/events/missing/attendance', 'PATCH', { updates: [] }),
    ctx({ id: 'missing' }),
  );
  assert.equal(missingEvent.status, 404);

  const empty = await attendanceRoute.PATCH(
    jsonRequest('/api/admin/events/evt_001/attendance', 'PATCH', { updates: [] }),
    ctx({ id: 'evt_001' }),
  );
  assert.equal(empty.status, 400);

  const badStatus = await attendanceRoute.PATCH(
    jsonRequest('/api/admin/events/evt_001/attendance', 'PATCH', {
      updates: [{ registrationId: 'reg_001', attendance: 'late' }],
    }),
    ctx({ id: 'evt_001' }),
  );
  assert.equal(badStatus.status, 400);

  const duplicate = await attendanceRoute.PATCH(
    jsonRequest('/api/admin/events/evt_001/attendance', 'PATCH', {
      updates: [
        { registrationId: 'reg_001', attendance: 'present' },
        { registrationId: 'reg_001', attendance: 'absent' },
      ],
    }),
    ctx({ id: 'evt_001' }),
  );
  assert.equal(duplicate.status, 400);

  const missingReg = await attendanceRoute.PATCH(
    jsonRequest('/api/admin/events/evt_001/attendance', 'PATCH', {
      updates: [{ registrationId: 'reg_missing', attendance: 'present' }],
    }),
    ctx({ id: 'evt_001' }),
  );
  assert.equal(missingReg.status, 404);

  const cancelled = await attendanceRoute.PATCH(
    jsonRequest('/api/admin/events/evt_001/attendance', 'PATCH', {
      updates: [{ registrationId: 'reg_004', attendance: 'present' }],
    }),
    ctx({ id: 'evt_001' }),
  );
  assert.equal(cancelled.status, 400);
  assert.match((await cancelled.json()).error.message, /confirmed/i);
});

test('quote and idea endpoints validate admin/input rules', async () => {
  const quoteMissing = await adminQuoteRoute.POST(jsonRequest('/api/admin/quote', 'POST', { text: 'Quote', attribution: '' }));
  assert.equal(quoteMissing.status, 400);

  const quoteWindow = await adminQuoteRoute.POST(
    jsonRequest('/api/admin/quote', 'POST', {
      text: 'Stay curious.',
      attribution: 'IEDC',
      startsAt: '2026-12-20T10:00:00.000Z',
      endsAt: '2026-12-19T10:00:00.000Z',
    }),
  );
  assert.equal(quoteWindow.status, 400);
  assert.match((await quoteWindow.json()).error.message, /endsAt must be after startsAt/);

  const ideaUnauth = await ideasRoute.POST(
    jsonRequest('/api/ideas', 'POST', { title: 'Idea title', description: 'Long enough description here.' }, UNAUTH),
  );
  assert.equal(ideaUnauth.status, 401);

  const ideaShort = await ideasRoute.POST(
    jsonRequest('/api/ideas', 'POST', { title: 'Idea title', description: 'too short' }),
  );
  assert.equal(ideaShort.status, 400);

  const ideaBadStatus = await ideaIdRoute.PATCH(
    jsonRequest('/api/ideas/idea_001', 'PATCH', { status: 'pending' }),
    ctx({ id: 'idea_001' }),
  );
  assert.equal(ideaBadStatus.status, 400);

  const ideaMissing = await ideaIdRoute.PATCH(
    jsonRequest('/api/ideas/idea_missing', 'PATCH', { status: 'reviewing' }),
    ctx({ id: 'idea_missing' }),
  );
  assert.equal(ideaMissing.status, 404);
});
