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

// 타임라인 한 줄 = 목표 자격증 하나 (start·span은 날짜 칸 기준, dots는 세부 일정 ◆ 위치)
const PLAN_ROWS = [
  { name: '정보처리기사', color: '#e8bcce', start: 1, span: 7, dots: [3, 5], selected: true },
  { name: '컴퓨터활용능력', color: '#cdbdf2', start: 3, span: 5, dots: [6] },
];

// 목록에 보이는 다른 사람들의 후기
const STORIES = [
  { rank: 'legend', nickname: '안전제일', cert: '산업안전기사', preview: '직장 다니면서 붙은 공부 루틴 공유해요' },
  { rank: 'apprentice', nickname: '전기왕', cert: '전기기사', preview: '실기는 기출 5회독이 답이었어요' },
  { rank: 'marksman', nickname: '데이터러', cert: 'SQLD', preview: '2주 만에 합격한 요약 노트 방법' },
  { rank: 'trainee', nickname: '첫도전', cert: '컴퓨터활용능력 1급', preview: '함수 문제는 이렇게 연습했어요' },
];

// ① 맞춤 자격증 추천: 가운데 카드가 떠오르고 → 점수 칸이 차례로 채워지고 → 양옆 카드가 뒤에서 미끄러져 나옴
export function RecommendDemo() {
  const [main, ...sides] = REC_CARDS;
  return (
    <div className="demo demo-rec">
      <div className="demo-rec__track">
        {sides.map((card, i) => (
          <div
            key={card.name}
            className={`demo-rec__card demo-rec__card--side demo-rec__card--${i === 0 ? 'right' : 'left'}`}
            style={at(5.4 + i * 0.6, 2.6)}
          >
            <p className="demo-rec__rank">추천 {i + 2}위</p>
            <p className="demo-rec__name">{card.name}</p>
            <p className="demo-rec__type">{card.type}</p>
          </div>
        ))}
        <div className="demo-rec__card demo-rec__card--main reveal-rise" style={at(0, 2.4)}>
          <p className="demo-rec__rank reveal-fade" style={at(1.2)}>
            추천 1위
          </p>
          <p className="demo-rec__name reveal-fade" style={at(1.5)}>
            {main.name}
          </p>
          <p className="demo-rec__type reveal-fade" style={at(1.8)}>
            {main.type}
          </p>
          <div className="demo-rec__tiles">
            {[
              ['추천 점수', `${main.score}점`],
              ['최근 합격률', main.rate],
              ['가까운 시험', main.exam],
              ['접수', '접수 예정'],
            ].map(([label, value], i) => (
              <span key={label} className="reveal-rise" style={at(2.4 + i * 0.5, 1.6)}>
                <small>{label}</small>
                <b>{value}</b>
              </span>
            ))}
          </div>
          <div className="demo-rec__actions reveal-fade" style={at(4.6)}>
            <span>상세보기 →</span>
            <span className="demo-rec__primary">AI 플래너 생성하기</span>
          </div>
        </div>
      </div>
      <div className="demo-rec__dots reveal-fade" style={at(7.6)}>
        <span className="demo-rec__dot demo-rec__dot--on" />
        <span className="demo-rec__dot" />
        <span className="demo-rec__dot" />
      </div>
    </div>
  );
}

// ② 플래너 다이어리: 상단 바(목표 자격증 · D-day) → 타임라인 → 일정 바가 왼쪽부터 그려짐 → 세부 일정 ◆
export function PlannerDemo() {
  return (
    <div className="demo demo-plan">
      <div className="demo-plan__top demo-card reveal-rise" style={at(0, 2.4)}>
        <div className="demo-plan__field reveal-fade" style={at(1)}>
          <small>목표 자격증</small>
          <span className="demo-plan__select">
            <i style={{ background: '#e8bcce' }} />
            정보처리기사
            <span className="demo-plan__caret">⌄</span>
          </span>
        </div>
        <div className="demo-plan__field reveal-fade" style={at(1.4)}>
          <small>잔여일자</small>
          <span className="demo-plan__pill reveal-pop" style={at(2.4, 1.4)}>
            D-96
          </span>
        </div>
        <div className="demo-plan__field reveal-fade" style={at(1.8)}>
          <small>시험일</small>
          <span className="demo-plan__pill">03 / 08</span>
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
              style={at(3.6 + i * 0.5)}
            >
              <i style={{ background: row.color }} />
              {row.name}
            </div>
            <span
              className="demo-plan__bar reveal-grow"
              style={{
                '--bar-color': row.color,
                gridColumn: `${row.start + 1} / span ${row.span}`,
                ...at(4.6 + i * 1, 2.6),
              }}
            >
              {row.dots.map((dot, j) => (
                <span
                  key={dot}
                  className="demo-plan__dot reveal-pop"
                  style={{ left: `${((dot - row.start + 0.5) / row.span) * 100}%`, ...at(7.2 + i * 0.6 + j * 0.4, 1) }}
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

// ③ 합격 후기: 등급 대시보드 → 게이지가 차면서 견습 스나이퍼 → 명사수로 등급 업 → 다른 사람 후기 카드가 하나씩 올라옴
export function StoryDemo() {
  return (
    <div className="demo demo-story">
      <div className="demo-story__rank demo-card reveal-rise" style={at(0.4, 2.2)}>
        <small className="demo-story__rank-title">
          <i /> 나의 저격 등급 대시보드
        </small>
        <div className="demo-story__rank-body">
          <span className="demo-story__rank-icon">
            <img className="demo-story__old reveal-out" style={at(5, 0.5)} src="/images/rank/apprentice.png" alt="" />
            <img className="demo-story__new reveal-pop" style={at(5.5, 1.2)} src="/images/rank/marksman.png" alt="" />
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
            </p>
            <span className="demo-story__progress">
              {/* 견습 게이지가 끝까지 차고 사라지면 → 명사수 게이지가 처음부터 조금 */}
              <span className="demo-story__fill demo-story__fill--old" style={at(2.4, 2.6)} />
              <span className="demo-story__fill demo-story__fill--new reveal-grow" style={at(5.6, 1.4)} />
            </span>
          </div>
        </div>
      </div>

      <div className="demo-story__list">
        {STORIES.map((story, i) => (
          <div key={story.nickname} className="demo-story__item demo-card reveal-rise" style={at(5.6 + i * 0.6, 1.8)}>
            <small className="demo-story__author">
              <img src={`/images/rank/${story.rank}.png`} alt="" /> {story.nickname}
            </small>
            <p className="demo-story__item-title">{story.cert}</p>
            <small className="demo-story__preview">{story.preview}</small>
          </div>
        ))}
      </div>
    </div>
  );
}
