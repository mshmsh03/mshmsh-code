# Localization, right-to-left scripts, digits and time zones

Read this when the software has more than one language, any right-to-left script (Arabic, Kurdish Sorani, Persian, Hebrew, Urdu), users who type non-Latin digits, or users in more than one time zone. It's written with Kurdish and Arabic in mind because they exercise every rule; the rules hold for any language.

## Contents
1. Decide these first
2. Text and translations
3. Numbers, dates, currency and time zones
4. Digits typed by users
5. Search across spelling variants
6. Right-to-left on the web
7. Right-to-left in Flutter
8. Right-to-left in React Native and Expo
9. Right-to-left elsewhere: native apps, desktop, PDFs, printers, terminals, email
10. Testing

---

## 1. Decide these first

Agree these with the user (or their client) before the first screen, because each one touches every screen:
- **Languages and scripts** at launch and later, and which is the default.
- **Direction:** right-to-left only, left-to-right only, or both, switchable at runtime.
- **Digit style for display:** Western (0-9) or Arabic-Indic (٠-٩). Storage, APIs, exports and barcodes stay ASCII whatever is shown.
- **Currency and decimals:** for example IQD shown with 0 decimals (`../concerns/money-and-business-rules.md` §2).
- **Time zones:** where users are, and which zone reports use (for example `Asia/Baghdad`, UTC+3 with no daylight saving).
- **Calendars:** Gregorian only, or also Hijri or another calendar for display.
- **Where the locale lives:** a user setting, the URL (`/ckb/...`) for web pages, the device locale for apps. Never guess from the IP address.

## 2. Text and translations

- **UTF-8 everywhere:** source files, databases (`utf8mb4` in MySQL), HTTP headers, CSV exports, file names in uploads.
- **Externalize every user-facing string** into translation files from the first screen; retrofitting is a rewrite.
- **Whole sentences with placeholders,** never concatenated fragments: word order changes between languages. `t('items_in_cart', { count })`, not `count + ' ' + t('items')`.
- **Plurals through the library,** never `count === 1 ? a : b`: Arabic has six plural forms, and other languages have their own rules. Use ICU MessageFormat or the platform's plural support (`Intl.PluralRules`, Flutter's `intl` `plural`, Android plurals resources, iOS `.stringsdict` or String Catalogs, gettext `ngettext`).
- **Gender and grammatical agreement** may need select messages; ask a native speaker.
- **Keys describe meaning** (`checkout.pay_button`), not the English text, so fixing the English doesn't orphan translations.
- **Length changes:** translations can be 30-50% longer or much shorter. Layouts must grow, wrap or truncate gracefully; no fixed-width buttons.
- **Fonts must cover every letter** you need (Sorani adds ڕ ڵ ێ ۆ ە ڤ پ چ ژ گ to Arabic). Test with real sentences, never lorem ipsum; missing glyphs show as boxes or fall back to another font, which mixes shapes inside one word. Google's "Arabic" label does not mean a font can write Kurdish. Checked against the official Google Fonts files (October and November 2026):
  - **Cover every Sorani letter:** Noto Sans Arabic (the UI workhorse, with a condensed width), Noto Kufi Arabic (headings, heavy weights), Noto Naskh Arabic (reading, formal), IBM Plex Sans Arabic (UI, data, tills; pairs with IBM Plex Sans), Vazirmatn (UI text and headings), Mada (pairs with Source Sans 3), Beiruti, Fustat, Estedad, Zain (rounded; check the joins by eye), Kufam, Reem Kufi, Amiri, Scheherazade New, Lateef, Harmattan, Parastoo, Playpen Sans Arabic, Aref Ruqaa, Jomhuria and Katibeh (display only).
  - **Lack Kurdish letters (Arabic only):** Alexandria, Almarai, Cairo, Changa, El Messiri, Lalezar, Lemonada, Markazi Text and Rakkas (no ڕ ڵ ە ۆ ێ); Rubik; Baloo Bhaijaan 2; Alyamama (no ە); Readex Pro and Tajawal (not even پ چ ژ ک گ ی).
  - Fonts get updated, so check the files you actually ship: list the characters the product uses and test them against the font with fontTools, or render `بەخێربێن بۆ چێشتخانەکەمان · ڕۆژ · گوڵ · ڤیدیۆ · پارە · ھ` and look.
- **Arabic script needs room:** larger line height (around 1.6-1.8 on the web), often one size step bigger than Latin, no letter-spacing (it breaks letter joining), no uppercase emphasis (there is no case).
- **A glossary** with one term per concept and its label in each language keeps translations consistent across screens (`../build/planning.md` §6).
- **Machine translation** is a draft; a native speaker reviews anything customers see, especially legal, money and error texts.

