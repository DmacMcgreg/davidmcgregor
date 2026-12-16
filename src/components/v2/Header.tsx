import { useReducedMotion } from '../motion/useReducedMotion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useScroll } from 'framer-motion';
import { pauseSmoothScroll } from '../motion/smoothScroll';
import { Link, useLocation } from 'react-router-dom';

const LINKS = [
  { href: '/#work', n: '01', label: 'Work', cursor: 'Work' },
  { href: '/#about', n: '02', label: 'About', cursor: 'About' },
  { href: '/#ai', n: '03', label: 'Practice', cursor: 'Practice' },
  { href: '/#contact', n: '04', label: 'Contact', cursor: 'Say hi' },
];

export function V2Header() {
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const { scrollYProgress } = useScroll();
  const reduce = useReducedMotion();
  // The menu is open for one path only, so a route change closes it without an effect.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === location.pathname;
  const setOpen = useCallback(
    (v: boolean | ((o: boolean) => boolean)) =>
      setOpenAt((cur) => {
        const was = cur === window.location.pathname;
        const next = typeof v === 'function' ? v(was) : v;
        return next ? window.location.pathname : null;
      }),
    []
  );
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const close = useCallback((restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) buttonRef.current?.focus();
  }, [setOpen]);

  // Solid background once the page has scrolled.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Leaving the phone layout closes the menu.
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [setOpen]);

  // Open menu: lock scroll, focus the first link, Escape closes, Tab stays inside.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    pauseSmoothScroll(true);
    menuRef.current?.querySelector<HTMLElement>('a')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== 'Tab') return;
      const nodes = [
        buttonRef.current,
        ...Array.from(menuRef.current?.querySelectorAll<HTMLElement>('a') ?? []),
      ].filter(Boolean) as HTMLElement[];
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      pauseSmoothScroll(false);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close]);

  const cls = ['site-header', scrolled ? 'is-scrolled' : '', open ? 'is-menu-open' : '']
    .filter(Boolean)
    .join(' ');

  return (
    <>
      <header className={cls}>
        {!reduce && <motion.div className="site-header__progress" aria-hidden="true" style={{ scaleX: scrollYProgress }} />}
        <Link
          to="/"
          className="site-header__brand"
          data-cursor-label="Home"
          onClick={() => setOpen(false)}
        >
          <svg
            className="site-header__logo"
            width="34"
            height="34"
            viewBox="0 0 34 34"
            aria-hidden="true"
          >
            <circle cx="17" cy="17" r="16" fill="none" stroke="currentColor" strokeOpacity="0.3" />
            <path
              d="M 10 9 L 10 25 M 10 9 L 17 9 Q 24 9 24 17 Q 24 25 17 25 L 10 25"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="square"
              strokeLinejoin="miter"
            />
            <circle cx="26" cy="9" r="1.6" fill="var(--gold)" />
          </svg>
          <span className="site-header__wordmark">David McGregor</span>
        </Link>
        <nav className="site-nav" aria-label="Primary">
          {LINKS.map((l) => (
            <Link key={l.href} to={l.href} data-cursor-label={l.cursor}>
              <span className="site-nav__count">{l.n}</span>
              {l.label}
            </Link>
          ))}
        </nav>
        <button
          ref={buttonRef}
          type="button"
          className="site-menu-button"
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={() => setOpen((o) => !o)}
        >
          <span className="site-menu-button__label">{open ? 'Close' : 'Menu'}</span>
          <span className="site-menu-button__icon" aria-hidden="true">
            <i />
            <i />
          </span>
        </button>
      </header>
      <div
        id="site-menu"
        ref={menuRef}
        className={`site-menu ${open ? 'is-open' : ''}`}
        data-menu-open={open ? '' : undefined}
        role="dialog"
        aria-label="Menu"
      >
        <nav aria-label="Menu" className="site-menu__nav">
          {LINKS.map((l) => (
            <Link key={l.href} to={l.href} onClick={() => close(false)} tabIndex={open ? 0 : -1}>
              <span className="site-menu__count">{l.n}</span>
              <span className="site-menu__name">{l.label}</span>
              <span className="site-menu__arrow" aria-hidden="true">
                →
              </span>
            </Link>
          ))}
        </nav>
      </div>
    </>
  );
}
