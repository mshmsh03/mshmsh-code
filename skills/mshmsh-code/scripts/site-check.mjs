#!/usr/bin/env node
// site-check.mjs: does a built web site carry what a finished site ships with? It reads the
// folder that goes to the host (no browser, no network) and reports, page by page: the head
// (charset first, viewport, a title and description of its own, an absolute canonical, an
// absolute og:image for link previews), lang and dir (right to left for Kurdish, Arabic and
// Persian), one h1, pages kept out of search by noindex, markup HTML doesn't close (<div/>),
// hreflang sets, the icons, robots.txt and sitemap.xml. Run it on the built output (dist/,
// build/, public/ or the site folder), before every release.
//
// Usage:
//   node site-check.mjs <folder> [--json]
//
// FAIL: the site ships broken (no preview picture, shut out of search, a page that breaks).
// WARN: worth a look (a rule from Google's own pages, or a missing extra). Exit code: 0 nothing
// failed, 1 something failed, 2 it couldn't run.

import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const json = args.includes("--json");
const folder = args.find((a) => !a.startsWith("--"));
const unknown = args.find((a) => a.startsWith("--") && a !== "--json");
if (unknown) fail2(`unknown option ${unknown}`);
if (!folder) fail2("give the built site's folder: node site-check.mjs dist");
if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) fail2(`no such folder: ${folder}`);

function fail2(message) {
  console.error(`site-check: ${message}`);
  process.exit(2);
}

const results = [];
const report = (level, file, check, message) => results.push({ level, file, check, message });

// Every .html file, the ones at the top first, then by path.
const pages = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith(".html")) pages.push(path.relative(folder, full).split(path.sep).join("/"));
  }
})(folder);
pages.sort((a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b));

const read = (file) => fs.readFileSync(path.join(folder, file), "utf8");
const exists = (file) => fs.existsSync(path.join(folder, file));
const attrs = (tag) => {
  const out = {};
  for (const m of tag.matchAll(/([\w:-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g)) out[m[1].toLowerCase()] = m[3] ?? m[4] ?? m[5];
  return out;
};
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, "gi"))].map((m) => attrs(m[0]));
const absolute = (url) => /^https?:\/\//i.test(url ?? "");
// Languages written right to left (primary subtag).
const RTL = new Set(["ar", "ckb", "fa", "he", "ur", "ps", "sd", "yi", "dv", "ug"]);
// Elements HTML never needs closed; any other element written <x/> stays open.
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);

const titles = new Map();
const descriptions = new Map();
const linked = new Set();
const noindexed = new Set();

for (const file of pages) {
  const html = read(file);
  const head = (html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i) ?? [, ""])[1];
  const metas = tags(head, "meta");
  const links = tags(head, "link");
  const meta = (key, value) => metas.find((m) => (m[key] ?? "").toLowerCase() === value);

  const first = head.match(/<(?!!--)(\w+)\b[^>]*>/);
  if (!metas.some((m) => "charset" in m)) report("FAIL", file, "charset", 'no <meta charset="utf-8">: Kurdish and Arabic text can turn to garbage');
  else if (!first || first[1].toLowerCase() !== "meta" || !/charset/i.test(first[0])) report("WARN", file, "charset", "<meta charset> should come first in <head> (within the first 1024 bytes)");

  if (!meta("name", "viewport")) report("FAIL", file, "viewport", 'no <meta name="viewport">: phones show the page shrunk to desktop width');

  const title = (head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) ?? [, ""])[1].trim();
  if (!title) report("FAIL", file, "title", "no <title>");
  else if (titles.has(title)) report("WARN", file, "title", `the same title as ${titles.get(title)}: each page needs its own`);
  else titles.set(title, file);

  // An error page (404.html, 500.html) is never meant to be found: it carries noindex and needs no
  // description, canonical or preview picture.
  const errorPage = /(^|\/)(404|500)\.html$/.test(file);
  if (!errorPage) {
    const description = meta("name", "description")?.content?.trim();
    if (!description) report("WARN", file, "description", "no meta description: search results make one up");
    else if (descriptions.has(description)) report("WARN", file, "description", `the same description as ${descriptions.get(description)}`);
    else descriptions.set(description, file);

    const canonical = links.find((l) => (l.rel ?? "").toLowerCase() === "canonical")?.href;
    if (!canonical) report("WARN", file, "canonical", "no canonical link");
    else if (!absolute(canonical)) report("WARN", file, "canonical", `canonical "${canonical}" should be an absolute URL (https://…)`);

    const image = meta("property", "og:image")?.content;
    if (!image) report("WARN", file, "og:image", "no og:image: a shared link shows no picture");
    else if (!absolute(image)) report("FAIL", file, "og:image", `og:image "${image}" must be an absolute URL (https://…): link previews can't load a relative one`);
  }

  const htmlTag = attrs(html.match(/<html\b[^>]*>/i)?.[0] ?? "");
  const lang = (htmlTag.lang ?? "").toLowerCase();
  if (!lang) report("FAIL", file, "lang", "no lang on <html>: screen readers guess the language and pronounce it wrong");
  else if (RTL.has(lang.split("-")[0]) && (htmlTag.dir ?? "").toLowerCase() !== "rtl") report("FAIL", file, "dir", `lang="${htmlTag.lang}" is written right to left: add dir="rtl" to <html>`);

  const robots = (meta("name", "robots")?.content ?? "") + " " + (meta("name", "googlebot")?.content ?? "");
  if (/noindex/i.test(robots)) {
    noindexed.add(file);
    if (!errorPage) report("FAIL", file, "noindex", "this page carries noindex, so search engines drop it (right on a staging copy, never on the live site)");
  }

  const body = html.replace(/<(svg|math)\b[\s\S]*?<\/\1>/gi, "").replace(/<!--[\s\S]*?-->/g, "");
  for (const m of body.matchAll(/<([a-z][\w-]*)\b[^>]*?\/>/gi)) {
    if (!VOID.has(m[1].toLowerCase())) report("FAIL", file, "markup", `${m[0].slice(0, 60)}: HTML doesn't close <${m[1]}> this way, so everything after it lands inside it`);
  }

  const h1 = (body.match(/<h1\b/gi) ?? []).length;
  if (h1 !== 1) report("WARN", file, "h1", `${h1} <h1> elements: a page reads best with one`);

  const alternates = links.filter((l) => (l.rel ?? "").toLowerCase() === "alternate" && l.hreflang);
  for (const alt of alternates) {
    const code = alt.hreflang.toLowerCase();
    const primary = code.split("-")[0];
    if (code !== "x-default" && primary.length !== 2) {
      const hint = primary === "ckb" ? ' (Sorani is "ku" there; keep lang="ckb" on <html>)' : "";
      report("WARN", file, "hreflang", `hreflang="${alt.hreflang}": Google's rule is ISO 639-1 language codes${hint}`);
    }
    if (!absolute(alt.href)) report("WARN", file, "hreflang", `hreflang="${alt.hreflang}" href "${alt.href}" should be an absolute URL`);
  }
  if (alternates.length && !alternates.some((a) => a.hreflang.toLowerCase() === "x-default")) report("WARN", file, "hreflang", 'the language versions have no hreflang="x-default"');

  for (const l of links) {
    const rel = (l.rel ?? "").toLowerCase();
    if (!/icon/.test(rel) || !l.href) continue;
    linked.add(rel.includes("apple-touch-icon") ? "apple-touch-icon" : "icon");
    if (!absolute(l.href) && !exists(l.href.startsWith("/") ? l.href.slice(1) : path.posix.join(path.posix.dirname(file), l.href))) {
      report("FAIL", file, "icons", `${l.href} is linked as an icon but isn't in the folder`);
    }
  }
}

