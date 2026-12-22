# Web scenes: a moving first screen and sections that change as you scroll

Read this when the client asks for the feel of award-winning sites: they say "Awwwards", "immersive" or "like an agency site", or they show you one. It adds scenes to a page that already follows `web.md` and `../concerns/visual-design-and-ux-writing.md`. On every other page the limit of one planned moment still holds.

The working code is in `assets/scenes/` in this skill: `scenes.js` and `scenes.css`, plain JS and CSS with no library, and `world.js` for a 3D model (§12). Copy them into the project instead of retyping them.

## Contents
1. What the client is asking for
2. Choose the scene from the subject
3. The two files
4. Scenes and `--p`
5. The moves
6. The field
7. The client's video
8. A line that draws
9. The floor under every scene
10. Check it
11. What the files leave out
12. One 3D piece

## 1. What the client is asking for

- **What a careful page lacks is the scene.** 78 Awwwards winners were opened and measured in December 2026. 69 had video or a canvas, and on 57 it covered close to half of the first screen or more. A careful page of type alone has their type and lacks the scene.
- **A scene is one of two things:** something moving behind or beside the type on the first screen, or a section whose content changes with the scroll.
- **What the scrolling winners do.** 32 of the 78 were a single screen, a 3D world you move through. The other 46 scroll like a page. Of those 46:

  | They do this | How many | Here |
  |---|---|---|
  | Clip a picture or panel with `clip-path` | 41 | reveals, §5 |
  | Pin a section while its content changes | 35 | §4 |
  | Change the page's ground on the way down | 31 | grounds and stacks, §5 |
  | Run a row wider than the screen | 29 (14 inside a pinned section) | track, §5 |
  | Loop something without end | 26 | band, §5, which moves with the scroll instead |
  | Set their biggest type a tenth of the screen wide or more | 21 | fitted type, §5 |

- **They are long and full of pictures:** a median of 18 screens and 41 images on those 46. Length comes from content the client has, never from filler.
- **It costs:** more to build and check, more battery on phones. Usability was the jury's lowest score on 85 of 100 winners. Only 37 of the 78 had any reduced-motion rule and 11 had a skip link, so the floor in §9 is where this page beats them.

## 2. Choose the scene from the subject

- **Whose call:** the feel is the client's ask, so scenes are in scope. Which scene is a choice with nameable options (Decisions, in SKILL.md). When someone can answer, offer two or three scene ideas with their cost, plus "Type only", and build the pick. When nobody can answer, or they asked not to be asked again, build the one you'd recommend, say in a line what it stands for, and say that deleting the `<canvas>` or the `data-scene` attributes turns it off.
- **Where a scene comes from, best first:**
  1. The client's own film or photos (§7), or a 3D model of something they make (§12). Ask for them before drawing anything. Never use stock film of someone else's place, or a stock model, as theirs.
  2. Something drawn in code from what the business does with its hands: heat rising off a bakery's oven, water sheeting down glass for a car wash, the weave for a carpet shop (§6), a delivery route or a product's outline (§8).
  3. The type itself (§5), when neither fits.
- **Say what it stands for.** "The field is the heat off the oven" is a scene. A gradient, blob, particle cloud or grid that would fit any business is the generated look, and fails.
- **Only what you were given.** A drawn chart, map or number uses the client's real figures. Invent none.
- **Pick each move from what the client gave you:**

  | The client gave you | Move | Where |
  |---|---|---|
  | A film | The video as the scene, full or opening from a card | §7, reveals in §5 |
  | A 3D model of a piece they make or sell | The piece carried from spot to spot | §12 |
  | Four or more photos of things they sell or made | A sideways track | §5 |
  | One to three strong photos | Frames that drift, uncovered by a wipe or an iris | §5 |
  | A process, a history, chapters | A stack, or one at a time | §5 |
  | A short list of words (ingredients, services, cities) | A band | §5 |
  | One strong sentence | Text that fills in | §5 |
  | A name | The fitted wordmark that closes the page | §5 |
  | Words only | The field and the type moves | §6, §5 |

- **Three to six scenes on a page,** with an ordinary section between two pinned ones, and no two neighbours using the same move. A move the content doesn't call for stays out: two pages built from these files should not look alike.
- **Pictures run large:** the full screen, a frame at least a third of the screen wide, or a track. A row of small thumbnails in cards is the generated look.

