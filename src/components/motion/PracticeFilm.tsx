import { useEffect, useRef, useState } from 'react';
import {
  type MotionValue,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';
import { SequenceCanvas } from './SequenceCanvas';
import { loadManifest, type SequenceManifest } from './sequence';

export type Chapter = { title: string; desc: string };

/** Scroll progress where each chapter rests. The film plays between rests. */
const RESTS: [number, number][] = [
  [0, 0.1],
  [0.3, 0.4],
  [0.6, 0.7],
  [0.9, 1],
];
const FADE = 0.06;
/** Where a phone's narrow crop looks during each chapter (0 = left, 1 = right). */
const PHONE_FOCUS = [0, 0.8, 0.5, 0.67];
/** Crop of each still under reduced motion, which shows stills instead of the film. */
const STILL_POSITION = ['62% 50%', '80% 50%', '72% 50%', '76% 50%'];
const DESKTOP_FOCUS = [0.72, 0.72, 0.72, 0.72];

function ease(t: number) {
  const s = t * t * (3 - 2 * t);
  return 0.5 * t + 0.5 * s;
}

/** Piecewise map: hold `values[i]` through rest i, move to `values[i + 1]` between rests. */
function through(p: number, values: number[]) {
  for (let i = 0; i < RESTS.length; i++) {
    const [a, b] = RESTS[i];
    if (p <= b) {
      if (p >= a || i === 0) return values[i];
      const prevEnd = RESTS[i - 1][1];
      return values[i - 1] + (values[i] - values[i - 1]) * ease((p - prevEnd) / (a - prevEnd));
    }
  }
  return values[values.length - 1];
}

function chapterAt(p: number) {
  for (let i = RESTS.length - 1; i >= 0; i--) {
    const prevEnd = i > 0 ? RESTS[i - 1][1] : 0;
    if (p >= (prevEnd + RESTS[i][0]) / 2) return i;
  }
  return 0;
}

function ChapterCopy({
  chapter,
  index,
  total,
  progress,
  reduce,
  isActive,
}: {
  chapter: Chapter;
  index: number;
  total: number;
  progress: MotionValue<number>;
  reduce: boolean;
  isActive: boolean;
}) {
  const [a, b] = RESTS[index];
  const first = index === 0;
  const last = index === total - 1;
  const opacity = useTransform(
    progress,
    [a - FADE - 0.02, a - 0.02, b + 0.02, b + FADE + 0.02],
    [first ? 1 : 0, 1, 1, last ? 1 : 0]
  );
  const y = useTransform(
    progress,
    [a - FADE - 0.02, a - 0.02, b + 0.02, b + FADE + 0.02],
    [first ? 0 : 28, 0, 0, last ? 0 : -28]
  );
  return (
    <motion.article
      className="film__chapter"
      style={reduce ? { opacity: isActive ? 1 : 0 } : { opacity, y }}
    >
      <div className="film__index">
        0{index + 1} / 0{total}
      </div>
      <h3 className="film__title">{chapter.title}</h3>
      <p className="film__desc">{chapter.desc}</p>
    </motion.article>
  );
}

function RailFill({ index, progress }: { index: number; progress: MotionValue<number> }) {
  const start = index === 0 ? 0 : (RESTS[index - 1][1] + RESTS[index][0]) / 2;
  const end = index === RESTS.length - 1 ? 1 : (RESTS[index][1] + RESTS[index + 1][0]) / 2;
  const scaleX = useTransform(progress, [start, end], [0, 1]);
  return <motion.span className="film__rail-fill" style={{ scaleX }} />;
}

/**
 * The four disciplines as one pinned film: Blender and Nano Banana stills joined by Omni
 * transitions, scrubbed by scroll. The copy is real text; the film is decoration.
 */
export function PracticeFilm({ chapters, src = '/media/practice' }: { chapters: Chapter[]; src?: string }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const reduce = !!useReducedMotion();
  const [manifest, setManifest] = useState<SequenceManifest | null>(null);
  const [active, setActive] = useState(0);
  const [phone, setPhone] = useState(false);
  const keyframes = useRef<number[]>([0, 0, 0, 0]);
  const { scrollYProgress } = useScroll({ target: trackRef, offset: ['start start', 'end end'] });

  useEffect(() => {
    let live = true;
    loadManifest(src)
      .then((m) => {
        if (!live) return;
        keyframes.current = m.keyframes ?? [0, 0, 0, 0];
        setManifest(m);
      })
      .catch((err) => console.warn('[film]', err));
    const mq = window.matchMedia('(max-width: 767px)');
    const onMq = () => setPhone(mq.matches);
    onMq();
    mq.addEventListener('change', onMq);
    return () => {
      live = false;
      mq.removeEventListener('change', onMq);
    };
  }, [src]);

  const frame = useTransform(scrollYProgress, (p) => through(p, keyframes.current));
  const focus = useTransform(scrollYProgress, (p) => through(p, phone ? PHONE_FOCUS : DESKTOP_FOCUS));
  useMotionValueEvent(scrollYProgress, 'change', (p) => setActive(chapterAt(p)));

  const goTo = (i: number) => {
    const el = trackRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = el.offsetHeight - window.innerHeight;
    const [a, b] = RESTS[i];
    window.scrollTo({ top: top + span * ((a + b) / 2), behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <div ref={trackRef} className="film">
      <div className="film__stage">
        <div className="film__media">
          {reduce ? (
            chapters.map((c, i) => (
              <img
                key={c.title}
                className="film__still"
                src={`${src}/k${i + 1}.webp`}
                alt=""
                aria-hidden="true"
                loading="lazy"
                style={{ opacity: active === i ? 1 : 0, objectPosition: STILL_POSITION[i] }}
              />
            ))
          ) : (
            manifest && (
              <SequenceCanvas
                src={src}
                manifest={manifest}
                frame={frame}
                focus={focus}
                fit="cover"
                ease={0.16}
                poster={`${src}/poster.webp`}
                posterMobile={`${src}/poster-m.webp`}
              />
            )
          )}
        </div>
        <div className="film__shade" aria-hidden="true" />
        <div className="container film__content">
          <div className="film__copy">
            {chapters.map((c, i) => (
              <ChapterCopy
                key={c.title}
                chapter={c}
                index={i}
                total={chapters.length}
                progress={scrollYProgress}
                reduce={reduce}
                isActive={active === i}
              />
            ))}
          </div>
          <nav className="film__rail" aria-label="Disciplines">
            {chapters.map((c, i) => (
              <button
                key={c.title}
                type="button"
                className={`film__rail-item${active === i ? ' is-active' : ''}`}
                aria-current={active === i ? 'step' : undefined}
                aria-label={`0${i + 1} ${c.title}`}
                onClick={() => goTo(i)}
              >
                <span className="film__rail-track">
                  <RailFill index={i} progress={scrollYProgress} />
                </span>
                <span className="film__rail-label">
                  <span className="film__rail-num">0{i + 1}</span>
                  <span className="film__rail-name">{c.title}</span>
                </span>
              </button>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}
