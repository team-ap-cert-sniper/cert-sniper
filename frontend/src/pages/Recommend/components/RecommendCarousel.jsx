import { useLayoutEffect, useRef, useState } from 'react';
import RecommendCard from '@/pages/Recommend/components/RecommendCard';

// 가운데 카드 기준 가장 가까운 상대 위치 (-2 … 2). 끝과 처음이 이어짐
function offsetOf(i, index, count) {
  const d = (((i - index) % count) + count) % count;
  return d > count / 2 ? d - count : d;
}

// 옆 카드가 놓이는 가로 위치 (카드 폭 대비). 예전 커버플로우와 같은 52%
const SIDE_SHIFT_PCT = 52;
const TURN_MS = 600;
const TURN_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)';
const PATH_STEPS = 12;

const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

// 앞뒤 순서: 원 위에서 앞에 있을수록 위에 그림 (가운데 200, 맨 뒤 0)
const depthOf = (angle) => Math.round(100 + 100 * Math.cos((angle * Math.PI) / 180));

// 원 위 각도(도) → 카드 모양. 가운데↔옆은 평평하게, 옆보다 뒤로 가면 가운데 쪽 모서리를 축으로 책장처럼 접힘
function poseOf(angle, sideCos, spread) {
  const rad = (angle * Math.PI) / 180;
  const sin = Math.sin(rad);
  const near = (Math.cos(rad) - sideCos) / (1 - sideCos); // 가운데 1, 옆 0, 뒤쪽 음수
  const scale = 0.86 + 0.14 * Math.max(near, 0);
  const fold = Math.min(near, 0) * -120 * sin;
  return {
    transform:
      `translateX(${(sin * spread).toFixed(2)}%) scale(${scale.toFixed(4)}) perspective(1200px) ` +
      `translateX(${(-sin * 50).toFixed(2)}%) rotateY(${fold.toFixed(2)}deg) translateX(${(sin * 50).toFixed(2)}%)`,
    opacity: clamp(0.7 + 2.2 * Math.max(near, 0) + 0.45 * Math.min(near, 0), 0, 1).toFixed(3),
  };
}