## 3. The two files

Load `scenes.css` before the page's own stylesheet, and these two lines in the head:

```html
<script>document.documentElement.classList.add("scenes")</script>
<script src="scenes.js" defer onerror="document.documentElement.classList.remove('scenes')"></script>
```

- `scenes.css` pins and hides nothing without the class `scenes` on `<html>`. The first line sets it before anything is drawn. Without that line the page is drawn flat, then jumps when the script arrives: on a slow phone the three test pages had a layout shift of 0.66 to 0.93 (over 0.25 is poor), and 0 with it. If the script fails or is blocked, `onerror` takes the class off and the page reads in full.
- Give the first step of a scene `class="is-on"` in the HTML, so it shows before the script arrives.
- It writes each scene's progress into the CSS variable `--p`, splits `data-fill` text into words, turns steps on one at a time, measures tracks, stacks and fitted type, names the ground, draws the field, and plays or pauses the video.
- Nothing transitions in the two frames while it takes over the page, so a section never fades from its still look into its scene.
- When a control gets keyboard focus inside a step, a track or a covered stack panel, it scrolls the page so the control is on screen and uncovered.
- Under `prefers-reduced-motion: reduce` it pins nothing, shows every step, turns a track into a row you swipe, clips and moves nothing, draws one still frame of the field and leaves the video paused.
- On a screen under 28rem tall (a phone on its side, a laptop zoomed to 200%) a pinned stage would cut off its own content, so the page is laid out the same flat way. The field and the video still move there.
- The page's own CSS for stills uses the same condition: `@media (prefers-reduced-motion: reduce), (max-height: 28rem)`.
- Every part is switched on by an attribute. A page uses the ones its content calls for and ignores the rest.
- **A plain reveal or a reading bar needs neither file:** CSS `animation-timeline: view()` (or `scroll()` for a reading bar) inside `@supports`, with the visible state as the default (`web.md` §14). Firefox has it from 159 (October 2026); older browsers show the still page. The files are for pinned scenes with steps.
- **A page that swaps its content by script** (a router, a curtain between pages, Barba, Swup) restarts the scenes on every swap, Back and Forward included: `scenes.stop()` before the old content goes, `scenes.start()` once the new content is in. Without it the new page's scenes never move, and the old page's listeners stay behind. `start()` takes over only the new page's scenes, so the router's own curtain keeps its transition. A video the visitor stopped stays stopped, and the field carries on from where it was. `world.js` (§12) has the same pair, `world.stop()` and `world.start()`.

  ```js
  // Barba: before the old page leaves, and after the new one is in.
  barba.hooks.beforeLeave(() => { scenes.stop(); window.world?.stop(); });
  barba.hooks.after(() => { scenes.start(); window.world?.start(); });
  // The browser's own page swap: document.startViewTransition(() => { scenes.stop(); swap(); scenes.start(); });
  ```

## 4. Scenes and `--p`

```html
<section data-scene style="--len: 2">
  <div class="stage">the content that stays on screen</div>
</section>
```

- **`data-scene`:** the section is (1 + `--len`) screens tall and its `.stage` stays pinned for `--len` screens. `--p` runs from 0 to 1 over that distance.
- **`data-scene="arrive"`:** nothing is pinned. `--p` runs from 0 to 1 while the section rises from the bottom edge of the screen to the top. A section too near the end of the page to rise that far reaches 1 when the page ends.
- **`data-scene="cross"`:** nothing is pinned. `--p` runs from 0 to 1 over the whole pass, from the moment the element enters at the bottom to the moment it leaves at the top. Use it on a band, a frame or anything that should keep moving for as long as it is on screen.
- **`--p` is inherited,** so anything inside a scene can use it, and a scene inside a scene gets its own.
- **`data-rest`:** the progress at which the scene is a finished picture. Reduced motion and a missing script show that picture. The default is 1 (0.5 for a crossing scene); an opening scene that fades as it leaves needs `data-rest="0"`.
- **Write the movement in CSS from `--p`,** with `calc()`, on `transform` and `opacity` only: `transform: translateY(calc(var(--p) * -9vh))`, `opacity: calc(1 - var(--p) * 1.6)`.
- **Lengths:** half a screen to one screen for an opening scene, one to three for the others.
- **Keep the headline on screen for as long as its section is.** Move it or scale it, and fade only the smaller things. A headline faded to nothing leaves an empty screen, and `scripts/ui-check.mjs` then reports that the page has no h1.
- **A fixed bar sits over everything that scrolls under it.** Keep only a solid button fixed, or give the bar its own ground. A see-through bar with a name in it lands on top of the big type.
- **One of each button on a screen, and Tab reaches it where it is first seen.** A button that follows the page is `position: fixed`, placed in the HTML right after the opening's words. Give the closing section no second copy. If the client wants one there, hide the fixed one while the closing section is on screen at all. `visibility: hidden` also takes it out of the Tab order:

  ```js
  const follow = document.querySelector('.follow'), closing = document.querySelector('.closing');
  new IntersectionObserver(([entry]) => { follow.style.visibility = entry.isIntersecting ? 'hidden' : ''; }).observe(closing);
  ```

  A ground's name (§5) changes too late for this: on a tall screen the closing section is in view well before it holds the middle.
