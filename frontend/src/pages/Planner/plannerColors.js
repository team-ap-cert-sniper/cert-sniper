/** 고를 수 있는 일정 색 8가지 (피그마 시안). 앞 6색은 AI 자동 색과 같음 */
export const PLANNER_COLORS = ['#D97B8F', '#B46A7B', '#DED5A7', '#A7BFA7', '#8FB3C9', '#7B8FB8', '#B9B0C9', '#C9CBD6'];

/** 타임라인 일정바는 색을 70% 불투명도로 칠한다 (뒤 격자선이 살짝 비치게). ◆·글자는 그대로 */
export const barFill = (color) => (/^#[0-9A-Fa-f]{6}$/.test(color ?? '') ? `${color}B3` : color);

/** 이미 쓰는 색(대문자 Set)을 피해서 첫 번째 남은 색 */
export const firstUnusedColor = (usedColors) =>
  PLANNER_COLORS.find((color) => !usedColors.has(color)) ?? PLANNER_COLORS[0];
