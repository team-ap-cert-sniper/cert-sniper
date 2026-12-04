import { useEffect, useState } from 'react';
import FieldError from '@/components/common/FieldError';
import { sendEmailCode, verifyEmailCode } from '@/api/authApi';

const LIMIT_SECONDS = 180;
// 재발송은 보낸 뒤 60초가 지나야 가능 (서버도 같은 기준으로 막음)
const RESEND_WAIT_SECONDS = 60;

export default function EmailVerifyField({ purpose, email, onEmailChange, onVerified }) {
  const [code, setCode] = useState('');
  const [remaining, setRemaining] = useState(0);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (remaining <= 0) return;
    const timer = setTimeout(() => setRemaining(remaining - 1), 1000);
    return () => clearTimeout(timer);
  }, [remaining]);

  const send = async () => {
    setError('');
    setSending(true);
    try {
      await sendEmailCode({ email, purpose });
      setVerified(false);
      setRemaining(LIMIT_SECONDS);
    } catch (e) {
      setError(e.response?.data?.message ?? '인증코드를 보내지 못했습니다.');
    } finally {
      setSending(false);
    }
  };

  const resendWait = Math.max(0, remaining - (LIMIT_SECONDS - RESEND_WAIT_SECONDS));

  const verify = async () => {
    setError('');
    try {
      await verifyEmailCode({ email, purpose, code });
      setVerified(true);
      setRemaining(0);
      onVerified?.();
    } catch (e) {
      setError(e.response?.data?.message ?? '인증코드를 확인해 주세요.');
    }
  };

  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');

  return (
    <div>
      <input type="email" value={email} disabled={verified} onChange={(e) => onEmailChange(e.target.value)} />
      <button type="button" className="btn" disabled={!email || verified || sending || resendWait > 0} onClick={send}>
        {sending ? '발송 중…' : resendWait > 0 ? `재발송 (${resendWait}초)` : '인증코드 받기'}
      </button>
      {remaining > 0 && (
        <>
          <input value={code} maxLength={6} onChange={(e) => setCode(e.target.value)} />
          <span>
            {mm}:{ss}
          </span>
          <button type="button" className="btn" disabled={code.length !== 6} onClick={verify}>
            확인
          </button>
        </>
      )}
      {verified && <p>인증되었습니다.</p>}
      <FieldError message={error} />
    </div>
  );
}
