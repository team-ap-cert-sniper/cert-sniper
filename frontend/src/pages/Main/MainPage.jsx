import { useEffect } from 'react';
import TrendList from '@/components/qualification/TrendList';
import useScrollScene from '@/hooks/useScrollScene';
import HeroIntro from '@/pages/Main/components/HeroIntro';
import ScrollShowcase from '@/pages/Main/components/ScrollShowcase';
import '@/styles/main.css';

// 메인 페이지 (VIEW-01, 담당: 유다연)
// ① 히어로(Target. Track. Triumph. + 조준경 인트로) → ② 스크롤 애니메이션(ScrollShowcase) → ③ 인기 자격증
export default function MainPage() {
  const heroRef = useScrollScene(1);
  const popularRef = useScrollScene();

  // 메인에 들어오면 항상 맨 위(히어로)부터 보이게.
  // 브라우저·라우터가 이전 스크롤 위치를 기억해서 중간부터 열리는 것을 막는다.
  useEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    return () => {
      window.history.scrollRestoration = previous;
    };
  }, []);

  return (
    <div className="main-page">
      {/* ① 히어로 */}
      <section ref={heroRef} className="main-hero">
        {/* 배너: Target. Track. Triumph. + 픽셀 과녁이 그려지고 조준선이 맞춰져 명중하는 애니메이션(HeroIntro, 들어올 때마다 재생) */}
        <div className="main-hero__banner">
          <h1 className="main-hero__words">
            <span>Target.</span>
            <span>Track.</span>
            <span>Triumph.</span>
          </h1>
          <HeroIntro />
        </div>
      </section>

      {/* ② 기능 소개 스크롤 애니메이션 */}
      <div className="main-showcase">
        <ScrollShowcase />
      </div>

      {/* ③ 인기 자격증 (이은아님 부품, 수정 없이 사용) */}
      <section ref={popularRef} className="main-popular">
        <TrendList layout="rows" limit={5} title="인기 자격증" />
      </section>
    </div>
  );
}
