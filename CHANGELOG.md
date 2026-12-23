# Changelog

## 2.15.1 (2026-12-23)

`ui-check.mjs` and `world-stills.mjs` leave nothing in the temp folder any more. On one Windows laptop ui-check's browser folders had piled up to 429 of them, 5.8 GB.

- **The browser's folder.** Its helper programs use it a while longer than the browser: under a second as a rule, 19 s with eight browsers side by side on that laptop. Windows can't delete a folder in use, `rmSync` doesn't wait there, also with `maxRetries` (measured on Node 24.18: it gave up after 1 to 2 ms), and the error was hidden. Both scripts now try until the folder is gone, for up to a minute, and say so when it still can't go. They look whether it is gone, because `rmSync` can also return without an error too early (3 of 60 tries, with another program deleting in the folder at the same moment).
- **What the browser downloads for itself.** Chrome puts parts of its own straight in Temp and leaves them there when it closes early: 442 of them, 2 GB, on the same laptop. It now gets its own folder as its temp folder, so they go with it.
- **A browser that stops at the start,** or isn't ready within 30 s, left its folder too. Not any more.
- **`testing.md` §8:** a browser script of your own does the same. One-off scripts had left another 229 folders, 8.2 GB.
- Tests: a new `temp` part in `ui-check.test.mjs` runs both scripts with an empty temp folder while another program uses the browser's folder for 12 s; all 4 of its checks fail on the old scripts. The `axe` part no longer leaves an empty folder when only other parts run. The check that the Tab walk gives up early now counts the presses (5; a planted fault gives 250); it measured seconds and failed on a busy laptop.

## 2.15.0 (2026-12-22)

The guard hook works out where a delete lands, instead of looking for a few fixed targets. Of 21 harmful commands handed to it as text, the old one stopped 1: `rm -rf ~/Documents` and `rd /s /q` on the Desktop passed. It also blocked five harmless ones that only mention a command. Now all 21 are stopped, and the harmless ones pass. Reading the `careful` hook in gstack (MIT, credited in the README) showed the gaps; the code and the words are this skill's own.

