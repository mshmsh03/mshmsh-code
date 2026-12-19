// Tests for ui-check.mjs: every planted problem on the "bad" page must be found, the controls that
// work must not be reported, the clean page must pass, and URLs off this computer must be refused.
// Needs Chrome or Edge. Without one it says so and passes, unless UI_CHECK_REQUIRE_BROWSER=1 (CI).
// Run from the repo root: node scripts/tests/ui-check.test.mjs

import { execFile } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, "..", "ui-check.mjs");
const root = path.join(here, "fixtures", "ui-check");

let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${label}`);
  if (!ok) failures++;
};
const run = (args) => new Promise((resolve) => {
  execFile(process.execPath, [script, ...args], { timeout: 300000, maxBuffer: 20 * 1024 * 1024 }, (error, stdout, stderr) => {
    resolve({ code: error ? (typeof error.code === "number" ? error.code : -1) : 0, stdout, stderr });
  });
});
const parse = (r, label) => {
  try {
    return JSON.parse(r.stdout);
  } catch {
    check(false, `${label}: prints JSON (exit ${r.code}; ${r.stderr.trim().slice(0, 400)})`);
    return null;
  }
};

// Refusals happen before any browser starts.
{
  const r = await run(["https://example.com/"]);
  check(r.code === 2 && /--allow-remote/.test(r.stderr), "refuses a URL that isn't on this computer");
  const bad = await run(["http://localhost:9/", "--nope"]);
  check(bad.code === 2 && /unknown option/.test(bad.stderr), "rejects an unknown option");
}

// A small static server for the test pages (the check runs in a child process, so this stays responsive).
const types = { ".html": "text/html; charset=utf-8", ".svg": "image/svg+xml", ".json": "application/json" };
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(new URL(req.url, "http://localhost").pathname));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("not found");
    return;
  }
  res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
  res.end(req.method === "HEAD" ? undefined : fs.readFileSync(file));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const common = ["--json", "--no-axe", "--wait=200"];

try {
  const bad = await run([`${base}/bad/index.html`, "--pages=2", ...common]);
  if (bad.code === 2 && /no Chrome or Edge/.test(bad.stderr)) {
    if (process.env.UI_CHECK_REQUIRE_BROWSER === "1") check(false, "a browser to run the checks in (UI_CHECK_REQUIRE_BROWSER=1)");
    else console.log("skip: no Chrome or Edge on this computer, so the browser checks didn't run");
  } else {
    const result = parse(bad, "bad page");
    if (result) {
      check(bad.code === 1, `bad page: exit code 1 (got ${bad.code})`);
      const text = (f) => `${f.name} ${f.selector} ${f.detail}`;
      const has = (level, id, pattern) => result.findings.some((f) => f.level === level && f.id === id && (!pattern || pattern.test(text(f))));
      const expected = [
        ["FAIL", "dead-control", /Order now/],
        ["FAIL", "dead-control", /see more/],
        ["FAIL", "small-target", /tiny/],
        ["FAIL", "no-focus-style", /Call us/],
        ["FAIL", "not-keyboard-reachable", /Kleicha box/],
        ["FAIL", "no-name", /icon/],
        ["FAIL", "no-label", /placeholder/],
        ["FAIL", "no-alt", /bread\.svg/],
        ["FAIL", "no-lang"],
        ["FAIL", "low-contrast", /faint|Fresh bread/],
        ["FAIL", "overflow-320", /banner/],
        ["FAIL", "console-error", /planted error/],
        ["FAIL", "failed-request", /data\.json/],
        ["FAIL", "broken-anchor", /#menu/],
        ["FAIL", "broken-link", /missing\.html/],
        ["UNVERIFIED", "skipped-control", /Delete account/],
        ["UNVERIFIED", "axe"],
        ["WARN", "no-feedback", /Copy account number/],
      ];
      for (const [level, id, pattern] of expected) check(has(level, id, pattern), `bad page: ${level} ${id}${pattern ? ` ${pattern}` : ""}`);
      const dead = result.findings.filter((f) => f.id === "dead-control");
      for (const name of ["Show hours", "Kleicha box", "x"]) check(!dead.some((f) => f.name === name), `bad page: "${name}" works and isn't reported dead`);
      check(!dead.some((f) => /icon/.test(f.selector)), "bad page: the icon button opens its dialog and isn't reported dead");
      check(!result.findings.some((f) => /Delete account/.test(f.name) && f.level !== "UNVERIFIED"), "bad page: the destructive button is skipped, not pressed");
      check(result.pages.length === 2 && result.pages.some((p) => p.page.endsWith("about.html")), "bad page: follows the same-site link to about.html");
      check(!result.findings.some((f) => (f.page || "").endsWith("about.html") && f.level === "FAIL"), "bad page: about.html itself has no FAIL");
      const stops = result.pages[0]?.keyboard.length ?? 0;
      check(stops >= 10, `bad page: the Tab walk reaches the controls (${stops} stops)`);
      const unexpected = result.findings.filter((f) => f.level === "FAIL" && !expected.some(([level, id, pattern]) => level === "FAIL" && id === f.id && (!pattern || pattern.test(text(f)))));
      check(!unexpected.length, `bad page: no FAIL beyond the planted ones${unexpected.length ? `: ${unexpected.map((f) => `${f.id} ${text(f)}`).join("; ")}` : ""}`);
    }

    const good = await run([`${base}/good/index.html`, "--pages=2", ...common]);
    const clean = parse(good, "good page");
    if (clean) {
      const listed = (level) => clean.findings.filter((f) => f.level === level).map((f) => `${f.id} ${f.name} ${f.detail}`).join("; ");
      check(good.code === 0, `good page: exit code 0 (got ${good.code})`);
      check(clean.summary.fail === 0, `good page: no FAIL${clean.summary.fail ? `: ${listed("FAIL")}` : ""}`);
      check(clean.summary.warn === 0, `good page: no WARN${clean.summary.warn ? `: ${listed("WARN")}` : ""}`);
      check(clean.summary.pressed >= 4, `good page: pressed its controls (${clean.summary.pressed})`);
      const selected = clean.pages[0]?.presses.find((p) => p.name === "Bread");
      check(selected?.did.join() === "not pressed: already selected", "good page: the selected tab isn't pressed");
      check(clean.pages.length === 2, "good page: checked both pages");
    }

    const trap = await run([`${base}/trap/index.html`, "--pages=1", ...common]);
    const trapped = parse(trap, "trap page");
    if (trapped) check(trapped.findings.some((f) => f.level === "FAIL" && f.id === "keyboard-trap" && /Day/.test(f.name)), "trap page: a date field that never lets Tab go is still a keyboard trap");

    const file = await run([path.join(root, "good", "index.html"), "--pages=1", ...common]);
    const fromFile = parse(file, "page opened as a file");
    if (fromFile) check(file.code === 0 && fromFile.summary.fail === 0, `a page opened as a file works too (exit ${file.code})`);
  }
} finally {
  server.close();
}

if (failures) {
  console.log(`\n${failures} check${failures === 1 ? "" : "s"} failed`);
  process.exit(1);
}
console.log("\nAll ui-check tests pass.");
