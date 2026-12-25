// What a right answer feels like: ink from where you pressed, a ripple through a grid of dots, and a note that climbs with every one in a row.
// The page and the TikTok add-on share this file.
var JOY = (() => {
const HOT = "#ff4f00", still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let home = null, cv = null, g = null, W = 0, H = 0, raf = 0, was = 0, bits = [], rings = [], lastArt = -1, press = { x: 0, y: 0, t: -1e9 };
addEventListener("pointerdown", e => { press = { x: e.clientX, y: e.clientY, t: performance.now() }; }, { capture: true, passive: true });
try { CSS.registerProperty({ name: "--joy", syntax: "<length>", inherits: false, initialValue: "1600px" }); } catch {}

const LOOK = `
.joy{--joy:1600px;background-image:radial-gradient(circle at var(--jx) var(--jy),var(--ink) var(--joy),#0000 calc(var(--joy) + 1px))!important;animation:joy-ink .4s cubic-bezier(.3,.55,.35,1),joy-pop .46s cubic-bezier(.3,1.5,.5,1)}
@keyframes joy-ink{0%{--joy:0px;background-color:var(--pan);color:var(--ink)}28%{color:var(--bg)}99%{background-color:var(--pan)}}
@keyframes joy-pop{0%{scale:.965}40%{scale:1.035}72%{scale:.995}}
.joy-tick{display:block;width:16px;height:16px;overflow:visible}.joy-tick path{fill:none;stroke:${HOT};stroke-width:2.8;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:20;animation:joy-tick .3s .06s cubic-bezier(.5,0,.3,1) backwards}
@keyframes joy-tick{from{stroke-dashoffset:20}}
.joy-num{display:inline-block;transform-origin:0 80%;animation:joy-num .55s cubic-bezier(.3,1.5,.5,1)}@keyframes joy-num{0%{scale:.8}35%{scale:var(--jn,1.5);color:${HOT}}70%{color:${HOT}}}
.joy-pill{position:fixed;z-index:2147483001;pointer-events:none;translate:-50% -100%;margin:0;padding:4px 15px;border-radius:20px;background:${HOT};color:#0d0e10;font-weight:600;font-size:17px;line-height:1.5;white-space:nowrap;animation:joy-pill .95s both}
@keyframes joy-pill{0%{opacity:0;transform:translateY(6px) scale(.5)}16%{opacity:1;transform:translateY(-30px) scale(1.12)}26%{transform:translateY(-32px) scale(1)}72%{opacity:1;transform:translateY(-44px)}100%{opacity:0;transform:translateY(-60px)}}
.joy-shout{position:fixed;inset:0;z-index:2147483001;pointer-events:none;display:grid;place-items:center}
.joy-shout div{width:clamp(200px,36vmin,280px);aspect-ratio:1;border-radius:50%;background:${HOT};color:#0d0e10;display:grid;align-content:center;justify-items:center;animation:joy-shout .98s both}
.joy-shout b{font-size:clamp(104px,19vmin,148px);font-weight:500;line-height:.86;letter-spacing:-.065em;font-variant-numeric:tabular-nums;margin-left:-.06em}.joy-shout span{font-size:21px;font-weight:600;line-height:1.3}
@keyframes joy-shout{0%{transform:scale(0)}17%{transform:scale(1.12)}26%{transform:scale(1)}80%{transform:scale(1)}100%{transform:scale(0)}}
@media(prefers-reduced-motion:reduce){.joy,.joy-tick path,.joy-num,.joy-pill,.joy-shout div{animation:none!important}}`;
let sheet = null;
function stage() { // drawn over everything, and never in the way of a click
  const to = home || document.body;
  if (!cv) { cv = document.createElement("canvas"); cv.setAttribute("aria-hidden", "true"); cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483000"; g = cv.getContext("2d"); sheet = new CSSStyleSheet; sheet.replaceSync(LOOK); }
  if (cv.parentNode !== to) { to.append(cv); const r = to.getRootNode(); if (!r.adoptedStyleSheets.includes(sheet)) r.adoptedStyleSheets = [...r.adoptedStyleSheets, sheet]; }
  const d = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); } g.setTransform(d, 0, 0, d, 0, 0);
}

// ---------- dots ----------
const ART = ["....####.....|..########...|.###########.|#############|#############|.###########.", ".###...###.|###########|###########|###########|.#########.|..#######..|...#####...|....###....|.....#.....", ".....#.....|.....#.....|....###....|###########|.#########.|..#######..|..#######..|.###...###.|.#.......#.", "#....#....#|##..###..##|###########|###########|.#########.|.#########.", "..#######..|.#########.|###.###.###|###########|###########|##.#####.##|###.....###|.#########.|..#######..", "....####|...####.|..####..|.#######|....###.|...###..|..###...|.##.....|.#......", "#.#######.#|#.#######.#|#.#######.#|.#.#####.#.|....###....|.....#.....|...#####..."].map(s => s.split("|"));
function spray(x, y, n, ink, force) {
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * Math.PI * 1.7, v = force * (.35 + Math.random() * .85); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 2.5 + Math.random() * 4, c: i % 5 < 3 ? HOT : ink, t: 0, life: .55 + Math.random() * .4 }); }
}
function draw(x, y) { // the dots snap into a small picture, hold it, then fall
  let k; do k = Math.random() * ART.length | 0; while (k === lastArt); lastArt = k; const a = ART[k], p = 9.5, w = a[0].length;
  x = Math.max(w * p / 2 + 14, Math.min(W - w * p / 2 - 14, x)); y = Math.max(a.length * p + 20, y - 46);
  a.forEach((row, j) => [...row].forEach((c, i) => { if (c === "#") bits.push({ x, y: y + 46, vx: (Math.random() - .5) * 260, vy: -90 - Math.random() * 190, r: 3.9, c: HOT, t: 0, life: 1.25 + Math.random() * .3, tx: x + (i - (w - 1) / 2) * p, ty: y - (a.length - j) * p, hold: .74 }); }));
}
function frame(t) {
  const dt = Math.min(.034, (t - was) / 1e3 || .016); was = t; g.clearRect(0, 0, W, H);
  rings = rings.filter(r => {
    r.r += r.v * dt; const left = 1 - r.r / r.max; if (left <= 0) return false; g.fillStyle = r.c; const s = 20, far = r.r + r.w;
    for (let y = Math.max(s / 2, Math.floor((r.y - far) / s) * s + s / 2); y < Math.min(H + s, r.y + far); y += s) for (let x = Math.max(s / 2, Math.floor((r.x - far) / s) * s + s / 2); x < Math.min(W + s, r.x + far); x += s) {
      const a = 1 - Math.abs(Math.hypot(x - r.x, y - r.y) - r.r) / r.w; if (a <= 0) continue; const q = a * r.size * Math.min(1, left * r.keep); if (q < .5) continue; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill();
    }
    return true;
  });
  bits = bits.filter(b => {
    b.t += dt; if (b.t > b.life) return false;
    if (b.hold && b.t < b.hold) { const k = Math.min(1, dt * 15); b.x += (b.tx - b.x) * k; b.y += (b.ty - b.y) * k; }
    else { b.vx *= 1 - 2.4 * dt; b.vy = b.vy * (1 - 1.6 * dt) + 1250 * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
    const k = (b.life - b.t) / Math.min(.35, b.life); g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.r * Math.min(1, k), 0, 7); g.fill(); return true;
  });
  if (bits.length || rings.length) raf = requestAnimationFrame(frame); else { raf = 0; g.clearRect(0, 0, W, H); }
}

