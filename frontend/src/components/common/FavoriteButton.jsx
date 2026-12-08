import { useState } from 'react';
import PopupModal from '@/components/common/PopupModal';
import '@/styles/favorite-button.css';

// 다른 확인 팝업과 같은 작은 팝업(아이콘 없음)
const NOTICES = {
  added: { title: '찜하기 완료', message: '마이페이지 관심 자격증에 담았습니다.' },
  removed: { title: '찜하기 취소', message: '관심 자격증에서 삭제했습니다.' },
};

// 찜하기 버튼: 글자 + 조준경 안의 하트. 찜하면 가운데 하트만 빨갛게 채워짐
// onClick: 찜 등록·해제 요청. 성공하면 true를 돌려주고, 그때 완료·취소 팝업을 띄움
export default function FavoriteButton({ favorited, onClick }) {
  const [notice, setNotice] = useState(null);

  const toggle = async () => {
    const next = favorited ? 'removed' : 'added';
    if ((await onClick()) === true) setNotice(next);
  };

  const close = () => setNotice(null);

  return (
    <>
      <button
        type="button"
        className={favorited ? 'favorite-button is-active' : 'favorite-button'}
        aria-pressed={favorited}
        title={favorited ? '찜 해제' : '찜하기'}
        onClick={toggle}
      >
        찜하기
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <g className="favorite-button__scope">
            <circle cx="16" cy="16" r="11" />
            <path d="M16 1.5v8M16 22.5v8M1.5 16h8M22.5 16h8" />
          </g>
          <path
            className="favorite-button__heart"
            d="M16 21.2s-5.2-3.2-5.2-6.7c0-1.6 1.2-2.7 2.6-2.7 1.1 0 2 .6 2.6 1.5.6-.9 1.5-1.5 2.6-1.5 1.4 0 2.6 1.1 2.6 2.7 0 3.5-5.2 6.7-5.2 6.7z"
          />
        </svg>
      </button>
      {notice && (
        <PopupModal
          icon={null}
          {...NOTICES[notice]}
          onClose={close}
          buttons={[{ text: '확인', variant: 'primary', onClick: close }]}
        />
      )}
    </>
  );
}
