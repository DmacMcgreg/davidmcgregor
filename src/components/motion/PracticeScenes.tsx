import { useReducedMotion } from '../motion/useReducedMotion';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { scrollToY } from './smoothScroll';
import {
  type MotionStyle,
  type MotionValue,
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from 'framer-motion';

export type Chapter = { title: string; desc: string };

/** Scroll progress where each chapter rests. The screens change between rests. */
const RESTS: [number, number][] = [
  [0, 0.1],
  [0.3, 0.4],
  [0.6, 0.7],
  [0.9, 1],
];
const LAST = RESTS.length - 1;
const FADE = 0.085;

/**
 * One project per chapter, redrawn from its screenshot in the Selected Work carousel.
 * `w` and `h` are the window's size for that screen, in units of the 72 x 54 slot it sits in.
 */
const SCREENS = [
  { slug: 'ai-prd-agent', name: 'AI PRD Agent', w: 72, h: 50 },
  { slug: 'ai-typo-analysis-tool', name: 'AI Typo Analysis Tool', w: 58, h: 54 },
  { slug: 'component-library-docs', name: 'Component Library Docs', w: 72, h: 46 },
  { slug: 'data-visualization-platform', name: 'Data Visualization Platform', w: 66, h: 52 },
] as const;
const SLOT_H = 54;

/**
 * A transition between two rests, as fractions of its length: the old screen fades out,
 * the window takes its next shape, the new screen fades in and starts to build.
 * The build then finishes a little way into the rest.
 */
const OUT: Span = [0.29, 0.61];
const RESHAPE: Span = [0.18, 0.82];
const IN: Span = [0.40, 0.69];
const BUILD_FROM = 0.19;
const BUILD_INTO_REST = 0.3;

type Span = [number, number];

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const seg = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);

function chapterAt(p: number) {
  for (let i = LAST; i >= 0; i--) {
    const prevEnd = i > 0 ? RESTS[i - 1][1] : 0;
    if (p >= (prevEnd + RESTS[i][0]) / 2) return i;
  }
  return 0;
}

/** How far through the transition into chapter i (1 once i rests). */
const arriving = (p: number, i: number) => (i === 0 ? 1 : seg(p, RESTS[i - 1][1], RESTS[i][0]));
/** How far through the transition out of chapter i. */
const leaving = (p: number, i: number) => (i === LAST ? 0 : seg(p, RESTS[i][1], RESTS[i + 1][0]));

const shownAt = (p: number, i: number) =>
  seg(arriving(p, i), IN[0], IN[1]) * (1 - seg(leaving(p, i), OUT[0], OUT[1]));

/** Build progress of chapter i's screen. The first one builds as the stage scrolls into view. */
function builtAt(p: number, enter: number, i: number) {
  if (i === 0) return 0.9 * seg(enter, 0.42, 1) + 0.1 * seg(p, 0, 0.02);
  const [a, b] = RESTS[i];
  const prevEnd = RESTS[i - 1][1];
  return seg(p, prevEnd + (a - prevEnd) * BUILD_FROM, a + (b - a) * BUILD_INTO_REST);
}

/** The chapter whose screen is fully built and resting, or -1 while anything is moving. */
function settledAt(p: number, enter: number) {
  if (enter < 0.995) return -1;
  for (let i = 0; i <= LAST; i++) {
    const [a, b] = RESTS[i];
    const from = i === 0 ? 0.02 : a + (b - a) * BUILD_INTO_REST;
    if (p >= from && p <= b + 0.004) return i;
  }
  return -1;
}

function sizeAt(p: number, key: 'w' | 'h') {
  for (let i = 0; i <= LAST; i++) {
    if (p <= RESTS[i][1] || i === LAST) {
      if (i === 0 || p >= RESTS[i][0]) return SCREENS[i][key];
      const t = smooth(seg(arriving(p, i), RESHAPE[0], RESHAPE[1]));
      return SCREENS[i - 1][key] + (SCREENS[i][key] - SCREENS[i - 1][key]) * t;
    }
  }
  return SCREENS[LAST][key];
}

/* ---------- parts shared by the four screens ---------- */

/** When a part builds in: `from` and `len` are fractions of its screen's build. */
const at = (from: number, len = 0.12) => ({ '--f': from, '--l': len }) as CSSProperties;
const wide = (width: string | number, extra?: CSSProperties): CSSProperties => ({
  width: typeof width === 'number' ? `${width}em` : width,
  ...extra,
});

