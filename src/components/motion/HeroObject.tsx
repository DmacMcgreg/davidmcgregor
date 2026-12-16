import { type RefObject, useEffect, useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';

/**
 * The hero object: a polished gold twisted loop, raymarched in a fragment shader on one
 * transparent WebGL canvas. Every frame is drawn from elapsed time, so the turn is continuous at
 * the display's frame rate (no image sequence, no stepping).
 *
 * `?object=liquid` swaps in the alternate form (four smooth-blended gold spheres) for comparison.
 * `?turn=<degrees>` holds the object at one angle, for review screenshots.
 * A test can set `window.__heroProbe = []` to collect `[timestamp ms, turn radians]` per frame.
 */

const TURN_SECONDS = 36; // one revolution
const FLOW_SECONDS = 48; // the twist travels once around the loop's section
const POINTER_TILT = (20 * Math.PI) / 180;
const SCROLL_TURN = (110 * Math.PI) / 180;
/** The loop opens toward the viewer over its first seconds; the still frame holds it open. */
const START_TURN = -0.45;
const STILL_TURN = 0.35;
/** About 1.5x on a desktop-sized canvas, up to 2x where the canvas is small (phones). */
const PIXEL_BUDGET = 1.2e6;
/** Render scale steps the canvas drops through when frames run slow. */
const SCALE_STEPS = [1, 0.82, 0.67];
const BOOT_DELAY_MS = 300;

const VS = `
  attribute vec2 aPos;
  void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FS = (liquid: boolean) => `
  precision highp float;
  ${liquid ? '#define LIQUID' : ''}
  uniform vec2 uRes;
  uniform mat3 uRot;      // object -> world
  uniform float uPhase;   // twist travelling round the loop, wrapped in JS
  uniform vec4 uBlob[4];  // liquid: xyz centre, w radius
  uniform float uDetail;  // 1 = self-reflection and wall shadow, 0 = neither

  const float CAM = 7.0;
  const float FOCAL = 3.7;
  const float BOUND = 1.52;
  const float WALL = 1.35;
  const float AA = 1.3;     // width of the edge blend, in pixels

  mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

  #ifdef LIQUID
  const float STEP = 0.9;
  float smin(float a, float b, float k){
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
  }
  float map(vec3 p){
    float d = length(p - uBlob[0].xyz) - uBlob[0].w;
    d = smin(d, length(p - uBlob[1].xyz) - uBlob[1].w, 0.72);
    d = smin(d, length(p - uBlob[2].xyz) - uBlob[2].w, 0.72);
    d = smin(d, length(p - uBlob[3].xyz) - uBlob[3].w, 0.72);
    return d;
  }
  #else
  const float STEP = 0.85;
  // A Mobius band: a closed ring whose lens-shaped section makes one half twist on the way
  // round. The section has two-fold symmetry, so the seam at atan's branch cut is invisible.
  float map(vec3 p){
    float a = atan(p.y, p.x);
    vec2 q = vec2(length(p.xy) - 1.0, p.z);
    q = abs(rot2(0.5 * a + uPhase) * q);
    // lens (vesica) 0.52 long and 0.11 thick, then rounded by 0.04
    const float R = 0.642, D = 0.587, B = 0.26;
    float d = ((q.x - B) * D > q.y * B) ? length(q - vec2(B, 0.0)) : length(q - vec2(0.0, -D)) - R;
    return d - 0.04;
  }
  #endif

  // Normal from four taps. The same taps give the surface's curvature (the field's Laplacian),
  // left in gCurv: tight curves smear what they reflect, which is what keeps thin highlights
  // from breaking into dots.
  float gCurv;
  vec3 calcNormal(vec3 p, float e){
    const vec2 k = vec2(1.0, -1.0);
    float a = map(p + k.xyy * e), b = map(p + k.yyx * e);
    float c = map(p + k.yxy * e), d = map(p + k.xxx * e);
    gCurv = abs(a + b + c + d - 4.0 * map(p)) / (2.0 * e * e);
    return normalize(k.xyy * a + k.yyx * b + k.yxy * c + k.xxx * d);
  }

  float calcAO(vec3 p, vec3 n){
    float occ = 0.0, w = 1.0;
    for (int i = 1; i <= 4; i++){
      float h = 0.045 * float(i);
      occ += (h - map(p + n * h)) * w;
      w *= 0.72;
    }
    return clamp(1.0 - 2.2 * occ, 0.0, 1.0);
  }

  // A rectangular softbox seen in direction d. L points at its centre, U is roughly "up" for it.
  float softbox(vec3 d, vec3 L, vec3 U, vec2 size, float soft){
    float dl = dot(d, L);
    vec3 X = normalize(cross(U, L));
    vec3 Y = cross(L, X);
    vec2 q = vec2(dot(d, X), dot(d, Y)) / max(dl, 1e-3);
    float rad = min(size.x, size.y) * 0.45;      // rounded corners, like a real softbox
    vec2 b = abs(q) - size + rad;
    float sd = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - rad;
    return smoothstep(soft, -soft, sd) * step(0.0, dl);
  }

  // The studio the gold reflects: a dark navy room, one warm key softbox up and to the left, a
  // tall silver-blue strip behind and to the right, a thin overhead strip, and warm light coming
  // back off the floor. Camera looks down -z; +x is right, +y is up.
  vec3 env(vec3 d, float w){
    vec3 key = normalize(vec3(-0.60, 0.62, 0.50));
    vec3 rim = normalize(vec3(0.80, 0.18, -0.57));
    float kd = dot(d, key);

    // the room: near black, lifted a little toward the key side
    vec3 c = vec3(0.016, 0.015, 0.015) + vec3(0.085, 0.074, 0.060) * pow(max(kd * 0.5 + 0.5, 0.0), 3.0);
    // warm light off the floor, strongest toward the front, with a dark gap under the horizon
    float fl = smoothstep(-0.12, -0.55, d.y);
    c += vec3(0.70, 0.54, 0.30) * fl * (0.22 + 0.50 * smoothstep(-0.6, 0.8, d.z)) * (1.0 - 0.55 * smoothstep(-0.6, -1.0, d.y));

    // key softbox, brighter at its top edge, inside a wide falloff
    float kb = softbox(d, key, vec3(0.0, 1.0, 0.0), vec2(0.60, 0.40), 0.14 + w);
    c += vec3(1.00, 0.86, 0.66) * (7.0 * kb * (0.70 + 0.30 * smoothstep(-0.1, 0.9, d.y)) + 0.55 * pow(max(kd, 0.0), 6.0));

    // silver-blue rim strip behind and to the right, with a faint spill round it
    float rd_ = dot(d, rim);
    c += vec3(0.13, 0.27, 1.00) * (2.5 * softbox(d, rim, vec3(0.0, 1.0, 0.0), vec2(0.10, 0.90), 0.08 + w) + 0.16 * pow(max(rd_, 0.0), 5.0));

    // thin overhead strip, for the long highlight along the band's edge
    vec3 top = normalize(vec3(0.25, 0.96, -0.12));
    c += vec3(1.00, 0.93, 0.82) * 3.0 * softbox(d, top, vec3(0.0, 0.0, 1.0), vec2(1.20, 0.10), 0.06 + w);

    // low kicker, front right
    vec3 kick = normalize(vec3(0.62, -0.30, 0.72));
    c += vec3(1.00, 0.80, 0.56) * 1.1 * softbox(d, kick, vec3(0.0, 1.0, 0.0), vec2(0.30, 0.20), 0.14 + w);

    // Where one pixel sees a wide sweep of the room (a tight edge), fall back to the room's
    // broad light so the edge keeps one steady colour.
    vec3 broad = vec3(0.05, 0.045, 0.04)
      + vec3(1.00, 0.86, 0.66) * 1.5 * pow(max(kd * 0.5 + 0.5, 0.0), 2.5)
      + vec3(0.70, 0.54, 0.30) * 0.30 * smoothstep(0.2, -0.8, d.y)
      + vec3(0.13, 0.27, 1.00) * 0.30 * pow(max(rd_ * 0.5 + 0.5, 0.0), 4.0);
    c = mix(c, broad, smoothstep(0.12, 0.55, w));
    return c;
  }

  const vec3 F0 = vec3(1.00, 0.72, 0.31);

  vec3 fresnel(float ndv){ return F0 + (1.0 - F0) * pow(1.0 - ndv, 5.0); }

  // Polished gold: all reflection, tinted by Fresnel, with one bounce of the loop in itself.
  vec3 shade(vec3 p, vec3 rd, float e, float bounce){ // bounce 0 marks an edge sample
    vec3 n = calcNormal(p, e);
    // The last pixel before a silhouette covers a sliver of surface that, on average, faces the
    // eye more than its centre sample does (much more on a tight edge). Lean the normal to that
    // average, or edge pixels flicker between the rim's colour and the face's.
    float lean = min(sqrt(2.1 * gCurv * e), 0.7) - dot(n, -rd);
    if (lean > 0.0) n = normalize(n - rd * lean);
    vec3 r = reflect(rd, n);
    float ndv = clamp(dot(n, -rd), 0.0, 1.0);
    // How far the reflection swings across one pixel: wide on tight curves, where the room is
    // then read through its broad light only.
    float w = clamp(2.0 * gCurv * e / max(ndv, 0.3), 0.0, 0.6);
    float ao = calcAO(p, n);
    vec3 refl = env(uRot * r, w);

    if (bounce * uDetail > 0.5) {
      // One bounce of the band in itself, traced as a narrow cone so its reflected outline is
      // soft instead of a hard, flickering line.
      vec3 o = p + n * 0.02;
      float t = 0.06, minK = 1e5, minT = 0.0;
      for (int i = 0; i < 22; i++){
        float d = map(o + r * t);
        float k = d / (0.04 * t + 0.014);
        if (k < minK) { minK = k; minT = t; }
        if (k < 0.08) break;
        t += d * STEP;
        if (t > 3.4) break;
      }
      // none on tight edges, where the ray would start inside its own cone
      float cov = (1.0 - smoothstep(0.1, 1.0, minK)) * (1.0 - smoothstep(0.12, 0.4, w));
      if (cov > 0.0) {
        vec3 p2 = o + r * minT;
        vec3 n2 = calcNormal(p2, 0.012);
        float ndv2 = clamp(dot(n2, -r), 0.0, 1.0);
        float w2 = clamp(w + 0.2 + 2.0 * gCurv * 0.012, 0.0, 0.6);
        vec3 c2 = env(uRot * reflect(r, n2), w2) * fresnel(ndv2) * (0.5 + 0.5 * calcAO(p2, n2));
        refl = mix(refl, c2, cov);
      }
    }
    return refl * fresnel(ndv) * mix(0.42, 1.0, ao);
  }

  // Khronos PBR Neutral: keeps the gold's hue through the highlights.
  vec3 tonemap(vec3 c){
    const float startCompression = 0.76;
    const float desaturation = 0.15;
    float x = min(c.r, min(c.g, c.b));
    float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
    c -= offset;
    float peak = max(c.r, max(c.g, c.b));
    if (peak < startCompression) return c;
    float d = 1.0 - startCompression;
    float newPeak = 1.0 - d * d / (peak + d - startCompression);
    c *= newPeak / peak;
    float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
    return mix(c, vec3(newPeak), g);
  }

  vec3 toSRGB(vec3 c){
    c = clamp(c, 0.0, 1.0);
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  }

  float softShadow(vec3 ro, vec3 rd){
    float b = dot(ro, rd), c = dot(ro, ro) - 5.3;
    float h = b * b - c;
    if (h < 0.0) return 1.0;
    h = sqrt(h);
    float t = max(-b - h, 0.02), tmax = -b + h;
    float res = 1.0;
    for (int i = 0; i < 16; i++){
      float d = map(ro + rd * t);
      res = min(res, 3.2 * d / t);
      t += clamp(d, 0.06, 0.45);
      if (res < 0.01 || t > tmax) break;
    }
    return smoothstep(0.0, 1.0, clamp(res, 0.0, 1.0));
  }

  void main(){
    float half_ = 0.5 * min(uRes.x, uRes.y);
    vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / half_;
    float px = 1.0 / (half_ * FOCAL);             // width of one pixel per unit of distance
    vec3 roW = vec3(0.0, 0.0, CAM);
    vec3 rdW = normalize(vec3(uv, -FOCAL));
    vec3 ro = roW * uRot;                          // world -> object (uRot is orthonormal)
    vec3 rd = rdW * uRot;

    vec3 col = vec3(0.0);
    float alpha = 0.0;

    float b = dot(ro, rd), c = dot(ro, ro) - BOUND * BOUND;
    float h = b * b - c;
    if (h > 0.0) {
      h = sqrt(h);
      float t = -b - h, tFar = -b + h;
      float prevR = 1e5, prevT = t;
      float pendCov = 0.0, pendT = 0.0;   // a near miss waiting to be confirmed
      float edgeCov = 0.0, edgeT = 0.0;
      float hit = 0.0;
      for (int i = 0; i < 72; i++){
        float d = map(ro + rd * t);
        float ratio = d / (px * t);       // distance to the surface, in pixels
        if (ratio < 0.25) { hit = 1.0; break; }
        // A near miss: the ray came within a pixel of an edge and is moving away from it. It
        // counts once the ray is clear of that edge, so silhouettes and the band's own overlaps
        // are blended by coverage, not stair-stepped.
        if (ratio > prevR && prevR < AA && pendCov == 0.0 && edgeCov == 0.0) {
          pendCov = 1.0 - prevR / AA;
          pendT = prevT;
        }
        if (pendCov > 0.0 && ratio > 2.5) { edgeCov = pendCov; edgeT = pendT; pendCov = 0.0; }
        prevR = ratio; prevT = t;
        t += d * STEP;
        if (t > tFar) break;
      }
      if (pendCov > 0.0 && (hit < 0.5 || t - pendT > 4.0 * px * t)) { edgeCov = pendCov; edgeT = pendT; }
      if (hit < 0.5 && edgeCov == 0.0 && prevR < AA) { edgeCov = 1.0 - prevR / AA; edgeT = prevT; }
      if (hit > 0.5) {
        col = shade(ro + rd * t, rd, max(0.0015, 0.7 * px * t), 1.0);
        alpha = 1.0;
      }
      if (edgeCov > 0.0) {
        vec3 ec = shade(ro + rd * edgeT, rd, max(0.0015, 0.7 * px * edgeT), 0.0);
        // over the surface behind it if there is one, else over the page (col stays unmultiplied)
        col = mix(ec, mix(col, ec, edgeCov), alpha);
        alpha = mix(edgeCov, 1.0, alpha);
      }
    }

    col = toSRGB(tonemap(col * 1.05));

    // Behind the object: its soft shadow on the marble, and a warm pool of light it throws back.
    vec2 cv = (gl_FragCoord.xy - 0.5 * uRes) / (0.5 * uRes);
    float edge = smoothstep(1.0, 0.55, length(cv));
    float shadow = 0.0;
    if (uDetail > 0.5 && alpha < 0.999) {
      vec3 wp = roW + rdW * ((CAM + WALL) / -rdW.z);
      vec3 sl = normalize(vec3(-0.30, 0.46, 0.84));
      shadow = (1.0 - softShadow(wp * uRot, sl * uRot)) * 0.34 * edge;
    }
    vec2 gp = uv - vec2(-0.10, 0.12);
    float glow = exp(-dot(gp, gp) * 2.6) * 0.085 * edge;
    vec3 glowCol = vec3(0.93, 0.70, 0.38);

    float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float dn = (n - 0.5) / 255.0;

    // Premultiplied "over": object, then glow, then shadow.
    float ga = glow * (1.0 - shadow);
    vec3 outRgb = col * alpha + glowCol * ga * (1.0 - alpha);
    float outA = alpha + (1.0 - alpha) * (ga + shadow * (1.0 - ga));
    gl_FragColor = vec4(outRgb + dn * outA, outA + dn * step(0.004, outA));
  }
`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  return sh;
}

/** Column-major mat3 for Rx(pitch) * Ry(yaw) * BASE, where BASE sets the loop's resting pose. */
function rotation(out: Float32Array, pitch: number, yaw: number) {
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  // Rx * Ry, row-major
  const m = [cy, 0, sy, sp * sy, cp, -sp * cy, -cp * sy, sp, cp * cy];
  const b = BASE;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      out[c * 3 + r] = m[r * 3] * b[c] + m[r * 3 + 1] * b[3 + c] + m[r * 3 + 2] * b[6 + c];
    }
  }
}

/** Resting pose, row-major: the loop rolled 24 degrees and leaned back 16, so it never sits square. */
const BASE = (() => {
  const roll = (24 * Math.PI) / 180;
  const lean = (-16 * Math.PI) / 180;
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const cl = Math.cos(lean);
  const sl = Math.sin(lean);
  // Rx(lean) * Rz(roll)
  return [cr, -sr, 0, cl * sr, cl * cr, -sl, sl * sr, sl * cr, cl];
})();

/** Liquid form: four spheres on slow, unrelated orbits. Returns xyz + radius for each. */
function blobs(out: Float32Array, t: number) {
  const s = Math.sin;
  const c = Math.cos;
  out.set([
    0.30 * s(t * 0.21), 0.26 * c(t * 0.17), 0.22 * s(t * 0.13 + 1.0), 0.60,
    0.86 * c(t * 0.16 + 2.1), 0.62 * s(t * 0.19 + 0.4), 0.46 * c(t * 0.14), 0.40,
    0.78 * s(t * 0.18 + 4.0), 0.80 * c(t * 0.15 + 1.3), 0.44 * s(t * 0.2 + 2.6), 0.34,
    0.66 * c(t * 0.23 + 0.7), 0.84 * s(t * 0.14 + 3.3), 0.52 * c(t * 0.17 + 5.0), 0.28,
  ]);
}

declare global {
  interface Window {
    __heroProbe?: number[][];
  }
}

export function HeroObject({ targetRef }: { targetRef: RefObject<HTMLElement | null> }) {
  const reduce = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { scrollYProgress } = useScroll({ target: targetRef, offset: ['start start', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['0%', '-20%']);
  const opacity = useTransform(scrollYProgress, [0, 0.25, 0.6], [1, 0.75, 0]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const params = new URLSearchParams(window.location.search);
    const liquid = params.get('object') === 'liquid';
    const turnParam = params.has('turn') ? Number(params.get('turn')) : NaN;
    const heldTurn = Number.isFinite(turnParam) ? (turnParam * Math.PI) / 180 : null;
    const still = !!reduce || heldTurn !== null;

    // Everything GL waits until the name has painted, so the object never delays the page's
    // first meaningful paint. It fades in, so the wait is not seen.
    const boot = (): (() => void) | undefined => {
      const gl = canvas.getContext('webgl', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
      });
      if (!gl) return; // no WebGL: the hero stands without the object

      // Where the driver can compile off the main thread, wait for it without blocking.
      const parallel = gl.getExtension('KHR_parallel_shader_compile');
      const prog = gl.createProgram();
      const vsh = compile(gl, gl.VERTEX_SHADER, VS);
      const fsh = compile(gl, gl.FRAGMENT_SHADER, FS(liquid));
      if (!prog || !vsh || !fsh) return;
      gl.attachShader(prog, vsh);
      gl.attachShader(prog, fsh);
      gl.linkProgram(prog);

      const rot = new Float32Array(9);
      const blob = new Float32Array(16);
      let uRes: WebGLUniformLocation | null = null;
      let uRot: WebGLUniformLocation | null = null;
      let uPhase: WebGLUniformLocation | null = null;
      let uBlob: WebGLUniformLocation | null = null;
      let uDetail: WebGLUniformLocation | null = null;

      let ready = false;
      let dead = false;
      let raf = 0;
      let onscreen = true;
      let last = 0;
      let clock = 0; // seconds the object has been turning; stops while paused
      let level = 0;
      let tiltX = 0;
      let tiltY = 0;
      let targetX = 0;
      let targetY = 0;
      let scroll = scrollYProgress.get();
      let shown = STILL_TURN; // the angle last drawn

      /** Sizes the drawing buffer. Returns true if it changed (which clears the canvas). */
      const resize = () => {
        const area = Math.max(1, canvas.clientWidth * canvas.clientHeight);
        const cap = Math.min(2, Math.max(1, Math.sqrt(PIXEL_BUDGET / area)));
        const scale = Math.min(window.devicePixelRatio || 1, cap) * SCALE_STEPS[level];
        const w = Math.max(1, Math.round(canvas.clientWidth * scale));
        const h = Math.max(1, Math.round(canvas.clientHeight * scale));
        if (canvas.width === w && canvas.height === h) return false;
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
        return true;
      };

      const draw = (turn: number) => {
        shown = turn;
        rotation(rot, 0.1 + tiltY, turn + tiltX);
        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniformMatrix3fv(uRot, false, rot);
        gl.uniform1f(uPhase, ((clock / FLOW_SECONDS) * Math.PI * 2) % (Math.PI * 2));
        if (liquid) {
          blobs(blob, clock + 40);
          gl.uniform4fv(uBlob, blob);
        }
        gl.uniform1f(uDetail, level < SCALE_STEPS.length - 1 ? 1 : 0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      };

      // Frame pacing: if the middle frame of a window runs slow, drop one render-scale step. If the
      // drop buys nothing (the display or the page is the limit, not this shader), take it back.
      const deltas: number[] = [];
      let settle = 45;
      let before = 0;
      let frozen = false;
      const pace = (dt: number) => {
        if (frozen) return;
        if (settle > 0) {
          settle--;
          return;
        }
        deltas.push(dt);
        if (deltas.length < 40) return;
        const median = deltas.sort((a, b) => a - b)[20];
        deltas.length = 0;
        if (before > 0 && median > before * 0.9) {
          level--;
          frozen = true;
          if (resize()) draw(shown);
          return;
        }
        if (median > 0.021 && level < SCALE_STEPS.length - 1) {
          before = median;
          level++;
          settle = 20;
          if (resize()) draw(shown);
        } else {
          before = 0;
        }
      };

      const frame = (now: number) => {
        raf = 0;
        if (dead || !ready) return;
        const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
        last = now;
        clock += dt;
        const k = 1 - Math.exp(-dt / 0.35);
        tiltX += (targetX - tiltX) * k;
        tiltY += (targetY - tiltY) * k;
        scroll += (scrollYProgress.get() - scroll) * (1 - Math.exp(-dt / 0.18));
        const turn = ((clock / TURN_SECONDS) * Math.PI * 2 + START_TURN) % (Math.PI * 2);
        draw(turn + scroll * SCROLL_TURN);
        const probe = window.__heroProbe;
        if (probe) probe.push([now, (clock / TURN_SECONDS) * Math.PI * 2]);
        if (dt > 0) pace(dt);
        schedule();
      };
      const schedule = () => {
        if (!raf && !still && ready && onscreen && !document.hidden && !dead) {
          raf = requestAnimationFrame(frame);
        }
      };
      const drawStill = () => {
        if (!ready || dead) return;
        resize();
        // a held frame is the moving loop at the moment it reaches that angle
        const turn = heldTurn ?? STILL_TURN;
        clock = ((turn - START_TURN) / (Math.PI * 2)) * TURN_SECONDS;
        draw(turn);
      };

      const start = () => {
        if (dead) return;
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          console.warn('hero object shader', gl.getProgramInfoLog(prog), gl.getShaderInfoLog(fsh));
          return;
        }
        gl.useProgram(prog);
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          gl.STATIC_DRAW
        );
        const aPos = gl.getAttribLocation(prog, 'aPos');
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
        uRes = gl.getUniformLocation(prog, 'uRes');
        uRot = gl.getUniformLocation(prog, 'uRot');
        uPhase = gl.getUniformLocation(prog, 'uPhase');
        uBlob = gl.getUniformLocation(prog, 'uBlob');
        uDetail = gl.getUniformLocation(prog, 'uDetail');
        ready = true;
        resize();
        if (still) drawStill();
        else schedule();
        canvas.classList.add('is-ready');
      };

      let poll = 0;
      const waitForLink = () => {
        poll = 0;
        if (dead) return;
        if (parallel && !gl.getProgramParameter(prog, parallel.COMPLETION_STATUS_KHR)) {
          poll = requestAnimationFrame(waitForLink);
          return;
        }
        start();
      };
      poll = requestAnimationFrame(waitForLink);

      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return;
        targetX = ((e.clientX / window.innerWidth) * 2 - 1) * POINTER_TILT;
        targetY = ((e.clientY / window.innerHeight) * 2 - 1) * POINTER_TILT * 0.7;
      };
      if (!still) window.addEventListener('pointermove', onMove, { passive: true });

      const ro = new ResizeObserver(() => {
        if (!ready) return;
        if (still) drawStill();
        else if (resize()) draw(shown);
      });
      ro.observe(canvas);

      const io = new IntersectionObserver(([entry]) => {
        onscreen = entry.isIntersecting;
        if (onscreen) {
          last = 0;
          schedule();
        }
      });
      io.observe(canvas);

      const onVisibility = () => {
        if (!document.hidden) {
          last = 0;
          schedule();
        }
      };
      document.addEventListener('visibilitychange', onVisibility);

      const onLost = (e: Event) => {
        e.preventDefault();
        dead = true;
        canvas.classList.remove('is-ready');
      };
      canvas.addEventListener('webglcontextlost', onLost);

      return () => {
        dead = true;
        cancelAnimationFrame(raf);
        cancelAnimationFrame(poll);
        window.removeEventListener('pointermove', onMove);
        document.removeEventListener('visibilitychange', onVisibility);
        canvas.removeEventListener('webglcontextlost', onLost);
        ro.disconnect();
        io.disconnect();
        canvas.classList.remove('is-ready');
      };
    };
    let stop: (() => void) | undefined;
    const timer = window.setTimeout(() => {
      stop = boot();
    }, BOOT_DELAY_MS);
    return () => {
      window.clearTimeout(timer);
      stop?.();
    };
  }, [reduce, scrollYProgress]);

  return (
    <motion.div className="hero__object" style={reduce ? undefined : { y, opacity }}>
      <canvas ref={canvasRef} className="hero__object-canvas" aria-hidden="true" />
    </motion.div>
  );
}
