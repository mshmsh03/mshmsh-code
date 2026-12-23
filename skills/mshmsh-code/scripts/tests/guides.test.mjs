// Tests for the guides: facts a model trained before 2026 gets wrong, which the guides must carry
// with their date (browser support, WCAG 2.2 by name, the European Accessibility Act, number
// fields, dark mode, right-to-left mirroring, platform design languages). A guide that loses one
// fails here. Run from the repo root: node skills/mshmsh-code/scripts/tests/guides.test.mjs

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const skill = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (file) => fs.readFileSync(path.join(skill, "references", file), "utf8");

let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${label}`);
  if (!ok) failures++;
};
// A section: from its heading to the next heading of the same level.
const section = (text, heading) => {
  const start = text.indexOf(heading);
  if (start < 0) return "";
  const level = heading.match(/^#+/)[0];
  const next = text.slice(start + heading.length).search(new RegExp(`\\n${level} `));
  return next < 0 ? text.slice(start) : text.slice(start, start + heading.length + next);
};

const web = read("platforms/web.md");
const css = section(web, "## 14. New CSS");
check(css && /checked on 2026-12-19/i.test(css) && /webstatus\.dev/.test(css), "web.md §14: new CSS by browser support, with the date it was checked and where to check again");
check(/animation-timeline/.test(css) && /@supports/.test(css) && /visible state/.test(css), "web.md §14: a scroll reveal keeps the visible state as the default and puts the effect in @supports");
check(/interpolate-size/.test(css) && /grid-template-rows/.test(css), "web.md §14: Chrome-only height animation, with the grid fallback");
check(/anchor/.test(css) && /Firefox 162/.test(css), "web.md §14: anchor positioning and cross-document view transitions arrived in Firefox 162");
check(/2\.4\.11/.test(web) && /2\.5\.7/.test(web) && /3\.3\.7/.test(web) && /3\.3\.8/.test(web), "web.md: WCAG 2.2's new criteria named, so specs and audits can cite them");
check(/APCA/.test(web) && /WCAG 3/.test(web), "web.md: WCAG 3 is a draft and APCA isn't the legal test");
check(/cookie bar/.test(section(web, "## 2. Focus")), "web.md §2: every fixed bar, not only the header, keeps clear of the focused control");
check(/type="number"/.test(section(web, "## 1. Forms")) && /inputmode="decimal"/.test(web), "web.md §1: no type=\"number\" for phones, prices and codes");
check(/novalidate/.test(web) && /submit only/i.test(web), "web.md §1: when to validate is offered as a choice, with the browser's bubbles off");
check(/full-page load/.test(section(web, "## 3. Every")), "web.md §3: skeletons only for a full-page load");
check(/aria-sort/.test(web) && /<caption>/.test(web), "web.md: a table stays a table on phones and sorts accessibly");
check(/light-dark\(/.test(web) && /raised layer[^\n]*lighter/.test(web) && /forced-colors/.test(web), "web.md §4: a dark-mode recipe (light-dark(), raised surfaces lighter, forced colours)");
{
  const cwv = section(web, "## 7. Core Web Vitals");
  check(/size-adjust[^\n]*Safari 17/.test(cwv) && /ascent-override[^\n]*27\.3/.test(cwv) && !/ignored these until 27\.3/.test(cwv),
    "web.md §7: Safari has applied size-adjust since 17; only ascent-override and the other metric overrides waited for 27.3");
}
check(/Vazirmatn/.test(web) && /162 KB/.test(web), "web.md §8: a Sorani font has its own budget, with measured sizes");
{
  const own = web.match(/\*\*Self-hosting a Kurdish or Arabic font\*\*[^\n]*(\n {4}[^\n]*)*/)?.[0] ?? "";
  check(/pyftsubset/.test(own) && /U\+0600-06FF/.test(own) && /U\+200C/.test(own), "web.md §8: how to cut a self-hosted Kurdish font down to the letters a site uses (keeping the joiners)");
  check(/108 KB to 68 KB/.test(own) && /HarfBuzz/.test(own) && /2026-12-19/.test(own), "web.md §8: what the cut saves, measured, and that the text shapes the same after it");
  check(/U\+FB50-FDFF/.test(own) && /leave out/i.test(own) && /default feature/i.test(own), "web.md §8: the presentation-form blocks cost bytes for nothing, and the default features keep the joins");
}

const discovery = read("build/discovery-and-specs.md");
check(/European Accessibility Act/.test(discovery) && /EN 301 549/.test(discovery), "discovery-and-specs.md: the EU question and its standard");

const visual = read("concerns/visual-design-and-ux-writing.md");
check(/glass/i.test(section(visual, "## 3. Check the plan")) && /navigation/.test(section(visual, "## 3. Check the plan")), "visual-design-and-ux-writing.md §3: glass on content is a default, and it belongs to navigation");
check(/two-line rows/.test(visual) && /table semantics|real `<table>`/.test(section(visual, "## 9. Screens")), "visual-design-and-ux-writing.md §9: phone tables keep their table semantics");

const rtl = read("concerns/localization-and-rtl.md");
const rtlWeb = section(rtl, "## 6. Right-to-left on the web");
check(/progress bars/.test(rtlWeb) && /clocks/.test(rtlWeb) && /media controls/.test(rtlWeb), "localization-and-rtl.md §6: what mirrors (progress, sliders) and what doesn't (clocks, media controls)");
check(/back points right/.test(rtlWeb) && /never mirror an icon already drawn/i.test(rtlWeb), "localization-and-rtl.md §6: in RTL back points right; draw the left-to-right icon and mirror it once (a test build flipped an arrow twice)");
check(/three lines/.test(rtlWeb) && /dirname/.test(rtlWeb), "localization-and-rtl.md §6: a paragraph aligns by its own language; dir=auto and dirname on fields");
check(/Kurmanji/.test(rtl), "localization-and-rtl.md: `ku` is Kurmanji in Latin letters, Sorani is `ckb`");
{
  const sizes = rtl.match(/How much larger depends on the Kurdish face[^\n]*/)?.[0] ?? "";
  check(/Kufi[^\n]*1\.0/.test(sizes) && /Naskh[^\n]*1\.2/.test(sizes) && /2026-12-19/.test(sizes), "localization-and-rtl.md: how much larger Sorani is set depends on the face, measured (Kufi about 1.0x, Naskh about 1.25x)");
  check(/size-adjust/.test(sizes) && /unicode-range/.test(sizes) && /Safari 17/.test(sizes), "localization-and-rtl.md: set the Kurdish size once with size-adjust on its @font-face");
}

const mobile = read("platforms/mobile.md");
check(/haptic/i.test(mobile) && /reject/.test(section(mobile, "## 3. Permissions")), "mobile.md §3: haptics by meaning, and the pre-permission screens Apple rejects");

const conventions = read("concerns/platform-conventions.md");
check(/material-web/.test(conventions) && /maintenance/.test(conventions), "platform-conventions.md: Material Web is frozen, no official Expressive on the web");
check(/navigation layer/.test(conventions) && /Reduce Transparency/.test(conventions), "platform-conventions.md: Liquid Glass belongs to the navigation layer");

const scenes = read("platforms/web-scenes.md");
check(/animation-timeline/.test(scenes), "web-scenes.md: native scroll-driven animations for the simple cases");
check(/data-fill|fill-in/.test(section(scenes, "## 10. Check it")) && /\baxe\b/.test(section(scenes, "## 10. Check it")), "web-scenes.md §10: what the check says about the fill-in sentence's unlit words");

// The frontend round (2026-12-19, afternoon): parts of a page, behaviour, type for screens, what a
// finished site ships with, hosting, rendering, consent. A guide that loses one fails here.
const exists = (file) => fs.existsSync(path.join(skill, "references", file));
const parts = exists("platforms/web-parts.md") ? read("platforms/web-parts.md") : "";
const skillMd = fs.readFileSync(path.join(skill, "SKILL.md"), "utf8");
check(parts && /web-parts\.md/.test(skillMd) && /web-parts\.md/.test(web), "web-parts.md: a guide to the parts of a page, named in SKILL.md and web.md");
check(/2\.2\.2/.test(parts) && /scroll-snap/.test(parts) && /pause/i.test(parts) && /autoplay/i.test(parts), "web-parts.md: carousels: no autoplay on phones, a pause control (WCAG 2.2.2), scroll-snap and real buttons");
check(/27%/.test(parts) && /48%/.test(parts) && /role="menu"/.test(parts) && /aria-expanded/.test(parts), "web-parts.md: navigation: hidden menus get used less on desktop (NN/g), disclosure, not role=\"menu\"");
check(/closedby/.test(parts) && /scroll/i.test(section(parts, "## 4. Dialogs")), "web-parts.md §4: dialogs: light dismiss with closedby and its fallback, the page kept from scrolling behind");
check(/role="status"/.test(parts) && /8 s/.test(parts) && /1\.4\.13/.test(parts) && /title/.test(parts), "web-parts.md: toasts stay long enough and never take focus; tooltips follow WCAG 1.4.13, never title");
check(/::after/.test(parts) && /never wrap/i.test(parts), "web-parts.md: a whole-card link without wrapping the card in one <a>");
check(/<details name/.test(parts) && /Load more/.test(parts) && /three fields/i.test(parts) && /number field/i.test(parts), "web-parts.md: native first: accordions, load more with real URLs, a date in three fields, a slider with a number field");

const forms = section(web, "## 1. Forms");
check(/aria-disabled/.test(forms) && /focus/.test(forms) && /repeat/i.test(forms), "web.md §1: a busy submit button keeps focus (aria-disabled) and ignores repeat presses");
check(/sessionStorage/.test(forms) && /beforeunload/.test(forms) && /`unload`/.test(forms), "web.md §1: long forms keep a draft and warn only while there are unsaved changes");
check(/@media \(hover: hover\)/.test(web), "web.md: hover effects only where there is a pointer that hovers");
const states = section(web, "## 3. Every");
check(/AbortSignal\.timeout/.test(states) && /10 s/.test(states) && /0\.1 s/.test(states), "web.md §3: what to show by how long the wait is, and a timeout on every request");
check(/2\.5/.test(web) && /1\.4\.4/.test(web) && /1\.4\.12/.test(web) && /rem/.test(web), "web.md: fluid type that still grows at 200% zoom, and the WCAG text-spacing test");
check(/mobile-first/i.test(web) && /container quer/i.test(web) && /auto-fit/.test(web) && /where the content breaks/i.test(web), "web.md: a responsive method: mobile-first, breakpoints where the content breaks, container queries");
check(/html-validate/.test(web) && /<div\/>/.test(web) && /landmark/i.test(web), "web.md: valid HTML and landmarks, checked before done");
check(/youtube-nocookie/.test(web) && /currentColor/.test(web) && /DOMPurify/.test(web), "web.md: embeds behind a facade, and SVG: inline for icons, sanitised when uploaded");
check(/Lighthouse 13/.test(web) && /INP/.test(section(web, "## 12. Measuring")) && /TBT/.test(web), "web.md §12: what the Lighthouse score weighs, and that it doesn't measure INP");
check(/Bunny/.test(web) && /\bEU\b/.test(section(web, "## 8. Images")), "web.md §8: self-hosted fonts first, and the EU question before a font CDN");

const shipping = read("build/shipping.md");
const launch = section(shipping, "## 7. Launch");
check(/site-check/.test(launch) && /ISO 639-1/.test(launch) && /"ku"/.test(launch), "shipping.md §7: site-check before launch; hreflang takes ISO 639-1 codes (Sorani is \"ku\" there)");
check(/May 2026/.test(launch) && /priority/.test(launch) && /noindex/.test(launch), "shipping.md §7: FAQ rich results ended, the sitemap's priority is ignored, robots.txt doesn't remove a page");
check(/commercial/i.test(section(shipping, "## 2. Deploying")) && /Hobby/.test(shipping) && /checked on 2026-12-19/i.test(shipping), "shipping.md §2: free hosts and their commercial-use rules, with the date checked");
check(/Reject/.test(launch) && /Accept/.test(launch) && /\bEU\b/.test(launch) && /GoatCounter|Umami/.test(launch), "shipping.md §7: a cookie banner only when needed, Reject as easy as Accept, cookie-free analytics");
check(/client/i.test(launch) && /renew/i.test(launch), "shipping.md §7: a hand-over page the client can use (the domain and when it renews, how to change a text)");

const stack = read("build/choosing-a-stack.md");
check(/islands/i.test(stack) && /SSR/.test(stack) && /behind a login/i.test(stack), "choosing-a-stack.md: how to render each kind of site (static first, an SPA behind a login, SSR per visitor)");
check(/TinyMCE/.test(stack) && /GPL/.test(stack) && /no build step/i.test(stack), "choosing-a-stack.md: a CMS only when the client edits, editors' licences, and no build step for a plain site");

const l10n = read("concerns/localization-and-rtl.md");
check(/tabular-nums/.test(l10n) && /Zain/.test(l10n) && /line-height: normal/.test(l10n) && /2\.11/.test(l10n), "localization-and-rtl.md: Kurdish digits that line up, and no line-height: normal on Arabic-script text");

const usability = read("audit/usability.md");
check(/Faulkner/.test(usability) && /own scale/.test(usability) && /second round/i.test(usability), "usability.md: the score is this skill's own scale; five people can miss problems; a second round");

const visualDesign = read("concerns/visual-design-and-ux-writing.md");
check(/57%/.test(visualDesign) && /2018/.test(visualDesign) && /\+202%/.test(visualDesign), "visual-design-and-ux-writing.md: the first screen by NN/g's numbers, and numbers not to quote");
check(/site-check\.mjs/.test(skillMd), "SKILL.md: site-check.mjs is listed with the scripts");

// The software-engineering round (2026-12-19): APIs, queues and free backends for a small client.
const archData = read("build/architecture-and-data.md");
const backend = read("platforms/backend-and-apis.md");
check(/RFC 9457/.test(archData) && /problem\+json/.test(archData) && /translat/i.test(section(archData, "## 2.")), "architecture-and-data.md §2: the error shape can be RFC 9457 problem details; a stable code for programs, a translated message for people");
const idem = section(archData, "## 4. Idempotency");
check(/Idempotency-Key/.test(idem) && /draft/i.test(idem) && /same response|original response/i.test(idem) && /deadline/i.test(idem), "architecture-and-data.md §4: a repeated key gets the original response back; the header is an IETF draft; retries have a total deadline");
check(/tie-breaker|tiebreaker/i.test(archData) && /OpenAPI 3\.1/.test(backend), "pagination sorts with a unique tie-breaker; the contract is an OpenAPI 3.1 file made from the types");
const jobs = section(backend, "## 4. Background");
check(/pg-boss/.test(jobs) && /Graphile Worker/.test(jobs) && /same transaction/i.test(jobs) && /advisory lock/i.test(jobs) && /failed/i.test(jobs), "backend-and-apis.md §4: a queue in the same database (pg-boss, Graphile Worker), queued in the same transaction, one cron run across instances, failed jobs visible");
const serverless = section(backend, "## 5. Serverless");
check(/10 ms/.test(serverless) && /Blaze/.test(backend) && /30 days/.test(serverless) && /checked on 2026-12-19/i.test(serverless), "backend-and-apis.md §5: free backend limits that bite (Workers' 10 ms CPU, Firebase Functions need Blaze, Render's free database expires), with the date checked");

// Testing and delivery for one builder (2026-12-19).
const testing = read("build/testing.md");
const level = section(testing, "## 1. What to test");
check(/trophy/i.test(level) && /pyramid/i.test(level) && /rules|policies/i.test(level), "testing.md §1: the mix follows where the risk is (pyramid or trophy), and a Supabase or Firebase app tests its rules most");
check(/StrykerJS/.test(testing) && /mutmut/.test(testing) && /fast-check/.test(testing) && /Hypothesis/.test(testing), "testing.md §3: mutation tools by name, and property tests for money, dates and digits");
check(/--user-data-dir[^\n]*TEMP[^\n]*TMP[^\n]*until it is gone[^\n]*closeBrowser/.test(section(testing, "## 8.")), "testing.md §8: a browser script of your own deletes the browser's folder, and waits until Windows lets go of it");
check(/k6/.test(testing) && /autocannon/.test(testing) && /p95/.test(testing), "testing.md: a load check before launch with a free tool and a pass line");
check(/CI/.test(section(testing, "## 6. E2E")) && /same (OS|image)|Docker image/i.test(section(testing, "## 6. E2E")), "testing.md §6: screenshot baselines made where CI runs them");
const shipAll = read("build/shipping.md");
check(/public repositor/i.test(section(shipAll, "## 1. Environments")) && /\$12/.test(shipAll) && /macOS/.test(shipAll), "shipping.md: GitHub Free's limits (protected environments only on public repos; the Actions allowance in dollars)");
const migrations = section(shipAll, "## 6. Migrations");
check(/Supabase Free/.test(migrations) && /restor/i.test(migrations) && /db dump/.test(migrations), "shipping.md §6: Supabase Free has no backups: a dump you have restored once");
check(/blameless/i.test(shipAll) && /UptimeRobot/.test(shipAll) && /5,000 errors/.test(shipAll), "shipping.md §5: free monitoring limits and a short, blameless incident note");

// Data and fundamentals for one small client (2026-12-19, measured where it says so).
check(/BEGIN IMMEDIATE/.test(read("build/choosing-a-stack.md")) && /busy_timeout/.test(read("build/choosing-a-stack.md")) && /Litestream/.test(read("build/choosing-a-stack.md")), "choosing-a-stack.md §6: SQLite on a server: WAL, busy_timeout, BEGIN IMMEDIATE, a restore path");
check(/AbortSignal\.timeout/.test(archData) && /context\.WithTimeout/.test(archData) && /requests/.test(archData), "architecture-and-data.md: how each runtime sets a timeout (Node's fetch waits minutes, Python's requests forever)");
const hosting = section(read("build/choosing-a-stack.md"), "## 7. Hosting");
check(/commercial/i.test(hosting) && /pause|sleep/i.test(hosting) && /backups/i.test(hosting) && /card/i.test(hosting), "choosing-a-stack.md §7: five questions for every free host (business use, pausing, backups, caps, a card)");
check(/42501/.test(backend) && /GRANT|grant/.test(section(backend, "## 6. Backend-as-a-service")) && /30 May 2026|October 2026/.test(backend), "backend-and-apis.md §6: Supabase's 2026 change: new tables need an explicit grant (to authenticated, not anon)");
check(/Read Committed/.test(archData) && /40001/.test(archData) && /version/i.test(section(archData, "## 6. Queries")) && /EXCLUDE|exclusion constraint/i.test(archData), "architecture-and-data.md §6: isolation levels, rules across rows, optimistic locking and an exclusion constraint for bookings");
check(/en-US/.test(l10n) && /ڕ/.test(section(l10n, "## 3. Numbers")) && /Intl\.Segmenter/.test(l10n), "localization-and-rtl.md: Node has no Sorani collator (ڕ lands after ز): test the 33 letters; Intl.Segmenter for cutting text");
check(/27/.test(read("build/security.md")) && /\\p\{L\}/.test(read("build/security.md")), "security.md: ReDoS with a measured Kurdish example and a test");
check(/IANA zone/.test(l10n) && /Temporal/.test(l10n) && /appointment/i.test(l10n), "localization-and-rtl.md §3: future appointments keep local time and zone; Temporal not usable everywhere yet");
check(/restore drill|restored .*minutes|minutes it took/i.test(shipAll) && /Neon/.test(shipAll), "shipping.md: a timed restore drill, and free databases whose restore window is short or missing");
check(/partial unique index|unique index .* where deleted_at is null/i.test(archData) && /as strings/i.test(archData), "architecture-and-data.md: unique keys with soft delete; 64-bit ids and numerics arrive as strings");

// Security, process and app releases (2026-12-19).
const secBuild = read("build/security.md");
check(/Top 10:2025/.test(secBuild) && /ASVS/.test(secBuild) && /fail(s)? open|failing open/i.test(secBuild), "security.md: a named target (OWASP Top 10:2025, ASVS level) and fail-closed error handling (A10)");
check(/19 MiB|m=19456/.test(secBuild) && /shared till|shared tablet/i.test(secBuild) && /passkey/i.test(secBuild), "security.md §2: Argon2id settings, and passkeys for the owner, not for a shared till");
check(/lethal trifecta/i.test(secBuild) && /nonce/.test(secBuild), "security.md: the lethal trifecta for agents, and a nonce-based CSP for apps with inline scripts");
check(/Article 3\(2\)/.test(read("build/discovery-and-specs.md")) && /lawyer/i.test(read("build/discovery-and-specs.md")), "discovery-and-specs.md: selling to the EU brings in GDPR as well (Art. 3(2)); no Iraq or Kurdistan data law found; ask a lawyer");
const plan = read("build/planning.md");
check(/Definition of Done/.test(plan) && /real device/i.test(plan) && /range/i.test(plan) && /WIP/.test(plan) && /story points/i.test(plan), "planning.md: a Definition of Done agreed with the client, estimates as ranges, a WIP limit, no ceremony");
const release = section(shipAll, "## 3. Releasing");
check(/460 days/.test(release) && /Artifact Signing/.test(release) && /Iraq/.test(release) && /verification/i.test(release) && /Xcode 26/.test(release), "shipping.md §3: signing and store facts that bite a client in Iraq (Artifact Signing's countries, 460-day certificates, Android developer verification, Xcode 26, Apple enrolment)");
check(/keystore|signing key/i.test(launch) && /who pays/i.test(launch), "shipping.md §7: the hand-over names who pays each account and where the signing key is kept");

check(/free tier/i.test(section(read("platforms/data-and-ai.md"), "## 6. LLM")) && /personal data/i.test(section(read("platforms/data-and-ai.md"), "## 6. LLM")) && /per reply|per call/i.test(section(read("platforms/data-and-ai.md"), "## 6. LLM")), "data-and-ai.md §6: no free LLM tier for client personal data, and the cost per call worked out");
check(/15 characters/.test(secBuild) && /72 bytes/.test(secBuild) && /800-63B-4|800-63-4/.test(secBuild), "security.md §2: NIST's 2025 password rules (15 characters alone, no composition rules or forced changes) and bcrypt's 72-byte limit");

const scenesGuide = read("platforms/web-scenes.md");
check(!/with a `vw` middle value\./.test(scenesGuide) && /2\.5 times/.test(scenesGuide) && /zoom/i.test(scenesGuide.slice(scenesGuide.indexOf("**Fitted type.**"), scenesGuide.indexOf("**Type at scene size.**"))), "web-scenes.md: big type gets a rem part and ends within 2.5 times; fitted type can't follow zoom, so it repeats words said elsewhere");

{
  const load = scenesGuide.split("## 3. The two files")[1]?.split("\n## ")[0] ?? "";
  check(/<script>document\.documentElement\.classList\.add\("scenes"\)<\/script>/.test(load) && /onerror="document\.documentElement\.classList\.remove\('scenes'\)"/.test(load) && /slow phone/.test(load), "web-scenes.md §3: the class is set in the head before anything is drawn, and taken off if scenes.js never arrives");
  check(/class="is-on"/.test(load) && /<li data-step class="is-on">/.test(scenesGuide), "web-scenes.md: the first step carries is-on in the HTML, so it shows before the script arrives");
}

const uiHelp = fs.readFileSync(path.join(skill, "scripts", "ui-check.mjs"), "utf8").split("Usage:")[0].replace(/\n\/\/ ?/g, " ");
check(!/200% zoom/.test(uiHelp) && /500%/.test(uiHelp), "ui-check.mjs's help says what the zoom check measures (up to the browser's 500%), not 200%");
{
  // The three checks of 2.14.0, wherever someone looks up what ui-check does.
  const three = (t) => /slow phone/i.test(t) && /long name/i.test(t) && /first screen/i.test(t);
  const whole = fs.readFileSync(path.join(skill, "scripts", "ui-check.mjs"), "utf8").split("Exit code:")[0].replace(/\n\/\/ ?/g, " ");
  check(three(uiHelp) && /--no-slow/.test(whole), "ui-check.mjs's help names the slow phone, long names and the first screen, and --no-slow");
  const lineOf = (file, start) => fs.readFileSync(file, "utf8").split("\n").find((l) => l.includes(start)) || "";
  check(three(lineOf(path.join(skill, "SKILL.md"), "- `scripts/ui-check.mjs`:")), "SKILL.md's line on ui-check names all three");
  check(three(lineOf(path.join(skill, "..", "..", "README.md"), "scripts/ui-check.mjs` | ")), "README.md's line on ui-check names all three");
  const screens = section(read("build/testing.md"), "## 8.");
  check(three(screens) && /--no-slow/.test(screens) && /0\.25/.test(screens) && /built site/.test(screens) && /development server/.test(screens), "testing.md §8: the three checks, their limits, and that loading is measured on the built site, not a development server");
  const cls = read("platforms/web.md").split("**CLS:**")[1]?.split("\n**")[0] || "";
  check(/ui-check/.test(cls) && /after a press/.test(cls), "web.md: CLS points at ui-check and says what it doesn't cover");
  check(/first screen[^\n]*\n(?:  -[^\n]*\n)*?  -[^\n]*ui-check[^\n]*1280/i.test(read("concerns/visual-design-and-ux-writing.md")), "visual-design §5: ui-check says when the headline or the main button is below the first screen");
}

