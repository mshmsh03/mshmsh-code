# Web scenes: a moving first screen and sections that change as you scroll

Read this when the client asks for the feel of award-winning sites: they say "Awwwards", "immersive" or "like an agency site", or they show you one. It adds scenes to a page that already follows `web.md` and `../concerns/visual-design-and-ux-writing.md`. On every other page the limit of one planned moment still holds.

The working code is in `assets/scenes/` in this skill: `scenes.js` and `scenes.css`, plain JS and CSS with no library. Copy both into the project instead of retyping them.

## Contents
1. What the client is asking for
2. Choose the scene from the subject
3. The two files
4. Pinned scenes and `--p`
5. Three moves that work
6. The field
7. The client's video
8. A line that draws
9. The floor under every scene
10. Check it

## 1. What the client is asking for

- **What a careful page lacks is the scene.** On 12 award-winning sites read in December 2026, 11 were built on video or on canvas and WebGL scenes, 11 used a smooth-scroll library and 10 animated with GSAP. Their type was set the way `visual-design-and-ux-writing.md` §10 already sets it. A careful page of type alone has the type and lacks the scene.
- **A scene is one of two things:** something moving behind or beside the type on the first screen, or a section that stays pinned while its content changes with the scroll.
- **It costs:** more to build and check, more battery on phones. Usability was the jury's lowest score on 85 of 100 winners, so the floor in §9 is not optional.

## 2. Choose the scene from the subject

- **Whose call:** the feel is the client's ask, so scenes are in scope. Which scene is a choice with nameable options (Decisions, in SKILL.md). When someone can answer, offer two or three scene ideas with their cost, plus "Type only", and build the pick. When nobody can answer, or they asked not to be asked again, build the one you'd recommend, say in a line what it stands for, and say that deleting the `<canvas>` or the `data-scene` attributes turns it off.
- **Where a scene comes from, best first:**
  1. The client's own film or photos (§7). Ask for them before drawing anything. Never use stock film of someone else's place as theirs.
  2. Something drawn in code from what the business does with its hands: heat rising off a bakery's oven, water sheeting down glass for a car wash, the weave for a carpet shop (§6), a delivery route or a product's outline (§8).
  3. The type itself (§5), when neither fits.
- **Say what it stands for.** "The field is the heat off the oven" is a scene. A gradient, blob, particle cloud or grid that would fit any business is the generated look, and fails.
- **Only what you were given.** A drawn chart, map or number uses the client's real figures. Invent none.
- **Three to five scenes on a page,** with an ordinary section between two pinned ones, and no two neighbours using the same move.

## 3. The two files

Load `scenes.css` before the page's own stylesheet and `<script src="scenes.js" defer></script>` in the head.

- `scenes.js` adds the class `scenes` to `<html>` when it runs. `scenes.css` pins and hides nothing without that class, so the page reads in full if the script fails or is blocked.
- It writes each scene's progress into the CSS variable `--p`, splits `data-fill` text into words, turns steps on one at a time, scrolls a step's control into place when it gets keyboard focus, draws the field, and plays or pauses the video.
- Under `prefers-reduced-motion: reduce` it pins nothing, shows every step, draws one still frame of the field and leaves the video paused.

## 4. Pinned scenes and `--p`

```html
<section data-scene style="--len: 2">
  <div class="stage">the content that stays on screen</div>
</section>
```

- **`data-scene`:** the section is (1 + `--len`) screens tall and its `.stage` stays pinned for `--len` screens. `--p` runs from 0 to 1 over that distance.
- **`data-scene="arrive"`:** nothing is pinned. `--p` runs from 0 to 1 while the section rises from the bottom edge of the screen to the top.
- **`data-rest`:** the progress at which the scene is a finished picture. Reduced motion and a missing script show that picture. The default is 1; an opening scene that fades as it leaves needs `data-rest="0"`.
- **Write the movement in CSS from `--p`,** with `calc()`, on `transform` and `opacity` only: `transform: translateY(calc(var(--p) * -9vh))`, `opacity: calc(1 - var(--p) * 1.6)`.
- **Lengths:** half a screen to one screen for an opening scene, one to three for the others.
- **Keep the headline on screen for as long as its section is.** Move it or scale it, and fade only the smaller things. A headline faded to nothing leaves an empty screen, and `scripts/ui-check.mjs` then reports that the page has no h1.
- **A fixed bar sits over everything that scrolls under it.** Keep only a solid button fixed, or give the bar its own ground. A see-through bar with a name in it lands on top of the big type.
- **`position: sticky` stops working** inside any ancestor with `overflow: hidden`, `auto` or `scroll`. Use `overflow: clip` on ancestors.
- **Never take over the scroll:** no wheel handlers, no snapping, no forced scroll position. The visitor scrolls; the scene follows.
- **Content stays real text, in reading order.** Don't remove content with `display: none` as the scene moves.

## 5. Three moves that work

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
      <li data-step><h3 class="name"><span>Samoon</span></h3><p class="rest">500 IQD</p></li>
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
- Every control can be reached with Tab and is on screen when it has focus, including the ones inside steps.
- Reduced motion gets stills: nothing pinned, nothing looping, nothing hidden.
- With scripts blocked the page still reads from top to bottom.
- The page's own elements animate only `transform` and `opacity`.
- No sideways scroll at 320 px. Big type uses `clamp()` with a `vw` middle value.
- The opening name may be larger on a phone than `visual-design-and-ux-writing.md` §10 gives for a headline. Keep it to two lines and inside the screen at 320 px.
- The skip link, visible focus and one `h1` stay.

## 10. Check it

- Screenshot the start, middle and end of every pinned scene at 390 and 1440 px wide.
- Do it again with reduced motion on, and once with scripts blocked.
- Walk the page with Tab and watch every stop land on screen.
- Run `scripts/ui-check.mjs`. It reads decorative `aria-hidden` type as low-contrast text; name that FAIL in the report instead of raising the contrast.
- Say what you couldn't check. A headless browser draws the field in software, so it can't tell you the frame rate on the client's phone.
