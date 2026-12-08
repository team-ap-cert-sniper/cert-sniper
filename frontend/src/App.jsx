import { Outlet, useNavigate } from 'react-router-dom';
import ClickBurst from '@/components/common/ClickBurst';
import Footer from '@/components/common/Footer';
import Header from '@/components/common/Header';
import HoverCursor from '@/components/common/HoverCursor';
import LoginRequiredModal from '@/components/common/LoginRequiredModal';
import ScrollProgressBar from '@/components/common/ScrollProgressBar';
import SuspendedModal from '@/components/common/SuspendedModal';
import useAuth from '@/hooks/useAuth';
import useScrollToTop from '@/hooks/useScrollToTop';
import { authStore } from '@/store/authStore';
import '@/styles/cursor.css';

export default function App() {
  const navigate = useNavigate();
  const { loginRequired, suspended } = useAuth();
  useScrollToTop();

  const goLogin = () => {
    authStore.closeLoginRequired();
    navigate('/login');
  };

  const goHome = () => {
    authStore.closeSuspended();
    navigate('/');
  };

  return (
    <>
      {/* 마우스 효과: 클릭 시 삼각형, 링크·버튼 위 동그라미 */}
      <ClickBurst />
      <HoverCursor />
      <Header />
      <ScrollProgressBar />
      <main className="container">
        <Outlet />
      </main>
      <Footer />
      {loginRequired && <LoginRequiredModal onConfirm={goLogin} onCancel={authStore.closeLoginRequired} />}
      {suspended && <SuspendedModal {...suspended} onHome={goHome} onClose={authStore.closeSuspended} />}
    </>
  );
}
