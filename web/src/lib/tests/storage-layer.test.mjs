import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadCompiled } from '../games/test-utils.mjs';

const {
  ServiceConfigError,
  resolveDataStoreConfig,
  resolveFileStorageConfig,
} = loadCompiled('lib/server/service-config.js');
const { toPublicUser } = loadCompiled('lib/server/data-store.js');
const { createLocalDataStore } = loadCompiled('lib/server/local-data-store.js');
const { createLocalFileStorage } = loadCompiled('lib/server/local-file-storage.js');
const { createSupabaseDataStore } = loadCompiled('lib/server/supabase-data-store.js');
const { createGoogleDriveFileStorage } = loadCompiled('lib/server/gdrive-file-storage.js');
const { getDataStore, getFileStorage, resetStorageForTests } = loadCompiled('lib/server/storage.js');
const { isSafeFileId, sanitizeFilename } = loadCompiled('lib/server/file-storage.js');

function withEnv(vars, fn) {
  const keys = Object.keys(vars);
  const saved = {};
  for (const k of keys) {
    saved[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k];
    else process.env[k] = vars[k];
  }
  resetStorageForTests();
  const restore = () => {
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    resetStorageForTests();
  };
  try {
    const out = fn();
    if (out && typeof out.then === 'function') {
      return out.finally(restore);
    }
    restore();
    return out;
  } catch (err) {
    restore();
    throw err;
  }
}

test('service config selects local when blank, remote when complete, and errors when partial', () => {
  withEnv(
    {
      SUPABASE_URL: undefined,
      SUPABASE_SECRET_KEY: undefined,
      GOOGLE_CLIENT_ID: undefined,
      GOOGLE_CLIENT_SECRET: undefined,
      GOOGLE_REFRESH_TOKEN: undefined,
      GOOGLE_DRIVE_FOLDER_ID: undefined,
    },
    () => {
      assert.equal(resolveDataStoreConfig().kind, 'local');
      assert.equal(resolveFileStorageConfig().kind, 'local');
      assert.equal(getDataStore().kind, 'local');
      assert.equal(getFileStorage().kind, 'local');
    },
  );

  withEnv(
    {
      SUPABASE_URL: 'https://demo.supabase.co/',
      SUPABASE_SECRET_KEY: 'sb_secret_test_123',
      GOOGLE_CLIENT_ID: 'cid',
      GOOGLE_CLIENT_SECRET: 'csec',
      GOOGLE_REFRESH_TOKEN: 'rtok',
      GOOGLE_DRIVE_FOLDER_ID: 'folder123',
    },
    () => {
      const ds = resolveDataStoreConfig();
      assert.equal(ds.kind, 'supabase');
      assert.equal(ds.url, 'https://demo.supabase.co');
      assert.equal(getDataStore().kind, 'supabase');

      const fsCfg = resolveFileStorageConfig();
      assert.equal(fsCfg.kind, 'gdrive');
      assert.equal(fsCfg.folderId, 'folder123');
      assert.equal(getFileStorage().kind, 'gdrive');
    },
  );

  withEnv({ SUPABASE_URL: 'https://demo.supabase.co', SUPABASE_SECRET_KEY: '' }, () => {
    assert.throws(
      () => resolveDataStoreConfig(),
      (err) =>
        err instanceof ServiceConfigError &&
        err.service === 'supabase' &&
        err.missing.includes('SUPABASE_SECRET_KEY') &&
        err.present.includes('SUPABASE_URL'),
    );
  });

  withEnv(
    {
      GOOGLE_CLIENT_ID: 'cid',
      GOOGLE_CLIENT_SECRET: 'csec',
      GOOGLE_REFRESH_TOKEN: '',
      GOOGLE_DRIVE_FOLDER_ID: '',
    },
    () => {
      assert.throws(
        () => resolveFileStorageConfig(),
        (err) =>
          err instanceof ServiceConfigError &&
          err.service === 'gdrive' &&
          err.missing.length === 2 &&
          err.missing.includes('GOOGLE_REFRESH_TOKEN') &&
          err.missing.includes('GOOGLE_DRIVE_FOLDER_ID'),
      );
    },
  );

  withEnv(
    { SUPABASE_URL: 'not-a-url', SUPABASE_SECRET_KEY: 'sb_secret_test' },
    () => {
      assert.throws(() => resolveDataStoreConfig(), /valid http/);
    },
  );
});

