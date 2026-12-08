import '@/styles/suspended-modal.css';

/** 계정 정지 안내 팝업 (정지 문구.png). 홈으로 단일 버튼 + 닫기(X) */
export default function SuspendedModal({ title, message, onHome, onClose }) {
  return (
    <div className="modal-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="suspended-title">
      <div className="suspended-modal">
        <span className="suspended-modal__alert" aria-hidden="true">
          !
        </span>
        <button type="button" className="suspended-modal__close" aria-label="닫기" onClick={onClose}>
          ×
        </button>
        <h2 id="suspended-title" className="suspended-modal__title">
          {title}
        </h2>
        <p className="suspended-modal__message">{message}</p>
        <button type="button" className="suspended-modal__home" onClick={onHome}>
          홈으로
        </button>
      </div>
    </div>
  );
}
