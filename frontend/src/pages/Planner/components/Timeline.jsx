import { useEffect, useState } from 'react';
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

/** 과목 줄을 주마다 바뀌지 않게 하려고, 보이는 주 앞뒤 약 반년의 일정을 함께 불러온다 (서버 최대 1년) */
const FETCH_BEFORE = 180;
const FETCH_AFTER = 185;

const overlapsWeek = (bar, viewStart, viewEnd) => bar.start_date <= viewEnd && bar.end_date >= viewStart;

/** 보이는 1주 안에서 일정바가 차지하는 칸 */
function placeOf(bar, viewStart) {
  const start = diffDays(viewStart, bar.start_date);
  const end = diffDays(viewStart, bar.end_date);
  return {
    startColumn: Math.max(start, 0),
    endColumn: Math.min(end, VIEW_DAYS - 1),
    cutStart: start < 0,
    cutEnd: end > VIEW_DAYS - 1,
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
}) {
  const viewStart = weekStart(selectedDate);
  const viewEnd = addDays(viewStart, VIEW_DAYS - 1);
  const [reloadCount, setReloadCount] = useState(0);
  const requestKey = `${viewStart}#${reloadCount}#${refreshKey}`;
  const [result, setResult] = useState({ key: null, data: null, error: '' });
  const [deleting, setDeleting] = useState(null);
  // 수정 창: { personal: false, title } 또는 { personal: true }
  const [editing, setEditing] = useState(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let ignore = false;
    getPlanner(addDays(viewStart, -FETCH_BEFORE), addDays(viewStart, FETCH_AFTER))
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
  }, [viewStart, requestKey]);

  // 주가 바뀔 때만 불러오는 중 표시 (삭제 후 다시 불러올 때는 기존 화면 유지)
  const loading = result.key === null || result.key.split('#')[0] !== viewStart;
  const data = loading ? null : result.data;
  const days = Array.from({ length: VIEW_DAYS }, (_, i) => addDays(viewStart, i));
  const today = todayString();
  const selectedColumn = diffDays(viewStart, selectedDate);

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
    (bar) => bar.personal_schedule_id !== null && overlapsWeek(bar, viewStart, viewEnd),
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
      <div className="timeline__grid">
        <div className="timeline__head-title">학습 과목</div>
        <div className="timeline__days">
          {days.map((date, index) => {
            const showMonth = index === 0 || date.endsWith('-01');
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
              {todayLine}
              {row.bars
                .filter((bar) => overlapsWeek(bar, viewStart, viewEnd))
                .map((bar) => (
                  <TimelineBar
                    key={bar.id}
                    bar={bar}
                    color={targetExam.display_color}
                    viewStart={viewStart}
                    {...placeOf(bar, viewStart)}
                  />
                ))}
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
                  {...placeOf(bar, viewStart)}
                />
              );
            })}
          </div>
        </div>
      </div>

      {loading && <p className="timeline__message">일정을 불러오는 중입니다.</p>}
      {!loading && result.error && <p className="timeline__message timeline__message--error">{result.error}</p>}
      {actionError && <p className="timeline__message timeline__message--error">{actionError}</p>}
      {!loading && !result.error && targetExam && subjectRows.length === 0 && (
        <p className="timeline__message">아직 {targetExam.jmfldnm} 학습 과목이 없어요. AI 플래너로 만들어 보세요.</p>
      )}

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
