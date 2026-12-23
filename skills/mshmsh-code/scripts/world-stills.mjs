#!/usr/bin/env node
// world-stills.mjs: the still pictures for a page that uses world.js (assets/scenes/). It opens the
// page in headless Chrome or Edge, rests the 3D piece in each [data-view] spot in turn and saves
// what the canvas draws there, on a clear background, at twice the spot's size. Put each picture in
// its spot as an <img>: the page shows them without WebGL, with reduced motion, and while three.js
// and the model load. No dependencies: it drives the browser over the DevTools protocol (Node 22+).
//
// Usage:
//   node world-stills.mjs <url-or-html-file> [options]
// Options:
//   --out=stills       folder for the pictures (made if missing)
//   --width=1440       the window the page is laid out in: the pictures take the spots' shape at
//   --height=900       this size; make a second set for a layout whose spots have another shape
//   --scale=2          pixels per CSS pixel in the pictures
//   --format=webp      webp or png
//   --quality=82       WebP quality, 0 to 100
// A file is served from its own folder over http (modules don't load from file://); --root=DIR
// serves a wider folder, for pages that load /assets/... from above their own.
// It prints an <img> line for each spot. Exit code 0 done, 1 the piece didn't draw, 2 it couldn't run.

import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// A stop after the browser has started: thrown, so the browser is closed on the way out.
class Stop extends Error { constructor(message, code) { super(message); this.code = code; } }
function die(message, code = 2) {
  console.error(`world-stills: ${message}`);
  process.exit(code);
}

function parseArgs(argv) {
  const o = { out: "stills", width: 1440, height: 900, scale: 2, format: "webp", quality: 82, root: null, target: null };
  for (const arg of argv) {
    const m = /^--([a-z]+)(?:=(.*))?$/.exec(arg);
    if (!m) { o.target = arg; continue; }
    const [, key, value = ""] = m;
    const num = () => { const n = Number(value); if (!Number.isFinite(n) || n <= 0) die(`--${key} needs a number`); return n; };
    switch (key) {
      case "out": o.out = value; break;
      case "width": o.width = Math.round(num()); break;
      case "height": o.height = Math.round(num()); break;
      case "scale": o.scale = num(); break;
      case "quality": o.quality = Math.min(100, Math.round(num())); break;
      case "format": if (!["webp", "png"].includes(value)) die("--format is webp or png"); o.format = value; break;
      case "root": o.root = value; break;
      case "help": console.log(fs.readFileSync(new URL(import.meta.url), "utf8").split("\n").filter((l) => l.startsWith("//")).map((l) => l.replace(/^\/\/ ?/, "")).join("\n")); process.exit(0);
      default: die(`unknown option --${key} (see --help)`);
    }
  }
  if (!o.target) die("give the page, like: node world-stills.mjs index.html --out=img/stills");
  return o;
}

// The same browser search as ui-check.mjs.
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
    if (Date.now() > until) return console.error(`world-stills: could not delete the browser's folder ${profile}: something still uses it`);
  }
}

