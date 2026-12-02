/*
 * 메인 기능 소개 카드 안의 미니 애니메이션 (담당: 유다연)
 * 실제 페이지(추천 · 플래너 · 합격수기)의 흐름을 가짜 데이터로 흉내 낸 장식용 화면이다.
 * API를 부르지 않고, 다른 팀원 파일도 불러오지 않는다. 움직임은 전부 showcase-demos.css의 keyframes가 담당.
 * 플래너 · 합격 후기는 실제 화면처럼 라벤더 바탕 + 흰 카드 모양 (SHOWCASE_DEMOS에 없으면 ScrollShowcase가 글자 카드를 보여 줌)
 */
import '@/styles/showcase-demos.css';

const REC_CARDS = [
  { name: '정보처리기사', type: 'IT 분야 | 국가기술자격', score: 92, rate: '약 54%', exam: '3월 8일' },
  { name: '전기기사', type: '전기 분야 | 국가기술자격', score: 87, rate: '약 31%', exam: '3월 15일' },
  { name: '산업안전기사', type: '안전 분야 | 국가기술자격', score: 81, rate: '약 47%', exam: '4월 5일' },
];

const PLAN_DAYS = ['월', '화', '수', '목', '금', '토', '일'];
const PLAN_HOURS = ['1시간', '2시간', '3시간', '4시간 이상'];

// 다이어리 타임라인 날짜 (가운데 '2'가 오늘)
const PLAN_DATES = [
  { day: '29', month: '11월' },
  { day: '30' },
  { day: '1', month: '12월' },
  { day: '2', today: true },
  { day: '3' },
  { day: '4' },
  { day: '5', sat: true },
];

// 타임라인 한 줄 = 목표 자격증 하나 (start·span은 날짜 칸 기준, dots는 세부 일정 ◆ 위치)
const PLAN_ROWS = [
  { name: '정보처리기사', color: '#e8bcce', start: 1, span: 7, dots: [3, 5], selected: true },
  { name: '컴퓨터활용능력', color: '#cdbdf2', start: 3, span: 5, dots: [] },
];

const STORY_BASES = ['노베이스', '기초 지식 있음', '전공자', '실무자'];
const STORY_ATTEMPTS = ['1회', '2회', '3회', '4회 이상'];

// 목록에서 함께 보이는 다른 사람들의 후기
const OTHER_STORIES = [
  { rank: 'legend', nickname: '안전제일', cert: '산업안전기사', preview: '직장 다니면서 붙은 공부 루틴 공유해요' },
  { rank: 'apprentice', nickname: '전기왕', cert: '전기기사', preview: '실기는 기출 5회독이 답이었어요' },
  { rank: 'marksman', nickname: '데이터러', cert: 'SQLD', preview: '2주 만에 합격한 요약 노트 방법' },
  { rank: 'trainee', nickname: '첫도전', cert: '컴퓨터활용능력 1급', preview: '함수 문제는 이렇게 연습했어요' },
];

