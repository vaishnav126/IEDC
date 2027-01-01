import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { loadCompiled } from '../games/test-utils.mjs';

const require = createRequire(import.meta.url);
const { NextRequest } = require('next/server');

const TEST_SECRET = 'unit-test-session-secret-1234567890';
const TEST_PASSWORD = 'unit-test-admin-password';
process.env.SESSION_SECRET = TEST_SECRET;
process.env.ADMIN_PASSWORD = TEST_PASSWORD;

const { AUTH_STUB_ALLOW_MOCK, getCurrentUser, requirePermission } = loadCompiled('lib/auth.js');
const { rolesForSection } = loadCompiled('config/roles.js');
const {
  ADMIN_EMAIL,
  ADMIN_NAME,
  ADMIN_USER_ID,
  isReservedAdminEmail,
  isReservedAdminName,
  isReservedAdminPost,
} = loadCompiled('lib/admin-identity.js');
const { isValidEmail } = loadCompiled('lib/utils.js');
const { createSessionToken, verifySessionToken, SESSION_COOKIE_NAME } = loadCompiled('lib/server/session.js');
const loginRoute = loadCompiled('app/api/auth/login/route.js');
const logoutRoute = loadCompiled('app/api/auth/logout/route.js');
const signupRoute = loadCompiled('app/api/auth/signup/route.js');
const { proxy } = loadCompiled('proxy.js');
const { mockUsers } = loadCompiled('lib/mock-data.js');

let ipSeq = 0;
function nextIp() {
  ipSeq += 1;
  return `10.10.0.${ipSeq}`;
}

function loginRequest(body, extraHeaders = {}) {
  return new Request('http://localhost/api/auth/login', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': nextIp(),
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  });
}

function adminCookie(pass = TEST_PASSWORD, secret = TEST_SECRET) {
  const oldSecret = process.env.SESSION_SECRET;
  process.env.SESSION_SECRET = secret;
  try {
    return `${SESSION_COOKIE_NAME}=${createSessionToken({
      uid: ADMIN_USER_ID,
      post: 'admin',
      email: ADMIN_EMAIL,
      name: ADMIN_NAME,
    })}`;
  } finally {
    process.env.SESSION_SECRET = oldSecret;
  }
}

test('validation accepts admin email and recognises reserved admin identity', () => {
  assert.equal(isValidEmail('admin@iedctec'), true);
  assert.equal(isValidEmail('ADMIN@IEDCTEC'), true);
  assert.equal(isValidEmail('admin@other'), false);
  assert.equal(isValidEmail(ADMIN_EMAIL), true);
  assert.equal(isValidEmail('student@college.edu'), true);
  assert.equal(isValidEmail('not-an-email'), false);

  assert.equal(isReservedAdminEmail(' ADMIN@IEDCTEC '), true);
  assert.equal(isReservedAdminEmail('admin#iedc@gmail.com'), false);
  assert.equal(isReservedAdminEmail('student@college.edu'), false);
  assert.equal(isReservedAdminName('  admin  '), true);
  assert.equal(isReservedAdminName('Admin'), true);
  assert.equal(isReservedAdminName('Student Name'), false);
  assert.equal(isReservedAdminPost('admin'), true);
  assert.equal(isReservedAdminPost('student'), false);
  assert.equal(AUTH_STUB_ALLOW_MOCK, false);
});

