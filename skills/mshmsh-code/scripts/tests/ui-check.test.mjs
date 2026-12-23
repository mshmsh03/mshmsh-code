// Tests for ui-check.mjs: every planted problem on the "bad" page must be found, the controls that
// work must not be reported, the clean page must pass, and URLs off this computer must be refused.
// Needs Chrome or Edge. Without one it says so and passes, unless UI_CHECK_REQUIRE_BROWSER=1 (CI).
// Run from the repo root: node scripts/tests/ui-check.test.mjs
// After a change, only the parts it touches: node scripts/tests/ui-check.test.mjs jumps long

import { execFile, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, "..", "ui-check.mjs");
const root = path.join(here, "fixtures", "ui-check");

const PARTS = ["bad", "good", "trap", "nofocus", "dark", "midwidth", "spacing", "cards", "craft", "first", "long", "jumps", "axe", "file", "temp"];
const only = process.argv.slice(2);
for (const name of only) {
  if (!PARTS.includes(name)) {
    console.log(`no part called "${name}"; the parts are ${PARTS.join(", ")}`);
    process.exit(1);
  }
}
const wanted = (name) => !only.length || only.includes(name);

let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${label}`);
  if (!ok) failures++;
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const run = (args, env = {}, file = script) => new Promise((resolve) => {
  execFile(process.execPath, [file, ...args], { timeout: 300000, maxBuffer: 20 * 1024 * 1024, env: { ...process.env, ...env } }, (error, stdout, stderr) => {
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
const types = { ".html": "text/html; charset=utf-8", ".svg": "image/svg+xml", ".json": "application/json", ".js": "text/javascript", ".ttf": "font/ttf" };
let firstVisitor = true;
let tabs = 0;
const server = http.createServer((req, res) => {
  // The page with nothing to focus reports every Tab press.
  if (req.url === "/nofocus/tab") {
    tabs++;
    res.writeHead(204).end();
    return;
  }
  if (req.url.endsWith("/once.html")) {
    if (!firstVisitor && !/visited=1/.test(req.headers.cookie || "")) return req.socket.destroy();
    firstVisitor = false;
    res.setHeader("set-cookie", "visited=1");
  }
  // A film that starts and never ends, like a live stream or a very long download.
  if (req.url.endsWith("/forever.mp4")) {
    res.writeHead(200, { "content-type": "video/mp4" });
    if (req.method === "HEAD") res.end();
    else res.write(Buffer.alloc(1000));
    return;
  }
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
// --no-slow: only the bad, good and jumps parts need the slow second visit; the others would wait for nothing.
const slowToo = ["--json", "--no-axe", "--wait=200"];
const common = [...slowToo, "--no-slow"];

try {
  const bad = await run([`${base}/bad/index.html`, "--pages=2", ...slowToo, ...(wanted("bad") ? [] : ["--no-click", "--no-slow", "--pages=1"])]);
  if (bad.code === 2 && /no Chrome or Edge/.test(bad.stderr)) {
    if (process.env.UI_CHECK_REQUIRE_BROWSER === "1") check(false, "a browser to run the checks in (UI_CHECK_REQUIRE_BROWSER=1)");
    else console.log("skip: no Chrome or Edge on this computer, so the browser checks didn't run");
  } else {
    const result = parse(bad, "bad page");
    if (result && wanted("bad")) {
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

    const good = wanted("good") && await run([`${base}/good/index.html`, "--pages=2", ...slowToo]);
    const clean = good && parse(good, "good page");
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

    const trap = wanted("trap") && await run([`${base}/trap/index.html`, "--pages=1", ...common]);
    const trapped = trap && parse(trap, "trap page");
    if (trapped) check(trapped.findings.some((f) => f.level === "FAIL" && f.id === "keyboard-trap" && /Day/.test(f.name)), "trap page: a date field that never lets Tab go is still a keyboard trap");

    // A page where Tab lands nowhere: the walk stops after a few presses, and the clickable <div> is named.
    const nofocus = wanted("nofocus") && parse(await run([`${base}/nofocus/index.html`, "--pages=1", ...common]), "page with nothing to focus");
    if (nofocus) {
      check(nofocus.findings.some((f) => f.level === "FAIL" && f.id === "not-keyboard-reachable" && /Holidays too/.test(f.name)), "page with nothing to focus: its only control, a clickable <div>, is a FAIL");
      check(tabs >= 5 && tabs < 50, `page with nothing to focus: the Tab walk gives up after a few presses, not 250 (${tabs})`);
    }

    // Dark mode: the text is checked again with the system set to dark, on a page that has a dark mode.
    const dark = wanted("dark") && await run([`${base}/dark/index.html`, "--pages=1", ...common]);
    const night = dark && parse(dark, "dark page");
    if (night) {
      const where = (f) => `${f.name} ${f.selector}`;
      const darkLow = night.findings.filter((f) => f.id === "low-contrast-dark");
      check(darkLow.some((f) => f.level === "FAIL" && /Ovens open|note/.test(where(f))), "dark page: text that fails only in dark mode is a FAIL");
      check(!darkLow.some((f) => /Fresh bread|note-good/.test(where(f))), "dark page: dark-mode text that passes isn't reported");
      check(!night.findings.some((f) => f.id === "low-contrast"), "dark page: nothing is reported in light mode, where it all passes");
      const numbers = night.findings.filter((f) => f.id === "number-input");
      check(numbers.some((f) => f.level === "FAIL" && /phone/i.test(where(f))), "dark page: a phone number in a type=number field is a FAIL");
      check(numbers.some((f) => f.level === "WARN" && /price/i.test(where(f))), "dark page: a price in a type=number field is a WARN");
      check(!numbers.some((f) => /loaves|qty/i.test(where(f))), "dark page: a small count in a type=number field is fine");
    }

    // Between the phone and the desktop: a layout that scrolls sideways only at tablet widths.
    const mid = wanted("midwidth") && parse(await run([`${base}/midwidth/index.html`, "--pages=1", ...common]), "mid-width page");
    if (mid) {
      const wide = mid.findings.filter((f) => f.id === "overflow-mid");
      check(wide.some((f) => f.level === "FAIL" && /\b600\b/.test(f.detail) && /\b820\b/.test(f.detail) && /loaves/.test(f.detail)), `mid-width page: the sideways scroll from 600 to 820 px is a FAIL naming the grid${wide.length ? ` (${wide[0].detail})` : ""}`);
      check(!wide.some((f) => /\b1024\b|\b360\b/.test(f.detail)), "mid-width page: the widths where it fits (360, 1024) aren't listed");
      check(!mid.findings.some((f) => f.id === "overflow-320"), "mid-width page: nothing at 320 px, where it fits");
    }
    if (wanted("bad")) check(!(result?.findings || []).some((f) => f.id === "overflow-mid"), "bad page: the banner that already fails at 320 px isn't reported again at the wider widths");

    // A phone held sideways, the text spacing some readers set (WCAG 1.4.12), and 200% zoom (1.4.4).
    const spacing = wanted("spacing") && parse(await run([`${base}/spacing/index.html`, "--pages=1", ...common]), "spacing page");
    if (spacing) {
      const of = (id) => spacing.findings.filter((f) => f.id === id);
      check(of("landscape").some((f) => f.level === "FAIL" && /844/.test(f.detail) && /hero/.test(f.detail)), `spacing page: the one-screen hero that cuts off its text on a phone held sideways is a FAIL naming it (${of("landscape")[0]?.detail ?? "none"})`);
      check(!of("landscape").some((f) => /hours/.test(f.detail)), "spacing page: the hours card, which fits on a phone held sideways without the extra spacing, isn't named there (the spacing is taken off again)");
      check(of("text-spacing").some((f) => f.level === "FAIL" && /1\.4\.12/.test(f.detail) && /hours/.test(f.detail)), `spacing page: the fixed-height card that hides text under the reader's spacing is a FAIL naming it (${of("text-spacing")[0]?.detail ?? "none"})`);
      check(!of("text-spacing").some((f) => /hero/.test(f.detail)), "spacing page: the hero, which fits at 1280 x 800 with the spacing, isn't named for spacing");
      check(!spacing.findings.some((f) => /ticker/.test(`${f.selector} ${f.detail}`)), "spacing page: the ticker, cut off on purpose in every view, isn't named");
      check(!spacing.findings.some((f) => /\bku\b/.test(`${f.selector} ${f.detail}`)), "spacing page: the Sorani line isn't named, since letter spacing is left off Arabic-script text");
      check(of("zoom-text").some((f) => f.level === "WARN" && /1\.4\.4/.test(f.detail) && /h1/.test(f.detail)), `spacing page: the heading sized by the screen width alone, which doesn't grow at 200% zoom, is a WARN (${of("zoom-text")[0]?.detail ?? "none"})`);
      check(!of("zoom-text").some((f) => /\bp\b|hours/.test(f.detail)), "spacing page: text in rem, which grows with zoom, isn't named");
      check(!of("zoom-text").some((f) => /fluid/.test(f.detail)), "spacing page: a clamp() with a rem part and ends within 2.5 times isn't named, since zooming further doubles it");
      check(!of("zoom-text").some((f) => /deco/.test(f.detail)), "spacing page: decoration hidden from screen readers isn't named for zoom");
    }

    // A card made one big link by an ::after laid over it (a "stretched link"): the target is the card.
    const cards = wanted("cards") && parse(await run([`${base}/cards/index.html`, "--pages=1", ...common]), "cards page");
    if (cards) {
      const sized = cards.findings.filter((f) => f.id === "touch-target" || f.id === "small-target");
      check(!sized.some((f) => /stretch|Awat|Shilan|Rebin/.test(`${f.selector} ${f.name}`)), `cards page: a name link stretched over its whole card by ::after isn't reported as a small target (got ${sized.map((f) => `${f.id} ${f.name}`).join("; ") || "none"})`);
      check(sized.some((f) => /Prices/.test(f.name)), "cards page: the small link whose ::after is only an arrow, nudged with position: relative, is still reported");
      check(sized.some((f) => /Oven/.test(f.name)), "cards page: a small link positioned itself, whose ::after underline covers only the link, is still reported");
    }

    // The craft pass: counts on the rendered page, so "polished" is a number and not a look.
    const messy = wanted("craft") && parse(await run([`${base}/craft/messy/index.html`, "--pages=2", ...common]), "messy craft site");
    if (messy) {
      const of = (id) => messy.findings.filter((f) => f.id === id);
      const type = of("craft-type").find((f) => f.page === "/craft/messy/index.html");
      check(type?.level === "WARN" && /10 font sizes/.test(type.detail) && /6 font weights/.test(type.detail), `messy craft site: ten font sizes and six weights are a WARN that counts them (${type?.detail ?? "none"})`);
      check(/17\/18|15\/16|13\/14/.test(type?.detail ?? ""), "messy craft site: sizes a pixel or two apart are named as steps too close to read as levels");
      const spacing = of("craft-spacing")[0];
      check(spacing?.level === "WARN" && /4 px scale/.test(spacing.detail) && /14\.4/.test(spacing.detail), `messy craft site: spacing in odd rem fractions is a WARN that shows an off-scale value (${spacing?.detail ?? "none"})`);
      check(of("craft-motion").some((f) => f.level === "WARN" && /transition: all/.test(f.detail)), "messy craft site: transition: all is a WARN");
      const pagesDisagree = of("craft-pages")[0];
      check(pagesDisagree?.level === "WARN" && /corner/.test(pagesDisagree.detail) && /\b4\b/.test(pagesDisagree.detail) && /\b14\b/.test(pagesDisagree.detail), `messy craft site: the two pages' different corner roundings are a site WARN listing them (${pagesDisagree?.detail ?? "none"})`);
      check(!messy.findings.some((f) => /^craft/.test(f.id) && f.level === "FAIL"), "messy craft site: craft counts are never a FAIL (their lines are working rules, not standards)");
      const counts = messy.pages[0]?.craft;
      check(counts && counts.sizes?.length === 10 && counts.weights?.length === 6 && typeof counts.spacingOnScale === "number", `messy craft site: the page record carries the counts (${JSON.stringify(counts ?? null).slice(0, 160)})`);
    }
    const tidy = wanted("craft") && parse(await run([`${base}/craft/tidy/index.html`, "--pages=2", ...common]), "tidy craft site");
    if (tidy) {
      const craft = tidy.findings.filter((f) => /^craft/.test(f.id));
      check(craft.length === 0, `tidy craft site: nothing reported, though its section padding comes from clamp() and its button is round (got ${craft.map((f) => `${f.id}: ${f.detail}`).join("; ") || "none"})`);
      const seen = tidy.pages.map((pg) => pg.page);
      check(seen.length === 2 && seen.some((s) => /second\.html$/.test(s)) && !seen.some((s) => /\/$/.test(s)), `tidy craft site: ./ and index.html are one page, checked once, so the two-page budget reaches second.html (checked: ${seen.join(", ")})`);
      check(tidy.pages[0]?.craft?.spacingOnScale === 100, `tidy craft site: all fixed spacing is on the 4 px scale (${tidy.pages[0]?.craft?.spacingOnScale})`);
    }

    // The first screen at 1280 x 800: the headline and the main button are in view before any scrolling.
    const first = wanted("first") && parse(await run([`${base}/first/index.html`, "--pages=7", "--no-click", ...common]), "first-screen pages");
    if (first) {
      const on = (file) => first.findings.filter((f) => f.id === "first-screen" && f.page.endsWith(`/${file}`));
      check(first.pages.length === 7, `first-screen pages: all seven were checked (${first.pages.length})`);
      const low = on("picture-first.html")[0];
      check(low?.level === "WARN" && /headline/.test(low.detail) && /Visit the bakery/.test(low.detail) && /1280 x 800/.test(low.detail), `picture first: the headline and the button below the first screen are a WARN naming both (${low?.detail ?? "none"})`);
      const button = on("button-low.html")[0];
      check(button?.level === "WARN" && /See the menu/.test(button.detail) && !/headline/.test(button.detail), `button low: only the main button is named, since the headline is in view (${button?.detail ?? "none"})`);
      const quiet = { "index.html": "both are in view", "sections.html": "a plain link isn't a button, and the button further down stands under another heading", "header.html": "the same link is a button in the header, in view", "form.html": "a form's button belongs after its fields", "article.html": "a small button at the end of a long text isn't the page's main action" };
      for (const [file, why] of Object.entries(quiet)) check(!on(file).length, `${file}: nothing about the first screen, because ${why}${on(file).length ? ` (got ${on(file)[0].detail})` : ""}`);
    }

    // Long names, emails and amounts in the places people or a database fill in.
    const long = wanted("long") && parse(await run([`${base}/long/index.html`, "--pages=2", "--no-click", ...common]), "long-text pages");
    if (long) {
      const all = long.findings.filter((f) => f.id === "long-text");
      const on = all.filter((f) => f.page.endsWith("/index.html"));
      const found = (pattern) => on.find((f) => pattern.test(`${f.selector} ${f.detail}`));
      const shown = on.map((f) => `${f.selector}: ${f.detail}`).join(" | ") || "none";
      check(all.every((f) => f.level === "WARN"), "long-text pages: always a WARN, because the values are ui-check's own, not the page's");
      const breaks = [
        [/\.baker.*long name.*squeezes.*\.face.*from 48 to \d+ px/, "a long name squeezes the round picture"],
        [/\.shift.*long name.*sticks \d+ px out of/, "a name that may not wrap sticks out of its card"],
        [/\.dish.*long name.*cut off/, "a card of fixed height cuts the name off"],
        [/\.contact.*long email.*sticks \d+ px out of/, "an email with no place to break sticks out of its card"],
        [/\.order.*long name.*runs over.*\.price/, "a long name runs under the price"],
        [/\.sold.*long amount.*sticks \d+ px out of.*\.label/, "an amount outgrows its fixed-width label"],
        [/\.guest.*long name.*[ەێۆڕڵ].*sticks \d+ px out of/, "a Sorani name gets a long Sorani name, and sticks out on the left"],
        [/\.wide.*long name.*sticks \d+ px out of.*\b1280 px/, "five columns break only on the desktop"],
        [/scrolls? sideways[^:]*sticking out: [^,]*\.week \(to \d+ px\):/, "a table of amounts makes the page scroll sideways, and only the table is named, not what sticks out inside a box that scrolls"],
      ];
      for (const [pattern, label] of breaks) check(found(pattern), `long-text page: ${label}${found(pattern) ? "" : ` (got ${shown})`}`);
      check(!/\.wide[^|]*\b360 px/.test(shown), "long-text page: the five columns aren't blamed at 360 px, where they are one");
      check(on.length <= 12, `long-text page: the three alike items of a list give one finding, not three (${on.length} findings)`);
      const steady = all.filter((f) => f.page.endsWith("/steady.html"));
      check(long.pages.length === 2 && !steady.length, `steady page: nothing reported for text that wraps or ends in an ellipsis, a table that scrolls, or fixed words (menu, buttons, steps, years, phones, a ticker) (got ${steady.map((f) => `${f.selector}: ${f.detail}`).join(" | ") || "none"})`);
    }

    // What jumps while the page loads on a slow phone, on a first visit.
    const jumps = wanted("jumps") && parse(await run([`${base}/jumps/index.html`, "--pages=6", "--no-click", ...slowToo]), "jumping pages");
    if (jumps) {
      const on = (file) => jumps.findings.filter((f) => f.id === "layout-shift" && f.page.endsWith(`/${file}`));
      const score = (file) => jumps.pages.find((p) => p.page.endsWith(`/${file}`))?.slowPhone?.shift;
      const picture = on("picture.html")[0];
      check(picture?.level === "FAIL" && /p\.story/.test(picture.detail) && /3\d\d px down/.test(picture.detail) && /img\.oven/.test(picture.detail) && /width and height/.test(picture.detail), `picture with no size: the jump is a FAIL naming what moved, how far, the picture and the fix (${picture?.detail ?? "none"}; ${score("picture.html")})`);
      const late = on("late.html")[0];
      check(late?.level === "WARN" && /div\.welcome/.test(late.detail) && /180 px down/.test(late.detail), `late notice: seen though only a first-time visitor gets it, a WARN naming the notice (${late?.detail ?? "none"}; ${score("late.html")})`);
      const font = on("font.html")[0];
      check(font?.level === "WARN" && /Wide Test/.test(font.detail) && /size-adjust/.test(font.detail), `late font: a WARN naming the font and the fix (${font?.detail ?? "none"}; ${score("font.html")})`);
      check(!on("steps.html").length && score("steps.html") > 0.05 && score("steps.html") < 0.1, `two small jumps over a second apart: measured and not added up (${score("steps.html")}; ${on("steps.html")[0]?.detail ?? "nothing reported"})`);
      check(!on("index.html").length && score("index.html") < 0.01, `steady page: late things with their space kept, an overlay and a slide-in aren't jumps (${score("index.html")}; ${on("index.html")[0]?.detail ?? "nothing reported"})`);
      const classy = on("class.html")[0];
      check(/put the class "ready" on <html>/.test(classy?.detail) && /<head>/.test(classy?.detail), `a class that a script puts on <html> is blamed, not what changed along with it (${classy?.detail ?? "none"})`);
      const still = jumps.pages.find((p) => p.page.endsWith("/index.html"))?.slowPhone;
      check(still?.finished === true, `steady page: a film that never finishes downloading doesn't keep the check waiting (finished: ${still?.finished})`);
    }
    const dev = wanted("jumps") && parse(await run([`${base}/jumps/dev.html`, "--pages=1", "--no-click", ...slowToo]), "page from a development server");
    if (dev) {
      const shift = dev.findings.filter((f) => f.id === "layout-shift");
      check(shift.length === 1 && shift[0].level === "UNVERIFIED" && /development server/.test(shift[0].detail), `page from a development server: loading isn't measured, and the report says why (${shift.map((f) => `${f.level} ${f.detail}`).join("; ") || "none"})`);
    }
    const once = wanted("jumps") && parse(await run([`${base}/jumps/once.html`, "--pages=1", "--no-click", ...slowToo]), "page that opens for one visitor only");
    if (once) {
      const said = once.findings.filter((f) => f.id === "layout-shift");
      check(said.length === 1 && said[0].level === "UNVERIFIED" && /once\.html didn't open/.test(said[0].detail) && !once.pages[0].slowPhone, `a page that doesn't open on the slow visit is UNVERIFIED, not steady (${said[0]?.detail ?? `nothing reported, layout shift ${once.pages[0].slowPhone?.shift}`})`);
    }
    const skipped = wanted("jumps") && parse(await run([`${base}/jumps/picture.html`, "--pages=1", "--no-click", ...common]), "jumping page with --no-slow");
    if (skipped) check(!skipped.findings.some((f) => f.id === "layout-shift") && !skipped.pages[0]?.slowPhone, "--no-slow: the slow second visit is left out");

    // Test builds often check a page as a file: the light and dark passes must hold there too.
    const asFile = wanted("dark") && parse(await run([path.join(root, "dark", "index.html"), "--pages=1", ...common]), "dark page as a file");
    if (asFile) {
      check(asFile.pages[0]?.darkMode === true, "dark page as a file: its dark mode is found");
      check(asFile.findings.some((f) => f.level === "FAIL" && f.id === "low-contrast-dark"), "dark page as a file: the dark-mode contrast fault is a FAIL");
      check(!asFile.findings.some((f) => f.id === "low-contrast"), "dark page as a file: nothing in light mode");
    }

    // axe-core: with no copy in the project, ui-check fetches the pinned version once and runs it
    // only if its SHA-256 matches.
    const cache = wanted("axe") && fs.mkdtempSync(path.join(os.tmpdir(), "ui-check-axe-test-"));
    const withRealAxe = ["--pages=1", "--json", "--wait=200", "--no-slow"];
    if (wanted("axe")) try {
      const fake = await run([`${base}/good/index.html`, ...withRealAxe], { UI_CHECK_AXE_URL: `${base}/axe-tampered.js`, UI_CHECK_AXE_CACHE: cache });
      const faked = parse(fake, "a fetched axe that isn't the real one");
      if (faked) {
        check(faked.accessibility === "basic checks", `a fetched axe whose SHA-256 doesn't match never runs (accessibility: ${faked.accessibility})`);
        check(faked.findings.some((f) => f.level === "UNVERIFIED" && f.id === "axe" && /SHA-256/.test(f.detail)), "a fetched axe that doesn't match: the report says why");
      }
      fs.copyFileSync(path.join(root, "axe-tampered.js"), path.join(cache, "axe.min.js"));
      const cached = parse(await run([`${base}/good/index.html`, ...withRealAxe, "--no-click"], { UI_CHECK_AXE_URL: `${base}/axe-tampered.js`, UI_CHECK_AXE_CACHE: cache }), "a changed axe in the cache");
      if (cached) check(cached.accessibility === "basic checks", `a changed copy already in the cache never runs either (accessibility: ${cached.accessibility})`);
    } finally {
      fs.rmSync(cache, { recursive: true, force: true });
    }
    const axeGood = wanted("axe") && await run([`${base}/good/index.html`, ...withRealAxe]);
    const withAxe = axeGood && parse(axeGood, "good page with axe");
    if (withAxe && withAxe.accessibility === "basic checks" && !process.env.CI) {
      console.log(`skip: axe-core couldn't be fetched here, so the checks with axe didn't run (${withAxe.findings.find((f) => f.id === "axe")?.detail})`);
    } else if (withAxe) {
      check(withAxe.accessibility === "axe 4.14.1", `with no axe-core in the project, ui-check fetches axe 4.14.1 and runs it (accessibility: ${withAxe.accessibility})`);
      check(withAxe.summary.fail === 0, `good page: no FAIL with axe either${withAxe.summary.fail ? `: ${withAxe.findings.filter((f) => f.level === "FAIL").map((f) => `${f.id} ${f.selector} ${f.detail}`).join("; ")}` : ""}`);
      const axeDark = parse(await run([`${base}/dark/index.html`, ...withRealAxe]), "dark page with axe");
      if (axeDark) {
        check(axeDark.findings.some((f) => f.level === "FAIL" && f.id === "axe:color-contrast-dark" && /note/.test(f.selector)), "dark page with axe: axe reports the dark-mode contrast too");
        check(!axeDark.findings.some((f) => f.id === "axe:color-contrast"), "dark page with axe: nothing in light mode");
      }
      const fill = parse(await run([`${base}/fill/index.html`, ...withRealAxe]), "page with words that light up");
      if (fill) {
        const contrast = fill.findings.filter((f) => f.id === "axe:color-contrast");
        check(contrast.some((f) => f.level === "WARN" && /span/.test(f.selector) && /reduced motion/.test(f.detail)), "words faint only while a motion effect runs: a WARN that says so");
        check(!contrast.some((f) => f.level === "FAIL" && /span/.test(f.selector)), "words faint only while a motion effect runs: not a FAIL");
        check(contrast.some((f) => f.level === "FAIL" && /faint/.test(f.selector)), "text that is faint with reduced motion too stays a FAIL");
      }
    }

    const file = wanted("file") && await run([path.join(root, "good", "index.html"), "--pages=1", ...slowToo]);
    const fromFile = file && parse(file, "page opened as a file");
    if (fromFile) {
      check(file.code === 0 && fromFile.summary.fail === 0, `a page opened as a file works too (exit ${file.code})`);
      check(fromFile.findings.some((f) => f.level === "UNVERIFIED" && f.id === "layout-shift" && /file/.test(f.detail)), "a page opened as a file: loading isn't measured, since nothing arrives slowly from a disk, and the report says so");
    }

    // Nothing stays in the temp folder: not the folder of a browser that stops at the start, not the folder of
    // one that did its work (its helpers use it a while longer, 19 s on a busy laptop, and Windows can't delete a
    // folder in use), and not what the browser downloads for itself. world-stills.mjs starts its browser the same way.
    if (wanted("temp")) await Promise.all([["ui-check", 0, "--pages=1", "--no-click", ...common], ["world-stills", 1]].map(async ([name, code, ...options]) => {
      const temp = fs.mkdtempSync(path.join(os.tmpdir(), "ui-check-temp-test-"));
      const start = (env) => run([`${base}/good/index.html`, ...options], { TEMP: temp, TMP: temp, TMPDIR: temp, ...env }, path.join(here, "..", `${name}.mjs`));
      // Off Windows the browser keeps its own temporary files in /tmp, which the system empties.
      const left = () => fs.readdirSync(temp).filter((n) => process.platform === "win32" || n.startsWith(`${name}-`)).join(", ");

      // Node in place of the browser: it refuses the browser's options and stops.
      const stopped = await start({ UI_CHECK_BROWSER: process.execPath });
      check(/stopped at start/.test(stopped.stderr) && !left(), `${name}: a browser that stops at the start leaves nothing in the temp folder${left() && ` (left: ${left()})`}`);

      let ended = null;
      start().then((r) => { ended = r; });
      const until = async (what) => { while (!ended && !what()) await sleep(50); };
      const ready = () => fs.readdirSync(temp).map((n) => path.join(temp, n, "DevToolsActivePort")).find((f) => fs.existsSync(f));
      await until(ready);
      const port = ready();
      const busy = port && path.join(path.dirname(port), "zz-busy");
      if (busy) fs.mkdirSync(busy);
      const helper = busy && spawn(process.execPath, ["-e", "setTimeout(() => {}, 120000)"], { cwd: busy, stdio: "ignore" });
      // The first try to delete takes the rest of the folder away and stops at the part in use.
      await until(() => !fs.existsSync(port));
      await sleep(12000);
      if (helper) helper.kill();
      await until(() => false);
      check(helper && ended.code === code && !left(), `${name}: nothing stays in the temp folder, also when a program still used the browser's folder as it closed (exit ${ended.code}${left() && `; left: ${left()}`})`);
      await fs.promises.rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    }));
  }
} finally {
  server.close();
}

if (failures) {
  console.log(`\n${failures} check${failures === 1 ? "" : "s"} failed`);
  process.exit(1);
}
console.log("\nAll ui-check tests pass.");
