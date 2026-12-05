import { useEffect, useRef, useState } from 'react';
import { getOptions } from '@/api/optionApi';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import Select from '@/components/common/Select';
import { errorMessage } from '@/components/passstory/utils';
import { GRADE_LEVELS, QUALIFICATION_TYPES } from '@/constants/qualification';
import useDebounce from '@/hooks/useDebounce';

const PAGE_SIZE = 50;
const TYPE_OPTIONS = [
  { value: '', label: '자격구분 전체' },
  ...QUALIFICATION_TYPES.map((type) => ({ value: type.value, label: type.label })),
];
const GRADE_OPTIONS = [
  { value: '', label: '등급 전체' },
  ...GRADE_LEVELS.map((grade) => ({ value: grade, label: grade })),
];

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

// 검색 전·결과 없음 안내: 과녁 그림 + 문구
function TargetMessage({ children }) {
  return (
    <div className="qualification-search-modal__placeholder">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="22" className="target-ring" />
        <circle cx="32" cy="32" r="13" className="target-ring target-ring--pink" />
        <circle cx="32" cy="32" r="4" className="target-dot" />
        <path d="M32 4v14M32 46v14M4 32h14M46 32h14" className="target-line" />
      </svg>
      <p>{children}</p>
    </div>
  );
}

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled)';

// 종목 검색 팝업: 종목명 부분 일치로 찾아 자격구분·등급(국가기술만)으로 좁히고, 고르면 그 자격증 상세로 이동. 결과는 50개씩 더 보기
// 입력을 멈추면 자동 검색, Enter는 바로 검색. Esc 닫기, ↓↑로 결과 이동, Tab은 팝업 안에서만 돎
export default function QualificationSearchModal({ initialQuery = '', onSelect, onClose }) {
  const [input, setInput] = useState(initialQuery);
  const [submitted, setSubmitted] = useState(null);
  const debounced = useDebounce(input.trim());
  // Enter·검색 버튼으로 낸 검색어가 지금 입력과 같으면 바로, 아니면 입력을 멈춘 뒤 검색
  const query = submitted === input.trim() ? submitted : debounced;
  const modalRef = useRef(null);
  const inputRef = useRef(null);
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

  // 검색어 없이 필터를 고르면 입력칸으로 포커스를 옮김
  const focusInputIfEmpty = () => {
    if (!input.trim()) inputRef.current.focus();
  };

  const chooseType = (value) => {
    setQualgbcd(value);
    if (value === 'S') setGradeLevel('');
    focusInputIfEmpty();
  };

  const chooseGrade = (value) => {
    setGradeLevel(value);
    focusInputIfEmpty();
  };

  const submit = (e) => {
    e.preventDefault();
    setSubmitted(input.trim());
    setSearchCount((count) => count + 1);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    const results = [...modalRef.current.querySelectorAll('.qualification-search-modal__list button')];
    const at = results.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' && (e.target === inputRef.current || at >= 0)) {
      e.preventDefault();
      results[Math.min(at + 1, results.length - 1)]?.focus();
    } else if (e.key === 'ArrowUp' && at >= 0) {
      e.preventDefault();
      (at === 0 ? inputRef.current : results[at - 1]).focus();
    } else if (e.key === 'Tab') {
      const focusable = [...modalRef.current.querySelectorAll(FOCUSABLE)];
      const first = focusable[0];
      const last = focusable.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  const renderResults = () => {
    if (!query) return <TargetMessage>찾을 종목명을 입력해 주세요.</TargetMessage>;
    if (!current) return <ResultSkeleton />;
    const { items, total, loadingMore, error } = current;
    if (items.length === 0) {
      return <TargetMessage>{error ?? '검색 결과가 없습니다.'}</TargetMessage>;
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
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qualification-search-title"
      onKeyDown={onKeyDown}
    >
      <div className="qualification-search-modal" ref={modalRef}>
        <header className="qualification-search-modal__head">
          <h2 id="qualification-search-title">종목검색</h2>
          <button type="button" aria-label="닫기" onClick={onClose}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3 3l10 10M13 3L3 13" />
            </svg>
          </button>
        </header>
        <form className="qualification-search-modal__form" onSubmit={submit}>
          <label htmlFor="qualification-search-input">응시종목검색</label>
          <input
            id="qualification-search-input"
            ref={inputRef}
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
          <Select label="자격구분" options={TYPE_OPTIONS} value={qualgbcd} onChange={chooseType} />
          <Select
            label="등급"
            options={GRADE_OPTIONS}
            value={gradeLevel}
            disabled={qualgbcd === 'S'}
            onChange={chooseGrade}
          />
          <p className="qualification-search-modal__total" aria-live="polite">
            {current && !(current.error && current.items.length === 0) && `총 ${current.total}개`}
          </p>
        </div>
        <div className="qualification-search-modal__results">{renderResults()}</div>
      </div>
    </div>
  );
}
