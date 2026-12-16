/**
 * Frame-sequence player for scroll- and pointer-driven film.
 *
 * Why frames on a canvas instead of <video>.currentTime: seeking a video element stalls on
 * keyframes, runs backwards poorly and stutters in Safari. Decoded frames draw instantly in
 * either direction. The playhead eases toward its target, and neighbouring frames are blended
 * by the fractional position, so a 15 fps sequence still reads as continuous motion.
 *
 * Memory: every frame is fetched once and kept compressed (a few MB in all). Only a window of
 * frames around the playhead and its target is decoded, because decoded frames are large
 * (a 1600x900 frame is 5.8 MB) and a phone browser kills a tab that holds hundreds of them.
 * The window is dropped while the canvas is offscreen.
 *
 * Frames live at `${base}/${set}/0000.webp`, described by `${base}/manifest.json`.
 */

export type SequenceManifest = {
  frames: number;
  width: number;
  height: number;
  fps?: number;
  loop?: boolean;
  /** Frame index of each resting still (chapter keyframes), when the film has chapters. */
  keyframes?: number[];
  /** Pixel size of the phone frame set, if it differs from width and height. */
  mobile?: { width: number; height: number };
};

export type Fit = 'cover' | 'contain';

type Frame = ImageBitmap | HTMLImageElement;

export type PlayerOptions = {
  set: 'desktop' | 'mobile';
  fit: Fit;
  /** Horizontal focus for `cover` crops, 0 = left edge, 1 = right edge. */
  focusX: number;
  /** Share of the remaining distance covered per 60 Hz frame. */
  ease: number;
  onFirstDraw?: () => void;
  /** Fires once half the frames are fetched: enough for smooth motion. */
  onReady?: () => void;
};

const STRIDES = [8, 4, 2, 1];
const FETCH_CONCURRENCY = 6;
const DECODE_CONCURRENCY = 6;
const MAX_STEP = 8; // frames per tick: a flick fast-forwards instead of outrunning the decoder
const RADIUS = 8; // frames decoded on each side of the playhead
const SPAN = 24; // frames decoded ahead, along the way to the target
const TARGET_RADIUS = 4; // and around the target itself

/** `?seqdebug` counts draws that had to show a stand-in frame, for scrub tests. */
const DEBUG = typeof location !== 'undefined' && location.search.includes('seqdebug');
type ScrubStats = { draws: number; lagged: number; maxLag: number; blendMissing: number };
declare global {
  interface Window {
    __seqStats?: Record<string, ScrubStats>;
  }
}

export function pickSet(): 'desktop' | 'mobile' {
  if (typeof window === 'undefined') return 'desktop';
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return 'mobile';
  return window.innerWidth < 768 ? 'mobile' : 'desktop';
}

export async function loadManifest(base: string): Promise<SequenceManifest> {
  const res = await fetch(`${base}/manifest.json`);
  if (!res.ok) throw new Error(`sequence manifest ${base}: HTTP ${res.status}`);
  return (await res.json()) as SequenceManifest;
}

