import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCompiled } from '../games/test-utils.mjs';

const flags = loadCompiled('config/features.js');

test('feature defaults keep backend-dependent flags off and account deletion on', () => {
  assert.deepEqual(flags.FEATURE_DEFAULTS, {
    pushNotifications: false,
    paidEvents: false,
    inAppNotifications: false,
    accountDeletion: true,
    emailFeatures: false,
  });
});

test('parseFeatureFlag accepts true/false variants and falls back for empty/unknown values', () => {
  for (const raw of ['true', 'TRUE', '1', 'yes', 'on', ' true ']) {
    assert.equal(flags.parseFeatureFlag(raw, false), true, `expected true for ${JSON.stringify(raw)}`);
  }
  for (const raw of ['false', 'FALSE', '0', 'no', 'off', ' false ']) {
    assert.equal(flags.parseFeatureFlag(raw, true), false, `expected false for ${JSON.stringify(raw)}`);
  }
  for (const raw of [undefined, '', '   ', 'maybe']) {
    assert.equal(flags.parseFeatureFlag(raw, false), false);
    assert.equal(flags.parseFeatureFlag(raw, true), true);
  }
});

test('feature UI gate helpers reflect each flag', () => {
  const base = flags.FEATURE_DEFAULTS;
  assert.equal(flags.isNotificationsUiEnabled(base), false);
  assert.equal(flags.isNotificationsUiEnabled({ ...base, inAppNotifications: true }), true);
  assert.equal(flags.isNotificationsUiEnabled({ ...base, pushNotifications: true }), true);
  assert.equal(flags.isPushUiEnabled(base), false);
  assert.equal(flags.isPushUiEnabled({ ...base, pushNotifications: true }), true);
  assert.equal(flags.isPaidEventsUiEnabled(base), false);
  assert.equal(flags.isPaidEventsUiEnabled({ ...base, paidEvents: true }), true);
  assert.equal(flags.isAccountDeletionEnabled(base), true);
  assert.equal(flags.isAccountDeletionEnabled({ ...base, accountDeletion: false }), false);
  assert.equal(flags.isEmailFeaturesEnabled(base), false);
  assert.equal(flags.isEmailFeaturesEnabled({ ...base, emailFeatures: true }), true);
});

test('every feature flag has a documented NEXT_PUBLIC env variable name', () => {
  assert.deepEqual(Object.keys(flags.FEATURE_FLAG_ENV_VARS).sort(), Object.keys(flags.FEATURE_DEFAULTS).sort());
  for (const name of Object.values(flags.FEATURE_FLAG_ENV_VARS)) {
    assert.match(name, /^NEXT_PUBLIC_FEATURE_[A-Z_]+$/);
  }
});
