import PopupModal from '@/components/common/PopupModal';

// 공지 등록·수정 중 나가기 확인 (고객센터 1:1 문의 작성과 같은 공통 팝업)
// 바깥 클릭·Esc는 "계속 작성하기"와 같음
export default function NoticeLeaveModal({ onLeave, onStay }) {
  return (
    <PopupModal
      icon={null}
      title="작성 중인 공지가 있어요"
      message="지금 나가면 작성한 내용이 저장되지 않습니다. 정말 나가시겠습니까?"
      onClose={onStay}
      buttons={[
        { text: '나가기', variant: 'secondary', onClick: onLeave },
        { text: '계속 작성하기', variant: 'primary', onClick: onStay },
      ]}
    />
  );
}
