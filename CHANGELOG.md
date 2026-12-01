# Changelog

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
