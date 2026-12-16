import { useEffect, useRef } from 'react';
import { useReducedMotion } from './useReducedMotion';
import { sculpture } from './sculpture';

export function HeroObject() {
  const reduce = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    if (reduce || !canvas || !frame) return;
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
    if (!gl) return;

    let scene: ReturnType<typeof sculpture> | undefined;
    let visible = false;
    let raf = 0;
    let last = 0;
    let time = 1; // pose of the fallback render
    let x = 0, y = 0, targetX = 0, targetY = 0;
    let height = 1;

    const render = (now: number) => {
      raf = 0;
      if (!scene || !visible || document.hidden) return;
      const dt = Math.min(.05, (now - last) / 1000);
      last = now;
      time += dt;
      const follow = 1 - Math.exp(-4 * dt);
      x += (targetX - x) * follow;
      y += (targetY - y) * follow;
      scene.draw(time, x, y, Math.min(1, Math.max(0, window.scrollY / height)));
      canvas.classList.add('is-ready');
      raf = requestAnimationFrame(render);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(render);
    };
    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const fit = frame.getBoundingClientRect();
      if (!box.width || !box.height) return;
      height = box.height;
      const scale = Math.min(devicePixelRatio, 2, Math.sqrt(2300000 / (box.width * height)));
      canvas.width = Math.round(box.width * scale);
      canvas.height = Math.round(height * scale);
      scene?.resize(box.width, height, fit.left - box.left + fit.width/2,
        fit.top - box.top + fit.height/2, fit.width);
      wake();
    };
    const reset = () => {
      canvas.classList.remove('is-ready');
      scene?.dispose();
      scene = undefined;
      if (gl.isContextLost()) return;
      try {
        scene = sculpture(gl);
        resize();
      } catch (error) {
        console.warn('Using the still sculpture', error);
      }
    };
    const lost = (event: Event) => {
      event.preventDefault();
      reset();
    };
    const move = (event: PointerEvent) => {
      if (!visible || event.pointerType !== 'mouse') return;
      targetX = 2 * event.clientX / innerWidth - 1;
      targetY = 2 * event.clientY / innerHeight - 1;
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    io.observe(canvas);
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    ro.observe(frame);
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', reset);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('pointermove', move);
    reset();
    return () => {
      io.disconnect();
      ro.disconnect();
      cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', reset);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('pointermove', move);
      canvas.classList.remove('is-ready');
      scene?.dispose();
    };
  }, [reduce]);

  return (
    <>
      <canvas className="hero__canvas" ref={canvasRef} aria-hidden="true" />
      <div className="hero__art" ref={frameRef} aria-hidden="true" />
    </>
  );
}
