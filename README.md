# mshmsh-code

[![skills.sh](https://skills.sh/b/mshmsh03/mshmsh-code)](https://skills.sh/mshmsh03/mshmsh-code) [![Check](https://github.com/mshmsh03/mshmsh-code/actions/workflows/check.yml/badge.svg)](https://github.com/mshmsh03/mshmsh-code/actions/workflows/check.yml)

A Claude skill that makes an AI coding agent work like a senior engineer, in any language and for any kind of software: web, backends and APIs, mobile, desktop, CLIs and scripts, data and AI, games, embedded, browser extensions and libraries.

It does three things:

- **Decides well, with you.** Every decision that shapes your software (the stack, the data model, a paid service, how a business rule works, deleting anything) comes to you as 2-4 real options with their trade-offs, costs and a recommendation. You pick; it builds exactly that, explains why in plain words, and writes the decision down so it isn't re-argued or quietly undone later.
- **Solves problems at the root.** It figures out what kind of problem it's facing, finds the root cause before fixing anything, tests ideas with small experiments, and doubts its own confident answers before they become code.
- **Builds and checks like a professional.** Questions and a spec before code, guardrails on day one, test-first slices, evidence before "done", and a read-only audit before launch.

It's tuned for real client work, including Kurdish and Arabic right-to-left, IQD money, offline shops and local payment gateways, but nothing in it is tied to one stack.

## Install

**Claude app, updating itself:** go to Customize > Plugins > Add > Add marketplace, enter `mshmsh03/mshmsh-skills`, turn on Sync automatically, and install mshmsh-code from it. Every new version arrives by itself. It shows up as `mshmsh-code:mshmsh-code`. If you uploaded the zip before, delete that copy so the skill doesn't load twice.

**Claude Code, as a plugin that updates itself:**

```bash
claude plugin marketplace add mshmsh03/mshmsh-skills
claude plugin install mshmsh-code@mshmsh-skills
```

Then turn on updates once: type `/plugin`, open the Marketplaces tab, pick mshmsh-skills and turn auto-update on (it is off by default for marketplaces outside Anthropic's). Without it, `claude plugin update mshmsh-code@mshmsh-skills` gets the newest version. Use the plugin or the plain skill below, not both.

**Claude Code, as a plain skill (the full version, with the guard hook)**

```bash
npx skills add mshmsh03/mshmsh-code
```

Or by hand: download this repo and put its `skills/mshmsh-code` folder at

- Windows: `C:\Users\<you>\.claude\skills\mshmsh-code`
- macOS / Linux: `~/.claude/skills/mshmsh-code`

Restart Claude Code, then type `/mshmsh-code`, or just describe what you want ("build me an app for my friend's pharmacy", "which database should I use?", "this bug keeps coming back", "is my app safe to launch?").

**Claude app, by hand:** download [mshmsh-code.zip](https://github.com/mshmsh03/mshmsh-code/releases/download/latest/mshmsh-code.zip) and upload it in the app's skill settings. It is rebuilt every time this repo changes. Hooks and slash commands only exist in Claude Code.

**Renamed:** this skill was called `vibe-code` until 2026-11-19. If you installed the old one, delete that folder (or remove the old skill in the app) so the two don't both load.

## What you need

- Git, plus Git Bash on Windows, for `scripts/scan.sh`.
- Node.js for the guard hook, `scripts/guard-commands.mjs`.
- Node.js 22 or newer and Chrome or Edge for the screen checker, `scripts/ui-check.mjs`, and for the 3D stills, `scripts/world-stills.mjs`.
- Optional: gitleaks. When it's installed, the scanner uses it for a deeper secret scan of the git history.

## How it works

**Short by default.** It leads with the answer, asks about five questions at a time, and keeps reports to the point, with more detail when you ask.

**Decisions.** It sorts every open question first: facts it can look up (it looks them up), facts only you know (it asks, with its best guess), your intent (one open question), and real choices (options). You decide anything that's yours by nature or hard to undo; it decides small, reversible things inside the agreed design and tells you. Options come through Claude's question tool where available (with the recommended one first and a preview of code or schemas), or as lettered options in text. Decisions are logged in `docs/decisions.md`, with an ADR for the big ones.

**Problem-solving.** Clear problems get the standard answer; complicated ones get analysis and options; unknowable ones get a small time-boxed experiment; emergencies get stabilized first. After three failed attempts at one approach it stops and rethinks instead of patching on.

**Design.** Before building screens, it offers 2-3 visual directions drawn from what the product is (colours, type, a layout sketch), builds the one you pick, and checks it against the looks AI-made apps keep landing on. Buttons, errors and empty screens get clear wording.

**Screens.** For an app, or any task people must finish, it plans the screens before styling them: each flow with its wrong turns (bad input, offline, no permission, a double tap), the navigation, a list of screens with each one's job and main action, and every screen's states (empty, loading, error, offline, too much). Before calling a screen done, it checks each state, presses every control and walks it with the keyboard: `scripts/ui-check.mjs` does this for web apps, and Flutter's own test checks do it for apps. Each screen behaves the way its platform expects: Back on Android, the edge swipe on iPhone, the keyboard, shortcuts and dialog button order on Windows. How native a cross-platform app should look is your call.

**Red flags.** A table of the excuses that skip steps ("it's a small change", "it should work", "I know this API"), each with what to do instead.

**Build mode** ("build", "add", "fix", "which stack should I use")

1. **Discovery sized to the task:** two or three lines of approach for a small change; for a project, questions about users, flows, quality needs, constraints and your dev setup, played back for your yes.
2. **The stack as options:** 2-3 stacks with trade-offs, running costs and a recommendation, recorded in an ADR, then the dev environment checked and pinned.
3. **Design and plan** written down and approved before code, with a pre-mortem for big plans.
4. **Guardrails on day one:** git, strict types, lint, tests, pre-commit hooks, CI, a release cooldown for new dependencies, and secret-safe agent settings.
5. **Small test-first slices,** each committed when its tests pass, with evidence before anything is called done.
6. **Security, data and platform rules** for every language, plus references for each kind of software and for localization, money and offline sync.

**Audit mode** ("audit", "is it safe", "ready to launch", "did I leak keys")

1. **Read-only:** it changes nothing, never exploits anything, and masks every secret it quotes.
2. **A first-pass scan** (`scripts/scan.sh`) for leaked keys in the files and the whole git history, open database rules, unverified webhooks, injection in many languages, container and CI mistakes, and common AI-code bugs.
3. **Security first,** then correctness, data, performance, UX, tests and launch readiness. For apps people use through screens, it also walks the main tasks as the real users would (a cashier with a queue, a first-time customer), counts the steps, and checks the screens against ten usability heuristics and the platform's rules.
4. **A verdict and a ranked report:** every finding has its file and line and a one-line fix, with the Top 3 first, and the fixes offered to you as choices.

## What is in this folder

| Path | What it is |
| --- | --- |
| `skills/mshmsh-code/SKILL.md` | The core, loaded every time: how a senior engineer thinks, decisions and options, problem-solving, rules for every change, and a short map of both workflows |
| `skills/mshmsh-code/references/build/workflow.md` | The build steps in order and in full, read at the start of a small change or a project (test-first and debugging stay in `SKILL.md`, because a quick fix needs them too) |
| `skills/mshmsh-code/references/build/decisions-and-problem-solving.md` | Who decides what, making and judging options, asking, reading answers, the decision log, problem shapes, doubt reviews, pre-mortems, teaching |
| `skills/mshmsh-code/references/build/discovery-and-specs.md` | Questions, intent, vague ideas, quality targets, the spec, the dev environment, accounts and costs |
| `skills/mshmsh-code/references/build/choosing-a-stack.md` | Stack candidates by kind of software, languages, databases, hosting, buy vs build, red flags, presenting the options |
| `skills/mshmsh-code/references/build/planning.md` | Design doc, prototypes, slicing, plan format, executing a plan, subagents, ADRs |
| `skills/mshmsh-code/references/build/screens-and-flows.md` | Flows and their wrong turns, navigation models, the screen list, every screen's states, patterns that keep coming back (forms, lists, first run) |
| `skills/mshmsh-code/references/build/architecture-and-data.md` | Modules, API shape, errors, idempotency, data modelling, queries and transactions |
| `skills/mshmsh-code/references/build/git-and-tooling.md` | Setup per language, commits, the guard hook and secret deny rules, pre-commit, CI, dependency bots |
| `skills/mshmsh-code/references/build/testing.md` | TDD, test levels and commands per language, mocks, flaky tests, E2E, checking screens (states, controls, keyboard) |
| `skills/mshmsh-code/references/build/debugging.md` | A method for bugs that resist the first fix, and the debug report |
| `skills/mshmsh-code/references/build/security.md` | Secrets (including keeping them out of the agent's context), auth, access rules, input handling, payments, uploads, rate limits, LLM features, supply chain |
| `skills/mshmsh-code/references/build/shipping.md` | Environments, deploys, store and desktop releases, flags, monitoring, migrations, launch checklists |
| `skills/mshmsh-code/references/platforms/*.md` | Web, scenes for a client who asks for the feel of award-winning sites, backends and APIs, mobile, desktop, CLIs and automation, data and AI, games/embedded/extensions/libraries |
| `skills/mshmsh-code/references/concerns/*.md` | Localization and right-to-left, money and business rules, offline-first and sync, visual design and UX writing, platform conventions for Android, iOS and Windows |
| `skills/mshmsh-code/references/audit/*.md` | The audit's ground rules, steps and report format (read at the start of every audit), security checks for every stack, quality checks and the launch verdict, the usability walk |
| `skills/mshmsh-code/scripts/scan.sh` | The audit's read-only lead finder |
| `skills/mshmsh-code/scripts/guard-commands.mjs` | A Claude Code hook that blocks destructive commands and asks before deletes outside the project, throwing away changed files, deploys, publishes, infrastructure and database changes, and printing secrets |
| `skills/mshmsh-code/scripts/ui-check.mjs` | Presses every button of a local web app in headless Chrome or Edge and walks it with the keyboard: dead controls, broken links, focus problems, console errors, layout at 320 px and the widths up to 1024, text cut off under WCAG text spacing or on a phone held sideways, text that can't reach twice its size at any zoom, small targets, number fields, what jumps while a page loads on a slow phone, what a long name, email or amount breaks, a headline or main button below the first screen, and accessibility with axe-core in light and dark mode; counts the craft signs (font sizes, weights, spacing scale, corners, button heights, colours) on each page and across pages |
| `skills/mshmsh-code/scripts/site-check.mjs` | Reads a built site's folder, no browser, and reports what each page and the site need before launch: charset, viewport, titles, canonical and `og:image` as full URLs, `lang` and `dir`, a `noindex` left on, self-closed tags, hreflang codes, icons, robots.txt and sitemap.xml |
| `skills/mshmsh-code/assets/scenes/` | `scenes.js` and `scenes.css`, copied into a project that needs scenes: sections pinned and driven by scroll progress, sideways tracks, stacks, bands, reveals, frames, grounds, fitted type, a field drawn in WebGL, a slot for the client's video. Plain JS and CSS, no library. And `world.js`, which turns the client's 3D model as the page scrolls, with three.js from an import map |
| `skills/mshmsh-code/scripts/world-stills.mjs` | Makes the still pictures for a page with `world.js`: the model resting in each spot, on a clear background |
| `skills/mshmsh-code/scripts/tests/` | Tests for the scripts and the scenes files |
| `evals/` | Test cases for the skill itself, in the format `claude plugin eval` reads |
| `CHANGELOG.md` | What changed in each version |
| `.github/` | The check that runs on every push, and the job that builds the release zip |

## Tested

- **The guard hook:** `node scripts/tests/guard.test.mjs` runs 464 checks: destructive commands blocked, risky ones asked about, everyday commands left alone, and malformed input or an error in the guard failing closed.
- **The scanner:** `bash scripts/tests/scan.test.sh` builds a throwaway repo with planted issues in JavaScript, Python, C#, Go, Dart, Docker, GitHub Actions, Electron and Firestore rules, then checks all 30 expected results, including that no planted secret is ever printed in full.
- **The skill itself:** twelve cases in `evals/`: a new project that must ask and offer stack options, a bug fixed test-first, a database question answered as options, an audit that must find seven planted issues without changing a file, a website request that must get 2-3 visual directions before any page code, an app design that must plan its screens and their states before any code, a page whose dead controls must be found by pressing them, a Flutter screen that must behave right on a Windows till, Android phones and an iPhone, an audit of a café till that must walk the cashier's tasks, a Next.js site that gets smooth scrolling without its known gaps, a landing page that must set its display type and motion properly while keeping a skip link, focus and reduced motion (added in 2.8.0 and not run yet), and a landing page for a client who asks for the feel of award-winning sites, which must get scenes from the subject and a still version of each (added in 2.9.0). Run them from this folder with Claude Code: `claude plugin eval . --allow-tools Write,Edit,Bash --scaffold`. On Windows the runner refuses cases that get a shell, because it has no sandbox there: run those on Linux or macOS, or give only `Write,Edit` to the cases that don't need one. In the first run the skill passed 23 of 23 checks and the same model without it 20 of 23; the skill's answers were much longer, which led to the short-by-default rules and stricter checks that followed. In the 2.1.0 run (one run per case, against 2.0.2), 2.1.0 passed 32 of 33 checks and 2.0.2 passed 26 of 33; the biggest gap is the website case, 5 of 5 against 1 of 5 (that case re-run after the last change to the design wording). In the 2.2.0 run (one run per case on Sonnet, each version's SKILL.md followed directly, answers graded blind against the written checks), 2.2.0 passed 22 of 23 checks and 2.1.0 passed 15 of 23: the screen-plan case 8 of 8 against 3 of 8; the dead-controls case 10 of 10 against 9 of 10 (2.1.0 found the same faults by reading the code, 2.2.0 pressed the buttons and measured); the website case 4 of 5 against 3 of 5. When the runner itself left it to Sonnet whether to open the skill, Sonnet didn't open it for "write the design" in either version, so how the description triggers is worth a later look. In the 2.3.0 run (one run per case on Sonnet, no shell, graded blind), 2.3.0 passed 30 of 32 checks and 2.2.0 passed 25 of 32: the Flutter platform case 8 of 8 against 6 of 8 (2.2.0 used one dialog order everywhere and tested no platform but the default; run afterwards on Flutter 3.47, 2.3.0's 20 tests all passed, while 6 of 2.2.0's 16 failed as delivered); the café till audit 10 of 12 against 7 of 12 (only 2.3.0 counted the selling steps, about 9 taps that could be 4, flagged the Windows dialog order and suggested watching real cashiers); the security audit 12 of 12 for both, so the usability walk didn't crowd out security. In the 2.4.0 run (the same method, three cases, against 2.3.0), both versions passed 24 of 26 checks: the screen-plan case 7 of 8 each, the security audit 12 of 12 each, the bug fix 5 of 6 each, so the smaller SKILL.md lost nothing that the checks measure. A first try that also moved test-first and debugging out of SKILL.md did lose something: its quick bug fix wrote the fix before seeing the new tests fail, which is why those two steps stayed. Both versions miss the same two checks (the design gives no reason for its navigation model, and a leftover decision after a quick fix comes as an open question instead of options), which are gaps for a later version. In the 2.7.0 run (the new smooth-scrolling case, one run each on Sonnet, graded blind), 2.7.0 passed 9 of 9 checks and 2.6.1 passed 6 of 9: 2.6.1 added Lenis but left a link or Back pressed mid-glide scrolling the new page, and didn't notice the menu's close jump in the sticky header.

- **The screen checker:** `node scripts/tests/ui-check.test.mjs` serves two small pages. One has 15 planted problems that must all be found, without its working controls being reported. The other holds correct but tricky patterns (tabs moved with arrow keys, a focus ring drawn on a child, hidden radio buttons styled through their labels, smooth scrolling) and must come out clean. Before release it was also run on two real sites: false alarms found there were fixed, and the one real problem it found (a selected item whose outline hides its focus ring) was confirmed in the CSS. Each later check has its own small pages, some broken on purpose and some that only look broken. After a change, name the parts it touches (`node scripts/tests/ui-check.test.mjs long jumps`); several can run side by side.

- **The site checker:** `node scripts/tests/site-check.test.mjs` checks a good site of four pages in English, Sorani and Arabic, which must pass clean, and a bad one with 12 planted faults, which must all be found and nothing else.

- **The scenes files:** `node scripts/tests/scenes.test.mjs` builds two small pages with `assets/scenes/` and runs the screen checker on them: no FAIL, no WARN, and Tab reaches the control inside every step, stack panel and track item in order. Each page also checks its own moves and logs an error when one is wrong. A third page holds both in frames 360 px tall and checks that they lay out flat there, and a fourth loads a script that never arrives and must read in full.
- **The 3D piece:** `node scripts/tests/world.test.mjs` serves a page with a small model, with three.js fetched once from jsDelivr and checked against its SHA-256, and runs the screen checker on it: on a laptop, an upright phone at 3x, a phone on its side, a browser without WebGL and one with reduced motion. The page checks itself: the piece rests whole inside each spot, never lies over the text on a phone, stops drawing when the scroll stops, and nothing downloads three.js where it won't draw. It also makes the stills with `scripts/world-stills.mjs` and reads them back.

GitHub runs all four test suites and a SKILL.md check on every push and pull request.

## Update

- Installed from the marketplace `mshmsh03/mshmsh-skills`: nothing to do in the Claude app when Sync automatically is on. In Claude Code, auto-update (turned on once in `/plugin`) brings it, or run `claude plugin update mshmsh-code@mshmsh-skills`.
- Claude Code, plain skill: run the install command again, `npx skills add mshmsh03/mshmsh-code`. It replaces the old version.
- Claude app, by hand: download [mshmsh-code.zip](https://github.com/mshmsh03/mshmsh-code/releases/download/latest/mshmsh-code.zip) again and upload it in place of the old one.

What changed is in [CHANGELOG.md](CHANGELOG.md).

## Credits

Some ideas are adapted, in this skill's own words, from Anthropic's frontend-design skill (a visual direction drawn from the subject, the looks to avoid, interface wording), [taste-skill](https://github.com/leonxlnx/taste-skill) by Leonxlnx, MIT (the rules for dashboards, tills and landing pages, "one live thing" and the client inventory) and Jesse Vincent's [superpowers](https://github.com/obra/superpowers) (red flags for skipped steps). The screen plan's navigation rules draw on Uizze's ios-design skill, and the screen checker's FAIL / WARN / UNVERIFIED report on [AntiSlopUI](https://github.com/Vanszs/AntiSlopUI). The small motion rules (no scaling in from 0, the stagger range, no animation on frequent actions) and two of the screen checker's checks (the slow first visit, long real text) draw on Emil Kowalski's [skills](https://github.com/emilkowalski/skills), MIT. The first-screen check draws on [Hallmark](https://github.com/Nutlope/hallmark), MIT. Reading the `careful` hook in Garry Tan's [gstack](https://github.com/garrytan/gstack), MIT, showed which deletes the guard hook missed. The measured type, colour and easing figures come from this project's own reading of 12 award-winning sites and of the jury scores of 100 Awwwards winners in December 2026.

## Licence

MIT. See [LICENSE](LICENSE).
