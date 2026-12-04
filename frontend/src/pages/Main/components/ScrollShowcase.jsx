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
    // 스크롤하는 동안 카드가 4번 넘어감: 한 바퀴(3번) + 1/3바퀴, 네 번째 카드가 가운데 멈춘 자리에서 끝
    scrubLoops: 4 / 3 + 0.04,
    scrubEnd: 0.5,
  },
  {
    word: 'Planner',
    title: '플래너 다이어리',
    desc: '자유롭게 세우는 나만의 학습 계획',
    card: 'AI에게 플래너를 부탁하고 다이어리 페이지로 넘어가는 애니메이션',
    demo: 'planner',
    to: '/planner',
    align: 'left',
    // 카드가 화면 가운데 오면 그 자리에 멈춘 채, 스크롤 1.6화면 동안 영상이 천천히 진행됨 (pinScroll)
    // 일정 표시(◆)가 다 나오는 지점(타임라인의 62%)에서 끝나서 멈춰 있는 구간 없이 움직임만 보임
    pin: 1.6,
    scrubLoops: 0.64,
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

/*
 * 스크롤하는 만큼 애니메이션이 진행됨 (멈추면 멈추고, 위로 올리면 거꾸로)
 * 장면 i는 진행도 i - SCRUB_START에서 시작해 i + SCRUB_END에서 끝 장면에 멈춤
 * 끝 부분(한 바퀴의 SCRUB_MAX 이후)은 처음으로 돌아가려고 사라지는 구간이라 쓰지 않음
 * 로딩 스피너처럼 짧게 계속 도는 움직임(SCRUB_MIN_MS 미만)은 그대로 돌게 둠
 */
const SCRUB_START = 0.55;
const SCRUB_END = 0.35;
const SCRUB_MAX = 0.92;
const SCRUB_MIN_MS = 2000;

/*
 * 고정(pin)되는 장면이 있으면 실제 스크롤 위치(raw, 화면 단위)를 장면 번호 단위 진행으로 바꿈
 * 고정 구간에서는 진행이 장면 번호에 멈춰 있고(단어 · 다른 장면은 그대로), 그 장면 영상만 진행됨
 * 반환: progress(장면 번호 단위), pinned[i](고정 장면 i의 영상 진행 0~1)
 */
function toProgress(raw) {
  let progress = raw;
  let start = 0;
  const pinned = [];
  STEPS.forEach((step, i) => {
    const pin = step.pin ?? 0;
    if (pin > 0) {
      const local = Math.min(Math.max(raw - start, 0), pin);
      pinned[i] = local / pin;
      progress -= local;
    }
    start += 1 + pin;
  });
  return { progress, pinned };
}

// 장면 애니메이션을 스크롤 진행(0~1)에 맞춰 멈춘 채로 그 지점을 보여 줌
// loops: 끝없이 반복되는 장면(추천 카드)은 진행 0~1 동안 몇 바퀴 돌지
function scrubDemo(card, fraction, loops) {
  card
    ?.querySelector('.demo')
    ?.getAnimations({ subtree: true })
    .forEach((animation) => {
      const duration = Number(animation.effect?.getTiming().duration) || 0;
      if (duration < SCRUB_MIN_MS) return;
      if (animation.playState !== 'paused') animation.pause();
      animation.currentTime = fraction * (loops ?? SCRUB_MAX) * duration;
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

// 미니 애니메이션 카드 (스크롤하는 만큼 진행, scrubAll). 누르면 해당 기능 페이지로 이동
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
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lastFraction = []; // 장면마다 지난번 진행 (같으면 다시 넣지 않음)

    const scrubAll = (progress, pinned) => {
      if (reduceMotion) return;
      cardRefs.current.forEach((card, i) => {
        const end = STEPS[i].scrubEnd ?? SCRUB_END;
        const fraction = pinned[i] ?? Math.min(Math.max((progress - (i - SCRUB_START)) / (SCRUB_START + end), 0), 1);
        const rounded = Math.round(fraction * 1000) / 1000;
        if (lastFraction[i] === rounded) return;
        lastFraction[i] = rounded;
        scrubDemo(card, rounded, STEPS[i].scrubLoops);
      });
    };

    const update = () => {
      const root = rootRef.current;
      if (!root) return;
      const { progress, pinned } = toProgress(-root.getBoundingClientRect().top / window.innerHeight);
      const current = Math.min(Math.max(Math.round(progress), 0), lastIndex);
      scrubAll(progress, pinned);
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
        <div
          key={step.word}
          className={`showcase__step showcase__step--${step.align}${step.pin ? ' showcase__step--pin' : ''}`}
          style={step.pin ? { '--pin': step.pin } : undefined}
        >
          {/* 고정 장면: 화면 높이 틀(sticky) 안에서 가운데 → 스크롤해도 pin 화면만큼 그 자리에 멈춤 */}
          <div className="showcase__pin">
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
        </div>
      ))}
    </section>
  );
}
