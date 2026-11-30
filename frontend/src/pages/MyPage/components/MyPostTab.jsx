import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getPassStories } from '@/api/passStoryApi';
import EmptyState from '@/components/common/EmptyState';
import Loading from '@/components/common/Loading';
import Pagination from '@/components/common/Pagination';
import HiddenNotice from '@/components/passstory/HiddenNotice';
import PassStoryCard from '@/components/passstory/PassStoryCard';
import { errorMessage } from '@/components/passstory/utils';

const PAGE_SIZE = 5;

// 숨김·재검토 대기 글과 공개 글을 따로 불러 각자 페이지를 넘김
function PostSection({ title, hidden, emptyMessage, children }) {
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getPassStories({ mine: true, hidden, page, size: PAGE_SIZE })
      .then(setData)
      .catch((e) => setError(errorMessage(e)));
  }, [hidden, page]);

  if (error) return <p className="field-error">{error}</p>;
  if (!data) return <Loading />;
  if (hidden && data.total === 0) return null; // 숨김 글이 없으면 영역 자체를 숨김

  return (
    <div className="mypage-post-section">
      <h3 className="mypage-section">
        {title} <span className={hidden ? 'ps-chip ps-chip--danger' : 'ps-chip ps-chip--pink'}>{data.total}건</span>
      </h3>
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

export default function MyPostTab() {
  return (
    <section>
      <h2 className="mypage-title">내 작성글</h2>
      <PostSection title="숨김 처리된 글" hidden />
      <PostSection title="공개 중인 글" hidden={false} emptyMessage="공개 중인 합격수기가 없습니다.">
        <Link to="/pass-stories/new">합격수기 쓰러 가기</Link>
      </PostSection>
    </section>
  );
}
