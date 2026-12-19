# The usability walk: can people actually use it?

Read this at audit step 5, for any software people operate through screens: apps, tills, dashboards, admin tools, web apps, and the forms on a website. The security and quality passes ask whether the code is safe and correct. This walk asks whether the people it's for can do their main jobs without help, without mistakes they can't undo, and without guessing. It stays read-only like the rest of the audit.

## Contents
1. What the walk needs
2. Pick the tasks and the people
3. Walk each task, step by step
4. Sweep the screens against ten heuristics, and score them
5. Platform fit
6. Severity and the report
7. What the walk can't show

---

## 1. What the walk needs

- **The screens, seen or read.** Run the app the way the audit's ground rules allow: a local build with test data, never production. When it can't run, walk the code: the routes or navigation setup, each screen's widgets or components, the strings, and the state handling. Say which you did.
- **Evidence for each finding:** file:line, the screen, and the step where the person gets stuck, or a screenshot from a local run.
- **Tools that help:**
  - On a local web app, `scripts/ui-check.mjs` gives dead controls, the Tab order, focus and 320 px problems in one run (`../build/testing.md` §8).
  - In Flutter, the guideline tests in the same section cover tap targets, labels and contrast.
  - Running these is allowed in an audit: they press buttons on a local copy with test data, never production, and change no files. Ask first when a press could write to a real database or send messages.

## 2. Pick the tasks and the people

- **Tasks:**
  - Name the 3-5 jobs the software exists for, from the README, the spec, the routes and the user's own description. Ask in one line if it's unclear.
  - For a till: sell, refund or void, end-of-day. For a booking site: find a slot, book it, cancel it. For an admin tool: find a record, change it, export.
  - Always include the most frequent task and the one where a mistake costs money or data.
- **People:**
  - Walk each task as the person who really does it, with their real limits: a cashier with a queue, a manager checking numbers at night on a phone, a first-time customer, a user who reads Kurdish or Arabic, someone using the keyboard or a screen reader.
  - Use the project's own users when the spec names them. Don't invent detailed personas.

## 3. Walk each task, step by step

Write the task as steps (screens, taps, fields), count them, then ask four questions at every step (a cognitive walkthrough):
1. **Will they try to do the right thing?** Does the person know this step is needed? A required setting buried in another screen fails here.
2. **Will they see the control?** Is it visible without hovering, scrolling sideways or guessing at an unlabelled icon?
3. **Will they link the control to their goal?** Do its words match what the person wants ("Close the day" or "Z-report"; "Remove" or a bin icon with no label)?
4. **After acting, will they see that it worked?** Is there feedback: the item in the cart, a saved message, the total updated, the receipt printing? A press with no visible result gets pressed again.

Then try the wrong turns the screen plan should have covered (`../build/screens-and-flows.md` §3):
- invalid input
- nothing found
- offline or a slow server
- a double tap
- Back halfway through
- the wrong item deleted
- the app closed mid-task

Note where each one leads.

Record per task: the steps counted, the first step where a question fails, and every wrong turn with no way back. "Sell one item in cash: 6 taps; the Pay button is below the fold on a 1366×768 till screen; a double tap on Pay charges twice" is a finding; "the flow could be smoother" is not.

## 4. Sweep the screens against ten heuristics, and score them

After the tasks, go through the main screens once with Nielsen's ten usability heuristics. Look for these concrete signs:

| Heuristic | Signs of trouble |
|---|---|
| 1. Show what's happening | No loading state; a press with no result; a save with no confirmation; a sync with no status; a long job with no progress |
| 2. Speak the users' language | Database or developer words on screen ("null", "entity", "sync failed: 409", enum names); English left in a Kurdish or Arabic app; a different word for the same thing on two screens |
| 3. Let them undo and leave | No Undo after a delete or a void; no Cancel on a long form; Back that loses what was typed; a wizard that can't be left and resumed |
| 4. Be consistent, follow the platform | The same action called two names or in two places; a primary button that moves between screens; the platform rules broken (§5) |
| 5. Prevent errors | Free-text fields where a picker fits; destructive buttons next to frequent ones; double submit possible; a confirmation that says "Are you sure?" with Yes/No instead of naming the action |
| 6. Recognition rather than recall | Codes the user must remember; filters or a selection lost after viewing a detail; no recent items or search on a long list |
| 7. Fast for frequent users | The most frequent task takes more steps than it needs; no keyboard shortcuts or barcode entry on a desktop till; no defaults remembered |
| 8. Only what's needed on screen | Every field and button shown with the same weight; the main action not visually first; decoration crowding the content |
| 9. Errors that help recovery | Raw exceptions or codes; "Something went wrong" with no next step; an error far from its field; the typed input cleared after an error |
| 10. Help where it's needed | The first run drops people on an empty screen with no hint; a rare but important task (end-of-day, restore a backup) with no explanation |

