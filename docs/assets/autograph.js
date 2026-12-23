/* zimra-fdms — the autograph the light writes when a receipt is signed. An invented hand, nobody's real signature. */
/* Each stroke is the pen's path from touch-down to lift, as points on a 220 x 100 sheet with the baseline at y 66. */
(function (root) {
  const SHEET = [220, 100];
  const STROKES = [
    /* S, thrown back over the top, looped through itself and up into the h */
    [[66, 20], [61, 7], [46, 2], [31, 10], [27, 25], [37, 38], [48, 51], [45, 68], [28, 80], [9, 77], [2, 65], [12, 56], [32, 60], [52, 62], [65, 48],
      [77, 22], [81, 3], [75, -1], [70, 14], [66, 42], [63, 67], [68, 52], [76, 43], [81, 48], [80, 60], [84, 66], [91, 60]],
    /* a, u and n in one go, flattening as the hand speeds up, and let go to the right */
    [[109, 46], [102, 42], [94, 49], [92, 60], [98, 66], [106, 58], [112, 44], [109, 58], [113, 66], [121, 58],
      [127, 45], [124, 58], [128, 65], [136, 59], [142, 47], [139, 58], [143, 65], [149, 59],
      [154, 48], [151, 65], [157, 54], [165, 48], [169, 54], [169, 62], [176, 65], [192, 58], [217, 42]],
    /* the paraph: one quick line back under the name and out again */
    [[178, 76], [134, 79], [88, 86], [55, 94], [66, 96], [112, 88], [160, 82], [206, 81]]
  ];
  const SLANT = .3, RISE = .07, STEP = 7;                // lean, climb to the right, samples between two points

  /* sampled once: position, pen pressure, and the moment the pen gets there (0 to 1 over the whole signature) */
  const strokes = (() => {
    let clock = 0;
    const out = STROKES.map((raw, n) => {
      const last = n === STROKES.length - 1;
      const P = raw.map(([x, y]) => [x * .93 + (66 - y) * SLANT, y + 6 - x * RISE]), pts = [];
      const at = i => P[Math.max(0, Math.min(P.length - 1, i))];
      for (let i = 0; i < P.length - 1; i++) {
        const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
        /* centripetal Catmull-Rom: passes through every point and never loops on tight turns */
        const k = (p, q) => Math.sqrt(Math.hypot(q[0] - p[0], q[1] - p[1])) || 1e-3;
        const t1 = k(a, b), t2 = t1 + k(b, c), t3 = t2 + k(c, d);
        for (let s = 0; s < STEP; s++) {
          const t = t1 + (t2 - t1) * s / STEP;
          const mix = (p, q, u, v) => [0, 1].map(j => (p[j] * (v - t) + q[j] * (t - u)) / (v - u));
          const A = mix(a, b, 0, t1), B = mix(b, c, t1, t2), C = mix(c, d, t2, t3);
          pts.push(mix(mix(A, B, 0, t2), mix(B, C, t1, t3), t1, t2));
        }
      }
      pts.push(P[P.length - 1]);
      /* a pen presses on the way down and lifts on the way up and through fast straights; it slows into turns */
      const dir = pts.map((p, i) => { const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)]; return Math.atan2(q[1] - o[1], q[0] - o[0]); });
      let w = dir.map(a => last ? .8 : .95 + .5 * Math.sin(a));
      for (let r = 0; r < 4; r++) w = w.map((v, i) => (v + (w[i - 1] ?? v) + (w[i + 1] ?? v)) / 3);
      if (n) clock += last ? 26 : 10;                              // the pen in the air
      return pts.map((p, i) => {
        if (i) {
          const o = pts[i - 1], turn = Math.abs(Math.atan2(Math.sin(dir[i] - dir[i - 1]), Math.cos(dir[i] - dir[i - 1])));
          clock += Math.hypot(p[0] - o[0], p[1] - o[1]) * (last ? .4 : .8) + turn * 5;
        }
        const end = Math.min(1, .25 + i / 9, .12 + (pts.length - 1 - i) / 16);
        return [p[0], p[1], w[i] * end, clock];
      });
    });
    return out.map(s => s.map(([x, y, w, t]) => [x, y, w, t / clock]));
  })();

  /* the autograph as large as it fits in a px box, keeping its shape */
  const fit = b => {
    const k = Math.min(b.width / SHEET[0], b.height / SHEET[1]);
    const x0 = b.left + (b.width - SHEET[0] * k) / 2, y0 = b.top + (b.height - SHEET[1] * k) / 2;
    return { k, strokes: strokes.map(s => s.map(([x, y, w, t]) => [x0 + x * k, y0 + y * k, w * k, t])) };
  };

  root.Autograph = { fit, ratio: SHEET[1] / SHEET[0] };
})(window);
