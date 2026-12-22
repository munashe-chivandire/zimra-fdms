/* zimra-fdms — landing page behaviour */
/* Pins are plain CSS sticky; GSAP only reads progress through the tall sections and drives what is inside. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = () => matchMedia('(max-width: 760px)').matches;
const hasGsap = !!(window.gsap && window.ScrollTrigger);
if (hasGsap) gsap.registerPlugin(ScrollTrigger);
/* resolves the moment the preloader lets the hero intro run; anything timed off page load waits on it */
let release;
const ready = new Promise(r => { release = r; });
const loading = () => document.documentElement.classList.contains('is-loading');

/* ---------------------------------------------------------------- smooth scroll */
let lenis = null;
if (hasGsap && window.Lenis && !reduced) {
  lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  /* in-page anchors go through Lenis so they ease instead of jumping */
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    const el = id.length > 1 && $(id);
    if (!el) return;
    e.preventDefault();
    setMenu(false);                          // first: a stopped Lenis ignores scrollTo
    lenis.scrollTo(el, { offset: 0, duration: 1.4 });
  }));
}

/* ---------------------------------------------------------------- scroll helpers */
/* phones fire resize whenever the URL bar slides in or out. Nothing is laid out from that height (pins are svh,
   sections are vh), so re-measuring then only drops frames in the middle of a scroll. Same rule ScrollTrigger uses. */
const onResize = fn => {
  let w = innerWidth, h = innerHeight;
  addEventListener('resize', () => {
    const bar = matchMedia('(pointer: coarse)').matches && innerWidth === w && Math.abs(innerHeight - h) < h * .25;
    if (bar) return;
    w = innerWidth; h = innerHeight;
    fn();
  });
};
/* the exact stretch a sticky pin is held for, whatever the URL bar is doing */
const pinned = (sec, pin) => ({ trigger: sec, start: 'top top', end: () => '+=' + ($(sec).offsetHeight - $(pin).offsetHeight) });
/* Lenis eases the wheel but leaves touch native, where scroll events arrive in uneven steps. On touch, chase the
   progress over about a tenth of a second instead of jumping to it. */
const glide = apply => {
  if (!hasGsap || reduced || !matchMedia('(pointer: coarse)').matches) return apply;
  let at = null, to = 0, on = false;
  const tick = (t, ms) => {
    at += (to - at) * (1 - Math.exp(-ms / 70));
    if (Math.abs(to - at) < .0004) { at = to; on = false; gsap.ticker.remove(tick); }
    apply(at);
  };
  return p => {
    to = p;
    if (at === null) { at = p; return apply(p); }
    if (!on) { on = true; gsap.ticker.add(tick); }
  };
};

/* ---------------------------------------------------------------- nav */
function setMenu(open) {
  if (open === document.body.classList.contains('menu-open')) return;
  document.body.classList.toggle('menu-open', open);
  $('#burger').setAttribute('aria-expanded', open);
  $$('main, .foot').forEach(el => { el.inert = open; });
  lenis && (open ? lenis.stop() : lenis.start());
}
(() => {
  const nav = $('#nav'), burger = $('#burger');
  burger.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  $$('#mmenu a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !document.body.classList.contains('menu-open')) return;
    setMenu(false);
    burger.focus();
  });
  /* rotating or resizing past the breakpoint hides the burger, which would leave no way to close it */
  matchMedia('(min-width: 1081px)').addEventListener('change', e => e.matches && setMenu(false));
  /* clear over the pinned hero so the strips run uninterrupted to the top edge; solid once the page proper starts */
  const hero = $('#hero');
  const onScroll = y => nav.classList.toggle('is-solid', y > (hero ? hero.offsetHeight - innerHeight - 24 : 24));
  lenis ? lenis.on('scroll', e => onScroll(e.scroll)) : addEventListener('scroll', () => onScroll(scrollY), { passive: true });
  onScroll(scrollY);

  /* underline the link for the section in view */
  if (hasGsap) $$('.links a[href^="#"]').forEach(a => {
    const sec = $(a.getAttribute('href'));
    sec && ScrollTrigger.create({ trigger: sec, start: 'top 50%', end: 'bottom 50%',
      onToggle: s => a.classList.toggle('is-on', s.isActive) });
  });
})();

/* ---------------------------------------------------------------- GitHub stars */
(async () => {
  const el = $('#gh-stars'), KEY = 'zf-ghstats', TTL = 5 * 60 * 1000;
  const show = n => { el.textContent = n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : n; };
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  if (cached) show(cached.stars);
  if (cached && Date.now() - cached.t < TTL) return;
  try {
    const r = await fetch('https://api.github.com/repos/munashe-chivandire/zimra-fdms');
    if (!r.ok) return;
    const j = await r.json();
    show(j.stargazers_count | 0);
    try { localStorage.setItem(KEY, JSON.stringify({ stars: j.stargazers_count | 0, forks: j.forks_count | 0, t: Date.now() })); } catch (e) {}
  } catch (e) { /* offline: keep the cached number */ }
})();

/* ---------------------------------------------------------------- copy */
function wireCopy(btn, text, label = btn) {
  if (!btn) return;
  btn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(typeof text === 'function' ? text() : text); } catch (e) { return; }
    /* keep the rolling-letter markup (buttons below) intact when swapping the word */
    const roll = label.querySelector('.bl');
    const set = t => roll ? (roll.innerHTML = [...t].map(c => `<i>${c}</i>`).join('')) : (label.textContent = t);
    const was = (roll || label).textContent;
    set('Copied');
    btn.classList.add('ok');
    setTimeout(() => { set(was); btn.classList.remove('ok'); }, 1600);
  });
}
wireCopy($('#copy'), 'npm i zimra-fdms', $('#copy-label'));
wireCopy($('#mcp-add'), 'claude mcp add zimra-fdms -- npx zimra-fdms mcp', $('#mcp-add-label'));

/* ---------------------------------------------------------------- QR codes */
/* The modules are dealt at random into a few dozen paths. Revealed one path at a time the code still seems to fill in
   square by square, but it costs 32 tweens; one per module (~500) froze a mid-range phone for seconds on load. */
function drawQr(el, text) {
  if (!el || !window.qrcode) return;
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  const n = q.getModuleCount(), d = new Array(32).fill('');
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++)
    if (q.isDark(y, x)) d[(Math.random() * d.length) | 0] += `M${x} ${y}h1.02v1.02h-1.02z`;
  el.innerHTML = `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges">${d.map(p => `<path d="${p}"/>`).join('')}</svg>`;
}

/* ---------------------------------------------------------------- accent marks */
/* Brush strokes generated in ChatGPT (design/gen/brush-marks.png), cut to masks by cut_marks.py. */
/* Each one wipes on left to right like a pen stroke when its heading arrives. */
$$('.u[data-mk]').forEach(u => {
  const m = document.createElement('span');
  m.className = 'mk';
  m.setAttribute('aria-hidden', 'true');
  /* absolute, or the url resolves against home.css when var() is substituted */
  m.style.setProperty('--mk', `url(${new URL(`img/marks/${u.dataset.mk}.webp`, location.href)})`);
  u.appendChild(m);
  if (!hasGsap || reduced) return;
  m.style.setProperty('--wipe', '100%');
  if (u.closest('.rot')) return;            // the hero word runs its own loop below
  const inHero = !!u.closest('.hero');
  const t = gsap.to(m, { '--wipe': '0%', duration: 1.1, ease: 'power3.inOut', delay: inHero ? 0 : .25, paused: inHero,
    scrollTrigger: inHero ? null : { trigger: u, start: 'top 82%' } });
  if (inHero) ready.then(() => gsap.delayedCall(1.1, () => t.play()));
});

/* ---------------------------------------------------------------- page-wide light strips */
/* The hero's lime light trails, redrawn live on one fixed canvas, and the thread that ties the page together. */
/* Each section has a pose. Free poses are sweeps; UI poses read real element positions every frame, so the */
/* strands become part of the interface: the run section's progress rail (the loader), the anatomy connector */
/* from the active item to its highlight, the notes progress bar. Crossing a boundary morphs pose to pose. */
const ui = { run: 0, notes: 0, step: 0, stepAt: 0 };
/* the printer render, as the strips see it: per-frame anchors exported by Blender (design/hero/printer.py
   --anchors), the frame on screen, the copy stage, and a mapper from render space to viewport px */