- **`position: sticky` stops working** inside any ancestor with `overflow: hidden`, `auto` or `scroll`. Use `overflow: clip` on ancestors.
- **Never take over the scroll:** no wheel handlers, no snapping, no forced scroll position. The visitor scrolls; the scene follows.
- **Content stays real text, in reading order.** Don't remove content with `display: none` as the scene moves.

## 5. The moves

Each move below is in the two files. The page adds the attribute and its own look.

**Text that fills in as you scroll.** Put `data-fill` on a paragraph of plain text inside a scene. `scenes.js` splits it into words and `scenes.css` lights them in turn from the scene's `--p`.

```html
<section data-scene style="--len: 1.5">
  <div class="stage"><p data-fill>Bread baked every morning on the corner.</p></div>
</section>
```

- In an arriving scene set `--fill-by: .7` on the paragraph, so the last word is lit before the section reaches the top.
- It splits by words, never by letters: letter spans break the joins in Kurdish and Arabic.
- Fill only words the client gave you. A scene is no reason to write filler.

**One at a time.** Products, steps or chapters take turns in the same place while the section is pinned. `scenes.js` gives the current one the class `is-on` and sends a `step` event on the section (`event.detail` is its index, for a "2 of 3" counter).

```html
<section data-scene style="--len: 2.4">
  <div class="stage">
    <h2>Three breads</h2>
    <ol data-steps>
      <li data-step class="is-on"><h3 class="name"><span>Samoon</span></h3><p class="rest">500 IQD</p></li>
      <li data-step><h3 class="name"><span>Naan</span></h3><p class="rest">750 IQD</p></li>
    </ol>
  </div>
</section>
```

```css
.scenes [data-step] .name { overflow: clip; padding-bottom: .16em; margin-bottom: -.16em; }
.scenes [data-step] .name span { display: block; transform: translateY(150%); transition: transform .7s cubic-bezier(.19, 1, .22, 1); }
.scenes [data-step] .rest { opacity: 0; transition: opacity .3s; }
.scenes [data-step].is-on .name span { transform: none; }
.scenes [data-step].is-on .rest { opacity: 1; transition-delay: .18s; }
@media (prefers-reduced-motion: reduce) { .scenes [data-step] * { transition: none; } }
```

Move a masked line by 150%, not 100%: tall letters reach past their line box and peek out at 100%. The padding and negative margin on the mask keep it from cutting the tails of g, j and p.

**Arrive and grow.** A closing line or the name at full width grows as it comes up the screen.

```css
[data-scene="arrive"] .big { transform-origin: left center; transform: scale(calc(.8 + .2 * var(--p))); }
```

**A sideways track.** A row of things too wide for the screen slides across while its section is pinned.

```html
<section data-scene style="--len: 2">
  <div class="stage">
    <h2>Five carpets</h2>
    <ul data-track>
      <li><img src="red.jpg" alt="" width="800" height="1000"><h3>Diamond, red</h3><a href="#ask">Ask about it</a></li>
      ...
    </ul>
  </div>
</section>
```

```css
.stage { display: grid; grid-template-columns: minmax(0, 1fr); align-content: center; }
[data-track] { gap: 2rem; padding-inline: var(--page-pad); }
[data-track] > li { flex: 0 0 auto; width: min(70vw, 26rem); }
[data-track] img { width: 100%; height: auto; aspect-ratio: 4 / 5; object-fit: cover; }
```

