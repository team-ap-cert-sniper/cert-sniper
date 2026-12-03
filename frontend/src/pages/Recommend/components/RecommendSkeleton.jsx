import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';

const STORY_COUNT = 3;
const TREND_COUNT = 3;

function CardSkeleton({ className }) {
  return (
    <div className={`recommend-skeleton__card ${className}`}>
      <Skeleton width="30%" height={14} />
      <Skeleton width="60%" height={26} />
      <Skeleton width="45%" height={14} />
      <Skeleton height={40} />
      <div className="recommend-card__tiles">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={76} />
        ))}
      </div>
      <Skeleton width="40%" height={40} radius={15} />
    </div>
  );
}

// 합격수기 미리보기 자리 (페이지 전체 스켈레톤과 합격수기만 늦게 올 때 같이 씀)
export function StoryPreviewSkeleton() {
  return (
    <div className="story-preview">
      {Array.from({ length: STORY_COUNT }, (_, i) => (
        <div key={i} className="story-preview__item recommend-skeleton__story">
          <Skeleton width="40%" height={12} />
          <Skeleton width="55%" height={22} />
          <Skeleton height={14} />
          <Skeleton width="75%" height={14} />
          <Skeleton width="50%" height={22} radius={9999} />
        </div>
      ))}
    </div>
  );
}

// 추천 화면을 불러오는 동안 페이지 전체 뼈대: 머리말 · 조건 바 · 추천 카드(가운데 + 양옆) · 주목 자격증 · 합격수기
export default function RecommendSkeleton() {
  return (
    <SkeletonGroup className="recommend-skeleton">
      <div className="recommend-skeleton__intro">
        <Skeleton width={320} height={32} />
        <Skeleton width={360} height={18} />
      </div>
      <div className="recommend-box">
        <Skeleton height={60} radius={0} />
      </div>
      <div className="recommend-box recommend-skeleton__carousel">
        <Skeleton width={36} height={36} radius={15} />
        <div className="recommend-skeleton__stage">
          <CardSkeleton className="is-left" />
          <CardSkeleton className="is-right" />
          <CardSkeleton className="is-center" />
        </div>
        <Skeleton width={36} height={36} radius={15} />
        <Skeleton width={40} height={8} />
      </div>
      <div className="recommend-box recommend-skeleton__section">
        <div className="recommend-skeleton__head">
          <Skeleton width={200} height={26} />
          <Skeleton width={240} height={30} radius={9999} />
        </div>
        <div className="trend-list__items trend-list__items--cards">
          {Array.from({ length: TREND_COUNT }, (_, i) => (
            <Skeleton key={i} height={96} radius={15} />
          ))}
        </div>
      </div>
      <div className="recommend-box recommend-skeleton__section">
        <div className="recommend-skeleton__head">
          <Skeleton width={120} height={26} />
          <Skeleton width={110} height={16} />
        </div>
        <StoryPreviewSkeleton />
      </div>
    </SkeletonGroup>
  );
}
