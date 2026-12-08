/** 고를 수 있는 일정 색 8가지 (피그마 시안). 앞 6색은 AI 자동 색과 같음 */
export const PLANNER_COLORS = ['#D97B8F', '#B46A7B', '#DED5A7', '#A7BFA7', '#8FB3C9', '#7B8FB8', '#B9B0C9', '#C9CBD6'];

/** 타임라인 일정바는 색을 70% 불투명도로 칠한다 (뒤 격자선이 살짝 비치게). ◆·글자는 그대로 */
export const barFill = (color) => (/^#[0-9A-Fa-f]{6}$/.test(color ?? '') ? `${color}B3` : color);

/** 이미 쓰는 색(대문자 Set)을 피해서 첫 번째 남은 색 */
export const firstUnusedColor = (usedColors) =>
  PLANNER_COLORS.find((color) => !usedColors.has(color)) ?? PLANNER_COLORS[0];

/**
 * 개인 일정 층별 색: 맨 아래층은 개인 일정 색 그대로, 나머지 층은 흰색을 섞은 연한 색 4가지를 섞인 순서로 쓴다
 * (위로 갈수록 점점 연해지는 그라데이션이 아니라, 이웃한 층끼리 진하기 차이가 커서 잘 구분되게).
 * 같은 색 계열이라 전부 개인 일정으로 보이고, 자격증 색과 겹치지 않는다. 가장 연한 색도 보이도록 55%에서 멈춘다.
 * 순서는 고정이라 같은 층은 언제나 같은 색이다
 */
const LANE_LIGHTEN = [0, 0.42, 0.14, 0.55, 0.28];

export function laneColor(color, lane) {
  const ratio = LANE_LIGHTEN[Math.min(lane, LANE_LIGHTEN.length - 1)];
  if (!ratio || !/^#[0-9A-Fa-f]{6}$/.test(color ?? '')) return color;
  const mixed = [1, 3, 5].map((i) => {
    const value = parseInt(color.slice(i, i + 2), 16);
    return Math.round(value + (255 - value) * ratio)
      .toString(16)
      .padStart(2, '0');
  });
  return `#${mixed.join('').toUpperCase()}`;
}

/**
 * 일정 색 위에 올릴 글자색: 밝은 색(모래 · 연두 · 연회색 등)이면 진한 글씨, 진한 색이면 흰 글씨 (시험 딱지 등)
 */
export function inkOn(color) {
  if (!/^#[0-9A-Fa-f]{6}$/.test(color ?? '')) return '#ffffff';
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.6 ? '#2a1520' : '#ffffff';
}
