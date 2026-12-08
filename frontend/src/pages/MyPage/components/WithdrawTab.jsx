import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { requestWithdrawal } from '@/api/userApi';
import FieldError from '@/components/common/FieldError';
import PopupModal from '@/components/common/PopupModal';
import { errorMessage } from '@/components/passstory/utils';
import { CardSkeleton } from '@/pages/MyPage/components/MyPageSkeleton';
import { authStore } from '@/store/authStore';

const GRACE_DAYS = 7;

export default function WithdrawTab({ profile, profileError }) {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null); // 'confirm' | 'requested'

  const withdraw = async () => {
    setModal(null);
    try {
      await requestWithdrawal({ password });
      setModal('requested');
    } catch (e) {
      setError(errorMessage(e, { DUPLICATE: '이미 탈퇴 신청한 계정입니다.' }));
    }
  };

  // 탈퇴 신청 시 서버가 모든 토큰을 폐기하므로 이 기기도 로그아웃 후 메인으로
  const leave = () => {
    authStore.logout();
    navigate('/');
  };

  if (!profile) return profileError ? <p className="field-error">{profileError}</p> : <CardSkeleton lines={4} />;

  return (
    <section>
      <h2 className="mypage-title">회원 탈퇴</h2>
      <div className="mypage-card">
        <div className="mypage-notice mypage-notice--warn">
          <strong>⚠ 회원 탈퇴 전 꼭 확인해 주세요!</strong>
          <p>아래 내용을 모두 확인한 뒤 진행해 주세요. 삭제된 데이터는 복구할 수 없습니다.</p>
        </div>
        <ol className="withdraw-steps">
          <li>
            <strong>계정·개인정보 삭제</strong>
            <span>신청 {GRACE_DAYS}일 뒤 계정과 개인정보가 삭제됩니다. 그 전에는 로그인해 철회할 수 있습니다.</span>
          </li>
          <li>
            <strong>찜·플래너·메모·문의 삭제</strong>
            <span>찜한 자격증, 플래너 일정, 메모, 1:1 문의는 삭제되어 복구할 수 없습니다.</span>
          </li>
          <li>
            <strong>합격수기는 유지</strong>
            <span>작성한 합격수기는 삭제되지 않고 닉네임과 함께 남습니다.</span>
          </li>
        </ol>
        <label className="mypage-check mypage-check--box">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          [필수] 유의사항을 모두 확인하였으며, 데이터 삭제에 동의합니다.
        </label>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setError('');
          setModal('confirm');
        }}
      >
        <div className="mypage-card">
          <p className="mypage-section">본인 확인</p>
          <p className="mypage-field mypage-field--half">
            <label htmlFor="withdraw-password" className="mypage-label">
              현재 비밀번호 입력
            </label>
            <input
              id="withdraw-password"
              type="password"
              autoComplete="current-password"
              placeholder="현재 사용 중인 비밀번호를 입력해 주세요"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </p>
          <FieldError message={error} />
        </div>
        <div className="mypage-actions mypage-actions--end">
          <button type="submit" className="btn btn--danger withdraw-submit" disabled={!password || !agreed}>
            회원 탈퇴
          </button>
        </div>
      </form>

      {modal === 'confirm' && (
        <PopupModal
          icon={null}
          title="정말 탈퇴하시겠습니까?"
          message={`${GRACE_DAYS}일 안에 다시 로그인하면 철회할 수 있어요.`}
          onClose={() => setModal(null)}
          buttons={[
            { text: '취소', variant: 'secondary', onClick: () => setModal(null) },
            { text: '탈퇴', variant: 'primary', onClick: withdraw },
          ]}
        />
      )}
      {modal === 'requested' && (
        <PopupModal
          icon={null}
          title="탈퇴 신청이 완료되었습니다."
          message={`${GRACE_DAYS}일 안에 다시 로그인하면 철회할 수 있어요.`}
          buttons={[{ text: '확인', variant: 'primary', onClick: leave }]}
        />
      )}
    </section>
  );
}
