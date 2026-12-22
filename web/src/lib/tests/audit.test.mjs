import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCompiled } from '../games/test-utils.mjs';

const audit = loadCompiled('lib/audit-store.js');

test('recordAudit stores actor, target, meta and returns the created entry', () => {
  audit.clearAuditForTests();
  const entry = audit.recordAudit({
    actor: { id: 'stu_001', name: 'Student Name' },
    type: 'event',
    action: 'create_event',
    summary: 'Created event "Demo"',
    targetId: 'evt_1',
    targetType: 'event',
    meta: { capacity: 10 },
    at: '2026-12-19T10:00:00.000Z',
  });
  assert.equal(entry.type, 'event');
  assert.equal(entry.actorId, 'stu_001');
  assert.equal(entry.actorName, 'Student Name');
  assert.equal(entry.targetId, 'evt_1');
  assert.deepEqual(entry.meta, { capacity: 10 });
  assert.equal(entry.createdAt, '2026-12-19T10:00:00.000Z');
  assert.match(entry.id, /^audit_/);
});

test('listAuditEntries returns newest first, filters by type, and applies limits', () => {
  audit.clearAuditForTests();
  audit.recordAudit({ type: 'notice', action: 'a', summary: 'older notice', at: '2026-12-19T09:00:00.000Z' });
  audit.recordAudit({ type: 'event', action: 'b', summary: 'middle event', at: '2026-12-19T10:00:00.000Z' });
  audit.recordAudit({ type: 'notice', action: 'c', summary: 'newer notice', at: '2026-12-19T11:00:00.000Z' });

  const all = audit.listAuditEntries();
  assert.deepEqual(all.map((e) => e.summary), ['newer notice', 'middle event', 'older notice']);

  const notices = audit.listAuditEntries({ type: 'notice' });
  assert.deepEqual(notices.map((e) => e.summary), ['newer notice', 'older notice']);

  const limited = audit.listAuditEntries({ limit: 1 });
  assert.equal(limited.length, 1);
  assert.equal(limited[0].summary, 'newer notice');

  // Invalid limits fall back to the default rather than throwing.
  assert.equal(audit.listAuditEntries({ limit: -5 }).length, 3);
  assert.equal(audit.listAuditEntries({ limit: 0 }).length, 3);
});

test('listAuditTypes returns sorted unique types and auditTypeOfFilter validates filters', () => {
  audit.clearAuditForTests();
  audit.recordAudit({ type: 'notice', action: 'a', summary: 'n', at: '2026-12-19T09:00:00.000Z' });
  audit.recordAudit({ type: 'event', action: 'b', summary: 'e', at: '2026-12-19T10:00:00.000Z' });
  audit.recordAudit({ type: 'notice', action: 'c', summary: 'n2', at: '2026-12-19T11:00:00.000Z' });

  assert.deepEqual(audit.listAuditTypes(), ['event', 'notice']);
  for (const type of ['notice', 'event', 'registration', 'attendance', 'certificate', 'contact', 'btech', 'user', 'idea', 'game', 'important_notice', 'quote', 'account']) {
    assert.equal(audit.auditTypeOfFilter(type), true, `${type} should be accepted`);
  }
  assert.equal(audit.auditTypeOfFilter('bogus'), false);
  assert.equal(audit.auditTypeOfFilter(''), false);
});
