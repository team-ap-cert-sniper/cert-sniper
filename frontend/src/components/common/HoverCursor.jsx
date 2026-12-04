import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/*
 * 링크·버튼 위 커서 (담당: 유다연)
 * 링크·버튼에 올리면 원래 커서를 숨기고(cursor.css) 핑크 겹동그라미를 마우스 위치에 그린다.
 * 바깥 원으로 갈수록 연해지고, 물결처럼 퍼지며 사라지는 원이 반복된다.
 * 마우스가 없는 기기(터치)에서는 아무것도 하지 않음 → cursor.css의 기본 핑크 동그라미 커서가 쓰임.
 * CSS의 cursor 그림은 움직일 수 없어서, 움직이는 원은 이렇게 따로 그려서 마우스를 따라가게 한다.
 */
const INTERACTIVE_SELECTOR = [
  'a[href]',
  'button:not(:disabled)',
  "[role='button']",
  "[role='tab']",
  "[role='option']",
  'label[for]',
  'summary',
  'select',
  "input:is([type='checkbox'], [type='radio'], [type='button'], [type='submit'])",
].join(',');

const ROOT_CLASS = 'custom-hover-cursor';

// 열린 select 목록은 브라우저가 따로 띄워서 그동안 마우스 움직임이 안 들어옴
// → 목록이 열려 있는 동안은 움직이는 원을 숨기고 CSS 그림 커서로 되돌린다
const isSelect = (el) => el instanceof HTMLSelectElement;

export default function HoverCursor() {
  const ref = useRef(null);

  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return undefined;
    const root = document.documentElement;
    root.classList.add(ROOT_CLASS);
    let last = null;
    let openSelect = null;

    const pause = (select) => {
      openSelect = select;
      root.classList.remove(ROOT_CLASS);
      ref.current?.classList.remove('hover-cursor--on');
    };

    const resume = () => {
      if (!openSelect) return;
      openSelect = null;
      root.classList.add(ROOT_CLASS);
    };

    const update = (x, y, target) => {
      const el = ref.current;
      if (!el || openSelect) return;
      const over = target instanceof Element && target.closest(INTERACTIVE_SELECTOR);
      el.style.transform = `translate(${x}px, ${y}px)`;
      el.classList.toggle('hover-cursor--on', Boolean(over));
    };

    const handleMove = (event) => {
      if (event.pointerType !== 'mouse') return;
      // 목록을 닫고 select 밖으로 나가면 다시 움직이는 원으로
      if (openSelect && !openSelect.contains(event.target)) resume();
      last = { x: event.clientX, y: event.clientY };
      update(last.x, last.y, event.target);
    };

    // 스크롤하면 마우스는 그대로여도 아래 요소가 바뀌므로 다시 확인
    const handleScroll = () => {
      if (last) update(last.x, last.y, document.elementFromPoint(last.x, last.y));
    };

    const handleLeave = () => ref.current?.classList.remove('hover-cursor--on');

    const handleDown = (event) => {
      const select = event.target instanceof Element && event.target.closest('select');
      if (select) pause(select);
    };

    // 고르거나(change) 다른 곳으로 가거나(blur) Esc·Enter·Tab으로 닫으면 끝
    const handleClose = (event) => {
      if (isSelect(event.target) && event.target === openSelect) resume();
    };

    const handleKey = (event) => {
      if (openSelect && ['Escape', 'Enter', 'Tab'].includes(event.key)) resume();
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });
    document.addEventListener('pointerleave', handleLeave);
    document.addEventListener('pointerdown', handleDown, true);
    document.addEventListener('change', handleClose, true);
    document.addEventListener('blur', handleClose, true);
    document.addEventListener('keydown', handleKey, true);
    return () => {
      root.classList.remove(ROOT_CLASS);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('pointerleave', handleLeave);
      document.removeEventListener('pointerdown', handleDown, true);
      document.removeEventListener('change', handleClose, true);
      document.removeEventListener('blur', handleClose, true);
      document.removeEventListener('keydown', handleKey, true);
    };
  }, []);

  return createPortal(
    <div ref={ref} className="hover-cursor" aria-hidden="true">
      <span className="hover-cursor__ripple" />
      <svg className="hover-cursor__rings" viewBox="0 0 40 40" width="40" height="40">
        <circle cx="20" cy="20" r="17.5" fill="none" stroke="#f1cddb" strokeWidth="1.6" />
        <circle cx="20" cy="20" r="12" fill="none" stroke="#e3a0bc" strokeWidth="2" />
        <circle cx="20" cy="20" r="6.5" fill="#d4719a" />
        <circle cx="20" cy="20" r="2.2" fill="#fff" />
      </svg>
    </div>,
    document.body,
  );
}
