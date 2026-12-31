/**
 * Server environment configuration.
 * Centralizes env reads/validation for backend modules.
 *
 * Keep this server-only (do not import from client components).
 */

function read(name: string): string | undefined {
  const v = process.env[name];
  if (typeof v !== "string") return undefined;
  const trimmed = v.trim();
  return trimmed ? trimmed : undefined;
}

function readBool(name: string, defaultValue: boolean): boolean {
  const raw = read(name);
  if (raw === undefined) return defaultValue;
  const v = raw.toLowerCase();
  if (["1", "true", "yes", "on"].includes(v)) return true;
  if (["0", "false", "no", "off"].includes(v)) return false;
  return defaultValue;
}

function readInt(name: string, defaultValue: number): number {
  const raw = read(name);
  if (!raw) return defaultValue;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.floor(n) : defaultValue;
}

export const serverEnv = {
  nodeEnv: read("NODE_ENV") ?? "development",
  isProduction: (read("NODE_ENV") ?? "development") === "production",

  // Database (Postgres/Supabase Postgres)
  databaseUrl: read("DATABASE_URL"),
  databaseSsl: readBool("DATABASE_SSL", false),

  // Auth/session
  sessionSecret: read("SESSION_SECRET") || read("AUTH_SECRET"),
  authSecret: read("AUTH_SECRET") || read("SESSION_SECRET"),
  sessionCookieName: read("SESSION_COOKIE_NAME") ?? "iedc_session",
  sessionTtlDays: readInt("SESSION_TTL_DAYS", 30),
  adminPassword: read("ADMIN_PASSWORD"),

  // Local storage & remote adapters (server-only; never NEXT_PUBLIC_)
  localDataDir: read("LOCAL_DATA_DIR") ?? ".local-data",
  supabaseUrl: read("SUPABASE_URL"),
  supabaseSecretKey: read("SUPABASE_SECRET_KEY"),
  googleClientId: read("GOOGLE_CLIENT_ID"),
  googleClientSecret: read("GOOGLE_CLIENT_SECRET"),
  googleRefreshToken: read("GOOGLE_REFRESH_TOKEN"),
  googleDriveFolderId: read("GOOGLE_DRIVE_FOLDER_ID"),

  // Storage / uploads
  storageProvider: read("STORAGE_PROVIDER") ?? "local", // local | s3 | supabase
  storageBucket: read("STORAGE_BUCKET"),
  storageRegion: read("STORAGE_REGION"),
  storageEndpoint: read("STORAGE_ENDPOINT"),
  storageAccessKeyId: read("STORAGE_ACCESS_KEY_ID"),
  storageSecretAccessKey: read("STORAGE_SECRET_ACCESS_KEY"),
  storagePublicBaseUrl: read("STORAGE_PUBLIC_BASE_URL"),

  // Email
  emailProvider: read("EMAIL_PROVIDER") ?? "none", // none | resend | smtp
  emailFrom: read("EMAIL_FROM"),
  emailApiKey: read("EMAIL_API_KEY"),
  smtpHost: read("SMTP_HOST"),
  smtpPort: readInt("SMTP_PORT", 587),
  smtpUser: read("SMTP_USER"),
  smtpPass: read("SMTP_PASS"),

  // Push notifications
  pushPublicKey: read("PUSH_VAPID_PUBLIC_KEY"),
  pushPrivateKey: read("PUSH_VAPID_PRIVATE_KEY"),
  pushSubject: read("PUSH_VAPID_SUBJECT"),

  // Payments
  paymentProvider: read("PAYMENT_PROVIDER") ?? "none", // none | razorpay | manual
  razorpayKeyId: read("RAZORPAY_KEY_ID"),
  razorpayKeySecret: read("RAZORPAY_KEY_SECRET"),
  razorpayWebhookSecret: read("RAZORPAY_WEBHOOK_SECRET"),

  // Jobs / cron
  cronSecret: read("CRON_SECRET"),

  // Feature toggles (server-side)
  useMockDb: readBool("USE_MOCK_DB", true),
} as const;

export function requireEnv(name: keyof typeof serverEnv): string {
  const value = serverEnv[name];
  if (typeof value === "string" && value.trim()) return value;
  throw new Error(`Missing required server environment variable mapping for ${String(name)}.`);
}

export function getMissingRequiredEnvForDbMode(): string[] {
  const missing: string[] = [];
  if (!serverEnv.useMockDb && !serverEnv.databaseUrl) missing.push("DATABASE_URL");
  // ADMIN_PASSWORD / SESSION_SECRET are required for admin login; checked by /api/auth/login.
  return missing;
}