const heroView = { anchors: null, frame: 0, stage: 0, at: null, slip: null };
(() => {
  const cv = $('#strips');
  if (!cv || !window.Ribbons) return;
  /* the canvas keeps the tallest viewport height on touch (home.css), so the URL bar never resizes it */
  let H = cv.clientHeight || innerHeight;
  new ResizeObserver(() => { H = cv.clientHeight || innerHeight; }).observe(cv);
  const VW = () => innerWidth, VH = () => H;
  const fx = x => x / VW(), fy = y => y / VH();

  /* a straight strand lying on an element's horizontal centre line */
  const rail = (el, fill) => () => {
    const r = el.getBoundingClientRect(), y = fy(r.top + r.height / 2), a = fx(r.left), b = fx(r.right);
    return { p: [[a, y], [a + (b - a) / 3, y], [a + 2 * (b - a) / 3, y], [b, y]], spread: [0, .0035], sway: 0, twist: 0, fill: fill(), dim: .55, pulses: 0 };
  };
  /* on wide screens the strands bend into a hand-drawn arrow from the margin note to the highlighted line: */
  /* two strands are the shaft, the thin two fold into the head. Eased so it glides when the note moves. */
  let am = null;
  const arrow = () => {
    const n = $('#an-note'), hl = $('#an-hl'), paper = $('#an-paper');
    if (!n || !n.textContent) return P.left;
    const a = n.getBoundingClientRect(), b = hl.getBoundingClientRect(), r = paper.getBoundingClientRect();
    const x1 = r.right + 14, y1 = b.top + b.height / 2;
    /* the note sits below its line: swoop up from above the first words; if it got pushed level, go out sideways */
    const below = a.top - y1 > 50;
    const x0 = below ? a.left + 26 : a.left - 16, y0 = below ? a.top - 14 : a.top + 20;
    const dx = x0 - x1;
    const c1 = below ? [x0 - 6, y0 - (y0 - y1) * .75] : [x0 - dx * .2, y0 - 34];
    const c2 = below ? [x1 + dx * .7, y1 + 6] : [x1 + dx * .55, y1 + 14 * (y0 > y1 ? 1 : -1)];
    let ux = x1 - c2[0], uy = y1 - c2[1];
    const L = Math.hypot(ux, uy) || 1; ux /= L; uy /= L;
    const barb = s => {
      const ang = .55 * s, bx = Math.cos(ang) * ux - Math.sin(ang) * uy, by = Math.sin(ang) * ux + Math.cos(ang) * uy;
      const t = [x1 - bx * 22, y1 - by * 22];
      return [t, [t[0] + (x1 - t[0]) / 3, t[1] + (y1 - t[1]) / 3], [t[0] + 2 * (x1 - t[0]) / 3, t[1] + 2 * (y1 - t[1]) / 3], [x1, y1]];
    };
    const want = [
      [[x0, y0], c1, c2, [x1, y1]],
      [[x0 + 3, y0 + 4], [c1[0], c1[1] + 7], [c2[0], c2[1] + 3], [x1 + 2, y1 + 1]],
      barb(1), barb(-1)
    ];
    am = am ? am.map((s, k) => s.map((q, i) => [q[0] + (want[k][i][0] - q[0]) * .16, q[1] + (want[k][i][1] - q[1]) * .16])) : want;
    return { ps: am.map(s => s.map(([x, y]) => [fx(x), fy(y)])), sw: [.12, .12, 0, 0], pu: [1, 0, 0, 0],
      al: [.95, .4, 1.5, 2.2], wd: [.9, .7, 1.4, 1.8], tw: [.35, .2, 0, 0], dim: 1 };
  };

  const P = {
    hero:  { p: [[.80, -.06], [1.00, .18], [.98, .62], [.63, 1.06]], spread: [.04, 0] },
    left:  { p: [[.22, 1.06], [-.02, .70], [.00, .22], [.34, -.06]], spread: [-.035, 0] },
    out:   { p: [[1.10, 1.10], [1.25, 1.15], [1.35, 1.20], [1.45, 1.25]], spread: [.03, .03] },
    right: { p: [[.97, -.06], [.66, .28], [.74, .72], [1.03, 1.06]], spread: [.035, 0] },
    gone:  { p: [[.50, -.20], [.60, -.30], [.70, -.30], [.80, -.20]], spread: [.03, 0] },
    floor: { p: [[-.06, .97], [.30, .86], [.70, .86], [1.06, .97]], spread: [0, .022] }
  };
  const runRail = $('.run-rail'), notesBar = $('.notes-bar');

  /* ---- shared geometry for the split poses: px rects in, normalised curves out ---- */
  const box = (sel, root = document) => { const el = typeof sel === 'string' ? $(sel, root) : sel; if (!el) return null;
    const r = el.getBoundingClientRect(); return r.width ? r : null; };
  const L = r => [r.left, r.top + r.height / 2], Rt = r => [r.right, r.top + r.height / 2];
  const C = (a, b, ay = 0, by = ay) => [a, [a[0] + (b[0] - a[0]) * .35, a[1] + ay], [a[0] + (b[0] - a[0]) * .65, b[1] + by], b];
  const N = c => c.map(([x, y]) => [fx(x), fy(y)]);
  const ease2 = (prev, want, k = .1) => prev ? prev.map((s, j) => s.map((q, i) => [q[0] + (want[j][i][0] - q[0]) * k, q[1] + (want[j][i][1] - q[1]) * k])) : want;

  /* a pose from up to ten px curves, with absolute alpha and width; the rest of the strands lie dark inside the first */
  const val = (v, k, d) => v == null ? d : typeof v === 'function' ? v(k) : Array.isArray(v) ? v[k] ?? d : v;
  const inkPose = (cs, o = {}) => ({
    ps: LOOK.map((_, k) => N(cs[k] || cs[0])), al: LOOK.map((_, k) => (cs[k] ? val(o.al, k, .9) : 0) / LOOKA(k)),
    wd: LOOK.map((_, k) => val(o.wd, k, 1) / LOOKW(k)), pu: LOOK.map((_, k) => cs[k] ? val(o.pu, k, 0) : 0),
    tw: LOOK.map((_, k) => val(o.tw, k, 0)), sw: LOOK.map((_, k) => val(o.sw, k, 0)), tn: LOOK.map(() => 1),
    dr: LOOK.map((_, k) => cs[k] ? Math.max(0, Math.min(1, val(o.dr, k, 1))) : 1), dim: 1, fill: 0 });
  /* a signature in six pen strokes, in any box */
  const signature = b => [[[.02, .78], [.05, .05], [.17, .02], [.14, .56]], [[.14, .56], [.12, .98], [.27, .98], [.29, .56]],
    [[.29, .56], [.31, .22], [.39, .22], [.41, .56]], [[.41, .56], [.44, .92], [.53, .92], [.56, .44]],
    [[.56, .44], [.61, .02], [.72, .12], [.67, .56]], [[.67, .56], [.62, 1.06], [.9, .98], [1.03, .36]]]
    .map(q => q.map(([u, v]) => [b.left + u * b.width, b.top + v * b.height]));

  /* code section: two strands stay the seek bar, two leave it and become part of the scene on screen.
     Several run straight through cards; cards marked data-over get the strand drawn on top of them. */
  /* line icons: each piece is one cubic, so any strand can morph from wherever it was straight into it */
  const arch = (cx, cy, w, h) => [[cx - w / 2, cy], [cx - w / 2, cy - h * 1.33], [cx + w / 2, cy - h * 1.33], [cx + w / 2, cy]];
  const half = (cx, cy, rx, ry, tilt, dir) => [[cx - rx, cy - tilt], [cx - rx, cy - tilt + dir * ry * 1.33], [cx + rx, cy + tilt + dir * ry * 1.33], [cx + rx, cy + tilt]];
  const tick = (x, y, sz) => [[x, y - sz * .1], [x + sz * .36, y + sz * .38], [x + sz * .36, y + sz * .38], [x + sz, y - sz * .62]];
  const chev = (x, top, bot, out) => [[x, top], [x + out, (top + bot) / 2], [x + out, (top + bot) / 2], [x, bot]];
  const seg = (a, b) => [a, [a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3], [a[0] + 2 * (b[0] - a[0]) / 3, a[1] + 2 * (b[1] - a[1]) / 3], b];
  const corner = (x, y, dx, dy, len) => [[x + dx * len, y], [x, y], [x, y], [x, y + dy * len]];
  const ray = (cx, cy, deg, r0, r1, sy = 1) => { const a = deg * Math.PI / 180, c = Math.cos(a), n = Math.sin(a) * sy;
    return seg([cx + c * r0, cy + n * r0], [cx + c * r1, cy + n * r1]); };
  const corners = (r, pad, len) => [corner(r.left - pad, r.top - pad, 1, 1, len), corner(r.right + pad, r.top - pad, -1, 1, len),
    corner(r.left - pad, r.bottom + pad, 1, -1, len), corner(r.right + pad, r.bottom + pad, -1, -1, len)];
  const drop = (from, to) => [from, [from[0], from[1] + (to[1] - from[1]) * .6], [to[0], to[1] - (to[1] - from[1]) * .4], to];

  /* each step draws a picture in up to seven strands. Cards marked data-over get the strand on top; the rest hide it. */
  const SCENE = [
    st => { const d = box('.node-dev', st), v = box('.node-srv', st), k = box('.lock', st); if (!d || !v || !k) return null;
      const cx = k.left + k.width / 2, cy = k.top + k.height * .42, z = 64 * st.getBoundingClientRect().width / st.offsetWidth;   // padlock, drawn in light
      const L = cx - z * .42, R = cx + z * .42, T = cy, B = cy + z * .62;
      const a = [d.left + d.width * .35, d.top + d.height * .55], b = [v.left + v.width * .65, v.top + v.height * .55];
      return [arch(cx, T, z * .56, z * .5), seg([L, T], [R, T]), seg([R, T], [R, B]), seg([R, B], [L, B]), seg([L, B], [L, T]),
              C(a, [L - 8, T + z * .3], -60, -20), C(b, [R + 8, T + z * .3], -60, -20)]; },
    st => { const o = box('.odo', st); if (!o) return null;                                    // the day rising
      const cx = o.left + o.width / 2, base = o.bottom - o.height * .08, rx = o.width * .62, h = o.height * .62;
      return [arch(cx, base, rx * 2, h), seg([o.left - o.width * .3, base], [o.right + o.width * .3, base]),
              ...[-160, -125, -90, -55, -20].map(g => ray(cx, base, g, rx * 1.1, rx * 1.32, h / rx * 1.0))]; },
    st => { const b = box('.cents-big', st), x = box('.c-bad s', st); if (!b || !x) return null;   // 12000 framed, the float crossed out
      return [...corners(b, 18, 34), C([b.left, b.bottom + 8], [b.right, b.bottom - 2], 18, 12),
              seg([x.left - 8, x.top - 8], [x.right + 8, x.bottom + 8]), seg([x.left - 8, x.bottom + 8], [x.right + 8, x.top - 8])]; },
    st => { const c = $$('.chip', st), h = box('.hashbox', st); if (!c.length || !h) return null;  // every field drops into the hash
      const pick = [0, 1, 2, 3, 4, 5, 6].map(i => c[Math.round(i * (c.length - 1) / 6)].getBoundingClientRect())
        .sort((m, n) => (m.left + m.width / 2) - (n.left + n.width / 2));
      const fx0 = h.left + h.width / 2, fy0 = h.top + h.height * .35;                // a funnel: every field meets at one point
      return pick.map(r => drop([r.left + r.width / 2, r.bottom + 4], [fx0, fy0])); },
    st => { const h = box('.hashbox', st), c = $$('.chip', st); if (!h || !c.length) return null;
      /* SHA-256: the eight fields come in tangled (high twist, many turns: the mixing rounds) and are pulled into the
         box; one clean, straight line leaves the other side. Messy in, one fixed-size digest out. */
      const pick = [0, 1, 2, 3, 4].map(i => c[Math.round(i * (c.length - 1) / 4)].getBoundingClientRect())
        .sort((m, n) => (m.left + m.width / 2) - (n.left + n.width / 2));
      const cy = h.top + h.height / 2;
      const ins = pick.map((r, i) => drop([r.left + r.width / 2, r.bottom + 4], [h.left + h.width * (.18 + i * .16), h.top + 6]));
      return [...ins, seg([h.right - 10, cy], [h.right + 150, cy]), seg([h.left + 20, h.bottom + 10], [h.right - 20, h.bottom + 10])]; },
    st => { const b = box('#bytes', st); if (!b) return null;
      /* ECDSA: the device signs, so the strands write a signature across the DER bytes, stroke after stroke */
      const P = (u, v) => [b.left + u * b.width, b.top + v * b.height];
      return [...signature(b), [P(.06, 1.1), P(.4, 1.24), P(.76, 1.02), P(1.05, .98)]]; },
    st => { const a = box('.b27', st), b = box('.b28', st), c = box('.b29', st); if (!a || !b || !c) return null;
      /* real links: an oval through each gap, reaching into both receipts. 27 and 29 are data-over, 28 is not, so each
         link passes in front of one card and behind the next and the three read as interlocked. */
      const y = a.top + a.height * .5, ry = a.height * .2;
      const g1 = (a.right + b.left) / 2, g2 = (b.right + c.left) / 2;
      const rx1 = (b.left - a.right) / 2 + 46, rx2 = (c.left - b.right) / 2 + 46;
      const u = el => { const r = box(el); return r ? seg([r.left, r.bottom + 5], [r.right, r.bottom + 5]) : null; };
      return [half(g1, y, rx1, ry, 0, -1), half(g1, y, rx1, ry, 0, 1), half(g2, y, rx2, ry, 0, -1), half(g2, y, rx2, ry, 0, 1),
              u($('.b27 b', st)), u($('.b28 b', st)), u($('.b29 b', st))].filter(Boolean); },
    st => { const q = box('#qr', st), v = box('.vbox b', st); if (!q || !v) return null;           // finder corners, a scan line, a tick
      const y = q.top + q.height * (.5 + .44 * Math.sin(performance.now() / 700));
      return [...corners(q, 12, q.width * .2), seg([q.left - 18, y], [q.right + 18, y]),
              tick(v.right + 18, v.top + v.height * .5, v.height * .9), seg([v.left, v.bottom + 10], [v.right, v.bottom + 10])]; },
    st => { const d = box('.closed b', st); if (!d) return null;                                 // closed: a tick that bursts
      const sz = d.height * .9, tx = d.right + 30, ty = d.top + d.height * .55, cx = tx + sz * .45, cy = ty - sz * .1;
      return [tick(tx, ty, sz), seg([d.left, d.bottom + 12], [tx + sz, d.bottom + 12]),
              ...[-90, -18, 54, 126, 198].map(g => ray(cx, cy, g, sz * .85, sz * 1.15))]; }
  ];

  /* the code section is the hub: a seek bar of light right under the scene and up to seven strands drawing the
     step's picture inside it. Nothing idles at the sides. */
  const LOOKA = k => LOOK[k].alpha, LOOKW = k => LOOK[k].width;
  let sm = null;
  const runPose = () => {
    const S = box('#run-stage');
    if (!S) return rail(runRail, () => ui.run)();
    const scenes = $$('#run-stage .sc');
    const st = scenes[ui.step <= 3 ? ui.step : ui.step - 1];
    const got = (st && SCENE[ui.step] && SCENE[ui.step](st)) || [];
    const cx = S.left + S.width / 2, cy = S.top + S.height / 2;
    const win = box('#run-win'), line = $('#runcode .l.is-on');
    const lr = line && win ? line.getBoundingClientRect() : null;
    const start = got[0] ? got[0][0] : [S.left + 40, cy];
    const wire = lr && innerWidth > 1080 ? [[win.right - 4, lr.top + lr.height / 2], [win.right + 70, lr.top + lr.height / 2],
      [start[0] - 90, start[1]], start] : null;
    /* stacked layouts put the step counter right under the stage: run the bar through the middle of the gap */
    const left = box('.run-left');
    const yb = left && left.top >= S.bottom ? (S.bottom + left.top) / 2 : Math.min(innerHeight - 26, S.bottom + 28);
    const want = [
      seg([S.left + 20, yb], [S.right - 20, yb]),
      wire || seg([S.left + 20, yb], [S.right - 20, yb]),   // the running line of pos.ts, wired into the picture
      seg([S.left + 20, yb], [S.right - 20, yb]),
      ...[0, 1, 2, 3, 4, 5, 6].map(i => got[i] || [[cx, cy], [cx, cy], [cx, cy], [cx, cy]])
    ];
    sm = ease2(sm, want, ui.step === 7 ? .35 : .12);
    /* each picture draws on stroke by stroke after its step starts, like a pen of light */
    const el = (performance.now() - ui.stepAt) / 1000, sig = ui.step === 5;
    const dr = [1, Math.min(1, el * 3), 1, ...[0, 1, 2, 3, 4, 5, 6].map(i => Math.max(0, Math.min(1, sig ? el * 3 - .35 - i * .55 : el * 2.2 - .5 - i * .22)))];
    const mixing = ui.step === 4;
    const show = [1, wire ? .75 : 0, 0, ...[0, 1, 2, 3, 4, 5, 6].map(i => got[i] ? 1 : 0)];
    const width = [1.3, .6, .6, 1.05, 1, 1, 1, 1, 1, 1];
    return { ps: sm.map(N), sw: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], pu: [0, 1, 0, 1, 1, 1, 1, 1, 1, 1],
      al: show.map((f, k) => f / LOOKA(k)), wd: width.map((w, k) => w / LOOKW(k)),
      tw: mixing ? [0, 0, 0, 2.6, 2.6, 2.6, 2.6, 2.6, 0, 0] : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      tn: mixing ? [1, 1, 1, 3.2, 3.6, 3, 3.4, 2.8, 1, 1] : [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], dr,
      dim: 1, fill: ui.run };
  };

  /* MCP: prompt, open_fiscal_day, submit_receipt, slip. Each hop is its own strand, lit once its card arrives,
     so the call visibly travels down the flow. The last strand doubles the final hop. */
  const mcpPose = () => {
    const f = $('#mcp-flow'); if (!f) return P.gone;
    const p = box('.mf-prompt', f), a = box('.mf-t1', f), b = box('.mf-t2', f), c = box('.mf-slip', f);
    if (!p || !a || !b || !c) return P.gone;
    const lit = el => Math.min(1, parseFloat(getComputedStyle($(el, f)).opacity) || 0);
    /* phones stack the cards, so the call is wired down the left gutter, card to card, clear of the text */
    if (innerWidth < 761) {
      const l = box('.mcp-labs'), hop = (q, w, at = .5) => { const x = Math.max(3, Math.min(q.left, w.left) - 11), y0 = q.top + q.height * .5, y1 = w.top + w.height * at;
        return [[q.left, y0], [x - 4, y0], [x - 4, y1], [w.left, y1]]; };
      const on = ['.mf-prompt', '.mf-t1', '.mf-t2', '.mf-slip'].map(lit);
      return inkPose([hop(l || p, p), hop(p, a), hop(a, b), hop(b, c, .2)], { al: k => on[k], wd: 1.2, pu: 1, dr: k => on[k] * 1.4 - .2 });
    }
    /* lines merge where it makes sense: each client logo sends a short line to a junction, and one trunk carries
       the request on to the prompt. Then single hops: prompt, open_fiscal_day, submit_receipt, the slip. */
    const labs = $$('.mcp-labs li').slice(0, 6);
    const lr = labs.map(li => li.getBoundingClientRect());
    const py = p.top + p.height * .5;
    const cc = box('.mcp-copy');
    const J = lr.length ? [Math.max(lr[lr.length - 1].right, cc ? cc.right : 0) + 36, lr[0].top + lr[0].height / 2] : [p.left - 60, py];   // past the copy column
    const want = [
      [J, [J[0] + 70, J[1]], [p.left - 110, py], [p.left + 12, py]],
      C([p.left + p.width * .6, p.bottom - 8], [a.left + 30, a.top + a.height * .5], 50, 0),          // lands on the tick
      C([a.left + a.width * .25, a.bottom - 6], [b.right - 20, b.top + b.height * .5], 60, 0),
      C([b.right - 30, b.top + b.height * .5], [c.left + c.width * .35, c.top + c.height * .3], 0, 0),
      ...lr.map(r => { const x0 = r.left + r.width / 2, y0 = r.bottom + 2; return [[x0, y0], [x0, y0 + 30], [J[0] - 90, J[1] + 34], J]; })
    ];
    while (want.length < LOOK.length) want.push(want[0]);
    const ll = labs.map(li => Math.min(1, parseFloat(getComputedStyle(li).opacity) || 0));
    while (ll.length < 6) ll.push(0);
    const trunk = Math.max(...ll, 0) * lit('.mf-prompt');
    return { ps: want.map(N), sw: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], pu: [1, 1, 1, 1, 0, 0, 0, 0, 0, 0],
      tw: [.15, .15, .15, .15, 0, 0, 0, 0, 0, 0],
      al: [1 * trunk, 1.25 * lit('.mf-t1'), 1.8 * lit('.mf-t2'), 2.6 * lit('.mf-slip'), ...ll.map(v => v * .7)],
      wd: [1.2, 1.2, 1.6, 2, .8, .8, .8, .8, .8, .8], dim: 1 };
  };
  /* hero: the sale, told by the same light. Data runs into the slot and comes out as paper; then, always beside the
     slip and never over it: a signature is written (Signed), links join it to the receipt before (Chained), and the
     light lets go of the slot, outlines the finished slip and frames its QR like a scanner (Verified). */
  let hs = { on: 0, was: 0, t: -1e9 };
  const heroFeed = (f, e) => {
    const vw = innerWidth, vh = innerHeight, small = vw < 761;
    const [sl, sr] = f.s.map(([x, y]) => heroView.at(x, y));
    /* in low from the right edge, flattening out at slot height so each one slides in along the tear bar */
    return [.6, .4, .78, .24].map(t => [sl[0] + (sr[0] - sl[0]) * t, sl[1] + (sr[1] - sl[1]) * t]).map((q, k) => [
      /* the closer the camera, the flatter they run, so they stay under the print */
      [vw * 1.04, q[1] - vh * lerp(small ? .12 + .03 * k : .3 - .06 * k, small ? .02 + .012 * k : .1 - .022 * k, e)],
      [vw * (.93 - .02 * k), q[1] - vh * lerp(small ? .02 : .05 - .012 * k, .004, e)],
      [Math.min(vw * .98, q[0] + vw * (small ? .16 : .1 + .02 * k)), q[1] + vh * (k % 2 ? .008 : -.006) * (1 - e)], q]);
  };
  const heroMark = (stage, f, s) => {
    const vw = innerWidth, edge = Math.max(s.right, s.tr), gapR = vw - edge, wide = gapR > 130;
    if (stage === 1) {
      /* in the margin when there is one, on the empty space over the half-printed slip when there is not */
      const side = gapR > 96, w = side ? Math.min(220, gapR - 40) : Math.min(210, s.width * .82), h = w * .46;
      if (!side && s.top - h < 100) return [];           // the slip has grown into that space: the pen has left the page
      return signature(side ? { left: edge + 20, top: Math.min(s.top + s.height * .3, s.bottom - innerHeight * .13 - h) - h * .2, width: w, height: h }
        : { left: s.left + (s.width - w) / 2, top: s.top - h - 30, width: w, height: h });
    }
    if (stage === 2) {
      const out = [], n = 3;
      if (wide) {
        const step = (gapR + 30) / n, rx = step * .62, y = s.top + s.height * .45;
        for (let i = 0; i < n; i++) { const cx = edge + 6 + rx + step * i; out.push(half(cx, y, rx, rx * .36, 0, -1), half(cx, y, rx, rx * .36, 0, 1)); }
      } else {
        const x = edge + gapR / 2, rx = Math.min(13, gapR * .24), ry = 34, y = s.bottom - 60 - ry * 1.5 * (n - 1) - ry;
        for (let i = 0; i < n; i++) { const cy = y + ry * 1.5 * i;
          out.push([[x, cy - ry], [x - rx * 1.33, cy - ry], [x - rx * 1.33, cy + ry], [x, cy + ry]], [[x, cy - ry], [x + rx * 1.33, cy - ry], [x + rx * 1.33, cy + ry], [x, cy + ry]]); }
      }
      return out;
    }
    if (stage === 3) {
      const q = f.q.map(([x, y]) => heroView.at(x, y)), xs = q.map(c => c[0]), ys = q.map(c => c[1]);
      const b = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
      const z = wide ? 74 : Math.min(38, gapR * .56);
      /* held from outside the paper: lime on white would not read */
      const l = s.left - 16, r = s.right + 16, t = b.top - 14, u = b.bottom + 8, c = wide ? 20 : 12;
      return [[[l + c, t], [l - c * .4, t], [l - c * .4, u], [l + c, u]].map(([x, y]) => [Math.min(x, s.left - 5), y]),
        [[r - c, t], [r + c * .4, t], [r + c * .4, u], [r - c, u]].map(([x, y]) => [Math.max(x, s.right + 5), y]),
        tick(s.right + (wide ? 54 : (vw - s.right - z) / 2 + 8), (b.top + b.bottom) / 2, z)];
    }
    return [];
  };
  const heroPose = () => {
    const A = heroView.anchors;
    if (!A || !heroView.at) return P.hero;
    const f = A.frames[Math.max(0, Math.min(A.frames.length - 1, heroView.frame))], s = heroView.slip(), now = performance.now();
    /* the code is framed only once it is out of the slot */
    const stage = heroView.stage === 3 && !f.qo ? 2 : heroView.stage === 1 && s.full < 80 ? 0 : heroView.stage;   // and nothing to sign before there is paper
    if (stage !== hs.on) hs = { on: stage, was: hs.on, t: now };
    /* the last picture goes out before the next one is drawn, stroke by stroke */
    const el = (now - hs.t) / 1000, old = el < .22, st = old ? hs.was : hs.on;
    const mark = heroMark(st, f, s), feed = heroFeed(f, s.push), done = Math.max(0, Math.min(1, hs.on === 3 ? el * 2.2 : hs.was === 3 ? 1 - el * 2.2 : 0));
    const o = 7, up = (x0, x1) => { const t = s.bottom - s.full; return [[x0, s.bottom - 14], [x0, s.bottom - s.full * .45], [x0, s.bottom - s.full * .7], [x1, t]]; };
    const cs = done >= .5 ? [up(s.right + o, s.tr + o), up(s.left - o, s.tl - o), feed[2], feed[3], ...mark] : [...feed, ...mark];
    const fed = done >= .5;
    return inkPose(cs, {
      al: k => k > 3 ? (old ? 1 - el / .22 : 1) : fed ? (k < 2 ? .6 : 0) : [1, .8, .55, .35][k] * (1 - done * 2),
      wd: k => k > 3 ? 1.15 : fed ? .8 : [1.25, .8, .6, .45][k],
      pu: k => k > 3 ? 0 : fed ? 1 : [2, 2, 1, 1][k], tw: k => k > 3 || fed ? 0 : [.35, .45, .55, .65][k], sw: k => k > 3 || fed ? 0 : [.4, .5, .6, .7][k],
      dr: k => k > 3 ? (old ? 1 : (el - .22) * 2.6 - (k - 4) * (st === 1 ? .34 : .2)) : fed ? done * 2 - 1 : 1 });
  };

  /* narrow anatomy: a leader line climbs the gutter from the explanation to the part of the slip it is about, and two
     brackets hold that part from outside the paper */
  let bm = null;
  const bracket = () => {
    const li = $('#an-list li.is-on'), hl = $('#an-hl'), pp = $('#an-paper'), wr = $('.an-paper-wrap');
    if (!li || !hl || !pp) return P.left;
    const a = li.getBoundingClientRect(), b = hl.getBoundingClientRect(), r = pp.getBoundingClientRect(), w = wr.getBoundingClientRect();
    const t = Math.max(b.top, w.top + 6), bt = Math.max(t + 20, Math.min(b.bottom, w.bottom - 6)), y = (t + bt) / 2, below = a.top > bt;
    const x0 = Math.max(5, r.left - 9), x1 = Math.min(innerWidth - 5, r.right + 9), c = 9;
    const want = [
      below ? [[a.left, a.bottom], [a.left, a.top - 20], [x0 - c * 1.4, bt + 40], [x0, y]]
        : [[a.left + a.width * .55, a.top + 14], [x0 - 46, a.top + 14], [x0 - 60, y], [x0, y]],
      [[x0 + 7, t], [x0 - c, t], [x0 - c, bt], [x0 + 7, bt]], [[x1 - 7, t], [x1 + c, t], [x1 + c, bt], [x1 - 7, bt]]
    ];
    bm = ease2(bm, want, .18);
    return inkPose(bm, { al: [.9, 1, 1], wd: [.9, 1.3, 1.3], pu: [2, 0, 0] });
  };

  /* numbers: the thread lies down as one line under each row of them */
  const tally = () => {
    const c = $$('.stat').map(el => el.getBoundingClientRect()), n = $$('.stat b').map(el => el.getBoundingClientRect());
    if (!c.length) return P.gone;
    const rows = new Map();                              // four in a row, or two and two on a phone
    c.forEach((r, i) => { const y = Math.round(n[i].bottom + 3), q = rows.get(y); rows.set(y, [q ? q[0] : r.left, r.right - 12]); });
    return inkPose([...rows].map(([y, [x0, x1]]) => seg([x0, y], [x1, y])), { al: .9, wd: 1.1, pu: 2 });
  };

  /* spec: the light reads down the edge of the slip and hops in to the line it has reached */
  const slipLis = $$('.slip li');
  let sy = null, nowLi = null;
  const reader = () => {
    const s = box('.slip'); if (!s) return P.gone;
    const y = Math.max(s.top + 60, Math.min(s.bottom - 90, innerHeight * .55));
    sy = sy == null || Math.abs(sy - y) > 400 ? y : sy + (y - sy) * .2;
    let li = null;
    for (const el of slipLis) { const r = el.getBoundingClientRect(); if (r.top <= y && r.bottom > y) { li = el; break; } }
    if (li !== nowLi) { nowLi && nowLi.classList.remove('is-now'); li && li.classList.add('is-now'); nowLi = li; }
    const x = Math.min(innerWidth - 6, s.right + (innerWidth < 761 ? 8 : 22)), t = Math.min(s.top - 40, sy - 80);
    return inkPose([seg([x, t], [x, sy]), [[x, sy - 60], [x, sy - 10], [x, sy], [s.right - 14, sy]]], { al: [.9, 1], wd: [1.1, 1.3], pu: [2, 0] });
  };
  /* behind the lime card, out underneath it, and to rest under the name */
  const behind = () => { const g = box('.goko'); if (!g) return P.gone;
    const x = g.left + g.width * .86; return inkPose([[[x, g.top - 30], [x, g.top + g.height * .4], [x, g.bottom - 80], [x, g.bottom + 60]]], { pu: 1 }); };
  const rest = () => { const w = box('.foot-wm'), g = box('.goko'); if (!w) return P.floor;
    const y = w.bottom - 1, x = g ? g.left + g.width * .86 : innerWidth * .86;
    return inkPose([[[x, g ? g.bottom - 20 : w.top - 200], [x, w.top], [Math.min(innerWidth - 8, w.right), y], [w.left + w.width * .55, y]], seg([w.left + w.width * .56, y], [w.left, y])], { wd: [1.2, 1.2], pu: [2, 1] }); };

  const PLAN = [
    ['#hero', heroPose],
    ['#anatomy', () => innerWidth < 1081 ? bracket() : arrow()],
    ['#code', runRail ? runPose : P.left],
    ['.mcp', mcpPose],
    ['#notes', notesBar ? rail(notesBar, () => ui.notes) : P.out],
    ['.stats', tally], ['#features', reader], ['.goko', behind], ['.foot', rest]
  ];
  const LOOK = [
    { width: 1.25, alpha: 1, sway: .022, speed: .06, pulses: 2, twist: 9 },
    { width: .8, alpha: .8, sway: .03, speed: .075, pulses: 2, twist: 13 },
    { width: .6, alpha: .55, sway: .035, speed: .05, pulses: 1, twist: 17 },
    { width: .45, alpha: .35, sway: .04, speed: .09, pulses: 1, twist: 21 },
    /* six extra strands: folded into the four above (alpha 0) until a section draws with them */
    { width: .7, alpha: .6, sway: .01, speed: .08, pulses: 1, twist: 6 },
    { width: .7, alpha: .6, sway: .01, speed: .065, pulses: 1, twist: 6 },
    { width: .7, alpha: .6, sway: .01, speed: .09, pulses: 1, twist: 6 },
    { width: .7, alpha: .6, sway: .01, speed: .07, pulses: 1, twist: 6 },
    { width: .7, alpha: .6, sway: .01, speed: .085, pulses: 1, twist: 6 },
    { width: .7, alpha: .6, sway: .01, speed: .075, pulses: 1, twist: 6 }
  ];
  const get = q => typeof q === 'function' ? q() : q;

  let tops = [], spans = [];                             // spans: the scroll range in which each section's picture unfolds
  const measure = () => {
    const vh = innerHeight, last = document.documentElement.scrollHeight - vh;
    const rs = PLAN.map(([sel]) => { const el = $(sel), b = el && el.getBoundingClientRect(); return b ? [b.top + scrollY, b.height] : [Infinity, 0]; });
    tops = rs.map(q => q[0]);
    spans = [];
    rs.forEach(([top, h], j) => {
      /* full-screen scenes are ready the moment they pin; shorter ones just before they are centred */
      const pin = h > 1.8 * vh && $(PLAN[j][0]).querySelector('.an-pin,.run-pin,.notes-pin');
      const end = Math.min(last - 4, pin ? top : h > vh ? top - .15 * vh : top - (vh - h) / 2 - .06 * vh);
      spans.push([Math.min(end - .2 * vh, Math.max(end - (pin ? .55 : .42) * vh, j ? spans[j - 1][1] : 0)), end]);
    });
  };
  measure();
  addEventListener('resize', measure);
  addEventListener('load', measure);
  if (hasGsap) ScrollTrigger.addEventListener('refresh', measure);

  const ease = t => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  /* a pose is one curve fanned out by `spread`, or per-strand curves (`ps`) with per-strand sway, pulses, alpha, width */
  const one = () => LOOK.map(() => 1);
  const pad = (arr, f) => LOOK.map((_, k) => k < arr.length ? arr[k] : f(k));
  const norm = A => {
    if (A.ps && A.ps.length === LOOK.length && A.tw && A.tn && A.dr) return A;
    const base = A.ps || [0, 1, 2, 3].map(k => A.p.map(([x, y]) => [x + A.spread[0] * k, y + A.spread[1] * k]));
    const n = base.length;
    return {
      ps: pad(base, k => base[k % n]),
      sw: pad(A.sw || base.map(() => A.sway ?? 1), () => 0),
      pu: pad(A.pu || base.map(() => A.pulses), () => 0),
      al: pad(A.al || base.map(() => 1), () => 0),
      wd: pad(A.wd || base.map(() => 1), () => 1),
      tw: pad(A.tw || base.map(() => A.twist ?? 1), () => 0),
      tn: pad(A.tn || base.map(() => 1), () => 1),
      dr: pad(A.dr || base.map(() => 1), () => 1),
      dim: A.dim ?? 1, fill: A.fill || 0
    };
  };
  const lv = (a, b, e) => a.map((v, k) => lerp(v, b[k], e));
  const blend = (A, B, e) => ({
    ps: A.ps.map((s, k) => s.map((q, i) => [lerp(q[0], B.ps[k][i][0], e), lerp(q[1], B.ps[k][i][1], e)])),
    sw: lv(A.sw, B.sw, e), al: lv(A.al, B.al, e), wd: lv(A.wd, B.wd, e), tw: lv(A.tw, B.tw, e), tn: lv(A.tn, B.tn, e), dr: lv(A.dr, B.dr, e),
    dim: lerp(A.dim, B.dim, e), fill: e > .6 ? B.fill : A.fill, pu: e > .5 ? B.pu : A.pu
  });
  /* Between two sections the picture folds up into one braided thread that runs from where the last section ended to where
     the next begins, and unfolds there: the same light all the way down. */
  const mix = (A, B, t) => {
    A = norm(A); B = norm(B);
    if (t >= 1) return B;
    const a = A.ps[0][3], b = B.ps[0][0], dy = b[1] - a[1];
    const M = [a, [a[0], a[1] + dy * .55 + .04], [b[0], b[1] - dy * .55 - .04], b];
    const T = { ps: LOOK.map(() => M), sw: LOOK.map(() => .3), al: LOOK.map((_, k) => k < 3 ? [1, .7, .5][k] / LOOK[k].alpha : 0),
      wd: LOOK.map((_, k) => [1.3, .8, .6][k] / LOOK[k].width || 1), tw: LOOK.map((_, k) => k < 3 ? .8 : 0), tn: LOOK.map(() => 1.6),
      dr: LOOK.map(() => 1), dim: 1, fill: 0, pu: LOOK.map((_, k) => k < 3 ? 2 : 0) };
    return t < .5 ? blend(A, T, ease(t * 2)) : blend(T, B, ease(t * 2 - 1));
  };

  function pose() {
    const y = scrollY;
    let cur = null, j0 = 0;
    for (let j = 1; j < PLAN.length; j++) {
      const t = Math.max(0, Math.min(1, (y - spans[j][0]) / (spans[j][1] - spans[j][0])));
      if (t <= 0) break;
      j0 = j;
      cur = t >= 1 ? null : mix(cur || get(PLAN[j - 1][1]), get(PLAN[j][1]), t);
    }
    cur = cur || norm(get(PLAN[j0][1]));
    const small = innerWidth < 761;
    return LOOK.map((l, k) => Object.assign({}, l, {
      p: cur.ps[k],
      sway: l.sway * cur.sw[k],
      width: l.width * cur.wd[k] * (small ? 1.5 : 1),
      twist: l.twist * cur.tw[k] * (small ? .6 : 1),
      turns: 1.4 * cur.tn[k],
      draw: cur.dr[k],
      alpha: l.alpha * cur.al[k] * cur.dim * (small ? .9 : 1),
      fill: k === 0 ? cur.fill : 0,
      pulses: cur.pu[k] ?? l.pulses,
      phase: k * 1.7
    }));
  }

  /* cards a strand passes in front of: visible [data-over] elements on screen */
  const overCv = $('#strips-over');
  const overRects = () => {
    const out = [];
    for (const el of $$('[data-over]')) {
      const r = el.getBoundingClientRect();
      if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
      const host = el.closest('.sc') || el;
      if (parseFloat(getComputedStyle(host).opacity) < .3 || parseFloat(getComputedStyle(el).opacity) < .3) continue;
      out.push({ x: r.left - 2, y: r.top - 2, w: r.width + 4, h: r.height + 4, r: parseFloat(getComputedStyle(el).borderRadius) || 0 });
    }
    return out;
  };
  const front = () => heroView.anchors ? 1 - Math.max(0, Math.min(1, (scrollY - (tops[1] - 1.05 * VH())) / (.3 * VH()))) : 0;
  const strips = Ribbons.mount(cv, { resolve: pose, dpr: 1, front, hold: loading, steps: innerWidth < 761 ? 60 : 120, over: overCv ? { canvas: overCv, clip: overRects } : null });

  /* touch: anything marked data-lit lights up while a pen tip or pulse is on it, and fades shortly after.
     Cheap by design: the element list is cached per section, off-screen sections are skipped, and it runs at ~30Hz. */
  if (strips && strips.tips) {
    const PAD = 10;
    let groups = [], built = 0, odd = false;
    const build = () => {
      const by = new Map();
      for (const el of $$('[data-lit]')) {
        const sec = el.closest('section') || document.body;
        by.has(sec) || by.set(sec, []);
        by.get(sec).push(el);
      }
      groups = [...by];
      built = performance.now();
    };
    const touch = now => {
      requestAnimationFrame(touch);
      if ((odd = !odd)) return;
      if (now - built > 3000) build();
      const tips = strips.tips();
      for (const [sec, els] of groups) {
        const sr = sec.getBoundingClientRect();
        if (sr.bottom < 0 || sr.top > innerHeight) continue;
        for (const el of els) {
          if (!tips.length) { if (el._lit && now - el._lit > 450) { el._lit = 0; el.classList.remove('is-lit'); } continue; }
          const r = el.getBoundingClientRect();
          if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
          const hit = tips.some(([x, y]) => x > r.left - PAD && x < r.right + PAD && y > r.top - PAD && y < r.bottom + PAD);
          if (hit) { el._lit = now; el.classList.add('is-lit'); }
          else if (el._lit && now - el._lit > 450) { el._lit = 0; el.classList.remove('is-lit'); }
        }
      }
    };
    requestAnimationFrame(touch);
  }
  if (!strips) return;
  const still = $('#strips-still');
  if (still) still.hidden = true;
  /* the strands now draw these rails, so the CSS ones step back */
  document.documentElement.classList.add('has-strips');
  lenis && lenis.on('scroll', e => strips.kick(e.velocity));
})();