// 마우스 커서 + 클릭할 때 퍼지는 동그라미
function Cursor({ className }) {
  return (
    <span className={`demo-cursor ${className}`}>
      <span className="demo-cursor__ripple" />
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 3l14 8-6 1.6L10 19z" fill="#1f2328" stroke="#ffffff" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

// ① 맞춤 자격증 추천: 커버플로우 카드 3장이 차례로 가운데로 돌아옴 (정보처리기사 차례에 AI 플래너 생성하기 클릭)
export function RecommendDemo() {
  return (
    <div className="demo demo-rec">
      <div className="demo-rec__track">
        {REC_CARDS.map((card, i) => (
          <div key={card.name} className={`demo-rec__card demo-rec__card--${i + 1}`}>
            <p className="demo-rec__rank">추천 {i + 1}위</p>
            <p className="demo-rec__name">{card.name}</p>
            <p className="demo-rec__type">{card.type}</p>
            <div className="demo-rec__tiles">
              <span>
                <small>추천 점수</small>
                <b>{card.score}점</b>
              </span>
              <span>
                <small>최근 합격률</small>
                <b>{card.rate}</b>
              </span>
              <span>
                <small>가까운 시험</small>
                <b>{card.exam}</b>
              </span>
              <span>
                <small>접수</small>
                <b>접수 예정</b>
              </span>
            </div>
            <div className="demo-rec__actions">
              <span>상세보기 →</span>
              <span className="demo-rec__primary">AI 플래너 생성하기</span>
            </div>
          </div>
        ))}
      </div>
      <div className="demo-rec__dots">
        {REC_CARDS.map((card, i) => (
          <span key={card.name} className={`demo-rec__dot demo-rec__dot--${i + 1}`} />
        ))}
      </div>
      {/* 정보처리기사 카드가 가운데 올 때 'AI 플래너 생성하기'를 누름 → 스크롤하면 자격증 카드가 플래너로 날아감 */}
      <Cursor className="demo-rec__cursor" />
    </div>
  );
}

// ② 플래너 다이어리: AI 학습 플래너 설문(자격증 입력 · 학습 수준 · 요일) → "AI 학습 플래너 생성하기" 클릭
// → 만드는 중 → 플래너 화면(상단 바 + 자격증별 타임라인, 일정 바가 차례로 그려짐)
export function PlannerDemo() {
  return (
    <div className="demo demo-plan">
      <div className="demo-scene demo-plan__form">
        <div className="demo-plan__head">
          <div>
            <p className="demo-heading">AI 학습 플래너 생성</p>
            <small>자격증 시험 일정에 맞춰 공부 계획을 만들어 드려요</small>
          </div>
          <span className="demo-badge">설문 입력</span>
        </div>
        <div className="demo-plan__step">
          <p className="demo-plan__label">
            <b>01</b> 목표 자격증
          </p>
          <span className="demo-plan__input">
            <span className="demo-plan__typing">정보처리기사</span>
          </span>
        </div>
        <div className="demo-plan__step">
          <p className="demo-plan__label">
            <b>04</b> 현재 학습 수준
          </p>
          <div className="demo-plan__radios">
            <span className="demo-plan__radio demo-plan__radio--first">노베이스</span>
            <span className="demo-plan__radio demo-plan__radio--pick">기초</span>
            <span className="demo-plan__radio">경험자</span>
          </div>
        </div>
        <div className="demo-plan__step">
          <p className="demo-plan__label">
            <b>05</b> 하루 평균 공부 가능 시간
          </p>
          <div className="demo-plan__radios">
            {PLAN_HOURS.map((hour, i) => (
              <span key={hour} className={`demo-plan__radio${i === 1 ? ' is-on' : ''}`}>
                {hour}
              </span>
            ))}
          </div>
        </div>
        <div className="demo-plan__step">
          <p className="demo-plan__label">
            <b>06</b> 공부 가능한 요일
          </p>
          <div className="demo-plan__days">
            {PLAN_DAYS.map((day, i) => (
              <span
                key={day}
                className={`demo-plan__day${i < 5 ? ' is-on' : ''}${i === 5 ? ' demo-plan__day--pick' : ''}`}
              >
                {day}
              </span>
            ))}
          </div>
        </div>
        <span className="demo-plan__submit">AI 학습 플래너 생성하기</span>
      </div>

      <div className="demo-scene demo-plan__loading">
        <span className="demo-plan__spinner" />
        <p className="demo-heading">학습 플래너를 만드는 중입니다…</p>
        <small>AI가 계획을 짜고 있어요</small>
      </div>

      <div className="demo-scene demo-plan__diary">
        <div className="demo-plan__top">
          <div className="demo-plan__top-field">
            <small>목표 자격증</small>
            <span className="demo-plan__select">
              <i style={{ background: '#e8bcce' }} />
              정보처리기사
              <span className="demo-plan__caret">⌄</span>
            </span>
          </div>
          <div className="demo-plan__top-field">
            <small>잔여일자</small>
            <span className="demo-plan__pill demo-plan__dday">D-96</span>
          </div>
          <div className="demo-plan__top-field">
            <small>시험일</small>
            <span className="demo-plan__pill">03 / 08</span>
          </div>
          <span className="demo-plan__ai">AI 플래너 생성하기 →</span>
        </div>

        <div className="demo-plan__timeline">
          <div className="demo-plan__corner">학습 과목</div>
          {PLAN_DATES.map((date, i) => (
            <div
              key={date.day}
              className={`demo-plan__date${date.today ? ' is-today' : ''}${date.sat ? ' is-sat' : ''}`}
              style={{ gridColumn: i + 2 }}
            >
              {date.month && <small>{date.month}</small>}
              {date.day}
            </div>
          ))}
          {PLAN_ROWS.map((row, i) => (
            <div key={row.name} className="demo-plan__row" style={{ '--row': i + 2 }}>
              <div className={`demo-plan__name${row.selected ? ' is-selected' : ''}`}>
                <i style={{ background: row.color }} />
                {row.name}
              </div>
              <span
                className={`demo-plan__bar demo-plan__bar--${i + 1}`}
                style={{ '--bar-color': row.color, gridColumn: `${row.start + 1} / span ${row.span}` }}
              >
                {row.dots.map((dot) => (
                  <span
                    key={dot}
                    className="demo-plan__dot"
                    style={{ left: `${((dot - row.start + 0.5) / row.span) * 100}%` }}
                  />
                ))}
              </span>
            </div>
          ))}
          <div className="demo-plan__add">
            <span>+</span>
          </div>
          <span className="demo-plan__today-col" />
        </div>
      </div>

      <Cursor className="demo-plan__cursor" />
    </div>
  );
}

// ③ 합격 후기: 후기 등록(자격증 입력 · 응시자 베이스 · 응시 횟수 · 내용) → "등록하기" 클릭
// → 등급 상승 알림 → 목록 화면(등급 대시보드가 명사수로 오르고, 새 후기 카드가 맨 위에 생김)
export function StoryDemo() {
  return (
    <div className="demo demo-story">
      <div className="demo-scene demo-story__form">
        <div>
          <small className="demo-story__crumb">← 시험 합격 후기 › 후기 등록</small>
          <p className="demo-heading">합격 후기 등록</p>
        </div>
        <div className="demo-story__card">
          <p className="demo-story__label">
            자격증 종목 <em>*</em>
          </p>
          <span className="demo-story__input">
            <span className="demo-story__typing">정보처리기사</span>
          </span>
          <p className="demo-story__label">응시자 베이스</p>
          <div className="demo-story__options">
            {STORY_BASES.map((base, i) => (
              <span key={base} className={`demo-story__option${i === 1 ? ' demo-story__option--base' : ''}`}>
                {base}
              </span>
            ))}
          </div>
          <p className="demo-story__label">시험 응시 횟수</p>
          <div className="demo-story__options">
            {STORY_ATTEMPTS.map((attempt, i) => (
              <span key={attempt} className={`demo-story__option${i === 0 ? ' demo-story__option--attempt' : ''}`}>
                {attempt}
              </span>
            ))}
          </div>
          <p className="demo-story__label">
            생생한 합격 후기 내용 <em>*</em>
          </p>
          <span className="demo-story__textarea">
            <span className="demo-story__line demo-story__line--1" />
            <span className="demo-story__line demo-story__line--2" />
            <span className="demo-story__line demo-story__line--3" />
          </span>
        </div>
        <div className="demo-story__actions">
          <span>취소</span>
          <span className="demo-story__submit">✓ 등록하기</span>
        </div>
      </div>

      <div className="demo-scene demo-story__list">
        <div className="demo-story__list-head">
          <div>
            <p className="demo-heading">시험 합격 후기</p>
            <small>실제 합격생들의 생생한 공부법과 꿀팁</small>
          </div>
          <span className="demo-story__write">✎ 후기 작성하기</span>
        </div>
        <div className="demo-story__rank">
          <small className="demo-story__rank-title">
            <i /> 나의 저격 등급 대시보드
          </small>
          <div className="demo-story__rank-body">
            <span className="demo-story__rank-icon">
              <img className="demo-story__icon-old" src="/images/rank/apprentice.png" alt="" />
              <img className="demo-story__icon-new" src="/images/rank/marksman.png" alt="" />
            </span>
            <div className="demo-story__rank-text">
              <p>
                <span className="demo-story__lv">
                  <span className="demo-story__old">Lv.2</span>
                  <span className="demo-story__new">Lv.3</span>
                </span>
                <b className="demo-story__rank-name">
                  <span className="demo-story__old">견습 스나이퍼</span>
                  <span className="demo-story__new">명사수</span>
                </b>
              </p>
              <span className="demo-story__progress">
                <span />
              </span>
            </div>
          </div>
        </div>
        <div className="demo-story__item demo-story__item--new">
          <small className="demo-story__author">
            <img src="/images/rank/marksman.png" alt="" /> 합격가즈아
          </small>
          <p className="demo-story__item-title">정보처리기사</p>
          <small>비전공자로 3개월 동안 하루 2시간씩 공부했어요…</small>
          <span className="demo-story__chips">
            <span>기초 지식 있음</span>
            <span>응시 1회</span>
          </span>
        </div>
        <div className="demo-story__others">
          {OTHER_STORIES.map((story, i) => (
            <div key={story.nickname} className={`demo-story__item demo-story__other demo-story__other--${i + 1}`}>
              <small className="demo-story__author">
                <img src={`/images/rank/${story.rank}.png`} alt="" /> {story.nickname}
              </small>
              <p className="demo-story__item-title">{story.cert}</p>
              <small className="demo-story__preview">{story.preview}</small>
            </div>
          ))}
        </div>
      </div>

      <div className="demo-story__modal">
        <div className="demo-story__popup">
          <p>축하합니다! 저격 등급이 견습 스나이퍼에서 명사수(으)로 올랐습니다.</p>
          <span className="demo-story__ok">확인</span>
        </div>
      </div>

      <Cursor className="demo-story__cursor" />
    </div>
  );
}
