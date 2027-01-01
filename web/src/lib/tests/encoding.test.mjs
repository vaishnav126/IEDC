import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".next" || entry.name === ".test-build" || entry.name === ".local-data") continue;
      out.push(...walk(full));
    } else {
      out.push(full);
    }
  }
  return out;
}

function hasUtf16Bom(buf) {
  return (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) || (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff);
}
function hasUtf8Bom(buf) {
  return buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
}
function looksLikeUtf16WithoutBom(buf) {
  // Heuristic: lots of NUL bytes in text-like file suggests UTF-16.
  const sample = buf.subarray(0, Math.min(buf.length, 4096));
  let nul = 0;
  for (const b of sample) if (b === 0) nul++;
  return nul > 4;
}
function hasReplacementCharText(text) {
  return text.includes("\uFFFD");
}

test("docs/ and web/src contain no BOM, UTF-16, or replacement characters", () => {
  // Tests run with cwd=web (see scripts/run-tests.mjs). Repo root is one level up.
  const repoRoot = path.resolve(process.cwd(), "..");
  const roots = [
    path.resolve(repoRoot, "docs"),
    path.resolve(process.cwd(), "src"),
  ].filter((p) => fs.existsSync(p));

  const bad = [];
  for (const root of roots) {
    for (const file of walk(root)) {
      // only text-ish files
      if (!/\.(md|txt|ts|tsx|js|mjs|cjs|json|css|sql|yml|yaml|toml|env|example|html|svg)$/i.test(file)) continue;
      const buf = fs.readFileSync(file);
      const rel = path.relative(process.cwd(), file).replace(/\\/g, "/");
      if (hasUtf8Bom(buf)) bad.push(`${rel}: UTF-8 BOM`);
      if (hasUtf16Bom(buf)) bad.push(`${rel}: UTF-16 BOM`);
      if (!hasUtf16Bom(buf) && looksLikeUtf16WithoutBom(buf)) bad.push(`${rel}: contains NUL bytes (likely UTF-16/binary corruption)`);
      const text = buf.toString("utf8");
      if (hasReplacementCharText(text)) bad.push(`${rel}: contains Unicode replacement character (U+FFFD)`);
    }
  }

  assert.deepEqual(bad, [], "Encoding issues found:\n" + bad.join("\n"));
});