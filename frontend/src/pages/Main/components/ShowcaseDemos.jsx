/*
 * 메인 기능 소개 카드 안의 미니 애니메이션 (담당: 유다연)
 * 실제 페이지(추천 · 플래너 · 합격 후기)의 핵심 화면 하나씩을 가짜 데이터로 흉내 낸 장식용 화면이다.
 * API를 부르지 않고, 다른 팀원 파일도 불러오지 않는다.
 *
 * 움직임: 화면 요소들이 차례로 '로딩되듯' 채워짐. 순서는 요소마다 --d(언제 시작) · --len(얼마 동안)으로 정하고,
 * 메인에서는 ScrollShowcase가 스크롤 위치에 맞춰 이 10초짜리 흐름의 어느 지점을 보여 줄지 정한다.
 * (스크롤을 내리면 채워지고, 올리면 거꾸로 비워짐). 움직임 줄이기 설정이면 다 채워진 화면만 보임.
 */
import '@/styles/showcase-demos.css';

// 요소 하나의 등장 시점: d초에 시작해서 len초 동안 (10초 흐름 기준)
const at = (d, len) => ({ '--d': `${d}s`, ...(len ? { '--len': `${len}s` } : {}) });

const REC_CARDS = [
  { name: '정보처리기사', type: 'IT 분야 | 국가기술자격', score: 92, rate: '약 54%', exam: '3월 8일' },
  { name: '전기기사', type: '전기 분야 | 국가기술자격', score: 87, rate: '약 31%', exam: '3월 15일' },
  { name: '산업안전기사', type: '안전 분야 | 국가기술자격', score: 81, rate: '약 47%', exam: '4월 5일' },
  { name: '빅데이터분석기사', type: 'IT 분야 | 국가기술자격', score: 78, rate: '약 38%', exam: '4월 12일' },
  { name: 'SQLD', type: 'IT 분야 | 국가공인민간자격', score: 74, rate: '약 42%', exam: '5월 24일' },
];

// 타임라인 날짜 (가운데 '2'가 오늘)
const PLAN_DATES = [
  { day: '29', month: '11월', sun: true },
  { day: '30' },
  { day: '1', month: '12월' },
  { day: '2', today: true },
  { day: '3' },
  { day: '4' },
  { day: '5', sat: true },
];

// 타임라인 한 줄 = 목표 자격증 하나 (start·span은 날짜 칸 기준, dots는 세부 일정 ◆ 위치, 색은 플래너 일정 색표)
const PLAN_ROWS = [
  { name: '정보처리기사', color: '#D97B8F', start: 1, span: 7, dots: [3, 5], selected: true },
  { name: '컴퓨터활용능력 1급', color: '#8FB3C9', start: 3, span: 5, dots: [6] },
  { name: 'SQLD', color: '#A7BFA7', start: 1, span: 3, dots: [2] },
  { name: '전기기사', color: '#DED5A7', start: 4, span: 4, dots: [5] },
  { name: '한국사능력검정 1급', color: '#B9B0C9', start: 2, span: 4, dots: [] },
];

// 목록에 보이는 다른 사람들의 후기 (본문은 두 줄까지 보임)
const STORIES = [
  {
    rank: 'legend',
    nickname: '안전제일',
    cert: '산업안전기사',
    prep: '2개월',
    attempt: '1회',
    date: '2026.11.28',
    preview: '직장 다니면서 출퇴근 1시간씩 이론을 돌리고, 주말엔 기출 3회분을 풀었어요. 법령 파트는 표로 정리했어요.',
  },
  {
    rank: 'apprentice',
    nickname: '전기왕',
    cert: '전기기사',
    prep: '6개월',
    attempt: '2회',
    date: '2026.11.25',
    preview: '실기는 기출 5회독이 답이었어요. 계산 문제는 유형별로 묶어서 반복하니 손이 먼저 움직이더라고요.',
  },
  {
    rank: 'marksman',
    nickname: '데이터러',
    cert: 'SQLD',
    prep: '2주',
    attempt: '1회',
    date: '2026.11.21',
    preview: '개념은 하루 한 챕터, 저녁엔 오답만 모아서 다시 풀었어요. 요약 노트 만드는 방법도 공유해요.',
  },
  {
    rank: 'trainee',
    nickname: '첫도전',
    cert: '컴퓨터활용능력 1급',
    prep: '1개월',
    attempt: '1회',
    date: '2026.11.18',
    preview: '함수 문제는 실제 시험처럼 시간을 재고 연습했어요. 쿼리 문제는 따로 모아 두고 매일 풀었어요.',
  },
  {
    rank: 'marksman',
    nickname: '분석가지망',
    cert: '빅데이터분석기사',
    prep: '3개월',
    attempt: '1회',
    date: '2026.11.12',
    preview: '통계 기초가 약해서 첫 달은 개념만 잡았어요. 실기는 파이썬 코드를 손으로 직접 써 보며 익혔어요.',
  },
  {
    rank: 'apprentice',
    nickname: '요리조리',
    cert: '한식조리기능사',
    prep: '2개월',
    attempt: '3회',
    date: '2026.11.07',
    preview: '실기에서 두 번 떨어졌는데, 시간 배분표를 만들어서 매일 같은 순서로 연습하니 붙었어요.',
  },
];

