import { useNavigate } from 'react-router-dom';
import { logout } from '@/api/authApi';
import { INTRO_PLAYED_KEY } from '@/constants/storage';
import { authStore } from '@/store/authStore';

// 로그아웃 후 메인으로 이동.
// 로그인 필요 페이지에서 로그인 정보를 먼저 지우면 그 페이지의 로그인 필요 팝업이 로그아웃 팝업과 겹쳐 뜨므로,
// 메인으로 옮긴 뒤 지움 (메인 인트로가 다시 재생되도록 재생 기록은 옮기기 전에 지움)
export default function useLogout() {
  const navigate = useNavigate();

  return async () => {
    const { refreshToken } = authStore.getState();
    try {
      if (refreshToken) await logout({ refresh_token: refreshToken });
    } finally {
      try {
        sessionStorage.removeItem(INTRO_PLAYED_KEY);
      } catch {
        // 저장소를 쓸 수 없으면 넘어감
      }
      await navigate('/');
      authStore.logout();
    }
  };
}
