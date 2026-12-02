# Build workflow: the thirteen steps

Read this at the start of any small change or project, and come back to it as the work reaches each step. SKILL.md has what holds for every change (the red flags, verifying, security, the pitfalls, git) and how decisions are offered to the user. This file is the order of work. Most steps end with the file that has their details.

## Contents
1. Check that vibe coding fits
2. Discover the problem, the specs and the setup
3. Choose the stack: ask, then recommend
4. Design (projects)
5. Plan (projects)
6. Data model and architecture
7. Guardrails on day one
8. Living context file
9. Context hygiene and subagents
10. Build test-first, in small slices
11. Debugging
12. Review and refactor
13. Ship and maintain

---

## 1. Check that vibe coding fits

Vibe coding fits prototypes, internal tools, MVPs, scripts and anything where iteration speed matters most. Slow down for:
- security- or money-critical logic
- data migrations and production data
- billing, stock and anything that must add up
- concurrency, hot paths and anything where "it works" isn't "it's fast enough"
- firmware and other code that's hard to update once shipped

For those, review the code like a junior engineer's, or write the sensitive core by hand, and tell the user plainly. A prototype built to answer a question is fine, as long as it's labelled throwaway and rewritten properly if it survives.

## 2. Discover the problem, the specs and the setup

- **Size it out loud:**
  - Quick task (a bug fix, a one-file change, a small script): do it, then say what you assumed.
  - Small change (one module or screen with clear requirements): state the approach and assumptions in 2-3 lines, or at the top of a short plan file, then build test-first. Stop to ask only for the user's own decisions (see Decisions).
  - Project (a new app or service, work across modules or sessions, or anything touching auth, payments, sync or more than one platform): discovery, stack choice, design, plan, then build.

  Step up a size if a "small change" turns out to touch auth, sync, the schema or a public API.
- **Look things up before asking.** The repo, its manifests and lockfiles, docs, data, history and the installed tools are your job.
- **Intent first.** Until you know why they want it, ask open questions in their words. Listen for "should want" answers ("scalable", "clean architecture", "the standard way") and ask what they would want if they didn't have to justify it.
- **Then ask in short numbered rounds:** at most about five questions whose answers change the design most and whose prerequisites are already answered, each with your best guess or recommended default, worded so "yes" accepts it. Everything else waits for a later round or goes into the spec as a stated default.
- **For projects, cover:**
  - **Goal and users:** who uses it, the one job it must do well, what success looks like.
  - **Functional specs:** the main user flows as short stories with acceptance criteria, and what's out of scope.
  - **Quality needs:** users and data volume, speed targets, offline use, security and privacy, languages, currency and time zones, accessibility, devices and platforms, uptime.
  - **Constraints:** budget for hosting, paid services and store fees; the deadline; existing systems and data to integrate or migrate; who maintains it afterwards.
  - **The dev setup:** operating system and machine, languages and tools already installed (check versions yourself where you can), editor, hardware limits (iOS builds need a Mac), and the accounts and keys the project will need.
- **Questions meant for a client:** draft them for the user to forward, in plain words, each tied to a real moment ("the last time a customer returned something"), most important first.
- **Play it back before building:** outcome, users, success, the binding constraint and what's out of scope, in their words, and get an explicit yes. "Whatever you think" is not a yes: offer two concrete options instead.
- **Write it down** as a short spec (`docs/specs/YYYY-MM-DD-<topic>-spec.md`). In chat, name only the defaults that change the design; the spec lists the rest, labelled as guesses, where the user can correct them. Push back on weak ideas, with the reason.

Details: `references/build/discovery-and-specs.md`.

## 3. Choose the stack: ask, then recommend

The stack is the first one-way door, so it gets the full Decisions treatment.
- **An existing project keeps its stack.** Use its language, framework, libraries and conventions; don't add a second way of doing what it already does.
- **For a new project or a new part, offer 2-3 stacks.** For each: the stack in one line, why it fits these specs, its trade-offs (learning curve, hosting cost, ecosystem maturity, performance, how well AI tools know it, who can maintain it), and which one you recommend. A language the user already knows counts strongly in its favour.
- **Match the tool to the job, not to habit:** a static site doesn't need a SPA framework, a script doesn't need a server, and a team of one rarely needs microservices or Kubernetes.
- **Record the choice** in an ADR (`docs/adr/0001-stack.md`): the options, the choice, the reasons.
- **Set up and verify the dev environment before writing code:** install or confirm the toolchain, pin versions in the repo (`.nvmrc`, `.python-version`, `rust-toolchain.toml`, `global.json`, `.tool-versions`), and run the platform's own check where one exists (`flutter doctor`, `npx expo-doctor`, `dotnet --info`, `go env`).

Details: `references/build/choosing-a-stack.md`.

## 4. Design (projects)

