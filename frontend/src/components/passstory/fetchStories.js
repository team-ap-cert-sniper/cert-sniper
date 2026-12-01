import { getOptions } from '@/api/optionApi';
import { getPassStories } from '@/api/passStoryApi';

export const PAGE_SIZE = 5;
const EMPTY = { items: [], total: 0, page: 0, size: PAGE_SIZE };

// 목록·상세 좌측 목록 공용. 자격증 이름 검색: 이름 → 종목코드(옵션 API) → jmcds로 합격수기 조회
// shortcut: 이름이 일치하는 종목은 앞 100개까지만 반영, 그 이상이 흔해지면 서버 검색(keyword)으로 전환
export async function fetchStories(mine, q, page) {
  if (mine || !q) {
    return getPassStories({ mine, page, size: PAGE_SIZE });
  }
  const options = await getOptions('qualifications', { query: q, limit: 100 });
  const jmcds = options.items.map((item) => item.jmcd);
  return jmcds.length ? getPassStories({ jmcds: jmcds.join(','), page, size: PAGE_SIZE }) : EMPTY;
}