/** Scroll-driven numbers handed to CSS as custom properties. */
const vars = (values: Record<`--${string}`, MotionValue<number>>, style: MotionStyle = {}): MotionStyle => ({
  ...style,
  ...values,
});

type Tone = 'soft' | 'ink' | 'gold' | 'blue';
function Bar({
  w,
  tone = 'soft',
  className = '',
  style,
}: {
  w: string | number;
  tone?: Tone;
  className?: string;
  style?: CSSProperties;
}) {
  return <i className={`pv-bar pv-bar--${tone}${className ? ` ${className}` : ''}`} style={wide(w, style)} />;
}

const Arrow = ({ className }: { className: string }) => (
  <svg className={className} viewBox="0 0 16 16" focusable="false">
    <path d="M3 8h9.5M8.5 4l4 4-4 4" />
  </svg>
);

/* ---------- 01: AI PRD Agent, a chat where agents answer a brief ---------- */

const MESSAGES = [
  [92, 64],
  [84, 70],
  [78, 90, 46],
  [90, 58],
  [86, 72],
];

function ChatScreen() {
  return (
    <div className="pv pv-chat">
      <header className="pv-head pv-s" style={at(0)}>
        <span className="pv-title">PRD Agent</span>
        <Bar w={25} />
      </header>
      <div className="pv-chat__body">
        <aside className="pv-panel pv-chat__side pv-s" style={at(0.05)}>
          <i className="pv-chat__thumb" />
          <span className="pv-row is-on">
            <Bar w="68%" tone="gold" />
          </span>
          <span className="pv-row">
            <Bar w="52%" />
          </span>
          <span className="pv-row">
            <Bar w="62%" />
          </span>
        </aside>
        <div className="pv-chat__feed">
          {MESSAGES.map((lines, i) => (
            <div key={i} className="pv-panel pv-msg pv-s" style={at(0.46 + i * 0.075, 0.13)}>
              <i className="pv-dot pv-dot--blue" />
              <span className="pv-lines">
                {lines.map((w, k) => (
                  <Bar key={k} w={`${w}%`} tone={k === 0 ? 'ink' : 'soft'} />
                ))}
              </span>
            </div>
          ))}
          <div className="pv-panel pv-msg pv-msg--typing pv-s" style={at(0.46 + MESSAGES.length * 0.075, 0.13)}>
            <i className="pv-dot pv-dot--gold" />
            <span className="pv-typing">
              <i />
              <i />
              <i />
            </span>
          </div>
        </div>
      </div>
      <div className="pv-chat__chips pv-s" style={at(0.1)}>
        {[13, 11, 15].map((w, i) => (
          <span key={i} className="pv-chip">
            <Bar w={w} />
          </span>
        ))}
      </div>
      <div className="pv-panel pv-chat__input pv-s" style={at(0.14)}>
        <span className="pv-typed" style={{ ...at(0.22, 0.2), '--tw': '27em' } as CSSProperties}>
          <Bar w={27} tone="ink" className="pv-typed__text" />
          <i className="pv-caret" />
        </span>
        <span className="pv-send">
          <i className="pv-lit" style={at(0.41, 0.05)} />
          <Arrow className="pv-send__arrow" />
        </span>
      </div>
    </div>
  );
}

/* ---------- 02: AI Typo Analysis Tool, a reply with its misspelt words marked ---------- */

/** Word widths per line of the reply; a negative width is a detected word. */
const REPLY = [
  [5, 3, 7, -5, 4, 8, 3],
  [6, -4, 3, 9, 5, -6],
  [4, 7, 3, 6],
];
const HIT_ORDER = REPLY.flat()
  .map((w, i) => (w < 0 ? i : -1))
  .filter((i) => i >= 0);
const FIXES = [
  [5, 6],
  [4, 5.5],
  [6, 6.5],
];

