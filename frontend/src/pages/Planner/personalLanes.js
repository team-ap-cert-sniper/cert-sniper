/**
 * 개인 일정 줄 쌓기: 개인 일정은 날짜가 겹쳐도 되고, 겹치면 위층으로 쌓는다 (같은 날 최대 5층).
 * 자격증 일정은 지금처럼 같은 자격증 안에서 겹칠 수 없다 (ScheduleModal의 findOverlap)
 */
export const MAX_PERSONAL_LANES = 5;

/**
 * 일정바마다 층 번호 (0이 맨 아래). 시작일이 빠른 것부터(같으면 먼저 만든 것부터) 비어 있는 가장 아래층에 놓는다.
 * 이렇게 놓으면 층 수는 같은 날 겹친 일정바 수의 최댓값과 같다
 * bars: [{ id, start_date, end_date }] → Map(id → 층)
 */
export function assignLanes(bars) {
  const sorted = [...bars].sort((a, b) => a.start_date.localeCompare(b.start_date) || a.id - b.id);
  const laneEnds = []; // 층마다 마지막으로 놓인 일정바의 종료일
  const lanes = new Map();
  sorted.forEach((bar) => {
    let lane = laneEnds.findIndex((end) => end < bar.start_date);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = bar.end_date;
    lanes.set(bar.id, lane);
  });
  return lanes;
}

/**
 * 같은 날에 가장 많이 겹친 날짜와 그 수 (일정 수정 창에서 5층을 넘는지 검사)
 * ranges: [{ start, end }] (YYYY-MM-DD, end 포함) → { count, date }
 */
export function maxOverlap(ranges) {
  const events = [];
  ranges.forEach(({ start, end }) => {
    events.push([start, 1]);
    events.push([`${end}~`, -1]); // 종료일 다음에 빠지도록 (같은 날 시작하는 일정과도 겹친 것으로 센다)
  });
  events.sort((a, b) => a[0].localeCompare(b[0]) || b[1] - a[1]);
  let current = 0;
  let best = { count: 0, date: null };
  events.forEach(([key, delta]) => {
    current += delta;
    if (current > best.count) best = { count: current, date: key };
  });
  return best;
}
