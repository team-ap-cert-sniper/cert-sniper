import { useEffect, useState } from 'react';
import { getOptions } from '@/api/optionApi';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { errorMessage } from '@/components/passstory/utils';
import { GRADE_LEVELS, QUALIFICATION_TYPES } from '@/constants/qualification';

const PAGE_SIZE = 50;

function ResultSkeleton() {
  return (
    <SkeletonGroup className="qualification-search-modal__skeleton">
      {[0, 1, 2, 3].map((i) => (
        <div key={i}>
          <Skeleton width="45%" height={16} />
          <Skeleton width="25%" height={12} />
        </div>
      ))}
    </SkeletonGroup>
  );
}

// 종목 검색 팝업: 종목명 부분 일치로 찾아 자격구분·등급(국가기술만)으로 좁히고, 고르면 그 자격증 상세로 이동. 결과는 50개씩 더 보기
export default function QualificationSearchModal({ initialQuery = '', onSelect, onClose }) {
  const [input, setInput] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery.trim());
  const [qualgbcd, setQualgbcd] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');
  const [searchCount, setSearchCount] = useState(0);
  const [result, setResult] = useState(null);

  const params = JSON.stringify({
    query,
    qualgbcd: qualgbcd || undefined,
    grade_level: gradeLevel || undefined,
    limit: PAGE_SIZE,
  });
  // 같은 검색어로 다시 검색해도 새로 조회
  const key = `${searchCount}:${params}`;
  const current = query && result?.key === key ? result : null;

  useEffect(() => {
    if (!query) return undefined;
    let ignore = false;
    getOptions('qualifications', JSON.parse(params))
      .then((data) => {
        if (!ignore) setResult({ key, items: data.items, total: data.total });
      })
      .catch((e) => {
        if (!ignore) setResult({ key, items: [], total: 0, error: errorMessage(e) });
      });
    return () => {
      ignore = true;
    };
  }, [query, params, key]);

  const loadMore = () => {
    const offset = current.items.length;
    // 그사이 조건이 바뀌었거나 이미 이어 붙였으면 응답을 버린다
    const update = (next) =>
      setResult((prev) => (prev.key === key && prev.items.length === offset ? { ...prev, ...next(prev) } : prev));
    update(() => ({ loadingMore: true, error: null }));
    getOptions('qualifications', { ...JSON.parse(params), offset })
      .then((data) =>
        update((prev) => ({ items: [...prev.items, ...data.items], total: data.total, loadingMore: false })),
      )
      .catch((e) => update(() => ({ loadingMore: false, error: errorMessage(e) })));
  };

  const chooseType = (value) => {
    setQualgbcd(value);
    if (value === 'S') setGradeLevel('');
  };

  const submit = (e) => {
    e.preventDefault();
    setQuery(input.trim());
    setSearchCount((count) => count + 1);
  };

  const renderResults = () => {
    if (!query) return <p className="qualification-search-modal__placeholder">🔍</p>;
    if (!current) return <ResultSkeleton />;
    const { items, total, loadingMore, error } = current;
    if (items.length === 0) {
      return <p className="qualification-search-modal__placeholder">{error ?? '검색 결과가 없습니다.'}</p>;
    }
    return (
      <>
        <ul className="qualification-search-modal__list">
          {items.map((item) => (
            <li key={item.jmcd}>
              <button type="button" onClick={() => onSelect(item.jmcd)}>
                <strong>{item.jmfldnm}</strong>
                <span>{[item.qualgbnm, item.grade_level].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
        </ul>
        {error && (
          <p className="qualification-search-modal__error" role="alert">
            {error}
          </p>
        )}
        {loadingMore && <ResultSkeleton />}
        {!loadingMore && items.length < total && (
          <button type="button" className="qualification-search-modal__more" onClick={loadMore}>
            더 보기 ({items.length}/{total})
          </button>
        )}
      </>
    );
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="qualification-search-title">
      <div className="qualification-search-modal">
        <header className="qualification-search-modal__head">
          <h2 id="qualification-search-title">종목검색</h2>
          <button type="button" aria-label="닫기" onClick={onClose}>
            ✕
          </button>
        </header>
        <form className="qualification-search-modal__form" onSubmit={submit}>
          <label htmlFor="qualification-search-input">응시종목검색</label>
          <input
            id="qualification-search-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="종목명을 입력하세요."
            autoFocus
          />
          <button type="submit" className="qualification-button">
            검색
          </button>
        </form>
        <p className="qualification-search-modal__hint">
          정확한 명칭을 모르실 경우 아시는 단어로 검색하십시오. ex) 정보처리기사 → &quot;정보&quot;, 산업안전기사 →
          &quot;안전&quot;
        </p>
        <div className="qualification-search-modal__filters">
          <select aria-label="자격구분" value={qualgbcd} onChange={(e) => chooseType(e.target.value)}>
            <option value="">자격구분 전체</option>
            {QUALIFICATION_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
          <select
            aria-label="등급"
            value={gradeLevel}
            disabled={qualgbcd === 'S'}
            onChange={(e) => setGradeLevel(e.target.value)}
          >
            <option value="">등급 전체</option>
            {GRADE_LEVELS.map((grade) => (
              <option key={grade} value={grade}>
                {grade}
              </option>
            ))}
          </select>
          <p className="qualification-search-modal__total" aria-live="polite">
            {current && !(current.error && current.items.length === 0) && `총 ${current.total}개`}
          </p>
        </div>
        <div className="qualification-search-modal__results">{renderResults()}</div>
      </div>
    </div>
  );
}
