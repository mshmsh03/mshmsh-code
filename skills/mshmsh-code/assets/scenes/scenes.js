/* scenes.js: scroll progress for pinned sections, text that fills in, one field drawn in WebGL,
   and a video slot.
   Plain JS, no library. Copy it next to the page with scenes.css and load it with
   <script src="scenes.js" defer></script>. How to use each part: references/platforms/web-scenes.md
   in the mshmsh-code skill. */
(() => {
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v) => Math.min(1, Math.max(0, v));
  root.classList.add('scenes'); // scenes.css pins nothing and hides nothing until this line has run

  /* 1. Scroll progress.
     [data-scene] gets --p from 0 to 1 while its .stage is pinned.
     [data-scene="arrive"] gets it while the section rises from the bottom edge to the top.
     data-rest is the progress at which the scene reads as a finished still (default 1). */
  const scenes = [...document.querySelectorAll('[data-scene]')].map((el) => ({
    el,
    arrive: el.dataset.scene === 'arrive',
    rest: Number(el.dataset.rest ?? 1),
    steps: [...el.querySelectorAll('[data-step]')],
    on: -1,
  }));
  let queued = false;
  function measure() {
    queued = false;
    const vh = innerHeight;
    for (const s of scenes) {
      const box = s.el.getBoundingClientRect();
      const span = s.arrive ? vh : box.height - vh;
      const p = still.matches ? s.rest
        : span > 0 ? clamp((s.arrive ? vh - box.top : -box.top) / span)
        : Number(box.top <= 0);
      s.el.style.setProperty('--p', p.toFixed(4));
      if (!s.steps.length) continue;
      const on = Math.min(s.steps.length - 1, Math.floor(p * s.steps.length));
      if (on === s.on) continue;
      s.on = on;
      s.steps.forEach((step, i) => step.classList.toggle('is-on', still.matches || i === on));
      s.el.dispatchEvent(new CustomEvent('step', { detail: on }));
    }
    field?.wake();
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(measure); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  still.addEventListener('change', () => { for (const s of scenes) s.on = -1; queue(); });

  /* Text that fills in: each [data-fill] is split into words. A word gets its place in --i and
     the element gets the count in --n; scenes.css lights the words from the scene's --p. */
  for (const el of document.querySelectorAll('[data-fill]')) {
    if (el.children.length) continue; // plain text only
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

  /* A control inside a step must be on screen when it gets focus. */
  for (const s of scenes) {
    s.el.addEventListener('focusin', (event) => {
      const i = s.steps.findIndex((step) => step.contains(event.target));
      if (i < 0 || i === s.on || still.matches) return;
      const top = s.el.getBoundingClientRect().top + scrollY;
      scrollTo(0, top + ((i + 0.5) / s.steps.length) * (s.el.offsetHeight - innerHeight));
    });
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
    // alpha stays on: an opaque canvas leaves a black strip at its bottom edge on computers that
    // draw pages in software, whenever something solid covers its top edge.
    const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
    if (!gl) return null; // no WebGL: the CSS background stays
    const compile = (type, source) => { const sh = gl.createShader(type); gl.shaderSource(sh, source); gl.compileShader(sh); return sh; };
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }'));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn('field:', gl.getProgramInfoLog(program)); return null; }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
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
    const now = { amount: 0, origin: [0.5, 0.5] };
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
    let frame = 0, last = 0, time = 40, lost = false;
    function draw(stamp) {
      frame = 0;
      if (lost) return;
      if (stamp - last < 30 && !still.matches) { frame = requestAnimationFrame(draw); return; } // about 30 frames a second
      const ease = still.matches ? 1 : 0.07;
      if (!still.matches) time += Math.min(64, stamp - last) / 1000; // a tab that slept doesn't jump the field
      last = stamp;
      now.amount += (goal.amount - now.amount) * ease;
      now.origin = now.origin.map((v, i) => v + (goal.origin[i] - v) * ease);
      gl.uniform1f(u('uTime'), time);
      gl.uniform1f(u('uAmount'), now.amount);
      gl.uniform2fv(u('uOrigin'), now.origin);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const resting = goal.amount === 0 && now.amount < 0.004; // nothing to see: stop until the next scroll
      if (!still.matches && !document.hidden && !resting) frame = requestAnimationFrame(draw);
    }
    const wake = () => { aim(); if (!frame && !lost) { last = performance.now() - 34; frame = requestAnimationFrame(draw); } };
    new ResizeObserver(() => { size(); wake(); }).observe(canvas);
    document.addEventListener('visibilitychange', wake);
    canvas.addEventListener('webglcontextlost', () => { lost = true; canvas.hidden = true; }); // the CSS background takes over
    return { wake };
  }
  const fieldCanvas = document.querySelector('canvas[data-field]');
  const field = fieldCanvas ? startField(fieldCanvas) : null;

  /* 3. The client's own video as the scene:
     <video data-scene-video muted loop playsinline preload="metadata" poster="..."> with a
     <button data-video-toggle> beside it. It plays only while it is on screen and the tab is
     open, starts paused under reduced motion, and the visitor can stop it. */
  for (const video of document.querySelectorAll('video[data-scene-video]')) {
    const button = video.parentElement.querySelector('[data-video-toggle]');
    let wanted = !still.matches, visible = false;
    const label = () => { if (button) button.textContent = wanted ? 'Pause video' : 'Play video'; };
    const sync = () => { if (wanted && visible && !document.hidden) video.play().catch(() => {}); else video.pause(); };
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(video);
    document.addEventListener('visibilitychange', sync);
    button?.addEventListener('click', () => { wanted = !wanted; label(); sync(); });
    label();
  }

  measure();
})();
