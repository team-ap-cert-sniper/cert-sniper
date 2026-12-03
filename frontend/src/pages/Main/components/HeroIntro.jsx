import '@/styles/hero-intro.css';

/*
 * 메인 히어로 애니메이션 (담당: 유다연)
 * 헤더 · 스크롤 진행 바는 건드리지 않고, 첫 화면(히어로) 안에서만 진행된다.
 * ① Target. Track. Triumph.가 한 줄씩 올라옴 → ② 글자 오른쪽에 과녁 원이 바깥부터 하나씩 그려짐
 * → ③ 가는 조준선(가로 · 세로)이 들어와 살짝 흔들리며 따라가다 가운데에 맞춰짐
 * → ④ 명중: 가운데가 분홍으로 반짝이고 물결이 퍼짐 → ⑤ 완성된 과녁이 그대로 남음
 * 메인 페이지에 들어올 때마다 재생. 움직임은 전부 hero-intro.css가 담당 (움직임 줄이기 설정이면 마지막 모습만).
 */

// 과녁 원 (바깥 → 안쪽 순서로 그려짐)
const RINGS = [
  { r: 92, width: 2 },
  { r: 64, width: 3 },
  { r: 36, width: 4 },
];

export default function HeroIntro() {
  return (
    <div className="hero-target" aria-hidden="true">
      <svg className="hero-target__svg" viewBox="-100 -100 200 200">
        {RINGS.map((ring, i) => (
          <circle
            key={ring.r}
            className={`hero-target__ring hero-target__ring--${i + 1}`}
            r={ring.r}
            fill="none"
            stroke="#ffffff"
            strokeWidth={ring.width}
            pathLength="100"
          />
        ))}
        {/* 명중할 때 퍼지는 물결 */}
        <circle className="hero-target__ripple" r="12" fill="none" stroke="#ffffff" strokeWidth="2" />
        <circle className="hero-target__dot" r="9" />
      </svg>

      {/* 조준선: 무대 밖에서 들어와 흔들리다 가운데에 맞춰짐 */}
      <span className="hero-target__aim hero-target__aim--x" />
      <span className="hero-target__aim hero-target__aim--y" />
    </div>
  );
}
