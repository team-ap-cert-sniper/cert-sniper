import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getPassStoriesForAdmin, getReports, reReviewPassStory, reviewReport } from '@/api/adminApi';
import AlertModal from '@/components/common/AlertModal';
import EmptyState from '@/components/common/EmptyState';
import FieldError from '@/components/common/FieldError';
import Loading from '@/components/common/Loading';
import Pagination from '@/components/common/Pagination';
import { REPORT_DESCRIPTIONS, REPORT_LABELS } from '@/components/passstory/labels';
import { ADMIN_PAGE_SIZE, errorMessage, formatDateTime, parsePage } from '@/pages/Admin/adminShared';
import StoryDetail from '@/pages/Admin/components/StoryDetail';

const REASON_MAX = 500;

// 신고 처리 상태 (관리자 화면 문구)
const REPORT_STATUS = {
  PENDING: '검토 대기',
  CONFIRMED: '숨김 확정',
  DISMISSED: '기각',
};

// 처리 버튼. kind: report = 신고 검토(ADMIN-05), story = 재검토(ADMIN-06)
// 흐름: 신고 → 즉시 숨김 → 관리자 숨김 확정(누적 +1, 작성자 수정 가능) 또는 기각
//      → 작성자 수정(재검토 대기) → 숨김 기각(공개, 누적 −1) 또는 숨김 유지(다시 수정 가능)
const ACTIONS = {
  report: {
    CONFIRM_HIDE: {
      label: '숨김 확정',
      reasonRequired: true,
      notice: '작성자의 누적 숨김 횟수가 1 늘어나고, 작성자가 글을 고쳐 재검토를 요청할 수 있습니다.',
    },
    DISMISS: { label: '기각', reasonRequired: false, notice: '신고를 기각하고 글을 다시 공개합니다.' },
  },
  story: {
    UNHIDE: { label: '숨김 기각', reasonRequired: false, notice: '고친 글을 다시 공개합니다.' },
    CONFIRM_HIDE: {
      label: '숨김 유지',
      reasonRequired: true,
      notice: '글을 다시 숨김 확정 상태로 돌립니다. 작성자는 또 고칠 수 있고, 누적 숨김은 바뀌지 않습니다.',
    },
  },
};

// ADMIN-05 신고 검토 · ADMIN-06 재검토. /admin/reports?status=&page=
// 목록에서 글을 누르면 같은 화면에서 상세(본문 전체)를 보고 처리
export default function AdminReportPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? 'PENDING';
  const page = parsePage(params.get('page'));
  const [selected, setSelected] = useState(null); // { kind: 'report', report } | { kind: 'story', storyId }
  const [target, setTarget] = useState(null); // { kind, id, action, title }
  const [reloadKey, setReloadKey] = useState(0);
  const [message, setMessage] = useState('');

  const done = (text) => {
    setTarget(null);
    setSelected(null);
    setMessage(text);
    setReloadKey((k) => k + 1);
  };

  const modals = (
    <>
      {target && (
        <ActionForm
          target={target}
          onCancel={() => setTarget(null)}
          onDone={() => done(`${target.title}: ${ACTIONS[target.kind][target.action].label} 처리했습니다.`)}
        />
      )}
      {message && <AlertModal message={message} onClose={() => setMessage('')} />}
    </>
  );

  if (selected) {
    return (
      <section>
        <h1>신고 관리</h1>
        <ReviewDetail selected={selected} onBack={() => setSelected(null)} onAction={setTarget} />
        {modals}
      </section>
    );
  }

  return (
    <section>
      <h1>신고 관리</h1>

      <h2>신고 목록</h2>
      <div role="tablist" aria-label="신고 상태">
        {[
          ['PENDING', '검토 대기'],
          ['CONFIRMED', '숨김 확정'],
          ['DISMISSED', '기각'],
          ['', '전체'],
        ].map(([value, label]) => (
          <button
            key={label}
            type="button"
            role="tab"
            className="btn"
            aria-selected={status === value}
            onClick={() => setParams({ status: value })}
          >
            {label}
          </button>
        ))}
      </div>
      <ReportList
        key={`r${reloadKey}`}
        status={status}
        page={page}
        onPage={(p) => setParams({ status, page: String(p) })}
        onOpen={(report) => setSelected({ kind: 'report', report })}
      />

      <h2>재검토 대기 글</h2>
      <p>숨김 확정된 글을 작성자가 고친 뒤 다시 검토를 요청한 글입니다.</p>
      <ReReviewList key={`s${reloadKey}`} onOpen={(storyId) => setSelected({ kind: 'story', storyId })} />

      {modals}
    </section>
  );
}

