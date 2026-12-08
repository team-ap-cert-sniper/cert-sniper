import { Link } from 'react-router-dom';
import RankBadge from '@/components/passstory/RankBadge';
import { ATTEMPT_LABELS, PREP_PERIOD_LABELS } from '@/components/passstory/labels';
import { formatDate } from '@/utils/date';

const PREVIEW_LENGTH = 50;

const preview = (text = '') => (text.length > PREVIEW_LENGTH ? `${text.slice(0, PREVIEW_LENGTH)}…` : text);

// 합격수기 최신순 미리보기 가로 목록 (배치는 합격수기 목록 카드와 같음). stories = GET /pass-stories items[]
export default function PassStoryPreview({ stories }) {
  return (
    <ul className="story-preview">
      {stories.map((story) => (
        <li key={story.id}>
          <Link className="story-preview__item" to={`/pass-stories/${story.id}`}>
            <span className="story-preview__writer">
              <RankBadge rank={story.current_rank} iconOnly />
              {story.nickname}
            </span>
            <strong className="story-preview__title">{story.jmfldnm}</strong>
            <span className="story-preview__body">{preview(story.body_preview)}</span>
            <span className="story-preview__bottom">
              <span className="story-preview__tags">
                {story.prep_period && <span>준비 기간 {PREP_PERIOD_LABELS[story.prep_period]}</span>}
                {story.attempt_band && <span>응시 {ATTEMPT_LABELS[story.attempt_band]}</span>}
              </span>
              <span className="story-preview__date">{formatDate(story.created_at)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
