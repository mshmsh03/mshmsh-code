// Tests for site-check.mjs: every fault planted in the "bad" site must be found at the right level
// and on the right page, and the clean site must pass with nothing to report. No browser needed.
// Run from the repo root: node skills/mshmsh-code/scripts/tests/site-check.test.mjs

import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, "..", "site-check.mjs");
const root = path.join(here, "fixtures", "site-check");

let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${label}`);
  if (!ok) failures++;
};
const run = (args) => new Promise((resolve) => {
  execFile(process.execPath, [script, ...args], { timeout: 60000 }, (error, stdout, stderr) => {
    resolve({ code: error ? (typeof error.code === "number" ? error.code : -1) : 0, stdout, stderr });
  });
});
const parse = (r) => {
  try {
    return JSON.parse(r.stdout);
  } catch {
    return null;
  }
};

{
  const r = await run([path.join(root, "nowhere")]);
  check(r.code === 2 && /no such folder/.test(r.stderr), "a folder that isn't there: says so and exits 2");
}

{
  const r = await run([path.join(root, "good"), "--json"]);
  const out = parse(r);
  check(out !== null, `the clean site: prints JSON (exit ${r.code}; ${r.stderr.trim().slice(0, 300)})`);
  if (out) {
    check(out.pages === 5, `the clean site: 5 pages read, its 404 page too (got ${out.pages})`);
    check(!out.results.some((x) => x.file === "404.html" && x.level !== "ok"), `the clean site: the 404 page, with noindex and no description, canonical or og:image as an error page should be, isn't reported (got ${out.results.filter((x) => x.file === "404.html").map((x) => `${x.level} ${x.check}`).join("; ")})`);
    const noisy = out.results.filter((x) => x.level !== "ok");
    check(noisy.length === 0, `the clean site: nothing to report (got ${noisy.map((x) => `${x.level} ${x.file} ${x.check}`).join("; ")})`);
    check(r.code === 0, "the clean site: exit 0");
  }
}

{
  const r = await run([path.join(root, "bad"), "--json"]);
  const out = parse(r);
  check(out !== null, `the faulty site: prints JSON (exit ${r.code}; ${r.stderr.trim().slice(0, 300)})`);
  check(r.code === 1, "the faulty site: exit 1, because something failed");
  const found = (level, file, name, rx) => (out?.results ?? []).some((x) => x.level === level && x.file === file && x.check === name && rx.test(x.message));
  const planted = [
    ["FAIL", "index.html", "og:image", /absolute/, "a relative og:image, which link previews can't load"],
    ["WARN", "index.html", "hreflang", /ckb[\s\S]*ISO 639-1/, "hreflang=\"ckb\": Google's rule is ISO 639-1 codes (Sorani is \"ku\" there)"],
    ["FAIL", "robots.txt", "robots", /Disallow: \//, "robots.txt shuts out the whole site"],
    ["WARN", "sitemap.xml", "sitemap", /priority/, "priority in the sitemap, which Google ignores"],
    ["FAIL", "sitemap.xml", "sitemap", /old-menu/, "the sitemap lists a page that isn't there"],
    ["WARN", "(site)", "icons", /apple-touch-icon/, "no apple-touch-icon"],
    ["FAIL", "about/index.html", "viewport", /viewport/, "a page with no viewport tag"],
    ["FAIL", "about/index.html", "markup", /<div\/>/, "<div/>, which HTML doesn't close"],
    ["WARN", "about/index.html", "title", /index\.html/, "two pages with the same title"],
    ["FAIL", "ar/index.html", "dir", /rtl/, "an Arabic page without dir=\"rtl\""],
    ["WARN", "ar/index.html", "canonical", /absolute/, "a relative canonical"],
    ["FAIL", "ku/index.html", "noindex", /noindex/, "a page kept out of search by noindex"],
  ];
  for (const [level, file, name, rx, label] of planted) check(found(level, file, name, rx), `finds ${label} (${level} ${file} ${name})`);
  const extra = (out?.results ?? []).filter((x) => x.level !== "ok" && !planted.some(([l, f, n]) => l === x.level && f === x.file && n === x.check));
  check(extra.length === 0, `the faulty site: nothing reported beyond the planted faults (got ${extra.map((x) => `${x.level} ${x.file} ${x.check}: ${x.message}`).join("; ")})`);
}

{
  const r = await run([path.join(root, "bad")]);
  check(/^FAIL +robots\.txt/m.test(r.stdout) && /\d+ failed, \d+ to look at/.test(r.stdout), "without --json: one line per finding and a count at the end");
}

if (failures) {
  console.log(`\n${failures} check${failures === 1 ? "" : "s"} failed`);
  process.exit(1);
}
console.log("\nAll site-check checks pass.");
