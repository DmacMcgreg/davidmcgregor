import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MagneticButton, Reveal, StaggerText } from './Primitives';
import { ShaderHero, type ShaderIntensity } from './Shaders';
import { HeroObject } from '../motion/HeroObject';
import { PracticeScenes } from '../motion/PracticeScenes';
import { ParallaxScene } from '../motion/ParallaxScene';

interface ShaderSectionProps {
  shaderIntensity?: ShaderIntensity;
}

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

export function V2Hero({ shaderIntensity = 'high' }: ShaderSectionProps) {
  const timeStr = useTorontoTime();
  const heroRef = useRef<HTMLElement>(null);

  return (
    <section className="hero" id="top" ref={heroRef}>
      <div className="hero__shader">
        <ShaderHero intensity={shaderIntensity} />
      </div>
      <div className="hero__vignette" />

      <div className="hero__meta">
        <div className="hero__meta-row">
          <span className="hero__meta-label">Portfolio</span>
          <span>/ v2 · mmxxvi</span>
        </div>
        <div className="hero__meta-row">
          <span className="hero__meta-label">Location</span>
          <span>43.65°N · Toronto</span>
        </div>
      </div>

      <div className="container hero__content">
        {/* The object is placed against the name: beside it on wide screens, above it on narrow. */}
        <div className="hero__stage">
          <HeroObject targetRef={heroRef} />
          <h1 className="hero__title">
            <div className="hero__title-row">
              <StaggerText text="David" className="hero__first" stagger={50} />
            </div>
            <div className="hero__title-row">
              <StaggerText text="McGregor" className="hero__last" delay={0} stagger={50} />
            </div>
          </h1>
        </div>

        <div className="hero__bottom">
          <Reveal delay={900}>
            <p className="hero__lead">
              AI Solutions Engineer who <strong>ships</strong>. I design multi-agent systems,
              lead engineering teams, and translate what's possible with AI into software that
              works in production.
            </p>
          </Reveal>
          <Reveal delay={1100}>
            <div className="hero__cta-group">
              <MagneticButton href="#work" variant="primary" cursorLabel="View Work">
                Selected Work
              </MagneticButton>
              <MagneticButton href="#contact" variant="ghost" cursorLabel="Say hi">
                Get in touch
              </MagneticButton>
            </div>
          </Reveal>
        </div>
      </div>

      <div className="hero__scroll">
        <span>Scroll</span>
        <div className="hero__scroll-line">
          <div className="hero__scroll-dot" />
        </div>
        <span style={{ color: 'var(--gold)' }}>{timeStr}</span>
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
  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker__track">
        {[...TICKER_ITEMS, ...TICKER_ITEMS, ...TICKER_ITEMS].map((t, i) => (
          <span key={i} className="ticker__item">
            {t}
          </span>
        ))}
      </div>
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
  return (
    <section className="about" id="about">
      <div className="container">
        <div className="about__grid">
          <div>
            <Reveal>
              <div className="about__portrait">
                <img
                  className="about__portrait-image"
                  src="/images/profile-photo.jpg"
                  alt="David McGregor"
                />
                <div className="about__portrait-meta">
                  <span>David McGregor</span>
                  <span>01/01</span>
                </div>
              </div>
            </Reveal>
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
        <Reveal delay={200} className="about__skills-wrap">
          <div className="about__skills">
            {SKILLS.map((g) => (
              <div key={g.category} className="about__skill-group">
                <h4>{g.category}</h4>
                <ul className="about__chip-list">
                  {g.items.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Reveal>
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
  const ref = useRef<HTMLElement>(null);

  // A direct link to /#ai arrives before this section exists, so the browser's own jump misses it.
  useEffect(() => {
    if (window.location.hash !== '#ai') return;
    const land = () => ref.current?.scrollIntoView({ behavior: 'instant', block: 'start' });
    land();
    // Web fonts reflow the sections above; land again once they are in, unless the visitor has moved on.
    let live = true;
    const y = window.scrollY;
    document.fonts?.ready.then(() => {
      if (live && Math.abs(window.scrollY - y) < 4) land();
    });
    return () => {
      live = false;
    };
  }, []);

  return (
    <section ref={ref} className="pillars" id="ai">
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
