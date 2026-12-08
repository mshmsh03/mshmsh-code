# Screens: flows, navigation and every state

Read this at the Design step for anything with more than one screen or a task people must finish: apps, tills, dashboards, admin tools, web apps, and the sign-up, booking or checkout on a website. It turns the spec's flows into a screen plan the user approves before any styling or code. A single static page needs only §6 (its states). How screens look is in `../concerns/visual-design-and-ux-writing.md`; web form and focus details are in `../platforms/web.md`; checking the built screens is in `testing.md` §8.

## Contents
1. Why plan screens before building them
2. Things and actions
3. Flows and their wrong turns
4. Navigation: choosing the model
5. The screen list
6. Every screen's states
7. Patterns that keep coming back
8. Checking the plan before approval
9. What goes in the design doc

---

## 1. Why plan screens before building them

- AI-built apps look finished in a demo and fall apart in use: buttons with nothing behind them, a blank screen when the list is empty, a spinner that never ends, no way back from a mistake, the same screen built three different ways. These come from building screens one at a time with only the happy path in mind.
- Structure is cheap to change in a table and expensive once it's styled and wired up. Agree on the flows, the screens and their states first. The look comes after, chosen for this structure.
- The plan is short: a few tables and two or three sketches in the design doc.

## 2. Things and actions

- List the things people work with (order, customer, product, machine, shift, invoice) and what they do to each (create, find, change, approve, cancel, print). Most screens fall out of this: a list to find things, a detail to see one, a form to create or change one.
- Name each thing once, in the users' own word, and use that word everywhere: screens, buttons, messages and code. "Order" on one screen and "ticket" on another makes people think they are two different things.
- Mark who can do what. A cashier sells; a manager voids a sale and sees the day's profit. Roles decide which screens and actions each person sees (enforcing them on the server is in `security.md`).

## 3. Flows and their wrong turns

Take each main flow from the spec (the 3-7 short stories) and walk it as steps:
- **Start:** what triggers it and where the user is when it starts.
- **Steps:** each screen or decision, in order.
- **Done:** what success looks like and where the user lands next. Every flow ends somewhere useful, never on a dead end.
- **Wrong turns,** each with what the user sees and how they get back on track:
  - bad or missing input
  - nothing found
  - no permission
  - offline, or the server is slow or fails
  - interrupted halfway: a call, the app closed, the power cut on a till
  - done twice: a double tap, Back after paying
  - changed meanwhile: sold out, price changed, someone else edited it
  - the destructive mistake: the wrong thing deleted (undo, or a confirmation that names it)

**Count the steps of the most frequent task** (taps, clicks, screens, fields typed) and remove every one that isn't needed. A cashier's sale or a daily stock entry happens hundreds of times a day; one tap saved there is worth more than any polish. Write the count in the plan ("sell one item paid in cash: 2 taps").

A flow too tangled to explain in steps is usually a business-rule question: settle it with a logic prototype (`planning.md` §2) before drawing screens.

Example, a till:

| Flow | Steps | Done | Wrong turns |
|---|---|---|---|
| Sell | tap item(s) → Pay → cash or card → receipt prints | a new empty sale, ready for the next customer (one item in cash: 2 taps) | out of stock: the tile shows "0 left" and selling is still allowed if the shop says so; printer fails: the sale is saved and "Print again" stays on screen; power cut: the open sale is restored at start |

## 4. Navigation: choosing the model

Pick the model from how many places there are, how often people switch between them, and the device. When more than one fits, it's a decision for the user (options with trade-offs, as in SKILL.md).

| Model | Fits | Watch out |
|---|---|---|
| Bottom tab bar (phones) | 3-5 equal places people switch between often | more than 5 hides things behind "More"; labels always shown |
| Sidebar or rail (desktop, tablet, web apps) | many sections in a work tool: stock, orders, reports, settings | collapses to a rail or a top bar on narrow screens; the current section is marked |
| Stack (drill down) | list → detail → edit | Back always works and keeps the list's scroll position and filters |
| Sheet or dialog | one short task that returns to where it started: add a note, pick a customer | not for long forms or anything with steps of its own |
| Steps (a wizard) | a fixed order that must be finished: first setup, an import | shows progress; Back keeps what was typed; can be left and resumed |
| One screen with modes | a till or a kiosk, where one screen does almost everything | the current mode is obvious; the main action is never more than a tap away |

Rules that hold everywhere:
- People always know where they are (a title, the selected tab or sidebar item) and how to get back.
- One-way doors leave the Back history: after signing in, finishing setup or completing a payment, Back doesn't return to it.
- A link from outside (a notification, a deep link, a WhatsApp link to `?cat=drinks`) opens the right screen with a sensible way back, and checks permission like any other way in.
- Tapping the current tab again takes it back to its top.
- Back is blocked only while something irreversible is being sent, or when unsaved work would be lost (then ask).
- On desktop, every action has a keyboard path: Tab reaches it, Enter confirms, Esc cancels or closes.
- Each platform has its own habits for Back, dialogs, top-level navigation and settings: follow them in the plan (`../concerns/platform-conventions.md` §2).

