import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getPassStories } from '@/api/passStoryApi';
import EmptyState from '@/components/common/EmptyState';
import Pagination from '@/components/common/Pagination';
import HiddenNotice from '@/components/passstory/HiddenNotice';
import PassStoryCard from '@/components/passstory/PassStoryCard';
import { StoryCardsSkeleton } from '@/components/passstory/PassStorySkeleton';
import { errorMessage } from '@/components/passstory/utils';

const PAGE_SIZE = 5;

// 선택한 필터(공개 / 숨김·재검토 대기)의 글만 불러옴
function PostSection({ hidden, emptyMessage, children }) {
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getPassStories({ mine: true, hidden, page, size: PAGE_SIZE })
      .then(setData)
      .catch((e) => setError(errorMessage(e)));
  }, [hidden, page]);

  if (error) return <p className="field-error">{error}</p>;
  if (!data) return <StoryCardsSkeleton count={3} />;

  return (
    <div className="mypage-post-section">
      <p className="mypage-muted">총 {data.total}건</p>
      {data.items.length === 0 && (
        <div className="mypage-card">
          <EmptyState message={emptyMessage}>{children}</EmptyState>
        </div>
      )}
      <div className="mypage-list">
        {data.items.map((story) => (
          <div key={story.id} className="mypage-post">
            <PassStoryCard story={story} />
            {/* 숨김 사유는 상세에서 확인 후 수정 (카드 응답에는 사유가 없음) */}
            <HiddenNotice status={story.status} />
          </div>
        ))}
      </div>
      <Pagination page={data.page} total={data.total} size={data.size} onChange={setPage} />
    </div>
  );
}

const FILTERS = [
  { hidden: false, label: '공개 중인 글' },
  { hidden: true, label: '숨김 처리된 글' },
];

export default function MyPostTab() {
  const [hidden, setHidden] = useState(false); // 처음엔 공개 중인 글

  return (
    <section>
      <h2 className="mypage-title">내 작성글</h2>
      <div className="mypage-filter" role="group" aria-label="글 상태 필터">
        {FILTERS.map((f) => (
          <button
            key={f.label}
            type="button"
            className="btn"
            aria-pressed={hidden === f.hidden}
            onClick={() => setHidden(f.hidden)}
          >
            {f.label}
          </button>
        ))}
      </div>
      {/* key: 필터를 바꾸면 1쪽부터 다시 */}
      {hidden ? (
        <PostSection key="hidden" hidden emptyMessage="숨김 처리된 글이 없습니다." />
      ) : (
        <PostSection key="public" hidden={false} emptyMessage="공개 중인 합격수기가 없습니다.">
          <Link to="/pass-stories/new">✎ 합격수기 쓰러 가기</Link>
        </PostSection>
      )}
    </section>
  );
}