function ReportList({ status, page, onPage, onOpen }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    getReports({ status: status || undefined, page, size: ADMIN_PAGE_SIZE })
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
  }, [status, page]);

  if (error) return <p role="alert">{error}</p>;
  if (!data) return <Loading />;
  if (data.items.length === 0) return <EmptyState message="해당하는 신고가 없습니다." />;

  return (
    <div>
      <p>
        총 {data.total}건 {status === 'PENDING' && '(먼저 들어온 신고부터)'}
      </p>
      <table>
        <thead>
          <tr>
            <th>신고 ID</th>
            <th>글</th>
            <th>신고 사유</th>
            <th>신고자 ID</th>
            <th>상태</th>
            <th>신고 일시</th>
          </tr>
        </thead>
        <tbody>
          {data.items.map((r) => (
            <tr key={r.report_id}>
              <td>{r.report_id}</td>
              <td>
                <button type="button" className="btn--link" onClick={() => onOpen(r)}>
                  글 {r.story_id}번{r.jmfldnm && ` (${r.jmfldnm})`}
                </button>
              </td>
              <td>{REPORT_LABELS[r.report_type] ?? r.report_type}</td>
              <td>{r.reporter_id}</td>
              <td>{REPORT_STATUS[r.status] ?? r.status}</td>
              <td>{formatDateTime(r.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination page={data.page} total={data.total} size={data.size} onChange={onPage} />
    </div>
  );
}

function ReReviewList({ onOpen }) {
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    getPassStoriesForAdmin({ status: 'REVIEW_PENDING', page, size: ADMIN_PAGE_SIZE })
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
  }, [page]);

  if (error) return <p role="alert">{error}</p>;
  if (!data) return <Loading />;
  if (data.items.length === 0) return <EmptyState message="재검토를 기다리는 글이 없습니다." />;

  return (
    <div>
      <table>
        <thead>
          <tr>
            <th>글 ID</th>
            <th>자격증</th>
            <th>작성자</th>
            <th>미리보기</th>
            <th>작성일시</th>
          </tr>
        </thead>
        <tbody>
          {data.items.map((s) => (
            <tr key={s.id}>
              <td>
                <button type="button" className="btn--link" onClick={() => onOpen(s.id)}>
                  글 {s.id}번
                </button>
              </td>
              <td>{s.jmfldnm}</td>
              <td>{s.nickname}</td>
              <td>{s.body_preview}</td>
              <td>{formatDateTime(s.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination page={data.page} total={data.total} size={data.size} onChange={setPage} />
    </div>
  );
}

// 신고 또는 재검토 대상 글 상세 + 처리 버튼 (대기 신고, 재검토 대기 글일 때만)
function ReviewDetail({ selected, onBack, onAction }) {
  const kind = selected.kind;
  const report = kind === 'report' ? selected.report : null;
  const storyId = report ? report.story_id : selected.storyId;

  const header = report && (
    <>
      <h2>신고 {report.report_id}번</h2>
      <dl>
        <dt>신고 사유</dt>
        <dd>
          {REPORT_LABELS[report.report_type] ?? report.report_type}
          {REPORT_DESCRIPTIONS[report.report_type] && ` (${REPORT_DESCRIPTIONS[report.report_type]})`}
        </dd>
        <dt>신고자 ID</dt>
        <dd>{report.reporter_id}</dd>
        <dt>신고 일시</dt>
        <dd>{formatDateTime(report.created_at)}</dd>
        <dt>처리 상태</dt>
        <dd>{REPORT_STATUS[report.status] ?? report.status}</dd>
      </dl>
    </>
  );

  const footer = (story) => {
    const actionable = report ? report.status === 'PENDING' : story.status === 'REVIEW_PENDING';
    const title = report ? `신고 ${report.report_id}번` : `글 ${story.id}번`;
    const targetId = report ? report.report_id : story.id;
    return (
      <>
        {kind === 'story' && <p>※ 고치기 전 내용과 나란히 비교하는 기능은 이력 조회 방법이 생기면 추가합니다.</p>}
        {actionable && story.status === 'DELETED' && <p>처리해도 글은 삭제 상태로 남습니다.</p>}
        {actionable && (
          <div>
            {Object.entries(ACTIONS[kind]).map(([action, { label }]) => (
              <button
                key={action}
                type="button"
                className="btn"
                onClick={() => onAction({ kind, id: targetId, action, title })}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </>
    );
  };

  return <StoryDetail storyId={storyId} onBack={onBack} header={header} footer={footer} />;
}

// 처리 확인 + 사유(관리자 메모) 입력. 숨김 확정·숨김 유지는 사유 필수
function ActionForm({ target, onCancel, onDone }) {
  const action = ACTIONS[target.kind][target.action];
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (action.reasonRequired && !reason.trim()) {
      setError('사유를 입력해 주세요.');
      return;
    }
    setSubmitting(true);
    setError('');
    const request = { action: target.action, reason_text: reason.trim() || null };
    try {
      if (target.kind === 'report') await reviewReport(target.id, request);
      else await reReviewPassStory(target.id, request);
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="report-action-title">
      <form className="modal" onSubmit={submit} noValidate>
        <p id="report-action-title">
          {target.title}을(를) <strong>{action.label}</strong> 처리합니다. {action.notice}
        </p>
        <label htmlFor="report-action-reason">사유{action.reasonRequired ? ' (필수)' : ' (선택)'}</label>
        <textarea
          id="report-action-reason"
          value={reason}
          maxLength={REASON_MAX}
          rows={4}
          onChange={(e) => setReason(e.target.value)}
        />
        <FieldError message={error} />
        <div className="modal__actions">
          <button type="button" className="btn" onClick={onCancel}>
            취소
          </button>
          <button type="submit" className="btn btn--primary" disabled={submitting}>
            {action.label}
          </button>
        </div>
      </form>
    </div>
  );
}
