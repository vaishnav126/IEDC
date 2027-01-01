import { readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcRoot = path.join(root, "src");
const outDir = path.join(root, ".test-build");

let ts;
try {
  ts = require("typescript");
} catch {
  console.error("TypeScript is not installed. Run `npm install` in web/ first.");
  process.exit(1);
}

const rootFiles = [
  // Games (existing coverage)
  "lib/daily.ts",
  "lib/game-storage.ts",
  "lib/games/rules.ts",
  "lib/games/sudoku.ts",
  "lib/games/number-merge.ts",
  "lib/repos/games.ts",
  "config/logic-gates.ts",
  "config/tech-quiz.ts",
  "config/word-guess.ts",
  "config/games.ts",
  "config/navigation.ts",
  // Shared rules, flags, audit, validation helpers
  "lib/csv.ts",
  "lib/content-rules.ts",
  "config/features.ts",
  "config/roles.ts",
  "lib/audit-store.ts",
  "lib/validate.ts",
  "lib/admin-identity.ts",
  "lib/auth.ts",
  "lib/server/env.ts",
  "lib/server/api-response.ts",
  "lib/server/admin-auth.ts",
  "lib/server/session.ts",
  "lib/server/service-config.ts",
  "lib/server/data-store.ts",
  "lib/server/file-storage.ts",
  "lib/server/local-data-store.ts",
  "lib/server/local-file-storage.ts",
  "lib/server/supabase-data-store.ts",
  "lib/server/gdrive-file-storage.ts",
  "lib/server/storage.ts",
  "proxy.ts",
  // Route handlers exercised by endpoint validation/role tests
  "app/api/auth/login/route.ts",
  "app/api/auth/logout/route.ts",
  "app/api/auth/signup/route.ts",
  "app/api/events/route.ts",
  "app/api/contacts/route.ts",
  "app/api/contacts/[id]/route.ts",
  "app/api/users/[id]/post/route.ts",
  "app/api/admin/games/route.ts",
  "app/api/admin/db-health/route.ts",
  "app/api/me/route.ts",
  "app/api/admin/events/[id]/attendance/route.ts",
  "app/api/admin/quote/route.ts",
  "app/api/ideas/route.ts",
  "app/api/ideas/[id]/route.ts",
  "app/api/admin/audit/route.ts",
  "app/api/admin/btech/resources/route.ts",
  "app/api/admin/btech/resources/[id]/route.ts",
  "app/api/admin/certificates/route.ts",
  "app/api/admin/certificates/[id]/route.ts",
  "app/api/admin/events/[id]/attendance/route.ts",
  "app/api/admin/events/[id]/certificates/route.ts",
  "app/api/admin/events/[id]/registrations/route.ts",
  "app/api/admin/games/[id]/leaderboard/reset/route.ts",
  "app/api/admin/games/[id]/scores/route.ts",
  "app/api/admin/games/[id]/scores/[scoreId]/route.ts",
  "app/api/admin/important-notice/route.ts",
  "app/api/admin/important-notice/[id]/route.ts",
  "app/api/users/route.ts",
  "app/api/notices/route.ts",
  "app/api/notices/[id]/route.ts",
  "app/api/events/[id]/route.ts",
].map((rel) => path.join(srcRoot, rel));

rmSync(outDir, { recursive: true, force: true });

const program = ts.createProgram(rootFiles, {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.CommonJS,
  moduleResolution: ts.ModuleResolutionKind.Node10,
  rootDir: srcRoot,
  outDir,
  esModuleInterop: true,
  skipLibCheck: true,
  strict: true,
  noEmitOnError: true,
});
const emitResult = program.emit();
const diagnostics = ts.getPreEmitDiagnostics(program).concat(emitResult.diagnostics);

if (diagnostics.length > 0) {
  const host = {
    getCanonicalFileName: (f) => f,
    getCurrentDirectory: () => root,
    getNewLine: () => "\n",
  };
  console.error(ts.formatDiagnosticsWithColorAndContext(diagnostics, host));
  rmSync(outDir, { recursive: true, force: true });
  process.exit(1);
}

function collectTests(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectTests(full));
    else if (entry.name.endsWith(".test.mjs")) out.push(full);
  }
  return out;
}

const testFiles = collectTests(path.join(srcRoot, "lib")).sort();

const result = spawnSync(process.execPath, ["--test", ...testFiles], {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    GAMES_TEST_BUILD_DIR: outDir,
    TEST_BUILD_DIR: outDir,
  },
});

rmSync(outDir, { recursive: true, force: true });
process.exit(result.status ?? 1);
