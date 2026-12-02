import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/*
 * 클릭 효과 (담당: 유다연)
 * 클릭한 자리에 조준 표시(십자 막대 4개 + 안쪽을 향한 핑크 삼각형 4개 + 가운데 점)가
 * 톡 튀어나왔다가 사라진다. 모양·움직임은 cursor.css(.click-burst)가 담당.
 * 움직임 줄이기 설정을 켠 사용자에게는 보이지 않는다.
 */
const LIFETIME_MS = 600;

function BurstShape() {
  // 48 x 48, 가운데(24,24)가 클릭 지점
  return (
    <svg viewBox="0 0 48 48" width="48" height="48">
      <defs>
        {/* 안쪽 끝은 진한 색, 바깥 넓은 끝으로 갈수록 또렷한 핑크 */}
        <linearGradient id="click-burst-tri" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f06fa0" />
          <stop offset="1" stopColor="#3b2731" />
        </linearGradient>
      </defs>
      <g fill="#000">
        <rect x="22" y="2" width="4" height="13" rx="2" />
        <rect x="22" y="33" width="4" height="13" rx="2" />
        <rect x="2" y="22" width="13" height="4" rx="2" />
        <rect x="33" y="22" width="13" height="4" rx="2" />
        <circle cx="24" cy="24" r="2.6" />
      </g>
      {/* 대각선 삼각형: 왼쪽 위 하나를 그리고 90도씩 돌려 4개 */}
      {[0, 90, 180, 270].map((deg) => (
        <path key={deg} d="M6 9 L9 6 L19.5 19.5 Z" fill="url(#click-burst-tri)" transform={`rotate(${deg} 24 24)`} />
      ))}
    </svg>
  );
}

export default function ClickBurst() {
  const [bursts, setBursts] = useState([]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let nextId = 0;
    const timers = new Set();

    const handlePointerDown = (event) => {
      if (event.button !== 0) return;
      const id = nextId++;
      setBursts((list) => [...list, { id, x: event.clientX, y: event.clientY }]);
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        setBursts((list) => list.filter((burst) => burst.id !== id));
      }, LIFETIME_MS);
      timers.add(timer);
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  if (bursts.length === 0) return null;

  return createPortal(
    bursts.map((burst) => (
      <span key={burst.id} className="click-burst" style={{ left: burst.x, top: burst.y }} aria-hidden="true">
        <BurstShape />
      </span>
    )),
    document.body,
  );
}