test('admin login sets signed HTTP-only cookie and never exposes password', async () => {
  const res = await loginRoute.POST(
    loginRequest({ email: ' ADMIN@IEDCTEC ', password: TEST_PASSWORD }),
  );
  assert.equal(res.status, 200);
  const bodyText = await res.text();
  assert.ok(!bodyText.includes(TEST_PASSWORD));
  assert.ok(!bodyText.toLowerCase().includes('"password"'));

  const json = JSON.parse(bodyText);
  assert.equal(json.data.user.email, ADMIN_EMAIL);
  assert.equal(json.data.user.name, ADMIN_NAME);
  assert.equal(json.data.user.post, 'admin');
  assert.equal(json.data.user.role, 'admin');

  const setCookie = res.headers.get('set-cookie') || '';
  assert.match(setCookie, new RegExp(`${SESSION_COOKIE_NAME}=`));
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);
  assert.match(setCookie, /Path=\//i);

  const token = setCookie.match(new RegExp(`${SESSION_COOKIE_NAME}=([^;]+)`))?.[1];
  assert.ok(token);
  const session = verifySessionToken(token);
  assert.equal(session?.email, ADMIN_EMAIL);
  assert.equal(session?.post, 'admin');

  const req = new Request('http://localhost/api/me', { headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` } });
  const user = await getCurrentUser(req);
  assert.equal(user?.post, 'admin');
  assert.equal(user?.role, 'admin');
  assert.equal(user?.email, ADMIN_EMAIL);
  const auth = await requirePermission(req, 'users');
  assert.equal(auth.ok, true);

  // Client-supplied role/identity headers cannot authenticate or escalate.
  const spoofed = new Request('http://localhost/api/me', {
    headers: {
      'x-iedc-user-id': ADMIN_USER_ID,
      'x-iedc-post': 'admin',
      'x-iedc-unauthenticated': '1',
    },
  });
  assert.equal(await getCurrentUser(spoofed), null);
});

test('login rejects wrong credentials and reports missing env without leaking password', async () => {
  const badPassword = await loginRoute.POST(
    loginRequest({ email: ADMIN_EMAIL, password: 'wrong-password' }),
  );
  assert.equal(badPassword.status, 401);
  assert.equal((await badPassword.json()).error.code, 'INVALID_CREDENTIALS');
  assert.equal(badPassword.headers.get('set-cookie'), null);

  const badEmail = await loginRoute.POST(
    loginRequest({ email: 'student@college.edu', password: TEST_PASSWORD }),
  );
  assert.equal(badEmail.status, 401);
  assert.equal(badEmail.headers.get('set-cookie'), null);

  const saved = process.env.ADMIN_PASSWORD;
  delete process.env.ADMIN_PASSWORD;
  try {
    const notConfigured = await loginRoute.POST(
      loginRequest({ email: ADMIN_EMAIL, password: TEST_PASSWORD }),
    );
    assert.equal(notConfigured.status, 503);
    assert.deepEqual((await notConfigured.json()).error.details.missing, ['ADMIN_PASSWORD']);
  } finally {
    process.env.ADMIN_PASSWORD = saved;
  }
});

test('login is rate limited per IP', async () => {
  const ip = nextIp();
  let last;
  for (let i = 0; i < 10; i += 1) {
    last = await loginRoute.POST(
      loginRequest(
        { email: ADMIN_EMAIL, password: 'wrong-password' },
        { 'x-forwarded-for': ip },
      ),
    );
    assert.equal(last.status, 401);
  }
  assert.equal(last.headers.get('x-ratelimit-limit'), '10');

  const blocked = await loginRoute.POST(
    loginRequest({ email: ADMIN_EMAIL, password: TEST_PASSWORD }, { 'x-forwarded-for': ip }),
  );
  assert.equal(blocked.status, 429);
  assert.equal((await blocked.json()).error.code, 'RATE_LIMITED');
  assert.equal(blocked.headers.get('x-ratelimit-remaining'), '0');
});

test('session tokens reject tampering, wrong secret and expiry', () => {
  const token = adminCookie();
  const [body, sig] = token.split('.');
  assert.equal(verifySessionToken(`${body}.${sig.slice(0, -1)}X`), null);
  assert.equal(verifySessionToken(`${body}.bad`), null);
  assert.equal(verifySessionToken('not-a-token'), null);

  const saved = process.env.SESSION_SECRET;
  process.env.SESSION_SECRET = 'a-different-secret';
  try {
    assert.equal(verifySessionToken(token), null);
  } finally {
    process.env.SESSION_SECRET = saved;
  }

  const expiredBody = Buffer.from(
    JSON.stringify({
      uid: ADMIN_USER_ID,
      post: 'admin',
      email: ADMIN_EMAIL,
      name: ADMIN_NAME,
      iat: 1,
      exp: 2,
    }),
  ).toString('base64url');
  const { createHmac } = require('node:crypto');
  const expiredSig = createHmac('sha256', TEST_SECRET).update(expiredBody).digest('base64url');
  assert.equal(verifySessionToken(`${expiredBody}.${expiredSig}`), null);
});

test('logout clears the signed session cookie', async () => {
  const res = await logoutRoute.POST();
  assert.equal(res.status, 200);
  const setCookie = res.headers.get('set-cookie') || '';
  assert.match(setCookie, new RegExp(`${SESSION_COOKIE_NAME}=;`));
  assert.match(setCookie, /Max-Age=0/i);
});

test('signup blocks reserved admin email/name/post and issues a student session', async () => {
  const base = { name: 'New Student', email: 'new.student@college.edu', password: 'studentpass' };
  const forbiddenCases = [
    { ...base, email: ADMIN_EMAIL },
    { ...base, name: 'Admin' },
    { ...base, post: 'admin' },
    { ...base, role: 'admin' },
  ];
  for (const body of forbiddenCases) {
    const res = await signupRoute.POST(
      new Request('http://localhost/api/auth/signup', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': nextIp() },
        body: JSON.stringify(body),
      }),
    );
    assert.equal(res.status, 403, `${JSON.stringify(body)} should be rejected`);
    assert.equal((await res.json()).error.code, 'RESERVED_ADMIN_IDENTITY');
  }

  const ok = await signupRoute.POST(
    new Request('http://localhost/api/auth/signup', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': nextIp() },
      body: JSON.stringify(base),
    }),
  );
  assert.equal(ok.status, 200);
  const json = await ok.json();
  assert.equal(json.data.user.post, 'student');
  assert.equal(json.data.user.role, 'student');
  assert.ok(!JSON.stringify(json).includes('studentpass'));
  const setCookie = ok.headers.get('set-cookie') || '';
  assert.match(setCookie, /HttpOnly/i);

  const cookie = setCookie.match(new RegExp(`${SESSION_COOKIE_NAME}=([^;]+)`))?.[1];
  const req = new Request('http://localhost/api/me', { headers: { cookie: `${SESSION_COOKIE_NAME}=${cookie}` } });
  const user = await getCurrentUser(req);
  assert.equal(user?.email, base.email);
  assert.equal(user?.post, 'student');
  const auth = await requirePermission(req, 'users');
  assert.equal(auth.ok, false);
  assert.equal(auth.response.status, 403);
});

test('proxy blocks signed-out /admin but allows any signed-in session through (API/page guards are authoritative)', async () => {
  const signedOut = proxy(new NextRequest('http://localhost/admin'));
  assert.equal(signedOut.status, 307);
  assert.match(signedOut.headers.get('location') || '', /\/login\?next=%2Fadmin/);

  const studentToken = createSessionToken({
    uid: mockUsers[0].id,
    post: 'student',
    email: mockUsers[0].email,
    name: mockUsers[0].name,
  });
  const studentDenied = proxy(
    new NextRequest('http://localhost/admin/users', {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${studentToken}` },
    }),
  );
  // Proxy gates on signed-in session only; page/API guards enforce roles.
  assert.equal(studentDenied.status, 200);
  assert.equal(studentDenied.headers.get('location'), null);

  const allowed = proxy(
    new NextRequest('http://localhost/admin', { headers: { cookie: adminCookie() } }),
  );
  assert.equal(allowed.status, 200);
});
