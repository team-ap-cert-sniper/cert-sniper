import PopupModal from '@/components/common/PopupModal';

// 합격수기 삭제 확인 (로그아웃 팝업과 같은 디자인)
export default function DeleteModal({ onConfirm, onCancel }) {
  return (
    <PopupModal
      icon={null}
      title="후기를 삭제하시겠습니까?"
      message="삭제하면 복구할 수 없고, 등급이 다시 계산돼요."
      onClose={onCancel}
      buttons={[
        { text: '유지하기', variant: 'secondary', onClick: onCancel },
        { text: '삭제하기', variant: 'primary', onClick: onConfirm },
      ]}
    />
  );
}