/* ---------------------------------------------------------------- hero: brush-reveal word cycle */
/* Every word is something the SDK fiscalises. The stroke paints in and the word exists only under it, */
/* then the stroke lifts off and takes the word with it. Each word has its own ChatGPT stroke and its own hand: */
/*   sale.     a fast blunt dash that splits into bristles, quick on and quick off */
/*   invoice.  a double pass, laid down in two strokes like an original and its copy */
/*   refund.   the rising stroke mirrored, painted right to left and lifted the same way: money going back */
/*   receipt.  a stamp with a torn end, printed on in steps like a thermal head and torn away downward */
(() => {
  const rot = $('#rot');
  if (!rot) return;
  const u = $('.u', rot), mk = $('.mk', u);
  mk.style.removeProperty('--wipe');          /* inherit the word's wipe, not the generic one */
  const url = n => `url(${new URL(`img/marks/${n}.webp`, location.href)})`;
  const WORDS = [
    { w: 'sale.', mk: 'hero-sale' },
    { w: 'invoice.', mk: 'hero-invoice' },
    { w: 'refund.', mk: 'hero-refund', rtl: true },
    { w: 'receipt.', mk: 'hero-receipt' }
  ];
  /* warm the masks so a swap never paints an empty stroke */
  WORDS.forEach(d => { new Image().src = `img/marks/${d.mk}.webp`; });
  const set = d => {
    u.firstChild.nodeValue = d.w;
    u.dataset.mk = d.mk;
    mk.style.setProperty('--mk', url(d.mk));
  };
  if (!hasGsap || reduced) return;
  /* closed: hidden behind the right inset, or the left inset for a right-to-left word */
  const shut = d => gsap.set(u, d.rtl ? { '--wipe': '0%', '--wipeL': '100%', y: 0, opacity: 1 }
                                      : { '--wipe': '100%', '--wipeL': '0%', y: 0, opacity: 1 });
  shut(WORDS[0]);
  const HOLD = 1.9;
  const tl = gsap.timeline({ repeat: -1, paused: true });
  ready.then(() => gsap.delayedCall(1.1, () => tl.play()));
  const paint = {
    'sale.': () => gsap.timeline()
      .to(u, { '--wipe': '0%', duration: .55, ease: 'expo.out' })
      .to({}, { duration: HOLD })
      .to(u, { '--wipeL': '100%', duration: .4, ease: 'power4.in' }),
    'invoice.': () => gsap.timeline()
      .to(u, { '--wipe': '42%', duration: .38, ease: 'power3.out' })
      .to(u, { '--wipe': '0%', duration: .5, ease: 'power3.inOut' }, '+=.08')
      .to({}, { duration: HOLD })
      .to(u, { '--wipeL': '100%', duration: .6, ease: 'power3.in' }),
    'refund.': () => gsap.timeline()
      .to(u, { '--wipeL': '0%', duration: .8, ease: 'power3.inOut' })
      .to({}, { duration: HOLD })
      .to(u, { '--wipe': '100%', duration: .55, ease: 'power3.in' }),
    'receipt.': () => gsap.timeline()
      .to(u, { '--wipe': '0%', duration: .85, ease: 'steps(14)' })
      .to({}, { duration: HOLD })
      .to(u, { y: '.18em', opacity: 0, duration: .45, ease: 'power3.in' })
  };
  WORDS.forEach(d => {
    tl.call(() => { set(d); shut(d); })
      .add(paint[d.w]())
      .to({}, { duration: .15 });
  });
  /* park the cycle once printing starts; nobody reads the headline then */
  ScrollTrigger.create({ trigger: '#hero', start: 'top top', end: '8% top',
    onLeave: () => tl.pause(), onEnterBack: () => tl.resume() });
})();

