/* zimra-fdms — live light strips. The hero's lime light trails, drawn on canvas so they never stop moving: */
/* strands sway slowly, bright pulses run along them in an endless loop, and scroll speed feeds the pulses. */
(function (root) {
  const LIME = [198, 255, 61];

  /* cubic bezier in canvas space, plus its point at t */
  const bez = (p, t) => {
    const u = 1 - t;
    return [
      u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0],
      u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1]
    ];
  };

  function mount(canvas, opts = {}) {
    const o = Object.assign({ strands: [], dpr: 1.25, speed: 1, steps: 120 }, opts);
    const main = canvas.getContext('2d');
    if (!main) return null;
    /* optional second canvas above the page content: it redraws the same strands clipped to the rects that `over`
       returns, so a strand passes in front of those cards and stays behind everything else */
    const top = o.over && o.over.canvas ? o.over.canvas.getContext('2d') : null;
    let ctx = main;
    let W = 0, H = 0, boost = 0, visible = true, raf = 0;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const size = () => {
      const d = Math.min(devicePixelRatio || 1, o.dpr);
      W = canvas.width = Math.round(canvas.clientWidth * d);
      H = canvas.height = Math.round(canvas.clientHeight * d);
      if (top) { o.over.canvas.width = W; o.over.canvas.height = H; }
    };
    size();
    /* reduced motion: no sway and no pulses. The strands are redrawn only while the page moves, so they still match it */
    let until = 0;
    const settle = () => { if (!reduced) return; until = performance.now() + 700; if (!raf) raf = requestAnimationFrame(frame); };
    new ResizeObserver(() => { size(); settle(); }).observe(canvas);
    if (reduced) addEventListener('scroll', settle, { passive: true });

    /* each strand: 4 normalised control points, sway, twist, width, brightness, and its own phase */
    const defaults = (s, i) => Object.assign({ sway: .02, twist: 0, turns: 1.4, width: 2, alpha: .9, pulses: 2,
      phase: i * 1.7, speed: .07, draw: 1 }, s);
    let strands = o.strands.map(defaults);
    /* a resolver lets the page re-pose the strands every frame (the page-wide strips morph between sections) */
    const resolve = typeof o.resolve === 'function' ? o.resolve : null;
    const STEPS = o.steps;

    /* the curve's middle controls drift on two blended sine waves, so the sway never visibly repeats */
    function pts(s, time) {
      const k = .65 * Math.sin(time * .35 + s.phase) + .35 * Math.sin(time * .91 + s.phase * 2.3);
      const k2 = .65 * Math.cos(time * .27 + s.phase * 1.3) + .35 * Math.cos(time * .73 + s.phase * 1.9);
      return s.p.map(([x, y], j) => [
        (x + (j === 1 || j === 2 ? (j === 1 ? k : k2) * s.sway : 0)) * W,
        (y + (j === 1 ? k2 * s.sway * .5 : j === 2 ? k * s.sway * .6 : 0)) * H
      ]);
    }

    /* sample once per frame, then twist: each point is pushed along the curve's normal by a sine wave that travels
       down the strand. Strands sit at different phases, so together they braid round each other; the sin(pi*t)
       envelope keeps both ends pinned to whatever they are anchored to. */
    function poly(s, time, d) {
      const p = pts(s, time), out = new Array(STEPS + 1);
      let prev = bez(p, 0);
      const A = s.twist * d;
      for (let i = 0; i <= STEPS; i++) {
        const t = i / STEPS, q = i ? bez(p, t) : prev;
        const nxt = bez(p, Math.min(1, t + 1 / STEPS));
        let tx = nxt[0] - prev[0], ty = nxt[1] - prev[1];
        const len = Math.hypot(tx, ty) || 1;
        tx /= len; ty /= len;
        const off = A ? A * Math.sin(Math.PI * t) * Math.sin(t * Math.PI * 2 * s.turns - time * 1.6 + s.phase) : 0;
        out[i] = [q[0] - ty * off, q[1] + tx * off];
        prev = q;
      }
      return out;
    }

    function stroke(P, w, a, t0 = 0, t1 = 1) {
      const i0 = Math.max(0, Math.floor(t0 * STEPS)), i1 = Math.min(STEPS, Math.ceil(t1 * STEPS));
      if (i1 <= i0) return;
      ctx.beginPath();
      ctx.moveTo(P[i0][0], P[i0][1]);
      for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(P[i][0], P[i][1]);
      ctx.lineWidth = w;
      ctx.strokeStyle = `rgba(${LIME[0]},${LIME[1]},${LIME[2]},${a})`;
      ctx.stroke();
    }

    /* ink: handwriting, which one cubic per strand cannot draw. `o.ink` returns pen strokes in css px as [x, y, width, t],
       t being when the pen gets there, with how much is written (`draw`) and how bright it is (`alpha`). */
    let ink = null;
    function write(k) {
      const a = ink.alpha, runs = ink.strokes.map(s => s.filter(p => p[3] <= ink.draw)).filter(s => s.length > 1);
      if (!runs.length) return;
      const line = (w, al, from = 0) => {
        ctx.beginPath();
        for (const s of runs) s.forEach((p, i) => { if (p[3] >= from) ctx[i && s[i - 1][3] >= from ? 'lineTo' : 'moveTo'](p[0] * k, p[1] * k); });
        ctx.lineWidth = w * k;
        ctx.strokeStyle = `rgba(${LIME[0]},${LIME[1]},${LIME[2]},${al})`;
        ctx.stroke();
      };
      line(18, .03 * a); line(8, .07 * a); line(3.6, .14 * a);
      /* the line itself, as wide as the pen pressed. One path, so it stays even where it crosses itself */
      ctx.beginPath();
      for (const s of runs) for (let i = 0; i < s.length; i++) {
        const [x, y, w] = s[i], r = Math.max(.35, w / 2);
        ctx.moveTo((x + r) * k, y * k);
        ctx.arc(x * k, y * k, r * k, 0, Math.PI * 2);
        if (!i) continue;
        const [x0, y0, w0] = s[i - 1], r0 = Math.max(.35, w0 / 2), l = Math.hypot(x - x0, y - y0) || 1, nx = -(y - y0) / l, ny = (x - x0) / l;
        ctx.moveTo((x0 - nx * r0) * k, (y0 - ny * r0) * k);
        ctx.lineTo((x - nx * r) * k, (y - ny * r) * k);
        ctx.lineTo((x + nx * r) * k, (y + ny * r) * k);
        ctx.lineTo((x0 + nx * r0) * k, (y0 + ny * r0) * k);
        ctx.closePath();
      }
      ctx.fillStyle = `rgba(${LIME[0]},${LIME[1]},${LIME[2]},${.95 * a})`;
      ctx.fill();
      if (ink.draw < 1) line(9, .5 * a, ink.draw - .02);   // the hot pen tip, as on the strands
    }

    let last = performance.now(), clock = 0, tips = [];
    function frame(now) {
      const dt = Math.min(.05, (now - last) / 1000);
      last = now;
      if (o.hold && o.hold()) { raf = requestAnimationFrame(frame); return; }   // covered by the preloader: draw nothing
      boost *= .94;
      if (!reduced) clock += dt * o.speed * (1 + boost);
      if (resolve) strands = resolve().map(defaults);
      ink = o.ink ? o.ink() : null;
      const d = W / 1200;
      for (const st of strands) if (st.alpha > .01) st.P = poly(st, clock, d);
      /* where the light is right now: pen tips of strands still drawing, and every travelling pulse head */
      tips = [];
      const css = canvas.clientWidth / W;
      for (const st of strands) {
        if (!st.P || st.alpha < .2) continue;
        const lim = Math.max(0, Math.min(1, st.draw));
        if (lim < .995 && lim > .004) { const q = st.P[Math.round(lim * STEPS)]; tips.push([q[0] * css, q[1] * css]); }
        for (let k = 0; k < st.pulses; k++) {
          const head = ((clock * st.speed + k / st.pulses + st.phase * .13) % 1.25) - .1;
          if (head < 0 || head > lim) continue;
          const q = st.P[Math.round(head * STEPS)]; tips.push([q[0] * css, q[1] * css]);
        }
      }
      if (ink && ink.draw > 0 && ink.draw < 1) { const q = ink.strokes.flat().filter(p => p[3] <= ink.draw).pop(); if (q) tips.push([q[0], q[1]]); }
      /* front: 0 draws the strands behind the page, 1 lifts them whole onto the top canvas, in front of everything
         (the hero uses it so strands can run into the printer's slot); in between it crossfades */
      const front = top && o.front ? Math.max(0, Math.min(1, o.front())) : 0;
      ctx = main;
      paint(1 - front);
      if (top) {
        top.clearRect(0, 0, W, H);
        if (front > 0) { ctx = top; paint(front, false); }
        const rects = front < 1 ? o.over.clip() || [] : [];
        if (rects.length) {
          const k = W / canvas.clientWidth;
          ctx = top;
          ctx.save();
          ctx.beginPath();
          for (const r of rects) ctx.roundRect ? ctx.roundRect(r.x * k, r.y * k, r.w * k, r.h * k, (r.r || 0) * k) : ctx.rect(r.x * k, r.y * k, r.w * k, r.h * k);
          ctx.clip();
          paint(1 - front, false);
          ctx.restore();
        }
      }
      raf = visible && (!reduced || performance.now() < until) ? requestAnimationFrame(frame) : 0;
    }

    function paint(scale = 1, clear = true) {
      const d = W / 1200;                                  // scale stroke widths with the canvas
      if (clear) ctx.clearRect(0, 0, W, H);
      if (scale <= .001) return;
      ctx.globalAlpha = scale;
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const s of strands) {
        if (s.alpha <= .01 || !s.P) continue;
        const p = s.P, lim = Math.max(0, Math.min(1, s.draw));   // draw-on: only the first `lim` of the strand exists yet
        if (lim < .004) continue;
        /* glow: wide and faint to thin and bright */
        stroke(p, 34 * s.width * d, .025 * s.alpha, 0, lim);
        stroke(p, 14 * s.width * d, .06 * s.alpha, 0, lim);
        stroke(p, 5 * s.width * d, .18 * s.alpha, 0, lim);
        stroke(p, 1.6 * s.width * d, .75 * s.alpha, 0, lim);
        /* the pen tip: a hot point at the end of a strand that is still being drawn */
        if (lim < .995) stroke(p, 14 * s.width * d, .5 * s.alpha, Math.max(0, lim - .03), lim);
        /* fill: a lit run from the start of the strand, used when the strands become a progress rail */
        if (s.fill > .002) {
          const f = Math.min(lim, s.fill), a = Math.min(1, s.alpha * 1.3);
          stroke(p, 16 * s.width * d, .07 * a, 0, f);
          stroke(p, 5 * s.width * d, .35 * a, 0, f);
          stroke(p, 2.2 * s.width * d, 1 * a, 0, f);
          stroke(p, 26 * s.width * d, .12 * a, Math.max(0, f - .012), f);
        }
        /* pulses travel the strand and wrap, which is what makes it read as footage, not a still */
        for (let k = 0; k < s.pulses; k++) {
          const head = ((clock * s.speed + k / s.pulses + s.phase * .13) % 1.25) - .1;
          const tail = head - .12;
          const t0 = Math.max(0, tail), t1 = Math.min(lim, head);
          if (t1 <= t0) continue;
          const a = Math.min(1, s.alpha * 1.2);
          stroke(p, 22 * s.width * d, .05 * a, t0, t1);
          stroke(p, 7 * s.width * d, .22 * a, t0, t1);
          stroke(p, 2.4 * s.width * d, .95 * a, Math.max(t0, t1 - .05), t1);
        }
      }
      if (ink && ink.alpha > .01) write(W / canvas.clientWidth);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }).observe(canvas);
    frame(performance.now());

    return { kick: v => { boost = Math.min(6, boost + Math.abs(v) * .06); }, tips: () => tips };
  }

  root.Ribbons = { mount };
})(window);
