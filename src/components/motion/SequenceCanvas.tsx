import { useEffect, useRef, useState } from 'react';
import { type MotionValue, useReducedMotion } from 'framer-motion';
import { SequencePlayer, loadManifest, pickSet, type Fit, type SequenceManifest } from './sequence';

type Props = {
  /** Folder holding manifest.json and the desktop/ and mobile/ frame sets. */
  src: string;
  /** Playhead, in frames. The player eases toward it. */
  frame: MotionValue<number>;
  /** Already-fetched manifest; skips the fetch. */
  manifest?: SequenceManifest | null;
  fit?: Fit;
  focusX?: number;
  /** Pans a `cover` crop over time, 0 = left edge, 1 = right edge. Overrides focusX. */
  focus?: MotionValue<number>;
  ease?: number;
  poster?: string;
  posterSmall?: string;
  /** Poster for phones when the phone frame set has its own crop. */
  posterMobile?: string;
  posterSizes?: string;
  posterPriority?: boolean;
  className?: string;
  /** Start fetching frames when the element comes within this margin of the viewport. */
  rootMargin?: string;
  /** Wait for the page to load and go idle (or for the first interaction) before fetching frames. */
  defer?: boolean;
  onReady?: () => void;
};

/** Runs `cb` after load plus a pause and an idle slot, or at the first interaction. */
function whenIdle(cb: () => void) {
  let done = false;
  let timer = 0;
  const events = ['pointerdown', 'pointermove', 'wheel', 'touchstart', 'keydown', 'scroll'] as const;
  const cleanup = () => {
    events.forEach((e) => window.removeEventListener(e, go));
    window.removeEventListener('load', afterLoad);
    window.clearTimeout(timer);
  };
  function go() {
    if (done) return;
    done = true;
    cleanup();
    cb();
  }
  function afterLoad() {
    timer = window.setTimeout(() => {
      if ('requestIdleCallback' in window) window.requestIdleCallback(go, { timeout: 2000 });
      else go();
    }, 1200);
  }
  events.forEach((e) => window.addEventListener(e, go, { passive: true }));
  if (document.readyState === 'complete') afterLoad();
  else window.addEventListener('load', afterLoad);
  return () => {
    done = true;
    cleanup();
  };
}

/**
 * A canvas that plays a frame sequence at the position `frame` asks for. Shows `poster` until
 * the first frame is drawn, and only the poster under reduced motion.
 */
export function SequenceCanvas({
  src,
  frame,
  manifest: preloaded,
  fit = 'cover',
  focusX = 0.5,
  focus,
  ease = 0.14,
  poster,
  posterSmall,
  posterMobile,
  posterSizes,
  posterPriority = false,
  className = '',
  rootMargin = '150% 0px',
  defer = false,
  onReady,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawn, setDrawn] = useState(false);
  const reduce = useReducedMotion();
  const onReadyRef = useRef(onReady);
  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    if (reduce) return;
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    let player: SequencePlayer | null = null;
    let cancelled = false;
    let unsubscribe = () => {};
    let cancelIdle = () => {};
    // Decoded frames are dropped while the canvas is well offscreen, and rebuilt on return.
    const activity = new IntersectionObserver(([entry]) => player?.setActive(entry.isIntersecting), {
      rootMargin: '50% 0px',
    });

    const start = async () => {
      try {
        const manifest = preloaded ?? (await loadManifest(src));
        if (cancelled) return;
        player = new SequencePlayer(canvas, src, manifest, {
          set: pickSet(),
          fit,
          focusX: focus ? focus.get() : focusX,
          ease,
          onFirstDraw: () => setDrawn(true),
          onReady: () => onReadyRef.current?.(),
        });
        player.jump(frame.get());
        const offFrame = frame.on('change', (v) => player?.setTarget(v));
        const offFocus = focus?.on('change', (v) => player?.setFocus(v));
        unsubscribe = () => {
          offFrame();
          offFocus?.();
        };
        if (defer) cancelIdle = whenIdle(() => player?.load());
        else player.load();
        activity.observe(wrap);
      } catch (err) {
        console.warn('[sequence]', err);
      }
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          io.disconnect();
          void start();
        }
      },
      { rootMargin }
    );
    io.observe(wrap);

    return () => {
      cancelled = true;
      io.disconnect();
      activity.disconnect();
      cancelIdle();
      unsubscribe();
      player?.destroy();
    };
  }, [src, frame, preloaded, fit, focusX, focus, ease, reduce, rootMargin, defer]);

  return (
    <div ref={wrapRef} className={`seq ${className}`} aria-hidden="true">
      {poster && (
        <picture>
          {posterMobile && <source media="(max-width: 767px)" srcSet={posterMobile} />}
          <img
            className={`seq__poster${drawn ? ' is-hidden' : ''}`}
            src={poster}
            srcSet={posterSmall ? `${posterSmall} 600w, ${poster} 1200w` : undefined}
            sizes={posterSizes}
            alt=""
            decoding="async"
            loading={posterPriority ? 'eager' : 'lazy'}
            fetchPriority={posterPriority ? 'high' : 'auto'}
            style={{ objectFit: fit, objectPosition: `${(focus ? focus.get() : focusX) * 100}% 50%` }}
          />
        </picture>
      )}
      {!reduce && <canvas ref={canvasRef} className="seq__canvas" />}
    </div>
  );
}
