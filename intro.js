// The opening: a cloud, a drill, and the two become the name. Then the logo flies to its place and the page opens behind it.
// About two seconds. Any key, click or scroll skips it. It never plays in the middle of something, or for people who ask for less motion.
var INTRO = (() => {
const cv = document.getElementById("intro"), mark = document.querySelector(".logo svg"), root = document.documentElement;
const HOT = "#ff4f00", NIGHT = "#0d0e10", PALE = [240, 241, 242];
const HIT = 500, GO = 1540, END = GO + 660; // when the drill lands, when the logo leaves, when it's over
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a))), mix = (a, b, k) => a + (b - a) * k;
const both = k => k < .5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2, out = k => 1 - (1 - k) ** 4, back = k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
const bounce = k => k < .55 ? (k / .55) ** 2 : k < .82 ? 1 - .16 * (1 - ((k - .685) / .135) ** 2) : 1 - .04 * (1 - ((k - .91) / .09) ** 2);
let g = null, W = 0, H = 0, D = 1, raf = 0, t = 0, was = 0, on = false, dots = null, word = null, chips = [], done = null;

// ---------- the two shapes ----------
const paths = [...mark.querySelectorAll("path")].map(p => p.getAttribute("d")), letters = paths[0].replace(/M580\.4 20A[^Z]*Z/, ""); // the dot of the i falls in on its own
function make() {
  word = new Path2D(letters); const probe = document.createElement("canvas").getContext("2d"), to = [], s = 8.7;
  for (let y = s / 2; y < 160; y += s) for (let x = s / 2; x < 711; x += s) if (probe.isPointInPath(word, x, y, "evenodd")) to.push([x, y]);
  // the cloud: three circles on a flat base, the same one that fills in on the Today page, lit from the top left, as a grid of dots
  const puffs = [[-.3, .05, .17], [.02, -.1, .23], [.31, .06, .165]], from = [], p = .0385;
  for (let y = -.36; y < .32; y += p) for (let x = -.53; x < .53; x += p) {
    let deep = Math.max(...puffs.map(([a, b, r]) => r - Math.hypot(x - a, y - b)), .13 - Math.hypot(x - Math.max(-.36, Math.min(.36, x)), y - .14)); if (deep < .006) continue;
    from.push([x, y, p * (.14 + .22 * Math.min(1, deep / .13) + .24 * Math.max(0, Math.min(1, .62 - x * .75 - y * 1.7)))]);
  }
  from.sort((a, b) => a[0] - b[0]); to.sort((a, b) => a[0] + Math.sin(a[1] * 9) * 26 - b[0] - Math.sin(b[1] * 9) * 26); // left stays left, so nothing crosses the screen
  dots = to.map((e, i) => { const c = from[i * from.length / to.length | 0], a = Math.random(), b = Math.random(); return { c, e, a, b, first: i === 0 || (i * from.length / to.length | 0) !== ((i - 1) * from.length / to.length | 0) }; });
  chips = Array.from({ length: 34 }, () => ({ a: -Math.PI / 2 + (Math.random() - .5) * 2.7, v: .5 + Math.random() * 1.15, r: 2 + Math.random() * 4.5, l: 330 + Math.random() * 330 }));
}
function size() { D = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; const w = Math.round(W * D), h = Math.round(H * D); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } g ??= cv.getContext("2d"); g.setTransform(D, 0, 0, D, 0, 0); }
const ball = (x, y, r) => { if (r > .25) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };

