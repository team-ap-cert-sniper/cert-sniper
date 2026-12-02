import { useEffect, useState } from 'react';
import { getPassStoryForAdmin } from '@/api/adminApi';
import { AdminDetailSkeleton } from '@/pages/Admin/components/AdminSkeleton';
import RankBadge from '@/components/passstory/RankBadge';
import { ATTEMPT_LABELS, EXAMINEE_BASE_LABELS, PREP_PERIOD_LABELS, REPORT_LABELS } from '@/components/passstory/labels';
import { errorMessage, formatDateTime, STORY_STATUS_LABELS } from '@/pages/Admin/adminShared';
import { formatDate } from '@/utils/date';

// 선택 항목은 비어 있으면 -
const optionLabel = (labels, value) => (value == null ? '-' : (labels[value] ?? value));

// 관리자 글 상세 (신고 관리 · 저격왕 전체 글 공용). 숨김·삭제 글도 본문 전체를 보여 줌
// header: 목록으로 버튼 아래·글 정보 위에 둘 내용, footer(story): 본문 아래에 둘 내용 (처리 버튼 등)
export default function StoryDetail({ storyId, onBack, header, footer }) {
  const [story, setStory] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    getPassStoryForAdmin(storyId)
      .then((result) => {
        if (!ignore) setStory(result);
      })
      .catch((e) => {
        if (!ignore) setError(errorMessage(e));
      });
    return () => {
      ignore = true;
    };
  }, [storyId]);

  const backButton = (
    <div className="admin-detail-top">
      <button type="button" className="admin-btn admin-btn--sm" onClick={onBack}>
        ← 목록으로
      </button>
    </div>
  );

  if (error) {
    return (
      <>
        {backButton}
        <p role="alert" className="admin-card admin-error">
          {error}
        </p>
      </>
    );
  }
  if (!story)
    return (
      <>
        {backButton}
        <AdminDetailSkeleton rows={9} meta={false} blocks={[160]} />
      </>
    );

  return (
    <>
      {backButton}
      {header}

      <div className="admin-card admin-detail">
        <h2 className="admin-detail__title">
          글 {story.id}번 · {story.jmfldnm}
          <StoryStatusPill status={story.status} />
        </h2>
        {story.status === 'DELETED' && <p className="admin-note admin-note--warn">작성자가 삭제한 글입니다.</p>}
        <dl className="admin-dl">
          <dt>작성자</dt>
          <dd>
            {story.nickname ?? '(알 수 없음)'} (ID {story.user_id}) <RankBadge rank={story.current_rank} />
          </dd>
          <dt>글 상태</dt>
          <dd>
            {STORY_STATUS_LABELS[story.status] ?? story.status}
            {story.hidden_reason && ` · 숨김 사유: ${REPORT_LABELS[story.hidden_reason] ?? story.hidden_reason}`}
          </dd>
          <dt>작성 일시</dt>
          <dd>{formatDateTime(story.created_at)}</dd>
          <dt>응시자 베이스</dt>
          <dd>{optionLabel(EXAMINEE_BASE_LABELS, story.examinee_base)}</dd>
          <dt>준비 기간</dt>
          <dd>{optionLabel(PREP_PERIOD_LABELS, story.prep_period)}</dd>
          <dt>응시 횟수</dt>
          <dd>{optionLabel(ATTEMPT_LABELS, story.attempt_band)}</dd>
          <dt>사용 교재</dt>
          <dd>{story.textbook_name || '-'}</dd>
          <dt>합격 점수</dt>
          <dd>{story.pass_score ?? '-'}</dd>
          <dt>시험일</dt>
          <dd>{story.exam_date ? formatDate(story.exam_date) : '-'}</dd>
        </dl>

        <h3 className="admin-block-title">본문</h3>
        {/* 본문은 서버에서 허용 태그만 남겨 저장함 (HtmlSanitizer) */}
        <div className="admin-body" dangerouslySetInnerHTML={{ __html: story.body ?? '' }} />

        {footer?.(story)}
      </div>
    </>
  );
}

// 글 상태: 공개(초록) · 숨김(빨강) · 재검토 대기(분홍) · 삭제(회색)
const STATUS_PILL = { PUBLISHED: 'admin-pill--ok', HIDDEN: 'admin-pill--waiting', REVIEW_PENDING: 'admin-pill--done' };

export function StoryStatusPill({ status }) {
  return <span className={`admin-pill ${STATUS_PILL[status] ?? ''}`}>{STORY_STATUS_LABELS[status] ?? status}</span>;
}
