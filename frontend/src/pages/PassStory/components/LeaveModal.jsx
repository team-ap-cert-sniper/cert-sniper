import PopupModal from '@/components/common/PopupModal';

// 작성·수정 중 나가기 확인 (로그아웃 팝업과 같은 디자인). title·message·stayLabel로 문구를 바꿔 다른 화면에서도 씀
export default function LeaveModal({
  isEdit,
  onLeave,
  onStay,
  title = isEdit ? '수정 중인 후기가 있어요' : '작성 중인 후기가 있어요',
  message = `나가면 ${isEdit ? '수정한' : '작성한'} 내용이 저장되지 않아요.`,
  stayLabel = isEdit ? '계속 수정하기' : '계속 작성하기',
}) {
  return (
    <PopupModal
      icon={null}
      title={title}
      message={message}
      onClose={onStay}
      buttons={[
        { text: '나가기', variant: 'secondary', onClick: onLeave },
        { text: stayLabel, variant: 'primary', onClick: onStay },
      ]}
    />
  );
}
