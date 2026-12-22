# Visual design and UX writing

Read this before building or reshaping any screen people look at: web, mobile, desktop, POS. It gives the interface a look chosen for this product instead of the model's defaults, and words that help people use it. The platform files cover the engineering side (forms, focus, the four states, performance); the screen plan that comes before the look (flows, navigation, every screen's states) is in `../build/screens-and-flows.md`; right-to-left layout and Kurdish and Arabic fonts are in `localization-and-rtl.md`; how each platform expects screens to behave is in `platform-conventions.md`.

If the project already has a brand, a design system or an approved mockup, follow it. This file is for whatever those leave open.

## Contents
1. Start from the subject
2. Offer 2-3 directions, build the one picked
3. Check the plan against the defaults
4. Typography
5. Structure, the first screen and motion
6. Restraint and the quality floor
7. Check the real screen
8. UX writing
9. Screens that operate: dashboards, tills and admin
10. Pages that persuade: landing, restaurant, company

## 1. Start from the subject

- Before any styling, name three things: what the product is, who uses it, and the one job the screen must do. If the brief doesn't say, propose them and confirm in one question.
- Distinctive choices come from the subject's own world: its materials, places, vocabulary and the way its people already talk. A bakery's menu and a factory's stock screen should not look alike.
- Design with the real content from the first draft: real product names, prices, dates, and Kurdish or Arabic text. Placeholder text hides the layout problems that real text causes.

## 2. Offer 2-3 directions, build the one picked

How the product looks is the user's decision (Decisions, in SKILL.md). When the work is mostly one page or screen (a landing page, a menu site, a single dashboard), offer the directions in the first round, next to the questions, so one reply settles both; for a bigger app they come at the Design step. For a new interface or a redesign:
1. Draft 2-3 directions that truly differ. Each one is a small token plan:
   - **Colour:** 4-6 named hex values with their roles (background, surface, text, accent, error).
   - **Type:** one or two families and what each one is for.
   - **Layout:** one sentence and a small ASCII wireframe of the main screen, including how content aligns.
   - **One principle** that makes it this product's own.
2. Recommend one, for a reason tied to the subject and the audience. Keep the first round short: in chat, each direction gets its name and idea in one line, then three or four key colours, the type and the layout in a line or two. The full token plans and the wireframes go in the spec or design file, or in the question tool's preview where there is one. Offer a rendered side-by-side mockup instead of building it unasked; it's worth making when the user wants to see the looks or the choice is hard to judge from text.
3. Build only the direction picked, starting with a check that its fonts cover every letter and digit the product needs (§4). Later screens inside the agreed design don't need a new round.

**One reference site is a trap.** When the user points at a single site ("make it like Linear"), ask which property they mean (its density, its type, its motion), or name the one you'll take and confirm it. People shown one example reuse its features, flaws included, and rarely notice they did. Two or three references from different fields give a direction instead of a clone.

## 3. Check the plan against the defaults

Before building, compare the plan with what you'd make for any similar app. A part that would come out the same for every brief is a default, not a choice: change it, and say what you changed. These looks keep turning up in AI-made interfaces. Each is fine when the brief asks for it, and a default when it doesn't:
- A warm cream background, a large serif headline and a terracotta or clay accent.
- A near-black background with one neon accent (acid green, vermilion).
- A newspaper layout: hairline rules, square corners, dense columns.
- The card kit: everything in identical rounded cards, one corner radius everywhere, the same soft grey shadow, and gradients as decoration.
- Glass: see-through, blurred cards and bars with text over photos (the "iOS 26 look"). Apple keeps Liquid Glass to the navigation layer (tab bars, toolbars), never content, and text on glass changes contrast with every scroll position. When the client wants the look: glass on the navigation bars only, a solid fallback under `prefers-reduced-transparency`, `prefers-contrast: more` and forced colours, and never on content.
- Template chrome: a small all-caps label above every heading, meta lines like `A · B · C`, labels like `WORD — fragment`, near-black (`#111`) used instead of choosing a colour, a monospace face for small labels, and `→` on every link and button.
- Numbered markers (01, 02, 03) on content that isn't a sequence.
- One word in each headline set apart in italic, bold or another colour.
- A big number with a small label and a gradient as the default first screen.

The user's own words win: when they ask for one of these looks, build it.

## 4. Typography

- One family, or two that are clearly different. Choose them for this product, not the family you'd use anywhere.
- Set a type scale with deliberate sizes, weights and spacing. A headline can carry the design itself.
- Keep body lines under about 80 characters. Serif body text gets a little more line height than sans-serif.
- Before building with the picked families, check that they cover every script and digit the product needs (`localization-and-rtl.md`). In the first round, choose from families known to cover them (`localization-and-rtl.md` lists some for Kurdish) and say coverage is checked after the pick.

