import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCompiled } from '../games/test-utils.mjs';

const rules = loadCompiled('lib/content-rules.js');

test('active/confirmed/attended registration helpers distinguish legacy and cancelled rows', () => {
  assert.equal(rules.isActiveRegistrationStatus('registered'), true);
  assert.equal(rules.isActiveRegistrationStatus('confirmed'), true);
  assert.equal(rules.isActiveRegistrationStatus('pending_payment'), true);
  assert.equal(rules.isActiveRegistrationStatus('cancelled'), false);
  assert.equal(rules.isActiveRegistrationStatus(undefined), false);

  assert.equal(rules.isConfirmedRegistration({ status: 'registered' }), true);
  assert.equal(rules.isConfirmedRegistration({ status: 'confirmed' }), true);
  assert.equal(rules.isConfirmedRegistration({ status: 'pending_payment' }), false);
  assert.equal(rules.isConfirmedRegistration({ status: 'cancelled' }), false);

  const mine = [{ status: 'registered' }, { status: 'confirmed' }, { status: 'pending_payment' }, { status: 'cancelled' }];
  assert.equal(rules.countMyActiveRegistrations(mine), 2);
  assert.equal(rules.isAttendedRegistration({ status: 'confirmed', attendance: 'present' }), true);
  assert.equal(rules.isAttendedRegistration({ status: 'pending_payment', attendance: 'present' }), false);
  assert.equal(rules.isAttendedRegistration({ status: 'confirmed', attendance: 'absent' }), false);
});

test('summarizeRegistrations counts statuses and remaining capacity', () => {
  const summary = rules.summarizeRegistrations(
    [{ status: 'registered' }, { status: 'confirmed' }, { status: 'pending_payment' }, { status: 'cancelled' }, { status: 'registered' }],
    4,
  );
  assert.deepEqual(summary, { total: 5, confirmed: 3, cancelled: 1, pendingPayment: 1, capacityLeft: 1 });
  assert.equal(rules.summarizeRegistrations([], 0).capacityLeft, null);
  assert.equal(rules.summarizeRegistrations([{ status: 'confirmed' }], 1).capacityLeft, 0);
});

test('certificate eligibility requires confirmed + present + no existing certificate', () => {
  const eligible = rules.evaluateCertificateCandidate({ status: 'registered', attendance: 'present' });
  assert.equal(eligible.state, 'eligible');
  assert.equal(eligible.eligible, true);
  assert.equal(eligible.reason, null);

  const cancelled = rules.evaluateCertificateCandidate({ status: 'cancelled', attendance: 'present' });
  assert.equal(cancelled.state, 'ineligible');
  assert.match(cancelled.reason, /cancelled/i);

  const pendingPayment = rules.evaluateCertificateCandidate({ status: 'pending_payment', attendance: 'present' });
  assert.equal(pendingPayment.state, 'ineligible');
  assert.match(pendingPayment.reason, /payment/i);

  const pendingAttendance = rules.evaluateCertificateCandidate({ status: 'confirmed', attendance: 'pending' });
  assert.equal(pendingAttendance.eligible, false);
  assert.match(pendingAttendance.reason, /attendance/i);

  const absent = rules.evaluateCertificateCandidate({ status: 'confirmed', attendance: 'absent' });
  assert.equal(absent.eligible, false);
  assert.match(absent.reason, /absent/i);

  const issued = rules.evaluateCertificateCandidate(
    { status: 'confirmed', attendance: 'present' },
    { id: 'cert_1', status: 'available' },
  );
  assert.equal(issued.state, 'issued');
  assert.equal(issued.eligible, false);
  assert.equal(issued.certificateId, 'cert_1');
});

test('last faculty coordinator guard only blocks demotion of the final faculty member', () => {
  const users = [
    { id: 'u1', post: 'faculty_coordinator' },
    { id: 'u2', post: 'student_lead' },
  ];
  assert.equal(rules.wouldRemoveLastFacultyCoordinator(users, 'u1', 'student'), true);
  assert.equal(rules.wouldRemoveLastFacultyCoordinator(users, 'u1', 'student_lead'), true);
  assert.equal(rules.wouldRemoveLastFacultyCoordinator(users, 'u1', 'faculty_coordinator'), false);
  assert.equal(rules.wouldRemoveLastFacultyCoordinator(users, 'u2', 'student'), false);
  assert.equal(rules.wouldRemoveLastFacultyCoordinator(users, 'missing', 'student'), false);

  const twoFaculty = [...users, { id: 'u3', post: 'faculty_coordinator' }];
  assert.equal(rules.wouldRemoveLastFacultyCoordinator(twoFaculty, 'u1', 'student'), false);
});

test('event capacity and registration-closed reasons are explicit', () => {
  const now = Date.parse('2026-12-19T12:00:00+05:30');
  const base = {
    registrationOpen: true,
    registrationDeadline: '2026-12-20T12:00:00+05:30',
    date: '2026-12-21T12:00:00+05:30',
    startAt: '2026-12-21T12:00:00+05:30',
    capacity: 2,
    registeredCount: 1,
  };
  assert.equal(rules.isEventFull({ capacity: 2, registeredCount: 2 }), true);
  assert.equal(rules.isEventFull({ capacity: 2, registeredCount: 1 }), false);
  assert.equal(rules.isEventFull({ registeredCount: 10 }), false);

  assert.equal(rules.getRegistrationClosedReason(base, now), null);
  assert.match(rules.getRegistrationClosedReason({ ...base, registrationOpen: false }, now), /closed/i);
  assert.match(rules.getRegistrationClosedReason({ ...base, registrationDeadline: '2026-12-18T12:00:00+05:30' }, now), /deadline/i);
  assert.match(rules.getRegistrationClosedReason({ ...base, registeredCount: 2 }, now), /full/i);
  assert.match(
    rules.getRegistrationClosedReason({ ...base, registrationDeadline: undefined, date: '2026-12-18T12:00:00+05:30' }, now),
    /deadline/i,
  );
  assert.equal(
    rules.getRegistrationClosedReason({ ...base, registrationDeadline: undefined, date: undefined, startAt: undefined }, now),
    null,
  );

  assert.equal(rules.isAttendanceStatus('present'), true);
  assert.equal(rules.isAttendanceStatus('absent'), true);
  assert.equal(rules.isAttendanceStatus('pending'), true);
  assert.equal(rules.isAttendanceStatus('late'), false);
});