async function launch(exe) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "world-stills-"));
  // --enable-unsafe-swiftshader lets WebGL draw on a computer without a graphics card. It is only
  // unsafe for untrusted pages, and this opens the page it is given.
  const args = [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run",
    "--no-default-browser-check", "--disable-extensions", "--disable-sync", "--mute-audio", "--hide-scrollbars",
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
function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let id = 0;
    const pending = new Map();
    const listeners = [];
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(typeof event.data === "string" ? event.data : Buffer.from(event.data).toString());
      if (msg.id === undefined) { for (const listener of listeners) listener(msg); return; }
      const waiting = pending.get(msg.id);
      if (!waiting) return;
      pending.delete(msg.id);
      clearTimeout(waiting.timer);
      if (msg.error) waiting.reject(new Error(`${waiting.method}: ${msg.error.message}`));
      else waiting.resolve(msg.result);
    });
    ws.addEventListener("open", () => resolve({
      send(method, params = {}, sessionId, timeout = 60000) {
        const n = ++id;
        ws.send(JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) }));
        return new Promise((ok, fail) => {
          const timer = setTimeout(() => { pending.delete(n); fail(new Error(`${method}: no answer in ${timeout / 1000} s`)); }, timeout);
          pending.set(n, { resolve: ok, reject: fail, method, timer });
        });
      },
      on(listener) { listeners.push(listener); },
    }), { once: true });
    ws.addEventListener("error", () => reject(new Error("couldn't connect to the browser")), { once: true });
  });
}

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".gltf": "model/gltf+json", ".glb": "model/gltf-binary",
  ".bin": "application/octet-stream", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
  ".avif": "image/avif", ".ktx2": "image/ktx2", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff",
};
function serve(root) {
  const server = http.createServer((req, res) => {
    let file = path.join(root, decodeURIComponent(new URL(req.url, "http://localhost").pathname));
    if (file.endsWith(path.sep)) file = path.join(file, "index.html");
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream" });
    res.end(fs.readFileSync(file));
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (typeof WebSocket === "undefined") die("this needs Node 22 or newer (it uses the built-in WebSocket)");
  let url, server = null;
  if (/^https?:\/\//i.test(opts.target)) url = opts.target;
  else if (fs.existsSync(opts.target)) {
    const file = path.resolve(opts.target);
    const root = path.resolve(opts.root ?? path.dirname(file));
    if (path.relative(root, file).startsWith("..")) die(`${opts.target} isn't inside --root=${opts.root}`);
    server = await serve(root);
    url = `http://127.0.0.1:${server.address().port}/${path.relative(root, file).split(path.sep).map(encodeURIComponent).join("/")}`;
  } else die(`"${opts.target}" is neither a URL nor a file that exists`);
  const exe = findBrowser();
  if (!exe) die("no Chrome or Edge found. Install one, or set UI_CHECK_BROWSER to the browser's path.");

  const browser = await launch(exe);
  let cdp = null;
  const errors = [];
  try {
    cdp = await connect(browser.ws);
    const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
    const send = (method, params) => cdp.send(method, params, sessionId);
    const evaluate = async (expression) => {
      const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split("\n")[0] || r.exceptionDetails.text);
      return r.result.value;
    };
    cdp.on((msg) => {
      if (msg.sessionId !== sessionId) return;
      if (msg.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(msg.params.type)) errors.push(msg.params.args.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 200));
      if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails.exception?.description?.split("\n")[0] ?? "an uncaught error");
    });
    await send("Runtime.enable");
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: opts.width, height: opts.height, deviceScaleFactor: opts.scale, mobile: false });
    await send("Page.navigate", { url });
    let state = null;
    for (let i = 0; i < 600; i++) {
      await sleep(100);
      state = await evaluate(`document.readyState === "complete" ? (document.querySelector("canvas[data-world]")?.dataset.worldState ?? "none") : null`).catch(() => null);
      if (["ready", "off", "none"].includes(state)) break;
    }
    if (state === "none") throw new Stop("the page has no canvas[data-world]", 1);
    if (state !== "ready") throw new Stop(`the piece didn't draw (the world says "${state}")${errors.length ? `: ${errors.join("; ")}` : ""}`, 1);

    const spots = await evaluate(`(() => {
      const all = [...document.querySelectorAll("[data-view]")];
      window.__stillSpots = all;
      const resting = document.querySelector("canvas[data-world]").world.spots;
      return all.map((el, i) => ({ i, name: el.id || "", rest: resting.find((s) => s.el === el)?.rest ?? null }));
    })()`);
    fs.mkdirSync(opts.out, { recursive: true });
    await send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
    const lines = [];
    for (const spot of spots) {
      const name = `${spot.name || `still-${spot.i + 1}`}.${opts.format}`;
      if (spot.rest === null) { console.error(`world-stills: spot ${spot.i + 1} is hidden at ${opts.width}x${opts.height} or shares its place with another, so it has no picture`); continue; }
      await evaluate(`scrollTo(0, ${spot.rest})`);
      // wait until the view has caught up with the scroll, at most 6 s
      await sleep(200);
      for (let i = 0; i < 120 && (await evaluate(`document.querySelector("canvas[data-world]").world.drawing`)); i++) await sleep(50);
      await sleep(150);
      const box = await evaluate(`(() => {
        const style = document.createElement("style");
        style.id = "__world_stills";
        style.textContent = "html, body { background: transparent !important; } body * { visibility: hidden !important; } canvas[data-world] { visibility: visible !important; }";
        document.head.append(style);
        const r = window.__stillSpots[${spot.i}].getBoundingClientRect();
        return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height };
      })()`);
      await sleep(100);
      const shot = await send("Page.captureScreenshot", { format: opts.format, ...(opts.format === "webp" ? { quality: opts.quality } : {}), clip: { ...box, scale: 1 } });
      await evaluate(`document.getElementById("__world_stills").remove()`);
      fs.writeFileSync(path.join(opts.out, name), Buffer.from(shot.data, "base64"));
      lines.push(`spot ${spot.i + 1}: <img src="${path.posix.join(opts.out.split(path.sep).join("/"), name)}" width="${Math.round(box.width * opts.scale)}" height="${Math.round(box.height * opts.scale)}" alt="">`);
    }
    console.log(lines.join("\n"));
    if (errors.length) console.error(`world-stills: the page logged: ${errors.join("; ")}`);
  } catch (e) {
    console.error(`world-stills: ${e.message}`);
    process.exitCode = e instanceof Stop ? e.code : 2;
  } finally {
    try { await cdp?.send("Browser.close", {}, undefined, 5000); } catch {}
    server?.close();
    await closeBrowser(browser);
  }
}

main();
