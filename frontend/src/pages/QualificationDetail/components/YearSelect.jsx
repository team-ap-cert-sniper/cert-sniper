import { useEffect, useRef, useState } from 'react';

// 연도 고르기: 목록은 항상 아래로 펼쳐지고, 고르면 바로 바뀜
// Enter·Space 열기/닫기, ↑↓ 연도 바꾸기, Esc 닫기, Tab으로 나가면 닫기
export default function YearSelect({ label, years, value, onChange }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  const choose = (year) => {
    setOpen(false);
    if (year !== value) onChange(year);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const index = years.indexOf(value) + (e.key === 'ArrowDown' ? 1 : -1);
    if (index >= 0 && index < years.length) onChange(years[index]);
  };

  return (
    <div
      className="year-select"
      ref={rootRef}
      onBlur={(e) => {
        // Tab으로 목록 밖으로 나가면 닫기
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        className="year-select__button"
        aria-label={`${label} ${value}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={onKeyDown}
      >
        {value}
      </button>
      {open && (
        <ul className="year-select__list" role="listbox" aria-label={label} tabIndex={-1}>
          {years.map((year) => (
            <li
              key={year}
              role="option"
              aria-selected={year === value}
              className={year === value ? 'is-active' : undefined}
              onClick={() => choose(year)}
            >
              {year}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