- **Deletes by where they land.** `~`, `$HOME`, `..`, `cd`, variables set in the same command, `sudo`, `bash -c`, `cmd /c`, `$( )` and heredocs that a shell reads are followed, in Bash and in PowerShell. The home folder and its main folders, drive roots, system folders and the whole project are blocked. Any other folder outside the project, one that is or holds a git repository, registry keys, and a path that starts with a variable nothing sets (`rm -rf "$DIR"/*` is `rm -rf /*` when it's empty) are asked about. Temp folders, caches, build folders and the rest of the project pass as before. `find -delete` and `find -exec rm` count as deletes.
- **Throwing away changes.** `git checkout <files>` and `git restore <files>` ask when those files have uncommitted changes, and name them. Clean files, lock files and generated code pass. The look writes nothing in the repository, so it can't get in the way of a commit in another session.
- **Cloudflare D1:** `wrangler d1 execute --remote` that changes data or runs a file, and `d1 migrations apply --remote`, are asked about.
- **Text isn't a command.** `grep "git branch -D" docs` and `echo "never run git push --force"` pass, unless a pipe, a redirect or `$( )` takes the text somewhere it can run.
- **Fixed:** a command with a `;`, `&`, `|` or `)` right behind it was missed (`git push --force; ls`, `cat .env; ls`), and an error inside the guard let the command through; it blocks now.
- What still slips past is listed in `git-and-tooling.md` §3: scripts it only starts, other languages, `eval`, aliases, other machines and names that come out of a pipe.
- If your settings run a copy of the hook, copy the new file over it. It needs the folder the command runs in, which Claude Code sends along; without it the older rules still work.
- Tests: 464 checks, 242 before; 135 of them fail on the old guard. Of 83 wrong versions planted on purpose seven slipped through on the way: six got a test, and one rule that changed nothing went. All are caught now. Replayed on 20,084 real commands from five weeks of work, it asks 12 more questions (old programs, folders in other projects, a mail password about to be printed), and one false block is gone. It takes under a millisecond a command.

## 2.14.0 (2026-12-22)

`ui-check.mjs` looks at three things that visitors meet and the maker doesn't: a page that jumps while it loads on a slow phone, a long name in a list, and a headline or main button below the first screen. The ideas come from Emil Kowalski's skills and from Hallmark (both MIT, credited in the README); the code and the words are this skill's own.

- **Loading on a slow phone** (`layout-shift`). Each page is opened once more as a first-time visitor: a clean browser profile, 390 px wide, DevTools' Slow 4G, a processor four times slower. What jumps is added up the way Chrome counts CLS: over 0.1 is a WARN, over 0.25 a FAIL. The line names what moved, how far, and what happened just before (a picture that got its size, something added late, a class put on the whole page, a font) with its fix. A development server, a file from the disk, a page that doesn't open for the new visitor and one still loading after 25 seconds come out UNVERIFIED, never as a pass. It adds about 5 to 25 seconds a page; `--no-slow` leaves it out.
- **Long names, emails and amounts** (`long-text`, always a WARN). They take the place of the short ones in every table and every list of three or more alike, at 360 px and on the desktop, and whatever gets cut off, sticks out, runs over something, squeezes a picture or makes the page scroll sideways is named with its fix. A list in Sorani or Arabic gets a long name in its own language. Each place is compared with the page before the change, so an ellipsis, a line clamp or a box cut on purpose isn't blamed. Menus, buttons, years, times, phone numbers and the site's own email stay as they are, and the page gets its text back.
- **The first screen** (`first-screen`, a WARN): the headline, or the first button under it, ends below 800 px on a window 1280 px wide. A form's button, one after a long text, one under the next heading and one the header already shows are left alone.
- **The scenes files no longer jump on a slow first visit.** The loading check found it on this skill's own test pages: drawn flat, then laid out anew when `scenes.js` arrived, they had a layout shift of 0.66 to 0.93, and now 0. A page needs one more line in its head (`web-scenes.md` §3): it sets the class before anything is drawn, and `onerror` takes it off if the script never arrives. `scenes.css` counts a stage's padding in its height; before, a padded stage was 64 px taller than the screen and cut off a headline at its foot. Pages built earlier work as they did, and the two lines fix them too.
- **Fixed:** on a page with nothing to focus, the Tab walk pressed 250 times (about 48 seconds) and then never reported its clickable `<div>`s; it now stops after five presses that reach nothing, and reports them. When a page scrolls sideways, what sticks out inside a box that scrolls and a fixed bar that only follows the page are no longer named as the cause.
- `testing.md` §8, `web.md`, `visual-design-and-ux-writing.md` and `SKILL.md` say what the checks cover and what they don't: loading is measured on the built site, only while the page loads, and long text only in the rows that are there.
- Tests: 19 small pages, some broken on purpose and some that only look broken; every new check failed first. Of 46 wrong versions planted on purpose, four slipped through on the way, so the pages were made stricter until all 46 were caught. The pages were also run in Verdana, about as wide as the fonts on GitHub's Linux machine; one table page failed there and was fixed. `ui-check.test.mjs` runs only the parts you name (`node ui-check.test.mjs long jumps`), so several can run side by side. On local builds of five real sites (33 pages) nothing is reported and the largest shift is 0.074, after four false alarms found there became test cases.

## 2.13.1 (2026-12-20)

- `ui-check.mjs` checks a folder and its `index.html` (`/en/` and `/en/index.html`) as one page. Before, a site that linked to both spent its page budget on the same page twice and reported its warnings twice; found on the 2.12.0 test builds. The tidy craft test site now links to `./` before its second page, and the test failed first (it checked `/craft/tidy/index.html` and `/craft/tidy/`, never `second.html`); two planted wrong versions were caught.

## 2.13.0 (2026-12-20)

The craft pass: "polished" becomes a count, not a look.

- `ui-check.mjs` counts, on each page it checks, what the page is built from: font sizes (and steps under 10% apart), weights, line heights, text colours, corner roundings, button heights, the share of fixed spacing on a 4 px scale (spacing that follows the screen width is left out), `transition: all` and `will-change`. Over a line it warns, never fails; the lines are working rules from the 2026 design research, loosened after measuring seven test builds (the research's own lines flagged nearly every page). Across pages it warns when corner roundings or button heights differ. The text report gets a "Craft on" line per page; the JSON carries the counts.
- `visual-design-and-ux-writing.md` §7: the lines as a table, and that a page may break one on purpose if the hand-over says so.
- Tests: a messy two-page site that must be flagged and a tidy one (fluid `clamp()` spacing, a round button, decoration hidden from screen readers) that must not be; the clean test page still gets no warning. Every test failed first; nine planted wrong versions of the pass were each caught, after the tidy page was strengthened when two slipped through.
- On the test builds: the 2.11.0 clinic used 12 font sizes with 7 steps under 10% apart; the 2.10.0 pages build had 19 to 30% of its spacing on the scale.

## 2.12.1 (2026-12-19)

Fixes found while judging the 2.12.0 test round.

- `site-check.mjs` no longer fails a 404 or 500 page for carrying `noindex`, which an error page should, and no longer asks it for a description, a canonical link or an `og:image`. The clean test site now has a 404 page; its checks failed before the fix, and three wrong versions planted on purpose (error pages never noticed, every page treated as one, `noindex` still failed on them) were each caught.
- `ui-check.mjs` measures a link stretched over its whole card by an `::after` laid on top (the "stretched link" pattern) by the card it covers, not by its text: a test build's doctor and service cards drew 26 false small-target warnings. A new `cards` fixture failed first; a small link whose `::after` is only an arrow, or an underline on a link positioned itself, is still reported.
- `ui-check.mjs`'s help text says what the zoom check measures (text that can't reach twice its size even at 500% zoom), not "200% zoom". A guide check failed first.

## 2.12.0 (2026-12-19)

A frontend round and a software-engineering round: a new script checks a built site before launch, `ui-check` tests text the way people with large text, extra spacing or a phone held sideways see it, and the guides carry what research on primary sources (NN/g, Baymard, W3C and WAI-ARIA, Google Search Central, the hosts' own terms, measured fonts) says about the parts of a page, buttons and waiting, fluid type, hosting, consent and rendering; and the guides check what they say about APIs, data, testing, delivery, security, process and app releases against late-2026 sources, with several facts measured on this machine.

- **`site-check.mjs`** (new) reads a built folder without a browser and reports, per page: `<meta charset>` first and the viewport, a unique title, a description, the canonical and `og:image` as full URLs, `lang`, and `dir="rtl"` on Kurdish, Arabic and the other right-to-left languages, a `noindex` left on, `<div/>` and other self-closed tags that aren't void, the number of `<h1>`s, hreflang codes (ISO 639-1, so Sorani is `ku` there) and `x-default`, and linked icons that don't exist. For the site: the favicon and apple-touch-icon, a `robots.txt` that blocks everything or names no sitemap, and a `sitemap.xml` with `priority` or `changefreq` (Google ignores them), URLs with no page, `noindex` pages listed and pages left out. Exit 1 on a FAIL; `--json` for scripts.
- **`ui-check.mjs`** adds three views at desktop size and on a phone: text that WCAG's text spacing (1.4.12: line height 1.5, letter spacing 0.12 em, word spacing 0.16 em, paragraphs 2 em apart) pushes out of its box; text that can't reach twice its size even at the browser's largest zoom, 500% (1.4.4), as with `font-size: 9vw` or a `clamp()` whose ends are more than about 2.5 times apart; and on a phone held sideways (844 × 390) text cut off by a `height: 100vh` hero, and sideways scrolling. Each compares with the plain desktop view, so a box cut on purpose everywhere (a ticker) isn't blamed; letter spacing is left off Kurdish and Arabic text, as WCAG allows; and text hidden from screen readers (a repeated name) is left out of the zoom check. The zoom check found the skill's own scenes guide advising `clamp()` with a `vw` middle value: `web-scenes.md` now asks for a rem part with ends within 2.5 times, says fitted type can't follow zoom, and its test pages follow it.
- **`web-parts.md`** (new): navigation (NN/g: hidden menus used by 27% on desktop against 48% for visible links; a disclosure, not `role="menu"`; breadcrumbs), carousels (no autoplay on phones, a pause control for WCAG 2.2.2, `scroll-snap` and real buttons, right to left), whole-card links without wrapping the card, dialogs (`closedby`, the page held still behind), toasts that never take focus and stay long enough, tooltips by WCAG 1.4.13, and a table of the other parts, native HTML first (`<details name>`, Load more with URLs, a date in three fields, file upload, steppers).
- `web.md`: the submit button keeps focus while busy (`aria-disabled`, `aria-busy`, repeat presses ignored, the idempotency key still sent); drafts in `sessionStorage` and `beforeunload` only while there are unsaved changes; what to show for each length of wait, and a timeout on every request (`AbortSignal.timeout` with `AbortSignal.any`); hover only inside `@media (hover: hover)`; a responsive method (mobile-first, breakpoints where the content breaks, container queries, `auto-fit`); fluid type with `rem + vw` and at most 2.5 times between its ends; valid HTML (`html-validate`) and landmarks; iframes and SVG; self-hosted fonts first and Bunny Fonts when the client has EU visitors; what the Lighthouse 13 score weighs.
- `shipping.md`: free hosts and which allow a business (checked 2026-12-19), `site-check` in the launch list, hreflang codes, sitemap and `robots.txt` facts, FAQ rich results gone since 7 May 2026, when a cookie banner is needed and how it must work, a check before consent, analytics without cookies, and a hand-over page for the client. `choosing-a-stack.md`: how each kind of web project renders, no build step for a plain site, and the CMS and editor choices with their licences. `localization-and-rtl.md`: Kurdish digits that don't line up in some fonts, and no `line-height: normal` on Arabic script. `usability.md`: the score is the skill's own scale, and a second round of testing. `visual-design-and-ux-writing.md`: NN/g's 2018 first-screen numbers, and numbers not to quote.
- **Software engineering** (from 136 terms counted against the skill, then researched): `architecture-and-data.md` gets RFC 9457 problem details as the shape for APIs others read, a repeated idempotency key answered with the stored response, a deadline on the whole retry loop, timeouts named per runtime, isolation levels and rules across rows (two refunds of 60 against a limit of 100), optimistic locking, an exclusion constraint against double bookings, partial unique indexes with soft delete, and big numbers that arrive as strings. `backend-and-apis.md`: an OpenAPI 3.1 file from the types, pg-boss and Graphile Worker, one cron run across instances, free backend limits (Workers' 10 ms of CPU, Firebase Functions need Blaze, Render's free database expires after 30 days, Supabase Free pauses), and Supabase's 2026 change that leaves new tables unreachable until granted. `choosing-a-stack.md`: SQLite on a server (`BEGIN IMMEDIATE`, measured: 1 of 5 parallel sales succeeded without it, 5 of 5 with it) and five questions for every free plan. `localization-and-rtl.md`: Node has no Sorani collator and puts ڕ after ز (measured), `Intl.Segmenter`, and future appointments kept as local time and zone. `security.md`: a named target (ASVS 5.0 level 2, OWASP Top 10:2025), fail closed, Argon2id settings and NIST's 2025 password rules, passkeys for the owner but not a shared till, a strict CSP, the lethal trifecta for agents, and a ReDoS example measured at 10 seconds on 27 Kurdish letters. `testing.md`: the test mix follows the risk (rules first for a Supabase or Firebase app), mutation tools, property tests, a load check, and screenshot baselines made on CI's image. `shipping.md`: GitHub Free's limits (protected environments only on public repos, Actions in dollars), restore drills, free monitoring, a blameless incident note, and store and signing facts for a client in Iraq (Artifact Signing's countries, 460-day certificates, Android developer verification, Xcode 26, Apple enrolment as a blocking risk). `planning.md`: a Definition of Done agreed with the client, estimates as ranges, a WIP limit and no ceremony. `discovery-and-specs.md`: GDPR for EU customers. `data-and-ai.md`: no free LLM tier for client personal data.
- Tests: `site-check.test.mjs` (new, in CI) runs on a good site of four pages in three languages and on a bad one with 12 planted faults; all 16 checks failed before the script existed. `ui-check.test.mjs` gained a test page with a cut-off card, a `100vh` hero and a `9vw` headline, plus a ticker, a Sorani line, a heading sized the right way and a hidden decorative name that must not be reported; its checks failed first, the last two against a first version that measured at 200% zoom and was stricter than WCAG. `guides.test.mjs` gained 59 checks, each failing before its guide changed. Wrong versions planted on purpose were each caught: 14 of 14 in `site-check.mjs`, 8 of 8 in the new `ui-check` views.

## 2.11.0 (2026-12-19)

Scenes and the 3D piece keep working on a site that swaps its pages by script; `ui-check` runs axe on every page, in light and dark mode; and the guides carry what changed in web and app design in 2025 and 2026, from a research round on primary sources (webstatus.dev, W3C, Apple's HIG, GOV.UK, NN/g, Android and Flutter docs).

Scenes and the 3D piece keep working on a site that swaps its pages by script. A test build of a three-page site with a curtain between the pages (the 2.10.0 test round) had to rewrite `scenes.js` into a function it could start again, because the file ran once on load and never let go: on page 2 nothing moved, and page 1's listeners stayed behind.

- `scenes.js` gives `scenes.stop()` and `scenes.start()`. `stop()` lets go of every listener, observer and frame the page set up, and of the field's drawing, and forgets the ground's name. `start()` stops the last run, then takes over the content on the page now. It holds only the new page's scenes still for two frames, so a router's own curtain keeps its transition; a fitted line or a filled-in sentence is never wrapped twice; a video the visitor stopped stays stopped; the field carries on from where it was. A field canvas that was swapped out is let go at the next start, so swaps never pile up drawings.
- `world.js` gives `world.stop()` and `world.start()` the same way. `stop()` also frees the model and the renderer, and a load still under way ends where it is.
- `web-scenes.md` §3 says when to call them (Barba hooks, the browser's own page swap), §12 points there, and `web.md` §5 says a site that swaps pages restarts its scenes.
- Tests: a new test page (`swap.html`) loads one page, swaps in a second the way a router does, and checks that the first is let go and the second works: progress, steps, fills, fitted type, stacks, tracks, grounds, focus, the video choice and the curtain's own transition. `world.html?swap` counts world.js's listeners and checks the piece moves to the new spots. Both failed before the change. Wrong versions planted on purpose, 8 in `scenes.js` and 4 in `world.js` (a stop that keeps the listeners or the observers, a start that doesn't stop the last run, a whole page held still, and others), were each caught.

`ui-check.mjs`:
- **axe on every page.** A static site has no `node_modules`, so axe never ran and only the basic checks did. With no `axe-core` in the project, it now fetches axe-core 4.14.1 once from jsDelivr into a cache and runs it only if its SHA-256 matches; offline, or with `--no-axe`, it says so and runs the basic checks. The axe version in the report is read before any button press, which can reload the page.
- **Light, then dark.** Headless Chrome followed the computer's own theme, so on a PC set to dark every page was checked in dark mode without saying so. Pages are now checked in light mode, and again in dark mode when they change with the system setting (text contrast, by axe or the basic check, as `low-contrast-dark`).
- **Number fields.** A phone number or a code in a `type="number"` field is a FAIL (a value with + or spaces becomes empty); money in one is a WARN (the wheel changes it).
- **The widths in between.** A layout can fit at 320 px and on the desktop and still scroll sideways on a tablet, where a breakpoint sets fixed columns too early. Each page is now also checked at 360, 390, 414, 600, 768, 820 and 1024 px: `overflow-mid` names the widths and what sticks out, and stays quiet about an element the 320 px check already named.
- **Faint only while moving.** Text axe calls low-contrast is checked again with reduced motion. If it passes there, it is faint only while a motion effect runs (the fill-in sentence's unlit words): a WARN that says so, not a FAIL. Without this, axe on every page would have failed every scenes page.
- Tests: test pages with a dark mode, number fields, words that light up, a grid that fits at 320 px and on the desktop but not on a tablet, and a copy of axe that isn't the real one (fetched, and already in the cache), and the dark page opened as a file, as test builds do. All but the file one failed before the change; 16 wrong versions planted on purpose (no light mode set, no dark pass, a dark pass on every page, no hash check on a fetched or a cached copy, a phone number only a WARN, no widths in between, a width that fits listed anyway, and others) were each caught. The guide checks for the font recipe and the Kurdish sizes failed before the guides were written.

The guides (a new `guides.test.mjs` checks each fact is there; it failed before):
- `web.md` §14, new: CSS features by browser support, checked 2026-12-19 on webstatus.dev, with the fallback for each. The visible state is the default and a new feature only adds to it, inside `@supports`: a scroll reveal that hides text outside `@supports` leaves it invisible in Firefox before 159.
- `web.md` §8: how to cut a self-hosted Kurdish or Arabic font down to the letters a site uses, with `pyftsubset`. Measured on five fonts: about a third to a half smaller (Vazirmatn 108 KB to 68 KB, Noto Sans Arabic 353 KB to 175 KB), and HarfBuzz shaped Sorani and English the same before and after. The default feature set keeps the joins; the presentation-form blocks cost up to 106 KB for nothing.
- `web.md`: WCAG 2.2's new criteria by number, WCAG 3 still a draft and APCA not the test; every fixed bar (cookie bar, chat bubble, bottom bar) keeps clear of focus; no `type="number"` for phones, prices and codes; when to validate offered as a choice (submit only, as GOV.UK does, recommended), with the browser's bubbles off and an error summary; skeletons only for a full-page load; tables stay tables on phones, with `aria-sort` and `<caption>`; a dark-mode recipe (tokens by role, `light-dark()`, raised layers lighter, logos on white, forced colours remove shadow focus rings); Safari applies `size-adjust` since 17 but `ascent-override` and the other metric overrides only since 27.3; Safari field data only from 26.2; AVIF with a JPEG fallback; measured sizes of Kurdish and Arabic fonts and their own budget.
- `discovery-and-specs.md`: the European Accessibility Act question (selling to people in the EU) and its standard, EN 301 549 4.1.1, which points at WCAG 2.2 AA.
- `visual-design-and-ux-writing.md`: glass on content joins the list of defaults (Apple keeps Liquid Glass to navigation); phone tables keep their semantics.
- `localization-and-rtl.md`: in right-to-left, back points right: draw the left-to-right icon and mirror it once, never an icon already drawn for right-to-left (a test build drew its back arrow pointing right, then mirrored it, so on the Sorani page it pointed toward "next"); what mirrors (progress, sliders, steps) and what doesn't (clocks, media controls, digits), a chart's time axis as the client's decision, `dir="auto"` and `dirname` on fields, paragraphs aligned by their own language, Arabic script 2 pt larger beside uppercase Latin, with how much larger measured for five Kurdish faces against six Latin ones (about 1.0x for Noto Kufi Arabic up to 1.21 to 1.29x for Noto Naskh Arabic, set once with `size-adjust` on the Kurdish `@font-face`), and `ku` is Kurmanji, not Sorani.
- `mobile.md`: no permission prompt at launch, the pre-permission screens Apple rejects, notification asks tied to an action, haptics by meaning.
- `platform-conventions.md`: Liquid Glass for the navigation layer only; which looks are official on which stack (no official Liquid Glass or Expressive in Flutter yet; `material-web` frozen), offered as options.
- `web-scenes.md`: a plain reveal or a reading bar needs no script (`animation-timeline` inside `@supports`); what `ui-check` says about the fill-in sentence.

## 2.10.1 (2026-12-19)

- `ui-check.mjs` called an ordinary date field a keyboard trap. Chrome stops on each part of a date or time field (month, day, year, then the picker button) before focus moves on: 4 Tab presses for a date, 9 for a date and time to the millisecond. The check called any control that kept focus for 3 presses a trap. A date or time field may now keep focus for 12 presses before it counts as one. Found by a test build of a restaurant site: its booking form got the FAIL, and the builder had to prove by hand that it was false.
- Tests: the clean test page now has date, time and date-and-time fields, the longest one included, and it failed before the change. A new test page has a date field that never lets Tab go, and it is still reported as a trap. Three wrong versions of the fix, planted on purpose (a limit of 3, a limit of 8, date fields never checked), were each caught.

## 2.10.0 (2026-12-18)

A 3D model of the client's piece, turned and carried by the scroll. A test build with 2.9.0 (a brass workshop whose engraved jug was scanned) got the laptop right and the phone wrong: the jug held one place on the screen while the page scrolled under it, so headings ran across it and the build's own fade cut it in half. Under reduced motion and without WebGL it still downloaded the 634 KB of three.js it then didn't use, and without WebGL three.js logged an error, which ui-check counts as a FAIL.

- New `assets/scenes/world.js`: draws one glTF model on a canvas behind the page and carries it between spots the page lays out with its own CSS (`[data-view]`, each with `turn`, `tilt`, `zoom` and `at`). On a wide screen it glides from spot to spot; on an upright one it stays inside the spots as they scroll, so it never lies over the text (`--world-glide`). It draws only while something moves, at most 2 pixels per CSS pixel, and loads three.js and the model only when it will draw them.
- New `scripts/world-stills.mjs`: makes each spot's still from the model itself, on a clear background, at twice the spot's size. The stills are the first paint and what shows with reduced motion or without WebGL.
- `web-scenes.md` §12: the markup, the spots, how the piece moves, the stills, the model's size and how to shrink it with gltf-transform into a form three.js reads without a decoder, three.js pinned in an import map with no build step, and how to check it. §2 and §11 point to it.
- A second fresh build with this version (the same brief) kept the jug inside its spots on the phone and loaded nothing it wouldn't draw: 0.27 MB without WebGL, where the first build took 1.23 MB and logged an error. It copied the plain three.js files the guide named, 2.1 MB of script. The import map now loads the `.min.js` files (0.8 MB), and the test page checks it gets those, with the guide's map the same as the tested one.
- `scenes.css`: the canvas as a fixed layer behind the page, and `--world-glide`.
- `ui-check.mjs` starts Chrome with `--enable-unsafe-swiftshader`, as `world-stills.mjs` does: on a computer without a graphics card (CI) WebGL then draws, so a page's 3D is checked there too and not only its fallback. The world test failed in CI without it.
- New test `scripts/tests/world.test.mjs`, also in CI: a page with a small jug checks itself on a laptop, an upright phone at 3x, a phone on its side, without WebGL and with reduced motion, and the stills are read back. Each check was seen to fail with `world.js` broken the matching way: 12 faults tried, 12 caught.

## 2.9.1 (2026-12-18)

- Safari scrolls to a control that gets focus a frame or two later than Chrome and Firefox. By then `scenes.js` had already looked, so in a sideways track the late scroll slid the row past its first link, and the link was off screen while it had focus. `scenes.js` now looks once more after that scroll, but only when the page hadn't moved yet and the control was still off screen, so a click on a link that jumps elsewhere is left alone. Found by running the scene test pages in Safari's engine (Playwright's WebKit). The test page now copies Safari's timing, so the Chrome test in CI catches it too.

## 2.9.0 (2026-12-18)

Scenes, for a client who asks for the feel of award-winning sites. 78 Awwwards winners were opened and measured this month: 69 had video or a canvas, and of the 46 that scroll like a page, 41 clip pictures with `clip-path`, 35 pin a section, 31 change ground on the way down and 29 run a row wider than the screen. A careful page of type alone has their type and lacks all of that.

- New `references/platforms/web-scenes.md`: when to build scenes, what the winners do and how often, choosing each move from what the client gave you, scenes driven by scroll progress (pinned, arriving, crossing), the moves (text that fills in, one at a time, arrive and grow, a sideways track, a stack, a band, reveals, frames and lift, grounds, fitted type), a field drawn in WebGL, the client's video, a line that draws, the floor every scene keeps, how to check it, and what the files leave out on purpose.
- New `assets/scenes/scenes.js` and `scenes.css`: the working code, plain JS and CSS with no library. The page reads in full without the script, reduced motion gets stills, tracks and bands turn round on right-to-left pages, and a control inside a step, a track or a covered stack panel is brought on screen when it gets focus.
- `web.md` §8: a variable font must keep its optical-size axis, or big headlines are drawn with the cut made for small text. Lists eight families that have one and how to check a file.
- `web.md` §5 and `visual-design-and-ux-writing.md` §5 and §10 point to the scenes guide. On every other page the limit of one planned moment still holds.
- A screen under 28rem tall (a phone on its side, a laptop zoomed to 200%) gets the flat layout, because a pinned stage cut off its own content there: on a 740 × 360 screen all five links in a sliding row were never on screen. Found by a test build. In the flat layout every word of a text fill is lit, and a control partly hidden at the edge of a swipe row is brought in whole when it gets focus.
- Five more faults a second test build (a carpet shop) found, each now fixed in the scene files and checked by the test pages: pictures in a sliding row loaded only once they had slid on screen, so they slid in empty; an arriving scene at the very end of the page stopped part of the way; fitted type in a font with an optical-size axis overshot on phones; a section faded from its still look into its scene on load; and the field glided in from the middle of the screen instead of starting where the first screen asks.
- The guide's recipe for a button that follows the page put it last in the Tab order. It is now a fixed button placed right after the opening's words, with a three-line way to hide it while the closing section shows its own.
- `ui-check.mjs` lets the page settle after its Tab walk before it measures contrast. On the carpet page, which changes colour as it scrolls, it reported a false contrast FAIL in 5 of 6 runs with axe, measured halfway through a colour fade; 0 of 6 after.
- New test `scripts/tests/scenes.test.mjs` with two pages that check their own moves, a third that checks both on a short screen, and new case `evals/landing-page-builds-scenes`.

## 2.8.0 (2026-12-17)

Measurements from a design research run (12 award-winning sites read in a browser, and the jury scores of 100 Awwwards winners), kept to what this skill didn't already say.

- `references/platforms/web.md` §5: easing. Ease out for what enters or answers, ease in-out for what travels, with four curves read from award-winning sites and their reveal and hover durations. Three small rules: nothing scales in from 0, lists stagger by 30 to 80 ms, and frequent actions get no animation.
- `references/concerns/visual-design-and-ux-writing.md` §2: one reference site is a trap. Ask which property is wanted, or bring two or three references from different fields.
- §10: display type as measured (size in vw, line height 0.80 to 1.05, negative letter-spacing), colour as measured (tinted neutrals, greys from the text colour, a rare accent, mostly no shadows), and what to keep when the client asks for an award-style site: usability was the jury's lowest score on 85 of 100 winners and accessibility the developer jury's lowest on 57.
- New test case `evals/landing-page-sets-type-and-motion`. It hasn't been run yet.

## 2.7.1 (2026-12-08)

- The skill moved into `skills/mshmsh-code/`, where the Claude app looks for a plugin's skills. Before, the app installed the plugin but found no skill in it, so it couldn't be used there. Nothing in the skill changed.

## 2.7.0 (2026-12-03)

Lessons from adding smooth scrolling to two live websites, where three bugs only showed up with real wheel input:

- `references/platforms/web.md` §2: return focus to a dialog's trigger with `focus({ preventScroll: true })`. A Menu button in a sticky header made the page jump about 420 px on every close, because Radix and shadcn return focus with a plain `focus()`. Includes the Radix fix and a test.
- §5: smooth-scroll libraries such as Lenis. When to add one, and the gaps you have to close yourself: reduced motion, a link or Back pressed mid-glide, the page behind an open menu, CSS `scroll-behavior`, anchors, iframes and touch.
- §10: on Next 16, `scroll-behavior: smooth` on `<html>` slides every new page up from the old scroll position unless `<html>` has `data-scroll-behavior="smooth"`.
- `references/build/testing.md` §8: test scrolling, motion and dialogs with real input in a browser, recording the scroll position every frame. Lists the cases worth having, says to compare against a baseline rather than a guessed number, and to prove the bug on the unchanged or original site first. SKILL.md's "A screen works" check points there.
- New test case `evals/site-gets-smooth-scrolling`.

## 2.6.1 (2026-12-02)

- The repo is also a Claude plugin (`.claude-plugin/plugin.json`), listed in the marketplace `mshmsh03/mshmsh-skills`. Added there in the Claude app with Sync automatically on, the skill updates itself on every change to main, with no zip to upload; in Claude Code it updates with the marketplace's auto-update. The plugin file sets no version on purpose: each commit is then a new version, so every change reaches people. The zip and `npx skills add` still work.

## 2.6.0 (2026-12-02)

How screens look now lives entirely in this skill. New:

- `references/concerns/visual-design-and-ux-writing.md` §9: screens that operate (dashboards, tills, admin): the one question per screen, a face for the product, fixed type sizes, colour on data, KPIs as type, data truth, charts, tables, loading and error states, the till rules, and phone and tablet layouts.
- §10: pages that persuade (landing, restaurant, company): the first screen, the action in place, the idea grown from the client with the competitor test, type and section spacing, one live thing, designed endings, no invented proof.
- `references/concerns/localization-and-rtl.md`: the full list of Google fonts checked against every Sorani letter (21 that pass), and the popular ones that don't (Cairo, Almarai, Tajawal, Readex Pro and others).

## 2.5.0 (2026-12-02)

- The usability walk scores the ten heuristics, 0 to 4 each, out of 40 (`references/audit/usability.md` §4), with bands, an n/a rule, and the score tied to the findings: a heuristic below 3 points to a finding, and one with a Critical or High finding scores 1 at most. The report gives it in one line above the walked tasks, and the new score next to the old one after fixes. The score is a summary; the verdict still comes from the findings.
- The café till audit case has a 13th check: the score is there and fits the findings.

## 2.4.0 (2026-12-02)

SKILL.md is about 30% smaller (52,041 bytes down to 36,108, and 490 lines down to 343), so the skill costs less every time it loads.

- Eleven of the thirteen build steps moved, word for word, to `references/build/workflow.md`. Claude reads it at the start of a small change or a project. SKILL.md keeps how to size the work and a one-line map of each step with the part that is never skipped.
- Building test-first and debugging (steps 10 and 11) stay in SKILL.md, under "Rules for every change", because a quick fix needs them and a quick fix doesn't read the workflow file. A first version moved them too, and in the comparison run the quick bug fix then wrote its fix before seeing its new tests fail. With the two steps back, it saw them fail first again.
- The audit's ground rules and eight steps moved, word for word, to the top of `references/audit/workflow.md`, which every audit already read first. SKILL.md keeps the six rules that hold from the first second and the order of the steps.
- Nothing was deleted: a script checked that every line taken out of SKILL.md is in one of those two files. What applies to every change (decisions, the red flags, verifying, test-first, debugging, security, the pitfalls, git) stays in SKILL.md.
- A shorter description: 818 characters, down from 1,005 of the 1,024 allowed. It says "how screens work" where it said "UI design", and names writing a spec or a design doc as a reason to use the skill.

## 2.3.0 (2026-12-01)

- Screens behave like their platform: Back and predictive back, edge-to-edge and large screens on Android (Android 16 rules), the edge swipe, sheets, alerts and Dynamic Type on iOS, and the keyboard, shortcuts, dialog button order, title bar and settings page on Windows, with brief notes for macOS and the web. How native a cross-platform app should look is offered as a decision (`references/concerns/platform-conventions.md`).
- Flutter: adaptive constructors, `PopScope` only while there is unsaved work (it also turns off the iOS edge swipe), Windows dialog order built by the app (`AlertDialog` never reorders), shortcuts, menus and right-click, the `material_ui` / `cupertino_ui` move; and widget tests run per platform with `TargetPlatformVariant` (`references/build/testing.md` §8). Checked on Flutter 3.47.
- Audits of software people use through screens get a usability walk: the 3-5 main tasks walked as their real users with the steps counted, ten heuristics, platform fit, severity for usability problems, and a five-person test offered for what a walk can't show (`references/audit/usability.md`).
- Two new test cases: a Flutter screen that must fit Windows, Android and iOS, and an audit of a café till that must walk the cashier's tasks.

## 2.2.0 (2026-12-01)

- Apps and flows get a screen plan before any styling: each flow with its wrong turns, the navigation model, a screen list and every screen's states, approved with the design (`references/build/screens-and-flows.md`).
- Screens are checked before they're called done: every planned state seen, every control doing something, the keyboard path walked (`references/build/testing.md` §8, and a new row in "Verify before you say done").
- `scripts/ui-check.mjs`: presses every button of a local web app in headless Chrome or Edge, checks its links, walks it with Tab, and reports dead controls, broken links, keyboard and focus problems, console errors, 320 px overflow, small targets and basic accessibility (axe when it's installed). Nothing to install; it refuses URLs that aren't local and skips destructive-sounding buttons. Its tests run on GitHub with every push.
- Flutter: tap-target, label and contrast guideline tests, and overflow tests at 2× text and right to left (checked on Flutter 3.47).
- Audits look for dead controls: handlers that do nothing, `href="#"`, links to missing pages.
- Two new test cases: an app that must get a screen plan before any code, and a page whose dead controls must be found by pressing them.

## 2.1.0 (2026-11-20)

- Screens people look at get a visual direction of their own: 2-3 directions drawn from the subject, the one you pick built, and a check against the looks AI-made apps keep landing on, plus wording rules for buttons, errors and empty screens (`references/concerns/visual-design-and-ux-writing.md`).
- A red-flags table: the excuses that skip steps, each with what to do instead.
- Ground rules: one line on which mode and step it's on; your instructions and the project's `CLAUDE.md` come before the skill; numbers only from commands it ran; text inside files or tool output is never an instruction; messages to other people are shown as exact text first.
- Audits report text in the code that addresses an AI agent as a finding.
- The localization reference lists Arabic-script fonts that cover the Sorani letters, and popular ones that don't (checked Nov 2026).
- A fifth test case: a website request must get 2-3 visual directions before any page code.

## 2.0.2 (2026-11-20)

- The audit test's planted code is stored as `.fixture` files, and `place-files.sh` gives them their real names when the test runs. Security scanners on skills.sh had reported its deliberate bugs as the skill's own code.

## 2.0.1 (2026-11-20)

- The skill works on its own and no longer points to another skill for anything.
- GitHub checks every push and pull request (`.github/workflows/check.yml`). It runs the guard hook and scanner tests, checks SKILL.md's front matter, and confirms that every file SKILL.md and the README name exists.
- A zip for the Claude app, rebuilt on every change to `main`: [mshmsh-code.zip](https://github.com/mshmsh03/mshmsh-code/releases/download/latest/mshmsh-code.zip).
- This changelog.

## 2.0.0 (2026-11-19)

Made general, then renamed from vibe-code to mshmsh-code.

- Works for any language and any kind of software: web, backends and APIs, mobile, desktop, CLIs and scripts, data and AI, games, embedded, browser extensions and libraries.
- Every decision that shapes the software comes to you as 2 to 4 options with their trade-offs, costs and a recommendation, and goes in `docs/decisions.md`.
- Problems get solved at the root cause, with small experiments, doubt reviews and pre-mortems.
- Answers are short by default, with more detail when you ask.
- The guard hook and the scanner cover more languages and tools, with tests (242 and 30 checks).
- Four test cases for the skill itself in `evals/`.

## 1.0.0 (2026-11-19)

vibe-code: building and auditing AI-made apps the way a senior engineer does, tuned for Flutter and offline-first POS apps, Next.js, Expo, Firebase and Supabase, Kurdish and Arabic right-to-left, IQD money and local payment gateways.
