import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { addTargetExam, deleteTargetExam, getTargetExams } from '@/api/targetExamApi';
import PopupModal from '@/components/common/PopupModal';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import MiniCalendar from '@/components/planner/MiniCalendar';
import DailyQuote from '@/components/planner/DailyQuote';
import DaySchedule from '@/components/planner/DaySchedule';
import TargetExamDropdown from '@/pages/Planner/components/TargetExamDropdown';
import DdayBadge from '@/pages/Planner/components/DdayBadge';
import MemoPanel from '@/pages/Planner/components/MemoPanel';
import PlannerLeaveGuard from '@/pages/Planner/components/PlannerLeaveGuard';
import ScheduleModal from '@/pages/Planner/components/ScheduleModal';
import Timeline from '@/pages/Planner/components/Timeline';
import { useConfirmLeave } from '@/pages/Planner/leaveGuardContext';
import { firstUnusedColor } from '@/pages/Planner/plannerColors';
import { todayString } from '@/pages/Planner/plannerDate';
import '@/styles/planner.css';

const MAX_TARGET_EXAMS = 5;

// 플래너 다이어리 (VIEW-07, 담당: 박준성)
// 왼쪽: 상단 바(목표 자격증·잔여일자·시험일·AI 생성) → 메모 → 타임라인 / 오른쪽: 작은 캘린더 · 그날의 일정 · 사자성어
// 메모·일정바 관리 창을 수정하다가 다른 메뉴로 가거나 자격증을 바꾸면 나가기 안내 (PlannerLeaveGuard)
export default function PlannerPage() {
  return (
    <PlannerLeaveGuard>
      <PlannerContent />
    </PlannerLeaveGuard>
  );
}

