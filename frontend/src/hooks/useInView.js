import { useEffect, useRef, useState } from 'react';

// 요소가 처음 화면에 들어오면 true (한 번 true가 되면 그대로)
export default function useInView() {
  const ref = useRef(null);
  const [inView, setInView] = useState(() => !('IntersectionObserver' in window));

  useEffect(() => {
    const element = ref.current;
    if (inView || !element) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setInView(true);
      },
      { rootMargin: '0px 0px -10% 0px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [inView]);

  return [ref, inView];
}
