/** 고를 수 있는 일정 색: 팀 화면의 분홍·라벤더 톤에 맞춘 8색 (채도·밝기를 비슷하게). 앞 6색은 AI 자동 색과 같음 */
export const PLANNER_COLORS = ['#D98BA6', '#A98BD9', '#7FA3E0', '#6CC3B9', '#F2B36B', '#E88A7D', '#93C08A', '#8C93A8'];

/** 이미 쓰는 색(대문자 Set)을 피해서 첫 번째 남은 색 */
export const firstUnusedColor = (usedColors) =>
  PLANNER_COLORS.find((color) => !usedColors.has(color)) ?? PLANNER_COLORS[0];
