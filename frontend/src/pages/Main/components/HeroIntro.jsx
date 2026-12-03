import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import '@/styles/hero-intro.css';

/*
 * 메인 히어로 인트로 (담당: 유다연) - 스파이 영화 오프닝 느낌
 * ① 연분홍 화면에 얇은 흰 소용돌이(총열 안쪽 나선 홈 느낌)가 서서히 나타나 빙글 돌며 조여 듦
 * → ② 소용돌이 가운데 흰 원 안에 과녁(렌즈 원)이 그려지고 조여지며 조준 완료 → ③ 가운데서 하얗게 번짐 → ④ 흰 화면이 확 퍼져 히어로를 덮음
 * → ⑤ 흰 화면이 6줄 블라인드로 좌우 엇갈려 빠짐 → ⑥ Target. Track. Triumph.가 한 줄씩 올라옴
 * 흰색만 쓰는 장식용 애니메이션. 사이트에 처음 들어온 한 번만 재생하고 (다른 페이지에 갔다 돌아오면 생략), 움직임은 전부 hero-intro.css가 담당.
 * 덮개(.hero-intro)는 히어로(첫 화면, Recommend 위까지) 안에만 그린다. 끝나면 지운다.
 * 재생하는 동안은 페이지 스크롤을 막고, 끝나면 다시 스크롤할 수 있다.
 */
const BAR_COUNT = 6;

/*
 * 소용돌이: 화면 전체를 연분홍으로 덮고, 가운데 흰 원(반지름 SWIRL_HOLE)의 테두리에서 시작해
 * 바깥으로 휘어 나가는 얇은 흰 선 SWIRL_ARMS개 → 선과 원이 하나로 이어져 보임
 * 띠 하나 = 나선 두 줄(바깥쪽 가장자리 · 안쪽 가장자리)을 이은 모양. 점을 촘촘히(SWIRL_STEPS) 찍어 매끄러운 곡선으로
 * 좌표는 가운데가 (0,0)인 viewBox 기준
 */
const SWIRL_ARMS = 4;
const SWIRL_HOLE = 16;
const SWIRL_OUTER = 160;
const SWIRL_SWEEP = 3.2; // 선 하나가 휘어 도는 정도 (라디안)
const SWIRL_STEPS = 120;

function swirlArm(index) {
  const start = (index / SWIRL_ARMS) * Math.PI * 2;
  const point = (t, side) => {
    const r = SWIRL_HOLE + (SWIRL_OUTER - SWIRL_HOLE) * t ** 1.15;
    const width = 0.6 + 1.8 * t; // 얇은 선: 가운데 원 테두리에서 가늘게 시작해 바깥으로 갈수록 살짝 굵어짐
    const a = start + t * SWIRL_SWEEP + (side * width) / r;
    return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
  };
  const along = Array.from({ length: SWIRL_STEPS + 1 }, (_, i) => i / SWIRL_STEPS);
  const outer = along.map((t) => point(t, 0));
  const inner = along.reverse().map((t) => point(t, 1));
  return `M${outer.join(' L')} L${inner.join(' L')} Z`;
}

const SWIRL_PATHS = Array.from({ length: SWIRL_ARMS }, (_, i) => swirlArm(i));
const LAST_ANIMATION = `hero-intro-bar${BAR_COUNT}`;
// 애니메이션 끝 신호를 못 받았을 때(탭을 다른 데 두었다 오는 등)도 스크롤이 풀리도록 하는 안전 시간 (5.6초 + 여유)
const SAFETY_UNLOCK_MS = 6500;

// 움직임 줄이기 설정을 켠 사용자는 인트로 없이 바로 시작
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// 이번 탭에서 이미 재생했는지 기록 → 자격증 상세 등에 갔다가 메인으로 돌아와도 다시 재생하지 않음
// (sessionStorage: 탭을 닫았다 새로 열면 다시 처음부터)
const PLAYED_KEY = 'cert-sniper-intro-played';

function alreadyPlayed() {
  try {
    return sessionStorage.getItem(PLAYED_KEY) === '1';
  } catch {
    return false;
  }
}

function markPlayed() {
  try {
    sessionStorage.setItem(PLAYED_KEY, '1');
  } catch {
    // 저장소를 못 쓰면 기록 없이 넘어감
  }
}

export default function HeroIntro() {
  const [isDone, setIsDone] = useState(() => prefersReducedMotion() || alreadyPlayed());

  // 재생하는 동안 페이지 스크롤 막기 → 끝나거나 다른 페이지로 나가면 원래대로
  useEffect(() => {
    if (isDone) return undefined;
    markPlayed();
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    const timer = window.setTimeout(() => setIsDone(true), SAFETY_UNLOCK_MS);
    return () => {
      root.style.overflow = previous;
      window.clearTimeout(timer);
    };
  }, [isDone]);

  // 마지막 블라인드가 빠져나가면 덮개를 지우고 스크롤을 풀어 줌
  const handleAnimationEnd = (event) => {
    if (event.animationName === LAST_ANIMATION) setIsDone(true);
  };

  if (isDone) return null;

  return createPortal(
    <div className="hero-intro" aria-hidden="true" onAnimationEnd={handleAnimationEnd}>
      {/* ① 연분홍 바탕 + 서서히 나타나 돌며 조여 드는 얇은 흰 소용돌이 */}
      <div className="hero-intro__vortex-bg" />
      <div className="hero-intro__vortex">
        <svg className="hero-intro__swirl" viewBox="-160 -160 320 320">
          {/* 가운데 흰 원: 안쪽은 거의 하얗고, 테두리 근처 좁은 폭에서만 연해짐 */}
          <defs>
            <radialGradient id="hero-intro-core">
              <stop offset="0" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="0.72" stopColor="#ffffff" stopOpacity="0.96" />
              <stop offset="0.9" stopColor="#ffffff" stopOpacity="0.55" />
              <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle r={SWIRL_HOLE + 1.5} fill="url(#hero-intro-core)" />
          {SWIRL_PATHS.map((d) => (
            <path key={d} d={d} fill="currentColor" />
          ))}
        </svg>
      </div>
      {/* ② 가운데 빛 안에 과녁이 그려지고 조여지며 조준 */}
      <div className="hero-intro__aim">
        <svg className="hero-intro__lens" viewBox="0 0 180 180">
          <circle
            className="hero-intro__lens-ring"
            cx="90"
            cy="90"
            r="86"
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
          />
          <path
            className="hero-intro__lens-ticks"
            d="M90 0v18M90 162v18M0 90h18M162 90h18"
            stroke="currentColor"
            strokeWidth="5"
          />
          <circle cx="90" cy="90" r="6" fill="currentColor" />
        </svg>
      </div>
      {/* ③ 가운데에서 하얀색이 번져 화면 전체가 하얘짐 → ④ 블라인드가 빠지며 메인 등장 */}
      <div className="hero-intro__whiteout" />
      <div className="hero-intro__flash" />
      {Array.from({ length: BAR_COUNT }, (_, i) => (
        <span key={i} className={`hero-intro__bar hero-intro__bar--${i + 1}`} />
      ))}
    </div>,
    document.body,
  );
}