// 추천 카드 한 장의 내용
function RecCard({ card, rank }) {
  return (
    <>
      <p className="demo-rec__rank">추천 {rank}위</p>
      <p className="demo-rec__name">{card.name}</p>
      <p className="demo-rec__type">{card.type}</p>
      <div className="demo-rec__tiles">
        {[
          ['추천 점수', `${card.score}점`],
          ['최근 합격률', card.rate],
          ['가까운 시험', card.exam],
          ['접수', '접수 예정'],
        ].map(([label, value]) => (
          <span key={label}>
            <small>{label}</small>
            <b>{value}</b>
          </span>
        ))}
      </div>
      <div className="demo-rec__actions">
        <span>상세보기 →</span>
        <span className="demo-rec__primary">AI 플래너 생성하기</span>
      </div>
    </>
  );
}

// ① 맞춤 자격증 추천: 카드 5장이 한 줄로 이어져 멈춤 없이 같이 옆으로 흘러감 (움직이는 건 ScrollShowcase: 천천히 + 스크롤한 만큼)
export function RecommendDemo() {
  return (
    <div className="demo demo-rec">
      <div className="demo-rec__track">
        {REC_CARDS.map((card, i) => (
          <div key={card.name} className={`demo-rec__card demo-rec__card--${i + 1}`}>
            <RecCard card={card} rank={i + 1} />
          </div>
        ))}
      </div>
      <div className="demo-rec__dots">
        {REC_CARDS.map((card, i) => (
          <span key={card.name} className={`demo-rec__dot${i === 0 ? ' is-on' : ''}`} />
        ))}
      </div>
    </div>
  );
}

// ② 플래너 다이어리: 상단 바 → 타임라인 → 정보처리기사 일정 바가 늘어나는 동안 잔여일자 → 시험일 순서로 써짐 → 세부 일정 ◆
export function PlannerDemo() {
  return (
    <div className="demo demo-plan">
      <div className="demo-plan__top demo-card reveal-rise" style={at(0, 2.4)}>
        <div className="demo-plan__field reveal-fade" style={at(1)}>
          <small>목표 자격증</small>
          <span className="demo-plan__select">
            <i style={{ background: PLAN_ROWS[0].color }} />
            정보처리기사
            <span className="demo-plan__caret">⌄</span>
          </span>
        </div>
        {/* 잔여일자 → 시험일: 네모 칸은 처음부터 있고, 정보처리기사 일정 바가 늘어나는 동안 글자만 차례로 써짐 */}
        <div className="demo-plan__field">
          <small>잔여일자</small>
          <span className="demo-plan__pill">
            <span className="reveal-type" style={{ ...at(4.8, 1.2), '--steps': 4 }}>
              D-96
            </span>
          </span>
        </div>
        <div className="demo-plan__field">
          <small>시험일</small>
          <span className="demo-plan__pill">
            <span className="reveal-type" style={{ ...at(5.9, 1.6), '--steps': 7 }}>
              03 / 08
            </span>
          </span>
        </div>
        <span className="demo-plan__ai reveal-fade" style={at(2.4)}>
          AI 플래너 생성하기 →
        </span>
      </div>

      <div className="demo-plan__timeline demo-card reveal-rise" style={at(1.4, 2.4)}>
        <div className="demo-plan__corner reveal-fade" style={at(2.8)}>
          학습 과목
        </div>
        {PLAN_DATES.map((date, i) => (
          <div
            key={date.day}
            className={`demo-plan__date reveal-fade${date.today ? ' is-today' : ''}${date.sat ? ' is-sat' : ''}${date.sun ? ' is-sun' : ''}`}
            style={{ gridColumn: i + 2, ...at(2.8 + i * 0.12) }}
          >
            {date.month && <small>{date.month}</small>}
            {date.day}
          </div>
        ))}
        <span className="demo-plan__today-col reveal-fade" style={at(3.6)} />
        {PLAN_ROWS.map((row, i) => (
          <div key={row.name} className="demo-plan__row" style={{ '--row': i + 2 }}>
            <div
              className={`demo-plan__name reveal-fade${row.selected ? ' is-selected' : ''}`}
              style={at(3.4 + i * 0.25)}
            >
              <i style={{ background: row.color }} />
              {row.name}
            </div>
            <span
              className="demo-plan__bar reveal-grow"
              style={{
                '--bar-color': row.color,
                gridColumn: `${row.start + 1} / span ${row.span}`,
                ...at(4.6 + i * 0.45, 2.2),
              }}
            >
              {row.dots.map((dot, j) => (
                <span
                  key={dot}
                  className="demo-plan__dot reveal-pop"
                  style={{ left: `${((dot - row.start + 0.5) / row.span) * 100}%`, ...at(6.8 + i * 0.3 + j * 0.3, 1) }}
                />
              ))}
            </span>
          </div>
        ))}
        <div className="demo-plan__add reveal-fade" style={at(4.6)}>
          <span>+</span>
        </div>
      </div>
    </div>
  );
}

