import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';

function CardSkeleton() {
  return (
    <div className="recommend-skeleton__card">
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

// 추천 화면을 불러오는 동안: 머리말 · 조건 바 · 추천 카드 자리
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
      <div className="recommend-box recommend-skeleton__cards">
        <CardSkeleton />
      </div>
    </SkeletonGroup>
  );
}