{
  const screen = visualDesign.split("## 7. Check the real screen")[1]?.split("## 8.")[0] ?? "";
  check(/ui-check/.test(screen) && /Craft on/.test(screen), "visual-design §7: the real screen is checked with ui-check's craft counts too, not only by eye");
  check(/6 to 8/.test(screen) && /4 px scale/.test(screen) && /corner/.test(screen) && /every page/.test(screen), "visual-design §7: the craft lines (6 to 8 sizes, a 4 px spacing scale, few corner roundings, the same parts on every page)");
  check(/working rules/.test(screen), "visual-design §7: the craft lines are called working rules, not standards");
  const skillMd = fs.readFileSync(path.join(skill, "SKILL.md"), "utf8");
  const readme = fs.readFileSync(path.join(skill, "..", "..", "README.md"), "utf8");
  check(/ui-check\.mjs`: [^\n]*craft/.test(skillMd) && /ui-check\.mjs` \|[^\n]*craft/.test(readme), "SKILL.md and README.md say ui-check counts the craft signs");
  const help = fs.readFileSync(path.join(skill, "scripts", "ui-check.mjs"), "utf8").split("Usage:")[0];
  check(/font sizes/.test(help) && /spacing/.test(help), "ui-check.mjs's help says it counts font sizes, spacing and the rest");
}

if (failures) {
  console.log(`\n${failures} check${failures === 1 ? "" : "s"} failed`);
  process.exit(1);
}
console.log("\nAll guide checks pass.");
