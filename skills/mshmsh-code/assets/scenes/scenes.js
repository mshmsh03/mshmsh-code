/* scenes.js: scroll progress for pinned, arriving and crossing sections, text that fills in,
   sideways tracks, stacks, grounds, type that fits its line, one field drawn in WebGL, and a video slot.
   Plain JS, no library. Copy it next to the page with scenes.css and load it with these two lines in
   the head. The first lays the scenes out before anything is drawn, or the page jumps when this file
   arrives; onerror gives the flat page back if it never does.
     <script>document.documentElement.classList.add('scenes')</script>
     <script src="scenes.js" defer onerror="document.documentElement.classList.remove('scenes')"></script>
   How to use each part: references/platforms/web-scenes.md in the mshmsh-code skill.
   A page that swaps its content by script (a router, a curtain between pages) calls scenes.stop()
   before the old content goes and scenes.start() once the new content is in. */
(() => {
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  /* A screen too short to hold a stage (a phone on its side, a laptop zoomed to 200%) gets the flat
     page too: nothing pinned and every step shown, or a pinned stage cuts off its own content.
     The field and the video still move there. scenes.css uses the same condition. */
  const flat = matchMedia('(prefers-reduced-motion: reduce), (max-height: 28rem)');
  const clamp = (v) => Math.min(1, Math.max(0, v));
  root.classList.add('scenes'); // for a page without that first line: scenes.css pins and hides nothing until the class is there
  /* Nothing transitions while the script takes over a page already drawn without it, or a section
     fades from its still look into its scene. Transitions come back two frames later. */
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('scenes-settled')));

  const chosen = new WeakMap(); // a video the visitor stopped or started keeps that choice through a restart
  const fieldNow = { time: 40, amount: 0, origin: null }; // the field carries on through a restart instead of jumping
  let fieldCanvas = null; // the canvas the field last drew on
  let running = null; // stops what the last start() set up

  function start() {
    stop();
    /* Everything below is set up for the content on the page now. Every listener goes with this
       signal and every observer is in this list, so stop() lets all of it go at once. */
    const ac = new AbortController(), signal = ac.signal;
    const on = (target, type, fn, options) => target.addEventListener(type, fn, { ...options, signal });
    const observers = [];
    const watch = (observer) => { observers.push(observer); return observer; };
    /* After a swap, the new content is taken over without transitions for two frames, as the first
       page was. Only these parts are held, so a router's own curtain still moves. */
    const fresh = [...document.querySelectorAll('[data-scene], [data-stack], [data-fit]')];
    for (const el of fresh) el.setAttribute('data-scenes-new', '');
    const release = () => { for (const el of fresh) el.removeAttribute('data-scenes-new'); };
    let settle = requestAnimationFrame(() => { settle = requestAnimationFrame(() => { settle = 0; release(); }); });

    /* 1. Scroll progress.
       [data-scene] gets --p from 0 to 1 while its .stage is pinned.
       [data-scene="arrive"] gets it while the section rises from the bottom edge to the top.
       [data-scene="cross"] gets it over the whole pass, from entering at the bottom to leaving at the top.
       data-rest is the progress at which the scene reads as a finished still (default 1; 0.5 for cross). */
    const scenes = [...document.querySelectorAll('[data-scene]')].map((el) => ({
      el,
      kind: el.dataset.scene,
      rest: Number(el.dataset.rest ?? (el.dataset.scene === 'cross' ? 0.5 : 1)),
      track: el.querySelector('[data-track]'),
      slide: 0,
      steps: [...el.querySelectorAll('[data-step]')],
      on: -1,
    }));
    /* Grounds: <section data-ground="night"> names the page's ground while it holds the middle of the
       screen. The name goes on <html data-on-ground="night">; the page's CSS gives it colours. */
    const grounds = [...document.querySelectorAll('[data-ground]')];
    let queued = 0;
    function measure() {
      queued = 0;
      const vh = innerHeight;
      if (grounds.length) {
        const zone = grounds.find((g) => { const b = g.getBoundingClientRect(); return b.top <= vh / 2 && b.bottom > vh / 2; });
        const name = zone ? zone.dataset.ground : '';
        if (root.dataset.onGround !== name) root.dataset.onGround = name;
      }
      const further = Math.max(0, root.scrollHeight - root.clientHeight - scrollY); // how far the page can still scroll
      for (const s of scenes) {
        const box = s.el.getBoundingClientRect();
        /* An arriving scene too near the end of the page to rise to the top finishes when the page does. */
        const span = s.kind === 'arrive' ? Math.min(vh, Math.max(1, vh - (box.top - further)))
          : s.kind === 'cross' ? vh + box.height : box.height - vh;
        const p = flat.matches ? s.rest
          : span > 0 ? clamp((s.kind === 'arrive' || s.kind === 'cross' ? vh - box.top : -box.top) / span)
          : Number(box.top <= 0);
        s.el.style.setProperty('--p', p.toFixed(4));
        if (!s.steps.length) continue;
        const on = Math.min(s.steps.length - 1, Math.floor(p * s.steps.length));
        if (on === s.on) continue;
        s.on = on;
        s.steps.forEach((step, i) => step.classList.toggle('is-on', flat.matches || i === on));
        s.el.dispatchEvent(new CustomEvent('step', { detail: on }));
      }
      field?.wake();
    }
    const queue = () => { if (!queued) queued = requestAnimationFrame(measure); };
    on(window, 'scroll', queue, { passive: true });
    on(window, 'resize', queue);

    /* A sideways track slides until its last item reaches the end of its parent. --slide is that
       distance, measured here so it is right in either reading direction and at any width. */
    for (const s of scenes) {
      if (!s.track) continue;
      const size = () => {
        const parent = s.track.parentElement, css = getComputedStyle(parent);
        const room = parent.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
        s.slide = Math.max(0, s.track.scrollWidth - room);
        s.track.style.setProperty('--slide', `${getComputedStyle(s.track).direction === 'rtl' ? s.slide : -s.slide}px`);
      };
      watch(new ResizeObserver(size)).observe(s.track); // also runs once now, and again when pictures or fonts arrive
      on(window, 'resize', size);
      /* The browser's lazy loading can't see pictures moved off to the side of the stage, so each one
         would start loading only once it had slid on screen. Fetch them once the scene is a screen away. */
      const lazy = [...s.track.querySelectorAll('img[loading="lazy"]')];
      if (lazy.length) {
        const near = watch(new IntersectionObserver((entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          near.disconnect();
          for (const img of lazy) img.loading = 'eager';
        }, { rootMargin: '100% 0px' }));
        near.observe(s.el);
      }
    }
    on(flat, 'change', () => { for (const s of scenes) s.on = -1; queue(); });

    /* Text that fills in: each [data-fill] is split into words. A word gets its place in --i and
       the element gets the count in --n; scenes.css lights the words from the scene's --p. */
    for (const el of document.querySelectorAll('[data-fill]')) {
      if (el.children.length) continue; // plain text only, and not split twice
      const words = el.textContent.trim().split(/\s+/);
      el.style.setProperty('--n', words.length);
      el.textContent = '';
      words.forEach((word, i) => {
        const span = document.createElement('span');
        span.textContent = word;
        span.style.setProperty('--i', i);
        el.append(span, ' ');
      });
    }

    /* A control inside a step or a sideways track must be on screen when it gets focus. The browser
       scrolls to it first, so this looks one frame later and works from where the scene then is.
       Safari scrolls there a frame or two later than Chrome and Firefox: when the page hasn't moved yet
       and the control is still off screen, this looks once more after the next scroll. */
    for (const s of scenes) {
      if (!s.steps.length && !s.track) continue;
      on(s.el, 'focusin', (event) => {
        const target = event.target;
        const i = s.steps.findIndex((step) => step.contains(target));
        const inTrack = Boolean(s.track?.contains(target));
        if (i < 0 && !inTrack) return;
        if (flat.matches) {
          // The track is a row you swipe. The browser leaves a control that is partly in view where it
          // is, cut by the edge, so bring in the whole item it is in.
          if (inTrack) {
            const item = [...s.track.children].find((child) => child.contains(target)) ?? target;
            requestAnimationFrame(() => item.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
          }
          return;
        }
        const from = scrollY;
        requestAnimationFrame(() => {
          if (signal.aborted) return;
          const away = target.getBoundingClientRect();
          const early = scrollY === from && (away.bottom < 0 || away.top > innerHeight);
          look();
          if (!early) return;
          const late = () => {
            removeEventListener('scroll', late);
            requestAnimationFrame(() => { if (document.activeElement === target) look(); });
          };
          on(window, 'scroll', late, { passive: true });
          setTimeout(() => removeEventListener('scroll', late), 300);
        });
        function look() {
          const box = s.el.getBoundingClientRect();
          const top = box.top + scrollY, room = box.height - innerHeight;
          if (room <= 0) return;
          const p = clamp(-box.top / room);
          if (i >= 0 && i !== Math.min(s.steps.length - 1, Math.floor(p * s.steps.length))) scrollTo(0, top + ((i + 0.5) / s.steps.length) * room);
          if (inTrack && s.slide > 0) {
            const item = target.getBoundingClientRect(), row = s.track.getBoundingClientRect();
            const width = s.track.parentElement.clientWidth;
            const rtl = getComputedStyle(s.track).direction === 'rtl';
            const along = rtl ? row.right - item.right : item.left - row.left; // from the row's first edge, wherever it has slid to
            const lead = along - p * s.slide; // where the control will sit once the row has caught up
            if (lead < 0 || lead + item.width > width) scrollTo(0, top + clamp((along - width * 0.2) / s.slide) * room);
          }
        }
      });
    }

    /* A stack: each panel sticks and the next slides over it. A panel taller than the screen sticks
       only once its last line is in view, and a control in a covered panel is uncovered on focus. */
    for (const stack of document.querySelectorAll('[data-stack]')) {
      const panels = [...stack.children];
      const size = () => panels.forEach((panel) => panel.style.setProperty('--stick', `${Math.min(0, innerHeight - panel.offsetHeight)}px`));
      watch(new ResizeObserver(size)).observe(stack);
      on(window, 'resize', size);
      on(stack, 'focusin', (event) => {
        if (flat.matches) return;
        const i = panels.findIndex((panel) => panel.contains(event.target));
        const next = panels[i + 1];
        if (!next) return;
        requestAnimationFrame(() => {
          if (signal.aborted) return;
          const item = event.target.getBoundingClientRect(), panel = panels[i].getBoundingClientRect();
          if (next.getBoundingClientRect().top >= item.bottom) return; // nothing covers it
          let top = stack.getBoundingClientRect().top + scrollY; // where this panel starts in the page
          for (const before of panels.slice(0, i)) top += before.offsetHeight;
          scrollTo(0, top + Math.min(Math.max(0, item.top - panel.top - innerHeight * 0.3), Math.max(0, panel.height - innerHeight)));
        });
      });
    }

    /* Type that fits its line: [data-fit] is sized so its words run the full width of its box.
       The size in the page's CSS stays as the size without this script. */
    for (const el of document.querySelectorAll('[data-fit]')) {
      let words = el.querySelector(':scope > [data-fit-words]'); // already wrapped by an earlier start()
      if (!words) {
        words = document.createElement('span');
        words.dataset.fitWords = '';
        words.style.display = 'inline-block';
        words.append(...el.childNodes);
        el.append(words);
      }
      let fitted = 0;
      const fit = (again) => {
        const css = getComputedStyle(el);
        const room = el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
        if (room <= 0 || (!again && Math.abs(room - fitted) < 1)) return;
        fitted = room;
        el.style.fontSize = '';
        let size = parseFloat(getComputedStyle(el).fontSize);
        // A font with an optical-size axis changes its letters' widths with the size, so one step
        // misses. Measure again until it fits.
        for (let step = 0; step < 3 && words.offsetWidth > 0; step++) {
          size *= (room * 0.995) / words.offsetWidth;
          el.style.fontSize = `${size.toFixed(2)}px`;
        }
      };
      watch(new ResizeObserver(() => fit(false))).observe(el);
      document.fonts?.ready.then(() => { if (!signal.aborted) fit(true); });
    }

    /* 2. One field for the whole page, drawn in WebGL on <canvas data-field aria-hidden="true">.
       Colours come from --field-ground, --field-a and --field-b on the canvas.
       data-drift="x,y" is the direction it moves. A section tunes it while it holds the
       middle of the screen: data-field-amount (0 to 1) and data-field-origin ("x,y", y up). */
    const FRAG = `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      uniform vec2 uRes, uOrigin, uDrift;
      uniform float uTime, uAmount;
      uniform vec3 uGround, uA, uB;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0., a = .5;
        for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= .5; }
        return v;
      }
      void main() {
        vec2 uv = gl_FragCoord.xy / uRes;
        float asp = uRes.x / uRes.y;
        float shortSide = min(asp, 1.), longSide = max(asp, 1. / asp);
        vec2 q = vec2(uv.x * asp, uv.y) / shortSide;               // the short side of the screen is 1 unit
        vec2 p = q * 1.5;
        vec2 flow = uDrift * uTime * .035;
        vec2 warp = vec2(fbm(p - flow), fbm(p + 7.3 - flow * 1.4));
        float body = smoothstep(.36, .8, fbm(p * 1.3 + warp * 2. - flow * 2.2));
        float reach = 1. - smoothstep(0., 1.25, distance(q, vec2(uOrigin.x * asp, uOrigin.y) / shortSide) / longSide);
        float m = body * reach * uAmount;
        vec3 col = mix(uGround, uA, m * .7);
        col = mix(col, uB, m * m * m * .5);
        col += (hash(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * .03;
        gl_FragColor = vec4(col, 1.);
      }`;

    function startField(canvas) {
      // The canvas of a page that was swapped out is let go now, so swaps never pile up drawings.
      if (fieldCanvas && fieldCanvas !== canvas && !fieldCanvas.isConnected) fieldCanvas.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();
      fieldCanvas = canvas;
      // alpha stays on: an opaque canvas leaves a black strip at its bottom edge on computers that
      // draw pages in software, whenever something solid covers its top edge.
      const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
      if (!gl) return null; // no WebGL: the CSS background stays
      const compile = (type, source) => { const sh = gl.createShader(type); gl.shaderSource(sh, source); gl.compileShader(sh); return sh; };
      const program = gl.createProgram();
      const shaders = [compile(gl.VERTEX_SHADER, 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }'), compile(gl.FRAGMENT_SHADER, FRAG)];
      for (const sh of shaders) gl.attachShader(program, sh);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn('field:', gl.getProgramInfoLog(program)); return null; }
      gl.useProgram(program);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // one triangle covers the screen
      const a = gl.getAttribLocation(program, 'a');
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      const u = (name) => gl.getUniformLocation(program, name);
      const pair = (text, fallback) => (text ? text.split(',').map(Number) : fallback);
      const css = getComputedStyle(canvas);
      const colour = (name) => { const hex = css.getPropertyValue(name).trim().slice(1); return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); };
      gl.uniform3fv(u('uGround'), colour('--field-ground'));
      gl.uniform3fv(u('uA'), colour('--field-a'));
      gl.uniform3fv(u('uB'), colour('--field-b'));
      gl.uniform2fv(u('uDrift'), pair(canvas.dataset.drift, [0.3, 0]));

      const zones = [...document.querySelectorAll('[data-field-amount]')];
      const now = fieldNow;
      const goal = { amount: 0, origin: [0.5, 0.5] };
      function aim() { // the section holding the middle of the screen sets the goal
        const mid = innerHeight / 2;
        const zone = zones.find((z) => { const b = z.getBoundingClientRect(); return b.top <= mid && b.bottom > mid; });
        goal.amount = zone ? Number(zone.dataset.fieldAmount) : 0;
        if (zone?.dataset.fieldOrigin) goal.origin = pair(zone.dataset.fieldOrigin);
      }
      function size() {
        const scale = Math.min(devicePixelRatio, 1.5) * 0.5; // soft shapes need few pixels
        canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
        canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(u('uRes'), canvas.width, canvas.height);
      }
      aim();
      now.origin ??= goal.origin.slice(); // start where the first screen asks, then fade in
      let frame = 0, last = 0, lost = false;
      function draw(stamp) {
        frame = 0;
        if (lost || signal.aborted) return;
        if (stamp - last < 30 && !still.matches) { frame = requestAnimationFrame(draw); return; } // about 30 frames a second
        const ease = still.matches ? 1 : 0.07;
        if (!still.matches) now.time += Math.min(64, stamp - last) / 1000; // a tab that slept doesn't jump the field
        last = stamp;
        now.amount += (goal.amount - now.amount) * ease;
        now.origin = now.origin.map((v, i) => v + (goal.origin[i] - v) * ease);
        gl.uniform1f(u('uTime'), now.time);
        gl.uniform1f(u('uAmount'), now.amount);
        gl.uniform2fv(u('uOrigin'), now.origin);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        const resting = goal.amount === 0 && now.amount < 0.004; // nothing to see: stop until the next scroll
        if (!still.matches && !document.hidden && !resting) frame = requestAnimationFrame(draw);
      }
      const wake = () => { aim(); if (!frame && !lost && !signal.aborted) { last = performance.now() - 34; frame = requestAnimationFrame(draw); } };
      watch(new ResizeObserver(() => { size(); wake(); })).observe(canvas);
      on(document, 'visibilitychange', wake);
      on(canvas, 'webglcontextlost', () => { lost = true; canvas.hidden = true; }); // the CSS background takes over
      const end = () => { // the next start() makes its own program on this canvas or on the new page's
        cancelAnimationFrame(frame);
        if (lost || gl.isContextLost()) return;
        gl.deleteProgram(program);
        for (const sh of shaders) gl.deleteShader(sh);
        gl.deleteBuffer(buffer);
      };
      return { wake, end };
    }
    const canvas = document.querySelector('canvas[data-field]');
    const field = canvas ? startField(canvas) : null;

    /* 3. The client's own video as the scene:
       <video data-scene-video muted loop playsinline preload="metadata" poster="..."> with a
       <button data-video-toggle> beside it. It plays only while it is on screen and the tab is
       open, starts paused under reduced motion, and the visitor can stop it. */
    for (const video of document.querySelectorAll('video[data-scene-video]')) {
      const button = video.parentElement.querySelector('[data-video-toggle]');
      let wanted = chosen.get(video) ?? !still.matches, visible = false;
      const label = () => { if (button) button.textContent = wanted ? 'Pause video' : 'Play video'; };
      const sync = () => { if (wanted && visible && !document.hidden) video.play().catch(() => {}); else video.pause(); };
      watch(new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); })).observe(video);
      on(document, 'visibilitychange', sync);
      if (button) on(button, 'click', () => { wanted = !wanted; chosen.set(video, wanted); label(); sync(); });
      label();
    }

    measure();
    running = () => {
      ac.abort();
      for (const observer of observers) observer.disconnect();
      cancelAnimationFrame(queued);
      if (settle) { cancelAnimationFrame(settle); release(); }
      field?.end();
      delete root.dataset.onGround; // the next page names its own ground
    };
  }

  /* Lets go of the page's scenes: listeners, observers and the field's drawing. The content keeps
     its look. Call it before a router takes the old content out; start() calls it too. */
  function stop() {
    const end = running;
    running = null;
    end?.();
  }

  window.scenes = { start, stop };
  start();
})();
