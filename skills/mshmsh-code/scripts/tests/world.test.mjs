// Tests for assets/scenes/world.js: a test page with a small glTF jug must pass ui-check with no
// FAIL and no WARN on a laptop, and again in frames as a phone, a phone on its side, a browser
// without WebGL and one asking for reduced motion. The page checks
// itself (world.html?check) and logs an error when the piece is in the wrong place or keeps drawing.
// It loads three.js 0.187.0, fetched once from jsDelivr into a cache and checked against its SHA-256.
// Needs Chrome or Edge and, the first time, the internet. Without them it says so and passes, unless
// UI_CHECK_REQUIRE_BROWSER=1 (CI).
// Run from the repo root: node skills/mshmsh-code/scripts/tests/world.test.mjs

import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const here = path.dirname(fileURLToPath(import.meta.url));
const skill = path.join(here, "..", "..");
const script = path.join(here, "..", "ui-check.mjs");
const strict = process.env.UI_CHECK_REQUIRE_BROWSER === "1";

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
const finish = () => {
  if (failures) {
    console.log(`\n${failures} check${failures === 1 ? "" : "s"} failed`);
    process.exit(1);
  }
  console.log("\nAll world tests pass.");
  process.exit(0);
};

// An 8-bit PNG's size and pixels, enough to read the pictures world-stills.mjs makes.
function readPng(buffer) {
  if (buffer.length < 33 || buffer.readUInt32BE(0) !== 0x89504e47) return null;
  let pos = 8, width = 0, height = 0, depth = 0, type = 0, interlace = 0;
  const data = [];
  while (pos + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(pos), kind = buffer.toString("ascii", pos + 4, pos + 8), body = buffer.subarray(pos + 8, pos + 8 + length);
    if (kind === "IHDR") [width, height, depth, type, interlace] = [body.readUInt32BE(0), body.readUInt32BE(4), body[8], body[9], body[12]];
    if (kind === "IDAT") data.push(body);
    pos += 12 + length;
  }
  if (depth !== 8 || type !== 6 || interlace) return { width, height, pixels: null };
  const raw = zlib.inflateSync(Buffer.concat(data)), stride = width * 4, pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)], line = y * (stride + 1) + 1;
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? pixels[y * stride + x - 4] : 0, b = y ? pixels[(y - 1) * stride + x] : 0, c = x >= 4 && y ? pixels[(y - 1) * stride + x - 4] : 0;
      let v = raw[line + x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      pixels[y * stride + x] = v & 255;
    }
  }
  return { width, height, pixels };
}

// The files themselves.
const js = path.join(skill, "assets", "scenes", "world.js");
check(fs.existsSync(js) && (await run("--check", [js])).code === 0, "world.js is there and parses");
const css = fs.readFileSync(path.join(skill, "assets", "scenes", "scenes.css"), "utf8");
check(/canvas\[data-world\]\s*\{[^}]*position:\s*fixed[^}]*pointer-events:\s*none/.test(css), "scenes.css makes canvas[data-world] a fixed layer that lets clicks through");
// The guide's import map is the one the test page uses, from jsDelivr instead of /vendor/three/.
const importMap = (text) => {
  const m = /<script type="importmap">([\s\S]*?)<\/script>/.exec(text);
  try { return m && JSON.stringify(JSON.parse(m[1].replaceAll("https://cdn.jsdelivr.net/npm/three@0.187.0/", "/vendor/three/"))); } catch { return null; }
};
const guideMap = importMap(fs.readFileSync(path.join(skill, "references", "platforms", "web-scenes.md"), "utf8"));
const pageMap = importMap(fs.readFileSync(path.join(here, "fixtures", "scenes", "world.html"), "utf8"));
check(guideMap && guideMap === pageMap, `web-scenes.md's import map is the tested one (guide ${guideMap}, test page ${pageMap})`);