// ---------- sound ----------
const STEP = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; // each right answer in a row is one step up; a wrong one starts you at the bottom again
function mallet(ac, f, at, v) { // a wooden bar: the note, two short overtones
  const t = ac.currentTime + at, out = ac.createGain(); out.gain.value = v; out.connect(ac.destination);
  for (const [m, a, d] of [[1, 1, .5], [4, .22, .11], [9.2, .06, .04]]) { const o = ac.createOscillator(), e = ac.createGain(); o.frequency.value = f * m; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a, t + .002); e.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(e).connect(out); o.start(t); o.stop(t + d + .02); }
}
function note(ac, run, big, art) {
  if (!ac) return; const C = 523.25, up = n => C * 2 ** (n / 12);
  if (big) return [0, 4, 7, 12, 16].forEach((n, i) => mallet(ac, up(n), i * .065, .1));
  const f = up(STEP[Math.min(Math.max(run, 1), STEP.length) - 1]); mallet(ac, f, 0, .11); mallet(ac, f * 1.5, .075, .045);
  if (art) [19, 24, 28].forEach((n, i) => mallet(ac, up(n), .3 + i * .05, .035));
}

// ---------- the moment ----------
const milestone = run => run === 5 || run === 25 || run > 0 && run % 10 === 0;
function words(cls, make, at, ms) { const e = document.createElement(cls === "joy-pill" ? "span" : "div"); e.className = cls; e.setAttribute("aria-hidden", "true"); make(e); if (at) { e.style.left = Math.max(70, Math.min(W - 70, at[0])) + "px"; e.style.top = Math.max(76, at[1]) + "px"; } cv.parentNode.append(e); setTimeout(() => e.remove(), ms); }
// over: what a milestone is centred on. dots: a colour for the second kind of dot, on dark backgrounds. el: what was pressed. run: how many right in a row. ac: sound, or null. ink: fill the button. label: say the run out loud. big: false to never stop for a milestone. wave: a big finish without the number.
function hit({ el = null, run = 1, ac = null, ink = true, label = true, big = true, wave = false, art = true, dots = null, over = null } = {}) {
  const r = el?.getBoundingClientRect(), near = performance.now() - press.t < 900 && (!r || press.x > r.left - 6 && press.x < r.right + 6 && press.y > r.top - 6 && press.y < r.bottom + 6);
  stage(); const x = near ? press.x : r ? r.left + Math.min(r.width / 2, 170) : W / 2, y = near ? press.y : r ? r.top + r.height / 2 : H / 2, loud = big && milestone(run), colour = dots || getComputedStyle(cv.parentNode).color, box = over?.getBoundingClientRect(), mx = box ? box.left + box.width / 2 : W / 2, my = box ? box.top + box.height / 2 : H / 2, picture = art && !loud && !wave && run > 1 && Math.random() < .2;
  note(ac, run, loud || wave, picture); try { navigator.vibrate?.(loud || wave ? [14, 40, 24] : 12); } catch {}
  if (el && ink && r) { el.style.setProperty("--jx", x - r.left + "px"); el.style.setProperty("--jy", y - r.top + "px"); el.classList.remove("joy"); void el.offsetWidth; el.classList.add("joy"); const n = el.querySelector("small"); if (n && /^\d$/.test(n.textContent)) tick(n); }
  if (!still()) {
    const far = Math.hypot(Math.max(x, W - x), Math.max(y, H - y));
    if (loud || wave) { rings.push({ x, y, r: 0, v: 1500, w: 190, max: far + 190, size: 9, keep: 5, c: HOT }); spray(x, y, 54, colour, 760); if (loud) setTimeout(() => { if (cv.isConnected) { spray(mx, my, 60, colour, 820); raf ||= requestAnimationFrame(t => { was = t; frame(t); }); } }, 900); }
    else { rings.push({ x, y, r: 0, v: 720, w: 54, max: 190 + Math.min(run, 9) * 16, size: 5.5, keep: 1.6, c: HOT }); if (picture) draw(x, y); else spray(x, y, 24 + Math.min(run, 10) * 3, colour, 600 + Math.min(run, 10) * 24); }
    raf ||= requestAnimationFrame(t => { was = t; frame(t); });
  }
  if (loud) words("joy-shout", e => { const d = document.createElement("div"), b = document.createElement("b"), s = document.createElement("span"); b.textContent = run; s.textContent = "in a row"; d.append(b, s); d.style.translate = `${mx - W / 2}px ${my - H / 2}px`; e.append(d); }, null, 980);
  else if (label && run > 1 && !picture) words("joy-pill", e => { e.textContent = run + " in a row"; }, [x, y], 950);
  return loud;
}
function tick(e) { const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path"); s.setAttribute("viewBox", "0 0 16 16"); s.setAttribute("class", "joy-tick"); p.setAttribute("d", "M2 8.500 6.200 12.700 14 3.800"); s.append(p); e.replaceChildren(s); }
const bump = e => { if (!e) return; e.classList.remove("joy-num"); void e.offsetWidth; e.classList.add("joy-num"); };
return { hit, bump, milestone, set home(e) { home = e; stage(); } };
})();
