import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getPassStoriesForAdmin } from '@/api/adminApi';
import EmptyState from '@/components/common/EmptyState';
import Loading from '@/components/common/Loading';
import Pagination from '@/components/common/Pagination';
import RankBadge from '@/components/passstory/RankBadge';
import {
  ADMIN_PAGE_SIZE,
  errorMessage,
  formatDateTime,
  parsePage,
  STORY_STATUS_LABELS,
} from '@/pages/Admin/adminShared';
import StoryDetail from '@/pages/Admin/components/StoryDetail';

// ADMIN-11 저격왕 전체 글. /admin/pass-stories?nickname=&status=&page=  · 상세 &id=
export default function AdminPassStoryPage() {
  const [params, setParams] = useSearchParams();
  const nickname = params.get('nickname') ?? '';
  const status = params.get('status') ?? '';
  const page = parsePage(params.get('page'));
  const id = params.get('id');

  const setQuery = (next) => {
    const merged = { nickname, status, page: String(page), id, ...next };
    setParams(Object.fromEntries(Object.entries(merged).filter(([, v]) => v !== '' && v != null)));
  };

  // 상세는 보기만. 재검토 대기 글 처리는 신고 관리에서
  if (id) {
    return (
      <section>
        <h1>저격왕 전체 글</h1>
        <StoryDetail
          key={id}
          storyId={id}
          onBack={() => setQuery({ id: '' })}
          footer={(story) =>
            story.status === 'REVIEW_PENDING' && (
              <p>
                작성자가 고친 뒤 재검토를 기다리는 글입니다. <Link to="/admin/reports">신고 관리에서 처리</Link>
              </p>
            )
          }
        />
      </section>
    );
  }

  return (
    <section>
      <h1>저격왕 전체 글</h1>
      <SearchForm
        key={`${nickname}|${status}`}
        nickname={nickname}
        status={status}
        onSearch={(n, s) => setQuery({ nickname: n, status: s, page: '0', id: '' })}
      />
      <StoryList
        nickname={nickname}
        status={status}
        page={page}
        onPage={(p) => setQuery({ page: String(p) })}
        onOpen={(storyId) => setQuery({ id: String(storyId) })}
      />
    </section>
  );
}

function SearchForm({ nickname, status, onSearch }) {
  const [n, setN] = useState(nickname);
  const [s, setS] = useState(status);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(n.trim(), s);
      }}
    >
      <label htmlFor="story-nickname">닉네임</label>
      <input id="story-nickname" value={n} onChange={(e) => setN(e.target.value)} />
      <label htmlFor="story-status">상태</label>
      <select id="story-status" value={s} onChange={(e) => setS(e.target.value)}>
        <option value="">전체</option>
        {Object.entries(STORY_STATUS_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <button type="submit" className="btn">
        검색
      </button>
    </form>
  );
}

function StoryList({ nickname, status, page, onPage, onOpen }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    getPassStoriesForAdmin({
      nickname: nickname || undefined,
      status: status || undefined,
      page,
      size: ADMIN_PAGE_SIZE,
    })
      .then((result) => {
        if (ignore) return;
        setData(result);
        setError('');
      })
      .catch((e) => {
        if (!ignore) setError(errorMessage(e));
      });
    return () => {
      ignore = true;
    };
  }, [nickname, status, page]);

  if (error) return <p role="alert">{error}</p>;
  if (!data) return <Loading />;
  if (data.items.length === 0) return <EmptyState message="조건에 맞는 글이 없습니다." />;

  return (
    <div>
      <p>총 {data.total}건</p>
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>자격증</th>
            <th>작성자</th>
            <th>상태</th>
            <th>미리보기</th>
            <th>작성일시</th>
          </tr>
        </thead>
        <tbody>
          {data.items.map((s) => (
            <tr key={s.id}>
              <td>
                <button type="button" className="btn--link" onClick={() => onOpen(s.id)}>
                  {s.id}
                </button>
              </td>
              <td>{s.jmfldnm}</td>
              <td>
                {s.nickname} <RankBadge rank={s.current_rank} />
              </td>
              <td>{STORY_STATUS_LABELS[s.status] ?? s.status}</td>
              <td>{s.body_preview}</td>
              <td>{formatDateTime(s.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination page={data.page} total={data.total} size={data.size} onChange={onPage} />
    </div>
  );
}