test('local data and file storage fail closed when NODE_ENV=production', () => {
  withEnv(
    {
      NODE_ENV: 'production',
      SUPABASE_URL: undefined,
      SUPABASE_SECRET_KEY: undefined,
      GOOGLE_CLIENT_ID: undefined,
      GOOGLE_CLIENT_SECRET: undefined,
      GOOGLE_REFRESH_TOKEN: undefined,
      GOOGLE_DRIVE_FOLDER_ID: undefined,
    },
    () => {
      assert.throws(() => resolveDataStoreConfig(), /disabled when NODE_ENV=production/);
      assert.throws(() => resolveFileStorageConfig(), /disabled when NODE_ENV=production/);
      assert.throws(() => getDataStore(), /disabled when NODE_ENV=production/);
      assert.throws(() => getFileStorage(), /disabled when NODE_ENV=production/);
      assert.throws(() => createLocalDataStore({ seed: false }), /disabled when NODE_ENV=production/);
      assert.throws(() => createLocalFileStorage(), /disabled when NODE_ENV=production/);
    },
  );

  // Partial remote config still throws ServiceConfigError in production.
  withEnv(
    { NODE_ENV: 'production', SUPABASE_URL: 'https://demo.supabase.co', SUPABASE_SECRET_KEY: '' },
    () => {
      assert.throws(() => resolveDataStoreConfig(), (err) => err instanceof ServiceConfigError);
    },
  );

  // Complete remote configs continue to work in production.
  withEnv(
    {
      NODE_ENV: 'production',
      SUPABASE_URL: 'https://demo.supabase.co',
      SUPABASE_SECRET_KEY: 'sb_secret_test_123',
      GOOGLE_CLIENT_ID: 'cid',
      GOOGLE_CLIENT_SECRET: 'csec',
      GOOGLE_REFRESH_TOKEN: 'rtok',
      GOOGLE_DRIVE_FOLDER_ID: 'folder123',
    },
    () => {
      assert.equal(resolveDataStoreConfig().kind, 'supabase');
      assert.equal(resolveFileStorageConfig().kind, 'gdrive');
    },
  );
});

