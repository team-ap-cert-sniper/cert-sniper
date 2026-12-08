import { useEffect, useId, useRef, useState } from 'react';
import '@/styles/select.css';

/*
 * 공통 드롭박스. 기본 <select>는 펼친 목록을 브라우저가 페이지 밖 창으로 그려서
 * 그 위에서는 사이트 커서(조준선·핑크 원)가 안 나오고 핑크 원이 선택칸 위에 멈춰 있음.
 * 그래서 목록을 페이지 안에 직접 그림. 각 항목은 버튼이라 공통 커서가 그대로 적용됨 (고객센터 드롭박스와 같은 방식·모양)
 * options: [{ value, label }], label: 화면에 안 보이는 이름(스크린 리더), placeholder: 고른 값이 없을 때 문구
 * 키보드: 위·아래로 이동, Enter·Space로 선택, Esc로 닫기(팝업 안이어도 목록만 닫힘), Home·End로 처음·끝
 */
export default function Select({
  id,
  label,
  value,
  options,
  placeholder,
  onChange,
  disabled = false,
  invalid,
  className = '',
}) {
  const listId = useId();
  const rootRef = useRef(null);
  const listRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = options[selectedIndex];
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

  // 키보드로 옮긴 항목이 목록 밖이면 보이게 스크롤
  useEffect(() => {
    if (open && active >= 0) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const show = () => {
    setActive(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  };

  const pick = (i) => {
    setOpen(false);
    if (options[i].value !== value) onChange(options[i].value);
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
    const moves = {
      ArrowDown: Math.min(active + 1, last),
      ArrowUp: Math.max(active - 1, 0),
      Home: 0,
      End: last,
    };
    if (e.key in moves) {
      e.preventDefault();
      setActive(moves[e.key]);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (active >= 0) pick(active);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  const classes = ['select', open && 'select--open', className];

  return (
    <div ref={rootRef} className={classes.filter(Boolean).join(' ')}>
      <button
        type="button"
        id={id}
        role="combobox"
        className="select__trigger"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        aria-invalid={invalid}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={keyDown}
      >
        <span className={selected ? undefined : 'select__placeholder'}>{selected ? selected.label : placeholder}</span>
        <svg className="select__chevron" viewBox="0 0 10 6.17" aria-hidden="true">
          <path d="M5 6.17 0 1.17 1.17 0 5 3.83 8.83 0 10 1.17z" />
        </svg>
      </button>
      {open && (
        <div ref={listRef} id={listId} role="listbox" aria-label={label} className="select__list">
          {options.map((o, i) => (
            <button
              key={o.value}
              id={optionId(i)}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={i === selectedIndex}
              className={`select__option${i === active ? ' select__option--active' : ''}`}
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
