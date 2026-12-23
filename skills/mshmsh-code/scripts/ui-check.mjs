#!/usr/bin/env node
// ui-check.mjs: does everything on the page work? It opens a local web app in headless Chrome or
// Edge, presses every button, checks every same-site link, walks the page with Tab, and reports
// dead controls, broken links, keyboard and focus problems, console errors, layouts that break
// at 320 px and at the widths between the phone and the desktop (360 to 1024), text cut off on a
// phone held sideways or under the text spacing some readers set, text that can't reach twice
// its size even at 500% zoom, small targets, number fields that lose what people type, and accessibility with
// axe-core, checked again in dark mode when the page has one. It also counts the craft signs on each page
// and across pages: font sizes, weights, spacing off a 4 px scale, corners, button heights, colours. And it looks at three things
// that visitors meet and the maker doesn't: what jumps while the page loads on a slow phone, on a first visit; what a long name,
// email or amount breaks in a list or a table; and a headline or a main button below the first screen. No dependencies: it drives the
// browser over the DevTools protocol (needs Node 22+). With no axe-core in the project it fetches
// axe-core's own file once from jsDelivr, at the version pinned below, and runs it only if its
// SHA-256 matches (--no-axe: nothing is fetched, only the basic checks run).
//
// It presses buttons, so run it on a local copy with test data, never on production.
// Controls whose name sounds destructive (delete, remove, pay, log out, in English, Kurdish and
// Arabic) are skipped unless --skip says otherwise. Requests that would leave this computer
// (opening another site, sending data to one) are blocked and reported.
//
// Usage:
//   node ui-check.mjs <url-or-html-file> [options]
// Options:
//   --pages=5          check up to this many same-site pages, following links (1 = this page only)
//   --no-click         don't press anything (links, keyboard, layout and accessibility still run)
//   --skip=REGEX       don't press controls whose name matches (case-insensitive); --skip= presses all
//   --axe=FILE         the axe.min.js to run (default: the project's node_modules/axe-core, else the
//                      pinned copy fetched once into a cache)
//   --no-axe           only the basic accessibility checks; nothing is fetched
//   --width=1280       desktop width for the checks (the phone pass is always 320 px)
//   --wait=500         extra milliseconds after each page load (raise it for slow single-page apps)
//   --click-wait=700   milliseconds to watch for an effect after each press
//   --max-presses=40   presses per page at most
//   --no-slow          leave out the first visit on a slow phone (it adds about 5 to 25 seconds a page;
//                      a development server and a file from the disk are never measured)
//   --json             print the results as JSON
//   --allow-remote     allow a URL that isn't on this computer (a test copy, never production)
//
// Exit code: 0 nothing failed, 1 something failed, 2 it couldn't run.

import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const DEFAULT_SKIP = [
  "delete", "remove", "erase", "\\bpay", "checkout", "purchase", "log ?out", "sign ?out", "unsubscribe",
  // Sorani Kurdish: delete, delete it, remove, payment, log out
  "سڕینەوە", "بسڕەوە", "لابردن", "پارەدان", "دەرچوون",
  // Arabic: delete, remove, pay, log out
  "حذف", "إزالة", "ازالة", "دفع", "تسجيل الخروج",
].join("|");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function die(message) {
  console.error(`ui-check: ${message}`);
  process.exit(2);
}

function parseArgs(argv) {
  const o = {
    pages: 5, click: true, skip: DEFAULT_SKIP, axe: null, width: 1280, wait: 500,
    clickWait: 700, maxPresses: 40, slow: true, json: false, allowRemote: false, target: null,
  };
  for (const arg of argv) {
    if (!arg.startsWith("--")) {
      if (o.target) die(`give one URL or file, not "${o.target}" and "${arg}"`);
      o.target = arg;
      continue;
    }
    const eq = arg.indexOf("=");
    const key = eq === -1 ? arg.slice(2) : arg.slice(2, eq);
    const val = eq === -1 ? null : arg.slice(eq + 1);
    const num = () => {
      const n = Number(val);
      if (val === null || !Number.isFinite(n) || n < 0) die(`--${key} needs a number, like --${key}=5`);
      return n;
    };
    switch (key) {
      case "pages": o.pages = Math.max(1, Math.floor(num())); break;
      case "no-click": o.click = false; break;
      case "skip": o.skip = val ?? ""; break;
      case "axe": o.axe = val; break;
      case "no-axe": o.axe = false; break;
      case "width": o.width = Math.max(320, Math.floor(num())); break;
      case "wait": o.wait = num(); break;
      case "click-wait": o.clickWait = num(); break;
      case "max-presses": o.maxPresses = Math.floor(num()); break;
      case "no-slow": o.slow = false; break;
      case "json": o.json = true; break;
      case "allow-remote": o.allowRemote = true; break;
      case "help": {
        const head = fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n");
        console.log(head.slice(1, head.findIndex((l) => l.startsWith("import"))).map((l) => l.replace(/^\/\/ ?/, "")).join("\n"));
        process.exit(0);
      }
      // falls through only if exit is mocked
      default: die(`unknown option --${key} (see --help)`);
    }
  }
  if (!o.target) die("give the URL or HTML file to check, like: node ui-check.mjs http://localhost:3000");
  return o;
}

function toUrl(target) {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(target) || target.startsWith("file:")) {
    try { return new URL(target); } catch { return null; }
  }
  if (fs.existsSync(target)) return pathToFileURL(path.resolve(target));
  if (/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(target)) return new URL(`http://${target}`);
  return null;
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);
const isLocal = (u) => u.protocol === "file:" || LOCAL_HOSTS.has(u.hostname) || u.hostname.endsWith(".localhost");

// The axe-core fetched when the project has none: its own file, at this version and hash.
// Common phone, tablet and small-laptop widths between the 320 px phone pass and the desktop.
const SWEEP = [360, 390, 414, 600, 768, 820, 1024];
const AXE = { version: "4.14.1", sha256: "29348999450cdf2849a8e70b7912fc2da85a849da39c0d0d5394f51d4a9ed95c" };

async function findAxe(explicit, start) {
  if (explicit === false) return { file: null, why: "--no-axe: only the basic accessibility checks ran" };
  if (explicit) {
    if (!fs.existsSync(explicit)) die(`--axe: ${explicit} doesn't exist`);
    return { file: explicit };
  }
  const roots = [process.cwd()];
  if (start.protocol === "file:") roots.push(path.dirname(fileURLToPath(start)));
  for (const root of roots) {
    for (let dir = root; ; dir = path.dirname(dir)) {
      const file = path.join(dir, "node_modules", "axe-core", "axe.min.js");
      if (fs.existsSync(file)) return { file };
      if (path.dirname(dir) === dir) break;
    }
  }
  // None in the project (a static site has no node_modules): fetch the pinned file once into a
  // cache, and run it only if its SHA-256 matches, so a changed or tampered copy never runs.
  const sha = (buffer) => crypto.createHash("sha256").update(buffer).digest("hex");
  const dir = process.env.UI_CHECK_AXE_CACHE || path.join(os.tmpdir(), `mshmsh-code-axe-${AXE.version}`);
  const file = path.join(dir, "axe.min.js");
  if (fs.existsSync(file) && sha(fs.readFileSync(file)) === AXE.sha256) return { file };
  const url = process.env.UI_CHECK_AXE_URL || `https://cdn.jsdelivr.net/npm/axe-core@${AXE.version}/axe.min.js`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`the download answered ${res.status}`);
    const body = Buffer.from(await res.arrayBuffer());
    if (sha(body) !== AXE.sha256) throw new Error("the downloaded file's SHA-256 doesn't match the pinned one, so it wasn't run");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, body);
    return { file };
  } catch (e) {
    return { file: null, why: `axe-core ${AXE.version} couldn't be fetched (${e.message}), so only the basic accessibility checks ran (npm i -D axe-core, or --axe=path/to/axe.min.js)` };
  }
}

function findBrowser() {
  const fromEnv = process.env.UI_CHECK_BROWSER || process.env.CHROME_PATH;
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv;
  const candidates = [];
  if (process.platform === "win32") {
    const pf = process.env.PROGRAMFILES || "C:\\Program Files";
    const pf86 = process.env["PROGRAMFILES(X86)"] || "C:\\Program Files (x86)";
    const local = process.env.LOCALAPPDATA || "";
    candidates.push(
      `${pf}\\Google\\Chrome\\Application\\chrome.exe`, `${pf86}\\Google\\Chrome\\Application\\chrome.exe`,
      `${local}\\Google\\Chrome\\Application\\chrome.exe`, `${pf86}\\Microsoft\\Edge\\Application\\msedge.exe`,
      `${pf}\\Microsoft\\Edge\\Application\\msedge.exe`,
    );
  } else if (process.platform === "darwin") {
    candidates.push(
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/Applications/Chromium.app/Contents/MacOS/Chromium",
    );
  } else {
    for (const name of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge"]) {
      for (const dir of (process.env.PATH || "").split(path.delimiter)) if (dir) candidates.push(path.join(dir, name));
    }
  }
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

// Stops the browser and deletes its folder. The browser's helpers use files there a while longer, and Windows
// can't delete a file in use: under a second as a rule, 19 s with eight browsers side by side. rmSync gives up
// at once there, also with maxRetries, and can return without an error while the folder is still there, so try
// until it is gone.
async function closeBrowser({ proc, profile }) {
  try { proc.kill(); } catch {}
  const until = Date.now() + 60000;
  for (;;) {
    await sleep(100);
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
    if (!fs.existsSync(profile)) return;
    if (Date.now() > until) return console.error(`ui-check: could not delete the browser's folder ${profile}: something still uses it`);
  }
}

async function launch(exe) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "ui-check-"));
  // --enable-unsafe-swiftshader lets WebGL draw on a computer without a graphics card (CI, a server),
  // so a page's 3D is checked there too and not only its fallback. With a graphics card it does
  // nothing. It is only unsafe for untrusted pages, and this opens the page it is given.
  const args = [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run",
    "--no-default-browser-check", "--disable-extensions", "--disable-sync", "--mute-audio",
    "--disable-background-networking", "--enable-unsafe-swiftshader", "about:blank",
  ];
  if (process.getuid?.() === 0) args.push("--no-sandbox");
  // On Windows the browser also downloads parts of its own straight into Temp and leaves them there when it
  // closes early. TEMP and TMP send them to its folder, which is deleted at the end.
  const proc = spawn(exe, args, { stdio: "ignore", env: { ...process.env, TEMP: profile, TMP: profile } });
  const portFile = path.join(profile, "DevToolsActivePort");
  const deadline = Date.now() + 30000;
  for (;;) {
    if (fs.existsSync(portFile)) {
      const lines = fs.readFileSync(portFile, "utf8").trim().split(/\r?\n/);
      if (lines.length >= 2) return { proc, profile, ws: `ws://127.0.0.1:${lines[0]}${lines[1]}` };
    }
    const why = proc.exitCode !== null ? `the browser stopped at start (exit ${proc.exitCode})` : Date.now() > deadline ? "the browser didn't start within 30 s" : "";
    if (why) { await closeBrowser({ proc, profile }); throw new Error(why); }
    await sleep(100);
  }
}

// A minimal DevTools protocol client over the built-in WebSocket.
class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.listeners = [];
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(typeof event.data === "string" ? event.data : Buffer.from(event.data).toString());
      if (msg.id !== undefined) {
        const waiting = this.pending.get(msg.id);
        if (!waiting) return;
        this.pending.delete(msg.id);
        clearTimeout(waiting.timer);
        if (msg.error) waiting.reject(new Error(`${waiting.method}: ${msg.error.message}`));
        else waiting.resolve(msg.result);
      } else {
        for (const listener of this.listeners) listener(msg);
      }
    });
    ws.addEventListener("close", () => {
      for (const waiting of this.pending.values()) waiting.reject(new Error("the browser connection closed"));
      this.pending.clear();
    });
  }
  static connect(url) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      ws.addEventListener("open", () => resolve(new CDP(ws)), { once: true });
      ws.addEventListener("error", () => reject(new Error("couldn't connect to the browser")), { once: true });
    });
  }
  send(method, params = {}, sessionId, timeout = 30000) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`${method}: no answer in ${timeout / 1000} s`));
      }, timeout);
      this.pending.set(id, { resolve, reject, method, timer });
    });
  }
  on(listener) { this.listeners.push(listener); }
}