// three.js, the version the guidance pins, with the hash of each file.
const THREE = "0.187.0";
const files = {
  "build/three.module.min.js": "49bfc58c4097915b4fcf08ed1ee245c0da687f02d35908f38266dbd3d5324ac2",
  "build/three.core.min.js": "60880f0fd017e6ad08a80c2f0f7015c336ba0a5b6dbdde733b9272ca89eb95e2",
  "examples/jsm/loaders/GLTFLoader.js": "532ac726e120039acbcd6cf54328c57acbf7b438176afaa6951257126d11bff1",
  "examples/jsm/utils/BufferGeometryUtils.js": "7bda2a8ba836b2bcf67cb938d4b9e1bb5d1b1bc616817103ed858c0b58296ce7",
  "examples/jsm/utils/SkeletonUtils.js": "b1632a703206c3d830de9fcbe515696770d04b71a15ee6b50afa6d2c3298c86f",
  "examples/jsm/environments/RoomEnvironment.js": "55f466192cc84298755a424c5e040345006b2ee1455589b3b54126c2ea4123f4",
};
const cache = path.join(os.tmpdir(), `mshmsh-code-three-${THREE}`);
const sha = (buffer) => crypto.createHash("sha256").update(buffer).digest("hex");
let missing = null;
for (const [name, hash] of Object.entries(files)) {
  const file = path.join(cache, name);
  if (fs.existsSync(file) && sha(fs.readFileSync(file)) === hash) continue;
  try {
    const res = await fetch(`https://cdn.jsdelivr.net/npm/three@${THREE}/${name}`, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = Buffer.from(await res.arrayBuffer());
    if (sha(body) !== hash) throw new Error("its SHA-256 doesn't match");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, body);
  } catch (e) {
    missing = `three@${THREE}/${name}: ${e.message}`;
    break;
  }
}
if (missing) {
  if (strict) check(false, `three.js for the test page (${missing})`);
  else console.log(`skip: couldn't fetch ${missing}, so the browser checks didn't run`);
  finish();
}

// The skill folder, with three.js under /vendor/three/, served so the test pages can load both.
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".gltf": "model/gltf+json", ".bin": "application/octet-stream",
};
const server = http.createServer((req, res) => {
  const want = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  const [root, rel] = want.startsWith("/vendor/three/") ? [cache, want.slice("/vendor/three/".length)] : [skill, want];
  const file = path.join(root, rel);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("not found");
    return;
  }
  res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
  res.end(req.method === "HEAD" ? undefined : fs.readFileSync(file));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}/scripts/tests/fixtures/scenes/`;
// Each page, the wait its own checks need, and the Tab stops that must come in this order.
const pages = [
  { file: "world.html?check", wait: 12000, stops: ["Skip to content", "Order a jug"] },
  { file: "worlds.html", wait: 40000, stops: [] }, // its frames run one after another; it reports at 36 s
  // A page that swaps its content by script: world.stop(), new spots, world.start().
  { file: "world.html?swap", wait: 15000, stops: ["Skip to content", "Book a visit"] },
];

try {
  for (const { file, wait, stops: wanted } of pages) {
    const r = await run(script, [base + file, "--pages=1", "--json", "--no-axe", `--wait=${wait}`]);
    if (r.code === 2 && /no Chrome or Edge/.test(r.stderr)) {
      if (strict) check(false, "a browser to run the checks in (UI_CHECK_REQUIRE_BROWSER=1)");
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

  // world-stills.mjs: a picture of the piece in each spot, twice the spot's size (384 x 512 CSS px
  // on a 1280 px screen), on a clear background. The first and last show the whole piece filling
  // its spot; the second is the close-up, drawn right across the spot's middle.
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "world-stills-test-"));
  const made = await run(path.join(here, "..", "world-stills.mjs"), [base + "world.html", `--out=${out}`, "--format=png", "--width=1280", "--height=800"]);
  check(made.code === 0, `world-stills.mjs makes the pictures (exit ${made.code}${made.stderr.trim() ? `; ${made.stderr.trim().slice(0, 300)}` : ""})`);
  for (const n of [1, 2, 3]) {
    const file = path.join(out, `still-${n}.png`);
    const png = fs.existsSync(file) ? readPng(fs.readFileSync(file)) : null;
    if (!png?.pixels) { check(false, `world-stills.mjs: still-${n}.png is an RGBA picture`); continue; }
    const alpha = (x, y) => png.pixels[(y * png.width + x) * 4 + 3];
    let l = png.width, t = png.height, r = -1, b = -1;
    for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) if (alpha(x, y) > 24) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
    const fills = r < 0 ? 0 : Math.max((r + 1 - l) / png.width, (b + 1 - t) / png.height);
    // the close-up fills most of its spot, so it only needs some clear background
    const clear = n === 2 ? png.pixels.some((v, i) => i % 4 === 3 && v === 0) : alpha(1, 1) === 0 && alpha(png.width - 2, png.height - 2) === 0;
    const whole = n === 2 ? alpha(png.width >> 1, png.height >> 1) > 24 : fills > 0.8;
    check(png.width === 768 && png.height === 1024 && clear && whole, `world-stills.mjs: still-${n}.png is 768 x 1024 (${png.width} x ${png.height}), clear round the piece (${clear}) and ${n === 2 ? "drawn across its middle" : `filled by the piece (${fills.toFixed(2)})`}`);
  }
  fs.rmSync(out, { recursive: true, force: true });
} finally {
  server.close();
}
finish();
