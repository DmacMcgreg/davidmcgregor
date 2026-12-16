import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { useLocation, useNavigationType } from 'react-router-dom';
import { CustomCursor, Grain } from './Primitives';
import { V2Header } from './Header';
import { V2Footer } from './Footer';
import { scrollToY, startSmoothScroll, stopSmoothScroll } from '../motion/smoothScroll';

// Preserve the reader's place in the long homepage when returning from a project.
// A new section link glides, but direct visits and history restores land immediately.
function useRouteScroll() {
  const { key, pathname, hash } = useLocation();
  const navigation = useNavigationType();
  const positions = useRef(new Map<string, number>());
  const previousPath = useRef(pathname);

  useLayoutEffect(() => {
    const samePage = previousPath.current === pathname;
    previousPath.current = pathname;
    const entries = positions.current;
    const saved = entries.get(key);
    const restore = navigation === 'POP';
    let live = true;
    // React may already have shortened the page by the time layout cleanup runs.
    const remember = () => entries.set(key, window.scrollY);
    const raf = requestAnimationFrame(() => {
      window.addEventListener('scroll', remember, { passive: true });
      const section = document.getElementById(hash.slice(1));
      const top = () => section ? section.getBoundingClientRect().top + window.scrollY : 0;
      if (restore && saved !== undefined) scrollToY(saved, false);
      else if (section || !restore) {
        scrollToY(top(), samePage && !restore);
        if (restore && section) {
          const y = window.scrollY;
          document.fonts.ready.then(() => {
            if (live && Math.abs(window.scrollY - y) < 4) scrollToY(top(), false);
          });
        }
      }
      remember();
    });
    return () => {
      live = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', remember);
    };
  }, [key, pathname, hash, navigation]);
}

export function V2Layout({ children }: { children: ReactNode }) {
  useRouteScroll();
  useEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    const root = document.documentElement;
    root.setAttribute('data-accent', 'gold');
    root.setAttribute('data-density', 'regular');
    root.setAttribute('data-grain', 'on');
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      root.dataset.motion = media.matches ? 'reduced' : 'full';
      root.dataset.cursor = media.matches ? 'off' : 'on';
      if (media.matches) stopSmoothScroll();
      else startSmoothScroll();
    };
    sync();
    media.addEventListener('change', sync);
    return () => {
      history.scrollRestoration = previous;
      media.removeEventListener('change', sync);
      stopSmoothScroll();
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <Grain />
      <CustomCursor />
      <V2Header />
      <main id="top">{children}</main>
      <V2Footer />
    </MotionConfig>
  );
}