// Everything below runs inside the page. It's passed to the browser as source text, so it can only
// use what a page has: no Node, no closures over this file.
function pageHelpers() {
  window.__uicDoc = Math.random();
  const opened = [];
  window.open = function (url) { opened.push(String(url ?? "")); return null; };
  // Effects that leave the page unchanged: copying, sound, printing, sharing. Copying, printing and
  // sharing are only counted (a headless browser refuses or opens dialogs); sound still plays.
  const calls = { clipboard: 0, sound: 0, print: 0, share: 0 };
  const counted = (key, obj, name, run = true) => {
    try {
      const original = obj && obj[name];
      if (typeof original !== "function") return;
      obj[name] = function (...args) {
        calls[key]++;
        return run ? original.apply(this, args) : Promise.resolve();
      };
    } catch {}
  };
  counted("clipboard", navigator.clipboard, "writeText", false);
  counted("clipboard", navigator.clipboard, "write", false);
  counted("sound", HTMLMediaElement.prototype, "play");
  if (window.AudioScheduledSourceNode) counted("sound", AudioScheduledSourceNode.prototype, "start");
  counted("print", window, "print", false);
  counted("share", navigator, "share", false);
  const execCommand = Document.prototype.execCommand;
  Document.prototype.execCommand = function (command, ...rest) {
    if (/^(copy|cut)$/i.test(command)) calls.clipboard++;
    return execCommand.call(this, command, ...rest);
  };

  const css = (el, pseudo) => getComputedStyle(el, pseudo);
  const text = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
  const visible = (el) => {
    if (!el || !el.isConnected) return false;
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 1 && r.height >= 1;
  };
  const nameOf = (el) => {
    const label = text(el.getAttribute("aria-label"));
    if (label) return label;
    const ids = el.getAttribute("aria-labelledby");
    if (ids) {
      const t = text(ids.split(/\s+/).map((id) => document.getElementById(id)?.textContent || "").join(" "));
      if (t) return t;
    }
    if (el.labels && el.labels.length) {
      const t = text([...el.labels].map((l) => l.textContent).join(" "));
      if (t) return t;
    }
    if (el.tagName === "INPUT" && ["button", "submit", "reset"].includes(el.type) && text(el.value)) return text(el.value);
    if (el.tagName === "IMG" || (el.tagName === "INPUT" && el.type === "image")) return text(el.getAttribute("alt"));
    const t = text(el.innerText ?? el.textContent);
    if (t) return t;
    const img = el.querySelector("img[alt]");
    if (img && text(img.alt)) return text(img.alt);
    const title = el.querySelector("svg title");
    if (title && text(title.textContent)) return text(title.textContent);
    return text(el.getAttribute("title"));
  };
  const sel = (el) => {
    const parts = [];
    for (let e = el; e && e.nodeType === 1 && parts.length < 3; e = e.parentElement) {
      let part = e.tagName.toLowerCase();
      if (e.id) { parts.unshift(`${part}#${CSS.escape(e.id)}`); break; }
      const classes = [...e.classList].slice(0, 2);
      if (classes.length) part += "." + classes.map((c) => CSS.escape(c)).join(".");
      parts.unshift(part);
      if (e === document.body) break;
    }
    return parts.join(" > ");
  };

  // Links: every <a>, with a check that same-page anchors (#menu) have a target.
  const links = () => {
    const here = location.href.split("#")[0];
    return [...document.querySelectorAll("a")].map((a) => {
      const raw = a.getAttribute("href");
      const out = { raw, href: a.href, name: nameOf(a).slice(0, 60), selector: sel(a), download: a.hasAttribute("download") };
      if (raw && raw.includes("#") && a.href.split("#")[0] === here) {
        const id = decodeURIComponent(a.href.split("#")[1] || "");
        if (id) out.anchorOk = id.toLowerCase() === "top" || !!document.getElementById(id) || document.getElementsByName(id).length > 0;
      }
      return out;
    });
  };

  // Controls to press: buttons and button-like elements, links that act as buttons (href="#"),
  // and the outermost element with a pointer cursor that isn't inside a real control.
  const SEMANTIC = 'a[href], button, input, select, textarea, label, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="switch"], [role="checkbox"], [role="radio"], [role="option"]';
  const CONTROL = 'button, [role="button"], [role="tab"], [role="menuitem"], [role="switch"], input[type="button"], input[type="submit"], input[type="reset"], input[type="image"], summary, a[href="#"], a[href=""], a[href^="javascript:" i], a:not([href])[onclick], [onclick]';
  const controls = () => {
    const found = new Set(document.querySelectorAll(CONTROL));
    let seen = 0;
    for (const el of document.body.querySelectorAll("*")) {
      if (++seen > 4000) break;
      if (css(el).cursor !== "pointer") continue;
      if (el.parentElement && css(el.parentElement).cursor === "pointer") continue;
      if (el.closest(SEMANTIC)) continue;
      found.add(el);
    }
    const list = [];
    const all = [...found];
    for (const el of all) {
      if (el === document.body || el === document.documentElement) continue;
      if (!visible(el) || el.closest("[inert]")) continue;
      if (el.disabled || el.getAttribute("aria-disabled") === "true") continue;
      if (all.some((o) => o !== el && o.contains(el) && o.matches('a[href], button, [role="button"], [role="tab"], [role="menuitem"], [role="switch"], input, summary'))) continue;
      const kind = el.matches('a[href="#"], a[href=""], a[href^="javascript:" i], a:not([href])')
        ? "fake-link"
        : el.matches('button, input, summary, [role]') ? "button" : "clickable";
      // The selected tab or the current page's link: pressing it again is meant to do nothing.
      const current = el.getAttribute("aria-selected") === "true" || (el.hasAttribute("aria-current") && el.getAttribute("aria-current") !== "false");
      list.push({ el, name: nameOf(el).slice(0, 60), selector: sel(el), kind, href: el.getAttribute("href"), current });
    }
    return list;
  };

  // Pressing: find the control again after a reload, then watch what a press changes.
  const own = (el) => [
    text(el.textContent), el.getAttribute("class"), el.getAttribute("aria-pressed"), el.getAttribute("aria-expanded"),
    el.getAttribute("aria-checked"), el.getAttribute("aria-selected"), el.getAttribute("data-state"),
    "value" in el ? el.value : "", "open" in el ? el.open : "", el.hidden,
  ].join("|");
  const OWN_ATTRS = ["class", "aria-pressed", "aria-expanded", "aria-checked", "aria-selected", "data-state", "value", "open", "hidden"];
  let target = null;
  let watch = null;
  const popoversOpen = () => {
    try { return document.querySelectorAll(":popover-open").length; } catch { return 0; }
  };
  const prepare = (i, name) => {
    const c = controls()[i];
    if (!c || c.name !== name) return { found: false };
    // "instant" overrides a page's smooth scrolling, so the position below is where it stays.
    c.el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
    const r = c.el.getBoundingClientRect();
    const x = Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 1);
    const y = Math.min(Math.max(r.top + r.height / 2, 1), innerHeight - 1);
    const hit = document.elementFromPoint(x, y);
    target = c.el;
    return { found: true, x, y, covered: hit && hit !== c.el && !c.el.contains(hit) ? sel(hit) : null };
  };
  const tally = (w, records) => {
    for (const m of records) {
      if (!w.el.contains(m.target)) { w.outside++; continue; }
      if (m.type === "characterData") w.inside++;
      else if (m.type === "childList" && [...m.addedNodes, ...m.removedNodes].some((node) => text(node.textContent))) w.inside++;
      else if (m.type === "attributes" && m.target === w.el && OWN_ATTRS.includes(m.attributeName)) w.inside++;
    }
  };
  const startWatch = () => {
    if (!target) return false;
    const w = {
      el: target, outside: 0, inside: 0, own: own(target), focus: document.activeElement, invalid: 0, submit: 0,
      opened: opened.length, url: location.href, calls: { ...calls }, popovers: popoversOpen(),
    };
    w.observer = new MutationObserver((records) => tally(w, records));
    w.observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    w.onInvalid = () => { w.invalid++; };
    w.onSubmit = () => { w.submit++; };
    document.addEventListener("invalid", w.onInvalid, true);
    document.addEventListener("submit", w.onSubmit, true);
    watch = w;
    return true;
  };
  const effects = () => {
    const w = watch;
    if (!w) return null;
    tally(w, w.observer.takeRecords());
    w.observer.disconnect();
    document.removeEventListener("invalid", w.onInvalid, true);
    document.removeEventListener("submit", w.onSubmit, true);
    const active = document.activeElement;
    const before = new URL(w.url);
    return {
      outside: w.outside,
      inside: w.inside > 0 || own(w.el) !== w.own,
      focusMoved: active !== w.focus && active !== w.el && active !== document.body && !w.el.contains(active),
      invalid: w.invalid,
      submit: w.submit,
      opened: opened.length - w.opened,
      urlChanged: location.href.split("#")[0] !== w.url.split("#")[0] || (location.hash.length > 1 && location.hash !== before.hash),
      popover: popoversOpen() !== w.popovers,
      clipboard: calls.clipboard - w.calls.clipboard,
      sound: calls.sound - w.calls.sound,
      print: calls.print - w.calls.print,
      share: calls.share - w.calls.share,
    };
  };
  // A big canvas (a game, a chart, a 3D scene) can change without any change ui-check can see.
  const hasCanvas = () => [...document.querySelectorAll("canvas")].some((c) => {
    const r = c.getBoundingClientRect();
    return r.width * r.height > 40000;
  });
  // Pages that change by themselves (a clock, a carousel) make "nothing happened" unreliable.
  const noise = (ms) => new Promise((resolve) => {
    let count = 0;
    const observer = new MutationObserver((records) => { count += records.length; });
    observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    setTimeout(() => { observer.disconnect(); resolve(count); }, ms);
  });

  // Keyboard. Each control is looked at twice: while it has focus, and right after focus moves on.
  // If nothing visible differs (on it, its parts, its label, its parent or the element next to it,
  // where focus rings are often drawn), keyboard users can't see where they are.
  const FOCUSABLE = 'a[href], area[href], button, input:not([type="hidden"]), select, textarea, summary, iframe, [tabindex], [contenteditable=""], [contenteditable="true"]';
  // Groups where arrow keys move between members, so Tab reaches only one of them (by design).
  const COMPOSITE = '[role="tablist"], [role="menu"], [role="menubar"], [role="listbox"], [role="radiogroup"], [role="toolbar"], [role="grid"], [role="treegrid"], [role="tree"]';
  // Only what can be seen: an outline that is drawn, borders that have width. (outline: none still
  // leaves the browser's focus outline-offset behind, which changes nothing on screen.)
  const outlineOf = (s) => (s.outlineStyle === "none" || parseFloat(s.outlineWidth) === 0 ? "none" : `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} ${s.outlineOffset}`);
  const bordersOf = (s) => ["Top", "Right", "Bottom", "Left"]
    .map((side) => (parseFloat(s[`border${side}Width`]) > 0 && s[`border${side}Style`] !== "none" ? `${s[`border${side}Width`]} ${s[`border${side}Color`]}` : "0"))
    .join(",");
  const lookOf = (s) => [outlineOf(s), s.boxShadow, bordersOf(s), s.backgroundColor, s.color, s.opacity, s.transform, s.textDecorationLine, s.visibility].join(" ");
  const pseudoOf = (s) => (s.content === "none" || s.content === "normal" ? "-" : `${s.content} ${lookOf(s)}`);
  const fullLook = (e) => `${lookOf(css(e))} ${pseudoOf(css(e, "::before"))} ${pseudoOf(css(e, "::after"))}`;
  const related = (el) => [el, el.parentElement, el.nextElementSibling, el.labels?.[0] || el.closest("label"), ...[...el.querySelectorAll("*")].slice(0, 8)];
  // One entry per related element; null where that element holds focus now (its own focus style
  // would show up as a change that isn't this control's).
  const looks = (el, focusNow) => related(el).map((e) => {
    if (!e) return "-";
    if (e !== el && focusNow && (e === focusNow || e.contains(focusNow))) return null;
    return fullLook(e);
  });
  const srOnly = (e) => {
    const r = e.getBoundingClientRect();
    const s = css(e);
    return (r.width <= 2 && r.height <= 2) || s.clipPath === "inset(50%)" || /^rect\(0px,? 0px,? 0px,? 0px\)$/.test(s.clip);
  };
  // Wait for smooth scrolling to stop and for the transitions of the controls involved to finish.
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const settle = async (others) => {
    const deadline = Date.now() + 1500;
    let last = "";
    let same = 0;
    while (Date.now() < deadline && same < 3) {
      await pause(40);
      const r = document.activeElement?.getBoundingClientRect?.();
      const key = `${scrollX},${scrollY},${r ? `${Math.round(r.left)},${Math.round(r.top)}` : ""}`;
      same = key === last ? same + 1 : 0;
      last = key;
    }
    const finite = (a) => {
      try { return a.effect?.getComputedTiming?.().iterations !== Infinity; } catch { return true; }
    };
    const owners = [document.activeElement, document.activeElement?.parentElement, ...others].filter((e) => e && e.getAnimations);
    const running = owners.flatMap((e) => e.getAnimations({ subtree: true })).filter(finite);
    if (running.length) {
      await Promise.race([Promise.all(running.map((a) => a.finished.catch(() => {}))), pause(700)]);
    }
  };
  let kb = null;
  const kbStart = () => {
    kb = { ids: new WeakMap(), n: 0, focusedLooks: new WeakMap(), previous: null };
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    return true;
  };
  const kbStep = async () => {
    const previous = kb.previous;
    await settle(previous ? [previous, previous.parentElement] : []);
    let el = document.activeElement;
    if (el) while (el.shadowRoot && el.shadowRoot.activeElement) el = el.shadowRoot.activeElement;
    const onPage = el && el !== document.body && el !== document.documentElement;
    const out = {};
    if (previous && previous !== el && kb.focusedLooks.has(previous)) {
      const was = kb.focusedLooks.get(previous);
      const now = looks(previous, onPage ? el : null);
      out.previous = {
        name: nameOf(previous).slice(0, 60), selector: sel(previous),
        styled: was.some((v, i) => v !== null && now[i] !== null && v !== now[i]),
      };
    }
    if (!onPage) { kb.previous = null; return { ...out, body: true }; }
    let id = kb.ids.get(el);
    const first = id === undefined;
    if (first) {
      id = ++kb.n;
      kb.ids.set(el, id);
      kb.focusedLooks.set(el, looks(el, null));
    }
    kb.previous = el;
    // A visually hidden input (a styled radio or switch) shows its focus on its label.
    const box = srOnly(el) ? el.labels?.[0] || el.closest("label") || el.nextElementSibling : el;
    let hidden = false;
    let by = null;
    if (box) {
      const r = box.getBoundingClientRect();
      const points = [
        [r.left + r.width / 2, r.top + r.height / 2], [r.left + 2, r.top + 2], [r.right - 2, r.top + 2],
        [r.left + 2, r.bottom - 2], [r.right - 2, r.bottom - 2],
      ];
      let hiddenPoints = 0;
      for (const [x, y] of points) {
        if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) { hiddenPoints++; continue; }
        const hit = document.elementFromPoint(x, y);
        if (hit && hit !== el && hit !== box && !box.contains(hit) && !hit.contains(box)) { hiddenPoints++; by = by || sel(hit); }
      }
      hidden = hiddenPoints === points.length;
    }
    return {
      ...out, id, first, name: nameOf(el).slice(0, 60), selector: sel(el), tag: el.tagName.toLowerCase(),
      hidden, by, iframe: el.tagName === "IFRAME", dialogOpen: !!document.querySelector('dialog[open], [aria-modal="true"]'),
      // Chrome moves Tab through a date or time field's parts (month, day, year...) before it leaves.
      parts: el.tagName === "INPUT" && /^(date|time|datetime-local|month|week)$/.test(el.type),
    };
  };
  const kbUnreached = () => controls()
    .filter(({ el }) => !kb.ids.has(el) && ![...el.querySelectorAll(FOCUSABLE)].some((f) => kb.ids.has(f)))
    .filter(({ el }) => {
      const group = el.closest(COMPOSITE);
      return !(group && [...group.querySelectorAll(FOCUSABLE)].some((f) => kb.ids.has(f)));
    })
    .map(({ name, selector, kind }) => ({ name, selector, kind }));

  // Accessibility without axe: the checks that catch most of what AI-written pages get wrong.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const rgba = (color) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#000";
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
  };
  const backgroundOf = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      const s = css(e);
      if (s.backgroundImage && s.backgroundImage !== "none") return null;
      const c = rgba(s.backgroundColor);
      if (c[3] > 0) { layers.push(c); if (c[3] >= 1) break; }
    }
    let base = [255, 255, 255];
    for (const c of layers.reverse()) base = base.map((v, i) => c[i] * c[3] + v * (1 - c[3]));
    return base;
  };
  const luminance = (rgb) => {
    const [r, g, b] = rgb.map((v) => {
      const s = v / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const basic = () => {
    const out = [];
    const add = (id, level, el, detail) => out.push({ id, level, name: el ? nameOf(el).slice(0, 60) : "", selector: el ? sel(el) : "", detail });
    if (!text(document.documentElement.getAttribute("lang"))) add("no-lang", "FAIL", null, "<html> has no lang, so screen readers guess the language and pronunciation");
    const viewport = document.querySelector('meta[name="viewport"]')?.getAttribute("content") || "";
    const maxScale = viewport.match(/maximum-scale\s*=\s*([\d.]+)/i);
    if (/user-scalable\s*=\s*(no|0)\b/i.test(viewport) || (maxScale && parseFloat(maxScale[1]) < 2)) add("zoom-blocked", "FAIL", null, `the viewport tag "${viewport}" stops people zooming in`);
    for (const img of document.querySelectorAll("img")) {
      if (!visible(img) || img.hasAttribute("alt") || img.getAttribute("role") === "presentation" || img.getAttribute("aria-hidden") === "true") continue;
      add("no-alt", "FAIL", img, `image ${String(img.getAttribute("src") || "").slice(0, 60)} has no alt (use alt="" if it's decoration)`);
    }
    for (const c of document.querySelectorAll("input, select, textarea")) {
      if (c.type === "hidden" || ["button", "submit", "reset", "image"].includes(c.type) || !visible(c)) continue;
      const named = (c.labels && [...c.labels].some((l) => text(l.textContent))) || text(c.getAttribute("aria-label")) || c.getAttribute("aria-labelledby") || text(c.getAttribute("title"));
      if (!named) add("no-label", "FAIL", c, c.placeholder ? `only a placeholder ("${c.placeholder}"), which disappears once people type` : "no label");
    }
    for (const el of document.querySelectorAll('button, a[href], [role="button"], [role="link"], input[type="button"], input[type="submit"]')) {
      if (visible(el) && !nameOf(el)) add("no-name", "FAIL", el, "no text or aria-label, so a screen reader only says \"button\" or \"link\"");
    }
    for (const el of document.querySelectorAll("[tabindex]")) {
      if (el.tabIndex > 0) add("positive-tabindex", "WARN", el, `tabindex="${el.getAttribute("tabindex")}" jumps the Tab order`);
    }
    const ids = new Map();
    for (const el of document.querySelectorAll("[id]")) ids.set(el.id, (ids.get(el.id) || 0) + 1);
    for (const [id, n] of ids) if (n > 1) add("duplicate-id", "WARN", document.getElementById(id), `id "${id}" is used ${n} times, so labels and links can point at the wrong one`);
    const headings = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].filter(visible);
    if (!headings.some((h) => h.tagName === "H1")) add("no-h1", "WARN", null, "no <h1>, so the page has no main heading");
    let previous = 0;
    for (const h of headings) {
      const level = Number(h.tagName[1]);
      if (previous && level > previous + 1) add("heading-skip", "WARN", h, `an h${previous} is followed by an h${level}`);
      previous = level;
    }
    return [...out, ...contrastCheck()];
  };
  const contrastCheck = () => {
    const out = [];
    const add = (id, level, el, detail) => out.push({ id, level, name: el ? nameOf(el).slice(0, 60) : "", selector: el ? sel(el) : "", detail });
    const pairs = new Map();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const done = new Set();
    let counted = 0;
    while (walker.nextNode() && counted < 800) {
      const el = walker.currentNode.parentElement;
      if (!text(walker.currentNode.nodeValue) || !el || done.has(el)) continue;
      done.add(el);
      if (!visible(el) || el.closest(':disabled, [aria-disabled="true"]')) continue;
      counted++;
      const s = css(el);
      const bg = backgroundOf(el);
      if (!bg) continue;
      const fg4 = rgba(s.color);
      const fg = fg4.slice(0, 3).map((v, i) => v * fg4[3] + bg[i] * (1 - fg4[3]));
      const size = parseFloat(s.fontSize);
      const large = size >= 24 || (Number(s.fontWeight) >= 700 && size >= 18.66);
      const need = large ? 3 : 4.5;
      const ratio = contrast(fg, bg);
      if (ratio >= need - 0.005) continue;
      const key = `${fg.map(Math.round)}|${bg.map(Math.round)}|${need}`;
      if (pairs.has(key)) { pairs.get(key).count++; continue; }
      pairs.set(key, { el, ratio, need, color: s.color, count: 1 });
    }
    for (const { el, ratio, need, color, count } of pairs.values()) {
      add("low-contrast", "FAIL", el, `text contrast ${ratio.toFixed(2)}:1, needs ${need}:1 (${color}${count > 1 ? `; ${count} places` : ""})`);
    }
    return out;
  };
  // The page's colours, to tell whether it changes with the system's dark setting.
  const colours = () => {
    const els = [document.documentElement, document.body, ...document.body.querySelectorAll("*")].slice(0, 400);
    return els.map((el) => { const s = css(el); return `${s.color}/${s.backgroundColor}/${s.borderTopColor}`; }).join("|");
  };
  // type="number" is for counts. On a phone number or a code, a value with + or spaces becomes empty;
  // on money, the wheel changes it while it has focus (GOV.UK Design System, "Text input": numbers).
  const PHONE_LIKE = /phone|mobile|\btel\b|whatsapp|\bzip\b|post ?code|postal|card|cvc|cvv|\botp\b|one-time|\bpin\b|\bcode\b|iban|account|مۆبایل|موبایل|تەلەفۆن|تلفن|هاتف|جوال|موبايل/;
  const MONEY_LIKE = /price|amount|cost|total|salary|budget|\bfee\b|نرخ|پارە|بڕ|سعر|مبلغ|المبلغ/;
  const numberFields = () => {
    const out = [];
    for (const el of document.querySelectorAll('input[type="number"]')) {
      if (!visible(el)) continue;
      const hint = [el.name, el.id, el.getAttribute("autocomplete"), el.placeholder, el.getAttribute("aria-label"), ...[...(el.labels || [])].map((l) => l.textContent)].join(" ").toLowerCase();
      const base = { id: "number-input", name: nameOf(el).slice(0, 60), selector: sel(el) };
      if (PHONE_LIKE.test(hint)) out.push({ ...base, level: "FAIL", detail: 'type="number" on a phone number or a code: a value with + or spaces becomes empty, and a leading 0 can be lost; use type="tel" for a phone, type="text" with inputmode="numeric" for a code' });
      else if (MONEY_LIKE.test(hint)) out.push({ ...base, level: "WARN", detail: 'type="number" on money: the scroll wheel changes it while it has focus, and a value with a thousands separator or a currency sign becomes empty; use type="text" with inputmode="decimal" and check the value yourself' });
    }
    return out;
  };
  // After the Tab walk the page jumps back to the top, which can start colour fades (a page whose
  // ground changes as it scrolls). Contrast measured halfway through a fade is wrong, so let the
  // scroll land and the fades finish first, for at most 2 seconds.
  const settleAll = async () => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const finite = (a) => {
      try { return a.effect?.getComputedTiming?.().iterations !== Infinity; } catch { return true; }
    };
    const running = document.getAnimations().filter((a) => a.playState === "running" && finite(a));
    if (running.length) await Promise.race([Promise.all(running.map((a) => a.finished.catch(() => {}))), pause(2000)]);
    return true;
  };
  const axeRun = async (rules, nodes) => {
    const options = { resultTypes: ["violations"], ...(rules ? { runOnly: { type: "rule", values: rules } } : {}) };
    const result = await window.axe.run(nodes ? { include: nodes } : document, options);
    return result.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map((n) => n.target) }));
  };

  // Target sizes (WCAG 2.5.8: 24×24, unless nothing else is within reach) and phone-size advice.
  const TARGETS = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="menuitem"], [onclick], [tabindex]:not([tabindex="-1"])';
  const inlineLink = (el) => el.tagName === "A" && css(el).display.startsWith("inline") && el.parentElement && text(el.parentElement.textContent).length > text(el.textContent).length + 8;
  // A link or button whose ::before or ::after is laid over a bigger box (a card made one link by
  // a "stretched link") is pressed anywhere in that box: measure the larger of the two.
  const reach = (el) => {
    const r = el.getBoundingClientRect();
    let best = r;
    for (const which of ["::before", "::after"]) {
      const p = getComputedStyle(el, which);
      if (p.content === "none" || p.content === "normal" || p.position !== "absolute") continue;
      const box = (css(el).position !== "static" ? el : el.offsetParent)?.getBoundingClientRect();
      const side = (v) => (/^-?[\d.]+px$/.test(v) ? parseFloat(v) : null);
      const [top, right, bottom, left] = [p.top, p.right, p.bottom, p.left].map(side);
      if (!box || [top, right, bottom, left].includes(null)) continue;
      const width = box.width - left - right;
      const height = box.height - top - bottom;
      if (width * height > best.width * best.height) best = { left: box.left + left, top: box.top + top, right: box.right - right, bottom: box.bottom - bottom, width, height };
    }
    return best;
  };
  const targets = (warnBelow) => {
    const items = [];
    for (const el of document.querySelectorAll(TARGETS)) {
      if (!visible(el) || inlineLink(el) || srOnly(el)) continue;
      if (el.matches('input[type="checkbox"], input[type="radio"]') && (el.labels?.length || css(el).appearance !== "none")) continue;
      items.push({ el, r: reach(el) });
    }
    const distance = (r, x, y) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
    const out = [];
    for (const t of items) {
      const { width: w, height: h } = t.r;
      const name = nameOf(t.el).slice(0, 60);
      if (w >= 24 && h >= 24) {
        if (warnBelow && (w < warnBelow || h < warnBelow)) out.push({ id: "touch-target", level: "WARN", name, selector: sel(t.el), detail: `${Math.round(w)}×${Math.round(h)} px on a 320 px phone; a finger needs about ${warnBelow}×${warnBelow}` });
        continue;
      }
      const cx = t.r.left + w / 2;
      const cy = t.r.top + h / 2;
      const crowded = items.some((o) => o !== t && !o.el.contains(t.el) && !t.el.contains(o.el) && (
        o.r.width < 24 || o.r.height < 24
          ? Math.hypot(o.r.left + o.r.width / 2 - cx, o.r.top + o.r.height / 2 - cy) < 24
          : distance(o.r, cx, cy) < 12));
      out.push({
        id: "small-target", level: crowded ? "FAIL" : "WARN", name, selector: sel(t.el),
        detail: `${Math.round(w)}×${Math.round(h)} px${crowded ? ", with another control within reach; needs 24×24" : "; allowed because nothing else is near it, but hard to hit"}`,
      });
    }
    return out;
  };
  const overflow = (known = []) => {
    if (!document.querySelector('meta[name="viewport"]')) return { noViewport: true };
    const width = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth <= width + 1) return null;
    // Inside a box that scrolls or hides what doesn't fit, going past the edge moves no page, and
    // a fixed bar only follows the width the page already has.
    const contained = (el) => {
      for (let box = el; box && box !== document.body; box = box.parentElement) {
        const s = css(box);
        if (s.position === "fixed" || (box !== el && s.overflowX !== "visible")) return true;
      }
      return false;
    };
    const culprits = [];
    for (const el of document.body.querySelectorAll("*")) {
      const r = el.getBoundingClientRect();
      if (r.right <= width + 1 || r.width < 1 || !visible(el)) continue;
      const parent = el.parentElement?.getBoundingClientRect();
      if (parent && parent.right > width + 1) continue;
      if (known.some((k) => k.contains(el) || el.contains(k)) || contained(el)) continue;
      culprits.push(`${sel(el)} (to ${Math.round(r.right)} px)`);
      if (culprits.length >= 3) break;
    }
    return { width, scrollWidth: document.documentElement.scrollWidth, culprits };
  };

  // Text cut off by a box that hides what doesn't fit (overflow hidden or clip, content larger
  // than the box). The caller compares with the desktop view, so a box cut on purpose everywhere
  // (a ticker, an ellipsis, screen-reader-only text) isn't blamed.
  const clipped = () => {
    const out = [];
    for (const el of document.body.querySelectorAll("*")) {
      if (!visible(el) || !el.textContent.trim()) continue;
      const s = getComputedStyle(el);
      const hides = (v) => v === "hidden" || v === "clip";
      if ((hides(s.overflowY) && el.scrollHeight > el.clientHeight + 2) || (hides(s.overflowX) && el.scrollWidth > el.clientWidth + 2)) out.push(sel(el));
    }
    return out;
  };
  // WCAG 1.4.12's spacing: line height 1.5, paragraphs 2 em apart, letters 0.12 em and words
  // 0.16 em apart. Letter spacing is left off Arabic-script text, which WCAG allows.
  const spacing = (on) => {
    let style = document.getElementById("__uic-spacing");
    if (!on) {
      style?.remove();
      return true;
    }
    if (!style) {
      style = document.createElement("style");
      style.id = "__uic-spacing";
      document.head.append(style);
    }
    style.textContent = "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; } "
      + ":lang(ar), :lang(ckb), :lang(fa), :lang(ur), :lang(ps) { letter-spacing: normal !important; }";
    return true;
  };
  // The size of each piece of visible text, to compare at the browser's largest zoom. Text hidden
  // from screen readers is decoration (a repeated name, a band's copies) and is left out.
  const textSizes = () => {
    const out = [];
    for (const el of document.body.querySelectorAll("h1, h2, h3, h4, h5, h6, p, li, a, button, label, td, th, dt, dd, span, figcaption, blockquote")) {
      if (!visible(el) || el.closest('[aria-hidden="true"]') || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      out.push([sel(el), parseFloat(getComputedStyle(el).fontSize)]);
      if (out.length >= 300) break;
    }
    return out;
  };

  // The craft pass: what a page is built from, counted on the rendered page (visible elements,
  // decoration hidden from screen readers left out). Spacing is checked against a 4 px scale (2 px
  // steps below 16); a value that changes between two desktop widths (clamp(), vw, %) follows the
  // screen on purpose and isn't counted. `narrow` holds the spacing measured at the narrower width,
  // keyed by each element's place in the document, which a resize doesn't change.
  const craft = (narrow) => {
    const all = [...document.body.querySelectorAll("*")];
    const sizes = new Set(), weights = new Set(), lines = new Set(), colours = new Set(), radii = new Set(), buttons = new Set();
    const spacingNow = {};
    const off = [];
    let onScale = 0, offScale = 0, transitionAll = 0, willChange = 0;
    all.forEach((el, i) => {
      if (el.closest("svg, math, script, style, noscript, template, [aria-hidden='true']") || !visible(el)) return;
      const s = css(el);
      if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) {
        const size = parseFloat(s.fontSize);
        sizes.add(Math.round(size * 2) / 2);
        weights.add(s.fontWeight);
        lines.add(s.lineHeight === "normal" ? "normal" : (Math.round((parseFloat(s.lineHeight) / size) * 20) / 20).toFixed(2));
        colours.add(s.color);
      }
      const r = el.getBoundingClientRect();
      for (const corner of ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomRightRadius", "borderBottomLeftRadius"]) {
        const v = parseFloat(s[corner]);
        if (v) radii.add(v >= Math.min(r.width, r.height) / 2 - 0.5 ? "round" : Math.round(v));
      }
      if (el.matches('button, input[type="submit"], input[type="button"], input[type="reset"], [role="button"], a[class*="btn"], a[class*="button"]')) buttons.add(Math.round(r.height));
      const props = ["marginTop", "marginBottom", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft"];
      if (/flex|grid/.test(s.display)) props.push("rowGap", "columnGap");
      for (const prop of props) {
        const v = parseFloat(s[prop]);
        if (!(v > 0)) continue;
        spacingNow[i + prop] = v;
        if (narrow && narrow[i + prop] !== undefined && Math.abs(narrow[i + prop] - v) > 0.5) continue;
        const step = v < 16 ? 2 : 4;
        if (Math.abs(v / step - Math.round(v / step)) * step < 0.3) onScale++;
        else {
          offScale++;
          const where = `${sel(el)} ${prop.replace(/([A-Z])/g, "-$1").toLowerCase()} ${Math.round(v * 10) / 10}`;
          if (off.length < 3 && !off.some((o) => o.startsWith(sel(el)))) off.push(where);
        }
      }
      if (parseFloat(s.transitionDuration) > 0 && /(^|,\s*)all\b/.test(s.transitionProperty)) transitionAll++;
      if (s.willChange && s.willChange !== "auto") willChange++;
    });
    const sorted = (set) => [...set].sort((a, b) => (typeof a === "number" ? a : Infinity) - (typeof b === "number" ? b : Infinity) || String(a).localeCompare(String(b)));
    return {
      sizes: sorted(sizes), weights: sorted(new Set([...weights].map(Number))), lineHeights: sorted(lines), textColours: colours.size,
      radii: sorted(radii), buttonHeights: sorted(buttons),
      spacingOnScale: onScale + offScale ? Math.round((onScale / (onScale + offScale)) * 100) : 100, spacingCounted: onScale + offScale, offScale: off,
      transitionAll, willChange, spacingNow,
    };
  };

  // A box people can see: it has a fill, a picture, or a border all round.
  const painted = (el) => {
    const s = css(el);
    return rgba(s.backgroundColor)[3] > 0.05 || s.backgroundImage !== "none" || [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth].every((w) => parseFloat(w) >= 1);
  };
  // A button, or a link dressed as one.
  const buttonLike = (el) => el.matches('button, [role="button"], input[type="submit"], input[type="button"]')
    || (el.tagName === "A" && painted(el) && parseFloat(css(el).paddingLeft) >= 8 && el.getBoundingClientRect().height >= 28);
  const follows = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
  const textNodes = (root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const out = [];
    while (walker.nextNode()) if (text(walker.currentNode.data) && visible(walker.currentNode.parentElement)) out.push(walker.currentNode);
    return out;
  };

  // The first screen: are the headline and the main button in view before anyone scrolls? The main
  // button is the first one after the headline and before the next heading. With a long text or
  // several fields in between it belongs to an article or a form, and its place is right. If the
  // same button is in view somewhere else (the header), that will do.
  const firstScreen = () => {
    const h1 = [...document.querySelectorAll("h1")].find((h) => visible(h) && !srOnly(h));
    if (!h1) return null;
    const bottom = (el) => Math.round(el.getBoundingClientRect().bottom + scrollY);
    const inView = (el) => bottom(el) <= innerHeight + 2;
    const next = [...document.querySelectorAll("h2, h3, h4")].find((h) => visible(h) && follows(h1, h));
    const buttons = [...document.querySelectorAll('a[href], button, [role="button"], input[type="submit"]')].filter((el) => visible(el) && buttonLike(el) && text(el.innerText || el.value));
    const main = buttons.find((el) => follows(h1, el) && (!next || follows(el, next)));
    const out = { headline: inView(h1) ? null : { selector: sel(h1), bottom: bottom(h1) }, button: null };
    if (main && !inView(main)) {
      const between = (el) => follows(h1, el) && follows(el, main);
      const words = textNodes(document.body).filter((n) => !h1.contains(n) && between(n)).map((n) => text(n.data)).join(" ").split(" ").length;
      const fields = [...document.querySelectorAll('input:not([type="hidden"]), select, textarea')].filter((el) => visible(el) && between(el)).length;
      const twin = buttons.some((el) => el !== main && inView(el) && ((el.href && el.href === main.href) || nameOf(el) === nameOf(main)));
      if (words <= 60 && fields <= 1 && !twin) out.button = { name: nameOf(main).slice(0, 60), selector: sel(main), bottom: bottom(main) };
    }
    return out.headline || out.button ? out : null;
  };

  // Worst-case text: a long but real name, email or amount in every place that people or a
  // database fill in, to see what breaks. Those places are the rows of a table and the items of a
  // list (three or more alike side by side). Menus, buttons and a page's own words are fixed, so
  // they stay. Each value is compared with the page before it, and the page's text is put back.
  const LONG = {
    name: "Abdulrahman Mohammed-Ameen Al-Barzanji",
    nameCkb: "عەبدولڕەحمان محەمەد ئەمین شێخ مارف بەرزنجی",
    nameAr: "عبد الرحمن محمد أمين عبد الوهاب البرزنجي",
    email: "alexandros.konstantinopoulos.featherstonehaugh@example.com",
  };
  const FIXED = 'nav, footer, form, [role="navigation"], [role="tablist"], [role="menu"], [role="menubar"], [aria-hidden="true"]';
  const isEmail = (t) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t);
  const isName = (t) => t.length <= 60 && /\p{L}{3}/u.test(t) && !isEmail(t) && !/\d/.test(t);
  // An amount, given three more digits: a number with a currency or with thousands separators, or
  // any count in a table. A year, a phone number, a time, a percentage and a step don't grow.
  const moreDigits = (t, inTable) => {
    const D = "0-9٠-٩۰-۹";
    const numbers = t.match(new RegExp(`[${D}](?:[${D}.,٬٫]*[${D}])?`, "g")) || [];
    if (numbers.length !== 1) return null;
    const [number] = numbers;
    const unit = t.replace(number, "").trim();
    const money = /^(\p{Sc}|\p{Lu}{3}|د\.ع\.?|دینار|دينار)$/u.test(unit);
    const grouped = new RegExp(`^[${D}]{1,3}([.,٬][${D}]{3})+([.,٫][${D}]{1,2})?$`).test(number);
    const count = inTable && /^[1-9]\d{0,7}(\.\d{1,2})?$/.test(number) && !/^(19|20)\d\d$/.test(number);
    if (!(money || (!unit && (grouped || count)))) return null;
    const [, whole, decimals = ""] = number.match(new RegExp(`^(.*?)([.,٫][${D}]{1,2})?$`));
    const separator = whole.match(/[.,٬]/)?.[0] || "";
    const eight = String.fromCharCode((/[٠-٩]/.test(number) ? 0x660 : /[۰-۹]/.test(number) ? 0x6f0 : 0x30) + 8);
    const digits = eight.repeat(whole.replace(/[.,٬]/g, "").length + 3);
    return t.replace(number, (separator ? digits.replace(/\B(?=(.{3})+$)/g, separator) : digits) + decimals);
  };
  const longName = (n) => {
    if (!/[\u0600-\u06ff]/.test(n.data)) return LONG.name;
    return /[ەێۆڕڵڤ]/.test(n.data) || /^(ckb|ku)/i.test(n.parentElement.closest("[lang]")?.lang || "") ? LONG.nameCkb : LONG.nameAr;
  };
  const listItems = () => {
    const items = new Set([...document.querySelectorAll('tbody tr, [role="row"]')].filter((row) => !row.querySelector("th[scope='col'], [role='columnheader']")));
    for (const parent of document.body.querySelectorAll("*")) {
      if (parent.childElementCount < 3) continue;
      const alike = new Map();
      for (const child of parent.children) {
        if (!child.matches("li, article, div, a, figure") || css(child).display.startsWith("inline")) continue;
        // A link that is only its words is something to press, not a card.
        if (child.matches("a") && textNodes(child).length < 2) continue;
        const key = [child.tagName, child.classList[0], ...[...child.children].map((c) => c.tagName)].join(" ");
        alike.set(key, [...(alike.get(key) || []), child]);
      }
      for (const group of alike.values()) if (group.length >= 3) for (const child of group) items.add(child);
    }
    return [...items].filter((item) => visible(item) && !item.closest(FIXED) && !item.querySelector("h1") && text(item.textContent).split(" ").length <= 60);
  };
  const longText = async () => {
    const rangeOf = (node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return range;
    };
    const rectOf = (node) => rangeOf(node).getBoundingClientRect();
    const swaps = [];
    const items = listItems();
    // An email in only one of the items is the site's own address, not one of many people's.
    const withEmail = new Map();
    for (const item of items) if (textNodes(item).some((n) => isEmail(text(n.data)))) withEmail.set(item.parentElement, (withEmail.get(item.parentElement) || 0) + 1);
    for (const item of items) {
      const nodes = textNodes(item).filter((n) => !n.parentElement.closest("select, textarea, label, svg, [aria-hidden='true']") && ![...ancestors(n, item)].some(buttonLike));
      const heading = item.querySelector("h2, h3, h4, h5, h6, strong, b, [class*='name' i], [class*='title' i]");
      const title = nodes.find((n) => heading?.contains(n) && isName(text(n.data))) || nodes.find((n) => isName(text(n.data)));
      for (const node of nodes) {
        const was = text(node.data);
        const amount = moreDigits(was, item.matches("tr, [role='row']"));
        const [kind, now] = node === title ? ["name", longName(node)] : isEmail(was) && withEmail.get(item.parentElement) > 1 ? ["email", LONG.email] : amount ? ["amount", amount] : [];
        if (kind) swaps.push({ node, item, el: node.parentElement, kind, now, was: node.data });
      }
    }
    // Pictures, icons and buttons beside the text, and round or square boxes: they keep their size.
    const rigid = new Map();
    for (const item of new Set(swaps.map((s) => s.item))) {
      rigid.set(item, [...item.querySelectorAll("*")].filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.width < 12 || !visible(el) || el.parentElement.closest("svg, button")) return false;
        return el.matches("img, svg, video, button, input") || (Math.abs(r.width - r.height) < 2 && r.width <= 128 && painted(el));
      }).map((el) => ({ el, width: el.getBoundingClientRect().width })));
    }
    const look = ({ node, item, el }) => {
      const r = rectOf(node);
      let seen = { left: -Infinity, right: Infinity, top: -Infinity, bottom: Infinity };
      const state = { cut: 0, out: 0, box: "", over: new Set() };
      for (const box of ancestors(node, item)) {
        const s = css(box);
        const b = box.getBoundingClientRect();
        const side = Math.max(b.left - r.left, r.right - b.right);
        const end = Math.max(b.top - r.top, r.bottom - b.bottom);
        const when = (pattern) => (side > 2 && pattern.test(s.overflowX)) || (end > 2 && pattern.test(s.overflowY));
        if (when(/auto|scroll|hidden|clip/)) seen = b;
        if (when(/auto|scroll/)) break;
        if (when(/hidden|clip/)) {
          const shortened = (s.webkitLineClamp || "none") !== "none" || (s.textOverflow === "ellipsis" && end <= 2);
          if (!shortened) Object.assign(state, { cut: Math.max(side, end), box: sel(box) });
          break;
        }
        if ((box === item || painted(box)) && Math.max(side, end) > 1) {
          Object.assign(state, { out: Math.max(side, end), box: sel(box) });
          break;
        }
      }
      // Line by line, and only the part that shows: words that share a line overlap as whole boxes.
      const lines = [...rangeOf(node).getClientRects()];
      const meet = (a, b) => Math.min(a.right, b.right, seen.right) - Math.max(a.left, b.left, seen.left) > 3 && Math.min(a.bottom, b.bottom, seen.bottom) - Math.max(a.top, b.top, seen.top) > 3;
      for (const other of textNodes(item)) {
        if (!el.contains(other) && [...rangeOf(other).getClientRects()].some((o) => lines.some((l) => meet(l, o)))) state.over.add(other.parentElement);
      }
      return state;
    };
    const wasWide = overflow();
    const before = swaps.map(look);
    for (const s of swaps) s.node.data = s.now;
    // Layouts that a script sets (masonry, a slider) get a moment to follow.
    await pause(200);
    const after = swaps.map(look);
    const out = [];
    const stuckOut = [];
    const report = (s, what, other, more) => {
      const same = out.find((o) => o.what === what && o.selector === sel(s.el) && (what !== "squash" || o.other === other));
      if (!same) out.push({ what, other, selector: sel(s.el), name: text(s.was), kind: s.kind, value: s.now, ...more });
      else if (more?.by > same.by) same.by = more.by;
    };
    swaps.forEach((s, i) => {
      const [a, b] = [before[i], after[i]];
      const over = [...b.over].find((el) => !a.over.has(el));
      if (b.cut > a.cut + 3) report(s, "cut", b.box);
      else if (b.out > a.out + 3) {
        stuckOut.push(s.el);
        report(s, "out", b.box, { by: Math.round(b.out - a.out) });
      }
      else if (over && !out.some((o) => o.what === "over" && o.selector === sel(over) && o.other === sel(s.el))) report(s, "over", sel(over));
    });
    for (const [item, parts] of rigid) {
      const widest = swaps.filter((s) => s.item === item).sort((a, b) => rectOf(b.node).width - rectOf(a.node).width)[0];
      for (const { el, width } of parts) {
        const now = el.getBoundingClientRect().width;
        if (now < width * 0.85) report(widest, "squash", sel(el), { from: Math.round(width), to: Math.round(now) });
      }
    }
    // Only what isn't explained by a text already named above.
    const wide = wasWide ? null : overflow(stuckOut);
    if (wide?.culprits?.length) out.push({ what: "sideways", other: wide.culprits.join(", "), selector: "", name: "" });
    for (const s of swaps) s.node.data = s.was;
    return out;
  };
  // The elements around a text node, from its own up to and including the item it belongs to.
  const ancestors = function* (node, item) {
    for (let el = node.parentElement; el; el = el.parentElement) {
      yield el;
      if (el === item) return;
    }
  };

  // What jumps while the page loads: every layout shift, with what moved and what happened just
  // before it: a picture that got its size, something added to a page already read, a class switched
  // on the whole page, a late font.
  // Started before any of the page's own scripts, and only on the slow second visit.
  const moves = [];
  const events = [];
  const watchShifts = () => {
    const MEDIA = "img, video, iframe";
    const heights = new WeakMap();
    const sizes = new ResizeObserver((list) => {
      for (const { target, contentRect } of list) {
        if (Math.abs(contentRect.height - (heights.get(target) || 0)) > 2) events.push({ at: performance.now(), kind: "picture", el: target, what: sel(target) });
        heights.set(target, contentRect.height);
      }
    });
    new MutationObserver((list) => {
      for (const node of list.flatMap((m) => [...m.addedNodes])) {
        if (node.nodeType !== 1) continue;
        for (const el of [node, ...node.querySelectorAll(MEDIA)]) if (el.matches(MEDIA)) sizes.observe(el);
        if (document.readyState !== "loading" && !node.matches("script, style, link, meta")) events.push({ at: performance.now(), kind: "added", el: node, what: sel(node) });
      }
    }).observe(document, { childList: true, subtree: true });
    // A class that a script puts on <html> or <body> can lay the whole page out anew.
    new MutationObserver((list) => {
      for (const { target, oldValue } of list) {
        if ((target !== document.documentElement && target !== document.body) || document.readyState === "loading") continue;
        const was = (oldValue || "").split(/\s+/).filter(Boolean);
        const added = [...target.classList].find((c) => !was.includes(c));
        const gone = was.find((c) => !target.classList.contains(c));
        const where = `<${target.tagName.toLowerCase()}>`;
        if (added || gone) events.push({ at: performance.now(), kind: "class", what: added ? `put the class "${added}" on ${where}` : `took the class "${gone}" off ${where}` });
      }
    }).observe(document, { attributes: true, attributeFilter: ["class"], attributeOldValue: true, subtree: true });
    // Each font on its own: the "loadingdone" event waits for the last of them.
    const fonts = new Set();
    const watchFonts = () => {
      for (const font of document.fonts) {
        if (fonts.has(font)) continue;
        fonts.add(font);
        font.loaded.then(() => events.push({ at: performance.now(), kind: "font", what: font.family.replace(/["']/g, "") }), () => {});
      }
    };
    document.fonts.addEventListener("loading", watchFonts);
    for (const when of ["DOMContentLoaded", "load"]) addEventListener(when, watchFonts);
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const moved = entry.sources.map(({ node, previousRect: a, currentRect: b }) => {
          const el = node?.nodeType === 1 ? node : node?.parentElement;
          return el && { selector: sel(el), down: Math.round(b.y - a.y), across: Math.round(b.x - a.x), gone: !b.width || !b.height };
        }).filter(Boolean);
        moves.push({ at: entry.startTime, value: entry.value, moved });
      }
    }).observe({ type: "layout-shift", buffered: true });
  };
  // Read at the end, because a font can report itself just after the jump it made. Of what happened
  // in the second before a jump, the thing as tall as the jump is the likeliest, then a class just
  // switched on <html> or <body>, which changes much else at once, then whatever is nearest.
  const shifts = () => moves.map(({ at, value, moved }) => {
    const far = moved[0]?.gone ? 0 : Math.abs(moved[0]?.down || 0);
    const near = events.filter((e) => e.at > at - 1000 && e.at < at + 200).sort((a, b) => Math.abs(a.at - at) - Math.abs(b.at - at));
    const cause = near.find((e) => e.el?.isConnected && far && Math.abs(e.el.getBoundingClientRect().height - far) <= 24)
      || near.find((e) => e.kind === "class" && e.at > at - 500 && e.at <= at) || near[0];
    return { at, value, moved, cause: cause && { kind: cause.kind, what: cause.what } };
  });

  window.__uic = {
    clipped, spacing, textSizes, craft, firstScreen, longText, watchShifts, shifts,
    links,
    controls: () => controls().map(({ el, ...rest }, i) => ({ ...rest, i })),
    prepare, startWatch, effects, noise, hasCanvas, kbStart, kbStep, kbUnreached, basic, contrastCheck, colours, numberFields, settleAll, axeRun, targets, overflow,
  };
}

const argText = (a) => (a.value !== undefined ? String(a.value) : a.description || a.type || "");

class Page {
  constructor(cdp, sessionId, opts, start) {
    this.cdp = cdp;
    this.sessionId = sessionId;
    this.opts = opts;
    this.start = start;
    this.log = [];
    this.seq = 0;
    this.urls = new Map();
    this.loading = new Set();
    this.mainFrame = null;
    cdp.on((msg) => {
      if (msg.sessionId === sessionId) this.onEvent(msg.method, msg.params).catch(() => {});
    });
  }
  send(method, params = {}, timeout) { return this.cdp.send(method, params, this.sessionId, timeout); }
  push(entry) { this.log.push({ seq: ++this.seq, ...entry }); }
  since(mark) { return this.log.filter((e) => e.seq > mark); }
  allowed(url) {
    try {
      const u = new URL(url);
      if (["file:", "data:", "blob:", "about:", "chrome-error:"].includes(u.protocol)) return true;
      return u.origin === this.start.origin || LOCAL_HOSTS.has(u.hostname) || u.hostname.endsWith(".localhost");
    } catch {
      return true;
    }
  }
  async onEvent(method, p) {
    switch (method) {
      case "Runtime.consoleAPICalled":
        if (p.type === "error" || p.type === "assert") this.push({ kind: "console", text: p.args.map(argText).join(" ").slice(0, 200) });
        break;
      case "Runtime.exceptionThrown": {
        const d = p.exceptionDetails;
        this.push({ kind: "exception", text: (d.exception?.description || d.text || "").split("\n")[0].slice(0, 200) });
        break;
      }
      case "Network.requestWillBeSent":
        this.urls.set(p.requestId, p.request.url);
        // A video or a live stream can go on for as long as the page is open.
        if (!/^(Media|EventSource|WebSocket|Ping)$/.test(p.type)) this.loading.add(p.requestId);
        if (p.type !== "Ping") this.push({ kind: "request", url: p.request.url, method: p.request.method, type: p.type, local: this.allowed(p.request.url) });
        break;
      case "Network.responseReceived":
        if (p.response.status >= 400 && !/\/favicon\.ico(\?|$)/.test(p.response.url)) {
          this.push({ kind: "bad-response", url: p.response.url, status: p.response.status, type: p.type });
        }
        break;
      case "Network.loadingFinished":
        this.loading.delete(p.requestId);
        break;
      case "Network.loadingFailed":
        this.loading.delete(p.requestId);
        if (!p.canceled && p.errorText !== "net::ERR_ABORTED" && p.errorText !== "net::ERR_BLOCKED_BY_CLIENT" && !/\/favicon\.ico(\?|$)/.test(this.urls.get(p.requestId) || "")) {
          this.push({ kind: "failed-load", url: this.urls.get(p.requestId) || "", error: p.errorText, type: p.type });
        }
        break;
      case "Page.javascriptDialogOpening":
        // Leaving a page with unsaved work asks "Leave site?": say yes, or the next load would hang.
        if (p.type === "beforeunload") await this.send("Page.handleJavaScriptDialog", { accept: true });
        else {
          this.push({ kind: "dialog", type: p.type, message: p.message });
          await this.send("Page.handleJavaScriptDialog", { accept: false });
        }
        break;
      case "Page.frameRequestedNavigation":
        if (p.frameId === this.mainFrame) this.push({ kind: "navigate", url: p.url || "" });
        break;
      case "Page.frameNavigated":
        // A new document in the main frame (a real page load, a reload, or the error page shown for
        // a blocked request). Jumps within the page come as navigatedWithinDocument instead.
        if (p.frame.id === this.mainFrame) this.push({ kind: "navigate", url: p.frame.url, newDocument: true });
        break;
      case "Page.navigatedWithinDocument":
        if (p.frameId === this.mainFrame) this.push({ kind: "same-doc", url: p.url });
        break;
      case "Fetch.requestPaused": {
        let allow = true;
        try {
          const u = new URL(p.request.url);
          if (/^https?:$/.test(u.protocol) && !this.allowed(p.request.url) && (p.request.method !== "GET" || p.resourceType === "Document")) allow = false;
        } catch {}
        if (allow) await this.send("Fetch.continueRequest", { requestId: p.requestId });
        else {
          this.push({ kind: "blocked", url: p.request.url, method: p.request.method, type: p.resourceType });
          await this.send("Fetch.failRequest", { requestId: p.requestId, errorReason: "BlockedByClient" });
        }
        break;
      }
    }
  }
  async eval(expression, timeout) {
    const r = await this.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, timeout);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }
  async evalSafe(expression) {
    try { return await this.eval(expression, 10000); } catch { return undefined; }
  }
  async goto(url) {
    const before = await this.evalSafe("window.__uicDoc");
    const result = await this.send("Page.navigate", { url });
    if (result.errorText) throw new Error(result.errorText);
    const deadline = Date.now() + 30000;
    for (;;) {
      const state = await this.evalSafe("[window.__uicDoc, document.readyState]");
      if (state && state[0] !== undefined && state[0] !== before && state[1] === "complete") break;
      if (Date.now() > deadline) throw new Error(`${url} didn't finish loading in 30 s`);
      await sleep(80);
    }
    await this.evalSafe("document.fonts ? document.fonts.ready.then(() => true) : true");
    await sleep(this.opts.wait);
  }
  desktop() { return this.send("Emulation.setDeviceMetricsOverride", { width: this.opts.width, height: 800, deviceScaleFactor: 1, mobile: false }); }
  phone() { return this.send("Emulation.setDeviceMetricsOverride", { width: 320, height: 720, deviceScaleFactor: 2, mobile: true }); }
  // A width between the phone and the desktop: phones and tablets below 1024, a laptop from there.
  at(width) { return this.send("Emulation.setDeviceMetricsOverride", { width, height: 800, deviceScaleFactor: width < 1024 ? 2 : 1, mobile: width < 1024 }); }
  // The desktop a little narrower, to tell spacing that follows the screen width from fixed spacing.
  narrower() { return this.send("Emulation.setDeviceMetricsOverride", { width: Math.round(this.opts.width * 0.85), height: 800, deviceScaleFactor: 1, mobile: false }); }
  // A phone held sideways.
  landscape() { return this.send("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 2, mobile: true }); }
  // The desktop at 500% zoom, the most browsers allow: a fifth of the CSS width, each CSS pixel
  // drawn five times as large.
  zoomed() { return this.send("Emulation.setDeviceMetricsOverride", { width: Math.round(this.opts.width / 5), height: 160, deviceScaleFactor: 1, mobile: false }); }
  // Headless Chrome follows the computer's own light or dark setting, so the scheme is always set.
  scheme(value) { return this.media("prefers-color-scheme", value); }
  media(name, value) {
    this.emulated = { ...this.emulated, [name]: value };
    const features = Object.entries(this.emulated).filter(([, v]) => v).map(([n, v]) => ({ name: n, value: v }));
    return this.send("Emulation.setEmulatedMedia", { features });
  }
  hover(x, y) { return this.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y }); }
  async click(x, y) {
    await this.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
    await this.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", buttons: 0, clickCount: 1 });
  }
  async tab() {
    const key = { key: "Tab", code: "Tab", windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 };
    await this.send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...key });
    await this.send("Input.dispatchKeyEvent", { type: "keyUp", ...key });
  }
}