/* ---------------------------------------------------------------- hero: printer frames */
const hero = (() => {
  const FRAMES = 120;
  const canvas = $('#printer');
  const ctx = canvas.getContext('2d');
  let set = mobile() ? 'm' : 'd';
  const COARSE = 9;                                      // 0, 16, 32 … 112 and the last one
  let fine = FRAMES;
  let imgs = [], current = 0, want = 0, loaded = 0;

  const src = i => `assets/hero/${set}/f_${String(i + 1).padStart(3, '0')}.webp`;

  function load() {
    const batch = imgs = new Array(FRAMES); loaded = 0;
    /* first and last frames first, then ever finer passes: any prefix covers the whole scrub. The preloader only
       needs the coarse pass; the rest wait for the reveal, and the last, finest pass waits for an idle moment. */
    const order = [0, FRAMES - 1];
    for (let step = 16; step >= 1; step = step >> 1) {
      if (step === 1) fine = order.length;
      for (let i = 0; i < FRAMES; i += step) if (!order.includes(i)) order.push(i);
    }
    let next = 0, gate = COARSE;
    const lanes = 4;
    const open = n => { const from = gate; gate = n; if (from < n) for (let k = 0; k < lanes; k++) pump(); };
    const pump = () => {
      if (batch !== imgs || next >= gate) return;
      const i = order[next++];
      const im = new Image();
      im.decoding = 'async';
      /* decoded before it counts, so drawing a frame mid-scroll never waits on a decode */
      im.onload = async () => { try { await im.decode(); } catch (e) {} if (batch !== imgs) return; imgs[i] = im; loaded++; if (Math.abs(i - want) < Math.abs(current - want) || i === want) draw(want); pump(); };
      im.onerror = pump;
      im.src = src(i);
    };
    for (let k = 0; k < lanes; k++) pump();
    ready.then(() => {
      open(fine);
      const c = navigator.connection;
      if (c && (c.saveData || /2g/.test(c.effectiveType))) return;      // every second frame still scrubs fine
      (window.requestIdleCallback || setTimeout)(() => setTimeout(() => open(FRAMES), 1500));
    });
  }

  /* the camera: at rest the whole printer is in view; as the slip feeds out it closes in until the paper is as wide as
     .hero-close and the slot sits on its bottom edge. Both boxes are plain CSS, so each breakpoint frames its own shot. */
  const pin = $('.hero-pin'), restEl = $('.hero-rest'), closeEl = $('.hero-close');
  const AW = 900, AH = 1125;                             // the space the anchors and the paper data are in
  let dpr = 1, rest = null, close = null, org = [0, 0], cam = null, prog = 0;
  const rectOf = el => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    rest = rectOf(restEl); close = rectOf(closeEl); org = [canvas.offsetLeft, canvas.offsetTop];
    draw(want, true);
  }

  /* scale and offset (css px inside the pin) that put frame k where the camera wants it */
  const push = () => { const e = Math.max(0, Math.min(1, (prog - .03) / .42)); return e * e * (3 - 2 * e); };
  function shoot(k) {
    const s0 = Math.min(rest.w / AW, rest.h / AH), x0 = rest.x + (rest.w - AW * s0) / 2, y0 = rest.y + rest.h - AH * s0;
    const f = heroView.anchors && heroView.anchors.frames[k];
    const e = f ? push() : 0;
    if (!e) return { s: s0, x: x0, y: y0 };
    const sx = (f.s[0][0] + f.s[1][0]) / 2 * AW, sy = (f.s[0][1] + f.s[1][1]) / 2 * AH;
    const s1 = close.w / ((f.s[1][0] - f.s[0][0]) * AW * .845);          // the paper is .845 of the slot
    const s = s0 * Math.pow(s1 / s0, e);
    const px = x0 + sx * s0, py = y0 + sy * s0;
    return { s, x: px + (close.x + close.w / 2 - px) * e - sx * s, y: py + (close.y + close.h - py) * e - sy * s };
  }

  /* The render's own print is ~200px wide and turns to mush in close-up. data/hero-paper.json has the paper's edges, the
     feed and the light on it for every frame (measured from the frames), so the same slip is re-inked on top, sharp. */
  let paper = null, ink = null, shade = null, cuts = [];   // cuts: blank gaps between printed lines, the only places the slip may be split
  const LEN = 2.459;
  let INK = 600;                                         // ink pixels across: as many as the close-up shows, so it is never resampled much
  const at = (a, t) => { const i = Math.min(a.length - 2, Math.floor(t * (a.length - 1))), u = t * (a.length - 1) - i; return a[i] + (a[i + 1] - a[i]) * u; };

  function inkSlip(R) {
    INK = Math.max(360, Math.min(800, Math.round(close.w * dpr * 1.06)));
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = INK; c.height = Math.ceil(INK * LEN);
    g.scale(INK, INK);
    g.fillStyle = '#17191a'; g.textBaseline = 'middle';
    const L = .055, Rr = .935, money = n => Number(n).toFixed(2);
    const used = [[1.88, 2.31]];                         // the QR
    const put = (t, v, size, align = 'center', w = 500, a = 1, sp = 0) => {
      used.push([v - size * .56, v + size * .6]);
      g.save(); g.globalAlpha = a; g.scale(.01, .01);           // canvas fonts need sizes above 1px
      g.font = `${w} ${size * 100}px "JetBrains Mono",ui-monospace,monospace`;
      if ('letterSpacing' in g) g.letterSpacing = sp * 100 + 'px';
      g.textAlign = align;
      g.fillText(t, (align === 'left' ? L : align === 'right' ? Rr : (L + Rr) / 2) * 100, v * 100);
      g.restore();
    };
    const row = (l, r, v, size = .038, w = 500) => { put(l, v, size, 'left', w); put(r, v, size, 'right', w); };
    const rule = (v, dash) => { used.push([v - .004, v + .008]); g.fillStyle = '#17191a'; for (let x = L; x < Rr; x += dash ? .018 : 1) g.fillRect(x, v, dash ? .01 : Rr - L, .0032); };
    const name = R.seller.name.toUpperCase().split(' '), cutAt = name.length - 1;
    put(name.slice(0, cutAt).join(' '), .045, .041, 'center', 700); put(name.slice(cutAt).join(' '), .092, .041, 'center', 700);
    put('TIN ' + R.seller.tin, .134, .034); put(R.seller.address, .173, .034);
    rule(.22); put(R.title, .279, .05, 'center', 700, 1, .008); rule(.336);
    const [d, t] = R.receiptDate.split('T');
    [['Invoice No', R.invoiceNo], ['Date', d.split('-').reverse().join('/') + ' ' + t.slice(0, 5)], ['Device ID', R.device.id],
      ['Device serial', R.device.serial], ['Fiscal day No', R.fiscalDayNo],
      ['Receipt No', R.receiptCounter + '/' + String(R.receiptGlobalNo).padStart(6, '0')]].forEach(([l, r], i) => row(l, String(r), .386 + i * .053));
    rule(.72, 1);
    R.lines.forEach((l, i) => { const v = .784 + i * .1255; row(l.name, money(l.qty * l.price) + ' ' + l.taxCode, v); put(`${l.qty} x ${money(l.price)}`, v + .05, .032, 'left', 500, .75); });
    rule(1.155, 1);
    const x = R.taxes[0]; row(x.name + ' sales', money(x.sales), 1.216); row(x.name + ' tax', money(x.tax), 1.269);
    row('TOTAL ' + R.currency, money(R.total), 1.353, .049, 700);
    row(R.payments[0].moneyType, money(R.payments[0].amount), 1.427); row('Change', money(R.change), 1.482);
    rule(1.545, 1);
    put('Verification code', 1.607, .036); put(R.verificationCode, 1.681, .058, 'center', 700);
    put('You can verify this receipt manually at', 1.767, .029, 'center', 500, .8); put(R.qrUrl, 1.808, .029, 'center', 500, .8);
    put('THANK YOU', 2.353, .029, 'center', 500, .8, .006);
    if (window.qrcode) {
      const q = qrcode(0, 'M'); q.addData(R.qrData); q.make();
      const n = q.getModuleCount(), m = .392 / n, qx = (L + Rr) / 2 - .196;
      g.setTransform(1, 0, 0, 1, 0, 0);
      for (let y = 0; y < n; y++) for (let c2 = 0; c2 < n; c2++) if (q.isDark(y, c2)) {
        const a = Math.round((qx + c2 * m) * INK), b = Math.round((1.899 + y * m) * INK);
        g.fillRect(a, b, Math.round((qx + (c2 + 1) * m) * INK) - a, Math.round((1.899 + (y + 1) * m) * INK) - b);
      }
    }
    used.sort((p, q) => p[0] - q[0]);
    cuts = [];
    let end = used[0][1];
    for (const [p, q] of used) {
      if (p > end + .002 && (end + p) / 2 - (cuts.at(-1) || 0) > .085) cuts.push((end + p) / 2);
      end = Math.max(end, q);
    }
    return c;
  }

  ready.then(async () => {
    try {
      const [P, R] = await Promise.all([fetch('data/hero-paper.json').then(r => r.json()), FiscalReceipt.load()]);
      await Promise.all([500, 700].map(w => document.fonts.load(`${w} 20px "JetBrains Mono"`)));
      const raw = atob(P.shade), [gx, gy] = P.grid;
      shade = P.frames.map((_, j) => {
        const c = document.createElement('canvas'); c.width = gx; c.height = gy;
        const g = c.getContext('2d'), d = g.createImageData(gx, gy), o = j * gx * gy * 3;
        for (let i = 0; i < gx * gy; i++) { for (let ch = 0; ch < 3; ch++) d.data[i * 4 + ch] = raw.charCodeAt(o + i * 3 + ch); d.data[i * 4 + 3] = 255; }
        g.putImageData(d, 0, 0);
        return c;
      });
      ink = inkSlip(R); paper = P;
      draw(want, true);
    } catch (e) {}                                       // the render's own print stays
  });

  /* the slip in strips: each one is a small affine patch between the two paper edges */
  function lay(k) {
    const F = paper && paper.frames[k - paper.first];
    if (!F) return;
    const [top, slot, tilt0, tilt1, a, b] = F, xl = F.slice(6, 12), xr = F.slice(12, 18), span = slot - top;
    const feed = y => a / 1e3 * y + b / 1e6 * y * y, sh = shade[k - paper.first];
    const tail = span - 5, S = cam.s * dpr;
    /* where a gap sits on the paper: feed() solved for y */
    const A = a / 1e3, B = b / 1e6, where = v => Math.abs(B) < 1e-9 ? v / A : (Math.sqrt(Math.max(0, A * A + 4 * B * v)) - A) / (2 * B);
    const head = Math.min(7, where(.018));               // below the torn edge, above the first line of print
    if (tail - head < 6) return;
    const ys = [head, ...cuts.map(where).filter(y => y > head + 3 && y < tail - 3), tail], n = ys.length - 1;
    ctx.save();
    ctx.imageSmoothingQuality = 'low';
    for (let i = 0; i < n; i++) {
      const y0 = ys[i], y1 = ys[i + 1], v0 = feed(y0), v1 = Math.min(LEN, feed(y1));
      if (v1 - v0 < .001) break;
      const l0 = at(xl, y0 / span) + 1.5, r0 = at(xr, y0 / span) - 1.5, l1 = at(xl, y1 / span) + 1.5, t = tilt0 + (tilt1 - tilt0) * y0 / span;
      const lap = i < n - 1 ? .6 / S : 0, h = y1 - y0;    // strips overlap by a hair so no seam shows
      /* unit square -> patch */
      const m = [(r0 - l0) * S, t * S, (l1 - l0) * S, h * S, ((l0 * cam.s + cam.x - org[0]) * dpr), ((top + y0 - t / 2) * cam.s + cam.y - org[1]) * dpr];
      ctx.setTransform(...m);
      const gh = sh.height, g0 = Math.max(0, Math.min(gh - 1.01, y0 / span * gh - .5)), g1 = Math.max(g0 + .01, Math.min(gh - 1, y1 / span * gh - .5));
      ctx.drawImage(sh, .5, g0 + .5, sh.width - 1, g1 - g0, 0, 0, 1, 1 + lap / h);
      ctx.drawImage(ink, 0, v0 * INK, INK, Math.min(ink.height - v0 * INK, (v1 - v0) * INK * (1 + lap / h)), 0, 0, 1, 1 + lap / h);
    }
    ctx.restore();
  }

  /* nearest loaded frame, so a fast scroll never paints a blank */
  function nearest(i) {
    for (let d = 0; d < FRAMES; d++) {
      if (imgs[i - d]) return i - d;
      if (imgs[i + d]) return i + d;
    }
    return -1;
  }

  /* the slip feeds up under the nav and, on wide screens, the printer sinks into the floor. Erased here rather than with a
     CSS mask, which would make the browser re-composite the whole canvas on every scrolled frame. */
  let veil = null;
  function fade() {
    const w = canvas.width, h = canvas.height, y0 = 46 * dpr, y1 = 92 * dpr;
    if (!veil || veil.h !== h) {
      const a = ctx.createLinearGradient(0, y0, 0, y1), b = ctx.createLinearGradient(0, h * .88, 0, h);
      a.addColorStop(0, '#000'); a.addColorStop(1, 'transparent'); b.addColorStop(0, 'transparent'); b.addColorStop(1, 'rgba(0,0,0,.8)');
      veil = { h, a, b };
    }
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = veil.a; ctx.fillRect(0, 0, w, y1);
    if (innerWidth > 760) { ctx.fillStyle = veil.b; ctx.fillRect(0, h * .88, w, h * .12 + 1); }
    ctx.globalCompositeOperation = 'source-over';
  }

  let shown = -1;
  function draw(i, force) {
    want = i;
    const k = nearest(i);
    if (k < 0 || !rest || (k === current && shown === prog && !force && canvas.dataset.drawn)) return;
    current = k; shown = prog;
    heroView.frame = k;
    cam = shoot(k);
    const im = imgs[k];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = cam.s * dpr > 1 ? 'low' : 'high';     // enlarging gains nothing from the slow filter
    ctx.drawImage(im, (cam.x - org[0]) * dpr, (cam.y - org[1]) * dpr, AW * cam.s * dpr, AH * cam.s * dpr);
    lay(k);
    fade();
    canvas.dataset.drawn = 1;
  }

  load();
  size();
  onResize(() => {
    const s = mobile() ? 'm' : 'd';
    if (s !== set) { set = s; load(); }
    size();
  });

  /* render space (0..1 of the frame, y down) to viewport px, through the camera */
  fetch('data/hero-anchors.json').then(r => r.ok ? r.json() : null).then(a => {
    if (!a) return;
    const px = (x, y) => { const r = pin.getBoundingClientRect(); return [r.left + cam.x + x * cam.s, r.top + cam.y + y * cam.s]; };
    heroView.at = (nx, ny) => px(nx * AW, ny * AH);
    /* the visible slip as a box in viewport px, for the strands to keep clear of */
    heroView.slip = () => {
      const f = a.frames[heroView.frame], w = (f.s[1][0] - f.s[0][0]) * AW * .845, mx = (f.s[0][0] + f.s[1][0]) / 2 * AW;
      const [l, t] = px(mx - w / 2, Math.min(f.l[0][1], f.l[1][1]) * AH), [r, b] = px(mx + w / 2, (f.s[0][1] + f.s[1][1]) / 2 * AH);
      return { left: l, right: r, top: Math.max(t, 64), bottom: b, width: r - l, height: b - Math.max(t, 64), full: b - t, push: push(),
        tl: px(f.l[0][0] * AW, 0)[0], tr: px(f.l[1][0] * AW, 0)[0] };
    };
    heroView.anchors = a;
    if (!cam) cam = shoot(0);                            // on a slow link this lands before the first frame does
    draw(want, true);
  }).catch(() => {});

  return { frame: p => { prog = p; draw(Math.round(Math.min(1, p / .88) * (FRAMES - 1))); }   /* done at 88%: a beat on the finished slip */, loaded: () => loaded, COARSE, FRAMES };
})();

