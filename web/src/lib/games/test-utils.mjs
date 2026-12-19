import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const buildDir = process.env.GAMES_TEST_BUILD_DIR;

/** Load a compiled Games/TS module produced by scripts/run-games-tests.mjs. */
export function loadCompiled(relativeJsPath) {
  if (!buildDir) {
    throw new Error("GAMES_TEST_BUILD_DIR is not set. Run tests with `npm test` from web/.");
  }
  return require(path.join(buildDir, relativeJsPath));
}