async function openPage(cdp, opts, start, visitor = {}) {
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank", ...visitor });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  const page = new Page(cdp, sessionId, opts, start);
  for (const domain of ["Page.enable", "Runtime.enable", "Network.enable"]) await page.send(domain);
  const { frameTree } = await page.send("Page.getFrameTree");
  page.mainFrame = frameTree.frame.id;
  await page.send("Page.addScriptToEvaluateOnNewDocument", { source: `(${pageHelpers.toString()})();` });
  await page.send("Fetch.enable", { patterns: [{ urlPattern: "*", requestStage: "Request" }] });
  await page.send("Emulation.setFocusEmulationEnabled", { enabled: true });
  await page.scheme("light");
  await cdp.send("Browser.setDownloadBehavior", { behavior: "deny", ...visitor }).catch(() => {});
  await page.desktop();
  return page;
}

// Where a URL sits for the report: a path on the same site, or a path next to the first file.
function short(url, start) {
  try {
    const u = new URL(url);
    if (start.protocol === "file:" && u.protocol === "file:") {
      const base = path.dirname(fileURLToPath(start));
      return path.relative(base, fileURLToPath(u)).replace(/\\/g, "/") || path.basename(fileURLToPath(u));
    }
    if (u.origin === start.origin) return (u.pathname + u.search) || "/";
    return u.href;
  } catch {
    return String(url);
  }
}

