import PopupModal from '@/components/common/PopupModal';

// 로그아웃 확인 팝업 (회원가입 완료 팝업과 같은 디자인)
export default function LogoutModal({ onConfirm, onCancel }) {
  return (
    <PopupModal
      icon={null}
      title="로그아웃 하시겠습니까?"
      message="언제든 다시 로그인해서 이어갈 수 있어요."
      onClose={onCancel}
      buttons={[
        { text: '취소', variant: 'secondary', onClick: onCancel },
        { text: '로그아웃', variant: 'primary', onClick: onConfirm },
      ]}
    />
  );
}
