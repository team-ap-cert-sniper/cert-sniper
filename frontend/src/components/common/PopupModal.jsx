import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import '@/styles/popup.css';

function CheckIcon() {
  return (
    <svg className="popup__icon" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="50" fill="#e8bcce" />
      <path
        d="M30 51 L44 65 L71 37"
        fill="none"
        stroke="#ffffff"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const ICONS = { check: CheckIcon };

/**
 * 공통 팝업 (650 x 400)
 * icon: 'check' | null(아이콘 없는 작은 팝업)
 * buttons: [{ text, onClick, variant: 'primary' | 'secondary' }] — 1개 또는 2개
 * onClose: 넘기면 바깥 클릭·ESC로 닫힘
 */
export default function PopupModal({ icon = 'check', title, message, buttons = [], onClose }) {
  const single = buttons.length === 1;
  // icon={null}이면 아이콘 없는 작은 확인 팝업 (높이는 내용만큼)
  const Icon = icon ? (ICONS[icon] ?? CheckIcon) : null;

  useEffect(() => {
    if (!onClose) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  // body에 바로 붙여서, 스크롤 시 transform 되는 헤더 안에서 열어도 위치가 틀어지지 않게
  return createPortal(
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="popup-title"
      onClick={onClose ? (e) => e.target === e.currentTarget && onClose() : undefined}
    >
      <div className={Icon ? 'popup' : 'popup popup--compact'}>
        {Icon && <Icon />}
        <h2 id="popup-title" className="popup__title">
          {title}
        </h2>
        {message && <p className="popup__message">{message}</p>}
        <div className={`popup__actions${single ? ' popup__actions--single' : ''}`}>
          {buttons.map((button) => (
            <button
              key={button.text}
              type="button"
              className={`popup__button popup__button--${button.variant ?? 'primary'}`}
              onClick={button.onClick}
            >
              {button.text}
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}
