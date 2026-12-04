import { useEffect, useId, useRef, useState } from 'react';
import iconChevron from '@/pages/Support/assets/select-chevron.svg';

/*
 * 합격수기·마이페이지 드롭박스 (SupportSelect·AdminSelect와 같은 방식).
 * 기본 <select>는 펼친 목록을 브라우저가 페이지 밖 창으로 그려서 그 위에서는 사이트 커서가 안 나오고
 * 핑크 원이 선택칸 위에 멈춰 있음. 그래서 목록을 페이지 안에 직접 그림.
 * shortcut: 세 드롭박스가 같은 코드라 고칠 일이 생기면 components/common 하나로 합칠 것
 * options: [{ value, label }] ("선택 안 함"처럼 빈 값도 한 항목으로 넣음)
 * 키보드: 위·아래로 이동, Enter·Space로 선택, Esc로 닫기, Home·End로 처음·끝
 */
export default function PsSelect({ id, value, options, onChange }) {
  const listId = useId();
  const rootRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const selectedIndex = options.findIndex((o) => o.value === value);
  const optionId = (i) => `${listId}-${i}`;

  // 목록 밖을 누르면 닫기
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const show = () => {
    setActive(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  };

  const pick = (i) => {
    onChange(options[i].value);
    setOpen(false);
  };

  const keyDown = (e) => {
    const last = options.length - 1;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        show();
      }
      return;
    }
    const moves = { ArrowDown: Math.min(active + 1, last), ArrowUp: Math.max(active - 1, 0), Home: 0, End: last };
    if (e.key in moves) {
      e.preventDefault();
      setActive(moves[e.key]);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (active >= 0) pick(active);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className="ps-select">
      <button
        type="button"
        id={id}
        role="combobox"
        className="ps-select__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={keyDown}
      >
        <span>{options[selectedIndex]?.label}</span>
        <img src={iconChevron} alt="" />
      </button>
      {open && (
        <div id={listId} role="listbox" aria-labelledby={id} className="ps-select__list">
          {options.map((o, i) => (
            <button
              key={o.value}
              id={optionId(i)}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={i === selectedIndex}
              className={`ps-select__option${i === active ? ' ps-select__option--active' : ''}`}
              // 누를 때 선택칸에서 포커스가 빠지지 않게 함 (키보드 조작이 이어지도록)
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(i)}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