/* ---------------------------------------------------------------- hero: copy stages */
const intro = (() => {
  const stages = $$('.stage'), steps = $$('.hero-steps li'), pin = $('.hero-pin');
  const CUTS = [0, 0.2, 0.46, 0.72, 1];
  let on = 0, tl = null;

  const lines = st => $$('.display .ln>span, .display:not(:has(.ln)), .tech, .lede, .cta', st);

  function go(n) {
    if (n === on) return;
    const from = stages[on], to = stages[n], down = n > on;
    on = n;
    steps.forEach((li, i) => li.classList.toggle('is-on', i <= n));
    if (!hasGsap || reduced) {
      stages.forEach(s => s.classList.toggle('is-on', s === to));
      return;
    }
    $$('.loop').forEach((l, i) => l.classList.toggle('is-on', i === n));
    tl && tl.progress(1).kill();
    tl = gsap.timeline()
      .to(lines(from), { y: down ? -40 : 40, opacity: 0, duration: .35, stagger: .03, ease: 'power2.in' })
      .set(from, { className: 'stage' })
      .set(to, { className: 'stage is-on' })
      .fromTo(lines(to), { y: down ? 60 : -60, opacity: 0 },
        { y: 0, opacity: 1, duration: .8, stagger: .06, ease: 'expo.out' });
  }

  if (!hasGsap) return;

  const frame = glide(p => hero.frame(p));
  ScrollTrigger.create({
    ...pinned('#hero', '.hero-pin'),
    onUpdate: s => {
      const p = s.progress;
      frame(p);
      pin.classList.toggle('is-printing', p > 0.035);
      let n = CUTS.findIndex((c, i) => p >= c && p < CUTS[i + 1]);
      if (n < 0) n = 3;
      heroView.stage = n;
      go(n);
      steps.forEach((li, i) => li.style.setProperty('--p',
        Math.max(0, Math.min(1, (p - CUTS[i]) / (CUTS[i + 1] - CUTS[i])))));
    }
  });

  /* the glow breathes with the feed */
  if (!reduced) {
    gsap.to('.hero-glow', { scale: 1.25, opacity: .8, ease: 'none',
      scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom bottom', scrub: 1 } });
    /* the light trails drift and swell as the slip feeds, a slow camera push */
    gsap.fromTo('.hero-plate', { scale: 1 }, { scale: 1.18, xPercent: -3, ease: 'none',
      scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom bottom', scrub: 1.2 } });
  }

  /* intro: built paused, the preloader releases it. The brand mark stays put: the preloader's mark lands on it. */
  if (reduced) return null;
  return gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } })
    .from('#nav .brand > span, #nav .links, #nav .nav-r', { y: -30, opacity: 0, duration: 1, stagger: .06 }, .1)
    .from('#headline .ln>span', { yPercent: 105, duration: 1.3, stagger: .1 }, .15)
    .from('.stage[data-stage="0"] .lede, .stage[data-stage="0"] .cta',
      { y: 30, opacity: 0, duration: 1, stagger: .08 }, .45)
    .from('#printer', { y: 80, opacity: 0, duration: 1.6 }, .2);
})();

/* ---------------------------------------------------------------- preloader */
/* The page prints itself. The mark comes off a lime print head row by row while the real assets land (fonts
   and the first hero frames), with the count honest to what has arrived. Then the unprinted sheet
   feeds down off the screen, the hero intro runs under it, and the mark flies into the nav brand and becomes it. */
(() => {
  const pl = $('#pl');
  const html = document.documentElement;
  let over = false;
  const done = () => {
    if (over) return;
    over = true;
    pl && pl.remove();
    html.classList.remove('is-loading');
    lenis && lenis.start();
    intro && intro.paused() && intro.play();
    release();
  };
  /* no motion, no GSAP, or the page reloaded mid-scroll: no ceremony */
  if (!pl || !hasGsap || reduced || scrollY > 40) { done(); return; }
  lenis && lenis.stop();

  const sheet = $('.pl-sheet', pl), box = $('#pl-mark'), svg = $('.pl-ink', box), head = $('.pl-head', box);
  const rule = $('.pl-rule', pl), ui = $('.pl-ui', pl), num = $('#pl-n');
  const navMark = $('#nav .brand .mark');
  let boxR = box.getBoundingClientRect();
  addEventListener('resize', () => { boxR = box.getBoundingClientRect(); });

  /* opening beat: the head draws in from the centre, the readout rises */
  gsap.from(head, { scaleX: 0, duration: 1.1, ease: 'expo.out' });
  gsap.from(rule, { scaleX: 0, duration: 1.6, ease: 'expo.out' });
  gsap.from(ui.children, { y: 26, opacity: 0, duration: 1, stagger: .1, ease: 'expo.out', delay: .15 });

  let seen = false;
  try { seen = !!sessionStorage.getItem('zf-pl'); sessionStorage.setItem('zf-pl', '1'); } catch (e) {}
  /* coming back from the docs: the page is already covered by the transition, so a short print and the tear */
  if (window.zfTransit && zfTransit.arrived) seen = true;
  const MIN = seen ? 350 : 900, MAX = 3000, NEED = hero.COARSE, t0 = performance.now();

  let fonts = 0;
  document.fonts.ready.then(() => { fonts = 1; });
  /* the background pattern is not waited for: it fades in under the strips whenever it lands */
  const target = () => Math.min(1, .3 * fonts + .7 * Math.min(1, hero.loaded() / NEED));

  let p = 0;
  const render = () => {
    svg.style.clipPath = `inset(0 0 ${((1 - p) * 100).toFixed(2)}% 0)`;
    head.style.top = (p * 100).toFixed(2) + '%';
    rule.style.top = (boxR.top + p * boxR.height).toFixed(1) + 'px';
    /* a thermal head never burns perfectly evenly */
    head.style.opacity = p >= 1 ? 1 : (.78 + Math.random() * .22).toFixed(2);
    num.textContent = String(Math.round(p * 100)).padStart(3, '0');
  };
  render();

  const tick = () => {
    const el = performance.now() - t0;
    const goal = Math.min(el > MAX ? 1 : target(), el / MIN);
    p += (goal - p) * (1 - Math.exp(-gsap.ticker.deltaRatio(60) * .13));    // by time, not by frame: slow phones wait no longer
    if (goal >= .999 && p > .993) p = 1;
    render();
    if (p >= 1) { gsap.ticker.remove(tick); finish(); }
  };
  gsap.ticker.add(tick);

  /* the torn edge: one zigzag polygon, the paper layer's copy sits 3px lower so the lime layer shows as the edge */
  const tear = dy => {
    const W = 22, A = 9, n = Math.ceil(innerWidth / W) + 2;
    let pts = '';
    for (let i = 0; i <= n; i++) pts += `${i * W}px ${(i % 2 ? A : 0) + dy}px,`;
    return `polygon(${pts}100% 100%,0 100%)`;
  };

  function finish() {
    const r = navMark.getBoundingClientRect(), m = box.getBoundingClientRect();
    $('.pl-edge', sheet).style.clipPath = tear(0);
    $('.pl-paper', sheet).style.clipPath = tear(3);
    gsap.timeline({ defaults: { ease: 'expo.inOut' }, onComplete: done })
      /* the last row burns: a hot flash through the mark, the head blooms and goes out */
      .fromTo(svg, { filter: 'brightness(2.6) drop-shadow(0 0 70px rgba(198,255,61,.95))' },
        { filter: 'brightness(1) drop-shadow(0 0 26px rgba(198,255,61,.2))', duration: .9, ease: 'power3.out' }, 0)
      .to(head, { scaleX: 2.2, opacity: 0, duration: .45, ease: 'power3.out' }, 0)
      .to(rule, { opacity: 0, duration: .4 }, 0)
      .to(ui.children, { y: 40, opacity: 0, duration: .5, stagger: .06, ease: 'power3.in' }, .05)
      /* the mark travels to the brand slot in the nav, shrinking as it goes */
      .to(box, { x: r.left + r.width / 2 - (m.left + m.width / 2), y: r.top + r.height / 2 - (m.top + m.height / 2),
        scale: r.width / m.width, duration: 1 }, .15)
      /* tear: the sheet feeds down with a lime zigzag on its leading edge and the hero prints in behind it */
      .add(() => pl.classList.add('is-out'), .15)
      .fromTo(sheet, { yPercent: 0 }, { yPercent: 102, duration: 1.05, ease: 'power4.inOut' }, .2)
      .add(() => { intro.play(); release(); }, .5)
      .set(navMark, { opacity: 1 }, 1.15)
      .set(box, { opacity: 0 }, 1.15);
  }
})();

/* ---------------------------------------------------------------- testimonial marquee */
(async () => {
  const sec = $('#voices'), grid = $('#tweets');
  const local = ['localhost', '127.0.0.1', ''].includes(location.hostname);
  let data;
  try {
    const r = await fetch('data/tweets.json', { cache: 'no-cache' });
    if (!r.ok) return;
    data = await r.json();
  } catch (e) { return; }
  const list = (data.tweets || []).filter(t => local || !t.placeholder);
  if (!list.length) return;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rich = s => esc(s).replace(/(^|\s)(@[A-Za-z0-9_]{1,15})/g, '$1<b>$2</b>').replace(/(^|\s)(#[A-Za-z0-9_]+)/g, '$1<b>$2</b>');
  const hue = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return [82, 150, 45, 190, 20][Math.abs(h) % 5]; };
  const when = d => { const t = new Date(d); return isNaN(t) ? '' : t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
  const X = 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z';

  grid.innerHTML = list.map(t => {
    const label = (t.name || t.handle || '?').replace(/^@/, '');
    const ini = esc(label.charAt(0).toUpperCase()), h = hue(t.handle || label);
    const av = t.avatar
      ? `<img class="tw-av" src="${esc(t.avatar.replace('_400x400', '_normal'))}" alt="" loading="lazy" data-i="${ini}" data-h="${h}">`
      : `<span class="tw-av" style="background:hsl(${h} 70% 62%)">${ini}</span>`;
    return `<a class="tw" href="${esc(t.url || '#')}" target="_blank" rel="noopener">
      <div class="tw-top">${av}<span class="tw-id"><b>${esc(t.name || t.handle)}</b><span>${esc(t.handle)}</span></span>
      <svg class="tw-x" viewBox="0 0 24 24" aria-hidden="true"><path d="${X}"/></svg></div>
      <div class="tw-body">${rich(t.text)}</div>
      <div class="tw-foot"><span>${esc(when(t.date))}</span>${t.placeholder ? '<span class="tw-flag">placeholder</span>' : ''}</div></a>`;
  }).join('');
  sec.hidden = false;
  /* CSS owns this fade (it also hides the strip once printing starts), so no GSAP on the wrapper */
  ready.then(() => setTimeout(() => sec.classList.add('is-in'), reduced ? 0 : 700));

  const avatars = scope => $$('img.tw-av', scope).forEach(img => img.addEventListener('error', () => {
    const s = document.createElement('span');
    s.className = 'tw-av';
    s.style.background = `hsl(${img.dataset.h} 70% 62%)`;
    s.textContent = img.dataset.i || '?';
    img.replaceWith(s);
  }, { once: true }));
  avatars(grid);
  if (window.ScrollTrigger) ScrollTrigger.refresh();
  if (reduced || !hasGsap) return;

  const cards = [...grid.children], track = document.createElement('div');
  track.className = 'tw-track';
  cards.forEach(c => track.appendChild(c));
  grid.appendChild(track);
  grid.classList.add('marquee');
  const gap = parseFloat(getComputedStyle(track).gap) || 0, setW = track.scrollWidth + gap;
  /* counted, not `while`: a strip with no width would never fill and would hang the page */
  const sets = setW > gap ? Math.ceil(grid.clientWidth / setW) : 0;
  for (let n = 0; n < sets; n++) cards.forEach(c => {
    const k = c.cloneNode(true);
    k.setAttribute('aria-hidden', 'true');
    k.tabIndex = -1;
    avatars(k);
    track.appendChild(k);
  });

  let x = 0, hover = false, seen = false, vel = 0;
  grid.addEventListener('pointerenter', () => hover = true);
  grid.addEventListener('pointerleave', () => hover = false);
  /* scroll speed leaks into the marquee, so a flick of the wheel throws it */
  lenis && lenis.on('scroll', e => { vel = Math.max(-30, Math.min(30, e.velocity)); });
  gsap.ticker.add(() => {
    if (!seen) return;
    vel *= .92;
    x -= (0.7 + Math.abs(vel) * .35) * gsap.ticker.deltaRatio(60) * (hover ? .2 : 1);
    if (x <= -setW) x += setW;
    gsap.set(track, { x });
  });
  /* it lives in the pinned hero, so it runs until printing starts rather than by viewport */
  const pin = sec.closest('.hero-pin');
  seen = true;
  new MutationObserver(() => { seen = !pin.classList.contains('is-printing'); })
    .observe(pin, { attributes: true, attributeFilter: ['class'] });
  gsap.set(track.children, { opacity: 0 });
  ready.then(() => gsap.fromTo(track.children, { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, ease: 'expo.out', stagger: { amount: .5 }, delay: .9 }));
})();

/* ---------------------------------------------------------------- anatomy */
(async () => {
  const host = $('#an-receipt'), paper = $('#an-paper'), hl = $('#an-hl'), wrap = $('.an-paper-wrap');
  const items = $$('#an-list li');
  let data;
  try { data = await FiscalReceipt.load(); } catch (e) { return; }
  FiscalReceipt.render(host, data);
  $('#vcode').textContent = data.verificationCode;
  await document.fonts.ready;

  /* the margin note: the active item's explanation, written out letter by letter in hand */
  const note = $('#an-note'), wide = matchMedia('(min-width:1081px)');
  function transcribe(html) {
    note.innerHTML = html.replace(/<code>/g, '<span class="k">').replace(/<\/code>/g, '</span>');
    const chars = [];
    const walk = node => [...node.childNodes].forEach(c => {
      if (c.nodeType !== 3) return walk(c);
      const frag = document.createDocumentFragment();
      c.textContent.replace(/\s+/g, ' ').split(/( )/).forEach(w => {
        if (!w) return;
        if (w === ' ') return frag.append(' ');
        const word = document.createElement('span');
        word.className = 'w';
        for (const ch of w) { const k = document.createElement('span'); k.textContent = ch; word.append(k); chars.push(k); }
        frag.append(word);
      });
      c.replaceWith(frag);
    });
    walk(note);
    return chars;
  }
  function writeNote(n, ty, mid, instant) {
    if (!note || !wide.matches) return;
    const place = () => {
      const chars = transcribe($('p', items[n]).innerHTML);
      const H = wrap.clientHeight, h = note.offsetHeight;
      note.style.top = Math.max(16, Math.min(H - h - 16, ty + mid + 84)) + 'px';
      note.style.opacity = 1;
      if (!hasGsap || reduced || instant) return;
      gsap.fromTo(chars, { opacity: 0, y: 5, rotate: -6 },
        { opacity: 1, y: 0, rotate: 0, duration: .32, ease: 'power2.out', stagger: .011, overwrite: true });
    };
    if (!hasGsap || instant || !note.textContent) return place();
    gsap.to(note, { opacity: 0, y: -6, duration: .16, ease: 'power1.in', overwrite: true,
      onComplete: () => { gsap.set(note, { y: 0 }); place(); } });
  }

  let on = -1;
  function focus(n, instant, again) {
    if (n === on && !instant && !again) return;
    on = n;
    items.forEach((li, i) => li.classList.toggle('is-on', i === n));
    const part = $(`[data-part="${items[n].dataset.part}"]`, host);
    const top = part.offsetTop + host.offsetTop, h = part.offsetHeight;
    const pad = 8;
    const y = wrap.clientHeight / 2 - (top + h / 2);
    const max = 0, min = wrap.clientHeight - paper.offsetHeight - 40;
    const ty = Math.max(Math.min(y, max + 60), Math.min(min, 60));
    writeNote(n, ty, top + h / 2, instant || reduced);
    if (!hasGsap || reduced || instant) {
      paper.style.transform = `translateY(${ty}px)`;
      Object.assign(hl.style, { top: top - pad + 'px', height: h + pad * 2 + 'px' });
      return;
    }
    gsap.to(paper, { y: ty, duration: 1.1, ease: 'expo.out', overwrite: true });
    gsap.to(hl, { top: top - pad, height: h + pad * 2, duration: .9, ease: 'expo.out', overwrite: true });
  }
  focus(0, true);
  if (!hasGsap) return;

  /* one flick moves one part: snap to the middle of each part's slice of the scroll */
  const N = items.length;
  ScrollTrigger.create({
    ...pinned('#anatomy', '.an-pin'),
    snap: { snapTo: [0, ...items.map((_, i) => (i + .5) / N), 1], inertia: false, delay: .05,
      duration: { min: .3, max: .8 }, ease: 'power3.inOut' },
    onUpdate: s => focus(Math.min(N - 1, Math.floor(s.progress * N * .999))),
    onEnter: () => focus(on, false, true)
  });
  items.forEach((li, i) => li.addEventListener('click', () => {
    const st = ScrollTrigger.getAll().find(t => t.trigger === $('#anatomy'));
    const y = st.start + (st.end - st.start) * ((i + .5) / items.length);
    lenis ? lenis.scrollTo(y, { duration: 1.2 }) : scrollTo({ top: y, behavior: 'smooth' });
  }));
  onResize(() => focus(on, true));

  if (!reduced)
    gsap.from('.an-head > *', { y: 60, opacity: 0, duration: 1.2, stagger: .1, ease: 'expo.out',
      scrollTrigger: { trigger: '#anatomy', start: 'top 70%' } });
})();

/* ---------------------------------------------------------------- run the day */
/* One timeline, one label per step at the moment that step is fully built. Scroll scrubs it, and snapping */
/* to the labels is the hijack: a flick of the wheel carries you to the next finished step and holds there. */
/* Values are real: the signing string follows signing.ts, the hash is its SHA-256, the signature is a P-256 */
/* DER signature from a throwaway key, and the code is md5(signature)[0:16]. */
(() => {
  const RUN = {
    parts: [['deviceID', '37367'], ['receiptType', 'FISCALINVOICE'], ['currency', 'USD'], ['globalNo', '29'],
      ['receiptDate', '2026-10-19T14:35:41'], ['total · cents', '12000'], ['taxes', 'C0.00012000'],
      ['previousHash', 'q8mX2fW7cR1tY4uN9bV3kD6hL0pJ5sA8eG2iZ7oQ1xM=']],
    hash: 'ZLpYIkQFxhQBhH3Dm9aMl6zaAJfywjBuLRf8jIoPvvs=',
    der: '304402202cab966aae5ef72dbab82809082d843660d929db9e5c8f76fe0754c6f19b0c430220185957f550e52368fed1ba44a78316610520e979b3c22c8782de1ef158b1ec38',
    qr: 'https://fdmstest.zimra.co.zw/0000037367191020260000000029f244414b5f63f059'
  };
  const sec = $('#code');
  if (!sec) return;
  const steps = $$('#run-steps li'), lines = $$('#runcode .l'), scenes = $$('.sc', sec), N = steps.length;

  /* signing string chips */
  $('#chips').innerHTML = RUN.parts.map(([k, v]) => `<div class="chip" data-lit><b>${v}</b><span>${k}</span></div>`).join('');

  /* DER bytes: 30 len | 02 len r | 02 len s */
  const hexBytes = RUN.der.match(/../g);
  const rLen = parseInt(hexBytes[3], 16);
  $('#bytes').innerHTML = hexBytes.map((b, i) => {
    const cls = i < 2 || i === 2 || i === 3 || i === 4 + rLen || i === 5 + rLen ? 'q' : i < 4 + rLen ? 'r' : 's';
    return `<span class="${cls}" data-lit>${b}</span>`;
  }).join('');

  drawQr($('#qr'), RUN.qr);

  function show(i) {
    if (ui.step !== i) ui.stepAt = performance.now();
    ui.step = i;
    steps.forEach((li, k) => li.classList.toggle('is-on', k === i));
    lines.forEach(l => {
      const own = (l.dataset.s || '').split(' ').filter(Boolean).map(Number);
      l.classList.toggle('is-on', own.includes(i));
      l.classList.toggle('is-done', !own.length || (!own.includes(i) && Math.max(...own) < i));
    });
    const ws = $('#win-step');
    if (ws) ws.textContent = $('h3', steps[i]).textContent;
    $('#run-n').textContent = String(i + 1).padStart(2, '0');
  }
  show(0);

  if (!hasGsap) { scenes.forEach(s => { s.style.opacity = 1; s.style.visibility = 'visible'; s.style.position = 'relative'; }); return; }

  /* reduced motion: no scrub choreography, every scene shows its finished state as you pass */
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.out', duration: .3 } });
  const scrambleHash = { p: 0 };
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const renderHash = () => {
    const k = Math.floor(scrambleHash.p * RUN.hash.length);
    let out = RUN.hash.slice(0, k);
    for (let i = k; i < RUN.hash.length; i++) out += scrambleHash.p > 0 ? GLYPHS[(Math.random() * 64) | 0] : '·';
    $('#hashout').textContent = out;
  };
  renderHash();

  const at = i => i;                         // each step owns one unit of timeline
  const enter = (i, el) => tl.fromTo(el, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: .25 }, at(i));
  const leave = (i, el) => tl.to(el, { autoAlpha: 0, y: -40, duration: .1, ease: 'power2.in' }, at(i) - .1);

  const [sTls, sDay, sCents, sStr, sDer, sChain, sQr, sClose] = scenes;

  // 0 · handshake
  gsap.set(sTls, { autoAlpha: 1 });          // the first scene is already up when the section pins
  tl.from('.pk-a', { x: -40, autoAlpha: 0, duration: .25 }, .1)
    .to('.pk-a', { left: '62%', xPercent: -100, duration: .3, ease: 'none' }, .2)
    .to('.pk-a', { autoAlpha: 0, duration: .08 }, .5)
    .from('.pk-b', { x: 40, autoAlpha: 0, duration: .25 }, .25)
    .to('.pk-b', { right: '62%', xPercent: 100, duration: .3, ease: 'none' }, .35)
    .to('.pk-b', { autoAlpha: 0, duration: .08 }, .65)
    .fromTo('.lock .shackle', { y: -5 }, { y: 0, duration: .15 }, .62)
    .from('.lock', { scale: .6, autoAlpha: 0, duration: .2 }, .5)
    .from('.taxcard', { y: 60, autoAlpha: 0, duration: .25 }, .68)
    .addLabel('h0', .9);
  leave(1, sTls);

  // 1 · day opens, odometer rolls 19 → 20
  enter(1, sDay);
  tl.to('.odo-col', { yPercent: -50, duration: .35, stagger: .05, ease: 'power4.inOut' }, 1.25)
    .from('.status', { autoAlpha: 0, scale: .8, duration: .2 }, 1.55)
    .addLabel('h1', 1.9);
  leave(2, sDay);

  // 2 · cents
  enter(2, sCents);
  tl.fromTo('.c-to', { autoAlpha: 0, scale: 1.3, filter: 'blur(12px)' }, { autoAlpha: 1, scale: 1, filter: 'blur(0px)', duration: .3 }, 2.4)
    .to('.c-from', { autoAlpha: 0, scale: .7, filter: 'blur(12px)', duration: .25 }, 2.38)
    .from('.c-bad', { autoAlpha: 0, x: -20, duration: .2 }, 2.62)
    .addLabel('h2', 2.9);
  leave(3, sCents);

  // 3 · chips fly in and line up; 4 · they collapse into the hash
  enter(3, sStr);
  tl.from('.chip', { y: 70, x: () => gsap.utils.random(-80, 80), rotate: () => gsap.utils.random(-12, 12), autoAlpha: 0,
        stagger: .05, duration: .3, ease: 'back.out(1.6)' }, 3.12)
    .set('.hashbox', { autoAlpha: 0 }, 3)
    .addLabel('h3', 3.9)
    .to('.chip', { scale: .86, autoAlpha: .3, duration: .25, stagger: .015 }, 4.05)
    .fromTo('.hashbox', { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: .2 }, 4.15)
    .to(scrambleHash, { p: 1, duration: .5, ease: 'none', onUpdate: renderHash }, 4.25)
    .addLabel('h4', 4.9);
  leave(5, sStr);

  // 5 · DER bytes
  enter(5, sDer);
  tl.from('#bytes span', { autoAlpha: 0, scale: .4, stagger: { each: .006, from: 'start' }, duration: .15 }, 5.15)
    .from('.der-key span', { autoAlpha: 0, y: 10, stagger: .06, duration: .15 }, 5.6)
    .addLabel('h5', 5.9);
  leave(6, sDer);

  // 6 · the chain: 29 slides in and the link draws
  enter(6, sChain);
  tl.from('.b27, .b28, .l1', { autoAlpha: 0, x: -40, stagger: .05, duration: .2 }, 6.12)
    .from('.b29', { x: 220, autoAlpha: 0, duration: .35, ease: 'expo.out' }, 6.3)
    .from('.l2', { scaleX: 0, duration: .2 }, 6.55)
    .addLabel('h6', 6.9);
  leave(7, sChain);

  // 7 · QR modules pop, code types in
  enter(7, sQr);
  tl.from('#qr path', { autoAlpha: 0, duration: .05, stagger: .014 }, 7.1)
    .from('.vbox > *', { autoAlpha: 0, x: 30, stagger: .06, duration: .2 }, 7.4)
    .addLabel('h7', 7.9);
  leave(8, sQr);

  // 8 · counters re-sort into FDMS order, then the day closes
  enter(8, sClose);
  const ctrs = $$('.ctr');
  ctrs.forEach((c, i) => gsap.set(c, { y: i * 78 }));
  tl.to(ctrs, { y: (i, el) => +el.dataset.o * 78, duration: .35, ease: 'power3.inOut', stagger: .03 }, 8.2)
    .from('.closed', { autoAlpha: 0, y: 30, duration: .25 }, 8.55)
    .addLabel('h8', 8.9)
    .to({}, { duration: .1 }, 8.9);

  const total = tl.duration();
  ScrollTrigger.create({
    ...pinned('#code', '.run-pin'),
    scrub: reduced ? true : .7,
    animation: tl,
    snap: reduced ? false : {
      snapTo: 'labelsDirectional', inertia: false, duration: { min: .35, max: 1.1 }, delay: .06, ease: 'power3.inOut'
    },
    onUpdate: s => {
      show(Math.min(N - 1, Math.floor(s.progress * total * .9999)));
      gsap.set('#run-bar', { scaleX: s.progress });
      ui.run = s.progress;
    }
  });

  /* the dither field behind the stage is the thermal printer's own way of drawing tone */
  if (window.Dither) Dither.mount($('#run-dither'), { pixelSize: 4, colorNum: 3, waveSpeed: .035, scale: 1.4, brightness: -.08, bias: [1, 0] });

  wireCopy($('#copycode'), () => $('#runcode').innerText, $('#copycode span'));
})();

/* ---------------------------------------------------------------- field notes, horizontal */
(() => {
  const sec = $('#notes'), track = $('#notes-track'), bar = $('#notes-bar');
  const dist = () => Math.max(0, track.scrollWidth - innerWidth);
  /* the row travels faster than the page scrolls, so five cards cost about two screens of scrolling */
  const pin = $('.notes-pin');
  const fit = () => { sec.style.height = (dist() * .55 + pin.offsetHeight) + 'px'; };
  fit();
  if (!hasGsap) { track.parentElement.style.overflowX = 'auto'; return; }
  onResize(() => { fit(); ScrollTrigger.refresh(); });
  const slide = glide(p => {
    gsap.set(track, { x: -dist() * p });
    gsap.set(bar, { scaleX: p });
    ui.notes = p;
  });
  ScrollTrigger.create({ ...pinned('#notes', '.notes-pin'), onUpdate: s => slide(s.progress), onRefresh: s => slide(s.progress) });
  if (!reduced) {
    /* each code slides in a beat behind its card, so the row feels like it has weight */
    $$('.note-img').forEach(el => {
      gsap.fromTo(el, { xPercent: 6 }, { xPercent: -6, ease: 'none',
        scrollTrigger: { ...pinned('#notes', '.notes-pin'), scrub: true } });
    });
    $$('.note .code-xl').forEach(el => {
      gsap.fromTo(el, { xPercent: 5 }, { xPercent: -5, ease: 'none',
        scrollTrigger: { ...pinned('#notes', '.notes-pin'), scrub: true } });
    });
  }
})();

/* ---------------------------------------------------------------- numbers */
if (hasGsap) {
  $$('[data-count]').forEach(el => {
    const end = +el.dataset.count;
    if (reduced) { el.textContent = end; return; }
    ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => {
      gsap.fromTo(el, { textContent: end === 0 ? 9 : 0 }, { textContent: end, duration: 1.6, ease: 'power3.out', snap: { textContent: 1 } });
    } });
  });
  if (!reduced) {
    gsap.from('.stat', { y: 60, opacity: 0, duration: 1.2, stagger: .08, ease: 'expo.out',
      scrollTrigger: { trigger: '.stats', start: 'top 80%' } });

    /* the slip prints: items feed in top to bottom, then the whole slip settles */
    gsap.from('.slip li, .slip-total, .slip-foot', { y: -20, opacity: 0, duration: .6, stagger: .06, ease: 'power2.out',
      scrollTrigger: { trigger: '.slip', start: 'top 70%' } });
    gsap.fromTo('.slip', { rotate: -3, y: 80 }, { rotate: 1.4, y: -40, ease: 'none',
      scrollTrigger: { trigger: '.spec', start: 'top bottom', end: 'bottom top', scrub: 1.2 } });
    gsap.from('.spec-head > *', { y: 60, opacity: 0, duration: 1.2, stagger: .1, ease: 'expo.out',
      scrollTrigger: { trigger: '.spec', start: 'top 75%' } });

    gsap.from('.mcp-copy > *', { y: 60, opacity: 0, duration: 1.2, stagger: .08, ease: 'expo.out', clearProps: 'transform',
      scrollTrigger: { trigger: '.mcp', start: 'top 70%' } });

    gsap.from('.goko', { scale: .92, borderRadius: 120, ease: 'none',
      scrollTrigger: { trigger: '.goko', start: 'top bottom', end: 'top 30%', scrub: 1 } });
    gsap.from('.goko-in > *', { y: 70, opacity: 0, duration: 1.2, stagger: .1, ease: 'expo.out',
      scrollTrigger: { trigger: '.goko', start: 'top 88%' } });

    gsap.from('.foot-wm', { yPercent: 40, opacity: 0, ease: 'none',
      scrollTrigger: { trigger: '.foot', start: 'top bottom', end: 'bottom bottom', scrub: 1 } });
  }
} else {
  $$('[data-count]').forEach(el => { el.textContent = el.dataset.count; });
}