- `scenes.js` measures how far the row must slide for its last item to reach the end, in left-to-right and right-to-left pages.
- Give each item a set width, and put the side padding on the track, not the stage.
- Pictures in the track can keep `loading="lazy"`. `scenes.js` fetches them once the scene is a screen away, before they slide in.
- A grid around the track needs `minmax(0, 1fr)`. With a plain `1fr` the row pushes the whole page wider.
- `--len` is about the row's width in screens. A row three screens wide takes `--len: 2` to `3`.
- Without the script, and under reduced motion, it is a row you swipe.

**A stack.** Panels that each fill the screen. Each one sticks and the next slides over it.

```html
<section data-stack aria-label="How a carpet is made">
  <div class="panel">First the wool is washed and spun.</div>
  <div class="panel">Then it is dyed with roots and leaves.</div>
  <div class="panel">Then it is knotted, row by row.</div>
</section>
```

- Every panel has its own solid background and text colour, checked as a pair. A see-through panel shows the one under it.
- Panels sit directly under one another, with no gap or margin between them.
- A panel that is taller than the screen sticks only once its last line is in view, so nothing in it is cut off.
- A stack is not a scene and has no `--p`. Put a scene inside a panel when something in it should move.

**A band.** One line of large type, wider than the screen, that slides sideways while it crosses the screen.

```html
<div data-scene="cross" data-band>
  <p>Wool, madder, indigo, walnut. <span aria-hidden="true">Wool, madder, indigo, walnut.</span></p>
</div>
```

- `data-band="back"` slides the other way. `--travel` is how far (30vw by default).
- Repeat the words until the line is at least a screen and a half wide, and hide the repeats from screen readers.
- The words are the client's: what they make, where they work, what they use.
- It moves only when the page moves, so it needs no pause button. A line that loops by itself does (`web.md` §5).

**Reveals.** A picture, a video or a panel is uncovered as the scene moves. Each is a `clip-path`, so nothing around it shifts.

```html
<figure data-scene="arrive" data-reveal="wipe"><img src="loom.jpg" alt="A carpet on the loom" width="1600" height="2000"></figure>
```

- `wipe` uncovers it from its bottom edge and `iris` from its centre, both as it comes up the screen.
- `open` is for the first screen or any pinned scene: the picture or video fills the stage, starts as a card and opens to the whole screen as the visitor scrolls. `--inset` is how far in the card starts (14% by default) and `--round` its corners.

```html
<section data-scene data-rest="0" style="--len: 1">
  <div class="stage">
    <figure data-reveal="open" style="--inset: 16%; --round: 14px"><img src="shop.jpg" alt="" width="2400" height="1500"></figure>
    <h1>Kani Carpets</h1>
  </div>
</section>
```

```css
.stage figure { position: absolute; inset: 0; }
.stage img { width: 100%; height: 100%; object-fit: cover; }
.stage h1 { position: relative; }
```

**Frames and lift.** Two ways to give a page depth.

```html
<figure data-scene="cross" data-frame><img src="dye.jpg" alt="Wool in a dye bath" width="1600" height="2000"></figure>
<div data-scene="cross"><img data-lift src="label.png" alt="" width="400" height="400"></div>
```

- **A frame:** the picture is a little larger than its frame and drifts inside it while the frame crosses the screen. Give the frame an `aspect-ratio` and the picture `width: 100%; height: 100%; object-fit: cover`.
- **Lift:** something inside a crossing scene moves up faster than the page, so it passes over what is behind it, like a label over a headline. `--lift` is how far it travels (-16vh by default). Put it on something inside the scene, never on the scene itself.

**Grounds.** The page changes its ground when a section arrives.

```html
<section data-ground="night"> ... </section>
```

```css
html { --ground: #F3EBDD; --text: #16120F; }
html[data-on-ground="night"] { --ground: #16120F; --text: #F3EBDD; }
body { background: var(--ground); color: var(--text); transition: background-color .7s, color .7s; }
@media (prefers-reduced-motion: reduce) { body { transition: none; } }
```

- While a section with `data-ground` holds the middle of the screen, `scenes.js` puts its name in `data-on-ground` on `<html>`. The page's CSS gives each name its colours.
- A ground is a pair: check the text, the accent and the focus ring against it.
- Sections on a named ground have no background of their own.
- Two or three grounds from the palette already chosen, not a new colour per section.
- The field (§6) belongs to the first ground and steps aside while another is named.

