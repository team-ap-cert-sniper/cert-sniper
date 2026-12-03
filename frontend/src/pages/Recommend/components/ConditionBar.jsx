import { useEffect, useState } from 'react';
import { getOptions } from '@/api/optionApi';
import ChipSelect from '@/components/common/ChipSelect';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { GRADES } from '@/constants/grades';
import { QUALIFICATION_TYPES } from '@/constants/qualification';

const MAX_CHIPS = 5;
// 학년 표시: 숫자 학년은 'n학년 재학 중', 그 외(졸업·비재학)는 이름 그대로
function gradeText(grade) {
  const label = GRADES.find((g) => g.value === grade)?.label;
  return label && /^\d+$/.test(grade) ? `${label} 재학 중` : label;
}

// 관심 분야를 고르면 그 분야의 희망 직무만, 안 고르면 전체 희망 직무
async function loadJobCategories(qualgbcd, interestFieldCodes) {
  const base = { qualgbcd: qualgbcd || undefined, limit: 100 };
  if (interestFieldCodes.length === 0) {
    return (await getOptions('job_categories', base)).items;
  }
  const pages = await Promise.all(
    interestFieldCodes.map((code) => getOptions('job_categories', { ...base, interest_field_code: code })),
  );
  return pages.flatMap((page) => page.items).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
}

// 선택 목록이 바뀌면 목록에 없는 선택값은 뺀다 (그대로면 같은 배열을 돌려 다시 그리지 않음)
function keepAvailable(selected, options) {
  const kept = selected.filter((code) => options.some((o) => o.code === code));
  return kept.length === selected.length ? selected : kept;
}

// 칩 목록을 불러오는 동안 자리 표시
function ChipSkeleton() {
  return (
    <SkeletonGroup className="condition-bar__chip-skeleton">
      {[64, 92, 72, 110, 80, 96, 68, 120, 76].map((width, i) => (
        <Skeleton key={i} width={width} height={28} radius={9999} />
      ))}
    </SkeletonGroup>
  );
}

// 검색칸: 고른 칩을 칸 안에 x 칩으로 보여 주고, 뒤에 검색어를 입력
// Enter: 검색어에 맞는 첫 칩 추가(검색어가 없으면 조건 검색), Backspace·Delete: 빈칸이면 마지막 칩 빼기, Esc: 검색어 지우기
function TokenSearch({ label, keyword, onKeyword, selected, options, onAdd, onRemove }) {
  const chosen = selected
    .map((code) => ({ code, name: options.find((o) => o.code === code)?.name }))
    .filter((c) => c.name);
  return (
    <div className="condition-bar__search" onClick={(e) => e.currentTarget.querySelector('input').focus()}>
      {chosen.map((c) => (
        <span key={c.code} className="condition-bar__token">
          {c.name}
          <button
            type="button"
            aria-label={`${c.name} 삭제`}
            onClick={(e) => {
              e.stopPropagation();
              onRemove(c.code);
            }}
          >
            ×
          </button>
        </span>
      ))}
      <input
        type="search"
        aria-label={label}
        value={keyword}
        onChange={(e) => onKeyword(e.target.value.trim())}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && keyword) {
            e.preventDefault();
            const match = options.find((o) => o.name.includes(keyword) && !selected.includes(o.code));
            if (match && selected.length < MAX_CHIPS) {
              onAdd(match.code);
              onKeyword('');
            }
          } else if ((e.key === 'Backspace' || e.key === 'Delete') && !keyword && chosen.length) {
            e.preventDefault();
            onRemove(chosen.at(-1).code);
          } else if (e.key === 'Escape' && keyword) {
            e.preventDefault();
            onKeyword('');
          }
        }}
        placeholder={chosen.length ? '' : label}
      />
    </div>
  );
}

const namesOf = (codes, options) => codes.map((code) => options.find((o) => o.code === code)?.name).filter(Boolean);

// 검색어로 칩 목록을 좁히되, 이미 고른 칩은 항상 보이게
const filterChips = (options, keyword, selected) =>
  keyword ? options.filter((o) => o.name.includes(keyword) || selected.includes(o.code)) : options;

