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
    anchor: '.demo-rec__card--1 .demo-rec__primary', // 날아다니는 자격증 카드가 출발하는 곳
    to: '/recommend',
    align: 'right',
  },
  {
    word: 'Planner',
    title: '플래너 다이어리',
    desc: '자유롭게 세우는 나만의 학습 계획',
    card: 'AI에게 플래너를 부탁하고 다이어리 페이지로 넘어가는 애니메이션',
    demo: 'planner',
    anchor: '.demo-plan__input', // 01 목표 자격증 칸에 들어감
    to: '/planner',
    align: 'left',
  },
  {
    word: 'Reviews',
    title: '합격수기',
    desc: '먼저 합격한 사람들의 이야기',
    card: '합격수기를 작성하고 저격 등급이 올라가는 화면',
    demo: 'story',
    anchor: '.demo-story__input', // 자격증 종목 칸에 들어감
    to: '/pass-stories',
    align: 'right',
  },
];

const MIN_OPACITY = 0.12;

/*
 * 장면 사이를 날아다니는 '정보처리기사' 자격증 카드 (토스 토마토 병처럼 스크롤을 따라 움직임)
 * 장면 가운데(±REST 화면)에서는 칸 안에 들어가 있어 안 보이고, 장면 사이를 스크롤하는 동안
 * 앞 장면의 칸에서 튀어나와 기울어지며 날아가 다음 장면의 칸으로 쏙 들어감.
 * 다음 장면에 도착하는 순간 그 장면 애니메이션을 처음부터 다시 시작 → 정보처리기사 입력부터 이어짐
 */
const REST = 0.2;
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const center = (el) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

// 장면 애니메이션을 처음(0초)으로 돌려서 play: true면 바로 재생, false면 첫 화면(빈 입력칸)에서 멈춰 둠
function resetDemo(card, play) {
  card
    ?.querySelector('.demo')
    ?.getAnimations({ subtree: true })
    .forEach((animation) => {
      animation.currentTime = 0;
      if (play) animation.play();
      else animation.pause();
    });
}
// 마지막 단어가 사라지는 속도: 마지막 장면을 0.4화면(1 / 2.5) 지나면 완전히 사라짐
const LAST_FADE_SPEED = 2.5;
// 카드와 겹치는 부분에서 글자가 보이는 정도 (0.3 → 30%만 보임)
const OVERLAP_VISIBLE = 0.3;
// 이보다 흐린(거의 사라진) 카드는 반투명 영역에서 뺌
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

// 카드 한 장의 화면 위치 + 둥근 모서리 크기 (추천 카드처럼 작게 그려진 카드는 그만큼 모서리도 작게)
function toHole(el) {
  const rect = el.getBoundingClientRect();
  const scale = el.offsetWidth ? rect.width / el.offsetWidth : 1;
  const radius = (parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0) * scale;
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height, radius };
}

// 애니메이션 카드가 지금 실제로 그려지는 카드들 (큰 영어 단어에서 이 부분만 반투명하게 만들 때 사용)
function getDemoHoles(card) {
  if (!card) return [];
  // 맞춤 자격증 추천: 돌아가는 카드 3장을 매 순간 위치 그대로 따라감
  const recCards = card.querySelectorAll('.demo-rec__card');
  if (recCards.length > 0) {
    return Array.from(recCards)
      .filter((el) => Number(getComputedStyle(el).opacity) > MIN_CARD_OPACITY)
      .map(toHole);
  }
  // 플래너 · 합격 후기: 지금 보이는 카드만 (빈 자리는 반투명으로 만들지 않음)
  const floating = card.querySelectorAll(FLOATING_CARDS);
  if (floating.length > 0) {
    return Array.from(floating)
      .filter((el) => visibleOpacity(el, card) > MIN_CARD_OPACITY)
      .map(toHole)
      .filter((hole) => hole.width > 1 && hole.height > 1);
  }
  const scene = card.querySelector('.demo-scene') ?? card;
  return [toHole(scene)];
}

/*
 * 단어에 씌울 가리개 그림 (SVG): 카드와 겹치는 부분만 30%로, 나머지는 그대로
 * 카드 모양 그대로 둥근 모서리 네모를 그려서, 모서리 바깥이 각지게 흐려지지 않음
 * 카드끼리 겹쳐도 한 번만 흐려짐 (안쪽 mask로 카드들을 합친 모양을 만든 뒤 뺌)
 */