const PAGE_LIKE = /(\/|\.html?|\.php|\.aspx?|\/[^./]+)$/i;
// A web server answers a folder with its index.html, so /en/ and /en/index.html are one page:
// queue it once. (On disk, a folder is only a file listing, so skipping it there is right too.)
const pageKey = (href) => {
  const u = new URL(href);
  u.hash = "";
  u.pathname = u.pathname.replace(/\/index\.html?$/i, "/");
  return u.href;
};

function sameSite(href, start) {
  try {
    const u = new URL(href);
    if (start.protocol === "file:") {
      if (u.protocol !== "file:") return false;
      const base = path.dirname(fileURLToPath(start));
      return !path.relative(base, fileURLToPath(u)).startsWith("..");
    }
    return u.origin === start.origin;
  } catch {
    return false;
  }
}

async function linkStatus(href) {
  const clean = href.split("#")[0];
  const u = new URL(clean);
  if (u.protocol === "file:") {
    const file = fileURLToPath(new URL(u.pathname, "file://"));
    return fs.existsSync(decodeURIComponent(file)) ? { ok: true } : { ok: false, detail: "doesn't exist" };
  }
  try {
    let r = await fetch(u, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(10000) });
    if (r.status === 405 || r.status === 501) r = await fetch(u, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(10000) });
    return r.status < 400 ? { ok: true } : { ok: false, detail: `answers ${r.status}` };
  } catch (e) {
    return { ok: false, detail: `gives no answer (${e.cause?.code || e.name})` };
  }
}

