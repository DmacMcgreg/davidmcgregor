import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  type MotionValue,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';

export type Chapter = { title: string; desc: string };

/** Scroll progress where each chapter rests. The drawings change between rests. */
const RESTS: [number, number][] = [
  [0, 0.1],
  [0.3, 0.4],
  [0.6, 0.7],
  [0.9, 1],
];
const LAST = RESTS.length - 1;
const FADE = 0.06;

/** Every drawing shares this 600 x 520 plate and its 20-unit grid. */
const VB_W = 600;
const VB_H = 520;

/**
 * A transition between two rests, as fractions of its length: the old drawing undraws,
 * the shared frames move to their next shape, then the new drawing draws in.
 */
const OUT_UNTIL = 0.32;
const MORPH: Span = [0.18, 0.66];
const DRAW_FROM = 0.44;

type Span = [number, number];
type Pt = [number, number];
type Quad = [Pt, Pt, Pt, Pt];
type Tone = 'gold' | 'blue' | 'paper' | 'faint';

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const seg = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const n = (v: number) => Math.round(v * 100) / 100;

function chapterAt(p: number) {
  for (let i = LAST; i >= 0; i--) {
    const prevEnd = i > 0 ? RESTS[i - 1][1] : 0;
    if (p >= (prevEnd + RESTS[i][0]) / 2) return i;
  }
  return 0;
}

/** Position along the series, 0 to 3: whole numbers at rests, eased in between. */
function seriesAt(p: number, lag = 0) {
  for (let i = 0; i <= LAST; i++) {
    const [a, b] = RESTS[i];
    if (p <= b) {
      if (i === 0 || p >= a) return i;
      const u = seg(p, RESTS[i - 1][1], a);
      return i - 1 + smooth(seg(u, MORPH[0] + lag, MORPH[1] + lag));
    }
  }
  return LAST;
}

function drawAt(p: number, i: number) {
  if (i === 0) return 1;
  return seg(seg(p, RESTS[i - 1][1], RESTS[i][0]), DRAW_FROM, 1);
}

function outAt(p: number, i: number) {
  if (i === LAST) return 0;
  return seg(seg(p, RESTS[i][1], RESTS[i + 1][0]), 0, OUT_UNTIL);
}

/* ---------- path helpers ---------- */

const rect = (x: number, y: number, w: number, h: number): Quad => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
const box = (x: number, y: number, w: number, h: number) => `M${x},${y}h${w}v${h}h${-w}Z`;
const hLine = (x1: number, y: number, x2: number) => `M${x1},${y}H${x2}`;
const vLine = (x: number, y1: number, y2: number) => `M${x},${y1}V${y2}`;
const ring = (cx: number, cy: number, r: number) =>
  `M${cx - r},${cy}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0`;
const diamond = (cx: number, cy: number, r: number) =>
  `M${cx},${cy - r}L${cx + r},${cy}L${cx},${cy + r}L${cx - r},${cy}Z`;
