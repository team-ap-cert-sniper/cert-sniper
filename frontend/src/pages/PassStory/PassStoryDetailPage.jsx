import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { deletePassStory, getPassStory } from '@/api/passStoryApi';
import { reportPassStory } from '@/api/reportApi';
import PopupModal from '@/components/common/PopupModal';
import Pagination from '@/components/common/Pagination';
import { PAGE_SIZE, fetchStories } from '@/components/passstory/fetchStories';
import HiddenNotice from '@/components/passstory/HiddenNotice';
import PassStoryCard from '@/components/passstory/PassStoryCard';
import { StoryCardsSkeleton, StoryDetailSkeleton } from '@/components/passstory/PassStorySkeleton';
import RankBadge from '@/components/passstory/RankBadge';
import { ATTEMPT_LABELS, EXAMINEE_BASE_LABELS, PREP_PERIOD_LABELS } from '@/components/passstory/labels';
import { errorMessage } from '@/components/passstory/utils';
import DeleteModal from '@/pages/PassStory/components/DeleteModal';
import ReportModal from '@/pages/PassStory/components/ReportModal';
import { formatDate } from '@/utils/date';
import '@/styles/passstory.css';

const REPORT_ERRORS = {
  DUPLICATE: '이미 신고한 글입니다.',
  FORBIDDEN: '본인 글은 신고할 수 없습니다.',
};

// 좌측: 들어오기 전 보던 목록 쪽(검색·탭·쪽 유지)에서 지금 글을 뺀 나머지
function SideList({ currentId }) {
  const [params, setParams] = useSearchParams();
  const { search } = useLocation();
  const mine = params.get('mine') === 'true';
  const q = params.get('q') ?? '';
  const page = Number(params.get('page') ?? 0);
  const key = `${mine}|${q}|${page}`;
  const [loaded, setLoaded] = useState({ key: null, data: null });
  const data = loaded.key === key ? loaded.data : undefined; // undefined: 불러오는 중, null: 실패

  useEffect(() => {
    let ignore = false;
    fetchStories(mine, q, page)
      .then((result) => !ignore && setLoaded({ key, data: result }))
      .catch(() => !ignore && setLoaded({ key, data: null })); // 좌측 목록은 보조 정보라 실패하면 그냥 숨김
    return () => {
      ignore = true;
    };
  }, [key, mine, q, page]);

  if (data === undefined) {
    return (
      <aside className="ps-detail__side">
        <StoryCardsSkeleton count={PAGE_SIZE - 1} />
      </aside>
    );
  }
  if (!data) return null;
  const others = data.items.filter((s) => String(s.id) !== String(currentId));
  const changePage = (p) => {
    const next = new URLSearchParams(params);
    next.set('page', String(p));
    setParams(next);
  };

  return (
    <aside className="ps-detail__side">
      <div className="ps-cards">
        {others.map((s) => (
          <PassStoryCard key={s.id} story={s} search={search} />
        ))}
      </div>
      <Pagination page={data.page} total={data.total} size={data.size} onChange={changePage} />
    </aside>
  );
}

