import { useLayoutEffect, useRef, useState } from 'react';
import RecommendCard from '@/pages/Recommend/components/RecommendCard';

const SLIDE_MS = 450;

// 가운데 카드 기준 상대 위치 (-1 왼쪽, 0 가운데, 1 오른쪽). 끝과 처음이 이어짐
function offsetOf(i, index, count) {
  const d = (i - index + count) % count;
  return d > count / 2 ? d - count : d;
}

// 왼쪽에서 오른쪽(또는 반대)으로 건너가는 카드. 가운데를 가로지르지 않고 바깥으로 돌아서 이동
const crosses = (before, after) => Math.sign(before) * Math.sign(after) < 0;
const sideTransform = (offset) => `translateX(${offset * 52}%) scale(0.86)`;

// 추천 카드 최대 5개: 커버플로우(가운데 카드 크게, 양옆 카드 작게 겹침). 1개면 화살표 없음
export default function RecommendCarousel({ items, scoreBasisDate, onToggleFavorite }) {
  const [{ index, from }, setView] = useState({ index: 0, from: 0 });
  const slides = useRef(new Map());
  const wrapping = useRef([]);
  const count = items.length;
  const multiple = count > 1;

  const go = (target) => {
    if (target === index) return;
    wrapping.current = items.flatMap((item, i) => {
      const before = offsetOf(i, index, count);
      const after = offsetOf(i, target, count);
      const el = slides.current.get(item.jmcd);
      if (!el || !crosses(before, after) || Math.min(Math.abs(before), Math.abs(after)) > 1) return [];
      return [{ el, before, after, opacity: getComputedStyle(el).opacity }];
    });
    setView({ index: target, from: index });
  };
  const move = (step) => go((index + step + count) % count);

  // 건너가는 카드: 원래 쪽 바깥으로 빠졌다가 반대쪽 바깥에서 들어옴
  useLayoutEffect(() => {
    const moves = wrapping.current;
    wrapping.current = [];
    if (!moves.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    moves.forEach(({ el, before, after, opacity }) => {
      el.animate(
        [
          { transform: sideTransform(before), opacity, easing: 'ease-in' },
          { transform: sideTransform(before + Math.sign(before)), opacity: 0, offset: 0.5 },
          { transform: sideTransform(after + Math.sign(after)), opacity: 0, offset: 0.5, easing: 'ease-out' },
          { transform: sideTransform(after), opacity: getComputedStyle(el).opacity },
        ],
        SLIDE_MS,
      );
    });
  });

  return (
    <section
      className="recommend-box recommend-carousel"
      aria-roledescription="carousel"
      aria-label="추천 자격증"
      data-reveal
    >
      {multiple && (
        <button type="button" className="recommend-carousel__arrow" aria-label="이전 추천" onClick={() => move(-1)}>
          ‹
        </button>
      )}
      <div className="coverflow">
        {items.map((item, i) => {
          const offset = offsetOf(i, index, count);
          const center = offset === 0;
          const className = [
            'coverflow__slide',
            center && 'is-center',
            Math.abs(offset) > 1 && 'is-hidden',
            crosses(offsetOf(i, from, count), offset) && 'is-jumping',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <div
              key={item.jmcd}
              ref={(el) => {
                if (el) slides.current.set(item.jmcd, el);
                else slides.current.delete(item.jmcd);
              }}
              className={className}
              style={{ '--offset': offset }}
              onClick={center ? undefined : () => go(i)}
              aria-hidden={!center}
            >
              <RecommendCard
                item={item}
                rank={i + 1}
                scoreBasisDate={scoreBasisDate}
                onToggleFavorite={onToggleFavorite}
                inert={!center}
                countUp={center}
              />
            </div>
          );
        })}
      </div>
      {multiple && (
        <button type="button" className="recommend-carousel__arrow" aria-label="다음 추천" onClick={() => move(1)}>
          ›
        </button>
      )}
      {multiple && (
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
      )}
    </section>
  );
}
