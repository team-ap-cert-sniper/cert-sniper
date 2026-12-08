import { useEffect, useRef, useState } from 'react';
import { useBlocker, useSearchParams } from 'react-router-dom';
import { createNotice, deleteNotice, updateNotice } from '@/api/adminApi';
import { getNotice, getNotices } from '@/api/supportApi';
import AlertModal from '@/components/common/AlertModal';
import ConfirmModal from '@/components/common/ConfirmModal';
import EmptyState from '@/components/common/EmptyState';
import FieldError from '@/components/common/FieldError';
import Pagination from '@/components/common/Pagination';
import NoticeEditor from '@/pages/Admin/components/NoticeEditor';
import NoticeLeaveModal from '@/pages/Admin/components/NoticeLeaveModal';
import { ADMIN_PAGE_SIZE, errorMessage, parsePage, SKELETON_COL, toOptions } from '@/pages/Admin/adminShared';
import Select from '@/components/common/Select';
import { NOTICE_TYPE_LABELS } from '@/pages/Support/supportShared';
import { formatDate } from '@/utils/date';
import { AdminFormSkeleton, AdminTableSkeleton } from '@/pages/Admin/components/AdminSkeleton';

const TITLE_MAX = 100;
const TYPE_OPTIONS = toOptions(NOTICE_TYPE_LABELS);
const CONTENT_MAX_BYTES = 65535; // notices.content (TEXT)
const EMPTY_FORM = { noticeType: 'GENERAL', title: '', content: '', contentText: '' };

// ADMIN-03 공지 관리. 목록은 고객센터 공지 API를 그대로 씀 (삭제된 공지는 보이지 않음)
// /admin/notices?page=  · 등록 ?mode=new · 수정 ?mode=edit&id=
// 불러오는 동안 표 자리 (머리줄은 아래 목록 표와 같게)
const NOTICE_COLUMNS = [
  SKELETON_COL.id(),
  SKELETON_COL.pill('유형', 44),
  SKELETON_COL.text('제목', 240),
  SKELETON_COL.date('작성일', 72),
  { label: '관리', cell: 'admin-table__actions', width: 104, height: 32, radius: 10 },
];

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
        onEdit={(noticeId) => setParams({ page: String(page), mode: 'edit', id: String(noticeId) })}
        onDeleted={() => setMessage('공지를 삭제했습니다.')}
      />
    );
  }

  return (
    <section className="admin-page">
      <div className="admin-head">
        <div>
          <h1 className="admin-head__title">공지사항 관리</h1>
          <p className="admin-head__desc">고객센터 공지사항을 등록·수정·삭제합니다.</p>
        </div>
        {!mode && (
          <button
            type="button"
            className="admin-btn admin-btn--primary"
            onClick={() => setParams({ page: String(page), mode: 'new' })}
          >
            + 공지 등록
          </button>
        )}
      </div>
      {body}
      {message && <AlertModal message={message} onClose={() => setMessage('')} />}
    </section>
  );
}