/* fonts and late content shift layout; measure again once everything has landed */
addEventListener('load', () => hasGsap && ScrollTrigger.refresh());

/* ---------------------------------------------------------------- hero: pattern footage */
/* The four stills stay put; a coarse grid of cells over them brightens and dims on a stepped ~12fps clock, */
/* so the dots and glyphs read like an LED wall playing video instead of a picture sliding past the strips. */
(() => {
  const box = $('.loops'), cv = $('#pat');
  if (!box || !cv || reduced) return;           // reduced motion keeps the plain crossfading stills
  const loops = $$('.loop', box);
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  const pics = loops.map(l => {
    const img = new Image(), src = ($('i', l).style.backgroundImage.match(/url\("?(.*?)"?\)/) || [])[1] || '';
    l.classList.contains('is-on') ? img.src = src : ready.then(() => { img.src = src; });   // later stages load behind the first
    return { img, o: parseFloat(l.style.getPropertyValue('--o')) || .32, a: l.classList.contains('is-on') ? 1 : 0 };
  });
  const GX = 64, GY = 36;
  const mask = document.createElement('canvas');
  mask.width = GX; mask.height = GY;
  const mctx = mask.getContext('2d'), md = mctx.createImageData(GX, GY);
  const phase = new Float32Array(GX * GY).map(() => Math.random() * 6.283);
  const rate = new Float32Array(GX * GY).map(() => .6 + Math.random() * 1.6);
  let W = 0, H = 0;
  const D = matchMedia('(pointer: coarse)').matches ? 1 : Math.min(devicePixelRatio || 1, 1.5);   // full resolution: an upscaled canvas smears the dots
  const size = () => { W = cv.width = Math.round(cv.clientWidth * D); H = cv.height = Math.round(cv.clientHeight * D); };
  box.classList.add('is-video');
  size();
  new ResizeObserver(size).observe(cv);

  function cells(t) {
    for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) {
      const i = y * GX + x;
      const flick = .5 + .5 * Math.sin(t * rate[i] + phase[i]);
      const swell = .55 + .45 * Math.sin(x * .21 + y * .33 - t * .9);
      md.data[i * 4 + 3] = Math.round(255 * Math.min(1, .18 + .95 * flick * swell));
    }
    mctx.putImageData(md, 0, 0);
  }
  function draw(t) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);
    for (const p of pics) {
      if (p.a < .01 || !p.img.naturalWidth) continue;
      /* fit by height, anchored right: the pattern keeps its drawn dot size and the left already fades to black */
      const k = H / p.img.naturalHeight;
      const w = p.img.naturalWidth * k, h = p.img.naturalHeight * k;
      ctx.globalAlpha = Math.min(1, p.a * p.o * 1.7);   // the flicker mask averages ~45%, so lift the stills to match
      ctx.drawImage(p.img, W - w, (H - h) / 2, w, h);
    }
    ctx.globalAlpha = 1;
    cells(t);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(mask, 0, 0, W, H);
    ctx.imageSmoothingQuality = 'high';
  }

  let visible = true, raf = 0, last = 0, clock = 0, prev = performance.now();
  function frame(now) {
    const dt = Math.min(.1, (now - prev) / 1000);
    prev = now;
    clock += dt;
    /* crossfade follows whichever stage the hero has switched on */
    loops.forEach((l, i) => { const want = l.classList.contains('is-on') ? 1 : 0; pics[i].a += (want - pics[i].a) * Math.min(1, dt * 2.2); });
    if (now - last > 83 && !loading()) { last = now; draw(clock); }
    if (visible) raf = requestAnimationFrame(frame);
  }
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    cancelAnimationFrame(raf);
    if (visible) { prev = performance.now(); raf = requestAnimationFrame(frame); }
  }).observe(box);
})();