// The icons, for the whole site.
if (!linked.has("icon") && !exists("favicon.ico")) report("WARN", "(site)", "icons", "no favicon: link one (an SVG and a 32 px favicon.ico) or put favicon.ico at the top");
if (!linked.has("apple-touch-icon") && !exists("apple-touch-icon.png")) report("WARN", "(site)", "icons", "no apple-touch-icon (180 x 180 PNG): phones show a letter or a screenshot when the site is saved");

// robots.txt
if (!exists("robots.txt")) report("WARN", "(site)", "robots", "no robots.txt");
else {
  const robots = read("robots.txt");
  let everyone = false;
  for (const line of robots.split(/\r?\n/)) {
    const [key, ...rest] = line.split(":");
    const value = rest.join(":").trim();
    if (/^user-agent$/i.test(key.trim())) everyone = value === "*";
    else if (everyone && /^disallow$/i.test(key.trim()) && value === "/") report("FAIL", "robots.txt", "robots", "Disallow: / shuts every search engine out of the whole site (and it doesn't remove pages already found: that takes noindex)");
  }
  if (!/^\s*sitemap\s*:/im.test(robots)) report("WARN", "robots.txt", "robots", "no Sitemap: line pointing to the sitemap");
}

// sitemap.xml
if (!exists("sitemap.xml")) report("WARN", "(site)", "sitemap", "no sitemap.xml");
else {
  const sitemap = read("sitemap.xml");
  if (/<(priority|changefreq)>/i.test(sitemap)) report("WARN", "sitemap.xml", "sitemap", "<priority> and <changefreq> are ignored by Google: leave them out, and keep <lastmod> true");
  const listed = new Set();
  for (const m of sitemap.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)) {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(m[1]).pathname);
    } catch {
      report("FAIL", "sitemap.xml", "sitemap", `"${m[1]}" isn't an absolute URL`);
      continue;
    }
    const rel = pathname.replace(/^\//, "");
    const file = [rel.endsWith("/") || rel === "" ? `${rel}index.html` : null, `${rel}.html`, `${rel}/index.html`, rel].find((f) => f && exists(f));
    if (!file) report("FAIL", "sitemap.xml", "sitemap", `${m[1]} is listed but there is no page for ${pathname}`);
    else {
      listed.add(file);
      if (noindexed.has(file)) report("WARN", "sitemap.xml", "sitemap", `${m[1]} is listed but carries noindex`);
    }
  }
  for (const file of pages) {
    if (!listed.has(file) && !noindexed.has(file) && !/(^|\/)(404|500)\.html$/.test(file)) report("WARN", file, "sitemap", "not in sitemap.xml");
  }
}

const failed = results.filter((r) => r.level === "FAIL").length;
const warned = results.filter((r) => r.level === "WARN").length;
if (json) console.log(JSON.stringify({ folder, pages: pages.length, failed, warned, results }, null, 2));
else {
  const width = Math.max(4, ...results.map((r) => r.file.length));
  for (const r of results) console.log(`${r.level.padEnd(4)}  ${r.file.padEnd(width)}  ${r.check}: ${r.message}`);
  console.log(`\n${pages.length} pages: ${failed} failed, ${warned} to look at.`);
}
process.exit(failed ? 1 : 0);
