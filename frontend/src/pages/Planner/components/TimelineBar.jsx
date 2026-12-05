import { useState } from 'react';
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

/** 바 위에 적는 일정 이름 최대 글자 수 (넘으면 '…', 전체 이름은 마우스를 올리면 팝업으로) */
const LABEL_MAX = 10;
const shortTitle = (title) => (title.length > LABEL_MAX ? `${title.slice(0, LABEL_MAX)}…` : title);

/** 팝업·말풍선 최대 너비 (planner.css와 같음). 타임라인 안쪽으로 당겨 올 때 쓴다 */
const POPUP_WIDTH = 260;
const BUBBLE_WIDTH = 240;
const EDGE = 8;
const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

/** 보이는 타임라인 영역 (일정바 줄의 오른쪽 칸) */
const trackRect = (element) => element.closest('.timeline__track')?.getBoundingClientRect();

/**
 * 타임라인의 일정바 한 칸 (CF-04-05)
 * - 기간 일정: 바 + 세부 일정 날짜마다 ◆ (◆에 마우스를 올리면 그날 할 일 말풍선)
 * - 당일 일정: 바 없이 ◆ 하나
 * startColumn·endColumn: 3주 띠 안에서 차지하는 칸 (0부터), cutStart·cutEnd: 띠 밖으로 이어지면 그쪽 모서리를 각지게
 * viewStart: 가운데(보이는) 주의 시작일 — 오른쪽 끝 날짜의 팝업·말풍선 방향을 정할 때 쓴다
 * color: ◆ 색 (일정 색), barColor: 바 색 (개인 일정 층마다 연하게, 없으면 color)
 * row: 띠 안의 몇 번째 칸에 놓을지 (개인 일정이 겹쳐 쌓일 때, 없으면 첫 칸)
 * showTitle: 바 바로 위에 일정 이름을 작게 적는다 (자격증 줄만. 10자가 넘거나 바가 짧으면 '…'로 줄임,
 *   개인 일정은 층이 쌓여 자리가 없어서 이름 없이 마우스를 올리면 뜨는 팝업으로 본다)
 */
export default function TimelineBar({
  bar,
  color,
  barColor,
  viewStart,
  stripStart,
  startColumn,
  endColumn,
  cutStart,
  cutEnd,
  row,
  showTitle = false,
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
  // 이름은 바의 보이는 부분 왼쪽 끝에서 시작하고, 보이는 부분 폭을 넘지 않게 (안 보이는 바면 바 전체 기준)
  const labelFrom = visibleTo >= visibleFrom ? visibleFrom : startColumn;
  const labelTo = visibleTo >= visibleFrom ? visibleTo : endColumn;
  const labelStyle = {
    left: `calc(${((labelFrom - startColumn) / span) * 100}% + 8px)`,
    maxWidth: `calc(${((labelTo - labelFrom + 1) / span) * 100}% - 12px)`,
  };
  const diamonds = bar.is_single_day
    ? [{ date: bar.start_date, items: points.length > 0 ? points.flatMap((point) => point.items) : [bar.title] }]
    : points;

  const className = ['timeline-bar', cutStart && 'is-cut-start', cutEnd && 'is-cut-end'].filter(Boolean).join(' ');

  /**
   * 마우스를 올린 자리에 팝업·말풍선을 띄우고, 타임라인 밖(왼쪽 이름 칸·오른쪽 끝)으로 나가면 안쪽으로 당겨 온다.
   * 끌거나 스크롤해서 칸 중간에 멈춰도 마우스를 올린 곳은 항상 보이는 곳이라 잘리지 않는다
   */
  const [popupLeft, setPopupLeft] = useState(null);
  const [bubbles, setBubbles] = useState({});
  const placePopup = (event) => {
    const track = trackRect(event.currentTarget);
    if (!track) return;
    const wrap = event.currentTarget.parentElement.getBoundingClientRect();
    const left = clamp(event.clientX - 24, track.left + EDGE, track.right - POPUP_WIDTH - EDGE);
    setPopupLeft(left - wrap.left);
  };
  const placeBubble = (date) => (event) => {
    const track = trackRect(event.currentTarget);
    if (!track) return;
    const diamond = event.currentTarget.getBoundingClientRect();
    const center = diamond.left + diamond.width / 2;
    const left = clamp(center - 12, track.left + EDGE, track.right - BUBBLE_WIDTH - EDGE);
    const tail = clamp(center - left - 5, 6, BUBBLE_WIDTH - 16); // 꼬리는 ◆를 가리키게
    setBubbles((prev) => ({ ...prev, [date]: { left: left - diamond.left, tail } }));
  };

  return (
    <div
      className={`timeline-bar__wrap${bar.is_single_day ? ' is-single' : ''}${alignRight && popupLeft === null ? ' is-right' : ''}`}
      style={{ gridColumn: `${startColumn + 1} / ${endColumn + 2}`, gridRow: row }}
    >
      {!bar.is_single_day && (
        <>
          <div
            className={className}
            style={{ background: barFill(barColor ?? color) }}
            onMouseEnter={placePopup}
            tabIndex={0}
            aria-label={`${bar.title} ${period}`}
          />
          {showTitle && (
            <span className="timeline-bar__label" style={labelStyle} aria-hidden="true">
              {shortTitle(bar.title)}
            </span>
          )}
          <div
            className="timeline-bar__popup"
            role="tooltip"
            style={popupLeft === null ? popupStyle : { left: `${popupLeft}px`, right: 'auto' }}
          >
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
        const placed = bubbles[point.date];
        return (
          <span
            key={point.date}
            // 오른쪽 끝 날짜는 말풍선을 왼쪽으로 펼쳐서 잘리지 않게
            className={`timeline-ms${!placed && day >= VIEW_DAYS - 2 ? ' is-right' : ''}`}
            style={{ left: `${((column + 0.5) / span) * 100}%` }}
            onMouseEnter={placeBubble(point.date)}
            tabIndex={0}
            aria-label={`${monthDay(point.date)} ${point.items.join(', ')}`}
          >
            <span className="timeline-ms__shape" style={{ background: color }} />
            <span
              className="timeline-ms__bubble"
              role="tooltip"
              style={
                placed
                  ? { left: `${placed.left}px`, right: 'auto', transform: 'none', '--tail-x': `${placed.tail}px` }
                  : undefined
              }
            >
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
