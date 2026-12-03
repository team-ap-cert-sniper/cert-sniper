import PopupModal from '@/components/common/PopupModal';

// 1:1 문의 작성 중 나가기 확인 (로그아웃 확인과 같은 공통 팝업, 문구는 저격왕 후기 작성과 맞춤)
// 바깥 클릭·Esc는 "계속 작성하기"와 같음
export default function LeaveConfirmModal({ onLeave, onStay }) {
  return (
    <PopupModal
      icon={null}
      title="작성 중인 문의가 있어요"
      message="지금 나가면 작성한 내용이 저장되지 않습니다. 정말 나가시겠습니까?"
      onClose={onStay}
      buttons={[
        { text: '나가기', variant: 'secondary', onClick: onLeave },
        { text: '계속 작성하기', variant: 'primary', onClick: onStay },
      ]}
    />
  );
}
