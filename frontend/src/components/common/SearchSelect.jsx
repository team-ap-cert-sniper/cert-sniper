import { useEffect, useState } from 'react';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import useDebounce from '@/hooks/useDebounce';

// 검색 결과를 불러오는 동안 보여 줄 스켈레톤 줄 수 · 줄마다 길이 (실제 목록처럼 들쭉날쭉하게)
const SKELETON_WIDTHS = ['72%', '55%', '64%', '48%'];

/**
 * 검색해서 하나 고르는 입력칸
 * showSkeleton: true면 목록을 불러오는 동안 스켈레톤 줄을 보여 줌 (기본은 꺼짐, 기존 화면은 그대로)
 */
export default function SearchSelect({
  placeholder,
  fetchOptions,
  getLabel = (item) => item.name,
  onSelect,
  disabled,
  showSkeleton = false,
  clearOnSelect = false, // true면 고른 뒤 입력칸을 비움 (여러 개 추가하는 칸용)
}) {
  const [query, setQuery] = useState('');
  // 어떤 검색어로 받은 결과인지 함께 기억 → 지금 검색어와 다르면 아직 불러오는 중
  const [result, setResult] = useState({ query: null, items: [] });
  const [open, setOpen] = useState(false);
  const debouncedQuery = useDebounce(query);

  useEffect(() => {
    if (!open || disabled) return;
    let ignore = false;
    fetchOptions(debouncedQuery)
      .then((data) => {
        if (!ignore) setResult({ query: debouncedQuery, items: data.items ?? [] });
      })
      .catch(() => {
        if (!ignore) setResult({ query: debouncedQuery, items: [] });
      });
    return () => {
      ignore = true;
    };
  }, [debouncedQuery, open, disabled, fetchOptions]);

  const items = result.items;
  const loading = open && !disabled && result.query !== debouncedQuery;

  const select = (item) => {
    setQuery(clearOnSelect ? '' : getLabel(item));
    setOpen(false);
    onSelect(item);
  };

  return (
    <div className="search-select">
      <input
        value={query}
        placeholder={placeholder}
        disabled={disabled}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(e) => setQuery(e.target.value)}
      />
      {showSkeleton && loading ? (
        <SkeletonGroup className="search-select__list search-select__list--loading">
          {SKELETON_WIDTHS.map((width) => (
            <div key={width} className="search-select__skeleton">
              <Skeleton width={width} height={14} />
            </div>
          ))}
        </SkeletonGroup>
      ) : (
        open &&
        items.length > 0 && (
          <ul className="search-select__list">
            {items.map((item) => (
              <li key={item.id ?? item.code ?? item.jmcd} onMouseDown={() => select(item)}>
                {getLabel(item)}
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}
