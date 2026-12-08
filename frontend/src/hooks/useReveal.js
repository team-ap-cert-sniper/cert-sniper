import { useEffect, useRef } from 'react';

// 영역 안의 selector 요소가 화면에 들어오면 is-revealed를 붙임 (한 번만).
// key가 없으면(불러오는 중) 기다리고, key가 바뀌면 새로 그려진 요소도 다시 찾음
export default function useReveal(key, selector = '[data-reveal]') {
  const ref = useRef(null);

  useEffect(() => {
    if (!key) return undefined;
    const targets = [...(ref.current?.querySelectorAll(`${selector}:not(.is-revealed)`) ?? [])];
    if (!targets.length) return undefined;
    if (!('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('is-revealed'));
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -10% 0px' },
    );
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [key, selector]);

  return ref;
}
