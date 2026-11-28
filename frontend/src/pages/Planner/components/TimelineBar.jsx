import { VIEW_DAYS, addDays, diffDays, monthDay } from '@/pages/Planner/plannerDate';

/** 보이는 주 안의 세부 일정을 날짜별로 묶는다 (쉬는 날은 빼고) */
function pointsInView(bar, viewStart) {
  const viewEnd = addDays(viewStart, VIEW_DAYS - 1);
  const byDate = new Map();
  bar.milestones
    .filter((milestone) => !milestone.is_rest && milestone.point_date >= viewStart && milestone.point_date <= viewEnd)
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
 * startColumn·endColumn: 보이는 1주 안에서 차지하는 칸 (0부터), cutStart·cutEnd: 주 밖으로 이어지면 그쪽 모서리를 각지게
 * label: 바 위에 적을 이름 (개인 일정 줄처럼 한 줄에 여러 일정이 섞일 때만)
 */
export default function TimelineBar({ bar, color, label, viewStart, startColumn, endColumn, cutStart, cutEnd }) {
  const span = endColumn - startColumn + 1;
  const totalDays = diffDays(bar.start_date, bar.end_date) + 1;
  const period = bar.is_single_day
    ? monthDay(bar.start_date)
    : `${monthDay(bar.start_date)} ~ ${monthDay(bar.end_date)} (${totalDays}일)`;

  const points = pointsInView(bar, viewStart);
  const diamonds = bar.is_single_day
    ? [{ date: bar.start_date, items: points.length > 0 ? points.flatMap((point) => point.items) : [bar.title] }]
    : points;

  const className = ['timeline-bar', cutStart && 'is-cut-start', cutEnd && 'is-cut-end'].filter(Boolean).join(' ');

  return (
    <div
      className={`timeline-bar__wrap${bar.is_single_day ? ' is-single' : ''}`}
      style={{ gridColumn: `${startColumn + 1} / ${endColumn + 2}` }}
    >
      {label && <span className="timeline-bar__label">{label}</span>}

      {!bar.is_single_day && (
        <>
          <div className={className} style={{ background: color }} tabIndex={0} aria-label={`${bar.title} ${period}`} />
          <div className="timeline-bar__popup" role="tooltip">
            <p className="timeline-bar__popup-title">{bar.title}</p>
            <p className="timeline-bar__popup-meta">
              {period} · {bar.source === 'AI' ? 'AI 생성' : '직접 추가'}
            </p>
          </div>
        </>
      )}

      {diamonds.map((point) => {
        const column = diffDays(viewStart, point.date) - startColumn;
        return (
          <span
            key={point.date}
            className="timeline-ms"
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
