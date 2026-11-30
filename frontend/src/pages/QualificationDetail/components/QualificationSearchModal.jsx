import { useState } from 'react';
import { GRADE_LEVELS, QUALIFICATION_TYPES } from '@/constants/qualification';
import useOptions from '@/hooks/useOptions';

const SEARCH_LIMIT = 50;

// 종목 검색 팝업: 종목명 부분 일치로 찾아 자격구분·등급(국가기술만)으로 좁히고, 고르면 그 자격증 상세로 이동
export default function QualificationSearchModal({ initialQuery = '', onSelect, onClose }) {
  const [input, setInput] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery.trim());
  const [qualgbcd, setQualgbcd] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');
  const results = useOptions(
    'qualifications',
    query
      ? { query, qualgbcd: qualgbcd || undefined, grade_level: gradeLevel || undefined, limit: SEARCH_LIMIT }
      : null,
  );

  const chooseType = (value) => {
    setQualgbcd(value);
    if (value === 'S') setGradeLevel('');
  };

  const submit = (e) => {
    e.preventDefault();
    setQuery(input.trim());
  };

  const renderResults = () => {
    if (!query) return <p className="qualification-search-modal__placeholder">🔍</p>;
    if (results === null) return <p className="qualification-search-modal__placeholder">찾는 중입니다.</p>;
    if (results.length === 0) return <p className="qualification-search-modal__placeholder">검색 결과가 없습니다.</p>;
    return (
      <ul className="qualification-search-modal__list">
        {results.map((item) => (
          <li key={item.jmcd}>
            <button type="button" onClick={() => onSelect(item.jmcd)}>
              <strong>{item.jmfldnm}</strong>
              <span>{[item.qualgbnm, item.grade_level].filter(Boolean).join(' · ')}</span>
            </button>
          </li>
        ))}
      </ul>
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
        </div>
        <div className="qualification-search-modal__results">{renderResults()}</div>
      </div>
    </div>
  );
}
