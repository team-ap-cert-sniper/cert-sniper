import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { correctUser, getUser, getUsers, suspendUser, unsuspendUser } from '@/api/adminApi';
import AlertModal from '@/components/common/AlertModal';
import ConfirmModal from '@/components/common/ConfirmModal';
import EmptyState from '@/components/common/EmptyState';
import FieldError from '@/components/common/FieldError';
import Pagination from '@/components/common/Pagination';
import { GRADES } from '@/constants/grades';
import {
  ADMIN_PAGE_SIZE,
  ROLE_LABELS,
  USER_STATUS_LABELS,
  daysLater,
  errorMessage,
  formatDateTime,
  parsePage,
  suggestedSuspensionDays,
  SKELETON_COL,
} from '@/pages/Admin/adminShared';
import { formatDate } from '@/utils/date';
import { AdminDetailSkeleton, AdminTableSkeleton } from '@/pages/Admin/components/AdminSkeleton';

// ADMIN-02 회원 관리 · ADMIN-07 정지/해제. /admin/users?keyword=&status=&page=&id=
// 불러오는 동안 표 자리 (머리줄은 아래 목록 표와 같게)
const USER_COLUMNS = [
  SKELETON_COL.id(),
  SKELETON_COL.text('이메일', 160),
  SKELETON_COL.text('이름', 56),
  SKELETON_COL.text('닉네임', 72),
  SKELETON_COL.pill('상태', 44),
  SKELETON_COL.text('누적 숨김', 32),
  SKELETON_COL.date('가입일', 72),
];

export default function AdminUserPage() {
  const [params, setParams] = useSearchParams();
  const keyword = params.get('keyword') ?? '';
  const status = params.get('status') ?? '';
  const page = parsePage(params.get('page'));
  const id = params.get('id');

  const listParams = (next) => {
    const result = {};
    const merged = { keyword, status, page: String(page), ...next };
    Object.entries(merged).forEach(([k, v]) => {
      if (v !== '' && v != null) result[k] = v;
    });
    return result;
  };

  return (
    <section className="admin-page">
      <div className="admin-head">
        <div>
          <h1 className="admin-head__title">회원 관리</h1>
          <p className="admin-head__desc">회원 정보를 확인하고 정정하거나 계정을 정지합니다.</p>
        </div>
      </div>
      {id ? (
        <UserDetail userId={id} onBack={() => setParams(listParams({}))} />
      ) : (
        <>
          <SearchForm
            key={`${keyword}|${status}`}
            keyword={keyword}
            status={status}
            onSearch={(k, s) => setParams(listParams({ keyword: k, status: s, page: '0' }))}
          />
          <UserList
            keyword={keyword}
            status={status}
            page={page}
            onPage={(p) => setParams(listParams({ page: String(p) }))}
            onSelect={(userId) => setParams(listParams({ id: String(userId) }))}
          />
        </>
      )}
    </section>
  );
}

function SearchForm({ keyword, status, onSearch }) {
  const [k, setK] = useState(keyword);
  const [s, setS] = useState(status);

  return (
    <form
      className="admin-card admin-toolbar"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(k.trim(), s);
      }}
    >
      <div className="admin-field admin-field--grow">
        <label htmlFor="user-keyword" className="admin-field__label">
          검색어
        </label>
        <input
          id="user-keyword"
          className="admin-input"
          value={k}
          onChange={(e) => setK(e.target.value)}
          placeholder="이메일·이름·닉네임"
        />
      </div>
      <div className="admin-field">
        <label htmlFor="user-status" className="admin-field__label">
          상태
        </label>
        <select id="user-status" className="admin-input" value={s} onChange={(e) => setS(e.target.value)}>
          <option value="">전체</option>
          {Object.entries(USER_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" className="admin-btn admin-btn--plum">
        검색
      </button>
    </form>
  );
}