/* ---------------------------------------------------------------- buttons */
/* One hover language for every pill: fill from the cursor's entry point, a rolling label, an arrow that leaves and
   comes back, and a magnetic lean that springs home. Mouse only; touch and reduced motion keep the CSS states. */
(() => {
  if (!hasGsap || reduced || !matchMedia('(hover:hover) and (pointer:fine)').matches) return;
  document.documentElement.classList.add('fx-btn');

  /* wrap loose text into rolling letters; each letter carries its own copy one line down in a text-shadow */
  const roll = el => {
    [...el.childNodes].forEach(n => {
      if (n.nodeType !== 3 || !n.textContent.trim()) return;
      const box = document.createElement('span');
      box.className = 'bl';
      for (const ch of n.textContent.trim()) { const i = document.createElement('i'); i.textContent = ch; box.append(i); }
      n.replaceWith(box);
    });
  };

  $$('.btn, .npm, .mcp-add, #copycode').forEach(btn => {
    roll(btn.classList.contains('npm') || btn.classList.contains('mcp-add') ? $('.cp', btn) : btn.id === 'copycode' ? $('span', btn) : btn);
    const letters = () => $$('.bl i', btn);   // read live: the copy buttons swap their word
    const filled = btn.classList.contains('btn');
    let fill = null;
    if (filled) { fill = document.createElement('span'); fill.className = 'fx-fill'; btn.prepend(fill); }

    /* arrow: two copies; the visible one exits along its own direction while the other arrives behind it */
    const svg = $(':scope > svg', btn);
    let arrows = null, live = 0, dir = [1, 0];
    if (svg) {
      const wrap = document.createElement('span');
      wrap.className = 'ar';
      svg.replaceWith(wrap);
      wrap.append(svg, svg.cloneNode(true));
      arrows = [...wrap.children];
      if (/M7 17 17 7/.test(svg.innerHTML)) dir = [1, -1];
      gsap.set(arrows[1], { xPercent: -130 * dir[0], yPercent: -130 * dir[1] });
    }

    let r = null, xTo = null, yTo = null;
    const local = e => [e.clientX - r.left, e.clientY - r.top];

    btn.addEventListener('mouseenter', e => {
      gsap.killTweensOf(btn, 'x,y');
      gsap.set(btn, { x: 0, y: 0 });
      r = btn.getBoundingClientRect();
      xTo = gsap.quickTo(btn, 'x', { duration: .5, ease: 'power3.out' });
      yTo = gsap.quickTo(btn, 'y', { duration: .5, ease: 'power3.out' });
      gsap.to(letters(), { y: '-1.3em', duration: .5, ease: 'power3.inOut', stagger: .016, overwrite: true });
      if (fill) {
        const [x, y] = local(e), d = 2 * Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
        gsap.set(fill, { left: x, top: y, width: d, height: d });
        gsap.fromTo(fill, { scale: 0 }, { scale: 1, duration: .55, ease: 'power3.out', overwrite: true });
        btn.classList.add('is-filled');
      }
      if (arrows) {
        const out = arrows[live], inn = arrows[1 - live];
        gsap.to(out, { xPercent: 130 * dir[0], yPercent: 130 * dir[1], duration: .38, ease: 'power3.in', overwrite: true });
        gsap.fromTo(inn, { xPercent: -130 * dir[0], yPercent: -130 * dir[1] },
          { xPercent: 0, yPercent: 0, duration: .5, ease: 'power3.out', delay: .14, overwrite: true });
        live = 1 - live;
      }
    });

    btn.addEventListener('mousemove', e => {
      if (!r) return;
      const [x, y] = local(e);
      xTo((x - r.width / 2) * .28);
      yTo((y - r.height / 2) * .38);
    });

    btn.addEventListener('mouseleave', e => {
      if (!r) return;
      gsap.to(btn, { x: 0, y: 0, duration: 1.1, ease: 'elastic.out(1,.35)', overwrite: 'auto' });
      gsap.to(letters(), { y: 0, duration: .45, ease: 'power3.inOut', stagger: .012, overwrite: true });
      if (fill) {
        const [x, y] = local(e);
        gsap.to(fill, { left: x, top: y, scale: 0, duration: .45, ease: 'power3.inOut', overwrite: true });
        btn.classList.remove('is-filled');
      }
      r = null;
    });
  });
})();

