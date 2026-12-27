// Builds the timeline from the pack list on the page, and plays an effect on the test clip.
// To add a pack, copy one <article class="pack"> in index.html. Nothing in this file has to change.
{
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const TRACKS = { shake: "Shakes", text: "Text", effect: "Effects", move: "Transitions", mix: "Mixed packs" };

  const packs = [...document.querySelectorAll(".pack")].map((el) => ({
    id: el.id,
    kind: el.dataset.kind,
    fx: el.dataset.fx,
    name: el.querySelector("h3").textContent,
    text: el.querySelector("p").textContent,
    words: (el.textContent + " " + TRACKS[el.dataset.kind]).toLowerCase(),
    files: el.querySelector(".files").href,
    video: el.querySelector(".video").href,
  }));
  const order = Object.keys(TRACKS).flatMap((k) => packs.filter((p) => p.kind === k));

  // ---- Effects -------------------------------------------------------------
  const cam = $("cam"), night = $("night"), flash = $("flash"), word = $("word"), ghosts = [...document.querySelectorAll(".ghost")];
  let running = [];
  const run = (el, frames, ms, more) => running.push(el.animate(frames, { duration: ms, ...more }));

  // A shake that is strong at first and fades. x, y: percent of the picture. rot: degrees.
  function shake(el, { x = 4, y = 3, rot = 2, hits = 14, ms = 600, fade = 1.6, zoom = 0.14, turn } = {}) {
    const f = [];
    for (let i = 0; i <= hits; i++) {
      const d = Math.pow(1 - i / hits, fade), s = i % 2 ? 1 : -1, sideways = !turn || Math.floor(i / 4) % 2 === 0, up = !turn || !sideways;
      f.push({ transform: `translate(${sideways ? s * x * d : 0}%, ${up ? Math.sin(i * 2.4 + 1) * y * d : 0}%) rotate(${s * rot * d}deg) scale(${1 + zoom * (i === hits ? 0 : Math.max(d, 0.25))})` });
    }
    run(el, f, ms);
  }
  // One single flash, never a flicker.
  const light = (max = 0.8, ms = 420) => run(flash, [{ opacity: max }, { opacity: 0 }], ms, { easing: "ease-out" });
  const zoom = (from, ms = 620) => run(cam, [{ transform: `scale(${from})` }, { transform: "none" }], ms, { easing: "cubic-bezier(.1,.9,.2,1)" });
  function letters(text, small) {
    word.className = "layer word" + (small ? " word--small" : "");
    word.replaceChildren(...[...text].map((c) => Object.assign(document.createElement("span"), { textContent: c })));
    run(word, [{ opacity: 1 }, { opacity: 1, offset: 0.88 }, { opacity: 0 }], 1800);
    return [...word.children];
  }
  function trails(step, ms) {
    ghosts.forEach((g, i) => run(g, [{ opacity: 0.5 - i * 0.12, transform: `translateX(${-step * (i + 1)}%) scale(${1 + 0.05 * (i + 1)})` }, { opacity: 0, transform: "none" }], ms, { easing: "ease-out" }));
  }
  const FX = {
    aggressive() { shake(cam, { x: 6, y: 5, rot: 3.5, hits: 16, ms: 640, zoom: 0.22 }); },
    xy() { shake(cam, { x: 6, y: 7, rot: 0, hits: 16, ms: 800, zoom: 0.16, turn: true }); },
    best() { shake(cam, { x: 5, y: 4, hits: 10, ms: 480 }); setTimeout(() => live() && shake(cam, { x: 2.5, y: 5, rot: 4, hits: 12, ms: 620 }), 560); },
    spam() { shake(cam, { x: 2.4, y: 2.4, rot: 1, hits: 44, ms: 1300, fade: 0.35, zoom: 0.09 }); },
    youth() { shake(cam, { x: 2, y: 3, rot: 7, hits: 9, ms: 760, zoom: 0.3 }); },
    glow() { letters("GLOW").forEach((s, i) => run(s, [{ opacity: 0, transform: "scale(2.2)" }, { opacity: 1, transform: "none" }], 420, { delay: i * 90, fill: "backwards", easing: "cubic-bezier(.1,.9,.2,1)" })); },
    textshake() { letters("HIT"); shake(word, { x: 5, y: 5, rot: 8, hits: 18, ms: 900, zoom: 0.35 }); },
    rise() { letters("SMOOTH").forEach((s, i) => run(s, [{ transform: "translateY(4cqw) rotate(12deg)", opacity: 0 }, { transform: "none", opacity: 1 }], 560, { delay: i * 70, fill: "backwards", easing: "cubic-bezier(.1,.9,.2,1)" })); },
    watermark() { letters("@yourname", true).forEach((s, i) => run(s, [{ transform: "translateY(120%)", opacity: 0 }, { transform: "none", opacity: 1 }], 380, { delay: i * 45, fill: "backwards", easing: "ease-out" })); },
    burst() { zoom(1.6); light(0.75); },
    ghost() { trails(5, 1100); shake(cam, { x: 2, y: 1, rot: 0, hits: 6, ms: 500, zoom: 0.08 }); },
    glitch() { trails(3, 700); run(cam, [0, 7, -6, 4, -3, 0].map((x) => ({ transform: `translateX(${x}%) skewX(${x}deg) scale(1.2)` })).concat({ transform: "none" }), 520, { easing: "steps(6)" }); },
    slide() {
      const o = { easing: "cubic-bezier(.7,0,.15,1)" };
      run(cam, [{ transform: "none" }, { transform: "translateX(-100%)", offset: 0.45 }, { transform: "translateX(-100%)", offset: 0.55 }, { transform: "none" }], 1700, o);
      run(night, [{ opacity: 1, transform: "translateX(100%)" }, { opacity: 1, transform: "none", offset: 0.45 }, { opacity: 1, transform: "none", offset: 0.55 }, { opacity: 1, transform: "translateX(100%)" }], 1700, o);
    },
    vsp() { shake(cam, { x: 5, y: 2, rot: 2, hits: 10, ms: 520, zoom: 0.25 }); light(0.6); trails(4, 600); },
    mega() { shake(cam, { x: 5, y: 4, rot: 3, ms: 520 }); light(0.5); setTimeout(() => live() && FX.glow(), 520); },
    grade() { zoom(1.35, 900); run(night, [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], 1700); },
    anitok() { shake(cam, { x: 3, y: 6, rot: 4, hits: 12, ms: 620, zoom: 0.25 }); run(night, [{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], 900); },
  };
  let turn = 0, live = () => true;
  function effect(name) {
    running.forEach((a) => a.cancel());
    running = [];
    const mine = ++turn;
    live = () => mine === turn;
    if (!calm.matches && FX[name]) FX[name]();
  }

  // ---- Timeline ------------------------------------------------------------
  const scrub = $("scrub"), play = $("play"), find = $("find"), line = $("timeline");
  let at = 0, timer = 0;
  const clips = order.map((p, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "clip"; b.textContent = p.name;
    b.style.setProperty("--c", `var(--${p.kind})`);
    b.addEventListener("click", () => { stop(); show(i); reveal(); });
    return b;
  });
  const rows = Object.entries(TRACKS).map(([k, name]) => {
    const row = document.createElement("div"), label = document.createElement("div"), box = document.createElement("div");
    row.className = "track"; label.className = "track__name"; box.className = "track__clips";
    label.textContent = name;
    box.append(...clips.filter((_, i) => order[i].kind === k));
    row.append(label, box);
    return row;
  });
  $("tracks").replaceChildren(...rows);
  scrub.max = order.length - 1;

  function show(i) {
    at = i;
    const p = order[i];
    $("name").textContent = p.name;
    $("text").textContent = p.text;
    $("files").href = p.files;
    $("files").style.setProperty("--c", `var(--${p.kind})`);
    $("video").href = p.video;
    scrub.value = i;
    scrub.setAttribute("aria-valuetext", p.name);
    clips.forEach((c, n) => c.setAttribute("aria-pressed", n === i));
    effect(p.fx);
  }
  // On a phone the test clip can be off the screen when a clip is tapped.
  function reveal() {
    if ($("stage").getBoundingClientRect().top < -40) $("stage").scrollIntoView({ block: "start" });
  }
  function stop() {
    clearInterval(timer); timer = 0;
    line.classList.remove("playing");
    play.setAttribute("aria-label", "Play all packs");
    $("icon").setAttribute("d", "M5 3L18 10L5 17Z");
  }
  function start() {
    line.classList.add("playing");
    play.setAttribute("aria-label", "Pause");
    $("icon").setAttribute("d", "M4 3H8V17H4ZM12 3H16V17H12Z");
    show(at);
    timer = setInterval(() => {
      if (document.hidden) return;
      let next = at;
      do next = (next + 1) % order.length; while (clips[next].hidden && next !== at);
      show(next);
    }, 2000);
  }
  play.addEventListener("click", () => (timer ? stop() : start()));
  scrub.addEventListener("input", () => { stop(); show(+scrub.value); });
  $("again").addEventListener("click", () => { stop(); show(at); });
  find.addEventListener("input", () => {
    const q = find.value.trim().toLowerCase();
    clips.forEach((c, i) => { c.hidden = !order[i].words.includes(q); });
    rows.forEach((r) => { r.hidden = !r.querySelector(".clip:not([hidden])"); });
    $("none").hidden = rows.some((r) => !r.hidden);
  });

  // A link such as alightverse.net/#ghost-effect opens that pack.
  const fromLink = () => order.findIndex((p) => "#" + p.id === location.hash);
  addEventListener("hashchange", () => { const i = fromLink(); if (i >= 0) { stop(); show(i); } });
  line.hidden = false;
  show(Math.max(0, fromLink()));
}
