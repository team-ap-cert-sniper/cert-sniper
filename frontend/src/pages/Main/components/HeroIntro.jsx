import '@/styles/hero-intro.css';

/*
 * 메인 히어로 애니메이션 (담당: 유다연) - 픽셀(도트) 스타일. 문구 폰트(DOS이야기)와 맞춤
 * 헤더 · 스크롤 진행 바는 건드리지 않고, 첫 화면(히어로) 안에서만 진행된다.
 * ① Target. Track. Triumph.가 뚝뚝 끊기듯 한 줄씩 올라옴
 * → ② 글자 오른쪽에 네모 픽셀로 된 과녁 원이 바깥부터, 12시 방향에서 시계 방향으로 한 칸씩 켜짐
 * → ③ 픽셀 조준선(가로 · 세로)이 한 칸씩 뛰듯 움직이며 따라가다 가운데에 맞춰짐
 * → ④ 명중: 가운데 픽셀이 분홍으로 바뀌고 분홍 픽셀 고리가 두 번 번쩍이며 퍼짐 → ⑤ 완성된 과녁이 그대로 남음
 * 메인 페이지에 들어올 때마다 재생. 움직임은 hero-intro.css (움직임 줄이기 설정이면 마지막 모습만).
 */

const GRID = 25; // 가로 · 세로 칸 수
const CELL = 8; // 한 칸 크기 (viewBox 단위)
const C = (GRID - 1) / 2; // 가운데 칸

// 과녁 원: 반지름(칸) · 켜지기 시작하는 때(초) · 한 바퀴 켜지는 데 걸리는 시간(초)
const RINGS = [
  { r: 11.4, start: 0.6, dur: 0.8 },
  { r: 7.8, start: 1.25, dur: 0.6 },
  { r: 4.3, start: 1.75, dur: 0.45 },
];

// 명중할 때 번쩍이는 분홍 고리 (반지름 · 켜지는 때)
const RIPPLES = [
  { r: 6, at: 3.65 },
  { r: 9.6, at: 3.8 },
];

// 반지름 r 고리에 걸치는 칸들 (12시에서 시계 방향 순서, 0~1)
function ringCells(r) {
  const cells = [];
  for (let y = 0; y < GRID; y += 1) {
    for (let x = 0; x < GRID; x += 1) {
      const dx = x - C;
      const dy = y - C;
      if (Math.abs(Math.hypot(dx, dy) - r) < 0.5) {
        const turn = (Math.atan2(dx, -dy) / (Math.PI * 2) + 1) % 1;
        cells.push({ x, y, turn });
      }
    }
  }
  return cells.sort((a, b) => a.turn - b.turn);
}

const RING_PIXELS = RINGS.flatMap((ring) =>
  ringCells(ring.r).map((cell) => ({ ...cell, delay: ring.start + cell.turn * ring.dur })),
);
const RIPPLE_PIXELS = RIPPLES.flatMap((ripple, i) => ringCells(ripple.r).map((cell) => ({ ...cell, wave: i + 1 })));

// 가운데 점: 십자 모양 5칸
const DOT = [
  [C, C],
  [C - 1, C],
  [C + 1, C],
  [C, C - 1],
  [C, C + 1],
];

const px = (x, y) => ({ x: x * CELL, y: y * CELL, width: CELL, height: CELL });

export default function HeroIntro() {
  return (
    <div className="hero-target" aria-hidden="true">
      <svg className="hero-target__svg" viewBox={`0 0 ${GRID * CELL} ${GRID * CELL}`} shapeRendering="crispEdges">
        {/* 과녁 원 픽셀: 한 칸씩 켜짐 */}
        {RING_PIXELS.map(({ x, y, delay }) => (
          <rect key={`r${x}-${y}`} className="hero-px" style={{ '--d': `${delay}s` }} {...px(x, y)} />
        ))}

        {/* 명중 물결: 분홍 픽셀 고리가 차례로 번쩍 */}
        {RIPPLE_PIXELS.map(({ x, y, wave }) => (
          <rect key={`w${x}-${y}`} className={`hero-px-ripple hero-px-ripple--${wave}`} {...px(x, y)} />
        ))}

        {/* 조준선: 한 칸 굵기, 한 칸씩 뛰듯 움직이다 가운데에 고정 */}
        <g className="hero-px-aim hero-px-aim--x">
          <rect x="0" y={C * CELL} width={GRID * CELL} height={CELL} />
        </g>
        <g className="hero-px-aim hero-px-aim--y">
          <rect x={C * CELL} y="0" width={CELL} height={GRID * CELL} />
        </g>

        {/* 가운데 점: 나타났다가 명중하면 분홍 */}
        {DOT.map(([x, y]) => (
          <rect key={`d${x}-${y}`} className="hero-px-dot" {...px(x, y)} />
        ))}
      </svg>
    </div>
  );
}