export default function ConditionBar({ profile, applied, open, onToggle, onSearch, onReset, searching, error }) {
  const [qualgbcd, setQualgbcd] = useState('');
  // 불러온 목록과 그 목록을 부른 조건(key). 지금 조건과 key가 다르면 불러오는 중
  const [fieldData, setFieldData] = useState({ key: null, items: [] });
  const [jobData, setJobData] = useState({ key: null, items: [] });
  const [fields, setFields] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [fieldKeyword, setFieldKeyword] = useState('');
  const [jobKeyword, setJobKeyword] = useState('');
  const [message, setMessage] = useState('');

  const fieldKey = qualgbcd;
  const jobKey = `${qualgbcd}|${fields.join()}`;
  const fieldOptions = fieldData.items;
  const jobOptions = jobData.items;
  const fieldsLoading = fieldData.key !== fieldKey;
  const jobsLoading = jobData.key !== jobKey;

  useEffect(() => {
    if (!open) return undefined;
    let ignore = false;
    getOptions('interest_fields', { qualgbcd: qualgbcd || undefined, limit: 100 })
      .then((data) => {
        if (ignore) return;
        setFieldData({ key: qualgbcd, items: data.items });
        setFields((prev) => keepAvailable(prev, data.items));
      })
      .catch(() => {
        if (!ignore) setFieldData({ key: qualgbcd, items: [] });
      });
    return () => {
      ignore = true;
    };
  }, [open, qualgbcd]);

  useEffect(() => {
    if (!open) return undefined;
    let ignore = false;
    const key = `${qualgbcd}|${fields.join()}`;
    loadJobCategories(qualgbcd, fields)
      .then((items) => {
        if (ignore) return;
        setJobData({ key, items });
        setJobs((prev) => keepAvailable(prev, items));
      })
      .catch(() => {
        if (!ignore) setJobData({ key, items: [] });
      });
    return () => {
      ignore = true;
    };
  }, [open, qualgbcd, fields]);

  const submit = (e) => {
    e.preventDefault();
    if (fields.length === 0 && jobs.length === 0) {
      setMessage('자격 구분만으로는 찾을 수 없어요. 관심 분야 또는 희망 직무를 하나 이상 골라 주세요.');
      return;
    }
    setMessage('');
    onSearch({
      qualgbcd: qualgbcd || null,
      interest_field_codes: fields,
      job_category_codes: jobs,
      labels: {
        type: QUALIFICATION_TYPES.find((t) => t.value === qualgbcd)?.label,
        fields: namesOf(fields, fieldOptions),
        jobs: namesOf(jobs, jobOptions),
      },
    });
  };

  // 원래 추천으로 돌아가면 고른 자격 구분·칩·검색어도 모두 비움
  const resetAll = () => {
    setQualgbcd('');
    setFields([]);
    setJobs([]);
    setFieldKeyword('');
    setJobKeyword('');
    setMessage('');
    onReset();
  };

  const school = profile?.university_id
    ? [profile.university_name, profile.major_name ?? '학부 전체', gradeText(profile.grade)].filter(Boolean).join(' ')
    : '학교 정보 없음';

  return (
    <section className="recommend-box condition-bar" data-reveal>
      {/* 줄 아무 데나 눌러도 펼치고 접힘 (키보드는 오른쪽 버튼으로) */}
      <div
        className="condition-bar__summary"
        onClick={(e) => {
          if (!e.target.closest('button')) onToggle();
        }}
      >
        <div className="condition-bar__current">
          <span className="recommend-pill recommend-pill--pink">현재 선택 조건</span>
          <strong>{school}</strong>
          <span className="condition-bar__divider" aria-hidden="true">
            |
          </span>
          {applied?.type && (
            <span>
              자격 구분: <strong>{applied.type}</strong>
            </span>
          )}
          <span>
            관심 분야: <strong>{applied?.fields.join(', ') || '-'}</strong>
          </span>
          <span>
            희망 직무: <strong>{applied?.jobs.join(', ') || '-'}</strong>
          </span>
        </div>
        <button
          type="button"
          className={open ? 'condition-bar__toggle is-open' : 'condition-bar__toggle'}
          aria-expanded={open}
          aria-label={open ? '조건 검색 접기' : '관심 분야·희망 직무로 찾기'}
          onClick={onToggle}
        >
          <span className="chevron condition-bar__chevron" aria-hidden="true" />
        </button>
      </div>

      {open && (
        <form className="condition-bar__form" onSubmit={submit}>
          <select
            className="condition-bar__type"
            aria-label="자격 구분"
            value={qualgbcd}
            onChange={(e) => setQualgbcd(e.target.value)}
          >
            <option value="">전체</option>
            {QUALIFICATION_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label.replace('국가', '')}
              </option>
            ))}
          </select>
          <TokenSearch
            label="관심 분야 검색하기"
            keyword={fieldKeyword}
            onKeyword={setFieldKeyword}
            selected={fields}
            options={fieldOptions}
            onAdd={(code) => setFields((prev) => [...prev, code])}
            onRemove={(code) => setFields((prev) => prev.filter((c) => c !== code))}
          />
          <TokenSearch
            label="희망 직무 검색하기"
            keyword={jobKeyword}
            onKeyword={setJobKeyword}
            selected={jobs}
            options={jobOptions}
            onAdd={(code) => setJobs((prev) => [...prev, code])}
            onRemove={(code) => setJobs((prev) => prev.filter((c) => c !== code))}
          />
          <button type="submit" className="condition-bar__submit" disabled={searching}>
            {searching ? '찾는 중' : '검색'}
          </button>
          <div className="condition-bar__chips condition-bar__chips--fields">
            <p>
              관심 분야 <small>(최대 {MAX_CHIPS}개)</small>
            </p>
            {fieldsLoading ? (
              <ChipSkeleton />
            ) : (
              <ChipSelect
                options={filterChips(fieldOptions, fieldKeyword, fields)}
                value={fields}
                onChange={setFields}
                max={MAX_CHIPS}
              />
            )}
          </div>
          <div className="condition-bar__chips condition-bar__chips--jobs">
            <p>
              희망 직무 <small>(최대 {MAX_CHIPS}개)</small>
            </p>
            {jobsLoading && <ChipSkeleton />}
            {!jobsLoading && jobOptions.length === 0 && (
              <p className="condition-bar__chips-empty">고른 관심 분야에 해당하는 희망 직무가 없어요.</p>
            )}
            {!jobsLoading && jobOptions.length > 0 && (
              <ChipSelect
                options={filterChips(jobOptions, jobKeyword, jobs)}
                value={jobs}
                onChange={setJobs}
                max={MAX_CHIPS}
              />
            )}
          </div>
          <div className="condition-bar__footer">
            {(message || error) && <p className="condition-bar__error">{message || error}</p>}
            {onReset && (
              <button type="button" className="condition-bar__reset" onClick={resetAll}>
                내 원래 자격증 추천 보기
              </button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
