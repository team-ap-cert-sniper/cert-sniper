import { getPassStories } from '@/api/passStoryApi';

export const PAGE_SIZE = 5;

// 목록·상세 좌측 목록 공용. 자격증 이름 검색은 서버(keyword)가 처리 — 내가 쓴 글에서도 같이 씀
export function fetchStories(mine, q, page) {
  return getPassStories({ mine, keyword: q || undefined, page, size: PAGE_SIZE });
}
