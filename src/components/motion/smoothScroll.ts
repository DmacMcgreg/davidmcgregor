import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

/**
 * One Lenis instance for the whole site. It eases mouse-wheel and trackpad input into a smooth,
 * inertial scroll while still moving the real window scroll position, so framer-motion's
 * `useScroll` and every scroll-linked animation follow it unchanged. Touch keeps the phone's own
 * native scrolling. Under prefers-reduced-motion Lenis does not start.
 */
let lenis: Lenis | null = null;

export function startSmoothScroll() {
  if (lenis || typeof window === 'undefined') return lenis;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  lenis = new Lenis({
    autoRaf: true,
    lerp: 0.09,
    // React Router owns the URL. V2Layout scrolls after route and menu updates.
    anchors: false,
    stopInertiaOnNavigate: true,
  });
  return lenis;
}

export function stopSmoothScroll() {
  lenis?.destroy();
  lenis = null;
}

/** Pause smooth scrolling (for example while a full-screen menu is open). */
export function pauseSmoothScroll(paused: boolean) {
  if (!lenis) return;
  if (paused) lenis.stop();
  else lenis.start();
}

/** Scroll the window to `top`, through Lenis when it runs so the two never fight. */
export function scrollToY(top: number, smooth = true) {
  if (lenis) {
    lenis.resize();
    lenis.scrollTo(top, { immediate: !smooth });
  } else window.scrollTo({ top, behavior: 'instant' });
}
