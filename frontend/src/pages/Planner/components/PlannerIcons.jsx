/**
 * 플래너에서 쓰는 단색 선 아이콘 (수정 · 삭제 · 완료 · 추가).
 * 색은 버튼 글자색(currentColor)을 따르고, 크기는 size(px)로 정한다. 글자로 읽히지 않게 aria-hidden
 */
function Icon({ size, children }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** 연필 (수정) */
export function EditIcon({ size = 16 }) {
  return (
    <Icon size={size}>
      <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3z" />
      <path d="M13.5 8.5l3 3" />
    </Icon>
  );
}

/** 휴지통 (삭제). 연필과 같은 무게로 보이게 안쪽 세로줄 없이 단순하게 */
export function DeleteIcon({ size = 16 }) {
  return (
    <Icon size={size}>
      <path d="M4.5 7h15" />
      <path d="M9.5 7V4.5h5V7" />
      <path d="M6.5 7l1 12a2 2 0 0 0 2 2h5a2 2 0 0 0 2-2l1-12" />
    </Icon>
  );
}

/** 체크 (수정 마치기) */
export function CheckIcon({ size = 16 }) {
  return (
    <Icon size={size}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </Icon>
  );
}

/** 더하기 (추가). 글자 '+'는 글꼴 따라 위로 치우쳐서 선으로 그려 정가운데에 놓는다 */
export function PlusIcon({ size = 16 }) {
  return (
    <Icon size={size}>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  );
}
