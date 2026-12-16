import { useSyncExternalStore } from 'react';

// Framer Motion 12 reads this once on mount. Keep the scene and Lenis in
// sync if the visitor switches motion preferences with the page open.
const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
const subscribe = (listener: () => void) => {
  preference.addEventListener('change', listener);
  return () => preference.removeEventListener('change', listener);
};

export function useReducedMotion() {
  return useSyncExternalStore(subscribe, () => preference.matches);
}
