import { useEffect, useRef, useState } from 'react';
import { getPlanner } from '@/api/plannerApi';
import { Skeleton } from '@/components/common/Skeleton';
import { DeleteIcon, EditIcon, PlusIcon } from '@/pages/Planner/components/PlannerIcons';
import ScheduleModal from '@/pages/Planner/components/ScheduleModal';
import TimelineBar from '@/pages/Planner/components/TimelineBar';
import { assignLanes } from '@/pages/Planner/personalLanes';
import { inkOn, laneColor } from '@/pages/Planner/plannerColors';
import { VIEW_DAYS, addDays, diffDays, todayString, weekStart, weekdayOf } from '@/pages/Planner/plannerDate';

/**
 * 주를 넘길 때마다 다시 부르지 않게, 보이는 주 앞뒤 약 반년의 일정을 함께 불러온다 (서버 최대 1년).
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
/** 작은 캘린더에서 날짜를 골라 옮길 때: 미끄러지는 시간, 멀리 떨어져 있으면 이 일수만큼 앞에서부터 미끄러진다 */
const JUMP_MS = 450;
const JUMP_RUN_DAYS = 14;

/** 날짜 ↔ 숫자 (BUCKET_BASE부터 며칠째). 보이는 위치를 소수로 다루기 위해 쓴다 */
const toDay = (date) => diffDays(BUCKET_BASE, date);
const fromDay = (day) => addDays(BUCKET_BASE, day);

/**
 * 끌거나 스크롤하는 동안 앞뒤 날짜가 이어서 보이도록, 보이는 7일 앞뒤로 7일씩 더해 21일을 한 줄(띠)로 그리고
 * 가운데 7일만 보여 준다
 */
const STRIP_DAYS = VIEW_DAYS * 3;
/** 목표 자격증 줄 수 (목표 자격증 최대 5개, 비어 있어도 이만큼 빈 줄을 깐다) */
const EXAM_ROWS = 5;
/** 개인 일정 층: 일정바 높이와 층 사이 틈. 쌓인 높이가 개인 일정 줄보다 커질 때만 줄을 늘린다 (위아래 여백 포함) */
const BAR_PX = 14;
const LANE_GAP_PX = 7;
const STACK_PADDING_PX = 20;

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

/** 목표 자격증 목록을 불러오는 동안 스켈레톤을 그릴 빈 줄 수 */
const SKELETON_ROWS = 3;
/** 스켈레톤 막대 위치 · 길이 (보이는 7일 폭 기준 %, 줄마다 조금씩 다르게) */
const SKELETON_BARS = [
  { left: 4, width: 58 },
  { left: 22, width: 46 },
  { left: 10, width: 70 },
];

/** 일정을 불러오는 동안 줄 가운데에 깔리는 일정바 모양 회색 막대 */
function TrackSkeleton({ index }) {
  const { left, width } = SKELETON_BARS[Math.max(0, index) % SKELETON_BARS.length];
  return (
    <span className="timeline__track-skeleton" style={{ left: `${left}%`, width: `${width}%` }}>
      <Skeleton height={14} radius={12} />
    </span>
  );
}

/**
 * 학습 일정 타임라인 (CF-04-04·05). 7일씩 보여 주고 끌거나 스크롤한 자리에 멈춘다.
 * 줄: 맨 위 개인 일정 한 줄 + 목표 자격증마다 한 줄(최대 5, 그 자격증의 일정바 전부).
 * 개인 일정은 날짜가 겹치면 위층으로 쌓고(같은 날 최대 5층, 층마다 연하기를 섞어서, 이름은 마우스를 올리면) 그만큼 개인 일정 줄만 늘어난다.
 * 드롭다운에서 고른 자격증(selectedId)은 이름 칸만 강조한다 (타임라인 내용은 그대로).
 * 반대로 이름 칸(색 점 + 이름)을 눌러도 그 자격증이 선택된다 (onSelectExam → 드롭다운·잔여일자·시험일·메모가 같이 바뀜)
 * 목표 자격증 시험일은 그 자격증 줄의 시험 날짜 칸에 '시험'으로 표시한다 (DB에 저장된 시험일, 사용자가 따로 추가하지 않음)
 * 불러오는 동안에는 글자 대신 일정바 모양 회색 막대(스켈레톤)를 보여 준다
 * (examsLoading: 목표 자격증 목록을 불러오는 중 → 빈 줄 위쪽 몇 줄에도 이름 칸 · 일정바 스켈레톤)
 */