// ③ 합격 후기: 등급 대시보드 → 게이지가 차면서 견습 스나이퍼 → 명사수로 등급 업(빛 고리 · 반짝이 · LEVEL UP)
// → 검색 줄 → 다른 사람 후기 카드 6개가 하나씩 올라옴
export function StoryDemo() {
  return (
    <div className="demo demo-story">
      <div className="demo-story__rank-wrap reveal-rise" style={at(0.4, 2.2)}>
        <div className="demo-story__rank demo-card" style={at(5.4, 2)}>
          <small className="demo-story__rank-title">
            <i /> 나의 저격 등급 대시보드
          </small>
          <div className="demo-story__rank-body">
            <span className="demo-story__rank-icon">
              {/* 등급 업: 빛 고리가 퍼지고 반짝이가 튐 */}
              <span className="demo-story__burst" style={at(5.4, 1.4)} />
              <span className="demo-story__burst demo-story__burst--2" style={at(5.7, 1.4)} />
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <span
                  key={n}
                  className="demo-story__spark"
                  style={{ '--angle': `${n * 60 + 30}deg`, ...at(5.5, 1.2) }}
                />
              ))}
              <img className="demo-story__old reveal-out" style={at(5, 0.5)} src="/images/rank/apprentice.png" alt="" />
              <img
                className="demo-story__new demo-story__icon-up"
                style={at(5.4, 1.4)}
                src="/images/rank/marksman.png"
                alt=""
              />
            </span>
            <div className="demo-story__rank-text">
              <p>
                <span className="demo-story__lv">
                  <span className="demo-story__old reveal-out" style={at(5, 0.5)}>
                    Lv.2
                  </span>
                  <span className="demo-story__new reveal-fade" style={at(5.6, 0.8)}>
                    Lv.3
                  </span>
                </span>
                <b className="demo-story__rank-name">
                  <span className="demo-story__old reveal-out" style={at(5, 0.5)}>
                    견습 스나이퍼
                  </span>
                  <span className="demo-story__new reveal-fade" style={at(5.6, 0.8)}>
                    명사수
                  </span>
                </b>
                <span className="demo-story__levelup reveal-pop" style={at(5.8, 1)}>
                  LEVEL UP ▲
                </span>
              </p>
              <span className="demo-story__progress">
                {/* 견습 게이지가 끝까지 차고 사라지면 → 명사수 게이지가 처음부터 조금 */}
                <span className="demo-story__fill demo-story__fill--old" style={at(2.4, 2.6)} />
                <span className="demo-story__fill demo-story__fill--new reveal-grow" style={at(5.6, 1.4)} />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 실제 목록 화면처럼: 검색칸 + 전체 보기 / 내가 쓴 글 보기 */}
      <div className="demo-story__filter demo-card reveal-rise" style={at(3.2, 1.8)}>
        <span className="demo-story__search">자격증 이름으로 검색 (예: SQLD, 정보처리기사)</span>
        <span className="demo-story__btn">검색</span>
        <span className="demo-story__btn is-on">전체 보기</span>
        <span className="demo-story__btn is-line">내가 쓴 글 보기</span>
      </div>

      <div className="demo-story__list">
        {STORIES.map((story, i) => (
          <div key={story.nickname} className="demo-story__item demo-card reveal-rise" style={at(6.6 + i * 0.35, 1.5)}>
            <small className="demo-story__author">
              <img src={`/images/rank/${story.rank}.png`} alt="" /> {story.nickname}
            </small>
            <p className="demo-story__item-title">{story.cert}</p>
            <small className="demo-story__preview">{story.preview}</small>
            <span className="demo-story__meta">
              <span className="demo-story__chips">
                <span>준비 기간 {story.prep}</span>
                <span>응시 {story.attempt}</span>
              </span>
              <small>{story.date}</small>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
