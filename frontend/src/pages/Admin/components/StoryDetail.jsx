import { useEffect, useState } from 'react';
import { getPassStoryForAdmin } from '@/api/adminApi';
import Loading from '@/components/common/Loading';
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
    <button type="button" className="btn" onClick={onBack}>
      목록으로
    </button>
  );

  if (error) {
    return (
      <div>
        <p role="alert">{error}</p>
        {backButton}
      </div>
    );
  }
  if (!story) return <Loading />;

  return (
    <div>
      {backButton}
      {header}

      <h2>
        글 {story.id}번 · {story.jmfldnm}
      </h2>
      {story.status === 'DELETED' && <p>작성자가 삭제한 글입니다.</p>}
      <dl>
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

      <h3>본문</h3>
      {/* 본문은 서버에서 허용 태그만 남겨 저장함 (HtmlSanitizer) */}
      <div dangerouslySetInnerHTML={{ __html: story.body ?? '' }} />

      {footer?.(story)}
    </div>
  );
}
