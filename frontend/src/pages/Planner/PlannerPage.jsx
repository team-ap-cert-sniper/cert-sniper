import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getTargetExams } from '@/api/targetExamApi';
import MiniCalendar from '@/components/planner/MiniCalendar';
import DailyQuote from '@/components/planner/DailyQuote';
import DaySchedule from '@/components/planner/DaySchedule';
import Loading from '@/components/common/Loading';
import TargetExamDropdown from '@/pages/Planner/components/TargetExamDropdown';
import DdayBadge from '@/pages/Planner/components/DdayBadge';
import MemoPanel from '@/pages/Planner/components/MemoPanel';
import Timeline from '@/pages/Planner/components/Timeline';
import { todayString } from '@/pages/Planner/plannerDate';
import '@/styles/planner.css';

// 플래너 다이어리 (VIEW-07, 담당: 박준성)
// 왼쪽: 상단 바(목표 자격증·잔여일자·시험일·AI 생성) → 메모 → 타임라인 / 오른쪽: 작은 캘린더 · 그날의 일정 · 사자성어
export default function PlannerPage() {
  const navigate = useNavigate();
  // AI 플래너를 만들고 넘어오면 그 자격증을 먼저 보여 준다
  const createdJmcd = useLocation().state?.jmcd;
  const [targetExams, setTargetExams] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayString);
  const [examsVersion, setExamsVersion] = useState(0);
  const [scheduleVersion, setScheduleVersion] = useState(0);

  useEffect(() => {
    let ignore = false;
    getTargetExams()
      .then((list) => {
        if (ignore) return;
        setTargetExams(list);
        setSelectedId((prev) => {
          if (list.some((exam) => exam.id === prev)) return prev;
          return (list.find((exam) => exam.jmcd === createdJmcd) ?? list[0])?.id ?? null;
        });
        setError('');
      })
      .catch(() => {
        if (!ignore) setError('목표 자격증을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [examsVersion, createdJmcd]);

  const selected = targetExams.find((exam) => exam.id === selectedId);
  const [, month, day] = selectedDate.split('-').map(Number);

  const goAiPlanner = () => navigate(selected ? `/ai-planner?jmcd=${selected.jmcd}` : '/ai-planner');

  return (
    <div className="planner">
      <div className="planner__inner">
        <div className="planner__main">
          {/* 상단 바 */}
          <section className="planner-card planner-top">
            {loading ? (
              <Loading />
            ) : (
              <>
                <div className="planner-top__field">
                  <span className="planner-top__label">목표 자격증</span>
                  <TargetExamDropdown exams={targetExams} selectedId={selectedId} onSelect={setSelectedId} />
                </div>
                <DdayBadge examDate={selected?.exam_date} ddayLabel={selected?.dday_label} />
                <button type="button" className="planner-top__ai" onClick={goAiPlanner}>
                  AI 플래너 생성하기 →
                </button>
              </>
            )}
          </section>
          {error && <p className="planner__error">{error}</p>}
          {!loading && !error && targetExams.length === 0 && (
            <p className="planner__empty">
              아직 목표 자격증이 없어요. AI 플래너로 시작하거나 목표 자격증을 추가해 보세요.
            </p>
          )}

          {/* 메모: 자격증을 바꾸면 key가 바뀌어 새로 불러온다 */}
          {selected && <MemoPanel key={selected.id} targetExamId={selected.id} name={selected.jmfldnm} />}

          {/* 타임라인: 작은 캘린더에서 고른 날짜가 있는 주를 보여 준다 */}
          <Timeline
            targetExam={selected}
            examColors={targetExams.map((exam) => exam.display_color)}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            onExamChanged={() => setExamsVersion((version) => version + 1)}
            onScheduleChanged={() => setScheduleVersion((version) => version + 1)}
          />
        </div>

        <aside className="planner__side">
          <MiniCalendar selectedDate={selectedDate} onSelectDate={setSelectedDate} />
          <section className="planner-card planner-today">
            <h2 className="planner-today__title">
              {month}월 {day}일 일정
            </h2>
            <DailyQuote />
            <DaySchedule date={selectedDate} refreshKey={scheduleVersion} />
          </section>
        </aside>
      </div>
    </div>
  );
}
