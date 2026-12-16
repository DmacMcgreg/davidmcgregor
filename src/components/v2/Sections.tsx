import { useReducedMotion } from '../motion/useReducedMotion';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import { MagneticButton, Reveal } from './Primitives';
import { HeroObject } from '../motion/HeroObject';
import { PracticeScenes } from '../motion/PracticeScenes';
import { ParallaxScene } from '../motion/ParallaxScene';

function useTorontoTime() {
  const [timeStr, setTimeStr] = useState(() =>
    new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'America/Toronto',
    })
  );
  useEffect(() => {
    const id = window.setInterval(() => {
      setTimeStr(
        new Date().toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
          timeZone: 'America/Toronto',
        })
      );
    }, 30000);
    return () => window.clearInterval(id);
  }, []);
  return timeStr;
}

export function V2Hero() {
  const timeStr = useTorontoTime();
  const hero = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: hero, offset: ['start start', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['0%', '8%']);
  const opacity = useTransform(scrollYProgress, [0.28, 0.88], [1, 0]);
  return (
    <section className="hero" ref={hero}>
      <HeroObject />
      <motion.div className="container hero__content" style={reduce ? undefined : { y, opacity }}>
        <p className="hero__role">AI Solutions Engineer</p>
        <h1 className="hero__name">
          <span>David</span>{' '}
          <em>McGregor</em>
        </h1>
        <p className="hero__lead">
          I design multi-agent systems and lead the engineering teams that bring them into production.
        </p>
        <div className="hero__actions">
          <MagneticButton href="#work" cursorLabel="Work">Selected work</MagneticButton>
          <MagneticButton href="#contact" variant="ghost" cursorLabel="Say hi">Get in touch</MagneticButton>
        </div>
      </motion.div>
      <div className="container hero__foot">
        <span>Toronto, Canada <time>{timeStr}</time></span>
        <Link to="#about">Scroll <span aria-hidden="true">↓</span></Link>
      </div>
    </section>
  );
}

const TICKER_ITEMS = [
  'Agent Workflows',
  'Context Engineering',
  'Multi-Agent Systems',
  'Durable Execution',
  'RAG & Evals',
  'Technical Architecture',
  'Team Leadership',
];

export function V2Ticker() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const x = useTransform(scrollYProgress, [0, 1], ['0vw', '-48vw']);
  return (
    <div ref={ref} className="ticker" aria-hidden="true">
      <motion.div className="ticker__track" style={reduce ? undefined : { x }}>
        {[...TICKER_ITEMS, ...TICKER_ITEMS, ...TICKER_ITEMS].map((t, i) => (
          <span key={i} className="ticker__item">
            {t}
          </span>
        ))}
      </motion.div>
    </div>
  );
}

const SKILLS: { category: string; items: string[] }[] = [
  {
    category: 'AI & LLMs',
    items: [
      'Claude',
      'GPT',
      'Gemini',
      'Agent Skills',
      'MCP',
      'Agentic Memory',
      'Context Engineering',
      'Agentic Loops',
      'Durable Workflows',
      'RAG',
      'Vector DBs',
      'Evals',
    ],
  },
  { category: 'AI Coding', items: ['Claude Code', 'Codex', 'Cursor', 'Spec-Driven Dev'] },
  {
    category: 'Model Training',
    items: ['LLM Fine-Tuning', 'SFT', 'RLVR', 'Reward Modeling'],
  },
  {
    category: 'Languages & Frameworks',
    items: ['TypeScript', 'React', 'Node.js', 'Python', 'Vite', 'Next.js'],
  },
  {
    category: 'Infra & Tools',
    items: ['Docker', 'Git', 'CI/CD', 'Cloud Deploy', 'API Design'],
  },
  {
    category: 'Leadership',
    items: ['Team Management', 'Technical Architecture', 'Spec Writing', 'Stakeholder Comms'],
  },
];

