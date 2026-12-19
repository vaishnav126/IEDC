import { readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcRoot = path.join(root, "src");
const outDir = path.join(root, ".games-test-build");

let ts;
try {
  ts = require("typescript");
} catch {
  console.error("TypeScript is not installed. Run `npm install` in web/ first.");
  process.exit(1);
}

const rootFiles = [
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

const testDir = path.join(srcRoot, "lib", "games");
const testFiles = readdirSync(testDir)
  .filter((name) => name.endsWith(".test.mjs"))
  .sort()
  .map((name) => path.join(testDir, name));

const result = spawnSync(process.execPath, ["--test", ...testFiles], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, GAMES_TEST_BUILD_DIR: outDir },
});

rmSync(outDir, { recursive: true, force: true });
process.exit(result.status ?? 1);
