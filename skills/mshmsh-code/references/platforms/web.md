# Web: any framework, UI details, accessibility, performance

Read this when building any web UI: content sites, web apps, dashboards, admin tools. SKILL.md has the short version. The look and the words on screen are in `../concerns/visual-design-and-ux-writing.md`; this file is about correctness and the small details. Right-to-left layout, Kurdish and Arabic text, digits and locale formatting are in `../concerns/localization-and-rtl.md`. Navigation, carousels, cards, dialogs, toasts and the other parts of a page are in `web-parts.md`.

Sections 1-8, 11-12 and 14 hold for every framework. Section 9 is React, section 10 is Next.js, and section 13 covers other frameworks and server-rendered apps.

## Contents
1. Forms and inputs
2. Focus, keyboard, semantics
3. Every async view's four states
4. Touch, layout, content details
5. Animation and motion
6. Accessibility numbers and testing
7. Core Web Vitals and how to fix each
8. Images, fonts, third-party scripts
9. React correctness (what AI code gets wrong)
10. Next.js server/client rules
11. Bundles, caching, static hosting, SEO
12. Measuring honestly
13. Other frameworks and server-rendered apps
14. New CSS: what works where

---

## 1. Forms and inputs

- **Every control:**
  - A real `<label>`, wrapping checkboxes and radios so the text is part of the hit target. A placeholder is an example ending in `…`, never the label.
  - `name`, the right `type`, `inputmode` and `autocomplete` (`name`, `tel`, `email`, `street-address`, `one-time-code`, `current-password`, `new-password`).
  - `spellCheck={false}` and `autoCapitalize="none"` on email, username and code fields; `enterKeyHint` for the mobile Enter key.
- **Never block paste or typing.** Never disable zoom; keep input text ≥16 px so iOS doesn't zoom in.
- **A number that isn't a count gets no `type="number"`:** a phone, a price, a code or an ID. There a value with + or spaces becomes empty, a leading 0 can go, and the mouse wheel changes the value while the field has focus. Use `type="tel"` for a phone, and `type="text"` with `inputmode="numeric"` (whole numbers) or `inputmode="decimal"` for the rest, then convert Kurdish and Arabic digits yourself (`../concerns/localization-and-rtl.md` §4). `type="number"` is for small counts with steppers. `ui-check` fails a phone or a code in a number field.
- **Submit:**
  - Keep the button enabled before sending: check on press and focus the first problem, rather than a greyed-out button nobody can explain.
  - While the request runs, keep the button where focus can stay on it: `aria-disabled="true"` and `aria-busy="true"` instead of `disabled` (a disabled button can drop keyboard focus), ignore repeat presses in the handler, keep the label, and put "Saving…" in the page's `role="status"` region.
  - Send an idempotency key anyway: it is what really stops a double click from making two orders.
  - A button that doesn't submit gets `type="button"`; inside a form the default is submit.
- **Errors:**
  - Show the error next to its field, saying how to fix it.
  - Set `aria-invalid="true"` and link the message with `aria-describedby`.
  - On submit, focus the first invalid field or a focusable error summary.
  - When to check is a choice to offer (SKILL.md "Decisions"): **submit only**, as GOV.UK does, which never interrupts a slow typist (recommended for public forms), or also when the person leaves a field with a fixed format (an email, a date). Never on every keystroke.
  - Turn the browser's own bubbles off (`novalidate` on the form) and show your own messages, with an error summary at the top whose links jump to each field. Check on the server too, and never clear what was typed.
- **Other details:**
  - Enter submits single-field forms; Ctrl/⌘+Enter submits a textarea.
  - Trim values (text-expansion tools add trailing spaces).
  - A long form keeps a draft: save the fields to `sessionStorage` as people type, restore them after a reload, and clear it on success. Never passwords, card numbers or tokens.
  - Warn before leaving only while there are unsaved changes: add the `beforeunload` listener when the form changes and remove it after saving. Never use `unload`: it stops the browser keeping the page for Back.
  - Don't make users re-type what they already gave (WCAG 2.2: 3.3.7).
  - Login allows paste and password managers, with the right `autocomplete`, and has no puzzle CAPTCHA without another way in (3.3.8). A code split into one box per digit takes a pasted code whole.
- **Big forms:** use uncontrolled inputs (`defaultValue` + `FormData`, or react-hook-form) so each keystroke doesn't re-render the whole form.
- **Search boxes that aren't logins:** `autocomplete="off"` and non-credential field names, so password managers don't pop up.

## 2. Focus, keyboard, semantics

