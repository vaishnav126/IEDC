import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(scriptDir, "..", "src", "app");
const baseUrl = (process.argv[2] || process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

function resolveDynamic(routePath) {
  const segments = routePath.split("/").filter(Boolean).map((segment) => {
    if (segment === "[eventId]") return "evt_001";
    if (segment === "[slug]") return "word-guess";
    if (segment === "[id]") {
      if (routePath.includes("/notices/")) return "notice_001";
      if (routePath.includes("/ideas/")) return "idea_001";
      if (routePath.includes("/certificates/")) return "cert_001";
      if (routePath.includes("/games/")) return "word-guess";
      if (routePath.includes("/events/")) return "evt_001";
      return "1";
    }
    return segment;
  });
  return "/" + segments.join("/");
}

const files = existsSync(appDir) ? walk(appDir) : [];

const pageRoutes = files
  .filter((file) => /(^|[\\/])page\.tsx$/.test(file))
  .map((file) => {
    const rel = path.relative(appDir, file).replace(/\\/g, "/").replace(/\/?page\.tsx$/, "");
    return resolveDynamic(rel);
  })
  .sort();

const apiGetRoutes = files
  .filter((file) => /(^|[\\/])route\.ts$/.test(file))
  .filter((file) => /export\s+(?:async\s+)?function\s+GET\b/.test(readFileSync(file, "utf8")))
  .map((file) => {
    const rel = path.relative(appDir, file).replace(/\\/g, "/").replace(/\/?route\.ts$/, "");
    return resolveDynamic("/" + rel);
  })
  .sort();

const targets = [
  ...pageRoutes.map((route) => ({ kind: "page", route })),
  ...apiGetRoutes.map((route) => ({ kind: "api", route })),
];

if (targets.length === 0) {
  console.error(`No routes found under ${appDir}. Run this script from the web/ project.`);
  process.exit(1);
}

console.log(
  `Smoke testing ${targets.length} endpoints (${pageRoutes.length} pages + ${apiGetRoutes.length} GET API routes) against ${baseUrl}`,
);

const failures = [];
const nonOkApi = [];

for (const { kind, route } of targets) {
  const url = `${baseUrl}${route}`;
  try {
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
      headers: { accept: kind === "api" ? "application/json" : "text/html" },
    });
    if (kind === "page") {
      if (res.status >= 400) failures.push(`${res.status} ${route} (page)`);
    } else if (res.status >= 500) {
      failures.push(`${res.status} ${route} (API GET)`);
    } else if (res.status !== 200) {
      nonOkApi.push(`${res.status} ${route}`);
    }
    // Drain the body so the connection can be reused.
    await res.arrayBuffer().catch(() => {});
  } catch (error) {
    failures.push(`ERROR ${route}: ${error && error.message ? error.message : String(error)}`);
  }
}

for (const item of nonOkApi) console.log(`  note: non-200 API GET (allowed, no 500): ${item}`);
console.log(`Checked ${targets.length} routes.`);

if (failures.length > 0) {
  console.error(`Smoke test failed (${failures.length}):`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log("Smoke test passed: no page errors and no API 5xx responses.");
