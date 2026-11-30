import { useState } from 'react';
import { createPortal } from 'react-dom';
import '@/styles/hero-intro.css';

/*
 * 메인 히어로 인트로 (담당: 유다연) - 스파이 영화 오프닝 느낌
 * ① 가로 · 세로 조준선이 화면 전체를 가로지름 → ② 교차점이 화면을 휙휙 옮겨 다니며 추적
 * → ③ 교차점에 렌즈 원이 그려지고 조여지며 조준 완료 → ④ 흰 화면이 확 퍼져 전체를 덮음
 * → ⑤ 흰 화면이 6줄 블라인드로 좌우 엇갈려 빠짐 → ⑥ Target. Track. Triumph.가 한 줄씩 올라옴
 * 흰색만 쓰는 장식용 애니메이션. 들어올 때 한 번만 재생하고, 움직임은 전부 hero-intro.css가 담당.
 * 덮개(.hero-intro)는 헤더까지 덮어야 해서 body 바로 아래에 그린다(createPortal). 끝나면 지운다.
 */
const BAR_COUNT = 6;
const LAST_ANIMATION = `hero-intro-bar${BAR_COUNT}`;

export default function HeroIntro() {
  const [isDone, setIsDone] = useState(false);

  // 마지막 블라인드가 빠져나가면 덮개를 화면에서 지움
  const handleAnimationEnd = (event) => {
    if (event.animationName === LAST_ANIMATION) setIsDone(true);
  };

  if (isDone) return null;

  return createPortal(
    <div className="hero-intro" aria-hidden="true" onAnimationEnd={handleAnimationEnd}>
      <div className="hero-intro__aim">
        <span className="hero-intro__line hero-intro__line--h" />
        <span className="hero-intro__line hero-intro__line--v" />
        <svg className="hero-intro__lens" viewBox="0 0 180 180">
          <circle
            className="hero-intro__lens-ring"
            cx="90"
            cy="90"
            r="86"
            fill="none"
            stroke="#ffffff"
            strokeWidth="5"
          />
          <path
            className="hero-intro__lens-ticks"
            d="M90 0v18M90 162v18M0 90h18M162 90h18"
            stroke="#ffffff"
            strokeWidth="5"
          />
          <circle cx="90" cy="90" r="6" fill="#ffffff" />
        </svg>
      </div>
      <div className="hero-intro__flash" />
      {Array.from({ length: BAR_COUNT }, (_, i) => (
        <span key={i} className={`hero-intro__bar hero-intro__bar--${i + 1}`} />
      ))}
    </div>,
    document.body,
  );
}
