import axios from 'axios';
import { authStore } from '@/store/authStore';

const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 70000,
});

client.interceptors.request.use((config) => {
  const { accessToken } = authStore.getState();
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

const SUSPENDED_NOW = {
  title: '운영정책 위반으로 계정이 정지되었습니다',
  message:
    '부적절한 게시글 작성 또는 신고 누적으로 이용이 제한되었습니다. 보안을 위해 자동 로그아웃되며, 정지 해제는 고객센터를 통해 확인 가능합니다.',
};

let refreshing = null;

async function refreshToken() {
  const { refreshToken: token } = authStore.getState();
  if (!token) throw new Error('no refresh token');
  const { data } = await axios.post(`${client.defaults.baseURL}/auth/token-refresh`, { refresh_token: token });
  authStore.login(data);
}

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { response, config } = error;
    const code = response?.data?.code;

    if (response?.status === 401 && code === 'INVALID_TOKEN' && !config._retry) {
      config._retry = true;
      try {
        refreshing = refreshing || refreshToken();
        await refreshing;
        return client(config);
      } catch {
        authStore.logout();
      } finally {
        refreshing = null;
      }
    }
    // 로그인 중 정지됨(신고 누적 자동 정지 등): 정지 안내 후 자동 로그아웃. 로그인 화면의 정지 안내는 LoginPage가 띄움
    if (code === 'ACCOUNT_SUSPENDED' && config.url !== '/auth/login') {
      authStore.openSuspended(SUSPENDED_NOW);
    }
    // 로그인 화면의 아이디·비밀번호 불일치(LOGIN_FAILED)는 로그인 필요 팝업 대상이 아님
    if (response?.status === 401 && code !== 'LOGIN_FAILED') {
      authStore.openLoginRequired();
    }
    return Promise.reject(error);
  },
);

export default client;