export function V2About() {
  const portrait = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: portrait, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['-3%', '3%']);
  const scale = useTransform(scrollYProgress, [0, 0.55, 1], [1.17, 1.065, 1.1]);
  const clipPath = useTransform(scrollYProgress, [0, 0.38], ['inset(12% 12% 24%)', 'inset(0% 0% 0%)']);
  return (
    <section className="about" id="about">
      <div className="container">
        <div className="about__grid">
          <div className="about__sticky">
            <motion.div ref={portrait} className="about__portrait" style={reduce ? undefined : { clipPath }}>
              <motion.img
                style={reduce ? undefined : { scale, y }}
                className="about__portrait-image"
                src="/images/profile-photo.jpg"
                alt="David McGregor"
              />
              <div className="about__portrait-meta">
                <span>David McGregor</span>
                <span>01/01</span>
              </div>
            </motion.div>
          </div>
          <div>
            <Reveal>
              <span className="label">02 — About</span>
            </Reveal>
            <Reveal delay={100}>
              <h2 className="about__heading">
                I build AI systems <em>&amp;</em> lead the teams that ship them.
              </h2>
            </Reveal>
            <Reveal delay={200}>
              <p className="about__bio">
                I'm <strong>David McGregor</strong>, an AI Solutions Engineer based in Toronto.
                I architect multi-agent workflows, write technical specifications, and build
                infrastructure that scales.
              </p>
            </Reveal>
            <Reveal delay={300}>
              <p className="about__bio">
                My background spans healthcare tech, enterprise applications, and AI-powered
                tools — but my focus now is on what's next. I work daily with Claude Code,
                Cursor, and modern tooling, shipping production systems while helping teams
                understand what's actually possible today.
              </p>
            </Reveal>
            <Reveal delay={400}>
              <p className="about__bio">
                What sets me apart isn't just technical depth. I enjoy explaining complex ideas,
                helping teams adopt new approaches, and bridging the gap between what AI can do
                and what your organization needs.
              </p>
            </Reveal>
          </div>
        </div>
        <div className="about__skills-wrap">
          <div className="about__skills">
            {SKILLS.map((g, i) => (
              <Reveal key={g.category} className="about__skill-group" delay={(i % 3) * 70}>
                <h4>{g.category}</h4>
                <ul className="about__chip-list">
                  {g.items.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const PILLARS = [
  {
    title: 'Agent Workflows',
    desc: 'Agentic loops, durable workflows, MCP tools, and multi-agent systems that reason and act autonomously.',
  },
  {
    title: 'Context Engineering',
    desc: "Shaping LLM behavior through rules, prompts, hooks, and system instructions. Designing the context that makes AI reliable.",
  },
  {
    title: 'AI Development',
    desc: 'Daily coding with Claude Code, Cursor, and modern tooling. Writing specs LLMs can execute. Staying on the forefront.',
  },
  {
    title: 'Evals & Infrastructure',
    desc: 'Testing RAG pipelines, measuring LLM performance, building evals that catch regressions before production.',
  },
];

export function V2Pillars() {
  return (
    <section className="pillars" id="ai">
      <div className="container">
        <div className="pillars__intro">
          <Reveal>
            <span className="label">03 — Practice</span>
          </Reveal>
          <Reveal delay={100}>
            <h2 className="pillars__title">
              Four disciplines <em>I live in</em> every day.
            </h2>
          </Reveal>
        </div>
      </div>
      <PracticeScenes chapters={PILLARS} />
    </section>
  );
}

type ContactFormStatus = 'idle' | 'submitting' | 'success' | 'error';

const FORMSUBMIT_ENDPOINT =
  'https://formsubmit.co/ajax/davejmcg+personalsite@gmail.com';

function V2ContactForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [status, setStatus] = useState<ContactFormStatus>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (honeypot) return;
    setStatus('submitting');
    setErrorMsg('');

    try {
      const res = await fetch(FORMSUBMIT_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          name,
          email,
          message,
          _subject: `New message from ${name || 'portfolio visitor'}`,
          _template: 'table',
          _captcha: 'false',
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && (data.success === 'true' || data.success === true)) {
        setStatus('success');
        setName('');
        setEmail('');
        setMessage('');
      } else {
        setStatus('error');
        setErrorMsg(
          typeof data?.message === 'string'
            ? data.message
            : 'Something went wrong. Please try again or email directly.'
        );
      }
    } catch {
      setStatus('error');
      setErrorMsg('Network error. Please try again or email directly.');
    }
  };

  return (
    <form className="contact__form" onSubmit={handleSubmit} noValidate>
      <div className="contact__form-row">
        <label className="contact__form-field">
          <span className="contact__form-label">Name</span>
          <input
            type="text"
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoComplete="name"
            className="contact__form-input"
            disabled={status === 'submitting'}
          />
        </label>
        <label className="contact__form-field">
          <span className="contact__form-label">Email</span>
          <input
            type="email"
            name="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            className="contact__form-input"
            disabled={status === 'submitting'}
          />
        </label>
      </div>
      <label className="contact__form-field">
        <span className="contact__form-label">Message</span>
        <textarea
          name="message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          required
          rows={5}
          className="contact__form-input contact__form-textarea"
          disabled={status === 'submitting'}
        />
      </label>
      <input
        type="text"
        name="_honey"
        value={honeypot}
        onChange={(e) => setHoneypot(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="contact__form-honey"
      />
      <div className="contact__form-actions">
        <button
          type="submit"
          className="btn contact__form-submit"
          disabled={status === 'submitting'}
        >
          {status === 'submitting' ? 'Sending…' : 'Send message'}
        </button>
        {status === 'success' && (
          <p className="contact__form-status contact__form-status--success" role="status">
            Thanks — your message is on its way.
          </p>
        )}
        {status === 'error' && (
          <p className="contact__form-status contact__form-status--error" role="alert">
            {errorMsg}
          </p>
        )}
      </div>
    </form>
  );
}

export function V2Contact() {
  const contactRef = useRef<HTMLElement>(null);
  return (
    <section className="contact" id="contact" ref={contactRef}>
      <ParallaxScene targetRef={contactRef} />
      <div className="contact__mark" aria-hidden="true">
        d
      </div>
      <div className="container contact__inner">
        <Reveal>
          <span className="label">04 — Contact</span>
        </Reveal>
        <Reveal delay={100}>
          <h2 className="contact__title">
            Let's build something <em>worth shipping.</em>
          </h2>
        </Reveal>
        <Reveal delay={200}>
          <V2ContactForm />
        </Reveal>
        <Reveal delay={300}>
          <div className="contact__grid">
            <div>
              <div className="contact__card-label">Based in</div>
              <div className="contact__card-value">Toronto, Canada</div>
            </div>
            <div>
              <div className="contact__card-label">Timezone</div>
              <div className="contact__card-value">UTC−5 / Eastern</div>
            </div>
            <div>
              <div className="contact__card-label">Open to</div>
              <div className="contact__card-value">Engineering · Advisory · Speaking</div>
            </div>
            <div>
              <div className="contact__card-label">Elsewhere</div>
              <div className="contact__card-value">
                <a href="https://github.com/DmacMcgreg" data-cursor-label="GitHub">
                  GitHub
                </a>{' '}
                ·{' '}
                <a href="https://www.linkedin.com/" data-cursor-label="LinkedIn">
                  LinkedIn
                </a>{' '}
                ·{' '}
                <a href="https://x.com/" data-cursor-label="X">
                  X
                </a>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
