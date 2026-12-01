import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDashboard } from '@/api/adminApi';
import Loading from '@/components/common/Loading';
import { errorMessage } from '@/pages/Admin/adminShared';

// ADMIN-10 대시보드: 건수 5개. 등록 자격증은 숫자만 표시
const CARDS = [
  { key: 'notice_count', label: '공지사항', to: '/admin/notices' },
  { key: 'unanswered_inquiry_count', label: '미답변 문의', to: '/admin/inquiries?status=WAITING' },
  { key: 'pending_report_count', label: '미처리 신고', to: '/admin/reports?status=PENDING' },
  { key: 'user_count', label: '전체 회원', to: '/admin/users' },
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
    <section>
      <h1>관리자 대시보드</h1>
      {error && <p role="alert">{error}</p>}
      {!error && !data && <Loading />}
      {data && (
        <ul>
          {CARDS.map((card) => (
            <li key={card.key}>
              <strong>{card.label}</strong> {data[card.key].toLocaleString()}
              {card.unit ?? '건'} {card.to && <Link to={card.to}>바로가기</Link>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