**Fitted type.** A name or a short line sized to run the full width of the page, at every screen size.

```html
<p class="wordmark" data-fit aria-hidden="true">Kani Carpets</p>
```

- `scenes.js` sets the size, measuring up to three times, so a font with an optical-size axis fits too. The size in the page's CSS is what shows without the script, so still write it with `clamp()`.
- For a name or up to about four words. One on a page, usually the last thing on it.
- When it repeats a name the page has already said, hide it from screen readers as above.
- Its size comes from the width, so it doesn't follow zoom (WCAG 1.4.4). Use it for words the page also says in ordinary text, hidden from screen readers; `ui-check` skips text hidden that way.
- Give it `line-height: .8` to `.9` and room below for the tails of g, j and p.

**Type at scene size.** On 75 winners whose biggest type could be read, it was regular or medium weight on 43 and bold or heavier on 25, with a median line height of 0.96. Set type above a tenth of the screen's width at 400 or 500 with `line-height: .9` to `1`, and go heavier only when the look the client picked is a heavy one. Load the display cut (`web.md` §8, the font's axes): a text cut blown up to 200 px comes out blunt at any weight.

**The load moment** is a CSS animation, not a class added by a script, so a failed script can't leave the headline hidden:

```css
.line { display: block; overflow: clip; padding-bottom: .12em; margin-bottom: -.12em; }
.line > span { display: block; animation: rise 1s cubic-bezier(.19, 1, .22, 1) both; }
@keyframes rise { from { transform: translateY(125%); } }
@media (prefers-reduced-motion: reduce) { .line > span { animation: none; } }
```

## 6. The field

One slow, soft field of colour for the whole page, drawn in WebGL behind the content.

```html
<body>
  <canvas data-field data-drift="0,1" aria-hidden="true" style="--field-ground: #101418; --field-a: #e9b44c; --field-b: #f2efe8"></canvas>
  ...
  <section data-field-amount="1" data-field-origin="0.8,0">
```

- **Colours** come from the page's palette: `--field-ground` is the page background, `--field-a` the accent, `--field-b` a highlight. Six-digit hex.
- **`data-drift="x,y"`** is the way it moves, with y up: `0,1` rises like heat or steam, `0,-1` falls like water, `1,0` blows sideways. Bigger numbers move faster.
- **Each section tunes it** while it holds the middle of the screen. `data-field-amount` (0 to 1) is how much of it shows. `data-field-origin="x,y"` (0 to 1, y up) is where it is densest. The field glides between sections' settings, and stops drawing where the amount is 0.
- **Behind small text keep the amount at 0.3 or less,** and check the text's contrast against the brightest the field gets there.
- **Make it theirs** with the direction, the origin and the palette. For a different shape (bands, ripples, a weave), change the `body` and `reach` lines in the shader inside `scenes.js`, and keep it to three `fbm` calls.
- **What it costs is already capped:** half resolution, about 30 frames a second, one WebGL context, nothing drawn while the tab is hidden. Without WebGL the canvas stays empty and the page background shows.

## 7. The client's video

```html
<section data-scene data-rest="0" style="--len: .5">
  <div class="stage">
    <video data-scene-video muted loop playsinline preload="metadata" poster="poster.jpg" aria-hidden="true" tabindex="-1">
      <source src="hero.mp4" type="video/mp4">
    </video>
    <h1>The workshop at seven in the morning</h1>
    <button type="button" data-video-toggle>Pause video</button>
  </div>
</section>
```

- `scenes.js` plays it only while it is on screen and the tab is open, starts it paused under reduced motion, and wires the button. A loop longer than 5 seconds needs that button (`web.md` §5).
- **The poster is required:** it is the first paint, the reduced-motion still and the fallback.
- **Keep the file small:** a loop of 6 to 12 seconds, no sound track, 1080p at most. `ffmpeg -i in.mov -an -vf scale=1920:-2 -c:v libx264 -crf 26 -pix_fmt yuv420p -movflags +faststart hero.mp4`
- **Text over film needs a scrim:** a gradient on the stage's `::after`, between the video and the text. Check contrast on the brightest frame.

## 8. A line that draws

A route, an outline or a signature that draws itself as the section scrolls. Draw only shapes you can draw well: lines, curves, outlines traced from something real.