- **Focus:** one global `:focus-visible` ring (2 px outline with offset, ≥3:1 contrast). Never `outline: none` without a replacement.
- **Fixed bars** (a sticky header, a cookie bar, a chat bubble, a bottom bar) must not cover the focused element or anchor targets (WCAG 2.2: 2.4.11). Set `scroll-padding-top` and `scroll-padding-bottom` on `html` to their heights. `ui-check` fails a control that is fully covered when focused.
- **Modals:** use `<dialog>` opened with `.showModal()`, which gives the top layer, an inert background and Esc to close. The bare `open` attribute is not modal. Return focus to the trigger on close, and set `overscroll-behavior: contain`.
- **Return focus without moving the page.** A plain `trigger.focus()` scrolls the page to the trigger whenever the browser thinks it needs to. A Menu button inside a `position: sticky` header, together with `scroll-padding-top`, makes Chrome jump the page up hundreds of pixels on every close. Radix, and shadcn's Dialog and Sheet built on it, return focus exactly that way. Use `trigger.focus({ preventScroll: true })` instead. In Radix, pass `onCloseAutoFocus={(e) => { e.preventDefault(); triggerRef.current?.focus({ preventScroll: true }); }}` on the content. A `position: fixed` header doesn't trigger it, but use the same pattern anyway so it keeps working if the header changes. Test it: scroll halfway down, open the menu, then close it with the X, with a tap outside and with Esc, and check that the scroll position stayed the same.
- **Page structure:**
  - A skip link to `<main id="main" tabindex="-1">`.
  - One `<h1>` and no skipped heading levels.
  - The SPA updates `<title>` on every route.
  - The current nav link gets `aria-current="page"`.