## 5. The screen list

One table in the design doc, one row per screen:

| Screen | Its one job (the question it answers) | Main action | Reached from | Leads to | Who |
|---|---|---|---|---|---|
| Today's orders | "What do we bake for today, and what's ready?" | Mark ready | home, a new-order notification | order detail | staff |

- One main action per screen, shown as the strongest button; everything else is secondary.
- Every screen is reachable from somewhere and leads somewhere. A screen with no way in is dead code; one with no way out is a trap.
- Merge screens that answer the same question; split a screen that answers three.
- For the 2-3 most important screens, add a grey wireframe: an ASCII sketch in the doc, or a clickable one-file HTML mock of the structure (boxes and real words, no colours yet). People judge a flow much better by clicking than by reading. For a screen whose layout is a real choice, use the UI prototype in `planning.md` §2.

## 6. Every screen's states

The states are what AI-built screens skip most. For each screen, write which of these apply and what the user sees:

| State | What the user sees |
|---|---|
| First use (nothing created yet) | what will be here and the one action to start: "No products yet. Add your first product" |
| Nothing found (search or filter) | what was searched for, and a way to clear the filter |
| Loading, the first time | the final layout with placeholder blocks after ~300 ms; nothing at all for faster loads |
| Refreshing | the old content stays, with a small sign that it's updating |
| Partly failed | what loaded stays; the failed part says so and offers Retry |
| Error | what failed and what to do, Retry, and the user's work kept |
| Offline | what still works, what waits, and that it will send later (`../concerns/offline-first-and-sync.md`) |
| No permission | why, and who can do it; never a blank screen or a raw 403 |
| Too much | 1,000 rows, a 40-character Kurdish name, 12,345,000 IQD, text at 200%: nothing overlaps, numbers are never cut |
| Busy (an action running) | the button shows progress and can't be pressed twice; the rest stays usable where that's safe |
| Done | a confirmation where the action happened, and what comes next |

- **Response times:** under 0.1 s needs nothing; up to 1 s, a small sign; 1-10 s, a clear indicator or progress; longer, progress plus a way to keep working or cancel.
- **Optimistic updates** only for changes that are easy to undo (a favourite, a note). Money, stock and anything sent to other people wait for the server's answer.
- Write it as a small matrix in the design doc, screens down and states across, with a short note in each cell or "n/a".
- Each state gets a test or a screenshot before the screen is called done (`testing.md` §8).

## 7. Patterns that keep coming back

- **Forms:** one column, labels above the fields, the right keyboard for each field. Check a field when the user leaves it; on submit, go to the first problem. Keep everything typed after an error, and never ask again for what is already known. Split a long form into steps with progress, and warn before leaving unsaved work. Web details: `../platforms/web.md` §1.
- **Destructive actions:** undo beats a confirmation. A confirmation names the thing and the result ("Delete order #1042?" with "Delete order" and "Keep it"), never Yes / No / OK.
- **Lists and search:** search never opens blank (show recent items or suggestions); filters in use stay visible and can be removed one at a time; pages for lookups and reports, "load more" or endless scrolling only for browsing; sorting and filters survive opening a detail and coming back.
- **First run:** show the value before asking people to sign up, where possible. Ask for a permission (camera, location, notifications) at the moment it's needed, with the reason. The empty state is the onboarding; skip the carousel of feature slides. Hold the splash screen until the session is known, so a signed-in user never sees the sign-in screen flash.
- **Feedback:** a toast for a small confirmation, inline text for a field problem, a banner for a state of the whole app (offline, trial ended), and a dialog only when the user must decide something.
- **Settings:** grouped by what people want to do, not by how the code is organised; a change applies at once or has one clear Save.

## 8. Checking the plan before approval

- Every flow ends somewhere useful, and every wrong turn has a way back.
- Every screen has a way in, a way out, one main action, and its states filled in.
- The most frequent task has its step count, and nothing in it can be removed.
- Nothing in the plan needs a feature the spec doesn't have; anything new goes to the Not Doing list or back to the user.
- Walk the main flow twice: as a first-time user, and as the expert at hour six (the cashier at closing time). Fix what either would trip on.
- Show the user the flows, the navigation, the screen list and the key wireframes as part of the design approval. Styling and code start after that.

## 9. What goes in the design doc

Add a "Screens" section to `docs/specs/YYYY-MM-DD-<topic>-design.md`:
- the navigation model and why it fits
- the flows table with their wrong turns, and the step count of the most frequent task
- the screen list
- the state matrix
- the wireframes of the 2-3 key screens, or a link to the clickable mock
