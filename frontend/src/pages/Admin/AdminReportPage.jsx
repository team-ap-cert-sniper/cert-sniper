import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getPassStoriesForAdmin, getReports, reReviewPassStory, reviewReport } from '@/api/adminApi';
import AlertModal from '@/components/common/AlertModal';
import EmptyState from '@/components/common/EmptyState';
import FieldError from '@/components/common/FieldError';
import Pagination from '@/components/common/Pagination';
import { REPORT_DESCRIPTIONS, REPORT_LABELS } from '@/components/passstory/labels';
import { ADMIN_PAGE_SIZE, errorMessage, formatDateTime, parsePage, SKELETON_COL } from '@/pages/Admin/adminShared';
import StoryDetail from '@/pages/Admin/components/StoryDetail';
import { AdminTableSkeleton } from '@/pages/Admin/components/AdminSkeleton';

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
// 불러오는 동안 표 자리 (머리줄은 아래 목록 표와 같게)
const REPORT_COLUMNS = [
  SKELETON_COL.id('신고 ID'),
  SKELETON_COL.text('글', 160),
  SKELETON_COL.text('신고 사유', 80),
  SKELETON_COL.id('신고자 ID'),
  SKELETON_COL.pill('상태', 64),
  SKELETON_COL.date('신고 일시'),
];

const RE_REVIEW_COLUMNS = [
  SKELETON_COL.text('글 ID', 48),
  SKELETON_COL.text('자격증', 140),
  SKELETON_COL.text('작성자', 64),
  SKELETON_COL.preview(),
  SKELETON_COL.date('작성일시'),
];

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

  const head = (
    <div className="admin-head">
      <div>
        <h1 className="admin-head__title">신고 관리</h1>
        <p className="admin-head__desc">신고된 글 내용을 보고 숨김 확정·기각하고, 작성자가 고친 글을 재검토합니다.</p>
      </div>
    </div>
  );

  if (selected) {
    return (
      <section className="admin-page">
        {head}
        <ReviewDetail selected={selected} onBack={() => setSelected(null)} onAction={setTarget} />
        {modals}
      </section>
    );
  }

  return (
    <section className="admin-page">
      {head}

      <div className="admin-section">
        <h2 className="admin-section-title">신고 목록</h2>
        <div className="admin-tabs" role="tablist" aria-label="신고 상태">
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
              className="admin-tab"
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
      </div>

      <div className="admin-section">
        <h2 className="admin-section-title">재검토 대기 글</h2>
        <p className="admin-desc">숨김 확정된 글을 작성자가 고친 뒤 다시 검토를 요청한 글입니다.</p>
        <ReReviewList key={`s${reloadKey}`} onOpen={(storyId) => setSelected({ kind: 'story', storyId })} />
      </div>

      {modals}
    </section>
  );
}

// 신고 처리 상태: 검토 대기(빨강) · 숨김 확정(자주) · 기각(회색)
const REPORT_PILL = { PENDING: 'admin-pill--waiting', CONFIRMED: 'admin-pill--done' };

