// The moving timeline on the home page. It reads the packs from the page and builds everything from them.
// To add a pack, copy one <article class="pack"> in index.html. Nothing in this file has to change.
// Pictures: /scenes/<id>.webp (1600x900), <id>-s.webp (small) and <id>-z.webp (depth: white is near).
{
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const TRACKS = { shake: "Shakes", text: "Text", effect: "Effects", move: "Transitions", mix: "Mixed packs" };
  const KINDS = Object.keys(TRACKS);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const soft = (t) => t * t * (3 - 2 * t);

  const read = [...document.querySelectorAll(".pack")].map((el) => ({
    id: el.id,
    kind: el.dataset.kind,
    fx: el.dataset.fx,
    scene: el.dataset.scene || el.id,
    name: el.querySelector("h3").textContent,
    text: el.querySelector("p").textContent,
    words: (el.textContent + " " + TRACKS[el.dataset.kind]).toLowerCase(),
    files: el.querySelector(".files").href,
    video: el.querySelector(".video").href,
  }));
  // Spread every track over the whole edit, so the colours keep changing.
  const packs = KINDS.flatMap((k) => read.filter((p) => p.kind === k).map((p, i, all) => ({ ...p, when: (i + 0.5) / all.length })))
    .sort((a, b) => a.when - b.when);
  const N = packs.length;

  const reel = $("reel"), view = $("view"), canvas = $("world"), editor = $("editor"), strip = $("strip"), hud = $("hud"), intro = $("intro");
  reel.hidden = false;

  // ---- Where we are ----------------------------------------------------------
  // The page scrolls normally. One step of scrolling is one pack; step 0 is the wall with every pack.
  let step = 1, goal = 0, pos = 0, speed = 0, now = -1, hitAt = -9, lit = 0, W = 1, H = 1, portrait = false, timer = 0;
  const top = () => reel.getBoundingClientRect().top + scrollY;
  const smoothly = () => (calm.matches ? "auto" : "smooth");
  const go = (i, how) => scrollTo({ top: top() + (clamp(i, -1, N - 1) + 1) * step, behavior: how || smoothly() });
  const target = () => clamp((scrollY - top()) / step, 0, N) - 1;
  const inReel = () => scrollY < top() + (N + 0.6) * step;

  // ---- The editor at the bottom ----------------------------------------------
  let clipW = 160;
  const clips = packs.map((p, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "clip";
    b.style.setProperty("--c", `var(--${p.kind})`);
    b.style.setProperty("--pic", `url(/scenes/${p.scene}-s.webp)`);
    b.style.gridArea = `${KINDS.indexOf(p.kind) + 1} / ${i + 1}`;
    b.append(Object.assign(document.createElement("span"), { textContent: p.name }));
    b.addEventListener("click", () => { if (!dragged) { pause(); i === now ? hit() : go(i); } });
    b.addEventListener("focus", () => { if (b.matches(":focus-visible") && i !== now) { pause(); go(i); } });
    return b;
  });
  strip.append(...clips);
  $("tracknames").append(...KINDS.map((k) => Object.assign(document.createElement("span"), { textContent: TRACKS[k] })));

  function select(i) {
    if (i === now) return;
    now = i;
    clips.forEach((c, n) => (n === i ? c.setAttribute("aria-current", "true") : c.removeAttribute("aria-current")));
    const on = i >= 0;
    hud.classList.toggle("on", on); intro.classList.toggle("on", !on);
    hud.inert = !on;
    if (!on) return;
    const p = packs[i];
    view.style.setProperty("--c", `var(--${p.kind})`);
    $("track").textContent = TRACKS[p.kind];
    $("name").textContent = p.name;
    $("text").textContent = p.text;
    $("files").href = p.files;
    $("video").href = p.video;
    $("still").src = `/scenes/${p.scene}.webp`;
    hud.classList.remove("in"); void hud.offsetWidth; hud.classList.add("in");
    hit();
  }
  function hit() { hitAt = performance.now() / 1000; wake(); }

  function pause() {
    clearInterval(timer); timer = 0;
    $("play").setAttribute("aria-label", "Play all packs"); $("icon").setAttribute("d", "M5 3L18 10L5 17Z");
  }
  function start() {
    $("play").setAttribute("aria-label", "Pause"); $("icon").setAttribute("d", "M4 3H8V17H4ZM12 3H16V17H12Z");
    go(now >= N - 1 ? 0 : now + 1);
    timer = setInterval(() => { if (document.hidden) return; if (!inReel() || now >= N - 1) return pause(); go(now + 1); }, 2800);
  }
  $("play").addEventListener("click", () => (timer ? pause() : start()));
  $("prev").addEventListener("click", () => { pause(); go(now - 1); });
  $("next").addEventListener("click", () => { pause(); go(now + 1); });
  $("wall").addEventListener("click", () => { pause(); go(-1); });
  $("again").addEventListener("click", () => { pause(); hit(); });

  const find = $("find");
  const matches = () => { const q = find.value.trim().toLowerCase(); return packs.map((p) => p.words.includes(q)); };
  let shown = packs.map(() => true);
  find.addEventListener("input", () => {
    shown = matches();
    clips.forEach((c, i) => c.classList.toggle("off", !shown[i]));
    const first = shown.indexOf(true);
    $("none").hidden = first >= 0;
    pause();
    if (find.value.trim() && first >= 0) go(first);
    wake();
  });
  find.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    let i = now;
    for (let n = 0; n < N; n++) { i = (i + 1 + N) % N; if (shown[i]) return go(i); }
  });

  addEventListener("keydown", (e) => {
    if (e.target === find || !inReel() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "ArrowRight") { e.preventDefault(); pause(); go(now + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); pause(); go(now - 1); }
  });
  // Sideways: a trackpad swipe, a finger or a mouse drag all move the same scroll position.
  view.addEventListener("wheel", (e) => {
    pause();
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); scrollBy({ top: e.deltaX * 1.4, behavior: "instant" }); }
  }, { passive: false });
  let drag = null, dragged = false;
  view.addEventListener("pointerdown", (e) => {
    dragged = false;
    if (e.button || e.target.closest("a, input, .transport, #hud button")) return;
    drag = { x: e.clientX, from: scrollY, at: Math.round(target()) };
  });
  addEventListener("pointermove", (e) => {
    aimX = e.pointerType === "mouse" ? (e.clientX / W - 0.5) * 2 : 0;
    aimY = e.pointerType === "mouse" ? (e.clientY / H - 0.5) * 2 : 0;
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!dragged && Math.abs(dx) > 6) { dragged = true; pause(); view.classList.add("dragging"); }
    if (dragged) scrollTo({ top: drag.from - (dx / (portrait ? W * 0.62 : clipW * 1.6)) * step, behavior: "instant" });
  });
  function drop(e) {
    if (!drag) return;
    const dx = e.clientX - drag.x, was = drag.at;
    drag = null; view.classList.remove("dragging");
    if (!dragged) return;
    const near = Math.round(target());
    if (e.type === "pointerup") go(near === was && Math.abs(dx) > 40 ? was - Math.sign(dx) : near);
    setTimeout(() => (dragged = false), 0);
  }
  addEventListener("pointerup", drop); addEventListener("pointercancel", drop);
  let aimX = 0, aimY = 0, lookX = 0, lookY = 0;

  canvas.addEventListener("click", (e) => {
    if (dragged) return;
    const x = (e.clientX / W) * 2 - 1, y = 1 - (e.clientY / H) * 2;
    let best = -1, near = 1e9;
    boxes.forEach((b, i) => { if (b && x > b[0] && x < b[1] && y > b[2] && y < b[3] && b[4] < near) { near = b[4]; best = i; } });
    if (best < 0) return;
    pause(); best === now ? hit() : go(best);
  });

  const fromLink = () => packs.findIndex((p) => "#" + p.id === location.hash);
  addEventListener("hashchange", () => { const i = fromLink(); if (i >= 0) { pause(); go(i, "instant"); } });

  // ---- What each effect does to the picture ----------------------------------
  // t: seconds since the pack was selected. o: x, y (move), r (turn), z (zoom), split (colours apart),
  // blur (sideways), glitch, wave, flash, trail. Shakes start on the cut and fade.
  const fade = (t, d, p = 1.6) => Math.pow(clamp(1 - t / d), p);
  const jolt = (o, t, d, x, y, r, z, hz, p) => {
    const k = fade(t, d, p), a = Math.floor(t * hz), f = soft((t * hz) % 1), n = (i, s) => Math.sin(i * 12.99 + s * 78.23) ;
    const at = (s) => mix(n(a, s), n(a + 1, s), f) * k;
    o.x += at(1) * x; o.y += at(2) * y; o.r += at(3) * r; o.z += z * k; o.split += 0.35 * k * x * 10;
  };
  const FX = {
    aggressive: (o, t) => { jolt(o, t, 0.8, 0.07, 0.06, 0.09, 0.28, 24); o.flash += 0.5 * fade(t, 0.35); },
    xy: (o, t) => { const k = fade(t, 1), a = Math.floor(t * 6) % 2, s = Math.sin(t * 95); o.x += a ? 0 : s * 0.08 * k; o.y += a ? s * 0.1 * k : 0; o.z += 0.18 * k; o.split += 0.2 * k; },
    best: (o, t) => { jolt(o, t % 0.6, t < 1.2 ? 0.55 : 0.01, 0.05, 0.06, 0.07, 0.2, 20); },
    spam: (o, t) => jolt(o, t, 1.7, 0.03, 0.035, 0.025, 0.1, 30, 0.4),
    youth: (o, t) => { const k = fade(t, 1); o.r += Math.sin(t * 34) * 0.12 * k; o.z += 0.3 * k * Math.abs(Math.cos(t * 17)); o.split += 0.25 * k; },
    glow: (o, t) => { o.flash += 0.75 * fade(t, 1.1); o.z += 0.12 * fade(t, 1.1, 3); o.split += 0.3 * fade(t, 0.8); },
    textshake: (o, t) => { jolt(o, t, 1, 0.05, 0.08, 0.12, 0.35, 22); },
    rise: (o, t) => { o.wave += fade(t, 1.6, 1.4); o.y -= 0.25 * fade(t, 1, 3); o.z += 0.15 * fade(t, 1.2, 3); },
    watermark: (o, t) => { o.wave += 0.8 * fade(t, 1.8); o.flash += 0.25 * fade(t, 0.8); },
    burst: (o, t) => { o.z += 0.9 * fade(t, 0.7, 3); o.flash += 0.6 * fade(t, 0.4); o.split += 0.8 * fade(t, 0.7); },
    ghost: (o, t) => { o.trail += fade(t, 1.6, 1.2); o.x += Math.sin(t * 5) * 0.03 * fade(t, 1.6); },
    glitch: (o, t) => { o.glitch += t < 0.7 ? 1 : 0; o.split += 0.9 * fade(t, 0.7, 0.6); o.z += 0.1 * fade(t, 0.7); },
    slide: (o, t) => { const k = fade(t, 0.9, 4); o.x += k * 2; o.blur += k * 1.6; },
    vsp: (o, t) => { jolt(o, t, 0.7, 0.07, 0.03, 0.05, 0.3, 22); o.trail += 0.6 * fade(t, 0.9); o.flash += 0.4 * fade(t, 0.4); },
    mega: (o, t) => { jolt(o, t, 0.8, 0.05, 0.05, 0.06, 0.4, 20); o.flash += 0.5 * fade(t, 0.5); },
    grade: (o, t) => { o.z += 0.5 * fade(t, 1.1, 3); o.blur += 0.5 * fade(t, 0.6); o.flash += 0.3 * fade(t, 0.9); },
    anitok: (o, t) => { jolt(o, t, 0.8, 0.03, 0.08, 0.07, 0.3, 22); o.flash += 0.35 * fade(t, 0.6); },
  };

  // ---- 3D --------------------------------------------------------------------
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "high-performance" });
  const VERT = `#version 300 es
  in vec2 p; uniform mat4 m; uniform vec2 grow; out vec2 v;
  void main(){ v = p * grow; gl_Position = m * vec4(v, 0., 1.); }`;
  const FRAG = `#version 300 es
  precision highp float;
  in vec2 v; out vec4 o;
  uniform sampler2D pic, deep; uniform int mode; uniform float bright, focus, time, aspect, edge, fog;
  uniform vec2 par, res; uniform vec3 tint; uniform vec4 mv, fx, fy; // mv: x y r z, fx: split blur glitch wave, fy: flash trail lod sweep
  float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
  vec2 mirror(vec2 u){ return 1. - abs(1. - mod(u, 2.)); }
  vec2 cover(vec2 u){ float k = aspect / 1.7778; return k < 1. ? vec2((u.x - .5) * k + .5, u.y) : vec2(u.x, (u.y - .5) / k + .5); }
  vec3 tex(vec2 u, float l){ return textureLod(pic, cover(mirror(u)), l).rgb; }
  void main(){
    vec2 s = v * .5 + .5; s.y = 1. - s.y;
    if (mode == 1) { // light that a panel throws around itself
      vec2 q = v; float d = length(max(abs(q) - .75, 0.)); float a = exp(-d * d * 5.5) * smoothstep(1.9, .7, max(abs(q.x), abs(q.y)));
      o = vec4(textureLod(pic, clamp(s, .08, .92), 6.).rgb * a * bright, 0.); return;
    }
    vec2 u = s - .5; u.y /= aspect;
    float c = cos(mv.z), n = sin(mv.z); u = mat2(c, n, -n, c) * u / (1. + mv.w);
    u.y *= aspect; u += .5 - mv.xy;
    if (fx.z > 0.) { float t = floor(time * 14.), row = floor(s.y * 14.); u.x += step(.55, rnd(vec2(row, t))) * (rnd(vec2(t, row)) - .5) * .35 * fx.z; }
    u += fx.w * .035 * vec2(sin(u.y * 26. + time * 9.), sin(u.x * 18. + time * 8.));
    vec2 w = u; for (int i = 0; i < 3; i++) w = u + par * (textureLod(deep, cover(mirror(w)), 1.).r - .45);
    float l = fy.z; vec3 k = vec3(0.);
    float reach = abs(fx.y) + fx.x * .06 + fy.y;
    if (reach < .004) k = tex(w, l);
    else for (int i = 0; i < 9; i++) { // blur, split colours and ghosts in one pass
      float f = float(i) / 8. - .5; vec2 q = w + vec2(f * fx.y * .5, 0.); float e = fx.x * .045;
      vec3 a = vec3(tex(q + vec2(e, 0.), l).r, tex(q, l).g, tex(q - vec2(e, 0.), l).b);
      k += (fy.y > .01 ? mix(a, max(a * .8, tex(w + vec2((f + .5) * .34 * fy.y, 0.), l + 1.) * (.9 - f)), clamp(fy.y * 1.5, 0., 1.)) : a) / 9.;
    }
    k *= 1. + fy.x * 2.2; k += tint * fy.x * .25;
    k += (vec3(.6) + tint) * exp(-pow((s.x + s.y * .25 - fy.w) * 9., 2.)) * .35;
    vec2 g = min(s, 1. - s) * vec2(aspect, 1.); float rim = min(g.x, g.y);
    k = mix(k, vec3(.95) , (1. - smoothstep(.006, .010, rim)) * (mode == 0 ? focus * .9 : 0.));
    float a = 1.;
    if (mode == 2) { a = .42 * exp((s.y - 1.) * 2.4); a *= .85 + .15 * sin(s.y * 160. + time * 1.4 + sin(s.x * 24.)); }
    vec2 aa = fwidth(s) * 1.2; a *= smoothstep(0., aa.x, min(s.x, 1. - s.x)) * smoothstep(0., aa.y, min(s.y, 1. - s.y));
    o = vec4(k * bright * a, mode == 2 ? a : a);
  }`;
  const BACK_V = `#version 300 es
  in vec2 p; out vec2 v; void main(){ v = p; gl_Position = vec4(p, 0., 1.); }`;
  const BACK_F = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform vec3 tint; uniform float line, beam, up, ratio, time;
  void main(){
    float y = v.y - line; vec3 c = vec3(.018, .019, .02);
    float side = exp(-pow((v.x - beam) * ratio * .55, 2.));
    c += tint * (y > 0. ? .16 * exp(-y * 2.6) : .13 * exp(y * 3.4)) * side * up;
    c += tint * .10 * exp(-abs(y) * 26.) * side * up;
    o = vec4(c, 1.);
  }`;
  const DUST_V = `#version 300 es
  in vec4 d; uniform mat4 m; uniform float time, dpr, camx, close; out float a;
  void main(){ vec3 q = d.xyz; q.x = mod(q.x + time * .05 * d.w - camx + 9., 18.) - 9. + camx; q.y += .25 * sin(time * .3 + d.w * 20.);
    gl_Position = m * vec4(q, 1.); float z = gl_Position.w; gl_PointSize = clamp((1.5 + d.w * 5.) * dpr * 4. / z, 1., 26. * dpr); a = (.12 + .5 * d.w) * smoothstep(.4, 2.5, z) * smoothstep(16., 6., z) * (close + .25); }`;
  const DUST_F = `#version 300 es
  precision highp float; in float a; out vec4 o; uniform vec3 tint;
  void main(){ float r = length(gl_PointCoord - .5) * 2.; o = vec4((tint * .7 + .3) * a * smoothstep(1., .1, r) * .55, 0.); }`;

  const prog = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); }
    gl.linkProgram(p);
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  };
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  const lens = (f, a, n, z) => new Float32Array([f / a, 0, 0, 0, 0, f, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, (2 * z * n) / (n - z), 0]);
  const place = (x, y, z, ry, sx, sy, rz = 0) => { const c = Math.cos(ry), s = Math.sin(ry), d = Math.cos(rz), e = Math.sin(rz); return new Float32Array([c * d * sx, e * sx, -s * d * sx, 0, -c * e * sy, d * sy, s * e * sy, 0, s, 0, c, 0, x, y, z, 1]); };

  let P, B, D, quad, dust, blank, boxes = [], raf = 0, last = 0, w = 0, tint = [1, 0.4, 0.3], scale = 1, slow = 0;
  const DUST = 260, GAP = 4.5;
  const colours = {};
  for (const k of KINDS) { const h = getComputedStyle(document.documentElement).getPropertyValue("--" + k).trim(); colours[k] = [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)); }

  function texture(url, done, px) {
    const t = gl.createTexture(), img = new Image();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(px || [20, 20, 22, 255]));
    img.decoding = "async";
    img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      for (const s of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, s, gl.CLAMP_TO_EDGE);
      done?.(t, img.naturalWidth); wake();
    };
    img.src = url;
    return t;
  }
  function setup() {
    P = prog(VERT, FRAG); B = prog(BACK_V, BACK_F); D = prog(DUST_V, DUST_F);
    const vao = (pr, name, data, size) => { const a = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); const l = gl.getAttribLocation(pr.p, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); return a; };
    const q = [-1, -1, 1, -1, -1, 1, 1, 1];
    quad = vao(P, "p", q, 2); B.quad = vao(B, "p", q, 2);
    dust = vao(D, "d", Array.from({ length: DUST }, () => [Math.random() * 18 - 9, Math.random() * 4.6 - 0.9, Math.random() * 7 - 3, Math.random() ** 3]).flat(), 4);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const p of packs) { p.small = texture(`/scenes/${p.scene}-s.webp`); p.wide = 480; p.deep = null; p.big = null; p.asked = false; }
    blank = texture("data:,", null, [115, 115, 115, 255]);
  }
  // The large picture and its depth are only fetched when a pack comes close.
  function fetchBig(p) {
    if (p.asked) return;
    p.asked = true;
    texture(`/scenes/${p.scene}.webp`, (t, wide) => { p.big = t; p.wide = wide; });
    texture(`/scenes/${p.scene}-z.webp`, (t) => { p.deep = t; });
  }

  function size() {
    if (!view.clientHeight) return;
    W = view.clientWidth; H = view.clientHeight; portrait = W < 760;
    step = Math.round(H * (portrait ? 0.55 : 0.7));
    reel.style.height = H + step * (N + 0.4) + "px";
    clipW = portrait ? 118 : 168;
    strip.style.setProperty("--w", clipW + "px");
    if (gl) { const d = Math.min(devicePixelRatio || 1, portrait ? 2 : 1.75) * scale; canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); gl.viewport(0, 0, canvas.width, canvas.height); }
    wake();
  }

  function draw(t, dt) {
    const still = calm.matches, ease = still ? 1 : 1 - Math.exp(-dt * 7);
    // Stay on each pack for a while, then move quickly to the next one.
    const g = Math.floor(goal), f = goal - g, held = still ? Math.round(goal) : g + mix(f, f < 0.5 ? 8 * f ** 4 : 1 - 8 * (1 - f) ** 4, 0.75);
    const before = pos; pos += (held - pos) * ease;
    if (Math.abs(held - pos) < 0.0004) pos = held;
    speed = still ? 0 : mix(speed, dt > 0 ? (pos - before) / dt : 0, 0.35);
    select(Math.round(pos));
    w = soft(clamp(pos + 1)); // 0: the wall, 1: on the reel
    lookX += (aimX - lookX) * ease * 0.5; lookY += (aimY - lookY) * ease * 0.5;

    clips.forEach((c, i) => c.style.setProperty("--near", clamp(1 - Math.abs(i - pos)).toFixed(2)));
    strip.style.transform = `translate3d(${(-(pos + 0.5) * clipW).toFixed(1)}px,0,0)`;
    const sec = Math.max(0, (pos + 1) * 2), p2 = (n) => String(Math.floor(n)).padStart(2, "0");
    $("time").textContent = `00:${p2(sec / 60)}:${p2(sec % 60)}:${p2((sec % 1) * 30)}`;
    view.style.setProperty("--out", clamp((scrollY - top() - (N + 0.1) * step) / step).toFixed(3));
    if (!gl) return;

    const c = colours[packs[Math.max(0, now)].kind]; tint = tint.map((v, i) => mix(v, c[i], still ? 1 : 1 - Math.exp(-dt * 5)));
    const asp = W / H, foc = 2.1, ph = 1, pasp = portrait ? 1.4 : 1.7778, pw = ph * pasp;
    // Camera. x follows the reel; the wall is seen from far away.
    const rows = KINDS.length, gx = pw * 2 * 1.06, gy = 2.16;
    const wallX = (i) => (i - (N - 1) / 2) * gx * 0.36, wallY = (i) => (rows / 2 - 0.5 - KINDS.indexOf(packs[i].kind)) * gy;
    const px = Math.max(0, pos), reelX = px * GAP * (portrait ? 0.72 : 1);
    const need = portrait ? (pw * foc) / (asp * 0.94) : Math.max((ph * foc) / 0.545, (pw * foc) / (asp * 0.575));
    const wallNeed = portrait ? (rows * gy * foc) / (2 * 0.62) : Math.max(((N * 0.36 + 0.7) * gx * foc) / (2 * asp * 1.12), (rows * gy * foc) / (2 * 0.8));
    const wallTurn = portrait ? -0.5 : -0.62, drift = still ? 0 : Math.sin(t * 0.12) * (portrait ? 5 : 1.6);
    const breathe = still ? 0 : Math.sin(t * 0.35) * 0.05;
    const shiftX = mix(0, portrait ? 0 : -asp * 0.25, w), shiftY = mix(portrait ? 0.4 : 0.2, portrait ? 0.47 : 0.33, w);
    const cz = mix(wallNeed, need, w) * (1 + clamp(Math.abs(speed) * 0.05, 0, 0.25)) + breathe * 0.4;
    const cx = mix(0, reelX, w) + lookX * 0.25 + breathe, cy = -lookY * 0.12 * w;
    const roll = clamp(speed * 0.012, -0.05, 0.05), yaw = clamp(-speed * 0.03, -0.14, 0.14) - lookX * 0.02;
    const proj = lens(foc, asp, 0.1, 200); proj[8] = shiftX / asp; proj[9] = -shiftY;
    const V = mul(place(0, 0, 0, -yaw, 1, 1, -roll), new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -cx, -cy, -cz, 1])), M = mul(proj, V);

    gl.bindVertexArray(B.quad); gl.useProgram(B.p); gl.disable(gl.BLEND);
    const floorY = -ph - 0.16, hz = mix(-1.4, shiftY + (floorY * foc) / (cz + 3), w);
    gl.uniform3fv(B.u.tint, tint); gl.uniform1f(B.u.line, hz); gl.uniform1f(B.u.beam, -shiftX / asp); gl.uniform1f(B.u.up, mix(0.35, 1, w)); gl.uniform1f(B.u.ratio, asp);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.BLEND);

    gl.useProgram(P.p); gl.bindVertexArray(quad); gl.uniform1i(P.u.pic, 0); gl.uniform1i(P.u.deep, 1); gl.uniform1f(P.u.time, t % 100); gl.uniform1f(P.u.aspect, pasp);
    boxes = [];
    const list = packs.map((_, i) => i).filter((i) => w < 0.999 || Math.abs(i - pos) < 3.6).sort((a, b) => Math.abs(b - pos) - Math.abs(a - pos));
    const since = t - hitAt;
    for (const i of list) {
      const p = packs[i], d = i - Math.max(0, pos), near = clamp(1 - Math.abs(i - pos)), n = soft(near);
      if (w > 0.4 && Math.abs(d) < 1.6) fetchBig(p);
      const sideX = Math.sign(d) * soft(clamp(Math.abs(d))) * (portrait ? 0.1 : 0.35);
      const wx = wallX(i) + drift, x = mix(wx * Math.cos(wallTurn), i * GAP * (portrait ? 0.72 : 1) + sideX, w), y = mix(wallY(i), 0, w), z = mix(-wx * Math.sin(wallTurn), -clamp(Math.abs(d), 0, 3) * 1.5, w);
      const turn = mix(wallTurn, -clamp(d, -1.4, 1.4) * 0.42, w);
      const o = { x: 0, y: 0, r: 0, z: 0, split: 0, blur: 0, glitch: 0, wave: 0, flash: 0, trail: 0 };
      if (i === now && !still && since < 3) (FX[p.fx] || FX.burst)(o, since);
      const rush = clamp(Math.abs(speed) * 0.07, 0, 0.5) * w; o.blur += rush; o.split += rush * 0.8;
      const wallLight = shown[i] ? 0.8 : 0.08, light = mix(wallLight, (shown[i] ? 1 : 0.35) * mix(0.16, 1, n), w);
      const hop = i === now ? 1 : 0, m = place(x + o.x * 0.7 * hop, y + o.y * 0.7 * hop, z, turn, pw, ph, o.r * 0.35);
      const mvp = mul(M, m), big = p.big && w > 0.3;
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, p.deep || blank);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, big ? p.big : p.small);
      const lod = Math.log2(p.wide / 480) * (big ? 1 : 0), dim = (1 - n) * w * 1.6;
      gl.uniform2f(P.u.par, (still ? 0 : (d * 0.04 + lookX * 0.022 + Math.sin(t * 0.5 + i) * 0.012) * w), still ? 0 : (lookY * 0.018 + Math.cos(t * 0.4 + i) * 0.007) * w);
      gl.uniform3fv(P.u.tint, colours[p.kind]); gl.uniform1f(P.u.focus, n * w);
      gl.uniform4f(P.u.mv, o.x, o.y, o.r, o.z + 0.05 + 0.02 * (still ? 0 : Math.sin(t * 0.3 + i)));
      gl.uniform4f(P.u.fx, o.split, o.blur, o.glitch, o.wave);
      const quadDraw = (mode, mat, gr, br, l) => { gl.uniform1i(P.u.mode, mode); gl.uniformMatrix4fv(P.u.m, false, mat); gl.uniform2f(P.u.grow, gr, gr); gl.uniform1f(P.u.bright, br); gl.uniform4f(P.u.fy, o.flash, o.trail, l, i === now && !still ? since * 1.5 - 0.4 : -9); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      const down = mul(M, place(x + o.x * 0.7 * hop, 2 * floorY - y - o.y * 0.7 * hop, z, turn, pw, -ph, -o.r * 0.35));
      if (n > 0.02 && w > 0.05) { quadDraw(1, mvp, 1.9, 0.5 * n * w * (1 + o.flash), 0); }
      if (w > 0.05) quadDraw(2, down, 1, light * w * 0.9, 2.2 + lod);
      quadDraw(0, mvp, 1, light, dim);
      const at = (u, v) => { const k = mvp[3] * u + mvp[7] * v + mvp[15]; return [(mvp[0] * u + mvp[4] * v + mvp[12]) / k, (mvp[1] * u + mvp[5] * v + mvp[13]) / k, k]; };
      const q = [at(-1, -1), at(1, -1), at(-1, 1), at(1, 1)];
      if (q.every((v) => v[2] > 0)) boxes[i] = [Math.min(...q.map((v) => v[0])), Math.max(...q.map((v) => v[0])), Math.min(...q.map((v) => v[1])), Math.max(...q.map((v) => v[1])), Math.abs(i - pos)];
    }
    gl.useProgram(D.p); gl.bindVertexArray(dust);
    gl.uniformMatrix4fv(D.u.m, false, M); gl.uniform1f(D.u.time, still ? 0 : t % 1000); gl.uniform1f(D.u.dpr, canvas.width / W); gl.uniform1f(D.u.camx, cx); gl.uniform1f(D.u.close, w); gl.uniform3fv(D.u.tint, tint);
    gl.drawArrays(gl.POINTS, 0, DUST);
  }

  // ---- Run only while it can be seen -------------------------------------------
  let visible = true, count = 0;
  const wake = () => { if (!raf && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } };
  function tick(ms) {
    raf = 0;
    const t = ms / 1000, dt = last ? Math.min(0.05, t - last) : 0.016;
    // A slow phone gets fewer pixels instead of a stutter.
    if (last && gl && t - last > 0.026 && t - last < 0.5) slow++; else slow = Math.max(0, slow - 0.5);
    if (slow > 24 && scale > 0.5) { scale -= 0.17; slow = 0; size(); }
    last = t; goal = target(); draw(t, dt); count++;
    if (visible && !document.hidden && (!calm.matches || Math.abs(goal - pos) > 0.001)) raf = requestAnimationFrame(tick);
  }
  addEventListener("scroll", wake, { passive: true });
  addEventListener("resize", size);
  document.addEventListener("visibilitychange", wake);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(view);

  if (gl) {
    try { setup(); view.classList.add("live"); } catch (e) { console.warn("3D is off:", e.message); }
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); view.classList.remove("live"); });
    canvas.addEventListener("webglcontextrestored", () => { setup(); view.classList.add("live"); size(); });
  }
  size(); select(-1); hud.classList.remove("on"); intro.classList.add("on");
  // The browser jumps to the pack in the list below by itself, so go to the timeline again once it has loaded.
  const open = () => { if (fromLink() >= 0) go(fromLink(), "instant"); };
  open();
  addEventListener("load", () => setTimeout(open, 60), { once: true });
  wake();
}