- **Sketch the architecture first:** the parts (clients, services, databases, queues, third-party APIs), how data flows between them, and where the trust boundaries are.
- **Offer 2-3 approaches as options** and prefer the simplest that meets the goal. Make "done" concrete with mockups, example inputs and outputs, sample API calls or a receipt layout. For tricky business rules (returns, debts, discounts, stock, permissions), a clickable one-file prototype beats any description.
- **Screens people look at get a visual direction too:** 2-3 directions drawn from the subject (colours, type, a layout sketch, one principle), offered in the first round when the work is mostly one page or screen; the user picks; the plan and the finished screens are checked against the common AI-made looks (`references/concerns/visual-design-and-ux-writing.md`).
- **Apps and flows get a screen plan before any styling:** each main flow with its wrong turns (bad input, nothing found, offline, no permission, interrupted, done twice), the navigation model, a screen list (each screen's one job, main action, way in and way out) and every screen's states, with the steps of the most frequent task counted. It goes in the design doc and is approved with it (`references/build/screens-and-flows.md`). For each platform it ships on, the plan follows that platform's behaviour (back, dialogs, navigation, keyboard and right-click on desktop); how native it should look is the user's pick (`references/concerns/platform-conventions.md`).
- **MVP = one user job done well,** aimed at the riskiest assumption, with later phases listed but not built.
- **For projects, nothing is scaffolded, installed or coded until a written design is approved** (`docs/specs/YYYY-MM-DD-<topic>-design.md`). "Sounds good" to an idea in chat is not approval of a design nobody wrote down. Pre-mortem the design before asking for that approval.
- **Client work:** approvals in writing, a Not Doing list, and trade-offs explained in plain words. These are what you point to when scope creeps.

Details: `references/build/planning.md` §1-3.

## 5. Plan (projects)

- **Write the plan to a file** (`docs/plans/YYYY-MM-DD-<feature>.md`) so it survives context resets.
- **Slice vertically.** The first slice is a tracer bullet: the thinnest path through every layer (storage → logic → interface → test). Risky pieces go first: sync, payment callbacks, hardware integration, the slowest query.
- **Every task names:**
  - the files and interfaces
  - the failing test, with literal values
  - the command, with expected FAIL and then PASS
  - the commit message

  "Add error handling" is not a task; say which errors.
- **Execution:** a checkpoint every 2-3 tasks, and a short ledger of finished tasks and the small calls you made. Inside an approved plan, don't ask "should I continue?". Stop only for destructive steps, security-sensitive changes the plan didn't spell out, a decision that belongs to the user, anything outside the branch, or a plan that turns out broken.

Details: `references/build/planning.md` §3-5.

## 6. Data model and architecture

- **Sketch the data model before the interface:** entities, relationships, ownership, persistence. Get the types right from the start:
  - money as integers or decimals
  - server-written UTC timestamps
  - numbers as numbers, enums as enums
  - constraints and indexes in the database
- **Deep modules,** organized by feature. Domain logic (money, stock, permissions, sync) lives in pure functions with no UI, network or database imports.
- **Contracts first:** typed inputs and outputs, one error shape, validation at boundaries, pagination from day one.
- **Never swallow errors,** and make every write safely retryable (client-generated IDs, idempotency keys).
- **Standards set early stick,** so review the first few files carefully. Left alone, AI appends; schedule refactor passes that split big files, delete dead code and merge duplicate helpers.

Details: `references/build/architecture-and-data.md`.

## 7. Guardrails on day one

Scale them to what you're building:
- A new repository that will live on (a client app, anything that will get a remote) gets the full list below.
- A prototype, script or standalone module gets git, `.gitignore`, the strictest practical type checking and tests. Add hooks, CI and dependency bots when it gets a remote or a second contributor.
- Inside an existing project, use its tooling rather than adding new tools.

The full list (the tools for each language are in `references/build/git-and-tooling.md` §1):
- `.gitignore` written **first** (`.env*`, build output, keystores and signing files, service-account JSON, local databases). Also `.gitattributes`, `.env.example`, pinned toolchain versions and committed lockfiles.
- Strict types or compiler warnings as errors where the language has them, a linter and a formatter.
- A test runner with one passing test.
- Fast pre-commit hooks: format, lint and secret scan on staged files.
- CI on every push and PR, required before merging.
- A release cooldown for dependencies, and Dependabot or Renovate with a cooldown of its own.
- **The guard hook and secret deny rules** are a one-time install in the user's Claude Code settings. Check whether they're there; if not, offer them once. On GitHub, branch protection with "do not allow bypassing" (admins bypass by default; private repos need a paid plan).
- One command per check (lint, typecheck, test, test-one, build, run), recorded in the context file.

## 8. Living context file

Keep `CLAUDE.md` (or `AGENTS.md`, or both) with what can't be looked up elsewhere:
- the exact commands
- conventions and things not to do
- gotchas, each with its reason
- pointers to the spec, plan, decision log and ADRs
- removed features that must not come back

Don't restate the manifest (`package.json`, `pyproject.toml`, `go.mod`, `pubspec.yaml`), because copies go stale. When you're told the same thing twice, add it. Update the file after any session that produced a correction, and read it first in every new session. After a rough session, ask which mistake a lint rule, hook or test could have caught, and add that check.

## 9. Context hygiene and subagents

- **Compact or reset at task boundaries,** never mid-implementation. Before ending a session, write a handoff: decisions (and the log entries), task status, files changed, verification commands and results, open questions.
- **Subagents get a full brief:** the task with exact values, interfaces from earlier tasks, the decisions already made, and the reply format. Never hand over the whole session history, and never let a subagent make a decision that belongs to the user.
  - Run them in parallel only on independent problems, each in its own worktree if they write code.
  - For risky work, add a reviewer subagent that checks the diff against the brief.
  - Verify what subagents claim before passing it on.

Details: `references/build/planning.md` §5.

## 10. Build test-first, in small slices

AI-generated code is implementation-first with little testing, so testing has to be a forced step.
- **Red → green → refactor:**
  1. Write one test for one behaviour.
  2. Watch it **fail for the right reason** (the assertion, not an import or compile error).
  3. Write the least code that passes.
  4. Refactor on green, as its own commit.
- **Every bug starts as a failing test** that reproduces it.
- **Expected values come from an independent source,** never recomputed with the code's own logic.
- **Mock only what you don't own** (payment gateways, SMS, email, printers). For your own stack, use real local stand-ins: an in-memory or containerized database, the platform's emulators, a local server.
- **Test the paths that hurt:** money, permissions, sync, migrations, concurrency, and failures (offline, timeout, 500, double submit, bad input). E2E only for critical journeys, with no fixed sleeps.

Details: `references/build/testing.md`.

## 11. Debugging

- **Reproduce first** with a fast, deterministic loop (a failing test, a curl script, a replayed payload, a CLI call). Ask for raw error text, not paraphrases.
- **Check what changed:** `git diff`, recent commits, dependency updates, env vars and config. Values baked in at build time (web build variables, mobile build defines) need a rebuild, not a restart.
- **Form 3-5 ranked hypotheses** with predictions and test one variable at a time. Use tagged temporary logs at boundaries, and drive the real program for UI bugs. If the code used to work, run `git bisect run`.
- **Fix the source, not the symptom.** When the fix itself is a real choice (a workaround now or a redesign, a patch or a migration), offer it as options.
- **Close with a short report:** what was wrong, the root cause, the fix, the regression test, and what prevents it next time. Remove the debug logs.
- **If a third fix fails,** or each fix exposes new coupling, stop patching and discuss the design.

Details: `references/build/debugging.md`.

## 12. Review and refactor

- **Before presenting work, review your own diff as a stranger would,** on five axes:
  - **Correctness:** does it do what was asked, and nothing extra, including the edge and failure cases? Are there tests?
  - **Simplicity:** is it the simplest version? Does every abstraction earn its place?
  - **Architecture:** does it follow the project's patterns and keep logic in the layer that owns it?
  - **Security:** input, auth, ownership, secrets, the data it returns.
  - **Performance:** queries in loops, unbounded lists, work that runs on every render or request.
- **Keep changes reviewable:** about 100-300 changed lines; split larger ones. Approve a change when it clearly improves the code's health, not only when it's perfect.
- **For risky changes, review in fresh-context subagents or with `/review`:** does it meet the spec, and is the code sound?
- **Receiving review:** verify each point against the code, push back with evidence when it's wrong for this codebase, and fix one item at a time with a test.
- **Refactor only on green,** in commits that change no behaviour. Before handing code over, strip AI tells (narrating comments, generic names, over-engineering) with `/simplify` or `unslop-code`.

## 13. Ship and maintain

Running locally isn't done:
- **Preview or staging first;** production only when the user asks. Keep dev and prod as separate projects and databases, with sandbox payment credentials outside production.
- **The deploy target fits the project:** static hosting, a platform service, containers, serverless, app stores, desktop installers, package registries or firmware updates (`references/build/shipping.md` §2-3).
- **Observability:** crash and error reporting proven with a test error, structured logs with no secrets or personal data, health checks and alerts for services.
- **A rollback plan,** risky features behind flags whose default is safe, and backups restored at least once.
- **Releases:** semantic versions or increasing build numbers, release notes, and signing keys backed up where the team can find them.
- **Before launch:** a pre-mortem, the launch checklist (`references/build/shipping.md` §7), a README with setup, run, test and deploy steps, and an Audit-mode run on the release candidate.
- **Afterwards:** scheduled dependency updates, monitoring someone actually reads, and for client work a handoff note: which accounts the client owns, how to deploy, where the secrets live.

Code exported from an app builder (v0, Lovable, Bolt, Replit, Firebase Studio) gets the §7 guardrails and an audit before anyone builds on it.
