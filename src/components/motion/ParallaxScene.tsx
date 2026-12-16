import { useReducedMotion } from '../motion/useReducedMotion';
import { type RefObject, useEffect } from 'react';
import {
  type MotionValue,
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';

type Layer = { name: string; depth: number; float?: boolean };

/**
 * One Nano Banana 3 photograph, split by `gflow image layers` into room, desk and floating
 * paper. Each plane moves at its own depth with scroll and pointer.
 */
const LAYERS: Layer[] = [
  { name: 'room', depth: 0.12 },
  { name: 'desk', depth: 0.45 },
  { name: 'papers', depth: 1, float: true },
];

const SCROLL_TRAVEL = 220; // px the nearest plane rises as the section scrolls in
const POINTER_X = 18;
const POINTER_Y = 10;

function Plane({
  layer,
  src,
  progress,
  px,
  py,
  reduce,
}: {
  layer: Layer;
  src: string;
  progress: MotionValue<number>;
  px: MotionValue<number>;
  py: MotionValue<number>;
  reduce: boolean;
}) {
  const y = useTransform(
    [progress, py] as MotionValue<number>[],
    ([p, q]: number[]) => (1 - p) * SCROLL_TRAVEL * layer.depth + q * POINTER_Y * layer.depth
  );
  const scale = useTransform(progress, [0, 1], [1.055 + layer.depth * .06, 1]);
  const x = useTransform(px, (v) => v * POINTER_X * layer.depth);
  return (
    <motion.div className="scene__plane" style={reduce ? undefined : { x, y, scale }}>
      <picture>
        <source media="(max-width: 767px)" srcSet={`${src}/${layer.name}-m.webp`} />
        <img
          className={`scene__img${layer.float && !reduce ? ' scene__img--float' : ''}`}
          src={`${src}/${layer.name}.webp`}
          alt=""
          loading="lazy"
          decoding="async"
        />
      </picture>
    </motion.div>
  );
}

export function ParallaxScene({
  targetRef,
  src = '/media/contact',
}: {
  targetRef: RefObject<HTMLElement | null>;
  src?: string;
}) {
  const reduce = !!useReducedMotion();
  const { scrollYProgress } = useScroll({ target: targetRef, offset: ['start end', 'end end'] });
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const px = useSpring(rawX, { stiffness: 50, damping: 18, mass: 0.8 });
  const py = useSpring(rawY, { stiffness: 50, damping: 18, mass: 0.8 });

  useEffect(() => {
    if (reduce) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      rawX.set((e.clientX / window.innerWidth) * 2 - 1);
      rawY.set((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [reduce, rawX, rawY]);

  return (
    <div className="scene" aria-hidden="true">
      {LAYERS.map((layer) => (
        <Plane
          key={layer.name}
          layer={layer}
          src={src}
          progress={scrollYProgress}
          px={px}
          py={py}
          reduce={reduce}
        />
      ))}
      <div className="scene__shade" />
    </div>
  );
}