// ---------- one moment of it ----------
function scene(t) {
  size(); g.clearRect(0, 0, W, H);
  const wide = Math.min(W * .8, 780), k = wide / 710.5, oy = H / 2 - 88 * k, ox = mix(W / 2 - 471 * k, (W - wide) / 2, both(seg(t, HIT + 40, 1170)));
  const go = seg(t, GO, END), home = go ? mark.getBoundingClientRect() : null, far = Math.hypot(W, H);
  // the stage: night, until it opens as shrinking dots from where the logo is headed
  const open = (x, y) => home ? seg(go, Math.hypot(x - home.left, y - home.top) / far * .5, Math.hypot(x - home.left, y - home.top) / far * .5 + .46) : 0;
  g.fillStyle = NIGHT; if (!go) g.fillRect(0, 0, W, H); else { const s = 24; for (let y = s / 2; y < H + s; y += s) for (let x = s / 2; x < W + s; x += s) { const q = open(x, y); if (!q) g.fillRect(x - s / 2 - .5, y - s / 2 - .5, s + 1, s + 1); else if (q < 1) ball(x, y, s * .73 * (1 - q * q)); } }
  const shake = t > HIT && t < HIT + 220 ? Math.sin(t * .11) * 8 * k * (1 - seg(t, HIT, HIT + 220)) : 0, bx = ox + 460.5 * k, by = oy + 158 * k, solid = seg(t, 1070, 1190), light = `rgb(${PALE})`;
  // the ring of dots the landing sends out
  if (t > HIT && t < HIT + 900) {
    const far2 = Math.max(W, H) * .66, r = (t - HIT) * 1.25, w = 110, s = 20, left = 1 - r / far2, cx = W / 2; g.fillStyle = HOT;
    if (left > 0) for (let y = s / 2; y < H + s; y += s) for (let x = (cx % s); x < W + s; x += s) { const a = 1 - Math.abs(Math.hypot(x - cx, y - by) - r) / w; if (a > 0) ball(x, y, a * 7 * Math.min(1, left * 1.7)); }
  }
  // dots: first the cloud, then the letters
  if (solid < 1) {
    g.fillStyle = light; const cw = 430 * k, cx = W / 2, cy = oy + 84 * k;
    for (const d of dots) {
      const [x, y, r] = d.c, off = Math.hypot(x, y), pop = back(seg(t, off * 330 + d.a * 40, off * 330 + 270 + d.a * 40)), u = both(seg(t, HIT + Math.abs(x) * 260 + d.a * 80, HIT + 430 + Math.abs(x) * 260 + d.a * 80));
      if (!u && !d.first) continue; const sx = cx + x * cw + shake, sy = cy + y * cw + shake * .6;
      if (!u) { ball(sx, sy, r * cw * Math.max(0, pop)); continue; }
      const ex = ox + d.e[0] * k, ey = oy + d.e[1] * k, side = x < 0 ? -1 : 1, mx = sx + side * (30 + d.b * 130) * k, my = sy - (40 + d.a * 150) * k, v = 1 - u;
      ball(v * v * sx + 2 * v * u * mx + u * u * ex, v * v * sy + 2 * v * u * my + u * u * ey, mix(r * cw, 5.1 * k, u) * (1 - solid));
    }
  }
  // chips off the drill
  if (t > HIT && t < HIT + 700) { g.fillStyle = HOT; for (const c of chips) { const a = t - HIT, q = 1 - a / c.l; if (q > 0) ball(W / 2 + Math.cos(c.a) * c.v * a * .75, by + Math.sin(c.a) * c.v * a * .75 + a * a * .0011, c.r * Math.min(1, q * 2) * Math.max(.6, Math.min(1, k))); } }
  // the logo, solid, then on its way to the top of the page
  if (solid) {
    const e = both(seg(t, GO, GO + 500)), hk = home ? home.width / 710.5 : k, z = Math.exp(mix(Math.log(k), Math.log(hk), e)), x = home ? mix(ox, home.left, e) : ox, y = home ? mix(oy, home.top, e) : oy, ink = getComputedStyle(mark).color.match(/[\d.]+/g).slice(0, 3).map(Number), q = go ? open(x + 355 * z, y + 80 * z) : 0;
    const colour = `rgb(${PALE.map((v, i) => Math.round(mix(v, ink[i], q)))})`; g.save(); g.translate(x, y); g.scale(z, z); g.globalAlpha = solid; g.fillStyle = colour; g.fill(word, "evenodd"); g.globalAlpha = 1;
    if (t > 960) { const f = bounce(seg(t, 960, 1420)); g.fillStyle = f < 1 ? HOT : colour; ball(594, mix(-260, 20, f), 13.6); }
    if (t > HIT + 420) { g.fillStyle = HOT; g.fillRect(460.5, 0, 21, 158); } g.restore();
  }
  // the drill: in from the top of the window, through the cloud, and what's left of it is the stem of the d
  if (t > 340 && t <= HIT + 420) {
    const tip = mix(-20, by, seg(t, 340, HIT) ** 1.7), topY = t < HIT ? -20 : mix(-20, oy, out(seg(t, HIT, HIT + 300))), w = 21 * k, x = bx + shake * .4, point = 17 * k * (1 - seg(t, HIT, HIT + 60));
    g.fillStyle = HOT; g.beginPath(); g.moveTo(x, topY); g.lineTo(x + w, topY); g.lineTo(x + w, tip - point); g.lineTo(x + w / 2, tip); g.lineTo(x, tip - point); g.closePath(); g.fill();
    const groove = 1 - seg(t, HIT + 120, HIT + 400); if (groove) { g.save(); g.clip(); g.globalAlpha = groove * .5; g.strokeStyle = NIGHT; g.lineWidth = 3.4 * k; const s = 24 * k; for (let y = topY - s - (t * .55 * k) % s; y < tip + s; y += s) { g.beginPath(); g.moveTo(x - 2, y + s * .75); g.lineTo(x + w + 2, y); g.stroke(); } g.restore(); }
  }
}

