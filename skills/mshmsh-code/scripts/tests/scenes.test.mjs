// Tests for assets/scenes/: small pages built with scenes.js and scenes.css must pass ui-check
// with no FAIL and no WARN, on a slow first visit too, and Tab must reach the control inside every step, stack panel and
// track item, in order. Each page also checks itself and logs an error when a move is wrong.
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
const moving = [...css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@media[^{]+\{/g, "").matchAll(/([^{}]+)\{[^{}]*(?:clip-path|transform|opacity)\s*:[^{}]*\}/g)].map((m) => m[1].trim());
check(moving.length > 0 && moving.every((selector) => /^\.scenes[ []/.test(selector)), "scenes.css clips, moves and dims only under .scenes");
check(/root\.classList\.add\('scenes'\)/.test(fs.readFileSync(js, "utf8")), "scenes.js sets the class itself too, for a page without the line in its head");
check(!/:not\(\[data-scene="arrive"\]\)/.test(css), "scenes.css does not pin a crossing scene");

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
const base = `http://127.0.0.1:${server.address().port}/scripts/tests/fixtures/scenes/`;
// Each page, the wait it needs for its own checks, and the Tab stops that must come in this order.
const pages = [
  { file: "index.html", wait: 400, stops: ["Order samoon", "Order naan"] },
  { file: "moves.html", wait: 6000, stops: ["About the flour", "About the oven", "Order loaf one", "Order loaf two", "Order loaf three", "Order loaf four"] },
  { file: "short.html", wait: 6000, stops: [] }, // both pages in frames 360 px tall: they must lay out flat
  // A page that swaps its content by script: page B's controls, after scenes.stop() and scenes.start().
  { file: "swap.html", wait: 9000, stops: ["Book breakfast", "Book lunch", "About the fire", "About the pots", "Order plate one", "Order plate four"] },
];

try {
  for (const { file, wait, stops: wanted } of pages) {
    const r = await run(script, [base + file, "--pages=1", "--json", "--no-axe", `--wait=${wait}`]);
    if (r.code === 2 && /no Chrome or Edge/.test(r.stderr)) {
      if (process.env.UI_CHECK_REQUIRE_BROWSER === "1") check(false, "a browser to run the checks in (UI_CHECK_REQUIRE_BROWSER=1)");
      else console.log("skip: no Chrome or Edge on this computer, so the browser checks didn't run");
      break;
    }
    let result = null;
    try {
      result = JSON.parse(r.stdout);
    } catch {
      check(false, `${file}: prints JSON (exit ${r.code}; ${r.stderr.trim().slice(0, 400)})`);
    }
    if (!result) continue;
    const listed = (level) => result.findings.filter((f) => f.level === level).map((f) => `${f.id} ${f.name} ${f.detail}`).join("; ");
    check(result.summary.fail === 0, `${file}: no FAIL${result.summary.fail ? `: ${listed("FAIL")}` : ""}`);
    check(result.summary.warn === 0, `${file}: no WARN${result.summary.warn ? `: ${listed("WARN")}` : ""}`);
    const stops = (result.pages[0]?.keyboard ?? []).map((s) => s.name);
    const places = wanted.map((name) => stops.indexOf(name));
    if (wanted.length) check(places.every((at, i) => at >= 0 && (i === 0 || at > places[i - 1])), `${file}: Tab reaches ${wanted.join(", ")}, in order (${stops.join(", ")})`);
  }
  // scenes.js never arrives (blocked, or a wrong path): the page must read in full, flat.
  const gone = await run(script, [base + "missing.html", "--pages=1", "--json", "--no-axe", "--no-click", "--no-slow"]);
  if (gone.code !== 2) {
    const fails = JSON.parse(gone.stdout).findings.filter((f) => f.level === "FAIL").map((f) => `${f.id} ${f.detail}`);
    check(fails.length === 1 && /gone\.js/.test(fails[0]), `missing.html: the missing script is the only FAIL, and the page reads flat without it (${fails.join("; ")})`);
  }
} finally {
  server.close();
}

if (failures) {
  console.log(`\n${failures} check${failures === 1 ? "" : "s"} failed`);
  process.exit(1);
}
console.log("\nAll scenes tests pass.");