test('LocalDataStore persists all entities across restarts and strips passwordHash', async () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'iedc-ds-'));
  const filePath = path.join(tmpDir, 'store.json');
  try {
    const store1 = createLocalDataStore({ filePath, seed: false });
    const health = await store1.healthcheck();
    assert.equal(health.ok, true);
    assert.equal(health.kind, 'local');

    const user = await store1.users.create({
      id: 'u_1',
      name: 'Alice',
      email: 'ALICE@College.EDU',
      role: 'student',
      post: 'student',
      passwordHash: 'scrypt:salt:hash',
      emailVerifiedAt: null,
      createdAt: '2026-12-01T00:00:00.000Z',
    });
    assert.equal(user.email, 'alice@college.edu');
    const pub = toPublicUser(user);
    assert.equal('passwordHash' in pub, false);
    assert.equal('emailVerifiedAt' in pub, false);

    await store1.sessions.create({
      id: 'sess_1',
      userId: 'u_1',
      tokenHash: 'hash_sess',
      expiresAt: '2027-01-01T00:00:00.000Z',
      createdAt: '2026-12-01T00:00:00.000Z',
    });
    await store1.authTokens.create({
      id: 'tok_1',
      userId: 'u_1',
      purpose: 'email_verify',
      tokenHash: 'hash_tok',
      expiresAt: '2027-01-01T00:00:00.000Z',
      createdAt: '2026-12-01T00:00:00.000Z',
    });
    await store1.notices.create({
      id: 'n_1',
      title: 'Welcome',
      body: 'Hello IEDC',
      pinned: true,
      createdAt: '2026-12-01T00:00:00.000Z',
    });
    const imp1 = await store1.importantNotices.upsert({ message: 'First', active: true });
    const imp2 = await store1.importantNotices.upsert({ message: 'Second', active: true });
    assert.equal((await store1.importantNotices.getActive())?.id, imp2.id);
    const impList = await store1.importantNotices.list();
    assert.equal(impList.find((x) => x.id === imp1.id)?.active, false);

    await store1.events.create({
      id: 'e_1',
      title: 'Build Day',
      description: 'Desc',
      date: '2027-01-10T10:00:00.000Z',
      venue: 'Lab',
      registrationOpen: true,
    });
    await store1.registrations.create({
      id: 'r_1',
      eventId: 'e_1',
      studentId: 'u_1',
      name: 'Alice',
      email: 'alice@college.edu',
      phone: '9000000001',
      rollNo: 'R1',
      department: 'CSE',
      year: '3',
      status: 'confirmed',
      attendance: 'present',
      registeredAt: '2026-12-02T00:00:00.000Z',
    });
    await store1.certificates.create({
      id: 'c_1',
      eventId: 'e_1',
      studentId: 'u_1',
      eventTitle: 'Build Day',
      studentName: 'Alice',
      status: 'available',
    });
    await store1.contacts.create({ id: 'ct_1', name: 'Lead', role: 'Lead', group: 'team' });
    await store1.btechResources.create({
      id: 'b_1',
      category: 'syllabus',
      title: 'S6 Syllabus',
      updatedAt: '2026-12-01T00:00:00.000Z',
    });
    await store1.ideas.create({
      id: 'i_1',
      title: 'Idea',
      description: 'A great campus idea',
      status: 'new',
      createdBy: 'u_1',
      createdAt: '2026-12-01T00:00:00.000Z',
    });
    await store1.quoteOverride.set({ text: 'Ship it.', attribution: 'IEDC' });

    const firstSend = await store1.reminderSends.recordSent({
      eventId: 'e_1',
      userId: 'u_1',
      reminderKey: '1d',
    });
    const dupSend = await store1.reminderSends.recordSent({
      eventId: 'e_1',
      userId: 'u_1',
      reminderKey: '1d',
    });
    assert.equal(firstSend.created, true);
    assert.equal(dupSend.created, false);

    await store1.auditLog.append({
      id: 'a_1',
      type: 'event',
      action: 'create_event',
      summary: 'Created Build Day',
      createdAt: '2026-12-01T00:00:00.000Z',
    });
    await store1.games.setConfig('tech-quiz', false);
    await store1.games.addScore({
      id: 's_1',
      userId: 'u_1',
      gameId: 'tech-quiz',
      mode: null,
      size: null,
      score: 90,
      timeMs: null,
      won: true,
      moves: null,
      attempts: null,
      level: null,
      dailyDateKey: null,
      createdAt: '2026-12-01T00:00:00.000Z',
    });
    await store1.games.upsertStats({
      userId: 'u_1',
      gameId: 'tech-quiz',
      played: 1,
      wins: 1,
      bestScore: 90,
      bestTimeMs: null,
      currentStreak: 1,
      bestStreak: 1,
      lastPlayedDate: '2026-12-01',
      lastWinDate: '2026-12-01',
      updatedAt: '2026-12-01T00:00:00.000Z',
    });

    // Simulate server restart: brand new instance reads the same store.json.
    const store2 = createLocalDataStore({ filePath, seed: false });
    assert.equal((await store2.users.getByEmail('alice@college.edu'))?.id, 'u_1');
    assert.equal((await store2.sessions.getByTokenHash('hash_sess'))?.userId, 'u_1');
    assert.equal((await store2.authTokens.getByTokenHash('hash_tok'))?.purpose, 'email_verify');
    assert.equal((await store2.notices.list()).length, 1);
    assert.equal((await store2.importantNotices.getActive())?.message, 'Second');
    assert.equal((await store2.events.list()).length, 1);
    assert.equal((await store2.registrations.listByEvent('e_1')).length, 1);
    assert.equal((await store2.certificates.findByEventAndStudent('e_1', 'u_1'))?.id, 'c_1');
    assert.equal((await store2.contacts.list()).length, 1);
    assert.equal((await store2.btechResources.list()).length, 1);
    assert.equal((await store2.ideas.listByCreator('u_1')).length, 1);
    assert.equal((await store2.quoteOverride.get())?.text, 'Ship it.');
    assert.equal(await store2.reminderSends.hasSent('e_1', 'u_1', '1d'), true);
    assert.equal((await store2.auditLog.list({ type: 'event' })).length, 1);
    assert.equal((await store2.games.getConfig('tech-quiz'))?.enabled, false);
    assert.equal((await store2.games.listScores('tech-quiz')).length, 1);
    assert.equal((await store2.games.getStats('u_1', 'tech-quiz'))?.bestScore, 90);
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('LocalFileStorage persists uploads across restarts and blocks path traversal', async () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'iedc-files-'));
  try {
    assert.equal(isSafeFileId('../secret'), false);
    assert.equal(isSafeFileId('a/b.png'), false);
    assert.equal(isSafeFileId('abc_123.png'), true);
    assert.equal(sanitizeFilename('../../evil name?.pdf'), 'evil_name_.pdf');

    const fs1 = createLocalFileStorage(tmpDir);
    const saved = await fs1.put({
      buffer: Buffer.from('hello iedc'),
      filename: 'notes.txt',
      contentType: 'text/plain',
      folder: 'btech',
    });
    assert.equal(saved.provider, 'local');
    assert.equal(saved.folder, 'btech');
    assert.match(saved.url, /^\/api\/files\//);

    // Simulate server restart.
    const fs2 = createLocalFileStorage(tmpDir);
    const loaded = await fs2.get(saved.id);
    assert.ok(loaded);
    assert.equal(loaded.buffer.toString('utf8'), 'hello iedc');
    assert.equal(loaded.meta.name, 'notes.txt');
    assert.equal((await fs2.list('btech')).length, 1);
    assert.equal((await fs2.list('other')).length, 0);
    assert.equal(await fs2.get('../meta.json'), null);
    assert.equal(await fs2.delete('../meta.json'), false);
    assert.equal(await fs2.delete(saved.id), true);
    assert.equal(await fs2.get(saved.id), null);
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('SupabaseDataStore uses secret key headers, maps rows, dedupes reminders, and redacts errors', async () => {
  const origFetch = globalThis.fetch;
  const calls = [];
  const SECRET = 'sb_secret_very_sensitive_key';

  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET', headers: init.headers || {}, body: init.body });
    const u = String(url);
    if (u.includes('reminder_sends?on_conflict=')) {
      return new Response('[]', { status: 201 });
    }
    if (u.includes('reminder_sends?select=*')) {
      return new Response(
        JSON.stringify([{ event_id: 'e1', user_id: 'u1', reminder_key: '1d', sent_at: '2026-12-01T00:00:00Z' }]),
        { status: 200 },
      );
    }
    if (u.includes('users?select=*')) {
      return new Response(
        JSON.stringify([
          {
            id: 'u1',
            name: 'Bob',
            email: 'bob@college.edu',
            role: 'student',
            post: 'student',
            password_hash: 'h1',
            email_verified_at: null,
            created_at: '2026-12-01T00:00:00Z',
          },
        ]),
        { status: 200 },
      );
    }
    if (u.includes('notices?select=*')) {
      return new Response(JSON.stringify({ message: `bad key ${SECRET}` }), { status: 401 });
    }
    return new Response('[]', { status: 200 });
  };

  try {
    const store = createSupabaseDataStore({
      kind: 'supabase',
      url: 'https://demo.supabase.co',
      secretKey: SECRET,
    });

    const user = await store.users.getByEmail('BOB@college.edu');
    assert.equal(user?.id, 'u1');
    assert.equal(user?.passwordHash, 'h1');
    assert.equal(calls[0].headers.apikey, SECRET);
    assert.equal(calls[0].headers.Authorization, undefined);

    const dup = await store.reminderSends.recordSent({ eventId: 'e1', userId: 'u1', reminderKey: '1d' });
    assert.equal(dup.created, false);
    assert.equal(dup.record.reminderKey, '1d');

    await assert.rejects(
      () => store.notices.list(),
      (err) => err.message.includes('[REDACTED]') && !err.message.includes(SECRET),
    );
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('GoogleDriveFileStorage refreshes OAuth token once, uploads multipart, and redacts secrets', async () => {
  const origFetch = globalThis.fetch;
  const calls = [];
  const CSEC = 'super-secret-client';
  const RTOK = 'super-secret-refresh';

  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET', headers: init.headers || {}, body: init.body });
    const u = String(url);
    if (u === 'https://oauth2.googleapis.com/token') {
      return new Response(JSON.stringify({ access_token: 'tok_abc', expires_in: 3600 }), { status: 200 });
    }
    if (u.includes('/upload/drive/v3/files')) {
      return new Response(
        JSON.stringify({
          id: 'drive_file_1',
          name: 'poster.png',
          mimeType: 'image/png',
          size: '5',
          createdTime: '2026-12-01T00:00:00Z',
          appProperties: { iedcFolder: 'events' },
        }),
        { status: 200 },
      );
    }
    if (u.includes('?fields=id,name,mimeType')) {
      return new Response(
        JSON.stringify({ id: 'drive_file_1', name: 'poster.png', mimeType: 'image/png', size: '5' }),
        { status: 200 },
      );
    }
    if (u.includes('?alt=media')) {
      return new Response(Buffer.from('hello'), { status: 200 });
    }
    if (u.includes('?q=')) {
      return new Response(
        JSON.stringify({ files: [{ id: 'drive_file_1', name: 'poster.png', mimeType: 'image/png', size: '5' }] }),
        { status: 200 },
      );
    }
    if (init.method === 'DELETE') {
      return new Response(null, { status: 204 });
    }
    return new Response(JSON.stringify({ error: `leak ${CSEC} ${RTOK}` }), { status: 500 });
  };

  try {
    const drive = createGoogleDriveFileStorage({
      kind: 'gdrive',
      clientId: 'cid',
      clientSecret: CSEC,
      refreshToken: RTOK,
      folderId: 'folder_xyz',
    });

    const uploaded = await drive.put({
      buffer: Buffer.from('hello'),
      filename: 'poster.png',
      contentType: 'image/png',
      folder: 'events',
    });
    assert.equal(uploaded.id, 'drive_file_1');
    assert.equal(uploaded.provider, 'gdrive');
    assert.equal(uploaded.folder, 'events');
    assert.equal(uploaded.url, '/api/files/drive_file_1');

    const downloaded = await drive.get('drive_file_1');
    assert.equal(downloaded?.buffer.toString('utf8'), 'hello');

    const listed = await drive.list('events');
    assert.equal(listed.length, 1);

    assert.equal(await drive.delete('drive_file_1'), true);

    const tokenCalls = calls.filter((c) => c.url === 'https://oauth2.googleapis.com/token');
    assert.equal(tokenCalls.length, 1);

    const health = await drive.healthcheck();
    assert.equal(health.ok, false);
    assert.ok(health.details.includes('[REDACTED]'));
    assert.ok(!health.details.includes(CSEC));
    assert.ok(!health.details.includes(RTOK));
  } finally {
    globalThis.fetch = origFetch;
  }
});