// 선택 입력 항목: 값이 없으면 줄을 그리지 않음
function Info({ label, value }) {
  if (!value) return null;
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export default function PassStoryDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { search } = useLocation();
  // 받은 글을 id와 함께 보관: 좌측 목록에서 다른 글로 옮기면 새 글이 올 때까지 스켈레톤
  const [loaded, setLoaded] = useState({ id: null, story: null, error: '' });
  const { story, error } = loaded.id === id ? loaded : { story: null, error: '' };
  const [modal, setModal] = useState(null); // 'delete' | 'report' | { title, message }

  const load = useCallback(() => {
    return getPassStory(id)
      .then((data) => setLoaded({ id, story: data, error: '' }))
      .catch((e) =>
        setLoaded({ id, story: null, error: errorMessage(e, { NOT_FOUND: '삭제되었거나 없는 글입니다.' }) }),
      );
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const remove = () =>
    deletePassStory(id)
      .then(() => navigate('/pass-stories'))
      .catch((e) => setModal({ title: '삭제하지 못했어요', message: errorMessage(e) }));

  const report = (reportType) =>
    reportPassStory(id, { report_type: reportType })
      .then(() => {
        setModal({ title: '신고가 접수되었습니다.', message: '관리자 검토 전까지 글이 숨겨져요.' });
        load();
      })
      .catch((e) => setModal({ title: '신고하지 못했어요', message: errorMessage(e, REPORT_ERRORS) }));

  if (error) {
    return (
      <section className="ps">
        <div className="ps-detail ps-box">
          <p className="field-error">{error}</p>
          <Link to="/pass-stories" className="btn">
            ← 목록으로
          </Link>
        </div>
      </section>
    );
  }
  return (
    <section className="ps">
      <div className="ps-detail ps-detail--with-side">
        <SideList currentId={id} />
        {!story ? (
          <StoryDetailSkeleton />
        ) : (
          <article className="ps-detail__card ps-box">
            <h1 className="ps-detail__cert">{story.jmfldnm}</h1>
            <p className="ps-detail__meta">
              <RankBadge rank={story.current_rank} iconOnly /> {story.nickname} | {formatDate(story.created_at)}
            </p>

            <HiddenNotice
              status={story.status}
              hiddenReason={story.hidden_reason}
              hiddenConfirmed={story.hidden_confirmed}
            />

            <div className="ps-detail__panel">
              <dl>
                <Info label="응시자 베이스" value={EXAMINEE_BASE_LABELS[story.examinee_base]} />
                <Info label="시험 준비 기간" value={PREP_PERIOD_LABELS[story.prep_period]} />
                <Info label="시험 응시 횟수" value={ATTEMPT_LABELS[story.attempt_band]} />
                <Info label="사용한 교재 / 학습 수단" value={story.textbook_name} />
                <Info label="합격 점수" value={story.pass_score != null && `${story.pass_score}점`} />
                <Info label="시험 응시일" value={story.exam_date && formatDate(story.exam_date)} />
              </dl>

              {/* body는 서버에서 허용 태그만 남긴 HTML (HtmlSanitizer). 타인의 숨김 글이면 null */}
              {story.body != null && (
                <>
                  <h2>생생한 합격 후기</h2>
                  <div className="pass-story-body" dangerouslySetInnerHTML={{ __html: story.body }} />
                </>
              )}
            </div>

            <div className="ps-detail__actions">
              {story.mine && (
                <>
                  {/* 공개 글과 숨김 확정 글만 수정 가능 (신고 직후·재검토 대기는 결과 전까지 잠금) */}
                  {(story.status === 'PUBLISHED' || (story.status === 'HIDDEN' && story.hidden_confirmed)) && (
                    <Link to={`/pass-stories/${id}/edit`} className="btn">
                      ✎ 수정하기
                    </Link>
                  )}
                  <button type="button" className="btn btn--danger" onClick={() => setModal('delete')}>
                    🗑 삭제
                  </button>
                </>
              )}
              {!story.mine && story.status === 'PUBLISHED' && (
                <button type="button" className="btn btn--danger" onClick={() => setModal('report')}>
                  신고하기
                </button>
              )}
              <Link to={`/pass-stories${search}`} className="btn btn--primary">
                ← 목록으로
              </Link>
            </div>
          </article>
        )}
      </div>

      {modal === 'delete' && <DeleteModal onConfirm={remove} onCancel={() => setModal(null)} />}
      {modal === 'report' && <ReportModal onSubmit={report} onCancel={() => setModal(null)} />}
      {modal?.title && (
        <PopupModal
          icon={null}
          title={modal.title}
          message={modal.message}
          onClose={() => setModal(null)}
          buttons={[{ text: '확인', variant: 'primary', onClick: () => setModal(null) }]}
        />
      )}
    </section>
  );
}