function UserList({ keyword, status, page, onPage, onSelect }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    getUsers({ keyword: keyword || undefined, status: status || undefined, page, size: ADMIN_PAGE_SIZE })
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
  }, [keyword, status, page]);

  if (error)
    return (
      <p role="alert" className="admin-card admin-error">
        {error}
      </p>
    );
  if (!data) return <AdminTableSkeleton columns={USER_COLUMNS} />;

  return (
    <div className="admin-card admin-card--clip">
      <div className="admin-list-head">
        <span>
          총 <strong>{data.total}</strong>명
        </span>
      </div>
      {data.items.length === 0 ? (
        <EmptyState message="조건에 맞는 회원이 없습니다." />
      ) : (
        <>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>이메일</th>
                  <th>이름</th>
                  <th>닉네임</th>
                  <th>상태</th>
                  <th>누적 숨김</th>
                  <th>가입일</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((u) => (
                  <tr key={u.id}>
                    <td className="admin-table__num">{u.id}</td>
                    <td>
                      <button type="button" className="admin-link" onClick={() => onSelect(u.id)}>
                        {u.email}
                      </button>
                    </td>
                    <td className="admin-table__nowrap">{u.name}</td>
                    <td className="admin-table__nowrap">{u.nickname}</td>
                    <td>
                      <UserStatusPill status={u.status} />
                    </td>
                    <td className="admin-table__nowrap">{u.confirmed_hidden_count}회</td>
                    <td className="admin-table__date">{formatDate(u.created_at)}</td>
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

// 회원 상태 표시: 정상(초록) · 정지(빨강) · 그 밖(회색)
const STATUS_PILL = { ACTIVE: 'admin-pill--ok', SUSPENDED: 'admin-pill--waiting' };

function UserStatusPill({ status }) {
  return <span className={`admin-pill ${STATUS_PILL[status] ?? ''}`}>{USER_STATUS_LABELS[status] ?? status}</span>;
}

function UserDetail({ userId, onBack }) {
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let ignore = false;
    getUser(userId)
      .then((result) => {
        if (ignore) return;
        setUser(result);
        setError('');
      })
      .catch((e) => {
        if (!ignore) setError(errorMessage(e, '회원을 찾을 수 없습니다.'));
      });
    return () => {
      ignore = true;
    };
  }, [userId, reloadKey]);

  const done = (text) => {
    setMessage(text);
    setReloadKey((k) => k + 1);
  };

  return (
    <>
      <div className="admin-detail-top">
        <button type="button" className="admin-btn admin-btn--sm" onClick={onBack}>
          ← 목록으로
        </button>
      </div>
      {error && (
        <p role="alert" className="admin-card admin-error">
          {error}
        </p>
      )}
      {!error && !user && <AdminDetailSkeleton rows={7} />}
      {user && (
        <>
          <div className="admin-card admin-detail">
            <h2 className="admin-detail__title">
              {user.nickname}
              <UserStatusPill status={user.status} />
            </h2>
            <p className="admin-detail__meta">{user.email}</p>
            <dl className="admin-dl">
              <dt>회원 ID</dt>
              <dd>{user.id}</dd>
              <dt>이름</dt>
              <dd>{user.name}</dd>
              <dt>권한</dt>
              <dd>{ROLE_LABELS[user.role] ?? user.role}</dd>
              <dt>상태</dt>
              <dd>
                {USER_STATUS_LABELS[user.status] ?? user.status}
                {user.suspended_until && ` (${formatDateTime(user.suspended_until)}까지)`}
              </dd>
              <dt>학력 (ID)</dt>
              <dd>
                대학 {user.university_id ?? '-'} / 학부 {user.college_id ?? '-'} / 학과 {user.major_id ?? '-'} / 학년{' '}
                {GRADES.find((g) => g.value === user.grade)?.label ?? user.grade ?? '-'}
              </dd>
              <dt>누적 숨김</dt>
              <dd>{user.confirmed_hidden_count}회</dd>
              <dt>가입일</dt>
              <dd>{formatDateTime(user.created_at)}</dd>
            </dl>
            <div className="admin-actions">
              <Link
                to={`/admin/pass-stories?nickname=${encodeURIComponent(user.nickname)}`}
                className="admin-btn admin-btn--sm"
              >
                작성 글 보기
              </Link>
              <Link to={`/admin/inquiries?user_id=${user.id}`} className="admin-btn admin-btn--sm">
                1:1 문의 보기
              </Link>
            </div>
          </div>

          {user.status !== 'WITHDRAWN' && (
            <div className="admin-form-cards">
              <CorrectionForm
                key={`${user.name}|${user.nickname}|${user.grade}`}
                user={user}
                onDone={() => done('회원 정보를 정정했습니다.')}
              />
              {user.role !== 'ADMIN' && user.status !== 'SUSPENDED' && (
                <SuspendForm user={user} onDone={() => done('계정을 정지했습니다.')} />
              )}
              {user.status === 'SUSPENDED' && (
                <UnsuspendButton userId={user.id} onDone={() => done('정지를 해제했습니다.')} />
              )}
            </div>
          )}
        </>
      )}
      {message && <AlertModal message={message} onClose={() => setMessage('')} />}
    </>
  );
}

// 이름·닉네임·학년 정정 (사유 필수). 학교 정보는 지금 값을 그대로 보냄 (학력은 묶음으로 교체되는 규칙)
function CorrectionForm({ user, onDone }) {
  const [form, setForm] = useState({ name: user.name, nickname: user.nickname, grade: user.grade ?? '', reason: '' });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const change = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (form.name.trim().length < 2 || form.name.trim().length > 4) next.name = '이름은 2~4자입니다.';
    if (form.nickname.trim().length < 2 || form.nickname.trim().length > 10) next.nickname = '닉네임은 2~10자입니다.';
    if (!form.reason.trim()) next.reason = '정정 사유를 입력해 주세요.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    setSubmitError('');
    try {
      await correctUser(user.id, {
        name: form.name.trim(),
        nickname: form.nickname.trim(),
        university_id: user.university_id,
        college_id: user.college_id,
        major_id: user.major_id,
        grade: form.grade || null,
        reason: form.reason.trim(),
      });
      setForm((prev) => ({ ...prev, reason: '' }));
      onDone();
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="admin-card admin-card--pad admin-form" onSubmit={submit} noValidate>
      <h3 className="admin-section-title">정보 정정</h3>
      <div className="admin-form__grid">
        <div className="admin-field">
          <label htmlFor="correct-name" className="admin-field__label">
            이름
          </label>
          <input
            id="correct-name"
            name="name"
            className="admin-input"
            value={form.name}
            maxLength={4}
            onChange={change}
          />
          <FieldError message={errors.name} />
        </div>
        <div className="admin-field">
          <label htmlFor="correct-nickname" className="admin-field__label">
            닉네임
          </label>
          <input
            id="correct-nickname"
            name="nickname"
            className="admin-input"
            value={form.nickname}
            maxLength={10}
            onChange={change}
          />
          <FieldError message={errors.nickname} />
        </div>
        <div className="admin-field">
          <label htmlFor="correct-grade" className="admin-field__label">
            학년
          </label>
          <select id="correct-grade" name="grade" className="admin-input" value={form.grade} onChange={change}>
            <option value="">없음</option>
            {GRADES.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="admin-field">
        <label htmlFor="correct-reason" className="admin-field__label">
          정정 사유 (필수)
          <span className="admin-field__hint">변경 전·후와 함께 이력에 남습니다</span>
        </label>
        <textarea
          id="correct-reason"
          name="reason"
          className="admin-input admin-input--textarea"
          value={form.reason}
          maxLength={500}
          onChange={change}
        />
        <FieldError message={errors.reason} />
      </div>
      {submitError && (
        <p role="alert" className="admin-note admin-note--warn">
          {submitError}
        </p>
      )}
      <div className="admin-actions">
        <button type="submit" className="admin-btn admin-btn--primary" disabled={submitting}>
          정정 저장
        </button>
      </div>
    </form>
  );
}

// 정지: 기간(3·7·30일 또는 직접 날짜)과 사유 필수. 누적 숨김 횟수로 제재 기준을 안내
function SuspendForm({ user, onDone }) {
  const suggested = suggestedSuspensionDays(user.confirmed_hidden_count);
  const [period, setPeriod] = useState(suggested ? String(suggested) : '3');
  const [customDate, setCustomDate] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const until = () => (period === 'custom' ? (customDate ? `${customDate}T23:59:59` : '') : daysLater(Number(period)));

  const open = (e) => {
    e.preventDefault();
    if (!until()) return setError('정지 종료일을 선택해 주세요.');
    if (!reason.trim()) return setError('정지 사유를 입력해 주세요.');
    setError('');
    setConfirming(true);
  };

  const submit = async () => {
    setConfirming(false);
    setSubmitting(true);
    try {
      await suspendUser(user.id, { suspended_until: until(), reason: reason.trim() });
      setReason('');
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="admin-card admin-card--pad admin-form" onSubmit={open} noValidate>
      <h3 className="admin-section-title">계정 정지</h3>
      <p className={suggested ? 'admin-note admin-note--warn' : 'admin-note'}>
        누적 숨김 {user.confirmed_hidden_count}회.{' '}
        {suggested
          ? `제재 기준상 ${suggested}일 정지 대상입니다.`
          : '제재 기준(누적 숨김 3회 이상)에 해당하지 않습니다.'}
      </p>
      <div className="admin-form__grid">
        <div className="admin-field">
          <label htmlFor="suspend-period" className="admin-field__label">
            기간
          </label>
          <select
            id="suspend-period"
            className="admin-input"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="3">3일</option>
            <option value="7">7일</option>
            <option value="30">30일</option>
            <option value="custom">직접 선택</option>
          </select>
        </div>
        {period === 'custom' && (
          <div className="admin-field">
            <label htmlFor="suspend-until" className="admin-field__label">
              정지 종료일
            </label>
            <input
              id="suspend-until"
              type="date"
              className="admin-input"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
            />
          </div>
        )}
      </div>
      <div className="admin-field">
        <label htmlFor="suspend-reason" className="admin-field__label">
          정지 사유 (필수)
        </label>
        <textarea
          id="suspend-reason"
          className="admin-input admin-input--textarea"
          value={reason}
          maxLength={500}
          onChange={(e) => setReason(e.target.value)}
        />
      </div>
      {error && (
        <p role="alert" className="admin-note admin-note--warn">
          {error}
        </p>
      )}
      <div className="admin-actions">
        <button type="submit" className="admin-btn admin-btn--danger" disabled={submitting}>
          정지
        </button>
      </div>
      {confirming && (
        <ConfirmModal
          message={`${until().replace('T', ' ')}까지 정지합니다. 이 회원은 즉시 로그아웃됩니다.`}
          confirmText="정지"
          onConfirm={submit}
          onCancel={() => setConfirming(false)}
        />
      )}
    </form>
  );
}

function UnsuspendButton({ userId, onDone }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setConfirming(false);
    try {
      await unsuspendUser(userId);
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div className="admin-card admin-card--pad admin-form">
      <h3 className="admin-section-title">정지 해제</h3>
      <p className="admin-note">정지를 풀면 이 회원은 바로 다시 로그인할 수 있습니다.</p>
      {error && (
        <p role="alert" className="admin-note admin-note--warn">
          {error}
        </p>
      )}
      <div className="admin-actions">
        <button type="button" className="admin-btn admin-btn--plum" onClick={() => setConfirming(true)}>
          정지 해제
        </button>
      </div>
      {confirming && (
        <ConfirmModal
          message="정지를 해제하시겠습니까?"
          confirmText="해제"
          onConfirm={submit}
          onCancel={() => setConfirming(false)}
        />
      )}
    </div>
  );
}
