/*
 * 메인 기능 소개 카드 안의 미니 애니메이션 (담당: 유다연)
 * 실제 페이지(추천 · 플래너 · 합격수기)의 흐름을 가짜 데이터로 흉내 낸 장식용 화면이다.
 * API를 부르지 않고, 다른 팀원 파일도 불러오지 않는다. 움직임은 전부 showcase-demos.css의 keyframes가 담당.
 * 세 애니메이션 모두 회색 틀 없이, 분홍 테두리 흰 카드가 배경 위에 떠 있는 모양 (SHOWCASE_DEMOS에 없으면 ScrollShowcase가 글자 카드를 보여 줌)
 */
import '@/styles/showcase-demos.css';

const REC_CARDS = [
  { name: '정보처리기사', type: 'IT 분야 | 국가기술자격', score: 92, rate: '약 54%', exam: '3월 8일' },
  { name: '전기기사', type: '전기 분야 | 국가기술자격', score: 87, rate: '약 31%', exam: '3월 15일' },
  { name: '산업안전기사', type: '안전 분야 | 국가기술자격', score: 81, rate: '약 47%', exam: '4월 5일' },
];

const PLAN_DAYS = ['월', '화', '수', '목', '금', '토', '일'];

const PLAN_BARS = [
  { name: '필기 이론', color: '#e8bcce' },
  { name: '필기 기출', color: '#cdbdf2' },
  { name: '실기 이론', color: '#b9d8f5' },
  { name: '실기 기출', color: '#f6d39b' },
];

const STORIES = [
  { rank: '명사수', title: '비전공자 3개월 만에 정보처리기사 합격', meta: '정보처리기사 · 1회 합격' },
  { rank: '견습 스나이퍼', title: '실기는 기출 5회독이 답이었어요', meta: '전기기사 · 2회 합격' },
  { rank: '전설의 스나이퍼', title: '직장 다니면서 붙은 공부 루틴', meta: '산업안전기사 · 1회 합격' },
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

// ① 맞춤 자격증 추천: 커버플로우 카드 3장이 차례로 가운데로 돌아옴
function RecommendDemo() {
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
    </div>
  );
}

// ② 플래너 다이어리: AI 플래너 설문 입력 → "AI 플래너 생성하기" 클릭 → 만드는 중 → 다이어리(일정 바)로 이동
function PlannerDemo() {
  return (
    <div className="demo demo-plan">
      <div className="demo-scene demo-plan__form">
        <div>
          <p className="demo-heading">AI 학습 플래너 생성</p>
          <small>자격증 시험 일정에 맞춰 공부 계획을 만들어 드려요</small>
        </div>
        <div className="demo-plan__field">
          <small>목표 자격증</small>
          <span className="demo-input demo-plan__cert">
            <span className="demo-plan__typing">정보처리기사</span>
          </span>
        </div>
        <div className="demo-plan__field">
          <small>현재 학습 수준</small>
          <div className="demo-chips">
            <span className="demo-chip">처음 시작</span>
            <span className="demo-chip demo-plan__pick demo-plan__pick--1">기초 있음</span>
            <span className="demo-chip">복습 단계</span>
          </div>
        </div>
        <div className="demo-plan__field">
          <small>하루 평균 공부 시간</small>
          <div className="demo-chips">
            <span className="demo-chip">1시간</span>
            <span className="demo-chip demo-plan__pick demo-plan__pick--2">2시간</span>
            <span className="demo-chip">3시간 이상</span>
          </div>
        </div>
        <div className="demo-plan__field">
          <small>공부 가능한 요일</small>
          <div className="demo-chips">
            {PLAN_DAYS.map((day, i) => (
              <span key={day} className={`demo-chip demo-plan__day${i < 5 ? ' is-on' : ''}`}>
                {day}
              </span>
            ))}
          </div>
        </div>
        <span className="demo-button demo-plan__submit">AI 플래너 생성하기</span>
      </div>

      <div className="demo-scene demo-plan__loading">
        <span className="demo-plan__spinner" />
        <p className="demo-heading">학습 플래너를 만드는 중입니다…</p>
        <small>AI가 계획을 짜고 있어요</small>
      </div>

      <div className="demo-scene demo-plan__diary">
        <div className="demo-plan__top">
          <div>
            <small>목표 자격증</small>
            <p className="demo-heading">정보처리기사</p>
          </div>
          <span className="demo-badge demo-plan__dday">D-98</span>
        </div>
        <div className="demo-plan__grid">
          <span />
          <div className="demo-plan__months">
            <span>3월</span>
            <span>4월</span>
            <span>5월</span>
            <span>6월</span>
          </div>
          {PLAN_BARS.map((bar, i) => (
            <div key={bar.name} className="demo-plan__row">
              <small>{bar.name}</small>
              <span className="demo-plan__track">
                <span className={`demo-plan__bar demo-plan__bar--${i + 1}`} style={{ '--bar-color': bar.color }} />
              </span>
            </div>
          ))}
        </div>
      </div>

      <Cursor className="demo-plan__cursor" />
    </div>
  );
}

// ③ 합격수기(저격왕): 글 작성 → "작성 완료" 클릭 → 목록으로 이동 → 등급 상승 팝업
function StoryDemo() {
  return (
    <div className="demo demo-story">
      <div className="demo-scene demo-story__form">
        <p className="demo-heading">합격수기 작성</p>
        <span className="demo-input demo-story__title">
          <span className="demo-story__typing">비전공자 3개월 만에 정보처리기사 합격</span>
        </span>
        <div className="demo-chips">
          <span className="demo-chip is-on">정보처리기사</span>
          <span className="demo-chip is-on">비전공자</span>
          <span className="demo-chip is-on">1회 합격</span>
        </div>
        <span className="demo-story__textarea">
          <span className="demo-story__line demo-story__line--1" />
          <span className="demo-story__line demo-story__line--2" />
          <span className="demo-story__line demo-story__line--3" />
          <span className="demo-story__line demo-story__line--4" />
          <span className="demo-story__line demo-story__line--5" />
        </span>
        <span className="demo-button demo-story__submit">작성 완료</span>
      </div>

      <div className="demo-scene demo-story__list">
        <p className="demo-heading">저격왕</p>
        {STORIES.map((story, i) => (
          <div key={story.title} className={`demo-story__item demo-story__item--${i + 1}`}>
            <span className="demo-badge">{story.rank}</span>
            <p>{story.title}</p>
            <small>{story.meta}</small>
          </div>
        ))}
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

export const SHOWCASE_DEMOS = {
  recommend: RecommendDemo,
  planner: PlannerDemo,
  story: StoryDemo,
};