async function decodeBlob(blob: Blob): Promise<Frame> {
  if ('createImageBitmap' in window) return createImageBitmap(blob);
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function release(f: Frame) {
  if ('close' in f) f.close();
}

export class SequencePlayer {
  private blobs: (Blob | null)[];
  private decoded = new Map<number, Frame>();
  private decoding = new Set<number>();
  private ctx: CanvasRenderingContext2D;
  private target = 0;
  private current = 0;
  private raf = 0;
  private last = 0;
  private loading = false;
  private destroyed = false;
  private active = true;
  private drawnOnce = false;
  private dirty = true;
  private fetched = 0;
  private readyFired = false;
  private windowKey = '';
  private ro: ResizeObserver;
  private canvas: HTMLCanvasElement;
  private base: string;
  private manifest: SequenceManifest;
  private opts: PlayerOptions;

  constructor(canvas: HTMLCanvasElement, base: string, manifest: SequenceManifest, opts: PlayerOptions) {
    this.canvas = canvas;
    this.base = base;
    this.manifest = manifest;
    this.opts = opts;
    this.blobs = new Array(manifest.frames).fill(null);
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) throw new Error('2d canvas unavailable');
    this.ctx = ctx;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.resize();
  }

  url(i: number) {
    return `${this.base}/${this.opts.set}/${String(i).padStart(4, '0')}.webp`;
  }

  /** Fetch every frame, coarse to fine, so scrubbing works before the set is complete. */
  load() {
    if (this.loading) return;
    this.loading = true;
    const n = this.manifest.frames;
    // The frame on screen first (it matches the poster), then coarse to fine.
    const first = this.index(Math.round(this.current)) ?? 0;
    const order: number[] = [first];
    const seen = new Set<number>([first]);
    for (const stride of STRIDES) {
      for (let i = 0; i < n; i += stride) {
        if (!seen.has(i)) {
          seen.add(i);
          order.push(i);
        }
      }
    }
    if (!seen.has(n - 1)) order.splice(1, 0, n - 1);
    let next = 0;
    const worker = async () => {
      while (!this.destroyed && next < order.length) {
        const i = order[next++];
        try {
          const res = await fetch(this.url(i));
          if (!res.ok) throw new Error(`frame ${i}: HTTP ${res.status}`);
          this.blobs[i] = await res.blob();
          this.fetched++;
          if (!this.readyFired && this.fetched >= Math.ceil(n / 2)) {
            this.readyFired = true;
            this.opts.onReady?.();
          }
          this.pump();
        } catch {
          // A missing frame falls back to its nearest decoded neighbour.
        }
      }
    };
    for (let k = 0; k < FETCH_CONCURRENCY; k++) void worker();
  }

  /** Jump straight to a frame, with no easing (first paint, reduced motion). */
  jump(frame: number) {
    this.target = this.current = this.clamp(frame);
    this.pump();
  }

  /** Move the horizontal crop of a `cover` fit, 0 = left edge, 1 = right edge. */
  setFocus(x: number) {
    if (Math.abs(x - this.opts.focusX) < 0.0005) return;
    this.opts.focusX = x;
    this.wake();
  }

  setTarget(frame: number) {
    const f = this.clamp(frame);
    if (this.manifest.loop) {
      // Take the short way round a loop.
      const n = this.manifest.frames;
      let d = f - (((this.current % n) + n) % n);
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      this.target = this.current + d;
    } else {
      this.target = f;
    }
    this.wake();
  }

  /** Offscreen players drop their decoded frames; the canvas keeps its last picture. */
  setActive(on: boolean) {
    if (this.active === on || this.destroyed) return;
    this.active = on;
    if (on) {
      this.pump();
    } else {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.evict(new Set());
    }
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.evict(new Set());
    this.blobs = [];
  }

  private clamp(frame: number) {
    const n = this.manifest.frames;
    if (this.manifest.loop) return ((frame % n) + n) % n;
    return Math.max(0, Math.min(n - 1, frame));
  }

  /** A whole frame number as a valid index, or null past the ends of a non-looping film. */
  private index(j: number): number | null {
    const n = this.manifest.frames;
    if (this.manifest.loop) return ((j % n) + n) % n;
    return j >= 0 && j < n ? j : null;
  }

  private wanted() {
    const want = new Set<number>();
    const add = (j: number) => {
      const k = this.index(j);
      if (k !== null) want.add(k);
    };
    const c = Math.round(this.current);
    const t = Math.round(this.target);
    for (let k = -RADIUS; k <= RADIUS; k++) add(c + k);
    // Every frame the playhead will pass on its way to the target, up to SPAN.
    const dir = Math.sign(t - c);
    for (let step = 1; step <= Math.min(Math.abs(t - c), SPAN); step++) add(c + dir * step);
    for (let k = -TARGET_RADIUS; k <= TARGET_RADIUS; k++) add(t + k);
    return want;
  }

  /** Signed distance from the playhead to frame i, the short way round a loop. */
  private delta(i: number) {
    const n = this.manifest.frames;
    if (!this.manifest.loop) return i - this.current;
    let d = i - (((this.current % n) + n) % n);
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    return d;
  }

  private evict(keep: Set<number>) {
    for (const [i, f] of this.decoded) {
      if (!keep.has(i)) {
        release(f);
        this.decoded.delete(i);
      }
    }
  }

  /** Decode what the window needs, drop what it no longer needs, then redraw. */
  private pump() {
    this.updateWindow(true);
    this.wake();
  }

  private updateWindow(force = false) {
    if (!this.active || this.destroyed) return;
    const key = `${Math.round(this.current)}:${Math.round(this.target)}`;
    if (!force && key === this.windowKey) return;
    this.windowKey = key;
    const want = this.wanted();
    this.evict(want);
    // Nearest first, and frames ahead of the playhead before frames behind it.
    const dir = Math.sign(this.target - this.current);
    const rank = (i: number) => {
      const d = this.delta(i);
      return Math.abs(d) + (dir !== 0 && Math.sign(d) === -dir ? RADIUS : 0);
    };
    const order = [...want].sort((a, b) => rank(a) - rank(b));
    for (const i of order) {
      if (this.decoding.size >= DECODE_CONCURRENCY) break;
      const blob = this.blobs[i];
      if (!blob || this.decoded.has(i) || this.decoding.has(i)) continue;
      this.decoding.add(i);
      decodeBlob(blob)
        .then((f) => {
          this.decoding.delete(i);
          if (this.destroyed || !this.active || !this.wanted().has(i)) release(f);
          else this.decoded.set(i, f);
          this.pump();
        })
        .catch(() => {
          this.decoding.delete(i);
        });
    }
  }

  private distance(i: number, pos: number) {
    const n = this.manifest.frames;
    const d = Math.abs(i - (this.manifest.loop ? ((pos % n) + n) % n : pos));
    return this.manifest.loop ? Math.min(d, n - d) : d;
  }

  private resize() {
    // No more backing pixels than the frames have: extra canvas resolution only costs memory.
    const src = this.opts.set === 'mobile' && this.manifest.mobile ? this.manifest.mobile : this.manifest;
    const cssW = Math.max(1, this.canvas.clientWidth);
    const cssH = Math.max(1, this.canvas.clientHeight);
    const cap = Math.max(1, Math.max(src.width / cssW, src.height / cssH));
    const dpr = Math.min(window.devicePixelRatio || 1, 2, cap);
    const w = Math.round(cssW * dpr);
    const h = Math.round(cssH * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.wake();
    }
  }

  private wake() {
    this.dirty = true;
    if (!this.raf && !this.destroyed && this.active) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
  }

  private tick = (now: number) => {
    this.raf = 0;
    const dt = Math.min(64, now - this.last);
    this.last = now;
    const k = 1 - Math.pow(1 - this.opts.ease, dt / 16.667);
    const d = this.target - this.current;
    const moving = Math.abs(d) > 0.002;
    const step = Math.max(-MAX_STEP, Math.min(MAX_STEP, d * k));
    this.current = moving ? this.current + step : this.target;
    this.updateWindow();
    if (moving || this.dirty) this.draw();
    if (moving && this.active) this.raf = requestAnimationFrame(this.tick);
  };

  private nearest(i: number): number | null {
    let best: number | null = null;
    let bestD = Infinity;
    for (const j of this.decoded.keys()) {
      const d = this.distance(j, i);
      if (d < bestD) {
        bestD = d;
        best = j;
      }
    }
    return best;
  }

  private draw() {
    const n = this.manifest.frames;
    const pos = this.manifest.loop ? ((this.current % n) + n) % n : this.current;
    const i0 = Math.floor(pos);
    const t = pos - i0;
    const i1 = this.manifest.loop ? (i0 + 1) % n : Math.min(n - 1, i0 + 1);
    const shown = this.decoded.has(i0) ? i0 : this.nearest(i0);
    if (shown === null) return;
    const a = this.decoded.get(shown)!;
    const b = t > 0.01 ? (this.decoded.get(i1) ?? null) : null;
    if (DEBUG) {
      const all = (window.__seqStats ??= {});
      const st = (all[this.base] ??= { draws: 0, lagged: 0, maxLag: 0, blendMissing: 0 });
      const lag = this.distance(shown, i0);
      st.draws++;
      if (lag > 1) st.lagged++;
      st.maxLag = Math.max(st.maxLag, lag);
      if (t > 0.01 && !b) st.blendMissing++;
    }
    const { ctx, canvas } = this;
    const rect = this.fitRect(a.width, a.height, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (b && b !== a) {
      // Premultiplied linear blend: (1 - t) * A + t * B. Correct for transparent frames too.
      ctx.globalAlpha = 1 - t;
      ctx.drawImage(a, rect.x, rect.y, rect.w, rect.h);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = t;
      ctx.drawImage(b, rect.x, rect.y, rect.w, rect.h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    } else {
      ctx.drawImage(a, rect.x, rect.y, rect.w, rect.h);
    }
    this.dirty = false;
    if (!this.drawnOnce) {
      this.drawnOnce = true;
      this.opts.onFirstDraw?.();
    }
  }

  private fitRect(iw: number, ih: number, cw: number, ch: number) {
    const scale =
      this.opts.fit === 'cover' ? Math.max(cw / iw, ch / ih) : Math.min(cw / iw, ch / ih);
    const w = iw * scale;
    const h = ih * scale;
    const x = this.opts.fit === 'cover' ? (cw - w) * this.opts.focusX : (cw - w) / 2;
    return { x, y: (ch - h) / 2, w, h };
  }
}