- **`<a>` navigates and `<button>` acts.** No `div onClick`, no `href="#"`, no `javascript:` links, no positive `tabindex`.
- **Complex widgets** (combobox, menu, tabs): native `<select>` or a vetted headless library (Radix, React Aria, Headless UI). Don't hand-roll ARIA.
- **Icon-only buttons** get an `aria-label`, and decorative SVGs get `aria-hidden="true"`. The accessible name contains the visible text. Actions fire on click, not on mousedown or touchstart.
- **Lists:** `list-style: none` (Tailwind's preflight) can drop list semantics in Safari; add `role="list"` where it matters.

## 3. Every async view's four states

Every screen that loads data has **loading, empty, error and success** states, designed on purpose:
- **Loading:**
  - Skeletons are for a full-page load (NN/g). A small block, a button or a card gets a spinner or nothing. No shimmer: it distracts, and it is motion.
  - Skeletons copy the final layout's dimensions (or they cause layout shift) and carry `aria-busy="true"`.
  - Show them only after ~150-300 ms and keep them up for at least ~300-500 ms, so they don't flicker.
  - Progress labels end with `…` ("Saving…").
- **What to show depends on how long the wait is** (NN/g's response-time limits): under 0.1 s nothing but the press state; up to 1 s a small sign in place (the button's busy state); 1-10 s a spinner with words ("Loading orders…"); past 10 s a percentage or the steps done, and a Cancel.
- **Every request has a timeout.** `fetch` waits forever by default. `fetch(url, { signal: AbortSignal.any([AbortSignal.timeout(15000), controller.signal]) })` gives up after 15 s or when the person cancels (both work in every current browser). Then show the error state with Retry.
- **Empty:** explain why it's empty and offer the main action ("No products yet. Add your first product").
- **Error:** say what failed, how to fix it, and offer retry. No dead ends, no raw `error.message`, no apologies.
- **Optimistic updates:** apply the change, reconcile with the server, and on failure roll back with an error or offer Undo. In TanStack Query: `cancelQueries`, snapshot, `setQueryData`, restore in `onError`, `invalidateQueries` in `onSettled`.
- **Destructive actions:** a confirm step with a specific verb ("Delete 3 items") or an Undo window, never instant.
- **Announcements:**
  - Render an empty `role="status"` / `aria-live="polite"` region at page load, then change its text. A region inserted together with its text is often not read.
  - Use `role="alert"` only for errors.
- **Error boundaries** catch render errors only, not event handlers or async code. Every fetch or mutation path needs a `catch` that changes what the user sees.

## 4. Touch, layout, content details

- **Touch:**
  - Targets ≥24×24 CSS px (WCAG AA); aim for 44-48. Enlarge small controls with padding or an invisible `::before`.
  - Use `touch-action: manipulation`.
  - Put `overscroll-behavior: contain` on sheets and drawers.
- **Drag and swipe** actions also work by tap and keyboard (e.g. move up/down buttons).
- **Hover content** can be dismissed with Esc and hovered itself. Nothing essential lives only in a tooltip, since touch has no hover.
- **Hover effects only where a pointer hovers:** put `:hover` styles inside `@media (hover: hover)`, or a tap on a phone leaves the card stuck in its hover look. Every control still gets a press state (`:active`) that shows within 0.1 s.
- **Responsive method:** build mobile-first (the phone CSS first, then `min-width` media queries), and put breakpoints where the content breaks, not at device widths: widen the window until a line runs too long or a row cramps, and break there. A part that sits in columns of different widths uses container queries (`container-type: inline-size` and `@container`), so a card follows its column, not the window. Grids that need no breakpoint: `grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr))`.
- **Mobile viewport:**
  - Full-height sections use `100dvh`/`svh` (`h-dvh`), not `100vh`/`h-screen`, which sits under the mobile toolbar.
  - `env(safe-area-inset-*)` needs `viewport-fit=cover`.
  - No horizontal scroll at 320 px.
- **Long text:**
  - Use `truncate`, `line-clamp` or `overflow-wrap: anywhere`.
  - Flex children need `min-width: 0` or truncation silently fails.
  - Test empty, short, average and very long strings, because translations change length. `ui-check` puts a long name, email and amount into every list and table and says what breaks.
- **Tables on phones stay tables:** a real `<table>` in a wrapper that scrolls sideways (`tabindex="0"`, `role="region"` and an `aria-label`). Turning rows into cards with `display: block` drops the table for screen readers. A table has a `<caption>` and `scope` on its headers. A sortable header is a `<button>` inside the `<th>`, with `aria-sort` on the `<th>`.
- **Numbers and typography:**
  - `font-variant-numeric: tabular-nums` (`tabular-nums`) on prices, totals, tables and timers.
  - Write `…`, not `...`, and put a non-breaking space between an amount and its unit (`25,000&nbsp;IQD`).
  - `text-wrap: balance` on headings and `pretty` on paragraphs. Keep body lines around 70-80 characters.
- **Colour:**
  - Never show status by colour alone; add an icon and text.
  - Check contrast in both light and dark themes.
- **Dark mode:**
  - Colours are tokens named by role (`--surface`, `--text`, `--accent`), never hex values inside components. `color-scheme: light dark` on `:root` and `light-dark(light, dark)` in each token keep both themes in one place.
  - Dark isn't light turned inside out. A raised layer (a card, a sheet) is lighter than the one under it, not shadowed. A very dark grey reads calmer than `#000`. Accents get lighter and less saturated.
  - A logo or a photo on white gets its own dark version or a softened box, so it doesn't glow.
  - Borders and focus rings need 3:1 against the dark surface too.
  - `color-scheme` on `<html>`, plus a `theme-color` meta per scheme.
  - Explicit colours on native `<select>`.
  - An inline `<head>` script sets the theme before first paint (next-themes does this); put `suppressHydrationWarning` on `<html>` only. A theme switch stores light, dark or system.
  - Check it with `prefers-contrast: more` and `forced-colors: active` too (DevTools, Rendering). Forced colours remove `box-shadow`, so a focus ring drawn only with a shadow disappears: draw it with `outline`. `ui-check` checks the text's contrast in dark mode by itself.
- **Visual details:**
  - Nested corner radii are concentric (inner radius = outer radius minus padding).
  - Hover, active and focus states raise contrast.
  - Check layouts at 320, 768, 1024 and 1440 px, and with scrollbars always shown (as Windows users see them).
- **URL state:**
  - Filters, tab, category, page and any open panel live in the query string, so `?cat=drinks` shared on WhatsApp opens that section (`nuqs` helps).
  - Back/Forward restores scroll.
  - Don't break the back/forward cache with `unload` handlers.

## 5. Animation and motion

- **Respect reduced motion:**
  - A global `@media (prefers-reduced-motion: reduce)` rule.
  - Framer Motion: `<MotionConfig reducedMotion="user">`.
  - Tailwind: `motion-safe:` / `motion-reduce:`.
  - Zero the view-transition durations under reduced motion.
- **Animate only `transform` and `opacity`,** and list the properties. `transition: all` / `transition-all` is a smell.
- **Interruptible and short:** exit ~150 ms, enter ~210 ms, movement ~400 ms. Autoplaying motion longer than 5 s needs a pause control. Nothing flashes more than 3 times per second.
- **Easing:** ease out for anything that enters or answers an action. It starts fast, so the screen feels quick. Ease in-out for things that travel across the screen. Ease-in and linear make interface motion feel late or mechanical, so keep linear for constant motion (a spinner, a marquee). Curves read from the CSS of 12 award-winning sites in December 2026: `cubic-bezier(0.19, 1, 0.22, 1)` and `cubic-bezier(0.23, 1, 0.32, 1)` for reveals and hovers, `cubic-bezier(0.65, 0.05, 0, 1)` and `cubic-bezier(0.76, 0, 0.24, 1)` for large moves. On those pages a reveal lasts 0.3 to 0.8 s and hover feedback 0.1 to 0.2 s. Only scene-sized moves run past a second.
- **Small rules:** nothing scales in from 0 (start near 0.95 with opacity 0). Stagger the items of a list by 30 to 80 ms. An action someone does many times a day gets no animation at all.
- **Origins and targets:** set `transform-origin` at the trigger, so a dropdown grows from its button. Animate a wrapper element, not the `<svg>` itself.
- **Restraint:** one deliberate entrance moment beats a fade-up on every section, which reads as AI-generated.
- **Media:** use `<video autoplay muted loop playsinline poster>` instead of a GIF, and stop it under reduced motion.
- **Multi-page static sites:** `@view-transition { navigation: auto; }` gives CSS-only cross-page fades. Firefox has it only from 162 (December 2026); older browsers change pages plainly, which is fine (§14).
- **Scenes** (something moving behind the first screen, sections that stay pinned while their content changes with the scroll): only when the client asks for the feel of award-winning sites. The recipes, and ready files to copy, are in `web-scenes.md`. A site that swaps its pages by script restarts them on every swap (`web-scenes.md` §3).
- **Smooth-scroll libraries** (Lenis and similar) take over wheel scrolling to add a glide. Add one only when the client wants that feel. It's motion, it costs a script, and the library leaves these gaps for you to close (checked on Lenis 1.3):
  - **Reduced motion:** check `prefers-reduced-motion` yourself and don't start the library at all. Lenis's own handling only softens scrolling done in code, not the wheel. Listen for the setting changing.
  - **A link clicked mid-glide:** the router puts the new page at the top, and the glide that's still running scrolls it back down. Lenis: `stopInertiaOnNavigate: true`.
  - **Back and Forward mid-glide:** the browser restores the old position, then the glide moves it. Stop it on `popstate` (`lenis.reset()`).
  - **An open dialog or menu:** the page behind it is locked with `overflow: hidden` on body, but the library still scrolls it. Leave the wheel to the browser while the page is locked. Lenis: `virtualScroll: () => getComputedStyle(document.body).overflowY !== 'hidden'`, or `data-lenis-prevent` on the dialog's scrolling part.
  - **CSS `scroll-behavior: smooth`** on `html` fights the library and makes jumps stutter. Turn it off while the library runs (`html.lenis { scroll-behavior: auto !important; }`).
  - **`#anchor` links:** route them through the library's `scrollTo` so the native jump and the glide don't both run. When it lands, move focus to the target (`tabindex="-1"`, then `focus({ preventScroll: true })`) the way a native jump does. Leave modified clicks (Ctrl, Cmd, Shift, middle button) to the browser.
  - **Iframes** (maps, videos) swallow the wheel mid-glide. Import Lenis's stylesheet (`lenis/dist/lenis.css`), which turns off `pointer-events` on iframes while a glide runs, or copy that one rule. It isn't loaded unless you import it.
  - **Leave touch alone:** phones already glide natively. Lenis leaves touch alone unless you set `syncTouch`.
  - **Test each gap with real input** (`../build/testing.md` §8). Copying the setup from another project copies its gaps too, so run the same tests on the original.

## 6. Accessibility numbers and testing

- **The target is WCAG 2.2 AA, named in the spec.** WCAG 2.2 added these criteria; specs and audits cite them by number:

  | Criterion | Level | In a build |
  |---|---|---|
  | 2.4.11 Focus Not Obscured | AA | No fixed bar covers the focused control (§2) |
  | 2.5.7 Dragging Movements | AA | Every drag also works with taps or buttons (§4) |
  | 2.5.8 Target Size | AA | 24 × 24 CSS px, or room around it (§4) |
  | 3.2.6 Consistent Help | A | Help sits in the same place on every page |
  | 3.3.7 Redundant Entry | A | Nothing asked twice in one process (§1) |
  | 3.3.8 Accessible Authentication | AA | Paste and password managers work; no puzzle without another way (§1) |

- **WCAG 3 is a working draft** (September 2026) and hasn't chosen a contrast method, so the ratios below stay the test. APCA can be an extra check, never the one that decides.
- **Contrast (WCAG 2 AA):**
  - 4.5:1 for normal text.
  - 3:1 for large text, meaning ≥24 px regular or ≥18.66 px bold (not "18 px", as some guides say).
  - 3:1 for icons, input borders and focus rings.
- **Reflow and zoom:** content reflows at 320 px wide with no horizontal scroll and works at 200% zoom. Don't use fixed heights on text containers.
  - **Fluid type still grows at 200% zoom (WCAG 1.4.4).** Write the middle of `clamp()` as `rem + vw` (`clamp(2.5rem, 1.5rem + 4vw, 6rem)`), never `vw` alone, which zoom doesn't change, and keep the largest size within about 2.5 times the smallest (OddBird's working rule, 2025), so zooming up to the browser's 500% can still double it. A 20vw award-site headline needs a rem part or a larger floor.
  - **Text spacing (WCAG 1.4.12):** text still fits when someone sets line height 1.5, paragraph spacing 2 em, letter spacing 0.12 em and word spacing 0.16 em. Boxes with a set height and `overflow: hidden` are what break.
  - `ui-check` tests both, and a phone held sideways (844 × 390), where a `height: 100vh` hero cuts off its own text: use `min-height: 100svh`.
