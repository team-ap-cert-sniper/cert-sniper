import '@/styles/hero-intro.css';

/*
 * 메인 히어로 애니메이션 (담당: 유다연)
 * 헤더 · 스크롤 진행 바는 건드리지 않고, 첫 화면(히어로) 안에서만 진행된다. 글자는 처음부터 보임.
 * ① Target. Track. Triumph.가 한 줄씩 올라옴 → ② 글자 오른쪽으로 흰 다트가 위에서 떨어짐
 * → ③ 아래에서 가는 가로선이 올라오고, 선 아래로 들어간 부분은 안 보여서 다트가 돌며 박혀 들어가는 것처럼 보임
 * → ④ 깃만 남으면 위에서 내려다본 조준 과녁 마크로 바뀌어 그대로 남음
 * 메인 페이지에 들어올 때마다 재생. 움직임은 전부 hero-intro.css가 담당 (움직임 줄이기 설정이면 마지막 모습만).
 */

// 다트 몸통에 감긴 나선 무늬: 기울어진 띠를 일정 간격으로 (위로 흘러가며 다트가 도는 것처럼 보임)
const STRIPES = Array.from({ length: 10 }, (_, i) => i * 22 - 40);

export default function HeroIntro() {
  return (
    <div className="hero-dart" aria-hidden="true">
      {/* 다트가 박혀 들어가는 가로선 */}
      <span className="hero-dart__line" />

      {/* 선 아래로 들어간 부분은 잘려서 안 보임 */}
      <div className="hero-dart__clip">
        <svg className="hero-dart__body" viewBox="0 0 110 250">
          <defs>
            <clipPath id="hero-dart-barrel">
              <rect x="38" y="70" width="34" height="122" rx="6" />
            </clipPath>
          </defs>
          {/* 깃 */}
          <path className="hero-dart__flights" d="M55 4 L82 20 L82 66 L55 54 L28 66 L28 20 Z" fill="#ffffff" />
          {/* 몸통 + 나선 무늬 */}
          <rect x="38" y="70" width="34" height="122" rx="6" fill="#ffffff" />
          <g clipPath="url(#hero-dart-barrel)">
            <g className="hero-dart__stripes">
              {STRIPES.map((y) => (
                <path key={y} d={`M30 ${y + 84} L80 ${y + 64} L80 ${y + 72} L30 ${y + 92} Z`} fill="#ebc7d6" />
              ))}
            </g>
          </g>
          {/* 바늘 끝 */}
          <path d="M42 190 L68 190 L55 244 Z" fill="#ffffff" />
        </svg>
      </div>

      {/* 위에서 내려다본 조준 과녁 마크 (마지막에 남음) */}
      <svg className="hero-dart__mark" viewBox="0 0 80 80">
        <circle cx="40" cy="40" r="38" fill="#ffffff" />
        <circle cx="40" cy="40" r="22" fill="none" stroke="#ebc7d6" strokeWidth="4" />
        <path d="M40 12 V28 M40 52 V68 M12 40 H28 M52 40 H68" stroke="#ebc7d6" strokeWidth="5" strokeLinecap="round" />
        <circle cx="40" cy="40" r="4" fill="#ebc7d6" />
      </svg>
    </div>
  );
}
