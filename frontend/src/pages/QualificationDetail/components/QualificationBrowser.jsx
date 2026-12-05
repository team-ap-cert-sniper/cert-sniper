import { useEffect, useRef, useState } from 'react';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { QUALIFICATION_TYPES } from '@/constants/qualification';
import useOptions from '@/hooks/useOptions';

const LIMIT = 100;
// 직무분야·분류가 없는 종목은 탐색에서 '기타'로 모임
const ETC = 'ETC';

function Column({ items, emptyMessage, selected, onSelect, wide = false, labelOf = (item) => item.name, keyOf }) {
  if (items === null) {
    return (
      <SkeletonGroup className="qualification-browser__column is-loading">
        {[70, 55, 80, 60, 75, 50].map((width) => (
          <Skeleton key={width} width={`${width}%`} height={14} />
        ))}
      </SkeletonGroup>
    );
  }
  if (items.length === 0) return <div className="qualification-browser__column is-empty">ⓘ {emptyMessage}</div>;
  return (
    <ColumnList items={items} selected={selected} onSelect={onSelect} wide={wide} labelOf={labelOf} keyOf={keyOf} />
  );
}

function ColumnList({ items, selected, onSelect, wide, labelOf, keyOf }) {
  const listRef = useRef(null);

  // 고른 항목이 칸 밖(스크롤 아래)에 있으면 칸 가운데로 스크롤 (페이지는 움직이지 않음).
  // 칸 너비가 바뀌는 전환이 끝나면 줄바꿈으로 높이가 달라지므로 한 번 더 맞춤
  useEffect(() => {
    const list = listRef.current;
    const grid = list?.parentElement;
    const reveal = () => {
      const active = list.querySelector('.is-active');
      if (!active) return;
      const box = list.getBoundingClientRect();
      const item = active.getBoundingClientRect();
      if (item.top < box.top || item.bottom > box.bottom) {
        list.scrollTop += item.top - box.top - (box.height - item.height) / 2;
      }
    };
    const onResize = (event) => {
      if (event.target === grid && event.propertyName === 'grid-template-columns') reveal();
    };
    reveal();
    grid?.addEventListener('transitionend', onResize);
    return () => grid?.removeEventListener('transitionend', onResize);
  }, [selected, items]);

  return (
    <ul ref={listRef} className={wide ? 'qualification-browser__column is-wide' : 'qualification-browser__column'}>
      {items.map((item) => (
        <li key={keyOf(item)}>
          <button
            type="button"
            className={selected === keyOf(item) ? 'is-active' : undefined}
            onClick={() => onSelect(keyOf(item))}
          >
            {labelOf(item)}
          </button>
        </li>
      ))}
    </ul>
  );
}

// 자격증 탐색: 자격구분 → 직무분야 → 분류 → 종목 (직무분야·분류가 없는 종목은 기타)
// current: 열려 있는 자격증 기본정보. 새로고침·다른 페이지에서 상세로 들어와도 탐색이 그 자격증 위치(구분 → 직무분야 → 분류)를 고른 채로 열림
export default function QualificationBrowser({ current, onSelect }) {
  const [qualgbcd, setQualgbcd] = useState('T');
  const [field, setField] = useState(null);
  const [job, setJob] = useState(null);
  const [shownJmcd, setShownJmcd] = useState(null);

  // 열린 자격증이 바뀔 때만 맞춤 (그 뒤에 탐색을 직접 바꾸는 건 그대로 둠)
  if (current && current.jmcd !== shownJmcd) {
    setShownJmcd(current.jmcd);
    setQualgbcd(current.qualgbcd);
    setField(current.obligfldcd || ETC);
    setJob(current.mdobligfldcd || ETC);
  }

  const fields = useOptions('interest_fields', { qualgbcd, include_etc: true, limit: LIMIT });
  const jobs = useOptions(
    'job_categories',
    field ? { qualgbcd, interest_field_code: field, include_etc: true, limit: LIMIT } : null,
  );
  const qualifications = useOptions(
    'qualifications',
    job ? { qualgbcd, interest_field_code: field, job_category_code: job, limit: LIMIT } : null,
  );

  const chooseType = (value) => {
    setQualgbcd(value);
    setField(null);
    setJob(null);
  };
  const chooseField = (code) => {
    setField(code);
    setJob(null);
  };

  return (
    <div className="qualification-browser">
      <ul className="qualification-browser__tabs">
        {QUALIFICATION_TYPES.map((type) => (
          <li key={type.value}>
            <button
              type="button"
              className={qualgbcd === type.value ? 'is-active' : undefined}
              onClick={() => chooseType(type.value)}
            >
              {type.label}
            </button>
          </li>
        ))}
      </ul>
      <Column items={fields} selected={field} onSelect={chooseField} wide keyOf={(item) => item.code} />
      <Column
        key={`jobs-${field}`}
        items={field ? jobs : []}
        emptyMessage="직무분야를 선택해주세요."
        selected={job}
        onSelect={setJob}
        keyOf={(item) => item.code}
      />
      <Column
        key={`qualifications-${job}`}
        items={job ? qualifications : []}
        emptyMessage="분류를 선택해주세요."
        selected={current?.jmcd}
        onSelect={onSelect}
        keyOf={(item) => item.jmcd}
        labelOf={(item) => item.jmfldnm}
      />
    </div>
  );
}
