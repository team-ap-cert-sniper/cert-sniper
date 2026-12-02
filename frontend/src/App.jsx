import { Outlet, useNavigate } from 'react-router-dom';
import Footer from '@/components/common/Footer';
import Header from '@/components/common/Header';
import HoverCursor from '@/components/common/HoverCursor';
import LoginRequiredModal from '@/components/common/LoginRequiredModal';
import ScrollProgressBar from '@/components/common/ScrollProgressBar';
import ClickBurst from '@/components/common/ClickBurst';
import useAuth from '@/hooks/useAuth';
import useScrollToTop from '@/hooks/useScrollToTop';
import { authStore } from '@/store/authStore';
import '@/styles/cursor.css';

export default function App() {
  const navigate = useNavigate();
  const { loginRequired } = useAuth();
  useScrollToTop();

  const goLogin = () => {
    authStore.closeLoginRequired();
    navigate('/login');
  };

  return (
    <>
      <Header />
      <ScrollProgressBar />
      <main className="container">
        <Outlet />
      </main>
      <Footer />
      <ClickBurst />
      <HoverCursor />
      {loginRequired && <LoginRequiredModal onConfirm={goLogin} onCancel={authStore.closeLoginRequired} />}
    </>
  );
}
