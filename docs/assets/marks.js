/* zimra-fdms — what the light leaves behind in each scene: a signature, a chain, a scan and a seal. */
/* Every mark is drawn from a single number, p, from 0 (nothing) to 1 (finished), so any of them can run backwards. */
(function (root) {
  const DARK = '#0a0d08', lime = a => `rgba(198,255,61,${a})`;
  const clamp = v => Math.max(0, Math.min(1, v)), part = (p, a, b) => clamp((p - a) / (b - a));
  const ease = t => 1 - Math.pow(1 - t, 3);
  const pop = t => t >= 1 ? 1 : 1 + 2.6 * Math.pow(t - 1, 3) + 1.6 * Math.pow(t - 1, 2);   // past the mark and back

  /* a line as wide as the pen pressed, [x, y, width] per point, filled as one path so it stays even where it crosses */
  function pen(g, runs, color) {
    g.beginPath();
    for (const s of runs) for (let i = 0; i < s.length; i++) {
      const [x, y, w] = s[i], r = Math.max(.35, w / 2);
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, Math.PI * 2);
      if (!i) continue;
      const [x0, y0, w0] = s[i - 1], r0 = Math.max(.35, w0 / 2), l = Math.hypot(x - x0, y - y0) || 1, nx = -(y - y0) / l, ny = (x - x0) / l;
      g.moveTo(x0 - nx * r0, y0 - ny * r0);
      g.lineTo(x - nx * r, y - ny * r);
      g.lineTo(x + nx * r, y + ny * r);
      g.lineTo(x0 + nx * r0, y0 + ny * r0);
      g.closePath();
    }
    g.fillStyle = color;
    g.fill();
  }
  const trace = (g, runs, w, color) => {
    g.beginPath();
    for (const s of runs) s.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1]));
    g.lineWidth = w; g.strokeStyle = color; g.stroke();
  };

  /* the autograph (autograph.js) in a box */
  function sign(g, box, p) {
    const runs = Autograph.fit(box).strokes.map(s => s.filter(q => q[3] <= p).map(q => [q[0], q[1], q[2] * 2.3, q[3]])).filter(s => s.length > 1);
    if (!runs.length) return;
    g.globalCompositeOperation = 'lighter';
    trace(g, runs, 18, lime(.03)); trace(g, runs, 8, lime(.07)); trace(g, runs, 3.6, lime(.14));
    pen(g, runs, lime(.95));
    if (p < 1) trace(g, [runs[runs.length - 1].filter(q => q[3] >= p - .02)], 9, lime(.5));     // the hot pen tip
    g.globalCompositeOperation = 'source-over';
  }

  /* one link lying along x, face-on or edge-on, t of the way closed. A dark casing keeps it readable on paper and
     cuts the link behind it, which is what makes the two look threaded through each other. */
  function link(g, face, L, W, w, t, hot) {
    const len = L - w, h = (W - w) / 2, straight = len - 2 * h, round = 2 * straight + 2 * Math.PI * h;
    const path = () => {
      g.beginPath();
      if (!face) { g.moveTo(-len / 2 * t, 0); g.lineTo(len / 2 * t, 0); return; }
      g.moveTo(-straight / 2, h);
      g.arc(-straight / 2, 0, h, Math.PI / 2, Math.PI * 1.5);
      g.lineTo(straight / 2, -h);
      g.arc(straight / 2, 0, h, -Math.PI / 2, Math.PI / 2);
      g.closePath();
    };
    const lay = (lw, color) => { path(); g.lineWidth = lw; g.strokeStyle = color; g.stroke(); };
    if (face && t < 1) g.setLineDash([round * t, round * 2]);
    lay(w * 4.2, lime(.05 + .1 * hot)); lay(w * 2.4, lime(.09 + .14 * hot));
    lay(w + 3.2, DARK);
    lay(w, hot > .02 ? `rgb(${198 + 50 * hot | 0},255,${61 + 150 * hot | 0})` : lime(1));
    g.translate(0, -w * .16);
    lay(w * .28, `rgba(255,255,255,${.5 + .4 * hot})`);
    g.translate(0, w * .16);
    g.setLineDash([]);
  }

  /* a chain along a cubic, hooked through a hole at each end (`holes` draws them). Links close one after the other;
     once it is whole, the hash keeps running down it. */
  function chain(g, c, o, p, time) {
    const N = 60, P = [];
    let len = 0;
    for (let i = 0; i <= N; i++) {
      const t = i / N, u = 1 - t, q = [0, 1].map(k => u * u * u * c[0][k] + 3 * u * u * t * c[1][k] + 3 * u * t * t * c[2][k] + t * t * t * c[3][k]);
      if (i) len += Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]);
      P.push([q[0], q[1], len]);
    }
    const at = d => { let i = 1; while (i < N && P[i][2] < d) i++; const a = P[i - 1], b = P[i], u = (d - a[2]) / (b[2] - a[2] || 1);
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, Math.atan2(b[1] - a[1], b[0] - a[0])]; };
    /* an odd number of links, so both ends are face-on, stretched a touch to land exactly on the holes */
    const w = o.w, end = o.L / 2 - w * 1.5, want = o.L - w * 2.3;
    const n = Math.max(3, Math.round((len - 2 * end) / want / 2) * 2 + 1), pitch = (len - 2 * end) / (n - 1), L = Math.min(o.L * 1.15, pitch + w * 2.3);
    if (o.holes) c.forEach((q, i) => {
      if (i % 3 || p <= (i ? .6 : 0)) return;
      g.beginPath(); g.arc(q[0], q[1], w * 1.15, 0, Math.PI * 2); g.fillStyle = DARK; g.fill();
    });
    const head = p < 1 ? -9 : (time * .55 % 1.7) * n - 1;
    const one = (i, face) => {
      const t = ease(clamp(p * (n + 1) * .5 - i * .5));
      if (t <= 0) return;
      const [x, y, a] = at(end + i * pitch);
      g.save(); g.translate(x, y); g.rotate(a);
      link(g, face, L, o.W, w, t, Math.max(p < 1 && t < 1 ? .8 : 0, Math.exp(-Math.pow((i - head) / .8, 2))));
      g.restore();
    };
    for (let i = 0; i < n; i += 2) one(i, true);
    for (let i = 1; i < n; i += 2) one(i, false);
  }

  /* the QR being read: four corners close in on it, then a beam goes down it once */
  function scan(g, b, p) {
    const a = ease(part(p, 0, .5)), pad = 7 + 16 * (1 - a), l = b.left - pad, r = b.right + pad, t = b.top - pad, u = b.bottom + pad, c = (b.right - b.left) * .2;
    if (a <= 0) return;
    g.save(); g.globalAlpha *= a;
    const runs = [[l, t, 1, 1], [r, t, -1, 1], [l, u, 1, -1], [r, u, -1, -1]].map(([x, y, dx, dy]) => [[x + dx * c, y], [x, y], [x, y + dy * c]]);
    trace(g, runs, 6.4, DARK); trace(g, runs, 3, lime(1));
    g.restore();
    const s = part(p, .35, 1);
    if (s <= 0 || s >= 1) return;
    const y = b.top + (b.bottom - b.top) * s, tail = Math.min(y - b.top, (b.bottom - b.top) * .35), f = g.createLinearGradient(0, y - tail, 0, y);
    f.addColorStop(0, lime(0)); f.addColorStop(1, lime(.6));
    g.fillStyle = f; g.fillRect(b.left - 4, y - tail, b.right - b.left + 8, tail);
    trace(g, [[[b.left - 9, y], [b.right + 9, y]]], 5.4, DARK); trace(g, [[[b.left - 9, y], [b.right + 9, y]]], 2.6, lime(1));
  }

  /* the tick, as one brush stroke: in light, pressed hard at the turn, out fast */
  const TICK = (() => {
    const q = [[-.4, .04], [-.27, .13], [-.12, .33], [.06, .0], [.24, -.24], [.45, -.4]], out = [];
    for (let i = 0; i < q.length - 1; i++) {
      const [a, b, c, d] = [q[Math.max(0, i - 1)], q[i], q[i + 1], q[Math.min(q.length - 1, i + 2)]];
      const corner = j => j === 2;                       // the turn stays sharp
      const m0 = corner(i) ? [c[0] - b[0], c[1] - b[1]] : [(c[0] - a[0]) / 2, (c[1] - a[1]) / 2];
      const m1 = corner(i + 1) ? [c[0] - b[0], c[1] - b[1]] : [(d[0] - b[0]) / 2, (d[1] - b[1]) / 2];
      for (let s = 0; s < 8; s++) { const t = s / 8, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(k => (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0[k] + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m1[k])); }
    }
    out.push(q[q.length - 1]);
    return out.map((v, i) => { const t = i / (out.length - 1); return [v[0], v[1], t < .4 ? .13 + .1 * t / .4 : .23 - .12 * (t - .4) / .6]; });
  })();

  /* the seal: its scalloped edge is drawn in light, it is stamped solid, and the tick is brushed on */
  function seal(g, x, y, r, p, time) {
    const rim = part(p, 0, .5), hit = part(p, .42, .68), tick = part(p, .64, 1), M = 96;
    if (rim <= 0) return;
    const edge = (k, n = M) => { g.beginPath(); for (let i = 0; i <= n; i++) { const a = i / M * Math.PI * 2 - Math.PI / 2, q = r * k * (.955 + .045 * Math.cos(a * 12)); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } };
    g.save(); g.translate(x, y);
    if (hit > 0 && p < 1) { const s = part(p, .55, 1); edge(1 + .5 * ease(s)); g.lineWidth = 2; g.strokeStyle = lime(.6 * (1 - s)); g.stroke(); }   // the stamp lands
    g.rotate(-.14);
    if (hit < 1) { edge(1, Math.round(M * ease(rim))); g.lineWidth = 7; g.strokeStyle = lime(.16); g.stroke(); g.lineWidth = 2.2; g.strokeStyle = lime(1); g.stroke(); }
    if (hit > 0) {
      const k = pop(hit) * (1 + .35 * (1 - hit)), glow = g.createRadialGradient(0, 0, r * .8, 0, 0, r * 1.7);
      glow.addColorStop(0, lime(.3 + .06 * Math.sin(time * 2))); glow.addColorStop(1, lime(0));
      g.globalAlpha *= clamp(hit * 2.5);
      g.fillStyle = glow; g.fillRect(-r * 1.7, -r * 1.7, r * 3.4, r * 3.4);
      g.scale(k, k);
      edge(1.06); g.fillStyle = DARK; g.fill();
      edge(1); g.fillStyle = lime(1); g.fill();
      g.beginPath(); g.arc(0, 0, r * .8, 0, Math.PI * 2); g.lineWidth = Math.max(1, r * .028); g.strokeStyle = 'rgba(10,13,8,.55)'; g.stroke();
    }
    if (tick > 0) { g.rotate(.14); pen(g, [TICK.slice(0, Math.max(2, Math.ceil(TICK.length * ease(tick)))).map(([a, b, w]) => [a * r * 1.12, b * r * 1.12 + r * .03, w * r])], DARK); }
    g.restore();
  }

  /* One canvas over the page, at the screen's own sharpness. `list` is asked every frame: each mark says whether its
     scene is `on`, still to come (`back`) or already past (`off`), and draws itself at p.
       on    p runs up to 1 over `dur` seconds, after `wait`
       back  p runs back down over `undo` seconds: the mark undoes itself, in reverse
       off   it fades where it stands, and is simply there again when the scene returns */
  function mount(cv, list, still) {
    const g = cv.getContext('2d');
    let last = performance.now(), dirty = false;
    const size = () => {
      const w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight, d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5e6 / (w * h)));
      if (cv._w === w && cv._h === h && cv._d === d) return;
      cv.width = Math.round(w * d); cv.height = Math.round(h * d); Object.assign(cv, { _w: w, _h: h, _d: d });
    };
    for (const m of list) { m.lo = -(m.wait || 0) / (m.dur || 1); m.p = m.lo; m.a = 0; }
    return { frame() {
      const now = performance.now(), dt = still ? 9 : Math.min(.05, (now - last) / 1000);
      last = now;
      if (dirty) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); dirty = false; }
      for (const m of list) m.st = m.state();
      const busy = list.some(m => !m.at && m.st === 'back' && m.a > 0 && m.p > 0);   // a mark that returns waits for the one undoing itself
      for (const m of list) {
        const st = m.st;
        if (m.at) { m.a = clamp(m.a + (st === 'on' ? dt / .2 : -dt / .2)); m.p = m.at(); }    // scrubbed by the page itself
        else if (st === 'on') { m.a = m.p <= 0 ? 1 : busy ? m.a : clamp(m.a + dt / .3); m.p = Math.min(1, m.p + dt / m.dur); }
        else if (st === 'back') { m.p = m.a ? Math.max(m.lo, m.p - dt / m.undo) : m.lo; if (m.p <= 0) m.a = 0; }
        else { m.a = clamp(m.a - dt / .22); if (!m.a) m.p = 1; }
        const show = m.a > 0 && m.p > 0;
        m.seen && m.seen(show && st === 'on', m.p);
        if (!show) continue;
        if (!dirty) { size(); g.setTransform(cv._d, 0, 0, cv._d, 0, 0); g.lineCap = g.lineJoin = 'round'; dirty = true; }
        g.save(); g.globalAlpha = m.a;
        m.draw(g, m.p, now / 1000);
        g.restore();
      }
    } };
  }

  root.Marks = { mount, sign, chain, scan, seal };
})(window);