async function keyboardWalk(page, pageRecord, add) {
  await page.eval("__uic.kbStart()");
  const stops = [];
  let previous = null;
  let repeats = 0;
  let nowhere = 0;
  let complete = false;
  for (let presses = 0; presses < 250; presses++) {
    await page.tab();
    const step = await page.evalSafe("__uic.kbStep()");
    if (!step) break;
    // The control focus just left: did it look any different while it had focus?
    if (step.previous?.styled === false) {
      add({ level: "FAIL", id: "no-focus-style", name: step.previous.name, selector: step.previous.selector, detail: "it looks the same with and without keyboard focus, so keyboard users can't see where they are" });
    }
    if (step.body) {
      // Back out of the page after the last stop, or nothing here takes focus at all.
      if (stops.length || ++nowhere >= 5) { complete = true; break; }
      continue;
    }
    if (!step.first) {
      if (previous && step.id === previous.id) {
        if (step.iframe) {
          if (++repeats > 60) {
            add({ level: "UNVERIFIED", id: "keyboard-walk", name: step.name, selector: step.selector, detail: "the Tab walk stopped inside an embedded frame; check the rest by hand" });
            break;
          }
          continue;
        }
        // A date and time to the millisecond keeps focus for 9 presses in Chrome (its parts, then the
        // picker button), so these fields may keep it for 12 before it counts as a trap.
        if (++repeats >= (step.parts ? 12 : 2)) {
          add({ level: "FAIL", id: "keyboard-trap", name: step.name, selector: step.selector, detail: "Tab stops moving here, so keyboard users are stuck" });
          break;
        }
        continue;
      }
      if (step.id === stops[0]?.id) { complete = true; break; }
      if (step.dialogOpen) { complete = true; break; }
      add({ level: "FAIL", id: "keyboard-trap", name: step.name, selector: step.selector, detail: `Tab goes round a loop of ${stops.length - stops.findIndex((s) => s.id === step.id)} controls and never reaches the rest of the page` });
      break;
    }
    repeats = 0;
    previous = step;
    stops.push(step);
    if (step.hidden) add({ level: "FAIL", id: "focus-hidden", name: step.name, selector: step.selector, detail: step.by ? `when focused it's covered by ${step.by}` : "when focused it's off screen" });
  }
  pageRecord.keyboard = stops.map(({ name, selector, tag }) => ({ name, selector, tag }));
  if (complete) {
    for (const u of (await page.evalSafe("__uic.kbUnreached()")) || []) {
      add({ level: "FAIL", id: "not-keyboard-reachable", name: u.name, selector: u.selector, detail: "it reacts to the mouse but Tab never reaches it; make it a <button> or <a>, or give it tabindex=\"0\" and Enter/Space handling" });
    }
  }
}