```html
<svg viewBox="0 0 1000 300" aria-hidden="true"><path pathLength="1" d="M10 250 C 200 250, 300 60, 520 60 S 800 220, 990 40"/></svg>
```

```css
path { fill: none; stroke: currentColor; stroke-width: 3; stroke-linecap: round; stroke-dasharray: 1; stroke-dashoffset: calc(1 - var(--p)); }
```

## 9. The floor under every scene

- The headline, the prices and every sentence are real text in the HTML. The canvas, the video and decorative drawings are `aria-hidden="true"`.
- Every control can be reached with Tab and is on screen and uncovered when it has focus, including the ones inside steps, tracks and stack panels.
- Reduced motion gets stills: nothing pinned, nothing looping, nothing clipped, nothing hidden.
- Text over a picture or a film sits on a scrim or a solid plate, checked on the brightest part.
- With scripts blocked the page still reads from top to bottom.
- The page's own elements animate only `transform` and `opacity`.
- No sideways scroll at 320 px. Big type uses `clamp()` with a rem part in its middle value and ends within 2.5 times of each other (`clamp(3rem, 2rem + 6vw, 7rem)`), so zoom can still double it (`web.md` §6). `vw` alone doesn't follow zoom.
- The opening name may be larger on a phone than `visual-design-and-ux-writing.md` §10 gives for a headline. Keep it to two lines and inside the screen at 320 px.
- The skip link, visible focus and one `h1` stay.

## 10. Check it

- Screenshot the start, middle and end of every pinned scene at 390 and 1440 px wide. For a track, the first item is whole at the start and the last is whole at the end. For a band, no gap opens at either edge.
- On a right-to-left page, check the track and the band once more: both turn round.
- Do it again with reduced motion on, once with scripts blocked, and once at 740 × 360 (a phone on its side): nothing pinned, and Tab shows every control whole.
- Walk the page with Tab and watch every stop land on screen.
- Run `scripts/ui-check.mjs`. It reads decorative `aria-hidden` type as low-contrast text; name that FAIL in the report instead of raising the contrast. Its axe run reads the fill-in sentence's unlit words (`data-fill`) as faint text too; it checks them again with reduced motion, where they are lit, and reports a WARN. Name that in the report as well.
- Say what you couldn't check. A headless browser draws the field in software, so it can't tell you the frame rate on the client's phone.

## 11. What the files leave out

The winners also do these. The files don't, and this is what to tell a client who asks:

- **A custom cursor** (37 of 78): it hides the pointer people steer by, and does nothing on a phone.
- **A loading screen** (57 of 78 have a loader in their markup): it holds back a page that could already be read. This page paints its first screen from HTML and CSS.
- **Sound** (25 of 78): a site that plays by itself gets closed. Only with a visible control, off by default, when sound is the subject.
- **A smooth-scroll library** (42 of 78 use Lenis): these files follow the browser's own scroll, which keeps the keyboard, find-in-page and anchor links working. If the client wants the glide, `web.md` §5 says when to add one and what you then have to close yourself.
- **Navigation that inverts over whatever is under it** (`mix-blend-mode: difference`): it fails contrast on mid-tone pictures.
- **A whole 3D world you move through** (32 of 78 were one screen of that): it needs its own controls and a loading screen, and its text is hard to reach. `world.js` shows one piece on a page that still reads as a page.

## 12. One 3D piece

When the client has a 3D model of something they make or sell (a scan, a CAD export), `world.js` draws it on a canvas behind the page and the scroll carries it from place to place, turning it as it goes. It needs three.js, loaded by an import map with the version pinned: no npm, no bundler.

```html
<head>
  <script type="importmap">{ "imports": {
    "three": "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.min.js",
    "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.core.js": "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.core.min.js",
    "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/"
  } }</script>
  <link rel="stylesheet" href="scenes.css">
  <script type="module" src="world.js"></script>
</head>
<body>
  <canvas data-world="models/jug.glb" aria-hidden="true"></canvas>
  <main>
    <section class="intro">
      <div><h1>Kawa Brass</h1> ...</div>
      <div class="spot" data-view="turn: 0; tilt: 10"><img src="stills/still-1.webp" width="768" height="1024" alt="The engraved water jug"></div>
    </section>
    <section>
      <div class="spot" data-view="turn: 120; tilt: 25; zoom: 2.4; at: .62"><img src="stills/still-2.webp" width="768" height="1024" alt=""></div>
      <div><h2>Engraved by hand</h2> ...</div>
    </section>
```

