# The parts of a web page

Navigation, carousels, cards, dialogs, toasts, tooltips and the small parts every site reuses. Native HTML first; a library only where the platform has nothing. Forms, focus and the four states of a view are in `web.md`; checked on 2026-12-19 against NN/g, Baymard, the WAI-ARIA Authoring Practices (APG) and WCAG 2.2.

## Contents

1. Navigation
2. Carousels and sliders
3. Cards
4. Dialogs and popovers
5. Toasts and tooltips
6. The other parts, native first

## 1. Navigation

- **Show the links on desktop.** In NN/g's 2016 study (179 people), hidden navigation was used by 27% on desktop against 48% for visible links. With six links or fewer, put them in the top bar at 1440 px. Award sites that hide the menu on desktop trade findability for looks; say so when a client asks for it.
- **On phones a menu button is fine,** with the word "Menu" next to the icon or at least as its accessible name. NN/g (2025) finds most people now know the icon and still advises the label. Keep up to about four links visible if they fit; the rest go in the menu.
- **Site navigation is a disclosure, not `role="menu"`.** A button with `aria-expanded` and `aria-controls` opens a plain list of links (APG "disclosure navigation"). `role="menu"` promises arrow-key menus that screen-reader users then expect; keep it for app menus of commands.
- **Sub-menus:** open on click or tap, not on hover alone. A hover menu waits about 0.5 s before opening and before closing (NN/g's mega-menu guidance), and Esc closes it and returns focus to its button.
- **The current page:** one `aria-current="page"` per navigation, shown by more than colour (an underline, a weight).
- **Breadcrumbs** on a site three levels deep or more: `<nav aria-label="Breadcrumb">`, an ordered list, the last item not a link and marked `aria-current="page"`. They show the hierarchy, not the history.
- **A header that hides on scroll** comes back when focus moves into it, and never covers a focused control (`web.md` §2). No study measures whether hiding helps; keep it fixed unless screen height is short.
- **Kurdish and Arabic:** `dir="rtl"` mirrors the bar; the logo sits at the inline start (the right), breadcrumb separators point left.

## 2. Carousels and sliders

- **Most homepages don't need one.** Baymard (updated April 2025) finds most people never see past the first slides, even when they rotate. A static first screen with one message beats five rotating ones. A carousel earns its place for a set the visitor drives: product photos, a gallery, a row of related items.
- **No autoplay on phones, and on desktop only with a pause button.** Anything that moves by itself for more than 5 s next to other content needs pause, stop or hide (WCAG 2.2.2, Level A). Put the pause button first in the Tab order, stop on hover and on focus, and stop for good once someone uses the controls.
- **At most five frames,** each with a real heading, and the important one first.
- **Build it with `scroll-snap`, not a library:** a list with `overflow-x: auto; scroll-snap-type: x mandatory`, `scroll-snap-align: start` on each item, and real previous and next `<button>`s that call `scrollBy`. Swipe works by itself, nothing needs JavaScript to show, and it costs a few hundred bytes. Links in frames that are out of view leave the Tab order (`inert` on hidden frames). Chrome's CSS carousels (`::scroll-button()`, `::scroll-marker`, Chrome 135) are Chrome and Edge only in December 2026: use them inside `@supports` with the buttons as the fallback.
- **Right to left:** the first frame sits at the right, next points left, and swipe follows. In RTL `scrollLeft` counts down from 0 into negative numbers; scroll with `scrollBy({ left: dir * width })` where `dir` is -1 under `dir="rtl"`.
- **A range slider is the wrong input for an exact value.** Baymard found more than half of testers misread two-handle price sliders. Put number fields beside it (min and max), let it work without dragging, and accept Kurdish and Arabic digits in those fields (`../concerns/localization-and-rtl.md` §4).

## 3. Cards

- **Never wrap a whole card in one `<a>`:** a screen reader reads everything inside as the link's name, and buttons inside it become links inside a link (invalid HTML).
- **One link, stretched:** the card is `position: relative`; the link on its heading gets `::after { content: ""; position: absolute; inset: 0; }`. Other controls in the card (an Add button, a tag link) get `position: relative; z-index: 1` so they stay pressable. Show the focus ring on the card with `.card:focus-within`, and keep the text selectable.
- **A grid of cards:** each card has the same parts in the same order, and two Tab stops at most (the link and its one action).

## 4. Dialogs and popovers

- **A modal** is `<dialog>` opened with `.showModal()` (`web.md` §2): focus moves in, the page behind is inert, Esc closes. Give it a visible close button and a heading, and put `autofocus` on the first field or the safest button.
- **Light dismiss** (a click outside closes it): `closedby="any"` on the `<dialog>`, in Chrome and Edge 134, Firefox 141 and Safari 27.3 (December 2026). Older browsers need a click handler on the backdrop for the same thing; keep it until Safari 27.3 is common.
- **The page behind must not scroll:** `body:has(dialog[open]) { overflow: hidden; }`, and `overscroll-behavior: contain` on the dialog. Test it on a real phone: iOS has scrolled the page behind a modal in the past.
- **Closing returns focus** to the button that opened it without moving the page (`focus({ preventScroll: true })`, `web.md` §2).
- **Non-modal panels and menus:** the `popover` attribute with a `popovertarget` button. It gives the top layer, Esc and light dismiss, and leaves the page usable.
- **Confirm or undo:** for something that can be undone, act and offer Undo; ask first only when it can't be undone, and name the action on the button ("Delete 3 items").

## 5. Toasts and tooltips

- **A toast never takes focus.** Its text goes into a `role="status"` region that is on the page from the start (`web.md` §3); a region added together with its text is often not read.
- **Long enough to read and reach:** a toast with an action (Undo) stays at least 8 s, or until it is closed, and pauses while the pointer or focus is on it. No study gives a number; 8 s is a working rule built from WCAG 2.2.1 (time limits) and Adrian Roselli's toast research, which finds toasts are often missed. Anything people must not miss goes in a message on the page that stays.
- **Undo reachable by keyboard:** a shortcut, or the same action in a lasting place (the row's own Undo, a "Recently deleted" list).
- **Tooltips follow WCAG 1.4.13:** Esc hides them without moving the pointer, the pointer can move onto them, and they stay until moved away. They hold short text only, never links or buttons (that is a popover), and show on focus as well as hover. Never the `title` attribute: phones and keyboards never show it.
- **Right to left:** a toast comes in from the inline end, and its text is in the page's language (`lang` on the region).

## 6. The other parts, native first

| Part | Use | Common mistake |
|---|---|---|
| Accordion | `<details>` and `<summary>`; `<details name="faq">` opens one at a time (all three engines since September 2024). No JavaScript. | Headings turned into buttons by script, with no `aria-expanded` |
| Tabs | APG tabs: `role="tablist"`, `tab`, `tabpanel`, arrow keys between tabs. When the panels are long or people need several at once, use an accordion or headings | Tabs that are really page links: use links with `aria-current` |
| Select, dropdown | Native `<select>`. A styled one (`appearance: base-select`) only inside `@supports`: Chrome, Edge and Safari 27, not Firefox (December 2026) | A `div` dropdown without keyboard support |
| Search with suggestions | APG combobox: focus stays in the input, Down arrow moves through the list (`aria-activedescendant`), Esc closes, Enter picks | Suggestions only on hover, or announcing every keystroke |
| Pagination, long lists | Page links with real URLs, or a **Load more** button that keeps a URL for each page. NN/g (2022): infinite scroll hides the footer and loses the place on Back | Infinite scroll on a catalogue: no footer, no URL, Back starts again at the top |
| Date | A date someone knows (birthday, passport): three fields (day, month, year) with labels, as GOV.UK does. A date near today: `<input type="date">`, or a picker with the typed field kept | A calendar picker for a birth year, 40 taps back |
| File upload | A real `<input type="file">` behind a styled label, a drop zone as an extra, the limits shown before (types, size), progress, and a way to remove a file | A drop zone that a keyboard can't reach |
| Stepper, progress | Every step named, the current one marked (`aria-current="step"`), done steps marked by more than colour; Back keeps what was typed | A bar made of colour alone |
| Badges, avatars | Text with enough contrast; an avatar's image has the person's name as `alt`, or `alt=""` beside the name | A count in a badge with no text for screen readers |
