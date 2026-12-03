import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { INTRO_PLAYED_KEY as PLAYED_KEY } from '@/constants/storage';
import '@/styles/hero-intro.css';

/*
 * 메인 히어로 인트로 (담당: 유다연) - 스파이 영화 오프닝 느낌
 * ① 가로 · 세로 조준선이 히어로를 가로지름 → ② 교차점이 휙휙 옮겨 다니며 추적
 * → ③ 교차점에 렌즈 원이 그려지고 조여지며 조준 완료 → ④ 흰 화면이 확 퍼져 히어로를 덮음
 * → ⑤ 흰 화면이 6줄 블라인드로 좌우 엇갈려 빠짐 → ⑥ Target. Track. Triumph.가 한 줄씩 올라옴
 * 흰색만 쓰는 장식용 애니메이션. 주소로 처음 들어왔을 때(새로고침 포함) 한 번만 재생하고 (다른 페이지에 갔다 돌아오면 생략), 움직임은 전부 hero-intro.css가 담당.
 * 덮개(.hero-intro)는 히어로(첫 화면, Recommend 위까지) 안에만 그린다. 끝나면 지운다.
 * 재생하는 동안은 페이지 스크롤을 막고, 끝나면 다시 스크롤할 수 있다.
 */
const BAR_COUNT = 6;
const LAST_ANIMATION = `hero-intro-bar${BAR_COUNT}`;
// 애니메이션 끝 신호를 못 받았을 때(탭을 다른 데 두었다 오는 등)도 스크롤이 풀리도록 하는 안전 시간 (5.6초 + 여유)
const SAFETY_UNLOCK_MS = 6500;

// 움직임 줄이기 설정을 켠 사용자는 인트로 없이 바로 시작
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// 이번에 사이트를 불러온 뒤 이미 재생했는지 기록 → 자격증 상세 등에 갔다가 메인으로 돌아와도 다시 재생하지 않음
// 주소창에 입력해 들어오거나 새로고침하면 사이트를 처음부터 다시 불러오므로, 그때 기록을 지워 다시 재생
// (로그아웃 · 탈퇴하면 authStore가 지워서 메인에서 다시 재생)
try {
  sessionStorage.removeItem(PLAYED_KEY);
} catch {
  // 저장소를 못 쓰면 기록 없이 넘어감
}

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