// 추천 카드 최대 5개. 3장 이상이면 회전목마: 카드가 원 둘레에 같은 간격으로 놓여 원을 그리며 돎.
// 멈춰 있을 때는 가운데 + 양옆만 보임. 1~2장이면 돌리지 않고 순위대로 나란히 보여 줌
// turn은 끝없이 늘고 주는 회전 칸 수라서, 끝↔처음을 넘어도 모든 카드가 같은 방향으로 이어서 돎
export default function RecommendCarousel({ items, scoreBasisDate, onToggleFavorite }) {
  const [turn, setTurn] = useState(0);
  const [reasonOpen, setReasonOpen] = useState(false);
  const count = items.length;
  const index = ((turn % count) + count) % count;
  const step = 360 / count;
  const stepRad = (step * Math.PI) / 180;
  const sideCos = Math.cos(stepRad);
  const spread = SIDE_SHIFT_PCT / Math.sin(stepRad);
  const angleOf = (i, t) => (i - t) * step;
  const slides = useRef(new Map());
  const shown = useRef(turn);

  // 넘길 때: 원래 각도 → 새 각도 경로를 미리 계산한 키프레임으로 재생 (transform·opacity만 써서 GPU에서 매끄럽게 돎)
  // 넘기는 중에 또 누르면 지금 보이는 위치에서 이어서 출발
  useLayoutEffect(() => {
    const from = shown.current;
    shown.current = turn;
    if (from === turn || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    items.forEach((item, i) => {
      const el = slides.current.get(item.jmcd);
      if (!el) return;
      const animations = el.getAnimations();
      const running = animations.find((a) => a.id === 'carousel-turn');
      const progress = running?.effect.getComputedTiming().progress ?? 1;
      const start = running
        ? running.startAngle + (running.endAngle - running.startAngle) * progress
        : (i - from) * step;
      animations.forEach((a) => (a.id === 'carousel-turn' || a.id === 'carousel-depth') && a.cancel());
      const end = (i - turn) * step;
      const angles = Array.from({ length: PATH_STEPS + 1 }, (_, k) => start + ((end - start) * k) / PATH_STEPS);
      // 연타·점 이동처럼 여러 칸을 한 번에 돌면 시간을 조금 늘려 뒤쪽 카드가 휙 지나가지 않게 (최대 1.5배)
      const span = Math.abs(end - start) / step;
      const timing = { duration: TURN_MS * clamp(Math.sqrt(span), 1, 1.5), easing: TURN_EASING };
      const anim = el.animate(
        angles.map((angle) => poseOf(angle, sideCos, spread)),
        timing,
      );
      anim.id = 'carousel-turn';
      anim.startAngle = start;
      anim.endAngle = end;
      // 앞뒤 순서는 위치와 같은 경로로 매 프레임 바뀜 (transform 애니메이션과 따로 둬야 GPU에서 돎)
      const depth = el.animate(
        angles.map((angle) => ({ zIndex: depthOf(angle) })),
        timing,
      );
      depth.id = 'carousel-depth';
    });
  }, [turn, items, step, sideCos, spread]);

  const move = (delta) => setTurn((current) => current + delta);
  const go = (target) => move(offsetOf(target, index, count));

  const cardOf = (item, i) => (
    <RecommendCard
      item={item}
      rank={i + 1}
      scoreBasisDate={scoreBasisDate}
      onToggleFavorite={onToggleFavorite}
      countUp={i === 0}
      reasonOpen={reasonOpen}
      onReasonToggle={setReasonOpen}
    />
  );

  if (count < 3) {
    return (
      <section className="recommend-box recommend-pair" aria-label="추천 자격증" data-reveal>
        {items.map((item, i) => (
          <div key={item.jmcd} className="recommend-pair__item">
            {cardOf(item, i)}
          </div>
        ))}
      </section>
    );
  }

  return (
    <section
      className="recommend-box recommend-carousel"
      aria-roledescription="carousel"
      aria-label="추천 자격증"
      data-reveal
      onKeyDown={(e) => {
        // 카드·화살표·점에 초점이 있을 때 ←→로 넘기기
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        move(e.key === 'ArrowLeft' ? -1 : 1);
      }}
    >
      <button type="button" className="recommend-carousel__arrow" aria-label="이전 추천" onClick={() => move(-1)}>
        <span className="chevron chevron--left" aria-hidden="true" />
      </button>
      <div className="coverflow">
        {items.map((item, i) => {
          const offset = offsetOf(i, index, count);
          const center = offset === 0;
          return (
            <div
              key={item.jmcd}
              className={center ? 'coverflow__slide is-center' : 'coverflow__slide'}
              ref={(el) => {
                if (el) slides.current.set(item.jmcd, el);
                else slides.current.delete(item.jmcd);
              }}
              style={{ ...poseOf(angleOf(i, turn), sideCos, spread), zIndex: depthOf(angleOf(i, turn)) }}
              onClick={center ? undefined : () => go(i)}
              aria-hidden={!center}
            >
              {/* 양옆 카드는 누를 수 없게 (카드 자체 props는 그대로라 넘길 때 카드를 다시 그리지 않음) */}
              <div className="coverflow__card" inert={!center}>
                {cardOf(item, i)}
              </div>
            </div>
          );
        })}
      </div>
      <button type="button" className="recommend-carousel__arrow" aria-label="다음 추천" onClick={() => move(1)}>
        <span className="chevron" aria-hidden="true" />
      </button>
      <div className="recommend-carousel__dots">
        {items.map((item, i) => (
          <button
            key={item.jmcd}
            type="button"
            className={i === index ? 'recommend-carousel__dot is-active' : 'recommend-carousel__dot'}
            aria-label={`${i + 1}번째 추천`}
            aria-current={i === index}
            onClick={() => go(i)}
          />
        ))}
      </div>
    </section>
  );
}
