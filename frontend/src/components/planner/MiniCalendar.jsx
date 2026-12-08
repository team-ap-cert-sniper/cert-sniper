import { useState } from 'react';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { toDateString } from '@/utils/date';
import '@/styles/mini-calendar.css';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 시험일 칸에 마우스를 올리면 보이는 글: 'OO기능사 시험일' (여럿이면 쉼표로) */
const examTitle = (exams) => `${exams.map((exam) => exam.name).join(', ')} 시험일`;

/** 그 달의 칸 목록: 1일 앞의 빈칸은 null, 날짜 칸은 'YYYY-MM-DD' */
function buildMonthCells(year, month) {
  const firstWeekday = new Date(year, month, 1).getDay();
  const lastDate = new Date(year, month + 1, 0).getDate();
  const cells = Array(firstWeekday).fill(null);
  for (let day = 1; day <= lastDate; day += 1) {
    cells.push(toDateString(new Date(year, month, day)));
  }
  return cells;
}

function toYearMonth(dateString) {
  const [year, month] = dateString.split('-').map(Number);
  return { year, month: month - 1 };
}

/**
 * 작은 캘린더 (메인 오늘의 일정 패널 · 플래너 사이드바 공통) CF-04-03
 * selectedDate: 선택 날짜 'YYYY-MM-DD' (없으면 오늘)
 * onSelectDate: 날짜를 누르면 'YYYY-MM-DD'로 호출
 * markedDates: 일정이 있는 날짜 목록 (점 표시)
 * examDates: 목표 자격증 시험일 [{ date, color, name }] (그 날짜에 자격증 색 테두리, 마우스를 올리면 'OO 시험일')
 * loading: 시험일 등을 불러오는 중이면 같은 크기의 회색 스켈레톤 (기본 false)
 */
export default function MiniCalendar({
  selectedDate,
  onSelectDate,
  markedDates = [],
  examDates = [],
  loading = false,
}) {
  const [today] = useState(() => toDateString(new Date()));
  const selected = selectedDate ?? today;
  const [view, setView] = useState(() => toYearMonth(selected));

  // 불러오는 동안: 달 제목·날짜 칸·오늘 버튼 자리에 회색 블록 (요일 줄은 그대로)
  if (loading) {
    return (
      <SkeletonGroup className="mini-calendar">
        <div className="mini-calendar__header mini-calendar__header--skeleton">
          <Skeleton width={110} height={18} />
        </div>
        <div className="mini-calendar__grid">
          {WEEKDAYS.map((weekday) => (
            <span key={weekday} className="mini-calendar__weekday">
              {weekday}
            </span>
          ))}
          {Array.from({ length: 35 }, (_, index) => (
            <span key={index} className="mini-calendar__skeleton-day">
              <Skeleton width={24} height={24} radius="50%" />
            </span>
          ))}
        </div>
        <div className="mini-calendar__skeleton-today">
          <Skeleton height={30} radius={10} />
        </div>
      </SkeletonGroup>
    );
  }

  const cells = buildMonthCells(view.year, view.month);
  const marked = new Set(markedDates);
  // 날짜별 시험 (같은 날 시험이 여럿이면 테두리는 첫 자격증 색, 이름은 모두)
  const examsByDate = new Map();
  examDates.forEach((exam) => {
    if (!exam.date) return;
    examsByDate.set(exam.date, [...(examsByDate.get(exam.date) ?? []), exam]);
  });

  const moveMonth = (diff) => {
    setView(({ year, month }) => {
      const moved = new Date(year, month + diff, 1);
      return { year: moved.getFullYear(), month: moved.getMonth() };
    });
  };

  const goToday = () => {
    setView(toYearMonth(today));
    onSelectDate?.(today);
  };

  const dayClassName = (date, index) =>
    [
      'mini-calendar__day',
      index % 7 === 0 && 'is-sunday',
      date === today && 'is-today',
      date === selected && 'is-selected',
      marked.has(date) && 'has-schedule',
      examsByDate.has(date) && 'is-exam',
    ]
      .filter(Boolean)
      .join(' ');

  return (
    <div className="mini-calendar">
      <div className="mini-calendar__header">
        <button type="button" className="mini-calendar__nav" onClick={() => moveMonth(-1)} aria-label="이전 달">
          <span className="chevron chevron--left" aria-hidden="true" />
        </button>
        <span className="mini-calendar__title">
          {view.year}년 {view.month + 1}월
        </span>
        <button type="button" className="mini-calendar__nav" onClick={() => moveMonth(1)} aria-label="다음 달">
          <span className="chevron" aria-hidden="true" />
        </button>
      </div>

      <div className="mini-calendar__grid">
        {WEEKDAYS.map((weekday) => (
          <span key={weekday} className="mini-calendar__weekday">
            {weekday}
          </span>
        ))}
        {cells.map((date, index) =>
          date ? (
            <button
              key={date}
              type="button"
              className={dayClassName(date, index)}
              style={examsByDate.has(date) ? { '--exam-color': examsByDate.get(date)[0].color } : undefined}
              title={examsByDate.has(date) ? examTitle(examsByDate.get(date)) : undefined}
              onClick={() => onSelectDate?.(date)}
            >
              {Number(date.slice(8))}
            </button>
          ) : (
            <span key={`empty-${index}`} />
          ),
        )}
      </div>

      <button type="button" className="mini-calendar__today" onClick={goToday}>
        오늘
      </button>
    </div>
  );
}