## 5. Structure, the first screen and motion

- **Structure is information.** Borders, numbers, dividers and labels say something about the content, so use them only when it's true: numbered steps only for real steps.
- **The first screen** shows the most characteristic thing about the subject: the product itself, a live demo, the menu, the day's real numbers. Choose it for this product.
  - In NN/g's 2018 eye-tracking study (120 people, 1920 × 1080 screens), 57% of viewing time went to the first screen and 74% to the first two. Put the name, what it is and the main action there, and say what the button leads to. People do scroll when the page gives them a reason.
  - `ui-check` warns when the headline or the main button ends below the first screen at 1280 × 800, the size of a small laptop.
  - Numbers not to quote: "80% above the fold" (2010, 1024 × 768 screens), and button lifts such as +90% for "my" over "your" or +202% for personalised buttons: single vendor tests with no sample given.
- **Motion:** at most one planned moment on load or reveal. Fade-up on every section and hover effects on every card read as generated. Motion that answers an action (opening, expanding, confirming) is good when it shows what changed. Timings and reduced motion: `../platforms/web.md` §5. When the client asks for the feel of award-winning sites, this limit gives way to scenes: `../platforms/web-scenes.md`.
- **CSS:** keep selector specificity flat. Section classes and element classes fighting over padding and margins are a common mess.

## 6. Restraint and the quality floor

- **Spend boldness in one place:** one memorable element, with everything around it calm. Before finishing, remove one decoration.
- **The floor, without announcing it:** works down to phone width, visible keyboard focus, reduced motion respected, contrast that passes, and colours that sit well together.

## 7. Check the real screen

Judge the rendered screen, not the code. Screenshot it at phone and desktop widths, and in right-to-left if the product has it, compare it with the direction picked, and fix what drifted. Note what you chose in the living context file, so later screens stay consistent.

"Polished" is a count, not a look. Looking is how a rushed page passes: the commonest difference between a crafted screen and a generated one is consistency, which the eye misses and a count doesn't. `scripts/ui-check.mjs` prints a "Craft on" line for each page it checks and warns (never fails) when a page goes past these lines:

| Sign | Line |
|---|---|
| Type sizes | 6 to 8 sizes, each step about 1.2 times the last; two sizes under 10% apart (17 and 18 px) read as a mistake, not a level |
| Weights and line heights | 3 weights, at most 4; a line height for body text, one for headings, one for Arabic script |
| Spacing | margins, paddings and gaps on one 4 px scale (4, 8, 12, 16, 24, 32, 48, 64), in 2 px steps below 16. Odd rem fractions (0.35rem, 0.9rem) are off it. Spacing that follows the screen with `clamp()` is fine |
| Corners and buttons | 2 or 3 corner roundings, an inner corner equal to the outer one minus the padding; a small, a normal and a large button height at most |
| Colour and motion | text in a primary, a secondary and an accent colour, with links and errors on top; no `transition: all` (name the properties); `will-change` only on what is about to move |
| Every page | the same part looks the same on every page: the same corners and button heights, taken from shared variables |

These are working rules (from the 2026 design research, tuned on seven test builds), not standards: a page can break one on purpose, such as a poster-like headline in its own size. Say which in the hand-over; fix the rest.

## 8. UX writing

Words are part of the design, and each one has a job.
- **The user's words, not the system's:** "Notifications", not "Webhook settings".
- **Buttons say what happens:** "Save changes", "Send invoice", not "Submit" or "OK".
- **One action keeps one name** through the whole flow: the "Publish" button leads to a "Published" message.
- **Errors say what happened and how to fix it,** plainly and without apologising: "Card declined. Try another card or call your bank."
- **Empty screens point to the next action:** "No products yet. Add your first product."
- **Sentence case, active voice, no filler.** Describe what something does instead of selling it, and match the tone to the brand and its audience.
- Every user-facing string goes through translation files from the first screen (`localization-and-rtl.md`).

## 9. Screens that operate: dashboards, tills and admin

Screens people work in every day follow convention for layout and controls; the product's own character goes into the type, the palette, the density and one signature element. A till is still an operating screen when its brand is loud.

