import { useEffect, useRef, useState } from 'react';
import { useBlocker, useNavigate, useSearchParams } from 'react-router-dom';
import { createAiPlan } from '@/api/aiPlannerApi';
import { getQualificationDetail } from '@/api/qualificationApi';
import { getTargetExams } from '@/api/targetExamApi';
import PopupModal from '@/components/common/PopupModal';
import Select from '@/components/common/Select';
import { Skeleton } from '@/components/common/Skeleton';
import useDebounce from '@/hooks/useDebounce';
import useOptions from '@/hooks/useOptions';
import AiPlannerSkeleton from '@/pages/AiPlanner/components/AiPlannerSkeleton';
import SurveyStep from '@/pages/AiPlanner/components/SurveyStep';
import { addDays, diffDays, todayString } from '@/pages/Planner/plannerDate';
import '@/styles/ai-planner.css';

const MAX_TARGET_EXAMS = 5;
const SEARCH_LIMIT = 8;
const BASE_LEVELS = [
  { value: '노베이스(처음 공부)', label: '노베이스', hint: '처음 공부해요' },
  { value: '기초(기본 개념은 앎)', label: '기초', hint: '기본 개념은 알고 있어요' },
  { value: '경험자(기출 풀이 경험 있음)', label: '경험자', hint: '기출문제 풀이 경험이 있어요' },
];
const HOURS = [
  { value: 1, label: '1시간' },
  { value: 2, label: '2시간' },
  { value: 3, label: '3시간' },
  { value: 4, label: '4시간 이상' },
];
const WEEKDAYS = [
  { value: 'MONDAY', label: '월' },
  { value: 'TUESDAY', label: '화' },
  { value: 'WEDNESDAY', label: '수' },
  { value: 'THURSDAY', label: '목' },
  { value: 'FRIDAY', label: '금' },
  { value: 'SATURDAY', label: '토' },
  { value: 'SUNDAY', label: '일' },
];
/**
 * AI가 만드는 동안 시간에 따라 차례로 보여 줄 안내 (after: 몇 초 뒤부터).
 * 서버는 다 만든 뒤 한 번에 답하고 그 시간 대부분이 AI 응답 대기라, 진행 상황 대신 처리 순서대로 안내하고 마지막 문구에서 멈춘다
 */
const LOADING_STEPS = [
  { after: 0, text: '설문 내용을 확인하고 있어요' },
  { after: 4, text: 'AI가 과목을 어떤 순서로 공부할지 정하고 있어요' },
  { after: 20, text: 'AI가 과목마다 공부할 주제를 고르고 있어요' },
  { after: 50, text: '공부하는 요일에 맞춰 날짜를 나누고 있어요' },
  { after: 80, text: '거의 다 됐어요. 조금만 기다려 주세요' },
];

