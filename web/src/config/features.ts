/**
 * Launch-readiness feature flags. Unfinished backend-dependent features are
 * OFF by default; only account deletion (mock-backed) is on.
 *
 * How to flip a flag: set the matching NEXT_PUBLIC_FEATURE_* variable to "true"
 * in web/.env.local (or your deployment env). See web/.env.example.
 * NEXT_PUBLIC_ variables are inlined at build time, so rebuild/restart after
 * changing them. Documented in docs/SITE_GUIDE.md and docs/SETUP.md.
 */
export type FeatureFlags = {
  /** Web push permission UI and push subscription prompts. */
  pushNotifications: boolean;
  /** Paid events (fee fields, payment-pending messaging). */
  paidEvents: boolean;
  /** In-app notification preferences/UI. */
  inAppNotifications: boolean;
  /** Account deletion flow in Settings + DELETE /api/me. */
  accountDeletion: boolean;
  /** Reserved for email sending features (not implemented). */
  emailFeatures: boolean;
};

export const FEATURE_DEFAULTS: FeatureFlags = {
  pushNotifications: false,
  paidEvents: false,
  inAppNotifications: false,
  accountDeletion: true,
  emailFeatures: false,
};

/** Parses a NEXT_PUBLIC_FEATURE_* env value; falls back to the provided default. */
export function parseFeatureFlag(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw === null || raw.trim() === "") return fallback;
  const v = raw.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(v)) return true;
  if (["0", "false", "no", "off"].includes(v)) return false;
  return fallback;
}

/** Static env access is required for Next.js client-side inlining. */
export const features: FeatureFlags = {
  pushNotifications: parseFeatureFlag(process.env.NEXT_PUBLIC_FEATURE_PUSH_NOTIFICATIONS, FEATURE_DEFAULTS.pushNotifications),
  paidEvents: parseFeatureFlag(process.env.NEXT_PUBLIC_FEATURE_PAID_EVENTS, FEATURE_DEFAULTS.paidEvents),
  inAppNotifications: parseFeatureFlag(process.env.NEXT_PUBLIC_FEATURE_IN_APP_NOTIFICATIONS, FEATURE_DEFAULTS.inAppNotifications),
  accountDeletion: parseFeatureFlag(process.env.NEXT_PUBLIC_FEATURE_ACCOUNT_DELETION, FEATURE_DEFAULTS.accountDeletion),
  emailFeatures: parseFeatureFlag(process.env.NEXT_PUBLIC_FEATURE_EMAIL_FEATURES, FEATURE_DEFAULTS.emailFeatures),
};

/** Pure helpers used by UI/tests so flag behavior can be verified without env reloads. */
export function isNotificationsUiEnabled(flags: Pick<FeatureFlags, "pushNotifications" | "inAppNotifications">): boolean {
  return flags.pushNotifications || flags.inAppNotifications;
}
export function isPushUiEnabled(flags: Pick<FeatureFlags, "pushNotifications">): boolean {
  return flags.pushNotifications;
}
export function isPaidEventsUiEnabled(flags: Pick<FeatureFlags, "paidEvents">): boolean {
  return flags.paidEvents;
}
export function isAccountDeletionEnabled(flags: Pick<FeatureFlags, "accountDeletion">): boolean {
  return flags.accountDeletion;
}
export function isEmailFeaturesEnabled(flags: Pick<FeatureFlags, "emailFeatures">): boolean {
  return flags.emailFeatures;
}

export const FEATURE_FLAG_ENV_VARS: Record<keyof FeatureFlags, string> = {
  pushNotifications: "NEXT_PUBLIC_FEATURE_PUSH_NOTIFICATIONS",
  paidEvents: "NEXT_PUBLIC_FEATURE_PAID_EVENTS",
  inAppNotifications: "NEXT_PUBLIC_FEATURE_IN_APP_NOTIFICATIONS",
  accountDeletion: "NEXT_PUBLIC_FEATURE_ACCOUNT_DELETION",
  emailFeatures: "NEXT_PUBLIC_FEATURE_EMAIL_FEATURES",
};