- **Name the screen's one question** ("Did today's sales come in?") and put the answer at the top, with its action beside it. Blocks below answer the next questions.
- **Give the product a face:** a ground or frame tinted from its world, the brand colour on the main data element or the frame, and one element only this product has (a sell-out strip for a bakery, the live order drawn as a thermal receipt for a till). The stock kit look (white 12px cards on #f8f8f8 with Inter) is the main complaint about generated dashboards.
- **Type:** fixed sizes, not fluid ones. About 6 sizes (12/14/16/18/24/32), 3 weights, bold for one job (money or the title). No heading over 32px, and no figure at 48px or more unless it is *the* number (a till's total). 11px is the floor for tiny labels.
- **Colour on data, not chrome.** Tinted neutrals and one accent are the floor. No dark or saturated sidebar on a light canvas. Nav rows around 32px, icons 16px, labels 14px.
- **KPIs are type, not tiles:** values 16 to 40px (the answer figure biggest), grey sentence-case labels above, units as a smaller suffix, no icon circles, no sparklines. Delta colour means good or bad, not up or down (rising costs are bad), and zero change is grey. Use "+4 (new)" when the previous value was zero.
- **Data truth:** totals and deltas computed from the values shown, every relative number names its baseline, fixed decimals per kind (IQD 0, percentages 1).
- **Charts:** one series (three at most), 2px lines, no markers, 3 to 5 faint gridlines, round ticks, no legend for one series, real events annotated.
- **Tables:** rows around 45px, headers 12px grey sentence case, no zebra stripes, numbers right-aligned (inline end) and tabular, one status mark per row, row actions in one trailing column.
- **States:** real zeros printed, missing values as a dash, loading as the final layout with flat grey bars at real size (no shimmer, no layout shift), errors inside the failed block with Retry.
- **Tills (POS):**
  - Count the taps per item and remove any that aren't needed (one shop went from 3 taps to 2: a size tap adds the item).
  - One filled accent button per view: the next step.
  - Targets 48px or more on everything used while selling.
  - Money in a tabular face.
  - Count badges are neutral, never red. Red is only for the truly bad state.
  - A failed print stays on screen with "Print again".
  - Kiosk wording never mentions hardware the shop doesn't have.
  - Tools built for hundreds of products (search, tile-size controls) look generic on a seven-item menu.
- **Phone and tablet:** the sidebar becomes a top bar with a full-screen menu or a bottom bar of 4 to 5 items, tables become two-line rows below about 640px (fields move to line 2, never dropped) and keep their table semantics: a real `<table>` restyled, or one that scrolls sideways (`../platforms/web.md` §4), and actions move up.

## 10. Pages that persuade: landing, restaurant, company

Here the design is the argument, so everything may vary.

- **The first screen says what this is** (the name and what it does, or what, when and where for an event), with a real action on it.
- **The primary action works in place:** a restaurant's real menu and order, call and directions, not a "View menu" link to somewhere else.
- **One idea, grown from the client:** list 8 to 12 things only this client has (the name and its meaning, the street and how it looks, its materials and colours, its rituals and hours, its numbers, its printed things). Then fill in "On this page, [one of those] becomes [the device]". Swap in the nearest competitor: if the sentence still works, it's a category idea, not theirs.
- **Type:** 2 to 3 sizes do the visible work, 5 at most. Display at least 4x the body size on desktop, a phone headline around 40px (32 to 59), body 17 to 19px. Headlines stay within 2 lines and about 32 characters at every width.
- **Sections** sit 120 to 240px apart on desktop and 72 to 112px on phones. Neighbours never share a layout. Alternate dense and calm, picture and type, light and dark, with one deliberate rest per page.
- **One live thing:** one real interaction from the idea (pick a size and the whole price board changes; set the loan and read the real monthly figure). It needs real content, works by thumb, has a no-JS fallback, and never blocks reading.
- **Endings are designed:** the name at full width, a closing scene, or one quiet line, not a footer dumped in link columns.
- **Show, don't claim:** the product doing its job, the real menu, the real numbers. No invented testimonials, customer counts or ratings.
- **Display type, measured:** on 12 award-winning sites (December 2026) the largest text was set at 3.3 to 20.5vw, most of it between 5 and 10vw, with a line height of 0.80 to 1.05 and letter-spacing of -0.01 to -0.06em. Big type left at the browser's line height and spacing looks unfinished, so set both on every display style. Small all-caps labels sat at 10 to 13px with about +0.08em. Six of the 12 used one family for everything.
- **Colour, measured:** most of those sites used two to five core colours. Their neutrals were tinted toward the brand hue, their greys were the text colour at lower opacity, and the accent stayed rare (from one use to about twenty on a long page). Seven of the 12 had no box-shadow anywhere.
- **Award-style on request:** when the client wants an "Awwwards" site (scroll scenes, split-text reveals, WebGL), build the craft and keep the floor in §6. Across 100 Awwwards winners from 2022 to 2026, usability was the jury's lowest score on 85 sites, and accessibility was the developer jury's lowest on 57. Juries forgive friction and customers don't. So the page keeps a skip link, visible focus, a reduced-motion version of every scene, real text in the HTML, and content that can be reached without the animation.
- **The feel of award-winning sites, when the client asks for it** ("Awwwards", "immersive", or they show you one): a careful page of type already has their type. What it lacks is a scene, something moving on the first screen and sections that change as you scroll. Read `../platforms/web-scenes.md` before building, and keep everything above.
