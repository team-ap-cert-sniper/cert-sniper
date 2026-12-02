import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/*
 * 클릭 효과 (담당: 유다연)
 * 마우스 커서(조준선)는 그대로 두고, 클릭한 자리 대각선 4방향에 핑크 삼각형만 톡 튀어나왔다 사라진다.
 * 삼각형은 밑변이 커서 쪽, 뾰족한 꼭짓점이 바깥쪽. 커서 쪽 핑크 → 꼭짓점 쪽 회색.
 * 움직임은 cursor.css(.click-burst)가 담당. 움직임 줄이기 설정을 켠 사용자에게는 보이지 않는다.
 */
const LIFETIME_MS = 500;

function Triangles() {
  // 48 x 48, 가운데(24,24)가 클릭 지점(커서 가운데)
  return (
    <svg viewBox="0 0 48 48" width="48" height="48">
      <defs>
        {/* 커서 쪽 밑변은 또렷한 핑크 → 바깥 꼭짓점으로 갈수록 회색 */}
        <linearGradient id="click-burst-tri" gradientUnits="userSpaceOnUse" x1="17.6" y1="17.6" x2="9" y2="9">
          <stop offset="0" stopColor="#f0679d" />
          <stop offset="0.5" stopColor="#d39aaf" />
          <stop offset="1" stopColor="#a3a3a3" />
        </linearGradient>
      </defs>
      {/* 왼쪽 위 하나를 그리고 90도씩 돌려 4개 */}
      {[0, 90, 180, 270].map((deg) => (
        <path
          key={deg}
          d="M19.4 15.9 L15.9 19.4 L9 9 Z"
          fill="url(#click-burst-tri)"
          transform={`rotate(${deg} 24 24)`}
        />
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
        <Triangles />
      </span>
    )),
    document.body,
  );
}