- **Spots are boxes the page lays out.** One `[data-view]` in each section that shows the piece, sized by the page's own CSS (`aspect-ratio`, or the still inside it): beside the text on a wide screen, above it on a phone. The piece rests inside its spot, so at rest it never covers text.
- **What a spot says:**

  | Word | Means | Default |
  |---|---|---|
  | `turn` | degrees round the piece; 0 is its front, the side facing +Z in the model | 0 |
  | `tilt` | degrees from above; 0 is level, 30 looks down on it | 0 |
  | `zoom` | 1 fits the piece in the spot; 2.4 is a close-up that spills past the spot's edges | 1 |
  | `at` | which height of the piece sits at the spot's middle, 0 its foot and 1 its top | .5 |

- **How it moves.** When a spot's middle reaches the middle of the screen, the piece rests in it, seen as the spot says. Between two spots it glides from one to the next. A spot near the top or the end of the page, which can't reach the middle, holds the piece there. It turns only with the scroll: a piece that turns on its own draws all the time, which costs a phone its battery.
- **On an upright screen it stays in the spots.** There the text sits above and below each spot, and a piece gliding across the middle of the screen would sit on the headings as they pass. So on a portrait screen the piece stays inside the spots as they scroll by, clipped to them, and only its view moves on. `--world-glide` on the canvas sets this: 1 glides, 0 stays. `scenes.css` gives 1, and 0 in portrait.
- **The stills come from the model.** `node scripts/world-stills.mjs index.html --out=stills` opens the page, rests the piece in each spot and saves it there on a clear background, at twice the spot's size. Put each one in its spot as an `<img>`. They are the first paint, the view with reduced motion or without WebGL, and the picture while three.js loads. Then `world.js` fades them out. The first one carries the alt text; the rest have `alt=""`. Make them again when a spot's view or shape changes. If the phone layout gives the spots another shape, make a second set with `--width=390 --height=844` and use `<picture>` with a media query in the spots.
- **Only what will be drawn loads.** Under reduced motion, without WebGL, or with no spot on the page, `world.js` stops before it loads three.js or the model, and the stills stay.
- **The model:** glTF, as a `.glb` or a `.gltf` with its files beside it. Keep it under about 3 MB, with textures 1024 or 2048 px wide. `npx @gltf-transform/cli optimize in.glb out.glb --compress quantize --texture-compress webp --texture-size 2048` shrinks one into a form three.js reads as it is. Its default, `--compress meshopt`, and `draco` need a decoder that `world.js` doesn't load.
- **Its light** is a room for the piece to reflect, which metal needs or it shows black. The tone mapping keeps the model's own colours. For another mood, change those two lines in `world.js`: `ACESFilmicToneMapping` gives more contrast.
- **Pin three.js** to one version, the one this was tested with: `@0.187.0`, never `@latest`. The map loads its `.min.js` files, 0.8 MB where the plain ones weigh 2.1 MB. Keep its middle line: `three.module.min.js` asks for the plain `three.core.js` by name, and that line hands it the small one. To host three.js on the site, copy `build/three.module.min.js`, `build/three.core.min.js` and the four files under `examples/jsm/` that `world.js` imports (`loaders/GLTFLoader.js`, `utils/BufferGeometryUtils.js`, `utils/SkeletonUtils.js`, `environments/RoomEnvironment.js`), keep their folders, and point all three lines of the map at them.
- **What it costs:** one WebGL context, at most 2 pixels per CSS pixel, nothing drawn when the scroll stops. `data-world-state` on the canvas says `loading`, `ready` or `off`.
- **Pages swapped by script:** `world.stop()` before the old content goes, `world.start()` once the new content is in (§3). It finds the canvas and the spots again and loads the piece the canvas names.

**Check it.** Serve the folder (`npx serve`, or `python3 -m http.server`), because modules don't load from a file. Screenshot each spot at rest and halfway between two, at 390 and 1440 px wide: at rest the piece sits whole in its spot, and on the phone it never covers text. Then once with reduced motion on and once with WebGL off (Chrome's `--disable-webgl`): the stills show and nothing downloads three.js. `scripts/ui-check.mjs` checks the rest. A headless browser may draw it in software, so say that the frame rate on a phone is unchecked.