function buildWordMask(word, holes) {
  if (holes.length === 0) return 'none';
  const shapes = holes
    .map(
      (hole) =>
        `<rect x='${(hole.left - word.left).toFixed(1)}' y='${(hole.top - word.top).toFixed(1)}' width='${hole.width.toFixed(1)}' height='${hole.height.toFixed(1)}' rx='${hole.radius.toFixed(1)}'/>`,
    )
    .join('');
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='${word.width.toFixed(1)}' height='${word.height.toFixed(1)}'>` +
    `<mask id='m'><rect width='100%' height='100%' fill='white'/><g fill='black'>${shapes}</g></mask>` +
    `<rect width='100%' height='100%' fill-opacity='${OVERLAP_VISIBLE}'/>` +
    `<rect width='100%' height='100%' mask='url(#m)'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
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
  const travelerRef = useRef(null);

  useEffect(() => {
    let frame = 0;
    const lastIndex = STEPS.length - 1;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let restingAt = null; // 자격증 카드가 지금 들어가 있는 장면 (날아가는 중이면 null)
    let holding = null; // 자격증 카드를 기다리며 첫 화면에 멈춰 둔 장면
    let lastProgress = 0;

    const moveTraveler = (progress) => {
      const traveler = travelerRef.current;
      if (!traveler) return;
      const seg = Math.min(Math.max(Math.floor(progress), 0), lastIndex - 1);
      const local = progress - seg;
      const rest =
        progress < REST
          ? 0
          : progress > lastIndex - REST
            ? lastIndex
            : Math.abs(local) < REST
              ? seg
              : local > 1 - REST
                ? seg + 1
                : null;

      const goingDown = progress >= lastProgress;
      lastProgress = progress;

      // 날아가는 동안: 도착할 장면은 첫 화면(빈 입력칸)에서 기다림 (추천 장면은 계속 돌아가게 둠)
      const target = rest === null ? (goingDown ? seg + 1 : seg) : null;
      if (target !== holding) {
        if (target !== null && target > 0 && !reduceMotion) resetDemo(cardRefs.current[target], false);
        holding = target;
      }

      // 다음 장면에 막 도착: 그 장면을 처음부터 재생 → 칸에 들어간 정보처리기사가 입력되는 것부터 시작
      if (rest !== restingAt) {
        if (rest !== null && rest > 0 && !reduceMotion) resetDemo(cardRefs.current[rest], true);
        restingAt = rest;
      }

      const from = cardRefs.current[seg]?.querySelector(STEPS[seg].anchor);
      const to = cardRefs.current[seg + 1]?.querySelector(STEPS[seg + 1].anchor);
      if (reduceMotion || rest !== null || !from || !to) {
        traveler.style.opacity = '0';
        return;
      }

      const t = (local - REST) / (1 - REST * 2); // 0 → 1: 앞 칸에서 다음 칸까지
      const e = smooth(t);
      const a = center(from);
      const b = center(to);
      const lift = Math.sin(Math.PI * t); // 가운데서 가장 크게: 위로 붕 뜨고, 커지고, 기울어짐
      const x = lerp(a.x, b.x, e);
      // 위로 살짝 붕 뜨되, 헤더에 가리거나 화면 밖으로 나가지 않게 화면 안쪽에 가둠
      const y = Math.min(
        Math.max(lerp(a.y, b.y, e) - lift * window.innerHeight * 0.08, window.innerHeight * 0.2),
        window.innerHeight * 0.85,
      );
      const turn = (seg % 2 === 0 ? -1 : 1) * (lift * 24 + t * 8);
      const scale = 0.55 + lift * 0.6;
      traveler.style.opacity = String(Math.min(1, t / 0.08, (1 - t) / 0.08));
      traveler.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${turn}deg) scale(${scale})`;
    };

    const update = () => {
      const root = rootRef.current;
      if (!root) return;
      const progress = -root.getBoundingClientRect().top / window.innerHeight;
      const current = Math.min(Math.max(Math.round(progress), 0), lastIndex);
      moveTraveler(progress);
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

        // 애니메이션 카드와 겹치는 부분만 반투명 (같은 그림이면 다시 넣지 않음)
        const holes = i === current ? getDemoHoles(cardRefs.current[i]) : [];
        const mask = buildWordMask(el.getBoundingClientRect(), holes);
        if (el.dataset.mask !== mask) {
          el.dataset.mask = mask;
          el.style.maskImage = mask;
          el.style.webkitMaskImage = mask;
        }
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
      {/* 장면 사이를 날아다니는 정보처리기사 자격증 카드 (장식, 화면 읽기 프로그램에는 숨김) */}
      <div className="showcase__traveler" ref={travelerRef} aria-hidden="true">
        <svg viewBox="0 0 24 24" className="showcase__traveler-icon">
          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
          <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
          <circle cx="12" cy="12" r="1.3" fill="currentColor" />
        </svg>
        <span>
          <small>국가기술자격</small>
          <b>정보처리기사</b>
        </span>
      </div>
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
