import { useEffect, useRef, useState } from 'react';
import { deleteBar, getPlanner } from '@/api/plannerApi';
import ConfirmModal from '@/components/common/ConfirmModal';
import ScheduleModal from '@/pages/Planner/components/ScheduleModal';
import TimelineBar from '@/pages/Planner/components/TimelineBar';
import { VIEW_DAYS, addDays, diffDays, todayString, weekStart, weekdayOf } from '@/pages/Planner/plannerDate';

/** 같은 제목의 일정바는 한 과목 줄로 묶는다 (예: 오답 복습 여러 번). 먼저 시작하는 과목이 위 */
function groupBySubject(bars) {
  const rows = new Map();
  [...bars]
    .sort((a, b) => a.start_date.localeCompare(b.start_date) || a.id - b.id)
    .forEach((bar) => {
      if (!rows.has(bar.title)) rows.set(bar.title, []);
      rows.get(bar.title).push(bar);
    });
  return [...rows.entries()].map(([title, items]) => ({ title, bars: items }));
}

/**
 * 과목 줄이 주마다 바뀌지 않게, 보이는 주 앞뒤 약 반년의 일정을 함께 불러온다 (서버 최대 1년).
 * 90일 단위 구간마다 한 번만 불러와서 주를 넘길 때마다 다시 부르지 않는다
 */
const BUCKET_DAYS = 90;
const BUCKET_BASE = '1970-01-04'; // 일요일
const FETCH_BEFORE = 150;
const FETCH_AFTER = 215;
const bucketOf = (date) => addDays(BUCKET_BASE, Math.floor(diffDays(BUCKET_BASE, date) / BUCKET_DAYS) * BUCKET_DAYS);

/** 끌어서 주 넘기기: 너비의 18% 넘게 끌면 넘어가고, 넘어가는 애니메이션 시간 */
const SWIPE_RATIO = 0.18;
const SWIPE_MS = 220;
const DRAG_START_PX = 8;

/**
 * 끌어서 넘길 때 옆 주가 이어서 보이도록 지난주·이번 주·다음 주 3주를 한 줄(띠)로 그리고, 가운데 주만 보여 준다
 */
const STRIP_DAYS = VIEW_DAYS * 3;
/** 학습 과목 줄 수 (비어 있어도 이만큼 빈 줄을 깐다) */
const SUBJECT_ROWS = 5;

const overlaps = (bar, from, to) => bar.start_date <= to && bar.end_date >= from;

/** 3주 띠 안에서 일정바가 차지하는 칸 (띠 밖으로 이어지면 그쪽 모서리를 각지게) */
function placeOf(bar, stripStart) {
  const start = diffDays(stripStart, bar.start_date);
  const end = diffDays(stripStart, bar.end_date);
  return {
    startColumn: Math.max(start, 0),
    endColumn: Math.min(end, STRIP_DAYS - 1),
    cutStart: start < 0,
    cutEnd: end > STRIP_DAYS - 1,
  };
}

/**
 * 학습 일정 타임라인 (CF-04-04·05). 선택한 날짜가 있는 1주(일~토)를 보여 준다.
 * 줄: 고른 목표 자격증의 학습 과목(최대 5) + 맨 아래 개인 일정 한 줄
 */