function TypoScreen() {
  return (
    <div className="pv pv-typo">
      <header className="pv-head pv-s" style={at(0)}>
        <span className="pv-title">Text Analysis Visualizer</span>
      </header>
      <div className="pv-typo__tools pv-s" style={at(0.05)}>
        <span className="pv-btn">
          <i className="pv-btn__icon" />
          <span className="pv-label">Upload image</span>
        </span>
        <span className="pv-btn pv-btn--gold">
          <span className="pv-label">Analyze</span>
        </span>
      </div>
      <div className="pv-panel pv-typo__doc pv-s" style={at(0.1)}>
        <span className="pv-bubble">
          <Bar w="100%" tone="ink" className="pv-wipe" style={at(0.18, 0.1)} />
          <Bar w="58%" tone="ink" className="pv-wipe" style={at(0.27, 0.07)} />
        </span>
        <div className="pv-typo__reply">
          <i className="pv-dot pv-dot--blue pv-pop" style={at(0.34, 0.06)} />
          <div className="pv-typo__lines">
            {REPLY.map((words, r) => {
              const before = REPLY.slice(0, r).flat().length;
              return (
                <span key={r} className="pv-words pv-wipe" style={at(0.38 + r * 0.07, 0.1)}>
                  {words.map((w, k) => {
                    if (w > 0) return <Bar key={k} w={w} tone="ink" />;
                    const n = HIT_ORDER.indexOf(before + k);
                    return (
                      <i key={k} className="pv-bar pv-bar--ink pv-hit" style={wide(-w)}>
                        <i className="pv-lit" style={{ ...at(0.6 + n * 0.05, 0.06), '--k': n } as CSSProperties} />
                      </i>
                    );
                  })}
                </span>
              );
            })}
          </div>
        </div>
      </div>
      <div className="pv-panel pv-typo__found pv-s" style={at(0.74)}>
        <span className="pv-label">Detected typos</span>
        {FIXES.map(([from, to], i) => (
          <span key={i} className="pv-fix pv-s" style={at(0.8 + i * 0.055, 0.1)}>
            <Bar w={from} tone="gold" />
            <Arrow className="pv-fix__arrow" />
            <Bar w={to} tone="blue" />
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------- 03: Component Library Docs, a docs page with props and a code sample ---------- */

/** Sidebar rows: a width in percent, or 0 for a group heading. */
const SIDEBAR = [0, 58, 44, 66, 50, 0, 62, 40, 54];
const PROPS = [
  [5, 24],
  [7, 19],
  [9, 22],
];
/** Code lines: indent, then [width, tone] tokens. */
const CODE: [number, [number, Tone][]][] = [
  [0, [[9, 'blue']]],
  [2, [[5, 'gold'], [3, 'ink'], [10, 'soft']]],
  [4, [[6, 'ink'], [8, 'blue'], [12, 'soft']]],
  [4, [[6, 'ink'], [6, 'blue'], [15, 'soft']]],
  [2, [[7, 'gold'], [5, 'ink']]],
];

function DocsScreen() {
  return (
    <div className="pv pv-docs">
      <aside className="pv-docs__side">
        <i className="pv-field pv-s" style={at(0)} />
        {SIDEBAR.map((w, i) =>
          w === 0 ? (
            <Bar key={i} w={5} className="pv-docs__group pv-s" style={at(0.02 + i * 0.018, 0.1)} />
          ) : (
            <span key={i} className={`pv-row pv-s${i === 2 ? ' is-on' : ''}`} style={at(0.02 + i * 0.018, 0.1)}>
              <Bar w={`${w}%`} tone={i === 2 ? 'gold' : 'soft'} />
            </span>
          )
        )}
      </aside>
      <div className="pv-docs__main">
        <header className="pv-head pv-s" style={at(0.2)}>
          <span className="pv-title">Accordion Component</span>
          <Bar w="100%" />
          <Bar w="56%" />
        </header>
        <div className="pv-docs__block">
          <span className="pv-label pv-s" style={at(0.32)}>
            Props
          </span>
          {PROPS.map(([name, text], i) => (
            <span key={i} className="pv-prop pv-s" style={at(0.36 + i * 0.05)}>
              <i className="pv-bullet" />
              <Bar w={name} tone="ink" />
              <Bar w={text} />
            </span>
          ))}
        </div>
        <div className="pv-docs__block pv-docs__block--grow">
          <span className="pv-label pv-s" style={at(0.54)}>
            Usage
          </span>
          <div className="pv-panel pv-code pv-s" style={at(0.58)}>
            {CODE.map(([indent, tokens], i) => (
              <span
                key={i}
                className="pv-code__line pv-wipe"
                style={{ ...at(0.64 + i * 0.06, 0.08), paddingLeft: `${indent * 1.2}em` }}
              >
                {tokens.map(([w, tone], k) => (
                  <Bar key={k} w={w} tone={tone} />
                ))}
                {i === CODE.length - 1 && <i className="pv-caret" />}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- 04: Data Visualization Platform, a chart drawn from a data file ---------- */

const POINTS: [number, number][] = [
  [5, 76],
  [20, 72],
  [36, 48],
  [52, 54],
  [68, 34],
  [82, 30],
  [95, 16],
];
const LINE_FROM = 0.46;
const LINE_LEN = 0.4;

function ChartScreen() {
  return (
    <div className="pv pv-viz">
      <aside className="pv-viz__nav">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={`pv-nav pv-s${i === 2 ? ' is-on' : ''}`} style={at(i * 0.025, 0.1)}>
            <i className="pv-nav__icon" />
            <Bar w="2.6em" tone={i === 2 ? 'gold' : 'soft'} />
          </span>
        ))}
      </aside>
      <div className="pv-viz__main">
        <header className="pv-head pv-s" style={at(0.1)}>
          <Bar w="64%" tone="ink" className="pv-bar--thick" />
          <Bar w="38%" tone="ink" className="pv-bar--thick" />
        </header>
        <div className="pv-panel pv-viz__chart pv-s" style={at(0.18)}>
          <div className="pv-plot">
            <i className="pv-band pv-band--a pv-fade" style={at(0.28, 0.08)} />
            <i className="pv-band pv-band--b pv-fade" style={at(0.33, 0.08)} />
            <i className="pv-band pv-band--c pv-fade" style={at(0.38, 0.08)} />
            <i className="pv-plot__grid" style={{ top: '33.3%' }} />
            <i className="pv-plot__grid" style={{ top: '66.6%' }} />
            <svg
              className="pv-plot__line pv-wipe"
              style={at(LINE_FROM, LINE_LEN)}
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              focusable="false"
            >
              <polyline points={POINTS.map(([x, y]) => `${x},${y}`).join(' ')} />
            </svg>
            {POINTS.map(([x, y], i) => (
              <i
                key={i}
                className={`pv-point pv-pop${i === POINTS.length - 1 ? ' pv-point--last' : ''}`}
                style={{ ...at(LINE_FROM + (LINE_LEN * x) / 100 - 0.015, 0.05), left: `${x}%`, top: `${y}%` }}
              />
            ))}
          </div>
          <div className="pv-plot__ticks">
            {[0, 1, 2, 3, 4].map((i) => (
              <Bar key={i} w={3.4} />
            ))}
          </div>
        </div>
        <div className="pv-viz__legend pv-s" style={at(0.88)}>
          {(['blue', 'soft', 'gold'] as const).map((tone, i) => (
            <span key={tone} className="pv-chip">
              <i className={`pv-key pv-key--${tone}`} />
              <Bar w={[6, 5, 7][i]} />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

const DRAWINGS = [ChatScreen, TypoScreen, DocsScreen, ChartScreen];

/* ---------- the window that holds them ---------- */

type Film = { progress: MotionValue<number>; enter: MotionValue<number> };

function Screen({ index, film, live, children }: { index: number; film: Film; live: boolean; children: ReactNode }) {
  const { progress, enter } = film;
  const opacity = useTransform(progress, (p) => shownAt(p, index));
  const x = useTransform(progress, (p) =>
    (1 - smooth(arriving(p, index)) - smooth(leaving(p, index))) * 32 + '%'
  );
  const visibility = useTransform(opacity, (o) => (o < 0.004 ? 'hidden' : 'visible'));
  const built = useTransform<number, number>([progress, enter], ([p, e]) => builtAt(p, e, index));
  return (
    <motion.div
      className={`film__screen${live ? ' is-live' : ''}`}
      style={vars({ '--b': built }, { opacity, visibility, x })}
    >
      {children}
    </motion.div>
  );
}

function Caption({ index, film, isActive }: { index: number; film: Film; isActive: boolean }) {
  const opacity = useTransform(film.progress, (p) => shownAt(p, index));
  const { slug, name } = SCREENS[index];
  return (
    <motion.p
      className="film__caption"
      style={{ opacity, pointerEvents: isActive ? 'auto' : 'none' }}
      aria-hidden={!isActive}
    >
      <Link to={`/projects/${slug}`} tabIndex={isActive ? 0 : -1}>
        From the project · <span className="film__caption-name">{name}</span> <span aria-hidden="true">→</span>
      </Link>
    </motion.p>
  );
}

function Window({ film, active, live, reduce }: { film: Film; active: number; live: number; reduce: boolean }) {
  const { progress, enter } = film;
  // Recede at each handoff, then face the reader squarely during the rests.
  const turn = useTransform(progress, (p) => {
    for (let i = 1; i <= LAST; i++) {
      const t = arriving(p, i);
      if (t > 0 && t < 1) return Math.sin(Math.PI * t) ** 2;
    }
    return 0;
  });
  const rotateY = useTransform(turn, [0, 1], [0, -13]);
  const scale = useTransform(turn, [0, 1], [1, 0.92]);
  const w = useTransform(progress, (p) => sizeAt(p, 'w'));
  const h = useTransform(progress, (p) => sizeAt(p, 'h'));
  // The caption follows the window's bottom edge as it changes height.
  const lift = useTransform(h, (v) => (SLOT_H - v) / 2);
  const opacity = useTransform(enter, (e) => (reduce ? 1 : seg(e, 0.2, 0.62)));
  const y = useTransform(enter, (e) => (reduce ? 0 : (1 - smooth(seg(e, 0.2, 0.8))) * 36));

  return (
    <motion.div className="film__rig" style={{ opacity, y }}>
      <div className="film__slot" aria-hidden="true">
        <motion.div className="film__window" style={vars({ '--w': w, '--h': h }, { rotateY, scale, transformPerspective: 1100 })}>
          <div className="film__chrome">
            <i />
            <i />
            <i />
            <b />
          </div>
          {DRAWINGS.map((Drawing, i) => (
            <Screen key={i} index={i} film={film} live={live === i}>
              <Drawing />
            </Screen>
          ))}
        </motion.div>
      </div>
      <motion.div className="film__captions" style={vars({ '--lift': lift })}>
        {SCREENS.map((s, i) => (
          <Caption key={s.slug} index={i} film={film} isActive={active === i} />
        ))}
      </motion.div>
    </motion.div>
  );
}

/* ---------- copy and rail ---------- */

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
  // Slide the lines through a shared mask so there is no empty midpoint.
  const from = index === 0 ? 0 : RESTS[index - 1][1] + 0.1;
  const to = index === total - 1 ? 1 : RESTS[index][1] + 0.1;
  const y = useTransform(progress, (p) => {
    const enter = index === 0 ? 1 : smooth(seg(p, from - FADE, from + FADE));
    const leave = index === total - 1 ? 0 : smooth(seg(p, to - FADE, to + FADE));
    return (1 - enter - leave) * 100 + '%';
  });
  return (
    <motion.article
      className="film__chapter"
      aria-hidden={!isActive}
      style={reduce ? { opacity: isActive ? 1 : 0 } : { y }}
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
  const end = index === LAST ? 1 : (RESTS[index][1] + RESTS[index + 1][0]) / 2;
  const scaleX = useTransform(progress, [start, end], [0, 1]);
  return <motion.span className="film__rail-fill" style={{ scaleX }} />;
}

/**
 * The four disciplines as one pinned stage. Beside each chapter's copy, one app window shows
 * a project from the Selected Work carousel, redrawn flat from its screenshot: the screen
 * builds as its chapter arrives, and between chapters the window changes shape while the
 * screens crossfade. The copy and the captions are real text; the screens are decoration.
 */
export function PracticeScenes({ chapters }: { chapters: Chapter[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const reduce = !!useReducedMotion();
  const [active, setActive] = useState(0);
  const [settled, setSettled] = useState(-1);
  const [inView, setInView] = useState(false);
  const { scrollYProgress } = useScroll({ target: trackRef, offset: ['start start', 'end end'] });
  const { scrollYProgress: entering } = useScroll({ target: trackRef, offset: ['start end', 'start start'] });

  // Under reduced motion nothing is scrubbed: each screen shows complete and they switch at once.
  const progress = useTransform(scrollYProgress, (p) => {
    if (!reduce) return p;
    const [a, b] = RESTS[chapterAt(p)];
    return (a + b) / 2;
  });
  const enter = useTransform(entering, (v) => (reduce ? 1 : v));
  const [film] = useState<Film>(() => ({ progress, enter }));

  useMotionValueEvent(scrollYProgress, 'change', (p) => {
    setActive(chapterAt(p));
    setSettled(settledAt(p, entering.get()));
  });
  useMotionValueEvent(entering, 'change', (e) => setSettled(settledAt(scrollYProgress.get(), e)));

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const goTo = (i: number) => {
    const el = trackRef.current;
    const stage = stageRef.current;
    if (!el || !stage) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = el.offsetHeight - stage.offsetHeight;
    const [a, b] = RESTS[i];
    scrollToY(top + span * ((a + b) / 2), !reduce);
  };

  return (
    <div ref={trackRef} className="film">
      <div ref={stageRef} className="film__stage">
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
          <div className="film__art">
            <Window film={film} active={active} live={inView && !reduce ? settled : -1} reduce={reduce} />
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