- **Images:** `alt` on every image, and `alt=""` when decorative or already named by adjacent text.
- **Consistency:** help (the WhatsApp button, the phone number) stays in the same place on every page.
- **Static checks:** `eslint-plugin-jsx-a11y` (recommended config). The basics checklist:
  - `<!doctype html>` and `<meta charset="utf-8">`
  - a viewport meta tag
  - `<html lang dir>` and a `<title>`
  - `alt` on every `<img>`
  - no `http://` URLs
- **Valid HTML and landmarks:** the browser quietly repairs mistakes that then break the layout and screen readers: `<div/>` from JSX habit (only void elements such as `<img>` close themselves), a `<div>` inside a `<p>`, a button inside a link, duplicate `id`s. Run `npx html-validate` on the built pages (MIT, runs in Node and CI) or the W3C Nu validator. One `<header>`, a `<nav>` with an `aria-label` when there are two, one `<main>`, one `<footer>`: every piece of content sits inside a landmark.
- **The built folder:** `scripts/site-check.mjs <folder>` reads every page without a browser: charset, viewport, titles, canonical, absolute `og:image`, `lang` and `dir`, self-closed tags, hreflang codes, robots.txt and sitemap.xml (`../build/shipping.md` §7).
- **Runtime checks:**
  - This skill's `scripts/ui-check.mjs` on the local app: every button pressed, links checked, a Tab walk with focus visibility, overflow at 320 px and at the widths up to 1024, target sizes, number fields, what jumps on a slow first visit, what long text breaks, the first screen, and axe-core in light and dark mode (it fetches axe once when the project has none) (`../build/testing.md` §8).
  - axe in the E2E tests (`@axe-core/playwright`), then Lighthouse.
  - Tab through every flow by hand, then use TalkBack or VoiceOver.
  - In DevTools' Rendering panel, emulate reduced motion, dark mode and vision deficiencies.
  - A Lighthouse score of 100 doesn't mean accessible: automated tools catch only some problems.

