import '@/styles/hero-intro.css';

/*
 * 메인 히어로 인트로 (담당: 유다연) - 처음 디자인(스파이 영화 오프닝)을 픽셀(도트) 스타일로
 * 헤더 · 스크롤 진행 바는 덮지 않고, 첫 화면(히어로) 안에서만 진행된다. 메인 페이지에 들어올 때마다 재생.
 * ① 가로 · 세로 픽셀 조준선이 칸 단위로 뻗어 히어로를 가로지름 → ② 교차점이 뚝뚝 끊기며 옮겨 다니며 추적
 * → ③ 교차점에 네모 픽셀로 된 렌즈 원이 한 칸씩 켜지고 조여지며 조준 완료
 * → ④ 조준 자리부터 네모 타일이 하나씩 하얗게 뒤집히며 히어로를 덮음
 * → ⑤ 흰 화면이 6줄 블라인드로 칸 단위로 좌우 엇갈려 빠짐 → ⑥ Target. Track. Triumph.가 한 줄씩 뚝뚝 올라옴
 * 움직임은 전부 hero-intro.css (움직임 줄이기 설정이면 인트로 없이 글자만).
 */

const BAR_COUNT = 6;

// 렌즈 원: 25칸 격자 위에 반지름 11.4칸 고리 + 네 방향 눈금 + 가운데 점
const GRID = 25;
const CELL = 8;
const C = (GRID - 1) / 2;
const LENS_START = 2.02; // 렌즈 원이 켜지기 시작하는 때(초)
const LENS_DRAW = 0.44; // 한 바퀴 켜지는 데 걸리는 시간(초)

const LENS_RING = [];
for (let y = 0; y < GRID; y += 1) {
  for (let x = 0; x < GRID; x += 1) {
    const dx = x - C;
    const dy = y - C;
    if (Math.abs(Math.hypot(dx, dy) - 11.4) < 0.5) {
      const turn = (Math.atan2(dx, -dy) / (Math.PI * 2) + 1) % 1; // 12시에서 시계 방향
      LENS_RING.push({ x, y, delay: LENS_START + turn * LENS_DRAW });
    }
  }
}
const LENS_MARKS = [
  [C, 1],
  [C, 2],
  [C, GRID - 2],
  [C, GRID - 3],
  [1, C],
  [2, C],
  [GRID - 2, C],
  [GRID - 3, C],
  [C, C],
];

// 하얗게 덮는 타일: 가로 16 × 세로 9칸. 조준 자리(가로 62% · 세로 45%)에서 가까운 타일부터 뒤집힘
const TILE_COLS = 16;
const TILE_ROWS = 9;
const FLASH_START = 2.69;
const FLASH_SPREAD = 0.56;
const AIM = { x: 0.62, y: 0.45 };
const MAX_DIST = Math.hypot(AIM.x, AIM.y + 0.1) * 1.05;
const TILES = Array.from({ length: TILE_COLS * TILE_ROWS }, (_, i) => {
  const col = i % TILE_COLS;
  const row = Math.floor(i / TILE_COLS);
  const dist = Math.hypot((col + 0.5) / TILE_COLS - AIM.x, ((row + 0.5) / TILE_ROWS - AIM.y) * 0.6);
  return { col, row, delay: FLASH_START + Math.min(dist / MAX_DIST, 1) * FLASH_SPREAD };
});

const cell = (x, y) => ({ x: x * CELL, y: y * CELL, width: CELL, height: CELL });

export default function HeroIntro() {
  return (
    <div className="hero-intro" aria-hidden="true">
      {/* ①② 조준선 + 교차점 추적, ③ 교차점의 픽셀 렌즈 원 */}
      <div className="hero-intro__aim">
        <span className="hero-intro__line hero-intro__line--h" />
        <span className="hero-intro__line hero-intro__line--v" />
        <svg className="hero-intro__lens" viewBox={`0 0 ${GRID * CELL} ${GRID * CELL}`} shapeRendering="crispEdges">
          {LENS_RING.map(({ x, y, delay }) => (
            <rect key={`r${x}-${y}`} className="hero-intro__px" style={{ '--d': `${delay}s` }} {...cell(x, y)} />
          ))}
          {LENS_MARKS.map(([x, y]) => (
            <rect
              key={`m${x}-${y}`}
              className="hero-intro__px"
              style={{ '--d': `${LENS_START + LENS_DRAW}s` }}
              {...cell(x, y)}
            />
          ))}
        </svg>
      </div>

      {/* ④ 네모 타일이 하나씩 하얗게 */}
      <div className="hero-intro__tiles">
        {TILES.map(({ col, row, delay }) => (
          <span key={`${col}-${row}`} className="hero-intro__tile" style={{ '--d': `${delay}s` }} />
        ))}
      </div>

      {/* ⑤ 블라인드 6줄 */}
      {Array.from({ length: BAR_COUNT }, (_, i) => (
        <span key={i} className={`hero-intro__bar hero-intro__bar--${i + 1}`} />
      ))}
    </div>
  );
}
