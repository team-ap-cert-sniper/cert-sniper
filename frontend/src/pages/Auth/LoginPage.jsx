import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { login } from '@/api/authApi';
import PopupModal from '@/components/common/PopupModal';
import { authStore } from '@/store/authStore';
import { normalizeEmail } from '@/utils/authRules';
import '@/styles/auth.css';

const LOGIN_FAILED_LINES = ['아이디 또는 비밀번호가 잘못 되었습니다.', '아이디와 비밀번호를 정확히 입력해 주세요.'];

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // 로그인 상태 유지: 체크하면 브라우저를 닫아도 로그인 유지, 안 하면 탭을 닫을 때 로그아웃
  const [remember, setRemember] = useState(false);
  const [errorLines, setErrorLines] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  // 탈퇴 대기 중 로그인하면 서버가 탈퇴 신청을 철회함 → 안내 후 이동
  const [withdrawalCanceled, setWithdrawalCanceled] = useState(false);

  // 로그인 필요 팝업에서 넘어왔으면 원래 화면으로, 아니면 메인으로
  const goNext = () => navigate(location.state?.from ?? '/', { replace: true });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorLines(['이메일과 비밀번호를 입력해 주세요.']);
      return;
    }
    setSubmitting(true);
    setErrorLines([]);
    try {
      const data = await login({ email: normalizeEmail(email), password });
      authStore.login(data, { remember });
      if (data.withdrawal_canceled) setWithdrawalCanceled(true);
      else goNext();
    } catch (err) {
      const { status, data } = err.response ?? {};
      if (status === 401) setErrorLines(LOGIN_FAILED_LINES);
      // 5회 틀려서 잠시 잠김: 남은 시간은 서버 문구에 들어 있음
      else if (status === 429 && data?.message) setErrorLines(data.message.split('\n'));
      else if (data?.code === 'ACCOUNT_SUSPENDED')
        // 정지 계정: 남은 정지 시간은 서버 문구에 들어 있음
        authStore.openSuspended({ title: '계정 이용이 일시 정지되었습니다', message: data.message });
      else setErrorLines(['로그인하지 못했습니다. 잠시 후 다시 시도해 주세요.']);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth__card auth__card--narrow" onSubmit={handleSubmit} noValidate>
        <h1 className="auth__title">로그인</h1>

        <div className="auth__field">
          <label className="auth__label" htmlFor="login-email">
            이메일
          </label>
          <input
            id="login-email"
            className="auth__input"
            type="email"
            autoComplete="username"
            placeholder="이메일 주소 입력"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErrorLines([]);
            }}
          />
        </div>

        <div className="auth__field">
          <label className="auth__label" htmlFor="login-password">
            비밀번호
          </label>
          <input
            id="login-password"
            className="auth__input"
            type="password"
            autoComplete="current-password"
            placeholder="비밀번호 입력"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setErrorLines([]);
            }}
          />
          <div className="auth__under-row">
            <div>
              {errorLines.map((line) => (
                <p key={line} className="auth__msg auth__msg--error" role="alert">
                  {line}
                </p>
              ))}
            </div>
            <Link className="auth__link" to="/password-reset">
              비밀번호 찾기
            </Link>
          </div>
        </div>

        <label className="auth__remember">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          <span>로그인 상태 유지</span>
        </label>

        <button type="submit" className="auth__primary auth__primary--small" disabled={submitting}>
          {submitting ? '로그인 중…' : '로그인'}
        </button>

        <p className="auth__footer">
          아직 회원이 아니신가요?{' '}
          <Link className="auth__accent-link" to="/register">
            회원가입
          </Link>
        </p>
      </form>

      {withdrawalCanceled && (
        <PopupModal
          icon={null}
          title="탈퇴가 철회되었습니다."
          message="계정을 그대로 이용할 수 있어요."
          onClose={goNext}
          buttons={[{ text: '확인', variant: 'primary', onClick: goNext }]}
        />
      )}
    </div>
  );
}
