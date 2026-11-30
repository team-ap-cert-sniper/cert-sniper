const BLOCK = 5;

export default function Pagination({ page, total, size, onChange }) {
  const totalPages = Math.ceil(total / size);
  if (totalPages <= 1) return null;

  const start = Math.floor(page / BLOCK) * BLOCK;
  const end = Math.min(start + BLOCK, totalPages);
  const pages = Array.from({ length: end - start }, (_, i) => start + i);
  // 한 묶음(5쪽)에 다 들어가면 1쪽씩, 넘으면 묶음 단위로 이동
  const paged = totalPages > BLOCK;
  const prev = paged ? start - 1 : page - 1;
  const next = paged ? end : page + 1;

  return (
    <nav className="pagination">
      <button type="button" className="btn--link" disabled={prev < 0} onClick={() => onChange(prev)}>
        이전
      </button>
      {pages.map((p) => (
        <button
          key={p}
          type="button"
          className={p === page ? 'btn--link pagination__current' : 'btn--link'}
          onClick={() => onChange(p)}
        >
          {p + 1}
        </button>
      ))}
      <button type="button" className="btn--link" disabled={next >= totalPages} onClick={() => onChange(next)}>
        다음
      </button>
    </nav>
  );
}
