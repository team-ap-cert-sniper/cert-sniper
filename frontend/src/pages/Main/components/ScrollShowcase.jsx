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
    scrub: [0.85, -0.15], // 화면에 들어오면서 시작해 가운데 오기 조금 전에 다 끝남
    to: '/planner',
    align: 'left',
  },
  {
    word: 'Reviews',
    title: '합격수기',
    desc: '먼저 합격한 사람들의 이야기',
    card: '합격수기를 작성하고 저격 등급이 올라가는 화면',
    demo: 'story',
    scrub: [0.85, -0.15], // 화면에 들어오면서 시작해 가운데 오기 조금 전에 다 끝남
    to: '/pass-stories',
    align: 'right',
  },
];

const MIN_OPACITY = 0.12;

/*
 * 스크롤하는 만큼 애니메이션이 진행됨 (멈추면 멈추고, 위로 올리면 거꾸로)
 * 장면 i의 10초 흐름(ShowcaseDemos)을 진행도 i - 시작에서 시작해 i + 끝에서 다 채움
 * (장면마다 STEPS의 scrub: [시작, 끝], 없으면 SCRUB_START · SCRUB_END)
 * 스크롤 바퀴가 툭툭 끊겨도 부드럽도록, 보여 주는 지점이 스크롤 위치를 SCRUB_FOLLOW 비율씩 따라감
 */
const SCRUB_START = 0.65;
const SCRUB_END = 0.05;
const SCRUB_FOLLOW = 0.14;
const TIMELINE_MS = 10000;

/*
 * 맞춤 자격증 추천: 가운데 + 양옆 3장. 스크롤할 때만 한 장씩 옆으로 넘어감 (가만히 있으면 안 움직임)
 * 화면을 1/REC_STEPS장 내릴 때마다 한 장씩: 그중 앞 · 뒤는 제자리에 멈춰 있고 가운데 REC_MOVE 구간에서 빠르게 넘어감
 * 왼쪽 끝으로 빠지는 카드는 흐려지며 사라졌다가 오른쪽 끝에서 다시 나타남 (위로 스크롤하면 거꾸로)
 */
const REC_STEPS = 3;
const REC_MOVE = 0.4;
const REC_GAP = 56; // 이웃 카드 사이 거리 (카드 폭의 %)
const REC_FADE = 0.5; // 양옆 자리를 넘어 이만큼 더 가면 완전히 사라짐

// 스크롤 진행 → 몇 장째 넘어갔는지 (정수 근처에서는 멈춰 있고, 사이에서 빠르게 넘어감)
function recStep(progress) {
  const raw = progress * REC_STEPS;
  const base = Math.floor(raw);
  const t = Math.min(Math.max((raw - base - (1 - REC_MOVE) / 2) / REC_MOVE, 0), 1);
  return base + t * t * (3 - 2 * t);
}

function flowRecommend(card, offset) {
  const cards = card?.querySelectorAll('.demo-rec__card');
  if (!cards?.length) return;
  const n = cards.length;
  let front = 0;
  let nearest = Infinity;
  cards.forEach((el, i) => {
    // 가운데로부터 몇 장 떨어져 있는지 (-n/2 ~ n/2, 오른쪽이 +)
    const pos = ((((i - offset) % n) + n + n / 2) % n) - n / 2;
    const dist = Math.abs(pos);
    const near = Math.min(dist, 1);
    const fade = dist <= 1 ? 1 - near * 0.45 : Math.max(0, 0.55 * (1 - (dist - 1) / REC_FADE));
    el.style.transform = `translateX(${pos * REC_GAP}%) scale(${1 - near * 0.16 - Math.max(0, dist - 1) * 0.08})`;
    el.style.opacity = String(fade);
    el.style.zIndex = String(10 - Math.round(dist * 3));
    if (dist < nearest) {
      nearest = dist;
      front = i;
    }
  });
  card.querySelectorAll('.demo-rec__dot').forEach((dot, i) => dot.classList.toggle('is-on', i === front));
}

// 장면 애니메이션을 멈춘 채로 흐름의 fraction(0~1) 지점을 보여 줌 (계속 도는 움직임은 건드리지 않음)
function scrubDemo(card, fraction) {
  card
    ?.querySelector('.demo')
    ?.getAnimations({ subtree: true })
    .forEach((animation) => {
      if (animation.effect?.getTiming().iterations === Infinity) return;
      if (animation.playState !== 'paused') animation.pause();
      animation.currentTime = fraction * TIMELINE_MS;
    });
}
// 마지막 단어가 사라지는 속도: 마지막 장면을 0.4화면(1 / 2.5) 지나면 완전히 사라짐
const LAST_FADE_SPEED = 2.5;
// 카드와 겹치는 부분에서 글자가 보이는 정도 (0.3 → 30%만 보임)
const OVERLAP_VISIBLE = 0.3;
// 이보다 흐린(거의 사라진) 카드는 반투명 영역에서 뺌
const MIN_CARD_OPACITY = 0.05;
// 플래너 · 합격 후기 애니메이션에서 실제로 떠 있는 흰 카드들 (장면 바탕은 투명이라 카드만 반투명 영역으로)
const FLOATING_CARDS = '.demo-card';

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
    const shown = []; // 장면마다 지금 보여 주는 지점 (스크롤 위치를 부드럽게 따라감)
    let recScroll = null; // 회전목마의 스크롤 몫 (부드럽게 따라감)

    const scrubAll = (progress) => {
      if (reduceMotion) return;
      cardRefs.current.forEach((card, i) => {
        const [start, end] = STEPS[i].scrub ?? [SCRUB_START, SCRUB_END];
        const target = Math.min(Math.max((progress - (i - start)) / (start + end), 0), 1);
        const prev = shown[i];
        let next = prev === undefined ? target : prev + (target - prev) * SCRUB_FOLLOW;
        if (Math.abs(target - next) < 0.001) next = target;
        if (next === prev) return;
        shown[i] = next;
        scrubDemo(card, next);
      });
    };

    const update = () => {
      const root = rootRef.current;
      if (!root) return;
      const progress = -root.getBoundingClientRect().top / window.innerHeight;
      const current = Math.min(Math.max(Math.round(progress), 0), lastIndex);
      scrubAll(progress);
      if (!reduceMotion) {
        recScroll = recScroll === null ? progress : recScroll + (progress - recScroll) * SCRUB_FOLLOW;
        flowRecommend(cardRefs.current[0], recStep(recScroll));
      }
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
