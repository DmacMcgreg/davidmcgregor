import { type RefObject, useCallback, useEffect, useRef } from 'react';
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';
import { SequenceCanvas } from './SequenceCanvas';

const POSTER_FRAME = 6; // the poster is a high-quality render of turntable frame 6
const FRAMES_PER_SECOND = 3.6; // 72 frames: one turn every 20 seconds
const POINTER_FRAMES = 6; // ±30 degrees from the pointer
const SCROLL_FRAMES = 18; // a quarter turn as the hero scrolls away

/**
 * The brass agent-graph sculpture: a 72-frame Blender turntable. It holds on the poster until
 * enough frames are in, then turns slowly on its own, leans toward the pointer and turns further
 * as the visitor scrolls past the hero.
 */
export function HeroSculpture({ targetRef }: { targetRef: RefObject<HTMLElement | null> }) {
  const reduce = useReducedMotion();
  const frame = useMotionValue(POSTER_FRAME);
  const pointer = useRef(0);
  const visible = useRef(true);
  const startedAt = useRef<number | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: targetRef, offset: ['start start', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['0%', '-22%']);
  const opacity = useTransform(scrollYProgress, [0, 0.75, 1], [1, 0.9, 0.2]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') pointer.current = (e.clientX / window.innerWidth) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    const el = wrapRef.current;
    const io = el
      ? new IntersectionObserver(([entry]) => {
          visible.current = entry.isIntersecting;
        })
      : null;
    if (el) io?.observe(el);
    return () => {
      window.removeEventListener('pointermove', onMove);
      io?.disconnect();
    };
  }, []);

  const onReady = useCallback(() => {
    startedAt.current = performance.now();
  }, []);

  useAnimationFrame(() => {
    if (reduce || !visible.current || startedAt.current === null) return;
    const spin = ((performance.now() - startedAt.current) / 1000) * FRAMES_PER_SECOND;
    frame.set(
      POSTER_FRAME + spin + pointer.current * POINTER_FRAMES + scrollYProgress.get() * SCROLL_FRAMES
    );
  });

  return (
    <motion.div ref={wrapRef} className="hero__sculpture" style={reduce ? undefined : { y, opacity }}>
      <SequenceCanvas
        src="/media/sculpture"
        frame={frame}
        fit="contain"
        ease={0.12}
        poster="/media/sculpture/poster.webp"
        posterSmall="/media/sculpture/poster-small.webp"
        posterSizes="(max-width: 767px) 82vw, 46vw"
        posterPriority
        rootMargin="0px"
        defer
        onReady={onReady}
      />
    </motion.div>
  );
}