// ---------- running it ----------
function rise() { // the page comes up behind the opening stage
  root.classList.remove("opening"); cv.style.pointerEvents = "none";
  [...document.querySelectorAll("#home>section:not([hidden])>:not(style),#home>.tabbar")].slice(0, 6).forEach((e, i) => e.animate([{ opacity: 0, transform: "translateY(46px)" }, { opacity: 1, transform: "none" }], { duration: 560, delay: 330 + i * 60, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" })); // just behind the logo, so they never cross
}
function step(now) {
  if (!on) return; const before = t; t += Math.min(34, now - was); was = now; // a busy moment slows it down; it never jumps
  if (before < GO && t >= GO) rise(); if (t >= END) return finish(); scene(t); raf = requestAnimationFrame(step);
}
const skip = e => { if (!on || t >= GO) return; if (e.type === "keydown" && !e.metaKey && !e.ctrlKey) e.preventDefault(); t = GO - 1; };
function finish() { on = false; off = true; cancelAnimationFrame(raf); clearTimeout(done); cv.hidden = true; mark.style.visibility = ""; root.classList.remove("opening"); for (const k of ["pointerdown", "keydown", "wheel"]) removeEventListener(k, skip, true); }
// Claude shows the page only once it has fully loaded, so the first dot waits for that. Never longer than two seconds.
const shown = new Promise(r => { const go = () => setTimeout(r, 120); if (document.readyState === "complete") go(); else { addEventListener("load", go, { once: true }); setTimeout(r, 2000); } });
let off = false;
async function play() {
  if (on) return; off = false; if (still() || document.getElementById("home").hidden) return finish();
  await shown; if (on || off) return; if (document.getElementById("home").hidden) return finish();
  if (document.hidden) { document.addEventListener("visibilitychange", play, { once: true }); return; } // opened in the background: wait until you're looking
  on = true; t = 0; make(); scrollTo(0, 0); root.classList.add("opening"); cv.hidden = false; cv.style.cssText = "background:none;animation:none"; mark.style.visibility = "hidden"; scene(0);
  for (const k of ["pointerdown", "keydown", "wheel"]) addEventListener(k, skip, { capture: true, passive: k !== "keydown" });
  done = setTimeout(finish, 9000); raf = requestAnimationFrame(n => { was = n; raf = requestAnimationFrame(step); });
}
return { play, finish, at(ms) { if (!dots) make(); cv.hidden = false; cv.style.cssText = "background:none;animation:none"; mark.style.visibility = "hidden"; if (ms >= GO && !this.up) { this.up = 1; rise(); } if (this.up) for (const a of document.getAnimations()) { a.pause(); a.currentTime = ms - GO; } scene(ms); }, // for looking at one moment
   GO, END, get on() { return on; }, get t() { return t; } };
})();