async function pressAll(page, url, add, ctx, pageRecord) {
  await page.goto(url);
  const list = (await page.eval("__uic.controls()")) || [];
  // Apps that save their state in the browser (a draft, a cart, undo history) would come back
  // changed after each press. Put the saved state back before every reload, so each press starts
  // from the same page.
  const saved = await page.evalSafe("JSON.stringify({ local: Object.entries(localStorage), session: Object.entries(sessionStorage) })");
  const restore = saved
    ? await page.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `(() => { try { const s = ${saved}; localStorage.clear(); for (const [k, v] of s.local) localStorage.setItem(k, v); sessionStorage.clear(); for (const [k, v] of s.session) sessionStorage.setItem(k, v); } catch {} })();`,
    }).catch(() => null)
    : null;
  try {
    await pressEach(page, url, add, ctx, pageRecord, list);
  } finally {
    if (restore) await page.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: restore.identifier }).catch(() => {});
  }
}

async function pressEach(page, url, add, ctx, pageRecord, list) {
  const quietMark = page.seq;
  const changes = await page.eval(`__uic.noise(${ctx.opts.clickWait})`);
  const busyRequests = page.since(quietMark).some((e) => e.kind === "request" && ["XHR", "Fetch", "EventSource", "WebSocket"].includes(e.type));
  const noisy = changes > 0 || busyRequests;
  const canvas = await page.evalSafe("__uic.hasCanvas()");
  let pressed = 0;
  const leftOver = [];
  for (const c of list) {
    const label = c.name || c.selector;
    if (c.current) {
      pageRecord.presses.push({ name: c.name, selector: c.selector, did: ["not pressed: already selected"], error: null });
      continue;
    }
    if (ctx.skip && ctx.skip.test(c.name)) {
      add({ level: "UNVERIFIED", id: "skipped-control", name: c.name, selector: c.selector, detail: "not pressed because its name sounds destructive (--skip); press it by hand on test data" });
      continue;
    }
    if (pressed >= ctx.opts.maxPresses) {
      leftOver.push(label);
      continue;
    }
    pressed++;
    await page.goto(url);
    const prep = await page.eval(`__uic.prepare(${c.i}, ${JSON.stringify(c.name)})`);
    if (!prep.found) {
      add({ level: "UNVERIFIED", id: "not-pressed", name: label, selector: c.selector, detail: "the page changed between loads, so it couldn't be found again" });
      continue;
    }
    if (prep.covered) {
      add({ level: "WARN", id: "covered-control", name: label, selector: c.selector, detail: `its middle is covered by ${prep.covered}, so a tap there hits that instead` });
      continue;
    }
    await page.hover(prep.x, prep.y);
    await sleep(250);
    await page.eval("__uic.startWatch()");
    const mark = page.seq;
    await page.click(prep.x, prep.y);
    await sleep(ctx.opts.clickWait);
    const fx = await page.evalSafe("__uic.effects()");
    const events = page.since(mark);
    const did = [];
    if (fx === undefined || fx === null) did.push("left the page");
    else {
      if (fx.outside) did.push("changed the page");
      if (fx.inside) did.push("changed itself");
      if (fx.focusMoved) did.push("moved focus");
      if (fx.invalid) did.push("showed form errors");
      if (fx.submit) did.push("submitted a form");
      if (fx.opened) did.push("tried to open a window");
      if (fx.urlChanged) did.push("changed the URL");
      if (fx.popover) did.push("opened or closed a popover");
      if (fx.sound) did.push("played a sound");
      if (fx.print) did.push("asked to print");
      if (fx.share) did.push("asked to share");
      if (fx.clipboard) did.push("copied to the clipboard");
    }
    // A jump to "#" on the same page isn't an effect; going anywhere else (or reloading) is.
    if (events.some((e) => e.kind === "navigate" && (e.newDocument || e.url.split("#")[0] !== url.split("#")[0]))) did.push("navigated");
    if (!busyRequests && events.some((e) => e.kind === "request" && ["XHR", "Fetch", "EventSource", "WebSocket", "Document"].includes(e.type))) did.push("sent a request");
    const blocked = events.find((e) => e.kind === "blocked");
    if (blocked) did.push(`tried to reach ${new URL(blocked.url).host} (blocked by ui-check)`);
    if (events.some((e) => e.kind === "dialog")) did.push("opened a dialog");
    const error = events.find((e) => e.kind === "exception" || e.kind === "console");
    pageRecord.presses.push({ name: c.name, selector: c.selector, did, error: error?.text || null });
    if (error) {
      add({ level: "FAIL", id: "error-on-press", name: label, selector: c.selector, detail: `pressing it throws: ${error.text}` });
    } else if (!did.length) {
      const doubt = noisy ? "the page changes by itself" : canvas ? "the page draws on a canvas, where ui-check can't see changes" : null;
      add(doubt
        ? { level: "WARN", id: "dead-control", name: label, selector: c.selector, detail: `nothing seemed to happen when pressed, but ${doubt}, so check it by hand` }
        : { level: "FAIL", id: "dead-control", name: label, selector: c.selector, detail: "pressing it does nothing: no change on the page, no request, no navigation, no dialog" });
    } else if (did.length === 1 && did[0] === "copied to the clipboard") {
      add({ level: "WARN", id: "no-feedback", name: label, selector: c.selector, detail: "it copies to the clipboard but shows nothing, so people can't tell it worked" });
    } else if (c.kind === "fake-link") {
      add({ level: "WARN", id: "fake-link", name: label, selector: c.selector, detail: `it works, but it's a link (href="${c.href ?? ""}") doing a button's job; use <button> so keyboards and screen readers treat it right` });
    }
  }
  if (leftOver.length) {
    const names = leftOver.slice(0, 6).map((n) => `"${n}"`).join(", ");
    add({ level: "UNVERIFIED", id: "not-pressed", name: "", selector: "", detail: `${leftOver.length} more controls weren't pressed (--max-presses=${ctx.opts.maxPresses}): ${names}${leftOver.length > 6 ? ", …" : ""}` });
  }
}

