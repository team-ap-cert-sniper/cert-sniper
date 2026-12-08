import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyReports } from '@/api/reportApi';
import EmptyState from '@/components/common/EmptyState';
import Pagination from '@/components/common/Pagination';
import { REPORT_LABELS, REPORT_STATUS_LABELS } from '@/components/passstory/labels';
import { errorMessage } from '@/components/passstory/utils';
import { CardListSkeleton } from '@/pages/MyPage/components/MyPageSkeleton';
import { formatDate } from '@/utils/date';

const PAGE_SIZE = 5;

// 처리 상태별로 따로 불러 각자 페이지를 넘김. total은 상위로 알림 (숨김 확정 횟수 표시용)
function ReportSection({ title, status, emptyMessage, onTotal }) {
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getMyReports({ status, page, size: PAGE_SIZE })
      .then((result) => {
        setData(result);
        onTotal?.(result.total);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [status, page, onTotal]);

  return (
    <div className="mypage-block">
      <h3 className="mypage-section">
        {title} {data && <span className="ps-chip">{data.total}건</span>}
      </h3>
      {error && <p className="field-error">{error}</p>}
      {!data && !error && <CardListSkeleton count={2} />}
      {data?.items.length === 0 && <EmptyState message={emptyMessage} />}
      {data?.items.length > 0 && (
        <>
          <ul className="mypage-list report-list">
            {data.items.map((r, i) => (
              <li key={`${r.story_id}-${r.created_at}-${i}`} className={`report-card report-card--${r.status}`}>
                <p className="report-card__head">
                  <span className="ps-chip ps-chip--danger">{REPORT_STATUS_LABELS[r.status]}</span>
                  <span className="mypage-muted">신고 접수일: {formatDate(r.created_at)}</span>
                </p>
                <div className="report-card__panel">
                  <Link to={`/pass-stories/${r.story_id}`} className="ps-chip">
                    {r.jmfldnm} ›
                  </Link>
                  <p className="report-card__reason">! 신고 사유: {REPORT_LABELS[r.report_type]}</p>
                </div>
              </li>
            ))}
          </ul>
          <Pagination page={data.page} total={data.total} size={data.size} onChange={setPage} />
        </>
      )}
    </div>
  );
}

export default function MyReportTab() {
  const [confirmed, setConfirmed] = useState(null);

  return (
    <section className="mypage-card">
      {/* 제재 기준이 되는 숨김 확정 횟수만 표시 (검토 중·기각은 세지 않음) */}
      <h2 className="mypage-title">
        신고내역 {confirmed != null && <span className="ps-chip ps-chip--danger">숨김 확정 {confirmed}회</span>}
      </h2>
      <div className="mypage-notice">
        <strong>접수된 신고 및 제재 내역 안내</strong>
        <p>
          신고된 글은 관리자 검토 전까지 숨김 처리됩니다. 관리자가 숨김을 확정하면 횟수가 1회 늘고, 기각하면 숨김이
          해제되며 횟수는 늘지 않습니다. 숨김 확정이 누적 3회면 3일, 4회면 7일, 5회부터 30일 동안 이용이 정지됩니다.
        </p>
      </div>
      <ReportSection
        title="관리자 검토 후 숨김 확정"
        status="CONFIRMED"
        emptyMessage="숨김 확정된 글이 없습니다."
        onTotal={setConfirmed}
      />
      <ReportSection title="관리자 검토 중 (숨김)" status="PENDING" emptyMessage="검토 중인 신고가 없습니다." />
    </section>
  );
}
