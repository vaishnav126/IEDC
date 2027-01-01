# IEDC TEC CONNECT — Setup Guide

## 1. Local Development (No Supabase or Google Drive Needed)

By default, leaving the Supabase and Google Drive environment variables blank runs the app on persistent local storage:

- **Database**: `web/.local-data/store.json` (gitignored, atomic writes, survives restarts)
- **Uploaded files**: `web/.local-data/uploads/` (gitignored, metadata index in `meta.json`)

```bash
cd web
cp .env.example .env.local
npm install
npm run dev
```

### Required Admin Login Env Vars (`web/.env.local`)
```env
ADMIN_PASSWORD='your-strong-admin-password'
SESSION_SECRET=a-long-random-string-at-least-32-chars
```
> Wrap `ADMIN_PASSWORD` in single quotes if it contains `#` or `$` — otherwise Next.js treats `#` as an inline comment and truncates the password.

Admin login uses:
- Email: `admin@iedctec`
- Name: `Admin`
- Password: value of `ADMIN_PASSWORD`

---

## 2. Adapter Selection Rules

All remote credentials are **server-only**. Never prefix them with `NEXT_PUBLIC_`.

| Service | Env vars | All blank | All filled | Only some filled |
|---|---|---|---|---|
| **Data store** | `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Local JSON (`LOCAL_DATA_DIR/store.json`) | Supabase PostgREST adapter | Throws `ServiceConfigError` listing missing keys |
| **File uploads** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `GOOGLE_DRIVE_FOLDER_ID` | Local disk (`LOCAL_DATA_DIR/uploads/`) | Google Drive v3 adapter | Throws `ServiceConfigError` listing missing keys |

---

## 3. Connecting Supabase Later

### Step A — Create a project & get credentials
1. Create a project at https://supabase.com/dashboard.
2. Go to **Project Settings → API**:
   - Copy the **Project URL** into `SUPABASE_URL` (e.g. `https://<project-ref>.supabase.co`).
3. Go to **Project Settings → API Keys**:
   - Create/copy a **Secret key** (`sb_secret_...`, or legacy `service_role` key) into `SUPABASE_SECRET_KEY`.
   - **Never** use the `anon` / publishable key here and **never** expose `SUPABASE_SECRET_KEY` to the browser.

### Step B — Run SQL migrations
Run these three files **in order**:
1. `db/migrations/001_role_based_content.sql`
2. `db/migrations/002_backend_foundation_schema.sql`
3. `db/migrations/003_auth_and_app_tables.sql`

You can run them in either way:

- **Option 1 — Supabase SQL Editor (no CLI needed):**
  Open **SQL Editor → New query**, paste each file in order (`001`, then `002`, then `003`), and click **Run**.

- **Option 2 — Migration script from `web/`:**
  Temporarily set `DATABASE_URL` (from **Connect → Transaction/Session pooler**) and `DATABASE_SSL=true` in `web/.env.local`, then run:
  ```bash
  cd web
  npm run db:migrate:dry   # preview
  npm run db:migrate       # apply
  ```

### Step C — Enable Supabase in `web/.env.local`
```env
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SECRET_KEY=sb_secret_...
```
Restart the server. No code changes are required.

> Migration `003` enables Row Level Security (RLS) on all tables with no public policies so data can only be accessed through your Next.js server using `SUPABASE_SECRET_KEY`.

---

## 4. Connecting Google Drive Later

### Step A — Create OAuth credentials
1. Go to https://console.cloud.google.com and create/select a project.
2. Enable the **Google Drive API** under **APIs & Services → Library**.
3. Configure **Google Auth Platform / OAuth consent screen**:
   - Choose **External** (or Internal for Workspace).
   - Add your Google account as a **Test user** while in Testing mode.
   - Add scope: `https://www.googleapis.com/auth/drive.file` (limits access strictly to files created by this app).
   - Note: In Testing mode, Google refresh tokens expire after 7 days; publish the app or use an Internal Workspace app for long-lived tokens.
4. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**
   - Authorized redirect URI: `https://developers.google.com/oauthplayground`
   - Copy **Client ID** → `GOOGLE_CLIENT_ID`
   - Copy **Client secret** → `GOOGLE_CLIENT_SECRET`

### Step B — Generate `GOOGLE_REFRESH_TOKEN`
1. Open https://developers.google.com/oauthplayground.
2. Click the gear icon (top right) → check **Use your own OAuth credentials** → enter your `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
3. In Step 1, enter scope `https://www.googleapis.com/auth/drive.file` and click **Authorize APIs**.
4. Sign in with the Google account that owns the target Drive folder.
5. In Step 2, click **Exchange authorization code for tokens**.
6. Copy **Refresh token** → `GOOGLE_REFRESH_TOKEN`.

### Step C — Get `GOOGLE_DRIVE_FOLDER_ID`
1. Create a dedicated folder in Google Drive (e.g. `IEDC Connect Uploads`).
2. Open the folder in your browser. The URL looks like:
   `https://drive.google.com/drive/folders/1AbCDefGhIjKlMnOpQrStUvWxYz`
3. Copy the ID after `/folders/` → `GOOGLE_DRIVE_FOLDER_ID`.

### Step D — Enable Google Drive in `web/.env.local`
```env
GOOGLE_CLIENT_ID=...apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=...
GOOGLE_REFRESH_TOKEN=...
GOOGLE_DRIVE_FOLDER_ID=...
```
Restart the server. No code changes are required.

---

## 5. Verification Commands

Run from `web/`:
```bash
npm run typecheck
npm test
npm run build
```

## 6. What Cannot Be Verified Without Real Accounts

The local adapters and the request/response behavior of the Supabase and Google Drive adapters (using mocked `fetch`) are covered by automated tests. Without live accounts, the following must be verified once you add real credentials:
- Running `001`–`003` SQL migrations against a real Supabase Postgres instance (including RLS enforcement and `UNIQUE`/`CHECK` constraints).
- Live Supabase PostgREST round-trips using your real `sb_secret_...` key and project URL.
- Real Google OAuth refresh token exchange, token expiry/renewal, multipart upload into `GOOGLE_DRIVE_FOLDER_ID`, download, and delete against Drive API v3.