/** A smooth edge that leaves and arrives horizontally. */
const flow = (x1: number, y1: number, x2: number, y2: number) => {
  const mx = (x1 + x2) / 2;
  return `M${x1},${y1}C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
};
const poly = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join('');

function quadPath(shapes: Quad[], m: number) {
  const i = Math.min(Math.floor(m), shapes.length - 2);
  const t = m - i;
  const a = shapes[i];
  const b = shapes[i + 1];
  const pt = (k: number) => `${n(a[k][0] + (b[k][0] - a[k][0]) * t)},${n(a[k][1] + (b[k][1] - a[k][1]) * t)}`;
  return `M${pt(0)}L${pt(1)}L${pt(2)}L${pt(3)}Z`;
}

/* ---------- geometry: the five frames that carry through all four drawings ---------- */

const CY = 250;
const WORKER_Y = [126, 250, 374];
const NODE_W = 84;
const NODE_H = 40;
const PLAN_X = 96;
const WORKER_X = 250;
const RESULT_X = 464;

/** Context cards: an exploded axonometric stack. */
const CARD_R: Pt = [128, -30];
const CARD_D: Pt = [50, 32];
const CARD_O: Pt[] = [0, 1, 2, 3].map((i) => [40, 146 + 70 * i]);
const cardPt = (i: number, r: number, d: number): Pt => [
  n(CARD_O[i][0] + CARD_R[0] * r + CARD_D[0] * d),
  n(CARD_O[i][1] + CARD_R[1] * r + CARD_D[1] * d),
];
const card = (i: number): Quad => [cardPt(i, 0, 0), cardPt(i, 1, 0), cardPt(i, 1, 1), cardPt(i, 0, 1)];
const SLOT_Y = [172, 224, 276, 328];

/** Editor rows. */
const ROW_0 = 132;
const ROW_H = 19;
const rowY = (k: number) => ROW_0 + ROW_H * k;

/** Infrastructure boxes. */
const INFRA_X = [44, 180, 316, 452];
const INFRA_Y = 388;
const INFRA_W = 104;
const INFRA_H = 48;

/** One frame: result node, context window, editor window, eval panel. */
const FRAME: Quad[] = [
  rect(RESULT_X, CY - NODE_H / 2, NODE_W, NODE_H),
  rect(372, 100, 184, 300),
  rect(228, 84, 328, 340),
  rect(44, 60, 512, 276),
];
/** Four frames: planner and agents, context cards, spec sheet and diff hunks, infrastructure. */
const CARRY: Quad[][] = [
  [rect(PLAN_X, CY - NODE_H / 2, NODE_W, NODE_H), card(0), rect(44, 150, 120, 200), rect(INFRA_X[0], INFRA_Y, INFRA_W, INFRA_H)],
  [rect(WORKER_X, WORKER_Y[0] - NODE_H / 2, NODE_W, NODE_H), card(1), rect(288, 92, 84, 20), rect(INFRA_X[1], INFRA_Y, INFRA_W, INFRA_H)],
  [rect(WORKER_X, WORKER_Y[1] - NODE_H / 2, NODE_W, NODE_H), card(2), rect(270, rowY(4) - 7, 274, 14), rect(INFRA_X[2], INFRA_Y, INFRA_W, INFRA_H)],
  [rect(WORKER_X, WORKER_Y[2] - NODE_H / 2, NODE_W, NODE_H), card(3), rect(270, rowY(5) - 8, 274, 35), rect(INFRA_X[3], INFRA_Y, INFRA_W, INFRA_H)],
];
/** When each frame draws itself as the first drawing arrives. */
const CARRY_DRAW: Span[] = [
  [0.06, 0.24],
  [0.34, 0.52],
  [0.38, 0.56],
  [0.42, 0.6],
];
const FRAME_DRAW: Span = [0.68, 0.86];

/* ---------- shared state ---------- */

type FilmState = { progress: MotionValue<number>; draw0: MotionValue<number> };
const FilmCtx = createContext<FilmState | null>(null);
type SceneState = { draw: MotionValue<number>; out: MotionValue<number>; live: boolean };
const SceneCtx = createContext<SceneState | null>(null);

function useFilm() {
  const v = useContext(FilmCtx);
  if (!v) throw new Error('PracticeScenes: missing film context');
  return v;
}
function useScene() {
  const v = useContext(SceneCtx);
  if (!v) throw new Error('PracticeScenes: missing scene context');
  return v;
}

/** How much of a stroke is drawn: it draws inside `at`, and the last drawn leave first. */
function useLen([s, end]: Span) {
  const { draw, out } = useScene();
  const e = Math.min(end, 1);
  return useTransform<number, number>([draw, out], ([a, o]: number[]) => {
    const leave = (1 - e) * 0.5;
    return seg(a, s, e) * (1 - seg(o, leave, leave + 0.5));
  });
}

function useFade(at: number, span = 0.1) {
  const { draw, out } = useScene();
  return useTransform<number, number>([draw, out], ([a, o]: number[]) => seg(a, at, Math.min(1, at + span)) * (1 - seg(o, 0, 0.4)));
}

/* ---------- drawing primitives ---------- */

function Scene({ index, live, children }: { index: number; live: boolean; children: ReactNode }) {
  const { progress, draw0 } = useFilm();
  const later = useTransform(progress, (p) => drawAt(p, index));
  const out = useTransform(progress, (p) => outAt(p, index));
  const draw = index === 0 ? draw0 : later;
  const value = useMemo(() => ({ draw, out, live }), [draw, out, live]);
  return (
    <SceneCtx.Provider value={value}>
      <g>{children}</g>
    </SceneCtx.Provider>
  );
}

function Stroke({ d, at, tone = 'gold', thin = false }: { d: string; at: Span; tone?: Tone; thin?: boolean }) {
  const len = useLen(at);
  const opacity = useTransform(len, (v) => (v > 0.002 ? 1 : 0));
  return (
    <motion.path
      d={d}
      className={`film__ln film__ln--${tone}${thin ? ' film__ln--thin' : ''}`}
      style={{ pathLength: len, opacity }}
    />
  );
}

/** A dashed line that still draws itself: a solid stroke, drawn as a mask over the dashes. */
function Dashed({ d, at, tone = 'blue' }: { d: string; at: Span; tone?: Tone }) {
  const id = `film-m${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const len = useLen(at);
  const opacity = useTransform(len, (v) => (v > 0.002 ? 1 : 0));
  return (
    <>
      <mask id={id} maskUnits="userSpaceOnUse" x={0} y={0} width={VB_W} height={VB_H}>
        <motion.path d={d} className="film__mask" style={{ pathLength: len, opacity }} />
      </mask>
      <path d={d} className={`film__ln film__ln--${tone} film__ln--dashed`} mask={`url(#${id})`} />
    </>
  );
}

function Fade({ at, span, children }: { at: number; span?: number; children: ReactNode }) {
  const opacity = useFade(at, span);
  return <motion.g style={{ opacity }}>{children}</motion.g>;
}

function Txt({
  x,
  y,
  at,
  anchor = 'start',
  tone = 'paper',
  children,
}: {
  x: number;
  y: number;
  at: number;
  anchor?: 'start' | 'middle' | 'end';
  tone?: 'paper' | 'gold' | 'dim';
  children: string;
}) {
  const opacity = useFade(at, 0.14);
  return (
    <motion.text x={x} y={y} textAnchor={anchor} className={`film__txt film__txt--${tone}`} style={{ opacity }}>
      {children}
    </motion.text>
  );
}

function Node({ x, y, r = 2.4, glow = false, tone = 'gold' }: { x: number; y: number; r?: number; glow?: boolean; tone?: 'gold' | 'blue' }) {
  return (
    <>
      {glow && <circle cx={x} cy={y} r={r * 5} className="film__glow" />}
      <circle cx={x} cy={y} r={r} className={`film__node film__node--${tone}`} />
    </>
  );
}

/** Time-based life, shown only while its chapter rests and running only while it is on screen. */
function Life({ children }: { children: ReactNode }) {
  const { draw, out, live } = useScene();
  const opacity = useTransform<number, number>([draw, out], ([a, o]: number[]) => seg(a, 0.92, 1) * (1 - seg(o, 0, 0.14)));
  return (
    <motion.g className={live ? 'film__life is-live' : 'film__life'} style={{ opacity }}>
      {children}
    </motion.g>
  );
}

/** A dot that travels a path once per cycle. A `hop` crosses in the first third and then waits. */
function Pulse({
  d,
  dur = 3.2,
  delay = 0,
  tone = 'gold',
  hop = false,
}: {
  d: string;
  dur?: number;
  delay?: number;
  tone?: 'gold' | 'blue';
  hop?: boolean;
}) {
  const style = { '--dur': `${dur}s`, '--delay': `${delay}s` } as CSSProperties;
  return (
    <path
      d={d}
      pathLength={1}
      className={`film__pulse film__pulse--${tone}${hop ? ' film__pulse--hop' : ''}`}
      style={style}
    />
  );
}

/** A frame that lasts the whole series and changes shape from one drawing to the next. */
function Carry({ shapes, drawSpan, lag = 0, main = false }: { shapes: Quad[]; drawSpan: Span; lag?: number; main?: boolean }) {
  const { progress, draw0 } = useFilm();
  const d = useTransform(progress, (p) => quadPath(shapes, seriesAt(p, lag)));
  const len = useTransform(draw0, (v) => seg(v, drawSpan[0], drawSpan[1]));
  const opacity = useTransform(len, (v) => (v > 0.002 ? 1 : 0));
  const fillOpacity = useTransform(draw0, (v) => seg(v, drawSpan[1] - 0.04, drawSpan[1] + 0.08));
  return (
    <>
      <motion.path d={d} className={`film__fill${main ? ' film__fill--main' : ''}`} style={{ opacity: fillOpacity }} />
      <motion.path d={d} className="film__ln film__ln--gold" style={{ pathLength: len, opacity }} />
    </>
  );
}

/* ---------- 01: agent graph ---------- */

const PLAN_OUT = PLAN_X + NODE_W;
const WORKER_OUT = WORKER_X + NODE_W;
const TOOLS: { x: number; y: number; from: number }[] = [
  { x: 274, y: 66, from: WORKER_Y[0] - NODE_H / 2 },
  { x: 310, y: 66, from: WORKER_Y[0] - NODE_H / 2 },
  { x: 292, y: 190, from: WORKER_Y[1] - NODE_H / 2 },
  { x: 274, y: 434, from: WORKER_Y[2] + NODE_H / 2 },
  { x: 310, y: 434, from: WORKER_Y[2] + NODE_H / 2 },
];
const LOOP = `M506,${CY + NODE_H / 2}V456Q506,466 496,466H148Q138,466 138,456V${CY + NODE_H / 2}`;

function SceneAgents() {
  return (
    <>
      <Stroke d={hLine(49, CY, PLAN_X)} at={[0, 0.08]} />
      {WORKER_Y.map((y, i) => (
        <Stroke key={`o${y}`} d={flow(PLAN_OUT, CY, WORKER_X, y)} at={[0.22 + i * 0.03, 0.38 + i * 0.03]} />
      ))}
      {TOOLS.map((t, i) => {
        const up = t.y < t.from;
        return (
          <g key={`${t.x}-${t.y}`}>
            <Stroke d={vLine(t.x, t.from, t.y + (up ? 7 : -7))} at={[0.5 + i * 0.02, 0.58 + i * 0.02]} tone="blue" thin />
            <Stroke d={diamond(t.x, t.y, 7)} at={[0.56 + i * 0.02, 0.68 + i * 0.02]} tone="blue" />
          </g>
        );
      })}
      {WORKER_Y.map((y, i) => (
        <Stroke key={`i${y}`} d={flow(WORKER_OUT, y, RESULT_X, CY)} at={[0.54 + i * 0.03, 0.72 + i * 0.03]} />
      ))}
      <Stroke d={hLine(RESULT_X + NODE_W, CY, 570)} at={[0.84, 0.9]} />
      <Dashed d={LOOP} at={[0.8, 1]} />
      <Stroke d="M133,279L138,271.500L143,279" at={[0.96, 1]} tone="blue" />

      <Fade at={0}>
        <Node x={44} y={CY} r={3.2} glow />
      </Fade>
      <Fade at={0.22}>
        <Node x={PLAN_OUT} y={CY} glow />
      </Fade>
      <Fade at={0.4}>
        {WORKER_Y.map((y) => (
          <Node key={y} x={WORKER_X} y={y} r={2} />
        ))}
      </Fade>
      <Fade at={0.56}>
        {WORKER_Y.map((y) => (
          <Node key={y} x={WORKER_OUT} y={y} r={2} />
        ))}
      </Fade>
      <Fade at={0.76}>
        <Node x={RESULT_X} y={CY} glow />
      </Fade>
      <Stroke d={ring(575, CY, 4.5)} at={[0.9, 0.96]} />

      <Txt x={PLAN_X + NODE_W / 2} y={CY} at={0.2} anchor="middle">plan</Txt>
      {WORKER_Y.map((y, i) => (
        <Txt key={y} x={WORKER_X + NODE_W / 2} y={y} at={0.48 + i * 0.03} anchor="middle">agent</Txt>
      ))}
      <Txt x={328} y={66} at={0.7} tone="dim">tool</Txt>
      <Txt x={RESULT_X + NODE_W / 2} y={CY} at={0.84} anchor="middle">result</Txt>
      <Txt x={200} y={453} at={0.94} anchor="middle" tone="dim">loop</Txt>

      <Life>
        {WORKER_Y.map((y, i) => (
          <g key={y}>
            <Pulse d={flow(PLAN_OUT, CY, WORKER_X, y)} dur={4.2} delay={i * 0.4} hop />
            <Pulse d={flow(WORKER_OUT, y, RESULT_X, CY)} dur={4.2} delay={1.7 + i * 0.4} hop />
          </g>
        ))}
        <Pulse d={LOOP} dur={4.2} delay={3.1} tone="blue" hop />
      </Life>
    </>
  );
}

/* ---------- 02: context window ---------- */

const SLOT_NAMES = ['rules', 'prompt', 'hooks', 'system'];
const SLOT_FILL = [528, 506, 520, 496];
const CARD_LINES: [number, number][] = [
  [0.72, 0.5],
  [0.6, 0.44],
  [0.76, 0.56],
  [0.66, 0.4],
];
const WIN_X = 372;

function SceneContext() {
  return (
    <>
      <Dashed d={vLine(CARD_O[0][0], CARD_O[0][1], CARD_O[3][1])} at={[0.3, 0.52]} tone="faint" />
      <Dashed d={vLine(cardPt(0, 1, 1)[0], cardPt(0, 1, 1)[1], cardPt(3, 1, 1)[1])} at={[0.3, 0.52]} tone="faint" />
      {CARD_O.map((_, i) => {
        const [long, short] = CARD_LINES[i];
        return (
          <g key={i}>
            <Stroke d={poly([cardPt(i, 0.16, 0.32), cardPt(i, long, 0.32)])} at={[0.5 + i * 0.03, 0.62 + i * 0.03]} tone="paper" thin />
            <Stroke d={poly([cardPt(i, 0.16, 0.64), cardPt(i, short, 0.64)])} at={[0.54 + i * 0.03, 0.66 + i * 0.03]} tone="faint" thin />
          </g>
        );
      })}
      {SLOT_Y.map((y, i) => {
        const [sx, sy] = cardPt(i, 1, 1);
        return <Stroke key={y} d={flow(sx, sy, WIN_X, y)} at={[0.46 + i * 0.04, 0.72 + i * 0.04]} />;
      })}

      <Stroke d={hLine(WIN_X, 134, 556)} at={[0.4, 0.52]} tone="paper" thin />
      {SLOT_Y.map((y, i) => (
        <g key={y}>
          <Stroke d={hLine(WIN_X, y, 388)} at={[0.7 + i * 0.04, 0.74 + i * 0.04]} />
          <Stroke d={box(388, y - 17, 152, 34)} at={[0.6 + i * 0.04, 0.82 + i * 0.04]} tone="paper" thin />
          <Stroke d={hLine(478, y, SLOT_FILL[i])} at={[0.8 + i * 0.03, 0.9 + i * 0.03]} tone="faint" thin />
          <Txt x={399} y={y} at={0.76 + i * 0.03}>{SLOT_NAMES[i]}</Txt>
        </g>
      ))}
      <Stroke d={`${vLine(388, 367, 377)}${vLine(540, 367, 377)}${hLine(388, 372, 540)}`} at={[0.84, 0.94]} tone="faint" thin />
      <Stroke d={hLine(388, 372, 486)} at={[0.9, 1]} />

      <Fade at={0.72} span={0.16}>
        {SLOT_Y.map((y) => (
          <Node key={y} x={WIN_X} y={y} glow />
        ))}
      </Fade>
      <Fade at={0.52}>
        {CARD_O.map((_, i) => (
          <Node key={i} x={cardPt(i, 1, 1)[0]} y={cardPt(i, 1, 1)[1]} r={2} />
        ))}
      </Fade>
      <Txt x={388} y={117} at={0.5} tone="gold">context</Txt>

      <Life>
        {SLOT_Y.map((y, i) => {
          const [sx, sy] = cardPt(i, 1, 1);
          return <Pulse key={y} d={flow(sx, sy, WIN_X, y)} dur={2.8} delay={i * 0.7} />;
        })}
      </Life>
    </>
  );
}

/* ---------- 03: spec to code ---------- */

type Token = [x1: number, x2: number, tone: Tone];
const CODE_X = 292;
const IND = 16;
const CODE: [row: number, tokens: Token[]][] = [
  [0, [[CODE_X, 314, 'gold'], [320, 380, 'paper']]],
  [1, [[CODE_X + IND, 352, 'paper'], [358, 426, 'blue']]],
  [2, [[CODE_X + IND, 340, 'paper'], [346, 376, 'paper']]],
  [3, [[CODE_X + 2 * IND, 344, 'gold'], [350, 412, 'paper']]],
  [4, [[CODE_X + 2 * IND, 428, 'faint']]],
  [5, [[CODE_X + 2 * IND, 352, 'gold'], [358, 454, 'paper']]],
  [6, [[CODE_X + 2 * IND, 388, 'paper'], [394, 474, 'blue']]],
  [7, [[CODE_X + IND, 320, 'paper']]],
  [9, [[CODE_X, 314, 'gold'], [320, 364, 'paper'], [370, 418, 'blue']]],
  [10, [[CODE_X + IND, 400, 'paper']]],
  [11, [[CODE_X + IND, 328, 'gold'], [334, 380, 'paper']]],
];
const SPEC_ROWS = [204, 230, 256, 282, 308];
const SPEC_LEN = [150, 138, 146, 124, 142];
const FEED_Y = 254;
const FEED = [214, 254, 294].map((y) => flow(164, y, 228, FEED_Y));
const ROW_TICKS = Array.from({ length: 14 }, (_, k) => hLine(242, rowY(k), 250)).join('');

function SceneEditor() {
  return (
    <>
      {/* spec sheet */}
      <Stroke d={hLine(56, 182, 152)} at={[0.5, 0.58]} tone="faint" thin />
      {SPEC_ROWS.map((y, i) => (
        <g key={y}>
          <Stroke d={box(56, y - 4, 8, 8)} at={[0.54 + i * 0.03, 0.62 + i * 0.03]} tone="paper" thin />
          <Stroke d={hLine(74, y, SPEC_LEN[i])} at={[0.58 + i * 0.03, 0.68 + i * 0.03]} tone="paper" thin />
          {i < 3 && <Stroke d={`M57.5,${y}l2.2,2.2l4,-4.6`} at={[0.72 + i * 0.03, 0.78 + i * 0.03]} />}
        </g>
      ))}
      <Txt x={56} y={168} at={0.5} tone="gold">spec</Txt>

      {/* feed */}
      {FEED.map((d, i) => (
        <Stroke key={d} d={d} at={[0.66 + i * 0.03, 0.8 + i * 0.03]} />
      ))}
      <Fade at={0.8}>
        <Node x={228} y={FEED_Y} glow />
        {[214, 254, 294].map((y) => (
          <Node key={y} x={164} y={y} r={2} />
        ))}
      </Fade>

      {/* window chrome */}
      <Stroke d={hLine(228, 112, 556)} at={[0.36, 0.5]} tone="paper" thin />
      <Stroke d={`${ring(243, 98, 3)}${ring(255, 98, 3)}${ring(267, 98, 3)}`} at={[0.44, 0.52]} tone="paper" thin />
      <Stroke d={hLine(298, 102, 342)} at={[0.54, 0.62]} tone="paper" thin />
      <Stroke d={vLine(262, 112, 404)} at={[0.42, 0.6]} tone="faint" thin />
      <Stroke d={hLine(228, 404, 556)} at={[0.46, 0.6]} tone="paper" thin />
      <Stroke d={`${hLine(240, 414, 282)}${hLine(300, 414, 324)}`} at={[0.6, 0.68]} tone="faint" thin />
      <Stroke d={hLine(508, 414, 544)} at={[0.62, 0.7]} tone="faint" thin />
      <Fade at={0.56} span={0.2}>
        <path d={ROW_TICKS} className="film__ln film__ln--faint film__ln--thin" />
        <Node x={360} y={102} r={1.8} />
        <Node x={498} y={414} r={1.8} tone="blue" />
      </Fade>

      {/* code */}
      {CODE.map(([row, tokens]) =>
        tokens.map(([x1, x2, tone], j) => {
          const s = 0.58 + row * 0.028 + j * 0.02;
          return <Stroke key={`${row}-${x1}`} d={hLine(x1, rowY(row), x2)} at={[s, s + 0.1]} tone={tone} />;
        })
      )}
      <Stroke d={hLine(277, rowY(4), 283)} at={[0.74, 0.78]} tone="blue" />
      <Stroke d={`${hLine(277, rowY(5), 283)}${vLine(280, rowY(5) - 3, rowY(5) + 3)}`} at={[0.78, 0.82]} />
      <Stroke d={`${hLine(277, rowY(6), 283)}${vLine(280, rowY(6) - 3, rowY(6) + 3)}`} at={[0.8, 0.84]} />

      <Life>
        <path d={vLine(388, rowY(11) - 7, rowY(11) + 7)} className="film__ln film__ln--gold film__cursor" />
        {FEED.map((d, i) => (
          <Pulse key={d} d={d} dur={2.2} delay={i * 0.6} />
        ))}
      </Life>
    </>
  );
}

/* ---------- 04: eval run ---------- */

const AXIS_X = 76;
const AXIS_Y = 308;
const RUN: Pt[] = [
  [76, 282],
  [113, 266],
  [150, 270],
  [187, 236],
  [224, 216],
  [261, 184],
  [298, 156],
  [335, 134],
  [372, 118],
];
const BASE: Pt[] = [
  [76, 290],
  [113, 284],
  [150, 286],
  [187, 270],
  [224, 262],
  [261, 250],
  [298, 246],
  [335, 232],
  [372, 228],
];
const THRESHOLD_Y = 178;
const TICKS =
  [1, 2, 3, 4].map((k) => hLine(AXIS_X - 4, AXIS_Y - 49 * k, AXIS_X)).join('') +
  [1, 2, 3, 4, 5, 6, 7, 8].map((k) => vLine(AXIS_X + 37 * k, AXIS_Y, AXIS_Y + 4)).join('');
const GRID_COLS = 7;
const GRID_ROWS = 11;
const GRID_X = 412;
const GRID_Y = 108;
const OPEN_CELLS = new Set([11, 30, 47]);
const CELLS = Array.from({ length: GRID_COLS * GRID_ROWS }, (_, i) => {
  const x = GRID_X + 20 * (i % GRID_COLS);
  const y = GRID_Y + 20 * Math.floor(i / GRID_COLS);
  const open = OPEN_CELLS.has(i);
  return { i, open, d: open ? box(x + 2.5, y + 2.5, 7, 7) : `M${x + 2},${y + 6.5}l3,3l5,-6` };
});
const INFRA_NAMES = ['data', 'index', 'model', 'serve'];

function SceneEvals() {
  const { draw } = useScene();
  const gridRef = useRef<SVGGElement>(null);
  // One number drives all 77 marks: each shows once --cells passes its own index (see .film__cell).
  const cells = useTransform(draw, (v) => n(seg(v, 0.5, 0.96) * (CELLS.length + 6)));
  useEffect(() => {
    gridRef.current?.style.setProperty('--cells', String(cells.get()));
  }, [cells]);
  useMotionValueEvent(cells, 'change', (v) => gridRef.current?.style.setProperty('--cells', String(v)));
  return (
    <>
      <Stroke d={hLine(44, 92, 556)} at={[0.36, 0.5]} tone="paper" thin />
      <Stroke d={vLine(396, 92, 336)} at={[0.44, 0.56]} tone="faint" thin />
      <Stroke d={`${vLine(AXIS_X, 112, AXIS_Y)}H372`} at={[0.44, 0.62]} tone="paper" />
      <Fade at={0.6}>
        <path d={TICKS} className="film__ln film__ln--paper film__ln--thin" />
      </Fade>
      <Dashed d={hLine(AXIS_X, THRESHOLD_Y, 372)} at={[0.58, 0.72]} tone="paper" />
      <Stroke d={poly(BASE)} at={[0.6, 0.8]} tone="blue" thin />
      <Stroke d={poly(RUN)} at={[0.66, 0.92]} />
      <Fade at={0.9}>
        {RUN.map(([x, y], i) => (
          <Node key={x} x={x} y={y} r={i === RUN.length - 1 ? 3 : 2} glow={i === RUN.length - 1} />
        ))}
      </Fade>
      <Txt x={60} y={77} at={0.46} tone="gold">eval</Txt>
      <Txt x={412} y={77} at={0.5} tone="gold">tests</Txt>
      <Txt x={86} y={THRESHOLD_Y - 10} at={0.72} tone="dim">threshold</Txt>

      <Fade at={0.48} span={0.02}>
        <g ref={gridRef}>
          {CELLS.map((c) => (
            <path
              key={c.i}
              d={c.d}
              className={`film__ln film__cell ${c.open ? 'film__ln--blue film__ln--thin' : 'film__ln--gold'}`}
              style={{ '--i': c.i } as CSSProperties}
            />
          ))}
        </g>
      </Fade>

      {/* infrastructure */}
      {INFRA_X.map((x, i) => (
        <g key={x}>
          <Dashed d={vLine(x + INFRA_W / 2, INFRA_Y, 336)} at={[0.7 + i * 0.03, 0.82 + i * 0.03]} />
          {i < 3 && <Stroke d={hLine(x + INFRA_W, INFRA_Y + INFRA_H / 2, INFRA_X[i + 1])} at={[0.62 + i * 0.04, 0.7 + i * 0.04]} />}
          <Txt x={x + INFRA_W / 2} y={INFRA_Y + INFRA_H / 2} at={0.66 + i * 0.04} anchor="middle">{INFRA_NAMES[i]}</Txt>
        </g>
      ))}
      <Fade at={0.84}>
        {INFRA_X.map((x) => (
          <Node key={x} x={x + INFRA_W / 2} y={336} glow />
        ))}
      </Fade>

      <Life>
        {INFRA_X.map((x, i) => (
          <Pulse key={x} d={vLine(x + INFRA_W / 2, INFRA_Y, 336)} dur={1.9} delay={i * 0.45} tone="blue" />
        ))}
        {[0, 1, 2].map((i) => (
          <Pulse key={i} d={hLine(INFRA_X[i] + INFRA_W, INFRA_Y + INFRA_H / 2, INFRA_X[i + 1])} dur={3.6} delay={i * 0.9} hop />
        ))}
      </Life>
    </>
  );
}

/* ---------- the plate: all four drawings on one SVG ---------- */

const CAPTIONS = ['agent graph', 'context window', 'spec to code', 'eval run'];
const PLATE_TICKS = `M8,22V8H22M${VB_W - 22},8H${VB_W - 8}V22M${VB_W - 8},${VB_H - 22}V${VB_H - 8}H${VB_W - 22}M22,${VB_H - 8}H8V${VB_H - 22}`;
const SCENES = [SceneAgents, SceneContext, SceneEditor, SceneEvals];

function Caption({ index }: { index: number }) {
  return (
    <Txt x={30} y={VB_H - 15} at={0.3} tone="dim">
      {`fig. 0${index + 1} — ${CAPTIONS[index]}`}
    </Txt>
  );
}

function Plate({ active, running }: { active: number; running: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  // Strokes and labels are sized in screen pixels: --s is the plate's scale, set before paint.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) el.style.setProperty('--s', String(n(w / VB_W)));
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={ref} className="film__plate" aria-hidden="true">
      <svg className="film__svg" viewBox={`0 0 ${VB_W} ${VB_H}`} focusable="false">
        <defs>
          <radialGradient id="film-glow">
            <stop offset="0" stopColor="#D4A24C" stopOpacity="0.5" />
            <stop offset="0.45" stopColor="#D4A24C" stopOpacity="0.14" />
            <stop offset="1" stopColor="#D4A24C" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path d={PLATE_TICKS} className="film__ln film__ln--faint film__ln--thin" />
        <Carry shapes={FRAME} drawSpan={FRAME_DRAW} main />
        {CARRY.map((shapes, i) => (
          <Carry key={i} shapes={shapes} drawSpan={CARRY_DRAW[i]} lag={0.02 * (i + 1)} />
        ))}
        {SCENES.map((Drawing, i) => (
          <Scene key={i} index={i} live={running && active === i}>
            <Drawing />
            <Caption index={i} />
          </Scene>
        ))}
      </svg>
    </div>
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
    [first ? 0 : 24, 0, 0, last ? 0 : -24]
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
  const end = index === LAST ? 1 : (RESTS[index][1] + RESTS[index + 1][0]) / 2;
  const scaleX = useTransform(progress, [start, end], [0, 1]);
  return <motion.span className="film__rail-fill" style={{ scaleX }} />;
}

/**
 * The four disciplines as one pinned stage: four line drawings on a shared plate, drawn in
 * code and driven by scroll. Five frames last the whole series and change shape between
 * chapters (the agents become context cards, then the spec and its diff, then infrastructure).
 * The copy is real text; the drawings are decoration.
 */
export function PracticeScenes({ chapters }: { chapters: Chapter[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const reduce = !!useReducedMotion();
  const [active, setActive] = useState(0);
  const [inView, setInView] = useState(false);
  const { scrollYProgress } = useScroll({ target: trackRef, offset: ['start start', 'end end'] });
  const { scrollYProgress: enter } = useScroll({ target: trackRef, offset: ['start end', 'start start'] });

  // Under reduced motion nothing is scrubbed: each chapter shows complete and they switch at once.
  const progress = useTransform(scrollYProgress, (p) => {
    if (!reduce) return p;
    const [a, b] = RESTS[chapterAt(p)];
    return (a + b) / 2;
  });
  const draw0 = useTransform(enter, (v) => (reduce ? 1 : seg(v, 0.38, 0.98)));
  useMotionValueEvent(scrollYProgress, 'change', (p) => setActive(chapterAt(p)));

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const film = useMemo(() => ({ progress, draw0 }), [progress, draw0]);

  const goTo = (i: number) => {
    const el = trackRef.current;
    const stage = stageRef.current;
    if (!el || !stage) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = el.offsetHeight - stage.offsetHeight;
    const [a, b] = RESTS[i];
    window.scrollTo({ top: top + span * ((a + b) / 2), behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <div ref={trackRef} className="film">
      <div ref={stageRef} className="film__stage">
        <div className="film__backdrop" aria-hidden="true" />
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
            <FilmCtx.Provider value={film}>
              <Plate active={active} running={inView && !reduce} />
            </FilmCtx.Provider>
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
