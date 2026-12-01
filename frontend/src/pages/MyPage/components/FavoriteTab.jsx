import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { addFavorite, getFavorites, removeFavorite } from '@/api/favoriteApi';
import EmptyState from '@/components/common/EmptyState';
import Pagination from '@/components/common/Pagination';
import Loading from '@/components/common/Loading';
import { errorMessage } from '@/components/passstory/utils';
import { BookmarkIcon } from '@/pages/Recommend/components/RecommendCard';
import '@/styles/recommend.css';

const PAGE_SIZE = 5;

export default function FavoriteTab() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  // 찜 해제한 종목: 목록에 남겨 두고 하트만 비움 (다시 누르면 재등록). 새로고침하면 목록에서 빠짐
  const [off, setOff] = useState(new Set());
  // 찜 목록은 한 번에 받아 화면에서만 5개씩 나눔 (찜 해제해도 목록에 남으므로 쪽이 밀리지 않음)
  const [page, setPage] = useState(0);

  useEffect(() => {
    getFavorites()
      .then(setItems)
      .catch((e) => setError(errorMessage(e)));
  }, []);

  const toggle = (jmcd) => {
    const wasOff = off.has(jmcd);
    (wasOff ? addFavorite(jmcd) : removeFavorite(jmcd))
      .then(() =>
        setOff((prev) => {
          const next = new Set(prev);
          if (wasOff) next.delete(jmcd);
          else next.add(jmcd);
          return next;
        }),
      )
      .catch((e) => setError(errorMessage(e)));
  };

  if (!items && !error) return <Loading />;

  return (
    <section>
      <h2 className="mypage-title">
        관심 자격증 {items && <span className="ps-chip ps-chip--pink">총 {items.length - off.size}건</span>}
      </h2>
      {error && <p className="field-error">{error}</p>}
      {items?.length === 0 && (
        <div className="mypage-card">
          <EmptyState message="찜한 자격증이 없습니다.">
            <Link to="/recommend">자격증 추천 받으러 가기</Link>
          </EmptyState>
        </div>
      )}
      <div className="mypage-list">
        {items?.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((f) => (
          <article key={f.jmcd} className="fav-card mypage-card">
            <button
              type="button"
              className={
                off.has(f.jmcd)
                  ? 'recommend-card__favorite fav-card__heart'
                  : 'recommend-card__favorite fav-card__heart is-active'
              }
              aria-pressed={!off.has(f.jmcd)}
              onClick={() => toggle(f.jmcd)}
            >
              {off.has(f.jmcd) ? '찜하기' : '찜 해제'}
              <BookmarkIcon />
            </button>
            <div className="fav-card__body">
              <h3>
                {f.jmfldnm}
                {f.qualgbnm && <span className="ps-chip">{f.qualgbnm}</span>}
              </h3>
              {f.grade_level && <p className="mypage-muted">{f.grade_level}</p>}
              {f.summary && <p>{f.summary}</p>}
            </div>
            <div className="fav-card__actions">
              <Link to={`/qualifications/${f.jmcd}`} className="btn">
                상세보기 ›
              </Link>
              <Link to={`/ai-planner?jmcd=${encodeURIComponent(f.jmcd)}`} className="btn">
                AI 플래너 만들기
              </Link>
            </div>
          </article>
        ))}
      </div>
      {items && <Pagination page={page} total={items.length} size={PAGE_SIZE} onChange={setPage} />}
    </section>
  );
}
