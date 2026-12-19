// world.js: one 3D piece (a product, a sculpture, a building) that the scroll carries from place to
// place on the page and turns as it goes. It needs three.js through an import map (web-scenes.md
// §12 has the lines to copy) and starts itself on <canvas data-world="model.glb" aria-hidden="true">.
//
// The page lays out spots with its own CSS: [data-view] boxes, one in each section that shows the
// piece, and each says how the piece is seen there, as "turn: 120; tilt: 25; zoom: 2.4; at: .62":
//   turn  degrees round the piece, 0 is its front     tilt  degrees from above, 0 is level
//   zoom  1 fits the piece in the spot, 2 is twice as big (it then spills over the spot's edges)
//   at    the height on the piece, 0 its foot and 1 its top, that sits at the spot's middle (.5)
// When a spot's middle reaches the middle of the screen the piece rests in it, seen that way, and
// between two spots it glides from one to the next. A spot that can't reach the middle, near the
// top or the end of the page, holds the piece there.
//
// Gliding suits a wide screen, where the spots sit beside the text. On an upright one the text sits
// above and below them, so there the piece stays inside the spots as they scroll by, and only its
// view moves on. scenes.css sets this with --world-glide on the canvas: 1 glides, 0 stays.
//
// A page that swaps its content by script (a router, a curtain between pages) calls world.stop()
// before the old content goes and world.start() once the new content is in. start() finds the
// canvas and its spots again and loads the piece the canvas names.
//
// It draws only while something moves. Without WebGL, with reduced motion, or when three or the
// model can't load, it draws nothing and the stills stay: an <img> in each spot, made from the
// model with scripts/world-stills.mjs. While it draws, the stills make way.

const FOV = 30; // degrees, top to bottom: a long lens, so the piece keeps its shape
const MOST_PIXELS = 2; // drawn pixels per CSS pixel, at most
const CATCH_UP = 0.12; // seconds the view takes to come two thirds of the way to the scroll
const FILL = 0.94; // share of its spot the piece fills at zoom 1

let running = null; // stops what the last start set up
let drawnOn = null; // the canvas and drawing context the last start used
function startWorld() {
  stopWorld();
  const canvas = document.querySelector('canvas[data-world]');
  // The canvas of a page that was swapped out is let go now, so swaps never pile up drawings.
  if (drawnOn && drawnOn.canvas !== canvas && !drawnOn.canvas.isConnected) drawnOn.gl.getExtension('WEBGL_lose_context')?.loseContext();
  if (canvas) start(canvas);
}
function stopWorld() {
  const end = running;
  running = null;
  end?.();
}
window.world = { start: startWorld, stop: stopWorld };
startWorld();

