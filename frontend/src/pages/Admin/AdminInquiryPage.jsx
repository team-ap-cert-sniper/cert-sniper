import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { answerInquiry, getInquiriesForAdmin, getInquiryForAdmin } from '@/api/adminApi';
import AlertModal from '@/components/common/AlertModal';
import EmptyState from '@/components/common/EmptyState';
import FieldError from '@/components/common/FieldError';
import Pagination from '@/components/common/Pagination';
import { INQUIRY_STATUS } from '@/constants/inquiry';
import { ADMIN_PAGE_SIZE, errorMessage, formatDateTime, parsePage, SKELETON_COL } from '@/pages/Admin/adminShared';
import { inquiryTypeLabel } from '@/pages/Support/supportShared';
import { AdminDetailSkeleton, AdminTableSkeleton } from '@/pages/Admin/components/AdminSkeleton';

const ANSWER_MAX = 1000;

// ADMIN-04 1:1 문의 관리. /admin/inquiries?status=&user_id=&page=
// 불러오는 동안 표 자리 (머리줄은 아래 목록 표와 같게)
const INQUIRY_COLUMNS = [
  SKELETON_COL.id(),
  SKELETON_COL.pill('유형', 72),
  SKELETON_COL.text('제목', 200),
  SKELETON_COL.text('작성자', 64),
  SKELETON_COL.pill('상태', 64),
  SKELETON_COL.date('작성일시'),
];

