// Tests for assets/scenes/: a small page built with scenes.js and scenes.css must pass ui-check with
// no FAIL and no WARN, and Tab must reach the control inside every step, in order.
// Needs Chrome or Edge. Without one it says so and passes, unless UI_CHECK_REQUIRE_BROWSER=1 (CI).
// Run from the repo root: node skills/mshmsh-code/scripts/tests/scenes.test.mjs

import { execFile } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const skill = path.join(here, "..", "..");
const script = path.join(here, "..", "ui-check.mjs");

let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${label}`);
  if (!ok) failures++;
};
const run = (file, args) => new Promise((resolve) => {
  execFile(process.execPath, [file, ...args], { timeout: 300000, maxBuffer: 20 * 1024 * 1024 }, (error, stdout, stderr) => {
    resolve({ code: error ? (typeof error.code === "number" ? error.code : -1) : 0, stdout, stderr });
  });
});

// The files themselves.
const js = path.join(skill, "assets", "scenes", "scenes.js");
const css = fs.readFileSync(path.join(skill, "assets", "scenes", "scenes.css"), "utf8");
check((await run("--check", [js])).code === 0, "scenes.js parses");
check(/@media \(prefers-reduced-motion: reduce\)/.test(css), "scenes.css has a reduced-motion block");
const pinning = [...css.matchAll(/([^{}]+)\{[^{}]*position: sticky[^{}]*\}/g)].map((m) => m[1].trim());
check(pinning.length > 0 && pinning.every((selector) => selector.startsWith(".scenes ")), "scenes.css pins only under .scenes, so the page reads without the script");

// The skill folder, served so the test page can load /assets/scenes/.
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
const server = http.createServer((req, res) => {
  const file = path.join(skill, decodeURIComponent(new URL(req.url, "http://localhost").pathname));
  if (!file.startsWith(skill) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("not found");
    return;
  }
  res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
  res.end(req.method === "HEAD" ? undefined : fs.readFileSync(file));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const page = `http://127.0.0.1:${server.address().port}/scripts/tests/fixtures/scenes/index.html`;

try {
  const r = await run(script, [page, "--pages=1", "--json", "--no-axe", "--wait=400"]);
  if (r.code === 2 && /no Chrome or Edge/.test(r.stderr)) {
    if (process.env.UI_CHECK_REQUIRE_BROWSER === "1") check(false, "a browser to run the checks in (UI_CHECK_REQUIRE_BROWSER=1)");
    else console.log("skip: no Chrome or Edge on this computer, so the browser checks didn't run");
  } else {
    let result = null;
    try {
      result = JSON.parse(r.stdout);
    } catch {
      check(false, `scenes page: prints JSON (exit ${r.code}; ${r.stderr.trim().slice(0, 400)})`);
    }
    if (result) {
      const listed = (level) => result.findings.filter((f) => f.level === level).map((f) => `${f.id} ${f.name} ${f.detail}`).join("; ");
      check(result.summary.fail === 0, `scenes page: no FAIL${result.summary.fail ? `: ${listed("FAIL")}` : ""}`);
      check(result.summary.warn === 0, `scenes page: no WARN${result.summary.warn ? `: ${listed("WARN")}` : ""}`);
      const stops = (result.pages[0]?.keyboard ?? []).map((s) => s.name);
      const a = stops.indexOf("Order samoon");
      const b = stops.indexOf("Order naan");
      check(a >= 0 && b > a, `scenes page: Tab reaches the control in each step, in order (${stops.join(", ")})`);
    }
  }
} finally {
  server.close();
}

if (failures) {
  console.log(`\n${failures} check${failures === 1 ? "" : "s"} failed`);
  process.exit(1);
}
console.log("\nAll scenes tests pass.");