async function start(canvas) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const spots = [...document.querySelectorAll('[data-view]')];
  const stills = spots.flatMap((spot) => [...spot.querySelectorAll(':scope > img, :scope > picture')]);
  // Every listener goes with this signal, so world.stop() lets all of them go at once.
  const ac = new AbortController(), signal = ac.signal;
  let stopped = false, pending = 0, watcher = null, renderer = null, scene = null;
  const off = (why) => {
    stopped = true;
    canvas.dataset.worldState = 'off';
    canvas.style.opacity = '0';
    for (const still of stills) still.style.opacity = '';
    if (why) console.warn(`world.js: ${why}; the stills stay`);
  };
  running = () => { // also ends a load that is still under way
    off();
    ac.abort();
    cancelAnimationFrame(pending);
    watcher?.disconnect();
    delete canvas.world;
    scene?.traverse((node) => {
      node.geometry?.dispose();
      for (const material of [node.material].flat()) {
        if (!material) continue;
        for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
        material.dispose();
      }
    });
    scene?.environment?.dispose();
    renderer?.dispose();
  };
  if (calm.matches || !spots.length) return off();
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return off();
  drawnOn = { canvas, gl };
  canvas.dataset.worldState = 'loading';
  canvas.style.opacity = '0';

  let THREE, gltf, RoomEnvironment;
  try {
    const url = new URL(canvas.dataset.world, document.baseURI);
    const [three, loader, room, file] = await Promise.all([
      import('three'),
      import('three/addons/loaders/GLTFLoader.js'),
      import('three/addons/environments/RoomEnvironment.js'),
      fetch(url).then((res) => {
        if (!res.ok) throw new Error(`${url.pathname} answers ${res.status}`);
        return res.arrayBuffer();
      }),
    ]);
    THREE = three;
    RoomEnvironment = room.RoomEnvironment;
    gltf = await new loader.GLTFLoader().parseAsync(file, new URL('.', url).href);
  } catch (error) {
    return off(`couldn't load the piece (${error.message})`);
  }
  if (stopped) return;

  const piece = gltf.scene;
  scene = new THREE.Scene();
  scene.add(piece);
  piece.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(piece, true);
  const size = bounds.getSize(new THREE.Vector3());
  const centre = bounds.getCenter(new THREE.Vector3());
  const radius = size.length() / 2 || 1;
  // Up to about 3000 of the piece's points, to fit it in a spot by its real outline.
  const meshes = [];
  piece.traverse((node) => { if (node.isMesh && node.geometry.attributes.position) meshes.push(node); });
  const total = meshes.reduce((n, mesh) => n + mesh.geometry.attributes.position.count, 0);
  const step = Math.max(1, Math.ceil(total / 3000));
  const points = [];
  for (const mesh of meshes) {
    const position = mesh.geometry.attributes.position;
    for (let i = 0; i < position.count; i += step) points.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
  }

  renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false; // one clear a frame, then the piece in each box
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps the piece's own colours
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; // metal needs something to reflect
  pmrem.dispose();
  const distance = radius * 5; // the camera's distance: sets the perspective; zoom is done by the lens
  const camera = new THREE.PerspectiveCamera(FOV, 1, radius, distance + radius * 3);
  const views = new Map(spots.map((spot) => [spot, readView(spot.dataset.view)]));
  const fits = new Map(); // spot → { w, h, k }: CSS pixels per model unit that fit the piece in it

  const rad = (deg) => (deg * Math.PI) / 180;
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const direction = (turn, tilt) => {
    const t = rad(clamp(tilt, -89, 89));
    return new THREE.Vector3(Math.sin(rad(turn)) * Math.cos(t), Math.sin(t), Math.cos(rad(turn)) * Math.cos(t));
  };
  const target = (at) => new THREE.Vector3(centre.x, bounds.min.y + at * size.y, centre.z);
  // How many CSS pixels per model unit fit the piece's outline in a w × h box round its target.
  function fit(w, h, view) {
    let k = Infinity;
    const back = direction(view.turn, view.tilt);
    const right = new THREE.Vector3(0, 1, 0).cross(back).normalize();
    const up = back.clone().cross(right);
    const aim = target(view.at);
    for (const p of points) {
      const q = p.clone().sub(aim);
      const depth = distance - q.dot(back);
      const x = Math.abs((q.dot(right) * distance) / depth), y = Math.abs((q.dot(up) * distance) / depth);
      if (x > 1e-9) k = Math.min(k, w / 2 / x);
      if (y > 1e-9) k = Math.min(k, h / 2 / y);
    }
    return (Number.isFinite(k) ? k : 1) * FILL;
  }
  function fitted(spot, w, h) {
    const known = fits.get(spot);
    if (known && known.w === w && known.h === h) return known.k;
    const k = fit(w, h, views.get(spot));
    fits.set(spot, { w, h, k });
    return k;
  }

  // The spots as they are when the page is scrolled to `at` (the page is at `now`), each with the
  // scroll at which it rests. Two spots that rest at the same scroll: the first one keeps it.
  function measure(at, now) {
    const end = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    const list = [];
    for (const el of spots) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const top = r.top + (now - at);
      list.push({ el, left: r.left, top, width: r.width, height: r.height, rest: clamp(at + top + r.height / 2 - innerHeight / 2, 0, end) });
    }
    list.sort((a, b) => a.rest - b.rest);
    const kept = [];
    for (const s of list) if (!kept.length || s.rest - kept[kept.length - 1].rest >= 1) kept.push(s);
    return kept;
  }
  // The view at scroll `at`: the spot's box and how the piece is seen in it.
  function viewAt(at, now) {
    const list = measure(at, now);
    if (!list.length) return null;
    const place = (s, rested) => {
      const v = views.get(s.el);
      return { ...v, left: s.left, top: rested ? s.top + (at - s.rest) : s.top, width: s.width, height: s.height, k: fitted(s.el, s.width, s.height) * v.zoom };
    };
    if (at <= list[0].rest) return place(list[0], false);
    const i = list.findLastIndex((s) => s.rest <= at);
    if (i === list.length - 1) return place(list[i], false);
    const a = place(list[i], true), b = place(list[i + 1], true);
    const t = (at - list[i].rest) / (list[i + 1].rest - list[i].rest);
    const e = t * t * (3 - 2 * t);
    const mix = (x, y) => x + (y - x) * e;
    return {
      turn: mix(a.turn, b.turn), tilt: mix(a.tilt, b.tilt), at: mix(a.at, b.at), zoom: a.zoom * (b.zoom / a.zoom) ** e,
      left: mix(a.left, b.left), top: mix(a.top, b.top), width: mix(a.width, b.width), height: mix(a.height, b.height),
      k: a.k * (b.k / a.k) ** e,
    };
  }

  let last = 0, eased = null, frames = 0, ready = false, current = null;
  let sizeW = 0, sizeH = 0, sizeR = 0, glide = true;
  // Draw the piece seen as `view` with its target at the middle of `box`, k CSS pixels per model
  // unit; clipped to the box when it stays in its spot.
  function draw(view, box, W, H, clip) {
    const aim = target(view.at);
    camera.position.copy(aim).addScaledVector(direction(view.turn, view.tilt), distance);
    camera.up.set(0, 1, 0);
    camera.lookAt(aim);
    camera.aspect = W / H;
    camera.zoom = box.k / (H / (2 * distance * Math.tan(rad(FOV) / 2)));
    camera.setViewOffset(W, H, W / 2 - (box.left + box.width / 2), H / 2 - (box.top + box.height / 2), W, H);
    camera.updateProjectionMatrix();
    renderer.setScissorTest(clip);
    if (clip) renderer.setScissor(box.left, H - box.top - box.height, box.width, box.height);
    renderer.render(scene, camera);
  }
  const wake = () => { if (!pending && !stopped) pending = requestAnimationFrame(frame); };
  function frame(now) {
    pending = 0;
    if (stopped) return;
    const dt = last ? Math.min(0.25, (now - last) / 1000) : 1 / 60;
    last = now;
    const W = canvas.clientWidth, H = canvas.clientHeight, ratio = Math.min(devicePixelRatio || 1, MOST_PIXELS);
    if (W !== sizeW || H !== sizeH || ratio !== sizeR) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(W, H, false);
      [sizeW, sizeH, sizeR] = [W, H, ratio];
      const set = getComputedStyle(canvas).getPropertyValue('--world-glide').trim();
      glide = set === '' ? W > H : set !== '0';
    }
    const y = scrollY;
    eased = eased === null ? y : eased + (y - eased) * (1 - Math.exp(-dt / CATCH_UP));
    if (Math.abs(y - eased) < 0.5) eased = y;
    const v = viewAt(eased, y);
    renderer.setScissorTest(false);
    renderer.clear();
    if (v && W && H) {
      if (glide) draw(v, v, W, H, false);
      else {
        // in every spot on screen, at its place on the eased scroll
        for (const el of spots) {
          const r = el.getBoundingClientRect(), top = r.top + (y - eased);
          if (!r.width || !r.height || top > H || top + r.height < 0) continue;
          draw(v, { left: r.left, top, width: r.width, height: r.height, k: fitted(el, r.width, r.height) * v.zoom }, W, H, true);
        }
      }
      current = { turn: v.turn, tilt: v.tilt, zoom: v.zoom, at: v.at, glide, left: v.left, top: v.top, width: v.width, height: v.height };
    }
    frames++;
    if (!ready) {
      ready = true;
      canvas.dataset.worldState = 'ready';
      canvas.style.transition = 'opacity .6s';
      canvas.style.opacity = '1';
      for (const still of stills) Object.assign(still.style, { transition: 'opacity .6s .6s', opacity: '0' });
    }
    if (eased !== y) wake();
    else last = 0;
  }

  addEventListener('scroll', wake, { passive: true, signal });
  addEventListener('resize', wake, { signal });
  watcher = new ResizeObserver(wake);
  watcher.observe(document.documentElement); // fonts and pictures move the spots
  calm.addEventListener?.('change', () => { if (calm.matches) off(); }, { signal });
  canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); off('the drawing was lost'); }, { signal });
  canvas.world = {
    get view() { return current && { ...current }; },
    get frames() { return frames; },
    get drawing() { return pending !== 0; },
    get spots() { return measure(scrollY, scrollY).map(({ el, rest }) => ({ el, rest })); },
  };
  wake();
}

// "turn: 120; tilt: 25; zoom: 2.4; at: .62" → { turn: 120, tilt: 25, zoom: 2.4, at: 0.62 }
function readView(text = '') {
  const view = { turn: 0, tilt: 0, zoom: 1, at: 0.5 };
  for (const part of text.split(';')) {
    const [key, value] = part.split(':').map((s) => s.trim());
    if (key in view && value !== '' && Number.isFinite(Number(value))) view[key] = Number(value);
  }
  view.zoom = Math.max(0.05, view.zoom);
  return view;
}