Report only what you can point to on a screen or in the code. A heuristic with nothing found gets no row.

**Then score it.** Give each heuristic 0 to 4, so the owner has a number to track from one audit to the next. The score is this skill's own scale, not an NN/g measure: never present it as a standard.
- 0: it blocks people. 2: people manage, with errors or delay. 4: genuinely excellent.
- Most real software lands between 20 and 32 of 40.
- Bands: 36 to 40 excellent, 28 to 35 good, 20 to 27 acceptable, 12 to 19 poor, 0 to 11 critical.
- Score from what the walk and the sweep found, not from impressions. Every heuristic below 3 points to at least one row in the findings table, and a heuristic with a Critical or High finding scores 1 at most.
- A heuristic that doesn't apply (no frequent users, so 7; nothing to explain, so 10) is marked n/a with a one-line reason. Then score out of 4 × the number scored (24/32 = 75%), read the band by percentage (90, 70, 50 and 30%), and never print /40 over a partial set.
- The score is a summary, not the verdict. A till can score 30/40 and still be Blocked by one Critical.

## 5. Platform fit

For each platform the software ships on, check the screens against `../concerns/platform-conventions.md` §8. These are the breaks people hit first:
- **Android:** Back doesn't work or traps the user, or "press Back again to exit". Content sits under the system bars or the keyboard. The layout breaks in landscape or on a tablet.
- **iOS:** the edge swipe is blocked with no unsaved work to protect. Content overlaps the Dynamic Island or the home indicator. Text truncates at large Dynamic Type sizes.
- **Windows:** dialogs put the primary action on the right, with Esc doing nothing. A main task can't be done by keyboard. There's no right-click where people expect it. The window forgets its size. The screen blurs at 150%.
- **Every platform:** RTL that isn't mirrored, or mirrored twice. Targets below 44-48. Text that doesn't grow with the system setting.

## 6. Severity and the report

Use the audit's scale (`workflow.md` §3), judged by what the problem does to the person and the business:

| Level | Usability examples |
|---|---|
| **Critical** | The main task can't be completed, or a normal action silently loses money or data. Examples: a double tap on Pay charges twice; Back after payment repeats it; a delete with no confirm or undo wipes a day's sales |
| **High** | The main task fails for a whole group of users, or misleads people into an expensive mistake. Examples: a screen reader can't reach Pay; the Kurdish layout hides the total; a destructive action sits as the default button; a save with no feedback that people repeat, creating duplicates |
| **Medium** | People can finish but with errors or real delay. Examples: the most frequent task takes twice the steps it needs; raw error codes on screen; filters lost on Back; Android Back traps the user; Windows dialogs in the wrong order |
| **Low** | Friction and polish. Examples: an inconsistent name; a missing tooltip or shortcut; an empty state with no hint |

In the report:
- Usability findings go in the same findings table as everything else, one row per root cause, with file:line and the step where it breaks.
- Add one line per walked task above the table: "Sell one item in cash: 6 steps (could be 2); breaks at step 4, the Pay button is off-screen at 1366×768."
- Add the score in one line above the tasks: "Usability: 24/40 (acceptable). Weakest: 3 (no undo), 5 (double submit), 9 (raw errors)." When the owner had an earlier score, put the new one next to it after the fixes: "24 → 31 /40".
- The launch verdict counts them like any other finding: a Critical blocks launch.

## 7. What the walk can't show

This walk is an expert's prediction, not evidence from users. It finds most of the obvious problems; it can't tell whether real people understand the words, find the features or trust the app. Say so in the report's "couldn't check" line, and offer the owner a five-person test as a next step:
- Five people from the real audience, one at a time, 20-30 minutes each.
- Give each the same 3-5 tasks from §2, written as goals, not instructions: "Sell two waters and a sandwich, paid in cash," not "Tap Drinks, then Water."
- Ask them to think aloud. Don't help, don't explain, and don't defend the design. Note where they hesitate, go wrong or give up.
- Afterwards, fix the problems that more than one person hit, then run a second round with 3 to 5 new people. Five people find most problems on average, not every time: in Faulkner's 2003 study, single groups of five found anywhere from 55% to nearly 100% of the problems.
- Each kind of user (customers, staff, the owner) gets its own few people. A Kurdish product is tested in Kurdish, by people who read it every day.
- Test early, on a plain build: a flow is cheaper to change before the polish.