/* ---------------------------------------------------------------- MCP flow */
/* Plays once as the section arrives: the prompt types itself, each tool call lands with its tick, then the slip
   feeds out with a live QR. The strands light hop by hop as each card shows up (mcpPose reads their opacity). */
(() => {
  const f = $('#mcp-flow');
  if (!f) return;
  drawQr($('#mf-qr'), 'https://fdmstest.zimra.co.zw/000000736708102026000000001200d4e9b37a51c6f2');
  if (!hasGsap || reduced) return;
  const p = $('.mf-prompt p', f), words = p.textContent.split(' ');
  p.innerHTML = words.map(w => `<span class="w" style="display:inline-block">${w}</span>`).join(' ');
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } })
    .from('.mcp-labs li', { y: 18, autoAlpha: 0, duration: .7, stagger: .07 })
    .from('.mf-prompt', { y: 30, autoAlpha: 0, duration: .8 }, '-=.3')
    .from($$('.w', p), { autoAlpha: 0, y: 8, duration: .4, stagger: .05 }, '-=.5')
    .from('.mf-t1', { x: 40, autoAlpha: 0, scale: .94, duration: .8 }, '+=.15')
    .from('.mf-t1 .mf-ok', { scale: 0, duration: .5, ease: 'back.out(3)' }, '-=.4')
    .from('.mf-t2', { x: -40, autoAlpha: 0, scale: .94, duration: .8 }, '+=.25')
    .from('.mf-t2 .mf-ok', { scale: 0, duration: .5, ease: 'back.out(3)' }, '-=.4')
    .fromTo('.mf-slip', { clipPath: 'inset(0 0 100% 0)', autoAlpha: 0 }, { clipPath: 'inset(0 0 0% 0)', autoAlpha: 1, duration: 1.2, ease: 'power2.out' }, '+=.2')
    .from('.mf-qr path', { autoAlpha: 0, duration: .01, stagger: .022 }, '-=.5');
  ScrollTrigger.create({ trigger: f, start: 'top 70%', once: true, onEnter: () => tl.play() });
})();
