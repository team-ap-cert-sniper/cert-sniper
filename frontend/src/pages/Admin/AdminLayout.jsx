import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import ClickBurst from '@/components/common/ClickBurst';
import HoverCursor from '@/components/common/HoverCursor';
import LogoutModal from '@/components/common/LogoutModal';
import { logout } from '@/api/authApi';
import { authStore } from '@/store/authStore';
import '@/styles/admin.css';
import '@/styles/cursor.css';

// end: 대시보드(/admin)는 하위 주소에서 선택 표시가 겹치지 않게 정확히 같을 때만
const MENUS = [
  { to: '/admin', label: '대시보드', end: true },
  { to: '/admin/users', label: '회원 관리' },
  { to: '/admin/notices', label: '공지사항 관리' },
  { to: '/admin/inquiries', label: '1:1 문의 관리' },
  { to: '/admin/reports', label: '신고 관리' },
  { to: '/admin/pass-stories', label: '저격왕 전체 글' },
];

export default function AdminLayout() {
  const navigate = useNavigate();
  const [confirmLogout, setConfirmLogout] = useState(false);

  const handleLogout = async () => {
    const { refreshToken } = authStore.getState();
    try {
      if (refreshToken) await logout({ refresh_token: refreshToken });
    } finally {
      authStore.logout();
      navigate('/');
    }
  };

  return (
    <div className="admin-root">
      {/* 마우스 효과 (공통 부품). 관리자 화면은 App 밖이라 여기서 따로 그림 */}
      <ClickBurst />
      <HoverCursor />
      <aside className="admin__aside">
        <div className="admin__brand">
          <span className="admin__brand-name">저격증</span>
          <span className="admin__brand-sub">관리자</span>
        </div>
        <nav className="admin__nav" aria-label="관리자 메뉴">
          {MENUS.map((menu) => (
            <NavLink key={menu.to} to={menu.to} end={menu.end} className="admin__menu-item">
              {menu.label}
            </NavLink>
          ))}
        </nav>
        <div className="admin__foot">
          <Link to="/" className="admin__foot-link">
            사이트로 이동
          </Link>
          <button type="button" className="admin__foot-link" onClick={() => setConfirmLogout(true)}>
            로그아웃
          </button>
        </div>
      </aside>
      <main className="admin__main">
        <Outlet />
      </main>
      {confirmLogout && <LogoutModal onConfirm={handleLogout} onCancel={() => setConfirmLogout(false)} />}
    </div>
  );
}