export default function Timeline({
  targetExam,
  refreshKey = 0,
  examColors = [],
  selectedDate,
  onSelectDate,
  onExamChanged,
  onScheduleChanged,
  onAddExam,
}) {
  const viewStart = weekStart(selectedDate);
  const stripStart = addDays(viewStart, -VIEW_DAYS);
  const stripEnd = addDays(stripStart, STRIP_DAYS - 1);
  const [reloadCount, setReloadCount] = useState(0);
  const bucket = bucketOf(viewStart);
  const requestKey = `${bucket}#${reloadCount}#${refreshKey}`;
  const [result, setResult] = useState({ key: null, data: null, error: '' });
  const [deleting, setDeleting] = useState(null);
  // 수정 창: { personal: false, title, addNew } 또는 { personal: true }
  const [editing, setEditing] = useState(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let ignore = false;
    getPlanner(addDays(bucket, -FETCH_BEFORE), addDays(bucket, FETCH_AFTER))
      .then((data) => {
        if (!ignore) setResult({ key: requestKey, data, error: '' });
      })
      .catch(() => {
        if (!ignore)
          setResult({ key: requestKey, data: null, error: '일정을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.' });
      });
    return () => {
      ignore = true;
    };
  }, [bucket, requestKey]);

  // 처음 한 번만 '불러오는 중'. 구간이 바뀌어 다시 불러오는 동안에는 이미 불러온 일정을 그대로 보여 준다
  // (불러온 범위가 넉넉해서 넘긴 주도 대부분 이미 들어 있다 → 주를 넘길 때 화면이 비지 않게)
  const loading = result.key === null;

  // ===== 끌어서(마우스·트랙패드) 주 넘기기 =====
  const gridRef = useRef(null);
  const daysRef = useRef(null);
  const gesture = useRef({ down: false, active: false, startX: 0, wheelDx: 0, wheelTimer: null, busy: false });
  const suppressClick = useRef(false);
  const [swipe, setSwipe] = useState({ dx: 0, animate: false });

  /** 보이는 1주의 너비 (최대 이만큼만 끌 수 있다) */
  const weekWidth = () => daysRef.current?.offsetWidth || 1;
  const clampDx = (dx) => Math.max(-weekWidth(), Math.min(weekWidth(), dx));

  /**
   * 손을 뗐을 때: 충분히 끌었으면 옆 주가 다 보일 때까지 밀고, 끝나면 그 주를 가운데로 다시 그린다
   * (띠를 제자리로 돌리면서 날짜를 바꾸므로 화면은 그대로 이어진다). 아니면 제자리로
   */
  const finishSwipe = (dx) => {
    const width = weekWidth();
    const direction = Math.abs(dx) > width * SWIPE_RATIO ? (dx < 0 ? 1 : -1) : 0; // 1 = 다음 주
    if (direction === 0) {
      setSwipe({ dx: 0, animate: true });
      return;
    }
    const g = gesture.current;
    g.busy = true;
    setSwipe({ dx: -direction * width, animate: true });
    window.setTimeout(() => {
      onSelectDate(addDays(selectedDate, direction * 7));
      setSwipe({ dx: 0, animate: false });
      // 트랙패드 관성 스크롤이 한 번 더 넘기지 않게 잠깐 쉰다
      window.setTimeout(() => {
        g.busy = false;
      }, 400);
    }, SWIPE_MS);
  };

  /** ‹ › 버튼: 끌어서 넘긴 것과 똑같이 옆 주로 넘어간다 (1 = 다음 주, -1 = 지난주) */
  const moveWeek = (direction) => {
    if (gesture.current.busy) return;
    finishSwipe(-direction * weekWidth());
  };

  const onPointerDown = (event) => {
    if (event.button !== 0 || gesture.current.busy) return;
    Object.assign(gesture.current, { down: true, active: false, startX: event.clientX });
  };
  const onPointerMove = (event) => {
    const g = gesture.current;
    if (!g.down) return;
    const dx = event.clientX - g.startX;
    if (!g.active) {
      if (Math.abs(dx) < DRAG_START_PX) return;
      g.active = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    setSwipe({ dx: clampDx(dx), animate: false });
  };
  const onPointerUp = (event) => {
    const g = gesture.current;
    if (!g.down) return;
    g.down = false;
    if (!g.active) return;
    g.active = false;
    suppressClick.current = true; // 끌기 끝에 생기는 클릭은 무시
    finishSwipe(clampDx(event.clientX - g.startX));
  };
  const onClickCapture = (event) => {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.stopPropagation();
    event.preventDefault();
  };

  // 트랙패드 두 손가락 가로 스크롤 (브라우저 뒤로 가기 대신 주 넘기기)
  useEffect(() => {
    const element = gridRef.current;
    if (!element) return undefined;
    const onWheel = (event) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      const g = gesture.current;
      if (g.busy) return;
      g.wheelDx = clampDx(g.wheelDx - event.deltaX);
      setSwipe({ dx: g.wheelDx, animate: false });
      window.clearTimeout(g.wheelTimer);
      g.wheelTimer = window.setTimeout(() => {
        const dx = g.wheelDx;
        g.wheelDx = 0;
        finishSwipe(dx);
      }, 120);
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  });
  const data = result.data;
  const days = Array.from({ length: STRIP_DAYS }, (_, i) => addDays(stripStart, i));
  const today = todayString();
  const selectedColumn = diffDays(stripStart, selectedDate);

  const examBars = targetExam ? (data?.bars ?? []).filter((bar) => bar.target_exam_id === targetExam.id) : [];
  const subjectRows = groupBySubject(examBars);
  const personalById = new Map((data?.personal_schedules ?? []).map((schedule) => [schedule.id, schedule]));
  // 개인 일정은 회원마다 하나 (목표 자격증 5 + 개인 일정 1)
  const personalSchedule = data?.personal_schedules?.[0] ?? null;
  const usedColors = new Set(
    [...examColors, ...(data?.personal_schedules ?? []).map((schedule) => schedule.display_color)].map((color) =>
      color.toUpperCase(),
    ),
  );
  const personalBars = (data?.bars ?? []).filter(
    (bar) => bar.personal_schedule_id !== null && overlaps(bar, stripStart, stripEnd),
  );

  /** 과목 삭제: 그 과목의 일정바를 모두 지운다 (세부 일정은 DB에서 같이 삭제) */
  const confirmDelete = async () => {
    const row = deleting;
    setDeleting(null);
    try {
      await Promise.all(row.bars.map((bar) => deleteBar(bar.id)));
      setActionError('');
    } catch (e) {
      setActionError(e.response?.data?.message ?? '과목을 삭제하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setReloadCount((count) => count + 1);
      onScheduleChanged();
    }
  };

  // 세로줄: 사이드바·날짜 칸에서 고른 날짜를 따라 움직인다 (오늘은 날짜 칸 밑줄)
  const todayLine = <span className="timeline__today-line" style={{ gridColumn: selectedColumn + 1 }} />;

  return (
    <section className="planner-card timeline">
      <div
        ref={gridRef}
        className={`timeline__grid${swipe.dx !== 0 && !swipe.animate ? ' is-dragging' : ''}`}
        style={{ '--swipe-x': `${swipe.dx}px`, '--swipe-ms': swipe.animate ? `${SWIPE_MS}ms` : '0ms' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={onClickCapture}
      >
        <div className="timeline__head-title">학습 과목</div>
        <div className="timeline__days" ref={daysRef}>
          <button
            type="button"
            className="timeline__nav timeline__nav--prev"
            onClick={() => moveWeek(-1)}
            aria-label="지난주"
            title="지난주 (옆으로 끌어서 넘길 수도 있어요)"
          >
            ‹
          </button>
          <button
            type="button"
            className="timeline__nav timeline__nav--next"
            onClick={() => moveWeek(1)}
            aria-label="다음 주"
            title="다음 주 (옆으로 끌어서 넘길 수도 있어요)"
          >
            ›
          </button>
          <div className="timeline__strip">
            {days.map((date, index) => {
              // 주의 첫 칸과 1일에만 월 표시
              const showMonth = index % VIEW_DAYS === 0 || date.endsWith('-01');
              const className = [
                'timeline__day',
                weekdayOf(date) === 0 && 'is-sunday',
                weekdayOf(date) === 6 && 'is-saturday',
                date === today && 'is-today',
                date === selectedDate && 'is-selected',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <button key={date} type="button" className={className} onClick={() => onSelectDate(date)}>
                  <span className="timeline__month">{showMonth ? `${Number(date.slice(5, 7))}월` : ''}</span>
                  <span className="timeline__date">{Number(date.slice(8, 10))}</span>
                </button>
              );
            })}
          </div>
        </div>

        {subjectRows.map((row) => (
          <div key={row.title} className="timeline__row">
            <div className="timeline__row-head">
              <span className="timeline__row-title" title={row.title}>
                {row.title}
              </span>
              <button
                type="button"
                className="timeline__row-action timeline__row-action--edit"
                onClick={() => setEditing({ personal: false, title: row.title })}
                aria-label={`${row.title} 수정`}
                title="수정"
              >
                ✎
              </button>
              <button
                type="button"
                className="timeline__row-action timeline__row-action--delete"
                onClick={() => setDeleting(row)}
                aria-label={`${row.title} 삭제`}
                title="삭제"
              >
                🗑
              </button>
            </div>
            <div className="timeline__track">
              <div className="timeline__strip">
                {todayLine}
                {row.bars
                  .filter((bar) => overlaps(bar, stripStart, stripEnd))
                  .map((bar) => (
                    <TimelineBar
                      key={bar.id}
                      bar={bar}
                      color={targetExam.display_color}
                      viewStart={viewStart}
                      stripStart={stripStart}
                      {...placeOf(bar, stripStart)}
                    />
                  ))}
              </div>
            </div>
          </div>
        ))}

        {/* 빈 줄: 과목이 5개보다 적으면 빈 줄을 깔고, 첫 빈 줄에 + (자격증 없으면 자격증 추가, 있으면 과목 추가) */}
        {Array.from({ length: Math.max(0, SUBJECT_ROWS - subjectRows.length) }, (_, index) => (
          <div key={`empty-${index}`} className="timeline__row timeline__row--empty">
            <div className="timeline__row-head">
              {index === 0 && !loading && (
                <button
                  type="button"
                  className="timeline__row-add"
                  onClick={() =>
                    targetExam ? setEditing({ personal: false, title: null, addNew: true }) : onAddExam()
                  }
                  aria-label={targetExam ? '학습 과목 추가' : '목표 자격증 추가'}
                  title={targetExam ? '학습 과목 추가' : '목표 자격증 추가'}
                >
                  +
                </button>
              )}
            </div>
            <div className="timeline__track">
              <div className="timeline__strip">{todayLine}</div>
            </div>
          </div>
        ))}

        {/* 개인 일정: 모든 개인 일정을 한 줄에 */}
        <div className="timeline__row timeline__row--personal">
          <div className="timeline__row-head">
            <span className="timeline__row-title">{personalSchedule?.name ?? '개인 일정'}</span>
            <button
              type="button"
              className="timeline__row-action timeline__row-action--edit"
              onClick={() => setEditing({ personal: true })}
              aria-label="개인 일정 수정"
              title="수정"
            >
              ✎
            </button>
          </div>
          <div className="timeline__track">
            <div className="timeline__strip">
              {todayLine}
              {personalBars.map((bar) => {
                const schedule = personalById.get(bar.personal_schedule_id);
                return (
                  <TimelineBar
                    key={bar.id}
                    bar={bar}
                    color={schedule?.display_color}
                    label={
                      bar.is_single_day ? (bar.milestones.find((ms) => !ms.is_rest)?.content ?? bar.title) : bar.title
                    }
                    viewStart={viewStart}
                    stripStart={stripStart}
                    {...placeOf(bar, stripStart)}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {loading && <p className="timeline__message">일정을 불러오는 중입니다.</p>}
      {!loading && result.error && <p className="timeline__message timeline__message--error">{result.error}</p>}
      {actionError && <p className="timeline__message timeline__message--error">{actionError}</p>}

      {editing && (editing.personal || targetExam) && (
        <ScheduleModal
          targetExam={editing.personal ? null : targetExam}
          personalSchedule={editing.personal ? personalSchedule : null}
          bars={
            editing.personal
              ? (data?.bars ?? []).filter((bar) => personalSchedule && bar.personal_schedule_id === personalSchedule.id)
              : examBars
          }
          focusTitle={editing.title}
          startWithNewCard={Boolean(editing.addNew)}
          usedColors={usedColors}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setReloadCount((count) => count + 1);
            onExamChanged();
            onScheduleChanged();
          }}
        />
      )}

      {deleting && (
        <ConfirmModal
          message={`'${deleting.title}' 과목을 삭제할까요? 이 과목의 일정과 세부 일정이 모두 삭제되고 되돌릴 수 없습니다.`}
          confirmText="삭제"
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </section>
  );
}