export default function Timeline({
  targetExams = [],
  examsLoading = false,
  selectedId = null,
  onSelectExam,
  refreshKey = 0,
  selectedDate,
  calendarPick = 0,
  onSelectDate,
  onExamChanged,
  onScheduleChanged,
  onPlannerLoaded,
  onAddExam,
  onDeleteExam,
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
  const [jump, setJump] = useState(null); // 옮겨 갈 위치 (아래 효과에서 부드럽게 이동)
  if (pickKey !== shownPick) {
    setShownPick(pickKey);
    const day = toDay(selectedDate);
    if (day < position || day + 1 > position + VIEW_DAYS) setJump({ to: toDay(weekStart(selectedDate)), key: pickKey });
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
  // 수정 창: { examId } (목표 자격증) 또는 { personal: true }
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    let ignore = false;
    getPlanner(addDays(bucket, -FETCH_BEFORE), addDays(bucket, FETCH_AFTER))
      .then((data) => {
        if (ignore) return;
        setResult({ key: requestKey, data, error: '' });
        // 플래너 화면이 개인 일정 색을 알 수 있게 (목표 자격증을 추가할 때 색을 고르려고 플래너를 다시 부르지 않게)
        onPlannerLoaded?.(data);
      })
      .catch(() => {
        if (ignore) return;
        setResult({ key: requestKey, data: null, error: '일정을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.' });
        onPlannerLoaded?.(null);
      });
    return () => {
      ignore = true;
    };
  }, [bucket, requestKey, onPlannerLoaded]);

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

  // 작은 캘린더에서 날짜를 고르면(오늘 버튼 포함) 그 주로 촤라락 미끄러지듯 이동 (멀면 2주 앞에서부터)
  const positionRef = useRef(position);
  useEffect(() => {
    positionRef.current = position;
  });
  useEffect(() => {
    if (!jump) return;
    if (animation.current) window.cancelAnimationFrame(animation.current);
    const to = jump.to;
    const now = positionRef.current;
    const from = Math.abs(to - now) > JUMP_RUN_DAYS ? to + Math.sign(now - to) * JUMP_RUN_DAYS : now;
    const startTime = window.performance.now();
    const step = (time) => {
      const t = Math.min((time - startTime) / JUMP_MS, 1);
      setPosition(from + (to - from) * (1 - (1 - t) ** 3));
      animation.current = t < 1 ? window.requestAnimationFrame(step) : null;
    };
    animation.current = window.requestAnimationFrame(step);
  }, [jump]);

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
      // 가로 움직임이 세로의 절반만 넘어도 타임라인이 가져간다 (맥북 두 손가락 스와이프가 뒤로 가기로 새지 않게)
      if (event.deltaX === 0 || Math.abs(event.deltaX) * 2 < Math.abs(event.deltaY)) return;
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

  const barsOf = (examId) => (data?.bars ?? []).filter((bar) => bar.target_exam_id === examId);
  /** 이름 칸을 누르면 그 자격증을 고르고, 그 자격증의 첫 일정바 시작일로 미끄러지듯 이동 (불러온 범위 안에 일정바가 없으면 이동 없이 선택만) */
  const selectExam = (exam) => {
    onSelectExam?.(exam.id);
    const first = barsOf(exam.id)
      .map((bar) => bar.start_date)
      .sort()[0];
    if (first) setJump({ to: toDay(first), key: `exam-${exam.id}-${first}-${window.performance.now()}` });
  };
  const examRows = targetExams.slice(0, EXAM_ROWS);
  const personalById = new Map((data?.personal_schedules ?? []).map((schedule) => [schedule.id, schedule]));
  // 개인 일정은 회원마다 하나 (목표 자격증 5 + 개인 일정 1)
  const personalSchedule = data?.personal_schedules?.[0] ?? null;
  const usedColors = new Set(
    [
      ...targetExams.map((exam) => exam.display_color),
      ...(data?.personal_schedules ?? []).map((schedule) => schedule.display_color),
    ].map((color) => color.toUpperCase()),
  );
  // 개인 일정 층: 불러온 개인 일정바 전체로 정해서 주를 넘겨도 같은 일정바는 같은 층에 있다
  const allPersonalBars = (data?.bars ?? []).filter((bar) => bar.personal_schedule_id !== null);
  const personalLanes = assignLanes(allPersonalBars);
  const personalBars = allPersonalBars.filter((bar) => overlaps(bar, stripStart, stripEnd));
  // 지금 그려 둔 3주 안에서 가장 높이 쌓인 층까지만 개인 일정 줄을 늘린다
  const laneCount = Math.max(1, ...personalBars.map((bar) => (personalLanes.get(bar.id) ?? 0) + 1));

  /*
   * 층이 늘어나도 목표 자격증 줄은 줄어들지 않게: 평소 줄 높이를 재 두었다가, 쌓인 높이가 개인 일정 줄을 넘으면
   * 자격증 줄은 그 높이로 고정하고 개인 일정 줄만 늘린다 (늘어난 만큼 타임라인 안에서 위아래로 스크롤)
   */
  const stackPx = laneCount * BAR_PX + (laneCount - 1) * LANE_GAP_PX + STACK_PADDING_PX;
  const [rowSizes, setRowSizes] = useState(null);
  const grow = laneCount > 1 && rowSizes !== null && stackPx > rowSizes.personal;
  useEffect(() => {
    const grid = gridRef.current;
    if (grow || !grid) return undefined;
    const observer = new ResizeObserver(() => {
      const personalHead = grid.querySelector('.timeline__row--personal .timeline__row-head');
      const examHead = grid.querySelector(
        '.timeline__row--exam .timeline__row-head, .timeline__row--empty .timeline__row-head',
      );
      if (personalHead && examHead) {
        setRowSizes({ personal: personalHead.offsetHeight, exam: examHead.offsetHeight });
      }
    });
    observer.observe(grid);
    return () => observer.disconnect();
  }, [grow]);
  const rowStyle = grow ? { '--personal-row': `${stackPx}px`, '--exam-row': `${rowSizes.exam}px` } : {};
  const editingExam = editing && !editing.personal ? targetExams.find((exam) => exam.id === editing.examId) : null;

  // 세로줄: 사이드바·날짜 칸에서 고른 날짜를 따라 움직인다 (오늘은 날짜 칸 밑줄)
  // (선택 날짜가 그려 둔 21일 밖이면 세로줄 없음)
  const todayLine =
    selectedColumn >= 0 && selectedColumn < STRIP_DAYS ? (
      <span className="timeline__today-line" style={{ gridColumn: selectedColumn + 1 }} />
    ) : null;

  /** 목표 자격증 시험일: 그 자격증 줄의 시험 날짜 칸 위쪽에 자격증 색 '시험' 표시 (시험일 미정이면 없음) */
  const examDayMark = (exam) => {
    if (!exam.exam_date) return null;
    const column = diffDays(stripStart, exam.exam_date);
    if (column < 0 || column >= STRIP_DAYS) return null;
    return (
      <span
        className="timeline__exam-day"
        style={{ gridColumn: column + 1, '--exam-color': exam.display_color, '--exam-ink': inkOn(exam.display_color) }}
        title={`${exam.jmfldnm} 시험일 (${exam.exam_date.replaceAll('-', '/')})`}
      >
        시험
      </span>
    );
  };

  return (
    <section className="planner-card timeline">
      <div
        ref={gridRef}
        className={`timeline__grid${dragging ? ' is-dragging' : ''}${grow ? ' is-stacked' : ''}`}
        style={{ '--strip-shift': shift, ...rowStyle }}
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
            <span className="chevron chevron--left" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="timeline__nav timeline__nav--next"
            onClick={() => moveWeek(1)}
            aria-label="다음 주"
            title="7일 후 (옆으로 끌거나 스크롤해도 넘어가요)"
          >
            <span className="chevron" aria-hidden="true" />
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

        {/*
          개인 일정 (맨 위 줄): 날짜가 겹치는 일정바는 바로 위층에 쌓는다 (같은 날 최대 5층, 층마다 연하기를 섞어서).
          층들은 줄 세로 가운데에 모이고, 위아래 빈 칸(1fr)이 남은 높이를 나눠 갖는다
        */}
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
              <EditIcon size={14} />
            </button>
          </div>
          <div className="timeline__track">
            {loading && <TrackSkeleton index={1} />}
            <div
              className="timeline__strip"
              style={{ gridTemplateRows: `1fr repeat(${laneCount}, ${BAR_PX}px) 1fr`, rowGap: `${LANE_GAP_PX}px` }}
            >
              {todayLine}
              {personalBars.map((bar) => {
                const schedule = personalById.get(bar.personal_schedule_id);
                const lane = personalLanes.get(bar.id) ?? 0;
                return (
                  <TimelineBar
                    key={bar.id}
                    bar={bar}
                    color={schedule?.display_color}
                    barColor={laneColor(schedule?.display_color, lane)}
                    row={1 + laneCount - lane}
                    viewStart={viewStart}
                    stripStart={stripStart}
                    {...placeOf(bar, stripStart)}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* 목표 자격증 줄: 자격증마다 한 줄, 그 자격증의 일정바 전부 (같은 자격증 안에서는 기간이 겹치지 않는다) */}
        {examRows.map((exam) => (
          <div
            key={exam.id}
            className={`timeline__row timeline__row--exam${exam.id === selectedId ? ' is-selected' : ''}`}
          >
            <div className="timeline__row-head">
              {/* 색 점 + 이름을 누르면 이 자격증 선택 (수정 · 삭제 버튼과는 따로) */}
              <button
                type="button"
                className="timeline__row-select"
                onClick={() => selectExam(exam)}
                aria-pressed={exam.id === selectedId}
                title={`${exam.jmfldnm} 선택`}
              >
                <span className="timeline__row-dot" style={{ background: exam.display_color }} aria-hidden="true" />
                <span className="timeline__row-title">{exam.jmfldnm}</span>
              </button>
              <span className="timeline__row-actions">
                <button
                  type="button"
                  className="timeline__row-action timeline__row-action--edit"
                  onClick={() => setEditing({ examId: exam.id })}
                  aria-label={`${exam.jmfldnm} 일정 수정`}
                  title="일정 수정"
                >
                  <EditIcon size={14} />
                </button>
                <button
                  type="button"
                  className="timeline__row-action timeline__row-action--delete"
                  onClick={() => onDeleteExam(exam)}
                  aria-label={`${exam.jmfldnm} 목표에서 삭제`}
                  title="목표에서 삭제"
                >
                  <DeleteIcon size={14} />
                </button>
              </span>
            </div>
            <div className="timeline__track">
              {loading && <TrackSkeleton index={examRows.indexOf(exam)} />}
              <div className="timeline__strip">
                {todayLine}
                {examDayMark(exam)}
                {barsOf(exam.id)
                  .filter((bar) => overlaps(bar, stripStart, stripEnd))
                  .map((bar) => (
                    <TimelineBar
                      key={bar.id}
                      bar={bar}
                      color={exam.display_color}
                      viewStart={viewStart}
                      stripStart={stripStart}
                      showTitle
                      {...placeOf(bar, stripStart)}
                    />
                  ))}
              </div>
            </div>
          </div>
        ))}

        {/* 빈 줄: 목표 자격증이 5개보다 적으면 빈 줄을 깔고, 첫 빈 줄에 + (목표 자격증 추가) */}
        {Array.from({ length: Math.max(0, EXAM_ROWS - examRows.length) }, (_, index) => (
          <div key={`empty-${index}`} className="timeline__row timeline__row--empty">
            <div className="timeline__row-head">
              {examsLoading && index < SKELETON_ROWS && <Skeleton width="70%" height={15} />}
              {index === 0 && !loading && !examsLoading && (
                <button
                  type="button"
                  className="timeline__row-add"
                  onClick={onAddExam}
                  aria-label="목표 자격증 추가"
                  title="목표 자격증 추가"
                >
                  <PlusIcon size={18} />
                </button>
              )}
            </div>
            <div className="timeline__track">
              {examsLoading && index < SKELETON_ROWS && <TrackSkeleton index={index} />}
              <div className="timeline__strip">{todayLine}</div>
            </div>
          </div>
        ))}
      </div>

      {!loading && result.error && <p className="timeline__message timeline__message--error">{result.error}</p>}

      {editing && (editing.personal || editingExam) && (
        <ScheduleModal
          targetExam={editing.personal ? null : editingExam}
          personalSchedule={editing.personal ? personalSchedule : null}
          bars={
            editing.personal
              ? (data?.bars ?? []).filter((bar) => personalSchedule && bar.personal_schedule_id === personalSchedule.id)
              : barsOf(editingExam.id)
          }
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
    </section>
  );
}