export function ReportStatusPill({ status }) {
  return <span className={`admin-pill ${REPORT_PILL[status] ?? ''}`}>{REPORT_STATUS[status] ?? status}</span>;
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

  if (error)
    return (
      <p role="alert" className="admin-card admin-error">
        {error}
      </p>
    );
  if (!data) return <AdminTableSkeleton columns={REPORT_COLUMNS} />;

  return (
    <div className="admin-card admin-card--clip">
      <div className="admin-list-head">
        <span>
          총 <strong>{data.total}</strong>건
        </span>
        {status === 'PENDING' && <span>먼저 들어온 신고부터</span>}
      </div>
      {data.items.length === 0 ? (
        <EmptyState message="해당하는 신고가 없습니다." />
      ) : (
        <>
          <div className="admin-table-wrap">
            <table className="admin-table">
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
                    <td className="admin-table__num">{r.report_id}</td>
                    <td>
                      <button type="button" className="admin-link" onClick={() => onOpen(r)}>
                        글 {r.story_id}번
                      </button>
                      {r.jmfldnm && <span className="admin-table__sub"> · {r.jmfldnm}</span>}
                    </td>
                    <td className="admin-table__nowrap">{REPORT_LABELS[r.report_type] ?? r.report_type}</td>
                    <td className="admin-table__num">{r.reporter_id}</td>
                    <td>
                      <ReportStatusPill status={r.status} />
                    </td>
                    <td className="admin-table__date">{formatDateTime(r.created_at)}</td>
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

  if (error)
    return (
      <p role="alert" className="admin-card admin-error">
        {error}
      </p>
    );
  if (!data) return <AdminTableSkeleton head={false} columns={RE_REVIEW_COLUMNS} />;

  return (
    <div className="admin-card admin-card--clip">
      {data.items.length === 0 ? (
        <EmptyState message="재검토를 기다리는 글이 없습니다." />
      ) : (
        <>
          <div className="admin-table-wrap">
            <table className="admin-table">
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
                    <td className="admin-table__nowrap">
                      <button type="button" className="admin-link" onClick={() => onOpen(s.id)}>
                        글 {s.id}번
                      </button>
                    </td>
                    <td>{s.jmfldnm}</td>
                    <td className="admin-table__nowrap">{s.nickname}</td>
                    <td className="admin-table__preview">{s.body_preview}</td>
                    <td className="admin-table__date">{formatDateTime(s.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="admin-table-foot">
            <Pagination page={data.page} total={data.total} size={data.size} onChange={setPage} />
          </div>
        </>
      )}
    </div>
  );
}

// 신고 또는 재검토 대상 글 상세 + 처리 버튼 (대기 신고, 재검토 대기 글일 때만)
function ReviewDetail({ selected, onBack, onAction }) {
  const kind = selected.kind;
  const report = kind === 'report' ? selected.report : null;
  const storyId = report ? report.story_id : selected.storyId;

  const header = report && (
    <div className="admin-card admin-detail">
      <h2 className="admin-detail__title">
        신고 {report.report_id}번
        <ReportStatusPill status={report.status} />
      </h2>
      <dl className="admin-dl">
        <dt>신고 사유</dt>
        <dd>
          <span className="admin-pill admin-pill--type">{REPORT_LABELS[report.report_type] ?? report.report_type}</span>
          {REPORT_DESCRIPTIONS[report.report_type]}
        </dd>
        <dt>신고자 ID</dt>
        <dd>{report.reporter_id}</dd>
        <dt>신고 일시</dt>
        <dd>{formatDateTime(report.created_at)}</dd>
      </dl>
    </div>
  );

  // 처리 버튼: 숨김으로 가는 쪽(숨김 확정 · 숨김 유지)은 빨강, 공개로 가는 쪽(기각 · 숨김 기각)은 기본
  const footer = (story) => {
    const actionable = report ? report.status === 'PENDING' : story.status === 'REVIEW_PENDING';
    const title = report ? `신고 ${report.report_id}번` : `글 ${story.id}번`;
    const targetId = report ? report.report_id : story.id;
    return (
      <>
        {kind === 'story' && (
          <p className="admin-note">고치기 전 내용과 나란히 비교하는 기능은 이력 조회 방법이 생기면 추가합니다.</p>
        )}
        {actionable && story.status === 'DELETED' && (
          <p className="admin-note admin-note--warn">처리해도 글은 삭제 상태로 남습니다.</p>
        )}
        {actionable && (
          <div className="admin-actions">
            {Object.entries(ACTIONS[kind]).map(([action, { label }]) => (
              <button
                key={action}
                type="button"
                className={`admin-btn${action === 'CONFIRM_HIDE' ? ' admin-btn--danger' : ' admin-btn--primary'}`}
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
          {target.title}을(를) <strong>{action.label}</strong> 처리합니다.
        </p>
        <p className="admin-note">{action.notice}</p>
        <div className="admin-field">
          <label htmlFor="report-action-reason" className="admin-field__label">
            사유{action.reasonRequired ? ' (필수)' : ' (선택)'}
            <span className="admin-field__hint">
              {reason.length}/{REASON_MAX}
            </span>
          </label>
          <textarea
            id="report-action-reason"
            className="admin-input admin-input--textarea"
            value={reason}
            maxLength={REASON_MAX}
            rows={4}
            onChange={(e) => setReason(e.target.value)}
          />
          <FieldError message={error} />
        </div>
        <div className="modal__actions">
          <button type="button" className="admin-btn" onClick={onCancel}>
            취소
          </button>
          <button
            type="submit"
            className={`admin-btn${target.action === 'CONFIRM_HIDE' ? ' admin-btn--danger' : ' admin-btn--primary'}`}
            disabled={submitting}
          >
            {action.label}
          </button>
        </div>
      </form>
    </div>
  );
}
