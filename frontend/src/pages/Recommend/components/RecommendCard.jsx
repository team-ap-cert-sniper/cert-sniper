import { memo } from 'react';
import { Link } from 'react-router-dom';
import FavoriteButton from '@/components/common/FavoriteButton';
import CountUp from '@/pages/Recommend/components/CountUp';
import ScoreReason from '@/pages/Recommend/components/ScoreReason';
import { formatNumber, formatPercent } from '@/utils/format';

const REGISTRATION_LABELS = {
  NOT_OPEN: '접수 예정',
  OPEN: '접수 중',
  VACANCY_NOT_OPEN: '빈자리 접수 예정',
  VACANCY_OPEN: '빈자리 접수 중',
  UNKNOWN: '접수일 미정',
};
// 전공 맞춤 연결 근거: [추천 단계, 근거]. 추천은 전공 → 학부 → 계열 순으로 채움
const BASIS_LABELS = {
  existing_direct_links: ['전공', '학과 직접 연결'],
  recommended: ['전공', '전공 연관'],
  faculty_aggregate: ['학부', '소속 학과 합산'],
  faculty_majors: ['학부', '같은 학부 학과'],
  same_subfield: ['계열', '동계열 공통'],
  related_majors: ['계열', '같은 계열 학과'],
  same_job_category: ['계열', '같은 직무 분류'],
};
const MATCH_LABELS = { JOB_CATEGORY: '희망 직무', INTEREST_FIELD: '관심 분야' };
const NO_SCHEDULE = '일정 없음';

const monthDay = (date) => {
  const [, m, d] = date.split('-').map(Number);
  return `${m}월 ${d}일`;
};
const period = (start, end) => (start && end ? `${monthDay(start)} ~ ${monthDay(end)}` : '');

// 자격증 추천 유형: 조건 선택은 일치한 조건, 전공 맞춤은 추천 단계와 연결 근거
function recommendType(item) {
  if (item.interest_matches?.length) {
    return `${item.interest_matches.map((m) => MATCH_LABELS[m.type]).join('·')} 맞춤`;
  }
  const [stage, basis] = BASIS_LABELS[item.basis] ?? ['전공', item.basis];
  return `${stage} 맞춤 · ${basis}`;
}

const aboutPercent = (value) => `약 ${formatPercent(value, 0)}`;

// 최근 합격률: 최근 연도 마지막 단계(최종) 기준
function passRate(latest, countUp) {
  const last = latest?.items.at(-1);
  if (!last || last.pass_rate_pct === null) return { value: '정보 없음' };
  // 응시자가 적으면 합격률이 극단적으로 보일 수 있어 응시자 수를 옆에 같이 표시
  return {
    value: (
      <>
        <CountUp value={last.pass_rate_pct} run={countUp} format={aboutPercent} />
        {last.examinees != null && (
          <span className="recommend-card__people">응시 {formatNumber(last.examinees)}명</span>
        )}
      </>
    ),
    note: `${latest.year} ${last.exam_stage}`,
  };
}

function registration(schedule) {
  if (!schedule) return { value: NO_SCHEDULE };
  const vacancy = schedule.registration_status.startsWith('VACANCY');
  const dates = vacancy
    ? period(schedule.vacancy_registration_start_date, schedule.vacancy_registration_end_date)
    : period(schedule.registration_start_date, schedule.registration_end_date);
  return {
    value: dates || REGISTRATION_LABELS[schedule.registration_status],
    note: `${schedule.exam_stage} ${REGISTRATION_LABELS[schedule.registration_status]}`,
  };
}

const nearestExam = (schedule) =>
  schedule
    ? { value: monthDay(schedule.exam_start_date), note: `${schedule.exam_stage} · ${schedule.dday_label}` }
    : { value: NO_SCHEDULE };

function CalendarIcon() {
  return (
    <svg className="recommend-card__icon" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="2" y="3" width="12" height="11" rx="1.5" />
      <path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" />
    </svg>
  );
}

function Tile({ label, value, note }) {
  return (
    <div className="recommend-card__tile">
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </div>
  );
}

// countUp: 처음 보일 때 숫자가 올라감 (양옆 카드를 누를 수 없게 하는 inert는 RecommendCarousel이 카드 바깥에 둠)
// reasonOpen: 추천 근거 펼침 (한 번 열면 양옆·다음 카드도 모두 열린 채로)
function RecommendCard({
  item,
  rank,
  scoreBasisDate,
  onToggleFavorite,
  countUp = false,
  reasonOpen = false,
  onReasonToggle,
}) {
  const { card } = item;
  const field = card.job_category_name || card.interest_field_name;
  const type = [field && `${field} 분야`, card.qualgbnm].filter(Boolean).join(' | ');

  return (
    <article className="recommend-card">
      <header className="recommend-card__head">
        <div>
          <p className="recommend-card__rank">추천 {rank}위</p>
          <h2 className="recommend-card__name">{item.jmfldnm}</h2>
          <p className="recommend-card__type">{type}</p>
        </div>
        <FavoriteButton favorited={item.favorited} onClick={() => onToggleFavorite(item)} />
      </header>

      {card.summary && <p className="recommend-card__summary">{card.summary}</p>}

      <div className="recommend-card__tiles">
        <Tile
          label="자격증 추천 유형"
          value={recommendType(item)}
          note={
            <>
              추천 점수 <CountUp value={item.score} run={countUp} />점
            </>
          }
        />
        <Tile label="최근 합격률" {...passRate(card.pass_rate_latest, countUp)} />
        <Tile label="다음 접수 기간" {...registration(card.next_registration)} />
        <Tile
          label={
            <>
              <CalendarIcon />
              가장 가까운 시험 일정
            </>
          }
          {...nearestExam(card.nearest_exam)}
        />
      </div>

      <details
        className="recommend-card__reason"
        open={reasonOpen}
        onToggle={(e) => {
          if (e.currentTarget.open !== reasonOpen) onReasonToggle?.(e.currentTarget.open);
        }}
      >
        <summary>추천 근거 보기</summary>
        <ScoreReason score={item.score} breakdown={item.score_breakdown} scoreBasisDate={scoreBasisDate} />
      </details>

      <footer className="recommend-card__actions">
        <Link className="recommend-card__detail" to={`/qualifications/${item.jmcd}`}>
          상세보기 →
        </Link>
        <Link className="recommend-card__planner" to={`/ai-planner?jmcd=${item.jmcd}`}>
          AI 플래너 생성하기
        </Link>
      </footer>
    </article>
  );
}

// 카드를 넘길 때는 가운데가 바뀐 두 장만 다시 그리게 (나머지 카드는 props가 그대로라 건너뜀)
export default memo(RecommendCard);
