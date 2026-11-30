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

/** 이만큼 움직여야 끌기로 본다 (그보다 적으면 클릭), ‹ › 버튼으로 7일 넘길 때 움직이는 시간 */
const DRAG_START_PX = 8;
const MOVE_MS = 260;

/** 날짜 ↔ 숫자 (BUCKET_BASE부터 며칠째). 보이는 위치를 소수로 다루기 위해 쓴다 */
const toDay = (date) => diffDays(BUCKET_BASE, date);
const fromDay = (day) => addDays(BUCKET_BASE, day);

/**
 * 끌거나 스크롤하는 동안 앞뒤 날짜가 이어서 보이도록, 보이는 7일 앞뒤로 7일씩 더해 21일을 한 줄(띠)로 그리고
 * 가운데 7일만 보여 준다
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
  calendarPick = 0,
  onSelectDate,
  onExamChanged,
  onScheduleChanged,
  onAddExam,
}) {
  /**
   * 보이는 범위의 왼쪽 끝 (BUCKET_BASE부터 며칠째, 소수면 칸 중간에서 멈춘 상태).
   * 끌기·스크롤로 움직인 자리에 그대로 멈추고, 선택 날짜와는 따로 움직인다
   */
  const [position, setPosition] = useState(() => toDay(weekStart(selectedDate)));
  /**
   * 선택 날짜가 바뀌거나 작은 캘린더에서 날짜를 누르면(같은 날짜를 다시 눌러도) 그 날짜가 화면에 다 보이는지 보고,
   * 아니면 그 날짜가 있는 주(일~토)로 옮긴다. 타임라인 날짜 칸을 누른 경우는 이미 보이므로 그대로
   */
  const pickKey = `${selectedDate}#${calendarPick}`;
  const [shownPick, setShownPick] = useState(pickKey);
  if (pickKey !== shownPick) {
    setShownPick(pickKey);
    const day = toDay(selectedDate);
    if (day < position || day + 1 > position + VIEW_DAYS) setPosition(toDay(weekStart(selectedDate)));
  }
  const firstDay = Math.floor(position);
  const shift = position - firstDay; // 칸 중간에 멈췄을 때 왼쪽 칸이 가려진 비율 (0~1)
  const viewStart = fromDay(firstDay);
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

  // ===== 끌기(마우스)·가로 스크롤(트랙패드)로 날짜 넘기기: 움직인 만큼 이동하고 그 자리에 멈춘다 =====
  const gridRef = useRef(null);
  const daysRef = useRef(null);
  const gesture = useRef({ down: false, active: false, startX: 0, startPosition: 0, target: 0 });
  const animation = useRef(null);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);

  /** 날짜 한 칸의 너비 (px) */
  const dayWidth = () => (daysRef.current?.offsetWidth || VIEW_DAYS) / VIEW_DAYS;

  const stopAnimation = () => {
    if (animation.current) window.cancelAnimationFrame(animation.current);
    animation.current = null;
  };
  useEffect(() => {
    const running = animation;
    return () => window.cancelAnimationFrame(running.current);
  }, []);

  /** ‹ › 버튼: 7일씩 부드럽게 이동 (1 = 다음, -1 = 이전). 움직이는 중에 또 누르면 이어서 7일 더 */
  const moveWeek = (direction) => {
    const g = gesture.current;
    const from = position;
    const to = (animation.current ? g.target : position) + direction * VIEW_DAYS;
    stopAnimation();
    g.target = to;
    const startTime = window.performance.now();
    const step = (now) => {
      const t = Math.min((now - startTime) / MOVE_MS, 1);
      setPosition(from + (to - from) * (1 - (1 - t) ** 3));
      animation.current = t < 1 ? window.requestAnimationFrame(step) : null;
    };
    animation.current = window.requestAnimationFrame(step);
  };

  const onPointerDown = (event) => {
    if (event.button !== 0) return;
    stopAnimation();
    Object.assign(gesture.current, { down: true, active: false, startX: event.clientX, startPosition: position });
  };
  const onPointerMove = (event) => {
    const g = gesture.current;
    if (!g.down) return;
    if (!g.active) {
      if (Math.abs(event.clientX - g.startX) < DRAG_START_PX) return;
      g.active = true;
      g.startX = event.clientX; // 끌기로 바뀐 지점부터 따라 움직인다 (화면이 툭 튀지 않게)
      setDragging(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    setPosition(g.startPosition - (event.clientX - g.startX) / dayWidth());
  };
  const onPointerUp = () => {
    const g = gesture.current;
    if (!g.down) return;
    g.down = false;
    if (!g.active) return;
    g.active = false;
    setDragging(false);
    suppressClick.current = true; // 끌기 끝에 생기는 클릭은 무시
  };
  const onClickCapture = (event) => {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.stopPropagation();
    event.preventDefault();
  };

  // 트랙패드 두 손가락 가로 스크롤 (브라우저 뒤로 가기 대신 날짜 넘기기)
  useEffect(() => {
    const element = gridRef.current;
    if (!element) return undefined;
    const onWheel = (event) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      stopAnimation();
      const width = dayWidth();
      setPosition((current) => current + event.deltaX / width);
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
  // (선택 날짜가 그려 둔 21일 밖이면 세로줄 없음)
  const todayLine =
    selectedColumn >= 0 && selectedColumn < STRIP_DAYS ? (
      <span className="timeline__today-line" style={{ gridColumn: selectedColumn + 1 }} />
    ) : null;

  return (
    <section className="planner-card timeline">
      <div
        ref={gridRef}
        className={`timeline__grid${dragging ? ' is-dragging' : ''}`}
        style={{ '--strip-shift': shift }}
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
            title="7일 전 (옆으로 끌거나 스크롤해도 넘어가요)"
          >
            ‹
          </button>
          <button
            type="button"
            className="timeline__nav timeline__nav--next"
            onClick={() => moveWeek(1)}
            aria-label="다음 주"
            title="7일 후 (옆으로 끌거나 스크롤해도 넘어가요)"
          >
            ›
          </button>
          <div className="timeline__strip">
            {days.map((date, index) => {
              // 보이는 첫 칸·일요일·1일에만 월 표시
              const showMonth = index === VIEW_DAYS || weekdayOf(date) === 0 || date.endsWith('-01');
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
