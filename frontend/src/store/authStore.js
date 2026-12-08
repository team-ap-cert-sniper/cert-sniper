import { INTRO_PLAYED_KEY } from '@/constants/storage';

const STORAGE_KEY = 'cert-sniper-auth';

const empty = {
  accessToken: null,
  refreshToken: null,
  user: null,
  loginRequired: false,
  suspended: null,
  remember: false,
};

/*
 * 로그인 정보 저장 위치 (로그인 화면의 "로그인 상태 유지")
 * - 체크함   → localStorage: 브라우저를 닫았다 열어도 로그인 유지
 * - 체크 안 함 → sessionStorage: 같은 탭에서는 새로고침해도 유지, 탭·브라우저를 닫으면 로그아웃
 */
function storageOf(remember) {
  return remember ? localStorage : sessionStorage;
}

function load() {
  try {
    const remembered = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (remembered) return { ...empty, ...remembered, loginRequired: false, remember: true };
    const session = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    if (session) return { ...empty, ...session, loginRequired: false, remember: false };
    return empty;
  } catch {
    return empty;
  }
}

let state = load();
const listeners = new Set();

function setState(next) {
  state = { ...state, ...next };
  const { accessToken, refreshToken, user, remember } = state;
  try {
    // 한쪽에만 남도록 두 저장소를 모두 지운 뒤, 로그인 중이면 고른 쪽에만 저장
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
    if (accessToken) storageOf(remember).setItem(STORAGE_KEY, JSON.stringify({ accessToken, refreshToken, user }));
  } catch {
    // 저장소를 쓸 수 없으면 메모리에만 유지
  }
  listeners.forEach((listener) => listener());
}

// 로그아웃될 때 지울 이번 탭의 기록 (메인 인트로를 봤다는 표시 → 로그아웃 후 메인에서 인트로가 다시 나옴)
function clearSessionRecords() {
  try {
    sessionStorage.removeItem(INTRO_PLAYED_KEY);
  } catch {
    // 저장소를 쓸 수 없으면 넘어감
  }
}

export const authStore = {
  getState: () => state,
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  /**
   * options.remember: 로그인 화면의 "로그인 상태 유지" 체크 여부.
   * 생략하면(토큰 재발급 등) 지금 쓰는 저장 위치를 그대로 유지한다.
   */
  login(data, options = {}) {
    setState({
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      user: { userId: data.user_id, nickname: data.nickname, role: data.role },
      remember: options.remember ?? state.remember,
    });
  },
  /** 로그아웃 · 회원 탈퇴 · 토큰 만료가 모두 여기를 거침 */
  logout() {
    clearSessionRecords();
    setState({ accessToken: null, refreshToken: null, user: null, remember: false });
  },
  openLoginRequired() {
    setState({ loginRequired: true });
  },
  closeLoginRequired() {
    setState({ loginRequired: false });
  },
  /** 정지 계정 팝업 { title, message }. 로그인 중이었으면 로그아웃까지 */
  openSuspended(suspended) {
    clearSessionRecords();
    setState({ accessToken: null, refreshToken: null, user: null, remember: false, loginRequired: false, suspended });
  },
  closeSuspended() {
    setState({ suspended: null });
  },
};
