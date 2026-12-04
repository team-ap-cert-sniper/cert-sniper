import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDashboard, getInquiriesForAdmin, getReports } from '@/api/adminApi';
import { REPORT_LABELS } from '@/components/passstory/labels';
import { InquiryStatusPill } from '@/pages/Admin/AdminInquiryPage';
import { ReportStatusPill } from '@/pages/Admin/AdminReportPage';
import { errorMessage } from '@/pages/Admin/adminShared';
import { DashboardSkeleton } from '@/pages/Admin/components/AdminSkeleton';
import { inquiryTypeShortLabel } from '@/pages/Support/supportShared';
import certIcon from './assets/stat-cert.svg';
import noticeIcon from './assets/stat-notice.svg';
import usersIcon from './assets/stat-users.svg';

// ADMIN-10 대시보드. 최근 신고·문의는 목록 API를 최신순 3건만 조회 (상태 조건 없으면 최신순)
const RECENT_SIZE = 3;

// 처리할 일: 0이면 "모두 처리함", 1 이상이면 "확인 필요"와 처리 버튼
const TODO_CARDS = [
  {
    key: 'unanswered_inquiry_count',
    label: '미답변 문의',
    listTo: '/admin/inquiries',
    listLabel: '문의 관리',
    actionTo: '/admin/inquiries?status=WAITING',
    actionLabel: '문의 답변하기',
  },
  {
    key: 'pending_report_count',
    label: '미처리 신고',
    listTo: '/admin/reports?status=',
    listLabel: '신고 관리',
    actionTo: '/admin/reports?status=PENDING',
    actionLabel: '신고 처리하기',
  },
];

const SERVICE_CARDS = [
  { key: 'user_count', label: '전체 회원', unit: '명', icon: usersIcon, to: '/admin/users' },
  { key: 'notice_count', label: '공지사항', unit: '건', icon: noticeIcon, to: '/admin/notices' },
  { key: 'qualification_count', label: '등록 자격증', unit: '개', icon: certIcon },
];

const pad = (n) => String(n).padStart(2, '0');
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

// 2026.12.01 (화)
const todayLabel = (d = new Date()) =>
  `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} (${WEEKDAYS[d.getDay()]})`;

// 12.01 14:20
const shortDateTime = (value) => {
  const d = new Date(value);
  return `${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    Promise.all([getDashboard(), getReports({ size: RECENT_SIZE }), getInquiriesForAdmin({ size: RECENT_SIZE })])
      .then(([counts, reports, inquiries]) => {
        if (!ignore) setData({ counts, reports: reports.items, inquiries: inquiries.items });
      })
      .catch((e) => {
        if (!ignore) setError(errorMessage(e));
      });
    return () => {
      ignore = true;
    };
  }, []);

  return (
    <section className="admin-page">
      <div className="admin-head">
        <div>
          <h1 className="admin-head__title">관리자 대시보드</h1>
          <p className="admin-head__desc">처리할 문의·신고와 서비스 현황을 한눈에 확인합니다.</p>
        </div>
        <span className="admin-dash__today">{todayLabel()}</span>
      </div>
      {error && (
        <p role="alert" className="admin-error admin-card">
          {error}
        </p>
      )}
      {!error && !data && <DashboardSkeleton />}
      {data && (
        <>
          <div className="admin-section">
            <h2 className="admin-section-title">처리할 일</h2>
            <ul className="admin-dash__todos">
              {TODO_CARDS.map((card) => (
                <TodoCard key={card.key} card={card} count={data.counts[card.key]} />
              ))}
            </ul>
          </div>

          <div className="admin-section">
            <h2 className="admin-section-title">서비스 현황</h2>
            <ul className="admin-dash__services">
              {SERVICE_CARDS.map((card) => (
                <ServiceCard key={card.key} card={card} value={data.counts[card.key]} />
              ))}
            </ul>
          </div>

          <div className="admin-dash__recents">
            <RecentCard title="최근 신고" to="/admin/reports?status=" empty="접수된 신고가 없습니다.">
              {data.reports.map((r) => (
                <li key={r.report_id} className="admin-dash__recent-item">
                  <div className="admin-dash__recent-text">
                    <span className="admin-dash__recent-title">
                      {r.jmfldnm ? `${r.jmfldnm} 글 신고` : '저격왕 글 신고'}
                    </span>
                    <span className="admin-dash__recent-meta">
                      {REPORT_LABELS[r.report_type] ?? r.report_type} · {shortDateTime(r.created_at)}
                    </span>
                  </div>
                  <ReportStatusPill status={r.status} />
                </li>
              ))}
            </RecentCard>
            <RecentCard title="최근 1:1 문의" to="/admin/inquiries" empty="접수된 문의가 없습니다.">
              {data.inquiries.map((q) => (
                <li key={q.id} className="admin-dash__recent-item">
                  <div className="admin-dash__recent-text">
                    <span className="admin-dash__recent-title">{q.title}</span>
                    <span className="admin-dash__recent-meta">
                      {inquiryTypeShortLabel(q.inquiry_type)} · {shortDateTime(q.created_at)}
                    </span>
                  </div>
                  <InquiryStatusPill status={q.status} />
                </li>
              ))}
            </RecentCard>
          </div>
        </>
      )}
    </section>
  );
}

function TodoCard({ card, count }) {
  const alert = count > 0;
  return (
    <li className={`admin-card admin-dash__todo${alert ? ' admin-dash__todo--alert' : ''}`}>
      <div className="admin-dash__todo-head">
        <span className="admin-stat__label">{card.label}</span>
        <span className={`admin-pill ${alert ? 'admin-pill--waiting' : 'admin-pill--ok'}`}>
          {alert ? '확인 필요' : '모두 처리함'}
        </span>
      </div>
      <span className={`admin-stat__value${alert ? ' admin-dash__value--alert' : ''}`}>
        {count.toLocaleString()}
        <span className="admin-stat__unit">건</span>
      </span>
      <div className="admin-dash__todo-foot">
        {alert ? (
          <Link to={card.actionTo} className="admin-btn admin-btn--primary">
            {card.actionLabel}
          </Link>
        ) : (
          <Link to={card.listTo} className="admin-stat__link">
            {card.listLabel} →
          </Link>
        )}
      </div>
    </li>
  );
}

function ServiceCard({ card, value }) {
  const body = (
    <>
      <img src={card.icon} alt="" className="admin-dash__icon" />
      <span className="admin-dash__service-text">
        <span className="admin-stat__label">{card.label}</span>
        <span className="admin-dash__service-value">
          {value.toLocaleString()}
          <span className="admin-stat__unit">{card.unit}</span>
        </span>
      </span>
    </>
  );
  return (
    <li className="admin-card">
      {card.to ? (
        <Link to={card.to} className="admin-dash__service admin-dash__service--link">
          {body}
        </Link>
      ) : (
        <div className="admin-dash__service">{body}</div>
      )}
    </li>
  );
}

function RecentCard({ title, to, empty, children }) {
  const hasItems = children.length > 0;
  return (
    <div className="admin-card admin-dash__recent">
      <div className="admin-dash__recent-head">
        <h2 className="admin-dash__recent-heading">{title}</h2>
        <Link to={to} className="admin-dash__more">
          전체 보기
        </Link>
      </div>
      {hasItems ? (
        <ul className="admin-dash__recent-list">{children}</ul>
      ) : (
        <p className="admin-dash__empty">{empty}</p>
      )}
    </div>
  );
}
