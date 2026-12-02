import { useEffect, useState } from 'react';

const DURATION_MS = 700;
const easeOut = (t) => 1 - (1 - t) ** 3;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// 처음 그릴 때 run이면 0부터 value까지 숫자가 올라감. 끝나면 format(value)를 그대로 보여 줌
export default function CountUp({ value, run, format = String }) {
  const [animate] = useState(() => run && !reducedMotion());
  const [current, setCurrent] = useState(animate ? 0 : null);

  useEffect(() => {
    if (!animate) return undefined;
    let frame = 0;
    const start = performance.now();
    const step = (now) => {
      const t = Math.min((now - start) / DURATION_MS, 1);
      setCurrent(t < 1 ? Math.round(value * easeOut(t)) : null);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [animate, value]);

  return format(current ?? value);
}
