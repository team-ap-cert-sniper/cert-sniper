import { useEffect, useRef, useState } from 'react';
import { DeleteIcon } from '@/pages/Planner/components/PlannerIcons';

/**
 * 목표 자격증 선택 드롭다운 (CF-04-01)
 * exams: 목표 자격증 목록, selectedId: 고른 목표 자격증 ID
 * onSelect(id): 다른 자격증을 고르면 호출, onAdd: 있으면 맨 아래에 "목표 자격증 추가" 표시
 * onDelete(exam): 있으면 자격증마다 휴지통 버튼 (지울지는 부모가 확인 창으로 묻는다)
 */
export default function TargetExamDropdown({ exams, selectedId, onSelect, onAdd, onDelete }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const selected = exams.find((exam) => exam.id === selectedId);

  // 바깥을 누르면 닫는다
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const choose = (id) => {
    setOpen(false);
    onSelect(id);
  };

  return (
    <div className="exam-dropdown" ref={rootRef}>
      <button
        type="button"
        className={`exam-dropdown__button${open ? ' is-open' : ''}`}
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={exams.length === 0 && !onAdd}
      >
        {selected && <span className="exam-dropdown__dot" style={{ background: selected.display_color }} />}
        <span className="exam-dropdown__name">{selected ? selected.jmfldnm : '목표 자격증 없음'}</span>
        <span className="chevron exam-dropdown__arrow" aria-hidden="true" />
      </button>

      {open && (
        <ul className="exam-dropdown__list" role="listbox" aria-label="목표 자격증">
          {exams.map((exam) => (
            <li key={exam.id} role="option" aria-selected={exam.id === selectedId} className="exam-dropdown__item">
              <button
                type="button"
                className={`exam-dropdown__option${exam.id === selectedId ? ' is-selected' : ''}`}
                onClick={() => choose(exam.id)}
              >
                <span className="exam-dropdown__dot" style={{ background: exam.display_color }} />
                {exam.jmfldnm}
              </button>
              {onDelete && (
                <button
                  type="button"
                  className="exam-dropdown__delete"
                  aria-label={`${exam.jmfldnm} 목표에서 삭제`}
                  title="목표에서 삭제"
                  onClick={() => {
                    setOpen(false);
                    onDelete(exam);
                  }}
                >
                  <DeleteIcon size={15} />
                </button>
              )}
            </li>
          ))}
          {onAdd && (
            <li>
              <button
                type="button"
                className="exam-dropdown__option exam-dropdown__option--add"
                onClick={() => {
                  setOpen(false);
                  onAdd();
                }}
              >
                + 목표 자격증 추가
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
