import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import EmptyState from '@/components/common/EmptyState';
import Pagination from '@/components/common/Pagination';
import { fetchStories } from '@/components/passstory/fetchStories';
import PassStoryCard from '@/components/passstory/PassStoryCard';
import { StoryCardsSkeleton } from '@/components/passstory/PassStorySkeleton';
import { errorMessage } from '@/components/passstory/utils';
import RankDashboard from '@/pages/PassStory/components/RankDashboard';
import RankUpModal from '@/pages/PassStory/components/RankUpModal';

export default function PassStoryListPage() {
  const [params, setParams] = useSearchParams();
  const mine = params.get('mine') === 'true';
  const q = params.get('q') ?? '';
  const page = Number(params.get('page') ?? 0);

  const [input, setInput] = useState(q);
  // 받은 결과를 조건(key)과 함께 보관: 검색·쪽을 바꾸면 key가 달라져 새 결과가 올 때까지 스켈레톤
  const key = `${mine}|${q}|${page}`;
  const [loaded, setLoaded] = useState({ key: null, data: null, error: '' });
  const { data, error } = loaded.key === key ? loaded : { data: null, error: '' };

  const location = useLocation();
  const navigate = useNavigate();
  const rankUp = location.state?.rankUp;

  useEffect(() => {
    let ignore = false;
    fetchStories(mine, q, page)
      .then((result) => !ignore && setLoaded({ key, data: result, error: '' }))
      .catch((e) => !ignore && setLoaded({ key, data: null, error: errorMessage(e) }));
    return () => {
      ignore = true;
    };
  }, [key, mine, q, page]);

  const search = (e) => {
    e.preventDefault();
    const keyword = input.trim();
    // 보고 있던 탭(전체 / 내가 쓴 글) 안에서 검색
    setParams({ ...(mine && { mine: 'true' }), ...(keyword && { q: keyword }) });
  };

  // 탭을 바꾸면 검색어도 비움
  const changeTab = (next) => {
    setInput('');
    setParams(next ? { mine: 'true' } : {});
  };

  const changePage = (p) => {
    const next = new URLSearchParams(params);
    next.set('page', String(p));
    setParams(next);
  };

  const emptyMessage = q
    ? '검색 결과가 없습니다.'
    : mine
      ? '작성한 합격수기가 없습니다.'
      : '아직 등록된 합격수기가 없습니다.';

  return (
    <section className="ps ps-list">
      <header className="ps-head">
        <div>
          <h1>시험 합격 후기</h1>
          <p>실제 합격생들의 생생한 공부법과 검증된 꿀팁을 확인해 보세요</p>
        </div>
        <Link to="/pass-stories/new" className="btn btn--primary">
          ✎ 후기 작성하기
        </Link>
      </header>

      <RankDashboard />

      <div className="ps-toolbar ps-box">
        <form onSubmit={search} role="search">
          <label htmlFor="pass-story-search" className="sr-only">
            자격증 이름
          </label>
          <input
            id="pass-story-search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="자격증 이름으로 검색 (예: SQLD, 정보처리기사)"
          />
          <button type="submit" className="btn">
            검색
          </button>
        </form>
        <div className="ps-toolbar__tabs">
          <button type="button" className="btn" aria-pressed={!mine} onClick={() => changeTab(false)}>
            전체 보기
          </button>
          <button type="button" className="btn" aria-pressed={mine} onClick={() => changeTab(true)}>
            내가 쓴 글 보기
          </button>
        </div>
      </div>

      {error && <p className="field-error">{error}</p>}
      {!data && !error && <StoryCardsSkeleton />}
      {data && data.items.length === 0 && <EmptyState message={emptyMessage} />}
      {data && data.items.length > 0 && (
        <>
          <div className="ps-cards">
            {data.items.map((story) => (
              <PassStoryCard key={story.id} story={story} search={location.search} />
            ))}
          </div>
          <Pagination page={data.page} total={data.total} size={data.size} onChange={changePage} />
        </>
      )}

      {rankUp && (
        <RankUpModal
          rankUp={rankUp}
          onClose={() => navigate({ search: location.search }, { replace: true, state: null })}
        />
      )}
    </section>
  );
}
