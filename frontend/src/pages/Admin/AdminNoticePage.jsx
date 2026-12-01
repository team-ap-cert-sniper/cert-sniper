import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createNotice, deleteNotice, updateNotice } from '@/api/adminApi';
import { getNotice, getNotices } from '@/api/supportApi';
import AlertModal from '@/components/common/AlertModal';
import ConfirmModal from '@/components/common/ConfirmModal';
import EmptyState from '@/components/common/EmptyState';
import FieldError from '@/components/common/FieldError';
import Loading from '@/components/common/Loading';
import Pagination from '@/components/common/Pagination';
import NoticeEditor from '@/pages/Admin/components/NoticeEditor';
import { ADMIN_PAGE_SIZE, errorMessage, parsePage } from '@/pages/Admin/adminShared';
import { NOTICE_TYPE_LABELS } from '@/pages/Support/supportShared';
import { formatDate } from '@/utils/date';

const TITLE_MAX = 100;
const CONTENT_MAX_BYTES = 65535; // notices.content (TEXT)
const EMPTY_FORM = { noticeType: 'GENERAL', title: '', content: '', contentText: '' };

// ADMIN-03 공지 관리. 목록은 고객센터 공지 API를 그대로 씀 (삭제된 공지는 보이지 않음)
// /admin/notices?page=  · 등록 ?mode=new · 수정 ?mode=edit&id=
export default function AdminNoticePage() {
  const [params, setParams] = useSearchParams();
  const page = parsePage(params.get('page'));
  const mode = params.get('mode');
  const id = params.get('id');
  const [message, setMessage] = useState('');

  const goList = (p = page) => setParams({ page: String(p) });

  let body;
  if (mode === 'new') {
    body = (
      <NoticeForm
        onCancel={() => goList()}
        onSaved={() => {
          setMessage('공지를 등록했습니다.');
          goList(0);
        }}
      />
    );
  } else if (mode === 'edit' && id) {
    body = (
      <NoticeForm
        noticeId={id}
        onCancel={() => goList()}
        onSaved={() => {
          setMessage('공지를 수정했습니다.');
          goList();
        }}
      />
    );
  } else {
    body = (
      <NoticeList
        page={page}
        onPage={goList}
        onNew={() => setParams({ page: String(page), mode: 'new' })}
        onEdit={(noticeId) => setParams({ page: String(page), mode: 'edit', id: String(noticeId) })}
        onDeleted={() => setMessage('공지를 삭제했습니다.')}
      />
    );
  }

  return (
    <section>
      <h1>공지사항 관리</h1>
      {body}
      {message && <AlertModal message={message} onClose={() => setMessage('')} />}
    </section>
  );
}

function NoticeList({ page, onPage, onNew, onEdit, onDeleted }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    let ignore = false;
    getNotices({ page, size: ADMIN_PAGE_SIZE })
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
  }, [page, reloadKey]);

  const remove = async () => {
    const target = deleting;
    setDeleting(null);
    try {
      await deleteNotice(target.id);
      onDeleted();
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div>
      <button type="button" className="btn btn--primary" onClick={onNew}>
        공지 등록
      </button>
      {error && <p role="alert">{error}</p>}
      {!error && !data && <Loading />}
      {data && data.items.length === 0 && <EmptyState message="등록된 공지사항이 없습니다." />}
      {data && data.items.length > 0 && (
        <>
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>유형</th>
                <th>제목</th>
                <th>작성일</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((n) => (
                <tr key={n.id}>
                  <td>{n.id}</td>
                  <td>{NOTICE_TYPE_LABELS[n.notice_type] ?? n.notice_type}</td>
                  <td>{n.title}</td>
                  <td>{formatDate(n.created_at)}</td>
                  <td>
                    <button type="button" className="btn" onClick={() => onEdit(n.id)}>
                      수정
                    </button>{' '}
                    <button type="button" className="btn" onClick={() => setDeleting(n)}>
                      삭제
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={data.page} total={data.total} size={data.size} onChange={onPage} />
        </>
      )}
      {deleting && (
        <ConfirmModal
          message={`"${deleting.title}" 공지를 삭제하시겠습니까? 고객센터 목록에서 바로 사라집니다.`}
          confirmText="삭제"
          onConfirm={remove}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

// 등록·수정 폼. 본문은 서식 버튼으로 편집하고, 서버에서 허용 태그만 남겨 저장
function NoticeForm({ noticeId, onCancel, onSaved }) {
  const editing = Boolean(noticeId);
  const [form, setForm] = useState(editing ? null : EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!editing) return undefined;
    let ignore = false;
    getNotice(noticeId)
      .then((n) => {
        if (!ignore) setForm({ noticeType: n.notice_type, title: n.title, content: n.content, contentText: n.content });
      })
      .catch((e) => {
        if (!ignore) setSubmitError(errorMessage(e, '공지사항을 찾을 수 없습니다.'));
      });
    return () => {
      ignore = true;
    };
  }, [editing, noticeId]);

  if (!form) {
    return submitError ? (
      <div>
        <p role="alert">{submitError}</p>
        <button type="button" className="btn" onClick={onCancel}>
          목록으로
        </button>
      </div>
    ) : (
      <Loading />
    );
  }

  const change = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.title.trim()) next.title = '제목을 입력해 주세요.';
    if (!form.contentText.trim()) next.content = '본문을 입력해 주세요.';
    else if (new Blob([form.content]).size > CONTENT_MAX_BYTES) next.content = '본문이 너무 깁니다.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    setSubmitError('');
    const request = { notice_type: form.noticeType, title: form.title.trim(), content: form.content };
    try {
      if (editing) await updateNotice(noticeId, request);
      else await createNotice(request);
      onSaved();
    } catch (err) {
      setSubmitError(errorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <h2>{editing ? '공지 수정' : '공지 등록'}</h2>
      <label htmlFor="notice-type">유형</label>
      <select id="notice-type" name="noticeType" value={form.noticeType} onChange={change}>
        {Object.entries(NOTICE_TYPE_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <label htmlFor="notice-title">제목</label>
      <input id="notice-title" name="title" value={form.title} maxLength={TITLE_MAX} onChange={change} />
      <span>
        {form.title.length}/{TITLE_MAX}
      </span>
      <FieldError message={errors.title} />
      <span id="notice-content-label">본문</span>
      <NoticeEditor
        labelId="notice-content-label"
        initialHtml={form.content}
        onChange={(content, contentText) => {
          setForm((prev) => ({ ...prev, content, contentText }));
          setErrors((prev) => ({ ...prev, content: undefined }));
        }}
      />
      <FieldError message={errors.content} />
      {submitError && <p role="alert">{submitError}</p>}
      <button type="button" className="btn" onClick={onCancel}>
        취소
      </button>{' '}
      <button type="submit" className="btn btn--primary" disabled={submitting}>
        {editing ? '수정 저장' : '등록'}
      </button>
    </form>
  );
}
