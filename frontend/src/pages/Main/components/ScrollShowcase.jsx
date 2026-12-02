import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { PlannerDemo, RecommendDemo, StoryDemo } from '@/pages/Main/components/ShowcaseDemos';
import '@/styles/main-showcase.css';

const SHOWCASE_DEMOS = { recommend: RecommendDemo, planner: PlannerDemo, story: StoryDemo };

const STEPS = [
  {
    word: 'Recommend',
    title: '맞춤 자격증 추천',
    desc: '내 전공과 학년에 딱 맞는 자격증',
    card: '추천 자격증 카드가 차례로 돌아가며 보이는 화면',
    demo: 'recommend',
    to: '/recommend',
    align: 'right',
  },
  {
    word: 'Planner',
    title: '플래너 다이어리',
    desc: '자유롭게 세우는 나만의 학습 계획',
    card: 'AI에게 플래너를 부탁하고 다이어리 페이지로 넘어가는 애니메이션',
    demo: 'planner',
    to: '/planner',
    align: 'left',
  },
  {
    word: 'Reviews',
    title: '합격수기',
    desc: '먼저 합격한 사람들의 이야기',
    card: '합격수기를 작성하고 저격 등급이 올라가는 화면',
    demo: 'story',
    to: '/pass-stories',
    align: 'right',
  },
];

const MIN_OPACITY = 0.12;
// 마지막 단어가 사라지는 속도: 마지막 장면을 0.4화면(1 / 2.5) 지나면 완전히 사라짐
const LAST_FADE_SPEED = 2.5;
// 반투명 구멍 개수 (main-showcase.css의 카드 네모 층 개수와 같아야 함)
const HOLE_COUNT = 8;
// 이보다 흐린(거의 사라진) 카드는 구멍에서 뺌
const MIN_CARD_OPACITY = 0.05;
// 플래너 · 합격 후기 애니메이션에서 실제로 떠 있는 흰 카드들 (장면 바탕은 투명이라 카드만 구멍으로)
const FLOATING_CARDS = [
  '.demo-plan__form',
  '.demo-plan__loading',
  '.demo-plan__top',
  '.demo-plan__timeline',
  '.demo-story__form',
  '.demo-story__rank',
  '.demo-story__item',
  '.demo-story__popup',
].join(',');

// 부모 장면이 사라지는 중이면 카드도 흐려지므로, 카드부터 애니메이션 카드까지 투명도를 곱해서 봄
function visibleOpacity(el, root) {
  let opacity = 1;
  for (let node = el; node && node !== root; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (style.visibility === 'hidden' || style.display === 'none') return 0;
    opacity *= Number(style.opacity);
  }
  return opacity;
}

// 애니메이션 카드가 지금 실제로 그려지는 네모들 (큰 영어 단어에서 이 부분만 반투명하게 만들 때 사용)
function getDemoBodyRects(card) {
  if (!card) return [];
  // 맞춤 자격증 추천: 돌아가는 카드 3장을 매 순간 위치 그대로 따라감
  const recCards = card.querySelectorAll('.demo-rec__card');
  if (recCards.length > 0) {
    return Array.from(recCards)
      .filter((el) => Number(getComputedStyle(el).opacity) > MIN_CARD_OPACITY)
      .map((el) => el.getBoundingClientRect());
  }
  // 플래너 · 합격 후기: 지금 보이는 카드만 (빈 자리는 반투명으로 만들지 않음)
  const floating = card.querySelectorAll(FLOATING_CARDS);
  if (floating.length > 0) {
    return Array.from(floating)
      .filter((el) => visibleOpacity(el, card) > MIN_CARD_OPACITY)
      .map((el) => el.getBoundingClientRect())
      .filter((rect) => rect.width > 1 && rect.height > 1);
  }
  const scene = card.querySelector('.demo-scene') ?? card;
  const r = scene.getBoundingClientRect();
  // 테두리가 있으면 그 두께만큼 안쪽으로 (테두리 위 글자는 진하게)
  return [
    {
      left: r.left + scene.clientLeft,
      top: r.top + scene.clientTop,
      width: scene.clientWidth,
      height: scene.clientHeight,
    },
  ];
}

// 미니 애니메이션 카드 (멈추지 않고 계속 무한 반복). 누르면 해당 기능 페이지로 이동
function DemoCard({ step, cardRef }) {
  const Demo = SHOWCASE_DEMOS[step.demo];

  if (!Demo) {
    return <div className="showcase__card">{step.card}</div>;
  }

  return (
    <Link
      ref={cardRef}
      to={step.to}
      className="showcase__card showcase__card--demo showcase__card--link"
      aria-label={`${step.title} 페이지로 이동`}
    >
      <Demo />
    </Link>
  );
}

export default function ScrollShowcase() {
  const rootRef = useRef(null);
  const wordRefs = useRef([]);
  const cardRefs = useRef([]);

  useEffect(() => {
    let frame = 0;
    const lastIndex = STEPS.length - 1;

    const update = () => {
      const root = rootRef.current;
      if (!root) return;
      const progress = -root.getBoundingClientRect().top / window.innerHeight;
      const current = Math.min(Math.max(Math.round(progress), 0), lastIndex);
      wordRefs.current.forEach((el, i) => {
        if (!el) return;
        const distance = Math.abs(progress - i);
        let opacity = Math.max(MIN_OPACITY, 1 - distance * 1.8);
        // 마지막 단어(Reviews)는 마지막 장면을 지나가면 0까지 사라져서 아래 인기 자격증을 가리지 않게
        const passedLast = progress - lastIndex;
        if (i === lastIndex && passedLast > 0) {
          opacity = Math.max(0, 1 - passedLast * LAST_FADE_SPEED);
        }
        el.style.opacity = i === current ? String(opacity) : '0';

        // 애니메이션과 겹치는 부분만 반투명: 단어 기준 좌표로 구멍 위치를 넘겨 줌 (main-showcase.css의 mask)
        const rects = i === current ? getDemoBodyRects(cardRefs.current[i]) : [];
        const word = el.getBoundingClientRect();
        const sizes = [];
        const positions = [];
        for (let h = 0; h < HOLE_COUNT; h += 1) {
          const rect = rects[h];
          sizes.push(rect ? `${rect.width}px ${rect.height}px` : '0px 0px');
          positions.push(rect ? `${rect.left - word.left}px ${rect.top - word.top}px` : '0 0');
        }
        el.style.setProperty('--overlap-size', sizes.join(', '));
        el.style.setProperty('--overlap-pos', positions.join(', '));
      });
    };

    // 카드가 계속 움직이므로 매 화면 그릴 때마다 위치를 다시 계산 (스크롤 · 창 크기 변경도 함께 반영)
    const tick = () => {
      update();
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <section className="showcase" ref={rootRef}>
      <div className="showcase__stage" aria-hidden="true">
        {STEPS.map((step, i) => (
          <span
            key={step.word}
            className="showcase__word"
            ref={(el) => {
              wordRefs.current[i] = el;
            }}
          >
            {step.word}
          </span>
        ))}
      </div>

      {STEPS.map((step, i) => (
        <div key={step.word} className={`showcase__step showcase__step--${step.align}`}>
          <div className="showcase__item">
            <h2 className="showcase__title">{step.title}</h2>
            <p className="showcase__desc">{step.desc}</p>
            <DemoCard
              step={step}
              cardRef={(el) => {
                cardRefs.current[i] = el;
              }}
            />
          </div>
        </div>
      ))}
    </section>
  );
}
