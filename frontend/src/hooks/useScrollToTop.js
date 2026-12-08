import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

// 다른 페이지로 이동하면 맨 위부터 보이게.
// 뒤로·앞으로 가기, 같은 경로의 쪽·탭 이동, state.keepScroll로 이동할 때는 위치를 바꾸지 않음
export default function useScrollToTop() {
  const { pathname, state } = useLocation();
  const navigationType = useNavigationType();
  const previousPath = useRef(pathname);

  useLayoutEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    if (navigationType !== 'POP' && !state?.keepScroll) window.scrollTo(0, 0);
  }, [pathname, navigationType, state]);
}
