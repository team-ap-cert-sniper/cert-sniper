import PopupModal from '@/components/common/PopupModal';

// 로그인 필요 팝업 (로그아웃 팝업과 같은 디자인)
export default function LoginRequiredModal({ onConfirm, onCancel }) {
  return (
    <PopupModal
      icon={null}
      title="로그인이 필요한 기능입니다."
      message="로그인하고 이어서 이용해주세요."
      onClose={onCancel}
      buttons={[
        { text: '취소하기', variant: 'secondary', onClick: onCancel },
        { text: '로그인하러 가기', variant: 'primary', onClick: onConfirm },
      ]}
    />
  );
}