async function checkPage(page, url, ctx) {
  const pageRecord = { url, page: short(url, ctx.start), title: "", keyboard: [], presses: [] };
  const add = (f) => ctx.add({ page: pageRecord.page, ...f });
  const mark = page.seq;
  try {
    await page.goto(url);
  } catch (e) {
    if (/ERR_CONNECTION_REFUSED|ERR_NAME_NOT_RESOLVED|ERR_ADDRESS_UNREACHABLE/.test(e.message) && url === ctx.start.href) {
      die(`nothing answers at ${url}. Start the app first (for example npm run dev), then run this again.`);
    }
    add({ level: "FAIL", id: "page-broken", name: "", selector: "", detail: `the page didn't load: ${e.message}` });
    return { pageRecord, links: [] };
  }
  pageRecord.title = (await page.evalSafe("document.title")) || "";
  for (const e of page.since(mark)) {
    if (e.kind === "exception") add({ level: "FAIL", id: "console-error", name: "", selector: "", detail: `uncaught error while loading: ${e.text}` });
    if (e.kind === "console") add({ level: "FAIL", id: "console-error", name: "", selector: "", detail: `console error while loading: ${e.text}` });
    if (e.kind === "bad-response") add({ level: "FAIL", id: e.type === "Document" ? "page-broken" : "failed-request", name: "", selector: "", detail: `${short(e.url, ctx.start)} answers ${e.status}` });
    if (e.kind === "failed-load") add({ level: "FAIL", id: "failed-request", name: "", selector: "", detail: `${short(e.url, ctx.start)} failed: ${e.error}` });
    if (e.kind === "blocked") add({ level: "WARN", id: "external-request", name: "", selector: "", detail: `the page tried to ${e.method === "GET" ? "open" : `send data (${e.method}) to`} ${e.url.slice(0, 80)} while loading (blocked by ui-check)` });
  }
  const links = (await page.evalSafe("__uic.links()")) || [];
  for (const l of links) {
    if (l.anchorOk === false) add({ level: "FAIL", id: "broken-anchor", name: l.name, selector: l.selector, detail: `"${l.raw}" points at a part of the page that doesn't exist` });
  }

  await page.evalSafe("__uic.settleAll()");
  const low = await page.evalSafe("__uic.firstScreen()");
  if (low) {
    const parts = [low.headline && "the headline", low.button && `the main button "${low.button.name}"`].filter(Boolean);
    const [first] = [low.headline, low.button].filter(Boolean);
    add({ level: "WARN", id: "first-screen", name: "", selector: first.selector, detail: `at ${ctx.opts.width} x 800 ${parts.join(" and ")} ${parts.length > 1 ? "aren't" : "isn't"} on the first screen (${parts.length > 1 ? "they end" : "it ends"} at ${[low.headline, low.button].filter(Boolean).map((p) => p.bottom).join(" and ")} px), so people who don't scroll never see ${parts.length > 1 ? "them" : "it"}: put the picture beside the words instead of above them, or make the type and the space around it smaller` });
  }

  await keyboardWalk(page, pageRecord, add);
  // The walk leaves focus somewhere (often a skip link that shows only while focused).
  await page.evalSafe("document.activeElement && document.activeElement.blur && document.activeElement.blur(), window.scrollTo({ top: 0, left: 0, behavior: 'instant' }), true");
  await page.evalSafe("__uic.settleAll()");

  // axe's findings. Text it calls low-contrast is checked again with reduced motion: if it passes
  // there, it is faint only while a motion effect runs (words that light up as the page scrolls,
  // a fade on its way in), which the report names as a WARN to state, not a FAIL to fix.
  const axeFindings = async (rules, dark) => {
    const violations = (await page.eval(`__uic.axeRun(${JSON.stringify(rules)})`, 120000)) || [];
    const contrast = violations.find((v) => v.id === "color-contrast");
    let moving = new Set();
    if (contrast) {
      await page.media("prefers-reduced-motion", "reduce");
      await page.evalSafe("__uic.settleAll()");
      const still = (await page.eval(`__uic.axeRun(["color-contrast"], ${JSON.stringify(contrast.nodes)})`, 120000)) || [];
      const failing = new Set((still.find((v) => v.id === "color-contrast")?.nodes || []).map((n) => JSON.stringify(n)));
      moving = new Set(contrast.nodes.map((n) => JSON.stringify(n)).filter((key) => !failing.has(key)));
      await page.media("prefers-reduced-motion", "");
      await page.evalSafe("__uic.settleAll()");
    }
    for (const v of violations) {
      const groups = [[v.nodes.filter((n) => !moving.has(JSON.stringify(n))), false], [v.nodes.filter((n) => moving.has(JSON.stringify(n))), true]];
      for (const [nodes, motion] of groups) {
        if (!nodes.length) continue;
        const places = `${nodes.length} place${nodes.length === 1 ? "" : "s"}`;
        add({
          level: motion ? "WARN" : v.impact === "critical" || v.impact === "serious" ? "FAIL" : "WARN", id: `axe:${v.id}${dark ? "-dark" : ""}`, name: "",
          selector: nodes.slice(0, 3).map((n) => n.join(" ")).join(", ").slice(0, 120),
          detail: `${dark ? "in dark mode: " : ""}${motion ? `faint only while a motion effect runs, and it passes with reduced motion: say so in the report (${places})` : `${v.help} (${v.impact}, ${places})`}`,
        });
      }
    }
  };
  if (ctx.axeSource) {
    await page.eval(`${ctx.axeSource}\n;true`, 60000);
    // Read now: pressing buttons later can reload the page, and axe with it.
    ctx.axeVersion ??= (await page.evalSafe("window.axe && axe.version")) || "";
    await axeFindings(null, false);
  } else {
    for (const f of (await page.evalSafe("__uic.basic()")) || []) add(f);
  }
  for (const f of (await page.evalSafe("__uic.targets(0)")) || []) add(f);
  for (const f of (await page.evalSafe("__uic.numberFields()")) || []) add(f);

  // Dark mode: when the page changes with the system's dark setting, its text is checked again there.
  const light = await page.evalSafe("__uic.colours()");
  await page.scheme("dark");
  await page.evalSafe("__uic.settleAll()");
  pageRecord.darkMode = !!light && light !== (await page.evalSafe("__uic.colours()"));
  if (pageRecord.darkMode) {
    if (ctx.axeSource) {
      await axeFindings(["color-contrast", "link-in-text-block"], true);
    } else {
      for (const f of (await page.evalSafe("__uic.contrastCheck()")) || []) add({ ...f, id: `${f.id}-dark`, detail: `in dark mode: ${f.detail}` });
    }
  }
  await page.scheme("light");
  await page.evalSafe("__uic.settleAll()");

  await page.phone();
  await sleep(400);
  const over = await page.evalSafe("__uic.overflow()");
  if (over?.noViewport) add({ level: "WARN", id: "no-viewport", name: "", selector: "", detail: "no <meta name=\"viewport\">, so phones show a shrunken desktop page" });
  else if (over) add({ level: "FAIL", id: "overflow-320", name: "", selector: "", detail: `at 320 px wide the page is ${over.scrollWidth} px, so it scrolls sideways${over.culprits.length ? `; sticking out: ${over.culprits.join(", ")}` : ""}` });
  for (const f of (await page.evalSafe("__uic.targets(44)")) || []) add(f);
  // The widths in between: a layout can fit at 320 and on the desktop and still scroll sideways
  // on a tablet, where a breakpoint sets fixed columns too early. Reported once per page, and
  // only for an element the 320 px check didn't already name.
  if (!over?.noViewport) {
    const named = new Set((over?.culprits || []).map((c) => c.replace(/ \(to \d+ px\)$/, "")));
    const wide = [];
    for (const width of SWEEP.filter((w) => w < ctx.opts.width)) {
      await page.at(width);
      await sleep(150);
      const o = await page.evalSafe("__uic.overflow()");
      if (!o || o.noViewport) continue;
      const fresh = o.culprits.filter((c) => !named.has(c.replace(/ \(to \d+ px\)$/, "")));
      if (over && !fresh.length) continue;
      wide.push({ width, fresh });
    }
    if (wide.length) {
      const ws = wide.map((w) => w.width);
      const list = ws.length > 1 ? `${ws.slice(0, -1).join(", ")} and ${ws.at(-1)}` : `${ws[0]}`;
      add({ level: "FAIL", id: "overflow-mid", name: "", selector: "", detail: `at ${list} px wide the page scrolls sideways${wide[0].fresh.length ? `; sticking out at ${ws[0]} px: ${wide[0].fresh.join(", ")}` : ""}` });
    }
  }
  await page.desktop();
  await sleep(150);
  pageRecord.craft = await craftPass(page, add);
  await viewChecks(page, add, over);
  await longTextPass(page, add);
  if (ctx.opts.slow) await slowVisit(page, url, ctx, pageRecord, add);

  if (ctx.opts.click) await pressAll(page, url, add, ctx, pageRecord);
  return { pageRecord, links };
}

// The craft pass: the counts that tell a page built from a small system from one built without
// one. The lines are working rules (from the 2026 design research, loosened after measuring seven
// test builds), not standards, so a page over them is a WARN, never a FAIL. Spacing is judged only
// on a page with at least 12 fixed values. Leaves the desktop view.
const CRAFT = { sizes: 8, closeSteps: 3, weights: 4, lineHeights: 6, colours: 6, radii: 3, buttons: 3, onScale: 85, spacingSample: 12, willChange: 2 };
async function craftPass(page, add) {
  await page.narrower();
  await sleep(200);
  const narrow = (await page.evalSafe("__uic.craft(null)"))?.spacingNow || {};
  await page.desktop();
  await sleep(200);
  const c = await page.evalSafe(`__uic.craft(${JSON.stringify(narrow)})`);
  if (!c) return null;
  delete c.spacingNow;
  const nums = c.sizes.filter((x) => x <= 40);
  c.closeSteps = nums.slice(1).map((x, i) => [nums[i], x]).filter(([a, b]) => b / a < 1.1).map(([a, b]) => `${a}/${b}`);
  const type = [];
  if (c.sizes.length > CRAFT.sizes || c.closeSteps.length >= CRAFT.closeSteps) {
    type.push(`${c.sizes.length} font sizes (${c.sizes.join(", ")} px)${c.closeSteps.length ? `, ${c.closeSteps.length} of them steps too close to read as levels (${c.closeSteps.join(", ")})` : ""}: use 6 to 8 sizes, each step about 1.2 times the last`);
  }
  if (c.weights.length > CRAFT.weights) type.push(`${c.weights.length} font weights (${c.weights.join(", ")}): keep 3, at most 4`);
  if (c.lineHeights.length > CRAFT.lineHeights) type.push(`${c.lineHeights.length} line heights (${c.lineHeights.join(", ")}): one for body text, one for headings, one for Arabic script`);
  if (type.length) add({ level: "WARN", id: "craft-type", name: "", selector: "", detail: type.join("; ") });
  if (c.spacingCounted >= CRAFT.spacingSample && c.spacingOnScale < CRAFT.onScale) add({ level: "WARN", id: "craft-spacing", name: "", selector: "", detail: `${c.spacingOnScale}% of fixed margins, paddings and gaps are on a 4 px scale (off it: ${c.offScale.join(", ")}): take spacing from one scale (4, 8, 12, 16, 24, 32, 48, 64), or make it follow the screen with clamp()` });
  const shape = [];
  const corners = c.radii.filter((x) => x !== "round");
  if (corners.length > CRAFT.radii) shape.push(`${corners.length} corner roundings (${corners.join(", ")} px): keep 2 or 3, and an inner corner equal to the outer one minus the padding`);
  if (c.buttonHeights.length > CRAFT.buttons) shape.push(`${c.buttonHeights.length} button heights (${c.buttonHeights.join(", ")} px): keep a small, a normal and a large one at most`);
  if (shape.length) add({ level: "WARN", id: "craft-shape", name: "", selector: "", detail: shape.join("; ") });
  if (c.textColours > CRAFT.colours) add({ level: "WARN", id: "craft-colour", name: "", selector: "", detail: `text in ${c.textColours} colours: keep a primary, a secondary and an accent text colour, with links and errors on top` });
  const motion = [];
  if (c.transitionAll) motion.push(`${c.transitionAll} element${c.transitionAll === 1 ? "" : "s"} with transition: all, which animates every property that changes, layout included: name the properties (transition: background-color 0.2s, transform 0.2s)`);
  if (c.willChange > CRAFT.willChange) motion.push(`will-change on ${c.willChange} elements: each holds a layer in memory; keep it for an element about to move, and take it off after`);
  if (motion.length) add({ level: "WARN", id: "craft-motion", name: "", selector: "", detail: motion.join("; ") });
  return c;
}

// The same parts should look the same on every page: corner roundings and button heights across
// the pages checked, reported once for the site.
function craftAcrossPages(pages, add) {
  const checked = pages.filter((p) => p.craft);
  if (checked.length < 2) return;
  const union = (key) => [...new Set(checked.flatMap((p) => p.craft[key]).filter((x) => x !== "round"))].sort((a, b) => a - b);
  const differ = (key) => new Set(checked.map((p) => JSON.stringify(p.craft[key]))).size > 1;
  const out = [];
  const corners = union("radii");
  if (differ("radii") && corners.length > CRAFT.radii) out.push(`corner roundings differ from page to page: ${corners.join(", ")} px in all`);
  const heights = union("buttonHeights");
  if (differ("buttonHeights") && heights.length > CRAFT.buttons) out.push(`button heights differ from page to page: ${heights.join(", ")} px in all`);
  if (out.length) add({ level: "WARN", id: "craft-pages", page: "(site)", name: "", selector: "", detail: `${out.join("; ")}: the same part should look the same on every page; take these from shared variables` });
}

// Text a reader loses in three common situations, each compared with the desktop view so a box
// that is cut off on purpose everywhere isn't blamed: a phone held sideways (844 x 390), the
// text spacing some readers set (WCAG 1.4.12), and zoom (WCAG 1.4.4: text can reach twice its size,
// at any zoom up to the browser's 500%). Leaves the desktop view.
async function viewChecks(page, add, over) {
  const listOf = (items) => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : items[0]);
  const before = new Set((await page.evalSafe("__uic.clipped()")) || []);
  const sizes = new Map((await page.evalSafe("__uic.textSizes()")) || []);

  await page.evalSafe("__uic.spacing(true)");
  await sleep(150);
  const spaced = ((await page.evalSafe("__uic.clipped()")) || []).filter((s) => !before.has(s)).slice(0, 3);
  await page.evalSafe("__uic.spacing(false)");
  if (spaced.length) add({ level: "FAIL", id: "text-spacing", name: "", selector: spaced[0], detail: `with the text spacing some readers set (WCAG 1.4.12: line height 1.5, paragraphs 2 em apart, letters 0.12 em, words 0.16 em) text is cut off in ${listOf(spaced)}: let the box grow (min-height instead of a fixed height with overflow hidden)` });

  await page.zoomed();
  await sleep(200);
  const small = [];
  for (const [s, size] of (await page.evalSafe("__uic.textSizes()")) || []) {
    const was = sizes.get(s);
    if (was && size > 0 && (size * 5) / was < 2) small.push({ s, grows: (size * 5) / was });
  }
  small.sort((a, b) => a.grows - b.grows);
  if (small.length) {
    const top = small.slice(0, 3);
    add({ level: "WARN", id: "zoom-text", name: "", selector: top[0].s, detail: `even at 500% zoom, the most a browser allows, ${listOf(top.map((x) => `${x.s} (${x.grows.toFixed(1)}×)`))} doesn't reach twice its size (WCAG 1.4.4 asks that text can reach 200%): a size from vw alone, or a clamp() whose largest size is more than about 2.5 times its smallest, can't; give it a rem part and keep the ends within 2.5 times, like clamp(2rem, 1rem + 4vw, 5rem)` });
  }

  if (!over?.noViewport) {
    await page.landscape();
    await sleep(200);
    const cut = ((await page.evalSafe("__uic.clipped()")) || []).filter((s) => !before.has(s)).slice(0, 3);
    const wide = await page.evalSafe("__uic.overflow()");
    if (cut.length) add({ level: "FAIL", id: "landscape", name: "", selector: cut[0], detail: `on a phone held sideways (844 x 390) text is cut off in ${listOf(cut)}: a box as tall as the screen hides what doesn't fit (use min-height: 100svh, not height)` });
    if (wide && !wide.noViewport) add({ level: "FAIL", id: "landscape", name: "", selector: "", detail: `on a phone held sideways (844 x 390) the page is ${wide.scrollWidth} px, so it scrolls sideways${wide.culprits.length ? `; sticking out: ${wide.culprits.join(", ")}` : ""}` });
  }
  await page.desktop();
  await sleep(150);
}