## 3. Numbers, dates, currency and time zones

- **Format with the platform's locale APIs,** never by hand: `Intl.NumberFormat` / `Intl.DateTimeFormat` in JS, `intl` in Dart, `NumberFormat`/`DateTimeFormatter` with a `Locale` in Java/Kotlin, `CultureInfo` in .NET, Babel or `locale`-aware libraries in Python, `NumberFormatter`/`IntlDateFormatter` in PHP.
- **Pass an explicit locale fallback list and options,** so server and client output match: for example `['ckb', 'ar-IQ']`, `numberingSystem: 'latn'` or `'arab'` as agreed, and `timeZone: 'Asia/Baghdad'`. `ar-IQ` and `ckb` default to Arabic-Indic digits in JS, plain `ar` to Western digits; check what your runtime does.
- **The locale code for Sorani is `ckb`.** It has Kurdish month names (December is «کانونی یەکەم» on Node 24) and Arabic-Indic digits. `ku` is Kurmanji in Latin letters: the wrong language and script for a Sorani app. One exception: hreflang links take ISO 639-1 codes only, so there the Sorani page is `ku` (`../build/shipping.md` §7).
- **Locale data varies by runtime.** Small or old runtimes (Hermes on low-end Android, embedded ICU builds, minimal Docker images) may lack `ckb` data and silently fall back. Check real output on the target device or server.
- **Kurdish digits in columns:** Arabic-Indic digits (٠-٩) are proportional by default in Vazirmatn, Estedad, IBM Plex Sans Arabic and Zain (measured December 2026), so prices don't line up. `font-variant-numeric: tabular-nums` fixes Vazirmatn and Estedad. IBM Plex Sans Arabic and Zain have no tabular form for them, so their tables need another face for the numbers. Noto Sans Arabic, Noto Naskh Arabic, Noto Kufi Arabic, Amiri and Mada already give every digit one width.
- **Create formatters once** (module level or cached), not inside loops or render functions.
- **Time:**
  - Store instants in UTC, written by the server (`timestamptz` in Postgres); convert to the user's zone only for display.
  - A date-only value (a birthday, a due date, a business day) is not a timestamp: store it as a date, or it shifts by a day across zones.
  - Use IANA zone names (`Asia/Baghdad`), never fixed offsets, so daylight-saving rules elsewhere stay right.
  - Group reports by the business's local day, computed in the database or with a time-zone-aware library, not by the UTC date.
  - Never parse ambiguous strings (`03/04/2026`); exchange ISO 8601.
  - A future appointment ("12 March at 09:00 in Erbil") is stored as its local date and time plus the IANA zone, and turned into an instant when needed: zone rules can change before the day comes. UTC is for what already happened.
  - JavaScript's `Temporal` isn't in Safari or Node yet (December 2026): use `Date` with `Intl`, or a library, unless you load a polyfill.
- **Sorting names** uses a locale-aware collator (`Intl.Collator(locale)`, ICU collation in the database), not code-point order.
  - Test Kurdish order instead of trusting it. Measured on Node 24 (2026-12-19): `new Intl.Collator('ckb')` silently becomes `en-US`, and with `ku`, `ar` or `fa` the 33 Sorani letters came out right except ڕ, which landed after ز instead of after ر. Plain `.sort()` puts پ چ ژ ڤ ک گ ڵ ۆ ی ێ ە after و. Sort with a small table of Sorani letter ranks, and test it on all 33 letters.
  - Count and cut text by what people see as letters, with `Intl.Segmenter` (every current browser since 2024), not `.length` or `slice`, which split an emoji or a letter from its mark.

## 4. Digits typed by users

- Keyboards for Arabic, Kurdish and Persian type Eastern Arabic digits (U+0660-0669, ٠-٩) or Persian digits (U+06F0-06F9, ۰-۹). Most parsers reject them: `Number('١٢٣')` is `NaN` in JS, `int.tryParse('١٢٣')` is null in Dart, `int('١٢٣')` works in Python but `float('١٢٫٥')` with an Arabic decimal separator does not.
- **Normalize to ASCII at the input boundary,** before parsing, validating or storing: map both digit ranges to 0-9, the Arabic decimal separator (٫, U+066B) to `.`, and drop thousands separators (٬, U+066C, and `,`).
- On the web, `type="number"` can reject these digits: use `type="text" inputmode="decimal"` (or `numeric`) and validate after normalizing.
- Phone numbers, barcodes and codes are ASCII in storage and APIs.
- Put this in one shared function with tests, and use it in every numeric input, search box and import path.

## 5. Search across spelling variants

