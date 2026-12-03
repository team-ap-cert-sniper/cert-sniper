// 관리자 화면 공통 값·도우미 (pages/Admin 안에서만 사용)
import { STATUS_LABELS } from '@/components/passstory/labels';

export { errorMessage, formatDateTime, parsePage } from '@/pages/Support/supportShared';

// 관리자 목록은 10개씩 (API 기본값과 같음)
export const ADMIN_PAGE_SIZE = 10;

// 저격왕 글 상태. 관리자 화면은 삭제 글도 봄
export const STORY_STATUS_LABELS = { ...STATUS_LABELS, DELETED: '삭제' };

export const USER_STATUS_LABELS = {
  ACTIVE: '정상',
  SUSPENDED: '정지',
  WITHDRAWN: '탈퇴',
};

export const ROLE_LABELS = {
  USER: '회원',
  ADMIN: '관리자',
};

// 제재 기준 (플로우차트 8장): 누적 숨김 3회 3일 · 4회 7일 · 5회부터 30일. 정지는 관리자가 직접 실행
export function suggestedSuspensionDays(confirmedHiddenCount) {
  if (confirmedHiddenCount >= 5) return 30;
  if (confirmedHiddenCount === 4) return 7;
  if (confirmedHiddenCount === 3) return 3;
  return null;
}

const pad = (n) => String(n).padStart(2, '0');

// 서버 LocalDateTime 형식 (2026-12-01T23:59:59, 시간대 표시 없음)
export function toLocalDateTime(date) {
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}

// 오늘부터 days일 뒤 그날 끝(23:59:59)
export function daysLater(days, from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  d.setHours(23, 59, 59, 0);
  return toLocalDateTime(d);
}

// 스켈레톤 표 칸 모양 (AdminTableSkeleton의 columns 항목). label: 머리줄 글자, cell: td 클래스, width·height·radius: 회색 블록 크기
export const SKELETON_COL = {
  id: (label = 'ID') => ({ label, cell: 'admin-table__num', width: 24 }),
  text: (label, width = 120) => ({ label, cell: 'admin-table__nowrap', width }),
  pill: (label, width = 56) => ({ label, width, height: 24, radius: 12 }),
  date: (label, width = 104) => ({ label, cell: 'admin-table__date', width, height: 12 }),
  preview: (label = '미리보기') => ({ label, cell: 'admin-table__preview', width: 240, height: 12 }),
};

// 드롭박스(AdminSelect) 항목: { 값: 이름 } → [{ value, label }]. all을 주면 맨 앞에 빈 값("전체" 등) 추가
export const toOptions = (labels, all) => [
  ...(all ? [{ value: '', label: all }] : []),
  ...Object.entries(labels).map(([value, label]) => ({ value, label })),
];
