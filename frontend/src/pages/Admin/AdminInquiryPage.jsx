import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { answerInquiry, getInquiriesForAdmin, getInquiryForAdmin } from '@/api/adminApi';
import AlertModal from '@/components/common/AlertModal';
import EmptyState from '@/components/common/EmptyState';
import FieldError from '@/components/common/FieldError';
import Loading from '@/components/common/Loading';
import Pagination from '@/components/common/Pagination';
import { INQUIRY_STATUS } from '@/constants/inquiry';
import { ADMIN_PAGE_SIZE, errorMessage, formatDateTime, parsePage } from '@/pages/Admin/adminShared';
import { inquiryTypeLabel } from '@/pages/Support/supportShared';

const ANSWER_MAX = 1000;

// ADMIN-04 1:1 문의 관리. /admin/inquiries?status=&user_id=&page=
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
    <section>
      <h1>1:1 문의 관리</h1>
      <div>
        <label htmlFor="inquiry-status">상태</label>
        <select id="inquiry-status" value={status} onChange={(e) => setQuery({ status: e.target.value, page: '0' })}>
          <option value="">전체</option>
          {Object.entries(INQUIRY_STATUS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {userId && (
          <span>
            {' '}
            회원 ID {userId}의 문의만 보는 중{' '}
            <button type="button" className="btn--link" onClick={() => setQuery({ user_id: '', page: '0' })}>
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

  if (error) return <p role="alert">{error}</p>;
  if (!data) return <Loading />;
  if (data.items.length === 0) return <EmptyState message="조건에 맞는 문의가 없습니다." />;

  return (
    <div>
      <p>총 {data.total}건</p>
      <table>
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
              <td>{q.id}</td>
              <td>{inquiryTypeLabel(q.inquiry_type)}</td>
              <td>
                <button type="button" className="btn--link" onClick={() => onSelect(q)}>
                  {q.title}
                </button>
              </td>
              <td>
                {q.nickname} (ID {q.user_id})
              </td>
              <td>{INQUIRY_STATUS[q.status] ?? q.status}</td>
              <td>{formatDateTime(q.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination page={data.page} total={data.total} size={data.size} onChange={onPage} />
    </div>
  );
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
    <button type="button" className="btn" onClick={onClose}>
      닫기
    </button>
  );

  if (loadError) {
    return (
      <div>
        <p role="alert">{loadError}</p>
        {closeButton}
      </div>
    );
  }
  if (!inquiry) return <Loading />;

  const answered = inquiry.status === 'ANSWERED';

  return (
    <div>
      <h2>
        [{inquiryTypeLabel(inquiry.inquiry_type)}] {inquiry.title}
      </h2>
      <p>
        작성자 {inquiry.nickname ?? '(알 수 없음)'} (ID {inquiry.user_id}) · {formatDateTime(inquiry.created_at)} ·{' '}
        {INQUIRY_STATUS[inquiry.status] ?? inquiry.status}
      </p>
      <h3>문의 내용</h3>
      <p>{inquiry.content}</p>
      <h3>답변</h3>
      {answered ? (
        <p>{inquiry.answer ?? '등록된 답변을 불러오지 못했습니다.'}</p>
      ) : (
        <form onSubmit={submit} noValidate>
          <label htmlFor="answer-content">답변 작성</label>
          <textarea
            id="answer-content"
            value={content}
            maxLength={ANSWER_MAX}
            rows={8}
            onChange={(e) => setContent(e.target.value)}
          />
          <span>
            {content.length}/{ANSWER_MAX}
          </span>
          <FieldError message={error} />
          <button type="submit" className="btn btn--primary" disabled={submitting}>
            답변 등록
          </button>
        </form>
      )}
      {closeButton}
    </div>
  );
}