export default function AdminInquiryPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const userId = params.get('user_id') ?? '';
  const page = parsePage(params.get('page'));
  const [selected, setSelected] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [message, setMessage] = useState('');

  const setQuery = (next) => {
    const merged = { status, user_id: userId, page: String(page), ...next };
    setParams(Object.fromEntries(Object.entries(merged).filter(([, v]) => v !== '' && v != null)));
    setSelected(null);
  };

  return (
    <section className="admin-page">
      <div className="admin-head">
        <div>
          <h1 className="admin-head__title">1:1 문의 관리</h1>
          <p className="admin-head__desc">회원 문의를 확인하고 답변을 등록합니다. 문의 1건에 답변은 1건입니다.</p>
        </div>
      </div>
      <div className="admin-card admin-toolbar">
        <div className="admin-field">
          <label htmlFor="inquiry-status" className="admin-field__label">
            상태
          </label>
          <select
            id="inquiry-status"
            className="admin-input"
            value={status}
            onChange={(e) => setQuery({ status: e.target.value, page: '0' })}
          >
            <option value="">전체</option>
            {Object.entries(INQUIRY_STATUS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        {userId && (
          <span className="admin-toolbar__note">
            회원 ID {userId}의 문의만 보는 중
            <button
              type="button"
              className="admin-btn admin-btn--sm"
              onClick={() => setQuery({ user_id: '', page: '0' })}
            >
              조건 해제
            </button>
          </span>
        )}
      </div>

      <InquiryList
        key={reloadKey}
        status={status}
        userId={userId}
        page={page}
        selectedId={selected?.id}
        onPage={(p) => setQuery({ page: String(p) })}
        onSelect={setSelected}
      />

      {selected && (
        <InquiryAnswerPanel
          key={selected.id}
          inquiryId={selected.id}
          onClose={() => setSelected(null)}
          onAnswered={() => {
            setMessage('답변을 등록했습니다.');
            setSelected(null);
            setReloadKey((k) => k + 1);
          }}
        />
      )}
      {message && <AlertModal message={message} onClose={() => setMessage('')} />}
    </section>
  );
}

function InquiryList({ status, userId, page, selectedId, onPage, onSelect }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    getInquiriesForAdmin({
      status: status || undefined,
      user_id: userId || undefined,
      page,
      size: ADMIN_PAGE_SIZE,
    })
      .then((result) => {
        if (ignore) return;
        setData(result);
        setError('');
      })
      .catch((e) => {
        if (!ignore) setError(errorMessage(e));
      });
    return () => {
      ignore = true;
    };
  }, [status, userId, page]);

  if (error)
    return (
      <p role="alert" className="admin-card admin-error">
        {error}
      </p>
    );
  if (!data) return <AdminTableSkeleton columns={INQUIRY_COLUMNS} />;

  return (
    <div className="admin-card admin-card--clip">
      <div className="admin-list-head">
        <span>
          총 <strong>{data.total}</strong>건
        </span>
        <span>제목을 누르면 아래에 상세가 열립니다</span>
      </div>
      {data.items.length === 0 ? (
        <EmptyState message="조건에 맞는 문의가 없습니다." />
      ) : (
        <>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>유형</th>
                  <th>제목</th>
                  <th>작성자</th>
                  <th>상태</th>
                  <th>작성일시</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((q) => (
                  <tr key={q.id} aria-selected={q.id === selectedId}>
                    <td className="admin-table__num">{q.id}</td>
                    <td>
                      <span className="admin-pill admin-pill--type">{inquiryTypeLabel(q.inquiry_type)}</span>
                    </td>
                    <td>
                      <button type="button" className="admin-link" onClick={() => onSelect(q)}>
                        {q.title}
                      </button>
                    </td>
                    <td className="admin-table__nowrap">
                      {q.nickname} <span className="admin-table__sub">(ID {q.user_id})</span>
                    </td>
                    <td>
                      <InquiryStatusPill status={q.status} />
                    </td>
                    <td className="admin-table__date">{formatDateTime(q.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="admin-table-foot">
            <Pagination page={data.page} total={data.total} size={data.size} onChange={onPage} />
          </div>
        </>
      )}
    </div>
  );
}

// 답변 대기(빨강) · 답변 완료(분홍)
export function InquiryStatusPill({ status }) {
  const tone = status === 'ANSWERED' ? 'admin-pill--done' : 'admin-pill--waiting';
  return <span className={`admin-pill ${tone}`}>{INQUIRY_STATUS[status] ?? status}</span>;
}

// 문의 상세(본문·등록된 답변)를 불러와 보여 주고, 대기 중이면 답변 작성
function InquiryAnswerPanel({ inquiryId, onClose, onAnswered }) {
  const [inquiry, setInquiry] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let ignore = false;
    getInquiryForAdmin(inquiryId)
      .then((result) => {
        if (!ignore) setInquiry(result);
      })
      .catch((e) => {
        if (!ignore) setLoadError(errorMessage(e));
      });
    return () => {
      ignore = true;
    };
  }, [inquiryId]);

  const submit = async (e) => {
    e.preventDefault();
    if (!content.trim()) {
      setError('답변 내용을 입력해 주세요.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await answerInquiry(inquiryId, { content: content.trim() });
      onAnswered();
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
  };

  const closeButton = (
    <button type="button" className="admin-btn admin-btn--sm" onClick={onClose}>
      닫기
    </button>
  );

  if (loadError) {
    return (
      <div className="admin-card admin-detail">
        <p role="alert" className="admin-note admin-note--warn">
          {loadError}
        </p>
        <div className="admin-actions">{closeButton}</div>
      </div>
    );
  }
  if (!inquiry) return <AdminDetailSkeleton blocks={[96, 180]} />;

  const answered = inquiry.status === 'ANSWERED';

  return (
    <div className="admin-card admin-detail">
      <div className="admin-actions admin-actions--between">
        <span className="admin-pill admin-pill--type">{inquiryTypeLabel(inquiry.inquiry_type)}</span>
        {closeButton}
      </div>
      <h2 className="admin-detail__title">
        {inquiry.title}
        <InquiryStatusPill status={inquiry.status} />
      </h2>
      <p className="admin-detail__meta">
        <span>
          작성자 {inquiry.nickname ?? '(알 수 없음)'} (ID {inquiry.user_id})
        </span>
        <span>{formatDateTime(inquiry.created_at)}</span>
      </p>
      <h3 className="admin-block-title">문의 내용</h3>
      <p className="admin-body admin-body--plain">{inquiry.content}</p>
      <h3 className="admin-block-title">답변</h3>
      {answered ? (
        <p className="admin-body admin-body--plain admin-body--answer">
          {inquiry.answer ?? '등록된 답변을 불러오지 못했습니다.'}
        </p>
      ) : (
        <form className="admin-form" onSubmit={submit} noValidate>
          <div className="admin-field">
            <label htmlFor="answer-content" className="admin-field__label">
              답변 작성
              <span className="admin-field__hint">
                {content.length}/{ANSWER_MAX}
              </span>
            </label>
            <textarea
              id="answer-content"
              className="admin-input admin-input--textarea"
              value={content}
              maxLength={ANSWER_MAX}
              rows={8}
              onChange={(e) => setContent(e.target.value)}
            />
            <FieldError message={error} />
          </div>
          <div className="admin-actions">
            <button type="submit" className="admin-btn admin-btn--primary" disabled={submitting}>
              답변 등록
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