// Long names, emails and amounts, at a common phone width and on the desktop. The values are
// ui-check's own, so what they break is a WARN: whether text that long can come is for people to
// say. Leaves the desktop view.
const LONG_BREAKS = {
  cut: (b, at) => `is cut off ${at}: ${b.other} hides what doesn't fit. Let it grow (min-height, not a fixed height), or end the text with an ellipsis`,
  out: (b, at) => `sticks ${b.by} px out of ${b.other} ${at}: let it break (overflow-wrap: anywhere, no nowrap), with min-width: 0 when it sits in a flex or grid row`,
  over: (b, at) => `runs over ${b.other} ${at}: put the two in one row that can wrap, instead of placing one on top of the other`,
  squash: (b, at) => `squeezes ${b.other} from ${b.from} to ${b.to} px ${at}: give that flex-shrink: 0`,
};
async function longTextPass(page, add) {
  const found = new Map();
  for (const width of [360, page.opts.width]) {
    await (width === page.opts.width ? page.desktop() : page.at(width));
    await sleep(200);
    for (const b of (await page.evalSafe("__uic.longText()")) || []) {
      const key = b.what === "sideways" ? b.what : [b.what, b.selector, b.other].join("|");
      if (!found.has(key)) found.set(key, { ...b, widths: [] });
      found.get(key).widths.push(width);
    }
  }
  for (const b of found.values()) {
    const at = `at ${b.widths.join(" and ")} px wide`;
    const detail = b.what === "sideways"
      ? `with long names, emails and amounts in its lists the page scrolls sideways ${at}; sticking out: ${b.other}: let it wrap, or give a wide table its own box to scroll in (overflow-x: auto)`
      : `a long ${b.kind} ("${b.value}") ${LONG_BREAKS[b.what](b, at)}`;
    add({ level: "WARN", id: "long-text", name: b.name.slice(0, 60), selector: b.selector, detail });
  }
}

// A first visit on a slow phone: the page once more in a clean browser profile (nothing cached,
// nothing saved), 390 px wide, on DevTools' "Slow 4G" and with a processor four times slower. What
// jumps while it loads is added up the way Chrome does for Core Web Vitals (CLS): jumps less than
// a second apart make a group of at most five seconds, and the worst group counts. Up to 0.1 is
// good, over 0.25 is poor.
const SLOW = { latency: 562.5, down: (1.6e6 * 0.9) / 8, up: (750e3 * 0.9) / 8, processor: 4, quiet: 2500, longest: 25000 };
const DEV_SERVER = /\/@vite\/client|webpack-hmr|hmr-client|\/_next\/static\/development\/|react-refresh|livereload\.js|browser-sync-client/;
const PUSHED = {
  picture: (what) => [`right after ${what} got its size`, "give it width and height in the HTML (or an aspect-ratio), so its space is kept"],
  added: (what) => [`right after ${what} was added`, "keep its space from the start, or lay it over the page"],
  class: (what) => [`right after a script ${what}`, "do that in a short script in the <head>, so the page is drawn that way from the start"],
  font: (what) => [`right after the font ${what} arrived`, "match the font shown before it (size-adjust and ascent-override in @font-face; next/font does it by itself)"],
};
async function slowVisit(page, url, ctx, pageRecord, add) {
  const unmeasured = (why) => add({ level: "UNVERIFIED", id: "layout-shift", page: "", name: "", selector: "", detail: `what jumps while the page loads wasn't measured: ${why}` });
  if (ctx.start.protocol === "file:") return unmeasured("the page was opened as a file, and nothing arrives slowly from a disk. Serve the folder (npx serve) to check it");
  if (page.log.some((e) => e.kind === "request" && DEV_SERVER.test(e.url))) return unmeasured("this is a development server, which sends styles and scripts in another way than the finished site. Build the site and run ui-check on that");
  const { browserContextId } = await page.cdp.send("Target.createBrowserContext");
  try {
    const slow = await openPage(page.cdp, ctx.opts, ctx.start, { browserContextId });
    await slow.send("Page.addScriptToEvaluateOnNewDocument", { source: "__uic.watchShifts();" });
    await slow.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await slow.send("Network.emulateNetworkConditions", { offline: false, latency: SLOW.latency, downloadThroughput: SLOW.down, uploadThroughput: SLOW.up });
    await slow.send("Emulation.setCPUThrottlingRate", { rate: SLOW.processor });
    const began = Date.now();
    const { errorText } = await slow.send("Page.navigate", { url });
    if (errorText) return unmeasured(`${pageRecord.page} didn't open for a first-time visitor (${errorText})`);
    let quietSince = 0;
    let finished = false;
    while (!finished && Date.now() - began < SLOW.longest) {
      await sleep(100);
      const loaded = (await slow.evalSafe("document.readyState")) === "complete";
      if (!loaded || slow.loading.size) quietSince = 0;
      else quietSince ||= Date.now();
      finished = quietSince > 0 && Date.now() - quietSince >= SLOW.quiet;
    }
    const moves = await slow.evalSafe("__uic.shifts()");
    if (!moves) return unmeasured(`${pageRecord.page} stopped answering on a slow phone`);
    const worst = worstShifts(moves);
    pageRecord.slowPhone = { shift: Math.round(worst.value * 1000) / 1000, finished };
    if (worst.value > 0.1) {
      const biggest = worst.shifts.reduce((a, b) => (b.value > a.value ? b : a));
      const [first, ...rest] = biggest.moved;
      const way = !first ? "" : first.gone ? "off the screen" : Math.abs(first.down) >= Math.abs(first.across) ? `${Math.abs(first.down)} px ${first.down < 0 ? "up" : "down"}` : `${Math.abs(first.across)} px sideways`;
      const [when, fix] = biggest.cause ? PUSHED[biggest.cause.kind](biggest.cause.what) : ["", "keep the space of everything that comes late: width and height on pictures, a min-height for what a script fills in, a fallback font of the same size"];
      add({
        level: worst.value > 0.25 ? "FAIL" : "WARN", id: "layout-shift", name: "", selector: first?.selector || "",
        detail: `on a slow phone the page jumps while it loads (layout shift ${worst.value.toFixed(2)}; up to 0.1 is good, over 0.25 is poor)${first ? `: ${first.selector} moved ${way}${rest.length ? `, with ${rest.length} more` : ""}` : ""}${when ? `, ${when}` : ""}: ${fix}`,
      });
    } else if (!finished) unmeasured(`${pageRecord.page} was still loading after ${SLOW.longest / 1000} s on a slow phone (up to then nothing jumped much)`);
  } finally {
    await page.cdp.send("Target.disposeBrowserContext", { browserContextId }).catch(() => {});
  }
}
function worstShifts(shifts) {
  let worst = { value: 0, shifts: [] };
  let group = null;
  for (const s of shifts) {
    if (!group || s.at - group.last >= 1000 || s.at - group.first >= 5000) group = { value: 0, first: s.at, shifts: [] };
    group.value += s.value;
    group.last = s.at;
    group.shifts.push(s);
    if (group.value > worst.value) worst = { value: group.value, shifts: [...group.shifts] };
  }
  return worst;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (typeof WebSocket === "undefined") die("this needs Node 22 or newer (it uses the built-in WebSocket)");
  const start = toUrl(opts.target);
  if (!start) die(`"${opts.target}" is neither a URL nor a file that exists`);
  if (!isLocal(start) && !opts.allowRemote) {
    die(`${start.href} isn't on this computer. ui-check presses buttons, so it runs only on a local copy with test data. For a test copy you're sure about, add --allow-remote (never production).`);
  }
  start.hash = "";
  let skip = null;
  if (opts.skip) {
    try { skip = new RegExp(opts.skip, "iu"); } catch (e) { die(`--skip isn't a valid pattern: ${e.message}`); }
  }
  const axe = await findAxe(opts.axe, start);
  const exe = findBrowser();
  if (!exe) die("no Chrome or Edge found. Install one, or set UI_CHECK_BROWSER to the browser's path.");

  const findings = [];
  const keys = new Set();
  const ctx = {
    opts, start, skip,
    axeSource: axe.file ? fs.readFileSync(axe.file, "utf8") : null,
    add: (f) => {
      const key = [f.level, f.id, f.page, f.selector, f.detail].join("|");
      if (!keys.has(key)) { keys.add(key); findings.push(f); }
    },
  };

  const browser = await launch(exe);
  let cdp = null;
  const pages = [];
  let product = "";
  const linkTargets = new Map();
  let externalLinks = 0;
  let otherLinks = 0;
  try {
    cdp = await CDP.connect(browser.ws);
    product = (await cdp.send("Browser.getVersion")).product;
    const page = await openPage(cdp, opts, start);
    const queue = [start.href];
    const queued = new Set(queue.map(pageKey));
    while (queue.length && pages.length < opts.pages) {
      const url = queue.shift();
      if (!opts.json) console.error(`checking ${short(url, start)} …`);
      const { pageRecord, links } = await checkPage(page, url, ctx);
      pages.push(pageRecord);
      for (const l of links) {
        if (!l.raw || l.raw.startsWith("#") || /^javascript:/i.test(l.raw)) continue;
        if (!/^(https?|file):/i.test(l.href)) { otherLinks++; continue; }
        if (!sameSite(l.href, start)) { externalLinks++; continue; }
        const clean = l.href.split("#")[0];
        if (!linkTargets.has(clean)) linkTargets.set(clean, { page: pageRecord.page, name: l.name, selector: l.selector });
        if (!l.download && PAGE_LIKE.test(new URL(clean).pathname) && !queued.has(pageKey(clean))) {
          queued.add(pageKey(clean));
          queue.push(clean);
        }
      }
    }
    craftAcrossPages(pages, ctx.add);
    for (const [href, from] of linkTargets) {
      const status = await linkStatus(href);
      if (!status.ok) ctx.add({ level: "FAIL", id: "broken-link", page: from.page, name: from.name, selector: from.selector, detail: `goes to ${short(href, start)}, which ${status.detail}` });
    }
  } catch (e) {
    console.error(`ui-check: ${e.message}`);
    process.exitCode = 2;
  } finally {
    try { await cdp?.send("Browser.close", {}, undefined, 5000); } catch {}
    await closeBrowser(browser);
  }
  if (process.exitCode === 2) return;
  if (!ctx.axeSource) {
    findings.push({ level: "UNVERIFIED", id: "axe", page: "", name: "", selector: "", detail: axe.why });
  }

  const order = { FAIL: 0, WARN: 1, UNVERIFIED: 2 };
  findings.sort((a, b) => order[a.level] - order[b.level]);
  const count = (level) => findings.filter((f) => f.level === level).length;
  const summary = {
    fail: count("FAIL"), warn: count("WARN"), unverified: count("UNVERIFIED"), pages: pages.length,
    linksChecked: linkTargets.size, externalLinksNotChecked: externalLinks, otherLinksNotChecked: otherLinks,
    pressed: pages.reduce((n, p) => n + p.presses.length, 0),
  };
  const result = { url: start.href, browser: product, accessibility: ctx.axeSource ? `axe ${ctx.axeVersion || ""}`.trim() : "basic checks", summary, findings, pages };

  if (opts.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    const out = [];
    out.push(`ui-check ${start.href}`);
    out.push(`${product}; accessibility: ${result.accessibility}`);
    out.push("");
    for (const f of findings) {
      const who = f.name ? `"${f.name}"${f.selector ? ` (${f.selector})` : ""}` : f.selector;
      out.push(`${f.level.padEnd(10)} ${f.id.padEnd(22)} ${(f.page || "").padEnd(16)} ${who ? `${who}: ` : ""}${f.detail}`);
    }
    if (!findings.length) out.push("No problems found.");
    out.push("");
    for (const p of pages) {
      const names = p.keyboard.slice(0, 15).map((s) => (s.name ? `"${s.name}"` : `(no name) ${s.selector}`));
      out.push(`Keyboard on ${p.page}: ${p.keyboard.length} Tab stop${p.keyboard.length === 1 ? "" : "s"}${names.length ? `: ${names.join(", ")}${p.keyboard.length > 15 ? ", …" : ""}` : ""}`);
    }
    for (const p of pages) {
      if (!p.craft) continue;
      const c = p.craft;
      out.push(`Craft on ${p.page}: ${c.sizes.length} font sizes, ${c.weights.length} weights, ${c.lineHeights.length} line heights, ${c.textColours} text colours, corners ${c.radii.join("/") || "none"}, buttons ${c.buttonHeights.join("/") || "none"} px, ${c.spacingOnScale}% of spacing on a 4 px scale`);
    }
    for (const p of pages) if (p.slowPhone) out.push(`Slow phone on ${p.page}: layout shift ${p.slowPhone.shift}${p.slowPhone.finished ? "" : " (still loading when the check stopped)"}`);
    out.push(`Checked ${summary.pages} page${summary.pages === 1 ? "" : "s"}, ${summary.linksChecked} same-site links (not followed: ${summary.externalLinksNotChecked} to other sites, ${summary.otherLinksNotChecked} phone, mail or app links), pressed ${summary.pressed} controls.`);
    out.push(`Result: ${summary.fail} FAIL, ${summary.warn} WARN, ${summary.unverified} UNVERIFIED.`);
    console.log(out.join("\n"));
  }
  process.exitCode = summary.fail ? 1 : 0;
}

main().catch((e) => {
  console.error(`ui-check: ${e.stack || e.message}`);
  process.exit(2);
});
