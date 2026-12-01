/** 고를 수 있는 일정 색: 빔프로젝터에서도 서로 잘 구분되는 선명한 8색. 앞 6색은 AI 자동 색과 같음 */
export const PLANNER_COLORS = ['#E0699A', '#8C68DE', '#4D8BE6', '#2BAFA2', '#EFA23A', '#E5645A', '#68B05B', '#6C7690'];

/** 이미 쓰는 색(대문자 Set)을 피해서 첫 번째 남은 색 */
export const firstUnusedColor = (usedColors) =>
  PLANNER_COLORS.find((color) => !usedColors.has(color)) ?? PLANNER_COLORS[0];