## 7. Core Web Vitals and how to fix each

Thresholds (good / poor) at the 75th percentile, mobile and desktop separately:

| Metric | Good | Poor |
|---|---|---|
| LCP | ≤2.5 s | >4 s |
| INP | ≤200 ms | >500 ms |
| CLS | ≤0.1 | >0.25 |

Lab metrics: TTFB 0.8/1.8 s, FCP 1.8/3 s, TBT 200/600 ms.

Real-user INP and LCP exist on iPhones only from Safari 26.2 (December 2025). Field data from before that, and Chrome's own report (CrUX), say nothing about iPhones.

**LCP:**
- The LCP element (usually the hero image) is in the initial HTML, never fetched in `useEffect`.
- Make it a real `<img fetchpriority="high">`, not a CSS background, and **never lazy-load it**.
- Preload it only if the trace shows late discovery (`imagesrcset`/`imagesizes`).
- Serve HTML statically or from a CDN for a fast TTFB. Keep critical CSS small and `<head>` free of parser-blocking scripts.

**INP:**
- First find which phase dominates: input delay, processing or presentation.
- Split long tasks (>50 ms) with `await scheduler.yield()` (fallback `setTimeout(0)`), and paint feedback before the heavy work.
- Move CPU-heavy work to a Web Worker.
- Use `startTransition`/`useDeferredValue` when filtering while typing.
- Find the slow interaction with `web-vitals/attribution`.

