import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getPassStoriesForAdmin } from '@/api/adminApi';
import EmptyState from '@/components/common/EmptyState';
import Pagination from '@/components/common/Pagination';
import RankBadge from '@/components/passstory/RankBadge';
import {
  ADMIN_PAGE_SIZE,
  errorMessage,
  formatDateTime,
  parsePage,
  STORY_STATUS_LABELS,
  SKELETON_COL,
} from '@/pages/Admin/adminShared';
import StoryDetail, { StoryStatusPill } from '@/pages/Admin/components/StoryDetail';
import { AdminTableSkeleton } from '@/pages/Admin/components/AdminSkeleton';

// ADMIN-11 저격왕 전체 글. /admin/pass-stories?nickname=&status=&page=  · 상세 &id=
// 불러오는 동안 표 자리 (머리줄은 아래 목록 표와 같게)
const STORY_COLUMNS = [
  { ...SKELETON_COL.id(), width: 48 },
  SKELETON_COL.text('자격증', 140),
  SKELETON_COL.text('작성자', 64),
  SKELETON_COL.pill('상태'),
  SKELETON_COL.preview(),
  SKELETON_COL.date('작성일시'),
];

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

  const head = (
    <div className="admin-head">
      <div>
        <h1 className="admin-head__title">저격왕 전체 글</h1>
        <p className="admin-head__desc">
          숨김·삭제 글을 포함한 모든 합격수기를 찾아봅니다. 처리는 신고 관리에서 합니다.
        </p>
      </div>
    </div>
  );

  // 상세는 보기만. 재검토 대기 글 처리는 신고 관리에서
  if (id) {
    return (
      <section className="admin-page">
        {head}
        <StoryDetail
          key={id}
          storyId={id}
          onBack={() => setQuery({ id: '' })}
          footer={(story) =>
            story.status === 'REVIEW_PENDING' && (
              <div className="admin-actions admin-actions--between">
                <p className="admin-note">작성자가 고친 뒤 재검토를 기다리는 글입니다.</p>
                <Link to="/admin/reports" className="admin-btn admin-btn--plum">
                  신고 관리에서 처리
                </Link>
              </div>
            )
          }
        />
      </section>
    );
  }

  return (
    <section className="admin-page">
      {head}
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
      className="admin-card admin-toolbar"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(n.trim(), s);
      }}
    >
      <div className="admin-field admin-field--grow">
        <label htmlFor="story-nickname" className="admin-field__label">
          닉네임
        </label>
        <input
          id="story-nickname"
          className="admin-input"
          value={n}
          onChange={(e) => setN(e.target.value)}
          placeholder="작성자 닉네임"
        />
      </div>
      <div className="admin-field">
        <label htmlFor="story-status" className="admin-field__label">
          상태
        </label>
        <select id="story-status" className="admin-input" value={s} onChange={(e) => setS(e.target.value)}>
          <option value="">전체</option>
          {Object.entries(STORY_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" className="admin-btn admin-btn--plum">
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

  if (error)
    return (
      <p role="alert" className="admin-card admin-error">
        {error}
      </p>
    );
  if (!data) return <AdminTableSkeleton columns={STORY_COLUMNS} />;

  return (
    <div className="admin-card admin-card--clip">
      <div className="admin-list-head">
        <span>
          총 <strong>{data.total}</strong>건
        </span>
        <span>글 번호를 누르면 본문 전체를 봅니다</span>
      </div>
      {data.items.length === 0 ? (
        <EmptyState message="조건에 맞는 글이 없습니다." />
      ) : (
        <>
          <div className="admin-table-wrap">
            <table className="admin-table">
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
                    <td className="admin-table__num">
                      <button type="button" className="admin-link admin-link--plum" onClick={() => onOpen(s.id)}>
                        {s.id}
                      </button>
                    </td>
                    <td>{s.jmfldnm}</td>
                    <td className="admin-table__nowrap">
                      {s.nickname} <RankBadge rank={s.current_rank} />
                    </td>
                    <td>
                      <StoryStatusPill status={s.status} />
                    </td>
                    <td className="admin-table__preview">{s.body_preview}</td>
                    <td className="admin-table__date">{formatDateTime(s.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="admin-table-foot">
            <Pagination page={data.page} total={data.total} size={data.size} onChange={onPage} />
          </div>
        </>
      )}
    </div>
  );
}
