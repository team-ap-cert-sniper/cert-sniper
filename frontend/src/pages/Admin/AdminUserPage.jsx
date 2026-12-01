import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { correctUser, getUser, getUsers, suspendUser, unsuspendUser } from '@/api/adminApi';
import AlertModal from '@/components/common/AlertModal';
import ConfirmModal from '@/components/common/ConfirmModal';
import EmptyState from '@/components/common/EmptyState';
import FieldError from '@/components/common/FieldError';
import Loading from '@/components/common/Loading';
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
} from '@/pages/Admin/adminShared';
import { formatDate } from '@/utils/date';

// ADMIN-02 회원 관리 · ADMIN-07 정지/해제. /admin/users?keyword=&status=&page=&id=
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
    <section>
      <h1>회원 관리</h1>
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
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(k.trim(), s);
      }}
    >
      <label htmlFor="user-keyword">검색어</label>
      <input id="user-keyword" value={k} onChange={(e) => setK(e.target.value)} placeholder="이메일·이름·닉네임" />
      <label htmlFor="user-status">상태</label>
      <select id="user-status" value={s} onChange={(e) => setS(e.target.value)}>
        <option value="">전체</option>
        {Object.entries(USER_STATUS_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <button type="submit" className="btn">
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

  if (error) return <p role="alert">{error}</p>;
  if (!data) return <Loading />;
  if (data.items.length === 0) return <EmptyState message="조건에 맞는 회원이 없습니다." />;

  return (
    <div>
      <p>총 {data.total}명</p>
      <table>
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
              <td>{u.id}</td>
              <td>
                <button type="button" className="btn--link" onClick={() => onSelect(u.id)}>
                  {u.email}
                </button>
              </td>
              <td>{u.name}</td>
              <td>{u.nickname}</td>
              <td>{USER_STATUS_LABELS[u.status] ?? u.status}</td>
              <td>{u.confirmed_hidden_count}</td>
              <td>{formatDate(u.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination page={data.page} total={data.total} size={data.size} onChange={onPage} />
    </div>
  );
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
    <div>
      <button type="button" className="btn" onClick={onBack}>
        목록으로
      </button>
      {error && <p role="alert">{error}</p>}
      {!error && !user && <Loading />}
      {user && (
        <>
          <h2>
            {user.nickname} ({user.email})
          </h2>
          <dl>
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
          <p>
            <Link to={`/admin/pass-stories?nickname=${encodeURIComponent(user.nickname)}`}>작성 글 보기</Link>{' '}
            <Link to={`/admin/inquiries?user_id=${user.id}`}>1:1 문의 보기</Link>
          </p>

          {user.status !== 'WITHDRAWN' && (
            <>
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
            </>
          )}
        </>
      )}
      {message && <AlertModal message={message} onClose={() => setMessage('')} />}
    </div>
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
    <form onSubmit={submit} noValidate>
      <h3>정보 정정</h3>
      <label htmlFor="correct-name">이름</label>
      <input id="correct-name" name="name" value={form.name} maxLength={4} onChange={change} />
      <FieldError message={errors.name} />
      <label htmlFor="correct-nickname">닉네임</label>
      <input id="correct-nickname" name="nickname" value={form.nickname} maxLength={10} onChange={change} />
      <FieldError message={errors.nickname} />
      <label htmlFor="correct-grade">학년</label>
      <select id="correct-grade" name="grade" value={form.grade} onChange={change}>
        <option value="">없음</option>
        {GRADES.map((g) => (
          <option key={g.value} value={g.value}>
            {g.label}
          </option>
        ))}
      </select>
      <label htmlFor="correct-reason">정정 사유 (필수)</label>
      <textarea id="correct-reason" name="reason" value={form.reason} maxLength={500} onChange={change} />
      <FieldError message={errors.reason} />
      {submitError && <p role="alert">{submitError}</p>}
      <button type="submit" className="btn btn--primary" disabled={submitting}>
        정정 저장
      </button>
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
    <form onSubmit={open} noValidate>
      <h3>계정 정지</h3>
      <p>
        누적 숨김 {user.confirmed_hidden_count}회.{' '}
        {suggested
          ? `제재 기준상 ${suggested}일 정지 대상입니다.`
          : '제재 기준(누적 숨김 3회 이상)에 해당하지 않습니다.'}
      </p>
      <label htmlFor="suspend-period">기간</label>
      <select id="suspend-period" value={period} onChange={(e) => setPeriod(e.target.value)}>
        <option value="3">3일</option>
        <option value="7">7일</option>
        <option value="30">30일</option>
        <option value="custom">직접 선택</option>
      </select>
      {period === 'custom' && (
        <input
          type="date"
          aria-label="정지 종료일"
          value={customDate}
          onChange={(e) => setCustomDate(e.target.value)}
        />
      )}
      <label htmlFor="suspend-reason">정지 사유 (필수)</label>
      <textarea id="suspend-reason" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="btn btn--primary" disabled={submitting}>
        정지
      </button>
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
    <div>
      <button type="button" className="btn" onClick={() => setConfirming(true)}>
        정지 해제
      </button>
      {error && <p role="alert">{error}</p>}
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