function NoticeList({ page, onPage, onEdit, onDeleted }) {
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
    <div className="admin-card admin-card--clip">
      {error && (
        <p role="alert" className="admin-error">
          {error}
        </p>
      )}
      {!error && !data && <AdminTableSkeleton bare columns={NOTICE_COLUMNS} />}
      {data && (
        <div className="admin-list-head">
          <span>
            총 <strong>{data.total}</strong>건
          </span>
        </div>
      )}
      {data && data.items.length === 0 && <EmptyState message="등록된 공지사항이 없습니다." />}
      {data && data.items.length > 0 && (
        <>
          <div className="admin-table-wrap">
            <table className="admin-table">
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
                    <td className="admin-table__num">{n.id}</td>
                    <td>
                      <span className={`admin-pill${n.notice_type === 'MAINTENANCE' ? ' admin-pill--type' : ''}`}>
                        {NOTICE_TYPE_LABELS[n.notice_type] ?? n.notice_type}
                      </span>
                    </td>
                    <td>{n.title}</td>
                    <td className="admin-table__date">{formatDate(n.created_at)}</td>
                    <td className="admin-table__actions">
                      <button type="button" className="admin-btn admin-btn--sm" onClick={() => onEdit(n.id)}>
                        수정
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn--sm admin-btn--danger"
                        onClick={() => setDeleting(n)}
                      >
                        삭제
                      </button>
                    </td>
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
  const [original, setOriginal] = useState(editing ? null : EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const saved = useRef(false);

  useEffect(() => {
    if (!editing) return undefined;
    let ignore = false;
    getNotice(noticeId)
      .then((n) => {
        if (ignore) return;
        const loaded = { noticeType: n.notice_type, title: n.title, content: n.content, contentText: n.content };
        setForm(loaded);
        setOriginal(loaded);
      })
      .catch((e) => {
        if (!ignore) setSubmitError(errorMessage(e, '공지사항을 찾을 수 없습니다.'));
      });
    return () => {
      ignore = true;
    };
  }, [editing, noticeId]);

  // 등록은 입력한 게 있으면, 수정은 불러온 내용과 달라졌으면 다른 메뉴·목록으로 갈 때 확인 팝업
  // 저장 후 목록으로 갈 때는 띄우지 않음
  const dirty =
    Boolean(form && original) &&
    (editing
      ? form.noticeType !== original.noticeType || form.title !== original.title || form.content !== original.content
      : form.noticeType !== original.noticeType || Boolean(form.title.trim() || form.contentText.trim()));
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty &&
      !saved.current &&
      (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search),
  );

  // 새로고침·탭 닫기는 브라우저 기본 확인창 (문구는 브라우저가 정함)
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (!form) {
    return submitError ? (
      <div className="admin-card admin-card--pad admin-form">
        <p role="alert" className="admin-note admin-note--warn">
          {submitError}
        </p>
        <div className="admin-actions">
          <button type="button" className="admin-btn" onClick={onCancel}>
            목록으로
          </button>
        </div>
      </div>
    ) : (
      <AdminFormSkeleton />
    );
  }

  const setField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };
  const change = (e) => setField(e.target.name, e.target.value);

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
      saved.current = true;
      onSaved();
    } catch (err) {
      setSubmitError(errorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <form className="admin-card admin-card--pad admin-form" onSubmit={submit} noValidate>
      <h2 className="admin-section-title">{editing ? '공지 수정' : '공지 등록'}</h2>
      <div className="admin-form__grid">
        <div className="admin-field">
          <label htmlFor="notice-type" className="admin-field__label">
            유형
          </label>
          <Select
            id="notice-type"
            value={form.noticeType}
            options={TYPE_OPTIONS}
            onChange={(value) => setField('noticeType', value)}
          />
        </div>
      </div>
      <div className="admin-field">
        <label htmlFor="notice-title" className="admin-field__label">
          제목
          <span className="admin-field__hint">
            {form.title.length}/{TITLE_MAX}
          </span>
        </label>
        <input
          id="notice-title"
          name="title"
          className="admin-input"
          value={form.title}
          maxLength={TITLE_MAX}
          onChange={change}
        />
        <FieldError message={errors.title} />
      </div>
      <div className="admin-field">
        <span id="notice-content-label" className="admin-field__label">
          본문
        </span>
        <NoticeEditor
          labelId="notice-content-label"
          initialHtml={form.content}
          onChange={(content, contentText) => {
            setForm((prev) => ({ ...prev, content, contentText }));
            setErrors((prev) => ({ ...prev, content: undefined }));
          }}
        />
        <FieldError message={errors.content} />
      </div>
      {submitError && (
        <p role="alert" className="admin-note admin-note--warn">
          {submitError}
        </p>
      )}
      <div className="admin-actions">
        <button type="button" className="admin-btn" onClick={onCancel}>
          취소
        </button>
        <button type="submit" className="admin-btn admin-btn--primary" disabled={submitting}>
          {editing ? '수정 저장' : '등록'}
        </button>
      </div>
      {blocker.state === 'blocked' && (
        <NoticeLeaveModal onLeave={() => blocker.proceed()} onStay={() => blocker.reset()} />
      )}
    </form>
  );
}
