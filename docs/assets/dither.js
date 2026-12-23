/*
 * zimra-fdms — ordered-dither texture, ported to vanilla WebGL2 from React Bits "Dither".
 * Ordered dithering is how a thermal printer draws tone, so it doubles as the site's paper texture.
 *
 * Port notes: single pass instead of field + dither passes. The canvas renders at one pixel per
 * dither cell and CSS upscales it with image-rendering: pixelated, so each fragment shades one cell.
 *
 * Original: https://reactbits.dev — Copyright (c) 2026 David Haz.
 * MIT + Commons Clause License Condition v1.0. Permission is hereby granted, free of charge, to any
 * person obtaining a copy of this software and associated documentation files (the "Software"), to
 * deal in the Software without restriction, including without limitation the rights to use, copy,
 * modify, merge, publish, and distribute the Software as part of an application, website, or
 * product, subject to the following conditions: the above copyright notice and this permission
 * notice shall be included in all copies or substantial portions of the Software. You may use this
 * Software, including for any commercial purpose, so long as you do not sell, sublicense, or
 * redistribute the components themselves, whether alone, in a bundle, or as a ported version.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.
 */
(function (root) {
  const VERT = `#version 300 es
in vec2 aPosition;
void main() { gl_Position = vec4(aPosition, 0.0, 1.0); }`;

  const FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;      // canvas size in cells
uniform float uTime;
uniform float uWaveSpeed;
uniform float uWaveFrequency;
uniform float uWaveAmplitude;
uniform float uScale;
uniform float uContrast;
uniform float uBrightness;
uniform float uColorNum;
uniform vec3 uColor;
uniform vec2 uMouse;           // uv space, centred
uniform float uMouseOn;
uniform float uRadius;
uniform float uIntro;
uniform vec2 uBias;            // pushes the field toward one side of the frame
out vec4 outColor;

vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
vec2 fade(vec2 t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }

float cnoise(vec2 P) {
  vec4 Pi = floor(P.xyxy) + vec4(0.0, 0.0, 1.0, 1.0);
  vec4 Pf = fract(P.xyxy) - vec4(0.0, 0.0, 1.0, 1.0);
  Pi = mod289(Pi);
  vec4 ix = Pi.xzxz, iy = Pi.yyww, fx = Pf.xzxz, fy = Pf.yyww;
  vec4 i = permute(permute(ix) + iy);
  vec4 gx = fract(i * (1.0 / 41.0)) * 2.0 - 1.0;
  vec4 gy = abs(gx) - 0.5;
  vec4 tx = floor(gx + 0.5);
  gx = gx - tx;
  vec2 g00 = vec2(gx.x, gy.x), g10 = vec2(gx.y, gy.y), g01 = vec2(gx.z, gy.z), g11 = vec2(gx.w, gy.w);
  vec4 norm = taylorInvSqrt(vec4(dot(g00, g00), dot(g01, g01), dot(g10, g10), dot(g11, g11)));
  g00 *= norm.x; g01 *= norm.y; g10 *= norm.z; g11 *= norm.w;
  float n00 = dot(g00, vec2(fx.x, fy.x)), n10 = dot(g10, vec2(fx.y, fy.y));
  float n01 = dot(g01, vec2(fx.z, fy.z)), n11 = dot(g11, vec2(fx.w, fy.w));
  vec2 f = fade(Pf.xy);
  vec2 nx = mix(vec2(n00, n01), vec2(n10, n11), f.x);
  return 2.3 * mix(nx.x, nx.y, f.y);
}

float fbm(vec2 p) {
  float v = 0.0, a = 1.0;
  for (int i = 0; i < 4; i++) { v += a * abs(cnoise(p)); p *= uWaveFrequency; a *= uWaveAmplitude; }
  return v;
}
float pattern(vec2 p) { vec2 p2 = p - uTime * uWaveSpeed; return fbm(p + fbm(p2)); }

const float bayer8[64] = float[64](
  0.,48.,12.,60.,3.,51.,15.,63.,  32.,16.,44.,28.,35.,19.,47.,31.,
  8.,56.,4.,52.,11.,59.,7.,55.,   40.,24.,36.,20.,43.,27.,39.,23.,
  2.,50.,14.,62.,1.,49.,13.,61.,  34.,18.,46.,30.,33.,17.,45.,29.,
  10.,58.,6.,54.,9.,57.,5.,53.,   42.,26.,38.,22.,41.,25.,37.,21.);

void main() {
  vec2 cell = floor(gl_FragCoord.xy);
  vec2 uv = (cell + 0.5) / uResolution - 0.5;
  uv.x *= uResolution.x / uResolution.y;

  // pointer: a soft ripple that warps the field under the cursor
  vec2 d = uv - uMouse;
  float dist = length(d);
  float touch = uMouseOn * exp(-pow(dist / max(uRadius, 0.001), 2.0));
  vec2 warp = (dist > 0.0001 ? d / dist : vec2(0.0)) * sin(dist / max(uRadius, 0.001) * 16.0 - uTime * 7.0) * 0.04 * touch;

  float f = pattern((uv + warp) / uScale);
  f = (f - 0.5) * uContrast + 0.5 + uBrightness;
  f *= smoothstep(-0.9, 0.9, dot(uv, uBias) + 0.35);           // fade toward the quiet side
  f *= clamp((uIntro * 1.6 - length(uv)) / 0.45, 0.0, 1.0);     // grows out from the centre on start

  ivec2 c = ivec2(mod(cell, 8.0));
  float t = bayer8[c.y * 8 + c.x] / 64.0 - 0.25;
  float levels = max(uColorNum, 1.01) - 1.0;
  float a = clamp(floor((clamp(f, 0.0, 1.0) + t / levels) * levels + 0.5) / levels, 0.0, 1.0);
  outColor = vec4(uColor * a, a);
}`;

  const hex = h => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

  function mount(canvas, opts = {}) {
    const o = Object.assign({
      color: '#c6ff3d', colorNum: 4, pixelSize: 3, waveSpeed: 0.04, waveFrequency: 3, waveAmplitude: 0.3,
      scale: 1, contrast: 1, brightness: 0, radius: 0.35, bias: [0, 0], mouse: true
    }, opts);
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) { canvas.remove(); return null; }

    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPosition');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {};
    ['uResolution', 'uTime', 'uWaveSpeed', 'uWaveFrequency', 'uWaveAmplitude', 'uScale', 'uContrast', 'uBrightness',
     'uColorNum', 'uColor', 'uMouse', 'uMouseOn', 'uRadius', 'uIntro', 'uBias'].forEach(n => U[n] = gl.getUniformLocation(prog, n));

    gl.uniform1f(U.uWaveSpeed, o.waveSpeed);
    gl.uniform1f(U.uWaveFrequency, o.waveFrequency);
    gl.uniform1f(U.uWaveAmplitude, o.waveAmplitude);
    gl.uniform1f(U.uScale, o.scale);
    gl.uniform1f(U.uContrast, o.contrast);
    gl.uniform1f(U.uBrightness, o.brightness);
    gl.uniform1f(U.uColorNum, o.colorNum);
    gl.uniform3fv(U.uColor, hex(o.color));
    gl.uniform1f(U.uRadius, o.radius);
    gl.uniform2fv(U.uBias, o.bias);

    let w = 0, h = 0;
    const size = () => {
      w = Math.max(1, Math.round(canvas.clientWidth / o.pixelSize));
      h = Math.max(1, Math.round(canvas.clientHeight / o.pixelSize));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      gl.uniform2f(U.uResolution, w, h);
    };
    size();
    new ResizeObserver(size).observe(canvas);

    /* pointer in the same centred, aspect-corrected space as the shader */
    let mx = 0, my = 0, mOn = 0, mTarget = 0;
    if (o.mouse && matchMedia('(pointer:fine)').matches) {
      const host = canvas.parentElement;
      host.addEventListener('pointermove', e => {
        const r = canvas.getBoundingClientRect();
        mx = ((e.clientX - r.left) / r.width - 0.5) * (r.width / r.height);
        my = 0.5 - (e.clientY - r.top) / r.height;
        mTarget = 1;
      });
      host.addEventListener('pointerleave', () => { mTarget = 0; });
    }

    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let visible = false, raf = 0, t0 = performance.now(), introAt = 0;
    const frame = now => {
      const t = (now - t0) / 1000;
      if (!introAt) introAt = now;
      const intro = reduced ? 1 : Math.min(1, (now - introAt) / 1800);
      mOn += (mTarget - mOn) * 0.08;
      gl.uniform1f(U.uTime, reduced ? 4 : t);
      gl.uniform1f(U.uIntro, 1 - Math.pow(1 - intro, 3));
      gl.uniform2f(U.uMouse, mx, my);
      gl.uniform1f(U.uMouseOn, mOn);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (visible && !reduced) raf = requestAnimationFrame(frame);
    };
    /* only animate while on screen; integrated GPUs notice */
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(frame);
    }, { rootMargin: '100px' }).observe(canvas);
    return { canvas };
  }

  root.Dither = { mount };
})(window);