function PlannerContent() {
  const confirmLeave = useConfirmLeave();
  const navigate = useNavigate();
  const location = useLocation();
  // AI 플래너를 만들고 넘어오면 그 자격증을 먼저 보여 준다
  const createdJmcd = location.state?.jmcd;
  // AI 설문의 '직접 플래너 생성하기'로 넘어오면 그 자격증을 목표에 추가(이미 있으면 선택만)한다
  const pendingAddJmcd = useRef(location.state?.addJmcd ?? null);
  const [targetExams, setTargetExams] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayString);
  // 작은 캘린더에서 날짜를 누른 횟수: 이미 선택된 날짜(예: 오늘)를 다시 눌러도 타임라인이 그 주로 돌아가게
  const [calendarPick, setCalendarPick] = useState(0);
  const [examsVersion, setExamsVersion] = useState(0);
  const [scheduleVersion, setScheduleVersion] = useState(0);
  const [adding, setAdding] = useState(false);
  const [deletingExam, setDeletingExam] = useState(null);
  const [notice, setNotice] = useState('');
  // 개인 일정 색 (타임라인이 플래너를 불러오면 받아 둔다. 아직 못 받았으면 null)
  const [personalColors, setPersonalColors] = useState(null);
  const handlePlannerLoaded = useCallback((data) => {
    setPersonalColors((data?.personal_schedules ?? []).map((schedule) => schedule.display_color));
  }, []);
  // 플래너에 있는 동안만 두 손가락 가로 스와이프로 뒤로·앞으로 가기를 막는다 (타임라인 넘기기와 겹치지 않게)
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('is-planner-page');
    return () => root.classList.remove('is-planner-page');
  }, []);

  const reloadAll = () => {
    setExamsVersion((version) => version + 1);
    setScheduleVersion((version) => version + 1);
  };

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

  /** AI 설문에서 고른 자격증을 목표 자격증으로 (시험일 미정, 안 쓰는 색) */
  const addFromAiPlanner = async (jmcd) => {
    try {
      const existing = targetExams.find((exam) => exam.jmcd === jmcd);
      if (existing) {
        await Promise.resolve();
        setSelectedId(existing.id);
        return;
      }
      if (targetExams.length >= MAX_TARGET_EXAMS) {
        await Promise.resolve();
        setNotice(
          `목표 자격증은 최대 ${MAX_TARGET_EXAMS}개까지라 추가하지 못했어요. 하나를 삭제한 뒤 다시 추가해 주세요.`,
        );
        return;
      }
      // 개인 일정 색은 타임라인이 이미 불러온 것을 쓴다 (색 확인만을 위해 플래너를 다시 부르지 않음)
      const used = new Set(
        [...targetExams.map((exam) => exam.display_color), ...(personalColors ?? [])].map((color) =>
          color.toUpperCase(),
        ),
      );
      const created = await addTargetExam({
        jmcd,
        exam_schedule_id: null,
        exam_date: null,
        display_color: firstUnusedColor(used),
      });
      setNotice('');
      setSelectedId(created.id);
      reloadAll();
    } catch (e) {
      setNotice(e.response?.data?.message ?? '자격증을 목표에 추가하지 못했습니다. 다시 시도해 주세요.');
    }
  };

  // 목표 자격증 목록을 다 불러온 뒤 한 번만 처리하고, 새로고침해도 다시 추가되지 않게 넘겨받은 값을 지운다
  useEffect(() => {
    // 목표 자격증과 개인 일정 색(타임라인)을 둘 다 받은 뒤에 처리
    if (loading || personalColors === null || !pendingAddJmcd.current) return;
    const jmcd = pendingAddJmcd.current;
    pendingAddJmcd.current = null;
    navigate(location.pathname, { replace: true, state: {} });
    addFromAiPlanner(jmcd);
  });

  const selected = targetExams.find((exam) => exam.id === selectedId);
  const [, month, day] = selectedDate.split('-').map(Number);

  // 드롭다운·타임라인 이름 칸으로 자격증을 바꿀 때: 메모를 수정 중이면 나가기 안내 후 바꾼다
  const selectExam = (id) => {
    if (id !== selectedId) confirmLeave(() => setSelectedId(id));
  };
  /** 목표 자격증 삭제 확인에서 '삭제' */
  const removeExam = async () => {
    const exam = deletingExam;
    setDeletingExam(null);
    try {
      await deleteTargetExam(exam.id);
      setNotice('');
    } catch (e) {
      setNotice(e.response?.data?.message ?? '목표 자격증을 삭제하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      reloadAll();
    }
  };
  const goAiPlanner = () => navigate(selected ? `/ai-planner?jmcd=${selected.jmcd}` : '/ai-planner');

  return (
    <div className="planner">
      <div className="planner__inner">
        <div className="planner__main">
          {/* 상단 바 */}
          <section className="planner-card planner-top">
            {loading ? (
              // 불러오는 동안: 목표 자격증 드롭다운 · 잔여일자 · 시험일 · AI 버튼 자리
              <SkeletonGroup className="planner-top__skeleton">
                <div className="planner-top__field">
                  <Skeleton width={70} height={13} />
                  <Skeleton width={200} height={42} radius={10} />
                </div>
                {[0, 1].map((key) => (
                  <div key={key} className="planner-top__field">
                    <Skeleton width={50} height={13} />
                    <Skeleton width={110} height={42} radius={10} />
                  </div>
                ))}
                <Skeleton width={170} height={42} radius={10} />
              </SkeletonGroup>
            ) : (
              <>
                <div className="planner-top__field">
                  <span className="planner-top__label">목표 자격증</span>
                  <TargetExamDropdown
                    exams={targetExams}
                    selectedId={selectedId}
                    onSelect={selectExam}
                    onAdd={() => setAdding(true)}
                    onDelete={setDeletingExam}
                  />
                </div>
                <DdayBadge examDate={selected?.exam_date} ddayLabel={selected?.dday_label} />
                <button type="button" className="planner-top__ai" onClick={goAiPlanner}>
                  AI 플래너 생성하기
                  <span className="chevron" aria-hidden="true" />
                </button>
              </>
            )}
          </section>
          {error && <p className="planner__error">{error}</p>}
          {notice && <p className="planner__error">{notice}</p>}

          {/* 자격증을 바꾸면(드롭다운이나 타임라인 이름 칸) 바뀌는 것: 잔여일자·시험일(상단 바)과 메모. 메모는 key가 바뀌어 새로 불러온다 */}
          {selected && <MemoPanel key={selected.id} targetExamId={selected.id} name={selected.jmfldnm} />}

          {/* 타임라인: 목표 자격증마다 한 줄 (선택한 자격증은 이름 칸만 강조, 이름 칸을 눌러도 선택). 작은 캘린더에서 고른 날짜가 화면에 없으면 그 주로 이동 */}
          <Timeline
            targetExams={targetExams}
            examsLoading={loading}
            selectedId={selectedId}
            onSelectExam={selectExam}
            refreshKey={scheduleVersion}
            selectedDate={selectedDate}
            calendarPick={calendarPick}
            onSelectDate={setSelectedDate}
            onExamChanged={() => setExamsVersion((version) => version + 1)}
            onScheduleChanged={() => setScheduleVersion((version) => version + 1)}
            onPlannerLoaded={handlePlannerLoaded}
            onAddExam={() => setAdding(true)}
            onDeleteExam={setDeletingExam}
          />
        </div>

        <aside className="planner__side">
          <MiniCalendar
            loading={loading}
            selectedDate={selectedDate}
            examDates={targetExams.map((exam) => ({
              date: exam.exam_date,
              color: exam.display_color,
              name: exam.jmfldnm,
            }))}
            onSelectDate={(date) => {
              setSelectedDate(date);
              setCalendarPick((count) => count + 1);
            }}
          />
          <section className="planner-card planner-today">
            <h2 className="planner-today__title">
              {month}월 {day}일 일정
            </h2>
            <DailyQuote />
            <DaySchedule date={selectedDate} refreshKey={scheduleVersion} />
          </section>
        </aside>
      </div>

      {adding && (
        <ScheduleModal
          adding
          existingJmcds={targetExams.map((exam) => exam.jmcd)}
          bars={[]}
          // 다른 목표 자격증 색 + 개인 일정 색 (서버도 둘 다 겹치지 않게 검사한다)
          usedColors={
            new Set(
              [...targetExams.map((exam) => exam.display_color), ...(personalColors ?? [])].map((color) =>
                color.toUpperCase(),
              ),
            )
          }
          onClose={() => setAdding(false)}
          onSaved={(newExamId) => {
            setAdding(false);
            setSelectedId(newExamId);
            reloadAll();
          }}
        />
      )}

      {deletingExam && (
        // 다른 페이지와 같은 공통 팝업 (바깥 클릭·Esc는 취소)
        <PopupModal
          icon={null}
          title={`'${deletingExam.jmfldnm}'을(를) 목표에서 삭제할까요?`}
          message="이 자격증의 일정바·세부 일정·메모가 모두 삭제되고 다시 복구할 수 없습니다."
          onClose={() => setDeletingExam(null)}
          buttons={[
            { text: '취소', variant: 'secondary', onClick: () => setDeletingExam(null) },
            { text: '삭제', variant: 'primary', onClick: removeExam },
          ]}
        />
      )}
    </div>
  );
}