- Arabic keyboards type ي and ك; Kurdish text uses ی and ک. Normalize both the stored text and the query: ك→ک, ي and ى→ی; handle ة/ه according to the client's spelling; strip diacritics (harakat) and tatweel (ـ).
- Store the normalized form in its own column (`search_key`) and index it; compare the normalized query with it.
- On the web, `Intl.Collator(locale, { sensitivity: 'base' })` helps for in-memory filtering.
- Full-text search engines need an analyzer configured for the language; test with real product or customer names.

## 6. Right-to-left on the web

- **Server-render** `<html lang="ckb" dir="rtl">` (`ar` for Arabic) into the HTML itself. Setting `dir` after hydration flashes and shifts the layout. Tag passages in another language with their own `lang` so screen readers switch voice.
- **Logical CSS only:**
  - `margin-inline-start/end`, `padding-inline-*`, `inset-inline-start/end`, `border-inline-*` and `text-align: start/end`.
  - In Tailwind: `ms-/me-/ps-/pe-/start-/end-`, `rounded-s/e` and the `rtl:` variant, never `ml-/mr-/pl-/pr-/left-/right-`.
  - Prefer `gap` to `space-x-*`.
- **Don't add `flex-row-reverse` "for RTL".** Flex and grid already follow `dir`, so it flips twice.
- **Things that don't flip on their own:**
  - `translateX`, keyframes, `background-position` and shadow x-offsets.
  - JS `scrollLeft`, which behaves differently in RTL.
  - Carousels: pass the library's RTL option.
  - **What mirrors** (Apple's HIG): back and next, chevrons and arrows, progress bars, sliders and step indicators (they fill from the right), and icons that show text direction. In RTL, back points right and next points left.
  - Draw the left-to-right icon (back pointing left) and mirror it once for RTL with `rtl:-scale-x-100` or `:dir(rtl)`. Never mirror an icon already drawn for RTL: a test build drew its back arrow pointing right and then mirrored it, so on the Sorani page it pointed left, toward "next".
  - **What doesn't:** logos, checkmarks, clocks, media controls (play, rewind, fast forward), icons of real objects, photographs and illustrations, and the digits of a number, a phone or a card.
  - **Charts:** a value axis keeps its direction. Which way time runs is the client's decision (many Arabic dashboards run it right to left); labels, legend and tooltips follow the text direction either way.
  - Slide-in animations: invert the offset under `:dir(rtl)`.
- **Mixed direction:**
  - `dir="ltr"` on tel, email, URL and code inputs, and on displayed phone numbers.
  - `<bdi>` or `dir="auto"` around user names and other user-generated text.
  - `dir="auto"` on text inputs and textareas, so a Latin email and a Sorani address each type the right way, and `dirname` on the form to send each field's direction to the server.
  - A paragraph of three lines or more aligns by its own language: an English paragraph on a Sorani page stays left-aligned. Shorter blocks follow the page.
  - The page's direction comes from `dir` on `<html>`, never from CSS alone (`direction: rtl`), as the W3C advises.
  - Sorani next to uppercase Latin looks smaller at the same size: set the Arabic script about 2 pt larger (Apple's HIG).
  - How much larger depends on the Kurdish face far more than on the Latin one (measured on 2026-12-19, five Kurdish faces against six Latin ones): Noto Kufi Arabic needs about 1.0x, IBM Plex Sans Arabic 1.07 to 1.14x, Noto Sans Arabic 1.14 to 1.21x, Vazirmatn 1.18 to 1.25x and Noto Naskh Arabic 1.21 to 1.29x. Those are starting points between two pulls: the letter bodies (و ه م ص) need up to 1.55x to reach the Latin x-height, while the tall letters (ا ل ک) already reach the Latin capitals at the same size. Decide on the rendered page. Set it once with `size-adjust` on the Kurdish `@font-face`, scoped by its `unicode-range`, so every mixed line gets it; every current browser applies it (Safari since Safari 17).
  - Unicode isolates (U+2066-2069) in strings built in code.
  - **Never leave Arabic-script text at `line-height: normal`.** It takes the font's own tall line, 2.11 em in Noto Sans Arabic and 1.90 em in Noto Kufi Arabic (measured December 2026), so buttons and table rows come out taller than the Latin ones. Set a unitless line height: about 1.6 for compact families (Mada, IBM Plex Sans Arabic, Estedad), 1.8 to 2.0 for Noto and Amiri where marks stack. Check it on the rendered page.
- **Font subsetting:** one `@font-face` per script with `unicode-range`. Arabic needs at least U+0600-06FF, U+0750-077F, U+FB50-FDFF and U+FE70-FEFF. A Latin-only `unicode-range` copied from a tutorial sends Kurdish text to a fallback font.
- **Locale in the URL** (`/ckb/...`) so shared links and caches carry it. Detect the language from `Accept-Language` / `navigator.languages`, never the IP. Mark brand names with `translate="no"`.
- **Keyboard shortcuts:** with a Kurdish or Arabic layout active, `e.key` is an Arabic letter. Match on `e.code`.

## 7. Right-to-left in Flutter

**Flutter has no built-in Kurdish (`ckb`) localizations.** `kMaterialSupportedLanguages` has no `ckb` or `ku`. With `Locale('ckb')`, Material and Cupertino widgets get no localizations and the app renders **left-to-right** (the log warns "locale ckb is not supported by all of its localization delegates").
- Fix it with fallback delegates whose `isSupported` accepts `ckb` and whose `load` returns the Arabic localizations (`GlobalMaterialLocalizations.delegate.load(const Locale('ar'))`). Do the same for Cupertino, and for Widgets, which supplies the direction.
- Supply Sorani month and day names yourself if `intl` lacks them.
- Re-check after Flutter upgrades.

**Never wrap the app in `Directionality(textDirection: TextDirection.ltr)`** to fix one layout. Fix the layout.

**Directional widgets everywhere** (grep for the physical ones):

| Use | Not |
|---|---|
| `EdgeInsetsDirectional` | `EdgeInsets.only(left:/right:)`, `fromLTRB` |
| `AlignmentDirectional` | `Alignment.centerLeft` etc. |
| `PositionedDirectional` | `Positioned(left:/right:)` |
| `BorderRadiusDirectional` | `BorderRadius.only(topLeft:...)` |
| `TextAlign.start` / `.end` | `TextAlign.left` / `.right` |

- Mirror back arrows and chevrons; leave logos, media controls and checkmarks unmirrored.
- Bundle one font that covers every letter you need and set it in `ThemeData.fontFamily`; verify with a real Kurdish sentence.
- Arabic script clips in fixed-height boxes: test at 1.3x text scale.
- Phone numbers, barcodes, SKUs and amounts with units ("25,000 د.ع") inside RTL text go in an LTR island: Unicode isolates or a `Directionality(textDirection: TextDirection.ltr)` subtree. Phone and barcode inputs use `TextField(textDirection: TextDirection.ltr)`.

## 8. Right-to-left in React Native and Expo

- Recent Expo SDKs support RTL through `expo-localization`'s config (`supportsRTL`, `forcesRTL`).
- `I18nManager.forceRTL()` takes effect on the next start, so reload after it (`Updates.reloadAsync()` in Expo).
- Use `marginStart/End`, `paddingStart/End` and `start/end`, never `marginLeft` etc.
- Walk every screen with RTL forced on.
- Hermes relies on the device's locale data: check `Intl` output for your locales on a real low-end Android.

## 9. Right-to-left elsewhere

- **Native Android:** `android:supportsRtl="true"`, `start`/`end` attributes instead of `left`/`right`, `layoutDirection`-aware drawables; in Compose, `Arrangement.Start` and `PaddingValues(start = …)`.
- **Native iOS:** leading/trailing constraints, not left/right; SwiftUI follows the environment's `layoutDirection`; mirror directional images with `imageFlippedForRightToLeftLayoutDirection`.
- **Desktop:** WPF `FlowDirection="RightToLeft"`, WinForms `RightToLeft` plus `RightToLeftLayout`, Qt `setLayoutDirection`, and the web rules above for Electron and Tauri.
- **PDFs and documents:** embed a font with Arabic-script glyphs and use a library that shapes text (joins letters) and supports RTL; the built-in PDF fonts have no Arabic glyphs. Check the output with real text, because unshaped Arabic shows as separate, reversed letters.
- **Thermal receipt printers:** their code pages can't shape Arabic script or show Sorani letters; print an image of the receipt (`offline-first-and-sync.md` §7).
- **Terminals and CLIs:** most terminals don't shape or reorder Arabic script correctly. Keep CLI output in a Latin-script language, or write RTL output to files (HTML, PDF) instead.
- **Email:** `dir="rtl"` and `lang` on the root element of HTML emails; many clients ignore CSS logical properties, so test in the main clients.

## 10. Testing

- **Pseudo-localization or a long-string locale** catches hard-coded strings and layouts that can't grow.
- **Walk every screen in each direction** with real text in each language, including empty, short, average and very long strings.
- **Automated tests** run under RTL too: widget and golden tests under `Directionality(textDirection: TextDirection.rtl)` with real fonts loaded (unregistered fonts render as boxes); Playwright or Cypress with `dir="rtl"` and screenshots.
- **Unit tests** for the digit normalizer, search normalizer, formatters (per locale) and date grouping across midnight in the business's zone.
- **A native speaker** checks the shipped text, digit style and date formats before launch.
