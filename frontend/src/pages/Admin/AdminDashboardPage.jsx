import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDashboard } from '@/api/adminApi';
import Loading from '@/components/common/Loading';
import { errorMessage } from '@/pages/Admin/adminShared';

// ADMIN-10 대시보드: 건수 5개. 등록 자격증은 숫자만 표시. alert: 0보다 크면 처리할 일이 있다는 표시
const CARDS = [
  { key: 'unanswered_inquiry_count', label: '미답변 문의', to: '/admin/inquiries?status=WAITING', alert: true },
  { key: 'pending_report_count', label: '미처리 신고', to: '/admin/reports?status=PENDING', alert: true },
  { key: 'user_count', label: '전체 회원', unit: '명', to: '/admin/users' },
  { key: 'notice_count', label: '공지사항', to: '/admin/notices' },
  { key: 'qualification_count', label: '등록 자격증', unit: '개' },
];

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    getDashboard()
      .then((result) => {
        if (!ignore) setData(result);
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
      </div>
      {error && (
        <p role="alert" className="admin-error admin-card">
          {error}
        </p>
      )}
      {!error && !data && <Loading />}
      {data && (
        <ul className="admin-stats">
          {CARDS.map((card) => {
            const value = data[card.key];
            const alert = card.alert && value > 0;
            return (
              <li key={card.key} className={`admin-card admin-stat${alert ? ' admin-stat--alert' : ''}`}>
                <span className="admin-stat__label">{card.label}</span>
                <span className="admin-stat__value">
                  {value.toLocaleString()}
                  <span className="admin-stat__unit">{card.unit ?? '건'}</span>
                </span>
                {card.to ? (
                  <Link to={card.to} className="admin-stat__link">
                    바로가기 →
                  </Link>
                ) : (
                  <span className="admin-stat__none">숫자만 표시</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