**CLS:**
- Give images, iframes and embeds width/height or `aspect-ratio`.
- Reserve space for banners, cookie notices and toasts, or overlay them.
- Tune fallback-font metrics (`size-adjust`, `ascent-override`); `next/font` does this automatically. Safari has applied `size-adjust` since Safari 17, but `ascent-override`, `descent-override` and `line-gap-override` only since 27.3 (December 2026; webstatus.dev's "font metric overrides" became Baseline then), so on older iPhones the vertical part of the shift stays: check in WebKit, and use `font-display: optional` or preload the one face above the fold where it matters.
- Find the *trigger* of the shift, not just the element that moved. `ui-check` loads the built site on a slow phone and names both (`../build/testing.md` §8). It covers the first screen while the page loads, so look yourself at what moves after a press or further down.

**Prerendering:** Speculation Rules (`<script type="speculationrules">`, `eagerness: "moderate"`) prerender likely next pages in Chromium (and Safari 27.3, per webstatus.dev). Exclude logout and cart.

## 8. Images, fonts, third-party scripts

- **Images** (menus and portfolios are image-heavy):
  - Format: AVIF with a JPEG fallback in `<picture>`. AVIF has worked in every current browser since 2023 (Baseline widely available, July 2026), so a WebP step is optional now.
  - Size files to rendered width × device pixel ratio, with a correct `sizes`; a wrong `sizes` downloads huge files. Lazy images still need a real `sizes`: `sizes="auto"` doesn't work in Safari.
  - width/height on every `<img>` and every art-directed `<source>`.
  - `loading="lazy" decoding="async"` on everything except the LCP image.
  - Google Maps, YouTube and chat widgets sit behind a static facade or a lazy iframe. Every `<iframe>` gets a `title` (its accessible name), `loading="lazy"`, `referrerpolicy="strict-origin-when-cross-origin"` and a `sandbox` that allows only what it needs. YouTube embeds use `youtube-nocookie.com`, which sets no cookie until play.
- **SVG:** inline the icons with `fill="currentColor"`, so they take the text colour and dark mode. An icon that means something gets `role="img"` and an `aria-label`, a decorative one `aria-hidden="true"`. Show a large illustration with `<img>`. An SVG someone uploads can carry script: show it through `<img>` only, or clean it with DOMPurify's SVG profile before inlining it.
- **Fonts:**
  - WOFF2, self-hosted, at most 2 families × 2-3 weights, or one variable font. Self-hosting is the default: a Munich court fined a site in 2022 for loading Google Fonts, which sent each visitor's IP address to Google without consent. Ask whether the client has visitors in the EU; if a font CDN is still wanted, Bunny Fonts copies the Google Fonts API from an EU company and keeps no logs (change the host name).
  - For one weight, a static file is smaller than the variable one (Arabic-script subsets at weight 400: Mada 11 KB, Vazirmatn 21 KB, Noto Sans Arabic 48 KB, Amiri 106 KB).
  - **Kurdish and Arabic fonts weigh more.** The Arabic-script subset as Google Fonts serves it (measured December 2026): Noto Sans Arabic variable 162 KB (one weight: 48 KB), Noto Kufi Arabic variable 121 KB, Noto Naskh Arabic 92 KB, Vazirmatn variable 45 KB, IBM Plex Sans Arabic 42 KB a weight. Give the Arabic script its own budget next to the Latin one, or choose one weight or a lighter family.
  - **Self-hosting a Kurdish or Arabic font** from its full file: cut it down to the letters the site uses with fontTools (`pip install fonttools brotli`):
    `pyftsubset Font.ttf --unicodes="U+0000-00FF,U+0600-06FF,U+200C-200F,U+2010-2027,U+2066-2069" --flavor=woff2 --output-file=font-ckb.woff2`
    (Latin with its punctuation, the Arabic block with every Sorani letter, the joiners and direction marks, dashes and quotes, the bidi isolates). Measured on 2026-12-19, woff2: Vazirmatn variable 108 KB to 68 KB, Noto Naskh Arabic 121 KB to 62 KB, IBM Plex Sans Arabic 70 KB to 45 KB, Noto Sans Arabic variable 353 KB to 175 KB, and HarfBuzz shaped Sorani and English text the same before and after, letter joins included.
    The default feature set keeps the joins; add a stylistic set the CSS turns on by name (`--layout-features+=ss01`). Leave out the presentation-form blocks (U+FB50-FDFF, U+FE70-FEFF): typed text never uses them, and they added up to 106 KB. In `unicode-range` they cost nothing, so list them there (localization-and-rtl.md).
  - A variable font keeps its axes. Many downloads are cut down to the weight axis alone (Fontsource's `-wght-` files, a subset made without the other axes). A family with an optical-size axis, `opsz`, then draws a 200 px headline with the cut made for 9 px text, and it comes out heavy and blunt. Fraunces, Newsreader, Literata, Source Serif 4, Bricolage Grotesque, DM Sans, Inter and Roboto Flex all have `opsz` (checked December 2026). Use the file that keeps it (Fontsource's `-opsz-`, `-standard-` or `-full-` file, or Google Fonts with `opsz` in the request), leave `font-optical-sizing: auto` on, and check: `python3 -c "from fontTools.ttLib import TTFont; print([a.axisTag for a in TTFont('font.woff2')['fvar'].axes])"` (needs `pip install fonttools brotli`).
  - `font-display: swap` (`optional` for decorative faces).
  - Preload only the above-the-fold face, always with `crossorigin`, or it downloads twice.
  - With Google Fonts, add `&display=swap`, preconnect to `fonts.gstatic.com` with crossorigin, and never load fonts through CSS `@import`.
- **Scripts:**
  - Every script gets `async`, `defer` or `type=module`.
  - Load analytics after hydration (`next/script` `afterInteractive` or `lazyOnload`).
  - Don't add trackers without the client's approval.
  - Remove preconnects to origins that receive no requests.

## 9. React correctness (what AI code gets wrong)

- **Never define a component inside another component.** It remounts on every render: inputs lose focus on each keystroke and state resets. Lint: `react/no-unstable-nested-components`.
- **Derive, don't sync:**
  - Compute derived values during render, and reset state with a `key`.
  - `useEffect` is only for syncing with outside systems.
  - A click's side effects go in the click handler, not in a "set a flag, then react in an effect" chain.
- **Fetching in effects** needs an `AbortController` or an `ignore` flag, or a stale response overwrites a newer one (search boxes). Prefer TanStack Query or SWR.
- **`{items.length && <List/>}` prints "0".** Use `items.length > 0 ? ... : null`.
- **Keys:** `key={index}` on lists that reorder or delete attaches state to the wrong row; use stable IDs.
- **State updates:**
  - Use `setX(prev => ...)` when new state depends on old.
  - Use `useState(() => expensive())` for costly initial values.
  - Put primitive dependencies in effect arrays (`user.id`, not `user`).
  - Never mutate state: `.sort()` mutates, so use `toSorted()` or `[...a].sort()`. `toSorted()` needs Safari 16+, so set `browserslist` to the devices you actually support.
- **High-frequency values** (pointer position, scroll) go in refs, with direct style writes and passive listeners. Never read layout (`getBoundingClientRect`) during render.
- **Memoize only what profiling shows is slow** (React DevTools "highlight updates", React Scan). The React Compiler removes most manual memo.
- **Where state lives:** local → lifted → context for rarely-changing values (theme, locale, auth) → URL for shareable UI state → TanStack Query/SWR for server data → a global store only for complex client state.
- **Long lists:** beyond ~50-100 rows, virtualize (`@tanstack/react-virtual`). For long static sections like a full menu, use `content-visibility: auto` with `contain-intrinsic-size`.
- **localStorage:** a versioned key and minimal data, never tokens or personal data, and always wrapped in `try/catch` (it throws in Safari private mode or when full).
- **Composition:** replace piles of boolean props with explicit variant components or compound components sharing a context.

## 10. Next.js server/client rules

- **No waterfalls:**
  - Independent `await`s in a row should be `Promise.all`; start promises early and await them late.
  - A parent server component awaiting data blocks all its children, so split slow parts into sibling async components inside `<Suspense>`.
  - Keep SEO-critical and above-the-fold content out of Suspense.
- **`'use client'` on leaves, not on `layout` or `page` files.** Pass client components only the fields they need, because props are serialized into the HTML.
- **Every Server Action** (`'use server'` export) checks the session, checks ownership or role, and validates input itself. Middleware (renamed `proxy.ts` in Next 16) and page guards don't protect direct calls.
- **Module scope:** never keep request or user data in module-level variables in server code; it leaks between users.
- **Caching:** `React.cache()` dedupes per request, and `after()` runs logging after the response.
- **Hydration traps:**
  - Reading `window`, `localStorage`, `Date.now()` or `Math.random()` during render.
  - `toLocaleDateString()` with no explicit locale and time zone.
  - A controlled `value` without `onChange`.
  - `suppressHydrationWarning` anywhere except `<html>` and timestamps.
- **`next/image`:** `sizes` whenever you use `fill`. Mark the LCP image as high priority: the `priority` prop up to Next 15. Next 16 deprecated `priority`, so follow that version's docs (`preload` / `fetchPriority="high"`). Use `next/font` for self-hosted fonts with fallback metrics.
- **`scroll-behavior: smooth` on `<html>`:** since Next 16, Next turns smooth scrolling off during a page change only when `<html>` has `data-scroll-behavior="smooth"`. Without that attribute, every link click slides the new page up from wherever the old page was scrolled. Add the attribute, or keep smooth scrolling off `html` and apply it only where you scroll in code.
- **Measure production only:** `next build && next start`. Dev mode skips optimizations.

## 11. Bundles, caching, static hosting, SEO

- **Bundle budget** (gzipped starting points): initial JS ≤200-300 KB, CSS ≤50-100 KB, fonts ≤100 KB, third-party ≤200 KB, whole page ≤1.5 MB. Analyze with `@next/bundle-analyzer` or `npx vite-bundle-visualizer`.
- **Shrinking bundles:**
  - Lazy-load heavy, rarely used UI (editors, charts, maps, 3D) with `next/dynamic` or `React.lazy`, and preload on hover or focus.
  - Avoid `moment` and whole-`lodash` imports.
  - In Next.js, list icon and utility libraries in `optimizePackageImports`. Check the visualizer before rewriting imports in Vite, which usually tree-shakes named imports.
- **Caching:** hashed assets get `max-age=31536000, immutable`; HTML gets `no-cache`. Netlify `_headers`; GitHub Pages can't set headers (see `../build/shipping.md`).
- **SPA routing:** Netlify `/* /index.html 200`; GitHub Pages needs `base`/`basePath` plus a 404 fallback or hash routing.
- **Link previews and SEO:** OG tags must be in the served HTML, not set client-side (see the launch checklist in `../build/shipping.md` §7).
- **Production hygiene:** no public source maps, Brotli/gzip on, no redirect chains, no mixed content, a clean console.

## 12. Measuring honestly

- **Lab setup:** mobile first, with viewport, network and 4-6× CPU throttling set explicitly. Use incognito and a cold cache. Do at least 3 runs and report median, range and conditions. Report metric values, not just the Lighthouse score.
- **Field data:** CrUX is the p75 over 28 days, and small sites often have none; report "unavailable", not "passing". For real-user numbers, send `web-vitals` `onLCP/onINP/onCLS` via `sendBeacon`, grouped by route, with no personal data.
- **Changing things:** change one thing per measurement and revert changes whose gain is inside run-to-run noise. Guard budgets with Lighthouse CI.
- **Verdict:** report an already-fast page as fine. Don't invent work.
- **What the Lighthouse score weighs** (Lighthouse 13): TBT 30, LCP 25, CLS 25, FCP 10, Speed Index 10. INP isn't in the score: TBT stands in for it in the lab, so a page can score 100 and still answer taps slowly for real people. The phone run emulates a 412 px screen at device pixel ratio 1.75 on a slowed CPU. Say which tool measured what, and write "field data: none" when CrUX has nothing for the page (it needs enough real Chrome visitors).

## 13. Other frameworks and server-rendered apps

The rules in sections 1-8 and 11-12 are about HTML, CSS, the browser and users, so they hold everywhere. Framework-specific traps:

**Vue and Nuxt:**
- Don't destructure reactive objects without `toRefs` (reactivity is lost); use `computed` for derived values instead of watchers that copy state.
- `v-html` is an XSS sink, like `dangerouslySetInnerHTML`; sanitize or avoid it.
- In Nuxt, fetch with `useFetch`/`useAsyncData` so server and client don't fetch twice, and keep secrets in server-only runtime config (`runtimeConfig`, not its `public` part).
- Server routes (`server/api/`) authenticate and check ownership themselves, like any endpoint.

**Svelte and SvelteKit:**
- Load data in `+page.server.ts` / `+layout.server.ts` when it needs secrets or the database; universal `+page.ts` code also runs in the browser.
- Form actions and `+server.ts` endpoints are public entry points: check the session and ownership in each.
- Private env vars come from `$env/static/private` or `$env/dynamic/private`; anything in `$env/*/public` ships to the browser.
- `{@html}` is an XSS sink.

**Angular:**
- Use the built-in sanitization; `bypassSecurityTrust*` calls are security review items.
- Unsubscribe from observables (the `async` pipe or `takeUntilDestroyed`), or components leak.
- Prefer signals or `OnPush` change detection for large views; check the version's docs, since the recommended patterns moved quickly between releases.

**Server-rendered apps** (Django, Rails, Laravel, ASP.NET Core, Spring MVC, Go templates, PHP):
- Keep the template engine's auto-escaping on; every "raw" or "safe" filter (`|safe`, `raw`, `{!! !!}`, `Html.Raw`, `template.HTML`) is an XSS review item.
- CSRF protection on every state-changing form (the framework's middleware, not a hand-rolled token).
- Mass assignment: allow-list the fields a form may set (Django forms, Rails strong parameters, Laravel `$fillable`, DTOs in ASP.NET and Spring).
- N+1 queries hide in templates that touch relations in a loop: `select_related`/`prefetch_related`, `includes`, `with()`, `Include()`, fetch joins.
- htmx or similar partial-page updates are fine; each partial endpoint still checks auth and ownership.

**Plain static sites:** sections 1-8 and 11 still apply. Forms need a server or a form service with spam protection; never put an API key for a mail or database service in the page.

## 14. New CSS: what works where

Checked on 2026-12-19 at webstatus.dev, which gives each feature's support in Chrome, Firefox and Safari. This table ages: check the features a build relies on again there, or in MDN's compatibility table, when the build starts.

- **The visible state is the default.** A new feature only adds to a page that already works, inside `@supports`. A scroll reveal never sets `opacity: 0` outside its `@supports` block, or the words stay invisible where the feature is missing; and it is off under reduced motion.
- **"Newly available" means the last browser shipped it,** not that visitors updated. Firefox before 159 has no scroll-driven animations, and before 162 no cross-page view transitions or anchor positioning. iPhones on iOS 18 and older miss most of this list.

| Feature | Status | Without it |
|---|---|---|
| Scroll-driven animations (`animation-timeline`, `animation-range`) | Newly, 27 Oct 2026 (Firefox 159, Safari 26) | A still page, content visible |
| View transitions between pages (`@view-transition`) | Newly, 8 Dec 2026 (Firefox 162) | A plain page change |
| View transitions in one page (`document.startViewTransition`) | Newly, Oct 2025 | Make the change directly |
| Anchor positioning (`anchor-name`, `position-area`) | Newly, 8 Dec 2026 (Firefox 162) | A small script, or `position: absolute` in the parent, behind `@supports (anchor-name: --a)` |
| Popover (`popover`, `popovertarget`) | Newly, Jan 2025 (iOS 18.3) | Content that reads without it |
| `@starting-style`, `transition-behavior: allow-discrete` | Newly, Aug 2024 | It appears without animating |
| `interpolate-size`, `calc-size()` | Chrome only | Animate height with `grid-template-rows: 0fr` to `1fr`, or let it jump |
| Customizable select (`appearance: base-select`) | Chrome, Safari 27 | The normal select, which is fine: never hand-build a listbox for looks |
| `interestfor` | Chrome only | The same help on focus and tap |
| `field-sizing: content` | Newly, Jun 2026 | A fixed textarea |
| `text-box-trim` | Newly, Aug 2026 | Padding. It trims by Latin cap height: check Kurdish and Arabic letters aren't cut |
| `hidden="until-found"` | Not Safari | Don't hide essential text with it |
| `prefers-reduced-transparency` | Chrome only | Pair it with `prefers-contrast` |
| `light-dark()`, `color-mix()`, OKLCH, container size queries, `:has()`, nesting, `text-wrap: balance` | Widely available | Nothing needed |
| `text-wrap: pretty` | Not Firefox | Harmless; no layout relies on it |

- **A spring without a script:** a spring curve fits in one CSS `linear()` easing, widely available since June 2026.