/** 로딩 화면의 단계 안내 한 줄 (1초마다 지난 시간을 세서 문구를 바꾼다) */
function LoadingStep() {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setElapsed((seconds) => seconds + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const index = LOADING_STEPS.findLastIndex((step) => elapsed >= step.after);
  return (
    <p className="ai-planner__loading-step" key={index}>
      <span className="ai-planner__loading-count">
        {index + 1}/{LOADING_STEPS.length}
      </span>
      {LOADING_STEPS[index].text}
    </p>
  );
}

/** 처음 들어왔을 때 고른 공부 요일 (이 값에서 바꾸면 '작성 중') */
const DEFAULT_STUDY_DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'];
/** 학습 스타일 → 이론 비율(%) */
const STYLES = [
  { value: 50, label: '균형형', hint: '개념과 문제 풀이를 고르게' },
  { value: 70, label: '개념 중심형', hint: '기초 학습을 충분히' },
  { value: 30, label: '실전 중심형', hint: '기출문제 및 복습 위주' },
];

const scheduleLabel = (s) =>
  `${[s.exam_round, s.exam_stage].filter(Boolean).join(' ')} · ${
    s.exam_start_date === s.exam_end_date ? s.exam_start_date : `${s.exam_start_date} ~ ${s.exam_end_date}`
  }`;

// AI 플래너 설문 (VIEW-08, 담당: 박준성). 7개 항목을 받아 AI 플랜을 만들고 플래너 다이어리로 이동한다
export default function AiPlannerPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const today = todayString();

  const [exam, setExam] = useState(null); // { jmcd, jmfldnm }
  const [keyword, setKeyword] = useState('');
  const debouncedKeyword = useDebounce(keyword.trim(), 300);
  const results = useOptions(
    'qualifications',
    debouncedKeyword ? { query: debouncedKeyword, limit: SEARCH_LIMIT } : null,
  );

  const [schedulesResult, setSchedulesResult] = useState({ jmcd: null, schedules: [], error: false });
  const [scheduleId, setScheduleId] = useState('');
  const [examDate, setExamDate] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [baseLevel, setBaseLevel] = useState(BASE_LEVELS[0].value);
  const [dailyHours, setDailyHours] = useState(2);
  const [studyDays, setStudyDays] = useState(DEFAULT_STUDY_DAYS);
  const [theoryRatio, setTheoryRatio] = useState(STYLES[0].value);

  const [targetExams, setTargetExams] = useState(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState('');

  // 추천 카드·관심 자격증·플래너에서 ?jmcd= 로 넘어온 자격증 (불러오는 동안 설문 전체가 스켈레톤)
  const initialJmcd = searchParams.get('jmcd');
  const [prefilling, setPrefilling] = useState(Boolean(initialJmcd));
  // 넘어와서 미리 채운 자격증 (이것만 있으면 아직 '작성 중'이 아니다)
  const [prefilledJmcd, setPrefilledJmcd] = useState(null);
  useEffect(() => {
    if (!initialJmcd) return undefined;
    let ignore = false;
    getQualificationDetail(initialJmcd)
      .then((data) => {
        if (ignore) return;
        setExam({ jmcd: data.jmcd, jmfldnm: data.qualification.jmfldnm });
        setPrefilledJmcd(data.jmcd);
      })
      .catch(() => {
        if (!ignore) setMessage('넘어온 자격증 정보를 불러오지 못했습니다. 자격증을 다시 검색해 주세요.');
      })
      .finally(() => {
        if (!ignore) setPrefilling(false);
      });
    return () => {
      ignore = true;
    };
  }, [initialJmcd]);

  useEffect(() => {
    let ignore = false;
    getTargetExams()
      .then((list) => {
        if (!ignore) setTargetExams(list);
      })
      .catch(() => {
        if (!ignore) setTargetExams([]);
      });
    return () => {
      ignore = true;
    };
  }, []);

  // 자격증을 고르면 그 자격증의 시험 회차를 불러온다 (지난 회차는 제외)
  useEffect(() => {
    if (!exam) return undefined;
    let ignore = false;
    getQualificationDetail(exam.jmcd)
      .then((data) => {
        if (!ignore) {
          setSchedulesResult({
            jmcd: exam.jmcd,
            schedules: (data.schedules ?? []).filter((s) => s.exam_status !== 'ENDED' && s.exam_end_date > today),
            error: false,
          });
        }
      })
      .catch(() => {
        if (!ignore) setSchedulesResult({ jmcd: exam.jmcd, schedules: [], error: true });
      });
    return () => {
      ignore = true;
    };
  }, [exam, today]);

  // 처음 들어갈 때 검사(목표 자격증 수 · 넘어온 자격증)가 끝날 때까지는 설문 전체를 스켈레톤으로
  const pageLoading = targetExams === null || prefilling;
  const schedulesLoading = exam && schedulesResult.jmcd !== exam.jmcd;
  const schedules = exam && !schedulesLoading ? schedulesResult.schedules : [];
  const schedule = schedules.find((s) => String(s.schedule_id) === scheduleId);
  const examDateMin = schedule ? [schedule.exam_start_date, addDays(today, 1)].sort()[1] : undefined;
  const existing = exam && targetExams?.find((t) => t.jmcd === exam.jmcd);

  // 처음 들어왔을 때 값에서 하나라도 바꿨으면 작성 중 (넘어온 자격증만 채워진 상태는 아님)
  const dirty =
    (exam?.jmcd ?? null) !== prefilledJmcd ||
    keyword.trim() !== '' ||
    scheduleId !== '' ||
    examDate !== '' ||
    startDate !== today ||
    baseLevel !== BASE_LEVELS[0].value ||
    dailyHours !== 2 ||
    studyDays.length !== DEFAULT_STUDY_DAYS.length ||
    studyDays.some((day) => !DEFAULT_STUDY_DAYS.includes(day)) ||
    theoryRatio !== STYLES[0].value;
  // 직접 플래너 생성하기·생성 완료처럼 일부러 이동할 때는 묻지 않는다
  const leavingOnPurpose = useRef(false);
  const goOnPurpose = (to, options) => {
    leavingOnPurpose.current = true;
    navigate(to, options);
  };
  // 작성 중이거나 AI가 만드는 중에 다른 메뉴·뒤로가기로 나가면 확인 팝업
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !leavingOnPurpose.current && (dirty || creating) && currentLocation.pathname !== nextLocation.pathname,
  );
  // 새로고침·탭 닫기는 브라우저 기본 확인창 (문구는 브라우저가 정한다)
  useEffect(() => {
    if (!dirty && !creating) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, creating]);

  /** 나가기 버튼: 이전 페이지로 (바로 들어와서 이전 페이지가 없으면 플래너). 작성 중이면 위 확인 팝업이 뜬다 */
  const leavePage = () => {
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate('/planner');
  };

  const chooseExam = (item) => {
    setExam({ jmcd: item.jmcd, jmfldnm: item.jmfldnm });
    setKeyword('');
    setScheduleId('');
    setExamDate('');
    setMessage('');
  };

  const chooseSchedule = (id) => {
    setScheduleId(id);
    const picked = schedules.find((s) => String(s.schedule_id) === id);
    // 시험이 하루뿐이면 시험일을 바로 정한다
    setExamDate(picked && picked.exam_start_date === picked.exam_end_date ? picked.exam_start_date : '');
  };

  const toggleDay = (day) =>
    setStudyDays((days) => (days.includes(day) ? days.filter((d) => d !== day) : [...days, day]));

  /** 생성 전 검사: 문제가 있으면 안내 문구 */
  const validate = () => {
    if (!exam) return '목표 자격증을 선택해 주세요.';
    if (!schedule || !examDate) return '응시할 시험 회차와 시험일을 선택해 주세요.';
    if (examDate < schedule.exam_start_date || examDate > schedule.exam_end_date) {
      return '시험일은 선택한 회차 기간 안에서 골라 주세요.';
    }
    if (!startDate || startDate < today) return '학습 시작일은 오늘 이후로 선택해 주세요.';
    if (startDate >= examDate) return '학습 시작일은 시험일보다 앞이어야 합니다.';
    if (studyDays.length === 0) return '공부 가능한 요일을 하나 이상 골라 주세요.';
    if (!existing && (targetExams?.length ?? 0) >= MAX_TARGET_EXAMS) {
      return `목표 자격증은 최대 ${MAX_TARGET_EXAMS}개까지예요. 플래너에서 하나를 삭제한 뒤 다시 시도해 주세요.`;
    }
    return null;
  };

  const submit = () => {
    const error = validate();
    if (error) {
      setMessage(error);
      return;
    }
    setMessage('');
    // 이미 목표인 자격증이면 그 자격증의 일정이 통째로 바뀐다는 것을 먼저 확인
    if (existing) setConfirmReplace(true);
    else generate();
  };

  const generate = async () => {
    setConfirmReplace(false);
    setCreating(true);
    try {
      await createAiPlan({
        jmcd: exam.jmcd,
        exam_schedule_id: schedule.schedule_id,
        exam_date: examDate,
        start_date: startDate,
        base_level: baseLevel,
        daily_hours: dailyHours,
        study_days: studyDays,
        theory_ratio: theoryRatio,
      });
      goOnPurpose('/planner', { state: { jmcd: exam.jmcd } });
    } catch (e) {
      setCreating(false);
      setMessage(
        e.code === 'ECONNABORTED'
          ? 'AI 응답이 너무 오래 걸려 멈췄습니다. 잠시 후 다시 시도해 주세요. (기존 플래너는 그대로입니다)'
          : `${e.response?.data?.message ?? '플래너를 만들지 못했습니다.'} (기존 플래너는 그대로입니다)`,
      );
    }
  };

  const studyDayCount =
    examDate && startDate && startDate < examDate
      ? Array.from({ length: diffDays(startDate, examDate) }, (_, i) => addDays(startDate, i)).filter((date) =>
          studyDays.includes(WEEKDAYS[(new Date(`${date}T00:00:00`).getDay() + 6) % 7].value),
        ).length
      : null;

  return (
    <div className="ai-planner">
      <div className="ai-planner__inner">
        <div className="ai-planner__top">
          <button
            type="button"
            className="ai-planner__direct"
            onClick={() => goOnPurpose('/planner', exam ? { state: { addJmcd: exam.jmcd } } : undefined)}
          >
            직접 플래너 생성하기
            <span className="chevron" aria-hidden="true" />
          </button>
        </div>

        {pageLoading ? (
          <AiPlannerSkeleton />
        ) : (
          <div className="ai-planner__card">
            <header className="ai-planner__head">
              <div>
                <h1 className="ai-planner__title">AI 학습 플래너 생성</h1>
                <p className="ai-planner__subtitle">자격증 시험 일정에 맞춰 공부 계획을 만들어 드려요</p>
              </div>
              <div className="ai-planner__head-actions">
                <span className="ai-planner__badge">설문 입력</span>
                <button type="button" className="ai-planner__leave" onClick={leavePage}>
                  나가기
                </button>
              </div>
            </header>

            <SurveyStep number={1} title="목표 자격증" description="자격증 이름으로 검색해서 선택해 주세요.">
              {exam ? (
                <div className="ai-planner__selected">
                  <strong>{exam.jmfldnm}</strong>
                  {existing && <span className="ai-planner__tag">이미 목표 자격증</span>}
                  <button type="button" className="ai-planner__link" onClick={() => setExam(null)}>
                    변경
                  </button>
                </div>
              ) : (
                <>
                  <input
                    className="ai-planner__input"
                    value={keyword}
                    placeholder="예: 정보처리, 한식조리"
                    onChange={(event) => setKeyword(event.target.value)}
                  />
                  {debouncedKeyword && (
                    <ul className="ai-planner__results">
                      {results === null && <li className="ai-planner__hint">찾는 중입니다.</li>}
                      {results?.length === 0 && <li className="ai-planner__hint">검색 결과가 없습니다.</li>}
                      {results?.map((item) => (
                        <li key={item.jmcd}>
                          <button type="button" onClick={() => chooseExam(item)}>
                            <span>
                              {item.jmfldnm}
                              <small>{[item.qualgbnm, item.grade_level].filter(Boolean).join(' · ')}</small>
                            </span>
                            <span aria-hidden="true">+</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </SurveyStep>

            <SurveyStep number={2} title="응시 시험 회차" description="선택한 자격증의 앞으로 남은 시험 회차입니다.">
              {/* 자격증을 고른 뒤 회차를 불러오는 동안은 스켈레톤 */}
              {schedulesLoading ? (
                <Skeleton height={44} radius={10} />
              ) : (
                <Select
                  className="ai-planner__select"
                  label="응시 회차"
                  value={scheduleId}
                  options={
                    schedules.length === 0
                      ? []
                      : [
                          { value: '', label: '회차 선택' },
                          ...schedules.map((s) => ({ value: String(s.schedule_id), label: scheduleLabel(s) })),
                        ]
                  }
                  placeholder={!exam ? '먼저 목표 자격증을 선택해 주세요' : '앞으로 남은 시험 회차가 없습니다'}
                  disabled={!exam || schedules.length === 0}
                  onChange={chooseSchedule}
                />
              )}
              {schedule && (
                <div className="ai-planner__notice">
                  <p className="ai-planner__notice-title">시험일</p>
                  {schedule.exam_start_date === schedule.exam_end_date ? (
                    <p>{examDate} 에 시험을 봐요.</p>
                  ) : (
                    <label className="ai-planner__inline">
                      시험 기간({schedule.exam_start_date} ~ {schedule.exam_end_date}) 중 응시할 날
                      <input
                        type="date"
                        className="ai-planner__date"
                        value={examDate}
                        min={examDateMin}
                        max={schedule.exam_end_date}
                        onChange={(event) => setExamDate(event.target.value)}
                      />
                    </label>
                  )}
                </div>
              )}
              {schedulesResult.error && exam && (
                <p className="ai-planner__error">시험 회차를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>
              )}
            </SurveyStep>

            <SurveyStep number={3} title="학습 시작일">
              <input
                type="date"
                className="ai-planner__input"
                value={startDate}
                min={today}
                max={examDate ? addDays(examDate, -1) : undefined}
                onChange={(event) => setStartDate(event.target.value)}
              />
            </SurveyStep>

            <SurveyStep number={4} title="현재 학습 수준">
              <div className="ai-planner__radios">
                {BASE_LEVELS.map((level) => (
                  <label key={level.value} className="ai-planner__radio">
                    <input
                      type="radio"
                      name="base-level"
                      checked={baseLevel === level.value}
                      onChange={() => setBaseLevel(level.value)}
                    />
                    {level.label} <span>— {level.hint}</span>
                  </label>
                ))}
              </div>
            </SurveyStep>

            <SurveyStep
              number={5}
              title="하루 평균 공부 가능 시간"
              description="학습량을 정하는 데만 쓰고, 다이어리에는 시간을 표시하지 않아요."
            >
              <div className="ai-planner__radios ai-planner__radios--row">
                {HOURS.map((hour) => (
                  <label key={hour.value} className="ai-planner__radio">
                    <input
                      type="radio"
                      name="daily-hours"
                      checked={dailyHours === hour.value}
                      onChange={() => setDailyHours(hour.value)}
                    />
                    {hour.label}
                  </label>
                ))}
              </div>
            </SurveyStep>

            <SurveyStep number={6} title="공부 가능한 요일">
              <div className="ai-planner__days">
                {WEEKDAYS.map((day) => (
                  <button
                    key={day.value}
                    type="button"
                    className={`ai-planner__day${studyDays.includes(day.value) ? ' is-selected' : ''}`}
                    aria-pressed={studyDays.includes(day.value)}
                    onClick={() => toggleDay(day.value)}
                  >
                    {day.label}
                  </button>
                ))}
              </div>
              {studyDayCount !== null && (
                <p className="ai-planner__hint">시험 전날까지 공부하는 날은 모두 {studyDayCount}일이에요.</p>
              )}
            </SurveyStep>

            <SurveyStep number={7} title="학습 계획 스타일">
              <div className="ai-planner__radios">
                {STYLES.map((style) => (
                  <label key={style.value} className="ai-planner__radio">
                    <input
                      type="radio"
                      name="style"
                      checked={theoryRatio === style.value}
                      onChange={() => setTheoryRatio(style.value)}
                    />
                    {style.label} <span>— {style.hint}</span>
                  </label>
                ))}
              </div>
            </SurveyStep>

            {message && <p className="ai-planner__error ai-planner__error--submit">{message}</p>}

            <button type="button" className="ai-planner__submit" onClick={submit} disabled={creating}>
              AI 학습 플래너 생성하기
            </button>
          </div>
        )}
      </div>

      {confirmReplace && (
        <PopupModal
          icon={null}
          title={`${exam.jmfldnm}은(는) 이미 목표 자격증이에요`}
          message="다시 만들면 이 자격증의 일정바·세부 일정이 모두 새 계획으로 바뀌고, 직접 만들거나 고친 일정도 함께 사라집니다. (메모는 그대로 남아요)"
          onClose={() => setConfirmReplace(false)}
          buttons={[
            { text: '취소', variant: 'secondary', onClick: () => setConfirmReplace(false) },
            { text: '다시 만들기', variant: 'primary', onClick: generate },
          ]}
        />
      )}

      {creating && (
        <div className="ai-planner__loading" role="status" aria-live="polite">
          <div className="ai-planner__spinner" aria-hidden="true" />
          <p className="ai-planner__loading-title">학습 플래너를 만드는 중입니다…</p>
          <LoadingStep />
          <p className="ai-planner__loading-sub">1~3분 정도 걸릴 수 있어요.</p>
        </div>
      )}

      {/* 다른 메뉴·뒤로가기로 나갈 때: 만드는 중이면 계속 저장된다는 안내, 작성 중이면 내용이 사라진다는 안내 */}
      {blocker.state === 'blocked' &&
        (creating ? (
          <PopupModal
            icon={null}
            title="플래너를 만드는 중이에요"
            message="지금 나가도 플래너는 계속 만들어져 저장됩니다. 나가시겠습니까?"
            onClose={() => blocker.reset()}
            buttons={[
              { text: '나가기', variant: 'secondary', onClick: () => blocker.proceed() },
              { text: '기다리기', variant: 'primary', onClick: () => blocker.reset() },
            ]}
          />
        ) : (
          <PopupModal
            icon={null}
            title="작성 중인 설문이 있어요"
            message="현재 작성 중인 내용이 사라집니다. 그래도 나가시겠습니까?"
            onClose={() => blocker.reset()}
            buttons={[
              { text: '나가기', variant: 'secondary', onClick: () => blocker.proceed() },
              { text: '계속 작성하기', variant: 'primary', onClick: () => blocker.reset() },
            ]}
          />
        ))}
    </div>
  );
}
