// 작성·수정 중 나가기 확인 (DeleteModal과 같은 디자인 팝업)
export default function LeaveModal({ isEdit, onLeave, onStay }) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="leave-title">
      <div className="modal ps-modal ps-modal--center">
        <span className="ps-modal__icon" aria-hidden="true">
          ✎
        </span>
        <h2 id="leave-title">{isEdit ? '수정 중인 후기가 있어요' : '작성 중인 후기가 있어요'}</h2>
        <p>지금 나가면 {isEdit ? '수정한' : '작성한'} 내용이 저장되지 않습니다. 정말 나가시겠습니까?</p>
        <div className="modal__actions">
          <button type="button" className="btn" onClick={onLeave}>
            나가기
          </button>
          <button type="button" className="btn btn--primary" onClick={onStay}>
            {isEdit ? '✎ 계속 수정하기' : '✎ 계속 작성하기'}
          </button>
        </div>
      </div>
    </div>
  );
}
