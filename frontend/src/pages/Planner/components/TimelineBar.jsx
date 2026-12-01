import { barFill } from '@/pages/Planner/plannerColors';
import { VIEW_DAYS, addDays, diffDays, monthDay } from '@/pages/Planner/plannerDate';

/** 그려 둔 3주 띠 안의 세부 일정을 날짜별로 묶는다 (쉬는 날은 빼고) */
function pointsInStrip(bar, stripStart) {
  const from = stripStart;
  const to = addDays(stripStart, VIEW_DAYS * 3 - 1);
  const byDate = new Map();
  bar.milestones
    .filter((milestone) => !milestone.is_rest && milestone.point_date >= from && milestone.point_date <= to)
    .forEach((milestone) => {
      if (!byDate.has(milestone.point_date)) byDate.set(milestone.point_date, []);
      byDate.get(milestone.point_date).push(milestone.content);
    });
  return [...byDate.entries()].map(([date, items]) => ({ date, items }));
}

/**
 * 타임라인의 일정바 한 칸 (CF-04-05)
 * - 기간 일정: 바 + 세부 일정 날짜마다 ◆ (◆에 마우스를 올리면 그날 할 일 말풍선)
 * - 당일 일정: 바 없이 ◆ 하나
 * startColumn·endColumn: 3주 띠 안에서 차지하는 칸 (0부터), cutStart·cutEnd: 띠 밖으로 이어지면 그쪽 모서리를 각지게
 * viewStart: 가운데(보이는) 주의 시작일 — 오른쪽 끝 날짜의 팝업·말풍선 방향을 정할 때 쓴다
 * label: 바 위에 적을 이름 (개인 일정 줄처럼 한 줄에 여러 일정이 섞일 때만)
 */
export default function TimelineBar({
  bar,
  color,
  label,
  viewStart,
  stripStart,
  startColumn,
  endColumn,
  cutStart,
  cutEnd,
}) {
  const span = endColumn - startColumn + 1;
  const totalDays = diffDays(bar.start_date, bar.end_date) + 1;
  const period = bar.is_single_day
    ? monthDay(bar.start_date)
    : `${monthDay(bar.start_date)} ~ ${monthDay(bar.end_date)} (${totalDays}일)`;

  const points = pointsInStrip(bar, stripStart);
  // 팝업은 '화면에 보이는 부분'에 붙인다 (지난주·다음 주로 이어진 긴 바는 앞·뒤가 화면 밖이라서)
  const viewColumn = diffDays(stripStart, viewStart); // 띠에서 보이는 주가 시작하는 칸 (7)
  const visibleFrom = Math.max(startColumn, viewColumn);
  const visibleTo = Math.min(endColumn, viewColumn + VIEW_DAYS - 1);
  const alignRight = visibleFrom - viewColumn >= 4; // 보이는 주의 오른쪽 끝이면 왼쪽으로 펼친다
  const popupStyle = alignRight
    ? { left: 'auto', right: `calc(${((endColumn - visibleTo) / span) * 100}% + 8px)` }
    : { left: `calc(${((visibleFrom - startColumn) / span) * 100}% + 8px)`, right: 'auto' };
  const diamonds = bar.is_single_day
    ? [{ date: bar.start_date, items: points.length > 0 ? points.flatMap((point) => point.items) : [bar.title] }]
    : points;

  const className = ['timeline-bar', cutStart && 'is-cut-start', cutEnd && 'is-cut-end'].filter(Boolean).join(' ');

  return (
    <div
      className={`timeline-bar__wrap${bar.is_single_day ? ' is-single' : ''}${alignRight ? ' is-right' : ''}`}
      style={{ gridColumn: `${startColumn + 1} / ${endColumn + 2}` }}
    >
      {label && <span className="timeline-bar__label">{label}</span>}

      {!bar.is_single_day && (
        <>
          <div
            className={className}
            style={{ background: barFill(color) }}
            tabIndex={0}
            aria-label={`${bar.title} ${period}`}
          />
          <div className="timeline-bar__popup" role="tooltip" style={popupStyle}>
            <p className="timeline-bar__popup-title">{bar.title}</p>
            <p className="timeline-bar__popup-meta">
              {period} · {bar.source === 'AI' ? 'AI 생성' : '직접 추가'}
            </p>
          </div>
        </>
      )}

      {diamonds.map((point) => {
        const day = diffDays(viewStart, point.date);
        const column = diffDays(stripStart, point.date) - startColumn;
        return (
          <span
            key={point.date}
            // 오른쪽 끝 날짜는 말풍선을 왼쪽으로 펼쳐서 잘리지 않게
            className={`timeline-ms${day >= VIEW_DAYS - 2 ? ' is-right' : ''}`}
            style={{ left: `${((column + 0.5) / span) * 100}%` }}
            tabIndex={0}
            aria-label={`${monthDay(point.date)} ${point.items.join(', ')}`}
          >
            <span className="timeline-ms__shape" style={{ background: color }} />
            <span className="timeline-ms__bubble" role="tooltip">
              <span className="timeline-ms__date">{monthDay(point.date)}</span>
              {point.items.map((item, index) => (
                <span key={`${index}-${item}`} className="timeline-ms__item">
                  {item}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </div>
  );
}
